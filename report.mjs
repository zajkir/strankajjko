import { decks, renderPlan, roomDetails, sourceDimensions } from './plan.mjs';
import { detailGroups } from './detail-options.mjs';
import pdfModule from './vendor/report/jspdf.mjs';
import { reportSans, reportBold, reportSerif } from './vendor/report/fonts.mjs';

const pageWidth = 210;
const pageHeight = 297;
const margin = 15;
const bodyWidth = pageWidth - margin * 2;
const ink = [44, 41, 36];
const muted = [104, 95, 83];
const bronze = [132, 99, 65];
const border = [223, 214, 200];
const tint = [244, 238, 229];
const paper = [252, 249, 244];
const unit = new Intl.NumberFormat('sk-SK', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const dimensionUnit = new Intl.NumberFormat('sk-SK', { maximumFractionDigits: 3, minimumFractionDigits: 2 });
const count = new Intl.NumberFormat('sk-SK', { maximumFractionDigits: 0 });
const currency = new Intl.NumberFormat('sk-SK', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat('sk-SK', { dateStyle: 'long', timeZone: 'Europe/Bratislava' });

const options = {
  floor: {
    light: { title: 'Svetlý dub', description: 'Matná lamelová podlaha v dekore svetlého duba podľa dodanej vzorky COREtec.', color: [195, 174, 148], rate: [32, 55] },
    natural: { title: 'Prírodný dub', description: 'Matná lamelová podlaha v prirodzenom medovom dekore duba.', color: [171, 130, 85], rate: [34, 59] },
    smoked: { title: 'Dymový dub', description: 'Tmavšia lamelová podlaha s prirodzenou kresbou v dekore dymového duba.', color: [104, 77, 56], rate: [39, 68] },
  },
  bath: {
    sand: { title: 'Piesková keramika', description: 'Matné pieskové keramické obklady a dlažba v tóne prírodného kameňa.', color: [195, 173, 146], rate: [29, 49] },
    wine: { title: 'Bordová keramika', description: 'Bordový vertikálny profilovaný obklad a dlažba s kresbou tmavého mramoru.', color: [104, 56, 60], rate: [40, 71] },
    navy: { title: 'Polnočná modrá', description: 'Tmavomodrý vertikálny obklad, doplnený tmavou kresbou kameňa.', color: [49, 68, 86], rate: [39, 69] },
  },
};

const designs = {
  quiet: {
    name: 'Tichý dub', floor: 'light', bath: 'sand',
    joinery: 'Svetlá dubová dyha na nábytku na mieru. Pieskový tón pracovnej dosky.',
    fabrics: 'Krémová čalúnená sedačka, ľanový záves a prírodný koberec.',
    cabinet: [3150, 5400],
  },
  atelier: {
    name: 'Mestský ateliér', floor: 'smoked', bath: 'wine',
    joinery: 'Orechové dekory, dymový dub a tmavé kamenné akcenty.',
    fabrics: 'Teplé krémové čalúnenie, pieskové textílie a akcenty v tehlovom tóne.',
    cabinet: [3650, 5950],
  },
  botanical: {
    name: 'Olivový pokoj', floor: 'natural', bath: 'navy',
    joinery: 'Matné olivové čelá s prírodným drevom a teplým pieskovým kameňom.',
    fabrics: 'Olivové čalúnenie, svetlé ľanové textílie a zelené doplnky.',
    cabinet: [3350, 5600],
  },
};
const lightLabels = { day: 'Denné svetlo', soft: 'Zamračené svetlo', evening: 'Večerné svetlo', sunset: 'Podvečerné svetlo', dusk: 'Podvečerné svetlo' };

const documentedRooms = Object.entries(roomDetails).filter(([, room]) => room.area != null);
const documentedArea = id => Number(String(roomDetails[id].area).replace(',', '.'));
const balconyBounds = decks.filter(deck => deck.zone === 'balcony').map(deck => deck.bounds);
const defaultMeasurements = sourceDimensions.map(row => {
  const id = documentedRooms.find(([, room]) => room.label === row.name || room.name === row.name)?.[0] ?? 'ceiling';
  if (id !== 'balcony' || row.width != null || !balconyBounds.length) return { ...row, id };
  const width = Math.max(...balconyBounds.map(bounds => bounds[2])) - Math.min(...balconyBounds.map(bounds => bounds[0]));
  const length = Math.max(...balconyBounds.map(bounds => bounds[3])) - Math.min(...balconyBounds.map(bounds => bounds[1]));
  return { ...row, id, width, length, note: 'Obálka modelu. Plocha nepravidelného balkóna je vedená samostatne.' };
});
const balconyArea = documentedArea('balcony');
const interiorArea = documentedRooms.filter(([id]) => id !== 'balcony').reduce((sum, [id]) => sum + documentedArea(id), 0);

const defaultFurniture = [
  { room: 'Kuchyňa', name: 'Kuchynská linka do L', dimensions: 'ramená 156 a 166 cm', note: 'Hĺbka približne 66 až 69 cm. Integrovaná chladnička a drez.' },
  { room: 'Jedáleň', name: 'Jedálenský stôl', width: .74, depth: .85, height: .78, note: 'Zaoblené rohy, jeden stredový podstavec.' },
  { room: 'Obývačka', name: 'Modulová pohovka', width: 2.11, depth: 1.09, height: .82, note: 'Maximálny pôdorys vrátane leňošky.' },
  { room: 'Obývačka', name: 'Skrinka pod TV', width: 1.67, depth: .355, height: .342, note: 'Nástenná zostava na krátkej priečke.' },
  { room: 'Obývačka', name: 'Konferenčné stolíky', width: .71, depth: 1.23, height: .45, note: 'Obálka dvojice posuvných stolíkov.' },
  { room: 'Spálňa', name: 'Čalúnená posteľ', width: 1.92, depth: 2.31, note: 'Kóta pôdorysu postele.' },
  { room: 'Spálňa', name: 'Vstavaná skriňa', width: 1.08, depth: .52, height: 2.34, note: 'Rozmery nižšieho ramena zostavy.' },
  { room: 'Kúpeľňa', name: 'Voľne stojaca vaňa', width: 1.52, depth: .70, height: .55 },
  { room: 'Kúpeľňa', name: 'Umývadlová zostava', width: .88, depth: .43, height: .90, note: 'Výška po hornú hranu nosnej dosky.' },
  { room: 'Samostatné WC', name: 'Závesná WC misa', width: .39, depth: .56 },
  { room: 'Samostatné WC', name: 'Malé umývadlo', width: .32, depth: .25 },
  { room: 'Vstupná hala', name: 'Sedacia skrinka', width: .90, depth: .33, height: .46 },
  { room: 'Balkón', name: 'Bistro stolík a stolček', dimensions: 'priemer 48 a 29 cm', note: 'Voliteľné vonkajšie vybavenie.' },
];

const printable = value => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
const keyText = value => printable(value).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const numeric = value => typeof value === 'number' ? value
  : typeof value === 'string' && value.trim() ? Number(value.replace(/\s/g, '').replace(',', '.')) : NaN;
const areaValue = value => Number.isFinite(numeric(value)) ? unit.format(numeric(value)) + ' m²' : '—';
const lengthPair = (width, length) => {
  const coordinates = [width, length].map(numeric).filter(Number.isFinite);
  return coordinates.length ? coordinates.map(value => dimensionUnit.format(value)).join(' × ') + ' m' : '—';
};
const normalizedMode = value => typeof value === 'string' ? value : value?.id;
const designKey = value => {
  const requested = keyText(value);
  return Object.keys(designs).find(key => key === requested || keyText(designs[key].name) === requested);
};

function selectedDetails(details) {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return [];
  return detailGroups.flatMap(group => {
    const rows = group.fields.flatMap(field => {
      if (!Object.hasOwn(details, field.key)) return [];
      const selected = field.options.find(option => option.id === details[field.key]);
      return selected ? [{ field: field.label, choice: selected.label, swatch: selected.swatch }] : [];
    });
    return rows.length ? [{ title: group.label, rows }] : [];
  });
}

function variantsFrom(preferences) {
  const items = Array.isArray(preferences) ? preferences : preferences?.variants ?? [preferences ?? {}];
  const variants = (items.length ? items : [{}]).map((input, index) => {
    const item = typeof input === 'string' ? { design: input } : input ?? {};
    const design = designKey(item.design ?? item.id ?? item.title ?? item.name) ?? 'quiet';
    const theme = designs[design];
    const floor = finishKey(options.floor, item.floor ?? item.overrides?.floor) ?? theme.floor;
    const bath = finishKey(options.bath, item.bath ?? item.overrides?.bath) ?? theme.bath;
    const mode = normalizedMode(item.lighting ?? item.light ?? item.lightMode ?? item.timeOfDay) ?? 'day';
    const overrides = Object.fromEntries(Object.entries(item.overrides ?? {}).map(([room, value]) => [room, designKey(value)])
      .filter(([room, value]) => roomDetails[room] && value && value !== design));
    return {
      design, theme, floor, bath, mode, overrides, details: selectedDetails(item.details),
      level: numeric(item.level), warmth: numeric(item.warmth),
      id: item.id ?? design, title: printable(item.title ?? item.name ?? item.label ?? theme.name) || `Návrh ${index + 1}`,
    };
  });
  return variants;
}

function finishKey(finishes, value) {
  const input = keyText(value);
  if (input) return Object.keys(finishes).find(key => key === input || keyText(finishes[key].title).startsWith(input));
}

function prepareMeasurements(rows) {
  const values = Array.isArray(rows) ? rows : Object.entries(rows ?? {})
    .filter(([, row]) => row && typeof row === 'object')
    .map(([id, row]) => ({ id, ...row }));
  const supplied = values.filter(row => row != null).map(row => ({
    id: row.id,
    name: row.name ?? row.label ?? row.room ?? roomDetails[row.id]?.label ?? 'Miestnosť',
    area: row.area ?? row.areaM2,
    width: row.width ?? row.widthM,
    length: row.length ?? row.depth ?? row.lengthM,
    dimensions: row.dimensions ?? row.dims,
    note: row.note ?? row.description,
  }));
  const used = new Set();
  const rooms = defaultMeasurements.map(room => {
    const labels = [room.name, roomDetails[room.id]?.label, roomDetails[room.id]?.name].filter(Boolean).map(keyText);
    const match = supplied.find(row => (row.id === room.id || labels.includes(keyText(row.name))) && !used.has(row));
    if (!match) return room;
    used.add(match);
    return {
      ...room,
      width: match.width ?? room.width,
      length: match.length ?? room.length,
      dimensions: match.dimensions,
      note: room.id === 'balcony' && match.width == null ? room.note : match.note ?? room.note,
    };
  });
  return { rooms, custom: supplied.filter(row => !used.has(row)) };
}

function prepareFurniture(rows) {
  if (!Array.isArray(rows) || !rows.length) return defaultFurniture;
  const furniture = rows.filter(row => row != null).map(row => ({
    ...row,
    name: row.name ?? row.label ?? row.item ?? 'Zariadenie',
    room: row.room ?? row.zone,
    width: row.width ?? row.widthM,
    depth: row.depth ?? row.length ?? row.depthM,
    height: row.height ?? row.heightM,
    dimensions: row.dimensions ?? row.dims ?? row.size,
  }));
  const knownAliases = [
    [/pohov|sedack|sofa/, 'Modulová pohovka'],
    [/postel|\bbed\b/, 'Čalúnená posteľ'],
    [/satnik|wardrobe|vstavana skrina/, 'Vstavaná skriňa'],
    [/jedalensky stol|dining/, 'Jedálenský stôl'],
    [/konferencn|coffee/, 'Konferenčné stolíky'],
  ];
  const replaced = new Set(furniture.map(row => {
    const search = keyText([row.id, row.kind, row.name].filter(Boolean).join(' '));
    return keyText(knownAliases.find(([rule]) => rule.test(search))?.[1] ?? row.name);
  }));
  return [...furniture, ...defaultFurniture.filter(row => !replaced.has(keyText(row.name)))];
}

function furnitureSize(row) {
  if (typeof row.dimensions === 'string') return row.dimensions;
  const values = (Array.isArray(row.dimensions) ? row.dimensions : [row.width, row.depth, row.height]).map(numeric);
  if (values.length < 2 || !values.slice(0, 2).every(Number.isFinite)) return '—';
  return values.filter(Number.isFinite).map(n => count.format(n * 100)).join(' × ') + ' cm';
}

function font(pdf, family, size, color = ink, style = 'normal') {
  pdf.setFont(family, style);
  pdf.setFontSize(size);
  pdf.setTextColor(...color);
}

function text(pdf, value, x, y, settings) {
  pdf.text(printable(value), x, y, settings);
}

function rule(pdf, y, x = margin, width = bodyWidth) {
  pdf.setDrawColor(...border);
  pdf.setLineWidth(0.25);
  pdf.line(x, y, x + width, y);
}

function paragraph(pdf, value, x, y, width, { size = 9.5, color = muted, leading = 4.3, style = 'normal' } = {}) {
  font(pdf, 'BytSans', size, color, style);
  const lines = pdf.splitTextToSize(printable(value), width);
  lines.forEach((line, index) => pdf.text(line, x, y + index * leading));
  return y + lines.length * leading;
}

function fillPage(pdf) {
  pdf.setFillColor(...paper);
  pdf.rect(0, 0, pageWidth, pageHeight, 'F');
}

function section(pdf, category, title, subtitle) {
  pdf.addPage();
  fillPage(pdf);
  font(pdf, 'BytSans', 9.25, bronze, 'bold');
  text(pdf, category.toUpperCase(), margin, 21);
  font(pdf, 'BytSerif', 32, ink);
  text(pdf, title, margin, 39);
  if (subtitle) paragraph(pdf, subtitle, margin, 48, bodyWidth, { size: 9.8 });
  rule(pdf, 57);
}

function boundedPhoto(pdf, image, box, { crop = false } = {}) {
  if (!image) return false;
  try {
    const { x, y, w, h } = box;
    const info = pdf.getImageProperties(image);
    if (!info.width || !info.height) return false;
    const ratio = (crop ? Math.max : Math.min)(w / info.width, h / info.height);
    const width = info.width * ratio;
    const height = info.height * ratio;
    pdf.setFillColor(...tint);
    pdf.roundedRect(x, y, w, h, 1.6, 1.6, 'F');
    if (crop) {
      pdf.saveGraphicsState();
      try {
        pdf.roundedRect(x, y, w, h, 1.6, 1.6, null);
        pdf.clip();
        pdf.discardPath();
        pdf.addImage(image, info.fileType, x + (w - width) / 2, y + (h - height) / 2, width, height, undefined, 'FAST');
      } finally {
        pdf.restoreGraphicsState();
      }
    } else {
      pdf.addImage(image, info.fileType, x + (w - width) / 2, y + (h - height) / 2, width, height, undefined, 'FAST');
    }
    return true;
  } catch {
    return false;
  }
}

async function imageFrom(record) {
  const source = typeof record === 'string' || record instanceof Blob ? record
    : record?.dataUrl ?? record?.dataURI ?? record?.src ?? record?.url ?? record?.image ?? record?.blob ?? record?.canvas;
  if (typeof source === 'string' && /^data:image\/(?:png|jpe?g|webp);base64,/i.test(source)) return source;
  if (typeof source?.toDataURL === 'function') return source.toDataURL('image/jpeg', .93);
  if (source instanceof Blob && /^image\/(?:png|jpe?g|webp)$/i.test(source.type)) {
    if (typeof FileReader === 'undefined') {
      const bytes = new Uint8Array(await source.arrayBuffer());
      let binary = '';
      for (let index = 0; index < bytes.length; index += 0x2000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x2000));
      return 'data:' + source.type + ';base64,' + btoa(binary);
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(source);
    });
  }
  return null;
}

