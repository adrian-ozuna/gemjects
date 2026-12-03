import { useEffect, useRef, useState } from 'react';
import logo from '@/branding/gemjects-icon.svg';
import { UploadIcon } from '@/components/icons';
import { getKnownAccount } from '@/lib/account';
import {
  importProjects,
  parseBackup,
  withoutChats,
  type ImportResult,
  type ParsedBackup,
} from '@/lib/backup';
import type { Account } from '@/lib/types';

type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  /** The file's chats belong to another account than the one importing. */
  | { kind: 'mismatch'; backup: ParsedBackup & { account: Account } }
  | { kind: 'done'; result: ImportResult; into: Account | null }
  | { kind: 'error'; message: string };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const nameOf = (account: Account) => account.email || 'another Google account';

function summary({ addedProjects, addedChats }: ImportResult, into: Account | null, current: Account | null) {
  if (!addedProjects && !addedChats) return 'Nothing new to import: you already have everything in this file.';
  const added = `Added ${plural(addedProjects, 'project')} and ${plural(addedChats, 'chat')}`;
  if (!into || into.id === current?.id) return `${added}.`;
  return `${added} to ${nameOf(into)}. They show up when you use Gemini with that account.`;
}

/** The account the popup was showing when Import was clicked (see ProjectList). */
function useCurrentAccount() {
  const [account, setAccount] = useState<Account | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('account');
    if (id) void getKnownAccount(id).then(setAccount);
  }, []);
  return account;
}

/**
 * Shown in a tab rather than the popup: Firefox closes the popup as soon as a
 * file picker opens, which would lose the chosen file.
 */
export function ImportView() {
  const input = useRef<HTMLInputElement>(null);
  const current = useCurrentAccount();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function run(into: Account | null, backup: ParsedBackup, keepChats = true) {
    setStatus({ kind: 'busy' });
    try {
      const projects = keepChats ? backup.projects : withoutChats(backup.projects);
      const result = await importProjects(into?.id ?? null, projects);
      setStatus({ kind: 'done', result, into });
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }

  async function onFile(file: File) {
    let backup: ParsedBackup;
    try {
      backup = parseBackup(await file.text());
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
      return;
    }
    const from = backup.account;
    // Old files don't say whose they are; without a current account, the
    // file's own is the right home.
    if (!from || from.id === current?.id) return run(current, backup);
    if (!current) return run(from, backup);
    setStatus({ kind: 'mismatch', backup: { ...backup, account: from } });
  }

  return (
    <>
      <header className="header">
        <img className="logo" src={logo} alt="" width={22} height={22} />
        <h1>Import projects</h1>
      </header>

      <p className="hint">
        Pick a file exported from Gemjects. Only projects and chats you don't already
        have are added; nothing is changed or deleted.
        {current?.email && <> Importing into {current.email}.</>}
      </p>

      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // Lets the same file be picked again.
          if (file) void onFile(file);
        }}
      />

      {status.kind === 'done' ? (
        <>
          <p className="message">{summary(status.result, status.into, current)}</p>
          <button className="primary" onClick={() => window.close()}>
            Done
          </button>
        </>
      ) : status.kind === 'mismatch' ? (
        <>
          <p className="message">
            This file is from {nameOf(status.backup.account)}, and its chats only open
            in that account. You're using {current ? nameOf(current) : 'another account'}.
          </p>
          <button
            className="primary"
            onClick={() => void run(status.backup.account, status.backup)}
          >
            Import into {nameOf(status.backup.account)}
          </button>
          <button className="text" onClick={() => void run(current, status.backup, false)}>
            Import only the projects, without chats, into{' '}
            {current ? nameOf(current) : 'this account'}
          </button>
          <button className="text" onClick={() => setStatus({ kind: 'idle' })}>
            Cancel
          </button>
        </>
      ) : (
        <>
          {status.kind === 'error' && <p className="message error">{status.message}</p>}
          <button
            className="primary"
            disabled={status.kind === 'busy'}
            onClick={() => input.current?.click()}
          >
            <UploadIcon />
            Choose file
          </button>
        </>
      )}
    </>
  );
}
