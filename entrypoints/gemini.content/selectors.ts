/**
 * Everything Gemjects knows about Gemini's DOM lives in this file.
 *
 * Checked against the live page on 2026-12-02. Nothing matches on UI text,
 * since Gemini is localized. Sidebar structure at that date:
 *
 *   bard-sidenav
 *     infinite-scroller
 *       mat-nav-list                              (New chat, Library, ...)
 *       expandable-section[storagekey=notebooks]  (.expanded when open)
 *         button.expandable-section-header > .expandable-section-title
 *         .expandable-section-content > ... > mat-nav-list
 *           gem-nav-list-item[data-test-id=new-notebook-button]
 *           project-sidenav-list-item > gem-nav-list-item   (one per notebook)
 *       div.section-divider
 *       expandable-section[storagekey=chats]
 *         gem-nav-list-item[data-test-id=conversation][data-conversation-id=c_<id>]
 *           a[href="/app/<id>"] .title-text
 *   bard-sidenav-content                          (chat area, position: relative)
 *
 * Gemini is an Angular app with component-scoped CSS, so its class names only
 * take effect together with generated `_ngcontent-*` attributes. That is why
 * the sidebar section is built by cloning real nodes instead of new markup.
 */
import { getCurrentChatId } from '@/lib/gemini';
import type { Account } from '@/lib/types';

export const findSidebar = () => document.querySelector<HTMLElement>('bard-sidenav');

/** The "Notebooks" section: the template and anchor for our "Projects" one. */
export const findNotebooksSection = () =>
  document.querySelector<HTMLElement>(
    'bard-sidenav expandable-section[storagekey="notebooks"]',
  );

/** Selectors used inside a (cloned) expandable section. */
export const SECTION = {
  header: 'button.expandable-section-header',
  title: '.expandable-section-title',
  headerActions: '.expandable-section-header-actions',
  content: '.expandable-section-content',
  list: 'mat-nav-list',
  /** The "New notebook" row: a plain icon + label row, used as item template. */
  itemTemplate: 'gem-nav-list-item[data-test-id="new-notebook-button"]',
  itemLink: 'a',
  itemIcon: 'mat-icon',
  itemLabel: '.title-text',
  /** Class Gemini toggles on the section when it is open. */
  expandedClass: 'expanded',
  /** Spacer between sections; a sibling of the section. */
  dividerClass: 'section-divider',
} as const;

/** The area that holds the chat; the projects page is laid over it. */
export const findMainContainer = () =>
  document.querySelector<HTMLElement>('bard-sidenav-content');

const GENERIC_TITLES = /^(google )?gemini$/i;

/** Best title we can find for a chat id: its sidebar entry, else the tab title. */
export function getChatTitle(chatId: string): string {
  const id = CSS.escape(chatId);
  const item =
    document.querySelector<HTMLElement>(`[data-conversation-id="c_${id}"]`) ??
    document.querySelector<HTMLElement>(`bard-sidenav a[href$="/app/${id}"]`);
  const fromSidebar =
    item?.querySelector('.title-text')?.textContent ??
    (item?.matches('a') ? item : item?.querySelector('a'))?.getAttribute('aria-label');
  if (fromSidebar?.trim()) return fromSidebar.trim();

  // The sidebar only lists recent chats; older ones fall back to the tab title.
  const tabTitle = document.title.replace(/\s*[-–|]\s*(google )?gemini$/i, '').trim();
  if (tabTitle && !GENERIC_TITLES.test(tabTitle)) return tabTitle;
  return 'Untitled chat';
}

export function getCurrentChat() {
  const id = getCurrentChatId(location.href);
  return id ? { id, title: getChatTitle(id) } : null;
}

/**
 * A sidebar chat's "⋮" menu. It is an Angular Material menu that opens in the
 * CDK overlay, away from the chat it belongs to:
 *
 *   .cdk-overlay-container                       (z-index 1000)
 *     .cdk-overlay-backdrop                      (transparent; a click closes the menu)
 *     .cdk-overlay-pane
 *       .mat-mdc-menu-panel.conversation-actions-menu
 *         .mat-mdc-menu-content > div
 *           button[mat-menu-item][data-test-id=rename-button]
 *             span.mat-mdc-menu-item-text
 *               gem-icon > mat-icon[fonticon=edit]
 *               span.gem-menu-item-label
 *           ...
 *           button[mat-menu-item][data-test-id=delete-button]
 *
 * A click anywhere in the panel closes the menu.
 */
export const CHAT_MENU = {
  panel: '.conversation-actions-menu',
  item: '[mat-menu-item]',
  /** Cloned as the template for our own items. */
  templateItem: '[data-test-id="rename-button"]',
  deleteItem: '[data-test-id="delete-button"]',
  itemIcon: 'mat-icon',
  itemLabel: '.gem-menu-item-label',
  conversation: 'gem-nav-list-item[data-test-id="conversation"]',
  backdrop: '.cdk-overlay-backdrop',
} as const;

export const findOpenChatMenu = () =>
  document.querySelector<HTMLElement>(CHAT_MENU.panel);

/** Chat id of a sidebar conversation row (`c_<id>` → `<id>`). */
export function chatIdFromConversation(el: Element): string | null {
  const raw = el.getAttribute('data-conversation-id');
  return raw ? raw.replace(/^c_/, '') : null;
}

/** Closes Gemini's open menu, the way clicking outside it would. */
export const closeGeminiMenu = () =>
  document.querySelector<HTMLElement>(CHAT_MENU.backdrop)?.click();

/**
 * The signed-in Google account, or null if signed out or the page changed.
 *
 * Gemini's HTML has an inline `window.WIZ_global_data = {...}` script with
 * the account's numeric ID under "S06Grb" and its email under "oPEP7c"
 * (checked 2026-12-02). Content scripts can't see page variables, so the
 * script's text is read instead. The account button's label, "Google
 * Account: <name> (<email>)" in the page's language, backs up the email.
 */
export function getSignedInAccount(): Account | null {
  // Switching accounts reloads the page, so one read is enough.
  if (signedInAccount === undefined) signedInAccount = readSignedInAccount();
  return signedInAccount;
}
let signedInAccount: Account | null | undefined;

function readSignedInAccount(): Account | null {
  for (const script of document.scripts) {
    const text = script.textContent;
    if (!text?.includes('WIZ_global_data')) continue;
    const id = text.match(/"S06Grb":"(\d+)"/)?.[1];
    if (!id) return null;
    const email = jsonString(text.match(/"oPEP7c":"((?:[^"\\]|\\.)*)"/)?.[1]) ?? accountButtonEmail();
    return { id, email: email ?? '' };
  }
  return null;
}

const jsonString = (raw: string | undefined) => {
  if (raw === undefined) return null;
  try {
    return JSON.parse(`"${raw}"`) as string;
  } catch {
    return null;
  }
};

const accountButtonEmail = () =>
  document
    .querySelector('a[href^="https://accounts.google.com/SignOutOptions"]')
    ?.getAttribute('aria-label')
    ?.match(/[^\s()]+@[^\s()]+/)?.[0] ?? null;
