import { useEffect, useState } from 'react';
import { NameInput } from '@/components/NameInput';
import { BackIcon, CloseIcon, FolderIcon } from '@/components/icons';
import { chatUrl } from '@/lib/gemini';
import {
  addChatToProject,
  createProject,
  projectNameError,
} from '@/lib/storage';
import type { Project } from '@/lib/types';
import { useProjects } from '@/lib/useProjects';
import { setMenuUi } from './menuState';
import { getCurrentChat, getSignedInAccount } from './selectors';
import { closePage, openPage, usePageState } from './viewState';

const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** Covers Gemini's chat area with the all-projects grid or a single project. */
export function ProjectsPage() {
  const state = usePageState();
  const projects = useProjects();

  useEffect(() => {
    if (state.page === 'none') return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closePage();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [state.page]);

  if (state.page === 'none' || !projects) return null;

  const project =
    state.page === 'project' ? projects.find((p) => p.id === state.id) : undefined;

  return (
    <div className="gemjects-page" role="region" aria-label="Projects">
      <div className="gemjects-page-inner">
        {project ? (
          <ProjectDetail key={project.id} project={project} />
        ) : (
           <AllProjects projects={projects} />
        )}
      </div>
    </div>
  );
}

function AllProjects({ projects }: { projects: Project[] }) {
  const [creating, setCreating] = useState(false);
  const visible = projects.filter((p) => !p.hidden);

  return (
    <>
      <header className="gemjects-page-header">
        <h1>Projects</h1>
        {creating ? (
          <NameInput
            className="gemjects-input gemjects-input-boxed"
            validate={(name) => projectNameError(projects, name)}
            onSubmit={(name) => {
              setCreating(false);
              void createProject(name);
            }}
            onCancel={() => setCreating(false)}
          />
        ) : (
          <button className="gemjects-button" onClick={() => setCreating(true)}>
            New project
          </button>
        )}
        <button className="gemjects-icon-button" title="Close" aria-label="Close" onClick={closePage}>
          <CloseIcon />
        </button>
      </header>

      {visible.length === 0 ? (
        <p className="gemjects-empty">You don't have any projects yet.</p>
      ) : (
        <ul className="gemjects-grid">
          {visible.map((p) => (
            <li key={p.id}>
              <button
                className="gemjects-card"
                onClick={() => openPage({ page: 'project', id: p.id })}
              >
                <span className="gemjects-card-icon">
                  <FolderIcon />
                </span>
                <span className="gemjects-card-text">
                  <span className="gemjects-card-name">{p.name}</span>
                  <span className="gemjects-card-date">{formatDate(p.createdAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ProjectDetail({ project }: { project: Project }) {
  // The chat underneath the page is still the "current" one.
  const current = getCurrentChat();
  const canAdd = !!current && !project.chats.some((c) => c.id === current.id);
  const [query, setQuery] = useState('');
  const q = query.trim().toLocaleLowerCase();
  const chats = q
    ? project.chats.filter((c) => c.title.toLocaleLowerCase().includes(q))
    : project.chats;

  return (
    <>
      <header className="gemjects-page-header">
        <button
          className="gemjects-icon-button"
          title="All projects"
          aria-label="All projects"
          onClick={() => openPage({ page: 'all' })}
        >
          <BackIcon />
        </button>
        <h1>{project.name}</h1>
        {canAdd && (
          <button
            className="gemjects-button"
            onClick={() => void addChatToProject(project.id, current)}
          >
            Add current chat
          </button>
        )}
        <button className="gemjects-icon-button" title="Close" aria-label="Close" onClick={closePage}>
          <CloseIcon />
        </button>
      </header>

      {project.chats.length > 0 && (
        <input
          type="search"
          className="gemjects-input gemjects-input-boxed gemjects-search"
          value={query}
          placeholder="Search chats in this project"
          aria-label="Search chats in this project"
          maxLength={80}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Keep Gemini's shortcuts and the page's own Escape handler out.
            e.stopPropagation();
            if (e.key !== 'Escape') return;
            e.preventDefault();
            if (query) setQuery('');
            else closePage();
          }}
        />
      )}

      {project.chats.length === 0 ? (
        <p className="gemjects-empty">This project has no chats yet.</p>
      ) : chats.length === 0 ? (
        <p className="gemjects-empty">No chats match “{query.trim()}”.</p>
      ) : (
        <ul className="gemjects-chats">
          {chats.map((chat) => (
            <li key={chat.id} className="gemjects-chat">
              <a href={chatUrl(chat.id, getSignedInAccount()?.email)}>{chat.title}</a>
              <button
                className="gemjects-icon-button"
                title="Remove from this project"
                aria-label="Remove from this project"
                onClick={() =>
                  setMenuUi({ kind: 'removeChat', projectId: project.id, chatId: chat.id })
                }
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
