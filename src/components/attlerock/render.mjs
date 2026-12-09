import {
  Group, HemisphereLight, DirectionalLight, LoadingManager, NeutralToneMapping, OrthographicCamera, PerspectiveCamera,
  PMREMGenerator, Scene, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const smokeMaterials = new Set(['Effects_HEA_SmokeColumn_Short_mat', 'Effects_HEA_SmokeColumn_Tall_mat']);
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

function findSmokeTextures(root) {
  const textures = new Set();
  root.traverse(object => {
    const material = object.material;
    if (smokeMaterials.has(material?.name) && material.map) textures.add(material.map);
  });
  return textures;
}

function setSmokeTime(textures, seconds) {
  for (const texture of textures) texture.offset.y = (seconds % 12) / 12;
}

function release(root) {
  const resources = new Set();
  root.traverse(object => {
    if (!object.isMesh) return;
    resources.add(object.geometry);
    for (const material of [].concat(object.material)) {
      resources.add(material);
      for (const texture of Object.values(material)) {
        if (texture?.isTexture) resources.add(texture);
      }
    }
  });
  for (const resource of resources) {
    resource.dispose();
    resource.source?.data?.close?.();
  }
}

// The map moon occupies only a few pixels at normal zoom. Its textured preview
// shares the atlas clock so its axial spin follows pause and simulation speed.
export function mountMapMoon(canvas, clock, onReady) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setSize(384, 384, false);
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  // Leave room around the 80-unit moon for its tall smoke column.
  const camera = new OrthographicCamera(-260, 260, 260, -260, 1, 850);
  camera.position.set(170, 155, 400);
  camera.lookAt(0, 0, 0);
  const sun = new DirectionalLight(0xfff5df, 2.8);
  sun.position.set(-2, 3, 4);
  scene.add(sun, new HemisphereLight(0xfff8ed, 0xaaa3b6, 1.8));
  const manager = new LoadingManager();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let disposed = false;
  let unsubscribe;
  const lost = () => { unsubscribe?.(); onReady(false); };
  canvas.addEventListener('webglcontextlost', lost);
  new GLTFLoader(manager).load(import.meta.env.BASE_URL + 'models/attlerock/preview.glb', ({ scene: moon }) => {
    if (disposed) { release(moon); return; }
    scene.add(moon);
    const smoke = findSmokeTextures(moon);
    let lastTime;
    const draw = time => {
      const animationTime = reducedMotion.matches ? 0 : time;
      if (animationTime === lastTime || document.hidden) return;
      lastTime = animationTime;
      moon.rotation.y = (animationTime % 20) * Math.PI / 10;
      setSmokeTime(smoke, animationTime);
      renderer.render(scene, camera);
    };
    draw(clock.getTime());
    unsubscribe = clock.subscribe(draw);
    onReady(true);
  }, undefined, () => { if (!disposed) onReady(false); });

  return () => {
    disposed = true;
    unsubscribe?.();
    manager.abort();
    canvas.removeEventListener('webglcontextlost', lost);
    release(scene);
    renderer.dispose();
    renderer.forceContextLoss();
  };
}

export function openTerrain(canvas, base, initialView, notify) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  const moon = new Group();
  scene.add(moon);
  const camera = new PerspectiveCamera(35, 1, 0.1, 2000);
  const sky = new HemisphereLight(0xfff8ed, 0xb7afbd, 1.65);
  const sun = new DirectionalLight(0xffffff, 1.8);
  sun.position.set(-2, 4, 3);
  scene.add(sky, sun);
  const manager = new LoadingManager();
  const loader = new GLTFLoader(manager);
  const abort = new AbortController();
  const smoke = new Set();
  let smokeTime = 0;
  let environment;
  let state;
  let frame = 0;
  let previousTime;
  let disposed = false;
  function paint(time) {
    frame = 0;
    if (disposed || !state.visible) return;
    if (moon.children.length && (state.spinning || (state.animate && smoke.size))) {
      const elapsed = Math.min(time - (previousTime ?? time), 100);
      if (state.spinning) moon.rotation.y = (moon.rotation.y + elapsed * 2 * Math.PI / 90000) % (2 * Math.PI);
      if (state.animate) {
        smokeTime += elapsed / 1000;
        setSmokeTime(smoke, smokeTime);
      }
      previousTime = time;
      frame = requestAnimationFrame(paint);
    } else previousTime = undefined;
    renderer.render(scene, camera);
  }
  function invalidate() {
    if (!frame && !disposed && state.visible) frame = requestAnimationFrame(paint);
  }
  function update(view) {
    if (!state || view.width !== state.width || view.height !== state.height || view.pixelRatio !== state.pixelRatio) {
      renderer.setDrawingBufferSize(view.width, view.height, view.pixelRatio);
      camera.aspect = view.width / view.height;
      camera.updateProjectionMatrix();
    }
    if (view.resetCount !== state?.resetCount) moon.rotation.y = 0;
    if (!view.visible || view.spinning !== state?.spinning) previousTime = undefined;
    state = view;
    camera.position.fromArray(view.position);
    camera.lookAt(...view.target);
    invalidate();
  }
  update(initialView);

  async function load() {
    const { scene: preview } = await loader.loadAsync(base + 'preview.glb');
    if (disposed) { release(preview); return; }
    moon.add(preview);
    const previewSmoke = findSmokeTextures(preview);
    for (const texture of previewSmoke) smoke.add(texture);
    invalidate();
    await nextFrame();
    if (disposed) return;
    notify({ phase: 'detail', percent: 0 });
    const response = await fetch(base + 'scene.gltf', { signal: abort.signal });
    if (!response.ok) throw new Error('Terrain manifest unavailable');
    const manifest = await response.json();
    // An empty root keeps GLTFLoader from eagerly resolving every dependency.
    // Reuse its parser so nodes share downloaded buffers, textures and materials.
    const roots = manifest.scenes[manifest.scene].nodes;
    manifest.scenes[manifest.scene].nodes = [];
    const { parser } = await loader.parseAsync(manifest, base);
    if (disposed) return;
    const room = new RoomEnvironment();
    const pmrem = new PMREMGenerator(renderer);
    environment = pmrem.fromScene(room, 0, 0.1, 100, { size: 64 });
    pmrem.dispose();
    room.dispose();
    scene.environment = environment.texture;
    scene.remove(sky, sun);

    for (const [index, root] of roots.entries()) {
      if (disposed) return;
      const node = await parser.getDependency('node', root);
      if (disposed) { release(node); return; }
      await renderer.compileAsync(node, camera, scene);
      if (disposed) { release(node); return; }
      const detailSmoke = findSmokeTextures(node);
      setSmokeTime(detailSmoke, smokeTime);
      for (const texture of detailSmoke) smoke.add(texture);
      const coarse = preview.getObjectByName(node.name);
      if (coarse) coarse.visible = false;
      moon.add(node);
      invalidate();
      await nextFrame();
      if (disposed) return;
      if (index + 1 < roots.length) notify({ phase: 'detail', percent: Math.floor((index + 1) * 100 / roots.length) });
    }
    moon.remove(preview);
    for (const texture of previewSmoke) smoke.delete(texture);
    release(preview);
    invalidate();
    notify({ phase: 'ready' });
  }
  load().catch(() => { if (!disposed) notify({ phase: 'error' }); });
  const lost = () => { if (!disposed) notify({ phase: 'error' }); };
  canvas.addEventListener('webglcontextlost', lost);
  return {
    update,
    dispose() {
      disposed = true;
      abort.abort();
      manager.abort();
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', lost);
      release(scene);
      environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
