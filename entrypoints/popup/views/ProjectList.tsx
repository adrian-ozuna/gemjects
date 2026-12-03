import { useState } from 'react';
import { browser } from '#imports';
import logo from '@/branding/gemjects-icon.svg';
import { NameInput } from '@/components/NameInput';
import {
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  FolderIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  UploadIcon,
} from '@/components/icons';
import { backupFileName, serializeBackup } from '@/lib/backup';
import {
  createProject,
  deleteProject,
  projectNameError,
  renameProject,
  setProjectHidden,
} from '@/lib/storage';
import type { Account, Project } from '@/lib/types';

/** Downloads every project and its chats, and whose they are, as a JSON file. */
function exportProjects(projects: Project[], account: Account | null) {
  const blob = new Blob([serializeBackup(projects, account)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupFileName();
  a.click();
  // Revoking right away can cancel the download before it starts.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Import runs in a tab: Firefox closes the popup when a file picker opens.
 * The tab isn't a Gemini one, so it's told which account to import into.
 */
function openImport(account: Account | null) {
  const query = new URLSearchParams({ import: '' });
  if (account) query.set('account', account.id);
  void browser.tabs.create({ url: browser.runtime.getURL(`/popup.html?${query}`) });
  window.close();
}

interface Props {
  projects: Project[];
  account: Account | null;
  onOpen: (id: string) => void;
}

export function ProjectList({ projects, account, onOpen }: Props) {
  const [creating, setCreating] = useState(false);

  return (
    <>
      <header className="header">
        <img className="logo" src={logo} alt="" width={22} height={22} />
        <h1>Gemjects</h1>
        {account?.email && (
          <span className="account" title="Projects of this Google account">
            {account.email}
          </span>
        )}
      </header>
      {!account && (
        <p className="hint">
          Open Gemini signed in to keep these projects with your Google account.
        </p>
      )}

      {projects.length === 0 && !creating ? (
        <p className="empty">You don't have any projects yet.</p>
      ) : (
        <ul className="list">
          {projects.map((p) => (
            <ProjectRow
              key={p.id}
              project={p}
              projects={projects}
              onOpen={() => onOpen(p.id)}
            />
          ))}
        </ul>
      )}

      {creating ? (
        <div className="row">
          <FolderIcon />
          <NameInput
            className="name-input"
            validate={(name) => projectNameError(projects, name)}
            onSubmit={(name) => {
              setCreating(false);
              void createProject(name);
            }}
            onCancel={() => setCreating(false)}
          />
        </div>
      ) : (
        <button className="primary" onClick={() => setCreating(true)}>
          <PlusIcon />
          New project
        </button>
      )}

      <div className="footer">
        <button
          className="text"
          title="Download all projects and chats as a file"
          disabled={projects.length === 0}
          onClick={() => exportProjects(projects, account)}
        >
          <DownloadIcon />
          Export
        </button>
        <button
          className="text"
          title="Add projects and chats from an exported file"
          onClick={() => openImport(account)}
        >
          <UploadIcon />
          Import
        </button>
      </div>
    </>
  );
}

function ProjectRow({
  project,
  projects,
  onOpen,
}: {
  project: Project;
  projects: Project[];
  onOpen: () => void;
}) {
  const [mode, setMode] = useState<'idle' | 'renaming' | 'deleting'>('idle');

  if (mode === 'renaming') {
    return (
      <li className="row">
        <FolderIcon />
        <NameInput
          className="name-input"
          initial={project.name}
          validate={(name) => projectNameError(projects, name, project.id)}
          onSubmit={(name) => {
            setMode('idle');
            void renameProject(project.id, name);
          }}
          onCancel={() => setMode('idle')}
        />
      </li>
    );
  }

  if (mode === 'deleting') {
    return (
      <li className="row confirm">
        <span className="row-name">Delete “{project.name}”?</span>
        <button className="text danger" onClick={() => void deleteProject(project.id)}>
          Delete
        </button>
        <button className="text" onClick={() => setMode('idle')}>
          Cancel
        </button>
      </li>
    );
  }

  return (
    <li className={`row hoverable${project.hidden ? ' hidden-project' : ''}`}>
      <button className="row-main" onClick={onOpen}>
        <FolderIcon />
        <span className="row-name">{project.name}</span>
        {project.hidden && <span className="badge">Hidden</span>}
      </button>
      <span className="row-actions">
        <button className="icon" title="Rename project" aria-label="Rename project" onClick={() => setMode('renaming')}>
          <PencilIcon />
        </button>
        <button
          className="icon"
          title={project.hidden ? 'Unhide project' : 'Hide project'}
          aria-label={project.hidden ? 'Unhide project' : 'Hide project'}
          onClick={() => void setProjectHidden(project.id, !project.hidden)}
        >
          {project.hidden ? <EyeIcon /> : <EyeOffIcon />}
        </button>
        <button className="icon" title="Delete project" aria-label="Delete project" onClick={() => setMode('deleting')}>
          <TrashIcon />
        </button>
      </span>
    </li>
  );
}
