/**
 * Real-world GLB furniture used by the realtime apartment walkthrough.
 * Assets are free CC0. Models remain external because a binary CDN download
 * cannot be committed with GitHub's UTF-8 contents API in this environment.
 * On HTTP/CORS failure the original apartment furniture remains in place.
 *
 * Mint source collection: https://mint.gg/free-3d-models
 * Innerscene source library: https://www.innerscene.com/tools/library
 * Loader: official Three.js r179, vendored locally under /vendor/.
 */
export const REAL_ASSETS = Object.freeze({
  sofa: { url:'https://cdn.mint.gg/owned-artifacts/f1f7c923436819e6b5b1126294127dc9a7738f69599c15080b4e4c28db3a6277', name:'Čalúnená sedačka', source:'Mint / CC0' },
  diningTable: { url:'https://cdn.mint.gg/owned-artifacts/3544d3fc20dbc9f1b8d5ac12a1d37a9ea9c408cf86e218cfeed1073ef5542b67', name:'Dubový jedálenský stôl', source:'Mint / CC0' },
  diningChair: { url:'https://cdn.mint.gg/owned-artifacts/b431d776e3021732012c574d50da1494cb7a722ab94d587be68d423ced6ffbec', name:'Dubová jedálenská stolička', source:'Mint / CC0' },
  coffeeTable: { url:'https://cdn.mint.gg/owned-artifacts/0ccf0e0924e7382b1f589b27de388227a7f09cdfb13fc1ea73bd3a35b2d078ba', name:'Okrúhly konferenčný stolík', source:'Mint / CC0' },
  bed: { url:'https://cdn.mint.gg/owned-artifacts/730c40081716b12f9a7766a5b7a90cb800f14b50db41fa583c8942bf9f780e98', name:'Čalúnená dvojposteľ', source:'Mint / CC0' },
  bedside: { url:'https://cdn.mint.gg/owned-artifacts/ff99e4709ad55bde448a7edaad1b292a9e1e004c070ce97df6ef5e931b1e107a', name:'Nočný stolík', source:'Mint / CC0' },
  officeChair: { url:'https://cdn.mint.gg/owned-artifacts/7c75358dfba7a5ba2fce6827c1a0325bec7bcff6617c6520e639806dc5fe9377', name:'Pracovná stolička', source:'Mint / CC0' },
  officeDesk: { url:'https://cdn.mint.gg/owned-artifacts/9bb844a2f150c19fcf45c078df15cde55d60129d944eb562985481d6168b0928', name:'Pracovný stôl', source:'Mint / CC0' },
  wardrobe: { url:'https://cdn.mint.gg/owned-artifacts/f800cbc2562e1074002cf6b9417d50d5eea37018c56906f6aefcb0bda2b5fe55', name:'Šatníková skriňa', source:'Mint / CC0' },
  bathtub: { url:'https://cdn.mint.gg/owned-artifacts/302f97efb09e0cd6852d8c1b64ceb3beb027db0ec27a2624dcdee6df29a763f8', name:'Moderná voľne stojaca vaňa', source:'Mint / CC0' },
  toilet: { url:'https://cdn.mint.gg/owned-artifacts/056ffb58e30d86aed2e24926770f91b96745c662cf30c6e5a03c1b8ad5021c37', name:'Porcelánové WC', source:'Mint / CC0' },
  vanity: { url:'https://cdn.mint.gg/owned-artifacts/42e8a2c456a47e0a19520e146522a9937aff7b6c9971aef6d8427d0fc8fff960', name:'Kúpeľňová skrinka s umývadlom', source:'Mint / CC0' },
  // Corner wall-hung basin is a real fixture with no floor pedestal, unlike
  // the previous GLB, which was unsuitable for this compact WC.
  smallSink: { url:'https://files.innerscene.com/library/corner-basin-corner-wall-basin-abaf710d/2f29ca6643d6ca73c5d6/wall-hung-corner-basin.glb', name:'Nástenné rohové umývadlo', source:'Innerscene / CC0' },
  oven: { url:'https://files.innerscene.com/library/built-in-single-oven-2eb3feda/37f66df2b4597030fc9b/built-in-single-oven.glb', name:'Vstavaná rúra', source:'Innerscene / CC0' },
  hob: { url:'https://files.innerscene.com/library/induct-four-cooking-appliance-7d158c11/d228b62a1c5def821be4/induction-cooktop.glb', name:'Indukčná varná doska', source:'Innerscene / CC0' },
});

const templateCache = new Map();
const tasks = [];
let active = 0;
// Avoid decoding and uploading several large GLB textures simultaneously
// on phones/low-memory devices while the user moves through the apartment.
const limitedGpu = (
  (typeof navigator !== 'undefined' && Number(navigator.deviceMemory) > 0 &&
    Number(navigator.deviceMemory) <= 4) ||
  (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches)
);
const maxConcurrentDownloads = limitedGpu ? 1 : 2;
let hideSuccessTimer = null;
let loaderPromise;
const totalByKey = new Set();
const completed = new Set();
const failed = new Set();

