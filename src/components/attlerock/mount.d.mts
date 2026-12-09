export type TerrainStatus =
  | { phase: 'preview' | 'ready' | 'error' }
  | { phase: 'detail'; percent: number };

export interface TerrainControls {
  reset(): void;
  zoom(inward: boolean): void;
  setPaused(enabled: boolean): void;
  dispose(): void;
}

export function mountTerrain(host: HTMLDivElement, notify: (state: TerrainStatus) => void, onInteractionPause: () => void): TerrainControls;
