import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './style.css';

import { icon } from './icons.js';
import { helpModalHTML, newParkModalHTML } from './modals.js';
import { buildInspectorHTML } from './inspector.js';
import { ITEMS, CATEGORIES, ITEM_ORDER, GOALS, BULLDOZE } from './catalog.js';
import { ParkGame } from './game.js';
import { SoundFx } from './audio.js';

const $ = (id) => document.getElementById(id);

const dom = {
  app: $('app'),
  scene: $('scene'),
  loader: $('sceneLoader'),
  stars: $('stars'),
  ratingText: $('ratingText'),
  cashValue: $('cashValue'),
  cashStat: $('cashStat'),
  guestValue: $('guestValue'),
  happyValue: $('happyValue'),
  dayLabel: $('dayLabel'),
  clockValue: $('clockValue'),
  clockIcon: $('clockIcon'),
  speedBtns: [...document.querySelectorAll('.speed-btn')],
  soundBtn: $('soundBtn'),
  menuBtn: $('menuBtn'),
  menuDropdown: $('menuDropdown'),
  buildPanel: $('buildPanel'),
  collapseBuild: $('collapseBuild'),
  buildFab: $('buildFab'),
  categoryTabs: $('categoryTabs'),
  itemList: $('itemList'),
  bulldozeBtn: $('bulldozeBtn'),
  goalsBadge: $('goalsBadge'),
  goalsBar: $('goalsBar'),
  goalsList: $('goalsList'),
  goalsDone: $('goalsDone'),
  goalsDoneIcon: $('goalsDoneIcon'),
  inspectorCard: $('inspectorCard'),
  hintContent: $('hintContent'),
  rotateBtn: $('rotateBtn'),
  toastLayer: $('toastLayer'),
  modalRoot: $('modalRoot'),
};

const audio = new SoundFx();
let game = null;
let dirty = true;
let current = null;
let activeCategory = 'rides';
let modalOpen = false;
let inspectorId = null;
let lastGoalSig = '';
let cashBaseline = null;
let cashBumpTimer = null;
let panelCollapsed = false;

/* ------------------------------------------------------------------ */
/*  Static icon injection                                              */
/* ------------------------------------------------------------------ */

$('cashIcon').innerHTML = icon('cash');
$('guestIcon').innerHTML = icon('guest');
$('happyIcon').innerHTML = icon('happy');
$('clockIcon').innerHTML = icon('sun');
$('bulldozeIcon').innerHTML = icon('trash');
dom.menuBtn.innerHTML = icon('menu');
dom.rotateBtn.querySelector('svg').outerHTML = icon('rotate');
dom.soundBtn.innerHTML = icon(audio.enabled ? 'sound' : 'soundOff');
dom.soundBtn.classList.toggle('is-off', !audio.enabled);
dom.soundBtn.title = audio.enabled ? 'Sound on' : 'Sound off';
dom.goalsDoneIcon.innerHTML = icon('trophy');
document.querySelectorAll('[data-icon]').forEach((el) => {
  el.innerHTML = icon(el.dataset.icon);
});
dom.speedBtns[0].innerHTML = icon('pause');
dom.speedBtns[1].innerHTML = icon('play');

const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9L12 2.6Z" fill="currentColor"/></svg>';
dom.stars.innerHTML = Array.from({ length: 5 }, () => `<span class="star"><span class="star-base">${STAR_SVG}</span><span class="star-fill-wrap">${STAR_SVG}</span></span>`).join('');

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const tierLabel = (n) => (n % 1 === 0 ? `${n.toFixed(0)}★` : `${n.toFixed(1)}★`);

function markDirty() {
  dirty = true;
}

