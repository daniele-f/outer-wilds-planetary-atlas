import { useEffect, useRef, useState } from 'react';
import type { TerrainStatus } from './attlerock/mount.mjs';
import './attlerock-viewer.css';

export default function AttlerockViewer() {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<TerrainStatus>({ phase: 'preview' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let active = true;
    let dispose: (() => void) | undefined;
    import('./attlerock/mount.mjs').then(({ mountTerrain }) => {
      if (active) dispose = mountTerrain(container, state => {
        if (active) setStatus(state);
      });
    }).catch(() => {
      if (active) setStatus({ phase: 'error' });
    });
    return () => {
      active = false;
      dispose?.();
    };
  }, [attempt]);

  const loading = status.phase === 'preview' || status.phase === 'detail';
  const label = status.phase === 'preview' ? 'Loading terrain preview' : 'Loading full detail';
  return (
    <figure className="attlerock-viewer" aria-label="Interactive Attlerock terrain">
      <div className="attlerock-viewport" ref={host} />
      {loading && <div className="attlerock-loading">
        <p role="status">{label}<span aria-hidden="true">{status.phase === 'detail' && ` � ${status.percent}%`}</span></p>
        <progress aria-label={label} max={100} value={status.phase === 'detail' ? status.percent : undefined} />
      </div>}
      {status.phase === 'error' && <p role="alert">Couldn't load the 3D terrain. <button type="button" onClick={() => {
        setStatus({ phase: 'preview' });
        setAttempt(value => value + 1);
      }}>Retry</button></p>}
      <figcaption>Drag to orbit � Scroll or pinch to zoom<br />Original scene from Outer Wilds � Mobius Digital</figcaption>
    </figure>
  );
}
