// Cinematic room-to-room presentation using the apartment's own pre-rendered
// archviz images. It is deliberately labelled as PHOTOS, not a 360° WebGL scene.
const byId = id => document.getElementById(id);
const root = byId('photoreal-host');
const opener = byId('open-photo-tour');

if (root && opener) {
  const scenes = [
    { id: 'living', label: 'Obývačka', subtitle: 'Svetlo, textílie a pohodlné sedenie', room: 'living', image: 'living', position: '50% 53%' },
    { id: 'media', label: 'Obývacia stena', subtitle: 'Dubové panely a jemné osvetlenie', room: 'living', image: 'media', position: '50% 52%' },
    { id: 'kitchen', label: 'Kuchyňa a jedáleň', subtitle: 'Prírodné drevo, čisté línie a kameň', room: 'kitchen', image: 'kitchen', position: '50% 50%' },
    { id: 'kitchen-detail', label: 'Detail kuchyne', subtitle: 'Drez, batéria a keramická zástena', room: 'kitchen', feature: 'kitchen-detail', image: 'kitchen-detail', position: '52% 51%' },
    { id: 'bedroom', label: 'Spálňa', subtitle: 'Jemné textílie a teplé drevo', room: 'bedroom', image: 'bedroom', position: '50% 50%' },
    { id: 'bathroom', label: 'Kúpeľňa', subtitle: 'Voľne stojaca vaňa a kamenný obklad', room: 'bathroom', image: 'bathroom', position: '50% 50%' },
    { id: 'bath-vanity', label: 'Kúpeľňa · umývadlo', subtitle: 'Mosadz, mramor a glazovaná keramika', room: 'bathroom', feature: 'bath-vanity', image: 'bath-vanity', position: '50% 50%' },
    { id: 'bath-tub', label: 'Pôvodná vaňa · archív', subtitle: 'Starý záber. Aktuálny 3D návrh má sprchovací kút.', room: 'bathroom', feature: 'bath-shower', image: 'bath-tub', position: '50% 50%' },
    { id: 'wc', label: 'Samostatné WC', subtitle: 'Minimalistická sanitárna keramika', room: 'wc', image: 'wc', position: '50% 50%' },
    { id: 'hall', label: 'Vstupná hala', subtitle: 'Pokojná paleta s prirodzeným materiálom', room: 'hall', image: 'hall', position: '50% 50%' },
    { id: 'balcony', label: 'Balkón', subtitle: 'Svetlo, priestor a výhľad von', room: 'balcony', image: 'balcony', position: '50% 50%' },
  ];
  const image = byId('photoreal-image');
  const title = byId('photoreal-title');
  const subtitle = byId('photoreal-subtitle');
  const number = byId('photoreal-number');
  const strip = byId('photoreal-strip');
  const go3d = byId('photoreal-enter-3d');
  const fullScreen = byId('photoreal-fullscreen');
  const indexById = new Map(scenes.map((scene, index) => [scene.id, index]));
  const lowMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const params = new URLSearchParams(window.location.search);
  const explicitScene = params.get('foto');
  let active = false;
  let selected = 0;
  let sequence = 0;

  const source = (scene, high = true) => './renders/byt06-' + scene.image + (high ? '-hd' : '') + '.webp';
  const buttons = scenes.map((scene, index) => {
    const button = document.createElement('button');
    button.className = 'photoreal-thumb';
    button.type = 'button';
    button.setAttribute('aria-label', scene.label + ' – fotografický pohľad');
    button.setAttribute('aria-pressed', 'false');
    button.dataset.index = String(index);
    const mini = document.createElement('img');
    mini.src = source(scene, false);
    mini.alt = '';
    mini.loading = index < 3 ? 'eager' : 'lazy';
    mini.decoding = 'async';
    const description = document.createElement('span');
    description.textContent = scene.label;
    button.append(mini, description);
    button.addEventListener('click', () => setScene(index));
    strip.append(button);
    return button;
  });

  const cache = new Map();
  function preload(scene) {
    if (cache.has(scene.id)) return cache.get(scene.id);
    const item = new Image();
    item.decoding = 'async';
    item.src = source(scene);
    const promise = item.decode?.().then(() => item.src).catch(() => source(scene, false)) ??
      Promise.resolve(item.src);
    cache.set(scene.id, promise);
    return promise;
  }

  async function setScene(index) {
    selected = (index + scenes.length) % scenes.length;
    const generation = ++sequence;
    const scene = scenes[selected];
    title.textContent = scene.label;
    subtitle.textContent = scene.subtitle;
    number.textContent = String(selected + 1).padStart(2, '0') + ' / ' + String(scenes.length).padStart(2, '0');
    image.alt = 'Fotorealistická vizualizácia: ' + scene.label;
    image.style.objectPosition = scene.position;
    document.querySelectorAll('.room-button[data-room]').forEach(button =>
      button.classList.toggle('is-photo-current', button.dataset.room === scene.room));
    buttons.forEach((button, id) => {
      const chosen = id === selected;
      button.classList.toggle('is-current', chosen);
      button.setAttribute('aria-pressed', String(chosen));
    });
    buttons[selected]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: lowMotion.matches ? 'auto' : 'smooth' });
    const src = await preload(scene);
    if (generation !== sequence || !active) return;
    image.src = src;
    if (!lowMotion.matches) {
      image.animate?.(
        [{ opacity: .62, transform: 'scale(1.025)' }, { opacity: 1, transform: 'scale(1)' }],
        { duration: 490, easing: 'cubic-bezier(.19,.71,.2,1)' }
      );
    }
    void preload(scenes[(selected + 1) % scenes.length]);
  }

  function saveChoice(choice) {
    try { sessionStorage.setItem('byt06-view-mode', choice); } catch {}
  }

  function open(sceneId, remember = true) {
    if (document.body.dataset.mode !== 'walk') byId('mode-walk')?.click();
    root.hidden = false;
    active = true;
    document.body.classList.add('photo-tour-active');
    opener.setAttribute('aria-pressed', 'true');
    opener.textContent = '3D prehliadka';
    if (remember) saveChoice('photo');
    void setScene(indexById.get(sceneId) ?? selected);
  }

  function close(remember = true) {
    root.hidden = true;
    active = false;
    ++sequence;
    document.body.classList.remove('photo-tour-active');
    document.querySelectorAll('.room-button[data-room]').forEach(button =>
      button.classList.remove('is-photo-current'));
    opener.setAttribute('aria-pressed', 'false');
    opener.textContent = 'Fotorealistická prehliadka';
    if (remember) saveChoice('3d');
  }

  function switchTo3d() {
    const scene = scenes[selected];
    close();
    const feature = scene.feature
      ? document.querySelector('[data-gallery-room="' + scene.room + '"][data-gallery-view="' + scene.feature + '"]')
      : null;
    const room = document.querySelector('[data-room="' + scene.room + '"]');
    if (feature || room) (feature ?? room).click();
    else byId('mode-walk')?.click();
  }

  function currentRoomScene() {
    const room = document.querySelector('.room-button.is-active')?.dataset.room;
    return indexById.has(room) ? room : scenes[selected].id;
  }

  opener.addEventListener('click', () => active ? close() : open(currentRoomScene()));
  byId('photo-context-cta')?.addEventListener('click', () => open(currentRoomScene()));
  byId('photoreal-close')?.addEventListener('click', () => close());
  go3d?.addEventListener('click', switchTo3d);
  byId('photoreal-prev')?.addEventListener('click', () => setScene(selected - 1));
  byId('photoreal-next')?.addEventListener('click', () => setScene(selected + 1));

  fullScreen?.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === root) await document.exitFullscreen();
      else await root.requestFullscreen?.();
    } catch { /* Fullscreen is optional on restricted browsers. */ }
  });

  // Existing room shortcuts remain usable and now change the photographic view as well.
  for (const control of document.querySelectorAll('[data-room]')) {
    control.addEventListener('click', () => {
      if (!active) return;
      const match = indexById.get(control.dataset.room);
      if (match !== undefined) void setScene(match);
    });
  }
  for (const control of document.querySelectorAll('.view-toggle button[data-mode]')) {
    control.addEventListener('click', () => { if (active) close(); });
  }
  // Capture movement keys while photos are open instead of moving the hidden WebGL camera.
  window.addEventListener('keydown', event => {
    if (!active || event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
    if (['ArrowLeft', 'ArrowRight', 'Escape', 'KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(event.code)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.code === 'ArrowLeft') void setScene(selected - 1);
      if (event.code === 'ArrowRight') void setScene(selected + 1);
      if (event.code === 'Escape') close();
    }
  }, true);
  image.addEventListener('error', () => {
    const scene = scenes[selected];
    if (!image.src.endsWith('/byt06-' + scene.image + '.webp')) image.src = source(scene, false);
  });

  // Start in actual interactive 3D, so visitors can examine the remodelled
  // furniture immediately. Pre-rendered shots remain an explicit optional mode.
  let stored;
  try { stored = sessionStorage.getItem('byt06-view-mode'); } catch {}
  const explicitly3D = params.get('rezim') === '3d' || params.get('rezim') === 'walk';
  const explicitlyPhoto = Boolean(explicitScene) || params.get('rezim') === 'foto';
  if (!explicitly3D && (explicitlyPhoto || stored === 'photo')) {
    open(indexById.has(explicitScene) ? explicitScene : 'living', false);
  } else {
    close(false);
  }
}