const planCss = `
  svg { fill: none; font-family: Arial, sans-serif; }
  .plan-base { fill: #e1d3bf; }
  .plan-area { fill: var(--zone-color, #e1d3bf); }
  .plan-wall { fill: #54483a; }
  .plan-furniture { fill: #aa9477; fill-opacity: .31; stroke: #806954; stroke-opacity: .54; stroke-width: .027; }
  .plan-glass { stroke: #638084; stroke-width: .084; }
  .plan-window-frame { stroke: #deebe3; stroke-width: .025; }
  .plan-door { stroke: #8c765f; stroke-width: .033; }
  text { fill: #352e27; text-anchor: middle; }
  .plan-room-name { font-size: .251px; font-weight: 700; }
  .plan-room-area { font-size: .217px; fill: #5d4d3d; font-weight: 700; }
  .plan-dimensions path, .plan-scale path { stroke: #80694d; stroke-width: .021; }
  .plan-dimensions text, .plan-scale text { font-size: .214px; font-weight: 700; }
`;

async function planImage(source) {
  if (typeof document === 'undefined') return typeof source === 'string' && source.startsWith('data:image/') ? source : null;
  if (typeof source === 'string' && source.startsWith('data:image/')) return source;
  let svg;
  if (typeof source === 'string') svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
  else if (source?.localName === 'svg') svg = source.cloneNode(true);
  else if (source?.querySelector) svg = source.querySelector('svg')?.cloneNode(true);
  if (svg?.localName !== 'svg' || svg.matches('.floor-map')) {
    const host = document.createElement('div');
    renderPlan(host);
    svg = host.firstElementChild;
  }
  const namespace = 'http://www.w3.org/2000/svg';
  const view = svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  const width = 1770;
  const height = view?.[2] > 0 && view?.[3] > 0 ? Math.round(width * view[3] / view[2]) : 1500;
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  const style = document.createElementNS(namespace, 'style');
  style.textContent = planCss;
  svg.prepend(style);
  svg.querySelectorAll('script, foreignObject').forEach(element => element.remove());
  const xml = new XMLSerializer().serializeToString(svg);
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.fillStyle = '#f5eee4';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0);
  return canvas.toDataURL('image/jpeg', .95);
}

