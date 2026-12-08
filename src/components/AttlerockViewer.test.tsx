// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import AttlerockViewer from './AttlerockViewer';
import terrainUrl from '../assets/attlerock-game-terrain.glb?url';
vi.mock('@google/model-viewer', () => ({}));

it('loads the bundled game terrain automatically and reports when it is ready', async () => {
  const {container} = render(<AttlerockViewer />);
  await waitFor(() => expect(container.querySelector('model-viewer')).toHaveAttribute('src',terrainUrl));
  const viewer = container.querySelector('model-viewer')!;
  expect(viewer).toHaveAttribute('camera-controls');
  expect(container.querySelector('input[type="file"]')).toBeNull();
  fireEvent(viewer, new Event('load'));
  expect(screen.queryByRole('status')).toBeNull();
});