function mark(key, success) {
  if (success !== undefined) {
    completed.add(key);
    if (!success) failed.add(key);
    else failed.delete(key);
  }
  const status = document.getElementById('real-model-status');
  if (status) {
    const pending = Math.max(0, totalByKey.size - completed.size);
    status.hidden = totalByKey.size === 0;
    status.textContent = pending
      ? '3D modely: ' + completed.size + '/' + totalByKey.size
      : failed.size ? '3D: ' + (completed.size - failed.size) + ' modelov · niektoré záložné'
      : '3D modely načítané';
    status.classList.toggle('asset-warning', pending === 0 && failed.size > 0);
    status.classList.toggle('asset-done', pending === 0 && failed.size === 0);
    if (hideSuccessTimer !== null) clearTimeout(hideSuccessTimer);
    // Keep warnings visible but avoid a permanent "models loaded" overlay.
    if (pending === 0 && failed.size === 0) {
      hideSuccessTimer = setTimeout(() => { status.hidden = true; }, 4500);
    }
  }
}

function runQueue() {
  while (active < maxConcurrentDownloads && tasks.length) {
    const task = tasks.shift();
    active++;
    task().finally(() => {
      active--;
      runQueue();
    });
  }
}

function schedule(task, high = false) {
  return new Promise((resolve, reject) => {
    const work = () => Promise.resolve().then(task).then(resolve, reject);
    if (high) tasks.unshift(work);
    else tasks.push(work);
    runQueue();
  });
}

function loadGLTF(key) {
  const asset = REAL_ASSETS[key];
  if (!asset) return Promise.reject(new Error('Unknown GLB asset: ' + key));
  if (!templateCache.has(key)) {
    templateCache.set(key, schedule(async () => {
      loaderPromise ??= import('./vendor/loaders/GLTFLoader.js').then(m => m.GLTFLoader);
      const Loader = await loaderPromise;
      const loader = new Loader();
      loader.setCrossOrigin('anonymous');
      // The CDN file remains cached by the browser. Request each GLB once and
      // clone the same scene for repeated furniture such as dining chairs.
      return await loader.loadAsync(asset.url);
    }).catch(error => {
      templateCache.delete(key); // a subsequent user retry is possible
      throw error;
    }));
  }
  return templateCache.get(key);
}

/**
 * Adapt source bounding boxes to a measured, fixed footprint in metres.
 * Rotation is applied to a pivot, while scaling and centering happen on the
 * glTF child, so original arbitrary export pivots never push furniture through
 * walls, above the floor, or into adjacent objects.
 */
function fitAsset(THREE, source, width, height, depth, yaw) {
  const model = source.clone(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const dimensions = bounds.getSize(new THREE.Vector3());
  if (!(dimensions.x > 0.0001 && dimensions.y > 0.0001 && dimensions.z > 0.0001)) {
    throw new Error('Invalid GLB bounds');
  }
  const swap = Math.abs(Math.sin(yaw)) > 0.70;
  const fittedX = swap ? depth : width;
  const fittedZ = swap ? width : depth;
  const sx = fittedX / dimensions.x;
  const sy = height / dimensions.y;
  const sz = fittedZ / dimensions.z;
  model.scale.set(sx, sy, sz);
  model.position.set(
    -(bounds.min.x + dimensions.x / 2) * sx,
    -bounds.min.y * sy,
    -(bounds.min.z + dimensions.z / 2) * sz,
  );
  let shadowDraws = 0;
  const shadowLimit = limitedGpu ? 7 : 20;
  model.traverse(part => {
    if (!part.isMesh) return;
    const materials = Array.isArray(part.material) ? part.material : [part.material];
    const transparent = materials.some(material => material?.transparent);
    const vertices = part.geometry?.attributes?.position?.count ?? 0;
    // The silhouette needs shadows, but tiny details and translucent surfaces
    // should not each consume a separate costly shadow-map draw call.
    part.castShadow = !transparent && shadowDraws < shadowLimit && vertices < 150000;
    if (part.castShadow) shadowDraws++;
    part.receiveShadow = !transparent;
    for (const material of materials) {
      if (material?.isMaterial) {
        material.envMapIntensity = Math.min(1.4, material.envMapIntensity ?? 1);
      }
    }
  });
  const pivot = new THREE.Group();
  pivot.rotation.y = yaw;
  pivot.add(model);
  return pivot;
}

/**
 * Install one genuine textured GLB without breaking the walkthrough if a
 * third-party server refuses a request. The old procedural mesh is hidden
 * *only after* the new replacement has been fully decoded.
 */
export async function mountRealAsset(THREE, {
  key, parent, position, size, yaw = 0, priority = false,
  onReady = () => {}, onError = () => {},
}) {
  totalByKey.add(key);
  mark(key);
  try {
    if (!priority) await new Promise(resolve => setTimeout(resolve, 260));
    const gltf = await loadGLTF(key);
    const [width, height, depth] = size;
    const pivot = fitAsset(THREE, gltf.scene, width, height, depth, yaw);
    pivot.position.set(...position);
    pivot.name = REAL_ASSETS[key].name + ' (GLB CC0)';
    parent.add(pivot);
    // Let expensive GPU texture upload settle before replacing the fallback.
    onReady(pivot);
    mark(key, true);
    return pivot;
  } catch (error) {
    console.warn('[Byt 06] Nedostupný GLB model: ' + key, error);
    onError(error);
    mark(key, false);
    return null;
  }
}
