import { useEffect, useState } from 'react';
import { getPopupAccount } from '@/lib/account';
import { setActiveAccount } from '@/lib/storage';
import type { Account } from '@/lib/types';
import { useProjects } from '@/lib/useProjects';
import { ImportView } from './views/ImportView';
import { ProjectList } from './views/ProjectList';
import { ProjectView } from './views/ProjectView';

type View = { name: 'list' } | { name: 'project'; id: string };

export function App() {
  // The popup page opened in a tab by the Import button (see ProjectList).
  return new URLSearchParams(location.search).has('import') ? <ImportView /> : <Popup />;
}

function Popup() {
  // undefined while asking; null if Gemini hasn't been used signed in yet.
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  useEffect(() => {
    void getPopupAccount().then((a) => {
      setActiveAccount(a?.id ?? null);
      setAccount(a);
    });
  }, []);
  return account === undefined ? null : <Projects account={account} />;
}

/** The popup's views for one account's projects (see setActiveAccount). */
function Projects({ account }: { account: Account | null }) {
  const projects = useProjects();
  const [view, setView] = useState<View>({ name: 'list' });

  if (!projects) return null;

  const open =
    view.name === 'project' ? projects.find((p) => p.id === view.id) : undefined;

  // Falls back to the list if the open project was deleted elsewhere.
  return open ? (
    <ProjectView project={open} account={account} onBack={() => setView({ name: 'list' })} />
  ) : (
    <ProjectList
      projects={projects}
      account={account}
      onOpen={(id) => setView({ name: 'project', id })}
    />
  );
}
