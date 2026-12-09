import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { TerrainControls, TerrainStatus } from './attlerock/mount.mjs';
import './attlerock-viewer.css';

export default function AttlerockViewer() {
  const host = useRef<HTMLDivElement>(null);
  const inlineSlot = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  // Moving the portal container keeps the canvas, renderer and controls mounted.
  const [viewerRoot] = useState(() => document.createElement('div'));
  const [controls, setControls] = useState<TerrainControls | null>(null);
  const [paused, setPaused] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState<TerrainStatus>({ phase: 'preview' });
  const [attempt, setAttempt] = useState(0);

  useLayoutEffect(() => {
    inlineSlot.current?.appendChild(viewerRoot);
    return () => viewerRoot.remove();
  }, [viewerRoot]);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let active = true;
    let viewer: TerrainControls | undefined;
    import('./attlerock/mount.mjs').then(({ mountTerrain }) => {
      if (!active) return;
      viewer = mountTerrain(container, state => {
        if (active) setStatus(state);
      }, () => setPaused(true));
      setControls(viewer);
    }).catch(() => {
      if (active) setStatus({ phase: 'error' });
    });
    return () => {
      active = false;
      viewer?.dispose();
    };
  }, [attempt]);

  useEffect(() => { controls?.setPaused(paused); }, [controls, paused]);
  useEffect(() => {
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = (event: MediaQueryListEvent) => setPaused(event.matches);
    motion?.addEventListener('change', sync);
    return () => motion?.removeEventListener('change', sync);
  }, []);
  function openViewer() {
    const slot = inlineSlot.current;
    const modal = dialog.current;
    if (!slot || !modal || modal.open) return;
    slot.style.height = `${slot.getBoundingClientRect().height}px`;
    modal.appendChild(viewerRoot);
    modal.showModal();
    setExpanded(true);
    expandButton.current?.focus({ preventScroll: true });
  }

  function closeViewer() {
    const slot = inlineSlot.current;
    if (!slot || !dialog.current?.open) return;
    dialog.current.close();
    slot.appendChild(viewerRoot);
    slot.style.height = '';
    setExpanded(false);
    expandButton.current?.focus({ preventScroll: true });
  }

  const loading = status.phase === 'preview' || status.phase === 'detail';
  const label = status.phase === 'preview' ? 'Loading terrain preview' : 'Loading full detail';
  const expandLabel = expanded ? 'Close expanded view' : 'Expand model';
  return <>
    <div className="attlerock-inline" ref={inlineSlot} />
    <dialog className="attlerock-modal" ref={dialog} aria-label="The Attlerock model"
      onCancel={event => { event.preventDefault(); closeViewer(); }}
      onClick={event => { if (event.target === event.currentTarget) closeViewer(); }} />
    {createPortal(
    <figure className="attlerock-viewer" aria-label="Interactive Attlerock terrain">
      <div className="attlerock-viewport" ref={host} />
      <div className="attlerock-controls" role="group" aria-label="Terrain controls">
        <button type="button" disabled={!controls} aria-label="Zoom out" title="Zoom out" onClick={() => controls?.zoom(false)}>−</button>
        <button type="button" disabled={!controls} aria-label="Zoom in" title="Zoom in" onClick={() => controls?.zoom(true)}>+</button>
        <button type="button" disabled={!controls} aria-label="Reset view" title="Reset view" onClick={() => controls?.reset()}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 4v6h6M3.5 10a8.5 8.5 0 1 1 1 7" />
          </svg>
        </button>
        <button type="button" disabled={!controls || status.phase === 'error'} title={paused ? 'Resume moon rotation' : 'Stop moon rotation'} onClick={() => setPaused(value => !value)}>{paused ? 'Resume' : 'Stop'}</button>
        <button type="button" className="attlerock-expand" ref={expandButton}
          aria-label={expandLabel} title={expandLabel} aria-haspopup="dialog" aria-expanded={expanded}
          onClick={expanded ? closeViewer : openViewer}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={expanded ? 'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6' : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'} />
          </svg>
        </button>
      </div>
      {loading && <div className="attlerock-loading">
        <p role="status">{label}<span aria-hidden="true">{status.phase === 'detail' && ` · ${status.percent}%`}</span></p>
        <progress aria-label={label} max={100} value={status.phase === 'detail' ? status.percent : undefined} />
      </div>}
      {status.phase === 'error' && <p role="alert">Couldn’t load the 3D terrain. <button type="button" onClick={() => {
        setControls(null);
        setStatus({ phase: 'preview' });
        setAttempt(value => value + 1);
      }}>Retry</button></p>}
      <figcaption>Drag to orbit · Shift + drag to pan · Scroll or pinch to zoom</figcaption>
    </figure>, viewerRoot)}
  </>;
}
