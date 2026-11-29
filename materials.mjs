// The locally bundled wood, plaster and linen maps use CC0 scans from Poly Haven.
// The stone maps use CC0 ambientCG Marble006, Marble014, Marble016, Marble020,
// Marble024, Travertine009, Concrete019 and Concrete034.
export function createMaterials(THREE) {
  const loader = new THREE.TextureLoader();
  const pending = [];
  const textures = [];
  const coarsePointer = globalThis.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  let quality = 'auto';

  function anisotropy(grazing) {
    if (quality === 'lite') return grazing ? 2 : 1;
    if (quality === 'high') return grazing ? 8 : 4;
    if (coarsePointer) return grazing ? 4 : 2;
    return grazing ? 6 : 4;
  }

  function texture(name, colorMap = false, repeatU = 1, repeatV = repeatU, grazing = false) {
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
    map.anisotropy = anisotropy(grazing);
    pending.push(loaded);
    textures.push({ map, grazing });
    return map;
  }

  const physical = options => new THREE.MeshPhysicalMaterial(options);
  const standard = options => new THREE.MeshStandardMaterial(options);
  // The deck uses a 1.4 m UV grid. The oak tile spans two boards along its length.
  const floorTexture = (name, colorMap = false) => texture(name, colorMap, 1, 0.5, true);
  const oak = floorTexture('oak-light', true);
  const oakNormal = floorTexture('oak-normal');
  // The pale and natural finishes share their albedo and grain. Calibrate the tint in linear RGB.
  const naturalOak = new THREE.Color(0xab8761);
  const paleOak = new THREE.Color(0xb4aea4);
  naturalOak.setRGB(naturalOak.r / paleOak.r, naturalOak.g / paleOak.g, naturalOak.b / paleOak.b);
  const floorFinish = {
    normalMap: oakNormal,
    normalScale: new THREE.Vector2(0.51, 0.51),
    roughnessMap: floorTexture('oak-roughness'),
    roughness: 0.82,
    clearcoat: 0.13,
    clearcoatRoughness: 0.52,
    envMapIntensity: 0.52,
  };
  const stoneFinish = {
    roughness: 0.42,
    roughnessMap: texture('marble-roughness'),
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
      map: texture('oak-veneer', true),
      normalMap: texture('oak-veneer-normal'),
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: texture('oak-veneer-roughness'),
      roughness: 0.81,
      clearcoat: 0.09,
      clearcoatRoughness: 0.54,
      envMapIntensity: 0.5,
    }),
    walnut: physical({
      map: texture('walnut', true),
      normalMap: texture('walnut-normal'),
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.57,
      clearcoat: 0.07,
      clearcoatRoughness: 0.57,
      envMapIntensity: 0.45,
    }),
    plaster: standard({
      map: texture('plaster', true),
      normalMap: texture('plaster-normal'),
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughnessMap: texture('plaster-roughness'),
      roughness: 0.99,
      envMapIntensity: 0.47,
    }),
    fabric: physical({
      map: texture('linen', true, 2),
      normalMap: texture('linen-normal', false, 2),
      normalScale: new THREE.Vector2(0.49, 0.49),
      color: 0xefebe2,
      roughnessMap: texture('linen-roughness', false, 2),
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
      normalMap: texture('sand-normal'),
      normalScale: new THREE.Vector2(0.39, 0.39),
      roughnessMap: texture('sand-roughness'),
      roughness: 0.97,
      envMapIntensity: 0.61,
    }),
    limestone: standard({
      map: texture('limestone', true),
      normalMap: texture('limestone-normal'),
      normalScale: new THREE.Vector2(0.27, 0.27),
      roughness: 0.78,
      envMapIntensity: 0.56,
    }),
    balconyStone: standard({
      // Two 600 mm tiles per direction in a single painted stone atlas.
      map: texture('balcony-stone', true, 0.5, 0.5, true),
      normalMap: texture('balcony-normal', false, 0.5, 0.5, true),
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
      if (quality === tier) return;
      quality = tier;
      for (const { map, grazing } of textures) {
        const samples = anisotropy(grazing);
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
