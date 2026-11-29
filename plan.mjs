// Byt 06. Coordinates in metres, east and south from the main room's inside northwest corner.
// Dimensions printed on the reference are reproduced as written. Remaining offsets follow the drawing.
export const ceilingHeight = 2.69;
export const balconyLevel = -0.045;
export const planCenter = [5.25, -0.28];
export const balconyColor = '#d5d3c9';

// The lining is resolved against the bathroom face of the existing south partition.
const bathTileStart = 4.620;
const bathTileEnd = 7.128;
const bathTileHeight = 2.67;
const bathTileColumns = 40;
const bathTileRows = 9;
export const bathTubWall = {
  partition: 3.275, face: 3.143, start: bathTileStart, end: bathTileEnd,
  height: bathTileHeight, columns: bathTileColumns, rows: bathTileRows,
  niche: {
    x0: bathTileStart + 13 * (bathTileEnd - bathTileStart) / bathTileColumns,
    x1: bathTileStart + 32 * (bathTileEnd - bathTileStart) / bathTileColumns,
    y0: 4 * bathTileHeight / bathTileRows,
    y1: 5 * bathTileHeight / bathTileRows,
    back: 3.268, firstColumn: 13, endColumn: 32, row: 4,
  },
};

export const roomDetails = {
  living: { name: 'Obývačka', label: 'Kuchyňa a obývačka', area: '24,28', point: [2.19, 1.74], color: '#e8dbcb' },
  kitchen: { name: 'Kuchyňa a jedáleň', label: 'Kuchyňa', point: [2.18, 3.79], color: '#e8dbcb' },
  hall: { name: 'Vstupná hala', label: 'Vstupná hala', area: '1,85', point: [5.17, 4.01], color: '#e4d3be' },
  bathroom: { name: 'Kúpeľňa', label: 'Kúpeľňa', area: '3,55', point: [5.48, 2.38], color: '#dcc6bc' },
  wc: { name: 'Samostatné WC', label: 'WC', area: '1,53', point: [6.71, 0.5], color: '#e5d0c3' },
  bedroom: { name: 'Spálňa a šatník', label: 'Spálňa a šatník', area: '16,67', point: [7.85, -2.74], color: '#d7d8c7' },
  balcony: { name: 'Balkón', label: 'Balkón', area: '6,50', point: [8.42, -5.08], color: balconyColor },
};

export const sourceDimensions = [
  { name: roomDetails.living.label, area: roomDetails.living.area, width: 4.490, length: 4.826, note: 'Kóty hlavnej časti. Plocha zahŕňa aj nadväzujúci priechod.' },
  { name: roomDetails.bedroom.label, area: roomDetails.bedroom.area, width: 5.189, length: 3.610, note: 'Maximálne kóty miestnosti v tvare L.' },
  { name: roomDetails.bathroom.label, area: roomDetails.bathroom.area, width: 2.53, length: 1.66, note: 'Približný rozsah z výkresu. Pôdorys má výrez pri šachte.' },
  { name: roomDetails.wc.name, area: roomDetails.wc.area, width: 0.90, length: 1.63, note: 'Rozmery odčítané z výkresu.' },
  { name: roomDetails.hall.label, area: roomDetails.hall.area, width: 1.39, length: 1.33, note: 'Rozmery odčítané z výkresu.' },
  { name: roomDetails.balcony.label, area: roomDetails.balcony.area, note: 'Samostatná vonkajšia plocha. Zalomený okraj a zábradlie podľa výkresu.' },
  { name: 'Svetlá výška', length: ceilingHeight, note: 'Pracovný odhad. Výšky stropu, otvorov a parapetov vyžadujú zameranie.' },
];