function showToast(title, detail = '', variant = 'info') {
  const el = document.createElement('div');
  el.className = `toast is-${variant}`;
  const iconName = variant === 'success' ? 'check' : variant === 'warn' ? 'warning' : variant === 'unlock' ? 'sparkle' : 'sparkle';
  const ico = document.createElement('span');
  ico.className = 'toast-ico';
  ico.innerHTML = icon(iconName);
  const copy = document.createElement('div');
  copy.className = 'toast-copy';
  const strong = document.createElement('strong');
  strong.textContent = title;
  copy.appendChild(strong);
  if (detail) {
    const span = document.createElement('span');
    span.textContent = detail;
    copy.appendChild(span);
  }
  el.appendChild(ico);
  el.appendChild(copy);
  while (dom.toastLayer.children.length >= 3) {
    dom.toastLayer.firstElementChild.remove();
  }
  dom.toastLayer.appendChild(el);
  setTimeout(() => {
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 280);
  }, 3000);
}

function setPanelCollapsed(collapsed) {
  panelCollapsed = collapsed;
  dom.buildPanel.classList.toggle('is-collapsed', collapsed);
  dom.buildFab.classList.toggle('hidden', !collapsed);
}

/* ------------------------------------------------------------------ */
/*  Build menu                                                         */
/* ------------------------------------------------------------------ */

function renderTabs() {
  dom.categoryTabs.innerHTML = CATEGORIES.map((c) => {
    const active = c.id === activeCategory;
    return `<button class="cat-tab ${active ? 'is-active' : ''}" data-cat="${c.id}" role="tab" aria-selected="${active}" type="button">${icon(c.icon)}<span>${c.label}</span></button>`;
  }).join('');
}

function renderItemList() {
  const items = ITEM_ORDER.map((id) => ITEMS[id]).filter((d) => d.category === activeCategory);
  dom.itemList.innerHTML = items.map((def, i) => {
    const tag = def.kind === 'ride' ? 'Ride' : def.kind === 'stall' ? 'Shop' : def.kind === 'decor' ? 'Decor' : 'Tile';
    return `<button class="item-card" type="button" data-item="${def.id}" style="--accent:${def.accent}; animation-delay:${Math.min(i * 26, 220)}ms">
      <span class="item-thumb">${icon(def.icon)}</span>
      <span class="item-name">${def.name}</span>
      <span class="item-meta"><span class="item-cost">$${def.cost}</span><span class="item-tag">${tag}</span><span class="item-lock hidden">${icon('lock')}<span class="lock-text"></span></span></span>
      <span class="item-note"></span>
    </button>`;
  }).join('');
  if (current) syncItemCards(current);
}

function syncItemCards(s) {
  dom.itemList.querySelectorAll('.item-card').forEach((card) => {
    const def = ITEMS[card.dataset.item];
    if (!def) return;
    const locked = def.unlock > s.maxUnlockTier + 1e-6;
    const selected = s.toolId === def.id;
    card.classList.toggle('is-locked', locked);
    card.classList.toggle('is-selected', selected);
    card.setAttribute('aria-disabled', locked ? 'true' : 'false');
    card.setAttribute('aria-pressed', selected ? 'true' : 'false');
    const lock = card.querySelector('.item-lock');
    lock.classList.toggle('hidden', !locked);
    if (locked) lock.querySelector('.lock-text').textContent = tierLabel(def.unlock);
    card.querySelector('.item-tag').classList.toggle('hidden', locked);
    card.querySelector('.item-note').textContent = locked ? `Unlocks at ${tierLabel(def.unlock)}` : def.tagline;
  });
}

dom.categoryTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.cat-tab');
  if (!btn) return;
  activeCategory = btn.dataset.cat;
  renderTabs();
  renderItemList();
  audio.play('click');
});

dom.itemList.addEventListener('click', (e) => {
  const card = e.target.closest('.item-card');
  if (!card || !game) return;
  const id = card.dataset.item;
  const def = ITEMS[id];
  if (!def) return;
  if (game.tool === id) {
    game.setTool(null);
    audio.play('click');
  } else {
    game.setTool(id);
  }
});

dom.bulldozeBtn.addEventListener('click', () => {
  if (!game) return;
  game.toggleBulldoze();
  audio.play('click');
});

dom.collapseBuild.addEventListener('click', () => {
  setPanelCollapsed(true);
  audio.play('click');
});

dom.buildFab.addEventListener('click', () => {
  setPanelCollapsed(false);
  audio.play('click');
});

