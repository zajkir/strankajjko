import { mountRealAsset } from './real-furniture.mjs?rev=9f4f99e';

export function furnishLiving({ THREE, scene, materials, block, lamp, interactive, invalidate }) {
  const room = new THREE.Group();
  room.name = 'Zariadenie obývačky a kuchyne';
  scene.add(room);
  const depth = 4.826;
  const kitchen = new THREE.Group();
  const westRun = new THREE.Group();
  const westOffset = [-0.19, 0.08];
  let defaultHost = room;
  const wallDecor = new THREE.Group();
  wallDecor.name = 'Závesy a nástenné obrazy';
  const mediaWall = new THREE.Group();
  mediaWall.name = 'Dubová stena s čiernou nikou';
  const designObjects = { quiet: new THREE.Group(), atelier: new THREE.Group(), botanical: new THREE.Group() };
  const fixtures = { quiet: new THREE.Group(), atelier: new THREE.Group(), botanical: new THREE.Group() };
  const artMaterials = [];
  const diningSet = new THREE.Group();
  const pendantRig = new THREE.Group();
  const ceilingHardware = new THREE.Group();
  const sofaModel = new THREE.Group();
  const coffeeModel = new THREE.Group();
  const secondaryTable = new THREE.Group();
  const movingDoors = new Map();
  const upperInterior = new THREE.Group();
  const fridgeInterior = new THREE.Group();
  const fridgeDoorInterior = new THREE.Group();
  const makeChoices = keys => Object.fromEntries(keys.map(key => [key, new THREE.Group()]));
  const sofaChoices = makeChoices(['sectional', 'linear', 'lounge', 'real']);
  const diningChoices = makeChoices(['oval', 'round', 'rounded', 'real']);
  const coffeeChoices = makeChoices(['nesting', 'oval', 'stone', 'real']);
  const nestingTops = makeChoices(['quiet', 'atelier', 'botanical']);

  const standard = (color, roughness = 0.65, options = {}) =>
    new THREE.MeshStandardMaterial({color, roughness, ...options});
  const worktop = new THREE.MeshPhysicalMaterial({
    clearcoat: 0.14, clearcoatRoughness: 0.40, envMapIntensity: 0.61, name: 'Pracovná doska',
  });
  const backsplash = new THREE.MeshPhysicalMaterial({
    clearcoat: 0.17, clearcoatRoughness: 0.36, envMapIntensity: 0.57, name: 'Kuchynská zástena',
  });
  const cabinet = materials.walnut.clone();
  const cabinetFront = cabinet.clone();
  cabinetFront.name = 'Kuchynské dvierka';
  const furnitureWood = materials.walnut.clone();
  const diningWood = materials.walnut.clone();
  const panelWood = (materials.oakVeneer ?? materials.walnut).clone();
  const consoleStone = materials.limestone.clone();
  const brass = materials.brass.clone();
  const kitchenBrass = materials.brass.clone();
  kitchenBrass.name = 'Povrch kuchynskej batérie';
  const cabinetHandle = kitchenBrass.clone();
  cabinetHandle.name = 'Úchytky kuchyne';
  // Only the built-in oven FACE is visible; a full freestanding GLB cabinet
  // could not occupy the closed carcass and previously floated into the room.
  const ovenFrame = new THREE.MeshPhysicalMaterial({
    color: 0x282a2b, roughness: 0.28, metalness: 0.78,
    clearcoat: 0.17, envMapIntensity: 1.01, name: 'Povrch vstavanej rúry'
  });
  const ovenDial = standard(0x48443e, 0.37, { metalness: 0.44 });
  const hobGlass = standard(0x191915, 0.21, { metalness: 0.48 });
  const burnerMarks = standard(0x9d9a8e, 0.68, { side: THREE.DoubleSide });
  const metal = standard(0x292824, 0.46, { metalness: 0.55 });
  const blackGlass = new THREE.MeshPhysicalMaterial({
    color: 0x191b1c, roughness: 0.11, metalness: 0.29,
    clearcoat: 0.94, clearcoatRoughness: 0.09,
    envMapIntensity: 1.07
  });
  const screen = standard(0x282b29, 0.26, { metalness: 0.36 });
  const frame = standard(0x3a2d24, 0.38);
  const kitchenFrame = frame.clone();
  // Use the real linen albedo + normal + roughness maps for every throw
  // pillow. The old plain diffuse colors read as plastic when the camera
  // approaches the sofa, even with a high render resolution.
  const pillowWeave = {
    map: materials.fabric.map,
    normalMap: materials.fabric.normalMap,
    normalScale: new THREE.Vector2(0.34, 0.34),
    roughnessMap: materials.fabric.roughnessMap,
    sheen: 0.71,
    sheenRoughness: 0.83,
    metalness: 0,
    envMapIntensity: 0.32,
  };
  const pillowFinish = color => new THREE.MeshPhysicalMaterial({
    ...pillowWeave, color, roughness: 0.99,
  });
  const cream = pillowFinish(0xe0d3bc);
  const rust = standard(0x945649, 0.8); // Ceramic cups should not use textile maps.
  const olive = pillowFinish(0x687151);
  const oat = pillowFinish(0xb6a188);
  // Dining upholstery uses the *same woven PBR maps* as the sofa rather than
  // a flat diffuse material. This makes fibres visible under close-up lighting.
  const diningSeat = materials.fabric.clone();
  diningSeat.color.set(0xb6a188);
  diningSeat.sheen = 0.79;
  diningSeat.sheenRoughness = 0.87;
  diningSeat.roughness = 0.98;
  const chairEdge = materials.fabric.clone();
  chairEdge.color.set(0x857565);
  chairEdge.roughness = 0.97;
  const fruit = standard(0x98734f, 0.70);
  const sageGlass = standard(0x656e4d, 0.36);
  const applianceLiner = standard(0xd5d7d0, 0.42);
  const interiorWood = standard(0x7b6d58, 0.66);
  const joint = standard(0x544736, 0.87);
  const gasket = standard(0x282827, 0.81);
  const ceramic = standard(0xe8dbc3, 0.38);
  const porcelain = standard(0xede7d7, 0.27);
  const fabric = materials.fabric.clone();

  // Grounding decals simulate the soft ambient shadow beneath large objects.
  // A single 128px procedural alpha map is reused by every sofa/seat, so the
  // effect stays inexpensive, mobile friendly, and independent of shadow FPS.
  const contactCanvas = document.createElement('canvas');
  contactCanvas.width = contactCanvas.height = 128;
  const contactContext = contactCanvas.getContext('2d');
  const contactGlow = contactContext.createRadialGradient(64, 64, 1, 64, 64, 64);
  contactGlow.addColorStop(0, 'rgba(26,19,14,0.48)');
  contactGlow.addColorStop(0.42, 'rgba(29,20,14,0.31)');
  contactGlow.addColorStop(0.74, 'rgba(36,27,20,0.12)');
  contactGlow.addColorStop(1, 'rgba(36,27,20,0)');
  contactContext.fillStyle = contactGlow;
  contactContext.fillRect(0, 0, 128, 128);
  const contactTexture = new THREE.CanvasTexture(contactCanvas);
  const contactMaterial = new THREE.MeshBasicMaterial({
    map: contactTexture, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, color: 0xffffff,
    toneMapped: false, side: THREE.DoubleSide,
  });
  function groundContact(parent, x, z, width, depth, intensity = 1) {
    const material = intensity === 1 ? contactMaterial : contactMaterial.clone();
    if (intensity !== 1) material.opacity = intensity;
    const plane = new THREE.PlaneGeometry(width, depth);
    plane.rotateX(-Math.PI / 2);
    const shadow = new THREE.Mesh(plane, material);
    shadow.position.set(x, 0.0045, z);
    shadow.castShadow = shadow.receiveShadow = false;
    shadow.renderOrder = 1;
    parent.add(shadow);
    return shadow;
  }

  function put(geometry, material, x, y, z, host = defaultHost, shadows = true, leanGeometry) {
    const mesh = new THREE.Mesh(geometry, material);
    if (leanGeometry !== undefined) mesh.userData.leanGeometry = leanGeometry;
    mesh.position.set(x, y, z);
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    host.add(mesh);
    return mesh;
  }

  const boxCache = new Map();
  function rectangularBox(w, h, d) {
    const key = [w, h, d].join('/');
    if (!boxCache.has(key)) boxCache.set(key, new THREE.BoxGeometry(w, h, d));
    return boxCache.get(key);
  }

  function box(w, h, d, material, x, y, z, host, shadows) {
    return put(rectangularBox(w, h, d), material, x, y, z, host, shadows);
  }

  const panelCache = new Map();
  function finishedPanel(w, h, d, edge, material, x, y, z, parent, shadows = true) {
    const key = [w, h, d, edge].join('/');
    if (!panelCache.has(key)) {
      const geometry = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3);
      const { position, normal } = geometry.attributes;
      const half = [w / 2, h / 2, d / 2];
      const core = half.map(value => value - edge);
      const corner = new THREE.Vector3();
      const roundedNormal = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        const p = [position.getX(i), position.getY(i), position.getZ(i)];
        const snapped = p.map((value, axis) => Math.sign(value) * (Math.abs(value) > 0.9 ? half[axis] : core[axis]));
        corner.set(...snapped.map((value, axis) => THREE.MathUtils.clamp(value, -core[axis], core[axis])));
        roundedNormal.set(...snapped).sub(corner).normalize();
        normal.setXYZ(i, roundedNormal.x, roundedNormal.y, roundedNormal.z);
        corner.addScaledVector(roundedNormal, edge);
        position.setXYZ(i, corner.x, corner.y, corner.z);
      }
      panelCache.set(key, geometry);
    }
    return put(panelCache.get(key), material, x, y, z, parent, shadows, rectangularBox(w, h, d));
  }

  function cabinetFace(w, h, d, x, y, z, parent) {
    // Real manufactured door panels have a readable, softly radiused edge.
    const radius = Math.min(0.0055, w * 0.12, h * 0.12, d * 0.16);
    return finishedPanel(w, h, d, radius, cabinetFront, x, y, z, parent);
  }

  const pullCache = new Map();
  function cabinetPull(length, x, y, z, orientation, parent) {
    const key = length + orientation;
    if (!pullCache.has(key)) {
      const half = length / 2;
      const points = [[0, -half], [0.010, -half], [0.017, -half + 0.008],
        [0.019, -half + 0.020], [0.019, half - 0.020], [0.017, half - 0.008], [0.010, half], [0, half]];
      const path = new THREE.CatmullRomCurve3(points.map(([lift, along]) => new THREE.Vector3(...(
        orientation === 'west' ? [lift, 0, along] : orientation === 'upright' ? [0, along, lift] : [along, 0, lift]
      ))));
      pullCache.set(key, [
        new THREE.TubeGeometry(path, 18, 0.0045, 8),
        new THREE.TubeGeometry(path, 7, 0.0045, 4),
      ]);
    }
    const [full, lean] = pullCache.get(key);
    return put(full, cabinetHandle, x, y, z, parent, false, lean);
  }

  function backsplashBox(w, h, d, x, y, z) {
    const geometry = new THREE.BoxGeometry(w, h, d);
    const tiled = geometry.attributes.uv.clone();
    // The stone samples the first UV channel, and the tiles keep a fixed 100 × 160 mm scale.
    for (let i = 0; i < tiled.count; i++) {
      tiled.setXY(i, tiled.getX(i) * Math.max(w, d) / 0.80, tiled.getY(i) * h / 0.64);
    }
    geometry.setAttribute('uv1', tiled);
    return put(geometry, backsplash, x, y, z);
  }

  const roundedCache = new Map();
  function rounded(w, h, depth, radius, material, x, y, z, host, shadows) {
    const key = [w, h, depth, radius].join('/');
    if (!roundedCache.has(key)) {
      const bevel = Math.min(radius * 0.55, depth * 0.21);
      const halfW = w / 2 - bevel;
      const halfH = h / 2 - bevel;
      const r = Math.min(radius, halfW * 0.9, halfH * 0.9);
      const s = new THREE.Shape();
      s.moveTo(-halfW + r, -halfH);
      s.lineTo(halfW - r, -halfH);
      s.quadraticCurveTo(halfW, -halfH, halfW, -halfH + r);
      s.lineTo(halfW, halfH - r);
      s.quadraticCurveTo(halfW, halfH, halfW - r, halfH);
      s.lineTo(-halfW + r, halfH);
      s.quadraticCurveTo(-halfW, halfH, -halfW, halfH - r);
      s.lineTo(-halfW, -halfH + r);
      s.quadraticCurveTo(-halfW, -halfH, -halfW + r, -halfH);
      function makeRounded(bevelSegments, curveSegments) {
        const geometry = new THREE.ExtrudeGeometry(s, {
          depth: depth - bevel * 2,
          bevelEnabled: true,
          bevelThickness: bevel,
          bevelSize: bevel,
          bevelSegments,
          curveSegments,
        });
        geometry.center();
        geometry.computeBoundingBox();
        const bounds = geometry.boundingBox.getSize(new THREE.Vector3());
        const uv = geometry.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / bounds.x, uv.getY(i) / Math.max(bounds.y, bounds.z));
        return geometry;
      }
      roundedCache.set(key, [makeRounded(3, 6), makeRounded(1, 3)]);
    }
    const [full, lean] = roundedCache.get(key);
    return put(full, material, x, y, z, host, shadows, lean);
  }

  function cylinder(top, bottom, h, material, x, y, z, host, segments = 28, shadows = true) {
    const geometry = new THREE.CylinderGeometry(top, bottom, h, segments);
    const leanSegments = segments > 40 ? 24 : segments > 24 ? 16 : 12;
    const lean = segments > leanSegments ? new THREE.CylinderGeometry(top, bottom, h, leanSegments) : undefined;
    return put(geometry, material, x, y, z, host, shadows, lean);
  }

  const sphere = new THREE.SphereGeometry(1, 22, 12);
  const detailSphere = new THREE.SphereGeometry(1, 12, 8);
  const leanSphere = new THREE.SphereGeometry(1, 10, 6);
  const leanDetailSphere = new THREE.SphereGeometry(1, 8, 5);
  function ellipsoid(w, h, d, material, x, y, z, host, shadows = true) {
    const detail = !shadows && Math.max(w, h, d) < 0.10;
    const mesh = put(detail ? detailSphere : sphere, material, x, y, z, host, shadows,
      detail ? leanDetailSphere : leanSphere);
    mesh.scale.set(w, h, d);
    return mesh;
  }

  function branch(points, radius, material, host, shadows = true) {
    const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    const near = radius > 0.01;
    const geometry = new THREE.TubeGeometry(path, near ? 18 : 10, radius, near ? 10 : 6, false);
    const lean = new THREE.TubeGeometry(path, near ? 11 : 6, radius, near ? 6 : 4, false);
    return put(geometry, material, 0, 0, 0, host, shadows, lean);
  }

  function horizontalShape(width, length, h, mat, x, y, z, host, radius = 0.08) {
    const object = rounded(width, length, h, radius, mat, x, y, z, host);
    object.rotation.x = -Math.PI / 2;
    return object;
  }

  function cabinetDoor(id, label, x, z, bounds, angle, parent, offset, interiors) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0, z);
    pivot.name = label;
    const hingeX = x + offset[0];
    const hingeZ = z + offset[1];
    const collision = block(hingeX, depth - hingeZ, hingeX, depth - hingeZ);
    const door = { id, label, hingeX, hingeZ, pivot, bounds, angle, parent, interiors, collision, open: false, animation: 0 };
    movingDoors.set(id, door);
    return pivot;
  }

  // Linka obopína juhozápadný roh, severné okno zostáva voľné.
  kitchen.position.z = depth;
  kitchen.scale.z = -1;
  westRun.position.set(westOffset[0], 0, westOffset[1]);
  kitchen.add(westRun);
  defaultHost = westRun;
  const westX = 0.535;
  box(0.597, 0.819, 1.548, cabinet, westX - 0.0245, 0.43, 1.502);
  box(0.516, 0.081, 1.533, gasket, westX - 0.022, 0.042, 1.502);
  box(0.582, 0.041, 1.537, cabinet, westX - 0.017, 0.861, 1.502);
  box(0.019, 0.019, 1.537, joint, westX + 0.271, 0.835, 1.502);
  finishedPanel(0.660, 0.034, 1.559, 0.0028, worktop, westX + 0.006, 0.899, 1.502);
  backsplashBox(0.027, 0.555, 1.548, 0.204, 1.193, 1.502);
  box(0.004, 0.004, 1.541, joint, 0.220, 0.919, 1.502, westRun, false);
  box(0.382, 0.716, 1.03, cabinet, westX - 0.142, 1.828, 1.243);
  const upperHinge = cabinetDoor('upper', 'Horná skrinka', 0.598, 1.768, [-0.014, 0, 0.022, 0.503], 1.33, westRun, westOffset, [upperInterior]);
  cabinetFace(0.027, 0.695, 0.503, 0, 1.828, 0.2515, upperHinge);
  cabinetPull(0.108, 0.0135, 1.512, 0.414, 'west', upperHinge);
  for (const y of [1.56, 2.094]) {
    finishedPanel(0.011, 0.061, 0.045, 0.0025, ovenFrame, -0.017, y, 0.065, upperHinge, false);
    cylinder(0.005, 0.005, 0.030, ovenFrame, -0.022, y, 0.044, upperHinge, 12, false);
  }
  box(0.027, 0.706, 0.52, interiorWood, 0.217, 1.828, 2.02);
  box(0.377, 0.705, 0.027, cabinet, 0.393, 1.828, 2.265);
  for (const y of [1.483, 1.819, 2.173]) box(0.372, 0.025, 0.504, cabinet, 0.394, y, 2.016);
  for (const z of [1.891, 2.09]) {
    for (let i = 0; i < 5; i++) cylinder(0.067, 0.057, 0.012, porcelain, 0.402, 1.51 + i * 0.012, z, upperInterior, 24, false);
    cylinder(0.043, 0.034, 0.072, ceramic, 0.398, 1.869, z, upperInterior, 20, false);
    cylinder(0.032, 0.032, 0.002, interiorWood, 0.398, 1.905, z, upperInterior, 20, false);
  }
  for (const z of [0.991, 1.503]) {
    cabinetFace(0.027, 0.695, 0.503, westX + 0.059, 1.828, z);
    cabinetPull(0.108, westX + 0.0725, 1.512, z, 'west', westRun);
  }

  const led = standard(0xffd8a3, 0.54, { emissive: 0xffc685, emissiveIntensity: 0.6 });
  const stripDiffuser = standard(0xf4e4c9, 0.47, { emissive: 0xffd49f, emissiveIntensity: 1.6 });
  box(0.038, 0.012, 1.50, metal, westX + 0.021, 1.470, 1.502, westRun, false);
  box(0.021, 0.005, 1.472, stripDiffuser, westX + 0.021, 1.462, 1.502, westRun, false);
  box(0.022, 0.017, 1.52, cabinet, westX + 0.043, 1.476, 1.502, westRun, false);
  for (const z of [1.11, 1.96]) {
    const stripLight = new THREE.PointLight(0xffddb4, 1.8, 1.35, 2);
    stripLight.position.set(westX + 0.12, 1.39, z);
    westRun.add(stripLight);
    stripLight.name = 'LED pod skrinkami';
    stripLight.userData.fixture = { id: 'lamp-kitchen-strip', zone: 'kitchen' };
    if (z === 1.11) stripLight.userData.emitter = { material: stripDiffuser, strength: 1.6 };
    lamp(stripLight);
  }
  for (const z of [0.964, 2.046]) {
    for (const [y, h] of [[0.725, 0.188], [0.503, 0.244], [0.249, 0.24]]) {
      cabinetFace(0.023, h, 0.449, westX + 0.281, y, z);
      cabinetPull(0.136, westX + 0.293, y + h / 2 - 0.046, z, 'west', westRun);
    }
  }

  const oven = new THREE.Group();
  oven.position.set(westX + 0.296, 0, 1.506);
  westRun.add(oven);
  finishedPanel(0.026, 0.693, 0.595, 0.0028, ovenFrame, 0, 0.481, 0, oven);
  finishedPanel(0.021, 0.493, 0.574, 0.004, gasket, 0.012, 0.433, 0, oven);
  finishedPanel(0.012, 0.432, 0.539, 0.002, blackGlass, 0.022, 0.452, 0, oven, false);
  const window = standard(0x171b1b, 0.23, { metalness: 0.40 });
  finishedPanel(0.007, 0.287, 0.406, 0.002, window, 0.026, 0.457, 0, oven, false);
  box(0.014, 0.009, 0.553, gasket, 0.018, 0.694, 0, oven, false);
  finishedPanel(0.017, 0.061, 0.227, 0.003, screen, 0.018, 0.760, 0, oven, false);
  for (const z of [-0.196, 0.196]) {
    cylinder(0.029, 0.029, 0.007, gasket, 0.018, 0.759, z, oven, 24, false).rotation.z = -Math.PI / 2;
    cylinder(0.024, 0.026, 0.023, ovenDial, 0.029, 0.759, z, oven, 32, false).rotation.z = -Math.PI / 2;
    box(0.002, 0.010, 0.0025, porcelain, 0.041, 0.772, z, oven, false);
    for (let index = -2; index <= 2; index++) {
      const angle = index * 0.52;
      box(0.0012, 0.003, 0.0019, ovenDial, 0.014, 0.759 + 0.035 * Math.cos(angle),
        z + 0.035 * Math.sin(angle), oven, false);
    }
  }
  const luminous = standard(0xf8ddaa, 0.41, { emissive: 0xeac19a, emissiveIntensity: 0.87 });
  const segments = [[0, 0.013], [-0.007, 0.0065], [0.007, 0.0065], [0, 0],
    [-0.007, -0.0065], [0.007, -0.0065], [0, -0.013]];
  const glyphs = [[2, 5], [0, 2, 3, 4, 6], [0, 2, 3, 5, 6], [0, 1, 2, 4, 5, 6]];
  for (const [digit, set] of glyphs.entries()) {
    const center = 0.039 - digit * 0.024 - (digit > 1 ? 0.006 : 0);
    for (const segment of set) {
      const [dz, dy] = segments[segment];
      const horizontal = segment === 0 || segment === 3 || segment === 6;
      box(0.0015, horizontal ? 0.002 : 0.009, horizontal ? 0.010 : 0.002, luminous,
        0.028, 0.760 + dy, center - dz, oven, false);
    }
  }
  for (const y of [0.754, 0.765]) box(0.0015, 0.0028, 0.0028, luminous, 0.028, y, 0, oven, false);
  for (const z of [-0.196, 0.196]) {
    finishedPanel(0.037, 0.027, 0.023, 0.0035, ovenFrame, 0.040, 0.654, z, oven, false);
  }
  finishedPanel(0.025, 0.016, 0.461, 0.004, ovenFrame, 0.061, 0.656, 0, oven, false);
  for (let index = 0; index < 12; index++) {
    box(0.004, 0.004, 0.026, gasket, 0.014, 0.164, (index - 5.5) * 0.037, oven, false);
  }
  const hobOriginalStart = westRun.children.length;
  finishedPanel(0.462, 0.008, 0.550, 0.0016, hobGlass, westX + 0.058, 0.918, 1.506);
  for (const [x, z, radius] of [[0.488, 1.378, 0.078], [0.691, 1.383, 0.067], [0.491, 1.625, 0.082], [0.693, 1.625, 0.074]]) {
    const ring = put(new THREE.RingGeometry(radius - 0.0011, radius, 36), burnerMarks, x, 0.9225, z, westRun, false);
    ring.rotation.x = -Math.PI / 2;
    for (const [w, d] of [[0.015, 0.0011], [0.0011, 0.015]]) {
      box(w, 0.0004, d, burnerMarks, x, 0.9224, z, westRun, false);
    }
  }
  for (let index = 0; index < 4; index++) {
    const z = 1.445 + index * 0.043;
    box(0.009, 0.0004, 0.0015, burnerMarks, 0.795, 0.9225, z, westRun, false);
    if (index % 2 === 0) box(0.0015, 0.0004, 0.009, burnerMarks, 0.795, 0.9225, z, westRun, false);
  }

  const hobOriginals = westRun.children.slice(hobOriginalStart);
  // Keep the cabinet-integrated oven fascia. A previous full-depth GLB was
  // incorrectly mounted OUTSIDE this solid run of cabinets.
  // This oven has 3D knobs, glass door, frame, vents and visible display;
  // it sits flush with the front, so it cannot block the cooking route.
  void mountRealAsset(THREE, {
    key: 'hob', parent: westRun, position: [westX + 0.058, 0.895, 1.506],
    size: [0.455, 0.042, 0.540], yaw: Math.PI / 2, priority: true,
    onReady() { hobOriginals.forEach(object => { object.visible = false; }); invalidate?.(); },
  });

  // Prepojenie pracovných dosiek v odskoku a vysoká skrinka na južnej strane.
  defaultHost = kitchen;
  box(0.633, 0.823, 0.774, cabinet, 0.523, 0.432, 0.403);
  box(0.626, 0.038, 0.762, cabinet, 0.523, 0.862, 0.404);
  finishedPanel(0.643, 0.034, 0.784, 0.0028, worktop, 0.522, 0.899, 0.408);
  cabinetFace(0.612, 0.715, 0.023, 0.523, 0.464, 0.796);
  box(0.594, 0.076, 0.031, gasket, 0.524, 0.047, 0.778);
  cabinetPull(0.144, 0.523, 0.779, 0.808, 'front', kitchen);
  // A complete countertop espresso station: shaped metal housing, controls,
  // portafilter, drip-tray and an actual hollow ceramic demitasse cup.
  // Built as meshes at real scale; no flat billboard or photographic overlay.
  const espressoSteel = new THREE.MeshPhysicalMaterial({
    color: 0x4b4944, metalness: 0.89, roughness: 0.26,
    clearcoat: 0.08, envMapIntensity: 1.18,
    name: 'Nerezový povrch kávovaru',
  });
  const espressoBlack = new THREE.MeshPhysicalMaterial({
    color: 0x1e2221, metalness: 0.28, roughness: 0.33,
    clearcoat: 0.44, clearcoatRoughness: 0.19,
  });
  const espressoGlass = new THREE.MeshPhysicalMaterial({
    color: 0x6c736e, metalness: 0.28, roughness: 0.15,
    clearcoat: 0.55, transparent: true, opacity: 0.86,
  });
  const appliance = new THREE.Group();
  appliance.name = 'Prémiový pákový kávovar';
  kitchen.add(appliance);
  finishedPanel(0.213, 0.229, 0.160, 0.027,
    espressoSteel, 0.311, 1.026, 0.211, appliance);
  finishedPanel(0.195, 0.166, 0.011, 0.012,
    espressoBlack, 0.311, 1.034, 0.295, appliance, false);
  for (const xx of [0.258, 0.309, 0.360]) {
    const selector = cylinder(0.016, 0.016, 0.008, espressoSteel,
      xx, 1.087, 0.303, appliance, 24, false);
    selector.rotation.x = Math.PI / 2;
    const darkCore = cylinder(0.009, 0.009, 0.003, espressoBlack,
      xx, 1.087, 0.310, appliance, 18, false);
    darkCore.rotation.x = Math.PI / 2;
  }
  // Portafilter, handle and removable filter cup, all with true round geometry.
  const portafilter = cylinder(0.039, 0.042, 0.033, espressoSteel,
    0.311, 0.980, 0.303, appliance, 32, false);
  branch([[0.311, 0.973, 0.313], [0.311, 0.968, 0.346],
    [0.311, 0.969, 0.403]], 0.012, espressoBlack, appliance, false);
  cylinder(0.039, 0.039, 0.009, espressoSteel,
    0.311, 0.927, 0.339, appliance, 32, false);
  const grill = finishedPanel(0.172, 0.009, 0.115, 0.004, espressoSteel,
    0.311, 0.920, 0.343, appliance, false);
  for (let index = -3; index <= 3; index++) {
    box(0.003, 0.0018, 0.084, espressoBlack,
      0.311 + index * 0.018, 0.9256, 0.341, appliance, false);
  }
  // Fine glass water level, chrome steam tube and cup with a modelled interior.
  finishedPanel(0.014, 0.106, 0.006, 0.0025,
    espressoGlass, 0.395, 1.032, 0.224, appliance, false);
  branch([[0.218, 1.035, 0.255], [0.202, 1.001, 0.292],
    [0.201, 0.950, 0.307]], 0.0062, espressoSteel, appliance, false);
  const cupProfile = [
    [0.028, 0.000], [0.034, 0.006], [0.041, 0.047],
    [0.039, 0.054], [0.034, 0.052], [0.026, 0.008],
  ].map(([rr,yy]) => new THREE.Vector2(rr, yy));
  const espressoCup = new THREE.Group();
  espressoCup.position.set(0.311, 0.927, 0.340);
  appliance.add(espressoCup);
  put(new THREE.LatheGeometry(cupProfile, 32), porcelain, 0, 0, 0,
    espressoCup, false, new THREE.LatheGeometry(cupProfile, 12));
  const cupHandle = put(new THREE.TorusGeometry(0.021, 0.006, 8, 22, Math.PI * 1.50),
    porcelain, 0.050, 0.031, 0, espressoCup, false);
  cupHandle.rotation.z = -Math.PI / 2;

  backsplashBox(0.64, 0.33, 0.020, 0.522, 1.071, 0.023);
  horizontalShape(0.27, 0.20, 0.032, cabinet, 0.516, 0.934, 0.448, kitchen, 0.045).rotation.z = 0.11;
  cylinder(0.054, 0.042, 0.071, ceramic, 0.514, 0.988, 0.453, kitchen, 24);
  box(0.635, 0.794, 0.664, cabinet, 1.165, 2.139, 0.3595);
  box(0.635, 0.278, 0.664, cabinet, 1.165, 0.154, 0.3595);
  for (const x of [0.858, 1.471]) box(0.022, 1.48, 0.664, cabinet, x, 1.017, 0.3595);
  box(0.588, 1.46, 0.022, applianceLiner, 1.165, 1.017, 0.093, fridgeInterior);
  for (const x of [0.886, 1.445]) box(0.024, 1.46, 0.567, applianceLiner, x, 1.017, 0.387, fridgeInterior);
  for (const y of [0.305, 0.579, 0.857, 1.185, 1.48, 1.738]) {
    box(0.557, 0.02, 0.532, applianceLiner, 1.165, y, 0.363, fridgeInterior);
    box(0.558, 0.012, 0.028, porcelain, 1.165, y + 0.008, 0.636, fridgeInterior, false);
  }
  box(0.238, 0.018, 0.047, led, 1.165, 1.719, 0.36, fridgeInterior, false);
  for (const x of [1.011, 1.104, 1.197]) {
    box(0.064, 0.17, 0.066, sageGlass, x, 1.28, 0.444, fridgeInterior, false);
    box(0.046, 0.055, 0.005, porcelain, x, 1.287, 0.479, fridgeInterior, false);
    cylinder(0.021, 0.022, 0.018, porcelain, x, 1.371, 0.444, fridgeInterior, 16, false);
  }
  for (const x of [1.103, 1.274]) {
    cylinder(0.057, 0.046, 0.069, ceramic, x, 1.529, 0.407, fridgeInterior, 20, false);
    cylinder(0.054, 0.054, 0.008, applianceLiner, x, 1.565, 0.407, fridgeInterior, 20, false);
  }
  box(0.425, 0.046, 0.285, applianceLiner, 1.165, 0.608, 0.48, fridgeInterior, false);
  for (const x of [1.038, 1.148, 1.248, 1.321]) {
    ellipsoid(0.039, 0.026, 0.035, fruit, x, 0.65, 0.483 + 0.039 * Math.sin(x * 20), fridgeInterior, false);
  }
  const fridgeHinge = cabinetDoor('fridge', 'Chladnička', 0.861, 0.705, [0, -0.016, 0.604, 0.029], -1.31, kitchen, [0, 0], [fridgeInterior, fridgeDoorInterior]);
  cabinetFace(0.604, 1.46, 0.024, 0.302, 1.017, 0, fridgeHinge);
  box(0.551, 1.415, 0.014, applianceLiner, 0.306, 1.017, -0.013, fridgeDoorInterior, false);
  cabinetPull(0.112, 0.55, 1.61, 0.012, 'upright', fridgeHinge);
  for (const y of [0.512, 0.804, 1.127]) {
    box(0.495, 0.015, 0.052, applianceLiner, 0.302, y, -0.036, fridgeDoorInterior, false);
    box(0.495, 0.053, 0.013, porcelain, 0.302, y + 0.026, -0.064, fridgeDoorInterior, false);
  }
  cabinetFace(0.604, 0.546, 0.024, 1.165, 2.029, 0.703);
  cabinetFace(0.604, 0.226, 0.024, 1.165, 2.422, 0.703);
  cabinetPull(0.114, 1.411, 1.875, 0.715, 'upright', kitchen);
  box(0.609, 0.077, 0.032, gasket, 1.165, 0.051, 0.679);
  for (let index = 0; index < 13; index++) {
    box(0.029, 0.004, 0.002, ovenFrame, 1.165 + (index - 6) * 0.040, 0.055, 0.6955, kitchen, false);
  }

  // Cabinet cheeks enclose the sink and stop below the worktop.
  for (const x of [1.514, 2.490]) finishedPanel(0.025, 0.802, 0.640, 0.0018, cabinet, x, 0.482, 0.350);
  box(0.950, 0.803, 0.018, interiorWood, 2.002, 0.482, 0.050);
  box(0.950, 0.026, 0.596, cabinet, 2.002, 0.100, 0.361);
  box(0.961, 0.065, 0.034, cabinet, 2.002, 0.846, 0.627);
  box(0.961, 0.018, 0.013, joint, 2.002, 0.841, 0.645);
  box(0.962, 0.075, 0.465, gasket, 2.002, 0.046, 0.353);
  backsplashBox(1.004, 0.543, 0.024, 2.002, 1.177, 0.020);
  box(0.995, 0.004, 0.004, joint, 2.002, 0.917, 0.034, kitchen, false);
  for (const x of [1.753, 2.249]) {
    cabinetFace(0.484, 0.716, 0.028, x, 0.471, 0.660);
    cabinetPull(0.141, x, 0.777, 0.674, 'front', kitchen);
  }

  // Otvor v pracovnej doske má skutočnú nerezovú vaňu s odtokom.
  const sinkX = 2.004, sinkZ = 0.407;
  const sinkWidth = 0.416, sinkDepth = 0.311;
  const counterTop = new THREE.Shape();
  counterTop.moveTo(1.501, -0.016);
  counterTop.lineTo(2.504, -0.016);
  counterTop.lineTo(2.504, -0.702);
  counterTop.lineTo(1.501, -0.702);
  counterTop.closePath();
  function roundedContour(width, depth, radius, sample, cornerSamples) {
    const quadrant = Math.floor(sample / cornerSamples);
    const angle = (quadrant + (sample % cornerSamples) / (cornerSamples - 1)) * Math.PI / 2;
    const xSign = (quadrant === 0 || quadrant === 3) ? 1 : -1;
    const zSign = quadrant < 2 ? 1 : -1;
    return [
      xSign * (width / 2 - radius) + Math.cos(angle) * radius,
      zSign * (depth / 2 - radius) + Math.sin(angle) * radius,
    ];
  }
  const drill = new THREE.Path();
  for (let i = 0; i < 28; i++) {
    const [x, z] = roundedContour(sinkWidth, sinkDepth, 0.031, i, 7);
    if (i === 0) drill.moveTo(sinkX + x, -(sinkZ + z));
    else drill.lineTo(sinkX + x, -(sinkZ + z));
  }
  drill.closePath();
  counterTop.holes.push(drill);
  const counter = put(new THREE.ExtrudeGeometry(counterTop, {
    depth: 0.030, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0013, bevelSegments: 1,
  }), worktop, 0, 0.885, 0);
  counter.rotation.x = -Math.PI / 2;

  function brushedGrain() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 48;
    const paint = canvas.getContext('2d');
    if (!paint) return null;
    const image = paint.createImageData(canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const grain = 198 + 15 * Math.sin(y * 12.71) + 14 * Math.cos(y * 7.13 + x * 0.051);
        const index = (y * canvas.width + x) * 4;
        image.data[index] = image.data[index + 1] = image.data[index + 2] = grain;
        image.data[index + 3] = 255;
      }
    }
    paint.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 2);
    return texture;
  }
  const brushed = brushedGrain();
  const stainless = standard(0xb8b9b6, 0.43, { metalness: 0.71, side: THREE.DoubleSide, roughnessMap: brushed, name: 'Povrch kuchynského drezu' });
  const drainSteel = standard(0xc1c2bd, 0.35, { metalness: 0.72 });
  const levels = [
    [0.448, 0.346, 0.040, 0.917], [0.441, 0.339, 0.039, 0.921],
    [0.420, 0.318, 0.036, 0.920], [0.409, 0.306, 0.033, 0.914],
    [0.393, 0.291, 0.033, 0.896], [0.356, 0.251, 0.041, 0.767],
    [0.334, 0.225, 0.044, 0.747], [0.299, 0.197, 0.042, 0.740],
    [0.083, 0.083, 0.014, 0.736], [0.006, 0.006, 0.002, 0.733],
  ];
  function basinGeometry(profile, cornerSamples) {
    const points = [], indices = [], uv = [];
    const ringSize = cornerSamples * 4;
    for (let level = 0; level < profile.length; level++) {
      const [width, depth, radius, y] = profile[level];
      for (let i = 0; i < ringSize; i++) {
        const [x, z] = roundedContour(width, depth, radius, i, cornerSamples);
        points.push(x, y, z);
        uv.push(i / ringSize, level / profile.length);
        if (level > 0) {
          const a = (level - 1) * ringSize + i;
          const b = (level - 1) * ringSize + (i + 1) % ringSize;
          const c = a + ringSize;
          const d = b + ringSize;
          indices.push(a, c, b, b, c, d);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  const leanLevels = [levels[0], levels[1], levels[3], levels[5], levels[7], levels[9]];
  put(basinGeometry(levels, 7), stainless, sinkX, 0, sinkZ, kitchen, false, basinGeometry(leanLevels, 4));
  cylinder(0.037, 0.036, 0.004, drainSteel, sinkX, 0.740, sinkZ, kitchen, 32, false);
  cylinder(0.031, 0.031, 0.002, gasket, sinkX, 0.743, sinkZ, kitchen, 28, false);
  cylinder(0.026, 0.026, 0.003, drainSteel, sinkX, 0.745, sinkZ, kitchen, 28, false);
  for (let i = 0; i < 9; i++) {
    const angle = i * Math.PI * 2 / 9;
    cylinder(0.00225, 0.00225, 0.001, gasket,
      sinkX + 0.017 * Math.cos(angle), 0.747, sinkZ + 0.017 * Math.sin(angle), kitchen, 8, false);
  }
  cylinder(0.008, 0.008, 0.003, drainSteel, sinkX, 0.748, sinkZ, kitchen, 16, false);
  finishedPanel(0.038, 0.012, 0.006, 0.002, drainSteel, sinkX, 0.878, sinkZ - 0.147, kitchen, false);
  box(0.025, 0.0038, 0.002, gasket, sinkX, 0.878, sinkZ - 0.143, kitchen, false);
  const faucetZ = 0.190;
  cylinder(0.032, 0.032, 0.004, gasket, sinkX, 0.918, faucetZ, kitchen, 28, false);
  cylinder(0.029, 0.031, 0.011, kitchenBrass, sinkX, 0.925, faucetZ);
  cylinder(0.017, 0.022, 0.058, kitchenBrass, sinkX, 0.954, faucetZ);
  branch([[sinkX, 0.977, faucetZ], [sinkX, 1.156, faucetZ], [sinkX, 1.211, 0.225],
    [sinkX, 1.224, 0.284], [sinkX, 1.207, 0.337], [sinkX, 1.177, 0.371]], 0.0112, kitchenBrass);
  const spray = cylinder(0.014, 0.013, 0.039, kitchenBrass, sinkX, 1.169, 0.380, kitchen, 30, false);
  spray.rotation.x = -0.67;
  const sprayRing = cylinder(0.013, 0.013, 0.003, gasket, sinkX, 1.152, 0.394, kitchen, 24, false);
  sprayRing.rotation.x = spray.rotation.x;
  const mixer = cylinder(0.016, 0.016, 0.027, kitchenBrass, sinkX + 0.025, 0.962, faucetZ, kitchen, 24, false);
  mixer.rotation.z = Math.PI / 2;
  finishedPanel(0.010, 0.047, 0.012, 0.0028, kitchenBrass, sinkX + 0.043, 0.991, faucetZ - 0.005, kitchen, false);
  box(0.002, 0.010, 0.006, gasket, sinkX + 0.037, 0.969, faucetZ + 0.013, kitchen, false);

  function socket(x, y, z, alongWest, parent) {
    finishedPanel(alongWest ? 0.010 : 0.084, 0.071, alongWest ? 0.084 : 0.010,
      0.002, porcelain, x, y, z, parent, false);
    const inset = cylinder(0.021, 0.020, 0.003, joint, x + (alongWest ? 0.005 : 0), y,
      z + (alongWest ? 0 : 0.005), parent, 20, false);
    if (alongWest) inset.rotation.z = Math.PI / 2;
    else inset.rotation.x = Math.PI / 2;
    for (const offset of [-0.010, 0.010]) {
      const hole = cylinder(0.0025, 0.0025, 0.0015, gasket, x + (alongWest ? 0.007 : offset), y,
        z + (alongWest ? offset : 0.007), parent, 8, false);
      if (alongWest) hole.rotation.z = inset.rotation.z;
      else hole.rotation.x = inset.rotation.x;
    }
  }
  socket(0.222, 1.123, 2.045, true, westRun);
  socket(2.391, 1.158, 0.037, false, kitchen);

  const glassOlive = standard(0x59472e, 0.34, { metalness: 0.14 });
  cylinder(0.029, 0.029, 0.148, glassOlive, 0.539, 0.99, 2.114);
  cylinder(0.012, 0.012, 0.044, brass, 0.539, 1.085, 2.114);
  cylinder(0.035, 0.034, 0.154, ceramic, 0.625, 0.995, 2.155);
  cylinder(0.025, 0.025, 0.018, cabinet, 0.625, 1.081, 2.155);
  const board = horizontalShape(0.21, 0.29, 0.023, cabinet, 2.368, 0.929, 0.39, kitchen, 0.04);
  board.rotation.z = 0.10;
  finishedPanel(0.064, 0.096, 0.056, 0.008, glassOlive, 2.367, 0.985, 0.329, kitchen, false);
  box(0.042, 0.046, 0.0016, porcelain, 2.367, 0.982, 0.358, kitchen, false);
  cylinder(0.016, 0.017, 0.021, brass, 2.367, 1.041, 0.329, kitchen, 22, false);
  finishedPanel(0.024, 0.012, 0.043, 0.0026, brass, 2.367, 1.057, 0.342, kitchen, false);
  finishedPanel(0.086, 0.017, 0.090, 0.005, fabric, 2.374, 0.949, 0.449, kitchen, false);
  finishedPanel(0.072, 0.011, 0.074, 0.004, fabric, 2.372, 0.963, 0.459, kitchen, false);
  block(0.22 + westOffset[0], depth - (2.28 + westOffset[1]), 0.88 + westOffset[0], depth - (0.72 + westOffset[1]));
  block(0.2, depth - 0.82, 0.845, depth - 0.021);
  block(0.845, depth - 0.732, 1.492, depth - 0.114);
  block(1.49, depth - 0.708, 2.51, depth - 0.11);

  // Jedálenský stôl a stoličky
  defaultHost = room;
  const diningTop = diningWood.clone();
  const dining = new THREE.Group();
  dining.position.set(1.10, 0, 2.99);
  diningSet.add(dining);
  const ovalTop = cylinder(0.448, 0.426, 0.055, diningTop, 0, 0.753, 0, diningChoices.oval, 64);
  ovalTop.scale.z = 1.155;
  cylinder(0.087, 0.167, 0.669, diningWood, 0, 0.364, 0, diningChoices.oval, 44).scale.z = 1.27;
  cylinder(0.155, 0.205, 0.036, metal, 0, 0.021, 0, diningChoices.oval, 48).scale.z = 1.24;
  cylinder(0.437, 0.414, 0.055, diningTop, 0, 0.753, 0, diningChoices.round, 64).scale.z = 0.98;
  cylinder(0.104, 0.203, 0.695, consoleStone, 0, 0.374, 0, diningChoices.round, 48);
  horizontalShape(0.92, 1.04, 0.055, diningTop, 0, 0.753, 0, diningChoices.rounded, 0.23);
  for (const side of [-1, 1]) {
    branch([[0, 0.05, side * 0.296], [0, 0.409, side * 0.208], [0, 0.726, side * 0.168]],
      0.068, diningWood, diningChoices.rounded);
  }

  // Realistic sculpted chair backs. The fabric skin rolls forward near the
  // edges instead of intersecting four rectangular boxes.
  const chairShell = (() => {
    function surface(offset, horizontal = 24, vertical = 18) {
      const geo = new THREE.PlaneGeometry(0.466, 0.353, horizontal, vertical);
      const p = geo.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i);
        const u = x / 0.233, v = y / 0.1765;
        const sideCurl = Math.pow(Math.abs(u), 2.25);
        // Rounded, tensioned textile with a lumbar dip and a rolled top edge.
        const z = 0.020 - 0.058 * sideCurl +
          0.012 * (1 - v * v) * (1 - u * u) +
          0.014 * Math.pow(Math.abs(v), 3.5) + offset;
        const bulge = 0.006 * (1 - u * u) * (1 - v * v);
        p.setXYZ(i, x * (1 - 0.012 * (1 - v * v)), y + bulge, z);
      }
      geo.computeVertexNormals();
      return geo;
    }
    return { front: surface(0), rear: surface(0.027, 18, 12) };
  })();
  const chairUpholsteryPiping = materials.fabric.clone();
  chairUpholsteryPiping.color.set(0xe1cfb7);
  chairUpholsteryPiping.roughness = 0.98;
  function diningChair(x, z, angle) {
    const chair = new THREE.Group();
    chair.name = 'Čalúnená dizajnová stolička · zakrivená škrupina';
    chair.position.set(x, 0, z);
    chair.rotation.y = angle;
    diningSet.add(chair);
    groundContact(chair, 0, 0, 0.64, 0.61, 0.87);
    // Under-seat timber shell and removable, sculpted upholstered seat.
    horizontalShape(0.464, 0.423, 0.044, diningWood, 0, 0.422, -0.006, chair, 0.083);
    softCushion([0.445, 0.094, 0.411], 0.046, diningSeat, 0, 0.477, -0.006,
      chair, 0.004, x * 5 + z);
    // Chair piping is built before the sofa materials initialize.
    const chairSeam = Array.from({ length: 49 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2;
      const cs = Math.cos(a), sn = Math.sin(a);
      return [Math.sign(cs) * Math.abs(cs) ** 0.27 * 0.208,
        0.466 + 0.0015 * Math.sin(a * 4),
        -0.006 + Math.sign(sn) * Math.abs(sn) ** 0.27 * 0.189];
    });
    branch(chairSeam, 0.003, chairUpholsteryPiping, chair, false);

    // Curved shell with thin wooden rear, a soft front and contrasting edging.
    put(chairShell.rear, diningWood, 0, 0.670, 0.174, chair, true);
    const backSurface = put(chairShell.front, diningSeat, 0, 0.670, 0.158, chair, true);
    backSurface.material.side = THREE.DoubleSide;
    const topOutline = [];
    const lowerOutline = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const u = 2 * t - 1;
      const xx = (t - 0.5) * 0.446;
      const curve = 0.020 - 0.058 * Math.pow(Math.abs(u), 2.25);
      topOutline.push([xx, 0.846, 0.159 + curve + 0.008]);
      lowerOutline.push([xx, 0.494, 0.159 + curve + 0.006]);
    }
    branch(topOutline, 0.0036, chairUpholsteryPiping, chair, false);
    branch(lowerOutline, 0.0024, chairUpholsteryPiping, chair, false);
    for (const side of [-1, 1]) {
      branch([[side * 0.221, 0.512, 0.127], [side * 0.228, 0.621, 0.122],
        [side * 0.226, 0.736, 0.126], [side * 0.212, 0.834, 0.133]],
      0.0029, chairUpholsteryPiping, chair, false);
      // Tapered solid-oak legs with visible turned brass floor ferrules.
      const frontX = side * 0.174, backX = side * 0.159;
      branch([[frontX, 0.034, -0.177], [frontX * 0.92, 0.230, -0.157],
        [side * 0.15, 0.443, -0.132]], 0.019, diningWood, chair);
      branch([[backX * 1.12, 0.034, 0.188], [backX, 0.241, 0.173],
        [side * 0.149, 0.583, 0.164]], 0.021, diningWood, chair);
      for (const [y, zz] of [[0.031, -0.177], [0.031, 0.188]]) {
        const xFoot = zz < 0 ? frontX : backX * 1.12;
        cylinder(0.018, 0.015, 0.025, brass, xFoot, y, zz, chair, 14, false);
        cylinder(0.018, 0.018, 0.008, gasket, xFoot, 0.013, zz, chair, 14, false);
      }
      // The side rail is a structural timber stretcher, not floating decoration.
      branch([[side * 0.15, 0.372, -0.143], [side * 0.154, 0.363, 0.154]],
        0.010, diningWood, chair);
    }
    branch([[-0.144, 0.299, -0.145], [0, 0.297, -0.148],
      [0.144, 0.299, -0.145]], 0.010, diningWood, chair);
  }

  diningChair(0.436, 2.95, -Math.PI / 2 + 0.13);
  diningChair(1.80, 2.99, Math.PI / 2 - 0.15);
  diningChair(1.085, 3.53, 0.04);
  cylinder(0.126, 0.099, 0.024, porcelain, 1.19, 0.79, 3.18, diningSet);
  cylinder(0.109, 0.099, 0.011, diningSeat, 1.19, 0.806, 3.18, diningSet);
  for (const x of [1.13, 1.18, 1.22]) ellipsoid(0.028, 0.024, 0.025, fruit, x, 0.825, 3.19 + 0.018 * Math.sin(x * 100), diningSet);
  ellipsoid(0.087, 0.095, 0.085, ceramic, 1.03, 0.865, 2.87, diningSet);
  cylinder(0.029, 0.045, 0.054, ceramic, 1.03, 0.95, 2.87, diningSet, 24);
  const stems = standard(0x63543c, 0.86);
  const eucalyptus = standard(0x6b7957, 0.83);
  for (let i = 0; i < 8; i++) {
    const azimuth = i * 2.3999;
    const dx = Math.cos(azimuth) * (0.07 + (i % 3) * 0.028);
    const dz = Math.sin(azimuth) * (0.07 + (i % 3) * 0.028);
    const endY = 1.16 + (i % 5) * 0.038;
    branch([[1.03, 0.95, 2.87], [1.03 + dx * 0.36, 1.09, 2.87 + dz * 0.4], [1.03 + dx, endY, 2.87 + dz]], 0.0028, stems, diningSet, false);
    for (const t of [0.6, 0.8, 1]) {
      const leaf = ellipsoid(0.032, 0.006, 0.019, eucalyptus, 1.03 + dx * t, 0.95 + (endY - 0.95) * t, 2.87 + dz * t, diningSet, false);
      leaf.rotation.y = azimuth + t;
      leaf.rotation.z = t * 0.6 - 0.21;
    }
  }

  const amber = standard(0xc1905c, 0.36, { emissive: 0xcb8648, emissiveIntensity: 0.11, metalness: 0.36, side: THREE.DoubleSide });
  const ivory = standard(0xf1e2ca, 0.50, { emissive: 0xd2aa80, emissiveIntensity: 0.12, side: THREE.DoubleSide });
  const cane = standard(0xa78152, 0.87);
  function shadeLathe(profile, material, group, y) {
    const mesh = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 48);
    put(mesh, material, 1.10, y, 2.99, group, false);
  }
  shadeLathe([
    [0.024, 0.124], [0.105, 0.114], [0.179, 0.087], [0.233, 0.042],
    [0.265, -0.019], [0.266, -0.026], [0.259, -0.027], [0.228, 0.039],
    [0.175, 0.082], [0.105, 0.109], [0.024, 0.118],
  ], ivory, fixtures.quiet, 2.087);
  ellipsoid(0.071, 0.044, 0.071, led, 1.10, 2.093, 2.99, fixtures.quiet, false);
  shadeLathe([[0.028, 0.142], [0.082, 0.13], [0.174, 0.074], [0.239, -0.01], [0.254, -0.065]], amber, fixtures.atelier, 2.079);
  shadeLathe([[0.00, 0.008], [0.093, 0.008], [0.112, -0.01], [0.11, -0.02], [0.00, -0.02]], ivory, fixtures.atelier, 2.04);
  for (let i = 0; i < 34; i++) {
    const angle = i * Math.PI * 2 / 34;
    branch([[0.072, 2.222], [0.14, 2.177], [0.237, 2.074], [0.249, 2.023], [0.212, 1.973]].map(([r, y]) =>
      [1.10 + Math.cos(angle) * r, y, 2.99 + Math.sin(angle) * r]), 0.004, cane, fixtures.botanical, false);
  }
  for (const [r, y] of [[0.072, 2.222], [0.14, 2.177], [0.237, 2.075], [0.249, 2.022], [0.212, 1.974]]) {
    const ring = put(new THREE.TorusGeometry(r, 0.005, 8, 48), cane, 1.10, y, 2.99, fixtures.botanical, false);
    ring.rotation.x = Math.PI / 2;
  }
  ellipsoid(0.093, 0.076, 0.093, ivory, 1.10, 2.081, 2.99, fixtures.botanical, false);
  for (const group of Object.values(fixtures)) {
    cylinder(0.02, 0.02, 0.078, brass, 1.10, 2.245, 2.99, group, 14, false);
    cylinder(0.004, 0.004, 0.398, metal, 1.10, 2.462, 2.99, group, 10, false);
    cylinder(0.072, 0.072, 0.032, ivory, 1.10, 2.675, 2.99, group, 28, false);
  }
  const mountingTrack = box(0.625, 0.010, 0.082, ivory, 1.94, 2.681, 3.30, ceilingHardware, false);
  mountingTrack.rotation.y = 0.14;
  const diningLamp = new THREE.PointLight(0xffd2a1, 7.2, 4.8, 2);
  diningLamp.position.set(1.10, 1.96, 2.99);
  pendantRig.add(diningLamp);
  diningLamp.name = 'Svietidlo nad stolom';
  diningLamp.userData.fixture = { id: 'lamp-dining', zone: 'kitchen' };
  lamp(diningLamp);

  // Textílie a obývacia časť
  let randomSeed = 0x94cade;
  function random() {
    randomSeed = (Math.imul(1664525, randomSeed) + 1013904223) >>> 0;
    return randomSeed / 4294967296;
  }
  const weave = document.createElement('canvas');
  weave.width = weave.height = 512;
  const weaveCtx = weave.getContext('2d');
  const pixels = weaveCtx.createImageData(512, 512);
  for (let j = 0; j < 512; j++) {
    for (let i = 0; i < 512; i++) {
      const address = (j * 512 + i) * 4;
      const shade = Math.floor(211 + 8 * Math.cos(i * Math.PI / 2) + 9 * Math.sin(j * Math.PI / 2) + random() * 27);
      pixels.data.set([shade, shade, shade, 255], address);
    }
  }
  weaveCtx.putImageData(pixels, 0, 0);
  const weaveTexture = new THREE.CanvasTexture(weave);
  weaveTexture.colorSpace = THREE.SRGBColorSpace;
  weaveTexture.wrapS = weaveTexture.wrapT = THREE.RepeatWrapping;
  weaveTexture.anisotropy = 8;
  const rugMap = weaveTexture.clone();
  rugMap.repeat.set(5, 5);
  rugMap.anisotropy = 12;
  rugMap.needsUpdate = true;
  // Wool fibres need a soft retroreflection (sheen), not the hard plastic
  // specular response of a plain MeshStandardMaterial.
  const rug = new THREE.MeshPhysicalMaterial({
    color: 0xb8ab94, map: rugMap, bumpMap: rugMap, bumpScale: 0.009,
    roughness: 1, metalness: 0, sheen: 0.87, sheenColor: 0xf0e2d0,
    sheenRoughness: 0.84, ior: 1.42, envMapIntensity: 0.32,
  });
  const rugBorder = standard(0x9a8b74, 0.92);
  const rustThread = standard(0x9d6d50, 0.95, { map: rugMap });
  const greenThread = standard(0x867a59, 0.97, { map: rugMap });
  for (const inset of [-1.12, -1.04, 1.04, 1.12]) {
    box(0.025, 0.0015, 2.36, rustThread, 1.65 + inset, 0.0193, 4.993, designObjects.atelier, false);
    box(2.36, 0.0015, 0.025, rustThread, 1.65, 0.0193, 4.993 + inset, designObjects.atelier, false);
  }
  for (const inset of [-1.04, -0.88, -0.72, -0.56, 0.56, 0.72, 0.88, 1.04]) {
    box(2.41, 0.0015, 0.047, greenThread, 1.65, 0.0193, 4.993 + inset, designObjects.botanical, false);
  }
  box(2.53, 0.010, 2.5, rugBorder, 1.65, 0.008, 4.993, coffeeModel, false);
  box(2.49, 0.014, 2.46, rug, 1.65, 0.012, 4.993, coffeeModel, false);
  if (!fabric.map) {
    fabric.map = weaveTexture;
    fabric.needsUpdate = true;
  }

  // Natural linen should scatter a broad warm highlight, not look like plastic.
  fabric.sheen = 0.84;
  fabric.sheenRoughness = 0.86;
  fabric.roughness = 0.99;
  const sofaBase = fabric.clone();
  sofaBase.sheen = 0.79;
  const piping = standard(0x9e8e7d, 0.96, {
    map: weaveTexture, normalMap: materials.fabric.normalMap,
    normalScale: new THREE.Vector2(0.10, 0.10),
  });
  const throwMat = standard(0x77785f, 0.99, { map: weaveTexture, side: THREE.DoubleSide });

  // Broad radii, depressed seat centres and gently uneven edges soften the upholstered forms.
  function softCushion(size, radius, material, x, y, z, group, depression = 0, phase = 0) {
    function makeCushion(segments) {
      const half = size.map(value => value / 2);
      const geometry = new THREE.BoxGeometry(...size, ...segments);
      const position = geometry.attributes.position;
      const point = new THREE.Vector3();
      const core = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i);
        for (let axis = 0; axis < 3; axis++) {
          const h = half[axis];
          point.setComponent(axis, Math.sin(0.5 * Math.PI * point.getComponent(axis) / h) * h);
          core.setComponent(axis, THREE.MathUtils.clamp(point.getComponent(axis), radius - h, h - radius));
        }
        point.sub(core).normalize().multiplyScalar(radius).add(core);
        const u = point.x / half[0];
        const v = point.z / half[2];
        const domain = Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v);
        const pad = point.y / half[1];
        // Sculpt a slightly irregular inflated core with tension creases.
        const seams = Math.pow(Math.abs(v), 3.2) + Math.pow(Math.abs(u), 3.0);
        const wrinkles = 0.0051 * Math.sin(u * 11 + v * 23 + phase) *
          Math.sin(v * 5.2 + phase) * Math.min(1, seams);
        point.y += pad * (0.009 * Math.pow(domain, 0.72) + wrinkles -
          depression * domain * Math.max(0, pad));
        position.setXYZ(i, point.x, point.y, point.z);
      }
      geometry.computeVertexNormals();
      const normals = geometry.attributes.normal;
      const shared = new Map();
      const normal = new THREE.Vector3();
      const keyFor = i => [position.getX(i), position.getY(i), position.getZ(i)]
        .map(value => Math.round(value * 10000)).join('/');
      for (let i = 0; i < position.count; i++) {
        const key = keyFor(i);
        if (!shared.has(key)) shared.set(key, new THREE.Vector3());
        shared.get(key).add(normal.fromBufferAttribute(normals, i));
      }
      for (let i = 0; i < position.count; i++) {
        normal.copy(shared.get(keyFor(i))).normalize();
        normals.setXYZ(i, normal.x, normal.y, normal.z);
      }
      return geometry;
    }
    return put(makeCushion([14, 10, 16]), material, x, y, z, group, true, makeCushion([6, 4, 7]));
  }

  function welt(x, y, z, width, length, group) {
    const path = [];
    for (let segment = 0; segment < 48; segment++) {
      const azimuth = segment * Math.PI / 24;
      const c = Math.cos(azimuth);
      const s = Math.sin(azimuth);
      path.push(new THREE.Vector3(x + Math.sign(c) * Math.abs(c) ** 0.25 * width / 2,
        y + 0.002 * Math.sin(azimuth * 3), z + Math.sign(s) * Math.abs(s) ** 0.25 * length / 2));
    }
    const curve = new THREE.CatmullRomCurve3(path, true);
    put(new THREE.TubeGeometry(curve, 48, 0.0031, 7, true), piping, 0, 0, 0, group, false, false);
  }

  function drapedThrow(front, startZ, group) {
    function throwGeometry(columns, rows) {
      const geom = new THREE.PlaneGeometry(1, 1, columns, rows);
      const pos = geom.attributes.position;
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
        const t = i / columns;
        const u = j / rows;
        const fold = Math.max(0, t - 0.78) / 0.22;
        pos.setXYZ(j * (columns + 1) + i, 0.56 + Math.min(t / 0.78, 1) * (front - 0.56) + fold * 0.012,
          0.515 - fold * 0.20 + 0.010 * Math.sin(u * 28 + t * 7),
          startZ + u * 0.38 + Math.sin(t * 6 + u * 3) * 0.020);
      }
      geom.computeVertexNormals();
      return geom;
    }
    put(throwGeometry(36, 18), throwMat, 0, 0, 0, group, false, throwGeometry(16, 10));
  }

  function buildSofa(model, group) {
    const ordinary = model !== 'lounge';
    const chaise = model === 'sectional';
    const length = ordinary ? 2.35 : 1.99;
    const depth = ordinary ? 1.035 : 1.11;
    const midZ = ordinary ? 4.985 : 5.00;
    const baseX = ordinary ? 0.64 : 0.702;
    groundContact(group, baseX, midZ, depth + 0.58, length + 0.41, 0.92);
    softCushion([depth, 0.27, length], 0.103, sofaBase, baseX, 0.221, midZ, group, 0, 0.4);
    if (chaise) softCushion([1.178, 0.255, 0.757], 0.102, sofaBase, 0.778, 0.221, 5.72, group, 0, 1.6);
    const backLength = ordinary ? 2.31 : 1.52;
    const backZ = ordinary ? midZ : 4.80;
    const back = softCushion([0.272, ordinary ? 0.47 : 0.37, backLength], 0.106, fabric,
      ordinary ? 0.245 : 0.291, 0.50, backZ, group, 0, 0.7);
    back.rotation.z = -0.10;
    const centres = ordinary ? [4.271, 4.988, 5.707] : [4.65, 5.45];
    for (const [index, z] of centres.entries()) {
      const longSeat = chaise && index === centres.length - 1;
      const sizeX = longSeat ? 0.996 : ordinary ? 0.752 : 0.835;
      const centerX = longSeat ? 0.858 : ordinary ? 0.744 : 0.799;
      const sizeZ = ordinary ? 0.703 : 0.756;
      softCushion([sizeX, 0.167, sizeZ], 0.073, fabric, centerX, 0.429, z, group, 0.019, z);
      welt(centerX, 0.416, z, sizeX - 0.006, sizeZ - 0.007, group);
      // Double welt outlines a real removable cushion, rather than a monolithic sofa block.
      welt(centerX, 0.505, z, sizeX - 0.028, sizeZ - 0.033, group);
      // Very fine tension folds close to the front piping on each cushion.
      for (const sign of [-1, 1]) {
        branch([[centerX + sizeX * 0.35, 0.513, z + sign * sizeZ * 0.36],
          [centerX + sizeX * 0.15, 0.515, z + sign * sizeZ * 0.37],
          [centerX - sizeX * 0.03, 0.512, z + sign * sizeZ * 0.38]],
        0.0015, piping, group, false);
      }
      if (ordinary || index === 0) {
        const pillow = softCushion([0.211, ordinary ? 0.376 : 0.325, sizeZ - 0.039], 0.096,
          fabric, 0.405, 0.605, z - 0.012, group, 0.002, z * 1.12);
        pillow.rotation.z = -0.213 + index * 0.024;
        // Discrete upholstery seam along the top of the segmented backrest.
        branch([[0.319, 0.781, z - sizeZ * 0.39],
          [0.329, 0.796, z], [0.313, 0.777, z + sizeZ * 0.39]],
          0.0027, piping, group, false);
      }
    }
    const arm = (z, high) => softCushion([ordinary ? 0.81 : 0.99, high, 0.19], 0.084,
      fabric, ordinary ? 0.625 : 0.676, 0.466, z, group, 0, z);
    arm(ordinary ? 3.908 : 4.091, ordinary ? 0.266 : 0.33);
    if (model === 'linear') arm(6.059, 0.266);
    const pillows = ordinary ? [[4.231, cream, 0.107], [4.649, oat, -0.17], [5.77, cream, 0.22]]
      : [[4.37, cream, 0.18], [4.76, olive, -0.24]];
    for (const [z, cover, rotation] of pillows) {
      const pillow = softCushion([0.156, 0.368, 0.40], 0.073, cover, 0.536, 0.672, z, group, -0.014, z);
      pillow.rotation.set(rotation, -0.05, -0.28);
    }
    // Narrow plinth and seam under the upholstery visually separate the sofa
    // from the floor instead of leaving a featureless oversized volume.
    finishedPanel(0.115, 0.069, length - 0.052, 0.012, furnitureWood,
      ordinary ? 0.635 : 0.70, 0.094, midZ, group, false);
    for (const seamX of [ordinary ? 0.29 : 0.34, ordinary ? 1.04 : 1.10]) {
      branch([[seamX, 0.263, midZ - length * 0.46],
        [seamX, 0.266, midZ], [seamX, 0.263, midZ + length * 0.46]],
        0.0025, piping, group, false);
    }
    for (const z of [midZ - length * 0.39, midZ + length * 0.39]) {
      for (const x of [0.34, 0.914]) cylinder(0.026, 0.023, 0.054, metal, x, 0.053, z, group, 16, false);
    }
    drapedThrow(chaise ? 1.351 : ordinary ? 1.123 : 1.202, ordinary ? 5.47 : 5.28, group);
  }
  for (const [model, group] of Object.entries(sofaChoices)) buildSofa(model, group);

  groundContact(coffeeModel, 2.04, 4.99, 1.11, 1.26, 0.87);
  const espresso = standard(0x6a4f3b, 0.38);
  const travertine = materials.limestone.clone();
  travertine.roughness = 0.56;
  const coffeeStoneTop = new THREE.MeshPhysicalMaterial();
  const coffeeMarbleTop = new THREE.MeshPhysicalMaterial();
  const coffeeWoodTop = furnitureWood.clone();
  cylinder(0.41, 0.385, 0.073, coffeeStoneTop, 2.046, 0.416, 4.664, nestingTops.quiet).scale.z = 1.22;
  cylinder(0.41, 0.385, 0.073, coffeeMarbleTop, 2.046, 0.416, 4.664, nestingTops.atelier).scale.z = 1.22;
  horizontalShape(0.80, 0.965, 0.074, coffeeStoneTop, 2.046, 0.416, 4.664, nestingTops.botanical, 0.13).rotation.z = -0.07;
  cylinder(0.186, 0.224, 0.36, travertine, 2.046, 0.198, 4.664, coffeeChoices.nesting).scale.z = 1.22;
  cylinder(0.341, 0.323, 0.055, coffeeWoodTop, 1.924, 0.321, 5.412, secondaryTable).scale.z = 0.91;
  cylinder(0.143, 0.153, 0.298, espresso, 1.924, 0.163, 5.412, secondaryTable).scale.z = 0.91;

  box(0.226, 0.026, 0.155, olive, 1.996, 0.466, 4.64, coffeeModel).rotation.y = -0.13;
  box(0.207, 0.015, 0.148, ceramic, 1.998, 0.482, 4.642, coffeeModel).rotation.y = -0.16;
  box(0.185, 0.015, 0.133, espresso, 2.007, 0.494, 4.637, coffeeModel).rotation.y = 0.12;
  cylinder(0.049, 0.041, 0.067, rust, 2.092, 0.485, 4.957, coffeeModel);
  cylinder(0.039, 0.039, 0.004, espresso, 2.092, 0.519, 4.957, coffeeModel);
  const handle = put(new THREE.TorusGeometry(0.021, 0.005, 8, 22), rust, 2.147, 0.487, 4.957, coffeeModel);
  handle.rotation.y = 0.1;
  const plate = put(new THREE.LatheGeometry([
    new THREE.Vector2(0, 0), new THREE.Vector2(0.058, 0), new THREE.Vector2(0.10, 0.018),
    new THREE.Vector2(0.116, 0.04), new THREE.Vector2(0.110, 0.044), new THREE.Vector2(0.094, 0.022),
    new THREE.Vector2(0.053, 0.009), new THREE.Vector2(0, 0.009),
  ], 40), metal, 1.92, 0.35, 5.42, secondaryTable);
  plate.scale.z = 0.9;

  const ovalCoffee = cylinder(0.392, 0.371, 0.062, coffeeWoodTop, 2.016, 0.421, 4.82, coffeeChoices.oval, 64);
  ovalCoffee.scale.z = 1.235;
  for (const side of [-1, 1]) {
    const x = 2.016 + side * 0.097;
    branch([[x, 0.03, 4.82 + side * 0.254], [x, 0.22, 4.82 + side * 0.17], [x, 0.397, 4.82 + side * 0.12]],
      0.054, furnitureWood, coffeeChoices.oval);
  }
  horizontalShape(0.748, 0.852, 0.093, coffeeStoneTop, 2.016, 0.405, 4.824, coffeeChoices.stone, 0.14);
  horizontalShape(0.358, 0.487, 0.358, travertine, 2.016, 0.177, 4.824, coffeeChoices.stone, 0.093);

  const curtains = new THREE.MeshPhysicalMaterial({
    color: 0xcfbaa2,
    map: materials.fabric.map,
    normalMap: materials.fabric.normalMap,
    normalScale: new THREE.Vector2(0.27, 0.27),
    roughnessMap: materials.fabric.roughnessMap,
    roughness: 0.99, sheen: 0.77, sheenColor: 0xe9dac6,
    sheenRoughness: 0.86, side: THREE.DoubleSide,
  });
  function curtain(x, width, z, height, phases) {
    function curtainGeometry(columns, rows) {
      const geom = new THREE.PlaneGeometry(1, 1, columns, rows);
      const p = geom.getAttribute('position');
      for (let j = 0; j <= rows; j++) {
        for (let i = 0; i <= columns; i++) {
          const t = i / columns;
          const v = j / rows;
          p.setXYZ(
            j * (columns + 1) + i,
            x + t * width + Math.sin(v * 4 + phases) * 0.025 * v,
            2.52 - v * height + 0.013 * Math.sin(t * 30) * v ** 6,
            // Broad gravity-driven pleats, not narrow computer-generated stripes.
            z + (0.045 + 0.038 * v) * Math.sin(t * Math.PI * 6.2 + phases + v * 0.45)
              + 0.004 * Math.sin(t * 94 + phases) * (0.25 + 0.75 * v),
          );
        }
      }
      geom.computeVertexNormals();
      return geom;
    }
    put(curtainGeometry(48, 20), curtains, 0, 0, 0, wallDecor, false, curtainGeometry(20, 7));
    // Weighted sewn hem follows the lower edge of the drape.
    const hem = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      hem.push([x + t * width + Math.sin(4 + phases) * 0.025,
        0.058, z + 0.083 * Math.sin(t * Math.PI * 6.2 + phases + 0.45)]);
    }
    branch(hem, 0.0065, curtains, wallDecor, false);
  }
  curtain(0.654, 0.465, 0.145, 2.473, 0);
  curtain(3.074, 0.465, 0.145, 2.473, 1.6);
  const rail = cylinder(0.011, 0.011, 2.94, brass, 2.106, 2.547, 0.145, wallDecor, 14, false);
  rail.rotation.z = Math.PI / 2;

  // Umelecké predmety a úložný priestor
  function artTexture(design, variant) {
    const print = document.createElement('canvas');
    print.width = 768;
    print.height = 960;
    const ctx = print.getContext('2d');
    ctx.scale(1.6, 1.6);
    ctx.fillStyle = design === 'atelier' ? '#d8c2a9' : '#e7decd';
    ctx.fillRect(0, 0, 480, 600);
    if (design === 'botanical') {
      ctx.strokeStyle = '#525f43';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(236, 522);
      ctx.bezierCurveTo(145, 418, 285, 257, 232, 118);
      ctx.stroke();
      for (let leaf = 0; leaf < 9; leaf++) {
        const sign = leaf % 2 === 0 ? 1 : -1;
        ctx.fillStyle = ['#788363', '#4c6652', '#8a906d'][leaf % 3];
        ctx.beginPath();
        ctx.ellipse(248 + sign * (57 - leaf * 3) + variant * 22, 414 - leaf * 29,
          25 + leaf * 2.8, 50 - leaf * 2.8, sign * 0.86, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const colors = design === 'quiet'
        ? ['#9c8b70', '#cab99c', '#b2a48a', '#d1bc9e']
        : ['#683b33', '#a75436', '#c09657', '#2e392d'];
      const shapes = variant
        ? [[240, 272, 147, 161, 0.4], [275, 414, 120, 72, 0.13], [153, 201, 71, 135, 0.24]]
        : [[199, 307, 124, 180, -0.45], [302, 349, 100, 146, 0.58], [267, 214, 138, 78, -0.42], [179, 373, 55, 96, 0.42]];
      shapes.forEach(([x, y, width, height, angle], i) => {
        ctx.beginPath();
        ctx.ellipse(x, y, width, height, angle, 0, Math.PI * 2);
        ctx.fillStyle = colors[i];
        ctx.fill();
      });
      ctx.strokeStyle = '#eee0c5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(116, 410);
      ctx.bezierCurveTo(285, 100, 288, 150, 367, 396);
      ctx.stroke();
    }
    for (let i = 0; i < 12000; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(32,18,4,.04)' : 'rgba(255,250,229,.10)';
      ctx.fillRect(random() * 480, random() * 600, 1 + random() * 2, 1 + random() * 2);
    }
    const map = new THREE.CanvasTexture(print);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  function printArt(x, y, z, width, height, variant, zone = 'living') {
    box(0.046, height + 0.045, width + 0.045, zone === 'kitchen' ? kitchenFrame : frame, x - 0.019, y, z, wallDecor);
    box(0.008, height + 0.013, width + 0.013, ceramic, x + 0.008, y, z, wallDecor, false);
    const maps = Object.fromEntries(Object.keys(designObjects).map(design => [design, artTexture(design, variant)]));
    const material = standard(0xffffff, 0.89, { map: maps.quiet });
    const mesh = put(new THREE.PlaneGeometry(width, height), material, x + 0.013, y, z, wallDecor, false);
    mesh.rotation.y = Math.PI / 2;
    artMaterials.push({ material, maps, zone });
  }
  printArt(0.034, 1.53, 0.82, 0.71, 0.86, false);
  printArt(0.034, 1.47, 1.63, 0.52, 0.66, true);
  printArt(0.034, 1.58, 2.11, 0.34, 0.44, true, 'kitchen');

  // Dubové obloženie, vápencová lavička a otvorená čierna nika.
  const recess = standard(0x1d1b17, 0.83);
  const join = standard(0x574334, 0.66);
  box(0.037, 2.43, 1.699, join, 4.468, 1.338, 2.361, mediaWall);
  for (const [before, after] of [[1.519, 1.607], [1.922, 2.207], [2.213, 2.530], [2.536, 2.854], [2.860, 3.198]]) {
    box(0.047, 2.432, after - before, panelWood, 4.448, 1.338, (before + after) / 2, mediaWall);
  }
  box(0.046, 0.488, 0.306, panelWood, 4.446, 2.311, 1.765, mediaWall);
  box(0.046, 0.401, 0.306, panelWood, 4.446, 0.329, 1.765, mediaWall);
  box(0.236, 0.322, 1.681, recess, 4.325, 0.239, 2.361);
  box(0.372, 0.058, 1.694, consoleStone, 4.272, 0.445, 2.361);
  box(0.352, 0.039, 1.687, consoleStone, 4.281, 0.122, 2.361);
  for (const z of [1.815, 2.361, 2.907]) {
    box(0.025, 0.251, 0.531, panelWood, 4.105, 0.281, z);
    box(0.004, 0.014, 0.102, recess, 4.090, 0.381, z, room, false);
  }
  box(0.019, 1.548, 0.290, recess, 4.431, 1.282, 1.763, mediaWall);
  for (const z of [1.617, 1.910]) box(0.194, 1.548, 0.019, recess, 4.336, 1.282, z, mediaWall);
  for (const y of [0.516, 1.253, 2.043]) box(0.193, 0.025, 0.309, recess, 4.337, y, 1.764, mediaWall);
  box(0.013, 0.007, 0.272, led, 4.289, 2.026, 1.763, mediaWall, false);
  box(0.013, 0.006, 0.270, led, 4.288, 1.235, 1.764, mediaWall, false);
  cylinder(0.041, 0.056, 0.145, ceramic, 4.33, 0.602, 1.760, mediaWall);
  cylinder(0.036, 0.036, 0.008, recess, 4.33, 0.677, 1.760, mediaWall, 26, false);
  ellipsoid(0.038, 0.058, 0.048, cream, 4.35, 1.322, 1.739, mediaWall);
  ellipsoid(0.032, 0.04, 0.057, ceramic, 4.32, 1.303, 1.824, mediaWall);
  box(0.034, 0.262, 0.362, metal, 4.421, 1.383, 2.538, mediaWall);
  box(0.029, 0.608, 1.084, metal, 4.397, 1.385, 2.538, mediaWall);
  box(0.008, 0.587, 1.062, screen, 4.378, 1.389, 2.538, mediaWall);
  box(0.004, 0.006, 0.009, led, 4.373, 1.088, 2.589, mediaWall, false);
  box(0.073, 0.044, 0.617, metal, 4.267, 0.498, 2.538, room, false);
  block(4.08, 1.52, 4.49, 3.22);

  const terracotta = standard(0x82644a, 0.78);
  const soil = standard(0x332a20, 0.94);
  const foliage = standard(0xffffff, 0.79, { vertexColors: true });
  const leafColors = [0x475139, 0x687658, 0x3c543d].map(hex => new THREE.Color(hex));
  function pottedTree(x, z, scale) {
    const plant = new THREE.Group();
    plant.position.set(x, 0, z);
    plant.scale.setScalar(scale);
    room.add(plant);
    const potProfile = [[0, 0], [0.116, 0], [0.176, 0.12], [0.177, 0.29], [0.165, 0.30], [0.155, 0.278], [0.151, 0.22], [0, 0.22]];
    put(new THREE.LatheGeometry(potProfile.map(([r, h]) => new THREE.Vector2(r, h)), 44), terracotta, 0, 0.009, 0, plant);
    cylinder(0.151, 0.151, 0.016, soil, 0, 0.267, 0, plant, 28, false);
    branch([[0, 0.27, 0], [-0.035, 0.55, 0.013], [0.012, 0.83, 0.014], [-0.02, 1.17, 0.028], [0.015, 1.43, 0.056]], 0.014, stems, plant);
    for (let i = 0; i < 18; i++) {
      const angle = i * 2.3999;
      const radius = 0.14 + (i % 4) * 0.051;
      const y = 0.70 + i * 0.042;
      const x = Math.sin(angle) * radius;
      const z = Math.cos(angle) * radius;
      branch([[0, y - 0.062, 0.012], [x * 0.48, y - 0.003, z * 0.48], [x, y + 0.066, z]], 0.005, stems, plant, false);
      const leaf = ellipsoid(0.064 + (i % 4) * 0.012, 0.018, 0.041, foliage, x, y + 0.1, z, plant, false);
      leaf.rotation.set((i % 4) * 0.14, angle + 0.24, i % 3 * 0.3 - 0.35);
      leaf.userData.tint = leafColors[i % leafColors.length];
      const leafTip = ellipsoid(0.043, 0.014, 0.027, foliage, x * 1.32, y + 0.12, z * 1.23, plant, false);
      leafTip.rotation.set(0.18, angle + 0.54, 0.32);
      leafTip.userData.tint = leafColors[(i + 1) % leafColors.length];
    }
    block(x - 0.16 * scale, z - 0.16 * scale, x + 0.16 * scale, z + 0.16 * scale);
  }
  pottedTree(2.78, 0.29, 0.91);
  pottedTree(3.934, 1.51, 0.85);

  const shade = standard(0xe4c9a3, 0.6, { side: THREE.DoubleSide, emissive: 0x8c5638, emissiveIntensity: 0.21 });
  cylinder(0.123, 0.13, 0.024, metal, 3.10, 0.024, 1.20);
  cylinder(0.013, 0.017, 1.255, brass, 3.10, 0.65, 1.20);
  const shadeShape = [[0.123, 0.014], [0.162, -0.203], [0.154, -0.207], [0.117, 0.014]];
  put(new THREE.LatheGeometry(shadeShape.map(([r, h]) => new THREE.Vector2(r, h)), 44), shade, 3.10, 1.463, 1.20, room, false);
  ellipsoid(0.042, 0.068, 0.042, led, 3.10, 1.35, 1.20, room, false);
  const sofaLight = new THREE.PointLight(0xffc386, 5.1, 3.0, 2);
  sofaLight.position.set(3.10, 1.22, 1.20);
  room.add(sofaLight);
  sofaLight.name = 'Lampa pri sedačke';
  sofaLight.userData.fixture = { id: 'lamp-sofa', zone: 'living' };
  lamp(sofaLight);
  block(2.97, 1.07, 3.23, 1.33);

  for (const [x, z] of [[2.63, 2.81], [2.91, 4.22]]) {
    cylinder(0.071, 0.075, 0.025, ceramic, x, 2.682, z, room, 28, false);
    cylinder(0.063, 0.063, 0.018, metal, x, 2.668, z, room, 28, false);
    cylinder(0.037, 0.037, 0.007, led, x, 2.655, z, room, 28, false);
  }
  const variants = {
    quiet: {
      cabinet: 'oak', furniture: 'oak', surface: 'limestone',
      layout: { sofa: 'wall', dining: 'alcove', coffee: 'center' },
      models: { sofa: 'sectional', dining: 'oval', coffee: 'nesting' },
      colors: {
        // Greige, layered oak and warm stone — rich midtones instead of the
        // almost-white furniture seen in the old 3D screenshot.
        fabric: 0xd3c2b1, sofaBase: 0xb9a894, piping: 0x9a8b79, cream: 0xe8d6c1,
        rust: 0xb27961, olive: 0x808671, oat: 0xb49a7c, rug: 0xbea88c, rugBorder: 0x8f7d69,
        curtains: 0xcbbaa6, frame: 0x866e57, terracotta: 0xa98773,
        brass: 0xaa9b83, throwMat: 0xaa9b82, shade: 0xe8d6bd,
      },
    },
    atelier: {
      cabinet: 'walnut', furniture: 'walnut', surface: 'marble',
      layout: { sofa: 'window', dining: 'across', coffee: 'offset' },
      models: { sofa: 'linear', dining: 'rounded', coffee: 'stone' },
      colors: {
        fabric: 0xf0e3ca, sofaBase: 0xe6d5b9, piping: 0xd6c2a1, cream: 0xf0dcbc,
        rust: 0xad5938, olive: 0x846a48, oat: 0x9e6848, rug: 0xbb997a, rugBorder: 0x795442,
        curtains: 0xcaad83, frame: 0x4c3121, terracotta: 0x865944,
        brass: 0xb5915b, throwMat: 0x8d5841, shade: 0xd3aa78,
      },
    },
    botanical: {
      cabinet: 'paint', furniture: 'oak', surface: 'limestone',
      layout: { sofa: 'open', dining: 'social', coffee: 'compact' },
      models: { sofa: 'lounge', dining: 'round', coffee: 'oval' },
      colors: {
        fabric: 0xd8d5b8, sofaBase: 0xcdc7a7, piping: 0xc0bb9b, cream: 0xe9dfc0,
        rust: 0xbd9171, olive: 0x697f56, oat: 0x9d9b77, rug: 0xc8ac80, rugBorder: 0xa58b60,
        curtains: 0xc6c5a6, frame: 0x88795d, terracotta: 0x8e7754,
        brass: 0x847251, throwMat: 0x6f7a54, shade: 0xd4c59e,
      },
    },
  };
  const tinted = {
    cream, rust, olive, oat, rug, rugBorder,
    curtains, frame, terracotta, brass, throwMat, shade,
  };
  const paleWood = materials.oakVeneer ?? materials.walnut;
  const finishFrom = {
    oak: paleWood,
    walnut: materials.walnut,
    limestone: materials.limestone,
    marble: materials.marble ?? materials.limestone,
  };

  const upholsteryOptions = {
    ivory: { fabric: 0xd9cab9, sofaBase: 0xbfae9c, piping: 0xa79888 },
    taupe: { fabric: 0xb9aa9b, sofaBase: 0xaa9a8a, piping: 0x9c8c7e },
    olive: { fabric: 0x959b83, sofaBase: 0x808972, piping: 0x717d64 },
    charcoal: { fabric: 0x656663, sofaBase: 0x555753, piping: 0x74736d },
  };
  const wallOptions = {
    oak: { source: paleWood, tint: 0xffefdb },
    smoked: { source: paleWood, tint: 0x927b63 },
    walnut: { source: materials.walnut, tint: 0xffffff },
    olive: { source: null, tint: 0x858d73, roughness: 0.56 },
  };
  const tabletopOptions = {
    oak: { source: paleWood, tint: 0xffffff },
    walnut: { source: materials.walnut, tint: 0xffffff },
    limestone: { source: materials.limestone, tint: 0xf1e5d2, roughness: 0.59 },
    burgundy: { source: materials.marble, tint: 0xf6eddf },
    navy: { source: materials.navyMarble ?? materials.marble, tint: 0xf2efea },
  };

  function applyFinish(target, source, color) {
    const mapsChanged = ['map', 'normalMap', 'roughnessMap'].some(key =>
      target[key]?.channel !== source?.[key]?.channel);
    target.map = source?.map ?? null;
    target.normalMap = source?.normalMap ?? null;
    target.roughnessMap = source?.roughnessMap ?? null;
    target.roughness = source?.roughness ?? 0.76;
    if (source?.normalScale) target.normalScale.copy(source.normalScale);
    target.color.set(color);
    if (mapsChanged) target.needsUpdate = true;
  }

  const glazedTile = new Map();
  const tileColors = {
    'ivory-tile': { glaze: [230, 217, 193], grout: [154, 143, 126] },
    'sage-tile': { glaze: [129, 146, 118], grout: [100, 110, 90] },
    'charcoal-tile': { glaze: [71, 74, 73], grout: [53, 55, 53] },
  };

  function kitchenTiles(name) {
    if (glazedTile.has(name)) return glazedTile.get(name);
    const { glaze, grout } = tileColors[name];
    const size = 512;
    function bitmap() {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      return { canvas, ctx, data: ctx.createImageData(size, size) };
    }
    const albedo = bitmap();
    const height = bitmap();
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x % 64;
        const v = y % 128;
        const edge = Math.min(u, 63 - u, v, 127 - v);
        const shoulder = THREE.MathUtils.smoothstep(edge, 1.0, 5.0);
        const tile = Math.floor(x / 64) + Math.floor(y / 128) * 8;
        const grain = Math.sin(x * 1.73 + y * 2.28) * 0.8 + Math.sin(x * 0.39 - y * 0.74) * 1.8;
        const glazeShift = Math.sin(tile * 2.3999) * 9 + Math.sin(tile * 1.87) * 8;
        const waviness = Math.cos(u * 0.20 + v * 0.27) * 2.4 + Math.sin(u * 0.69 - v * 0.22) * 1.9;
        const address = (y * size + x) * 4;
        for (let channel = 0; channel < 3; channel++) {
          albedo.data.data[address + channel] = THREE.MathUtils.lerp(grout[channel],
            glaze[channel] + glazeShift + waviness + grain, shoulder);
          height.data.data[address + channel] = 48 + shoulder * (173 + waviness * 2);
        }
        albedo.data.data[address + 3] = height.data.data[address + 3] = 255;
      }
    }
    function texture({ canvas, ctx, data }, color = false) {
      ctx.putImageData(data, 0, 0);
      const map = new THREE.CanvasTexture(canvas);
      if (color) map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.channel = 1;
      map.anisotropy = 8;
      return map;
    }
    const result = { map: texture(albedo, true), bumpMap: texture(height) };
    glazedTile.set(name, result);
    return result;
  }

  const fronts = {
    oak: { source: paleWood, color: 0xdcc4a9, roughness: 0.73 },
    walnut: { source: materials.walnut, color: 0xf4e3ca, roughness: 0.57 },
    ivory: { color: 0xe7ddca, roughness: 0.61 },
    sage: { color: 0x899278, roughness: 0.74 },
  };
  const counterFinishes = {
    limestone: { source: materials.limestone, color: 0xe6dbc3, roughness: 0.47 },
    quartz: { source: materials.sandMarble ?? materials.limestone, color: 0xfffaf3, roughness: 0.29 },
    graphite: { source: materials.balconyStone ?? materials.limestone, color: 0x5e6160, roughness: 0.45 },
    walnut: { source: materials.walnut, color: 0xe9d5b7, roughness: 0.54 },
  };
  const handles = {
    brass: { color: 0xb69865, metalness: 0.74, roughness: 0.35 },
    nickel: { color: 0xc0c2ba, metalness: 0.77, roughness: 0.37 },
    black: { color: 0x2a2a27, metalness: 0.23, roughness: 0.54 },
  };
  const appliances = {
    black: { frame: 0x2c2b28, dial: 0x433e36, metalness: 0.48, hob: 0x191915, marks: 0xa29c8d },
    steel: { frame: 0xbdbcb2, dial: 0xa0a09a, metalness: 0.73, hob: 0x202423, marks: 0xb5b9b5 },
    ivory: { frame: 0xe9dfcd, dial: 0xc3ae80, metalness: 0.24, hob: 0xdedbd0, marks: 0x575953 },
  };
  const sinks = {
    steel: { color: 0xb8b9b6, metalness: 0.71, roughness: 0.43, grain: brushed },
    graphite: { color: 0x454747, metalness: 0.06, roughness: 0.59, source: materials.limestone },
    sand: { color: 0xd8c7ad, metalness: 0.02, roughness: 0.66, source: materials.sandMarble ?? materials.limestone },
  };

  // Entirely revised kitchen palette: satin-painted doors, pale quartz worktop
  // and glazed zellige tiles. All three designs are distinct from the former
  // dark-stained wooden kitchen; user detail overrides remain available.
  const kitchenRefresh = {
    quiet: { front: 'sage', counter: 'quartz', splash: 'ivory-tile',
      hardware: 'nickel', faucet: 'nickel', appliance: 'steel', sink: 'steel' },
    atelier: { front: 'ivory', counter: 'limestone', splash: 'sage-tile',
      hardware: 'black', faucet: 'black', appliance: 'steel', sink: 'graphite' },
    botanical: { front: 'oak', counter: 'quartz', splash: 'ivory-tile',
      hardware: 'nickel', faucet: 'nickel', appliance: 'steel', sink: 'steel' },
  };
  let kitchenSelection;
  function applyDetails(values = {}, kitchenDesign = activeDesign.kitchen) {
    const design = Object.hasOwn(variants, kitchenDesign) ? kitchenDesign : activeDesign.kitchen;
    const variant = variants[design];
    const base = kitchenRefresh[design];
    const selected = {
      design,
      front: Object.hasOwn(fronts, values?.kitchenFronts) ? values.kitchenFronts : base.front,
      counter: Object.hasOwn(counterFinishes, values?.kitchenWorktop) ? values.kitchenWorktop : base.counter,
      splash: values?.kitchenBacksplash === 'matching' || Object.hasOwn(tileColors, values?.kitchenBacksplash)
        ? values.kitchenBacksplash : base.splash,
      hardware: Object.hasOwn(handles, values?.kitchenHandles) ? values.kitchenHandles : base.hardware,
      appliance: Object.hasOwn(appliances, values?.kitchenAppliances) ? values.kitchenAppliances : base.appliance,
      faucet: Object.hasOwn(handles, values?.kitchenFaucet) ? values.kitchenFaucet : base.faucet,
      sink: Object.hasOwn(sinks, values?.kitchenSink) ? values.kitchenSink : base.sink,
    };
    const designChanged = kitchenSelection?.design !== design;
    const changed = key => designChanged || kitchenSelection[key] !== selected[key];
    const fast = [];
    if (changed('front')) {
      const front = fronts[selected.front]
        ?? { source: finishFrom[variant.cabinet],
          color: variant.cabinet === 'paint' ? 0x8b9276 :
            variant.cabinet === 'oak' ? 0xe8d4bb : 0xffffff };
      applyFinish(cabinetFront, front.source, front.color);
      if (front.roughness !== undefined) cabinetFront.roughness = front.roughness;
      fast.push(cabinetFront);
    }

    const counterChanged = changed('counter');
    if (counterChanged || changed('splash')) {
      const baseCounter = {
        source: finishFrom[variant.surface],
        color: design === 'atelier' ? 0xe4c9a3 : 0xe3d8bf,
        roughness: design === 'atelier' ? 0.35 : 0.49,
      };
      const counter = counterFinishes[selected.counter] ?? baseCounter;
      if (counterChanged) {
        applyFinish(worktop, counter.source, counter.color);
        worktop.roughness = counter.roughness;
        fast.push(worktop);
      }
      if (changed('splash') || selected.splash === 'matching') {
        const splashStone = selected.splash === 'matching' ? counter : baseCounter;
        const tile = Object.hasOwn(tileColors, selected.splash) ? kitchenTiles(selected.splash) : null;
        const changedBump = Boolean(backsplash.bumpMap) !== Boolean(tile);
        applyFinish(backsplash, tile ?? splashStone.source, tile ? 0xffffff : splashStone.color);
        backsplash.bumpMap = tile?.bumpMap ?? null;
        backsplash.bumpScale = tile ? 0.017 : 1;
        backsplash.roughness = tile ? 0.37 : splashStone.roughness;
        if (changedBump) backsplash.needsUpdate = true;
        fast.push(backsplash);
      }
    }
    const hardwareChanged = changed('hardware');
    if (hardwareChanged) {
      const hardware = handles[selected.hardware] ?? { ...handles.brass, color: variant.colors.brass };
      cabinetHandle.color.set(hardware.color);
      cabinetHandle.metalness = hardware.metalness;
      cabinetHandle.roughness = hardware.roughness;
      fast.push(cabinetHandle);
    }
    if (changed('faucet')) {
      const faucet = handles[selected.faucet] ?? { ...handles.brass, color: variant.colors.brass };
      kitchenBrass.color.set(faucet.color);
      kitchenBrass.metalness = faucet.metalness;
      kitchenBrass.roughness = faucet.roughness;
      fast.push(kitchenBrass);
    }
    if (changed('sink')) {
      const sink = sinks[selected.sink];
      const oldGrain = stainless.roughnessMap;
      applyFinish(stainless, sink.source, sink.color);
      stainless.roughnessMap = sink.grain ?? sink.source?.roughnessMap ?? null;
      if (Boolean(oldGrain) !== Boolean(stainless.roughnessMap)) stainless.needsUpdate = true;
      stainless.metalness = sink.metalness;
      stainless.roughness = sink.roughness;
      fast.push(stainless);
    }
    const applianceChanged = kitchenSelection?.appliance !== selected.appliance;
    if (applianceChanged) {
      const appliance = appliances[selected.appliance];
      ovenFrame.color.set(appliance.frame);
      ovenFrame.metalness = appliance.metalness;
      ovenDial.color.set(appliance.dial);
      ovenDial.metalness = appliance.metalness;
      hobGlass.color.set(appliance.hob);
      burnerMarks.color.set(appliance.marks);
    }

    const updated = fast.length > 0 || applianceChanged;
    if (updated) kitchenSelection = selected;
    refreshFastMaterials(fast);
    return updated;
  }

  const furniture = {
    sofa: {
      label: 'Sedačka', model: sofaModel, origin: [0.65, 4.99], scale: [0.84, 0.87],
      choices: sofaChoices, slots: 2,
      models: {
        sectional: { label: 'Mäkká rohová sedačka', bounds: [[0.086, 3.77, 1.19, 6.20], [1.16, 5.33, 1.39, 6.17]], dimensions: [2.04, 1.07, 0.90] },
        linear: { label: 'Rovná trojmiestna', bounds: [[0.086, 3.77, 1.171, 6.20]], dimensions: [2.04, 0.89, 0.90] },
        lounge: { label: 'Oblá leňoška', bounds: [[0.135, 3.997, 1.259, 6.004]], dimensions: [1.74, 0.93, 0.90] },
        real: { label: 'Skutočný GLB model čalúnenej sedačky', bounds: [[0.115, 3.86, 1.195, 6.10]], dimensions: [2.05, 0.92, 0.88] },
      },
      options: { wall: 'Pri stene', window: 'Pri okne', open: 'Voľne v priestore' },
      layouts: {
        wall: [0.63, 1.30, 0],
        window: [1.47, 0.70, -Math.PI / 2],
        open: [1.50, 1.974, Math.PI / 2],
      },
    },
    dining: {
      label: 'Jedálenský stôl', model: diningSet, origin: [1.10, 2.99], scale: [0.80, 0.82],
      choices: diningChoices, slots: 4,
      chairs: [[0.2, 2.714, 0.672, 3.186], [1.56, 2.75, 2.04, 3.23], [0.855, 3.302, 1.315, 3.758]],
      models: {
        oval: { label: 'Oválny s centrálnou nohou', bounds: [[0.652, 2.471, 1.548, 3.509]], dimensions: [0.72, 0.85, 0.78] },
        round: { label: 'Okrúhly s kamenným podstavcom', bounds: [[0.663, 2.561, 1.537, 3.419]], dimensions: [0.70, 0.70, 0.78] },
        rounded: { label: 'Obdĺžnik so zaoblenými rohmi', bounds: [[0.637, 2.467, 1.564, 3.514]], dimensions: [0.74, 0.85, 0.78] },
        real: { label: 'Skutočný GLB dubový stôl', bounds: [[0.632, 2.45, 1.566, 3.53]], dimensions: [0.92, 1.08, 0.76] },
      },
      options: { alcove: 'Pri stene', across: 'Otočený o 90°', social: 'Posunutý do priestoru' },
      layouts: {
        alcove: [1.80, 3.27, 0],
        across: [2.04, 3.34, Math.PI / 2],
        social: [2.08, 3.29, Math.PI],
      },
    },
    coffee: {
      label: 'Konferenčné stolíky', model: coffeeModel, origin: [2.05, 4.99], scale: [0.81, 0.79],
      choices: coffeeChoices, slots: 2,
      models: {
        nesting: { label: 'Dvojica zasúvacích stolíkov', bounds: [[1.634, 4.16, 2.456, 5.17], [1.576, 5.101, 2.271, 5.723]], dimensions: [0.71, 1.23, 0.45] },
        oval: { label: 'Oválny drevený stolík', bounds: [[1.622, 4.333, 2.410, 5.307]], dimensions: [0.64, 0.77, 0.45] },
        stone: { label: 'Vápencový stolík', bounds: [[1.639, 4.396, 2.393, 5.252]], dimensions: [0.61, 0.68, 0.45] },
        real: { label: 'Skutočný GLB konferenčný stolík', bounds: [[1.64, 4.56, 2.39, 5.43]], dimensions: [0.74, 0.87, 0.43] },
      },
      options: { center: 'V strede zóny', offset: 'Ďalej od sedačky', compact: 'Bližšie k sebe' },
      layouts: {
        wall: [1.84, 1.49, 0],
        window: [1.49, 1.78, -Math.PI / 2],
        open: [1.49, 0.90, Math.PI / 2],
      },
    },
  };
  const current = { ...variants.quiet.layout };
  const currentModels = { ...variants.quiet.models };

  function transformBounds(bounds, origin, [x, z, angle], result, [scaleX, scaleZ] = [1, 1]) {
    const [x0, z0, x1, z1] = bounds;
    const c = Math.cos(angle), s = Math.sin(angle);
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const cornerX of [(x0 - origin[0]) * scaleX, (x1 - origin[0]) * scaleX]) {
      for (const cornerZ of [(z0 - origin[1]) * scaleZ, (z1 - origin[1]) * scaleZ]) {
        const worldX = x + c * cornerX + s * cornerZ;
        const worldZ = z - s * cornerX + c * cornerZ;
        minX = Math.min(minX, worldX);
        maxX = Math.max(maxX, worldX);
        minZ = Math.min(minZ, worldZ);
        maxZ = Math.max(maxZ, worldZ);
      }
    }
    result[0] = minX;
    result[1] = minZ;
    result[2] = maxX;
    result[3] = maxZ;
    return result;
  }

  const nesting = { dx: -0.04, dz: -0.33 };
  function currentBounds(id) {
    const piece = furniture[id];
    const bounds = [...piece.models[currentModels[id]].bounds];
    if (id === 'coffee' && current.coffee === 'compact' && currentModels.coffee === 'nesting') {
      bounds[1] = bounds[1].map((value, axis) => value + (axis % 2 === 0 ? nesting.dx : nesting.dz));
    }
    return bounds;
  }

  function getFurniture() {
    return Object.entries(furniture).map(([id, piece]) => {
      const model = currentModels[id];
      const bounds = currentBounds(id);
      const footprint = bounds.reduce(([x0, z0, x1, z1], [a, b, c, d]) =>
        [Math.min(x0, a), Math.min(z0, b), Math.max(x1, c), Math.max(z1, d)]);
      const compact = id === 'coffee' && current.coffee === 'compact' && model === 'nesting';
      const design = activeDesign[id === 'dining' ? 'kitchen' : 'living'];
      return {
        id, label: piece.label, current: current[id], defaultPosition: variants[activeDesign.living].layout[id],
        model, defaultModel: variants[design].models[id],
        models: Object.entries(piece.models).map(([id, option]) => ({ id, label: option.label })),
        options: Object.entries(piece.options).map(([key, label]) => ({
          id: key, label: id === 'coffee' && key === 'compact' && model !== 'nesting' ? 'Bližšie k sedačke' : label,
        })),
        dimensions: compact ? [0.75, 0.97, 0.45] : [...piece.models[model].dimensions],
        footprint: transformBounds(footprint, piece.origin, piece.transform, [], piece.scale),
      };
    });
  }

  function positionFurniture(id) {
    const piece = furniture[id];
    const model = currentModels[id];
    const layout = piece.layouts[id === 'coffee' ? current.sofa : current[id]];
    const [x, z, angle] = layout;
    const compact = id === 'coffee' && current.coffee === 'compact';
    let offset = 0;
    if (id === 'coffee' && current.coffee === 'offset') offset = 0.18;
    if (compact && model !== 'nesting') offset = -0.08;
    piece.transform = [x + Math.cos(angle) * offset, z - Math.sin(angle) * offset, angle];
    piece.pivot.position.set(piece.transform[0], 0, piece.transform[1]);
    piece.pivot.rotation.y = angle;
    for (const [key, choice] of Object.entries(piece.choices)) choice.visible = key === model;
    const bounds = [...currentBounds(id), ...(piece.chairs ?? [])];
    for (let index = 0; index < piece.slots; index++) {
      const box = bounds[index] ?? [piece.origin[0], piece.origin[1], piece.origin[0], piece.origin[1]];
      transformBounds(box, piece.origin, piece.transform, piece.collisions[index], piece.scale);
    }
    if (id === 'coffee') {
      secondaryTable.visible = model === 'nesting';
      secondaryTable.position.set(compact ? nesting.dx : 0, 0, compact ? nesting.dz : 0);
    }
    if (id === 'dining') pendantRig.position.set(x - piece.origin[0], 0, z - piece.origin[1]);
  }

  function setFurnitureModel(id, model) {
    const piece = furniture[id];
    if (!piece || !Object.hasOwn(piece.models, model)) return false;
    // Keep original furniture visible until this option contains an actual GLB.
    if (model === 'real' && !piece.choices.real?.children.length) return false;
    if (currentModels[id] === model) return true;
    currentModels[id] = model;
    positionFurniture(id);
    invalidate?.();
    return true;
  }

  function setFurniture(id, position) {
    const piece = furniture[id];
    if (!Object.hasOwn(furniture, id) || !Object.hasOwn(piece.options, position)) return false;
    if (current[id] === position) return true;
    current[id] = position;
    positionFurniture(id);
    if (id === 'sofa') positionFurniture('coffee');
    invalidate?.();
    return true;
  }

  // Put new meshes in the very same movable/rotatable furniture pivots, not
  // in absolute world coordinates. This keeps scene variants and collisions.
  void mountRealAsset(THREE, {
    key: 'sofa', parent: sofaChoices.real, position: [0.65, 0.006, 4.99],
    size: [1.06, 0.84, 2.20], yaw: Math.PI / 2, priority: true,
    onReady() { setFurnitureModel('sofa', 'real'); },
  });
  void mountRealAsset(THREE, {
    key: 'diningTable', parent: diningChoices.real, position: [0, 0, 0],
    size: [0.88, 0.76, 1.02], yaw: Math.PI / 2,
    onReady() { setFurnitureModel('dining', 'real'); },
  });
  void mountRealAsset(THREE, {
    key: 'coffeeTable', parent: coffeeChoices.real, position: [2.05, 0.004, 4.99],
    size: [0.73, 0.42, 0.78], yaw: 0,
    onReady() { setFurnitureModel('coffee', 'real'); },
  });
  // Clone one GLB for all four chair positions (one download and shared
  // geometries/textures). Only remove the procedural set once every replacement
  // is available, to avoid an empty dining area on network failures.
  const oldDiningChairs = diningSet.children.filter(child =>
    child.name.startsWith('Čalúnená dizajnová stolička'));
  const newDiningChairs = new THREE.Group();
  newDiningChairs.name = 'Dubové stoličky GLB (CC0)';
  diningSet.add(newDiningChairs);
  if (oldDiningChairs.length) {
    Promise.all(oldDiningChairs.map(chair => mountRealAsset(THREE, {
      key: 'diningChair', parent: newDiningChairs,
      position: [chair.position.x, chair.position.y, chair.position.z],
      size: [0.46, 0.81, 0.47], yaw: chair.rotation.y,
    }))).then(chairs => {
      if (chairs.every(Boolean)) {
        oldDiningChairs.forEach(chair => { chair.visible = false; });
        invalidate?.();
      } else {
        newDiningChairs.visible = false; // consistent fallback
      }
    });
  }

  const doors = [...movingDoors.values()];
  function getCabinets() {
    return doors.map(({ id, label, open }) => ({ id, label, open }));
  }

  function setDoorAngle(door, angle) {
    door.pivot.rotation.y = angle;
    const revealInterior = Math.abs(angle) > 0.025;
    for (const interior of door.interiors) interior.visible = revealInterior;
    if (door.collision) {
      const [x0, z0, x1, z1] = transformBounds(door.bounds, [0, 0], [door.hingeX, door.hingeZ, angle], []);
      door.collision[0] = x0;
      door.collision[1] = depth - z1;
      door.collision[2] = x1;
      door.collision[3] = depth - z0;
    }
  }

  function toggleCabinet(id) {
    const door = movingDoors.get(id);
    if (!door) return false;
    door.open = !door.open;
    const from = door.pivot.rotation.y;
    const target = door.open ? door.angle : 0;
    const animation = ++door.animation;
    if (typeof requestAnimationFrame === 'function' && invalidate) {
      const start = performance.now();
      function move(now) {
        if (animation !== door.animation) return;
        const progress = Math.min(Math.max((now - start) / 290, 0), 1);
        const smooth = progress * progress * (3 - 2 * progress);
        setDoorAngle(door, from + (target - from) * smooth);
        invalidate();
        if (progress < 1) requestAnimationFrame(move);
      }
      requestAnimationFrame(move);
    } else {
      setDoorAngle(door, target);
      invalidate?.();
    }
    return door.open;
  }

  batchFurniture(THREE, room);
  batchFurniture(THREE, kitchen);
  batchFurniture(THREE, wallDecor);
  batchFurniture(THREE, mediaWall);
  for (const group of Object.values(designObjects)) batchFurniture(THREE, group);
  for (const group of Object.values(fixtures)) {
    batchFurniture(THREE, group);
    pendantRig.add(group);
  }
  batchFurniture(THREE, secondaryTable);
  for (const [id, piece] of Object.entries(furniture)) {
    // Keep independently moved meshes outside the main material batches.
    batchFurniture(THREE, piece.model);
    for (const choice of Object.values(piece.choices)) {
      batchFurniture(THREE, choice);
      (id === 'dining' ? dining : piece.model).add(choice);
    }
    if (id === 'coffee') {
      coffeeModel.add(...Object.values(designObjects), secondaryTable);
      coffeeChoices.nesting.add(...Object.values(nestingTops));
    }
    piece.collisions = Array.from({ length: piece.slots }, () => block(0, 0, 0, 0) ?? [0, 0, 0, 0]);
    piece.pivot = new THREE.Group();
    piece.pivot.name = piece.label;
    piece.model.scale.set(piece.scale[0], 1, piece.scale[1]);
    piece.model.position.set(-piece.origin[0] * piece.scale[0], 0, -piece.origin[1] * piece.scale[1]);
    piece.pivot.add(piece.model);
    room.add(piece.pivot);
    positionFurniture(id);
  }
  room.add(kitchen, wallDecor, mediaWall, pendantRig, ceilingHardware);
  for (const door of doors) {
    batchFurniture(THREE, door.pivot);
    setDoorAngle(door, 0);
    door.parent.add(door.pivot);
    door.pivot.userData.cabinetId = door.id;
    interactive?.(door.pivot, {
      id: door.id, label: door.label, getOpen: () => door.open, onToggle: () => toggleCabinet(door.id),
    });
  }

  for (const [interior, parent] of [[upperInterior, westRun], [fridgeInterior, kitchen], [fridgeDoorInterior, fridgeHinge]]) {
    batchFurniture(THREE, interior);
    parent.add(interior);
  }

  const animated = new Set([pendantRig, secondaryTable, ...doors.map(door => door.pivot),
    ...Object.values(furniture).map(piece => piece.pivot)]);
  room.traverse(object => {
    if (!animated.has(object)) {
      object.updateMatrix();
      object.matrixAutoUpdate = false;
    }
  });

  const fastMaterials = new Map();
  const renderMeshes = [];
  room.traverse(mesh => {
    if (!mesh.isMesh) return;
    const source = mesh.material;
    if (!fastMaterials.has(source) && (source.isMeshPhysicalMaterial || source.normalMap || source.roughnessMap || source.bumpMap)) {
      fastMaterials.set(source, new THREE.MeshStandardMaterial({ side: source.side, name: source.name }));
    }
    const fast = fastMaterials.get(source);
    const hasLeanGeometry = Object.hasOwn(mesh.userData, 'leanGeometry');
    if (fast || hasLeanGeometry) {
      renderMeshes.push({
        mesh, source, fast, geometry: mesh.geometry,
        lean: hasLeanGeometry ? mesh.userData.leanGeometry : mesh.geometry,
      });
    }
  });

  function refreshFastMaterials(sources) {
    for (const source of sources) {
      const fast = fastMaterials.get(source);
      if (!fast) continue;
      const mapChanged = source.map?.channel !== fast.map?.channel;
      fast.color.copy(source.color);
      fast.map = source.map;
      fast.roughness = source.roughness;
      fast.metalness = source.metalness;
      fast.envMapIntensity = source.envMapIntensity;
      fast.emissive.copy(source.emissive);
      fast.emissiveIntensity = source.emissiveIntensity;
      if (mapChanged) fast.needsUpdate = true;
    }
  }

  let tier = 'auto';
  let moving = false;
  let reduced = false;
  function applyQuality() {
    const lowerDetail = tier === 'lite' || tier === 'auto' && moving;
    if (lowerDetail === reduced) return;
    reduced = lowerDetail;
    for (const { mesh, geometry, lean, source, fast } of renderMeshes) {
      mesh.visible = !reduced || Boolean(lean);
      mesh.geometry = reduced && lean ? lean : geometry;
      mesh.material = reduced && fast ? fast : source;
    }
  }

  const activeDesign = { kitchen: null, living: null };
  let loungeDetails = {};
  let loungeSelection;

  function detailOption(options, value, fallback) {
    return Object.hasOwn(options, value) ? options[value] : fallback;
  }

  function applySurface(target, option) {
    const { source, tint, roughness = source?.roughness ?? 0.76 } = option;
    applyFinish(target, source, tint);
    target.roughness = roughness;
    target.envMapIntensity = source?.envMapIntensity ?? 0.46;
    target.ior = source?.ior ?? 1.48;
    target.clearcoat = source?.clearcoat ?? 0;
    target.clearcoatRoughness = source?.clearcoatRoughness ?? 0.48;
  }

  function updateLoungeDetails() {
    const { living, kitchen } = activeDesign;
    const selected = {
      living, kitchen,
      sofa: detailOption(upholsteryOptions, loungeDetails.sofaUpholstery),
      panel: detailOption(wallOptions, loungeDetails.tvWall),
      coffee: detailOption(tabletopOptions, loungeDetails.coffeeTop),
      dining: detailOption(tabletopOptions, loungeDetails.diningTop),
    };
    const livingChanged = loungeSelection?.living !== living;
    const kitchenChanged = loungeSelection?.kitchen !== kitchen;
    const fast = [];
    if (livingChanged || selected.sofa !== loungeSelection.sofa) {
      const palette = selected.sofa ?? variants[living].colors;
      fabric.color.set(palette.fabric);
      sofaBase.color.set(palette.sofaBase);
      piping.color.set(palette.piping);
      fast.push(fabric, sofaBase, piping);
    }
    if (livingChanged || selected.panel !== loungeSelection.panel) {
      applySurface(panelWood, selected.panel ?? {
        source: paleWood, tint: { quiet: 0xffeed7, atelier: 0xbb956e, botanical: 0xe5d3ac }[living],
      });
      fast.push(panelWood);
    }
    if (livingChanged || selected.coffee !== loungeSelection.coffee) {
      applySurface(coffeeWoodTop, selected.coffee ?? {
        source: finishFrom[variants[living].furniture], tint: living === 'botanical' ? 0xd2c39f : 0xffffff,
      });
      applySurface(coffeeStoneTop, selected.coffee ?? {
        source: materials.limestone, tint: living === 'botanical' ? 0xe1d4ac : 0xf1e3ce, roughness: 0.59,
      });
      applySurface(coffeeMarbleTop, selected.coffee ?? {
        source: materials.marble ?? materials.limestone, tint: 0xd0aa82,
      });
      fast.push(coffeeWoodTop, coffeeStoneTop, coffeeMarbleTop);
    }
    if (kitchenChanged || selected.dining !== loungeSelection.dining) {
      applySurface(diningTop, selected.dining ?? {
        source: finishFrom[variants[kitchen].furniture], tint: kitchen === 'botanical' ? 0xd2c39f : 0xffffff,
      });
      fast.push(diningTop);
    }
    if (!fast.length) return false;
    loungeSelection = selected;
    refreshFastMaterials(fast);
    return true;
  }

  function applyLoungeDetails(values = {}) {
    loungeDetails = values ?? {};
    const updated = updateLoungeDetails();
    if (updated) invalidate?.();
    return updated;
  }

  let overview = false;
  function updateVisibility() {
    wallDecor.visible = !overview;
    mediaWall.visible = !overview;
    pendantRig.visible = !overview;
    ceilingHardware.visible = !overview;
    for (const key of Object.keys(variants)) {
      designObjects[key].visible = key === activeDesign.living;
      nestingTops[key].visible = key === activeDesign.living;
      fixtures[key].visible = key === activeDesign.kitchen;
    }
  }

  function setDesign(choice, zone = 'all', options = {}) {
    const design = Object.hasOwn(variants, choice) ? choice : 'quiet';
    const variant = variants[design];
    const fast = [];
    let paletteChanged = false;
    if (zone === 'all' || zone === 'kitchen') {
      if (activeDesign.kitchen !== design) {
        activeDesign.kitchen = design;
        kitchenFrame.color.set(variant.colors.frame);
        diningSeat.color.set(variant.colors.oat);
        // Recolour the *carcass*, not just the doors: the previous dark
        // wood cabinet edges stayed visible even with a light front chosen.
        applyFinish(cabinet, null, {
          quiet: 0xa1b19c, atelier: 0xe0d8cb, botanical: 0xd0c4a8,
        }[design]);
        cabinet.roughness = 0.78;
        applyFinish(diningWood, finishFrom[variant.furniture], design === 'botanical' ? 0xd2c39f : 0xffffff);
        fast.push(kitchenBrass, cabinet, diningWood);
        paletteChanged = true;
      }
      if (!options.deferDetails) applyDetails({}, design);
    }
    if (zone === 'all' || zone === 'living') {
      const livingChanged = activeDesign.living !== design;
      if (livingChanged) {
        activeDesign.living = design;
        for (const [name, material] of Object.entries(tinted)) material.color.set(variant.colors[name]);
        applyFinish(furnitureWood, finishFrom[variant.furniture], design === 'botanical' ? 0xd2c39f : 0xffffff);
        applyFinish(consoleStone, materials.limestone, { quiet: 0xf0e7d4, atelier: 0xe2ccac, botanical: 0xede3bb }[design]);
        applyFinish(travertine, materials.limestone, design === 'botanical' ? 0xe1d4ac : 0xf1e3ce);
        travertine.roughness = 0.59;
        fast.push(...Object.values(tinted), furnitureWood, consoleStone, travertine);
        paletteChanged = true;
      }
      if (options.resetLayout ?? livingChanged) {
        const changed = Object.keys(furniture).filter(id => current[id] !== variant.layout[id]);
        Object.assign(current, variant.layout);
        if (changed.includes('sofa') && !changed.includes('coffee')) changed.push('coffee');
        for (const id of changed) positionFurniture(id);
      }
    }
    if (paletteChanged) {
      for (const { material, maps, zone: artZone } of artMaterials) material.map = maps[activeDesign[artZone]];
      refreshFastMaterials(fast);
      updateVisibility();
    }
    if (!options.deferDetails) updateLoungeDetails();
  }

  setDesign('quiet');
  return {
    setDesign, applyDetails, applyLoungeDetails, getFurniture, setFurniture, setFurnitureModel, getCabinets, toggleCabinet,
    setQuality(quality) {
      tier = quality;
      applyQuality();
    },
    setMotion(isMoving) {
      moving = Boolean(isMoving);
      applyQuality();
    },
    setOverview(isOverview) {
      const next = Boolean(isOverview);
      if (next === overview) return;
      overview = next;
      updateVisibility();
    },
  };
}