// Decks meet under partitions and thresholds but do not overlap at the visible surface.
export const decks = [
  { zone: 'living', bounds: [0, 0, 4.49, 3.04] },
  { zone: 'kitchen', bounds: [0, 3.04, 4.49, 4.022] },
  { zone: 'kitchen', bounds: [0.20, 4.022, 4.49, 4.826] },
  { zone: 'living', bounds: [4.49, 0, 6.195, 1.445] },
  { zone: 'living', bounds: [4.882, -0.503, 6.195, 0] },
  { zone: 'hall', bounds: [4.49, 3.25, 5.973, 4.826] },
  { zone: 'bathroom', bounds: [4.49, 1.445, 7.17, 3.25] },
  { zone: 'wc', bounds: [6.195, -0.30, 7.17, 1.445] },
  { zone: 'bedroom', bounds: [4.882, -4.087, 10.071, -1.225] },
  { zone: 'bedroom', bounds: [4.882, -1.225, 7.338, -0.503] },
  { zone: 'bedroom', bounds: [6.195, -0.503, 7.338, -0.477], bridge: true },
  { zone: 'balcony', bounds: [5.67, -5.57, 11.25, -4.433] },
  { zone: 'balcony', bounds: [10.047, -5.718, 11.25, -5.57] },
  { zone: 'balcony', bounds: [10.398, -4.433, 11.25, -4.078] },
  { zone: 'balcony', bounds: [6.45, -4.433, 7.284, -4.087], bridge: true },
];

export const footprints = decks.map(deck => deck.bounds);

// A segment describes its direction, centreline, longitudinal limits, thickness, openings and optional skirting.
// An opening is [start, end, kind, direction or hinge description].
export const partitions = [
  ['x', -0.2375, -0.51, 4.887, 0.475, [[0.966, 3.23, 'window', 'plus']]],
  ['z', -0.255, -0.475, 4.022, 0.510, []],
  ['z', -0.155, 4.022, 4.975, 0.710, []],
  ['x', 4.976, -0.51, 6.10, 0.300, []],
  ['z', 5.975, 3.405, 5.12, 0.170, [[3.86, 4.797, 'entry', 'hall']]],
  ['x', 3.275, 4.50, 7.375, 0.250, [], false],
  ['z', 4.552, 1.107, 3.265, 0.116, [], false],
  ['x', 1.431, 4.50, 6.20, 0.122, [[5.32, 6.10, 'door', 'bathroom']], false],
  ['z', 7.252, -0.485, 3.394, 0.220, [], false],
  ['x', -0.344, 6.147, 7.251, 0.228, [], false],
  ['z', 6.196, -0.458, 1.475, 0.100, [[0.002, 0.711, 'door', 'wc']], false],
  ['z', 4.686, -4.433, -0.468, 0.392, [[-1.211, -0.531, 'window', 'plus']]],
  ['x', -4.260, 4.49, 10.38, 0.346, [[5.805, 6.458, 'fixed-glass', 'plus'], [6.458, 7.284, 'balcony', 'bedroom']]],
  ['z', 10.225, -4.433, -1.07, 0.308, [[-3.106, -2.526, 'window', 'minus']]],
  ['x', -1.0805, 7.337, 10.38, 0.289, []],
  ['z', 7.447, -1.225, -0.386, 0.218, []],
  ['x', -0.440, 4.880, 7.55, 0.126, [[5.144, 5.966, 'door', 'bedroom']]],
];

export const masses = [
  { bounds: [6.154, 1.442, 7.157, 2.035], label: 'Inštalačná šachta' },
  { bounds: [4.487, 3.273, 4.879, 3.705], label: 'Zalomenie steny pri kúpeľni' },
  { bounds: [5.889, 3.265, 6.081, 3.86], label: 'Ostenie vstupu' },
];

export const railing = [
  [5.67, -4.433, 5.67, -5.57], [5.67, -5.57, 10.047, -5.57],
  [10.047, -5.57, 10.047, -5.718], [10.047, -5.718, 11.25, -5.718],
  [11.25, -5.718, 11.25, -4.078], [11.25, -4.078, 10.398, -4.078],
  [10.398, -4.078, 10.398, -4.433],
];

