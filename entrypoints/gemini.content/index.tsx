import { createRoot } from 'react-dom/client';
import { browser, defineContentScript } from '#imports';
import { claimUnscopedProjects, GET_ACCOUNT, rememberAccount } from '@/lib/account';
import { GET_CURRENT_CHAT } from '@/lib/gemini';
import { setActiveAccount } from '@/lib/storage';
import { createChatMenu } from './chatMenu';
import { ProjectsPage } from './ProjectsPage';
import { findMainContainer, findSidebar, getCurrentChat, getSignedInAccount } from './selectors';
import { createSidebarSection } from './sidebar';
import { dismissPage, onPopState } from './viewState';
import './style.css';

export default defineContentScript({
  matches: ['https://gemini.google.com/*'],

  main(ctx) {
    // Projects are per Google account; pick this page's before reading any.
    // Signed out (or if Gemini changed its page) the unscoped projects show.
    const account = getSignedInAccount();
    setActiveAccount(account?.id ?? null);
    if (account) {
      void rememberAccount(account).then(() => claimUnscopedProjects(account.id));
      // The popup falls back to the Gemini tab used last.
      ctx.addEventListener(document, 'visibilitychange', () => {
        if (document.visibilityState === 'visible') void rememberAccount(account);
      });
    }

    // Both pieces are long-lived. Gemini (an Angular SPA) re-renders at will,
    // so we keep our nodes and just put them back in place when they drop out.
    const sidebar = createSidebarSection();
    const chatMenu = createChatMenu();

    const pageHost = document.createElement('div');
    pageHost.className = 'gemjects-root gemjects-page-host';
    const pageRoot = createRoot(pageHost);
    pageRoot.render(<ProjectsPage />);

    function place() {
      sidebar.place();
      chatMenu.place();

      const main = findMainContainer();
      if (main && pageHost.parentElement !== main) {
        if (getComputedStyle(main).position === 'static') main.style.position = 'relative';
        main.append(pageHost);
      }
    }

    let queued = false;
    const observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        place();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    place();

    // Any navigation inside Gemini closes our page so the chat shows again.
    ctx.addEventListener(window, 'wxt:locationchange', dismissPage);
    ctx.addEventListener(window, 'popstate', onPopState);
    // Clicking the already-open chat doesn't change the URL; catch that too.
    ctx.addEventListener(
      document,
      'click',
      (e) => {
        const target = e.target as Element | null;
        if (target?.closest('.gemjects-root, .gemjects-section')) return;
        if (findSidebar()?.contains(target)) dismissPage();
      },
      { capture: true },
    );

    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === GET_CURRENT_CHAT) sendResponse(getCurrentChat());
      else if (message?.type === GET_ACCOUNT) sendResponse(getSignedInAccount());
      else return;
      return true;
    });

    ctx.onInvalidated(() => {
      observer.disconnect();
      sidebar.destroy();
      chatMenu.destroy();
      pageRoot.unmount();
      pageHost.remove();
    });
  },
});
