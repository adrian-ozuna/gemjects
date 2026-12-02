import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PencilIcon, TrashIcon } from '@/components/icons';
import {
  deleteProject,
  projectNameError,
  removeChatFromProject,
  renameProject,
} from '@/lib/storage';
import type { ChatRef, Project } from '@/lib/types';
import { Dialog, FieldError } from './Dialog';
import { closeMenuUi, setMenuUi, type MenuUi } from './menuState';

export type ActionsUi = Extract<
  MenuUi,
  { kind: 'projectActions' | 'renameProject' | 'deleteProject' | 'removeChat' }
>;

/** Marks the sidebar's "⋮" buttons, so clicking one isn't an outside click. */
export const ROW_ACTIONS_ATTR = 'data-gemjects-project-actions';

/**
 * The "⋮" menu of a project in the sidebar's Projects section, and the
 * dialogs it opens. Everything here only changes Gemjects' own storage.
 */
export function ProjectActions({ state, projects }: { state: ActionsUi; projects: Project[] }) {
  const project = projects.find((p) => p.id === state.projectId);
  const chat =
    state.kind === 'removeChat' ? project?.chats.find((c) => c.id === state.chatId) : undefined;
  const gone = !project || (state.kind === 'removeChat' && !chat);

  // Removed elsewhere (e.g. from the popup) while open: nothing left to act on.
  useEffect(() => {
    if (gone) closeMenuUi();
  }, [gone]);
  if (!project) return null;

  switch (state.kind) {
    case 'projectActions':
      return <ActionsMenu key={project.id} project={project} anchor={state.anchor} />;
    case 'renameProject':
      return <RenameProjectDialog project={project} projects={projects} />;
    case 'deleteProject':
      return <DeleteProjectDialog project={project} />;
    case 'removeChat':
      return chat ? <RemoveChatDialog project={project} chat={chat} /> : null;
  }
}

const GAP = 4;
const MARGIN = 8;

function ActionsMenu({ project, anchor }: { project: Project; anchor: DOMRect }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: anchor.left, top: anchor.bottom + GAP });

  // Below the "⋮", left-aligned with it; flips up and stays on screen.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const left = Math.max(MARGIN, Math.min(anchor.left, innerWidth - MARGIN - width));
    let top = anchor.bottom + GAP;
    if (top + height > innerHeight - MARGIN) top = Math.max(MARGIN, anchor.top - GAP - height);
    setPos({ left, top });
  }, [anchor]);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    const onPointerDown = (e: Event) => {
      const target = e.target as Element | null;
      if (ref.current?.contains(target)) return;
      // The "⋮" toggles the menu itself.
      if (target?.closest?.(`[${ROW_ACTIONS_ATTR}]`)) return;
      closeMenuUi();
    };
    // Scrolling the sidebar would leave the menu floating away from its row.
    const onScroll = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) closeMenuUi();
    };
    document.addEventListener('mousedown', onPointerDown, true);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', closeMenuUi);
    window.addEventListener('blur', closeMenuUi);
    return () => {
      document.removeEventListener('mousedown', onPointerDown, true);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', closeMenuUi);
      window.removeEventListener('blur', closeMenuUi);
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    e.stopPropagation(); // Gemini's shortcuts stay out of the menu.
    const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      closeMenuUi();
      document
        .querySelector<HTMLElement>(`[${ROW_ACTIONS_ATTR}="${CSS.escape(project.id)}"]`)
        ?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(i + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length]?.focus();
    }
  };

  return (
    <div
      ref={ref}
      className="gemjects-picker gemjects-actions-menu"
      role="menu"
      aria-label={`Options for ${project.name}`}
      style={{ left: pos.left, top: pos.top }}
      onKeyDown={onKeyDown}
    >
      <button
        className="gemjects-picker-option gemjects-picker-new"
        role="menuitem"
        onClick={() => setMenuUi({ kind: 'renameProject', projectId: project.id })}
      >
        <PencilIcon />
        Rename
      </button>
      <button
        className="gemjects-picker-option gemjects-picker-new"
        role="menuitem"
        onClick={() => setMenuUi({ kind: 'deleteProject', projectId: project.id })}
      >
        <TrashIcon />
        Delete
      </button>
    </div>
  );
}

const ERROR_ID = 'gemjects-rename-error';

function RenameProjectDialog({ project, projects }: { project: Project; projects: Project[] }) {
  const [name, setName] = useState(project.name);
  const [busy, setBusy] = useState(false);
  const error = projectNameError(projects, name, project.id);
  const unchanged = name.trim() === project.name;

  const save = async () => {
    if (error || unchanged || busy) return;
    setBusy(true);
    // Storage re-checks the name; if it got taken meanwhile, the error shows.
    if (await renameProject(project.id, name)) closeMenuUi();
    else setBusy(false);
  };

  return (
    <Dialog title="Rename project" onCancel={closeMenuUi}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <input
          className="gemjects-input gemjects-input-boxed gemjects-dialog-input"
          autoFocus
          value={name}
          placeholder="Project name"
          aria-label="Project name"
          aria-invalid={!!error}
          aria-describedby={error ? ERROR_ID : undefined}
          maxLength={80}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setName(e.target.value)}
        />
        <FieldError id={ERROR_ID} error={error} />
        <div className="gemjects-dialog-actions">
          <button
            type="button"
            className="gemjects-button gemjects-button-secondary"
            onClick={closeMenuUi}
          >
            Cancel
          </button>
          <button type="submit" className="gemjects-button" disabled={!!error || unchanged || busy}>
            Save
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteProjectDialog({ project }: { project: Project }) {
  const remove = () => {
    closeMenuUi();
    void deleteProject(project.id);
  };
  return (
    <Dialog title="Delete project?" onCancel={closeMenuUi}>
      <p className="gemjects-dialog-text">
        “{project.name}” will be removed from Gemjects. Its chats stay in your Gemini
        account.
      </p>
      <div className="gemjects-dialog-actions">
        <button className="gemjects-button gemjects-button-secondary" autoFocus onClick={closeMenuUi}>
          Cancel
        </button>
        <button className="gemjects-button gemjects-button-danger" onClick={remove}>
          Delete
        </button>
      </div>
    </Dialog>
  );
}

function RemoveChatDialog({ project, chat }: { project: Project; chat: ChatRef }) {
  const remove = () => {
    closeMenuUi();
    void removeChatFromProject(project.id, chat.id);
  };
  return (
    <Dialog title="Remove chat from project?" onCancel={closeMenuUi}>
      <p className="gemjects-dialog-text">
        “{chat.title}” will be removed from “{project.name}”. The chat itself stays in
        your Gemini account.
      </p>
      <div className="gemjects-dialog-actions">
        <button className="gemjects-button gemjects-button-secondary" autoFocus onClick={closeMenuUi}>
          Cancel
        </button>
        <button className="gemjects-button gemjects-button-danger" onClick={remove}>
          Remove
        </button>
      </div>
    </Dialog>
  );
}
