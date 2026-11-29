import { bathTubWall } from './plan.mjs';
import { mountRealAsset } from './real-furniture.mjs?rev=wc-chair-fix-20261129';

export function furnishRooms(ctx) {
  const kit = makeRoomKit(ctx);
  kit.inZone('bedroom', () => makeBedroom(kit));
  kit.inZone('bathroom', () => makeBath(kit));
  kit.inZone('hall', () => makeHall(kit));
  kit.inZone('wc', () => makeWC(kit));
  kit.setDesign('quiet', 'all', { notify: false });
  kit.batchRooms();
  return {
    setOverview: kit.setOverview,
    setDesign: kit.setDesign,
    setStorage: kit.setStorage,
    toggleStorage: kit.toggleStorage,
    setReflectionQuality: kit.setReflectionQuality,
    setReflectionMotion: kit.setReflectionMotion,
    refreshReflections: kit.refreshReflections,
    tick: kit.tick,
    getFurniture: kit.getFurniture,
    setFurniture: kit.setFurniture,
    setFurnitureModel: kit.setFurnitureModel,
    applyDetails: kit.applyDetails
  };
}

function makeRoomKit({ THREE, scene, materials, block, lamp, bathSwap, invalidate, interactive }) {
  const geometryCache = new Map();
  const liteGeometry = new WeakMap();
  const adjustableMeshes = new Map();
  const roomGroups = [];
  const exactMeshes = new WeakSet();
  const detailOwners = new WeakMap();
  const mirrorReleases = [];
  const orb = new THREE.SphereGeometry(1, 20, 12);
  const orbLite = () => new THREE.SphereGeometry(1, 12, 8);
  liteGeometry.set(orb, { create: orbLite });
  const wallAccessories = new Set();
  const designUpdates = new Map();
  const storageAnimations = [];
  const furniture = [];
  const detailBindings = new Map();
  let detailValues = {};
  let zone = 'bedroom';
  let storageOpen = false;
  let storageProgress = 0;
  let reflectionVersion = 0;
  let materialGroupCount = 0;
  let reflectionQuality = 'auto';
  let mirrorMotion = false;

  function inZone(name, construct) {
    zone = name;
    const first = scene.children.length;
    construct();
    const room = collect(first);
    room.name = name;
    roomGroups.push(room);
  }

  function registerBathSwap(object, ...finishes) {
    exactMeshes.add(object);
    bathSwap?.(object, ...finishes);
  }

  function onDesign(update) {
    if (!designUpdates.has(zone)) designUpdates.set(zone, []);
    designUpdates.get(zone).push(update);
  }

  function refreshReflections() {
    reflectionVersion++;
  }

  function setDesign(name, area = 'all', options = {}) {
    const selected = name === 'atelier' || name === 'botanical' ? name : 'quiet';
    const scopes = area === 'all' ? designUpdates.values() : [designUpdates.get(area) ?? []];
    for (const updates of scopes) {
      for (const update of updates) update(selected, options);
    }
    refreshReflections();
    if (options.notify !== false) invalidate?.();
  }

  function designFinish(finish, palette) {
    onDesign(design => finish.color.set(palette[design]));
    return finish;
  }

  function designOnly(object, design) {
    exactMeshes.add(object);
    onDesign(selected => { object.visible = selected === design; });
    return object;
  }

  function setStorage(open) {
    storageOpen = Boolean(open);
    if (!invalidate || typeof performance === 'undefined') tick(1);
    invalidate?.();
    return storageOpen;
  }

  function toggleStorage() {
    return setStorage(!storageOpen);
  }

  function tick(dt) {
    const goal = Number(storageOpen);
    if (storageProgress === goal) return false;
    const amount = dt * 4.8;
    storageProgress = storageOpen ? Math.min(goal, storageProgress + amount) : Math.max(goal, storageProgress - amount);
    const eased = storageProgress * storageProgress * (3 - 2 * storageProgress);
    for (const animate of storageAnimations) animate(eased);
    refreshReflections();
    invalidate?.();
    return true;
  }

  function setReflectionMotion(isMoving) {
    mirrorMotion = Boolean(isMoving);
  }

  function setReflectionQuality(tier) {
    const next = tier === 'high' || tier === 'ultra' || tier === 'lite' ? tier : 'auto';
    if (next === reflectionQuality) return;
    reflectionQuality = next;
    for (const [object, { geometry, alternative }] of adjustableMeshes) {
      if (next === 'lite') alternative.instance ??= alternative.create();
      object.geometry = next === 'lite' ? alternative.instance : geometry;
    }
    if (next === 'lite') mirrorReleases.forEach(release => release());
    refreshReflections();
    invalidate?.();
  }

  function movableBlock(x0, z0, x1, z1) {
    const original = [x0, z0, x1, z1];
    return { original, current: block(...original) ?? original.slice() };
  }

  function describeFurniture(id, label, dimensions, footprint, controls, modelSet) {
    furniture.push({ id, label, dimensions, footprint, room: zone, controls, modelSet });
  }

  function getFurniture() {
    return furniture.map(({ id, label, dimensions, footprint, room, controls, modelSet }) => ({
      id, label, room, dimensions: dimensions.slice(), footprint: footprint.current.slice(),
      ...(controls ? {
        current: controls.current(),
        defaultPosition: 'preset',
        options: controls.options.map(([id, label]) => ({ id, label }))
      } : { options: [] }),
      ...(modelSet ? {
        model: modelSet.current(),
        defaultModel: modelSet.defaultModel,
        models: modelSet.choices.map(({ id, label }) => ({ id, label }))
      } : {})
    }));
  }

  function modelSet(defaultModel, variants) {
    const choices = variants.map(([id, label, parts]) => ({ id, label, parts }));
    for (const { parts } of choices) parts.forEach(part => exactMeshes.add(part));
    let active = defaultModel;
    function apply(id) {
      const target = choices.find(choice => choice.id === id);
      if (!target) return false;
      // Do not let a cached user preference select an empty GLB placeholder.
      if (id === 'real' && !target.parts.some(part => part.children?.length)) return false;
      active = id;
      for (const choice of choices) {
        for (const part of choice.parts) part.visible = choice.id === active;
      }
      return true;
    }
    apply(defaultModel);
    return { defaultModel, choices, current: () => active, apply };
  }

  function setFurnitureModel(id, selection) {
    if (!furniture.find(item => item.id === id)?.modelSet?.apply(selection)) return false;
    updateDetails();
    refreshReflections();
    invalidate?.();
    return true;
  }

  function setFurniture(id, position) {
    const controls = furniture.find(item => item.id === id)?.controls;
    if (!controls?.options.some(([option]) => option === position)) return false;
    controls.apply(position);
    refreshReflections();
    invalidate?.();
    return true;
  }

  function detail(key, update) {
    if (!detailBindings.has(key)) detailBindings.set(key, []);
    detailBindings.get(key).push(update);
  }

  function updateDetails() {
    let changed = false;
    for (const [key, setters] of detailBindings) {
      for (const update of setters) changed = Boolean(update(detailValues[key])) || changed;
    }
    return changed;
  }

  function applyDetails(values = {}) {
    detailValues = { ...values };
    if (updateDetails()) {
      refreshReflections();
      invalidate?.();
    }
  }

  function detailMaterial(key, roots, sourceMaterials, finishes) {
    const records = new Map();
    const owner = { id: ++materialGroupCount, records };
    for (const root of roots) root.traverse(object => {
      if (!object.isMesh || !sourceMaterials.includes(object.material)) return;
      if (detailOwners.has(object) && detailOwners.get(object) !== owner) exactMeshes.add(object);
      detailOwners.set(object, owner);
      records.set(object, object.material);
    });
    detail(key, choice => {
      let changed = false;
      const selection = Object.hasOwn(finishes, choice) ? finishes[choice] : null;
      for (const [object, baseline] of records) {
        const finish = selection instanceof Map ? selection.get(baseline) ?? baseline : selection ?? baseline;
        if (object.material === finish) continue;
        object.material = finish;
        changed = true;
      }
      return changed;
    });
  }

  function caseFinishes() {
    return {
      oak: materials.oakVeneer ?? materials.walnut,
      walnut: materials.walnut,
      stone: materials.sandMarble ?? materials.limestone,
    };
  }

  function metalFinishes() {
    const chrome = materials.brass.clone();
    chrome.color.set(0xcdd0d1);
    chrome.metalness = 0.94;
    chrome.roughness = 0.24;
    const black = materials.brass.clone();
    black.color.set(0x2e2c29);
    black.metalness = 0.31;
    black.roughness = 0.56;
    return { brass: materials.brass, chrome, black };
  }

  function textileFinishes(bases, palettes) {
    return Object.fromEntries(Object.entries(palettes).map(([id, colors]) => [
      id, new Map(bases.map((baseline, i) => {
        const material = baseline.clone();
        material.color.set(colors[i]);
        return [baseline, material];
      }))
    ]));
  }

  function collect(start) {
    const objects = scene.children.slice(start);
    const group = new THREE.Group();
    group.add(...objects);
    scene.add(group);
    return group;
  }

  function hideInOverview(object) {
    wallAccessories.add(object);
    return object;
  }

  function setOverview(isOverview) {
    for (const object of wallAccessories) object.visible = !isOverview;
  }

  function material(color, properties = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...properties });
  }

  function adjustGeometry(object, geometry) {
    const alternative = liteGeometry.get(geometry);
    if (alternative) adjustableMeshes.set(object, { geometry, alternative });
  }

  function batchRooms() {
    function batchChildren(parent) {
      for (const child of parent.children) {
        if (child.children.length) batchChildren(child);
      }
      const sets = new Map();
      for (const object of parent.children) {
        if (!canBatchRoomMesh(object) || exactMeshes.has(object)) continue;
        const detail = detailOwners.get(object);
        const key = [object.material.id, detail?.id ?? 0, object.castShadow,
          object.receiveShadow, wallAccessories.has(object), object.renderOrder].join('/');
        if (!sets.has(key)) sets.set(key, []);
        sets.get(key).push(object);
      }
      for (const objects of sets.values()) {
        if (objects.length < 2) continue;
        const sources = objects.map(object => {
          object.updateMatrix();
          return {
            transform: object.matrix.clone(),
            geometry: object.geometry,
            alternative: adjustableMeshes.get(object)?.alternative,
          };
        });
        const first = objects[0];
        const geometry = mergeRoomGeometry(THREE, sources, false);
        if (sources.some(source => source.alternative)) {
          const alternative = { create: () => mergeRoomGeometry(THREE, sources, true) };
          adjustableMeshes.set(first, { geometry, alternative });
        }
        first.geometry = geometry;
        first.position.set(0, 0, 0);
        first.rotation.set(0, 0, 0);
        first.scale.set(1, 1, 1);
        const detail = detailOwners.get(first);
        for (const source of objects.slice(1)) {
          adjustableMeshes.delete(source);
          wallAccessories.delete(source);
          detail?.records.delete(source);
          parent.remove(source);
        }
      }
    }
    for (const room of roomGroups) batchChildren(room);
  }

  function mesh(geometry, finish, x, y, z, parent = scene) {
    const object = new THREE.Mesh(geometry, finish);
    object.position.set(x, y, z);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    adjustGeometry(object, geometry);
    return object;
  }

  function boxGeometry(w, h, d, radius = 0) {
    const key = [w, h, d, radius].join("/");
    if (geometryCache.has(key)) return geometryCache.get(key);
    const bevel = Math.min(radius, w / 2, h / 2, d / 2);
    const geometry = bevel > 0 ? roundedGeometry(THREE, w, h, d, bevel) : new THREE.BoxGeometry(w, h, d);
    if (bevel > 0) liteGeometry.set(geometry, { create: () => roundedGeometry(THREE, w, h, d, bevel, 'lite') });
    geometryCache.set(key, geometry);
    return geometry;
  }

  function box(finish, x, y, z, w, h, d, radius = 0, parent = scene) {
    const object = mesh(boxGeometry(w, h, d, radius), finish, x, y, z, parent);
    object.castShadow = w * h + w * d + h * d > 0.012;
    return object;
  }

  function cylinder(finish, x, y, z, radius, height, bottomRadius = radius, segments = 28) {
    const geometry = new THREE.CylinderGeometry(radius, bottomRadius, height, segments);
    if (segments > 14) liteGeometry.set(geometry, { create: () => new THREE.CylinderGeometry(radius, bottomRadius, height, 12) });
    const object = mesh(geometry, finish, x, y, z);
    object.castShadow = Math.max(radius, bottomRadius) * height > 0.0016;
    return object;
  }

  function sphere(finish, x, y, z, w, h = w, d = w) {
    const object = mesh(orb, finish, x, y, z);
    object.scale.set(w, h, d);
    object.castShadow = Math.max(w, h, d) > 0.055;
    return object;
  }

  function tube(finish, points, diameter, segments = 24) {
    const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    const geometry = new THREE.TubeGeometry(path, segments, diameter / 2, 9, false);
    liteGeometry.set(geometry, { create: () =>
      new THREE.TubeGeometry(path, Math.max(3, Math.ceil(segments * 0.65)), diameter / 2, 6, false) });
    const object = mesh(geometry, finish, 0, 0, 0);
    object.castShadow = diameter >= 0.021;
    return object;
  }

  function copies(geometry, finish, positions) {
    const instances = new THREE.InstancedMesh(geometry, finish, positions.length);
    const transform = new THREE.Matrix4();
    positions.forEach(([x, y, z], i) => instances.setMatrixAt(i, transform.makeTranslation(x, y, z)));
    instances.castShadow = true;
    instances.receiveShadow = true;
    scene.add(instances);
    adjustGeometry(instances, geometry);
    return instances;
  }

  function light(x, y, z, strength, temperature = 0xffbf85, distance = 4, id, name) {
    const source = new THREE.PointLight(temperature, strength, distance, 2);
    source.position.set(x, y, z);
    if (name) source.name = name;
    if (id) source.userData.fixture = { id, zone };
    scene.add(source);
    lamp?.(source);
    return source;
  }

  return {
    THREE, scene, materials, block, bathSwap: registerBathSwap, material, mesh, box, boxGeometry,
    cylinder, sphere, tube, copies, light, hideInOverview, setOverview, setDesign, designFinish, designOnly,
    inZone, onDesign, interactive, setStorage, toggleStorage, storageAnimations, tick,
    getStorageOpen: () => storageOpen,
    setReflectionQuality, setReflectionMotion, refreshReflections, collect, mirrorReleases,
    movableBlock, describeFurniture, getFurniture, setFurniture, modelSet, setFurnitureModel,
    applyDetails, detail, detailMaterial, caseFinishes, metalFinishes, textileFinishes, batchRooms,
    useLiteGeometry: (object, geometry) => adjustableMeshes.set(object, {
      geometry: object.geometry, alternative: { create: () => geometry },
    }),
    keepSeparate: object => exactMeshes.add(object),
    getReflectionState: () => [reflectionVersion, reflectionQuality, mirrorMotion]
  };
}

function canBatchRoomMesh(object) {
  if (!object.isMesh || object.isInstancedMesh || object.isSkinnedMesh || !object.visible ||
    object.children.length || object.material.transparent || Array.isArray(object.material) ||
    Object.hasOwn(object, 'onBeforeRender') || Object.hasOwn(object, 'onAfterRender') ||
    Object.keys(object.userData).length) return false;
  const { position, normal, uv } = object.geometry.attributes;
  return Boolean(position && normal && uv && Object.keys(object.geometry.attributes).length === 3 &&
    object.geometry.drawRange.count === Infinity && Object.keys(object.geometry.morphAttributes).length === 0);
}