// Edge paths represent floor areas, while room labels refer to the source drawing's named rooms.
const roomZones = [
  ['living', 'M0 0H4.882V-.471H6.146V1.393H4.49V3.04H0Z'],
  ['kitchen', 'M0 3.04H4.49V4.826H.20V4.022H0Z'],
  ['hall', 'M4.49 3.37H5.889V4.826H4.49Z'],
  ['bathroom', 'M4.610 1.492H6.154V2.035H7.142V3.15H4.610Z'],
  ['wc', 'M6.246 -.23H7.142V1.393H6.246Z'],
  ['bedroom', 'M4.882 -4.087H10.071V-1.225H7.338V-.477H4.882Z'],
  ['balcony', 'M5.67 -4.433V-5.57H10.047V-5.718H11.25V-4.078H10.398V-4.433Z'],
];
const planOutline = roomZones.map(([,path]) => path).join(' ');

export function zoneAt(x, z) {
  if (z < -4.087 || (x > 10.13 && z < -3.9)) return 'balcony';
  if ((z < -1.225 && x >= 4.88) || (z < -0.49 && x >= 4.88 && x < 7.37)) return 'bedroom';
  if (x > 6.195 && z < 1.445 && z > -0.42) return 'wc';
  if (x > 4.49 && z > 1.445 && z < 3.25) return 'bathroom';
  if (x > 4.49 && z >= 3.25) return 'hall';
  return z > 3.04 ? 'kitchen' : 'living';
}

export function withinPlan(x, z) {
  return decks.some(({ bounds: [a, b, c, d] }) => x >= a - 0.006 && z >= b - 0.006 && x <= c + 0.006 && z <= d + 0.006);
}

export function isBalcony(x, z) {
  return zoneAt(x, z) === 'balcony';
}

const safe = value => String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);

function doorPlan(axis, fixed, from, to, kind, marker) {
  const w = to - from;
  if (kind === 'balcony') return `M${to} ${fixed}v${w}M${from} ${fixed}A${w} ${w} 0 0 0 ${to} ${fixed + w}`;
  if (axis === 'x' && marker === 'bedroom') return `M${from} ${fixed}v${-w}M${from} ${fixed-w}A${w} ${w} 0 0 1 ${to} ${fixed}`;
  if (axis === 'x') return `M${to} ${fixed}v${-w}M${from} ${fixed}A${w} ${w} 0 0 1 ${to} ${fixed-w}`;
  if (kind === 'entry') return `M${fixed} ${from}h${-w}M${fixed-w} ${from}A${w} ${w} 0 0 0 ${fixed} ${to}`;
  return `M${fixed} ${to}h${-w}M${fixed} ${from}A${w} ${w} 0 0 0 ${fixed-w} ${to}`;
}

