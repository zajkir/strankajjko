// The locally bundled wood, plaster and linen maps use CC0 scans from Poly Haven.
// The stone maps use CC0 ambientCG Marble006, Marble014, Marble016, Marble020,
// Marble024, Travertine009, Concrete019 and Concrete034.
export function createMaterials(THREE, { maxAnisotropy = 16 } = {}) {
  const loader = new THREE.TextureLoader();
  const pending = [];
  const textures = [];
  const coarsePointer = globalThis.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const maxSamples = Number.isFinite(maxAnisotropy) ? Math.max(1, maxAnisotropy) : 16;
  const sampling = {
    lite: { floor: 2, grain: 2, standard: 1, normal: 1, roughness: 1 },
    auto: coarsePointer
      ? { floor: 4, grain: 4, standard: 2, normal: 2, roughness: 1 }
      : { floor: 8, grain: 6, standard: 4, normal: 3, roughness: 2 },
    high: { floor: 12, grain: 8, standard: 4, normal: 4, roughness: 2 },
  };
  let quality = 'auto';

  function anisotropy(surface) {
    return Math.min(maxSamples, sampling[quality][surface]);
  }

  function texture(name, colorMap = false, repeatU = 1, repeatV = repeatU, surface = 'standard') {
    const asset = new URL(`./textures/${name}.webp`, import.meta.url);
    let resolveTexture;
    const loaded = new Promise(resolve => {
      resolveTexture = resolve;
    });
    const map = loader.load(asset.href, resolveTexture, undefined, () => resolveTexture(null));
    map.colorSpace = colorMap ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeatU, repeatV);
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = anisotropy(surface);
    pending.push(loaded);
    textures.push({ map, surface });
    return map;
  }

  const physical = options => new THREE.MeshPhysicalMaterial(options);
  const standard = options => new THREE.MeshStandardMaterial(options);
  // The deck uses a 1.4 m UV grid. The oak tile spans two boards along its length.
  const floorTexture = (name, colorMap = false, surface = colorMap ? 'floor' : 'normal') =>
    texture(name, colorMap, 1, 0.5, surface);
  const oak = floorTexture('oak-light', true);
  const oakNormal = floorTexture('oak-normal');
  // The pale and natural finishes share their albedo and grain. Calibrate the tint in linear RGB.
  const naturalOak = new THREE.Color(0xab8761);
  const paleOak = new THREE.Color(0xb4aea4);
  naturalOak.setRGB(naturalOak.r / paleOak.r, naturalOak.g / paleOak.g, naturalOak.b / paleOak.b);
  const floorFinish = {
    normalMap: oakNormal,
    normalScale: new THREE.Vector2(0.51, 0.51),
    roughnessMap: floorTexture('oak-roughness', false, 'roughness'),
    roughness: 0.82,
    clearcoat: 0.13,
    clearcoatRoughness: 0.52,
    envMapIntensity: 0.52,
  };
  const stoneFinish = {
    roughness: 0.42,
    roughnessMap: texture('marble-roughness', false, 1, 1, 'roughness'),
    ior: 1.49,
    clearcoat: 0.17,
    clearcoatRoughness: 0.39,
    envMapIntensity: 0.66,
  };

  return {
    floorLight: physical({
      ...floorFinish,
      map: oak,
      roughness: 0.86,
      clearcoat: 0.09,
    }),
    floorNatural: physical({ ...floorFinish, map: oak, color: naturalOak, roughness: 0.76 }),
    floorSmoked: physical({
      ...floorFinish,
      map: floorTexture('oak-smoked', true),
      roughness: 0.71,
      clearcoat: 0.15,
      clearcoatRoughness: 0.46,
      envMapIntensity: 0.59,
    }),
    oakVeneer: physical({
      map: texture('oak-veneer', true, 1, 1, 'grain'),
      normalMap: texture('oak-veneer-normal', false, 1, 1, 'normal'),
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: texture('oak-veneer-roughness', false, 1, 1, 'roughness'),
      roughness: 0.81,
      clearcoat: 0.09,
      clearcoatRoughness: 0.54,
      envMapIntensity: 0.5,
    }),
    walnut: physical({
      map: texture('walnut', true, 1, 1, 'grain'),
      normalMap: texture('walnut-normal', false, 1, 1, 'normal'),
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.57,
      clearcoat: 0.07,
      clearcoatRoughness: 0.57,
      envMapIntensity: 0.45,
    }),
    plaster: standard({
      map: texture('plaster', true),
      normalMap: texture('plaster-normal', false, 1, 1, 'normal'),
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughnessMap: texture('plaster-roughness', false, 1, 1, 'roughness'),
      roughness: 0.99,
      envMapIntensity: 0.47,
    }),
    fabric: physical({
      map: texture('linen', true, 2, 2, 'grain'),
      normalMap: texture('linen-normal', false, 2, 2, 'normal'),
      normalScale: new THREE.Vector2(0.49, 0.49),
      color: 0xefebe2,
      roughnessMap: texture('linen-roughness', false, 2, 2, 'roughness'),
      roughness: 1,
      ior: 1.44,
      sheen: 0.57,
      sheenColor: 0xddd4c5,
      sheenRoughness: 0.76,
      envMapIntensity: 0.42,
    }),
    marble: physical({ ...stoneFinish, map: texture('wine-marble', true) }),
    navyMarble: physical({ ...stoneFinish, map: texture('navy-marble', true) }),
    sandMarble: standard({
      map: texture('sand-stone', true),
      normalMap: texture('sand-normal', false, 1, 1, 'normal'),
      normalScale: new THREE.Vector2(0.39, 0.39),
      roughnessMap: texture('sand-roughness', false, 1, 1, 'roughness'),
      roughness: 0.97,
      envMapIntensity: 0.61,
    }),
    limestone: standard({
      map: texture('limestone', true),
      normalMap: texture('limestone-normal', false, 1, 1, 'normal'),
      normalScale: new THREE.Vector2(0.27, 0.27),
      roughness: 0.78,
      envMapIntensity: 0.56,
    }),
    balconyStone: standard({
      // Two 600 mm tiles per direction in a single painted stone atlas.
      map: texture('balcony-stone', true, 0.5, 0.5, 'floor'),
      normalMap: texture('balcony-normal', false, 0.5, 0.5, 'normal'),
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughness: 0.91,
      envMapIntensity: 0.47,
    }),
    brass: physical({
      color: 0xb39872,
      metalness: 0.93,
      roughness: 0.36,
      anisotropy: 0.17,
      clearcoat: 0.04,
      envMapIntensity: 0.92,
    }),
    ceramic: physical({
      color: 0xebe7df,
      roughness: 0.3,
      clearcoat: 0.27,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.62,
    }),
    setQuality(tier) {
      if (!Object.hasOwn(sampling, tier)) tier = 'auto';
      if (quality === tier) return;
      quality = tier;
      for (const { map, surface } of textures) {
        const samples = anisotropy(surface);
        if (map.anisotropy === samples) continue;
        map.anisotropy = samples;
        if (map.image) map.needsUpdate = true;
      }
    },
    get ready() {
      return Promise.all(pending);
    },
  };
}
