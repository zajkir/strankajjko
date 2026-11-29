export function buildExterior(THREE, root) {
  const palette = new Map();
  const batches = new Map();
  const budgetPalette = new Map();
  const budgetParts = [];
  const detailed = new THREE.Group();
  const budget = new THREE.Group();
  const nightMix = { value: 0 };
  detailed.name = 'Detailné okolie';
  budget.name = 'Úsporné okolie';
  root.add(detailed, budget);
  const scale = new THREE.Object3D();
  const box = sunTint(THREE, new THREE.BoxGeometry());
  const stem = sunTint(THREE, new THREE.CylinderGeometry(0.68, 1, 1, 8));
  const roof = sunTint(THREE, makeRoof(THREE));
  const arch = sunTint(THREE, makeArch(THREE), true);
  const crown = makeLeafCluster(THREE);
  const crownProxy = sunTint(THREE, new THREE.IcosahedronGeometry(1, 1));
  const plasterMap = surfaceMap(THREE, 'plaster');
  const tileMap = surfaceMap(THREE, 'tile');
  const stoneMap = surfaceMap(THREE, 'stone');
  const airReflection = glassMap(THREE, false);
  const litRoom = glassMap(THREE, true);
  const leaves = leafMap(THREE);
  const atmosphere = makeAtmosphere(THREE, detailed);
  const ground = -5.55;
  const north = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(10.07, 0, 1.07);
  const east = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(1.1, 0, -2.82);
  let frame = north;
  let seed = 398541;
  let quality = 'auto';
  let moving = false;

  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function color(day, night, { budgetShade = 0, ...settings } = {}) {
    const material = new THREE.MeshBasicMaterial({color: day, vertexColors: true, ...settings});
    const tones = { day: new THREE.Color(day), night: new THREE.Color(night) };
    palette.set(material, tones);
    if (budgetShade) budgetPalette.set(material, { ...tones, shade: budgetShade });
    return material;
  }

  function worldMatrix(x, y, z, width, height, depth, rotation) {
    scale.position.set(x, y, z);
    scale.rotation.set(...rotation);
    scale.scale.set(width, height, depth);
    scale.updateMatrix();
    return scale.matrix.clone().premultiply(frame);
  }

  function place(shape, material, x, y, z, width, height, depth, rotation = [0, 0, 0], tint) {
    const finish = `${material.map?.uuid ?? ''}:${material.side}:${material.alphaTest}`;
    const key = `${shape.uuid}:${finish}:${frame === north ? 'north' : 'east'}`;
    if (!batches.has(key)) batches.set(key, {shape, material, finish, items: []});
    const matrix = worldMatrix(x, y, z, width, height, depth, rotation);
    batches.get(key).items.push({matrix, tint, ...palette.get(material)});
    const tones = budgetPalette.get(material);
    if (tones) budgetParts.push({ shape, matrix, tint, ...tones });
  }

  const put = (material, ...dimensions) => place(box, material, ...dimensions);
  const pavement = color(0xafa799, 0x1e2434, {map: stoneMap, budgetShade: .82});
  const curb = color(0xb9b3a8, 0x303743);
  const street = color(0x797a79, 0x202635, {map: stoneMap, budgetShade: .82});
  const marking = color(0xc7c1ac, 0x484a55);
  const granite = color(0xa7a19b, 0x252a39, {map: stoneMap});
  const concrete = color(0xcec8b9, 0x373e4b, {map: stoneMap});
  const trim = color(0xddd8cb, 0x414858, {map: plasterMap});
  const underside = color(0xa39888, 0x282e38);
  const inset = color(0x727371, 0x202735, {side: THREE.DoubleSide});
  const windowTrim = color(0xb3b1aa, 0x363b45, {side: THREE.DoubleSide});
  const glassSky = color(0x86999f, 0x263443, {side: THREE.DoubleSide, map: airReflection, budgetShade: .74});
  const glassDim = color(0x667476, 0x1a222e, {side: THREE.DoubleSide, map: airReflection, budgetShade: .74});
  const glassGlow = color(0x95938b, 0xc89565, {side: THREE.DoubleSide, map: litRoom, budgetShade: .75});
  const glassCurtain = color(0xbab7a9, 0xe1b985, {side: THREE.DoubleSide, map: litRoom});
  const eave = color(0x79655b, 0x282534);
  const roofSide = color(0x92786d, 0x3a3035, {side: THREE.DoubleSide, map: tileMap, budgetShade: .76});
  const darkTile = color(0x736a66, 0x30303a, {side: THREE.DoubleSide, map: tileMap, budgetShade: .76});
  const distantRoof = color(0xa69791, 0x32384b, {side: THREE.DoubleSide, map: tileMap, budgetShade: .76});
  const distantWall = color(0xc7bdb0, 0x394155, {map: plasterMap, budgetShade: .84});
  const metal = color(0x737978, 0x202933);
  const iron = color(0x4e5555, 0x242736);
  const brick = color(0xa37465, 0x3e2b35, {map: stoneMap});
  const soil = color(0x71685c, 0x1e1e25);
  const bark = color(0x817668, 0x252328);
  const foliage = color(0xcdcbb7, 0x617068, {map: leaves, side: THREE.DoubleSide, alphaTest: leaves ? 0.43 : 0});
  const grass = color(0x868b73, 0x25322e, {map: stoneMap, budgetShade: .84});
  const trunkTones = { day: new THREE.Color(0x73695d), night: new THREE.Color(0x242831), shade: 1 };
  const canopyTones = { day: new THREE.Color(0x676d53), night: new THREE.Color(0x2e3c36), shade: 1 };

  put(street, 8, ground - 0.14, 32.8, 122, 0.25, 57.6);
  put(pavement, 8, ground + 0.035, 10.2, 122, 0.13, 8.4);
  put(curb, 8, ground + 0.025, 14.44, 122, 0.19, 0.18);
  put(pavement, 8, ground + 0.035, 21.8, 122, 0.13, 4.8);
  put(curb, 8, ground + 0.035, 19.39, 122, 0.19, 0.18);
  for (let x = -51; x < 69; x += 4.8) put(marking, x, ground - 0.005, 16.9, 1.12, 0.016, 0.065);
  for (let x = -42; x < 59; x += 0.76) {
    put(curb, x, ground + 0.105, 19.63, 0.72, 0.021, 0.24);
    put(curb, x, ground + 0.105, 14.20, 0.72, 0.021, 0.24);
  }

  for (let index = 0; index < 8; index++) {
    const x = -34 + index * 12.4;
    const z = 36.9 + index % 3 * 4.4;
    const height = 10.7 + index % 4 * 1.23;
    const brightness = 0.86 + random() * 0.13;
    const tint = new THREE.Color(brightness, brightness, brightness);
    put(distantWall, x, ground + height / 2, z, 12.58, height, 6.05, undefined, tint);
    place(roof, distantRoof, x, ground + height, z, 12.8, 1.52 + random() * 0.94, 6.35, undefined, tint);
  }

  const houses = [
    {left: -46, width: 11.2, z: 24.1, heights: [3.2, 3.1, 2.9], bays: 4, colors: [0xccc4b0, 0x515569], arches: true},
    {left: -34.8, width: 9.8, z: 23.4, heights: [3.1, 2.9, 2.85], bays: 3, colors: [0xcda88d, 0x4c424f], arches: false},
    {left: -25, width: 11.5, z: 23.7, heights: [3.35, 2.98, 2.78, 2.65], bays: 4, colors: [0xd3c7b3, 0x454a5e], arches: false},
    {left: -13.5, width: 10.7, z: 23.8, heights: [3.05, 3.1, 2.83], bays: 4, colors: [0xc6a698, 0x51404e], arches: true},
    {left: -2.8, width: 10.2, z: 23.3, heights: [3.23, 3.16, 2.89, 2.65], bays: 3, colors: [0xd9cbb2, 0x4c5064], arches: true},
    {left: 7.4, width: 10.5, z: 23.55, heights: [3.05, 2.97, 2.9], bays: 4, colors: [0xbcbba6, 0x404a55], arches: false},
    {left: 17.9, width: 11.35, z: 24.0, heights: [3.1, 3.16, 2.92, 2.57], bays: 4, colors: [0xdbc0a2, 0x544858], arches: true},
    {left: 29.25, width: 10.4, z: 23.5, heights: [3.12, 2.9, 2.8], bays: 3, colors: [0xd8ccba, 0x495066], arches: false},
    {left: 39.65, width: 12.9, z: 24.05, heights: [3.18, 3.07, 2.92], bays: 5, colors: [0xc5b4a6, 0x4c4658], arches: true},
    {left: -15.6, width: 9.4, z: 22.26, heights: [3.05, 3.01, 2.84], bays: 3, colors: [0xd1b7a1, 0x4b4c5f], arches: false, frame: east},
    {left: -6.2, width: 11.5, z: 21.9, heights: [3.22, 3.0, 2.78], bays: 4, colors: [0xc9c6af, 0x474e60], arches: true, frame: east},
    {left: 5.3, width: 9.9, z: 22.12, heights: [3.1, 2.93, 2.79, 2.62], bays: 3, colors: [0xd2c2ad, 0x534c5f], arches: false, frame: east},
  ];

  for (const [index, house] of houses.entries()) {
    frame = house.frame ?? north;
    const {left, width, z, heights, bays, colors, arches} = house;
    const center = left + width / 2;
    const height = heights.reduce((sum, level) => sum + level, 0);
    const top = ground + height;
    const wall = color(...colors, {map: plasterMap, budgetShade: .84});
    const roofMaterial = index % 3 === 1 ? darkTile : roofSide;
    const roofHeight = index % 3 === 2 ? 1.75 : 2.12;
    const buildingDepth = 6.2;
    const pitchedDepth = 6.7;
    const roofCenter = z + buildingDepth / 2;
    put(wall, center, ground + height / 2, roofCenter, width - 0.04, height, buildingDepth);
    put(granite, center, ground + 0.39, z - 0.005, width - 0.065, 0.78, 0.16);
    put(underside, center, ground + 0.79, z - 0.075, width - 0.04, 0.055, 0.23);
    for (const edge of [left + 0.18, left + width - 0.18]) {
      for (let y = ground + 0.53; y < top - 0.35; y += 0.39) {
        put(concrete, edge, y, z - 0.03, 0.30, 0.355, 0.12);
      }
    }
    let bottom = ground;
    heights.forEach((levelHeight, level) => {
      const one = level === 0;
      const bandHeight = bottom + levelHeight;
      if (level < heights.length - 1) {
        put(concrete, center, bandHeight - 0.09, z - 0.077, width - 0.012, 0.13, 0.22);
        put(underside, center, bandHeight - 0.165, z - 0.075, width - 0.028, 0.034, 0.18);
      }
      const spacing = (width - 0.8) / bays;
      for (let bay = 0; bay < bays; bay++) {
        const x = left + 0.4 + spacing * (bay + 0.5);
        const entry = one && bay === Math.floor(bays / 2);
        const curved = (one || level === 1) && arches;
        const winHeight = entry ? 2.35 : level === heights.length - 1 ? 1.45 : one ? 1.5 : 1.69;
        const winWidth = entry ? 1.26 : spacing * (one ? 0.54 : 0.48);
        const y = entry ? ground + 1.18 : bottom + levelHeight * (one ? 0.57 : 0.54);
        const face = curved ? arch : box;
        const lightOn = !entry && random() < (level === 0 ? 0.18 : 0.34);
        const glass = lightOn ? glassGlow : random() < 0.58 ? glassSky : glassDim;
        const strength = 0.72 + random() * 0.28;
        place(face, trim, x, y, z - 0.054, winWidth + 0.26, winHeight + 0.26, 0.12);
        place(face, inset, x, y, z - 0.124, winWidth + 0.04, winHeight + 0.04, 0.046);
        place(face, windowTrim, x, y, z - 0.149, winWidth - 0.025, winHeight - 0.025, 0.038);
        place(face, glass, x, y, z - 0.174, winWidth - 0.148, winHeight - 0.148, 0.023, undefined, new THREE.Color(strength, strength, strength));
        if (!entry) {
          const tint = 0.93 + random() * 0.07;
          const curtain = lightOn ? glassCurtain : random() < 0.3 ? windowTrim : null;
          if (curtain) {
            put(curtain, x + winWidth * 0.22, y - winHeight * 0.054, z - 0.189, winWidth * 0.22, winHeight * 0.71, 0.014, undefined, new THREE.Color(tint, tint, tint));
          }
          put(windowTrim, x, y - (curved ? winHeight * 0.035 : 0), z - 0.194, 0.039, winHeight * (curved ? 0.88 : 0.94), 0.035);
          put(windowTrim, x, y + winHeight * 0.15, z - 0.198, winWidth * 0.94, 0.044, 0.03);
          put(underside, x, y - winHeight / 2 - 0.12, z - 0.11, winWidth + 0.28, 0.092, 0.26);
          put(trim, x, y - winHeight / 2 - 0.06, z - 0.145, winWidth + 0.35, 0.065, 0.29);
          if (!one && level !== heights.length - 1 && index % 2) {
            put(trim, x, y + winHeight / 2 + 0.15, z - 0.078, winWidth + 0.39, 0.08, 0.24);
          }
          if ((index + 1) % 3 !== 0 && level === 1 && (bay === 1 || (bay === 2 && index % 2))) {
            const width = winWidth + 0.68;
            const floor = y - winHeight / 2 - 0.18;
            const face = z - 0.99;
            put(concrete, x, floor, face + 0.46, width, 0.15, 0.95);
            put(underside, x, floor - 0.075, face + 0.49, width - 0.12, 0.095, 0.88);
            for (const side of [-1, 1]) {
              put(underside, x + side * width * 0.30, floor - 0.24, face + 0.57, 0.16, 0.33, 0.59, [-0.52, 0, 0]);
              put(iron, x + side * width * 0.465, floor + 0.96, face + 0.42, 0.036, 0.042, 0.87);
              for (let bar = 1; bar < 6; bar++) {
                put(iron, x + side * width * 0.465, floor + 0.52, face + bar * 0.135, 0.025, 0.86, 0.025);
              }
            }
            put(iron, x, floor + 0.96, face, width * 0.95, 0.041, 0.049);
            put(iron, x, floor + 0.23, face, width * 0.92, 0.027, 0.03);
            for (let bar = 0; bar < 12; bar++) {
              put(iron, x + width * (bar / 11 - 0.5) * 0.92, floor + 0.53, face, 0.023, 0.85, 0.024);
            }
            if ((bay + index) % 2) {
              const planter = x + (random() - 0.5) * width * 0.54;
              put(brick, planter, floor + 0.23, face + 0.18, 0.53, 0.29, 0.24);
              for (let sprig = 0; sprig < 5; sprig++) {
                place(crown, foliage, planter + (sprig - 2) * 0.097, floor + 0.39 + random() * 0.07, face + 0.18, 0.1, 0.15, 0.10);
              }
            }
          }
        } else {
          const door = color(index % 2 ? 0x67615d : 0x736254, 0x272633);
          put(door, x, ground + 0.68, z - 0.202, winWidth - 0.16, 1.14, 0.02);
          put(metal, x + 0.14, ground + 0.99, z - 0.227, 0.087, 0.024, 0.035);
          put(granite, x, ground + 0.115, z - 0.26, winWidth + 0.13, 0.13, 0.75);
        }
      }
      bottom = bandHeight;
    });

    put(underside, center, top - 0.19, z - 0.152, width + 0.08, 0.09, 0.39);
    put(trim, center, top - 0.105, z - 0.175, width + 0.12, 0.12, 0.46);
    put(eave, center, top - 0.013, roofCenter, width + 0.26, 0.08, pitchedDepth + 0.10);
    place(roof, roofMaterial, center, top, roofCenter, width + 0.22, roofHeight, pitchedDepth);
    put(eave, center, top + roofHeight, roofCenter, width + 0.16, 0.08, 0.16);
    if (index % 3 !== 1) {
      const dormerY = top + roofHeight * 0.46;
      const dormerZ = roofCenter - pitchedDepth * 0.355;
      for (const direction of [-1, 1]) {
        const x = center + width * 0.25 * direction;
        put(concrete, x, dormerY + 0.16, dormerZ, 0.83, 0.95, 0.76);
        put(windowTrim, x, dormerY + 0.19, dormerZ - 0.39, 0.54, 0.73, 0.06);
        put(glassDim, x, dormerY + 0.2, dormerZ - 0.43, 0.46, 0.64, 0.025);
        put(windowTrim, x, dormerY + 0.22, dormerZ - 0.45, 0.02, 0.64, 0.022);
        place(roof, darkTile, x, dormerY + 0.61, dormerZ, 1.1, 0.38, 0.99, [0, Math.PI / 2, 0]);
      }
    }
    const chimneyHeight = 1 + random() * 0.29;
    const chimneyX = center + (index % 2 ? -1 : 1) * (0.7 + random() * width * 0.23);
    put(brick, chimneyX, top + roofHeight * 0.81 + chimneyHeight / 2, roofCenter + 0.57, 0.68, chimneyHeight, 0.47);
    put(eave, chimneyX, top + roofHeight * 0.81 + chimneyHeight, roofCenter + 0.57, 0.81, 0.094, 0.58);
  }

  frame = east;
  put(street, 0, ground - 0.18, 18.2, 36, 0.25, 17.3);
  put(pavement, 0, ground + 0.027, 20.64, 36, 0.13, 3.0);
  put(curb, 0, ground + 0.031, 19.1, 36, 0.18, 0.16);
  put(grass, 0, ground + 0.045, 12.49, 35.6, 0.16, 4.6);
  put(pavement, 0, ground + 0.066, 14.87, 36, 0.11, 1.44);

  for (const tree of [
    [-22, 20.25, 3.24], [-13, 19.95, 2.96], [-4.4, 20.11, 3.45],
    [7.9, 19.87, 2.72], [17.1, 20.25, 3.37], [26.15, 20.14, 3.03],
    [36.9, 19.8, 3.63], [45.1, 20.18, 3.08], [-10.5, 13.45, 2.65],
    [22.6, 13.62, 2.81], [-10.1, 13.26, 3.35, east], [-2.8, 12.1, 2.75, east],
    [4.2, 12.35, 3.20, east], [11.7, 13.2, 3.37, east],
  ]) {
    const [x, z, size, orientation = north] = tree;
    frame = orientation;
    const crownBase = ground + size * 1.23;
    budgetParts.push({ shape: stem, matrix: worldMatrix(x, ground + size * .64, z, .13, size * 1.29, .13, [.016, 0, .044]), ...trunkTones });
    for (const [dx, dy, dz, spread] of [[-.18, .13, .08, .25], [.19, .16, -.08, .24], [.02, .36, .01, .25], [-.03, .18, -.20, .21]]) {
      const width = size * spread;
      budgetParts.push({ shape: crownProxy, matrix: worldMatrix(x + dx * size, crownBase + dy * size, z + dz * size, width, width * .88, width, [0, dx * 5, dz]), ...canopyTones });
    }
    put(curb, x, ground + 0.092, z, 1.38, 0.065, 1.38);
    put(soil, x, ground + 0.127, z, 1.25, 0.014, 1.25);
    place(stem, bark, x, ground + size * 0.64, z, 0.105 + size * 0.01, size * 1.29, 0.105 + size * 0.01, [0.016, 0, 0.044]);
    for (let branch = 0; branch < 7; branch++) {
      const angle = random() * Math.PI * 2;
      const reach = 0.4 + random() * 0.62;
      const dy = 0.79 + random() * 0.55;
      place(stem, bark, x + Math.cos(angle) * reach * 0.5, crownBase + dy * 0.5 - 0.68, z + Math.sin(angle) * reach * 0.5, 0.035, Math.hypot(reach, dy), 0.035, [Math.sin(angle) * 0.56, 0, -Math.cos(angle) * 0.56]);
    }

    for (let bunch = 0; bunch < 47; bunch++) {
      const angle = random() * Math.PI * 2;
      const radial = Math.sqrt(random());
      const reach = size * (0.31 + 0.075 * random()) * radial;
      const centerY = crownBase + (1 - radial * radial) * size * 0.55 + (random() - 0.5) * size * 0.36;
      const spread = size * (0.103 + random() * 0.113);
      const green = 0.68 + random() * 0.31;
      place(crown, foliage, x + Math.cos(angle) * reach, centerY, z + Math.sin(angle) * reach, spread * (0.8 + random() * 0.3), spread * (0.74 + random() * 0.35), spread, [0, angle, (random() - 0.5) * 0.7], new THREE.Color(green, green, green));
    }
  }

  frame = north;
  for (const x of [-31.8, -14.65, 3.98, 14.65, 31.3, 49.7]) {
    const z = 19.7;
    place(stem, metal, x, ground + 1.92, z, 0.062, 3.8, 0.062);
    place(stem, metal, x, ground + 0.36, z, 0.1, 0.72, 0.1);
    put(metal, x, ground + 3.84, z - 0.11, 0.054, 0.054, 0.31);
    put(glassCurtain, x, ground + 3.79, z - 0.28, 0.18, 0.12, 0.24);
    put(metal, x, ground + 3.89, z - 0.28, 0.22, 0.08, 0.27);
  }

  put(grass, -1.75, ground + 0.132, 12.6, 7.65, 0.06, 2.6);
  put(grass, 15.5, ground + 0.132, 12.6, 5.1, 0.06, 2.6);

  const finishMaterials = new Map();
  const instanceTone = new THREE.Color();
  const blendedColors = THREE.ShaderChunk.color_vertex.replace(
    'vColor.xyz *= instanceColor.xyz;',
    'vColor.xyz *= mix(instanceColor, instanceNightColor, nightMix);',
  );
  for (const {shape, material, finish, items} of batches.values()) {
    if (!finishMaterials.has(finish)) {
      const shared = material.clone();
      shared.color.set(0xffffff);
      shared.onBeforeCompile = shader => {
        shader.uniforms.nightMix = nightMix;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec3 instanceNightColor;\nuniform float nightMix;')
          .replace('#include <color_vertex>', blendedColors);
        atmosphere.addHaze(shader);
      };
      finishMaterials.set(finish, shared);
    }
    const geometry = shape.clone();
    const nightColors = new Float32Array(items.length * 3);
    const instances = new THREE.InstancedMesh(geometry, finishMaterials.get(finish), items.length);
    items.forEach(({matrix, day, night, tint}, index) => {
      instances.setMatrixAt(index, matrix);
      instanceTone.copy(day);
      if (tint) instanceTone.multiply(tint);
      instances.setColorAt(index, instanceTone);
      instanceTone.copy(night);
      if (tint) instanceTone.multiply(tint);
      instanceTone.toArray(nightColors, index * 3);
    });
    geometry.setAttribute('instanceNightColor', new THREE.InstancedBufferAttribute(nightColors, 3));
    instances.computeBoundingSphere();
    detailed.add(instances);
  }
  budget.add(makeBudgetBuildings(THREE, budgetParts, atmosphere, nightMix));
  budget.visible = false;

  function syncQuality() {
    const useBudget = quality === 'lite' || (quality === 'auto' && moving);
    const changed = budget.visible !== useBudget;
    detailed.visible = !useBudget;
    budget.visible = useBudget;
    return changed;
  }

  return {
    setEvening(amount, cloudy = 0) {
      const blend = THREE.MathUtils.clamp(amount, 0, 1);
      atmosphere.setWeather(blend, THREE.MathUtils.clamp(cloudy, 0, 1));
      nightMix.value = blend;
    },
    setQuality(tier) {
      quality = tier === 'high' || tier === 'ultra' ? 'high' : tier === 'lite' ? 'lite' : 'auto';
      return syncQuality();
    },
    setMotion(active) {
      moving = Boolean(active);
      return syncQuality();
    },
  };
}

