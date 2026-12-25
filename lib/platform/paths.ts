/**
 * Where to go after signing in. Resolves the path the way the browser will, so
 * "//evil.example" and "/\t/evil.example" can't lead to another site.
 */
export function nextPath(value: string | string[] | undefined) {
  if (typeof value !== "string" || !value.startsWith("/")) return "";
  try {
    const url = new URL(value, "http://this.site");
    const path = url.pathname + url.search;
    // "/.//evil.example" stays on this site but comes out as "//evil.example".
    return url.origin === "http://this.site" && !path.startsWith("//") ? path : "";
  } catch {
    return "";
  }
}

export function withNext(path: string, next: string) {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}

/** "Marlow & Finch" becomes "marlow-finch", within the rules for addresses. */
export function suggestAddress(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");
}

/**
 * Leaves with a full page load. The promise settles late, so that a form stays
 * busy while the browser is on its way instead of accepting a second click.
 */
export function leaveFor(url: string) {
  window.location.assign(url);
  return new Promise<void>((resolve) => setTimeout(resolve, 5000));
}
