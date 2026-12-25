import { api, errorMessage } from "./client";
import type { User } from "./types";
import { useCallback, useEffect, useState } from "react";

/** For the reminder: whether the address is confirmed by now, and sending the link again. */
export function useEmailReminder(user: User) {
  const [confirmed, setConfirmed] = useState(user.email_confirmed);
  const [sent, setSent] = useState(false);
  const [demoLink, setDemoLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // The link opens in another tab, so look again when they come back.
  useEffect(() => {
    if (confirmed) return;
    const check = () =>
      api<{ user: User | null }>("auth/me").then(
        ({ user: now }) => now?.id === user.id && setConfirmed(now.email_confirmed),
        () => {}
      );
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, [confirmed, user.id]);

  const send = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const answer = await api<{ sent: boolean; demo_link?: string }>("auth/email/send", "POST");
      setConfirmed(!answer.sent);
      setDemoLink(answer.demo_link ?? "");
      setSent(answer.sent);
    } catch (error) {
      setError(errorMessage(error));
    }
    setBusy(false);
  }, []);

  return { confirmed, sent, demoLink, busy, error, send };
}

/** For the page behind the link, which ends in #token so that servers never see it. */
export function useConfirmEmail() {
  const [token, setToken] = useState<string>();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setToken(window.location.hash.slice(1)), []);

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await api("auth/me"); // Hands us the cookie that POST requests need.
      setEmail((await api<{ email: string }>("auth/email/confirm", "POST", { token })).email);
    } catch (error) {
      setError(errorMessage(error));
    }
    setBusy(false);
  };

  return { incomplete: token === "", email, busy, error, confirm };
}
