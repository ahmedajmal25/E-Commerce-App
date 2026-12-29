import { NextResponse, type NextRequest } from "next/server";

/**
 * Every shop lives on its own subdomain; the main domain is the platform.
 *
 *   demo.example.com/cart   -> app/(shop)/cart, with X-Shop: demo
 *   example.com/dashboard   -> app/platform/dashboard
 *
 * Django and lib/api.ts read X-Shop to know which shop is meant. It is always
 * set here, so a visitor can't choose it.
 */
const ROOT_DOMAIN = process.env.ROOT_DOMAIN ?? "localhost";
// Shops with an address of their own: "slug=shop.example.com,other=other.example.com".
const SHOP_HOSTS = new Map(
  (process.env.SHOP_HOSTS ?? "")
    .split(",")
    .filter(Boolean)
    .map((pair) => pair.trim().split("=").reverse() as [string, string])
);
const LANGUAGE_COOKIE = "language";
const PREVIEW_COOKIE = "shop_preview";
const THEMES = ["catalogue", "shelf", "showcase"];

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const hostname = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const isShop = hostname.endsWith(`.${ROOT_DOMAIN}`) && hostname !== `www.${ROOT_DOMAIN}`;
  const shop = SHOP_HOSTS.get(hostname) ?? (isShop ? hostname.slice(0, -ROOT_DOMAIN.length - 1) : "");

  // An owner's preview link: remember it, then drop it from the address.
  const preview = searchParams.get("preview");
  if (shop && preview) {
    const url = new URL(pathname, `${request.nextUrl.protocol}//${request.headers.get("host")}`);
    const theme = searchParams.get("theme");
    if (theme) url.searchParams.set("theme", theme);
    const response = NextResponse.redirect(url);
    response.cookies.set(PREVIEW_COOKIE, preview, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      maxAge: 60 * 60 * 24,
    });
    return response;
  }

  const headers = new Headers(request.headers);
  headers.set("x-shop", shop);
  headers.set("x-pathname", pathname); // A closed shop only shows some pages.
  headers.set("x-shop-preview", request.cookies.get(PREVIEW_COOKIE)?.value ?? "");

  // The visitor's own choice, if any. Django and i18n/request.ts know what else to try.
  headers.set("x-language", request.cookies.get(LANGUAGE_COOKIE)?.value ?? "");

  // ?theme=showcase lets an owner try a theme. Only the person with that link sees it.
  const theme = searchParams.get("theme") ?? "";
  headers.set("x-shop-theme", shop && THEMES.includes(theme) ? theme : "");

  // next.config.ts sends /api and /media to Django. The last two are for search engines.
  if (/^\/(api\/|media\/|sitemap\.xml$|robots\.txt$)/.test(pathname)) {
    return NextResponse.next({ request: { headers } });
  }
  const url = request.nextUrl.clone();
  if (shop) {
    if (pathname !== "/platform" && !pathname.startsWith("/platform/")) {
      return NextResponse.next({ request: { headers } });
    }
    url.pathname = "/not-found";
  } else {
    url.pathname = `/platform${pathname === "/" ? "" : pathname}`;
  }
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  // Everything except Next.js's own files and files in public/.
  matcher: ["/((?!_next/|.*\\.(?:ico|svg|jpg|jpeg|png|webp|txt|xml)$).*)", "/media/:path*", "/(sitemap.xml|robots.txt)"],
};