function drawCover(pdf, variants, views) {
  fillPage(pdf);
  font(pdf, 'BytSans', 10, bronze, 'bold');
  text(pdf, 'INTERIÉROVÁ ŠTÚDIA', margin, 23);
  text(pdf, dateFormat.format(new Date()), pageWidth - margin, 23, { align: 'right' });
  font(pdf, 'BytSerif', 61);
  text(pdf, 'Byt 06', margin - .7, 54);
  font(pdf, 'BytSans', 12.2, muted, 'bold');
  text(pdf, 'Dispozícia, materiály a rozpočet', margin, 68);
  const main = views[0];
  const imageBox = { x: margin, y: 79, w: bodyWidth, h: 112 };
  if (!boundedPhoto(pdf, main?.image, imageBox, { crop: true })) {
    pdf.setFillColor(...tint);
    pdf.roundedRect(imageBox.x, imageBox.y, imageBox.w, imageBox.h, 2, 2, 'F');
    font(pdf, 'BytSerif', 22, bronze);
    text(pdf, 'Návrh interiéru', pageWidth / 2, 134, { align: 'center' });
  }
  if (main) {
    font(pdf, 'BytSans', 8.3, muted);
    text(pdf, main.title, margin, 197);
  }
  font(pdf, 'BytSans', 9.4, bronze, 'bold');
  text(pdf, variants.length === 1 ? 'VYBRANÝ NÁVRH' : 'VYBRANÉ NÁVRHY', margin, 209);
  text(pdf, areaValue(interiorArea) + ' interiér', pageWidth - margin, 209, { align: 'right' });
  font(pdf, 'BytSans', 8.4, muted);
  text(pdf, areaValue(balconyArea) + ' balkón', pageWidth - margin, 214, { align: 'right' });
  variants.slice(0, 4).forEach((variant, index) => {
    const y = 217 + index * 14;
    const floor = options.floor[variant.floor];
    const bath = options.bath[variant.bath];
    pdf.setFillColor(...floor.color);
    pdf.roundedRect(margin, y - 3.5, 4.8, 4.8, .55, .55, 'F');
    pdf.setFillColor(...bath.color);
    pdf.roundedRect(margin + 6, y - 3.5, 4.8, 4.8, .55, .55, 'F');
    font(pdf, 'BytSans', 10.4, ink, 'bold');
    text(pdf, variant.title, margin + 14, y);
    paragraph(pdf, `${floor.title} · ${bath.title} · ${lightLabels[variant.mode] ?? lightLabels.day}`, margin + 14, y + 5.1, bodyWidth - 14, { size: 8.5 });
  });
  if (variants.length > 4) {
    font(pdf, 'BytSans', 8.2, muted);
    text(pdf, 'Ďalšie návrhy sú uvedené v časti Materiály.', margin, 279);
  }
}

