import { balconyLevel, ceilingHeight, partitions, planCenter, renderPlan, roomDetails, sourceDimensions, withinPlan, zoneAt } from './plan.mjs?rev=20261129-layout2';
import { designs, zones, loadStudio, storeStudio, normalizeStudio } from './studio.mjs?rev=20261129-layout2';
import { createStudioTools, planForExport } from './studio-tools.mjs';
import { createMeasurement } from './measurement.mjs';
import { createFrameBudget, deviceProfile, displayPlan, sampleFrameBudget } from './display-quality.mjs';
import { createDetailEditor } from './detail-editor.mjs';
import { featureViews } from './feature-views.mjs?rev=20261129-layout2';

const byId = id => document.getElementById(id);
const viewport = byId('viewport') ?? byId('stage');
const host = byId('scene-host') ?? byId('scene') ?? viewport;
const loading = byId('loading') ?? byId('load-status');
const errorState = byId('error-state');
const planHost = byId('plan-host');
const compareHost = byId('compare-host');
const galleryHost = byId('gallery-host');
const motionSettleMs = 320;
const tourStopMs = 4500;
renderPlan(byId('mini-plan-host'), true);
renderPlan(planHost);

initialize().catch(error => {
  console.error(error);
  if (loading) loading.hidden = true;
  if (errorState) errorState.hidden = false;
  byId('detail-shortcut')?.setAttribute('disabled', '');
  if (byId('detail-tools')) byId('detail-tools').hidden = true;
  function showFallback(mode) {
    document.body.dataset.mode = mode;
    viewport.dataset.mode = mode;
    host.hidden = true;
    if (planHost) planHost.hidden = mode !== 'plan';
    if (galleryHost) galleryHost.hidden = mode !== 'gallery';
    if (errorState) errorState.hidden = true;
    document.querySelectorAll('.view-toggle button').forEach(button => {
      const active = button.dataset.mode === mode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }
  function showUnavailable() {
    document.body.dataset.mode = 'walk';
    viewport.dataset.mode = 'walk';
    host.hidden = false;
    if (planHost) planHost.hidden = true;
    if (galleryHost) galleryHost.hidden = true;
    if (errorState) errorState.hidden = false;
    for (const button of document.querySelectorAll('.view-toggle button')) {
      const active = button.dataset.mode === 'walk';
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }
  for (const control of document.querySelectorAll('[data-gallery-room], #mode-walk, #mode-overview, #mode-compare')) {
    control.addEventListener('click', showUnavailable);
  }
  byId('mode-plan')?.addEventListener('click', () => showFallback('plan'));
  byId('mode-gallery')?.addEventListener('click', () => showFallback('gallery'));
  if (!errorState && viewport) {
    const note = document.createElement('p');
    note.className = 'scene-status';
    note.textContent = '3D zobrazenie sa nepodarilo spustiť. Skús aktuálny Chrome, Edge alebo Safari so zapnutou hardvérovou akceleráciou.';
    viewport.append(note);
  }
});

async function initialize() {
  const { settings, saved } = loadStudio();
  const requestedQuality = new URLSearchParams(location.search).get('kvalita');
  if (['auto', 'high', 'ultra', 'lite'].includes(requestedQuality)) settings.quality = requestedQuality;
  function updateQualityLink() {
    if (!requestedQuality || location.protocol === 'file:' || !globalThis.history?.replaceState) return;
    const url = new URL(location.href);
    url.searchParams.set('kvalita', settings.quality);
    history.replaceState(history.state, '', url);
  }
  const [THREE, { createMaterials }, { buildArchitecture },
    { furnishLiving }, { furnishRooms }, { buildExterior }, { prepareRenderPipeline, prepareMotionMaterials, makeEnvironment }] = await Promise.all([
    import('./vendor/three.module.min.js'),
    import('./materials.mjs'),
    import('./architecture.mjs?rev=20261129-layout2'),
    import('./living.mjs?rev=20261129-layout2'),
    import('./rooms.mjs?rev=20261129-layout2'),
    import('./exterior.mjs'),
    import('./rendering.mjs'),
  ]);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const gl = renderer.getContext?.();
  const rendererHint = gl?.getExtension('WEBGL_debug_renderer_info');
  const machine = rendererHint ? String(gl.getParameter(rendererHint.UNMASKED_RENDERER_WEBGL)) : '';
  const device = deviceProfile({
    rendererName: machine,
    coarse: matchMedia('(pointer: coarse)').matches,
    cores: navigator.hardwareConcurrency,
    memory: navigator.deviceMemory,
    maxTextureSize: renderer.capabilities?.maxTextureSize,
  });
  let effectiveTier;
  let geometryTier;
  let samplingTier;
  let budgetLights = false;
  let rasterRatio = -1;
  let rasterWidth = 0;
  let rasterHeight = 0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // AgX desaturated the pale textiles into flat white. ACES retains deeper
  // midtone contrast in linen, wood and stone without overexposing the windows.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.domElement.setAttribute('aria-label', 'Interaktívny 3D model bytu');
  renderer.domElement.setAttribute('role', 'img');
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const world = new THREE.Group();
  const exterior = new THREE.Group();
  scene.add(world, exterior);
  const environment = !device.software && renderer.extensions.has('EXT_color_buffer_float') ? makeEnvironment(THREE, renderer) : null;
  if (environment) scene.environment = environment.texture;
  scene.environmentIntensity = 0.37;
  const skyDay = new THREE.Color('#c2cbd0');
  const skyEvening = new THREE.Color('#232c48');
  const skySoft = new THREE.Color('#c7cdd0');
  const stageColor = new THREE.Color('#867e71');
  scene.background = skyDay.clone();

  const materials = createMaterials(THREE, {
    maxAnisotropy: renderer.capabilities?.getMaxAnisotropy?.(),
    deferAlternates: true,
    onTextureReady: invalidateFrame,
  });
  const obstacles = [];
  const interactions = [];
  const interactables = new WeakMap();
  const interactionRay = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let renderDirty = true;
  let raf = 0;
  let sceneReady = false;
  let runningFrame = false;
  let lostContext = false;
  let lastFrame = null;
  let settleTimer = 0;
  let shadowPending = false;
  let cameraDirty = false;

  function requestFrame() {
    if (!sceneReady || lostContext || runningFrame || raf || document.hidden) return;
    clearTimeout(settleTimer);
    settleTimer = 0;
    raf = requestAnimationFrame(render);
  }

  function invalidateFrame() {
    renderDirty = true;
    requestFrame();
  }
  const bathroom = [];
  const lamps = [];
  const ctx = {
    THREE,
    scene: world,
    materials,
    block(x0, z0, x1, z1) {
      const obstacle = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
      obstacles.push(obstacle);
      return obstacle;
    },
    invalidate() {
      invalidateFrame();
      renderer.shadowMap.needsUpdate = true;
    },
    avoidDoorSweep([x0, z0, x1, z1]) {
      return playerX >= x0 && playerX <= x1 && playerZ >= z0 && playerZ <= z1;
    },
    interactive(anchor, entry) {
      interactions.push(entry);
      interactables.set(anchor, entry);
    },
    lamp(light) {
      lamps.push({ light, base: light.intensity, color: light.color.clone() });
      if (!light.parent) world.add(light);
    },
    bathSwap(mesh, navy, wine = mesh.material, sand = wine, zone = 'bathroom') {
      bathroom.push({ mesh, navy, wine, sand, zone });
    },
  };
  const architecture = buildArchitecture(ctx);
  const living = furnishLiving(ctx);
  const rooms = furnishRooms(ctx);
  const outside = buildExterior(THREE, exterior);

  const ambient = new THREE.HemisphereLight('#f1f0ea', '#6c5b50', 0.55);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight('#ffead5', 2.25);
  sun.position.set(5.0, 6.1, -15.8);
  sun.target.position.set(5.0, 0.5, -0.05);
  sun.castShadow = true;
  let shadowResolution = Math.min(2048, device.maxTextureSize);
  sun.shadow.mapSize.set(shadowResolution, shadowResolution);
  Object.assign(sun.shadow.camera, { left: -8.2, right: 8.2, top: 6.9, bottom: -6.9, near: 0.5, far: 30 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.013;
  sun.shadow.radius = 2.2;
  scene.add(sun, sun.target);

  function bounce(color, watts, x, y, z, range) {
    const light = new THREE.PointLight(color, watts, range, 2);
    light.position.set(x, y, z);
    world.add(light);
    return light;
  }
  const livingBounce = bounce('#f6f1e7', 0, 2.04, 2.1, 0.45, 5.4);
  const kitchenBounce = bounce('#f5eee4', 0, 2.17, 2.15, 3.15, 4.7);
  const bedBounce = bounce('#f4f1e9', 0, 7.24, 2.23, -3.54, 5.0);
  const bathBounce = bounce('#ffe4c6', 18, 5.77, 2.48, 2.30, 3.2);
  const wcBounce = bounce('#fff1dc', 7, 6.76, 2.47, 0.57, 2.35);
  const hallBounce = bounce('#ffe8cd', 10, 5.22, 2.48, 4.13, 3.1);
  const roomBounces = [
    ['living', livingBounce, 11, 4], ['kitchen', kitchenBounce, 8.5, 7],
    ['bedroom', bedBounce, 10, 4], ['bathroom', bathBounce, 8.5, 8.5], ['wc', wcBounce, 5, 5], ['hall', hallBounce, 5, 7],
  ];
  const roomFill = bounce('#edf0eb', 0, 2.04, 2.1, 0.45, 5.4);
  const adjacentFill = bounce('#edf0eb', 0, 5, 2.1, 4, 4.2);
  roomFill.visible = false;
  adjacentFill.visible = false;
  const secondaryZones = {
    living: 'kitchen', kitchen: 'living', bedroom: 'hall', bathroom: 'hall',
    wc: 'hall', hall: 'kitchen', balcony: 'bedroom',
  };
  const bounceByZone = new Map(roomBounces.map(([zone, light]) => [zone, light]));
  const lampAmountByZone = new Map();

  // Window-facing reflections on metals come from this neutral studio environment.
  const walkCamera = new THREE.PerspectiveCamera(52, 1, 0.07, 84);
  walkCamera.rotation.order = 'YXZ';
  const planCamera = new THREE.OrthographicCamera(-7, 7, 4.5, -4.5, 0.1, 80);
  const tour = [
    { id: 'living', x: 3.65, z: 2.74, lookX: 1.50, lookZ: 0.70, pitch: -0.10 },
    { id: 'kitchen', x: 3.60, z: 3.22, lookX: 1.37, lookZ: 4.09, pitch: -0.107 },
    // Stand away from the desk lamp; the previous shot exaggerated its size
    // because the lens was only half a metre away from the work area.
    { id: 'bedroom', x: 8.46, z: -3.22, lookX: 6.23, lookZ: -2.64, pitch: -0.078 },
    { id: 'bathroom', x: 5.62, z: 1.76, lookX: 6.07, lookZ: 2.78, pitch: -0.12 },
    { id: 'wc', x: 6.57, z: 0.305, lookX: 6.69, lookZ: 1.12, pitch: -0.20 },
    { id: 'hall', x: 4.90, z: 4.36, lookX: 5.58, lookZ: 3.85, pitch: -0.06 },
    { id: 'balcony', x: 6.92, z: -4.80, lookX: 9.39, lookZ: -5.86, pitch: -0.058 },
  ];
  const views = new Map(tour.map(view => [view.id, view]));
  const planTarget = new THREE.Vector3(planCenter[0], 0.08, planCenter[1]);
  const pipeline = prepareRenderPipeline(THREE, renderer, scene, walkCamera);
  const renderSimplified = device.constrained ? prepareMotionMaterials(THREE, world) : null;
  const viewFrustum = new THREE.Frustum();
  const projectionView = new THREE.Matrix4();
  const exteriorPortals = partitions.flatMap(([axis, fixed, , , thickness, openings]) => {
    const edge = thickness / 2 + 0.08;
    return openings.filter(([, , type]) => ['window', 'fixed-glass', 'balcony'].includes(type)).map(([from, to]) => {
      const min = axis === 'x' ? [from - 0.08, 0, fixed - edge] : [fixed - edge, 0, from - 0.08];
      const max = axis === 'x' ? [to + 0.08, ceilingHeight, fixed + edge] : [fixed + edge, ceilingHeight, to + 0.08];
      return new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max));
    });
  });
  const featureBar = byId('feature-views');
  let featureRoom;
  let activeFeature;
  const orbit = { angle: 0.27, pitch: 1.01, zoom: 1 };
  const keys = new Set();
  const heldTouch = new Map();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let mode = 'walk';
  let visualMode = 'walk';
  let captureInProgress = false;
  let yaw = 0;
  let pitch = 0;
  let playerX = 0;
  let playerZ = 0;
  let lastRoom = '';
  let drag = null;
  const touchPoints = new Map();
  let tourPlaying = false;
  let tourTimer = 0;
  let tourIndex = 0;
  let evening = 0;
  let eveningTarget = 0;
  let cloudy = 0;
  let cloudyTarget = 0;
  let lastMotion = -Infinity;
  let lastQuality = false;
  let renderedMoving;
  let frameWidth = 1;
  let frameHeight = 1;
  let frameBudget = createFrameBudget();
  const remembers = () => storeStudio(settings, saved);
  const measurements = createMeasurement({
    THREE, planHost, stage: viewport, layer: byId('measure-layer'), result: byId('measure-result'),
    hud: byId('measure-hud'), toggle: byId('measure-toggle'), clear: byId('measure-clear'),
    getMode: () => mode, getCamera: () => visualMode === 'overview' ? planCamera : walkCamera,
    getObjects: () => world, invalidate: () => { invalidateFrame(); },
  });
  let studio;
  const roomPoint = new THREE.Vector3();
  const warmLamp = new THREE.Color('#ffce9a');
  const neutralLamp = new THREE.Color('#eaf0f3');

  function getFixtures(zone) {
    const options = new Map([[`lamp-main-${zone}`, { id: `lamp-main-${zone}`, label: 'Hlavné osvetlenie' }]]);
    for (const { light } of lamps) {
      const fixture = light.userData.fixture;
      if (fixture?.zone === zone) options.set(fixture.id, { id: fixture.id, label: light.name });
    }
    return [...options.values()];
  }

  function currentFurniture() {
    const common = (living.getFurniture?.() ?? []).map(piece => ({ ...piece, room: piece.id === 'dining' ? 'kitchen' : 'living' }));
    return [...common, ...(rooms.getFurniture?.() ?? []), ...(architecture.getFurniture?.() ?? [])];
  }

  const viewAlias = value => ({ bed: 'bedroom', bath: 'bathroom' })[value] ?? value;
  const picker = {
    mode: [...document.querySelectorAll('button[data-mode], #mode-walk, #mode-overview, #mode-plan')],
    design: [...document.querySelectorAll('button[data-design]')],
    room: [...document.querySelectorAll('button[data-room]')],
    floor: [...document.querySelectorAll('button[data-floor]')],
    bath: [...document.querySelectorAll('button[data-bath]')],
    light: [...document.querySelectorAll('button[data-light]')],
  };

  function modeFor(button) {
    if (button.id === 'mode-gallery' || button.dataset.mode === 'gallery') return 'gallery';
    if (button.id === 'mode-compare' || button.dataset.mode === 'compare') return 'compare';
    if (button.id === 'mode-plan' || button.dataset.mode === 'plan') return 'plan';
    if (button.id === 'mode-walk' || button.dataset.mode === 'walk') return 'walk';
    return 'overview';
  }

  function select(key, value) {
    picker[key].forEach(button => {
      let buttonValue = button.dataset[key];
      if (key === 'mode') buttonValue = modeFor(button);
      if (key === 'room') buttonValue = viewAlias(buttonValue);
      if (key === 'bath' && buttonValue === 'burgundy') buttonValue = 'wine';
      const isActive = buttonValue === value;
      button.classList.toggle('is-active', isActive);
      button.classList.toggle('selected', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
  }

  function lighting(amount, soft = cloudy, prefs = settings) {
    const studioView = visualMode === 'overview';
    sun.intensity = THREE.MathUtils.lerp(studioView ? 1.65 : 2.08 - 1.16 * soft, 0.055, amount);
    sun.color.setRGB(1 - soft * 0.05, 0.928 + soft * 0.047, 0.818 + soft * 0.158 + 0.065 * amount, THREE.SRGBColorSpace);
    // Lower flat hemisphere fill: directional window light must define actual
    // material shape, seams and contact shadows instead of washing everything out.
    ambient.intensity = THREE.MathUtils.lerp(
      0.45 + 0.19 * soft + (studioView ? 0.26 : 0) + (budgetLights ? 0.15 : 0),
      budgetLights ? 0.46 : 0.28, amount);
    scene.environmentIntensity = THREE.MathUtils.lerp(0.36 + 0.15 * soft, 0.20, amount);
    const lightStrength = prefs.level / 100;
    for (const [key, bounce, day, night] of roomBounces) {
      // The previous eleven-watt daytime bounces turned fabrics into paper-
      // white surfaces. Preserve gentle bounce light without erasing contours.
      const nominal = THREE.MathUtils.lerp(day * 0.39, night * 0.92, amount);
      bounce.intensity = prefs.fixtureOff[key] || prefs.fixtureOff[`lamp-main-${key}`]
        ? nominal * (1 - amount) * 0.32 : nominal * lightStrength;
      bounce.color.copy(neutralLamp).lerp(warmLamp, prefs.warmth / 100 * (0.31 + amount * 0.48));
    }
    lampAmountByZone.clear();
    for (const entry of lamps) {
      const { light, base, color } = entry;
      const fixture = light.userData.fixture;
      if (entry.zone === undefined) {
        if (!fixture?.zone) light.getWorldPosition(roomPoint);
        entry.zone = fixture?.zone ?? roomAt(roomPoint.x, roomPoint.z);
      }
      const allowed = !prefs.fixtureOff[entry.zone] && !prefs.fixtureOff[fixture?.id];
      light.intensity = allowed ? base * lightStrength * (0.31 + soft * 0.11 + amount * 0.64) : 0;
      const emitter = light.userData.emitter;
      if (emitter) emitter.material.emissiveIntensity = allowed ? emitter.strength * lightStrength : 0;
      light.color.copy(color).lerp(prefs.warmth >= 50 ? warmLamp : neutralLamp, Math.abs(prefs.warmth - 50) / 80);
      lampAmountByZone.set(entry.zone, (lampAmountByZone.get(entry.zone) ?? 0) + light.intensity);
    }
    updateRoomFill(prefs);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(0.96 + soft * 0.055, 0.88, amount);
    outside.setEvening(amount, soft);
    scene.background.copy(studioView ? stageColor : skyDay);
    if (!studioView) scene.background.lerp(skySoft, soft).lerp(skyEvening, amount);
    invalidateFrame();
  }

  function positionFill(fill, zone, prefs, weight) {
    const source = bounceByZone.get(zone);
    if (!source || prefs.fixtureOff[zone]) { fill.intensity = 0; return; }
    fill.position.copy(source.position);
    fill.color.copy(source.color);
    fill.distance = source.distance;
    fill.intensity = (source.intensity * 0.78 + (lampAmountByZone.get(zone) ?? 0) * 0.36) * weight;
  }

  function updateRoomFill(prefs = settings, zone = roomAt(playerX, playerZ), overview = visualMode === 'overview') {
    if (effectiveTier === 'high' || effectiveTier === 'ultra') return;
    positionFill(roomFill, overview ? 'living' : zone, prefs, budgetLights ? 1 : 1.06);
    if (!budgetLights) positionFill(adjacentFill, overview ? 'bedroom' : secondaryZones[zone], prefs, 0.83);
  }

  function roomProfile(prefs, zone) { return prefs.overrides[zone] ?? prefs.design; }

  function loadVisibleTextures() {
    return materials.readyForScene?.(world) ?? materials.ready;
  }

  function applyFinishes(prefs) {
    architecture.setFloor(prefs.floor);
    for (const zone of ['living', 'kitchen', 'bedroom', 'hall']) {
      if (prefs.overrides[zone]) architecture.setFloor(designs[prefs.overrides[zone]].floor, zone);
    }
    for (const surface of bathroom) {
      const theme = prefs.overrides[surface.zone];
      const finish = theme ? designs[theme].bath : prefs.bath;
      surface.mesh.material = surface[finish] ?? surface.wine;
    }
    applyDetails(prefs);
  }

  function applyDetails(prefs) {
    const values = prefs.details;
    architecture.applyDetails?.(values);
    living.applyDetails?.(values, roomProfile(prefs, 'kitchen'));
    living.applyLoungeDetails?.(values);
    rooms.applyDetails?.(values);
    if (sceneReady && !captureInProgress) {
      lastMotion = performance.now();
      void loadVisibleTextures();
    }
    rooms.refreshReflections?.();
    invalidateFrame();
  }

  function applyScene(prefs) {
    architecture.setDesign(prefs.design);
    for (const zone of ['living', 'kitchen']) {
      living.setDesign(roomProfile(prefs, zone), zone, { resetLayout: zone === 'living', deferDetails: true });
    }
    for (const zone of ['bedroom', 'bathroom', 'wc', 'hall']) rooms.setDesign(roomProfile(prefs, zone), zone, { resetLayout: zone === 'bedroom' });
    for (const [piece, position] of Object.entries(prefs.furniture)) {
      if (piece === 'bed') rooms.setFurniture?.(piece, position);
      else living.setFurniture?.(piece, position);
    }
    for (const piece of currentFurniture()) {
      if (!piece.models?.length) continue;
      const selected = prefs.furnitureModels[piece.id] ?? piece.defaultModel;
      if (selected) setSceneFurnitureModel(piece, selected);
    }
    applyFinishes(prefs);
    lighting(evening, cloudy, prefs);
    renderer.shadowMap.needsUpdate = true;
  }

  function refreshControls() {
    select('design', settings.design);
    select('floor', settings.floor);
    select('bath', settings.overrides.bathroom ? designs[settings.overrides.bathroom].bath : settings.bath);
    select('light', settings.light);
    studio?.sync();
    detailEditor?.sync();
    void refreshBudget();
  }

  function keepPlayerClear() {
    if (mode === 'walk' && !clearAt(playerX, playerZ)) jump(roomAt(playerX, playerZ), false);
  }

  function applyDesign() {
    applyScene(settings);
    keepPlayerClear();
    refreshControls();
    remembers();
  }

  function changeFinish(key, value) {
    settings[key] = value;
    if (key === 'bath') delete settings.overrides.bathroom;
    if (key === 'floor') applyFinishes(settings);
    else { applyScene(settings); keepPlayerClear(); }
    refreshControls();
    remembers();
  }

  function setLight(initial = false) {
    eveningTarget = settings.light === 'evening' ? 1 : 0;
    cloudyTarget = settings.light === 'soft' ? 1 : 0;
    select('light', settings.light);
    if (initial || reducedMotion.matches) {
      evening = eveningTarget;
      cloudy = cloudyTarget;
      lighting(evening, cloudy);
    }
    rooms.refreshReflections?.();
    invalidateFrame();
    if (!initial) remembers();
  }

  function setMode(newMode) {
    mode = newMode;
    if (mode === 'walk' || mode === 'overview') visualMode = mode;
    document.body.dataset.mode = mode;
    viewport.dataset.mode = mode;
    host.hidden = mode === 'plan' || mode === 'compare' || mode === 'gallery';
    if (planHost) planHost.hidden = mode !== 'plan';
    if (compareHost) compareHost.hidden = mode !== 'compare';
    if (galleryHost) galleryHost.hidden = mode !== 'gallery';
    keys.clear();
    heldTouch.clear();
    architecture.setOverview(visualMode === 'overview');
    living?.setOverview?.(visualMode === 'overview');
    rooms?.setOverview?.(visualMode === 'overview');
    exterior.visible = visualMode === 'walk';
    lighting(evening);
    select('mode', mode);
    viewport.classList.toggle('is-overview', mode === 'overview');
    document.body.classList.toggle('is-overview', mode === 'overview');
    const touchControls = byId('touch-controls');
    if (touchControls) touchControls.hidden = mode !== 'walk';
    if (mode !== 'walk') stopTour();
    renderer.shadowMap.needsUpdate = true;
    if (document.pointerLockElement) document.exitPointerLock();
    measurements.syncMode();
    updateCamera();
    syncFeatureView();
    if (mode === 'compare') studio?.startCompare();
    if (sceneReady && (mode === 'walk' || mode === 'overview')) void loadVisibleTextures();
  }

  function clearAt(x, z, collision = obstacles) {
    if (!withinPlan(x, z)) return false;
    const radius = 0.154;
    for (const [x0, z0, x1, z1] of collision) {
      const dx = x - THREE.MathUtils.clamp(x, x0, x1);
      const dz = z - THREE.MathUtils.clamp(z, z0, z1);
      if (dx * dx + dz * dz < radius * radius) return false;
    }
    return true;
  }

  function safePoint(view, collision) {
    if (roomAt(view.x, view.z) === view.id && clearAt(view.x, view.z, collision)) return [view.x, view.z];
    for (let ring = 1; ring <= 26; ring++) {
      for (let p = 0; p < 16; p++) {
        const a = p * Math.PI / 8;
        const x = view.x + Math.cos(a) * ring * 0.10;
        const z = view.z + Math.sin(a) * ring * 0.10;
        if (roomAt(x, z) === view.id && clearAt(x, z, collision)) return [x, z];
      }
    }
    const alternative = tour.find(point => clearAt(point.x, point.z, collision));
    return alternative ? [alternative.x, alternative.z] : [view.x, view.z];
  }

  const roomAt = zoneAt;

  function jump(id, fade = true) {
    const view = views.get(id);
    if (!view) return;
    if (mode !== 'walk') setMode('walk');
    activeFeature = undefined;
    updateProjection();
    [playerX, playerZ] = safePoint(view);
    yaw = Math.atan2(playerX - view.lookX, playerZ - view.lookZ);
    pitch = view.pitch;
    if (sceneReady) lastMotion = performance.now();
    if (fade && !reducedMotion.matches) renderer.domElement.animate?.([{ opacity: 0.2 }, { opacity: 1 }], { duration: 250, easing: 'ease-out' });
    updateCamera();
    syncFeatureView();
  }

  function inspectFeature(room, id) {
    const view = featureViews[room]?.find(feature => feature.id === id);
    if (!view) { jump(room); return; }
    stopTour();
    if (mode !== 'walk') setMode('walk');
    [playerX, playerZ] = safePoint({ id: room, x: view.x, z: view.z });
    const [lookX, lookY, lookZ] = view.target;
    yaw = Math.atan2(playerX - lookX, playerZ - lookZ);
    pitch = Math.atan2(lookY - view.eye, Math.hypot(playerX - lookX, playerZ - lookZ));
    activeFeature = view;
    lastMotion = performance.now();
    updateProjection();
    updateCamera();
    syncFeatureView();
  }

  function syncFeatureView() {
    if (!featureBar) return;
    const room = mode === 'walk' ? roomAt(playerX, playerZ) : undefined;
    const features = featureViews[room];
    featureBar.hidden = !features;
    if (!features) return;
    if (featureRoom !== room) {
      featureRoom = room;
      const title = document.createElement('span');
      title.className = 'feature-view-label';
      title.textContent = 'Detailné pohľady';
      const buttons = [{ id: '', label: 'Celá miestnosť' }, ...features].map(({ id, label }) => {
        const button = document.createElement('button');
        button.className = 'feature-view-btn';
        button.type = 'button';
        button.dataset.featureView = id;
        button.textContent = label;
        button.setAttribute('aria-controls', viewport.id);
        button.addEventListener('click', () => inspectFeature(room, id));
        return button;
      });
      featureBar.replaceChildren(title, ...buttons);
    }
    const selected = activeFeature?.id ?? '';
    for (const button of featureBar.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.featureView === selected));
    }
  }

  function previewDetail(zone, { walkOnly = false, scroll = false } = {}) {
    if (walkOnly && mode !== 'walk') return;
    stopTour();
    const active = roomAt(playerX, playerZ);
    const target = zone === 'surfaces' ? (mode === 'walk' && active !== 'balcony' ? active : 'living') : zone;
    const closeUp = featureViews[target]?.[0];
    if (scroll && closeUp) inspectFeature(target, closeUp.id);
    else jump(target, false);
    if (scroll) viewport.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }

  function updateRoom() {
    const actual = roomAt(playerX, playerZ);
    if (actual === lastRoom) return;
    lastRoom = actual;
    updateRoomFill();
    const label = byId('current-room');
    if (label) label.textContent = roomDetails[actual].name;
    const activeRoom = actual === 'kitchen' && !picker.room.some(button => button.dataset.room === 'kitchen') ? 'living' : actual;
    select('room', activeRoom);
    syncFeatureView();
    for (const zone of document.querySelectorAll('[data-map-zone]')) {
      const active = viewAlias(zone.dataset.mapZone) === activeRoom;
      zone.classList.toggle('active', active);
      zone.classList.toggle('is-active', active);
    }
  }

  function updateCamera() {
    cameraDirty = false;
    if (mode === 'walk') {
      walkCamera.position.set(playerX, (activeFeature?.eye ?? 1.59) + (roomAt(playerX, playerZ) === 'balcony' && playerZ < -4.435 ? balconyLevel : 0), playerZ);
      walkCamera.rotation.set(pitch, yaw, 0, 'YXZ');
      updateRoom();
      const position = byId('map-player') ?? byId('map-position');
      const heading = byId('map-heading');
      if (position) {
        const rotate = `rotate(${-yaw * 180 / Math.PI})`;
        position.setAttribute('transform', `translate(${playerX} ${playerZ})${heading ? '' : ` ${rotate}`}`);
        if (heading) heading.setAttribute('transform', rotate);
      }
    } else if (mode === 'overview') {
      const radius = 16.0;
      planCamera.position.set(
        planTarget.x + radius * Math.cos(orbit.pitch) * Math.sin(orbit.angle),
        planTarget.y + radius * Math.sin(orbit.pitch),
        planTarget.z + radius * Math.cos(orbit.pitch) * Math.cos(orbit.angle),
      );
      planCamera.lookAt(planTarget);
      updateProjection();
    }
    measurements.update();
    invalidateFrame();
  }

  function updateProjection() {
    const aspect = frameWidth / frameHeight;
    walkCamera.aspect = aspect;
    walkCamera.fov = activeFeature ? activeFeature.fov + (aspect < 1 ? 9 : 0) : aspect < 1 ? 59 : 49;
    walkCamera.updateProjectionMatrix();
    const span = Math.max(5.90, 7.20 / Math.max(aspect, 0.4)) / orbit.zoom;
    planCamera.left = -span * aspect;
    planCamera.right = span * aspect;
    planCamera.bottom = -span;
    planCamera.top = span;
    planCamera.updateProjectionMatrix();
  }

  function onResize() {
    const bounds = viewport.getBoundingClientRect();
    frameWidth = Math.max(1, Math.round(bounds.width));
    frameHeight = Math.max(1, Math.round(bounds.height));
    if (!captureInProgress && !lostContext) {
      applyDisplay(planForRender(performance.now() - lastMotion < motionSettleMs));
    }
    updateProjection();
    measurements.update();
    invalidateFrame();
  }

  function adjustZoom(factor) {
    const zoom = THREE.MathUtils.clamp(orbit.zoom * factor, 0.65, 2.0);
    if (zoom === orbit.zoom) return;
    orbit.zoom = zoom;
    lastMotion = performance.now();
    cameraDirty = true;
    invalidateFrame();
  }

  function hasWalkingInput() {
    if (heldTouch.size) return true;
    for (const key of keys) if (key !== 'ShiftLeft' && key !== 'ShiftRight') return true;
    return false;
  }

  function move(dt, now = performance.now()) {
    if (!keys.size && !heldTouch.size) return;
    let forward = keys.has('KeyW') || keys.has('ArrowUp');
    let back = keys.has('KeyS') || keys.has('ArrowDown');
    let right = keys.has('KeyD') || keys.has('ArrowRight');
    let left = keys.has('KeyA') || keys.has('ArrowLeft');
    for (const action of heldTouch.values()) {
      forward ||= action === 'forward';
      back ||= action === 'back';
      right ||= action === 'right';
      left ||= action === 'left';
    }
    const advance = Number(forward) - Number(back);
    const strafe = Number(right) - Number(left);
    if (advance === 0 && strafe === 0) return;
    const pace = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.55 : 1.66) * dt / Math.hypot(advance, strafe);
    const parts = Math.max(1, Math.ceil(Math.hypot(advance, strafe) * pace / 0.105));
    const x = (Math.cos(yaw) * strafe - Math.sin(yaw) * advance) * pace / parts;
    const z = (-Math.sin(yaw) * strafe - Math.cos(yaw) * advance) * pace / parts;
    const startX = playerX;
    const startZ = playerZ;
    for (let step = 0; step < parts; step++) {
      if (clearAt(playerX + x, playerZ)) playerX += x;
      if (clearAt(playerX, playerZ + z)) playerZ += z;
    }
    if (playerX === startX && playerZ === startZ) return;
    if (activeFeature) {
      activeFeature = undefined;
      updateProjection();
      syncFeatureView();
    }
    lastMotion = now;
    cameraDirty = true;
    invalidateFrame();
  }

  const tourButton = byId('tour-toggle');
  function setTourButton() {
    if (!tourButton) return;
    tourButton.setAttribute('aria-pressed', String(tourPlaying));
    tourButton.classList.toggle('is-active', tourPlaying);
    const label = tourButton.querySelector('[data-tour-label]');
    if (label) label.textContent = tourPlaying ? 'Zastaviť prehliadku' : 'Automatická prehliadka';
    tourButton.title = tourPlaying ? 'Zastaviť prehliadku' : 'Automatická prehliadka';
    tourButton.setAttribute('aria-label', tourButton.title);
  }

  function stopTour() {
    if (!tourPlaying) return;
    clearTimeout(tourTimer);
    tourTimer = 0;
    tourPlaying = false;
    setTourButton();
  }

  function advanceTour() {
    tourIndex += 1;
    if (tourIndex === tour.length) { stopTour(); return; }
    jump(tour[tourIndex].id);
    tourTimer = setTimeout(advanceTour, tourStopMs);
  }

  function setRenderMotion(moving) {
    if (moving === renderedMoving) return;
    renderedMoving = moving;
    rooms.setReflectionMotion?.(moving);
    living.setMotion?.(moving);
    outside.setMotion?.(moving);
  }

  function renderView(view, postProcess, moving = false) {
    if (renderer.shadowMap.enabled) {
      if (moving && sun.shadow.map) {
        shadowPending ||= renderer.shadowMap.needsUpdate;
        renderer.shadowMap.needsUpdate = false;
      } else if (shadowPending) {
        renderer.shadowMap.needsUpdate = true;
        shadowPending = false;
      }
    }
    const outsideVisible = exterior.visible;
    if (outsideVisible && moving && view.isPerspectiveCamera && roomAt(view.position.x, view.position.z) !== 'balcony') {
      view.updateMatrixWorld();
      viewFrustum.setFromProjectionMatrix(projectionView.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse));
      exterior.visible = exteriorPortals.some(portal => viewFrustum.intersectsBox(portal));
    }
    try {
      if (moving && effectiveTier === 'lite' && renderSimplified) renderSimplified(() => pipeline.render(view, false));
      else pipeline.render(view, postProcess);
    } finally {
      exterior.visible = outsideVisible;
    }
  }

  function render(now) {
    raf = 0;
    runningFrame = true;
    const continuous = lastFrame !== null;
    const elapsed = continuous ? Math.max(0, now - lastFrame) : 16.7;
    const dt = Math.min(elapsed / 1000, 0.055);
    lastFrame = now;
    const visual = mode === 'walk' || mode === 'overview';
    let animationActive = false;
    if (visual) {
      const doorsMoved = architecture.updateDoors?.(dt);
      const roomsMoved = rooms.tick?.(dt);
      animationActive = Boolean(doorsMoved || roomsMoved);
      if (animationActive) {
        rooms.refreshReflections?.();
        renderer.shadowMap.needsUpdate = true;
        lastMotion = now;
        invalidateFrame();
      }
      if (renderDirty) keepPlayerClear();
    }
    if (mode === 'walk' && !tourPlaying) move(Math.min(elapsed / 1000, 0.20), now);
    if (visual && cameraDirty) updateCamera();
    if (Math.abs(evening - eveningTarget) > 0.003 || Math.abs(cloudy - cloudyTarget) > 0.003) {
      const step = Math.min(dt * 7, 1);
      evening = THREE.MathUtils.lerp(evening, eveningTarget, step);
      cloudy = THREE.MathUtils.lerp(cloudy, cloudyTarget, step);
      if (Math.abs(evening - eveningTarget) < 0.003) evening = eveningTarget;
      if (Math.abs(cloudy - cloudyTarget) < 0.003) cloudy = cloudyTarget;
      lighting(evening, cloudy);
      rooms.refreshReflections?.();
    }
    const adjustingLight = evening !== eveningTarget || cloudy !== cloudyTarget;
    const quality = now - lastMotion >= motionSettleMs && !adjustingLight;
    const walking = mode === 'walk' && hasWalkingInput();
    if (visual && (renderDirty || lastQuality !== quality)) {
      const moving = !quality;
      frameBudget = sampleFrameBudget(frameBudget, {
        ms: elapsed, now, moving: continuous && moving && (now - lastMotion < 150 || walking || animationActive),
      });
      const display = planForRender(moving);
      applyDisplay(display);
      setRenderMotion(moving);
      renderView(mode === 'walk' ? walkCamera : planCamera, display.postProcess, moving);
      lastQuality = quality;
      renderDirty = false;
    }
    runningFrame = false;
    if (visual && (animationActive || adjustingLight || walking || renderDirty)) requestFrame();
    else {
      if (visual && !quality) {
        settleTimer = setTimeout(requestFrame, Math.max(0, motionSettleMs - (performance.now() - lastMotion)));
      } else lastFrame = null;
    }
  }

  function look(dx, dy, pointerType) {
    if (dx === 0 && dy === 0) return;
    lastMotion = performance.now();
    if (mode === 'walk') {
      const scale = pointerType === 'touch' ? 0.005 : 0.0038;
      yaw -= dx * scale;
      pitch = THREE.MathUtils.clamp(pitch - dy * scale, -1.19, 1.19);
    } else {
      orbit.angle -= dx * 0.008;
      orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + dy * 0.007, 0.48, 1.55);
    }
    cameraDirty = true;
    invalidateFrame();
  }

  host.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopTour();
    host.focus({ preventScroll: true });
    host.setPointerCapture(event.pointerId);
    if (event.pointerType === 'touch') touchPoints.set(event.pointerId, [event.clientX, event.clientY]);
    if (!drag) drag = { id: event.pointerId, x: event.clientX, y: event.clientY, total: 0 };
    host.classList.add('is-dragging');
  });
  host.addEventListener('pointermove', event => {
    if (touchPoints.has(event.pointerId) && touchPoints.size === 2 && mode === 'overview') {
      const previous = touchPoints.get(event.pointerId);
      const other = [...touchPoints].find(([id]) => id !== event.pointerId)[1];
      const before = Math.hypot(previous[0] - other[0], previous[1] - other[1]);
      const after = Math.hypot(event.clientX - other[0], event.clientY - other[1]);
      touchPoints.set(event.pointerId, [event.clientX, event.clientY]);
      if (before > 5) {
        if (drag) drag.total = Math.max(drag.total, 6);
        adjustZoom(after / before);
      }
    } else if (drag?.id === event.pointerId) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag.total += Math.hypot(dx, dy);
      if (drag.total > 3) look(dx, dy, event.pointerType);
    }
    if (touchPoints.has(event.pointerId)) touchPoints.set(event.pointerId, [event.clientX, event.clientY]);
    if (drag?.id === event.pointerId) { drag.x = event.clientX; drag.y = event.clientY; }
  });
  function endDrag(event) {
    touchPoints.delete(event.pointerId);
    if (drag?.id !== event.pointerId) return;
    const tap = event.type === 'pointerup' && drag.total < 5 && touchPoints.size === 0;
    drag = null;
    if (tap && cameraDirty) updateCamera();
    if (tap && !measurements.pick3D(event) && mode === 'walk') pickObject(event);
    host.classList.remove('is-dragging');
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) host.addEventListener(name, endDrag);
  host.addEventListener('wheel', event => {
    if (mode !== 'overview') return;
    event.preventDefault();
    adjustZoom(Math.exp(-event.deltaY * 0.0014));
  }, { passive: false });
  document.addEventListener('mousemove', event => {
    if (document.pointerLockElement === host) look(event.movementX, event.movementY, 'mouse');
  });

  byId('measure-toggle')?.addEventListener('click', stopTour);
  const help = byId('help-panel');
  const helpToggle = byId('help-toggle') ?? byId('help-button');
  helpToggle?.addEventListener('click', () => {
    stopTour();
    keys.clear();
    if (typeof help?.showModal === 'function') help.showModal();
    else if (help) help.hidden = !help.hidden;
  });
  (byId('help-close') ?? byId('close-help'))?.addEventListener('click', () => {
    if (typeof help?.close === 'function') help.close();
    else if (help) help.hidden = true;
  });
  help?.addEventListener('click', event => {
    if (event.target !== help) return;
    if (typeof help.close === 'function') help.close();
    else if (help) help.hidden = true;
  });

  const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || (help && !help.hidden) || event.target.matches?.('input, select, textarea, [contenteditable]')) return;
    if (!movementKeys.has(event.code) || mode !== 'walk') return;
    if (!event.code.startsWith('Shift')) { event.preventDefault(); stopTour(); }
    keys.add(event.code);
    requestFrame();
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => { keys.clear(); heldTouch.clear(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { invalidateFrame(); return; }
    keys.clear();
    heldTouch.clear();
    stopTour();
    clearTimeout(settleTimer);
    settleTimer = 0;
    cancelAnimationFrame(raf);
    raf = 0;
    lastFrame = null;
  });
  for (const button of document.querySelectorAll('[data-move]')) {
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      stopTour();
      button.setPointerCapture(event.pointerId);
      heldTouch.set(event.pointerId, button.dataset.move);
      requestFrame();
      button.classList.add('is-held');
    });
    for (const action of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(action, event => {
        heldTouch.delete(event.pointerId);
        button.classList.remove('is-held');
      });
    }
    button.addEventListener('click', event => {
      if (event.detail > 0) return;
      heldTouch.set('keyboard', button.dataset.move);
      move(0.16);
      heldTouch.delete('keyboard');
      if (cameraDirty) updateCamera();
    });
  }

  picker.mode.forEach(button => button.addEventListener('click', () =>
    setMode(modeFor(button))));
  picker.design.forEach(button => button.addEventListener('click', () => {
    stopTour();
    settings.design = button.dataset.design;
    settings.overrides = {};
    settings.furniture = {};
    settings.furnitureModels = {};
    settings.floor = designs[settings.design].floor;
    settings.bath = designs[settings.design].bath;
    applyDesign();
  }));
  [...picker.room, ...document.querySelectorAll('[data-map-room], [data-plan-zone], [data-gallery-room]')].forEach(button => button.addEventListener('click', () => {
    stopTour();
    const id = viewAlias(button.dataset.room ?? button.dataset.mapRoom ?? button.dataset.planZone ?? button.dataset.galleryRoom);
    if (button.dataset.galleryView) inspectFeature(id, button.dataset.galleryView);
    else jump(id);
  }));
  picker.floor.forEach(button => button.addEventListener('click', () => {
    changeFinish('floor', button.dataset.floor);
  }));
  picker.bath.forEach(button => button.addEventListener('click', () => {
    stopTour();
    changeFinish('bath', button.dataset.bath);
    if (mode === 'walk' && roomAt(playerX, playerZ) !== 'bathroom') jump('bathroom');
  }));
  picker.light.forEach(button => button.addEventListener('click', () => {
    settings.light = button.dataset.light; setLight();
  }));
  byId('reset-view')?.addEventListener('click', () => {
    stopTour();
    if (mode === 'walk') jump('living');
    else {
      Object.assign(orbit, { angle: 0.27, pitch: 1.01, zoom: 1 });
      updateCamera();
    }
  });
  byId('zoom-in')?.addEventListener('click', () => adjustZoom(1.17));
  byId('zoom-out')?.addEventListener('click', () => adjustZoom(1 / 1.17));
  byId('start-walk')?.addEventListener('click', () => setMode('walk'));
  tourButton?.addEventListener('click', () => {
    if (tourPlaying) { stopTour(); return; }
    if (mode !== 'walk') setMode('walk');
    tourPlaying = true;
    tourIndex = 0;
    jump(tour[0].id);
    tourTimer = setTimeout(advanceTour, tourStopMs);
    setTourButton();
  });

  function planForRender(moving) {
    return displayPlan({
      tier: settings.quality, moving, dpr: window.devicePixelRatio,
      width: frameWidth, height: frameHeight, device, budget: frameBudget,
    });
  }

  function resizeRaster(width, height, ratio) {
    if (renderer.setDrawingBufferSize) renderer.setDrawingBufferSize(width, height, ratio);
    else {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
    }
  }

  function applyDisplay(display) {
    if (rasterRatio !== display.ratio || rasterWidth !== frameWidth || rasterHeight !== frameHeight) {
      rasterRatio = display.ratio;
      rasterWidth = frameWidth;
      rasterHeight = frameHeight;
      resizeRaster(rasterWidth, rasterHeight, rasterRatio);
    }
    if (samplingTier !== settings.quality) {
      samplingTier = settings.quality;
      materials.setQuality?.(samplingTier);
    }
    if (geometryTier !== display.geometryTier) {
      geometryTier = display.geometryTier;
      living.setQuality?.(geometryTier);
      outside.setQuality?.(geometryTier);
    }
    // Keep shadow allocations stable while moving so a high-quality walk never thrashes GPU memory.
    const premiumShadows = !device.software && !device.coarse;
    const desiredShadowResolution = Math.min(
      settings.quality === 'ultra' && premiumShadows ? 4096 :
      settings.quality === 'high' && premiumShadows ? 3072 : 2048,
      device.maxTextureSize
    );
    if (shadowResolution !== desiredShadowResolution) {
      shadowResolution = desiredShadowResolution;
      sun.shadow.mapSize.set(shadowResolution, shadowResolution);
      renderer.shadowMap.needsUpdate = true;
    }
    if (effectiveTier !== display.lightingTier) {
      effectiveTier = display.lightingTier;
      budgetLights = effectiveTier === 'lite';
      renderer.shadowMap.enabled = !budgetLights;
      sun.castShadow = !budgetLights;
      const fullLighting = effectiveTier === 'high' || effectiveTier === 'ultra';
      roomFill.visible = !fullLighting;
      adjacentFill.visible = effectiveTier === 'auto';
      for (const [, light] of roomBounces) light.visible = fullLighting;
      for (const { light } of lamps) light.visible = fullLighting;
      renderer.shadowMap.needsUpdate = true;
      rooms.setReflectionQuality?.(effectiveTier);
      lighting(evening, cloudy);
    }
  }

  function toggleObject(entry) {
    stopTour();
    if (mode === 'plan' || mode === 'compare' || mode === 'gallery') setMode(visualMode);
    const state = entry.onToggle();
    if (state?.blocked) {
      studio?.notify('Ustúp od dverí a skús to znova.');
      return;
    }
    entry.open = typeof state === 'boolean' ? state : state?.open ?? !entry.open;
    rooms.refreshReflections?.();
    renderer.shadowMap.needsUpdate = true;
    lastMotion = performance.now();
    invalidateFrame();
    studio?.syncObjects();
  }

  function pickObject(event) {
    const bounds = host.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    ndc.set(2 * (event.clientX - bounds.left) / bounds.width - 1, 1 - 2 * (event.clientY - bounds.top) / bounds.height);
    walkCamera.updateMatrixWorld();
    world.updateMatrixWorld(true);
    interactionRay.setFromCamera(ndc, walkCamera);
    interactionRay.far = 3.2;
    for (const hit of interactionRay.intersectObject(world, true)) {
      const material = Array.isArray(hit.object.material) ? hit.object.material[hit.face?.materialIndex ?? 0] : hit.object.material;
      if (material?.transparent && material.opacity < 0.4) continue;
      let visible = true;
      let entry;
      for (let object = hit.object; object; object = object.parent) {
        if (!object.visible) { visible = false; break; }
        entry ??= interactables.get(object);
      }
      if (!visible) continue;
      if (entry) toggleObject(entry);
      break;
    }
  }

  function focusFurniture(id) {
    const piece = currentFurniture().find(item => item.id === id);
    if (!piece?.room || mode === 'plan' || (mode === 'walk' && roomAt(playerX, playerZ) === piece.room)) return;
    stopTour();
    jump(piece.room, false);
  }

  function setSceneFurnitureModel(piece, model) {
    const source = piece.room === 'living' || piece.room === 'kitchen' ? living : rooms;
    return source.setFurnitureModel?.(piece.id, model) ?? false;
  }

  function changeFurnitureModel(id, model) {
    const piece = currentFurniture().find(item => item.id === id);
    if (!piece?.models?.some(option => option.id === model) || !setSceneFurnitureModel(piece, model)) return false;
    settings.furnitureModels[id] = model;
    applyDetails(settings);
    renderer.shadowMap.needsUpdate = true;
    keepPlayerClear();
    invalidateFrame();
    remembers();
    return true;
  }

  function changeFurniture(id, position) {
    const piece = currentFurniture().find(item => item.id === id);
    if (!piece) return false;
    if (position === null) {
      delete settings.furniture[id];
      delete settings.furnitureModels[id];
      applyDesign();
      return true;
    }
    const success = (piece.room === 'bedroom' ? rooms.setFurniture?.(id, position) : living.setFurniture?.(id, position)) ?? false;
    if (!success) return false;
    settings.furniture[id] = position;
    rooms.refreshReflections?.();
    keepPlayerClear();
    invalidateFrame();
    renderer.shadowMap.needsUpdate = true;
    remembers();
    return true;
  }

  function useView(kind) {
    visualMode = kind;
    const overhead = kind === 'overview';
    architecture.setOverview(overhead);
    living.setOverview(overhead);
    rooms.setOverview(overhead);
    exterior.visible = !overhead;
    renderer.shadowMap.needsUpdate = true;
  }

  function cameraForView(camera, aspect) {
    const copy = camera.clone();
    if (copy.isPerspectiveCamera) copy.aspect = aspect;
    else {
      const half = (copy.top - copy.bottom) / 2;
      copy.left = -half * aspect;
      copy.right = half * aspect;
    }
    copy.updateProjectionMatrix();
    copy.updateMatrixWorld();
    return copy;
  }

  function captureFrame(width, height, method) {
    const tier = effectiveTier === 'lite' ? 'lite' : 'high';
    setRenderMotion(false);
    captureInProgress = true;
    try {
      resizeRaster(width, height, 1);
      rooms.setReflectionQuality?.(tier);
      return method((camera, type = 'image/jpeg') => {
        updateRoomFill(settings, roomAt(camera.position.x, camera.position.z), camera.isOrthographicCamera === true);
        renderView(cameraForView(camera, width / height), tier !== 'lite' && width * height <= 3_100_000);
        const image = renderer.domElement.toDataURL(type, 0.89);
        if (image === 'data:,') throw new Error('3D image buffer is empty.');
        return image;
      });
    } finally {
      captureInProgress = false;
      resizeRaster(rasterWidth, rasterHeight, rasterRatio);
      rooms.setReflectionQuality?.(effectiveTier);
      updateRoomFill();
      invalidateFrame();
    }
  }

  function presetFor(prefs, id) {
    const design = designs[id] ? id : 'quiet';
    return normalizeStudio({
      ...prefs, design, floor: designs[design].floor, bath: designs[design].bath,
      overrides: {}, furniture: {}, furnitureModels: {}, details: {},
    });
  }

  async function renderComparison(left, right, width = 1050, height = 680) {
    await materials.ready;
    const actual = normalizeStudio(settings);
    const pair = [presetFor(actual, left), presetFor(actual, right)];
    const source = visualMode === 'overview' ? planCamera : walkCamera;
    const sameView = source.clone();
    let repositioned = false;
    try {
      return captureFrame(width, height, snapshot => {
        if (sameView.isPerspectiveCamera) {
          const allCollision = [];
          for (const profile of pair) {
            applyScene(profile);
            allCollision.push(...obstacles.map(rect => rect.slice()));
          }
          if (!clearAt(playerX, playerZ, allCollision)) {
            const view = views.get(roomAt(playerX, playerZ));
            const [x, z] = safePoint(view, allCollision);
            sameView.position.set(x, 1.59 + (view.id === 'balcony' ? balconyLevel : 0), z);
            sameView.rotation.set(view.pitch, Math.atan2(x - view.lookX, z - view.lookZ), 0, 'YXZ');
            repositioned = true;
          }
        }
        const results = pair.map(profile => {
          applyScene(profile);
          return snapshot(sameView);
        });
        return { left: results[0], right: results[1], repositioned };
      });
    } finally {
      applyScene(actual);
    }
  }

  function saveImage(image, name) {
    const link = document.createElement('a');
    link.href = image;
    link.download = name;
    link.click();
  }

  function readImage(source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Snímka sa nedá načítať.'));
      image.src = source;
    });
  }

  async function saveCurrentImage() {
    if (mode === 'compare') {
      const left = byId('compare-left-design')?.value ?? 'quiet';
      const right = byId('compare-right-design')?.value ?? 'atelier';
      const pair = await renderComparison(left, right, 1280, 800);
      const images = await Promise.all([readImage(pair.left), readImage(pair.right)]);
      const canvas = document.createElement('canvas');
      canvas.width = 2560;
      canvas.height = 878;
      const paint = canvas.getContext('2d');
      paint.fillStyle = '#211c16';
      paint.fillRect(0, 0, canvas.width, canvas.height);
      paint.drawImage(images[0], 0, 78);
      paint.drawImage(images[1], 1280, 78);
      paint.font = '32px Manrope, sans-serif';
      paint.fillStyle = '#f3e6d1';
      paint.fillText(designs[left].name, 33, 49);
      paint.fillText(designs[right].name, 1313, 49);
      saveImage(canvas.toDataURL('image/png'), 'Byt-06-porovnanie.png');
      return;
    }
    if (mode === 'plan') {
      const svg = planForExport(planHost?.querySelector('svg'));
      const image = await readImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
      const canvas = document.createElement('canvas');
      canvas.width = 2400;
      canvas.height = 2290;
      const paint = canvas.getContext('2d');
      paint.fillStyle = '#f7f2e9';
      paint.fillRect(0, 0, canvas.width, canvas.height);
      paint.drawImage(image, 0, 0, canvas.width, canvas.height);
      saveImage(canvas.toDataURL('image/png'), 'Byt-06-podorys.png');
      return;
    }
    await loadVisibleTextures();
    const width = Math.max(16, Math.round(Math.min(2560, 2050 * frameWidth / frameHeight)));
    const height = Math.min(2050, Math.max(16, Math.round(width * frameHeight / frameWidth)));
    const view = visualMode === 'walk' ? walkCamera : planCamera;
    const image = captureFrame(width, height, snapshot => snapshot(view, 'image/png'));
    saveImage(image, `Byt-06-${settings.design}-${visualMode === 'walk' ? roomAt(playerX, playerZ) : '3D'}.png`);
  }

  function photoAt(id) {
    const view = views.get(id);
    const [x, z] = safePoint(view);
    const camera = walkCamera.clone();
    camera.position.set(x, 1.59 + (id === 'balcony' ? balconyLevel : 0), z);
    camera.rotation.set(view.pitch, Math.atan2(x - view.lookX, z - view.lookZ), 0, 'YXZ');
    return camera;
  }

  let reportModule;
  async function loadReport() {
    reportModule ??= await import('./report.mjs');
    return reportModule;
  }

  async function saveReport() {
    const { downloadReport } = await loadReport();
    await materials.ready;
    const sourceMode = visualMode;
    const photos = [];
    const preferences = normalizeStudio(settings);
    const compared = mode === 'compare';
    const pdfOptions = [preferences];
    if (compared) {
      const left = byId('compare-left-design')?.value ?? 'quiet';
      const right = byId('compare-right-design')?.value ?? 'atelier';
      const images = await renderComparison(left, right);
      pdfOptions.splice(0, 1, presetFor(preferences, left), presetFor(preferences, right));
      photos.push({ title: designs[left].name, dataUrl: images.left, variant: designs[left].name },
        { title: designs[right].name, dataUrl: images.right, variant: designs[right].name });
    }
    const furniture = currentFurniture().filter(item => item.dimensions?.length >= 3).map(item => ({
      name: item.label, room: roomDetails[item.room]?.name, width: item.dimensions[0], depth: item.dimensions[1], height: item.dimensions[2], quantity: 1,
    }));
    try {
      useView('walk');
      lighting(evening, cloudy);
      captureFrame(1280, 825, snapshot => {
        for (const id of compared ? ['living', 'bedroom', 'balcony'] : ['living', 'kitchen', 'bedroom', 'bathroom', 'wc', 'hall', 'balcony']) {
          photos.push({ title: roomDetails[id].name, dataUrl: snapshot(photoAt(id)), variant: designs[settings.design].name });
        }
      });
    } finally {
      useView(sourceMode);
      lighting(evening, cloudy);
    }
    const measured = measurements.measurements.map(entry => ({ name: entry.name, length: entry.distance, note: 'Meranie v modeli.' }));
    return downloadReport({
      preferences: pdfOptions, views: photos, furniture,
      planSvg: planForExport(planHost?.querySelector('svg')),
      measurements: [...sourceDimensions, ...measured],
    });
  }

  async function refreshBudget() {
    const budget = byId('budget-summary');
    if (!budget || !byId('export-tools')?.open) return;
    try {
      const { summarizeBudget } = await loadReport();
      const estimate = summarizeBudget(normalizeStudio(settings))[0];
      if (estimate) budget.textContent = `Orientačný rozpočet ${estimate.range}. Položky a predpoklady sú v PDF.`;
    } catch {
      budget.textContent = '';
    }
  }
  byId('export-tools')?.addEventListener('toggle', refreshBudget);

  studio = createStudioTools({
    settings, saved, store: remembers,
    getFurniture: currentFurniture, focusFurniture, changeFurniture, changeFurnitureModel, getFixtures, interactions, toggleObject,
    getMode: () => mode, compare: renderComparison, capture: saveCurrentImage, report: saveReport,
    onChange(kind) {
      if (kind === 'quality') {
        frameBudget = createFrameBudget();
        updateQualityLink();
        onResize();
      } else if (kind === 'light') {
        lighting(evening, cloudy);
        rooms.refreshReflections?.();
        studio?.syncLights();
      } else {
        if (kind === 'load') { updateQualityLink(); onResize(); setLight(true); }
        stopTour();
        applyDesign();
      }
      remembers();
    },
  });
  const detailEditor = createDetailEditor({
    getValues: () => settings.details,
    getDesignLabel: zone => designs[roomProfile(settings, zone)].name,
    currentZone: () => mode === 'walk' ? roomAt(playerX, playerZ) : null,
    apply(next, zone) {
      if (mode !== 'overview' && (mode !== 'walk' || (zone !== 'surfaces' && zone !== roomAt(playerX, playerZ)))) previewDetail(zone);
      settings.details = next;
      applyDetails(settings);
      return remembers();
    },
    preview: previewDetail,
  });

  const fullScreen = byId('fullscreen');
  fullScreen?.addEventListener('click', async () => {
    const isFull = Boolean(document.fullscreenElement);
    try {
      if (isFull) await document.exitFullscreen();
      else if (viewport.requestFullscreen) await viewport.requestFullscreen();
      else viewport.classList.toggle('emulated-fullscreen');
    } catch { viewport.classList.toggle('emulated-fullscreen'); }
    onResize();
  });
  document.addEventListener('fullscreenchange', () => {
    const active = document.fullscreenElement === viewport;
    fullScreen?.setAttribute('aria-pressed', String(active));
    fullScreen?.setAttribute('aria-label', active ? 'Ukončiť celú obrazovku' : 'Celá obrazovka');
    onResize();
  });
  window.addEventListener('keydown', event => {
    if (event.code !== 'Escape') return;
    viewport.classList.remove('emulated-fullscreen');
    if (help && typeof help.close !== 'function') help.hidden = true;
  });

  const observer = new ResizeObserver(onResize);
  observer.observe(viewport);
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lostContext = true;
    clearTimeout(settleTimer);
    settleTimer = 0;
    cancelAnimationFrame(raf);
    raf = 0;
    lastFrame = null;
    if (errorState) errorState.hidden = false;
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    if (errorState) errorState.hidden = true;
    lostContext = false;
    effectiveTier = undefined;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    onResize();
  });
  applyDesign();
  setLight(true);
  setMode('walk');
  jump('living', false);
  await loadVisibleTextures();
  lastMotion = performance.now();
  onResize();
  renderer.shadowMap.needsUpdate = true;
  setRenderMotion(true);
  renderView(walkCamera, false, true);
  lastMotion = performance.now();
  lastQuality = false;
  renderDirty = false;
  if (loading) loading.hidden = true;
  viewport.dataset.ready = 'true';
  sceneReady = true;
  requestFrame();
  if (!device.constrained) void materials.prefetchAlternates?.();
}
