import { StrictMode, useLayoutEffect, useRef } from 'react';
import { render } from '@testing-library/react';
import type { WebGLRenderer } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { releaseRenderer } from './release';

// A canvas whose renderer, reduced to what a release touches, is made and released by a layout effect, as `useGSAP` does it.
function Stage({ onLoss }: { onLoss: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const renderer = { domElement: ref.current, dispose: () => {}, forceContextLoss: onLoss } as unknown as WebGLRenderer;
    return () => releaseRenderer(renderer);
  }, [onLoss]);
  return <canvas ref={ref} />;
}

describe('releasing a renderer', () => {
  it('gives the graphics context back once the canvas has left the page', async () => {
    const onLoss = vi.fn();
    const { unmount } = render(<Stage onLoss={onLoss} />);
    unmount();
    await Promise.resolve();
    expect(onLoss).toHaveBeenCalledOnce();
  });

  it('leaves the context to a canvas that stays, whose effect React runs twice in development', async () => {
    const onLoss = vi.fn();
    render(
      <StrictMode>
        <Stage onLoss={onLoss} />
      </StrictMode>,
    );
    await Promise.resolve();
    expect(onLoss).not.toHaveBeenCalled();
  });
});
