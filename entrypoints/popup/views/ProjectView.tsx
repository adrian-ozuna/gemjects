import { useEffect, useState } from 'react';
import { browser } from '#imports';
import { BackIcon, CloseIcon, PlusIcon } from '@/components/icons';
import { chatUrl, GET_CURRENT_CHAT, type CurrentChatResponse } from '@/lib/gemini';
import { addChatToProject, removeChatFromProject } from '@/lib/storage';
import type { Account, Project } from '@/lib/types';

/** Asks the Gemini tab in front (if any) which chat it has open. */
async function getCurrentChat(): Promise<CurrentChatResponse> {
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (tab?.id == null) return null;
    return (await browser.tabs.sendMessage(tab.id, { type: GET_CURRENT_CHAT })) ?? null;
  } catch {
    return null; // Not a Gemini tab: no content script to answer.
  }
}

interface Props {
  project: Project;
  account: Account | null;
  onBack: () => void;
}

export function ProjectView({ project, account, onBack }: Props) {
  const [current, setCurrent] = useState<CurrentChatResponse | undefined>(undefined);
  useEffect(() => {
    void getCurrentChat().then(setCurrent);
  }, []);

  const alreadyAdded = !!current && project.chats.some((c) => c.id === current.id);

  return (
    <>
      <header className="header">
        <button className="icon" title="Back to projects" aria-label="Back to projects" onClick={onBack}>
          <BackIcon />
        </button>
        <h1>{project.name}</h1>
      </header>

      {project.chats.length === 0 ? (
        <p className="empty">This project has no chats yet.</p>
      ) : (
        <ul className="list">
          {project.chats.map((chat) => (
            <li key={chat.id} className="row hoverable">
              <button
                className="row-main"
                title={chat.title}
                onClick={() => {
                  void browser.tabs.create({ url: chatUrl(chat.id, account?.email) });
                  window.close();
                }}
              >
                <span className="row-name">{chat.title}</span>
              </button>
              <span className="row-actions">
                <button
                  className="icon"
                  title="Remove from this project"
                  aria-label="Remove from this project"
                  onClick={() => void removeChatFromProject(project.id, chat.id)}
                >
                  <CloseIcon />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <button
        className="primary"
        disabled={!current || alreadyAdded}
        onClick={() => current && void addChatToProject(project.id, current)}
      >
        <PlusIcon />
        Add current chat
      </button>
      {current === null && (
        <p className="hint">Open a Gemini chat in this tab to add it here.</p>
      )}
      {alreadyAdded && <p className="hint">The open chat is already in this project.</p>}
    </>
  );
}
