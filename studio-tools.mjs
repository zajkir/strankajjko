import { designs, normalizeStudio } from './studio.mjs';
import { roomDetails } from './plan.mjs';

const byId = id => document.getElementById(id);
const element = (tag, text, attrs = {}) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};
const listen = (id, kind, handle) => byId(id)?.addEventListener(kind, handle);

export function updatePlanFurniture(furniture) {
  for (const root of document.querySelectorAll('#plan-host svg, #mini-plan-host svg')) {
    const layer = root.querySelector('[data-layout-furniture]');
    if (!layer) continue;
    const outlines = [];
    for (const item of furniture) {
      if (!Array.isArray(item.footprint) || item.footprint.length !== 4 || !item.footprint.every(Number.isFinite)) continue;
      const [x0, z0, x1, z1] = item.footprint;
      if (x1 <= x0 || z1 <= z0) continue;
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('class', 'plan-furniture');
      rect.setAttribute('data-measure-furniture', '');
      rect.setAttribute('x', x0);
      rect.setAttribute('y', z0);
      rect.setAttribute('width', x1 - x0);
      rect.setAttribute('height', z1 - z0);
      rect.setAttribute('rx', '.08');
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = item.label ?? item.id;
      rect.append(title);
      outlines.push(rect);
    }
    layer.replaceChildren(...outlines);
  }
}

export function planForExport(plan) {
  if (!plan) return '';
  const copy = plan.cloneNode(true);
  copy.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', '1280');
  copy.setAttribute('height', '1221');
  copy.querySelectorAll('[data-measure-shapes], [data-measurements], .measurement-overlay').forEach(node => node.remove());
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = `
    svg{font-family:Arial,sans-serif;stroke:none;fill:none} .plan-base{fill:#e6dbc9}
    .plan-area{fill:var(--zone-color,#e9dfce)} .plan-wall{fill:#554b42}
    .plan-furniture{fill:#b09a7e55;stroke:#88735e;stroke-width:.022}
    .plan-glass{stroke:#6b8588;stroke-width:.09}.plan-window-frame{stroke:#c8d6d1;stroke-width:.027}
    .plan-door{stroke:#917c67;stroke-width:.032}text{text-anchor:middle;fill:#393126}
    .plan-room-name{font-weight:700;font-size:.236px}.plan-room-area{font-size:.21px;fill:#6c5d4e}
    .plan-dimensions path,.plan-scale path{stroke:#7b6a56;stroke-width:.020}
    .plan-dimensions text,.plan-scale text{font-weight:700;font-size:.20px}
  `;
  copy.prepend(style);
  return new XMLSerializer().serializeToString(copy);
}

