'use client';

import { useSyncExternalStore, type ComponentProps } from 'react';

/// The words printed inside a drawing. They belong to the picture, like the lines around them, and taken out of it they read as
/// noise: "fish 0.878 crab 0.000". So the browser draws them, and the page's HTML does not carry them. What a drawing shows is
/// written out beside it as a sentence, and that sentence is in the HTML.

// There is nothing to watch. The answer changes once, when React takes the page over, and React asks again by itself.
const watchNothing = () => () => {};

// Whether the labels are in the document. They are not in the server's HTML, nor while React takes that HTML over, but anything
// first rendered in the browser has them from the start. Every label changes in the same commit, so an effect that has to find
// them waits for this and lists it as a dependency.
export function useDrawn(): boolean {
  return useSyncExternalStore(watchNothing, () => true, () => false);
}

// A <text> element that only the browser draws. It takes the same attributes.
export default function Label(props: ComponentProps<'text'>) {
  return useDrawn() ? <text {...props} /> : null;
}
