/** A Gemini chat saved into a project. `id` is the one in the chat URL, e.g. `c22223562389876f`. */
export interface ChatRef {
  id: string;
  /** Title as it was when the chat was added. */
  title: string;
  addedAt: number;
}

export interface Project {
  id: string;
  name: string;
  /** Hidden projects stay in the popup but are left out of the Gemini page. */
  hidden: boolean;
  createdAt: number;
  chats: ChatRef[];
}

/** The Google account signed in to Gemini. */
export interface Account {
  /** Google's numeric account ID: stable, unlike the email or the `/u/<n>/` index. */
  id: string;
  email: string;
}
