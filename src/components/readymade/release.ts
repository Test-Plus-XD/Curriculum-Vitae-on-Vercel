import type { WebGLRenderer } from 'three';

// Frees a renderer. A canvas that has left the page also gives up its graphics context, instead of keeping it until the browser clears
// up: a browser holds only about sixteen of them, and a long visit would use them up. A canvas that is still in the page keeps its
// context, because React may draw on the same one again, as Strict Mode does in development.
export function releaseRenderer(renderer: WebGLRenderer) {
  renderer.dispose();
  if (!renderer.domElement.isConnected) renderer.forceContextLoss();
}
