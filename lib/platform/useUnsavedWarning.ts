"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

// Set by the hook, in the reader's language.
let question = "";

// Not in TypeScript's DOM types yet. Browsers without it still warn on links and reloads.
interface NavigateEvent extends Event {
  navigationType: string;
}

function onUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
}

function onClick(event: MouseEvent) {
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof HTMLAnchorElement)) return;
  if (link.target === "_blank" || link.hasAttribute("download")) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (link.origin !== location.origin) return; // onUnload asks.
  if (link.pathname === location.pathname && link.hash) return;
  if (!window.confirm(question)) {
    event.preventDefault();
    event.stopPropagation();
  }
}

function onNavigate(event: Event) {
  const isBack = (event as NavigateEvent).navigationType === "traverse";
  if (isBack && event.cancelable && !window.confirm(question)) event.preventDefault();
}

// Shared, so that a page with several unsaved forms still asks only once.
let unsavedForms = 0;

function listen(change: 1 | -1) {
  unsavedForms += change;
  const isFirst = change === 1 && unsavedForms === 1;
  if (!isFirst && unsavedForms > 0) return;
  const method = isFirst ? "addEventListener" : "removeEventListener";
  window[method]("beforeunload", onUnload as EventListener);
  document[method]("click", onClick as EventListener, true);
  (window as { navigation?: EventTarget }).navigation?.[method]("navigate", onNavigate);
}

/** Asks before unsaved changes are lost to a link, the Back button or a reload. */
export function useUnsavedWarning(dirty: boolean) {
  const t = useTranslations("platform.common");
  useEffect(() => {
    if (!dirty) return;
    question = t("unsaved");
    listen(1);
    return () => listen(-1);
  }, [dirty, t]);
}