dom.rotateBtn.addEventListener('click', () => {
  if (game) game.rotateTool();
});

/* ------------------------------------------------------------------ */
/*  Top bar controls                                                   */
/* ------------------------------------------------------------------ */

dom.speedBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!game) return;
    game.setSpeed(Number(btn.dataset.speed));
  });
});

dom.soundBtn.addEventListener('click', () => {
  const on = audio.toggle();
  dom.soundBtn.innerHTML = icon(on ? 'sound' : 'soundOff');
  dom.soundBtn.classList.toggle('is-off', !on);
  dom.soundBtn.title = on ? 'Sound on' : 'Sound off';
  if (on) audio.play('click');
});

function closeMenu() {
  dom.menuDropdown.classList.add('hidden');
  dom.menuBtn.setAttribute('aria-expanded', 'false');
}

function toggleMenu() {
  const open = dom.menuDropdown.classList.toggle('hidden');
  dom.menuBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
}

dom.menuBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleMenu();
  audio.play('click');
});

document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.menu-wrap')) closeMenu();
});

dom.menuDropdown.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn || !game) return;
  const action = btn.dataset.action;
  closeMenu();
  audio.play('click');
  if (action === 'save') {
    game.save(true);
  } else if (action === 'help') {
    openHelpModal();
  } else if (action === 'resetView') {
    game.resetView();
  } else if (action === 'new') {
    openNewParkModal();
  }
});

/* ------------------------------------------------------------------ */
/*  Inspector                                                          */
/* ------------------------------------------------------------------ */

function buildInspector(sel) {
  dom.inspectorCard.classList.remove('hidden');
  dom.inspectorCard.innerHTML = buildInspectorHTML(sel);
}

function syncInspector(sel) {
  if (!sel) {
    if (inspectorId !== null) {
      inspectorId = null;
      dom.inspectorCard.classList.add('hidden');
      dom.inspectorCard.innerHTML = '';
    }
    return;
  }
  if (inspectorId !== sel.id) {
    inspectorId = sel.id;
    buildInspector(sel);
  }
  const card = dom.inspectorCard;
  const ref = (name) => card.querySelector(`[data-ref="${name}"]`);
  const status = ref('status');
  const isOff = !sel.connected;
  status.classList.toggle('is-off', isOff);
  ref('statusText').textContent = sel.kind === 'decor'
    ? (sel.connected ? 'Adding charm nearby' : 'Needs a connected path nearby')
    : (sel.connected ? 'Connected · Ready for guests' : 'No path connected');

  const l1 = ref('l1');
  const l2 = ref('l2');
  const l3 = ref('l3');
  const v1 = ref('v1');
  const v2 = ref('v2');
  const v3 = ref('v3');
  if (sel.kind === 'decor') {
    l1.textContent = 'Charm';
    v1.textContent = `+${sel.appeal}`;
    l2.textContent = 'Status';
    v2.textContent = sel.connected ? 'Active' : 'Off';
    l3.textContent = 'Refund';
    v3.textContent = `$${sel.sellValue}`;
  } else {
    l1.textContent = 'Visitors';
    v1.textContent = sel.visits.toLocaleString('en-US');
    l2.textContent = 'Revenue';
    v2.textContent = `$${sel.revenue.toLocaleString('en-US')}`;
    l3.textContent = 'Max pay';
    v3.textContent = `$${sel.maxPay}`;
  }

  if (sel.canPrice) {
    ref('price').textContent = `$${sel.price}`;
    const dec = card.querySelector('[data-action="dec"]');
    const inc = card.querySelector('[data-action="inc"]');
    dec.disabled = sel.price <= 0;
    inc.disabled = sel.price >= sel.maxPrice;
    const hint = ref('priceHint');
    const over = sel.price > sel.maxPay;
    hint.classList.toggle('is-over', over);
    hint.innerHTML = `${icon(over ? 'warning' : 'sparkle')}<span>${over
      ? `Too high! Guests will only pay up to $${sel.maxPay} at this rating.`
      : `Guests will pay up to $${sel.maxPay} at your current rating.`}</span>`;
  }
  ref('sellText').textContent = `Remove & sell for $${sel.sellValue}`;
}

