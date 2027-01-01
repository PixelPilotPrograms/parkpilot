// Hand-drawn 24px line icons. All icons use currentColor so item cards can tint them.
export const ICONS = {
  play: '<path d="M8 5.8v12.4c0 .8.9 1.3 1.6.8l9-6.2c.6-.4.6-1.2 0-1.6l-9-6.2c-.7-.5-1.6 0-1.6.8Z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1.3" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1.3" fill="currentColor" stroke="none"/>',
  sound: '<path d="M4 9.5v5h3.4l4.6 3.7V5.8L7.4 9.5H4Z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/>',
  soundOff: '<path d="M4 9.5v5h3.4l4.6 3.7V5.8L7.4 9.5H4Z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  menu: '<path d="M4 7h9M18.5 7H20M4 17h2M11.5 17H20M4 12h4.5M13.5 12H20"/><circle cx="15.5" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="9.5" cy="17" r="2"/>',
  save: '<path d="M5 4h11l3 3v13H5V4Z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.7 2.7 0 1 1 4.2 2.2c-.9.6-1.7 1.1-1.7 2.4"/><circle cx="12" cy="17" r=".9" fill="currentColor" stroke="none"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.2 8.8-2 4.4-4.4 2 2-4.4 4.4-2Z"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2.5"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.501 0 0 1-3.5 3.5M12 14v3.5M8.5 20h7M10 17.5h4"/>',
  cash: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M14.6 9.4c-.5-.7-1.4-1.1-2.5-1.1-1.4 0-2.5.7-2.5 1.8 0 2.5 5 1.1 5 3.6 0 1.1-1.1 1.8-2.6 1.8-1.2 0-2.1-.4-2.6-1.2"/>',
  guest: '<circle cx="12" cy="8" r="3.2"/><path d="M5.5 20c.4-3.6 2.8-5.7 6.5-5.7s6.1 2.1 6.5 5.7"/>',
  happy: '<circle cx="12" cy="12" r="9"/><path d="M8.3 14.2c.8 1.6 2.1 2.5 3.7 2.5s2.9-.9 3.7-2.5"/><circle cx="9" cy="9.7" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="9.7" r=".9" fill="currentColor" stroke="none"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5 7 7M17 17l1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5"/>',
  moon: '<path d="M19.5 14.5A8.2 8.2 0 0 1 9.5 4.5a8.2 8.2 0 1 0 10 10Z"/>',
  rotate: '<path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6"/>',
  warning: '<path d="M12 4 3.5 19h17L12 4Z"/><path d="M12 9.5v4.3"/><circle cx="12" cy="16.6" r=".9" fill="currentColor" stroke="none"/>',
  trash: '<path d="M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13M10 11v5M14 11v5"/>',
  sparkle: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',

  // Categories
  rides: '<circle cx="12" cy="10.5" r="6.5"/><circle cx="12" cy="10.5" r="1.8"/><path d="M12 4v13M5.5 10.5h13M7.4 5.9l9.2 9.2M16.6 5.9 7.4 15.1M8 21h8M12 12.3V21"/>',
  shops: '<path d="M4 9.5 5.5 4.5h13L20 9.5M4 9.5v10h16v-10M4 9.5c.4 1.4 1.4 2 2.7 2s2.3-.6 2.6-2c.4 1.4 1.4 2 2.7 2s2.3-.6 2.7-2c.3 1.4 1.3 2 2.6 2s2.3-.6 2.7-2M9.5 19.5v-5h5v5"/>',
  scenery: '<path d="M12 3 6.5 10h3L5 15.5h5V21h4v-5.5h5L14.5 10h3L12 3Z"/><path d="M12 15.5V21"/>',
  paths: '<rect x="4" y="4" width="6.8" height="6.8" rx="1.6"/><rect x="13.2" y="4" width="6.8" height="6.8" rx="1.6" fill="currentColor" fill-opacity=".18"/><rect x="4" y="13.2" width="6.8" height="6.8" rx="1.6" fill="currentColor" fill-opacity=".18"/><rect x="13.2" y="13.2" width="6.8" height="6.8" rx="1.6"/>',

  // Rides
  teacups: '<path d="M5 9h11v5.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14.5V9Z"/><path d="M16 10.5h1.7a2.6 2.6 0 0 1 0 5.2H16M3 20.5h15M8 6c0-1 1-1 1-2M12 6c0-1 1-1 1-2"/>',
  carousel: '<path d="M3.5 8.5 12 3.8l8.5 4.7H3.5Z" fill="currentColor" fill-opacity=".14"/><path d="M12 3.8V21M5 8.5v9M19 8.5v9M8 8.5v9M16 8.5v9M3.5 21h17"/><path d="M8 14.5c1.5-1.5 3-1.5 4 0s2.5 1.5 4 0"/><circle cx="12" cy="2.9" r=".9" fill="currentColor" stroke="none"/>',
  'coaster-mini': '<path d="M3 19V8c2 0 2 3 4.5 3S10 5 13 5c3.2 0 3.3 7 5.5 7 1.3 0 1.5-2 2.5-2v9H3Z" fill="currentColor" fill-opacity=".12"/><path d="M6 19V9.5M10.8 19V8.2M16.5 19v-5"/>',
  ferris: '<circle cx="12" cy="10" r="6.5"/><circle cx="12" cy="10" r="1.8"/><path d="M12 3.5v13M5.5 10h13M7.4 5.4l9.2 9.2M16.6 5.4 7.4 14.6M8 21h8M12 11.8V21"/><circle cx="5.5" cy="10" r="1.1" fill="currentColor" stroke="none"/><circle cx="18.5" cy="10" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="3.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="5.5" cy="10" r="1.1" fill="currentColor" stroke="none"/><circle cx="18.5" cy="10" r="1.1" fill="currentColor" stroke="none"/><circle cx="7.4" cy="5.4" r="1.1" fill="currentColor" stroke="none"/><circle cx="16.6" cy="5.4" r="1.1" fill="currentColor" stroke="none"/>',
  swinger: '<path d="M12 3v3M5 6h14l-2.5 3h-9L5 6ZM8 9l-2.5 8M16 9l2.5 8M4.5 19.5h3.5M16 19.5h3.5M10 9.5l-.8 5.5M14 9.5l.8 5.5"/><circle cx="8.8" cy="17" r="1.8" fill="currentColor"/><circle cx="15.2" cy="17" r="1.8" fill="currentColor"/>',
  'coaster-loop': '<path d="M2.5 19h19M4 19V8M20 19V8M4 8c2.5 0 2.5-4 8-4s5.5 4 8 4"/><circle cx="12" cy="12" r="4"/><path d="M9.5 15.5 6.5 19M14.5 15.5l3 3.5"/>',
  droptower: '<path d="M12 4v17M8 21h8M9.5 2h5l1 4h-7l1-4ZM7.5 12h9l-1 4h-7l-1-4ZM9 16v2.5M15 16v2.5"/><path d="M10 2V.8h4"/>',
  // Shops
  burger: '<path d="M4 10c0-3 3.5-5 8-5s8 2 8 5H4Z" fill="currentColor" fill-opacity=".15"/><path d="M3.5 12.5c1.5 1 2.5-1 4 0s2.5 1 4 0 2.5-1 4 0 2.5 1 4 0M4.5 15.5h15c0 2.2-1.8 3.5-4 3.5H8.5c-2.2 0-4-1.3-4-3.5Z"/><circle cx="9" cy="7.5" r=".55" fill="currentColor" stroke="none"/><circle cx="13" cy="6.8" r=".55" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8" r=".55" fill="currentColor" stroke="none"/>',
  lemonade: '<path d="M6 8h12l-1.4 12H7.4L6 8Z"/><path d="M9 8l6.5-5M5.5 20h13"/><circle cx="18" cy="7" r="2.6"/><path d="M18 4.4v5.2M15.4 7h5.2"/>',
  icecream: '<path d="M7 10.5h10L12 21 7 10.5Z"/><path d="M7 10.5c0-2.5 2-4 5-4s5 1.5 5 4"/><path d="M8.5 9c.5-3 2-5 3.5-6 1.5 1 3 3 3.5 6"/><path d="M10.5 13.5c1-.7 2-.7 3 0M11.5 16.5c.5-.3 1-.3 1.5 0"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18V6H3v3ZM12 6v14M12 6c-1-3-5-3-5-1s4 1 5 1Zm0 0c1-3 5-3 5-1s-4 1-5 1Z"/>',
  restroom: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M9 7h6M9.5 17v-5a2.5 2.5 0 0 1 5 0v5M9.5 14.5h5"/><circle cx="12" cy="9.5" r="1.3" fill="currentColor" stroke="none"/>',
  // Scenery
  tree: '<path d="M12 3 6.5 10h3L5 15.5h5V21h4v-5.5h5L14.5 10h3L12 3Z" fill="currentColor" fill-opacity=".12"/><path d="M12 15.5V21"/>',
  flowers: '<path d="M12 21v-9M12 15c-3 0-4.5-2-4.5-4M12 17c2.5 0 4-1.8 4-4"/><circle cx="12" cy="7.5" r="2"/><circle cx="8" cy="9.5" r="2"/><circle cx="16" cy="9.5" r="2"/><circle cx="10" cy="5" r="2"/><circle cx="14" cy="5" r="2"/><circle cx="12" cy="7.5" r="1.1" fill="currentColor" stroke="none"/>',
  bench: '<path d="M4 9h16v3H4V9ZM5 9V6h14v3M3 14h18v3H3v-3ZM6 17v3M18 17v3M7 14V9M17 14V9"/>',
  lamp: '<path d="M12 9v12M8 21h8M9 21V9M15 21V9"/><path d="M8 4h8l2 5H6l2-5ZM10 2h4v2h-4V2Z"/><circle cx="12" cy="7" r="1.3" fill="currentColor" stroke="none"/>',
  balloons: '<ellipse cx="12" cy="8" rx="4" ry="5"/><ellipse cx="6.5" cy="11" rx="2.5" ry="3.2"/><ellipse cx="17.5" cy="11" rx="2.5" ry="3.2"/><path d="M12 13c0 3-2 3-2 6M6.5 14.2c0 2 2 2 3.5 4.8M17.5 14.2c0 2-2 2-3.5 4.8M11 21h2"/>',
  fountain: '<path d="M4 20.5h16M5 20.5c0-2 2-3 2-5h10c0 2 2 3 2 5M12 3v4M9 9c0-1.5 1.3-2.2 3-2.2s3 .7 3 2.2M8 9h8l-1 3H9L8 9ZM10 15.5V12M14 15.5V12M8.5 6c-1 1-1 2-1 2M15.5 6c1 1 1 2 1 2"/>',
  // Paths
  'path-cobble': '<rect x="4" y="4" width="6.8" height="6.8" rx="1.6"/><rect x="13.2" y="4" width="6.8" height="6.8" rx="1.6" fill="currentColor" fill-opacity=".18"/><rect x="4" y="13.2" width="6.8" height="6.8" rx="1.6" fill="currentColor" fill-opacity=".18"/><rect x="13.2" y="13.2" width="6.8" height="6.8" rx="1.6"/><path d="M7.4 7.4h.1M16.6 16.6h.1"/>',
  'path-plaza': '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="m12 6.5 5.5 5.5-5.5 5.5L6.5 12 12 6.5ZM12 10.5v3M10.5 12h3"/><path d="M3.5 12h3M17.5 12h3M12 3.5v3M12 17.5v3"/>',
};

export function icon(name, className = '') {
  const inner = ICONS[name] || ICONS.sparkle;
  return `<svg class="ico ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}
