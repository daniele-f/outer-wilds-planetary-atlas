import { useEffect, useRef, useState } from 'react';
import terrainUrl from '../assets/attlerock-game-terrain.glb?url';
import './attlerock-viewer.css';

export default function AttlerockViewer() {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let active = true;
    const viewer = document.createElement('model-viewer');
    const loaded = () => setStatus('ready');
    const failed = () => setStatus('error');

    async function openTerrain() {
      try {
        await import('@google/model-viewer');
        if (!active || !container) return;
        viewer.setAttribute('alt', 'The Attlerock, original Outer Wilds terrain');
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
      <figcaption>Drag to orbit · Scroll or pinch to zoom<br />Original terrain from Outer Wilds · Mobius Digital</figcaption>
    </figure>
  );
}