dom.inspectorCard.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn || !game || inspectorId === null) return;
  const action = btn.dataset.action;
  if (action === 'close') {
    game.select(null);
  } else if (action === 'dec') {
    game.adjustPrice(inspectorId, -1);
  } else if (action === 'inc') {
    game.adjustPrice(inspectorId, 1);
  } else if (action === 'sell') {
    game.sellObject(inspectorId);
  }
});

/* ------------------------------------------------------------------ */
/*  HUD / goals / hints                                                */
/* ------------------------------------------------------------------ */

function setHint(html) {
  if (dom.hintContent.dataset.html === html) return;
  dom.hintContent.dataset.html = html;
  dom.hintContent.innerHTML = html;
}

function refreshUI() {
  if (!game) return;
  const s = game.getSnapshot();
  current = s;

  dom.app.dataset.mode = s.toolId ? 'build' : 'inspect';

  // stars + rating
  const r = s.rating;
  dom.stars.querySelectorAll('.star').forEach((el, i) => {
    el.style.setProperty('--fill', String(Math.max(0, Math.min(1, r - i))));
  });
  dom.ratingText.textContent = r.toFixed(1);

  // cash
  if (cashBaseline === null) cashBaseline = s.cash;
  dom.cashValue.textContent = `$${s.cash.toLocaleString('en-US')}`;
  const cashCum = s.cash - cashBaseline;
  if (Math.abs(cashCum) >= 22) {
    cashBaseline = s.cash;
    dom.cashStat.classList.remove('bump', 'bump-down');
    void dom.cashStat.offsetWidth;
    dom.cashStat.classList.add(cashCum > 0 ? 'bump' : 'bump-down');
    if (cashBumpTimer) clearTimeout(cashBumpTimer);
    cashBumpTimer = setTimeout(() => dom.cashStat.classList.remove('bump', 'bump-down'), 430);
  }

  dom.guestValue.textContent = s.guests.toLocaleString('en-US');
  dom.happyValue.textContent = s.avgHappiness === null ? '—' : `${s.avgHappiness}%`;
  dom.dayLabel.textContent = `Day ${s.day}`;
  dom.clockValue.textContent = s.clockText;
  const clockIconName = s.isNight ? 'moon' : 'sun';
  if (dom.clockIcon.dataset.icon !== clockIconName) {
    dom.clockIcon.dataset.icon = clockIconName;
    dom.clockIcon.innerHTML = icon(clockIconName);
    dom.clockIcon.classList.toggle('is-night', s.isNight);
  }

  // speed
  dom.speedBtns.forEach((btn) => {
    const active = Number(btn.dataset.speed) === s.speed;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  // goals
  const done = s.goalsCompleted;
  const total = s.goals.length;
  dom.goalsBadge.textContent = `${done}/${total}`;
  dom.goalsBar.style.width = `${(done / total) * 100}%`;
  const sig = s.goals.map((g) => `${g.done}:${g.sub}`).join('|');
  if (sig !== lastGoalSig) {
    lastGoalSig = sig;
    dom.goalsList.innerHTML = s.goals.map((g) => `
      <li class="goal-item ${g.done ? 'is-complete' : ''}">
        <span class="goal-check">${icon('check')}</span>
        <div class="goal-copy">
          <span class="goal-label">${g.label}</span>
          <span class="goal-sub">${g.sub}</span>
        </div>
        <span class="goal-reward">+$${g.reward}</span>
      </li>`).join('');
  }
  dom.goalsList.classList.toggle('hidden', s.goalsDone);
  dom.goalsDone.classList.toggle('hidden', !s.goalsDone);

  // build controls
  syncItemCards(s);
  dom.bulldozeBtn.classList.toggle('is-selected', s.bulldozing);
  const activeDef = s.toolId && s.toolId !== BULLDOZE ? ITEMS[s.toolId] : null;
  const canRotate = !!(activeDef && activeDef.kind !== 'path');
  dom.rotateBtn.classList.toggle('hidden', !canRotate);

  // hints
  if (s.bulldozing) {
    setHint('<span class="hint-item"><kbd>LMB</kbd> Remove</span><span class="hint-item"><kbd>Drag</kbd> Remove more</span><span class="hint-item"><kbd>RMB</kbd> Done</span>');
  } else if (activeDef && activeDef.kind === 'path') {
    setHint('<span class="hint-item"><kbd>LMB</kbd> Lay path</span><span class="hint-item"><kbd>Drag</kbd> Paint tiles</span><span class="hint-item"><kbd>RMB</kbd> Finish</span>');
  } else if (activeDef) {
    setHint('<span class="hint-item"><kbd>LMB</kbd> Place</span><span class="hint-item"><kbd>R</kbd> Rotate</span><span class="hint-item"><kbd>RMB</kbd> Done</span>');
  } else {
    setHint('<span class="hint-item"><kbd>Click</kbd> Inspect</span><span class="hint-item"><kbd>Drag</kbd> Orbit</span><span class="hint-item"><kbd>RMB drag</kbd> Pan</span><span class="hint-item"><kbd>Scroll</kbd> Zoom</span>');
  }

  syncInspector(s.selected);
}

/* ------------------------------------------------------------------ */
/*  Modals                                                             */
/* ------------------------------------------------------------------ */

function closeModal() {
  modalOpen = false;
  dom.modalRoot.innerHTML = '';
}

function openModal(html) {
  closeMenu();
  dom.modalRoot.innerHTML = html;
  modalOpen = true;
  const backdrop = dom.modalRoot.querySelector('.modal-backdrop');
  const closeBtn = dom.modalRoot.querySelector('[data-close]');
  if (backdrop) {
    backdrop.addEventListener('pointerdown', (e) => {
      if (e.target === backdrop) closeModal();
    });
  }
  dom.modalRoot.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => {
    audio.play('click');
    closeModal();
  }));
  const focusEl = dom.modalRoot.querySelector('[data-autofocus]') || closeBtn;
  if (focusEl) setTimeout(() => focusEl.focus(), 30);
}

