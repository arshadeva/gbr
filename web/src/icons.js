// GBL27 — set ikon SVG (garis, ikut warna teks). by OSCAR
const P = {
  var: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4M7 8l2.5 5L12 8M14 13l1.5-5 1.5 5M14.6 11h1.8"/>',
  tv: '<rect x="3" y="5" width="18" height="13" rx="1.5"/><path d="M8 21h8"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l4 6M21 9l-4 6"/>',
  face: '<circle cx="12" cy="12" r="9"/><path d="M8.5 10h.01M15.5 10h.01M8.5 15c2 2 5 2 7 0"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-6-6-9 9"/>',
  contract: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 9h6M9 13h6M9 17c1-2 2 1 3-1s2 1 3 0"/>',
  bus: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M3 11h18M7 17v3M17 17v3M7 8h3M14 8h3"/>',
  fight: '<path d="M5 12l4-4 3 3M19 12l-4-4-3 3M7 18l5-5 5 5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  scout: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5l2.5 4M9.5 14.5L7 18.5M8 10L3.5 8.5"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M9 17h6"/>',
  list: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14a5 5 0 0 1 6 5"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 9v.01M18 15v.01"/>',
  dumbbell: '<path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"/>',
  finish: '<path d="M5 21V4h13v9H5"/><path d="M9 4v9M13 4v9M5 8.5h13"/>',
  handshake: '<path d="M2 12l4-4 4 2 3-2 5 1 4 3"/><path d="M6 12l4 4 2-1 2 2 2-1 2 1 4-5"/>',
  island: '<path d="M3 19c3-2 6-2 9 0s6 2 9 0"/><path d="M12 17V9M12 9c-2-3-5-3-7-1M12 9c2-3 5-3 7-1M12 9c-1-3 0-5 2-6"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7"/>',
  replay: '<path d="M4 4v6h6"/><path d="M4.5 15a8 8 0 1 0 1.5-8.5L4 10"/><path d="M10 9l5 3-5 3z"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  skip: '<path d="M5 5l9 7-9 7zM17 5v14"/>',
  whistle: '<circle cx="9" cy="14" r="5"/><path d="M12 10l9-4v5l-7 2M9 14v.01"/>',
  card: '<rect x="7" y="3" width="10" height="16" rx="1.5" transform="rotate(12 12 11)"/>',
  sub: '<path d="M7 4v14M3 14l4 4 4-4M17 20V6M13 10l4-4 4 4"/>',
  sprint: '<circle cx="15" cy="4.5" r="2"/><path d="M8 21l3-6 3 2 1 5M11 15l1-5-4 1-2 3M12 10l4 1 3 3"/>',
  press: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  shot: '<circle cx="17" cy="7" r="3.5"/><path d="M3 20l9-9M6 13l-2 1M9 16l-1 2M13.5 9.5l1 1"/>',
  pass: '<path d="M4 12h13M13 7l5 5-5 5"/><circle cx="5" cy="12" r="1.6"/>',
  through: '<path d="M4 18c5-1 9-5 11-12"/><path d="M11 6h4v4"/><path d="M18 18h3M3 6h3" opacity=".6"/>',
  slide: '<path d="M3 17h12l5-4M7 17l3-6 4 1"/><circle cx="18" cy="9" r="2"/>',
  switch: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  offside: '<path d="M6 21V3M6 3h11l-2.5 4 2.5 4H6"/><path d="M6 7h11" opacity=".5"/>',
  goal: '<path d="M3 19V6h18v13"/><path d="M3 10h18M3 14h18M8 6v13M13 6v13M18 6v13" opacity=".45"/>',
  save2: '<path d="M7 11V5a1.5 1.5 0 0 1 3 0v5M10 10V4a1.5 1.5 0 0 1 3 0v6M13 10V5a1.5 1.5 0 0 1 3 0v6M16 11V8a1.5 1.5 0 0 1 3 0v6c0 4-3 7-7 7s-6-2-7-5l-2-4a1.5 1.5 0 0 1 2.5-1.5L7 13"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8 7l2-3h4l2 3"/>',
  highlight: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/><path d="M3 9h2M3 15h2M19 9h2M19 15h2"/>',
};

export function I(name, cls = '') {
  const p = P[name] || P.info;
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

// kartu kuning/merah berwarna penuh
export function cardIcon(red) {
  return `<svg class="ico card" viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="16" rx="1.5" transform="rotate(12 12 11)" fill="${red ? '#e53935' : '#ffd600'}" stroke="#000" stroke-opacity=".35"/></svg>`;
}

// ikon sebagai gambar (untuk digambar di kanvas 3D)
export function iconImage(name, color = '#fff', size = 256, sw = 1.6) {
  const p = P[name] || P.info;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return img;
}
