// Keep the canvas sampling budget separate from material, lighting and postprocessing costs.
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|swrast|software|basic render|microsoft warp/i;
const DESKTOP = Object.freeze({
  stillRatio: 1.80, motionRatio: 1.35,
  stillPixels: 6_200_000, motionPixels: 3_800_000,
});
const MOBILE = Object.freeze({
  stillRatio: 1.65, motionRatio: 1.25,
  stillPixels: 3_400_000, motionPixels: 2_250_000,
});
const SOFTWARE = Object.freeze({
  stillRatio: 1.14, motionRatio: 1.02,
  stillPixels: 4_000_000, motionPixels: 2_450_000,
});
const MOTION_LEVELS = [1, 0.94, 0.87, 0.81];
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
  // Frame gaps and cold frames after idle do not describe continuous navigation.
  if (!moving || !Number.isFinite(now) || !Number.isFinite(ms) || ms < 5 || ms > 220) return state;
  if (now - state.lastSample > 240) {
    return { ...state, emaMs: 0, slow: 0, fast: 0, lastSample: now };
  }
  const emaMs = state.emaMs ? state.emaMs + (ms - state.emaMs) * 0.20 : ms;
  const slow = emaMs > 34 ? state.slow + (emaMs > 52 ? 2 : 1) : Math.max(0, state.slow - 2);
  const fast = emaMs < 19 ? state.fast + 1 : Math.max(0, state.fast - 3);
  let { level, lastChange } = state;
  if (level < 3 && slow >= 8 && now - lastChange >= 650) {
    level++;
    lastChange = now;
  } else if (level > 0 && fast >= 55 && now - lastChange >= 1_800) {
    level--;
    lastChange = now;
  }
  const changed = level !== state.level;
  return {
    level, emaMs, slow: changed ? 0 : Math.min(slow, 8), fast: changed ? 0 : Math.min(fast, 55),
    lastSample: now, lastChange,
  };
}

export function displayPlan({
  tier = 'auto', moving = false, dpr = 1, width = 1, height = 1,
  device = deviceProfile(), budget = createFrameBudget(), pixelBudget,
} = {}) {
  const preference = tier === 'lite' || tier === 'high' ? tier : 'auto';
  const native = natural(dpr, 1);
  const cssWidth = natural(width, 1);
  const cssHeight = natural(height, 1);
  const level = limit(Math.floor(natural(budget.level, 0)), 0, MOTION_LEVELS.length - 1);
  const hardware = device.software ? SOFTWARE : device.coarse ? MOBILE : DESKTOP;
  let ratioTarget = moving ? hardware.motionRatio : hardware.stillRatio;
  let pixels = moving ? hardware.motionPixels : hardware.stillPixels;

  if (preference === 'lite') {
    ratioTarget = moving ? 0.90 : 1.0;
    pixels = moving ? 1_950_000 : 3_200_000;
  } else if (preference === 'high') {
    if (!device.software) ratioTarget = moving ? Math.max(1.40, ratioTarget) : 2.0;
    pixels *= moving ? 1.20 : 1.35;
  } else if (moving && level) {
    const minimum = level === 3 && (device.software || device.coarse) ? 0.91 : 1.0;
    ratioTarget = Math.max(minimum, ratioTarget * MOTION_LEVELS[level]);
    pixels *= 1 - level * 0.06;
  }

  const maxPixels = Math.min(pixels, natural(pixelBudget, Infinity));
  const maxDimension = natural(device.maxTextureSize, 8192);
  const fit = Math.min(
    native, ratioTarget, Math.sqrt(maxPixels / (cssWidth * cssHeight)),
    maxDimension / Math.max(cssWidth, cssHeight),
  );
  // Quantize down so a steady budget never reallocates a slightly oversized buffer.
  const ratio = fit >= 0.02 ? Math.floor((fit + 1e-10) * 100) / 100 : fit;
  const pixelWidth = Math.max(1, Math.floor(cssWidth * ratio));
  const pixelHeight = Math.max(1, Math.floor(cssHeight * ratio));
  const economicalLighting = preference === 'lite' || device.software ||
    preference === 'auto' && (device.constrained || level >= 2);
  const lightingTier = economicalLighting ? 'lite' : preference;
  const geometryTier = preference === 'high' && device.software ? 'auto' : preference;
  // AO is composited at the active canvas resolution or skipped to preserve texture detail.
  const postProcess = !moving && !economicalLighting &&
    (!device.coarse || preference === 'high') &&
    pixelWidth * pixelHeight <= (preference === 'high' ? 3_100_000 : 2_450_000);
  return { ratio, pixelWidth, pixelHeight, lightingTier, geometryTier, postProcess };
}
