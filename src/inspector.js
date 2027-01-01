import { icon } from './icons.js';

export function buildInspectorHTML(sel) {
  return `
    <div class="inspector-head">
      <div class="inspector-icon" style="--accent:${sel.accent}">${icon(sel.icon)}</div>
      <div class="inspector-title">
        <span class="eyebrow">${sel.eyebrow}</span>
        <h3>${sel.name}</h3>
        <span class="status-line" data-ref="status"><span class="dot"></span><span data-ref="statusText"></span></span>
      </div>
      <button class="inspector-close" type="button" data-action="close" aria-label="Close details">${icon('close')}</button>
    </div>
    <div class="inspector-stats">
      <div class="inspector-stat"><span data-ref="l1"></span><strong data-ref="v1"></strong></div>
      <div class="inspector-stat"><span data-ref="l2"></span><strong data-ref="v2"></strong></div>
      <div class="inspector-stat"><span data-ref="l3"></span><strong data-ref="v3"></strong></div>
    </div>
    ${sel.canPrice ? `
      <div class="price-box">
        <div class="price-label"><span>${sel.kind === 'ride' ? 'Ticket price' : 'Item price'}</span><strong data-ref="price"></strong></div>
        <div class="stepper">
          <button class="step-btn" type="button" data-action="dec" aria-label="Lower price">${icon('minus')}</button>
          <button class="step-btn" type="button" data-action="inc" aria-label="Raise price">${icon('plus')}</button>
        </div>
      </div>
      <div class="price-hint" data-ref="priceHint"></div>
    ` : `<p class="inspector-desc">${sel.description}</p>`}
    <button class="sell-btn" type="button" data-action="sell">${icon('trash')}<span data-ref="sellText"></span></button>
  `;
}