export function renderPlan(host, miniature = false) {
  if (!host) return;
  const segments = [];
  const doors = [];
  const gaps = [];
  for (const [axis, fixed, start, end, thickness, openings] of partitions) {
    let cursor = start;
    const p = value => axis === 'x' ? `${value} ${fixed}` : `${fixed} ${value}`;
    const wall = (from, to) => {
      if (to - from < 0.009) return;
      const x = axis === 'x' ? from : fixed - thickness / 2;
      const z = axis === 'x' ? fixed - thickness / 2 : from;
      const w = axis === 'x' ? to - from : thickness;
      const h = axis === 'x' ? thickness : to - from;
      segments.push(`<rect class="plan-wall" x="${x}" y="${z}" width="${w}" height="${h}"/>`);
    };
    for (const [from, to, kind, marker] of openings) {
      wall(cursor, from);
      cursor = to;
      if (kind === 'window' || kind === 'fixed-glass' || kind === 'balcony') {
        gaps.push(`<path class="plan-glass" d="M${p(from)}L${p(to)}"/>`);
        if (!miniature) gaps.push(`<path class="plan-window-frame" d="M${p(from)}L${p(to)}"/>`);
      }
      if (!miniature && kind !== 'window' && kind !== 'fixed-glass') {
        doors.push(`<path class="plan-door" d="${doorPlan(axis, fixed, from, to, kind, marker)}"/>`);
      }
    }
    wall(cursor, end);
  }
  masses.forEach(({ bounds: [x,z,x1,z1], label }) => {
    segments.push(`<rect class="plan-wall" x="${x}" y="${z}" width="${x1-x}" height="${z1-z}"><title>${safe(label)}</title></rect>`);
  });
  for (const [x, z, x1, z1] of railing) {
    const w = Math.abs(x1 - x);
    const h = Math.abs(z1 - z);
    segments.push(`<rect class="plan-wall" x="${Math.min(x,x1) - (w ? 0 : .025)}" y="${Math.min(z,z1) - (h ? 0 : .025)}" width="${w || .05}" height="${h || .05}"/>`);
  }
  const fixedPieces = [
    [.21,3.56,.57,1.0], [.22,4.218,2.52,.55], [4.77,2.50,1.66,.56],
    [6.62,.78,.38,.52], [5.03,3.505,.58,.32],
  ].map(([x,z,w,h]) => `<rect class="plan-furniture" x="${x}" y="${z}" width="${w}" height="${h}" rx=".06"/>`).join('');
  const zones = roomZones.map(([id,path]) => {
    const d = roomDetails[id];
    const links = miniature ? `data-map-room="${id}"` : `data-plan-zone="${id}"`;
    return `<path class="plan-area" data-map-zone="${id}" ${links} d="${path}" ${miniature ? '' : `style="--zone-color:${d.color}"`}><title>${safe(d.label)}</title></path>`;
  }).join('');
  const labels = Object.values(roomDetails).filter(detail => detail.area).map(detail => {
    const [x,z] = detail.point;
    return `<g class="plan-room-label" transform="translate(${x} ${z})"><text class="plan-room-name">${safe(detail.label)}</text><text class="plan-room-area" y=".28">${detail.area} m²</text></g>`;
  }).join('');
  const viewBox = miniature ? '-.62 -5.84 12.03 11.1' : '-1.36 -6.59 13.34 12.73';
  const pos = miniature ? '<g id="map-player" transform="translate(3.65 2.74)"><path id="map-heading" class="plan-direction" d="M0 -.50 L.225 .035 H-.225Z"/><circle class="position-ring" r=".222"/><circle class="position-dot" r=".095"/></g>' : '';
  const dimensions = miniature ? '' : `<g class="plan-dimensions">
    <path d="M0 5.12V5.80M4.49 5.12V5.80M0 5.66H4.49M-.09 5.75l.18-.18m4.31 .18.18-.18M-.56 0H-1M-.56 4.826H-1M-.88 0V4.826m-.09-4.74.18-.18m-.18 5.006.18-.18"/>
    <path d="M4.882 -5.98V-6.39M10.071 -5.98V-6.39M4.882 -6.23H10.071m-5.279 .09.18-.18m5.009 .18.18-.18M10.42 -4.087H11.2M10.42 -.477H11.2M11.05 -4.087V-.477m-.09-3.52.18-.18m-.18 3.79.18-.18"/>
    <text x="2.245" y="5.53">4 490</text><text x="-1.03" y="2.413" transform="rotate(-90 -1.03 2.413)">4 826</text>
    <text x="7.476" y="-6.37">5 189</text><text x="11.24" y="-2.28" transform="rotate(-90 11.24 -2.28)">3 610</text>
  </g><g class="plan-scale" transform="translate(8.46 5.61)"><path d="M0 0H2m-2-.07v.14m1-.14v.14m1-.14v.14"/><text y="-.15" x="1">2 m</text></g>`;
  host.innerHTML = `<svg class="${miniature ? 'floor-map' : 'measured-plan'}" viewBox="${viewBox}" ${miniature ? 'aria-hidden="true"' : 'role="img" aria-label="Kótovaný pôdorys bytu číslo 6"'}><path class="plan-base" d="${planOutline}"/>${zones}${fixedPieces}<g data-layout-furniture></g>${segments.join('')}${gaps.join('')}${doors.join('')}${miniature ? '' : labels}${dimensions}${pos}</svg>`;
}
