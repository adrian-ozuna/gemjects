import { useRef, useState } from 'react';
import logo from '@/branding/gemjects-icon.svg';
import { UploadIcon } from '@/components/icons';
import { importProjects, parseBackup, type ImportResult } from '@/lib/backup';

type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; result: ImportResult }
  | { kind: 'error'; message: string };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function summary({ addedProjects, addedChats }: ImportResult) {
  if (!addedProjects && !addedChats) return 'Nothing new to import: you already have everything in this file.';
  return `Added ${plural(addedProjects, 'project')} and ${plural(addedChats, 'chat')}.`;
}

/**
 * Shown in a tab rather than the popup: Firefox closes the popup as soon as a
 * file picker opens, which would lose the chosen file.
 */
export function ImportView() {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function onFile(file: File) {
    setStatus({ kind: 'busy' });
    try {
      const result = await importProjects(parseBackup(await file.text()));
      setStatus({ kind: 'done', result });
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    }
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
          <p className="message">{summary(status.result)}</p>
          <button className="primary" onClick={() => window.close()}>
            Done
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
