import { normalizeDetails } from './detail-options.mjs';

export const designs = {
  quiet: { name: 'Tichý dub', floor: 'light', bath: 'sand' },
  atelier: { name: 'Mestský ateliér', floor: 'smoked', bath: 'wine' },
  botanical: { name: 'Olivový pokoj', floor: 'natural', bath: 'navy' },
};
export const zones = ['living', 'kitchen', 'bedroom', 'bathroom', 'wc', 'hall'];
export const floorNames = { light: 'Svetlý dub', natural: 'Prírodný dub', smoked: 'Dymový dub' };
export const bathNames = { sand: 'Pieskový kameň', wine: 'Bordová', navy: 'Polnočná modrá' };
export const lightNames = { day: 'Denné', soft: 'Zamračené', evening: 'Večerné' };
const key = 'byt-06-studio-v1';
const enumValue = (value, choices, fallback) => Object.hasOwn(choices, value) ? value : fallback;
const percent = (value, low, high, fallback) => Number.isFinite(value) ? Math.max(low, Math.min(high, Math.round(value))) : fallback;

export function normalizeStudio(value) {
  const design = enumValue(value?.design, designs, 'quiet');
  const overrides = {};
  const fixtureOff = {};
  const furniture = {};
  const furnitureModels = {};
  for (const id of zones) {
    const room = enumValue(value?.overrides?.[id], designs);
    if (room) overrides[id] = room;
    if (value?.fixtureOff?.[id] === true) fixtureOff[id] = true;
  }
  for (const [id, disabled] of Object.entries(value?.fixtureOff ?? {}).slice(0, 32)) {
    if (disabled === true && /^lamp-[a-z0-9-]{1,28}$/.test(id)) fixtureOff[id] = true;
  }
  for (const id of ['sofa', 'dining', 'coffee', 'bed']) {
    const position = value?.furniture?.[id];
    if (typeof position === 'string' && /^[a-z0-9-]{1,30}$/.test(position)) furniture[id] = position;
  }
  for (const [id, model] of Object.entries(value?.furnitureModels ?? {}).slice(0, 20)) {
    if (/^[a-z][a-z0-9-]{1,27}$/.test(id) && typeof model === 'string' && /^[a-z0-9-]{1,24}$/.test(model)) furnitureModels[id] = model;
  }
  return {
    design, overrides, fixtureOff, furniture, furnitureModels, details: normalizeDetails(value?.details),
    floor: enumValue(value?.floor, floorNames, designs[design].floor),
    bath: enumValue(value?.bath, bathNames, designs[design].bath),
    light: enumValue(value?.light, lightNames, 'day'),
    level: percent(value?.level, 0, 200, 100),
    warmth: percent(value?.warmth, 0, 100, 50),
    quality: ['auto', 'high', 'ultra', 'lite'].includes(value?.quality) ? value.quality : 'auto',
  };
}

export function loadStudio() {
  try {
    const current = JSON.parse(localStorage.getItem(key));
    const previousStudio = current ? null : JSON.parse(localStorage.getItem('byt-07-studio-v3'));
    const previous = current || previousStudio ? null : JSON.parse(localStorage.getItem('byt-07-varianty-v2') ?? localStorage.getItem('byt-07-varianty-v1'));
    const stored = current ?? previousStudio;
    const saved = Array.isArray(stored?.saved) ? stored.saved.slice(0, 16).flatMap(entry => {
      if (!entry || typeof entry.id !== 'string' || typeof entry.name !== 'string') return [];
      return [{ id: entry.id.slice(0, 80), name: entry.name.trim().slice(0, 64), preferences: normalizeStudio(entry.preferences) }];
    }) : [];
    return { settings: normalizeStudio(stored?.settings ?? previous), saved };
  } catch {
    return { settings: normalizeStudio(), saved: [] };
  }
}

export function storeStudio(settings, saved) {
  try {
    localStorage.setItem(key, JSON.stringify({ settings: normalizeStudio(settings), saved }));
    return true;
  } catch {
    return false;
  }
}