function tableHeader(pdf, columns, y) {
  pdf.setFillColor(...tint);
  pdf.roundedRect(margin, y, bodyWidth, 7.5, 1, 1, 'F');
  font(pdf, 'BytSans', 8.3, bronze, 'bold');
  let x = margin + 2.5;
  for (const column of columns) {
    text(pdf, column.label, column.right ? x + column.width - 5 : x, y + 5.05,
      column.right ? { align: 'right' } : undefined);
    x += column.width;
  }
  return y + 7.5;
}

function tableRow(pdf, columns, values, y, highlight = false) {
  const wrapped = columns.map((column, index) => {
    font(pdf, 'BytSans', 8.6, index === 0 ? ink : muted, (index === 0 || highlight) ? 'bold' : 'normal');
    return pdf.splitTextToSize(printable(values[index]) || '—', column.width - 5);
  });
  const height = Math.max(7.3, Math.max(...wrapped.map(cell => cell.length)) * 3.95 + 3.6);
  if (highlight) {
    pdf.setFillColor(...tint);
    pdf.rect(margin, y, bodyWidth, height, 'F');
  }
  let x = margin + 2.5;
  for (const [index, column] of columns.entries()) {
    font(pdf, 'BytSans', 8.6, index === 0 || highlight ? ink : muted, index === 0 || highlight ? 'bold' : 'normal');
    wrapped[index].forEach((line, row) => text(pdf, line, column.right ? x + column.width - 5 : x, y + 5 + row * 3.95,
      column.right ? { align: 'right' } : undefined));
    x += column.width;
  }
  rule(pdf, y + height);
  return y + height;
}

