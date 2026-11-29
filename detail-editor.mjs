import { detailGroups } from './detail-options.mjs';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function createDetailEditor({ getValues, getDesignLabel, apply, preview, currentZone }) {
  const panel = document.getElementById('detail-tools');
  const zones = document.getElementById('detail-zone');
  const fields = document.getElementById('detail-fields');
  const reset = document.getElementById('detail-reset');
  const status = document.getElementById('detail-status');
  const shortcut = document.getElementById('detail-shortcut');
  const view = document.getElementById('detail-view');
  if (!panel || !zones || !fields || !reset) return;

  const defaultOption = { id: '', label: 'Podľa návrhu' };
  const controls = new Map();
  let group = detailGroups[0];
  let explicitlyOpened = false;

  const say = message => { if (status) status.textContent = message; };
  const countLabel = count => count === 1 ? '1 vlastná úprava' : `${count} ${count < 5 ? 'vlastné úpravy' : 'vlastných úprav'}`;

  function sync() {
    const values = getValues();
    let count = 0;
    for (const [key, buttons] of controls) {
      const selected = values[key] ?? '';
      if (selected) count++;
      for (const [id, button] of buttons) button.setAttribute('aria-pressed', String(id === selected));
    }
    reset.disabled = count === 0;
    const design = getDesignLabel(group.id);
    say(count ? `${design} · ${countLabel(count)}` : design);
  }

  function choose(key, id) {
    const values = getValues();
    if ((values[key] ?? '') === id) return;
    const next = { ...values };
    if (id) next[key] = id;
    else delete next[key];
    const saved = apply(next, group.id);
    sync();
    if (!saved) say('Úprava je dostupná počas tejto návštevy.');
  }

  function show(next) {
    group = next;
    zones.value = group.id;
    controls.clear();
    fields.replaceChildren(...group.fields.map(({ key, label, options }) => {
      const item = element('fieldset', 'detail-field');
      item.append(element('legend', 'detail-field-name', label));
      const choices = element('div', 'detail-choices');
      const buttons = new Map();
      for (const { id, label, swatch } of [defaultOption, ...options]) {
        const button = element('button', 'detail-choice');
        button.type = 'button';
        const tile = element('span', 'detail-swatch');
        tile.setAttribute('aria-hidden', 'true');
        if (swatch) tile.style.setProperty('--detail-swatch', swatch);
        else button.classList.add('is-default');
        button.append(tile, element('span', 'detail-choice-label', label));
        button.addEventListener('click', () => choose(key, id));
        button.dataset.detailKey = key;
        button.dataset.detailValue = id;
        buttons.set(id, button);
        choices.append(button);
      }
      controls.set(key, buttons);
      item.append(choices);
      return item;
    }));
    sync();
  }

  zones.replaceChildren(...detailGroups.map(({ id, label }) => {
    const option = element('option', '', label);
    option.value = id;
    return option;
  }));
  zones.addEventListener('change', () => {
    const next = detailGroups.find(({ id }) => id === zones.value);
    if (!next) return;
    explicitlyOpened = true;
    show(next);
    preview(group.id, { walkOnly: true });
  });
  const syncDisclosure = () => shortcut?.setAttribute('aria-expanded', String(Boolean(panel.open)));
  panel.addEventListener('toggle', syncDisclosure);
  syncDisclosure();
  shortcut?.addEventListener('click', () => {
    if (!explicitlyOpened) {
      const zone = currentZone();
      show(detailGroups.find(({ id }) => id === zone && id !== 'living') ?? detailGroups[0]);
      preview(group.id, { walkOnly: true });
      explicitlyOpened = true;
    }
    panel.open = true;
    zones.focus();
    panel.scrollIntoView?.({ block: 'nearest' });
  });
  view?.addEventListener('click', () => preview(group.id, { scroll: true }));
  reset.addEventListener('click', () => {
    const next = { ...getValues() };
    for (const { key } of group.fields) delete next[key];
    const saved = apply(next, group.id);
    sync();
    if (!saved) say('Úprava je dostupná počas tejto návštevy.');
  });
  show(group);
  return { sync };
}
