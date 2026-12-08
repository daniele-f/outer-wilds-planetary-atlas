import {
  HemisphereLight, DirectionalLight, LoadingManager, NeutralToneMapping, PerspectiveCamera,
  PMREMGenerator, Scene, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const smokeMaterials = new Set(['Effects_HEA_SmokeColumn_Short_mat', 'Effects_HEA_SmokeColumn_Tall_mat']);
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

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

export function openTerrain(canvas, base, initialView, notify) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.1, 2000);
  const sky = new HemisphereLight(0xfff8ed, 0xb7afbd, 1.65);
  const sun = new DirectionalLight(0xffffff, 1.8);
  sun.position.set(-2, 4, 3);
  scene.add(sky, sun);
  const manager = new LoadingManager();
  const loader = new GLTFLoader(manager);
  const abort = new AbortController();
  const smoke = new Set();
  let environment;
  let state;
  let frame = 0;
  let previousTime;
  let complete = false;
  let disposed = false;
  function paint(time) {
    frame = 0;
    if (disposed || !state.visible) return;
    if (complete && state.animate && smoke.size) {
      const elapsed = time - (previousTime ?? time);
      for (const texture of smoke) texture.offset.y = (texture.offset.y + elapsed / 12000) % 1;
      previousTime = time;
      frame = requestAnimationFrame(paint);
    }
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
    if (!view.visible || !view.animate) previousTime = undefined;
    state = view;
    camera.position.fromArray(view.position);
    camera.lookAt(...view.target);
    invalidate();
  }
  update(initialView);

  async function load() {
    const { scene: preview } = await loader.loadAsync(base + 'preview.glb');
    if (disposed) { release(preview); return; }
    scene.add(preview);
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
      node.traverse(object => {
        if (smokeMaterials.has(object.material?.name) && object.material.map) smoke.add(object.material.map);
      });
      const coarse = preview.getObjectByName(node.name);
      if (coarse) coarse.visible = false;
      scene.add(node);
      invalidate();
      await nextFrame();
      if (disposed) return;
      if (index + 1 < roots.length) notify({ phase: 'detail', percent: Math.floor((index + 1) * 100 / roots.length) });
    }
    scene.remove(preview);
    release(preview);
    complete = true;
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