function drawPlan(pdf, image, { rooms, custom }) {
  section(pdf, 'Dispozícia', 'Pôdorys a rozmery', 'Kótovaný výrez bytu 06 s plochami miestností a balkóna z dodaného pôdorysu.');
  const box = { x: margin, y: 63, w: bodyWidth, h: 98 };
  const drewImage = boundedPhoto(pdf, image, box);
  if (!drewImage) {
    font(pdf, 'BytSans', 10.5, muted);
    text(pdf, 'Pôdorys sa v tomto exporte nepodarilo načítať.', margin, 72);
  }
  const columns = [
    { label: 'MIESTNOSŤ', width: 52 }, { label: 'PLOCHA', width: 28 },
    { label: 'ROZMERY', width: 37 }, { label: 'POZNÁMKA', width: 63 },
  ];
  const values = row => [row.name, areaValue(row.area), row.dimensions ?? lengthPair(row.width, row.length), row.note];
  let y = tableHeader(pdf, columns, drewImage ? 166 : 83);
  for (const row of rooms) y = tableRow(pdf, columns, values(row), y);
  y = tableRow(pdf, columns, ['Interiér spolu', areaValue(interiorArea), '', 'Balkón je vedený samostatne.'], y, true);
  paragraph(pdf, 'Pri zalomených priestoroch kóty opisujú hlavný rozsah, uvedené plochy vychádzajú z pôdorysu.', margin, y + 7, bodyWidth, { size: 8.6 });

  if (custom.length) {
    const customColumns = [{ ...columns[0], label: 'MERANIE' }, ...columns.slice(1)];
    const startPage = () => {
      section(pdf, 'Dispozícia', 'Vlastné merania', 'Hodnoty odčítané počas práce v 3D modeli.');
      return tableHeader(pdf, customColumns, 65);
    };
    y = startPage();
    for (const row of custom) {
      if (y > 258) y = startPage();
      y = tableRow(pdf, customColumns, values(row), y);
    }
  }
}

