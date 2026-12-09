// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { mountTerrain } from './attlerock/mount.mjs';
import AttlerockViewer from './AttlerockViewer';

vi.mock('./attlerock/mount.mjs', () => ({ mountTerrain: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function mockControls() {
  const controls = { dispose: vi.fn(), zoom: vi.fn(), reset: vi.fn(), setPaused: vi.fn() };
  vi.mocked(mountTerrain).mockReturnValue(controls);
  return controls;
}

it('reports preview and detail progress until the scene is ready', async () => {
  const { dispose } = mockControls();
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
  const { dispose } = mockControls();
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

it('changes navigation and stops or resumes rotation while detail keeps loading', async () => {
  const controls = mockControls();
  render(<AttlerockViewer />);
  const button = (name: string) => screen.getByRole('button', { name });
  await waitFor(() => expect(button('Reset view')).toBeEnabled());
  expect(screen.queryByRole('button', { name: 'Pan' })).toBeNull();
  expect(screen.getByText(/Shift \+ drag to pan/)).toBeVisible();
  fireEvent.click(button('Zoom in'));
  fireEvent.click(button('Zoom out'));
  expect(controls.zoom.mock.calls).toEqual([[true], [false]]);
  fireEvent.click(button('Reset view'));
  expect(controls.reset).toHaveBeenCalledOnce();
  fireEvent.click(button('Stop'));
  expect(controls.setPaused).toHaveBeenLastCalledWith(true);
  act(() => vi.mocked(mountTerrain).mock.calls[0]![1]({ phase: 'detail', percent: 60 }));
  expect(screen.getByRole('progressbar', { name: 'Loading full detail' })).toHaveValue(60);
  fireEvent.click(button('Resume'));
  expect(controls.setPaused).toHaveBeenLastCalledWith(false);
  expect(mountTerrain).toHaveBeenCalledOnce();
});

it('moves the same viewer into a modal and restores focus on each dismissal', async () => {
  const controls = mockControls();
  render(<AttlerockViewer />);
  const figure = screen.getByRole('figure');
  const modal = screen.getByRole<HTMLDialogElement>('dialog', { hidden: true });
  modal.showModal = () => { modal.open = true; };
  modal.close = () => { modal.open = false; };
  const expand = screen.getByRole('button', { name: 'Expand model' });
  await waitFor(() => expect(mountTerrain).toHaveBeenCalledOnce());
  act(() => vi.mocked(mountTerrain).mock.calls[0]![1]({ phase: 'detail', percent: 42 }));
  for (const dismiss of [
    () => fireEvent.click(screen.getByRole('button', { name: 'Close expanded view' })),
    () => fireEvent(modal, new Event('cancel', { cancelable: true })),
    () => fireEvent.click(modal),
  ]) {
    fireEvent.click(expand);
    expect(screen.getByRole('dialog', { name: 'The Attlerock model' })).toContainElement(figure);
    expect(expand).toHaveAttribute('aria-expanded', 'true');
    dismiss();
    expect(modal.open).toBe(false);
    expect(figure).toBeVisible();
    expect(modal).not.toContainElement(figure);
    expect(expand).toHaveFocus();
    expect(screen.getByRole('progressbar')).toHaveValue(42);
  }
  expect(mountTerrain).toHaveBeenCalledOnce();
  expect(controls.dispose).not.toHaveBeenCalled();
});
