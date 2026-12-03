import { normalizeProjectName, projectNameError, updateProjectsOf } from './storage';
import type { Account, ChatRef, Project } from './types';

/**
 * Export file format. Bump `version` if the shape changes.
 * v1: no `account`. v2: adds the Google account the projects belong to.
 */
interface Backup {
  app: 'gemjects';
  version: 2;
  exportedAt: number;
  /** Null if exported before Gemjects knew the account. */
  account: Account | null;
  projects: Project[];
}

export function serializeBackup(projects: Project[], account: Account | null): string {
  const backup: Backup = {
    app: 'gemjects',
    version: 2,
    exportedAt: Date.now(),
    account: account && { id: account.id, email: account.email },
    projects,
  };
  return JSON.stringify(backup, null, 2);
}

export interface ParsedBackup {
  /** Whose chats these are; null for v1 files and exports made without an account. */
  account: Account | null;
  projects: Project[];
}

/** `gemjects-YYYY-MM-DD.json`, in local time. */
export function backupFileName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `gemjects-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

const NOT_A_BACKUP = "This isn't a Gemjects export file";

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function parseAccount(v: unknown): Account | null {
  if (!isObject(v) || typeof v.id !== 'string' || !/^\d+$/.test(v.id)) return null;
  return { id: v.id, email: typeof v.email === 'string' ? v.email : '' };
}

/**
 * The projects in an export file and the account they came from. Malformed
 * projects and chats are skipped and missing optional fields get defaults;
 * throws if the file isn't an export.
 */
export function parseBackup(text: string): ParsedBackup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(NOT_A_BACKUP);
  }
  if (!isObject(data) || data.app !== 'gemjects' || !Array.isArray(data.projects)) {
    throw new Error(NOT_A_BACKUP);
  }

  const now = Date.now();
  const projects: Project[] = [];
  for (const p of data.projects) {
    if (!isObject(p) || typeof p.id !== 'string' || !p.id) continue;
    if (typeof p.name !== 'string' || !normalizeProjectName(p.name)) continue;
    const chats: ChatRef[] = [];
    for (const c of Array.isArray(p.chats) ? p.chats : []) {
      if (!isObject(c) || typeof c.id !== 'string' || !c.id) continue;
      chats.push({
        id: c.id,
        title: typeof c.title === 'string' ? c.title : '',
        addedAt: typeof c.addedAt === 'number' ? c.addedAt : now,
      });
    }
    projects.push({
      id: p.id,
      name: normalizeProjectName(p.name),
      hidden: p.hidden === true,
      createdAt: typeof p.createdAt === 'number' ? p.createdAt : now,
      chats,
    });
  }
  return { account: parseAccount(data.account), projects };
}

/** The projects without their chats, for when the chats belong to another account. */
export const withoutChats = (projects: Project[]): Project[] =>
  projects.map((p) => ({ ...p, chats: [] }));

export interface ImportResult {
  addedProjects: number;
  addedChats: number;
}

/** `name`, or `name (2)`, `name (3)`, … whichever is first free among `projects`. */
function freeName(projects: Project[], name: string): string {
  if (!projectNameError(projects, name)) return name;
  for (let n = 2; ; n++) {
    const candidate = `${name} (${n})`;
    if (!projectNameError(projects, candidate)) return candidate;
  }
}

/**
 * Adds to `existing` whatever in `incoming` it doesn't have yet, matching
 * projects and chats by ID. Nothing already there is changed or removed: a
 * chat already in some project stays where it is, keeping the rule that a
 * chat is in at most one project.
 */
export function mergeProjects(
  existing: Project[],
  incoming: Project[],
): ImportResult & { projects: Project[] } {
  const projects = existing.map((p) => ({ ...p, chats: [...p.chats] }));
  const known = new Set(projects.flatMap((p) => p.chats.map((c) => c.id)));
  let addedProjects = 0;
  let addedChats = 0;

  const newChats = (chats: ChatRef[]) =>
    chats.filter((c) => {
      if (known.has(c.id)) return false;
      known.add(c.id);
      return true;
    });

  for (const p of incoming) {
    const local = projects.find((l) => l.id === p.id);
    if (local) {
      const added = newChats(p.chats);
      local.chats.push(...added);
      addedChats += added.length;
    } else {
      const chats = newChats(p.chats);
      projects.push({ ...p, name: freeName(projects, p.name), chats });
      addedProjects++;
      addedChats += chats.length;
    }
  }
  return { projects, addedProjects, addedChats };
}

/**
 * Merges `incoming` into an account's projects in one write (null: the
 * projects not tied to an account yet); see `mergeProjects`.
 */
export async function importProjects(
  accountId: string | null,
  incoming: Project[],
): Promise<ImportResult> {
  let result: ImportResult = { addedProjects: 0, addedChats: 0 };
  await updateProjectsOf(accountId, (all) => {
    const merged = mergeProjects(all, incoming);
    result = merged;
    return merged.projects;
  });
  return { addedProjects: result.addedProjects, addedChats: result.addedChats };
}