function drawGallery(pdf, views, variants) {
  if (!views.length) return;
  for (let index = 0; index < views.length; index += 2) {
    section(pdf, 'Vizualizácie', 'Pohľady interiéru', 'Zábery z 3D modelu s vybranými povrchmi a osvetlením.');
    views.slice(index, index + 2).forEach((view, position) => {
      const y = 64 + position * 109;
      boundedPhoto(pdf, view.image, { x: margin, y, w: bodyWidth, h: 88 });
      font(pdf, 'BytSans', 11, ink, 'bold');
      text(pdf, view.title, margin, y + 94.5);
      const variant = (Number.isInteger(view.variant) ? variants[view.variant] : undefined)
        ?? variants.find(item => item.id === view.variant || item.design === view.variant || item.title === view.variant)
        ?? (variants.length === 1 ? variants[0] : undefined);
      const metadata = [variant?.title, lightLabels[view.light ?? variant?.mode]].filter(Boolean).join(' · ');
      if (metadata) paragraph(pdf, metadata, margin, y + 99.9, bodyWidth, { size: 8.4 });
    });
  }
}

function drawFurniture(pdf, furniture) {
  section(pdf, 'Vybavenie', 'Zariadenie a kóty', 'Približné rozmery vybraných predmetov v 3D modeli, v poradí šírka × hĺbka × výška.');
  const columns = [
    { label: 'PREDMET', width: 53 }, { label: 'MIESTNOSŤ', width: 31 },
    { label: 'ROZMERY', width: 45 }, { label: 'POZNÁMKA', width: 51 },
  ];
  let y = tableHeader(pdf, columns, 64);
  for (const row of furniture) {
    if (y > 257) {
      section(pdf, 'Vybavenie', 'Zariadenie a kóty', 'Pokračovanie zoznamu prvkov a rozmerov modelu.');
      y = tableHeader(pdf, columns, 64);
    }
    const quantity = numeric(row.quantity);
    y = tableRow(pdf, columns, [
      row.name + (Number.isFinite(quantity) && quantity > 1 ? ` · ${count.format(quantity)} ks` : ''),
      row.room, furnitureSize(row), row.note,
    ], y);
  }
  if (y > 262) {
    section(pdf, 'Vybavenie', 'Podklad na zameranie');
    y = 63;
  }
  paragraph(pdf, 'Výrobné rozmery nábytku, otváranie dvierok, polohu odpadu a montážne odstupy treba overiť pri zameraní na mieste.', margin, y + 8, bodyWidth, { size: 8.8 });
}

function materialItems(variant) {
  const floor = options.floor[variant.floor];
  const bath = options.bath[variant.bath];
  const kitchen = designs[variant.overrides.kitchen] ?? variant.theme;
  const living = designs[variant.overrides.living] ?? variant.theme;
  return [
    ['Podlaha suchých miestností', floor.description, floor.color],
    ['Kúpeľňa', bath.description, bath.color],
    ['Stolárske prvky a doska', kitchen.joinery, [153, 130, 100]],
    ['Textílie', living.fabrics, [216, 202, 179]],
    ['Sanita a kov', 'Biela sanita v kúpeľni aj samostatnom WC. Mosadzné prvky a tmavé jemné kovanie.', [165, 137, 80]],
    ['Steny a strop', 'Svetlá matná omietka. Závesné, stropné a doplnkové svietidlá v teplej bielej.', [230, 220, 202]],
  ];
}

function drawMaterials(pdf, variant) {
  section(pdf, 'Povrchy', 'Materiály a paleta', variant.title);
  let y = 70;
  for (const [title, description, swatch] of materialItems(variant)) {
    pdf.setFillColor(...swatch);
    pdf.roundedRect(margin, y - 4, 11, 11, 1.4, 1.4, 'F');
    font(pdf, 'BytSans', 11, ink, 'bold');
    text(pdf, title, margin + 16, y);
    const end = paragraph(pdf, description, margin + 16, y + 6, bodyWidth - 18, { size: 9.7 });
    y = Math.max(y + 24, end + 12);
    rule(pdf, y - 9.4);
  }
  const lighting = [
    lightLabels[variant.mode] ?? lightLabels.day,
    Number.isFinite(variant.level) ? `intenzita ${count.format(variant.level)} %` : '',
    Number.isFinite(variant.warmth) ? `${count.format(4800 - 22 * variant.warmth)} K` : '',
  ].filter(Boolean).join(' · ');
  y = paragraph(pdf, lighting, margin, y + 1, bodyWidth, { size: 9.4, style: 'bold' });
  const mixed = Object.entries(variant.overrides).map(([room, design]) => `${roomDetails[room].name} · ${designs[design].name}`);
  if (mixed.length) y = paragraph(pdf, mixed.join(' / '), margin, y + 1, bodyWidth, { size: 8.7 });
  paragraph(pdf, 'Farby zodpovedajú digitálnemu návrhu. Konkrétny dekor a odtieň sa dajú potvrdiť porovnaním fyzických vzoriek v konkrétnom osvetlení.', margin, y + 3, bodyWidth, { size: 9 });
}

function detailSwatch(value) {
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) return null;
  return [1, 3, 5].map(index => parseInt(value.slice(index, index + 2), 16));
}

