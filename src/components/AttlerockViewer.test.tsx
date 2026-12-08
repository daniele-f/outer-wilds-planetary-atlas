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
  vi.stubGlobal('devicePixelRatio', 3);
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 220));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    clearRect: vi.fn(), beginPath: vi.fn(), moveTo, lineTo: vi.fn(), closePath: vi.fn(), stroke: vi.fn(), fill,
  } as unknown as CanvasRenderingContext2D);
  const props = { onClose: vi.fn(), onFocusBody: vi.fn(), onNavigateBody: vi.fn(), onSelectBody: vi.fn() };
  const { rerender } = render(<InfoPanel {...props} body={getBody('attlerock')!} />);
  const canvas = await screen.findByLabelText(/Attlerock 3D terrain/);
  await waitFor(() => expect(frame).toBeDefined());
  expect(canvas).toHaveAttribute('width', '960');
  expect(canvas).toHaveAttribute('height', '660');
  act(() => frame?.(0));
  expect(fill.mock.calls.length).toBeGreaterThan(10_000);
  const detailedFaces = fill.mock.calls.length;
  const initial = moveTo.mock.calls[0];
  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
  act(() => frame?.(8));
  expect(moveTo.mock.calls[detailedFaces]).not.toEqual(initial);
  fireEvent.click(screen.getByRole('button', { name: 'Reset view' }));
  act(() => frame?.(12));
  moveTo.mockClear();
  fireEvent.keyDown(canvas, { key: 'ArrowRight' });
  act(() => frame?.(16));
  expect(moveTo.mock.calls[0]).not.toEqual(initial);
  fireEvent.click(screen.getByRole('button', { name: 'Reset view' }));
  moveTo.mockClear();
  act(() => frame?.(32));
  expect(moveTo.mock.calls[0]).toEqual(initial);
  Object.defineProperty(canvas, 'setPointerCapture', { value: vi.fn() });
  const pointer = (type: string, clientX: number) => fireEvent(canvas, Object.assign(
    new Event(type, { bubbles: true }), { pointerId: 1, button: 0, clientX, clientY: 100 },
  ));
  fill.mockClear();
  pointer('pointerdown', 120);
  pointer('pointermove', 140);
  act(() => frame?.(48));
  expect(fill.mock.calls.length).toBeGreaterThan(500);
  expect(fill.mock.calls.length).toBeLessThan(detailedFaces / 2);
  fill.mockClear();
  pointer('lostpointercapture', 140);
  act(() => frame?.(64));
  expect(fill.mock.calls.length).toBeGreaterThan(10_000);
  rerender(<InfoPanel {...props} body={getBody('timber-hearth')!} />);
  expect(screen.queryByLabelText(/Attlerock 3D terrain/)).not.toBeInTheDocument();
});
