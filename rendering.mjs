import { EffectComposer } from './vendor/post/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/post/postprocessing/RenderPass.js';
import { GTAOPass } from './vendor/post/postprocessing/GTAOPass.js';
import { OutputPass } from './vendor/post/postprocessing/OutputPass.js';

export function prepareRenderPipeline(THREE, renderer, scene, camera) {
  let composer;
  let drawScene;
  let ambientOcclusion;
  let failed = false;
  const supportsAO = renderer.extensions.has('EXT_color_buffer_float');
  const mobile = matchMedia('(pointer: coarse)').matches;
  let qualityTier = 'auto';
  const canPostprocess = () => supportsAO && qualityTier !== 'lite' && (qualityTier === 'high' || !mobile);

  function initialize() {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 });
    composer = new EffectComposer(renderer, target);
    composer.setPixelRatio(1);
    drawScene = new RenderPass(scene, camera);
    ambientOcclusion = new GTAOPass(scene, camera, 1, 1);
    ambientOcclusion.blendIntensity = 0.53;
    ambientOcclusion.updateGtaoMaterial({ radius: 0.43, distanceFallOff: 0.89, thickness: 0.68, scale: 1.03, samples: 12 });
    ambientOcclusion.updatePdMaterial({ radius: 5, samples: 10, lumaPhi: 8, depthPhi: 2.5, normalPhi: 5 });
    composer.addPass(drawScene);
    composer.addPass(ambientOcclusion);
    composer.addPass(new OutputPass());
  }

  return {
    render(view, quality) {
      if (canPostprocess() && !failed && quality) {
        try {
          if (!composer) initialize();
          drawScene.camera = view;
          ambientOcclusion.camera = view;
          const perspective = Number(view.isPerspectiveCamera === true);
          if (ambientOcclusion.gtaoMaterial.defines.PERSPECTIVE_CAMERA !== perspective) {
            ambientOcclusion.gtaoMaterial.defines.PERSPECTIVE_CAMERA = perspective;
            ambientOcclusion.gtaoMaterial.needsUpdate = true;
          }
          composer.render(0);
          return;
        } catch (error) {
          failed = true;
          renderer.setRenderTarget(null);
          console.warn('3D contact shadows switched to the standard renderer.', error);
        }
      }
      renderer.render(scene, view);
    },
    setTier(tier) { qualityTier = tier; },
    resize(width, height, exportImage = false) {
      if (!canPostprocess() || failed) return;
      try {
        if (!composer) initialize();
        const resolution = Math.min(1, (exportImage ? 2400 : 1440) / width, (exportImage ? 1580 : 940) / height);
        composer.setSize(Math.floor(width * resolution), Math.floor(height * resolution));
      } catch {
        failed = true;
        renderer.setRenderTarget(null);
      }
    },
  };
}

export function makeEnvironment(THREE, renderer) {
  // Studio and glazing-shaped sources retain the dynamic range of specular highlights.
  const width = 512;
  const height = 256;
  const data = new Uint16Array(width * height * 4);
  const lights = [
    [0.16, 0.43, 0.113, 0.177, 3.08, [1, 0.968, 0.918]],
    [0.64, 0.38, 0.097, 0.143, 1.59, [0.90, 0.954, 1]],
    [0.43, 0.24, 0.051, 0.071, 0.40, [1, 0.89, 0.76]],
    [0.87, 0.51, 0.13, 0.12, 0.32, [0.94, 0.886, 0.805]],
  ];
  const { toHalfFloat } = THREE.DataUtils;
  const smooth = (value, min, max) => THREE.MathUtils.smoothstep(value, min, max);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const v = y / height;
      const sky = 0.14 + 0.32 * smooth(1 - v, 0.22, 0.98);
      const haze = (0.017 * Math.sin(u * 20 + v * 3) + 0.022 * Math.cos(u * 9 - v * 11)) * smooth(1 - v, 0.26, 0.75);
      const rgb = [sky + haze, sky * 0.98 + haze, sky * (0.85 + 0.20 * (1 - v)) + haze];
      for (const [cx, cy, rx, ry, energy, spectrum] of lights) {
        const nx = Math.abs(u - cx) / rx;
        const ny = Math.abs(v - cy) / ry;
        const panel = (1 - smooth(nx, 0.86, 1.03)) * (1 - smooth(ny, 0.85, 1.045));
        if (panel < 0.001) continue;
        const dividers = 1 - 0.45 * (1 - smooth(Math.abs(nx - 0.332), 0.011, 0.027));
        const illumination = energy * panel * dividers * (1 - ny * 0.37);
        rgb[0] += illumination * spectrum[0];
        rgb[1] += illumination * spectrum[1];
        rgb[2] += illumination * spectrum[2];
      }
      const index = 4 * (y * width + x);
      data[index] = toHalfFloat(rgb[0]);
      data[index + 1] = toHalfFloat(rgb[1]);
      data[index + 2] = toHalfFloat(rgb[2]);
      data[index + 3] = toHalfFloat(1);
    }
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  try {
    const filter = new THREE.PMREMGenerator(renderer);
    try { return filter.fromEquirectangular(texture); }
    finally { filter.dispose(); }
  } finally { texture.dispose(); }
}
