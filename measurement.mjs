import { withinPlan } from './plan.mjs';

const svgNamespace = 'http://www.w3.org/2000/svg';
const formatter = new Intl.NumberFormat('sk-SK', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const measuredModes = new Set(['plan', 'walk', 'overview']);

function svgElement(doc, name, attributes = {}) {
  const element = doc.createElementNS(svgNamespace, name);
  setAttributes(element, attributes);
  return element;
}

function setAttributes(element, attributes) {
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
}

function makeOverlay(container, plan) {
  const doc = container.ownerDocument;
  const foreground = plan ? '#633e23' : '#ffda92';
  const halo = plan ? '#fff4df' : '#241915';
  const scale = plan ? 0.035 : 2;
  const group = svgElement(doc, 'g', { 'data-measure-shapes': '', 'aria-hidden': 'true', 'pointer-events': 'none' });
  const shadow = svgElement(doc, 'line', { stroke: halo, 'stroke-width': scale * 3.1, 'stroke-linecap': 'round' });
  const line = svgElement(doc, 'line', { stroke: foreground, 'stroke-width': scale, 'stroke-linecap': 'round' });
  const first = svgElement(doc, 'circle', { r: scale * 2.3, fill: halo, stroke: foreground, 'stroke-width': scale });
  const second = first.cloneNode();
  const cursor = svgElement(doc, 'circle', { r: scale * 3.4, fill: 'none', stroke: foreground, 'stroke-width': scale, 'stroke-dasharray': `${scale * 1.65} ${scale}` });
  const label = svgElement(doc, 'text', {
    'text-anchor': 'middle',
    style: `font-size:${plan ? '0.27px' : '16px'};font-weight:800;fill:${foreground};stroke:${halo};stroke-width:${scale * 2}px;paint-order:stroke;stroke-linejoin:round;`,
  });
  group.append(shadow, line, first, second, label, cursor);
  container.append(group);
  return { group, shadow, line, first, second, label, cursor, plan };
}

function paintOverlay(overlay, points, marker, distance) {
  const [from, to] = points;
  overlay.group.setAttribute('display', from || to || marker ? '' : 'none');
  for (const [element, point] of [[overlay.first, from], [overlay.second, to], [overlay.cursor, marker]]) {
    element.setAttribute('display', point ? '' : 'none');
    if (point) setAttributes(element, { cx: point[0], cy: point[1] });
  }
  const complete = from && to;
  for (const line of [overlay.shadow, overlay.line]) {
    line.setAttribute('display', complete ? '' : 'none');
    if (complete) setAttributes(line, { x1: from[0], y1: from[1], x2: to[0], y2: to[1] });
  }
  overlay.label.setAttribute('display', complete ? '' : 'none');
  if (complete) {
    setAttributes(overlay.label, { x: (from[0] + to[0]) * 0.5, y: (from[1] + to[1]) * 0.5 - (overlay.plan ? 0.16 : 10) });
    overlay.label.textContent = `${formatter.format(distance)} m`;
  }
}

function rectData(svg) {
  return [...svg.querySelectorAll('.plan-wall, [data-measure-furniture]')].map(rect => {
    const x = Number(rect.getAttribute('x') ?? 0);
    const z = Number(rect.getAttribute('y') ?? 0);
    const width = Number(rect.getAttribute('width'));
    const depth = Number(rect.getAttribute('height'));
    return [x, z, x + width, z + depth];
  }).filter(rect => rect.every(Number.isFinite) && rect[2] > rect[0] && rect[3] > rect[1]);
}

function planViewBox(svg) {
  const values = svg?.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  return values?.length === 4 && values.every(Number.isFinite) && values[2] > 0 && values[3] > 0 ? values : null;
}

function scalePlanPoint(svg, x, y) {
  const matrix = svg.getScreenCTM?.();
  if (matrix) {
    const inverse = matrix.inverse();
    const planX = inverse.a * x + inverse.c * y + inverse.e;
    const planZ = inverse.b * x + inverse.d * y + inverse.f;
    const scale = Math.min(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d));
    if ([planX, planZ, scale].every(Number.isFinite) && scale > 0) return [planX, planZ, scale];
  }
  const bounds = svg.getBoundingClientRect();
  const units = planViewBox(svg);
  if (!units || !bounds.width || !bounds.height) return null;
  const scale = Math.min(bounds.width / units[2], bounds.height / units[3]);
  return [
    units[0] + (x - bounds.left - (bounds.width - units[2] * scale) / 2) / scale,
    units[1] + (y - bounds.top - (bounds.height - units[3] * scale) / 2) / scale,
    scale,
  ];
}

