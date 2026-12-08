// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getBody } from '../data/celestialBodies';
import { InfoPanel } from './InfoPanel';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('opens an interactive terrain preview only for the Attlerock', async () => {
  let frame: FrameRequestCallback | undefined;
  const moveTo = vi.fn();
  const fill = vi.fn();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 1; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 220));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    clearRect: vi.fn(), beginPath: vi.fn(), moveTo, lineTo: vi.fn(), closePath: vi.fn(), stroke: vi.fn(), fill,
  } as unknown as CanvasRenderingContext2D);
  const props = { onClose: vi.fn(), onFocusBody: vi.fn(), onNavigateBody: vi.fn(), onSelectBody: vi.fn() };
  const { rerender } = render(<InfoPanel {...props} body={getBody('attlerock')!} />);
  const canvas = await screen.findByLabelText(/Attlerock 3D terrain/);
  await waitFor(() => expect(frame).toBeDefined());
  act(() => frame?.(0));
  expect(fill.mock.calls.length).toBeGreaterThan(500);
  const initial = moveTo.mock.calls[0];
  moveTo.mockClear();
  fireEvent.keyDown(canvas, { key: 'ArrowRight' });
  act(() => frame?.(16));
  expect(moveTo.mock.calls[0]).not.toEqual(initial);
  fireEvent.click(screen.getByRole('button', { name: 'Reset view' }));
  moveTo.mockClear();
  act(() => frame?.(32));
  expect(moveTo.mock.calls[0]).toEqual(initial);
  rerender(<InfoPanel {...props} body={getBody('timber-hearth')!} />);
  expect(screen.queryByLabelText(/Attlerock 3D terrain/)).not.toBeInTheDocument();
});
