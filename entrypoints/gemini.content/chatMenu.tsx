import { createRoot } from 'react-dom/client';
import { findChatProject, getProjects, removeChatFromProject, watchProjects } from '@/lib/storage';
import type { Project } from '@/lib/types';
import {
  cancelClosePicker,
  closePicker,
  getMenuUi,
  scheduleClosePicker,
  setMenuUi,
} from './menuState';
import { ProjectMenu } from './ProjectMenu';
import {
  CHAT_MENU,
  chatIdFromConversation,
  findOpenChatMenu,
  getChatTitle,
} from './selectors';

const ITEM_CLASS = 'gemjects-menu-item';
const CHEVRON =
  '<svg class="gemjects-menu-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';

/**
 * Adds "Add to project" / "Change to project" and "Remove from project" to
 * the "⋮" menu of Gemini's sidebar chats. The items are clones of Gemini's
 * own (for its scoped styles); the project picker and the dialogs are ours,
 * rendered in a separate host on document.body.
 */
export function createChatMenu() {
  let projects: Project[] = [];
  /** The chat whose "⋮" was clicked last: the menu itself doesn't say. */
  let chatId: string | null = null;
  let menuWasOpen = false;

  const host = document.createElement('div');
  host.className = 'gemjects-root gemjects-menu-host';
  document.body.append(host);
  const root = createRoot(host);
  root.render(<ProjectMenu />);

  const unwatch = watchProjects((p) => {
    projects = p;
    place();
  });
  void getProjects().then((p) => ((projects = p), place()));

  // Only the row's own buttons ("⋮") count, so a menu opened elsewhere
  // never gets a stale chat id.
  const track = (e: Event) => {
    const target = e.target as Element | null;
    const row = target?.closest?.(CHAT_MENU.conversation);
    if (row && target?.closest('button')) chatId = chatIdFromConversation(row);
  };
  document.addEventListener('click', track, true);

  function menuItem(template: HTMLElement, icon: string, label: string) {
    const el = template.cloneNode(true) as HTMLElement;
    el.classList.add(ITEM_CLASS);
    el.classList.remove('cdk-focused', 'cdk-program-focused', 'cdk-keyboard-focused');
    el.removeAttribute('data-test-id');
    el.removeAttribute('jslog');
    el.setAttribute('tabindex', '-1');
    el.querySelector(CHAT_MENU.itemIcon)?.setAttribute('fonticon', icon);
    el.querySelector('gem-icon')?.setAttribute('fonticonname', icon);
    const labelEl = el.querySelector(CHAT_MENU.itemLabel);
    if (labelEl) labelEl.textContent = label;
    return el;
  }

  function inject(panel: HTMLElement, id: string) {
    const template =
      panel.querySelector<HTMLElement>(CHAT_MENU.templateItem) ??
      panel.querySelector<HTMLElement>(CHAT_MENU.item);
    if (!template?.parentElement) return;

    const chat = { id, title: getChatTitle(id) };
    const current = findChatProject(projects, id);
    const items: HTMLElement[] = [];

    const add = menuItem(
      template,
      current ? 'drive_file_move' : 'create_new_folder',
      current ? 'Change to project' : 'Add to project',
    );
    add.setAttribute('aria-haspopup', 'menu');
    add.insertAdjacentHTML('beforeend', CHEVRON);
    const open = () => {
      cancelClosePicker();
      const ui = getMenuUi();
      if (ui.kind === 'picker' && ui.chat.id === id) return;
      setMenuUi({ kind: 'picker', chat, anchor: add.getBoundingClientRect() });
    };
    add.addEventListener('mouseenter', open);
    add.addEventListener('mouseleave', scheduleClosePicker);
    add.addEventListener('click', (e) => {
      e.stopPropagation(); // mat-menu closes on any click inside its panel
      open();
    });
    add.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        open();
      }
    });
    items.push(add);

    if (current) {
      const remove = menuItem(template, 'folder_off', 'Remove from project');
      // Not stopped: the click bubbles up and mat-menu closes itself.
      remove.addEventListener('click', () => void removeChatFromProject(current.id, id));
      items.push(remove);
    }

    // Hovering any of Gemini's own items closes the picker, like a submenu.
    for (const other of panel.querySelectorAll<HTMLElement>(CHAT_MENU.item)) {
      if (!other.classList.contains(ITEM_CLASS)) other.addEventListener('mouseenter', closePicker);
    }
    for (const item of items) {
      item.dataset.gemjectsKey = key(id);
      if (item !== add) item.addEventListener('mouseenter', closePicker);
    }

    const del = panel.querySelector(CHAT_MENU.deleteItem);
    if (del?.parentElement) del.before(...items);
    else template.parentElement.append(...items);
  }

  /** Changes whenever the injected items would read differently. */
  const key = (id: string) => `${id}:${findChatProject(projects, id)?.id ?? ''}`;

  /** Keeps our items in the open chat menu up to date. Safe to call often. */
  function place() {
    const panel = findOpenChatMenu();
    if (!panel) {
      // The menu closed: forget its chat, so the next menu must say whose it is.
      if (menuWasOpen) chatId = null;
      menuWasOpen = false;
      closePicker();
      return;
    }
    menuWasOpen = true;
    if (!chatId) return;
    // Angular may keep a chat's menu panel between openings: drop stale items.
    const ours = panel.querySelectorAll<HTMLElement>(`.${ITEM_CLASS}`);
    if (ours[0]?.dataset.gemjectsKey === key(chatId)) return;
    ours.forEach((el) => el.remove());
    inject(panel, chatId);
  }

  return {
    place,
    destroy() {
      unwatch();
      document.removeEventListener('click', track, true);
      document.querySelectorAll(`.${ITEM_CLASS}`).forEach((el) => el.remove());
      root.unmount();
      host.remove();
    },
  };
}
