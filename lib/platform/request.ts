// API calls for the owner's pages. Adds two things to lib/client.ts: the CSRF
// cookie is fetched when it's missing, and an expired session asks for the
// password in place and then carries on, so nothing that was typed is lost.
import { api, ApiError } from "@/lib/client";
import type { User } from "@/lib/types";

type SignInPrompt = () => Promise<boolean>;

let prompt: SignInPrompt | null = null;
let pending: Promise<boolean> | null = null;
let signedOutMessage = "";

/** SessionGuard registers its dialog here. */
export function setSignInPrompt(next: SignInPrompt | null, message = "") {
  prompt = next;
  signedOutMessage = message;
}

export function currentUser() {
  return api<{ user: User | null }>("auth/me").then(({ user }) => user);
}

export async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  if (method !== "GET" && !document.cookie.includes("csrftoken=")) await currentUser();
  try {
    return await api<T>(path, method, body);
  } catch (error) {
    // Django answers 403 both when signed out and for other refusals.
    const signedOut =
      prompt && error instanceof ApiError && error.status === 403 && !(await currentUser());
    if (!signedOut || !prompt) throw error;
    // Several requests can fail together; they share one dialog.
    pending ??= prompt().finally(() => {
      pending = null;
    });
    if (await pending) return api<T>(path, method, body);
    throw new ApiError(signedOutMessage, 403);
  }
}

/** Starts a download, after making sure the session still works. */
export async function download(path: string) {
  await request("manage/shop");
  window.location.assign(`/api/${path}`);
}
