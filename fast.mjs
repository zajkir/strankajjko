import { renderPlan, roomDetails } from './plan.mjs';

const order = ['living', 'kitchen', 'bedroom', 'bathroom', 'wc', 'hall', 'balcony'];
const baseWidths = {
  living: 1010, media: 930, bedroom: 1010, kitchen: 700, 'kitchen-detail': 840,
  bathroom: 700, 'bath-vanity': 840, 'bath-tub': 840, wc: 700, hall: 700, balcony: 700,
};
const detailWidths = {
  living: 1520, media: 1520, bedroom: 1520, kitchen: 1520, 'kitchen-detail': 1520,
  bathroom: 1280, 'bath-vanity': 1520, 'bath-tub': 1520, wc: 1280, hall: 1280, balcony: 1280,
};
const copy = {
  living: { title: 'Obývačka', alt: 'Sedačka, dvojica stolíkov a veľké okno v obývačke bytu 06' },
  kitchen: { title: 'Kuchyňa a jedáleň', alt: 'Kuchynská linka a okrúhly jedálenský stôl v byte 06' },
  bedroom: { title: 'Spálňa so šatníkom', alt: 'Čalúnená posteľ, dubové panely a balkónové dvere v spálni' },
  bathroom: { title: 'Kúpeľňa', alt: 'Voľne stojaca vaňa a presvetlená nika v pieskovom obklade' },
  wc: { title: 'Samostatné WC', alt: 'Samostatné WC s malým umývadlom' },
  hall: { title: 'Vstupná hala', alt: 'Vstupná hala s lavicou a dubovým úložným priestorom' },
  balcony: { title: 'Balkón', alt: 'Chodný balkón so zábradlím a exteriérovou dlažbou' },
};
const roomShots = {
  living: ['living', 'media'],
  kitchen: ['kitchen', 'kitchen-detail'],
  bathroom: ['bathroom', 'bath-vanity', 'bath-tub'],
};
const extraShots = {
  media: { room: 'living', title: 'Dubová TV stena', alt: 'Dubová TV stena s čiernou nikou v obývačke' },
  'kitchen-detail': {
    room: 'kitchen', title: 'Drez a pracovná doska', alt: 'Nerezový drez, batéria a škáry krémovej keramickej zásteny',
    caption: 'Svetlý kvarcit, brúsený nikel a krémová keramika',
  },
  'bath-vanity': {
    room: 'bathroom', title: 'Umývadlo a zrkadlo', alt: 'Polnočný modrý obklad s mosadznou batériou a bordovým mramorom',
    caption: 'Polnočná modrá, brúsená mosadz a bordový mramor',
  },
  'bath-tub': {
    room: 'bathroom', title: 'Vaňa a zapustená nika', alt: 'Bordová glazúra, vaňa, podlahová batéria a skutočne zapustená nika',
    caption: 'Bordová glazúra a osvetlená mramorová nika',
  },
};
const byId = id => document.getElementById(id);
const photo = byId('room-image');
const title = byId('fast-room') ?? byId('room-title');
const description = byId('room-description');
const roomButtons = [...document.querySelectorAll('[data-fast-room]')];
const angleButton = byId('room-angle');
const status = byId('app-status') ?? byId('fast-status');
const plan = byId('fast-plan');
const planDrawing = byId('fast-plan-drawing');
const openPlan = byId('toggle-plan');
const closePlan = byId('close-plan');
const detail = byId('hd-dialog');
const detailPhoto = byId('hd-photo');
const detailTitle = byId('hd-title');
const openDetail = byId('open-hd');
const closeDetail = byId('close-hd');
const photoSizes = photo?.getAttribute('sizes') || '(max-width: 780px) calc(100vw - 32px), (max-width: 1240px) calc(100vw - 56px), 1184px';
const embeddedImages = globalThis.__BYT06_FAST_IMAGES__;
const offline = location.protocol === 'file:' || Boolean(embeddedImages);
let room = 'living';
let desiredRoom = room;
let angle = room;
let desiredAngle = angle;
let requested = 0;
let installPrompt;

function source(name) {
  return embeddedImages?.[name] ?? `./renders/byt06-${name}.webp`;
}

function responsiveSources(id) {
  return `${source(id)} ${baseWidths[id]}w, ${source(`${id}-hd`)} ${detailWidths[id]}w`;
}

function announce(text) { if (status) status.textContent = text; }

