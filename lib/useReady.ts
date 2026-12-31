import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * False in the HTML from the server, true once React is running. Until then nothing
 * hears a click, so whatever depends on React stays disabled instead of ignoring it.
 */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);
