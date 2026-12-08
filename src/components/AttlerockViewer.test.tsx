// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import AttlerockViewer from './AttlerockViewer';
vi.mock('@google/model-viewer', () => ({}));

it('loads the bundled game terrain automatically and reports when it is ready', async () => {
  const {container} = render(<AttlerockViewer />);
  await waitFor(() => expect(container.querySelector('model-viewer')).toHaveAttribute(
    'src', `${import.meta.env.BASE_URL}models/attlerock/scene.gltf`,
  ));
  const viewer = container.querySelector('model-viewer')!;
  expect(viewer).toHaveAttribute('camera-controls');
  expect(container.querySelector('input[type="file"]')).toBeNull();
  fireEvent(viewer, new Event('load'));
  expect(screen.queryByRole('status')).toBeNull();
});

it('scrolls both smoke textures upward and pauses for reduced motion', async () => {
  const motion = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => motion);
  const frames = new Map<number, FrameRequestCallback>();
  let nextId = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextId, callback);
    return nextId;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  const advance = (time: number) => {
    const callbacks = Array.from(frames.values());
    frames.clear();
    callbacks.forEach(callback => callback(time));
  };
  const {container, unmount} = render(<AttlerockViewer />);
  try {
    await waitFor(() => expect(container.querySelector('model-viewer')).toHaveAttribute('src'));
    const viewer = container.querySelector('model-viewer')!;
    const materials = ['Effects_HEA_SmokeColumn_Short_mat', 'Effects_HEA_SmokeColumn_Tall_mat', 'Props_HEA_CampfireRocks_mat']
      .map(name => ({ name, pbrMetallicRoughness: { baseColorTexture: { texture: { sampler: { setOffset: vi.fn() } } } } }));
    Object.assign(viewer, { model: { materials }, modelIsVisible: true });
    fireEvent(viewer, new Event('load'));
    advance(0);
    advance(3000);
    const offsets = materials.map(material => material.pbrMetallicRoughness.baseColorTexture.texture.sampler.setOffset);
    expect(offsets[0]).toHaveBeenLastCalledWith({ u: 0, v: 0.25 });
    expect(offsets[1]).toHaveBeenLastCalledWith({ u: 0, v: 0.25 });
    expect(offsets[2]).not.toHaveBeenCalled();
    motion.matches = true;
    motion.dispatchEvent(new Event('change'));
    expect(frames.size).toBe(0);
    motion.matches = false;
    motion.dispatchEvent(new Event('change'));
    expect(frames.size).toBe(1);
  } finally {
    unmount();
    vi.unstubAllGlobals();
  }
  expect(frames.size).toBe(0);
});
