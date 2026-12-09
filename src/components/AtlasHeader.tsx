import { useEffect, useState } from 'react';

type AtlasHeaderProps = Readonly<{
  subtitle?: string;
  showFps: boolean;
}>;

function FpsCounter() {
  const [fps, setFps] = useState<number | null>(null);

  useEffect(() => {
    let start: number | null = null;
    let frames = 0;
    let requestId: number;
    function measure(now: number) {
      if (start === null) start = now;
      else frames++;
      const elapsed = now - start;
      if (elapsed >= 1000) {
        setFps(Math.round(frames * 1000 / elapsed));
        start = now;
        frames = 0;
      }
      requestId = requestAnimationFrame(measure);
    }
    function resetSample() {
      start = null;
      frames = 0;
    }
    requestId = requestAnimationFrame(measure);
    document.addEventListener('visibilitychange', resetSample);
    return () => {
      cancelAnimationFrame(requestId);
      document.removeEventListener('visibilitychange', resetSample);
    };
  }, []);

  return <p className="atlas-fps">{fps ?? '…'} FPS</p>;
}

/** Quiet atlas identity that stays legible without competing with the map. */
export function AtlasHeader({ subtitle, showFps }: AtlasHeaderProps) {
  return (
    <header className="atlas-header">
      <h1 id="atlas-title" aria-label="Outer Wilds Planetary Atlas">
        <span className="atlas-title__line">Outer Wilds</span>
        <span className="atlas-title__divider" aria-hidden="true">/</span>
        <span className="atlas-title__line atlas-title__line--atlas">Planetary Atlas</span>
      </h1>
      {subtitle === undefined ? null : <p className="atlas-subtitle">{subtitle}</p>}
      {showFps && <FpsCounter />}
    </header>
  );
}
