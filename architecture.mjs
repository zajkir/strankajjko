import { ceilingHeight as height, balconyLevel, bathTubWall, decks, masses, partitions, railing } from './plan.mjs?rev=20261129-layout2';
export { footprints } from './plan.mjs?rev=20261129-layout2';
export { ceilingHeight as height } from './plan.mjs?rev=20261129-layout2';
export function buildArchitecture(ctx) {
  const { THREE, scene, materials, block, bathSwap } = ctx;
  const hingedDoors = [];
  const walls = new THREE.Group();
  const cutaway = new THREE.Group();
  const ceilings = new THREE.Group();
  const terrace = new THREE.Group();
  const floorMeshes = [];
  const balconyDecks = [];
  const staticBatches = new Map([scene, walls, cutaway, ceilings, terrace].map(group => [group, new Map()]));
  scene.add(walls, cutaway, ceilings, terrace);
  cutaway.visible = false;

  const mat = (color, roughness = 0.67, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const wallFinish = materials.plaster.clone();
  const trim = mat('#ded8ca');
  const jambFinish = trim.clone();
  // Matte ceiling coating avoids unrealistic specular flashes from point lights.
  const ceilingFinish = mat('#e7e1d4');
  ceilingFinish.roughness = 0.98;
  const wallCap = mat('#b7ad99');
  const slab = mat('#474138');
  const frame = mat('#eae1ce', 0.38);
  const deepFrame = mat('#91877b', 0.54);
  const fixtureFrame = frame.clone();
  const enamel = mat('#dedbd1', 0.37);
  const radiatorGroove = mat('#c4bfb4', 0.55);
  const threshold = mat('#84735b', 0.52);
  const railingFinish = mat('#393c36', 0.55, 0.55);
  const bistroBase = railingFinish.clone();
  const terraceCap = mat('#a49d8f', 0.82);
  const balconyTrim = mat('#d4c9b3', 0.51);
  const originalDeck = materials.balconyStone ?? materials.limestone ?? trim;
  const deckingWood = (materials.floorLight ?? materials.oakVeneer ?? originalDeck).clone();
  const deckingSlate = originalDeck.clone();
  const baseWallNormal = wallFinish.normalScale.clone();
  const baseWallRoughness = wallFinish.roughness;

  function tintFromSample(finish, color, albedo) {
    const target = new THREE.Color(color);
    const reference = new THREE.Color(albedo);
    finish.color.setRGB(target.r / reference.r, target.g / reference.g, target.b / reference.b);
  }
  tintFromSample(deckingWood, '#ae8260', '#b3aea4');
  deckingWood.roughness = 0.92;
  deckingWood.normalScale.set(0.41, 0.41);
  deckingWood.envMapIntensity = 0.38;
  if (deckingWood.isMeshPhysicalMaterial) deckingWood.clearcoat = 0.04;
  tintFromSample(deckingSlate, '#777c7d', '#a89e8d');
  deckingSlate.roughness = 0.83;
  deckingSlate.normalScale.multiplyScalar(1.12);

  const designFinishes = {
    // Warm architectural paint is intentionally not pure white. It preserves
    // wall-to-trim separation and plaster detail under daylight.
    quiet: ['#e5ddd3', '#cfc4b7', '#e5dfd4'],
    atelier: ['#e7d9c9', '#cbbca9', '#e3d6c7'],
    botanical: ['#e3e8db', '#d8ddcf', '#e6e8dd'],
  };
  const wallStyles = {
    ivory: { tint: '#eee5d8', normal: 1.13, roughness: 0.985 },
    greige: { tint: '#ded2c3', normal: 1.14, roughness: 0.97 },
    warm: { tint: '#f2dfc7', normal: 1.29, roughness: 0.96 },
  };
  const trimStyles = {
    ivory: { frame: '#eae1ce', recess: '#91877b', jamb: '#ded8ca', roughness: 0.38 },
    taupe: { frame: '#a59480', recess: '#766557', jamb: '#aa9a85', roughness: 0.49 },
    charcoal: { frame: '#484540', recess: '#322e2b', jamb: '#585049', roughness: 0.56 },
  };
  const railStyles = {
    graphite: { color: '#393c36', roughness: 0.55, metalness: 0.55 },
    bronze: { color: '#71604b', roughness: 0.42, metalness: 0.72 },
    black: { color: '#282c2c', roughness: 0.63, metalness: 0.33 },
  };
  let designFinish = designFinishes.quiet;
  let details = {};

  function applyWallAndTrim() {
    const plaster = Object.hasOwn(wallStyles, details.wallPlaster) ? wallStyles[details.wallPlaster] : null;
    wallFinish.color.set(plaster?.tint ?? designFinish[0]);
    wallFinish.roughness = plaster?.roughness ?? baseWallRoughness;
    wallFinish.normalScale.copy(baseWallNormal).multiplyScalar(plaster?.normal ?? 1);

    const activeTrim = Object.hasOwn(trimStyles, details.architecturalTrim) ? trimStyles[details.architecturalTrim] : null;
    const windowTrim = activeTrim ?? trimStyles.ivory;
    frame.color.set(windowTrim.frame);
    frame.roughness = windowTrim.roughness;
    deepFrame.color.set(windowTrim.recess);
    jambFinish.color.set(activeTrim?.jamb ?? designFinish[1]);
    jambFinish.roughness = activeTrim?.roughness ?? 0.67;
  }
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#c4d7e1', transparent: true, opacity: 0.13, roughness: 0.07,
    metalness: 0.40, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide,
  });
  const boxUnit = new THREE.BoxGeometry(1, 1, 1);

  function box(parent, material, x, y, z, w, h, d, shadow = true) {
    let geometry = boxUnit;
    if (material === wallFinish && h >= 0.44) {
      geometry = boxUnit.clone();
      const { normal, position, uv } = geometry.attributes;
      for (let i = 0; i < uv.count; i++) {
        const worldX = x + w * position.getX(i);
        const worldY = y + h * position.getY(i);
        const worldZ = z + d * position.getZ(i);
        const u = Math.abs(normal.getX(i)) > .5 ? worldZ : worldX;
        const v = Math.abs(normal.getY(i)) > .5 ? worldZ : worldY;
        uv.setXY(i, u / 1.85, v / 1.85);
      }
    }
    const item = new THREE.Mesh(geometry, material);
    item.position.set(x, y, z);
    item.scale.set(w, h, d);
    item.castShadow = shadow;
    item.receiveShadow = true;
    parent.add(item);
    const byFinish = staticBatches.get(parent);
    if (byFinish && !material.transparent) {
      const region = parent === walls ? (z < -0.39 ? 'north' : x > 4.49 ? 'centre' : 'west') : '';
      const key = `${material.uuid}:${Number(shadow)}:${region}`;
      if (!byFinish.has(key)) byFinish.set(key, []);
      byFinish.get(key).push(item);
    }
    return item;
  }

  function deck(rect, material, y, repeat, customizable = false) {
    const [x0, z0, x1, z1] = rect;
    const mesh = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    mesh.rotateX(-Math.PI / 2);
    const uv = mesh.attributes.uv;
    const timberUv = customizable ? uv.clone() : null;
    for (let i = 0; i < uv.count; i++) {
      const x = x0 + uv.getX(i) * (x1 - x0);
      const z = z0 + (1 - uv.getY(i)) * (z1 - z0);
      uv.setXY(i, x / repeat, z / repeat);
      if (timberUv) timberUv.setXY(i, z / 0.60, x / 2.9);
    }
    const surface = new THREE.Mesh(mesh, material);
    surface.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    surface.receiveShadow = true;
    scene.add(surface);
    if (timberUv) balconyDecks.push({ surface, tileUv: uv, timberUv });
    return surface;
  }

  for (const { bounds: rect, zone, bridge } of decks) {
    const [x0, z0, x1, z1] = rect;
    const x = (x0 + x1) / 2;
    const z = (z0 + z1) / 2;
    const outdoors = zone === 'balcony';
    const floorLevel = outdoors && !bridge ? balconyLevel : 0;
    box(scene, outdoors ? terraceCap : slab, x, floorLevel - 0.103, z, x1 - x0, 0.20, z1 - z0, false);
    if (!outdoors) box(ceilings, ceilingFinish, x, height + 0.055, z, x1 - x0, 0.11, z1 - z0, false);
    const wet = zone === 'bathroom' || zone === 'wc';
    const finish = outdoors ? (bridge ? threshold : originalDeck) : wet ? materials.marble : materials.floorLight;
    const surface = deck(rect, finish, floorLevel, outdoors ? 0.60 : wet ? 1.58 : 1.4, outdoors && !bridge);
    if (wet) {
      bathSwap(surface, materials.navyMarble ?? finish, finish, materials.sandMarble ?? finish, zone);
      // Fine 600 mm slab joints, kept static so the merged architecture stays fast.
      const jointFinish = mat('#8e8880', 0.96);
      const inset = 0.022;
      for (let at = x0 + 0.60; at < x1 - 0.14; at += 0.60) {
        box(scene, jointFinish, at, floorLevel + 0.0013, z, 0.0020, 0.0009,
          z1 - z0 - inset * 2, false);
      }
      for (let at = z0 + 0.60; at < z1 - 0.14; at += 0.60) {
        box(scene, jointFinish, x, floorLevel + 0.0013, at,
          x1 - x0 - inset * 2, 0.0009, 0.0020, false);
      }
    } else if (!outdoors) floorMeshes.push({ surface, zone });
  }

  function line(parent, axis, fixed, start, end, low, high, thickness, material, shadow = true) {
    const mid = (start + end) / 2;
    if (axis === 'x') {
      return box(parent, material, mid, (low + high) / 2, fixed, end - start, high - low, thickness, shadow);
    }
    return box(parent, material, fixed, (low + high) / 2, mid, thickness, high - low, end - start, shadow);
  }

  function obstacle(axis, fixed, from, to, thickness) {
    if (axis === 'x') block(from, fixed - thickness / 2, to, fixed + thickness / 2);
    else block(fixed - thickness / 2, from, fixed + thickness / 2, to);
  }

  function solid(axis, fixed, from, to, thickness, skirting) {
    if (to - from < 0.005) return;
    const niche = bathTubWall.niche;
    if (axis === 'x' && fixed === bathTubWall.partition && from < niche.x0 && to > niche.x1) {
      line(walls, axis, fixed, from, niche.x0, 0, height, thickness, wallFinish);
      line(walls, axis, fixed, niche.x1, to, 0, height, thickness, wallFinish);
      line(walls, axis, fixed, niche.x0, niche.x1, 0, niche.y0, thickness, wallFinish);
      line(walls, axis, fixed, niche.x0, niche.x1, niche.y1, height, thickness, wallFinish);
      const farFace = fixed + thickness / 2;
      line(walls, axis, (niche.back + farFace) / 2, niche.x0, niche.x1,
        niche.y0, niche.y1, farFace - niche.back, wallFinish);
    } else {
      line(walls, axis, fixed, from, to, 0, height, thickness, wallFinish);
    }
    line(cutaway, axis, fixed, from, to, 0, 0.24, thickness, wallFinish);
    line(cutaway, axis, fixed, from, to, 0.24, 0.259, thickness + 0.014, wallCap, false);
    obstacle(axis, fixed, from, to, thickness);
    if (skirting) line(walls, axis, fixed, from, to, 0.012, 0.075, thickness + 0.027, trim, false);
  }

  function windowAt(axis, fixed, start, end, thickness, marker, fullHeight = false) {
    const low = fullHeight ? 0.055 : 0.75;
    const high = fullHeight ? 2.26 : 2.43;
    // Traditional two-leaf bedroom casements replace the previous
    // narrow, subdivided glazing. The balcony door remains separate.
    const twoLeaf = (axis === 'z' && Math.abs(fixed - 10.225) < 0.05)
      || (axis === 'x' && Math.abs(fixed + 4.260) < 0.05);
    const transom = 1.97;
    line(walls, axis, fixed, start, end, 0, low, thickness, wallFinish);
    line(walls, axis, fixed, start, end, high, height, thickness, wallFinish);
    line(cutaway, axis, fixed, start, end, 0, 0.10, thickness, trim, false);
    obstacle(axis, fixed, start, end, thickness);
    line(walls, axis, fixed, start - 0.035, end + 0.035, low - 0.026, low + 0.021, thickness + 0.135, frame, false);
    for (const side of [start, end - 0.054]) {
      line(walls, axis, fixed + 0.025, side, side + 0.054, low, high, 0.12, frame, false);
    }
    line(walls, axis, fixed + 0.025, start, end, high - 0.058, high, 0.12, frame, false);
    if (!twoLeaf) line(walls, axis, fixed + 0.025, start, end, transom - 0.027, transom + 0.034, 0.11, frame, false);
    const divisions = twoLeaf ? 2 : end - start > 1.95 ? 3 : 1;
    for (let i = 1; i < divisions; i++) {
      const at = start + (end - start) * i / divisions;
      line(walls, axis, fixed + 0.024, at - 0.024, at + 0.024, low, high, 0.123, frame, false);
      line(walls, axis, fixed - 0.041, at + 0.035, at + 0.050, 1.22, 1.34, 0.056, deepFrame, false);
    }
    if (twoLeaf) {
      const center = (start + end) / 2;
      const half = (end - start) / 2;
      for (const sash of [-1, 1]) {
        const from = sash < 0 ? start + 0.030 : center + 0.014;
        const to = sash < 0 ? center - 0.014 : end - 0.030;
        line(walls, axis, fixed + 0.061, from, to, low + 0.035, high - 0.041, 0.008, glass, false);
        line(walls, axis, fixed + 0.080, from, to, low + 0.018, low + 0.050, 0.070, frame, false);
        line(walls, axis, fixed + 0.080, from, to, high - 0.063, high - 0.029, 0.070, frame, false);
        for (const edge of [from, to - 0.025]) {
          line(walls, axis, fixed + 0.080, edge, edge + 0.025, low + 0.036, high - 0.047, 0.070, frame, false);
        }
        const pull = center + (sash < 0 ? -0.045 : 0.045);
        line(walls, axis, fixed + (marker === 'minus' ? -0.086 : 0.096),
          pull - 0.007, pull + 0.007, 1.22, 1.36, 0.038, deepFrame, false);
      }
    } else {
      line(walls, axis, fixed + 0.064, start + 0.016, end - 0.016, low + 0.018, high - 0.018, 0.007, glass, false);
    }
    line(walls, axis, fixed + 0.022, start, end, low + 0.022, low + 0.038, 0.093, deepFrame, false);
    if (!fullHeight && axis === 'x' && end - start > 1.40) radiator(fixed + (marker === 'plus' ? 1 : -1) * thickness / 2, start, end, marker === 'plus' ? 1 : -1);
  }

  function radiator(face, start, end, intoRoom) {
    const width = Math.min(end - start - 0.22, 1.45);
    const center = (start + end) / 2;
    const front = face + intoRoom * 0.086;
    box(walls, enamel, center, 0.39, front - intoRoom * 0.039, width, 0.42, 0.078);
    box(cutaway, enamel, center, 0.23, front - intoRoom * 0.04, width, 0.12, 0.078, false);
    box(walls, radiatorGroove, center, 0.603, front - intoRoom * 0.038, width - 0.025, 0.012, 0.056, false);
    const ribs = Math.floor(width / 0.047);
    const details = new THREE.InstancedMesh(boxUnit, enamel, ribs);
    const pose = new THREE.Object3D();
    pose.scale.set(0.033, 0.376, 0.011);
    for (let i = 0; i < ribs; i++) {
      pose.position.set(center + ((i + 0.5) / ribs - 0.5) * (width - 0.013), 0.39, front + intoRoom * 0.004);
      pose.updateMatrix();
      details.setMatrixAt(i, pose.matrix);
    }
    walls.add(details);
    box(walls, fixtureFrame, center + width / 2 + 0.039, 0.57, front - intoRoom * 0.039, 0.084, 0.05, 0.050, false);
    block(center - width / 2, Math.min(front, face) - 0.008, center + width / 2, Math.max(front, face) + 0.008);
  }

  function swingingDoor({ id, label, x, z, width, top, openedAngle, closedAngle, glazed = false }) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0, z);
    walls.add(pivot);
    staticBatches.set(pivot, new Map());
    if (glazed) {
      const frameWidth = 0.046;
      for (const edge of [frameWidth / 2, width - frameWidth / 2]) box(pivot, frame, edge, top / 2, 0, frameWidth, top - 0.045, 0.054);
      for (const y of [0.050, 1.970, top - 0.046]) box(pivot, frame, width / 2, y, 0, width, frameWidth, 0.054);
      box(pivot, glass, width / 2, top / 2, 0, width - 0.075, top - 0.105, 0.011, false);
    } else {
      box(pivot, materials.oakVeneer ?? trim, width / 2, top / 2, 0, width, top - 0.052, 0.038);
    }
    box(pivot, materials.brass, width - 0.090, 1.04, 0, 0.137, 0.028, 0.072, false);
    box(pivot, materials.brass, width - 0.120, 1.026, 0, 0.053, 0.109, 0.043, false);
    const collision = Array.from({ length: 5 }, () => block(x, z, x, z));
    let open = true;
    let angle = openedAngle;
    function updateCollision() {
      pivot.rotation.y = angle;
      const dx = Math.cos(angle) * width / collision.length;
      const dz = -Math.sin(angle) * width / collision.length;
      collision.forEach((rect, i) => {
        if (!rect) return;
        const x0 = x + i * dx;
        const z0 = z + i * dz;
        rect[0] = Math.min(x0, x0 + dx) - 0.023;
        rect[1] = Math.min(z0, z0 + dz) - 0.023;
        rect[2] = Math.max(x0, x0 + dx) + 0.023;
        rect[3] = Math.max(z0, z0 + dz) + 0.023;
      });
    }
    const ox = x + Math.cos(openedAngle) * width;
    const oz = z - Math.sin(openedAngle) * width;
    const cx = x + Math.cos(closedAngle) * width;
    const cz = z - Math.sin(closedAngle) * width;
    const sweep = [Math.min(x, ox, cx) - 0.19, Math.min(z, oz, cz) - 0.19,
      Math.max(x, ox, cx) + 0.19, Math.max(z, oz, cz) + 0.19];
    function toggle() {
      if (ctx.avoidDoorSweep?.(sweep)) return { open, blocked: true };
      open = !open;
      ctx.invalidate?.();
      return { open };
    }
    updateCollision();
    ctx.interactive?.(pivot, { id, label, onToggle: toggle, getOpen: () => open });
    hingedDoors.push({
      animate(dt) {
        const target = open ? openedAngle : closedAngle;
        if (angle === target) return false;
        const delta = target - angle;
        angle = Math.abs(delta) < 0.015 ? target : angle + delta * Math.min(1, 12 * dt);
        updateCollision();
        return true;
      },
    });
  }

  function doorway(axis, fixed, start, end, thickness, kind, marker) {
    const glazed = kind === 'balcony';
    const top = glazed ? 2.26 : 2.17;
    line(walls, axis, fixed, start, end, top, height, thickness, wallFinish);
    const jamb = glazed ? frame : jambFinish;
    for (const side of [start, end - 0.033]) {
      line(walls, axis, fixed, side, side + 0.033, 0, top + 0.026, thickness + 0.045, jamb, false);
    }
    line(walls, axis, fixed, start, end, top - 0.025, top + 0.026, thickness + 0.045, jamb, false);
    line(scene, axis, fixed, start + 0.030, end - 0.030, 0.001, 0.006, thickness + 0.003, threshold, false);
    const leaf = end - start - 0.052;
    if (kind === 'entry') {
      const entry = fixed - 0.028;
      line(walls, axis, entry, start + 0.026, end - 0.026, 0.023, top - 0.026, 0.056, materials.walnut);
      box(walls, materials.brass, entry - 0.053, 1.035, end - 0.17, 0.052, 0.024, 0.118, false);
      obstacle(axis, entry, start, end, 0.056);
      return;
    }
    if (glazed) {
      swingingDoor({ id: 'balcony-door', label: 'Balkónové dvere', x: end - 0.027, z: fixed + 0.149,
        width: leaf, top, openedAngle: 1.5 * Math.PI, closedAngle: Math.PI, glazed: true });
    } else if (marker === 'bedroom') {
      swingingDoor({ id: 'bedroom-door', label: 'Dvere do spálne', x: start + 0.027, z: fixed - 0.025,
        width: leaf, top, openedAngle: Math.PI / 2, closedAngle: 0 });
    } else if (marker === 'bathroom') {
      swingingDoor({ id: 'bathroom-door', label: 'Dvere do kúpeľne', x: end - 0.027, z: fixed - 0.026,
        width: leaf, top, openedAngle: Math.PI / 2, closedAngle: Math.PI });
    } else if (marker === 'wc') {
      swingingDoor({ id: 'wc-door', label: 'Dvere na WC', x: fixed - 0.024, z: end - 0.026,
        width: leaf, top, openedAngle: Math.PI, closedAngle: Math.PI / 2 });
    }
  }

  function boundary(axis, fixed, from, to, options = {}) {
    const { thickness = 0.14, openings = [], skirting = true } = options;
    let at = from;
    for (const [start, end, kind, hinge] of openings) {
      solid(axis, fixed, at, start, thickness, skirting);
      if (kind === 'window' || kind === 'fixed-glass') windowAt(axis, fixed, start, end, thickness, hinge, kind === 'fixed-glass');
      else doorway(axis, fixed, start, end, thickness, kind, hinge);
      at = end;
    }
    solid(axis, fixed, at, to, thickness, skirting);
  }

  for (const [axis, fixed, from, to, thickness, openings, skirting] of partitions) {
    boundary(axis, fixed, from, to, { thickness, openings, skirting });
  }
  for (const { bounds: [x0, z0, x1, z1] } of masses) {
    const x = (x0 + x1) / 2;
    const z = (z0 + z1) / 2;
    box(walls, wallFinish, x, height / 2, z, x1 - x0, height, z1 - z0);
    box(cutaway, wallCap, x, 0.13, z, x1 - x0, 0.26, z1 - z0, false);
    block(x0, z0, x1, z1);
  }

  const picketTransforms = [];
  for (const [x0, z0, x1, z1] of railing) {
    const axis = x0 !== x1 ? 'x' : 'z';
    const fixed = axis === 'x' ? z0 : x0;
    const start = axis === 'x' ? Math.min(x0, x1) : Math.min(z0, z1);
    const end = axis === 'x' ? Math.max(x0, x1) : Math.max(z0, z1);
    line(terrace, axis, fixed, start - 0.017, end + 0.017, balconyLevel, 0.045, 0.088, terraceCap);
    line(terrace, axis, fixed, start - 0.023, end + 0.023, 1.002, 1.047, 0.056, railingFinish);
    line(terrace, axis, fixed, start, end, 0.115, 0.144, 0.032, railingFinish, false);
    obstacle(axis, fixed, start - 0.028, end + 0.028, 0.065);
    const number = Math.floor((end - start) / 0.104);
    for (let i = 0; i <= number; i++) {
      const offset = start + (end - start) * (number === 0 ? 0 : i / number);
      const endpoint = i === 0 || i === number;
      picketTransforms.push([axis === 'x' ? offset : fixed, axis === 'x' ? fixed : offset, endpoint ? 0.045 : 0.018]);
    }
  }
  const pickets = new THREE.InstancedMesh(boxUnit, railingFinish, picketTransforms.length);
  const post = new THREE.Object3D();
  picketTransforms.forEach(([x, z, size], index) => {
    post.position.set(x, 0.525, z);
    post.scale.set(size, 0.97, size);
    post.updateMatrix();
    pickets.setMatrixAt(index, post.matrix);
  });
  pickets.castShadow = true;
  pickets.receiveShadow = true;
  terrace.add(pickets);

  function roundTerracePiece(x, z, radius, top, name) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.08, top, 14), bistroBase);
    base.position.set(x, balconyLevel + top / 2, z);
    const surface = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.027, 28), balconyTrim);
    surface.position.set(x, balconyLevel + top + 0.013, z);
    for (const item of [base, surface]) { item.castShadow = true; item.receiveShadow = true; terrace.add(item); }
    block(x - radius * 0.83, z - radius * 0.83, x + radius * 0.83, z + radius * 0.83);
    return { id: name, room: 'balcony', label: top > 0.5 ? 'Balkónový stolík' : 'Balkónová stolička',
      dimensions: [2 * radius, 2 * radius, top], footprint: [x - radius, z - radius, x + radius, z + radius] };
  }
  const balconyFurnishings = [
    roundTerracePiece(10.63, -5.285, 0.235, 0.695, 'balcony-table'),
    roundTerracePiece(10.90, -4.703, 0.146, 0.423, 'balcony-seat'),
  ];

  const fixturePositions = [[0.58, 3.81], [3.55, 1.04], [5.10, 0.59], [6.68, 0.72], [5.59, 2.33], [5.18, 4.17], [9.21, -2.67]];
  const fixturePose = new THREE.Matrix4();
  const fixtureParts = [
    [new THREE.CylinderGeometry(0.068, 0.068, 0.026, 20), fixtureFrame, height - 0.008],
    [new THREE.CylinderGeometry(0.045, 0.045, 0.017, 16), mat('#fff0c6'), height - 0.022],
  ];
  for (const [geometry, material, y] of fixtureParts) {
    const instances = new THREE.InstancedMesh(geometry, material, fixturePositions.length);
    fixturePositions.forEach(([x, z], index) => instances.setMatrixAt(index, fixturePose.makeTranslation(x, y, z)));
    instances.computeBoundingSphere();
    ceilings.add(instances);
  }

  for (const [group, byFinish] of staticBatches) {
    for (const meshes of byFinish.values()) {
      if (meshes.length < 2) continue;
      const batch = new THREE.Mesh(mergeArchitectureBoxes(THREE, meshes), meshes[0].material);
      batch.castShadow = meshes[0].castShadow;
      batch.receiveShadow = true;
      group.remove(...meshes);
      group.add(batch);
    }
  }

  return {
    getFurniture: () => balconyFurnishings,
    setOverview(isOverview) {
      walls.visible = !isOverview;
      ceilings.visible = !isOverview;
      cutaway.visible = isOverview;
    },
    updateDoors(dt) {
      let changed = false;
      for (const door of hingedDoors) changed = door.animate(dt) || changed;
      return changed;
    },
    setFloor(choice, onlyZone) {
      const finish = { light: materials.floorLight, natural: materials.floorNatural, smoked: materials.floorSmoked }[choice] ?? materials.floorLight;
      for (const {surface, zone} of floorMeshes) if (!onlyZone || zone === onlyZone) surface.material = finish;
    },
    setDesign(choice) {
      if (!Object.hasOwn(designFinishes, choice)) return;
      designFinish = designFinishes[choice];
      trim.color.set(designFinish[1]);
      ceilingFinish.color.set(designFinish[2]);
      applyWallAndTrim();
    },
    applyDetails(values) {
      details = {
        wallPlaster: values?.wallPlaster,
        architecturalTrim: values?.architecturalTrim,
        balconyDeck: values?.balconyDeck,
        balconyRail: values?.balconyRail,
      };
      applyWallAndTrim();

      const wood = details.balconyDeck === 'teak';
      const deckFinish = wood ? deckingWood : details.balconyDeck === 'slate' ? deckingSlate : originalDeck;
      for (const { surface, tileUv, timberUv } of balconyDecks) {
        if (surface.material === deckFinish) continue;
        surface.material = deckFinish;
        surface.geometry.setAttribute('uv', wood ? timberUv : tileUv);
      }

      const rail = Object.hasOwn(railStyles, details.balconyRail) ? railStyles[details.balconyRail] : railStyles.graphite;
      railingFinish.color.set(rail.color);
      railingFinish.roughness = rail.roughness;
      railingFinish.metalness = rail.metalness;
    },
  };
}

function mergeArchitectureBoxes(THREE, meshes) {
  const vertexCount = meshes.reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count, 0);
  const indexCount = meshes.reduce((sum, mesh) => sum + mesh.geometry.index.count, 0);
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  let vertex = 0;
  let index = 0;
  for (const mesh of meshes) {
    const { position: placement, scale } = mesh;
    const { position, normal, uv } = mesh.geometry.attributes;
    normals.set(normal.array, vertex * 3);
    uvs.set(uv.array, vertex * 2);
    for (let local = 0; local < position.count; local++) {
      const offset = (vertex + local) * 3;
      positions[offset] = placement.x + scale.x * position.getX(local);
      positions[offset + 1] = placement.y + scale.y * position.getY(local);
      positions[offset + 2] = placement.z + scale.z * position.getZ(local);
    }
    for (const local of mesh.geometry.index.array) indices[index++] = vertex + local;
    vertex += position.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}
