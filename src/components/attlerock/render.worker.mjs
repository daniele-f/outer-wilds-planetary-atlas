import { openTerrain } from './render.mjs';

let terrain;
self.onmessage = ({ data }) => {
  if (data.type === 'open') {
    terrain = openTerrain(data.surface, data.base, data.state, state => self.postMessage(state));
  } else {
    terrain?.update(data.state);
  }
};

try {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
  self.postMessage({ supported: Boolean(gl && self.createImageBitmap && self.requestAnimationFrame) });
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
} catch {
  self.postMessage({ supported: false });
}