function openHelpModal() {
  audio.play('click');
  openModal(helpModalHTML());
}

function openNewParkModal() {
  openModal(newParkModalHTML());
  const confirm = dom.modalRoot.querySelector('[data-confirm-new]');
  confirm.addEventListener('click', () => {
    closeModal();
    audio.play('click');
    game.resetPark();
    setPanelCollapsed(false);
    markDirty();
  });
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (modalOpen) {
      closeModal();
      return;
    }
    if (!dom.menuDropdown.classList.contains('hidden')) closeMenu();
  }
});

/* ------------------------------------------------------------------ */
/*  Start                                                              */
/* ------------------------------------------------------------------ */

audio.ensure = audio.ensure.bind(audio);

game = new ParkGame(dom.scene, {
  onDirty: () => {
    dirty = true;
  },
  toast: (title, detail, variant) => showToast(title, detail, variant),
  sfx: (name) => audio.play(name),
  isInputBlocked: () => modalOpen,
});

window.__parkpilot = game;

renderTabs();
renderItemList();
refreshUI();

// Simulate a first user gesture for audio unlock.
const unlockAudio = () => {
  if (audio.enabled) audio.ensure();
  window.removeEventListener('pointerdown', unlockAudio);
  window.removeEventListener('keydown', unlockAudio);
};
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

// autosave when leaving
window.addEventListener('beforeunload', () => {
  if (game && game.unsaved) game.save(false);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && game.unsaved) game.save(false);
});

// reveal the park once the first frame is ready
setTimeout(() => {
  if (dom.loader) {
    dom.loader.classList.add('is-gone');
    setTimeout(() => dom.loader?.remove(), 560);
  }
}, 520);

let last = performance.now();
function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  if (game) game.update(dt);
  if (dirty) {
    dirty = false;
    refreshUI();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame((t) => {
  last = t;
  requestAnimationFrame(frame);
});
