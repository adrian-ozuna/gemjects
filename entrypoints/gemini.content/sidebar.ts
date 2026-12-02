import {
  createProject,
  getProjects,
  projectNameError,
  sidebarCollapsedItem,
  watchProjects,
} from '@/lib/storage';
import type { Project } from '@/lib/types';
import { closeMenuUi, getMenuUi, setMenuUi, subscribeMenuUi } from './menuState';
import { ROW_ACTIONS_ATTR } from './ProjectActions';
import { findNotebooksSection, SECTION } from './selectors';
import { openPage } from './viewState';

const MAX_VISIBLE = 5;

/**
 * The "Projects" section of Gemini's sidebar. It is a clone of the
 * "Notebooks" section (see selectors.ts for why), re-labelled and filled with
 * our own rows, so it looks and collapses exactly like the original.
 */
export function createSidebarSection() {
  let section: HTMLElement | null = null;
  let divider: HTMLElement | null = null;
  let itemTemplate: HTMLElement | null = null;
  let projects: Project[] = [];
  let collapsed = false;
  let creating = false;

  const unwatch = [
    watchProjects((p) => ((projects = p), render())),
    sidebarCollapsedItem.watch((v) => ((collapsed = !!v), render())),
    subscribeMenuUi(markOpenMenu),
  ];
  void getProjects().then((p) => ((projects = p), render()));
  void sidebarCollapsedItem.getValue().then((v) => ((collapsed = v), render()));

  /** Clones the Notebooks section into an empty Projects shell. */
  function build(notebooks: HTMLElement): boolean {
    const template = notebooks.querySelector<HTMLElement>(SECTION.itemTemplate);
    if (!template) return false; // Notebooks hasn't rendered its rows yet.

    const clone = notebooks.cloneNode(true) as HTMLElement;
    const header = clone.querySelector<HTMLElement>(SECTION.header);
    const title = clone.querySelector<HTMLElement>(SECTION.title);
    const content = clone.querySelector<HTMLElement>(SECTION.content);
    const list = clone.querySelector<HTMLElement>(SECTION.list);
    if (!header || !title || !content || !list) return false;

    clone.setAttribute('storagekey', 'gemjects-projects');
    clone.classList.add('gemjects-section');
    clone.querySelector(SECTION.headerActions)?.replaceChildren();
    title.textContent = 'Projects';
    content.id = 'gemjects-section-content';
    header.setAttribute('aria-controls', content.id);
    header.setAttribute('aria-label', 'Show or hide Projects');
    header.addEventListener('click', () => {
      void sidebarCollapsedItem.setValue(!collapsed);
    });
    list.setAttribute('aria-label', 'Projects');
    list.replaceChildren();

    itemTemplate = template.cloneNode(true) as HTMLElement;
    itemTemplate.removeAttribute('data-test-id');
    section = clone;

    const next = notebooks.nextElementSibling;
    divider = next?.classList.contains(SECTION.dividerClass)
      ? (next.cloneNode(true) as HTMLElement)
      : null;
    return true;
  }

  function item(icon: string, label: string, onClick: () => void) {
    const el = itemTemplate!.cloneNode(true) as HTMLElement;
    const link = el.querySelector<HTMLAnchorElement>(SECTION.itemLink)!;
    link.setAttribute('href', '#');
    link.setAttribute('role', 'button');
    link.setAttribute('aria-label', label);
    link.title = label;
    link.addEventListener('click', (e) => {
      e.preventDefault();
      onClick();
    });
    // Icons are ligatures of Gemini's symbol font, chosen by this attribute.
    el.querySelector(SECTION.itemIcon)?.setAttribute('fonticon', icon);
    el.querySelector(SECTION.itemLabel)!.textContent = label;
    return el;
  }

  /** The "New project" row while the user is typing the name. */
  function nameInputItem() {
    const el = item('add_2', '', () => {});
    const input = document.createElement('input');
    input.className = 'gemjects-input';
    input.placeholder = 'Project name';
    input.setAttribute('aria-label', 'Project name');
    input.maxLength = 80;
    const finish = (save: boolean) => {
      if (!creating) return;
      creating = false;
      if (save) void createProject(input.value);
      render();
    };
    const setError = (error: string | null) => {
      input.classList.toggle('gemjects-input-invalid', !!error);
      input.title = error ?? '';
      input.setCustomValidity(error ?? '');
      if (error) input.reportValidity(); // the browser's bubble says why
      if (error) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    };
    input.addEventListener('input', () => setError(null));
    input.addEventListener('keydown', (e) => {
      e.stopPropagation(); // keep Gemini's keyboard shortcuts out of it
      if (e.key === 'Enter') {
        if (!input.value.trim()) return finish(false);
        const error = projectNameError(projects, input.value);
        if (error) setError(error); // keep typing; blur or Escape cancels
        else finish(true);
      } else if (e.key === 'Escape') {
        finish(false);
      }
    });
    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('blur', () => finish(false));
    el.querySelector(SECTION.itemLabel)!.replaceChildren(input);
    queueMicrotask(() => input.focus());
    return el;
  }

  /** Adds the "⋮" button that opens a project's Rename / Delete menu. */
  function projectItem(project: Project) {
    const el = item('folder', project.name, () => openPage({ page: 'project', id: project.id }));
    el.classList.add('gemjects-project-row');
    el.dataset.gemjectsProjectId = project.id;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gemjects-row-actions';
    button.setAttribute(ROW_ACTIONS_ATTR, project.id);
    button.setAttribute('aria-label', `Options for ${project.name}`);
    button.title = 'Options';
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-expanded', 'false');
    // Gemini's own icon font, like the "⋮" of its recent chats.
    const icon = el.querySelector(SECTION.itemIcon)?.cloneNode(true) as HTMLElement | undefined;
    if (icon) {
      icon.setAttribute('fonticon', 'more_vert');
      button.append(icon);
    } else {
      button.textContent = '⋮';
    }
    button.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const ui = getMenuUi();
      if (ui.kind === 'projectActions' && ui.projectId === project.id) closeMenuUi();
      else {
        setMenuUi({
          kind: 'projectActions',
          projectId: project.id,
          anchor: button.getBoundingClientRect(),
        });
      }
    });
    el.append(button);
    return el;
  }

  /** Keeps the "⋮" of the project whose menu is open visible and marked. */
  function markOpenMenu() {
    if (!section) return;
    const ui = getMenuUi();
    const openId = ui.kind === 'projectActions' ? ui.projectId : null;
    for (const row of section.querySelectorAll<HTMLElement>('.gemjects-project-row')) {
      const open = row.dataset.gemjectsProjectId === openId;
      row.classList.toggle('gemjects-actions-open', open);
      row.querySelector('.gemjects-row-actions')?.setAttribute('aria-expanded', String(open));
    }
  }

  function render() {
    if (!section) return;
    section.classList.toggle(SECTION.expandedClass, !collapsed);
    section
      .querySelector(SECTION.header)
      ?.setAttribute('aria-expanded', String(!collapsed));

    const visible = projects.filter((p) => !p.hidden);
    const rows = [
      creating
        ? nameInputItem()
        : item('add_2', 'New project', () => ((creating = true), render())),
      ...visible
        .slice(0, MAX_VISIBLE)
        .map(projectItem),
    ];
    if (visible.length > MAX_VISIBLE) {
      rows.push(item('more_horiz', 'View all projects', () => openPage({ page: 'all' })));
    }
    section.querySelector(SECTION.list)!.replaceChildren(...rows);
    markOpenMenu();
  }

  return {
    /** Puts the section right below Notebooks. Safe to call repeatedly. */
    place() {
      const notebooks = findNotebooksSection();
      if (!notebooks) return;
      if (!section) {
        if (!build(notebooks)) return;
        render();
      }
      if (section!.isConnected && section!.parentElement === notebooks.parentElement) return;
      // notebooks, (divider), Projects, <Gemini's own divider>, chats
      notebooks.after(...(divider ? [divider, section!] : [section!]));
    },
    destroy() {
      unwatch.forEach((u) => u());
      section?.remove();
      divider?.remove();
    },
  };
}
