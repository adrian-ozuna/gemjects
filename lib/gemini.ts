export const GEMINI_ORIGIN = 'https://gemini.google.com';

/** Message the popup sends to the content script to learn which chat is open. */
export const GET_CURRENT_CHAT = 'gemjects:get-current-chat';
export type CurrentChatResponse = { id: string; title: string } | null;

/**
 * Chat id from a Gemini URL: /app/<id>, /u/1/app/<id>, /gem/<gem>/<id>.
 * Returns null on the new-chat page.
 */
export function getCurrentChatId(url: string): string | null {
  const { pathname } = new URL(url, GEMINI_ORIGIN);
  return pathname.match(/\/(?:app|gem\/[^/]+)\/([0-9a-z_-]{8,})\/?$/i)?.[1] ?? null;
}

/**
 * Link to a chat. With an email, Google opens it in that account even when
 * another one is the default (`authuser` takes an email or a `/u/<n>` index;
 * the index depends on sign-in order, so the email is used).
 */
export function chatUrl(chatId: string, accountEmail?: string | null) {
  const url = new URL(`/app/${chatId}`, GEMINI_ORIGIN);
  if (accountEmail) url.searchParams.set('authuser', accountEmail);
  return url.href;
}
