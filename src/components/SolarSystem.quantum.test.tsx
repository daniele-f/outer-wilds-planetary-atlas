// @vitest-environment jsdom
import { act, createRef, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BodyId } from '../data/celestialBodies';
import type { WorldPositionRegistry } from '../lib/worldPositions';
import { SolarSystem, type SolarSystemHandle } from './SolarSystem';

const mapBounds = new DOMRect(120, 70, 720, 430);

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0);
  vi.stubGlobal('PointerEvent', MouseEvent);
  vi.stubGlobal('matchMedia', (media: string) => Object.assign(new EventTarget(), { media, matches: false }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: SVGElement) {
    return this.tagName.toLowerCase() === 'svg' ? mapBounds : new DOMRect();
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mountMap(initialSelection: BodyId | null = null) {
  const ref = createRef<SolarSystemHandle>();
  const onSelect = vi.fn();
  const onRegistryReady = vi.fn<(registry: WorldPositionRegistry) => void>();

  function MapWithSelection() {
    const [selectedId, setSelectedId] = useState(initialSelection);
    const [status, setStatus] = useState('');
    return (
      <>
        <SolarSystem
          ref={ref}
          selectedId={selectedId}
          speed={0}
          onSelect={id => {
            onSelect(id);
            setSelectedId(id);
          }}
          onRegistryReady={onRegistryReady}
          onQuantumStatusChange={setStatus}
        />
        <p role="status">{status}</p>
      </>
    );
  }

  const { container } = render(<MapWithSelection />);
  function element(selector: string) {
    const found = container.querySelector(selector);
    if (!found) throw new Error(`Missing map element: ${selector}`);
    return found;
  }
  const registry = onRegistryReady.mock.calls[0]?.[0];
  const map = ref.current;
  if (!registry || !map) throw new Error('Map did not initialize');
  const moonPosition = () => {
    const position = registry.get('quantum-moon');
    if (!position) throw new Error('Missing Quantum Moon position');
    return position;
  };
  const focusMoon = () => {
    act(() => map.focusBody('quantum-moon'));
    act(() => vi.advanceTimersByTime(500));
  };
  return { element, map, moonPosition, focusMoon, onSelect };
}

describe('SolarSystem Quantum Moon interaction boundary', () => {
  it('relocates on every pointer or keyboard activation without becoming directly selectable', () => {
    const { element, moonPosition, onSelect } = mountMap();
    const moon = screen.getByRole('button', { name: /Quantum Moon/i });
    const initialHost = moon.getAttribute('data-quantum-host');
    const initialPosition = moonPosition();

    fireEvent.click(element('[data-hit-body-id="quantum-moon"]'));
    const nextHost = moon.getAttribute('data-quantum-host');
    expect(nextHost).not.toBe(initialHost);
    expect(moonPosition()).not.toEqual(initialPosition);

    fireEvent.keyDown(moon, { key: 'Enter' });
    expect(moon.getAttribute('data-quantum-host')).not.toBe(nextHost);
    expect(screen.getByRole('status').textContent).toBe('Quantum Moon jumped to a different orbit.');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('keeps the camera centered on Quantum Moon after it relocates while focused', () => {
    const { element, focusMoon, moonPosition } = mountMap('quantum-moon');
    focusMoon();
    const before = moonPosition();
    fireEvent.click(element('[data-hit-body-id="quantum-moon"]'));
    const after = moonPosition();
    expect(after).not.toEqual(before);
    expect(element('.camera-world').getAttribute('transform')).toBe(`translate(${-after.x} ${-after.y}) scale(1)`);
  });

  it('keeps following Quantum Moon after a completed map click and repeated hover relocations', () => {
    const { element, map, focusMoon, moonPosition } = mountMap();
    const surface = element('.atlas-map-surface');
    Object.assign(surface, { setPointerCapture() {}, hasPointerCapture: () => true, releasePointerCapture() {} });
    const sun = screen.getByRole('button', { name: 'Sun, Star' });
    const click = { clientX: mapBounds.left + mapBounds.width / 2, clientY: mapBounds.top + mapBounds.height / 2 };
    fireEvent.pointerDown(sun, click);
    fireEvent.pointerUp(surface, click);
    expect(sun.getAttribute('aria-pressed')).toBe('true');

    focusMoon();
    for (let i = 0; i < 2; i++) {
      fireEvent.pointerMove(surface, { clientX: mapBounds.left, clientY: mapBounds.top });
      act(() => vi.advanceTimersByTime(500));
      const before = moonPosition();
      const local = map.worldToScreen(before);
      fireEvent.pointerMove(surface, { clientX: mapBounds.left + local.x, clientY: mapBounds.top + local.y });
      const after = moonPosition();
      expect(after).not.toEqual(before);
      expect(element('.camera-world').getAttribute('transform')).toBe(`translate(${-after.x} ${-after.y}) scale(1)`);
    }
  });
});
