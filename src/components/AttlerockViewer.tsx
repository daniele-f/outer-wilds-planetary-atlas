import { useEffect, useRef, useState } from 'react';
import type { ModelViewerElement } from '@google/model-viewer';
import './attlerock-viewer.css';

const terrainUrl = `${import.meta.env.BASE_URL}models/attlerock/scene.gltf`;
const smokeMaterials = new Set(['Effects_HEA_SmokeColumn_Short_mat', 'Effects_HEA_SmokeColumn_Tall_mat']);

function animateCampfireSmoke(viewer: ModelViewerElement) {
  const samplers = (viewer.model?.materials ?? [])
    .filter(material => smokeMaterials.has(material.name))
    .map(material => material.pbrMetallicRoughness.baseColorTexture?.texture?.sampler)
    .filter(sampler => sampler != null);
  if (!samplers.length) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let previousTime: number | undefined;
  let offset = 0;
  function tick(time: number) {
    // Both columns have decreasing V coordinates from the fire to the tip.
    offset = (offset + (time - (previousTime ?? time)) / 12000) % 1;
    previousTime = time;
    for (const sampler of samplers) sampler.setOffset({ u: 0, v: offset });
    frame = requestAnimationFrame(tick);
  }
  function updatePlayback() {
    cancelAnimationFrame(frame);
    previousTime = undefined;
    if (viewer.modelIsVisible && !document.hidden && !reducedMotion.matches) {
      frame = requestAnimationFrame(tick);
    }
  }
  reducedMotion.addEventListener('change', updatePlayback);
  document.addEventListener('visibilitychange', updatePlayback);
  viewer.addEventListener('model-visibility', updatePlayback);
  updatePlayback();
  return () => {
    cancelAnimationFrame(frame);
    reducedMotion.removeEventListener('change', updatePlayback);
    document.removeEventListener('visibilitychange', updatePlayback);
    viewer.removeEventListener('model-visibility', updatePlayback);
  };
}

export default function AttlerockViewer() {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let active = true;
    const viewer = document.createElement('model-viewer');
    let stopSmoke: (() => void) | undefined;
    const loaded = () => {
      stopSmoke?.();
      stopSmoke = animateCampfireSmoke(viewer);
      setStatus('ready');
    };
    const failed = () => setStatus('error');

    async function openTerrain() {
      try {
        await import('@google/model-viewer');
        if (!active || !container) return;
        viewer.setAttribute('alt', "The Attlerock with the Eye Signal Locator, Esker's camp, and the lunar lookout");
        viewer.setAttribute('camera-target', '0m 0m 0m');
        viewer.setAttribute('camera-orbit', '25deg 145deg 330m');
        viewer.setAttribute('camera-controls', '');
        viewer.setAttribute('touch-action', 'none');
        viewer.setAttribute('interaction-prompt', 'none');
        viewer.setAttribute('loading', 'eager');
        viewer.setAttribute('min-camera-orbit', 'auto auto 5%');
        viewer.addEventListener('load', loaded);
        viewer.addEventListener('error', failed);
        container.replaceChildren(viewer);
        viewer.setAttribute('src', terrainUrl);
      } catch {
        if (active) failed();
      }
    }

    void openTerrain();
    return () => {
      active = false;
      stopSmoke?.();
      viewer.removeEventListener('load', loaded);
      viewer.removeEventListener('error', failed);
      viewer.remove();
    };
  }, [attempt]);

  return (
    <figure className="attlerock-viewer" aria-label="Interactive Attlerock terrain">
      <div className="attlerock-viewport" ref={host} />
      {status === 'loading' && <p role="status">Loading the Attlerock…</p>}
      {status === 'error' && <p role="alert">Couldn’t load the 3D terrain. <button type="button" onClick={() => {
        setStatus('loading');
        setAttempt(value => value + 1);
      }}>Retry</button></p>}
      <figcaption>Drag to orbit · Scroll or pinch to zoom<br />Original scene from Outer Wilds · Mobius Digital</figcaption>
    </figure>
  );
}
