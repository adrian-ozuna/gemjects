import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { PlusIcon } from '@/components/icons';
import {
  addChatToProject,
  createProject,
  findChatProject,
  projectNameError,
} from '@/lib/storage';
import type { Project } from '@/lib/types';
import { useProjects } from '@/lib/useProjects';
import { Dialog, FieldError } from './Dialog';
import {
  cancelClosePicker,
  closeMenuUi,
  closePicker,
  scheduleClosePicker,
  setMenuUi,
  useMenuUi,
  type Chat,
} from './menuState';
import { ProjectActions } from './ProjectActions';
import { closeGeminiMenu } from './selectors';

/** Root of the host that chatMenu.tsx mounts on document.body. */
export function ProjectMenu() {
  const state = useMenuUi();
  const projects = useProjects();
  if (state.kind === 'none' || !projects) return null;
  if (
    state.kind === 'projectActions' ||
    state.kind === 'renameProject' ||
    state.kind === 'deleteProject' ||
    state.kind === 'removeChat'
  ) {
    return <ProjectActions state={state} projects={projects} />;
  }

  const current = findChatProject(projects, state.chat.id);
  switch (state.kind) {
    case 'picker':
      return (
        <ProjectPicker
          key={state.chat.id}
          chat={state.chat}
          anchor={state.anchor}
          projects={projects}
          current={current}
        />
      );
    case 'new':
      return (
        <NewProjectDialog
          chat={state.chat}
          initial={state.name}
          current={current}
          projects={projects}
        />
      );
    case 'confirm': {
      const to = projects.find((p) => p.id === state.toId);
      if (!to) return null;
      return <ConfirmMoveDialog chat={state.chat} from={current} to={to} />;
    }
  }
}

const GAP = 4;
const MARGIN = 8;

function ProjectPicker({
  chat,
  anchor,
  projects,
  current,
}: {
  chat: Chat;
  anchor: DOMRect;
  projects: Project[];
  current: Project | undefined;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState({ left: anchor.right + GAP, top: anchor.top });

  const candidates = projects.filter((p) => p.id !== current?.id);
  const q = query.trim().toLowerCase();
  const matches = q
    ? candidates.filter((p) => p.name.toLowerCase().includes(q))
    : candidates;

  // Beside the menu item; flips left and slides up when it would not fit.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    let left = anchor.right + GAP;
    if (left + width > innerWidth - MARGIN) left = Math.max(MARGIN, anchor.left - GAP - width);
    const top = Math.max(MARGIN, Math.min(anchor.top, innerHeight - MARGIN - height));
    setPos({ left, top });
  }, [anchor, matches.length]);

  useEffect(() => setActive(0), [q]);

  useEffect(() => {
    ref.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const choose = (project: Project) => {
    closeGeminiMenu();
    if (current) {
      setMenuUi({ kind: 'confirm', chat, toId: project.id });
    } else {
      setMenuUi({ kind: 'none' });
      void addChatToProject(project.id, chat);
    }
  };

  const newProject = () => {
    closeGeminiMenu();
    setMenuUi({ kind: 'new', chat, name: query.trim() });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    // Keep Gemini's shortcuts and its menu's Escape handling out of it.
    e.stopPropagation();
    if (e.key === 'Escape' || (e.key === 'ArrowLeft' && !query)) {
      e.preventDefault();
      closePicker();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (matches[active]) choose(matches[active]);
      else newProject();
    }
  };

  const hasProjects = candidates.length > 0;

  return (
    <div
      ref={ref}
      className="gemjects-picker"
      role="menu"
      aria-label="Projects"
      style={{ left: pos.left, top: pos.top }}
      onMouseEnter={cancelClosePicker}
      onMouseLeave={scheduleClosePicker}
      onKeyDown={onKeyDown}
    >
      {hasProjects && (
        <input
          className="gemjects-picker-search"
          autoFocus
          value={query}
          placeholder="Search or create a project"
          aria-label="Search or create a project"
          maxLength={80}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      <button
        className="gemjects-picker-option gemjects-picker-new"
        role="menuitem"
        autoFocus={!hasProjects}
        onClick={newProject}
      >
        <PlusIcon />
        New project
      </button>
      {hasProjects && (
        <>
          <hr className="gemjects-picker-divider" />
          {matches.length === 0 ? (
            <p className="gemjects-picker-empty">No matching projects</p>
          ) : (
            <ul className="gemjects-picker-list">
              {matches.map((p, i) => (
                <li key={p.id}>
                  <button
                    className="gemjects-picker-option"
                    role="menuitem"
                    data-index={i}
                    aria-selected={i === active}
                    tabIndex={-1}
                    onMouseMove={() => setActive(i)}
                    onClick={() => choose(p)}
                  >
                    {p.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

const cancel = closeMenuUi;

function NewProjectDialog({
  chat,
  initial,
  current,
  projects,
}: {
  chat: Chat;
  initial: string;
  current: Project | undefined;
  projects: Project[];
}) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const error = projectNameError(projects, name);
  // A blank field only disables Create; it's not worth a message.
  const shownError = name.trim() ? error : null;

  const create = async () => {
    if (error || busy) return;
    setBusy(true);
    const project = await createProject(name);
    if (!project) return setBusy(false); // Taken meanwhile: the error shows.
    await addChatToProject(project.id, chat);
    setMenuUi({ kind: 'none' });
  };

  return (
    <Dialog title="New project" onCancel={cancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
      >
        <input
          className="gemjects-input gemjects-input-boxed gemjects-dialog-input"
          autoFocus
          value={name}
          placeholder="Project name"
          aria-label="Project name"
          aria-invalid={!!shownError}
          aria-describedby={shownError ? 'gemjects-new-project-error' : undefined}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
        />
        <FieldError id="gemjects-new-project-error" error={shownError} />
        {current && (
          <p className="gemjects-dialog-text">
            The chat will be moved out of “{current.name}”.
          </p>
        )}
        <div className="gemjects-dialog-actions">
          <button type="button" className="gemjects-button gemjects-button-secondary" onClick={cancel}>
            Cancel
          </button>
          <button type="submit" className="gemjects-button" disabled={!!error || busy}>
            Create
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function ConfirmMoveDialog({
  chat,
  from,
  to,
}: {
  chat: Chat;
  from: Project | undefined;
  to: Project;
}) {
  const move = () => {
    setMenuUi({ kind: 'none' });
    void addChatToProject(to.id, chat);
  };
  return (
    <Dialog title="Move chat to another project?" onCancel={cancel}>
      <p className="gemjects-dialog-text">
        {from ? (
          <>
            This chat will be moved from “{from.name}” to “{to.name}”.
          </>
        ) : (
          <>This chat will be added to “{to.name}”.</>
        )}
      </p>
      <div className="gemjects-dialog-actions">
        <button className="gemjects-button gemjects-button-secondary" onClick={cancel}>
          Cancel
        </button>
        <button className="gemjects-button" autoFocus onClick={move}>
          Move
        </button>
      </div>
    </Dialog>
  );
}
