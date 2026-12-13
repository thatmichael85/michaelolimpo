import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * False while rendering on the server (the build-time prerender) and during hydration, so that first
 * client render matches the prerendered HTML; true straight after, and in a plain client render (008-D3).
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
