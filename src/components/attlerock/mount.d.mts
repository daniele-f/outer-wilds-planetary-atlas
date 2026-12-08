export type TerrainStatus =
  | { phase: 'preview' | 'ready' | 'error' }
  | { phase: 'detail'; percent: number };

export function mountTerrain(host: HTMLDivElement, notify: (state: TerrainStatus) => void): () => void;