function makeBudgetBuildings(THREE, parts, atmosphere, nightMix) {
  const vertices = parts.reduce((sum, { shape }) => sum + (shape.index?.count ?? shape.attributes.position.count), 0);
  const positions = new Float32Array(vertices * 3);
  const dayColors = new Float32Array(vertices * 3);
  const nightColors = new Float32Array(vertices * 3);
  const world = new THREE.Vector3();
  let next = 0;
  for (const { shape, matrix, day, night, shade, tint } of parts) {
    const { position, color } = shape.attributes;
    const count = shape.index?.count ?? position.count;
    for (let i = 0; i < count; i++) {
      const j = shape.index?.getX(i) ?? i;
      world.fromBufferAttribute(position, j).applyMatrix4(matrix).toArray(positions, next);
      const surfaceShade = (color?.getX(j) ?? 1) * shade;
      dayColors.set([day.r * surfaceShade * (tint?.r ?? 1), day.g * surfaceShade * (tint?.g ?? 1), day.b * surfaceShade * (tint?.b ?? 1)], next);
      nightColors.set([night.r * surfaceShade, night.g * surfaceShade, night.b * surfaceShade], next);
      next += 3;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(dayColors, 3));
  geometry.setAttribute('nightColor', new THREE.BufferAttribute(nightColors, 3));
  geometry.computeBoundingSphere();
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    shader.uniforms.nightMix = nightMix;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 nightColor;\nuniform float nightMix;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor = mix(vColor, nightColor, nightMix);');
    atmosphere.addHaze(shader);
  };
  return new THREE.Mesh(geometry, material);
}