function batchFurniture(THREE, room) {
  const batches = new Map();
  room.updateWorldMatrix(true, true);
  const worldToRoom = room.matrixWorld.clone().invert();
  room.traverse(mesh => {
    if (!mesh.isMesh) return;
    const key = [mesh.material.id, mesh.castShadow, mesh.receiveShadow].join('/');
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(mesh);
  });

  const local = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  function merge(items, lowerDetail = false) {
    const sources = [];
    let vertices = 0;
    let indices = 0;
    for (const mesh of items) {
      const geometry = lowerDetail && Object.hasOwn(mesh.userData, 'leanGeometry') ? mesh.userData.leanGeometry : mesh.geometry;
      if (!geometry) continue;
      sources.push({ mesh, geometry });
      vertices += geometry.attributes.position.count;
      indices += geometry.index?.count ?? geometry.attributes.position.count;
    }
    if (!vertices) return false;

    const pos = new Float32Array(vertices * 3);
    const normal = new Float32Array(vertices * 3);
    const uv = new Float32Array(vertices * 2);
    const secondaryUV = sources.some(({ geometry }) => geometry.hasAttribute('uv1')) ? new Float32Array(vertices * 2) : null;
    const colors = items[0].material.vertexColors ? new Float32Array(vertices * 3) : null;
    const index = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    let offset = 0;
    let indexOffset = 0;
    for (const { mesh, geometry } of sources) {
      const { position, normal: normals, uv: texcoords, uv1 = texcoords } = geometry.attributes;
      const sourceIndices = geometry.index;
      matrix.multiplyMatrices(worldToRoom, mesh.matrixWorld);
      normalMatrix.getNormalMatrix(matrix);
      for (let i = 0; i < position.count; i++) {
        local.fromBufferAttribute(position, i).applyMatrix4(matrix).toArray(pos, (offset + i) * 3);
        local.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix).toArray(normal, (offset + i) * 3);
        uv[(offset + i) * 2] = texcoords.getX(i);
        uv[(offset + i) * 2 + 1] = texcoords.getY(i);
        if (secondaryUV) {
          secondaryUV[(offset + i) * 2] = uv1.getX(i);
          secondaryUV[(offset + i) * 2 + 1] = uv1.getY(i);
        }
        if (colors) mesh.userData.tint.toArray(colors, (offset + i) * 3);
      }
      const count = sourceIndices?.count ?? position.count;
      for (let i = 0; i < count; i++) index[indexOffset++] = offset + (sourceIndices ? sourceIndices.getX(i) : i);
      offset += position.count;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (secondaryUV) geo.setAttribute('uv1', new THREE.BufferAttribute(secondaryUV, 2));
    if (colors) geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    return geo;
  }

  // Batch by material within each fixed or movable item, keeping scene selections independent.
  for (const items of batches.values()) {
    if (items.length < 2) continue;
    const batch = new THREE.Mesh(merge(items), items[0].material);
    if (items.some(mesh => Object.hasOwn(mesh.userData, 'leanGeometry'))) batch.userData.leanGeometry = merge(items, true);
    batch.castShadow = items[0].castShadow;
    batch.receiveShadow = items[0].receiveShadow;
    for (const mesh of items) mesh.removeFromParent();
    room.add(batch);
  }
}