function nextShot(id, current) {
  const shots = roomShots[id];
  return shots?.[(shots.indexOf(current) + 1) % shots.length] ?? id;
}

function selectRoom(id, variant = id) {
  if (!Object.hasOwn(copy, id)) return;
  if (variant !== id && extraShots[variant]?.room !== id) variant = id;
  desiredRoom = id;
  desiredAngle = variant;
  const ticket = ++requested;
  const shot = extraShots[variant] ?? copy[id];
  const baseSource = source(variant);
  const locationName = embeddedImages ? source(`${variant}-hd`) : baseSource;
  const sources = embeddedImages ? '' : responsiveSources(variant);

  function commit(useDetail) {
    if (requested !== ticket) return;
    room = id;
    angle = variant;
    if (useDetail && sources) {
      photo.setAttribute('sizes', photoSizes);
      photo.setAttribute('srcset', sources);
    } else photo.removeAttribute('srcset');
    const selectedSource = useDetail ? locationName : baseSource;
    if (photo.getAttribute('src') !== selectedSource) photo.src = selectedSource;
    photo.alt = shot.alt;
    if (title) title.textContent = shot.title;
    if (description) {
      const area = roomDetails[id]?.area ?? (id === 'kitchen' ? roomDetails.living.area : '');
      description.textContent = shot.caption ?? `${id === 'living' || id === 'kitchen' ? 'Kuchyňa a obývačka · ' : ''}${area} m²`;
    }
    for (const button of roomButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.fastRoom === id));
      button.classList.toggle('is-active', button.dataset.fastRoom === id);
    }
    if (angleButton) {
      angleButton.hidden = !roomShots[id];
      const next = nextShot(id, angle);
      const text = next === id ? 'Celá miestnosť' : 'Ďalší záber · ' + extraShots[next].title;
      angleButton.title = text;
      angleButton.setAttribute('aria-label', text);
    }
    if (byId('room-count')) byId('room-count').textContent = `${order.indexOf(id) + 1} / ${order.length}`;
    if (!offline) history.replaceState(null, '', angle === 'living' ? location.pathname + location.search : `#${angle}`);
    announce(shot.title);
  }

  if (!photo) return;
  if (photo.getAttribute('src') === locationName && (photo.getAttribute('srcset') ?? '') === sources) { commit(true); return; }
  if (variant !== angle) announce('Načítavam pohľad…');
  const candidate = new Image();
  let fallback = false;
  candidate.onload = () => commit(!fallback);
  candidate.onerror = () => {
    if (ticket !== requested) return;
    if (!fallback) {
      fallback = true;
      candidate.srcset = '';
      candidate.src = baseSource;
      return;
    }
    desiredRoom = room;
    desiredAngle = angle;
    announce('Pohľad sa nepodarilo načítať. Skús ho otvoriť znova.');
  };
  candidate.sizes = photoSizes;
  if (sources) candidate.srcset = sources;
  candidate.src = locationName;
}

function step(direction) {
  const index = (order.indexOf(desiredRoom) + direction + order.length) % order.length;
  selectRoom(order[index]);
}

for (const button of roomButtons) button.addEventListener('click', () => selectRoom(button.dataset.fastRoom));
byId('room-prev')?.addEventListener('click', () => step(-1));
byId('room-next')?.addEventListener('click', () => step(1));
angleButton?.addEventListener('click', () => selectRoom(room, nextShot(room, desiredRoom === room ? desiredAngle : angle)));