function makeRoof(THREE) {
  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 1, 0,
    -0.5, 0, 0.5, 0.5, 0, 0.5
  ], 3));
  roof.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 0.5, 0, 0.5, 0, 1, 1, 1], 2));
  roof.setIndex([0, 2, 1, 0, 3, 2, 3, 4, 2, 2, 4, 5, 0, 4, 3, 1, 2, 5]);
  const faces = roof.toNonIndexed();
  faces.computeVertexNormals();
  return faces;
}

function makeArch(THREE) {
  const arch = new THREE.Shape();
  arch.moveTo(-0.5, -0.5);
  arch.lineTo(0.5, -0.5);
  arch.lineTo(0.5, 0.12);
  arch.bezierCurveTo(0.5, 0.36, 0.252, 0.5, 0, 0.5);
  arch.bezierCurveTo(-0.252, 0.5, -0.5, 0.36, -0.5, 0.12);
  arch.closePath();
  const geometry = new THREE.ShapeGeometry(arch, 7);
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index++) {
    uv.setXY(index, uv.getX(index) + 0.5, uv.getY(index) + 0.5);
  }
  return geometry;
}

function makeLeafCluster(THREE) {
  const positions = [];
  const uv = [];
  const colors = [];
  const indices = [];
  const point = new THREE.Vector3();
  const rotation = new THREE.Euler();
  const angles = [[.04, .08], [.26, 1.17], [-.24, 2.18], [.84, .56], [-.77, 1.84], [1.17, 2.67]];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  angles.forEach(([pitch, yaw], layer) => {
    rotation.set(pitch, yaw, layer * .38, 'YXZ');
    for (const [x, y] of corners) {
      point.set(x * .96, y * .88, 0).applyEuler(rotation);
      positions.push(point.x, point.y + layer * .035 - .085, point.z);
      uv.push((x + 1) * .5, (y + 1) * .5);
      const light = .67 + layer * .044 + (y + 1) * .08;
      colors.push(light, light, light * .98);
    }
    const start = layer * 4;
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  });
  const cluster = new THREE.BufferGeometry();
  cluster.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  cluster.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  cluster.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  cluster.setIndex(indices);
  cluster.computeVertexNormals();
  return cluster;
}

