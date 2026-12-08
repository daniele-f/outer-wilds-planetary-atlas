// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { mountTerrain } from './attlerock/mount.mjs';
import AttlerockViewer from './AttlerockViewer';

vi.mock('./attlerock/mount.mjs', () => ({ mountTerrain: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('reports preview and detail progress until the scene is ready', async () => {
  const dispose = vi.fn();
  vi.mocked(mountTerrain).mockReturnValue(dispose);
  const { unmount } = render(<AttlerockViewer />);
  expect(screen.getByRole('progressbar', { name: 'Loading terrain preview' })).not.toHaveAttribute('value');
  await waitFor(() => expect(mountTerrain).toHaveBeenCalledOnce());
  const notify = vi.mocked(mountTerrain).mock.calls[0]![1];
  act(() => notify({ phase: 'detail', percent: 42 }));
  expect(screen.getByRole('progressbar', { name: 'Loading full detail' })).toHaveAttribute('value', '42');
  act(() => notify({ phase: 'ready' }));
  expect(screen.queryByRole('progressbar')).toBeNull();
  unmount();
  expect(dispose).toHaveBeenCalledOnce();
});

it('retries failed detail loading and ignores events from the previous viewer', async () => {
  const dispose = vi.fn();
  vi.mocked(mountTerrain).mockReturnValue(dispose);
  render(<AttlerockViewer />);
  await waitFor(() => expect(mountTerrain).toHaveBeenCalledOnce());
  const old = vi.mocked(mountTerrain).mock.calls[0]![1];
  act(() => old({ phase: 'error' }));
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(mountTerrain).toHaveBeenCalledTimes(2));
  expect(dispose).toHaveBeenCalledOnce();
  act(() => old({ phase: 'ready' }));
  expect(screen.getByRole('progressbar')).toBeInTheDocument();
});