function prepareDetailCard(pdf, group, width) {
  const rows = group.rows.map(row => {
    const swatch = detailSwatch(row.swatch);
    font(pdf, 'BytSans', 8.1, muted);
    const label = pdf.splitTextToSize(printable(row.field), width - 10);
    font(pdf, 'BytSans', 9.4, ink, 'bold');
    const choice = pdf.splitTextToSize(printable(row.choice), width - (swatch ? 16 : 10));
    return { label, choice, swatch, height: label.length * 3.55 + choice.length * 4.0 + 2 };
  });
  return { title: group.title, rows, height: rows.reduce((height, row) => height + row.height, 16.5) };
}

function drawDetailCard(pdf, card, x, y, width) {
  pdf.setFillColor(...tint);
  pdf.roundedRect(x, y, width, card.height, 1.4, 1.4, 'F');
  font(pdf, 'BytSans', 11, bronze, 'bold');
  text(pdf, card.title, x + 5, y + 8);
  rule(pdf, y + 10.5, x + 5, width - 10);
  let baseline = y + 15;
  for (const row of card.rows) {
    font(pdf, 'BytSans', 8.1, muted);
    row.label.forEach((line, index) => text(pdf, line, x + 5, baseline + index * 3.55));
    const choiceY = baseline + row.label.length * 3.55;
    let choiceX = x + 5;
    if (row.swatch) {
      pdf.setFillColor(...row.swatch);
      pdf.roundedRect(choiceX, choiceY - 2.6, 3.5, 3.5, .55, .55, 'F');
      choiceX += 5.4;
    }
    font(pdf, 'BytSans', 9.4, ink, 'bold');
    row.choice.forEach((line, index) => text(pdf, line, choiceX, choiceY + index * 4.0));
    baseline += row.height;
  }
}

function drawDetails(pdf, variant) {
  if (!variant.details.length) return;
  const gap = 7;
  const width = (bodyWidth - gap) / 2;
  const start = 65;
  const bottom = 277;
  const startPage = () => section(pdf, 'Prispôsobenie', 'Detaily podľa miestností', variant.title);
  const cards = variant.details.map(group => prepareDetailCard(pdf, group, width));
  startPage();
  let y = start;
  for (let index = 0; index < cards.length; index += 2) {
    const pair = cards.slice(index, index + 2);
    const height = Math.max(...pair.map(card => card.height));
    if (y > start && y + height > bottom) {
      startPage();
      y = start;
    }
    pair.forEach((card, column) => drawDetailCard(pdf, card, margin + column * (width + gap), y, width));
    y += height + gap;
  }
}

const floorArea = ['living', 'bedroom', 'hall'].reduce((sum, room) => sum + documentedArea(room), 0);
const orderedFloor = Math.ceil(floorArea * 1.08);
const assumedWetTileArea = 20;
const reserveRate = .12;

function budgetEntries({ floor, bath, theme, overrides }) {
  const floorRate = options.floor[floor].rate;
  const bathRate = options.bath[bath].rate;
  return [
    { name: 'Lamelová podlaha, materiál', scope: `${orderedFloor} m² vrátane prerezov`, range: floorRate.map(value => value * orderedFloor) },
    { name: 'Pokládka a sokle', scope: `${unit.format(floorArea)} m² suchej podlahy`, range: [620, 1170] },
    { name: 'Príprava povrchov a maľovanie', scope: 'Steny a stropy, súbor', range: [850, 1770] },
    { name: 'Kuchynská linka na mieru', scope: 'Dve ramená a montáž', range: (designs[overrides.kitchen] ?? theme).cabinet },
    { name: 'Doska a drez', scope: 'Doska, drez a batéria', range: [490, 1000] },
    { name: 'Kuchynské spotrebiče', scope: 'Vstavaný súbor', range: [1450, 2500] },
    { name: 'Jedálenský nábytok', scope: 'Stôl a stoličky', range: [450, 920] },
    { name: 'Nábytok do obývačky', scope: 'Sedačka, TV skrinka, stolíky', range: [1400, 2850] },
    { name: 'Nábytok do spálne', scope: 'Posteľ, matrac a šatník', range: [2350, 4200] },
    { name: 'Nábytok do vstupu', scope: 'Sedacia skrinka a kovanie', range: [420, 940] },
    { name: 'Obklady a dlažba', scope: `Približne ${assumedWetTileArea} m² pre kúpeľňu a WC`, range: bathRate.map(value => value * assumedWetTileArea) },
    { name: 'Hydroizolácia a kladenie', scope: 'Práce v kúpeľni a samostatnom WC', range: [1170, 2350] },
    { name: 'Sanita kúpeľne a montáž', scope: 'Kompaktná vaňa, umývadlo a batérie', range: [1000, 2150] },
    { name: 'Sanita WC a montáž', scope: 'Závesná misa a malé umývadlo', range: [460, 1050] },
    { name: 'Osvetlenie, textílie, doplnky', scope: 'Svietidlá a voľné vybavenie', range: [800, 1720] },
  ];
}

function totalBudget(variant) {
  const entries = budgetEntries(variant);
  const base = entries.reduce(([low, high], { range }) => [low + range[0], high + range[1]], [0, 0]);
  const reserve = base.map(value => Math.round(value * reserveRate));
  return { entries, base, reserve, total: base.map((value, index) => value + reserve[index]) };
}

