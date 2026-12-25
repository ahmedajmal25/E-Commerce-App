// API calls made from the browser.

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields: Record<string, string> = {}
  ) {
    super(message);
  }
}

function csrfToken() {
  return document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1] ?? "";
}

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: {
        // The browser sets the type itself for forms with files.
        ...(body !== undefined && !isForm && { "Content-Type": "application/json" }),
        ...(method !== "GET" && { "X-CSRFToken": csrfToken() }),
      },
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("We couldn't reach the store. Check your connection and try again.", 0);
  }
  if (response.status === 204) return undefined as T;
  if (response.status === 429) {
    throw new ApiError("That's a lot of tries in a row. Please wait a minute, then try again.", 429);
  }

  const data = await response.json().catch(() => null);
  if (response.ok && data !== null) return data;

  // Django answers with {detail: "..."} or {field: ["...", ...]}.
  const fields: Record<string, string> = {};
  if (data && !data.detail) {
    for (const [key, value] of Object.entries(data)) fields[key] = [value].flat().join(" ");
  }
  const message =
    (data?.detail && [data.detail].flat().join(" ")) ||
    (Object.keys(fields).length
      ? "Please check the highlighted fields."
      : "Something went wrong. Please try again.");
  throw new ApiError(message, response.status, fields);
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

/** Only allow paths on this site, so a crafted link can't send people elsewhere. */
export function safePath(path: string | string[] | undefined) {
  if (typeof path !== "string" || !path.startsWith("/")) return "/";
  // Parsed the way browsers do, because "//evil.com" and "/<tab>/evil.com" leave the site.
  const site = "http://this.site";
  if (!URL.canParse(path, site)) return "/";
  const { origin, pathname } = new URL(path, site);
  return origin === site && !pathname.startsWith("//") ? path : "/";
}
