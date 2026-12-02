import { useEffect, useState } from 'react';
import { getProjects, watchProjects } from './storage';
import type { Project } from './types';

/** Projects from storage, kept live. `null` while loading. */
export function useProjects(): Project[] | null {
  const [projects, setProjects] = useState<Project[] | null>(null);
  useEffect(() => {
    let alive = true;
    getProjects().then((p) => alive && setProjects(p));
    const unwatch = watchProjects(setProjects);
    return () => {
      alive = false;
      unwatch();
    };
  }, []);
  return projects;
}
