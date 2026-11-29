// Keep the canvas sampling budget separate from material, lighting and postprocessing costs.
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|swrast|software|basic render|microsoft warp/i;
const DESKTOP = Object.freeze({
  stillRatio: 1.78, motionRatio: 1.20,
  stillPixels: 5_200_000, motionPixels: 2_250_000,
});
const MOBILE = Object.freeze({
  stillRatio: 1.52, motionRatio: 1.00,
  stillPixels: 2_900_000, motionPixels: 1_180_000,
});
const SOFTWARE = Object.freeze({
  stillRatio: 1.14, motionRatio: 0.78,
  stillPixels: 2_400_000, motionPixels: 640_000,
});
const MOTION_LEVELS = [1, 0.86, 0.73, 0.62];
const natural = (value, fallback) => Number.isFinite(value) && value > 0 ? value : fallback;
const limit = (value, min, max) => Math.min(max, Math.max(min, value));

export function deviceProfile({
  rendererName = '', coarse = false, cores = 0, memory = 0, maxTextureSize = 8192,
} = {}) {
  const software = SOFTWARE_RENDERER.test(rendererName);
  const lowMemory = memory > 0 && memory <= 4;
  const fewerCores = cores > 0 && cores <= 4;
  const constrained = software || (coarse ? lowMemory || fewerCores : lowMemory && fewerCores);
  return {
    software,
    coarse: Boolean(coarse),
    constrained,
    maxTextureSize: Math.max(1, Math.floor(natural(maxTextureSize, 8192))),
  };
}

export function createFrameBudget() {
  return {
    level: 0, emaMs: 0, slow: 0, fast: 0,
    lastSample: -Infinity, lastChange: -Infinity,
  };
}

export function sampleFrameBudget(state, { ms, now, moving }) {
  // The scheduler marks fresh frames after idle as unsampled. Slow continuous frames still count.
  if (!moving || !Number.isFinite(now) || !Number.isFinite(ms) || ms < 5) return state;
  if (now - state.lastSample > Math.max(1400, ms + 250)) {
    return { ...state, emaMs: 0, slow: 0, fast: 0, lastSample: now };
  }
  const duration = Math.min(ms, 320);
  const emaMs = state.emaMs ? state.emaMs + (duration - state.emaMs) * 0.23 : duration;
  const slow = duration >= 90 ? state.slow + 4 : emaMs > 34 ? state.slow + 1 : Math.max(0, state.slow - 2);
  const fast = emaMs < 19 ? state.fast + 1 : Math.max(0, state.fast - 3);
  let { level, lastChange } = state;
  if (level < 3 && slow >= 7 && now - lastChange >= 420) {
    level++;
    lastChange = now;
  } else if (level > 0 && fast >= 55 && now - lastChange >= 1_800) {
    level--;
    lastChange = now;
  }
  const changed = level !== state.level;
  return {
    level, emaMs, slow: changed ? 0 : Math.min(slow, 7), fast: changed ? 0 : Math.min(fast, 55),
    lastSample: now, lastChange,
  };
}

export function displayPlan({
  tier = 'auto', moving = false, dpr = 1, width = 1, height = 1,
  device = deviceProfile(), budget = createFrameBudget(), pixelBudget,
} = {}) {
  const preference = ['lite', 'high', 'ultra'].includes(tier) ? tier : 'auto';
  const native = natural(dpr, 1);
  const cssWidth = natural(width, 1);
  const cssHeight = natural(height, 1);
  const level = limit(Math.floor(natural(budget.level, 0)), 0, MOTION_LEVELS.length - 1);
  const hardware = device.software ? SOFTWARE : device.coarse ? MOBILE : DESKTOP;
  let ratioTarget = moving ? hardware.motionRatio : hardware.stillRatio;
  let pixels = moving ? hardware.motionPixels : hardware.stillPixels;

  if (preference === 'lite') {
    ratioTarget = moving ? (device.software ? 0.69 : 0.82) : 1.0;
    pixels = moving ? Math.min(pixels, 950_000) : 2_500_000;
  } else if (preference === 'high' || preference === 'ultra') {
    const ultra = preference === 'ultra' && !device.software && !device.constrained;
    if (!device.software) ratioTarget = moving ? Math.max(ultra ? 1.30 : 1.25, ratioTarget) : ultra ? 2.35 : 2.0;
    pixels *= moving ? (ultra ? 1.22 : 1.20) : (ultra ? 1.65 : 1.35);
    if (ultra && !moving && !device.coarse) {
      // Slightly fewer supersampling pixels make room for GTAO, which contributes
      // more to realism than extra raster pixels at typical monitor sizes.
      pixels = Math.min(pixels, 6_900_000);
    }
  }
  if (moving && level) {
    const scale = MOTION_LEVELS[level];
    ratioTarget = Math.max(0.50, ratioTarget * scale);
    pixels *= Math.max(0.42, scale ** 2);
  }

  const maxPixels = Math.min(pixels, natural(pixelBudget, Infinity));
  const maxDimension = natural(device.maxTextureSize, 8192);
  // Give 1x desktop screens a sharper still frame without increasing walk cost.
  const canSupersample = !device.software && !device.coarse && !device.constrained;
  const dprCap = canSupersample
    ? Math.max(native,
      preference === 'ultra' ? (moving ? 1.35 : 2.35) :
      preference === 'high' ? (moving ? 1.3 : 2.0) : (moving ? 1 : 1.35))
    : native;
  const fit = Math.min(
    dprCap, ratioTarget, Math.sqrt(maxPixels / (cssWidth * cssHeight)),
    maxDimension / Math.max(cssWidth, cssHeight),
  );
  // Quantize down so a steady budget never reallocates a slightly oversized buffer.
  const ratio = fit >= 0.02 ? Math.floor((fit + 1e-10) * 100) / 100 : fit;
  const pixelWidth = Math.max(1, Math.floor(cssWidth * ratio));
  const pixelHeight = Math.max(1, Math.floor(cssHeight * ratio));
  const economicalLighting = preference === 'lite' || device.software || (preference === 'auto' && device.constrained);
  // Many local lights and AO are valuable for still images but costly while walking.
  const lightingTier = economicalLighting ? 'lite' : ((preference === 'high' || preference === 'ultra') && moving ? 'auto' : preference);
  const geometryTier = (preference === 'high' || preference === 'ultra') && device.software ? 'auto' : preference;
  const postProcess = !moving && !economicalLighting &&
    (preference === 'ultra' || preference === 'high' || (!device.coarse && !device.constrained && preference === 'auto')) &&
    pixelWidth * pixelHeight <= (preference === 'ultra' ? 7_000_000 : preference === 'high' ? 3_500_000 : 2_400_000);
  return { ratio, pixelWidth, pixelHeight, lightingTier, geometryTier, postProcess };
}