export function summarizeBudget(preferences) {
  return variantsFrom(preferences).map(variant => {
    const { entries, base, reserve, total: [minimum, maximum] } = totalBudget(variant);
    return {
      title: variant.title,
      design: variant.design,
      minimum,
      maximum,
      range: `${currency.format(minimum)} – ${currency.format(maximum)}`,
      currency: 'EUR',
      entries,
      subtotal: base,
      reserve,
    };
  });
}

function drawBudget(pdf, variant) {
  section(pdf, 'Rozpočet', 'Orientačný rozpočet', variant.title + ' · Modelované rozpätie interiéru v eurách');
  const columns = [
    { label: 'POLOŽKA', width: 66 }, { label: 'ROZSAH', width: 60 },
    { label: 'OD', width: 26, right: true }, { label: 'DO', width: 28, right: true },
  ];
  let y = tableHeader(pdf, columns, 64);
  const amount = ({ name, scope, range }) => [name, scope, ...range.map(value => currency.format(value))];
  const { entries, base, reserve, total } = totalBudget(variant);
  for (const item of entries) y = tableRow(pdf, columns, amount(item), y);
  for (const item of [
    { name: 'Medzisúčet', scope: 'Pred rezervou', range: base },
    { name: 'Rezerva 12 %', scope: 'Na zmeny a nepredvídané výdavky', range: reserve },
    { name: 'Odhad spolu', scope: 'Vrátane rezervy', range: total },
  ]) y = tableRow(pdf, columns, amount(item), y, true);
  y = paragraph(pdf, 'Kalkulácia používa modelové jednotkové náklady a predpokladané množstvá. Skutočnú cenu, daň, dopravu a presný rozsah prác určia ponuky dodávateľov.', margin, y + 7, bodyWidth, { size: 8.7 });
  paragraph(pdf, 'Voliteľné zariadenie balkóna, malý bistro stolík a stolček, má samostatný odhad 180 až 560 €.', margin, y + 1.9, bodyWidth, { size: 8.7 });
}

function footers(pdf) {
  const pages = pdf.getNumberOfPages();
  for (let index = 1; index <= pages; index++) {
    pdf.setPage(index);
    rule(pdf, 284);
    font(pdf, 'BytSans', 8.2, muted, 'bold');
    text(pdf, 'BYT 06', margin, 289.5);
    font(pdf, 'BytSans', 8, muted);
    text(pdf, 'Interiérová štúdia', margin + 20, 289.5);
    text(pdf, `${index} / ${pages}`, pageWidth - margin, 289.5, { align: 'right' });
  }
}

export async function buildReport({ preferences, views = [], planSvg, measurements, furniture } = {}) {
  const variants = variantsFrom(preferences);
  const dimensions = prepareMeasurements(measurements);
  const objects = prepareFurniture(furniture);
  const [plan, photographs] = await Promise.all([
    planImage(planSvg).catch(() => null),
    Promise.all(views.map(async (view, index) => {
      const image = await imageFrom(view).catch(() => null);
      if (!image) return null;
      return {
        image, title: view?.title ?? view?.name ?? view?.roomLabel ?? (roomDetails[view?.room]?.name || view?.room) ?? `Pohľad ${index + 1}`,
        variant: view?.variant ?? view?.design ?? view?.preferences?.design,
        light: view?.light ?? view?.lighting ?? view?.preferences?.lighting,
      };
    })),
  ]);
  const availableViews = photographs.filter(Boolean);
  const pdf = new pdfModule.jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  pdf.addFileToVFS('BytSans-Regular.ttf', reportSans);
  pdf.addFont('BytSans-Regular.ttf', 'BytSans', 'normal');
  pdf.addFileToVFS('BytSans-Bold.ttf', reportBold);
  pdf.addFont('BytSans-Bold.ttf', 'BytSans', 'bold');
  pdf.addFileToVFS('BytSerif-Regular.ttf', reportSerif);
  pdf.addFont('BytSerif-Regular.ttf', 'BytSerif', 'normal');
  pdf.setProperties({ title: 'Byt 06 · Interiérový návrh', subject: 'Pôdorys, vizualizácie, materiály a orientačný rozpočet', author: 'Byt 06', creator: 'Interaktívna prehliadka Byt 06' });
  pdf.setDisplayMode('fullpage', 'continuous', 'UseNone');
  drawCover(pdf, variants, availableViews);
  drawPlan(pdf, plan, dimensions);
  drawGallery(pdf, availableViews, variants);
  drawFurniture(pdf, objects);
  for (const variant of variants) {
    drawMaterials(pdf, variant);
    drawDetails(pdf, variant);
    drawBudget(pdf, variant);
  }
  footers(pdf);
  return pdf.output('blob');
}

export async function downloadReport({ filename = 'Byt-06-navrh.pdf', ...payload } = {}) {
  const blob = await buildReport(payload);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = /\.pdf$/i.test(filename) ? filename : filename + '.pdf';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return blob;
}
