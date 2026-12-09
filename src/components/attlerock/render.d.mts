import type { AnimationClock } from '../../hooks/useAnimationClock';

export function mountMapMoon(canvas: HTMLCanvasElement, clock: AnimationClock, onReady: (ready: boolean) => void): () => void;
