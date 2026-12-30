import { setTimeout as delay } from 'node:timers/promises'

// Visible attaches suppress main-start hiding; remember it so failed attaches can hide the PTY again.
export const attachingRendererViewPtys = new Map<
  string,
  { views: number; skippedHide: boolean; since: number }
>()

// Counted from the view's start, so one that hangs delays all hidden restores together only once.
const SHOWN_FIRST_MS = 1_000

const waitingRestores = new Map<string, Set<() => void>>()

/** Runs `onShown` when the user opens this terminal while its history still waits; returns the unsubscribe. */
export function onRestoreShown(ptyId: string, onShown: () => void): () => void {
  const waiting = waitingRestores.get(ptyId) ?? new Set()
  waitingRestores.set(ptyId, waiting.add(onShown))
  return () => {
    waiting.delete(onShown)
    if (waiting.size === 0 && waitingRestores.get(ptyId) === waiting) {
      waitingRestores.delete(ptyId)
    }
  }
}

export function prioritizeRestore(ptyId: string): void {
  for (const onShown of waitingRestores.get(ptyId) ?? []) {
    onShown()
  }
}

/** Holds a hidden terminal's restore while one the user is looking at attaches. */
export async function yieldToShownRestore(ptyId: string): Promise<void> {
  const isShownWaiting = (): boolean =>
    !attachingRendererViewPtys.has(ptyId) &&
    [...attachingRendererViewPtys.values()].some(
      ({ since }) => performance.now() - since < SHOWN_FIRST_MS
    )
  while (isShownWaiting()) {
    await delay(5)
  }
}
