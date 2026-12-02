import { useSyncExternalStore } from 'react';
import type { ChatRef } from '@/lib/types';

/**
 * What the body-level host is showing: the "Add to project" flow of a chat's
 * menu, or the "⋮" menu of a sidebar project and its dialogs. It lives outside
 * Gemini's menu (see chatMenu.tsx), so dialogs survive the menu closing.
 */
export type Chat = Pick<ChatRef, 'id' | 'title'>;
export type MenuUi =
  | { kind: 'none' }
  | { kind: 'picker'; chat: Chat; anchor: DOMRect }
  | { kind: 'new'; chat: Chat; name: string }
  | { kind: 'confirm'; chat: Chat; toId: string }
  | { kind: 'projectActions'; projectId: string; anchor: DOMRect }
  | { kind: 'renameProject'; projectId: string }
  | { kind: 'deleteProject'; projectId: string }
  | { kind: 'removeChat'; projectId: string; chatId: string };

let ui: MenuUi = { kind: 'none' };
const listeners = new Set<() => void>();
let closeTimer: ReturnType<typeof setTimeout> | undefined;

export const getMenuUi = () => ui;

export function setMenuUi(next: MenuUi) {
  clearTimeout(closeTimer);
  ui = next;
  listeners.forEach((l) => l());
}

export function closePicker() {
  if (ui.kind === 'picker') setMenuUi({ kind: 'none' });
}

/** Closes the picker shortly, unless the pointer comes back in time. */
export function scheduleClosePicker() {
  clearTimeout(closeTimer);
  closeTimer = setTimeout(closePicker, 250);
}

export const cancelClosePicker = () => clearTimeout(closeTimer);

/** Calls `listener` whenever the state changes; returns the unsubscribe. */
export function subscribeMenuUi(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useMenuUi = () => useSyncExternalStore(subscribeMenuUi, () => ui);

export const closeMenuUi = () => setMenuUi({ kind: 'none' });
