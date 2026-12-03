import { storage } from '#imports';
import type { ChatRef, Project } from './types';

// Everything lives in browser.storage.local, which the popup and the Gemini
// content script share. Nothing here ever touches the user's Gemini chats.
//
// Projects are kept per Google account, since a chat only opens in the account
// it belongs to. Projects made before the account was known (or by versions
// that didn't track it) sit under the unscoped key until an account claims
// them; see account.ts.
export const UNSCOPED_PROJECTS_KEY = 'local:projects';
export const projectsKey = (accountId: string | null) =>
  accountId ? (`local:projects:${accountId}` as const) : UNSCOPED_PROJECTS_KEY;

/**
 * The account the functions below read and write. Set once, before anything
 * reads projects: by the content script from the page, by the popup from the
 * Gemini tab it was opened on.
 */
let activeAccountId: string | null = null;
export const setActiveAccount = (accountId: string | null) => {
  activeAccountId = accountId;
};

export const sidebarCollapsedItem = storage.defineItem<boolean>(
  'local:sidebarCollapsed',
  { fallback: false },
);

export const getProjectsOf = async (accountId: string | null) =>
  (await storage.getItem<Project[]>(projectsKey(accountId))) ?? [];

export const getProjects = () => getProjectsOf(activeAccountId);

export const watchProjects = (cb: (projects: Project[]) => void) =>
  storage.watch<Project[]>(projectsKey(activeAccountId), (value) => cb(value ?? []));

/** Replaces an account's projects with `fn` of the latest stored ones. */
export async function updateProjectsOf(
  accountId: string | null,
  fn: (projects: Project[]) => Project[],
) {
  await storage.setItem(projectsKey(accountId), fn(await getProjectsOf(accountId)));
}

const mutate = (fn: (projects: Project[]) => Project[]) =>
  updateProjectsOf(activeAccountId, fn);

/** Project names are stored without leading or trailing spaces. */
export const normalizeProjectName = (name: string) => name.trim();

const sameName = (a: string, b: string) =>
  normalizeProjectName(a).toLocaleLowerCase() === normalizeProjectName(b).toLocaleLowerCase();

/**
 * Why `name` can't be used for a project, or null if it can. Names must not be
 * blank and must differ (ignoring case) from every other project's name;
 * `exceptId` is the project being renamed, which may keep its own name.
 */
export function projectNameError(
  projects: Project[],
  name: string,
  exceptId?: string,
): string | null {
  if (!normalizeProjectName(name)) return 'Enter a name';
  if (projects.some((p) => p.id !== exceptId && sameName(p.name, name))) {
    return 'A project with this name already exists';
  }
  return null;
}

const patch = (id: string, fn: (p: Project) => Project) =>
  mutate((all) => all.map((p) => (p.id === id ? fn(p) : p)));

/** Creates a project; null (and nothing written) if the name isn't valid. */
export async function createProject(name: string): Promise<Project | null> {
  const project: Project = {
    id: crypto.randomUUID(),
    name: normalizeProjectName(name),
    hidden: false,
    createdAt: Date.now(),
    chats: [],
  };
  let ok = false;
  await mutate((all) => {
    ok = !projectNameError(all, project.name);
    return ok ? [...all, project] : all;
  });
  return ok ? project : null;
}

/** Renames a project; false (and nothing written) if the name isn't valid. */
export async function renameProject(id: string, name: string): Promise<boolean> {
  const next = normalizeProjectName(name);
  let ok = false;
  await mutate((all) => {
    ok = all.some((p) => p.id === id) && !projectNameError(all, next, id);
    return ok ? all.map((p) => (p.id === id ? { ...p, name: next } : p)) : all;
  });
  return ok;
}

export const setProjectHidden = (id: string, hidden: boolean) =>
  patch(id, (p) => ({ ...p, hidden }));

export const deleteProject = (id: string) =>
  mutate((all) => all.filter((p) => p.id !== id));

/** The project a chat belongs to, if any. A chat is in at most one project. */
export const findChatProject = (projects: Project[], chatId: string) =>
  projects.find((p) => p.chats.some((c) => c.id === chatId));

/**
 * Puts a chat into a project. A chat belongs to one project only, so it is
 * taken out of any other project in the same write.
 */
export const addChatToProject = (
  projectId: string,
  chat: Pick<ChatRef, 'id' | 'title'>,
) =>
  mutate((all) =>
    all.map((p) => {
      const has = p.chats.some((c) => c.id === chat.id);
      if (p.id === projectId) {
        return has ? p : { ...p, chats: [...p.chats, { ...chat, addedAt: Date.now() }] };
      }
      return has ? { ...p, chats: p.chats.filter((c) => c.id !== chat.id) } : p;
    }),
  );

export const removeChatFromProject = (projectId: string, chatId: string) =>
  patch(projectId, (p) => ({
    ...p,
    chats: p.chats.filter((c) => c.id !== chatId),
  }));
