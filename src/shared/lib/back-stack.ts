// src/shared/lib/back-stack.ts
//
// ONE back-dismiss stack for the whole app. Every dismissible layer (sheet, drawer, modal, dropdown, search…) registers a
// `close` callback while it is open. Telegram's native BackButton (and any other "back" source) first closes the TOP
// layer; only when no layer is open does it navigate the router. Order of priority:
//   1. topmost sheet / drawer / modal / menu   2. page-level wizards (studio / checkout events)   3. router history
//   4. root screen (BackButton hidden)
import { useEffect, useRef, useSyncExternalStore } from "react";

interface Layer {
  id: number;
  close: () => void;
}

let layers: Layer[] = [];
let seq = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Registers a layer; returns the remover. Call when the layer opens, remove when it closes (any way it closes). */
export function pushBackLayer(close: () => void): () => void {
  const layer: Layer = { id: ++seq, close };
  layers = [...layers, layer];
  emit();
  return () => {
    layers = layers.filter((l) => l.id !== layer.id);
    emit();
  };
}

/** Closes the topmost layer. Returns true when a layer handled the back press. */
export function closeTopBackLayer(): boolean {
  const top = layers[layers.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

/** Non-reactive: is any layer open right now? */
export function hasBackLayer(): boolean {
  return layers.length > 0;
}

function subscribe(cb: () => void) {
  subs.add(cb);
  return () => subs.delete(cb);
}

/** Reactive: is any dismissible layer currently open? (drives BackButton visibility) */
export function useHasBackLayer(): boolean {
  return useSyncExternalStore(subscribe, () => layers.length > 0, () => false);
}

/** Register `close` while `active` is true (for hand-rolled popups). The callback may change freely between renders. */
export function useBackLayer(active: boolean, close: () => void) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    if (!active) return;
    return pushBackLayer(() => ref.current());
  }, [active]);
}

/** Closes a Radix/vaul layer the same way the Escape key would (respects onEscapeKeyDown guards, topmost layer only). */
export function pressEscape() {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
}
