import { browser, storage } from '#imports';
import { mergeProjects } from './backup';
import { getProjectsOf, projectsKey, UNSCOPED_PROJECTS_KEY } from './storage';
import type { Account, Project } from './types';

/** Message the popup sends to the content script to learn the signed-in account. */
export const GET_ACCOUNT = 'gemjects:get-account';
export type AccountResponse = Account | null;

/** Every account seen on Gemini in this browser, by ID. */
const accountsItem = storage.defineItem<Record<string, Account>>('local:accounts', {
  fallback: {},
});

/** The account of the Gemini tab used last: the popup's fallback. */
const lastAccountItem = storage.defineItem<string | null>('local:lastAccount', {
  fallback: null,
});

export const getKnownAccount = async (id: string): Promise<Account | null> =>
  (await accountsItem.getValue())[id] ?? null;

/** Records that `account` is using Gemini now (the content script calls this). */
export async function rememberAccount(account: Account) {
  const accounts = await accountsItem.getValue();
  if (accounts[account.id]?.email !== account.email) {
    await accountsItem.setValue({ ...accounts, [account.id]: account });
  }
  await lastAccountItem.setValue(account.id);
}

/**
 * Hands projects not tied to an account yet (from before accounts were
 * tracked, or made in the popup before Gemini was opened) to `accountId`,
 * merged with any it already has.
 */
export async function claimUnscopedProjects(accountId: string) {
  const unscoped = await storage.getItem<Project[]>(UNSCOPED_PROJECTS_KEY);
  if (!unscoped) return;
  const { projects } = mergeProjects(await getProjectsOf(accountId), unscoped);
  await storage.setItem(projectsKey(accountId), projects);
  await storage.removeItem(UNSCOPED_PROJECTS_KEY);
}

/**
 * The account the popup shows: the one of the Gemini tab in front, else the
 * one used last. Null if Gemini was never opened while signed in.
 */
export async function getPopupAccount(): Promise<Account | null> {
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (tab?.id != null) {
      const account: AccountResponse = await browser.tabs.sendMessage(tab.id, {
        type: GET_ACCOUNT,
      });
      if (account) return account;
    }
  } catch {
    // Not a Gemini tab: no content script to answer.
  }
  const last = await lastAccountItem.getValue();
  return last ? getKnownAccount(last) : null;
}