function leafMap(THREE) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  for (let index = 0; index < 425; index++) {
    const angle = (hash(index, 35) + .5) * Math.PI * 2;
    const radius = Math.sqrt(hash(index, 82) + .5) * (1 + .14 * Math.sin(angle * 5));
    const x = 128 + Math.cos(angle) * radius * 106;
    const y = 128 + Math.sin(angle) * radius * 109;
    const size = 2.7 + (hash(index, 27) + .5) * 7.2;
    const curl = (hash(index, 50) + .5) * Math.PI * 2;
    const light = Math.round(116 + hash(index, 94) * 73 + (128 - y) * .15);
    ctx.fillStyle = `rgb(${light - 13}, ${light + 3}, ${light - 22})`;
    ctx.beginPath();
    ctx.ellipse(x, y, size, size * (.31 + (hash(index, 12) + .5) * .25), curl, 0, Math.PI * 2);
    ctx.fill();
    if (size > 6.5) {
      ctx.strokeStyle = `rgba(${light + 11}, ${light + 17}, ${light - 5}, .44)`;
      ctx.lineWidth = .6;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(curl) * size * .65, y - Math.sin(curl) * size * .65);
      ctx.lineTo(x + Math.cos(curl) * size * .73, y + Math.sin(curl) * size * .73);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 6;
  return texture;
}