export function createStudioTools({ settings, saved, store, onChange, getFurniture, focusFurniture,
  changeFurniture, changeFurnitureModel, getFixtures, interactions, toggleObject, getMode, compare, capture, report }) {
  const status = byId('tool-status');
  let messageTimer;
  const notify = message => {
    if (!status) return;
    clearTimeout(messageTimer);
    status.textContent = message;
    messageTimer = setTimeout(() => { status.textContent = ''; }, 9500);
  };
  const objectButtons = new Map();
  const target = byId('furniture-target');
  const positions = byId('furniture-position');
  const models = byId('furniture-model');
  const list = byId('saved-combinations');
  const room = byId('combination-room');
  const override = byId('combination-design');
  const fixture = byId('fixture-zone');
  const fixtureButton = byId('fixture-toggle');
  const lightTarget = byId('fixture-light');
  let busy = false;
  let compareQueued = false;

  function selectOptions(select, choices, current) {
    if (!select) return;
    select.replaceChildren(...choices.map(({ id, label }) => element('option', label, { value: id })));
    if (choices.some(item => item.id === current)) select.value = current;
  }

  function syncFurniture() {
    const objects = getFurniture();
    const movable = objects.filter(item => item.options?.length || item.models?.length);
    const chosen = movable.find(item => item.id === target?.value) ?? movable[0];
    if (target && [...target.options].map(option => option.value).join(',') !== movable.map(item => item.id).join(',')) {
      selectOptions(target, movable, chosen?.id);
    }
    selectOptions(positions, chosen?.options ?? [], chosen?.current);
    if (positions) positions.disabled = !chosen?.options?.length;
    selectOptions(models, chosen?.models ?? [], chosen?.model);
    if (models) models.disabled = !chosen?.models?.length;
    const reset = byId('furniture-reset');
    if (reset) reset.disabled = !chosen;
    const size = byId('furniture-status');
    if (size) size.textContent = chosen?.dimensions?.length ? `${chosen.dimensions.map(value => Math.round(value * 100)).join(' × ')} cm · šírka × hĺbka × výška` : '';
    updatePlanFurniture(objects);
  }

  function syncRoom() {
    if (override && room) override.value = settings.overrides[room.value] ?? 'auto';
    const detail = byId('combination-summary');
    if (detail) {
      const all = Object.entries(settings.overrides).map(([zone, id]) => `${roomDetails[zone].name} · ${designs[id].name}`);
      detail.textContent = all.length ? all.join('  /  ') : 'Všetky miestnosti používajú hlavný návrh.';
    }
  }

  function syncLights() {
    for (const [key, value, title] of [
      ['level', settings.level, `${settings.level} %`],
      ['warmth', settings.warmth, `${Math.round(4800 - 22 * settings.warmth)} K`],
    ]) {
      const input = byId(`light-${key}`);
      if (input) input.value = String(value);
      const label = byId(`light-${key}-value`);
      if (label) label.textContent = title;
    }
    if (fixture && fixtureButton) {
      const lights = getFixtures(fixture.value);
      const selectedLight = lightTarget?.value || 'all';
      selectOptions(lightTarget, [{ id: 'all', label: 'Všetky svietidlá' }, ...lights], selectedLight);
      const lit = !settings.fixtureOff[fixture.value] && (lightTarget?.value !== 'all'
        ? !settings.fixtureOff[lightTarget?.value] : lights.some(light => !settings.fixtureOff[light.id]));
      fixtureButton.setAttribute('aria-pressed', String(lit));
      fixtureButton.textContent = lit ? 'Zhasnúť' : 'Rozsvietiť';
    }
    const quality = byId('quality-setting');
    if (quality) quality.value = settings.quality;
  }

  function syncObjects() {
    for (const entry of interactions) {
      const button = objectButtons.get(entry.id);
      const open = entry.getOpen?.() ?? entry.open ?? false;
      button?.setAttribute('aria-pressed', String(open));
      if (button) button.textContent = `${entry.label} · ${open ? 'zavrieť' : 'otvoriť'}`;
    }
  }

  function syncSaved() {
    if (!list) return;
    const contents = saved.map(entry => {
      const row = element('li');
      const open = element('button', entry.name, { type: 'button', class: 'saved-open' });
      open.addEventListener('click', () => {
        Object.assign(settings, normalizeStudio(entry.preferences));
        onChange('load');
        notify(`Načítaný návrh ${entry.name}.`);
      });
      const remove = element('button', 'Odstrániť', { type: 'button', class: 'saved-remove', 'aria-label': `Odstrániť návrh ${entry.name}` });
      remove.addEventListener('click', () => {
        const index = saved.findIndex(candidate => candidate.id === entry.id);
        if (index >= 0) saved.splice(index, 1);
        store();
        syncSaved();
      });
      row.append(open, remove);
      return row;
    });
    if (!contents.length) contents.push(element('li', 'Zatiaľ bez uloženého návrhu.', { class: 'saved-empty' }));
    list.replaceChildren(...contents);
  }

  function sync() { syncRoom(); syncFurniture(); syncLights(); syncObjects(); }

  function run(action, working, complete, control) {
    if (busy) return;
    busy = true;
    if (control) control.disabled = true;
    notify(working);
    function unlock() {
      busy = false;
      if (control) control.disabled = false;
      if (!compareQueued) return;
      compareQueued = false;
      if (getMode() === 'compare') startCompare();
    }
    setTimeout(async () => {
      try {
        await action();
        notify(complete);
      } catch (error) {
        console.error(error);
        notify('Operáciu sa nepodarilo dokončiť. Skús ju spustiť znova.');
      } finally {
        unlock();
        sync();
      }
    }, 35);
  }

  function startCompare() {
    if (busy) { compareQueued = true; return; }
    const left = byId('compare-left-design')?.value ?? 'quiet';
    const right = byId('compare-right-design')?.value ?? 'atelier';
    const state = byId('compare-status');
    run(async () => {
      if (state) state.textContent = 'Vykresľujem oba návrhy…';
      try {
        const result = await compare(left, right);
        if (compareQueued || getMode() !== 'compare') return;
        for (const [side, source] of [['left', result.left], ['right', result.right]]) {
          const image = byId(`compare-${side}-image`);
          if (image) { image.src = source; image.alt = designs[side === 'left' ? left : right].name; }
        }
        if (state) state.textContent = result.repositioned ? 'Spoločný uhol je v bezpečnej polohe mimo nábytku.' : 'Rovnaký uhol a rovnaké svetlo.';
      } catch (error) {
        if (state) state.textContent = 'Pohľady sa nepodarilo vykresliť.';
        throw error;
      }
    }, 'Pripravujem porovnanie.', 'Porovnanie je pripravené.', byId('compare-refresh'));
  }

  listen('combination-room', 'change', syncRoom);
  listen('combination-apply', 'click', () => {
    if (!room?.value || !override) return;
    if (override.value === 'auto') delete settings.overrides[room.value];
    else if (Object.hasOwn(designs, override.value)) settings.overrides[room.value] = override.value;
    onChange('combination');
    notify(`${roomDetails[room.value].name} · ${designs[settings.overrides[room.value] ?? settings.design].name}.`);
  });
  listen('save-combination', 'click', () => {
    if (saved.length >= 16) { notify('Miesto je pre 16 návrhov. Pred uložením odstráň jeden uložený návrh.'); return; }
    const field = byId('combination-name');
    const name = field?.value?.trim().slice(0, 64) || `Vlastný návrh ${saved.length + 1}`;
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${saved.length}`;
    saved.unshift({ name, id, preferences: normalizeStudio(settings) });
    if (field) field.value = '';
    const persisted = store();
    syncSaved();
    notify(persisted ? `Uložený návrh ${name}.` : `Návrh ${name} je dostupný počas tejto návštevy.`);
  });
  listen('furniture-shortcut', 'click', () => {
    const drawer = byId('scene-tools');
    if (drawer) drawer.open = true;
    target?.focus();
    target?.scrollIntoView?.({ block: 'nearest' });
  });
  listen('furniture-target', 'change', () => {
    syncFurniture();
    if (target?.value) focusFurniture?.(target.value);
  });
  listen('furniture-position', 'change', () => {
    if (!target?.value || !positions?.value) return;
    const changed = changeFurniture(target.value, positions.value);
    syncFurniture();
    notify(changed ? 'Poloha nábytku bola upravená.' : 'Táto poloha by zablokovala priestor. Vyber inú polohu.');
  });
  listen('furniture-model', 'change', () => {
    if (!target?.value || !models?.value) return;
    const changed = changeFurnitureModel(target.value, models.value);
    syncFurniture();
    notify(changed ? 'Model nábytku bol vymenený.' : 'Tento model sa do vybratej polohy nevojde.');
  });
  listen('furniture-reset', 'click', () => {
    if (!target?.value) return;
    changeFurniture(target.value, null);
    syncFurniture();
    notify('Nábytok je v polohe podľa návrhu.');
  });

  for (const key of ['level', 'warmth']) listen(`light-${key}`, 'input', event => {
    settings[key] = Number(event.target.value);
    onChange('light');
  });
  listen('fixture-zone', 'change', syncLights);
  listen('fixture-light', 'change', syncLights);
  listen('fixture-toggle', 'click', () => {
    if (!fixture?.value) return;
    const key = fixture.value;
    const lights = getFixtures(key);
    const id = lightTarget?.value || 'all';
    if (id === 'all') {
      const lit = !settings.fixtureOff[key] && lights.some(light => !settings.fixtureOff[light.id]);
      if (lit) settings.fixtureOff[key] = true;
      else {
        delete settings.fixtureOff[key];
        for (const light of lights) delete settings.fixtureOff[light.id];
      }
    } else if (settings.fixtureOff[key]) {
      delete settings.fixtureOff[key];
      for (const light of lights) settings.fixtureOff[light.id] = light.id !== id;
    } else if (settings.fixtureOff[id]) delete settings.fixtureOff[id];
    else settings.fixtureOff[id] = true;
    onChange('light');
  });
  listen('quality-setting', 'change', event => {
    settings.quality = event.target.value;
    onChange('quality');
  });
  listen('compare-refresh', 'click', startCompare);
  for (const id of ['compare-left-design', 'compare-right-design']) listen(id, 'change', () => { if (getMode() === 'compare') startCompare(); });
  for (const id of ['export-png', 'capture-view']) listen(id, 'click', event => run(capture, 'Vykresľujem snímku.', 'Snímka sa sťahuje.', event.currentTarget));
  listen('export-pdf', 'click', event => run(report, 'Vykresľujem podklady do PDF.', 'PDF sa sťahuje.', event.currentTarget));

  const actions = byId('object-actions');
  if (actions) {
    for (const entry of interactions) {
      const button = element('button', entry.label, { type: 'button', class: 'object-action', 'aria-pressed': 'false' });
      button.addEventListener('click', () => toggleObject(entry));
      actions.append(button);
      objectButtons.set(entry.id, button);
    }
  }
  syncSaved();
  sync();
  return { sync, syncObjects, syncLights, startCompare, notify };
}
