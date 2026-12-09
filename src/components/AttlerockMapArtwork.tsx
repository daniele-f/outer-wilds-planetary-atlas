import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AnimationClock } from '../hooks/useAnimationClock';

export function AttlerockMapArtwork({ radius, clock, children }: Readonly<{
  radius: number;
  clock: AnimationClock;
  children: ReactNode;
}>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    let active = true;
    let dispose: (() => void) | undefined;
    import('./attlerock/render.mjs').then(({ mountMapMoon }) => {
      if (active) dispose = mountMapMoon(surface, clock, setReady);
    }).catch(() => { if (active) setReady(false); });
    return () => { active = false; dispose?.(); };
  }, [clock]);

  // The moon keeps its map radius inside a wider transparent area for smoke.
  const extent = radius * 3.25;
  return <>
    {!ready && children}
    <foreignObject className="attlerock-map-art" aria-hidden="true" x={-extent} y={-extent}
      width={extent * 2} height={extent * 2} opacity={ready ? 1 : 0} pointerEvents="none">
      <canvas ref={canvas} style={{ display: 'block', width: '100%', height: '100%' }} />
    </foreignObject>
  </>;
}