function mergeRoomGeometry(THREE, sources, lite) {
  let vertexCount = 0;
  let indexCount = 0;
  const parts = sources.map(({ transform, geometry, alternative }) => {
    if (lite && alternative) geometry = alternative.instance ??= alternative.create();
    vertexCount += geometry.attributes.position.count;
    indexCount += geometry.index?.count ?? geometry.attributes.position.count;
    return { transform, geometry };
  });
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uv = new Float32Array(vertexCount * 2);
  const indices = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  const vector = new THREE.Vector3();
  const normalTransform = new THREE.Matrix3();
  let firstVertex = 0;
  let firstIndex = 0;
  for (const { transform, geometry } of parts) {
    const { position, normal, uv: sourceUv } = geometry.attributes;
    normalTransform.getNormalMatrix(transform);
    for (let i = 0; i < position.count; i++) {
      const destination = firstVertex + i;
      vector.fromBufferAttribute(position, i).applyMatrix4(transform).toArray(positions, destination * 3);
      vector.fromBufferAttribute(normal, i).applyNormalMatrix(normalTransform).toArray(normals, destination * 3);
      uv[destination * 2] = sourceUv.getX(i);
      uv[destination * 2 + 1] = sourceUv.getY(i);
    }
    const count = geometry.index?.count ?? position.count;
    for (let i = 0; i < count; i++) {
      indices[firstIndex++] = firstVertex + (geometry.index ? geometry.index.getX(i) : i);
    }
    firstVertex += position.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function roundedGeometry(THREE, w, h, d, radius, detail = 'standard') {
  const segments = detail === 'lite' ? 3 : detail === 'soft' ? 6 : 5;
  const geometry = new THREE.BoxGeometry(2, 2, 2, segments, segments, segments);
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const half = [w / 2, h / 2, d / 2];
  const core = half.map(size => size - radius);
  const samples = half.map((size, i) => {
    const inner = core[i];
    if (detail === 'lite') return [-size, -inner, inner, size];
    const shoulder = inner + radius * 0.65;
    return detail === 'soft' ? [-size, -shoulder, -inner, 0, inner, shoulder, size]
      : [-size, -shoulder, -inner, inner, shoulder, size];
  });
  const v = new THREE.Vector3();
  const difference = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    const x = samples[0][Math.round((positions.getX(i) + 1) * segments / 2)];
    const y = samples[1][Math.round((positions.getY(i) + 1) * segments / 2)];
    const z = samples[2][Math.round((positions.getZ(i) + 1) * segments / 2)];
    v.set(
      Math.max(-core[0], Math.min(core[0], x)),
      Math.max(-core[1], Math.min(core[1], y)),
      Math.max(-core[2], Math.min(core[2], z))
    );
    difference.set(x - v.x, y - v.y, z - v.z).normalize();
    normals.setXYZ(i, difference.x, difference.y, difference.z);
    v.addScaledVector(difference, radius);
    positions.setXYZ(i, v.x, v.y, v.z);
  }
  return geometry;
}

function loftGeometry(THREE, profile, squareness = 0.8, segments = 72, relief) {
  const positions = [];
  const indices = [];
  const uv = [];
  for (let i = 0; i <= segments; i++) {
    const theta = 2 * Math.PI * i / segments;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    for (let j = 0; j < profile.length; j++) {
      const [xRadius, y, zRadius] = profile[j];
      const wave = relief ? relief(theta, j) : 0;
      positions.push((xRadius + wave) * Math.sign(c) * Math.abs(c) ** squareness, y,
        (zRadius + wave) * Math.sign(s) * Math.abs(s) ** squareness);
      uv.push(i / segments, j / (profile.length - 1));
      if (i < segments && j < profile.length - 1) {
        const a = i * profile.length + j;
        const b = a + profile.length;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeBedroom(kit) {
  const {
    THREE, scene, materials, material, mesh, box, boxGeometry, cylinder, sphere, tube, copies, light,
    hideInOverview, designFinish, designOnly, onDesign, collect, movableBlock, describeFurniture, modelSet
  } = kit;
  const walnut = materials.walnut;
  const oak = materials.oakVeneer ?? walnut;
  const linen = materials.fabric;
  const weave = { map: linen.map, normalMap: linen.normalMap, normalScale: linen.normalScale,
    roughnessMap: linen.roughnessMap };
  const cream = designFinish(linen.clone(), {
    quiet: 0xf4ebdc, atelier: 0xead6c2, botanical: 0xe8e2d3
  });
  const softIvory = linen.clone();
  softIvory.color.set(0xf0e7d8);
  const headboard = designFinish(linen.clone(), {
    quiet: 0xcab9a2, atelier: 0xaa7f64, botanical: 0x87917a,
  });
  const sage = designFinish(material(0x737865, { roughness: 0.95, ...weave }), {
    quiet: 0xa89a85, atelier: 0x925244, botanical: 0x737b5c,
  });
  const stone = (materials.sandMarble ?? materials.limestone).clone();
  stone.color.set(0xe3d2ba);
  const sand = designFinish(material(0xc1a88d, { roughness: 0.93, ...weave }), {
    quiet: 0xc5b297, atelier: 0xb38a56, botanical: 0xa4a383,
  });
  const seams = designFinish(material(0xc3a78e, { roughness: 0.95 }), {
    quiet: 0xb6a28c, atelier: 0x99775d, botanical: 0x938e73,
  });
  const charcoal = material(0x35362d, { roughness: 0.64 });
  const brass = materials.brass;
  const x = 6.87;

  const rug = cream.clone();
  designFinish(rug, { quiet: 0xbfae96, atelier: 0xa58c76, botanical: 0xa4a08b });
  const rugStart = scene.children.length;
  box(rug, x, 0.013, 5.81, 3.28, 0.024, 3.03, 0.01);
  for (const sign of [-1, 1]) {
    box(seams, x + sign * 1.55, 0.026, 5.81, 0.019, 0.007, 2.86, 0.003);
    box(seams, x, 0.026, 5.81 + sign * 1.43, 3.13, 0.007, 0.019, 0.003);
  }

  const rugGroup = collect(rugStart);
  rugGroup.scale.set(0.94, 1, 0.77);
  rugGroup.position.set(8.40 - 0.94 * x, 0, -2.67 - 0.77 * 5.81);

  const bedStart = scene.children.length;
  const bedBacking = designFinish(linen.clone(), {
    quiet: 0xc3aa8a, atelier: 0x977458, botanical: 0xa3a18b,
  });
  const oakPanel = designFinish(oak.clone(), {
    quiet: 0xe6cbbb, atelier: 0xd2ae96, botanical: 0xe2cfab,
  });
  const backingCenter = x + 0.24;
  const backingWidth = 2.16;
  box(bedBacking, backingCenter, 0.72, 4.228, backingWidth, 1.42, 0.088, 0.012);
  const positions = (count, y, z) => Array.from({ length: count }, (_, i) =>
    [backingCenter + ((i + 0.5) / count - 0.5) * backingWidth, y, z]
  );
  designOnly(copies(boxGeometry(0.042, 1.36, 0.035, 0.006), walnut, positions(40, 0.745, 4.283)), 'atelier');
  designOnly(copies(boxGeometry(0.182, 1.36, 0.037, 0.008), oakPanel, positions(11, 0.735, 4.276)), 'quiet');
  designOnly(copies(boxGeometry(0.103, 1.36, 0.030, 0.008), oakPanel, positions(18, 0.735, 4.277)), 'botanical');
  box(stone, backingCenter, 1.438, 4.269, backingWidth + 0.016, 0.024, 0.116, 0.008);

  // Cushioned headboard channels use a sculpted mesh, not a row of rectangular
  // prisms. The inflated centre and tapered shoulders remain visible close up.
  function upholsteredChannel(finish, width, height, thickness, centerX, centerY, centerZ, phase = 0) {
    const radius = Math.min(0.061, width * 0.24, height * 0.13, thickness * 0.42);
    const detailed = boxGeometry(width, height, thickness, radius).clone();
    const p = detailed.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / (width * 0.5);
      const v = p.getY(i) / (height * 0.5);
      const face = p.getZ(i);
      if (face > 0) {
        const centre = Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v);
        const creases = Math.sin(v * 16 + u * 5 + phase) * 0.0025;
        p.setXYZ(i,
          p.getX(i) * (1 - 0.009 * Math.max(0, 1 - v * v)),
          p.getY(i) + 0.003 * Math.sin(u * 3 + phase) * centre,
          face + 0.026 * Math.pow(centre, 0.58) + creases);
      }
    }
    detailed.computeVertexNormals();
    const panel = mesh(detailed, finish, centerX, centerY, centerZ);
    kit.useLiteGeometry(panel, boxGeometry(width, height, thickness, radius));
    return panel;
  }

  const linenHeadStart = scene.children.length;
  box(headboard, x, 0.77, 4.362, 1.965, 1.04, 0.124, 0.061);
  for (const index of [-3, -2, -1, 0, 1, 2, 3]) {
    const height = 0.849 + 0.172 * (1 - Math.abs(index) / 5);
    const centerX = x + index * 0.277;
    const centerY = 0.28 + height / 2;
    upholsteredChannel(headboard, 0.271, height, 0.16,
      centerX, centerY, 4.433, index * 0.73);
    // The seams and two shallow upholstered button recesses are subtly
    // contrasting, like a hand-finished upholstered hotel headboard.
    for (const buttonY of [centerY - height * 0.19, centerY + height * 0.18]) {
      const recess = sphere(seams, centerX, buttonY, 4.542, 0.012, 0.011, 0.004);
      recess.castShadow = false;
      const inset = sphere(headboard, centerX, buttonY, 4.546, 0.0045, 0.0045, 0.0024);
      inset.castShadow = false;
    }
  }
  const linenHead = collect(linenHeadStart);
  const linenFrame = box(headboard, x, 0.253, 5.49, 1.91, 0.29, 2.14, 0.098);

  const oakHeadStart = scene.children.length;
  box(oakPanel, x, 0.785, 4.367, 1.968, 0.961, 0.111, 0.053);
  box(oak, x, 1.21, 4.419, 1.956, 0.069, 0.073, 0.023);
  box(oak, x, 0.526, 4.429, 1.956, 0.057, 0.064, 0.022);
  const slats = Array.from({ length: 16 }, (_, i) => [x - 0.885 + i * 0.118, 0.851, 4.431]);
  copies(boxGeometry(0.063, 0.588, 0.067, 0.024), oakPanel, slats);
  const oakHead = collect(oakHeadStart);
  const oakFrame = box(oakPanel, x, 0.224, 5.486, 1.949, 0.249, 2.18, 0.046);

  const upholsteredHeadStart = scene.children.length;
  const saddle = designFinish(material(0xb48668, { roughness: 0.81, ...weave }), {
    quiet: 0xb68c6e, atelier: 0x967058, botanical: 0x81705a,
  });
  box(saddle, x, 0.794, 4.381, 1.967, 1.009, 0.159, 0.077);
  for (let i = 0; i < 3; i++) {
    const height = i === 1 ? 0.878 : 0.839;
    const face = upholsteredChannel(saddle, 0.626, height, 0.136,
      x + (i - 1) * 0.627, 0.826, 4.448, i * 1.3);
    face.rotation.y = (1 - i) * 0.035;
    for (const stitchY of [0.578, 0.826, 1.073]) {
      const stitched = tube(seams, [
        [x + (i - 1) * 0.627 - 0.24, stitchY, 4.532],
        [x + (i - 1) * 0.627, stitchY + 0.003, 4.544],
        [x + (i - 1) * 0.627 + 0.24, stitchY, 4.532],
      ], 0.003, 20);
      stitched.castShadow = false;
    }
  }
  const hotelHead = collect(upholsteredHeadStart);
  const hotelFrame = box(walnut, x, 0.224, 5.498, 1.936, 0.226, 2.176, 0.045);
  const bedModels = modelSet('linen', [
    ['linen', 'Oblé čalúnené čelo', [linenFrame, linenHead]],
    ['oak', 'Rám z prírodného duba', [oakFrame, oakHead]],
    ['hotel', 'Hotelové čalúnenie a orech', [hotelFrame, hotelHead]],
  ]);
  const heads = { linen: linenHead, oak: oakHead, hotel: hotelHead };
  const headChoices = { 'ivory-linen': 'linen', 'natural-oak': 'oak', tobacco: 'hotel' };
  const ivoryHead = linen.clone();
  ivoryHead.color.set(0xe4d4bf);
  const naturalHead = oak.clone();
  naturalHead.color.set(0xe3c4a1);
  const tobaccoHead = saddle.clone();
  tobaccoHead.color.set(0x9d6849);
  const headFinishes = { 'ivory-linen': ivoryHead, 'natural-oak': naturalHead, tobacco: tobaccoHead };
  kit.detailMaterial('bedHeadboard', Object.values(heads), [headboard, oakPanel, oak, saddle], headFinishes);
  kit.detail('bedHeadboard', choice => {
    const selected = Object.hasOwn(headChoices, choice) ? headChoices[choice] : bedModels.current();
    let changed = false;
    for (const [id, group] of Object.entries(heads)) {
      const visible = id === selected;
      if (group.visible === visible) continue;
      group.visible = visible;
      changed = true;
    }
    return changed;
  });

  box(charcoal, x, 0.101, 5.48, 1.64, 0.188, 1.91, 0.052);
  const linensStart = scene.children.length;
  // A removable mattress topper with a rolled edge and its own seam, floating
  // slightly above the hardwood bed surround.
  box(softIvory, x, 0.456, 5.51, 1.81, 0.218, 2.04, 0.092);
  const mattressEdge = softIvory.clone();
  mattressEdge.color.multiplyScalar(0.88);
  mattressEdge.roughness = 0.98;
  for (const side of [-1, 1]) {
    const mx = x + side * 0.869;
    const lip = tube(mattressEdge, [
      [mx, 0.506, 4.529], [mx + side * 0.003, 0.510, 5.52],
      [mx, 0.506, 6.493],
    ], 0.005, 36);
    lip.castShadow = false;
  }
  cream.side = THREE.DoubleSide;
  function duvetPoint(u, v) {
    const edge = Math.abs(2 * u - 1);
    const foot = Math.max(0, (v - 0.84) / 0.16);
    const hang = Math.max(0, (edge - 0.795) / 0.205);
    const ripple = Math.sin(u * 23 + 5.6 * v) * 0.021 * (0.6 + hang);
    const crease = Math.sin(u * 52 - v * 13 + 0.9 * Math.sin(v * 8)) * 0.007 * (0.75 + hang);
    const puff = Math.sin(Math.PI * u) ** 0.73 * Math.sin(v * Math.PI) * 0.023;
    return [
      2.055 * (u - 0.5) + foot * Math.sin(v * 42 + u * 5) * 0.015,
      0.594 + ripple + crease + puff - hang ** 1.62 * 0.184 - foot ** 1.64 * 0.103,
      1.79 * v + hang * 0.037 * Math.sin(u * 19 + v * 7),
    ];
  }
  const linenX = x - 0.012;
  mesh(fabricSurface(THREE, 52, 49, duvetPoint), cream, linenX, 0, 4.875);
  const edgeLinen = cream.clone();
  edgeLinen.color.multiplyScalar(0.90);
  for (const edge of [0.009, 0.991]) {
    const path = Array.from({ length: 18 }, (_, i) => {
      const [x, y, z] = duvetPoint(edge, 0.038 + 0.94 * i / 17);
      return [linenX + x, y + 0.002, 4.875 + z];
    });
    tube(edgeLinen, path, 0.006, 26);
  }
  box(cream, x - 0.015, 0.611, 4.946, 1.889, 0.052, 0.155, 0.024);

  for (const sign of [-1, 1]) {
    const pillow = styledPillow(kit, softIvory, 0.76, 0.197, 0.522);
    pillow.position.set(x + sign * 0.418, 0.722, 4.78 + sign * 0.017);
    pillow.rotation.x = -0.36 + sign * 0.037;
    pillow.rotation.y = sign * 0.091;
    const cushion = styledPillow(kit, sign < 0 ? sand : sage, 0.494, 0.156, 0.35);
    cushion.position.set(x + sign * 0.275, 0.724, 5.017 - sign * 0.018);
    cushion.rotation.x = -0.61 + sign * 0.045;
    cushion.rotation.y = sign * 0.163;
  }

  function runnerPoint(u, v) {
    const xOffset = 2.035 * (u - 0.5);
    const zOffset = v * 0.96;
    const fold = Math.sin(u * 36 + v * 4) * 0.019 + Math.sin(u * 74 - v * 1.7) * 0.007;
    const drape = Math.max(0, (v - 0.90) / 0.10);
    const side = Math.max(0, (Math.abs(u * 2 - 1) - 0.82) / 0.18);
    const freeHeight = 0.646 + fold - drape ** 1.47 * 0.220 - side ** 1.57 * 0.120;

    // Keep folded fabric above the uneven duvet surface before it drapes over the foot.
    const duvetU = 0.5 + xOffset / 2.055;
    const duvetV = (5.83 + zOffset - 4.875) / 1.79;
    let duvetHeight = 0;
    for (const du of [-0.010, 0, 0.010]) {
      for (const dv of [-0.018, 0, 0.018]) {
        duvetHeight = Math.max(duvetHeight, duvetPoint(
          THREE.MathUtils.clamp(duvetU + du, 0, 1),
          THREE.MathUtils.clamp(duvetV + dv, 0, 1),
        )[1]);
      }
    }
    const backing = 1 - THREE.MathUtils.smoothstep(5.83 + zOffset, 6.701, 6.742);
    const height = freeHeight + Math.max(0, duvetHeight + 0.016 - freeHeight) * backing;
    return [xOffset, height, zOffset];
  }
  sage.side = THREE.DoubleSide;
  mesh(fabricSurface(THREE, 42, 36, runnerPoint), sage, x - 0.011, 0, 5.83);
  const tassels = Array.from({ length: 35 }, (_, i) => {
    const [dx, y, dz] = runnerPoint(i / 34, 1);
    return [x - 0.011 + dx, y, 5.831 + dz];
  });
  const stitch = new THREE.CatmullRomCurve3([
    new THREE.Vector3(), new THREE.Vector3(0.006, -0.029, 0.018), new THREE.Vector3(0.011, -0.043, 0.012)
  ]);
  copies(new THREE.TubeGeometry(stitch, 4, 0.0035, 5, false), sage, tassels);
  const linens = collect(linensStart);
  const textileBases = [cream, edgeLinen, softIvory, sand, sage];
  kit.detailMaterial('bedBedding', [linens], textileBases, kit.textileFinishes(textileBases, {
    ivory: [0xf1e8d8, 0xddd0be, 0xf1e8d9, 0xe5d6c2, 0xd4c4ab],
    taupe: [0xcab7a1, 0xb29d87, 0xe8d8c5, 0xbeab96, 0xa6917e],
    olive: [0xd4d5bf, 0xb5ba9c, 0xe6dfc9, 0xa7ac91, 0x767c61],
  }));
  const bedBounds = movableBlock(x - 0.96, 4.37, x + 0.96, 6.68);
  const bedObstacles = [bedBounds];
  const glow = material(0xffe4b3, { emissive: 0xffb570, emissiveIntensity: 0.34, roughness: 0.4 });
  for (const sign of [-1, 1]) {
    const sx = x + sign * 1.165;
    const tableShift = sign < 0 ? 0.565 : 0;
    box(walnut, sx, 0.43, 4.625 + tableShift, 0.40, 0.29, 0.40, 0.028);
    box(stone, sx, 0.592, 4.626 + tableShift, 0.42, 0.035, 0.41, 0.013);
    box(brass, sx, 0.474, 4.829 + tableShift, 0.118, 0.014, 0.012, 0.004);
    if (tableShift) {
      for (const vx of [-0.139, 0.139]) {
        for (const vz of [-0.142, 0.142]) {
          cylinder(brass, sx + vx, 0.143, 4.625 + tableShift + vz, 0.014, 0.287, 0.012, 12);
        }
      }
    }
    const lampX = sx + (sign < 0 ? 0.42 : 0);
    const rosette = cylinder(brass, lampX, 1.186, 4.357, 0.057, 0.025);
    rosette.rotation.x = Math.PI / 2;
    tube(brass, [[lampX, 1.186, 4.35], [lampX, 1.196, 4.505], [lampX, 1.155, 4.527]], 0.033);
    cylinder(brass, lampX, 1.108, 4.524, 0.105, 0.147, 0.072);
    sphere(glow, lampX, 1.024, 4.524, 0.074, 0.025, 0.074);
    light(lampX, 1.004, 4.612, 6.0, 0xffb672, 2.9, `lamp-bed-${sign < 0 ? 'left' : 'right'}`, sign < 0 ? 'Ľavá lampa pri posteli' : 'Pravá lampa pri posteli');
    bedObstacles.push(movableBlock(sx - 0.21, 4.40 + tableShift, sx + 0.21, 4.84 + tableShift));
  }
  box(sage, x - 1.15, 0.632, 5.210, 0.189, 0.038, 0.141, 0.006).rotation.y = 0.19;
  box(cream, x - 1.15, 0.655, 5.203, 0.168, 0.025, 0.128, 0.005).rotation.y = -0.12;
  vase(kit, x + 1.16, 0.614, 4.641, 0.067, 0.157, stone, sage);

  const printFrame = new THREE.Group();
  scene.add(printFrame);
  hideInOverview(printFrame);
  const frame = box(walnut, x + 0.03, 1.936, 4.208, 0.88, 0.51, 0.051, 0.007, printFrame);
  const artOptions = [
    ['quiet', [0xd0c5b1, 0x827665, 0xa8a499, 0xb59b7c]],
    ['atelier', [0xc59887, 0x79483f, 0x4e3b34, 0xdcb795]],
    ['botanical', [0xc7c8a8, 0x536150, 0x75816a, 0xc1a786]]
  ];
  for (const [name, palette] of artOptions) {
    const art = abstractArt(THREE, palette, name);
    designOnly(mesh(new THREE.PlaneGeometry(0.83, 0.46), art, frame.position.x, frame.position.y, 4.238, printFrame), name);
  }

  const bedGroup = collect(bedStart);
  // This independently transformed holder replaces the entire old bed geometry.
  // It follows the same assembly transform so theme and layout changes remain
  // correct. Existing built-in night lamps remain untouched.
  const realBed = new THREE.Group();
  realBed.name = 'Reálna 3D posteľ a nočné stolíky';
  realBed.visible = false;
  scene.add(realBed);
  bedModels.choices.push({ id: 'real', label: 'Realistická posteľ (GLB CC0)', parts: [realBed] });
  const originalBedApply = bedModels.apply;
  bedModels.apply = id => {
    const ok = originalBedApply(id);
    if (ok) bedGroup.visible = id !== 'real';
    return ok;
  };
  void mountRealAsset(THREE, {
    key: 'bed', parent: realBed, position: [x, 0, 5.49],
    size: [1.91, 1.15, 2.20], yaw: 0, priority: true,
    onReady() { kit.setFurnitureModel('bed', 'real'); },
  });
  for (const sign of [-1, 1]) {
    const near = x + sign * 1.165;
    void mountRealAsset(THREE, {
      key: 'bedside', parent: realBed,
      position: [near, 0, 4.625 + (sign < 0 ? 0.565 : 0)],
      size: [0.39, 0.61, 0.40], yaw: sign < 0 ? Math.PI : 0,
    });
  }
  makeBedroomAccents(kit);
  makeCurtains(kit, -4.025, 5.64, 7.46);

  makeWardrobe(kit, walnut, brass);

  const deskStart = scene.children.length;
  box(walnut, 9.335, 0.754, 5.64, 0.54, 0.081, 1.19, 0.028);
  for (const z of [5.16, 6.12]) {
    box(charcoal, 9.16, 0.369, z, 0.041, 0.72, 0.042, 0.009);
    box(charcoal, 9.53, 0.369, z, 0.041, 0.72, 0.042, 0.009);
  }
  box(charcoal, 9.22, 0.805, 5.55, 0.261, 0.022, 0.372, 0.007);
  box(charcoal, 9.335, 0.931, 5.55, 0.024, 0.26, 0.372, 0.008).rotation.z = -0.12;
  const display = material(0x54625e, { roughness: 0.34, emissive: 0x384843, emissiveIntensity: 0.12 });
  box(display, 9.32, 0.938, 5.55, 0.010, 0.226, 0.34, 0.004).rotation.z = -0.12;
  cylinder(brass, 9.42, 0.821, 6.097, 0.09, 0.029);
  tube(brass, [[9.42, 0.83, 6.097], [9.44, 1.161, 6.097], [9.279, 1.226, 6.097], [9.23, 1.161, 6.097]], 0.025);
  cylinder(charcoal, 9.23, 1.119, 6.097, 0.06, 0.121, 0.12);
  light(9.16, 1.055, 6.097, 2.9, 0xffc281, 1.9, 'lamp-desk', 'Stolová lampa');
  const deskGroup = collect(deskStart);

  const chairStart = scene.children.length;
  const chairX = 8.83;
  box(sage, chairX, 0.465, 5.64, 0.423, 0.105, 0.467, 0.052);
  const upholsteredBack = upholsteredChannel(sage, 0.416, 0.420, 0.119,
    chairX - 0.187, 0.709, 5.64, 2.1);
  upholsteredBack.rotation.z = -0.15;
  // Delicate piping around the office chair back and a shaped lumbar pad.
  const officeStitch = sage.clone();
  officeStitch.color.multiplyScalar(0.78);
  for (const z of [5.445, 5.833]) {
    const edge = tube(officeStitch, [
      [chairX - 0.113, 0.517, z], [chairX - 0.094, 0.704, z],
      [chairX - 0.112, 0.896, z],
    ], 0.0032, 22);
    edge.castShadow = false;
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = cylinder(walnut, chairX + sx * 0.15, 0.236, 5.64 + sz * 0.168, 0.029, 0.412, 0.021, 14);
      leg.rotation.z = sx * 0.15;
      leg.rotation.x = sz * 0.10;
    }
  }
  const deskBounds = movableBlock(9.06, 5.04, 9.6, 6.24);
  const chairBounds = movableBlock(8.56, 5.40, 9.075, 5.90);
  describeFurniture('desk', 'Pracovný stôl', [1.19, 0.54, 0.80], deskBounds);
  const chairGroup = collect(chairStart);
  // Rotate the original upholstered chair *around its seat centre*, not the
  // room origin. Its backrest was on the desk side; the occupant faced the
  // balcony rather than the desktop. The GLB receives the same 180° correction.
  const chairSeat = new THREE.Group();
  chairSeat.position.set(chairX, 0, 5.64);
  chairSeat.rotation.y = Math.PI;
  for (const part of [...chairGroup.children]) {
    part.position.x -= chairX;
    part.position.z -= 5.64;
    chairSeat.add(part);
  }
  chairGroup.add(chairSeat);

  const realDesk = new THREE.Group();
  const realChair = new THREE.Group();
  realDesk.name = 'Realistický pracovný stôl GLB';
  realChair.name = 'Realistická pracovná stolička GLB';
  scene.add(realDesk, realChair);
  void mountRealAsset(THREE, {
    key: 'officeDesk', parent: realDesk,
    position: [9.335, 0, 5.64], size: [0.57, 0.76, 1.18],
    yaw: Math.PI / 2, priority: true,
    onReady() { deskGroup.visible = false; kit.refreshReflections?.(); },
  });
  void mountRealAsset(THREE, {
    key: 'officeChair', parent: realChair,
    position: [chairX, 0, 5.64], size: [0.43, 0.89, 0.48],
    // Combined with the room's 180° assembly rotation, this faces the seat
    // toward the desk and keeps the backrest behind the occupant.
    yaw: Math.PI / 2, priority: true,
    onReady() { chairGroup.visible = false; kit.refreshReflections?.(); },
  });
  let bedroomDesign = 'quiet';
  let bedPosition = 'preset';

  function placeBed(position) {
    bedPosition = position;
    const offset = bedPosition === 'offset' ? (bedroomDesign === 'quiet' ? -0.14 : -0.20) : 0;
    if (bedroomDesign === 'botanical') {
      moveAssembly(THREE, bedGroup, bedObstacles, Math.PI, 8.61 + x + offset, 2.927);
    } else {
      const center = bedroomDesign === 'atelier' ? 8.58 : 8.42;
      moveAssembly(THREE, bedGroup, bedObstacles, 0, center - x + offset, -8.257);
    }
    // Align the imported bed with the same design-dependent transformation.
    realBed.position.copy(bedGroup.position);
    realBed.rotation.copy(bedGroup.rotation);
    rugGroup.position.x = 8.40 - 0.94 * x + offset * 0.62;
  }

  describeFurniture('bed', 'Manželská posteľ', [1.92, 2.31, 1.29], bedBounds, {
    options: [['preset', 'Podľa návrhu'], ['offset', 'Posunutá pozdĺž steny']],
    current: () => bedPosition,
    apply: placeBed
  }, bedModels);

  onDesign((design, options) => {
    const resetLayout = options.resetLayout ?? bedroomDesign !== design;
    bedroomDesign = design;
    placeBed(resetLayout ? 'preset' : bedPosition);
    const deskZ = { quiet: -2.27, atelier: -3.13, botanical: -2.48 }[design];
    moveAssembly(THREE, deskGroup, [deskBounds], Math.PI, 14.497, 5.64 + deskZ);
    // Keep 18–22 cm of clearance between the desk and chair footprint.
    // Previous pivot 14.355 placed the chair BACK inside the desktop.
    moveAssembly(THREE, chairGroup, [chairBounds], Math.PI, 14.695, 5.64 + deskZ);
    // Both GLB replacements follow original no-collision workstations.
    realDesk.position.copy(deskGroup.position);
    realDesk.rotation.copy(deskGroup.rotation);
    realChair.position.copy(chairGroup.position);
    realChair.rotation.copy(chairGroup.rotation);
  });

  const pendant = material(0xe8d6b6, {
    roughness: 0.89, emissive: 0xd28b49, emissiveIntensity: 0.18, side: THREE.DoubleSide
  });
  hideInOverview(cylinder(brass, 8.18, 2.615, -2.57, 0.071, 0.048));
  hideInOverview(cylinder(charcoal, 8.18, 2.478, -2.57, 0.009, 0.253));
  const pendantProfile = [
    [0.006, 0.22, 0.006], [0.092, 0.21, 0.092], [0.186, 0.154, 0.186],
    [0.259, 0.076, 0.259], [0.285, 0.015, 0.285], [0.279, 0.001, 0.279],
    [0.216, 0.012, 0.216], [0.001, 0.017, 0.001]
  ];
  hideInOverview(mesh(loftGeometry(THREE, pendantProfile, 0.97), pendant, 8.18, 2.13, -2.57));
  hideInOverview(sphere(glow, 8.18, 2.142, -2.57, 0.104, 0.034, 0.104));
  light(8.18, 2.08, -2.57, 22, 0xffc48b, 4.7, 'lamp-bedroom', 'Stropné svietidlo');
}

function moveAssembly(THREE, group, colliders, rotation, dx, dz) {
  group.rotation.y = rotation;
  group.position.set(dx, 0, dz);
  group.updateMatrix();
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  colliders.forEach(({ original: [x0, z0, x1, z1], current }) => {
    corners[0].set(x0, 0, z0).applyMatrix4(group.matrix);
    corners[1].set(x1, 0, z1).applyMatrix4(group.matrix);
    corners[2].set(x0, 0, z1).applyMatrix4(group.matrix);
    corners[3].set(x1, 0, z0).applyMatrix4(group.matrix);
    current[0] = Math.min(...corners.map(point => point.x));
    current[1] = Math.min(...corners.map(point => point.z));
    current[2] = Math.max(...corners.map(point => point.x));
    current[3] = Math.max(...corners.map(point => point.z));
  });
}

function makeWardrobe(kit, walnut, brass) {
  const {
    THREE, scene, materials, designFinish, material, box, cylinder, tube,
    movableBlock, describeFurniture, interactive, storageAnimations, toggleStorage, getStorageOpen,
    copies, boxGeometry, modelSet
  } = kit;
  const cabinet = new THREE.Group();
  cabinet.name = 'Vstavaný šatník v spálni';
  cabinet.position.set(6.78, 0, -0.799);
  scene.add(cabinet);
  const finish = designFinish(material(0xaba28f, {
    roughness: 0.63, normalMap: materials.oakVeneer?.normalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
  }), { quiet: 0xbdb49f, atelier: 0x816450, botanical: 0x7c856d });
  const oak = materials.oakVeneer ?? walnut;
  const frontOak = designFinish(oak.clone(), {
    quiet: 0xe5c7a4, atelier: 0xd5af94, botanical: 0xd4c0a2,
  });
  const flutedOak = designFinish(oak.clone(), {
    quiet: 0xd7b28d, atelier: 0xbe9577, botanical: 0xc8b090,
  });
  const textiles = [0xc3af97, 0x7c7e68, 0x665749].map(color => material(color, {
    map: materials.fabric.map, normalMap: materials.fabric.normalMap, roughness: 0.94,
  }));
  box(walnut, 0, 1.171, 0.237, 1.078, 2.338, 0.032, 0.005, cabinet);
  for (const x of [-0.521, -0.052, 0.521]) {
    box(walnut, x, 1.171, 0, 0.031, 2.338, 0.51, 0.005, cabinet);
  }
  for (const y of [0.057, 2.310]) {
    box(walnut, 0, y, 0, 1.076, 0.047, 0.512, 0.005, cabinet);
    box(brass, 0, y + (y < 1 ? 0.029 : -0.029), -0.238, 1.048, 0.010, 0.050, 0.002, cabinet);
  }

  const interior = new THREE.Group();
  interior.name = 'Vnútro šatníka';
  interior.visible = false;
  cabinet.add(interior);
  storageAnimations.push(amount => { interior.visible = amount > 0.004; });
  for (const y of [0.366, 0.768, 1.176, 1.585, 2.018]) {
    box(oak, 0.233, y, 0.004, 0.544, 0.024, 0.453, 0.004, interior);
  }
  for (const y of [0.418, 2.024]) {
    box(oak, -0.286, y, 0.004, 0.436, 0.024, 0.453, 0.004, interior);
  }
  const wardrobeLight = material(0xffe6c1, {
    emissive: 0xffbc79, emissiveIntensity: 0.56, roughness: 0.49,
  });
  box(wardrobeLight, 0, 2.275, -0.183, 0.951, 0.011, 0.011, 0.003, interior);
  const rail = cylinder(brass, -0.288, 1.844, 0.005, 0.011, 0.433, 0.011, 16);
  rail.rotation.z = Math.PI / 2;
  interior.add(rail);
  for (let i = 0; i < 4; i++) {
    const x = -0.467 + i * 0.107;
    const hanger = tube(oak, [[x, 1.762, -0.143], [x, 1.815, 0.008], [x, 1.762, 0.158]], 0.013, 10);
    interior.add(hanger);
    const hook = tube(brass, [[x, 1.80, 0.009], [x, 1.845, 0.009], [x, 1.862, 0.026]], 0.007, 8);
    interior.add(hook);
    const cloth = fabricSurface(THREE, 16, 12, (u, v) => [
      x + Math.sin(24 * u + 1.8 * v) * (0.008 + 0.014 * v),
      1.776 - (0.54 + i % 2 * 0.13) * v - Math.abs(u - 0.5) * 0.074,
      0.005 + (u - 0.5) * (0.30 - v * 0.035),
    ]);
    const woven = textiles[i % 3].clone();
    woven.side = THREE.DoubleSide;
    const garment = new THREE.Mesh(cloth, woven);
    garment.receiveShadow = true;
    interior.add(garment);
  }
  for (const [lane, y] of [0.384, 0.787, 1.195].entries()) {
    for (let i = 0; i < 3; i++) {
      box(textiles[(lane + i) % 3], 0.229, y + 0.021 + i * 0.041, -0.014,
        0.302 - i * 0.012, 0.044, 0.271 - i * 0.015, 0.016, interior)
        .rotation.y = (i - 1) * 0.07;
    }
  }
  box(textiles[2], 0.232, 1.692, 0.002, 0.311, 0.185, 0.308, 0.015, interior);
  box(brass, 0.232, 1.723, -0.159, 0.088, 0.025, 0.011, 0.005, interior);

  const doors = new THREE.Group();
  doors.name = 'Posuvné dvere šatníka';
  cabinet.add(doors);
  const oakFronts = [];
  const flutedFronts = [];
  const paintedFronts = [];
  for (let i = 0; i < 3; i++) {
    const leaf = new THREE.Group();
    const x = -0.353 + i * 0.352;
    leaf.position.set(x, 0, -0.270 - i * 0.024);
    doors.add(leaf);
    oakFronts.push(box(frontOak, 0, 1.171, 0, 0.345, 2.233, 0.019, 0.006, leaf));
    paintedFronts.push(box(finish, 0, 1.171, 0, 0.345, 2.233, 0.019, 0.007, leaf));
    const fluted = new THREE.Group();
    leaf.add(fluted);
    box(frontOak, 0, 1.171, 0.005, 0.344, 2.233, 0.019, 0.006, fluted);
    const reeding = Array.from({ length: 14 }, (_, j) => [-0.157 + j * 0.0241, 1.171, -0.009]);
    fluted.add(copies(boxGeometry(0.017, 2.212, 0.017, 0.008), flutedOak, reeding));
    flutedFronts.push(fluted);
    box(brass, 0.107, 1.08, -0.022, 0.017, 0.32, 0.019, 0.005, leaf);
    storageAnimations.push(amount => { leaf.position.x = THREE.MathUtils.lerp(x, 0.351 - i * 0.012, amount); });
  }

  const bounds = movableBlock(6.242, -1.128, 7.319, -0.546);
  const wardrobeModels = modelSet('oak', [
    ['oak', 'Hladký prírodný dub', oakFronts],
    ['fluted', 'Drážkované dubové dvierka', flutedFronts],
    ['lacquer', 'Matný lak', paintedFronts],
  ]);
  describeFurniture('wardrobe', 'Vstavaný šatník', [1.08, 0.58, 2.34], bounds, null, wardrobeModels);
  cabinet.userData.action = 'wardrobe';
  interactive?.(cabinet, { id: 'wardrobe', label: 'Vstavaný šatník', getOpen: getStorageOpen, onToggle: toggleStorage });
}

function styledPillow(kit, cloth, width, height, depth) {
  const { THREE, scene, mesh } = kit;
  const pillow = new THREE.Group();
  scene.add(pillow);
  mesh(pillowGeometry(THREE, width, height, depth), cloth, 0, 0, 0, pillow);
  const stitches = [];
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * 2 * Math.PI;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    stitches.push(new THREE.Vector3(
      width * 0.492 * Math.sign(cos) * Math.abs(cos) ** 0.34,
      Math.sin(angle * 3 + 0.9) * height * 0.035,
      depth * 0.491 * Math.sign(sin) * Math.abs(sin) ** 0.36,
    ));
  }
  const finish = cloth.clone();
  finish.color.multiplyScalar(0.895);
  const path = new THREE.CatmullRomCurve3(stitches, true);
  mesh(new THREE.TubeGeometry(path, 42, 0.0027, 4, true), finish, 0, 0, 0, pillow);
  return pillow;
}

function pillowGeometry(THREE, width, height, depth) {
  const geometry = roundedGeometry(THREE, width, height, depth, height * 0.48, 'soft');
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const u = 2 * position.getX(i) / width;
    const v = 2 * position.getZ(i) / depth;
    const face = position.getY(i) / (height / 2);
    const puff = (1 - u ** 2) * (1 - v ** 2);
    const wrinkle = Math.sin(12 * u + 0.5 * v) * Math.max(0, Math.abs(v) - 0.72) * 0.018;
    position.setY(i, position.getY(i) + face * (height * 0.17 * puff + wrinkle));
    position.setX(i, position.getX(i) * (1 - (1 - v ** 2) * 0.024));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function makeBedroomAccents(kit) {
  const { THREE, scene, materials, designOnly, material, box, mesh, tube, movableBlock, onDesign } = kit;
  const groupFor = name => {
    const group = new THREE.Group();
    scene.add(group);
    return designOnly(group, name);
  };
  const quiet = groupFor('quiet');
  const atelier = groupFor('atelier');
  const clay = material(0xa88a77, { roughness: 0.76, normalMap: materials.plaster.normalMap });
  const paper = material(0xd2c4b1, { roughness: 0.93, map: materials.fabric.map });
  box(clay, 5.11, 0.808, -2.00, 0.13, 0.037, 0.113, 0.007, quiet);
  box(paper, 5.11, 0.839, -2.01, 0.118, 0.024, 0.107, 0.006, quiet).rotation.y = 0.17;
  box(clay, 5.11, 0.808, -2.86, 0.13, 0.037, 0.113, 0.007, atelier);
  box(paper, 5.11, 0.839, -2.87, 0.118, 0.024, 0.107, 0.006, atelier).rotation.y = -0.14;
  const botanical = groupFor('botanical');
  const moss = material(0x6f7b54, { side: THREE.DoubleSide, roughness: 0.69 });
  const olive = material(0x384c35, { side: THREE.DoubleSide, roughness: 0.77 });
  const stem = material(0x77815d);
  const mattePot = material(0xa99976, { normalMap: materials.plaster.normalMap, roughness: 0.93 });
  const plantX = 9.755;
  const plantZ = -3.730;
  const plantBounds = movableBlock(9.60, -3.90, 9.91, -3.56);
  onDesign(name => {
    const bounds = name === 'botanical' ? plantBounds.original : [-10, -10, -10, -10];
    plantBounds.current.splice(0, 4, ...bounds);
  });
  mesh(loftGeometry(THREE, [
    [0.118, 0, 0.118], [0.151, 0.027, 0.151], [0.171, 0.231, 0.171],
    [0.168, 0.243, 0.168], [0.151, 0.243, 0.151], [0.142, 0.212, 0.142],
    [0.001, 0.212, 0.001],
  ], 1, 48), mattePot, plantX, 0.016, plantZ, botanical);
  for (let i = 0; i < 11; i++) {
    const angle = 2.4 * i;
    const reach = 0.21 + (i % 4) * 0.043;
    const dx = Math.cos(angle) * reach * (Math.cos(angle) > 0 ? 0.51 : 1);
    const dz = Math.sin(angle) * reach * (Math.sin(angle) < 0 ? 0.64 : 1);
    const base = 0.29 + (i % 6) * 0.112;
    const rise = 0.24 + (i % 3) * 0.044;
    const branch = tube(stem, [
      [plantX, 0.23, plantZ],
      [plantX + dx * 0.21, base, plantZ + dz * 0.21],
      [plantX + dx * 0.62, base + rise * 0.51, plantZ + dz * 0.62],
    ], 0.009, 10);
    botanical.add(branch);
    const shape = fabricSurface(THREE, 10, 14, (u, v) => {
      const width = Math.sin(Math.PI * v) ** 0.71 * (u - 0.5) * 0.18;
      const length = 0.6 + 0.79 * v;
      return [
        plantX + dx * length - Math.sin(angle) * width,
        base + rise * (0.49 + 1.1 * v - 0.67 * v ** 2) + (0.5 - Math.abs(u - 0.5)) * Math.sin(v * Math.PI) * 0.04,
        plantZ + dz * length + Math.cos(angle) * width,
      ];
    });
    mesh(shape, i % 3 ? moss : olive, 0, 0, 0, botanical);
  }
}

function makeCurtains(kit, z, left, right) {
  const { THREE, scene, materials, material, mesh, box, hideInOverview, designFinish } = kit;
  const group = new THREE.Group();
  scene.add(group);
  hideInOverview(group);
  const track = material(0x7a6550, { metalness: 0.57, roughness: 0.48 });
  const curtain = designFinish(materials.fabric.clone(), {
    quiet: 0xe2d1b8, atelier: 0xc3a487, botanical: 0xc6c6a9,
  });
  curtain.side = THREE.DoubleSide;
  curtain.normalScale.set(0.225, 0.225);
  const sheer = material(0xf2e6d5, {
    side: THREE.DoubleSide, roughness: 0.98, transparent: true, opacity: 0.56, depthWrite: false,
    map: materials.fabric.map, normalMap: materials.fabric.normalMap,
    normalScale: new THREE.Vector2(0.112, 0.112), emissive: 0x684424, emissiveIntensity: 0.095
  });
  const x = (left + right) / 2;
  box(track, x, 2.613, z, right - left + 0.156, 0.034, 0.044, 0.005, group);
  box(track, x, 2.595, z + 0.053, right - left + 0.152, 0.022, 0.030, 0.005, group);

  for (const sign of [-1, 1]) {
    const start = sign < 0 ? left : right;
    const fabric = fabricSurface(THREE, 42, 27, (u, v) => {
      const width = 0.268 + 0.119 * v ** 1.49 - 0.068 * Math.sin(Math.PI * v);
      const fold = Math.sin(34.6 * u + Math.sin(Math.PI * v) * 0.82 + sign * 0.2);
      const smallFold = Math.sin(71 * u + 3.1 * v) * 0.005 * (0.5 + v);
      return [
        start - sign * (width * u + 0.022 * v ** 2),
        2.592 - 2.552 * v + (Math.cos(u * 34) * 0.012 + 0.006) * v ** 7,
        z + fold * (0.038 + 0.022 * v) + smallFold - 0.027 * v ** 6
      ];
    });
    const outer = mesh(fabric, curtain, 0, 0, 0, group);
    outer.receiveShadow = false;
    const innerFabric = fabricSurface(THREE, 28, 23, (u, v) => [
      start - sign * (0.23 + 0.164 * u + Math.sin(v * 2.2) * 0.027),
      2.581 - 2.553 * v + Math.cos(29 * u) * 0.009 * v ** 6,
      z + 0.055 + Math.sin(u * 26 + v * 0.91) * (0.023 + 0.018 * v)
    ]);
    const innerPanel = mesh(innerFabric, sheer, 0, 0, 0, group);
    innerPanel.castShadow = false;
  }
  for (const [windowX, windowZ, windowWidth] of [[4.915, -0.865, 0.648], [10.035, -2.82, 0.566]]) {
    box(curtain, windowX, 2.288, windowZ, 0.055, 0.062, windowWidth, 0.011, group);
    for (let j = 0; j < 4; j++) {
      box(curtain, windowX, 2.247 - j * 0.049, windowZ, 0.031, 0.054, windowWidth - 0.008, 0.012, group);
    }
  }
}

function fabricSurface(THREE, columns, rows, sample) {
  const positions = [];
  const uv = [];
  const triangles = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const u = i / columns;
      const v = j / rows;
      positions.push(...sample(u, v));
      uv.push(u, v);
      if (i < columns && j < rows) {
        const a = j * (columns + 1) + i;
        const b = a + columns + 1;
        triangles.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

function abstractArt(THREE, palette, design) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 220;
  const context = canvas.getContext("2d");
  const css = index => "#" + palette[index].toString(16).padStart(6, "0");
  context.fillStyle = "#e6ddca";
  context.fillRect(0, 0, 384, 220);
  context.fillStyle = css(0);
  context.fillRect(20, 16, 344, 188);
  const paths = [
    [[20, 171], [122, 54], [176, 103], [231, 21], [358, 166], [365, 205], [20, 205]],
    [[20, 102], [86, 75], [157, 149], [230, 137], [287, 90], [364, 142], [365, 206], [20, 204]],
    [[50, 188], [114, 164], [196, 173], [270, 141], [358, 177], [359, 198], [51, 198]]
  ];
  if (design === 'atelier') {
    [[161, 109, 118, 69, -0.44], [253, 127, 77, 52, 0.50], [117, 140, 61, 41, 0.17]].forEach((shape, i) => {
      context.fillStyle = css(i + 1);
      context.beginPath();
      context.ellipse(...shape, 0, Math.PI * 2);
      context.fill();
    });
  } else if (design === 'botanical') {
    context.lineWidth = 5;
    context.strokeStyle = css(1);
    for (let i = 0; i < 9; i++) {
      const x = 65 + 28 * i;
      const y = 137 + Math.sin(i * 0.8) * 28;
      const slope = (i % 2 ? -1 : 1);
      context.beginPath();
      context.moveTo(193, 172);
      context.quadraticCurveTo(x + 39 * slope, 151, x, y);
      context.stroke();
      context.beginPath();
      context.fillStyle = css(i % 3 + 1);
      context.ellipse(x, y - 18, 18, 43, -0.48 * slope, 0, Math.PI * 2);
      context.fill();
    }
  } else {
    paths.forEach((path, i) => {
      context.fillStyle = css(i + 1);
      context.beginPath();
      context.moveTo(...path[0]);
      path.slice(1).forEach(point => context.lineTo(...point));
      context.fill();
    });
  }
  let noise = 73;
  for (let i = 0; i < 2500; i++) {
    noise = (noise * 1664525 + 1013904223) >>> 0;
    const x = noise % 384;
    const y = Math.floor(noise / 384) % 220;
    context.fillStyle = i % 2 ? "#ffffff20" : "#302c2420";
    context.fillRect(x, y, 1, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.93 });
}

// Subtle tile-specific PBR maps replace the unrelated plaster bump used previously.
// All variants share one cached 256px texture set, so this adds no network requests
// and no extra draw calls to the instanced bathroom tile walls.
function ceramicGlazeMaps(THREE) {
  const size = 256;
  const types = ['color', 'normal', 'roughness'];
  return Object.fromEntries(types.map(type => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    const image = context.createImageData(size, size);
    const pixels = image.data;
    const clamp = number => Math.max(0, Math.min(255, Math.round(number)));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size, v = y / size;
        const waves = Math.sin(u * 16.3 + Math.sin(v * 12.1) * 1.4) *
          Math.sin(v * 12.8 + Math.cos(u * 9.7));
        const cloud = Math.sin(u * 8.4 + v * 2.9) * Math.sin(v * 15.6 - u * 2.5);
        const grain = Math.sin(u * 251.4 + v * 89.3) * Math.sin(v * 216.7 - u * 73.9);
        const index = (y * size + x) * 4;
        if (type === 'color') {
          const value = clamp(245 + 5.0 * waves + 3.8 * cloud + 1.0 * grain);
          pixels[index] = value;
          pixels[index + 1] = value;
          pixels[index + 2] = clamp(value + 0.5);
        } else if (type === 'normal') {
          pixels[index] = clamp(128 + 13 * waves + 5 * grain);
          pixels[index + 1] = clamp(128 + 12 * cloud - 4 * grain);
          pixels[index + 2] = 253;
        } else {
          const value = clamp(219 + 18 * cloud + 10 * waves + 3 * grain);
          pixels[index] = value;
          pixels[index + 1] = value; // Three.js samples the GREEN channel for roughness.
          pixels[index + 2] = value;
        }
        pixels[index + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = type === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = 4;
    return [type, texture];
  }));
}

function ceramicTileProfile(THREE, compact = false) {
  const sections = compact ? [
    [-0.5, 0.0010], [-0.24, 0.0052], [0.24, 0.0052], [0.5, 0.0010],
  ] : [
    [-0.5, 0.0010], [-0.462, 0.0038], [-0.24, 0.0052], [0, 0.0056],
    [0.24, 0.0052], [0.462, 0.0038], [0.5, 0.0010],
  ];
  const rows = compact ? [[-0.5, 0], [0.5, 0]] : [[-0.5, 0.0011], [-0.493, 0], [0.493, 0], [0.5, 0.0011]];
  const position = [], uv = [], triangles = [];
  for (const [y, edge] of rows) {
    for (const [x, depth] of sections) {
      position.push(x, y, Math.max(0.0005, depth - edge));
      uv.push(x + 0.5, y + 0.5);
    }
  }
  for (let row = 0; row < rows.length - 1; row++) {
    for (let col = 0; col < sections.length - 1; col++) {
      const a = row * sections.length + col;
      const b = a + sections.length;
      triangles.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const tile = new THREE.BufferGeometry();
  tile.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  tile.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  tile.setIndex(triangles);
  tile.computeVertexNormals();
  return tile;
}

function makeBath(kit) {
  const { THREE, scene, materials, bathSwap, material, mesh, box, cylinder, sphere, tube, light,
    hideInOverview, designFinish, modelSet, collect } = kit;
  const glazeMaps = ceramicGlazeMaps(THREE);
  const glaze = (color, roughness, coat) => new THREE.MeshPhysicalMaterial({
    color, roughness, clearcoat: coat, clearcoatRoughness: 0.20,
    metalness: 0, ior: 1.52, envMapIntensity: 0.83,
    map: glazeMaps.color, normalMap: glazeMaps.normal, roughnessMap: glazeMaps.roughness,
    normalScale: new THREE.Vector2(0.11, 0.11),
  });
  const wine = glaze(0x713643, 0.32, 0.54);
  const navy = glaze(0x2b4054, 0.32, 0.52);
  const sandTile = glaze(0xe2d7c3, 0.47, 0.32);
  wine.name = 'Bordová glazovaná keramika';
  navy.name = 'Polnočná modrá glazovaná keramika';
  sandTile.name = 'Piesková keramika';
   const grout = material(0x523539, { roughness: 0.92 });
  const navyGrout = material(0x343f47, { roughness: 0.94 });
  const sandGrout = material(0xb6a991, { roughness: 0.95 });
  const ceramic = materials.ceramic;
  const brass = materials.brass;
  const linen = designFinish(material(0xd2c1ad, {
    roughness: 0.94, map: materials.fabric.map, normalMap: materials.fabric.normalMap
  }), { quiet: 0xd2c1ad, atelier: 0xa26955, botanical: 0x758980 });
  const whiteGlow = material(0xf3ede4, { emissive: 0xffd0a0, emissiveIntensity: 0.8 });
  const warmDiffuser = new THREE.MeshPhysicalMaterial({
    color: 0xf9eddd, emissive: 0xffddba, emissiveIntensity: 1.40,
    roughness: 0.34, clearcoat: 0.18, side: THREE.DoubleSide,
  });
  const nicheDiffuser = material(0xf4e5ce, { emissive: 0xffc58c, emissiveIntensity: 1.9 });
  const smallStone = designFinish(material(0xbcab94, { roughness: 0.48 }), {
    quiet: 0xbcab94, atelier: 0xb17760, botanical: 0x83907a,
  });
  const black = material(0x292826, { roughness: 0.46 });
  const smokedGreen = material(0x3f5246, { roughness: 0.41 });
  const darkGlass = material(0x583a33, { roughness: 0.33 });
  const walnut = materials.walnut;

  const tile = ceramicTileProfile(THREE);
  const lowTile = ceramicTileProfile(THREE, true);
  function accentWall(start, finish, fixed, angle, cuts) {
    const alongX = Math.abs(Math.cos(angle)) > 0.5;
    const outward = alongX ? Math.cos(angle) : Math.sin(angle);
    const backPlane = fixed - outward * 0.003;
    const wallWidth = finish - start;
    const wallHeight = bathTubWall.height;
    const columnCount = cuts ? bathTubWall.columns : Math.max(1, Math.round(wallWidth / 0.063));
    const columnWidth = wallWidth / columnCount;
    const rowCount = bathTubWall.rows;
    const rowHeight = wallHeight / rowCount;

    function bedding(from, to, low, high) {
      const midpoint = (from + to) / 2;
      const y = (low + high) / 2;
      const back = alongX
        ? box(grout, midpoint, y, backPlane, to - from, high - low, 0.006)
        : box(grout, backPlane, y, midpoint, 0.006, high - low, to - from);
      back.castShadow = false;
      hideInOverview(back);
      bathSwap?.(back, navyGrout, grout, sandGrout);
    }
    if (cuts) {
      bedding(start, finish, 0, cuts.y0);
      bedding(start, finish, cuts.y1, wallHeight);
      bedding(start, cuts.x0, cuts.y0, cuts.y1);
      bedding(cuts.x1, finish, cuts.y0, cuts.y1);
    } else bedding(start, finish, 0, wallHeight);

    const removed = cuts ? cuts.endColumn - cuts.firstColumn : 0;
    const tileWall = new THREE.InstancedMesh(tile, wine, columnCount * rowCount - removed);
    tileWall.name = 'Keramický obklad so škárami';
    tileWall.receiveShadow = true;
    const piece = new THREE.Object3D();
    piece.rotation.y = angle;
    piece.scale.set(columnWidth - 0.0027, rowHeight - 0.0027, 1);
    const tint = new THREE.Color();
    let id = 0;
    for (let row = 0; row < rowCount; row++) {
      for (let col = 0; col < columnCount; col++) {
        if (cuts && row === cuts.row && col >= cuts.firstColumn && col < cuts.endColumn) continue;
        const p = start + columnWidth * (col + 0.5);
        piece.position.set(alongX ? p : fixed, rowHeight * (row + 0.5), alongX ? fixed : p);
        piece.updateMatrix();
        tileWall.setMatrixAt(id, piece.matrix);
        tint.setScalar(0.945 + 0.074 * (0.5 + 0.5 * Math.sin((row + 12) * (col + 9) * 17.12)));
        tileWall.setColorAt(id, tint);
        id++;
      }
    }
    tileWall.computeBoundingSphere();
    kit.useLiteGeometry(tileWall, lowTile);
    scene.add(tileWall);
    hideInOverview(tileWall);
    bathSwap?.(tileWall, navy, wine, sandTile);
  }

  accentWall(bathTubWall.start, bathTubWall.end, bathTubWall.face, Math.PI, bathTubWall.niche);
  accentWall(1.488, 3.144, 4.615, Math.PI / 2);
  accentWall(2.047, 3.142, 7.131, -Math.PI / 2);
  accentWall(6.157, 7.132, 2.040, 0);
  accentWall(1.487, 2.044, 6.149, -Math.PI / 2);

  const tubProfile = [
    [0.630, 0.026, 0.269], [0.668, 0.057, 0.291], [0.698, 0.224, 0.312],
    [0.735, 0.419, 0.343], [0.760, 0.511, 0.360], [0.760, 0.544, 0.361],
    [0.726, 0.555, 0.332], [0.688, 0.529, 0.297], [0.663, 0.440, 0.279],
    [0.626, 0.173, 0.225], [0.559, 0.105, 0.183], [0.327, 0.084, 0.130],
    [0.001, 0.084, 0.001],
  ];
  const tubX = 6.072;
  const tubZ = 2.759;
  const softWhite = ceramic.clone();
  softWhite.color.set(0xf4e9d8);
  softWhite.roughness = 0.35;
  const mineral = (materials.sandMarble ?? materials.limestone).clone();
  mineral.color.set(0xe1d4bc);
  mineral.roughness = 0.89;
  const ovalBody = mesh(loftGeometry(THREE, tubProfile, 0.79), ceramic, tubX, 0.002, tubZ);
  const stoneBody = mesh(loftGeometry(THREE, tubProfile, 0.49), mineral, tubX, 0.002, tubZ);
  const ribWeight = [0.28, 0.65, 1, 0.80, 0.32];
  const fluting = (angle, row) => (Math.cos(34 * angle) - 1) * 0.008 * (ribWeight[row] ?? 0);
  const flutedBody = mesh(loftGeometry(THREE, tubProfile, 0.82, 160, fluting), softWhite, tubX, 0.002, tubZ);
  const realTub = new THREE.Group();
  realTub.name = 'Moderná vaňa – skutočný GLB model';
  scene.add(realTub);
  const tubModels = modelSet('oval', [
    ['oval', 'Oválna keramická vaňa', [ovalBody]],
    ['stone', 'Vaňa z minerálneho kompozitu', [stoneBody]],
    ['fluted', 'Vaňa s jemným reliéfom', [flutedBody]],
    ['real', 'Realistická voľne stojaca vaňa (GLB)', [realTub]],
  ]);
  // The nonreflective shadow line at the base anchors the bathtub to the floor.
  const tubSeal = material(0x8a8079, { roughness: 0.82, metalness: 0 });
  const baseSeal = new THREE.TorusGeometry(1, 0.012, 8, 84);
  baseSeal.scale(0.635, 0.274, 1);
  baseSeal.rotateX(-Math.PI / 2);
  const seal = mesh(baseSeal, tubSeal, tubX, 0.028, tubZ);
  seal.castShadow = false;
  const tubHardwareStart = scene.children.length;
  const drain = material(0x383330, { roughness: 0.50, metalness: 0.24 });
  const gasket = material(0x51443b, { roughness: 0.76 });

  function drainCover(x, y, z, radius) {
    cylinder(brass, x, y, z, radius, 0.004, radius - 0.001, 28);
    cylinder(drain, x, y + 0.0022, z, radius * 0.83, 0.0014, undefined, 24);
    cylinder(brass, x, y + 0.0038, z, radius * 0.68, 0.0028, undefined, 24);
  }
  drainCover(tubX + 0.327, 0.087, tubZ + 0.008, 0.030);
  const overflow = cylinder(brass, tubX + 0.662, 0.436, tubZ, 0.021, 0.009, undefined, 26);
  overflow.rotation.z = -Math.PI / 2 - 0.21;
  const overflowSlot = box(drain, tubX + 0.655, 0.435, tubZ, 0.004, 0.004, 0.025, 0.0008);
  overflowSlot.castShadow = false;
  const oldTubDrain = scene.children.slice(tubHardwareStart);
  cylinder(gasket, 6.985, 0.007, 2.925, 0.057, 0.008, undefined, 24);
  cylinder(brass, 6.985, 0.023, 2.925, 0.053, 0.027, 0.055);
  cylinder(brass, 6.985, 0.078, 2.925, 0.023, 0.102, 0.026);
  tube(brass, [
    [6.985, 0.112, 2.925], [6.985, 0.623, 2.925], [6.970, 0.697, 2.925],
    [6.933, 0.735, 2.924], [6.865, 0.746, 2.911], [6.803, 0.735, 2.883], [6.775, 0.715, 2.866],
  ], 0.033, 32);
  const nozzle = cylinder(brass, 6.773, 0.709, 2.865, 0.018, 0.014, 0.015, 26);
  nozzle.rotation.z = Math.PI * 0.32;
  const aerator = cylinder(drain, 6.769, 0.704, 2.863, 0.013, 0.003, undefined, 20);
  aerator.rotation.z = nozzle.rotation.z;
  const valve = cylinder(brass, 6.985, 0.486, 2.876, 0.022, 0.092, 0.021);
  valve.rotation.x = Math.PI / 2;
  const valveTip = cylinder(brass, 6.985, 0.486, 2.821, 0.024, 0.018, 0.025);
  valveTip.rotation.x = Math.PI / 2;
  box(brass, 6.988, 0.514, 2.810, 0.012, 0.053, 0.013, 0.004);
  tube(brass, [[6.986, 0.441, 2.872], [6.969, 0.258, 2.858], [6.965, 0.164, 2.821],
    [6.997, 0.174, 2.755], [7.027, 0.274, 2.730], [7.029, 0.511, 2.741]], 0.012, 27);
  tube(brass, [[7.029, 0.492, 2.741], [7.029, 0.611, 2.741], [7.006, 0.679, 2.736]], 0.025, 16);
  const handset = cylinder(brass, 7.001, 0.682, 2.736, 0.026, 0.016, 0.022, 28);
  handset.rotation.z = -1.0;
  const jets = cylinder(drain, 6.993, 0.685, 2.736, 0.020, 0.004, undefined, 24);
  jets.rotation.z = handset.rotation.z;
  const clip = cylinder(brass, 7.022, 0.570, 2.790, 0.014, 0.089, undefined, 20);
  clip.rotation.x = Math.PI / 2;
  // Mechanical detail on the hand shower: collar, grip and rubber nozzle ring.
  cylinder(brass, 7.001, 0.644, 2.736, 0.016, 0.022, undefined, 20);
  cylinder(drain, 6.991, 0.685, 2.736, 0.017, 0.0026, undefined, 24).rotation.z = handset.rotation.z;
  const tubHardware = scene.children.slice(tubHardwareStart);
  const tubBlock = kit.movableBlock(5.312, 2.398, 6.832, 3.121);
  const tubApply = tubModels.apply;
  tubModels.apply = id => {
    const ok = tubApply(id);
    if (ok) {
      seal.visible = id !== 'real';
      oldTubDrain.forEach(piece => { piece.visible = id !== 'real'; });
    }
    return ok;
  };
  kit.describeFurniture('tub', 'Voľne stojaca vaňa', [1.52, 0.72, 0.56], tubBlock, null, tubModels);
  void mountRealAsset(THREE, {
    key: 'bathtub', parent: realTub, position: [tubX, 0, tubZ],
    size: [1.52, 0.58, 0.72], yaw: 0, priority: true,
    onReady() { kit.setFurnitureModel('tub', 'real'); },
  });

  const vanityZ = 2.018;
  const span = 0.91;
  const cabinetOak = (materials.oakVeneer ?? walnut).clone();
  cabinetOak.color.set(0xeacdb1);
  const oakStart = scene.children.length;
  box(cabinetOak, 4.843, 0.658, vanityZ, 0.416, 0.365, span, 0.018);
  box(gasket, 5.049, 0.653, vanityZ, 0.013, 0.016, span - 0.024, 0.003);
  const rib = new THREE.CylinderGeometry(1, 1, 0.166, 8).scale(0.008, 1, 0.0069);
  const leanRib = new THREE.CylinderGeometry(1, 1, 0.166, 5).scale(0.008, 1, 0.0069);
  for (const y of [0.551, 0.752]) {
    box(cabinetOak, 5.051, y, vanityZ, 0.018, 0.177, span - 0.027, 0.008);
    const positions = Array.from({ length: 46 }, (_, i) => [5.058, y, vanityZ + (i - 22.5) * 0.0188]);
    const ribs = kit.copies(rib, cabinetOak, positions);
    ribs.castShadow = false;
    kit.useLiteGeometry(ribs, leanRib);
  }
  const oakVanity = collect(oakStart);

  const walnutStart = scene.children.length;
  const vanityBody = designFinish(walnut.clone(), { quiet: 0xe8d4b8, atelier: 0xe3c0a9, botanical: 0xd1d4ba });
  box(vanityBody, 4.846, 0.655, vanityZ, 0.422, 0.376, span, 0.018);
  box(drain, 5.059, 0.637, vanityZ, 0.011, 0.008, span - 0.048, 0.001);
  for (const y of [0.590, 0.747]) {
    box(brass, 5.071, y, vanityZ, 0.020, 0.012, 0.168, 0.003);
  }
  const walnutVanity = collect(walnutStart);

  const stoneStart = scene.children.length;
  box(mineral, 4.851, 0.735, vanityZ, 0.431, 0.205, span - 0.017, 0.037);
  box(mineral, 4.848, 0.469, vanityZ, 0.423, 0.059, span - 0.037, 0.018);
  box(cabinetOak, 4.666, 0.584, vanityZ, 0.053, 0.231, span - 0.071, 0.007);
  for (let j = 0; j < 2; j++) {
    box(linen, 4.933, 0.525 + j * 0.044, vanityZ + 0.152, 0.251 - j * 0.02, 0.048, 0.26 - j * 0.017, 0.020);
  }
  const stoneVanity = collect(stoneStart);
  const realVanity = new THREE.Group();
  realVanity.name = 'Kúpeľňová skrinka – GLB';
  scene.add(realVanity);
  const vanityModels = modelSet('oak', [
    ['oak', 'Dub so skrytými úchytmi', [oakVanity]],
    ['walnut', 'Orech a brúsená mosadz', [walnutVanity]],
    ['stone', 'Kamenná konzola s policou', [stoneVanity]],
    ['real', 'Realistická skrinka s umývadlom (GLB)', [realVanity]],
  ]);
  kit.detailMaterial('bathVanity', [oakVanity, walnutVanity, stoneVanity],
    [cabinetOak, vanityBody, mineral], kit.caseFinishes());
  const slab = box(materials.marble, 4.860, 0.862, vanityZ, 0.456, 0.096, span + 0.036, 0.006);
  const sandStone = materials.sandMarble ?? materials.limestone;
  bathSwap?.(slab, materials.navyMarble, materials.marble, sandStone);
  const counterFinishes = {
    sand: sandStone.clone(), wine: materials.marble.clone(),
    navy: (materials.navyMarble ?? materials.marble).clone(),
  };
  let counterBaseline = slab.material;
  let counterOverride = null;
  kit.detail('bathMarble', selected => {
    // The room-wide tile finish also supplies the unconfigured worktop.
    if (slab.material !== counterOverride) counterBaseline = slab.material;
    counterOverride = Object.hasOwn(counterFinishes, selected) ? counterFinishes[selected] : null;
    const finish = counterOverride ?? counterBaseline;
    if (slab.material === finish) return false;
    slab.material = finish;
    return true;
  });
  const sinkBody = [
    [0.145, 0.002, 0.235], [0.159, 0.012, 0.257], [0.174, 0.051, 0.282],
    [0.181, 0.091, 0.299], [0.178, 0.102, 0.296], [0.168, 0.106, 0.283],
    [0.155, 0.099, 0.269], [0.143, 0.076, 0.244], [0.115, 0.039, 0.206],
    [0.075, 0.023, 0.133], [0.001, 0.018, 0.001],
  ];
  const oldVanitySink = mesh(loftGeometry(THREE, sinkBody, 0.51, 56), ceramic, 4.864, 0.905, vanityZ);
  const sinkHardwareStart = scene.children.length;
  drainCover(4.867, 0.926, vanityZ, 0.022);
  const basinOverflow = cylinder(brass, 4.734, 0.972, vanityZ, 0.011, 0.003, undefined, 24);
  basinOverflow.rotation.z = -Math.PI / 2 + 0.5;
  const basinSlot = box(drain, 4.736, 0.971, vanityZ, 0.0035, 0.004, 0.013, 0.0008);
  basinSlot.castShadow = false;
  const vanityBlock = kit.movableBlock(4.617, vanityZ - 0.475, 5.086, vanityZ + 0.475);
  kit.describeFurniture('bath-vanity', 'Závesná skrinka s umývadlom', [0.95, 0.47, 1.01], vanityBlock, null, vanityModels);
  tube(brass, [[4.636, 1.139, vanityZ], [4.713, 1.139, vanityZ], [4.795, 1.134, vanityZ],
    [4.841, 1.115, vanityZ], [4.860, 1.081, vanityZ], [4.861, 1.069, vanityZ]], 0.026, 24);
  cylinder(gasket, 4.627, 1.139, vanityZ, 0.035, 0.007, undefined, 24).rotation.z = Math.PI / 2;
  cylinder(brass, 4.636, 1.139, vanityZ, 0.034, 0.016).rotation.z = Math.PI / 2;
  cylinder(brass, 4.861, 1.067, vanityZ, 0.014, 0.008, undefined, 24);
  cylinder(drain, 4.861, 1.062, vanityZ, 0.010, 0.002, undefined, 20);
  cylinder(brass, 4.633, 1.143, vanityZ + 0.134, 0.029, 0.031).rotation.z = Math.PI / 2;
  cylinder(brass, 4.653, 1.143, vanityZ + 0.134, 0.022, 0.019).rotation.z = Math.PI / 2;
  box(brass, 4.662, 1.164, vanityZ + 0.134, 0.013, 0.046, 0.010, 0.004);
  // The raised concentric aerator makes the faucet read as brushed metal close-up.
  cylinder(brass, 4.861, 1.060, vanityZ, 0.012, 0.002, undefined, 28);
  cylinder(drain, 4.861, 1.059, vanityZ, 0.007, 0.0018, undefined, 24);
  const sinkHardware = scene.children.slice(sinkHardwareStart);
  const realVanityApply = vanityModels.apply;
  vanityModels.apply = id => {
    const ok = realVanityApply(id);
    if (ok) {
      const procedural = id !== 'real';
      slab.visible = procedural;
      oldVanitySink.visible = procedural;
      sinkHardware.forEach(item => { item.visible = procedural; });
    }
    return ok;
  };
  void mountRealAsset(THREE, {
    key: 'vanity', parent: realVanity, position: [4.86, 0, vanityZ],
    size: [0.43, 1.02, 0.90], yaw: Math.PI / 2,
    onReady() { kit.setFurnitureModel('bath-vanity', 'real'); },
  });
  kit.detailMaterial('bathFaucet', [...tubHardware, ...sinkHardware], [brass], kit.metalFinishes());
  dispenser(kit, 4.888, 0.914, vanityZ + 0.365, darkGlass, brass, 0.034, 0.129);
  vase(kit, 4.895, 0.917, vanityZ - 0.376, 0.041, 0.108, smallStone, smokedGreen);
  mirror(kit, 4.650, 1.691, vanityZ, 0.683, 0.906, Math.PI / 2, 'bathroom');
  // A softly glowing perimeter elevates the mirror without an expensive extra shadow map.
  for (const z of [vanityZ - 0.336, vanityZ + 0.336]) {
    const diffuser = box(warmDiffuser, 4.643, 1.691, z, 0.010, 0.742, 0.009, 0.004);
    diffuser.castShadow = false;
    hideInOverview(diffuser);
  }
  for (const z of [vanityZ - 0.405, vanityZ + 0.405]) {
    hideInOverview(box(brass, 4.639, 1.699, z, 0.033, 0.366, 0.062, 0.014));
    hideInOverview(box(whiteGlow, 4.664, 1.699, z, 0.031, 0.316, 0.037, 0.014));
    for (const y of [1.540, 1.858]) {
      hideInOverview(cylinder(brass, 4.662, y, z, 0.022, 0.014, 0.020, 28));
    }
  }
  // Countertop accessories have separate ceramic bodies, rims and metal lids.
  const stoneSoap = material(0xeee1cf, {
    roughness: 0.32, metalness: 0, normalMap: materials.plaster.normalMap,
    normalScale: new THREE.Vector2(0.03, 0.03),
  });
  const soapTray = box(ceramic, 4.912, 0.926, vanityZ + 0.276,
    0.128, 0.013, 0.103, 0.011);
  soapTray.castShadow = false;
  const barSoap = box(stoneSoap, 4.913, 0.944, vanityZ + 0.275,
    0.097, 0.027, 0.065, 0.017);
  barSoap.castShadow = false;
  const vanityLight = light(4.974, 1.66, vanityZ, 13, 0xffccaa, 2.8, 'vanity', 'Kúpeľňové zrkadlo');
  vanityLight.userData.emitter = { material: whiteGlow, strength: 0.8 };

  const fixed = scene.children.length;
  const { x0, x1, y0, y1, back } = bathTubWall.niche;
  const rim = bathTubWall.face - 0.010;
  const ledgeX = (x0 + x1) / 2;
  const width = x1 - x0;
  const nicheY = (y0 + y1) / 2;
  const lining = { sand: sandStone, wine: materials.marble, navy: materials.navyMarble ?? materials.marble };
  const backFace = back - 0.012;
  const revealDepth = backFace - rim;
  const revealZ = (backFace + rim) / 2;
  // The return and shelf extend into the same modeled wall recess.
  const nichePanels = [
    box(lining.wine, ledgeX, nicheY, backFace, width, y1 - y0, 0.017, 0.002),
    box(lining.wine, ledgeX, y0 + 0.010, revealZ - 0.011, width + 0.018, 0.022, revealDepth + 0.027, 0.004),
    box(lining.wine, ledgeX, y1 - 0.008, revealZ, width, 0.018, revealDepth, 0.002),
    ...[x0 + 0.008, x1 - 0.008].map(x =>
      box(lining.wine, x, nicheY, revealZ, 0.018, y1 - y0 - 0.032, revealDepth, 0.002)),
  ];
  for (const panel of nichePanels) bathSwap?.(panel, lining.navy, lining.wine, lining.sand);
  box(brass, ledgeX, y1 - 0.026, rim + 0.025, width - 0.060, 0.011, 0.022, 0.002);
  box(nicheDiffuser, ledgeX, y1 - 0.032, rim + 0.025, width - 0.073, 0.004, 0.013, 0.001);

  const shelf = y0 + 0.022;
  const accessoriesZ = 3.185;
  function shelfBottle(x, size, finish, cap, label) {
    const height = size * 2.65;
    box(finish, x, shelf + height / 2, accessoriesZ, size, height, size * 0.78, size * 0.18);
    box(label, x, shelf + height * 0.48, accessoriesZ - size * 0.395, size * 0.65, height * 0.42, 0.0018, 0.0006);
    cylinder(cap, x, shelf + height + 0.011, accessoriesZ, size * 0.18, 0.022, undefined, 20);
    box(cap, x, shelf + height + 0.021, accessoriesZ - size * 0.11, size * 0.38, 0.008, size * 0.58, 0.002);
  }
  shelfBottle(x0 + 0.151, 0.056, smokedGreen, black, linen);
  shelfBottle(x0 + 0.244, 0.045, darkGlass, brass, smallStone);
  shelfBottle(x0 + 0.315, 0.038, ceramic, brass, linen);
  cylinder(darkGlass, x1 - 0.287, shelf + 0.027, accessoriesZ, 0.037, 0.054, 0.034);
  cylinder(brass, x1 - 0.287, shelf + 0.059, accessoriesZ, 0.036, 0.011, undefined, 26);
  box(linen, x1 - 0.143, shelf + 0.014, accessoriesZ, 0.132, 0.028, 0.086, 0.010);
  box(linen, x1 - 0.148, shelf + 0.038, accessoriesZ + 0.003, 0.114, 0.022, 0.078, 0.008);

  const towelRail = cylinder(brass, 7.083, 1.154, 2.445, 0.015, 0.382, 0.015, 24);
  towelRail.rotation.x = Math.PI / 2;
  for (const z of [2.283, 2.607]) {
    const mount = cylinder(brass, 7.115, 1.154, z, 0.022, 0.010, undefined, 24);
    mount.rotation.z = Math.PI / 2;
    const peg = cylinder(brass, 7.095, 1.154, z, 0.009, 0.040, undefined, 16);
    peg.rotation.z = Math.PI / 2;
  }
  const towel = fabricSurface(THREE, 20, 17, (u, v) => [
    7.064 - Math.sin(u * 24 + v * 2.3) * 0.018 - 0.064 * (v - 0.5),
    1.151 - 0.349 * Math.sin(v * Math.PI),
    2.445 + (u - 0.5) * (0.258 + Math.sin(v * Math.PI) * 0.039),
  ]);
  linen.side = THREE.DoubleSide;
  mesh(towel, linen, 0, 0, 0);
  for (const object of scene.children.slice(fixed)) hideInOverview(object);
  // Soft cotton bath mat with folded border – slight surface relief gives it
  // thickness under the camera while keeping the route free for navigation.
  const bathCotton = material(0xe4d9c7, {
    roughness: 0.98, map: materials.fabric.map,
    normalMap: materials.fabric.normalMap,
    normalScale: new THREE.Vector2(0.26, 0.26),
    side: THREE.DoubleSide,
  });
  const bathMat = box(bathCotton, 5.350, 0.012, 2.125,
    0.54, 0.016, 0.43, 0.009);
  bathMat.castShadow = false;
  for (const sign of [-1, 1]) {
    const border = box(linen, 5.350, 0.022, 2.125 + sign * 0.193,
      0.50, 0.0035, 0.023, 0.001);
    border.castShadow = false;
  }

  // A flush, brushed-metal floor drain with recessed parallel slots.
  const showerDrain = box(brass, 5.165, 0.004, 1.745, 0.094, 0.007, 0.094, 0.005);
  showerDrain.castShadow = false;
  box(drain, 5.165, 0.0082, 1.745, 0.077, 0.001, 0.078, 0.001).castShadow = false;
  for (let i = -2; i <= 2; i++) {
    box(brass, 5.165 + i * 0.011, 0.0091, 1.745, 0.0031, 0.001, 0.066, 0.001).castShadow = false;
  }
  // Continuous indirect cove lighting is less harsh than bare point lights.
  const coveStrip = box(warmDiffuser, 5.875, 2.636, 3.111, 2.25, 0.006, 0.015, 0.002);
  coveStrip.castShadow = false;
  hideInOverview(coveStrip);
  const coveL = light(5.84, 2.51, 2.98, 4.4, 0xffe4c9, 2.15,
    'bath-cove-light', 'Nepriame stropné osvetlenie');
  coveL.userData.emitter = { material: warmDiffuser, strength: 1.40 };
  const nicheLight = light(ledgeX, y1 - 0.095, rim - 0.016, 3.1, 0xffbd94, 1.45, 'bath-niche', 'Nika pri vani');
  nicheLight.userData.emitter = { material: nicheDiffuser, strength: 1.9 };
  // Architectural downlights and small recessed lenses remain visible in all quality modes.
  const rimFinish = brass.clone();
  rimFinish.roughness = 0.27;
  const glassLight = material(0xf6e8d7, {
    emissive: 0xffddb0, emissiveIntensity: 1.12, roughness: 0.33,
  });
  for (const [i, x, z] of [[0, 5.24, 1.98], [1, 6.56, 2.30]]) {
    const ring = new THREE.TorusGeometry(0.058, 0.006, 8, 36);
    ring.rotateX(Math.PI / 2);
    const trim = mesh(ring, rimFinish, x, 2.636, z);
    trim.castShadow = false;
    hideInOverview(trim);
    const lens = new THREE.CircleGeometry(0.049, 32);
    lens.rotateX(Math.PI / 2);
    const emitter = mesh(lens, glassLight, x, 2.634, z);
    emitter.castShadow = false;
    hideInOverview(emitter);
    const accent = light(x, 2.45, z, 4.8, 0xffe1bd, 1.6,
      `bath-downlight-${i}`, 'Zapustené kúpeľňové svietidlo');
    accent.userData.emitter = { material: glassLight, strength: 1.12 };
  }
  light(5.904, 2.53, 2.205, 13, 0xffdfc7, 3.4, 'bath-ceiling', 'Strop kúpeľne');
}

function makeWC(kit) {
  const { THREE, scene, materials, material, mesh, box, cylinder, sphere, tube, light,
    hideInOverview, designFinish, movableBlock, describeFurniture, modelSet, collect } = kit;
  const roomStart = scene.children.length;
  const brass = materials.brass;
  const ceramic = materials.ceramic;
  const lacquer = designFinish(material(0xb9ae9b, { roughness: 0.53, normalMap: materials.plaster.normalMap }), {
    quiet: 0xb7ac99, atelier: 0x805351, botanical: 0x6a786a,
  });
  const grout = designFinish(material(0xaea591, { roughness: 0.88 }), {
    quiet: 0x938977, atelier: 0x60413d, botanical: 0x4b5e53,
  });
  hideInOverview(box(grout, 6.696, 0.857, 1.389, 0.88, 1.71, 0.014));
  for (let i = 0; i < 8; i++) {
    const x = 6.312 + i * 0.109;
    hideInOverview(box(lacquer, x, 0.848, 1.377, 0.104, 1.695, 0.019, 0.006));
  }
  hideInOverview(box(brass, 6.696, 1.710, 1.38, 0.884, 0.014, 0.025, 0.003));
  // Delicate shadow lines between the ribbed wall panels.
  const recess = material(0x4b473f, { roughness: 0.84, metalness: 0.03 });
  const seamPositions = Array.from({ length: 7 }, (_, i) => [6.366 + i * 0.109, 0.85, 1.386]);
  const wcSeams = kit.copies(kit.boxGeometry(0.0026, 1.652, 0.0020), recess, seamPositions);
  wcSeams.castShadow = false;

  const oldWCStart = scene.children.length;
  const toiletProfile = [
    [0.114, 0.00, 0.123], [0.149, 0.077, 0.142], [0.223, 0.126, 0.169],
    [0.272, 0.194, 0.184], [0.287, 0.241, 0.189], [0.282, 0.267, 0.186],
    [0.241, 0.271, 0.145], [0.208, 0.248, 0.129], [0.132, 0.131, 0.097],
    [0.001, 0.097, 0.001],
  ];
  const wcX = 6.696;
  const wcZ = 1.093;
  const bowl = mesh(loftGeometry(THREE, toiletProfile, 0.85, 48), ceramic, wcX, 0.176, wcZ);
  bowl.rotation.y = Math.PI / 2;
  const seat = new THREE.TorusGeometry(0.162, 0.023, 10, 45);
  seat.rotateX(-Math.PI / 2);
  seat.scale(0.997, 1, 1.48);
  mesh(seat, ceramic, wcX, 0.449, wcZ - 0.009);
  // Recessed ceramic bowl glaze and the two independent seat hinges.
  const water = new THREE.CircleGeometry(0.105, 48);
  water.rotateX(-Math.PI / 2);
  const waterMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x829a97, roughness: 0.10, metalness: 0.08,
    clearcoat: 1, clearcoatRoughness: 0.07, transparent: true, opacity: 0.92,
  });
  const waterSurface = mesh(water, waterMaterial, wcX, 0.337, wcZ - 0.012);
  waterSurface.scale.z = 0.69;
  waterSurface.castShadow = false;
  for (const delta of [-0.108, 0.108]) {
    const hinge = cylinder(brass, wcX + delta, 0.442, wcZ + 0.143, 0.014, 0.023, undefined, 20);
    hinge.rotation.x = Math.PI / 2;
    box(ceramic, wcX + delta, 0.452, wcZ + 0.125, 0.032, 0.019, 0.054, 0.005);
  }
  box(brass, wcX, 1.018, 1.362, 0.236, 0.131, 0.017, 0.007);
  for (const x of [wcX - 0.052, wcX + 0.045]) {
    cylinder(brass, x, 1.019, 1.348, 0.031, 0.012, 0.031, 18).rotation.x = Math.PI / 2;
  }
  const oldWCParts = scene.children.slice(oldWCStart);
  const realWC = new THREE.Group();
  realWC.name = 'Keramické WC – skutočný GLB';
  scene.add(realWC);
  const wcBowlModels = modelSet('original', [
    ['original', 'Závesné WC', oldWCParts],
    ['real', 'Realistické keramické WC (GLB)', [realWC]],
  ]);
  const wcBlock = movableBlock(6.493, 0.805, 6.903, 1.390);
  describeFurniture('wc-bowl', 'Závesné WC', [0.41, 0.59, 0.46], wcBlock, null, wcBowlModels);
  void mountRealAsset(THREE, {
    key: 'toilet', parent: realWC, position: [wcX, 0, wcZ],
    size: [0.41, 0.61, 0.46], yaw: Math.PI,
    onReady() { kit.setFurnitureModel('wc-bowl', 'real'); },
  });

  // Fully remodelled compact wall-hung WC basin. The former corner-basin GLB
  // projected a large, bathtub-like shell into this 0.9m wide WC, intersected
  // decorative items and was never an appropriate fixture for this wall.
  // Keep a small, physically recessed 35 × 25 cm porcelain basin centred
  // below its mirror. No external download, pedestal or duplicate overlay.
  const basinX = 6.861;
  const basinZ = -0.082;
  const naturalOak = materials.oakVeneer ?? materials.walnut;
  const warmOak = naturalOak.clone();
  warmOak.color.set(0xcba987);
  warmOak.roughness = 0.75;
  const stone = materials.sandMarble ?? materials.limestone;

  // Each option is a compact wall-mounted cabinet/shelf BELOW the porcelain.
  // The top of every cabinet is below 0.77m, leaving space for the hollow
  // porcelain bottom rather than clipping through the bowl interior.
  const oakStart = scene.children.length;
  box(warmOak, basinX, 0.657, basinZ - 0.008, 0.318, 0.202, 0.200, 0.014);
  box(brass, basinX, 0.680, basinZ + 0.098, 0.082, 0.007, 0.010, 0.003);
  const oakBase = collect(oakStart);

  const stoneStart = scene.children.length;
  box(stone, basinX, 0.708, basinZ - 0.007, 0.331, 0.103, 0.221, 0.012);
  box(brass, basinX, 0.643, basinZ - 0.085, 0.266, 0.014, 0.018, 0.003);
  const stoneBase = collect(stoneStart);

  const paintStart = scene.children.length;
  box(lacquer, basinX, 0.657, basinZ - 0.008, 0.318, 0.202, 0.200, 0.014);
  box(brass, basinX, 0.680, basinZ + 0.098, 0.082, 0.007, 0.010, 0.003);
  const paintBase = collect(paintStart);

  const wcModels = modelSet('oak', [
    ['oak', 'Závesná dubová skrinka', [oakBase]],
    ['stone', 'Kompaktná kamenná konzola', [stoneBase]],
    ['lacquer', 'Závesná lakovaná skrinka', [paintBase]],
  ]);
  kit.detailMaterial('wcVanity', [oakBase, stoneBase, paintBase],
    [warmOak, stone, lacquer], kit.caseFinishes());

  // Rounded-rectangle ceramic surface with a REAL recessed interior. A flat
  // slab hidden behind a separate sink was the source of the old intersections.
  // Seven carefully shaped rings create the porcelain rim, bowl and sump.
  const profile = [
    [0.170, 0.123, 0.770],
    [0.171, 0.123, 0.846],
    [0.159, 0.114, 0.852],
    [0.148, 0.104, 0.842],
    [0.132, 0.091, 0.812],
    [0.098, 0.070, 0.778],
    [0.032, 0.023, 0.762],
    [0.012, 0.009, 0.761],
  ];
  const segments = 56, positions = [], indices = [];
  for (const [radiusX, radiusZ, height] of profile) {
    for (let i = 0; i < segments; i++) {
      const angle = 2 * Math.PI * i / segments;
      const sin = Math.sin(angle), cos = Math.cos(angle);
      const superellipse = x => Math.sign(x) * Math.pow(Math.abs(x), 0.72);
      positions.push(
        basinX + radiusX * superellipse(cos),
        height,
        basinZ + radiusZ * superellipse(sin),
      );
    }
  }
  for (let row = 0; row < profile.length - 1; row++) {
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments;
      const a = row * segments + i, b = row * segments + next;
      const c = (row + 1) * segments + i, d = (row + 1) * segments + next;
      indices.push(a, c, b, b, c, d);
    }
  }
  const basinGeometry = new THREE.BufferGeometry();
  basinGeometry.setAttribute('position',
    new THREE.Float32BufferAttribute(positions, 3));
  basinGeometry.setIndex(indices);
  basinGeometry.computeVertexNormals();
  const porcelain = new THREE.MeshPhysicalMaterial({
    color: 0xf5f3ef, metalness: 0, roughness: 0.21,
    clearcoat: 0.52, clearcoatRoughness: 0.13,
    ior: 1.5, envMapIntensity: 0.82,
    side: THREE.DoubleSide,
  });
  const sinkBowl = mesh(basinGeometry, porcelain, 0, 0, 0);
  sinkBowl.castShadow = true;
  sinkBowl.receiveShadow = true;

  // Precision metal drain at the bottom of the basin. The spout sits at the
  // REAR centre and projects toward the bowl; no ornaments are inside it.
  const brushedChrome = new THREE.MeshPhysicalMaterial({
    color: 0xd3d4d0, metalness: 0.91, roughness: 0.23,
    clearcoat: 0.18, envMapIntensity: 1.18,
  });
  const darkDrain = material(0x4d504e, { metalness: 0.56, roughness: 0.38 });
  const drain = cylinder(brushedChrome, basinX, 0.764, basinZ,
    0.020, 0.003, undefined, 32);
  drain.castShadow = false;
  const drainCore = cylinder(darkDrain, basinX, 0.766, basinZ,
    0.010, 0.0015, undefined, 26);
  drainCore.castShadow = false;
  cylinder(brushedChrome, basinX, 0.898, basinZ - 0.105,
    0.018, 0.078, undefined, 30);
  const faucetNeck = tube(brushedChrome, [
    [basinX, 0.932, basinZ - 0.105],
    [basinX, 0.976, basinZ - 0.103],
    [basinX, 0.988, basinZ - 0.078],
    [basinX, 0.985, basinZ - 0.019],
  ], 0.023, 24);
  faucetNeck.castShadow = true;
  cylinder(brushedChrome, basinX, 0.980, basinZ - 0.021,
    0.009, 0.013, undefined, 24);
  const lever = box(brushedChrome, basinX + 0.030, 0.956,
    basinZ - 0.105, 0.050, 0.008, 0.011, 0.003);
  lever.castShadow = false;

  const sinkBlock = movableBlock(6.683, -0.209, 7.039, 0.053);
  describeFurniture('wc-vanity', 'Kompaktné závesné umývadlo',
    [0.35, 0.26, 0.86], sinkBlock, null, wcModels);

  // WC previously had no mirror at all; this one now receives true planar reflections.
  mirror(kit, 6.861, 1.468, -0.235, 0.434, 0.690, 0, 'wc');
  const wcGlow = material(0xffead7, {
    emissive: 0xffce99, emissiveIntensity: 1.0, roughness: 0.39,
  });
  const wcLed = box(wcGlow, 6.861, 1.866, -0.227, 0.345, 0.008, 0.011, 0.003);
  wcLed.castShadow = false;
  hideInOverview(wcLed);
  const mirrorLight = light(6.867, 1.84, 0.014, 4.2, 0xffdfc7, 1.75,
    'wc-vanity-light', 'Svetlo zrkadla WC');
  mirrorLight.userData.emitter = { material: wcGlow, strength: 1.0 };

  // Keep the washbasin clear: old soap and dispenser meshes intersected the bowl.

  const toiletPaper = material(0xe9dfce, { roughness: 0.88, map: materials.fabric.map });
  const spindle = cylinder(brass, 7.047, 0.690, 0.827, 0.011, 0.149, 0.011, 12);
  spindle.rotation.x = Math.PI / 2;
  const roll = cylinder(toiletPaper, 7.044, 0.690, 0.817, 0.054, 0.105, 0.054, 32);
  roll.rotation.x = Math.PI / 2;
  const core = material(0x8f8071, { roughness: 0.96 });
  const paperCore = cylinder(core, 7.044, 0.690, 0.873, 0.019, 0.0015, undefined, 24);
  paperCore.rotation.x = Math.PI / 2;
  const fixture = material(0xf8e2bd, { emissive: 0xe9b992, emissiveIntensity: 0.62, roughness: 0.57 });
  hideInOverview(cylinder(brass, 6.699, 2.630, 0.536, 0.095, 0.041, 0.095, 24));
  hideInOverview(sphere(fixture, 6.699, 2.591, 0.536, 0.079, 0.044, 0.079));
  kit.detailMaterial('wcMetal', scene.children.slice(roomStart), [brass], kit.metalFinishes());
  light(6.699, 2.54, 0.536, 15, 0xffcf9e, 2.8, 'wc-ceiling', 'Strop samostatného WC');
}

const reflectionPasses = new WeakSet();

function roundedOutline(path, width, height, radius) {
  const x = width / 2;
  const y = height / 2;
  path.moveTo(-x + radius, -y);
  path.lineTo(x - radius, -y);
  path.quadraticCurveTo(x, -y, x, -y + radius);
  path.lineTo(x, y - radius);
  path.quadraticCurveTo(x, y, x - radius, y);
  path.lineTo(-x + radius, y);
  path.quadraticCurveTo(-x, y, -x, y - radius);
  path.lineTo(-x, -y + radius);
  path.quadraticCurveTo(-x, -y, -x + radius, -y);
  path.closePath();
  return path;
}

function mirror(kit, x, y, z, width, height, angle, room) {
  const { THREE, scene, materials, box, hideInOverview, getReflectionState, mirrorReleases } = kit;
  const group = new THREE.Group();
  group.name = room === 'bathroom' ? 'Zrkadlo v kúpeľni' :
    room === 'wc' ? 'Zrkadlo na WC' : 'Zrkadlo v predsieni';
  group.position.set(x, y, z);
  group.rotation.y = angle;
  scene.add(group);
  hideInOverview(group);
  let frame;
  const glassWidth = width - 0.033;
  const glassHeight = height - 0.033;
  let glassGeometry;
  if (room === 'bathroom' || room === 'wc') {
    const rim = roundedOutline(new THREE.Shape(), width, height, 0.094);
    const hole = roundedOutline(new THREE.Path(), glassWidth - 0.002, glassHeight - 0.002, 0.077);
    rim.holes.push(hole);
    const profile = new THREE.ExtrudeGeometry(rim, {
      depth: 0.023, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 8,
    });
    frame = kit.mesh(profile, materials.brass, 0, 0, -0.002, group);
    glassGeometry = new THREE.ShapeGeometry(roundedOutline(new THREE.Shape(), glassWidth, glassHeight, 0.077), 10);
    const { position, uv } = glassGeometry.attributes;
    for (let index = 0; index < position.count; index++) {
      uv.setXY(index, position.getX(index) / glassWidth + 0.5, position.getY(index) / glassHeight + 0.5);
    }
  } else {
    frame = box(materials.brass, 0, 0, 0, width, height, 0.035, 0.017, group);
    glassGeometry = new THREE.PlaneGeometry(glassWidth, glassHeight);
  }
  frame.castShadow = false;

  const textureMatrix = new THREE.Matrix4();
  const silver = new THREE.ShaderMaterial({
    uniforms: {
      reflectedTexture: { value: null },
      textureMatrix: { value: textureMatrix },
      validReflection: { value: false },
      mirrorStrength: { value: 0.90 },
    },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec2 surfaceUV;
      varying vec4 projectedUV;
      void main() {
        surfaceUV = uv;
        projectedUV = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D reflectedTexture;
      uniform bool validReflection;
      uniform float mirrorStrength;
      varying vec2 surfaceUV;
      varying vec4 projectedUV;
      void main() {
        // Graceful luminous fallback while the first realtime reflection is prepared.
        // The old fallback was nearly black and looked like a blank screen.
        vec3 finish = mix(vec3(0.435, 0.460, 0.472), vec3(0.615, 0.630, 0.631), surfaceUV.y);
        float panel = 1.0 - smoothstep(0.11, 0.40, abs(surfaceUV.x - 0.35 + 0.16 * surfaceUV.y));
        finish += panel * vec3(0.115, 0.118, 0.116);
        if (validReflection) {
          vec2 uv = projectedUV.xy / max(projectedUV.w, 0.0001);
          if (min(uv.x, uv.y) > 0.0 && max(uv.x, uv.y) < 1.0) {
            vec3 reflected = texture2D(reflectedTexture, uv).rgb;
            finish = reflected * mirrorStrength * vec3(1.0, 0.989, 0.975) + vec3(0.016, 0.019, 0.020);
          }
        }
        gl_FragColor = vec4(finish, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const glass = new THREE.Mesh(glassGeometry, silver);
  glass.position.z = 0.021;
  group.add(glass);
  const virtualCamera = new THREE.PerspectiveCamera();
  const mirrorPosition = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const rotation = new THREE.Matrix4();
  const normal = new THREE.Vector3();
  const incident = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const target = new THREE.Vector3();
  const clipPlane = new THREE.Plane();
  const clipping = new THREE.Vector4();
  const q = new THREE.Vector4();
  const screen = new THREE.Vector4();
  const reflectionProjection = new THREE.Matrix4();
  const crops = new THREE.Matrix4();
  const halfWidth = (width - 0.033) / 2;
  const halfHeight = (height - 0.033) / 2;
  const corners = [[-halfWidth, -halfHeight], [-halfWidth, halfHeight], [halfWidth, -halfHeight], [halfWidth, halfHeight]];
  // A reflection is only captured after the camera settles. Extra pixels here
  // improve close-up mirrors without taxing the continuous walk render loop.
  const style = {
    auto: [240, 288, 96],
    high: [384, 448, 72],
    ultra: [512, 608, 64],
  };
  const lastCamera = new THREE.Matrix4();
  const lastProjection = new THREE.Matrix4();
  let renderTarget;
  let lastUpdate = -Infinity;
  let lastVersion = -1;
  let reflectionFailed = false;
  mirrorReleases.push(() => {
    renderTarget?.dispose();
    renderTarget = undefined;
    silver.uniforms.reflectedTexture.value = null;
    silver.uniforms.validReflection.value = false;
    lastVersion = -1;
    reflectionFailed = false;
  });

  glass.onBeforeRender = (renderer, world, camera) => {
    if (reflectionFailed || !camera.isPerspectiveCamera || world.overrideMaterial || reflectionPasses.has(renderer)) return;
    const [version, tier, moving] = getReflectionState();
    if (moving || tier === 'lite') return;
    if (version === lastVersion && lastCamera.equals(camera.matrixWorld) && lastProjection.equals(camera.projectionMatrix)) return;
    eye.setFromMatrixPosition(camera.matrixWorld);
    const inRoom = room === 'bathroom'
      ? eye.x >= 4.60 && eye.x <= 7.16 && eye.z >= 1.60 && eye.z <= 3.19
      : room === 'wc'
        ? eye.x >= 6.18 && eye.x <= 7.21 && eye.z >= -0.29 && eye.z <= 1.43
        : eye.x >= 3.78 && eye.x <= 5.94 && eye.z >= 3.17 && eye.z <= 4.89;
    if (!inRoom) return;
    mirrorPosition.setFromMatrixPosition(glass.matrixWorld);
    rotation.extractRotation(glass.matrixWorld);
    normal.set(0, 0, 1).applyMatrix4(rotation);
    incident.subVectors(mirrorPosition, eye);
    if (incident.dot(normal) >= -0.003) return;

    const [w, h, interval] = style[tier];
    const now = performance.now();
    if (now - lastUpdate < interval && version === lastVersion) return;

    if (!renderTarget) {
      const type = renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
      renderTarget = new THREE.WebGLRenderTarget(w, h, { type });
      silver.uniforms.reflectedTexture.value = renderTarget.texture;
    } else if (renderTarget.width !== w || renderTarget.height !== h) {
      renderTarget.setSize(w, h);
    }

    virtualCamera.position.copy(incident).reflect(normal).negate().add(mirrorPosition);
    rotation.extractRotation(camera.matrixWorld);
    lookAt.set(0, 0, -1).applyMatrix4(rotation).add(eye);
    target.subVectors(mirrorPosition, lookAt).reflect(normal).negate().add(mirrorPosition);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(rotation).reflect(normal);
    virtualCamera.lookAt(target);
    virtualCamera.far = camera.far;
    virtualCamera.layers.mask = camera.layers.mask;
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);

    // Render only the part of the reflected camera that appears in the glass.
    // The cropped frustum assigns far more of the same raster to the visible detail.
    reflectionProjection.multiplyMatrices(virtualCamera.projectionMatrix, virtualCamera.matrixWorldInverse).multiply(glass.matrixWorld);
    let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
    let cropSafe = true;
    for (const [x, y] of corners) {
      screen.set(x, y, 0, 1).applyMatrix4(reflectionProjection);
      if (screen.w <= 0.025) {
        cropSafe = false;
        break;
      }
      left = Math.min(left, screen.x / screen.w);
      right = Math.max(right, screen.x / screen.w);
      bottom = Math.min(bottom, screen.y / screen.w);
      top = Math.max(top, screen.y / screen.w);
    }
    if (cropSafe) {
      left = Math.max(-1.04, left - 0.027);
      right = Math.min(1.04, right + 0.027);
      bottom = Math.max(-1.04, bottom - 0.027);
      top = Math.min(1.04, top + 0.027);
      const w = right - left;
      const h = top - bottom;
      if (w > 0.15 && h > 0.15) {
        crops.set(2 / w, 0, 0, -(right + left) / w,
          0, 2 / h, 0, -(top + bottom) / h,
          0, 0, 1, 0,
          0, 0, 0, 1);
        virtualCamera.projectionMatrix.premultiply(crops);
      }
    }
    const incidence = -incident.dot(normal) / incident.length();
    silver.uniforms.mirrorStrength.value = 0.89 + 0.065 * (1 - incidence) ** 4;

    clipPlane.setFromNormalAndCoplanarPoint(normal, mirrorPosition).applyMatrix4(virtualCamera.matrixWorldInverse);
    clipping.set(clipPlane.normal.x, clipPlane.normal.y, clipPlane.normal.z, clipPlane.constant);
    const projection = virtualCamera.projectionMatrix.elements;
    q.set(
      (Math.sign(clipping.x) + projection[8]) / projection[0],
      (Math.sign(clipping.y) + projection[9]) / projection[5],
      -1,
      (1 + projection[10]) / projection[14]
    );
    clipping.multiplyScalar(2 / clipping.dot(q));
    projection[2] = clipping.x;
    projection[6] = clipping.y;
    projection[10] = clipping.z + 0.997;
    projection[14] = clipping.w;
    virtualCamera.projectionMatrixInverse.copy(virtualCamera.projectionMatrix).invert();
    // Project UVs using the SAME oblique-clipped projection as the reflection pass.
    // Before this change, the projection was built before clipping, causing drift.
    textureMatrix.set(
      0.5, 0, 0, 0.5,
      0, 0.5, 0, 0.5,
      0, 0, 0.5, 0.5,
      0, 0, 0, 1
    ).multiply(virtualCamera.projectionMatrix).multiply(virtualCamera.matrixWorldInverse).multiply(glass.matrixWorld);

    const previousTarget = renderer.getRenderTarget();
    const previousCube = renderer.getActiveCubeFace();
    const previousMip = renderer.getActiveMipmapLevel();
    const xrEnabled = renderer.xr.enabled;
    const updateShadows = renderer.shadowMap.autoUpdate;
    const dirtyShadows = renderer.shadowMap.needsUpdate;
    reflectionPasses.add(renderer);
    glass.visible = false;
    try {
      renderer.xr.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(renderTarget);
      renderer.state.buffers.depth.setMask(true);
      if (!renderer.autoClear) renderer.clear();
      renderer.render(world, virtualCamera);
      silver.uniforms.validReflection.value = true;
      lastUpdate = now;
      lastVersion = version;
      lastCamera.copy(camera.matrixWorld);
      lastProjection.copy(camera.projectionMatrix);
    } catch (error) {
      reflectionFailed = true;
      silver.uniforms.validReflection.value = false;
      console.warn('Mirror rendering switched to a still finish.', error);
    } finally {
      renderer.xr.enabled = xrEnabled;
      renderer.shadowMap.autoUpdate = updateShadows;
      renderer.shadowMap.needsUpdate = dirtyShadows;
      renderer.setRenderTarget(previousTarget, previousCube, previousMip);
      if (camera.viewport) renderer.state.viewport(camera.viewport);
      glass.visible = true;
      reflectionPasses.delete(renderer);
    }
  };
}

function dispenser(kit, x, y, z, finish, cap, radius, height) {
  const { box, cylinder } = kit;
  box(finish, x, y + height * 0.47, z, radius * 1.91, height * 0.94, radius * 1.81, radius * 0.27);
  cylinder(cap, x, y + height, z, radius * 0.42, height * 0.15);
  box(cap, x + radius * 0.21, y + height * 1.083, z, radius * 1.118, height * 0.064, radius * 0.36, 0.004);
}

function vase(kit, x, y, z, radius, height, finish, leafFinish) {
  const { THREE, mesh, sphere, tube } = kit;
  const profile = [
    [radius * 0.56, 0, radius * 0.56], [radius, height * 0.27, radius], [radius * 0.92, height * 0.62, radius * 0.92],
    [radius * 0.37, height, radius * 0.37], [radius * 0.26, height, radius * 0.26], [radius * 0.32, height * 0.74, radius * 0.32]
  ];
  mesh(loftGeometry(THREE, profile, 1.0, 30), finish, x, y, z);
  for (let i = 0; i < 5; i++) {
    const angle = i * 2.399;
    const dx = Math.cos(angle) * height * 0.33;
    const dz = Math.sin(angle) * height * 0.33;
    const stem = height * (1.47 + i * 0.116);
    tube(leafFinish, [[x, y + height * 0.91, z], [x + dx * 0.49, y + stem * 0.84, z + dz * 0.49], [x + dx, y + stem, z + dz]], 0.004, 8);
    const leaf = sphere(leafFinish, x + dx, y + stem, z + dz, 0.012, height * 0.19, 0.005);
    leaf.rotation.z = -Math.cos(angle) * 0.78;
    leaf.rotation.x = Math.sin(angle) * 0.78;
  }
}

function makeHall(kit) {
  const { scene, materials, material, box, cylinder, sphere, tube, light,
    hideInOverview, designFinish, movableBlock, describeFurniture, modelSet, collect, boxGeometry, copies } = kit;
  const walnut = materials.walnut;
  const linen = materials.fabric;
  const brass = materials.brass;
  const boucle = designFinish(material(0xb3a793, { roughness: 0.96, map: linen.map, normalMap: linen.normalMap }), {
    quiet: 0xc4b5a2, atelier: 0xab7961, botanical: 0xa0a189,
  });
  const finish = designFinish(material(0xd3bca1, { roughness: 0.71, emissive: 0x694128, emissiveIntensity: 0.3 }), {
    quiet: 0xe0c9af, atelier: 0xdfb293, botanical: 0xd2c4a4,
  });

  const x = 5.378;
  const z = 3.567;
  const oak = (materials.oakVeneer ?? walnut).clone();
  oak.color.set(0xe7c8a3);
  const textileStart = scene.children.length;
  box(oak, x, 0.238, z, 0.917, 0.249, 0.328, 0.021);
  box(walnut, x, 0.080, z + 0.009, 0.794, 0.115, 0.267, 0.014);
  box(boucle, x, 0.402, z + 0.005, 0.923, 0.103, 0.334, 0.043);
  box(brass, x, 0.266, z + 0.169, 0.146, 0.012, 0.010, 0.003);
  const soft = collect(textileStart);

  const openStart = scene.children.length;
  box(walnut, x, 0.413, z, 0.919, 0.080, 0.327, 0.028);
  box(walnut, x, 0.129, z, 0.867, 0.033, 0.244, 0.011);
  for (const sign of [-1, 1]) {
    for (const edge of [-1, 1]) {
      const leg = cylinder(brass, x + sign * 0.397, 0.190, z + edge * 0.111, 0.016, 0.380, 0.015, 16);
      leg.rotation.z = sign * 0.04;
    }
  }
  const removableSeat = box(boucle, x, 0.473, z + 0.006, 0.839, 0.052, 0.285, 0.024);
  removableSeat.visible = false;
  kit.keepSeparate(removableSeat);
  const open = collect(openStart);

  const finsStart = scene.children.length;
  box(oak, x, 0.231, z, 0.917, 0.341, 0.322, 0.022);
  const finPositions = Array.from({ length: 22 }, (_, i) => [x - 0.44 + i * 0.0419, 0.221, z + 0.155]);
  copies(boxGeometry(0.031, 0.307, 0.017, 0.008), oak, finPositions);
  box(boucle, x, 0.423, z + 0.004, 0.922, 0.064, 0.334, 0.031);
  const fluted = collect(finsStart);

  const benchModels = modelSet('upholstered', [
    ['upholstered', 'Dub s čalúneným sedákom', [soft]],
    ['open', 'Otvorená orechová lavica', [open]],
    ['fluted', 'Drážkovaná skrinka so sedákom', [fluted]],
  ]);
  const bench = movableBlock(4.915, 3.397, 5.839, 3.741);
  describeFurniture('entry-bench', 'Lavica v predsieni', [0.92, 0.34, 0.46], bench, null, benchModels);
  mirror(kit, 5.473, 1.407, 3.424, 0.586, 1.034, 0, 'hall');

  const hookX = 5.018;
  const hookBase = box(walnut, hookX, 1.767, 3.425, 0.197, 0.122, 0.043, 0.010);
  const caseFinishes = kit.caseFinishes();
  kit.detailMaterial('hallCasework', [soft, open, fluted, hookBase], [oak, walnut], {
    oak: caseFinishes.oak,
    walnut: caseFinishes.walnut,
    sand: material(0xb6a58e, { roughness: 0.68, normalMap: materials.plaster.normalMap })
  });
  const upholstery = kit.textileFinishes([boucle], {
    ivory: [0xdccfbc], taupe: [0xad9884], olive: [0x81866e],
  });
  kit.detailMaterial('hallBench', [soft, open, fluted], [boucle], upholstery);
  kit.detail('hallBench', value => {
    const visible = Object.hasOwn(upholstery, value);
    if (removableSeat.visible === visible) return false;
    removableSeat.visible = visible;
    return true;
  });
  for (const x of [hookX - 0.052, hookX + 0.051]) {
    cylinder(brass, x, 1.772, 3.468, 0.014, 0.088, 0.014, 16).rotation.x = Math.PI / 2;
    sphere(brass, x, 1.771, 3.506, 0.025, 0.022, 0.023);
  }
  const coat = designFinish(material(0x524e42, {
    roughness: 0.98, map: linen.map, normalMap: linen.normalMap,
  }), { quiet: 0x817562, atelier: 0x685248, botanical: 0x65715f });
  const heavy = box(coat, 5.024, 1.371, 3.528, 0.192, 0.693, 0.062, 0.029);
  heavy.rotation.z = -0.120;
  box(boucle, 5.001, 1.413, 3.565, 0.074, 0.577, 0.047, 0.023).rotation.z = 0.11;

  hideInOverview(cylinder(brass, 5.154, 2.638, 4.023, 0.067, 0.048, 0.067, 20));
  hideInOverview(tube(brass, [[5.154, 2.616, 4.023], [5.154, 2.478, 4.023]], 0.016, 4));
  hideInOverview(sphere(finish, 5.154, 2.413, 4.023, 0.089, 0.095, 0.089));
  light(5.154, 2.363, 4.023, 11, 0xffc393, 3.3, 'hall-ceiling', 'Strop predsiene');
}
