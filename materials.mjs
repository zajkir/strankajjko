// The locally bundled wood, plaster and linen maps use CC0 scans from Poly Haven.
// The stone maps use CC0 ambientCG Marble006, Marble014, Marble016, Marble020,
// Marble024, Travertine009, Concrete019 and Concrete034.
const alternateSwatches = {
  'oak-smoked': '#684d3b',
  'wine-marble': '#3d272b',
  'navy-marble': '#2c323a',
};

export function createMaterials(THREE, {
  maxAnisotropy = 16, deferAlternates = false, onTextureReady,
} = {}) {
  const loader = new THREE.TextureLoader();
  const textures = new Map();
  let selected = new Set();
  let prefetch;
  const coarsePointer = globalThis.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const maxSamples = Number.isFinite(maxAnisotropy) ? Math.max(1, maxAnisotropy) : 16;
  const sampling = {
    lite: { floor: 2, grain: 2, standard: 1, normal: 1, roughness: 1 },
    auto: coarsePointer
      ? { floor: 4, grain: 4, standard: 2, normal: 2, roughness: 1 }
      : { floor: 10, grain: 8, standard: 4, normal: 4, roughness: 3 },
    high: { floor: 16, grain: 12, standard: 8, normal: 8, roughness: 4 },
  };
  let quality = 'auto';

  function anisotropy(surface) {
    return Math.min(maxSamples, sampling[quality][surface]);
  }

  function delayedMap(url, fill) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const paint = canvas.getContext('2d');
    paint.fillStyle = fill;
    paint.fillRect(0, 0, 1, 1);
    const map = new THREE.CanvasTexture(canvas);
    let pending;
    return {
      map,
      get pending() { return pending; },
      load() {
        pending ??= new Promise(resolve => {
          loader.load(url, loaded => {
            // The downloaded image can replace a smaller, already uploaded swatch.
            map.dispose();
            map.image = loaded.image;
            map.needsUpdate = true;
            resolve(map);
            if (selected.has(map)) onTextureReady?.();
          }, undefined, () => resolve(null));
        });
        return pending;
      },
    };
  }

  function texture(name, colorMap = false, repeatU = 1, repeatV = repeatU, surface = 'standard') {
    const asset = new URL(`./textures/${name}.webp`, import.meta.url);
    const fill = deferAlternates ? alternateSwatches[name] : undefined;
    let record;
    if (fill) {
      record = delayedMap(asset.href, fill);
      record.alternate = true;
    } else {
      let resolveTexture;
      const pending = new Promise(resolve => { resolveTexture = resolve; });
      const map = loader.load(asset.href, loaded => {
        resolveTexture(loaded);
        if (selected.has(loaded)) onTextureReady?.();
      }, undefined, () => resolveTexture(null));
      record = { map, pending, load: () => pending };
    }
    const { map } = record;
    map.colorSpace = colorMap ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeatU, repeatV);
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = anisotropy(surface);
    record.surface = surface;
    textures.set(map, record);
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
    roughness: 0.37,
    roughnessMap: texture('marble-roughness', false, 1, 1, 'roughness'),
    ior: 1.49,
    clearcoat: 0.29,
    clearcoatRoughness: 0.26,
    envMapIntensity: 0.74,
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
      roughness: 0.30,
      anisotropy: 0.24,
      anisotropyRotation: Math.PI / 3,
      clearcoat: 0.035,
      envMapIntensity: 1.08,
    }),
    ceramic: physical({
      color: 0xebe7df,
      roughness: 0.24,
      ior: 1.51,
      clearcoat: 0.49,
      clearcoatRoughness: 0.15,
      envMapIntensity: 0.83,
    }),
    setQuality(tier) {
      if (tier === 'ultra') tier = 'high';
      if (!Object.hasOwn(sampling, tier)) tier = 'auto';
      if (quality === tier) return;
      quality = tier;
      for (const { map, surface } of textures.values()) {
        const samples = anisotropy(surface);
        if (map.anisotropy === samples) continue;
        map.anisotropy = samples;
        if (map.image) map.needsUpdate = true;
      }
    },
    readyForScene(world) {
      const visible = new Set();
      world.traverseVisible(mesh => {
        if (!mesh.isMesh) return;
        const finishes = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of finishes) {
          for (const map of [material?.map, material?.normalMap, material?.roughnessMap]) {
            if (textures.has(map)) visible.add(map);
          }
        }
      });
      selected = visible;
      return Promise.all([...visible].map(map => textures.get(map).load()));
    },
    prefetchAlternates() {
      if (!prefetch) {
        const idle = typeof requestIdleCallback === 'function'
          ? callback => requestIdleCallback(callback, { timeout: 1100 })
          : callback => setTimeout(callback, 80);
        prefetch = Promise.resolve();
        for (const record of textures.values()) {
          if (!record.alternate) continue;
          prefetch = prefetch.then(() => record.pending ?? new Promise(resolve => {
            idle(() => resolve(record.load()));
          }));
        }
      }
      return prefetch;
    },
    get ready() {
      return Promise.all([...textures.values()].map(record => record.load()));
    },
  };
}
