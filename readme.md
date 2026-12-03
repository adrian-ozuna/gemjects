# About

Gemjects is a browser extension that introduces projects to Gemini so you can organize your chats instead of them being scattered all over the place.

https://github.com/user-attachments/assets/44934406-01a6-432d-84b1-abfdf9407ce6

# How to create a project

You can create projects either from the gemini sidepanel (in the "Projects" section) or from the extension's popup. Asign a name to your project and start adding chats to it.

# How to add chats to a project

On the gemini sidebar, hover over any chat and click on the three vertical dots that appear next to its name. Once there, hover over "Add to project" (or "Change to project" if the chat is already in one) and pick the project where you want to store the chat, or create a new project right there. A chat belongs to one project at a time; moving it to another one asks for confirmation. Additionally, you can hover over the project in the "Projects" section, hover over the three vertical dots and click on "New chat".

# How to remove a chat from a project

On the gemini sidebar, hover over any chat and click on the three vertical dots that appear next to its name. Once there, click on "Remove from project".

# How to rename or delete a project

In the "Projects" section of the gemini sidebar, hover over a project and click on the three vertical dots that appear next to its name. Pick "Rename" to give it a new name (it can't be blank or the same as another project's name, regardless of capitalization), or "Delete" to remove it. Deleting asks for confirmation and only removes the project from Gemjects: the chats in it stay in your Gemini account.

# Projects and Google accounts

Projects belong to the Google account you use Gemini with, because a chat only opens in the account it was made in. If you use several accounts in the same browser, each one has its own projects. The popup shows the projects of the account in the Gemini tab you're on (or of the last one you used), with its email at the top.

# Backing up and moving your projects

In the extension popup, click on "Export" to download a `.json` file with all your projects and their chats. The file also records which Google account they belong to (its email and Google's ID for it). To bring them back (in this browser or another one), click on "Import": a tab opens where you pick the exported file. Importing only adds what you don't have yet: projects and chats are matched by their ID, and nothing you already have is changed or deleted. A chat that is already in one of your projects stays there. If an imported project has the same name as one of yours but is a different project, it is added as "Name (2)", "Name (3)" and so on.

If the file comes from a different Google account than the one you're using, Gemjects asks what to do: import it into the account it came from (it shows up when you use Gemini with that account), import only the projects without their chats into your current account, or cancel. Files exported by older versions don't record an account and are imported into the current one.

# Development

Built with [WXT](https://wxt.dev) (Vite), React and TypeScript.

## Building from source

Requirements: [Node.js](https://nodejs.org/) 22 or newer and npm (it ships with Node). Tested with Node 26.8.1 and npm 11.19.0 on Linux (Fedora); any OS that runs Node should work. All other build tools (WXT, Vite, TypeScript) are installed by `npm ci` at the exact versions locked in `package-lock.json`.

1. Unzip the source code and open a terminal in its folder.
2. Run `npm ci` to install the dependencies.
3. Run `npm run build`.

The built extension is written to `.output/firefox-mv3/`. `npm run zip` builds it and packs it into `.output/gemjects-<version>-firefox.zip` (the file uploaded to addons.mozilla.org), along with `gemjects-<version>-sources.zip`.

## Scripts

```sh
npm install
npm run dev      # opens Firefox with the extension loaded and auto-reload
npm run build    # production build in .output/firefox-mv3
npm run compile  # type-check
```

- `entrypoints/popup/`: the extension popup.
- `entrypoints/gemini.content/`: what gets injected into gemini.google.com. Every Gemini DOM selector lives in `selectors.ts`.
- `lib/`: project storage (`browser.storage.local`) shared by both.
- `branding/`: icon source SVGs (`gemjects-icon.svg`, plus `gemjects-icon-small.svg` drawn for 16–32 px), one-colour versions, favicon and a 512 px PNG. The extension icons in `public/icon/` are exported from these.