function anchorOnPlan(svg, x, z, tolerance) {
  let nearest = null;
  let best = tolerance * tolerance;
  let onWall = false;
  for (const [left, top, right, bottom] of rectData(svg)) {
    onWall ||= x >= left && x <= right && z >= top && z <= bottom;
    const clampedX = Math.min(right, Math.max(left, x));
    const clampedZ = Math.min(bottom, Math.max(top, z));
    for (const [a, b] of [[left, clampedZ], [right, clampedZ], [clampedX, top], [clampedX, bottom]]) {
      const distance = (a - x) ** 2 + (b - z) ** 2;
      if (distance <= best) {
        best = distance;
        nearest = [a, 0, b];
      }
    }
  }
  return nearest ?? (onWall || withinPlan(x, z) ? [x, 0, z] : null);
}

export function createMeasurement({ THREE, planHost, stage, layer, result, hud, toggle, clear, getMode, getCamera, getObjects, invalidate = () => {} }) {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const projected = new THREE.Vector3();
  const selections = { plan: [], scene: [] };
  const records = [];
  let enabled = false;
  let planOverlay;
  let planElement;
  let sceneOverlay;
  let keyboardCursor = null;
  let cursorAt = [2.3, 3.7];

  const currentSpace = () => getMode() === 'plan' ? 'plan' : 'scene';
  const isActive = () => enabled && measuredModes.has(getMode());
  const completeDistance = points => points.length === 2
    ? Math.hypot(...points[1].map((value, axis) => value - points[0][axis])) : 0;

  function status(message) {
    if (result && result.textContent !== message) result.textContent = message;
  }

  function describeSelection() {
    if (!isActive()) return;
    const points = selections[currentSpace()];
    if (points.length === 2) status(`Vzdialenosť ${formatter.format(completeDistance(points))} m. Ďalší bod začne nové meranie.`);
    else if (points.length === 1) status('Vyber druhý bod.');
    else if (currentSpace() === 'plan') status('Vyber prvý bod na pôdoryse. Pri stene sa bod zarovná k jej hrane.');
    else status('Vyber prvý bod na povrchu v 3D scéne.');
  }

  function update(projectionChanged = true) {
    const active = isActive();
    const plan = currentSpace() === 'plan';
    const overlayVisible = active && !plan && selections.scene.length > 0;
    layer?.toggleAttribute('hidden', !overlayVisible);
    const svg = planHost?.querySelector('svg');
    if (svg && svg !== planElement) {
      planElement = svg;
      planOverlay = undefined;
    }
    if (svg && active && plan) {
      if (!planOverlay || !svg.contains(planOverlay.group)) planOverlay = makeOverlay(svg, true);
      const points = selections.plan.map(([x, , z]) => [x, z]);
      paintOverlay(planOverlay, points, keyboardCursor, completeDistance(selections.plan));
    } else if (planOverlay) {
      planOverlay.group.setAttribute('display', 'none');
    }
    if (!projectionChanged || !layer || !overlayVisible || !stage) return;
    const camera = getCamera();
    const bounds = layer.getBoundingClientRect?.();
    const { width, height } = bounds?.width && bounds.height ? bounds : stage.getBoundingClientRect();
    if (!camera || !width || !height) return;
    camera.updateMatrixWorld();
    if (!sceneOverlay) sceneOverlay = makeOverlay(layer, false);
    const viewBox = `0 0 ${width} ${height}`;
    if (layer.getAttribute('viewBox') !== viewBox) layer.setAttribute('viewBox', viewBox);
    const points = selections.scene.map(([x, y, z]) => {
      projected.set(x, y, z).project(camera);
      if (projected.z < -1 || projected.z > 1 || !Number.isFinite(projected.x + projected.y + projected.z)) return null;
      return [(projected.x + 1) * width / 2, (1 - projected.y) * height / 2];
    });
    paintOverlay(sceneOverlay, points, undefined, completeDistance(selections.scene));
  }

  function syncMode() {
    const active = isActive();
    if (stage) stage.dataset.measuring = String(active);
    if (hud) hud.hidden = !active;
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(active));
      toggle.classList.toggle('is-active', active);
    }
    const svg = planHost?.querySelector('svg');
    if (svg) {
      if (active && currentSpace() === 'plan') {
        svg.setAttribute('tabindex', '0');
        svg.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight Enter Space Escape');
      } else {
        svg.removeAttribute('tabindex');
        svg.removeAttribute('aria-keyshortcuts');
        keyboardCursor = null;
      }
    }
    describeSelection();
    update();
  }

  function toggleTool() {
    if (!measuredModes.has(getMode())) return false;
    enabled = !enabled;
    syncMode();
    if (enabled && currentSpace() === 'plan') planHost?.querySelector('svg')?.focus?.({ preventScroll: true });
    return enabled;
  }

  function clearTools() {
    selections.plan.length = 0;
    selections.scene.length = 0;
    records.length = 0;
    keyboardCursor = null;
    describeSelection();
    update();
    invalidate();
  }

  function addPoint(point) {
    const space = currentSpace();
    const points = selections[space];
    if (points.length === 2) points.length = 0;
    if (points.length && Math.hypot(...point.map((value, axis) => value - points[0][axis])) < 0.005) {
      status('Vyber druhý bod ďalej od prvého.');
      return;
    }
    points.push(point);
    if (points.length === 2) {
      const metres = completeDistance(points);
      records.push({ name: space === 'plan' ? 'Meranie na pôdoryse' : 'Meranie v 3D', mode: getMode(), distance: metres, metres, unit: 'm', points: points.map(coords => [...coords]) });
      if (records.length > 12) records.shift();
    }
    describeSelection();
    update();
    invalidate();
  }

  function pick3D(event) {
    if (!isActive() || currentSpace() === 'plan') return false;
    const camera = getCamera();
    const bounds = event.currentTarget?.getBoundingClientRect?.() ?? stage?.getBoundingClientRect();
    if (!camera || !bounds?.width || !bounds.height) return true;
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    if (!Number.isFinite(x + y) || x < 0 || x > 1 || y < 0 || y > 1) return true;
    ndc.set(x * 2 - 1, 1 - y * 2);
    camera.updateMatrixWorld();
    ray.setFromCamera(ndc, camera);
    const objects = getObjects();
    const roots = Array.isArray(objects) ? objects : [objects];
    const meshes = [];
    for (const root of roots) {
      if (!root) continue;
      root.updateWorldMatrix(true, true);
      root.traverseVisible(object => {
        if (object.isMesh && !object.userData.measureIgnore) meshes.push(object);
      });
    }
    const hit = ray.intersectObjects(meshes, false).find(item => {
      const material = Array.isArray(item.object.material) ? item.object.material[item.face?.materialIndex ?? 0] : item.object.material;
      if (!material?.visible || (material.transparent && material.opacity < 0.55)) return false;
      const { z } = projected.copy(item.point).project(camera);
      return z >= -1 && z <= 1;
    });
    if (hit) addPoint(hit.point.toArray());
    else status('Vyber viditeľný povrch v byte.');
    return true;
  }

  planHost?.addEventListener('click', event => {
    if (!isActive() || currentSpace() !== 'plan') return;
    event.stopPropagation();
    event.preventDefault();
    keyboardCursor = null;
    const svg = planHost.querySelector('svg');
    const position = svg && scalePlanPoint(svg, event.clientX, event.clientY);
    const point = position && anchorOnPlan(svg, position[0], position[1], event.altKey ? 0 : Math.min(.13, 7 / position[2]));
    if (point) {
      cursorAt = [point[0], point[2]];
      addPoint(point);
    } else {
      status('Vyber bod na ploche bytu alebo na hrane steny.');
      update();
    }
  }, { capture: true });

  planHost?.addEventListener('keydown', event => {
    if (!isActive() || currentSpace() !== 'plan') return;
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction && !['Enter', ' ', 'Escape'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (direction) {
      const step = event.shiftKey ? 0.20 : 0.05;
      const [x, z] = cursorAt;
      const viewBox = planViewBox(planHost.querySelector('svg'));
      const next = [x + direction[0] * step, z + direction[1] * step];
      cursorAt = viewBox ? next.map((value, axis) => Math.max(viewBox[axis], Math.min(viewBox[axis] + viewBox[axis + 2], value))) : next;
      keyboardCursor = cursorAt;
      update();
    } else if (event.key === 'Escape') {
      toggleTool();
      toggle?.focus();
    } else {
      const svg = planHost.querySelector('svg');
      const point = svg && anchorOnPlan(svg, cursorAt[0], cursorAt[1], event.altKey ? 0 : .045);
      if (point) addPoint(point);
      else status('Presuň bod na plochu bytu pomocou šípok.');
    }
  });

  toggle?.addEventListener('click', toggleTool);
  clear?.addEventListener('click', clearTools);
  syncMode();

  return {
    toggle: toggleTool,
    clear: clearTools,
    get active() { return isActive(); },
    get measurements() { return records.map(record => ({ ...record, points: record.points.map(point => [...point]) })); },
    pick3D,
    update,
    syncMode,
    serializePlan() {
      const svg = planHost?.querySelector('svg');
      if (!svg) return '';
      const clone = svg.cloneNode(true);
      clone.setAttribute('xmlns', svgNamespace);
      clone.querySelector('[data-measure-shapes]')?.remove();
      if (selections.plan.length === 2) {
        const overlay = makeOverlay(clone, true);
        paintOverlay(overlay, selections.plan.map(([x, , z]) => [x, z]), null, completeDistance(selections.plan));
      }
      return clone.outerHTML;
    },
  };
}
