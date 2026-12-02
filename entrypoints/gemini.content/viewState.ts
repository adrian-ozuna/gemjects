import { useSyncExternalStore } from 'react';

/**
 * Which Gemjects page (if any) is covering the chat area. Shared by the
 * sidebar section and the page overlay, which are separate React roots.
 */
export type PageState =
  | { page: 'none' }
  | { page: 'all' }
  | { page: 'project'; id: string };

const HISTORY_FLAG = 'gemjects';
let state: PageState = { page: 'none' };
const listeners = new Set<() => void>();

function set(next: PageState) {
  state = next;
  listeners.forEach((l) => l());
}

/** Opens a page, adding a history entry so the browser's Back closes it. */
export function openPage(next: Exclude<PageState, { page: 'none' }>) {
  if (state.page === 'none') {
    history.pushState({ ...history.state, [HISTORY_FLAG]: true }, '');
  }
  set(next);
}

export function closePage() {
  if (state.page === 'none') return;
  if (history.state?.[HISTORY_FLAG]) history.back(); // popstate does the rest
  else set({ page: 'none' });
}

/** Call when Gemini itself navigated: our page must get out of the way. */
export function dismissPage() {
  if (state.page !== 'none') set({ page: 'none' });
}

export function onPopState() {
  if (!history.state?.[HISTORY_FLAG]) dismissPage();
}

export const usePageState = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