const stage = photo?.parentElement;
let swipe;
stage?.addEventListener('touchstart', event => {
  const finger = event.touches[0];
  swipe = event.touches.length === 1 ? [finger.clientX, finger.clientY] : null;
}, { passive: true });
stage?.addEventListener('touchend', event => {
  if (!swipe) return;
  const finger = event.changedTouches[0];
  if (finger) {
    const dx = finger.clientX - swipe[0];
    const dy = finger.clientY - swipe[1];
    if (Math.abs(dx) > 45 && Math.abs(dx) > 1.45 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
  }
  swipe = null;
}, { passive: true });
stage?.addEventListener('touchcancel', () => { swipe = null; }, { passive: true });

function showDetail(visible) {
  if (!detail || !detailPhoto) return;
  if (visible) {
    if (detailTitle) detailTitle.textContent = (extraShots[angle] ?? copy[room]).title;
    detailPhoto.alt = photo?.alt || copy[room].alt;
    detailPhoto.src = source(`${angle}-hd`);
    detail.hidden = false;
    if (typeof detail.showModal === 'function' && !detail.open) detail.showModal();
    else if (typeof detail.showModal !== 'function') detail.setAttribute('open', '');
    closeDetail?.focus();
  } else {
    if (detail.open && typeof detail.close === 'function') detail.close();
    else detail.removeAttribute('open');
    detail.hidden = true;
    openDetail?.focus();
  }
  openDetail?.setAttribute('aria-expanded', String(visible));
}
openDetail?.addEventListener('click', () => showDetail(true));
closeDetail?.addEventListener('click', () => showDetail(false));
detail?.addEventListener('cancel', event => { event.preventDefault(); showDetail(false); });
detail?.addEventListener('click', event => { if (event.target === detail) showDetail(false); });
detailPhoto?.addEventListener('error', () => {
  const fallback = photo?.currentSrc || photo?.src;
  if (fallback && fallback !== detailPhoto.src) detailPhoto.src = fallback;
});

function changePlan(visible) {
  if (!plan) return;
  if (visible && planDrawing && !planDrawing.querySelector('svg')) {
    renderPlan(planDrawing);
    for (const area of planDrawing.querySelectorAll('[data-plan-zone]')) {
      const go = () => { selectRoom(area.dataset.planZone); changePlan(false); };
      area.setAttribute('tabindex', '0');
      area.setAttribute('role', 'button');
      area.setAttribute('aria-label', copy[area.dataset.planZone]?.title ?? 'Miestnosť');
      area.addEventListener('click', go);
      area.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); go(); }
      });
    }
  }
  if (typeof HTMLDialogElement !== 'undefined' && plan instanceof HTMLDialogElement && typeof plan.showModal === 'function') {
    if (visible) { plan.hidden = false; if (!plan.open) plan.showModal(); }
    else { plan.close(); plan.hidden = true; }
  } else plan.hidden = !visible;
  openPlan?.setAttribute('aria-expanded', String(visible));
  (visible ? closePlan : openPlan)?.focus();
}
openPlan?.addEventListener('click', () => changePlan(plan?.hidden ?? true));
closePlan?.addEventListener('click', () => changePlan(false));
plan?.addEventListener('cancel', event => { event.preventDefault(); changePlan(false); });
plan?.addEventListener('click', event => { if (event.target === plan) changePlan(false); });
document.addEventListener('keydown', event => {
  if (detail && !detail.hidden) {
    if (event.key === 'Escape') showDetail(false);
    return;
  }
  if (event.key === 'Escape' && plan && !plan.hidden) changePlan(false);
  if (event.altKey || event.ctrlKey || event.metaKey || (plan && !plan.hidden)) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  }
});

const installButton = byId('install-app');
const installHelp = byId('install-help');
function installState() {
  if (installButton) installButton.hidden = offline || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
}
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  installState();
});
window.addEventListener('appinstalled', () => {
  installPrompt = undefined;
  if (installButton) installButton.hidden = true;
  if (installHelp) installHelp.hidden = true;
  announce('Byt 06 je nainštalovaný.');
});
installButton?.addEventListener('click', async () => {
  if (!installPrompt) {
    if (installHelp) installHelp.hidden = !installHelp.hidden;
    return;
  }
  const pending = installPrompt;
  installPrompt = undefined;
  try {
    await pending.prompt();
    const choice = await pending.userChoice;
    if (choice.outcome === 'accepted') {
      if (installButton) installButton.hidden = true;
      if (installHelp) installHelp.hidden = true;
    }
  } catch {
    if (installHelp) installHelp.hidden = false;
  }
});
installState();
if (offline) {
  for (const item of document.querySelectorAll('[data-fast-local-hide]')) item.hidden = true;
  const studio = document.querySelector('[data-studio-link]');
  if (studio) studio.href = './Byt-06.html';
} else if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline režim sa nepodarilo pripraviť.', error));
}
function selectFromLocation() {
  const requestedShot = location.hash.slice(1);
  if (Object.hasOwn(extraShots, requestedShot)) selectRoom(extraShots[requestedShot].room, requestedShot);
  else selectRoom(Object.hasOwn(copy, requestedShot) ? requestedShot : 'living');
}
window.addEventListener('hashchange', selectFromLocation);
selectFromLocation();
