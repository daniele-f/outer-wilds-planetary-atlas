import { PerspectiveCamera, Spherical } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function mountTerrain(host, notify, onInteractionPause) {
  const base = new URL(import.meta.env.BASE_URL + 'models/attlerock/', document.baseURI).href;
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'The Attlerock. Arrow keys orbit. Shift and arrow keys pan. Plus and minus zoom.');
  host.replaceChildren(canvas);

  const camera = new PerspectiveCamera(35, 1, 0.1, 2000);
  camera.position.setFromSpherical(new Spherical(330, 145 * Math.PI / 180, 25 * Math.PI / 180));
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = 5;
  controls.maxDistance = 650;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches;
  function pauseRotation() {
    if (paused) return;
    paused = true;
    update();
    onInteractionPause();
  }
  function zoom(inward) {
    if (inward) controls.dollyIn(0.85);
    else controls.dollyOut(0.85);
  }
  function onKey(event) {
    if (event.key.startsWith('Arrow')) pauseRotation();
    switch (event.key) {
      case 'ArrowLeft': if (event.shiftKey) controls.pan(-32, 0); else controls.rotateLeft(-0.1); break;
      case 'ArrowRight': if (event.shiftKey) controls.pan(32, 0); else controls.rotateLeft(0.1); break;
      case 'ArrowUp': if (event.shiftKey) controls.pan(0, -32); else controls.rotateUp(0.1); break;
      case 'ArrowDown': if (event.shiftKey) controls.pan(0, 32); else controls.rotateUp(-0.1); break;
      case '+': case '=': zoom(true); break;
      case '-': zoom(false); break;
      default: return;
    }
    event.preventDefault();
  }
  canvas.addEventListener('keydown', onKey);

  let active = true;
  let worker;
  let renderer;
  let visible = true;
  let manipulating = false;
  let resetCount = 0;
  function view() {
    return {
      position: camera.position.toArray(), target: controls.target.toArray(),
      width: Math.max(1, host.clientWidth), height: Math.max(1, host.clientHeight),
      pixelRatio: Math.min(devicePixelRatio, 2),
      visible: visible && !document.hidden, animate: !motion.matches,
      spinning: !paused && !manipulating, resetCount,
    };
  }
  function update() {
    camera.updateMatrixWorld();
    const state = view();
    if (worker) worker.postMessage({ type: 'view', state });
    else renderer?.update(state);
  }
  const resize = new ResizeObserver(update);
  resize.observe(host);
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
  visibility.observe(host);
  motion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  controls.addEventListener('change', update);
  function setManipulating(value) {
    manipulating = value;
    canvas.toggleAttribute('data-dragging', value);
    update();
  }
  const startGesture = () => setManipulating(true);
  const endGesture = () => setManipulating(false);
  function onDrag(event) {
    if (manipulating && (event.buttons & 3)) pauseRotation();
  }
  canvas.addEventListener('pointermove', onDrag);
  controls.addEventListener('start', startGesture);
  controls.addEventListener('end', endGesture);

  async function start() {
    // Probe worker WebGL support before transferring the visible canvas.
    if (typeof Worker !== 'undefined' && canvas.transferControlToOffscreen) {
      try {
        worker = new Worker(new URL('./render.worker.mjs', import.meta.url), { type: 'module' });
        const supported = await new Promise(resolve => {
          worker.onmessage = event => resolve(event.data.supported);
          worker.onerror = () => resolve(false);
        });
        if (!active) return;
        if (supported) {
          const surface = canvas.transferControlToOffscreen();
          worker.onmessage = event => notify(event.data);
          worker.onerror = () => notify({ phase: 'error' });
          worker.postMessage({ type: 'open', surface, base, state: view() }, [surface]);
          return;
        }
      } catch {
        // Embedded browsers can disable workers independently of WebGL.
      }
      worker?.terminate();
      worker = undefined;
    }
    const { openTerrain } = await import('./render.mjs');
    if (active) renderer = openTerrain(canvas, base, view(), notify);
  }
  start().catch(() => { if (active) notify({ phase: 'error' }); });
  function dispose() {
    active = false;
    resize.disconnect();
    visibility.disconnect();
    motion.removeEventListener('change', update);
    document.removeEventListener('visibilitychange', update);
    controls.removeEventListener('change', update);
    controls.removeEventListener('start', startGesture);
    controls.removeEventListener('end', endGesture);
    controls.dispose();
    canvas.removeEventListener('pointermove', onDrag);
    canvas.removeEventListener('keydown', onKey);
    worker?.terminate();
    renderer?.dispose();
    canvas.remove();
  }
  return {
    dispose, zoom,
    reset() { resetCount++; controls.reset(); },
    setPaused(enabled) {
      paused = enabled;
      update();
    },
  };
}