function makeAtmosphere(THREE, root) {
  const daylight = new THREE.Color(0xc0c9ca);
  const overcast = new THREE.Color(0xc1c8cc);
  const twilight = new THREE.Color(0x354354);
  const horizon = { value: daylight.clone() };
  const night = { value: 0 };
  const cloud = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(72, 36, 20), new THREE.ShaderMaterial({
    uniforms: { skyHorizon: horizon, night, cloud },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 skyPosition;
      void main() {
        skyPosition = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 skyPosition;
      uniform vec3 skyHorizon;
      uniform float night;
      uniform float cloud;
      float cell(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float soft(vec2 p) {
        vec2 i = floor(p), uv = fract(p);
        uv = uv * uv * (3.0 - 2.0 * uv);
        float a = mix(cell(i), cell(i + vec2(1, 0)), uv.x);
        float b = mix(cell(i + vec2(0, 1)), cell(i + 1.0), uv.x);
        return mix(a, b, uv.y);
      }
      void main() {
        vec3 d = normalize(skyPosition - cameraPosition);
        float elevation = max(d.y, 0.0);
        vec3 ceiling = mix(vec3(.235, .338, .438), vec3(.028, .044, .078), night);
        ceiling = mix(ceiling, skyHorizon * .85, cloud * (1.0 - night));
        vec3 rgb = mix(skyHorizon, ceiling, smoothstep(.025, .83, elevation));
        vec2 p = d.xz / max(.19, elevation + .18) * 3.15 + vec2(1.8, -2.3);
        float strata = soft(p) * .55 + soft(p * 2.08 + 1.7) * .28 + soft(p * 4.25 - 2.9) * .17;
        float cover = smoothstep(.43 - cloud * .10, .68 - cloud * .08, strata) * smoothstep(.025, .22, elevation);
        rgb = mix(rgb, mix(vec3(.70, .748, .75), vec3(.087, .1, .124), night), cover * (.51 + cloud * .2));
        gl_FragColor = vec4(rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.position.set(5.1, 0, -2);
  sky.name = 'Obloha a horizont';
  sky.renderOrder = 1000;
  root.add(sky);

  return {
    setWeather(amount, overcastAmount) {
      night.value = amount;
      cloud.value = overcastAmount;
      horizon.value.copy(daylight).lerp(overcast, overcastAmount).lerp(twilight, amount);
    },
    addHaze(shader) {
      shader.uniforms.outdoorHorizon = horizon;
      shader.uniforms.outdoorNight = night;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 exteriorView;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nexteriorView = mvPosition.xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 exteriorView;\nuniform vec3 outdoorHorizon;\nuniform float outdoorNight;')
        .replace('#include <tonemapping_fragment>', `
          float distScene = length(exteriorView);
          float veil = 1.0 - exp(-pow(max(distScene - 2.5, 0.0) * .023, 1.47) * .70);
          float luma = dot(gl_FragColor.rgb, vec3(.2126, .7152, .0722));
          vec3 surface = mix(gl_FragColor.rgb, vec3(luma), .065 + veil * .16);
          gl_FragColor.rgb = mix(surface, outdoorHorizon * mix(.89, .72, outdoorNight), veil * .72);
          #include <tonemapping_fragment>
        `);
    },
  };
}

function sunTint(THREE, geometry, inverted = false) {
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const sunlight = new THREE.Vector3(-0.37, 0.81, -0.45).normalize();
  const colors = new Float32Array(positions.count * 3);
  const sign = inverted ? -1 : 1;
  for (let index = 0; index < positions.count; index++) {
    const facing = (normals.getX(index) * sunlight.x + normals.getY(index) * sunlight.y + normals.getZ(index) * sunlight.z) * sign;
    const height = THREE.MathUtils.clamp(positions.getY(index) + 0.5, 0, 1);
    const ambient = 0.66 + height * 0.11;
    const direct = Math.max(facing, 0) * 0.26;
    colors.set([ambient + direct, ambient + direct * 0.97, ambient + direct * 0.91], index * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function surfaceMap(THREE, finish) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = finish === 'tile' ? 512 : 256;
  const context = canvas.getContext('2d');
  const image = context.createImageData(canvas.width, canvas.height);
  let seed = 7725763;
  for (let y = 0; y < canvas.height; y++) {
    const v = y / canvas.height;
    for (let x = 0; x < canvas.width; x++) {
      const u = x / canvas.width;
      seed = (1664525 * seed + 1013904223) >>> 0;
      const grain = seed / 4294967296 - 0.5;
      const patches = softNoise(u * 4, v * 5) * 0.54 + softNoise(u * 18, v * 16) * 0.29 + softNoise(u * 48, v * 50) * 0.17;
      let value;
      if (finish === 'tile') {
        const row = Math.floor(v * 28);
        const course = v * 28 - row;
        const shift = u * 44 + (row % 2) * 0.5;
        const column = Math.floor(shift);
        const face = shift - column;
        const mortar = face < 0.035 || course < 0.082;
        const variation = softNoise(column * 1.34, row * 1.27);
        value = (mortar ? 186 : 220 + course * 20 + Math.sin(face * Math.PI) * 16) + variation * 24 + grain * 12;
      } else if (finish === 'stone') {
        value = 238 + patches * 24 + grain * 26;
      } else {
        const streaks = softNoise(u * 123, v * 3.5) * (0.24 + 0.76 * v);
        const lowerDirt = Math.pow(v, 7) * 16;
        value = 239 + patches * 24 + streaks * 9 + grain * 10 - lowerDirt;
      }
      const offset = (y * canvas.width + x) * 4;
      image.data[offset] = Math.round(value);
      image.data[offset + 1] = Math.round(value * (finish === 'plaster' ? 0.993 : 1));
      image.data[offset + 2] = Math.round(value * (finish === 'plaster' ? 0.985 : 1));
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function softNoise(x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const dx = x - x0;
  const dy = y - y0;
  const u = dx * dx * (3 - 2 * dx);
  const v = dy * dy * (3 - 2 * dy);
  const a = hash(x0, y0);
  const b = hash(x0 + 1, y0);
  const c = hash(x0, y0 + 1);
  const d = hash(x0 + 1, y0 + 1);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

function hash(x, y) {
  let value = Math.imul(x + 3619, 1597334677) ^ Math.imul(y - 1471, 3812015801);
  value = Math.imul(value ^ (value >>> 17), 0xed5ad4bb);
  return ((value ^ (value >>> 15)) >>> 0) / 4294967295 - 0.5;
}

function glassMap(THREE, warm) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 42, canvas.height);
  if (warm) {
    gradient.addColorStop(0, '#ada8a2');
    gradient.addColorStop(0.4, '#f5f2ed');
    gradient.addColorStop(0.69, '#e5e0d7');
    gradient.addColorStop(1, '#b2a8a0');
  } else {
    gradient.addColorStop(0, '#fbfdff');
    gradient.addColorStop(0.29, '#d7dce1');
    gradient.addColorStop(0.54, '#f2f4f6');
    gradient.addColorStop(0.59, '#c5c9cc');
    gradient.addColorStop(1, '#a9adb0');
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
