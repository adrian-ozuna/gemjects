import { useState } from 'react';
import { useProjects } from '@/lib/useProjects';
import { ImportView } from './views/ImportView';
import { ProjectList } from './views/ProjectList';
import { ProjectView } from './views/ProjectView';

type View = { name: 'list' } | { name: 'project'; id: string };

export function App() {
  const projects = useProjects();
  const [view, setView] = useState<View>({ name: 'list' });

  // The popup page opened in a tab by the Import button (see ProjectList).
  if (new URLSearchParams(location.search).has('import')) return <ImportView />;

  if (!projects) return null;

  const open =
    view.name === 'project' ? projects.find((p) => p.id === view.id) : undefined;

  // Falls back to the list if the open project was deleted elsewhere.
  return open ? (
    <ProjectView project={open} onBack={() => setView({ name: 'list' })} />
  ) : (
    <ProjectList
      projects={projects}
      onOpen={(id) => setView({ name: 'project', id })}
    />
  );
}
