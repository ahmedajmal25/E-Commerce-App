"use client";

import { useEffect, useState } from "react";
import { connectionLanguage, connectionMessages } from "@/lib/connection-messages";
import type { Language } from "@/lib/languages";

const CHECK_EVERY = 5000;

// Shown when even the layout can't load, which usually means Django isn't
// answering. It replaces the whole page, on shops and the platform alike, so it
// brings its own styles.
export default function GlobalError() {
  const [isOffline, setIsOffline] = useState(false);
  const [language, setLanguage] = useState<Language>("en");
  const text = connectionMessages(language);

  useEffect(() => setLanguage(connectionLanguage()), []);

  // Open the page again by itself once the API is back.
  useEffect(() => {
    let wasDown = false;
    async function check() {
      setIsOffline(!navigator.onLine);
      const isUp = await fetch("/api/platform", { cache: "no-store" }).then(
        (response) => response.ok,
        () => false
      );
      // If the API was fine all along, reloading would only show this again.
      if (isUp && wasDown) window.location.reload();
      wasDown = !isUp;
    }
    check();
    const timer = setInterval(check, CHECK_EVERY);
    return () => clearInterval(timer);
  }, []);

  return (
    <html lang={language}>
      <body>
        <title>{text.title}</title>
        <style>{styles}</style>
        <main>
          <div className="sign">
            <h1>{text.title}</h1>
          </div>
          <p role="status">
            {isOffline ? text.offline : text.down}
          </p>
          <button onClick={() => window.location.reload()}>{text.retry}</button>
        </main>
      </body>
    </html>
  );
}

// A sign hanging in a shop's door: two strings from one nail, and the board.
const styles = `
  body {
    margin: 0;
    background: #dfe9e5;
    color: #10241c;
    font: 1.125rem/1.55 system-ui, sans-serif;
  }
  main {
    box-sizing: border-box;
    min-height: 100vh;
    min-height: 100dvh;
    padding: 2rem 1.5rem 4rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
  }
  .sign {
    position: relative;
    margin-top: 7rem;
    padding: clamp(1.75rem, 6vw, 3rem) clamp(2rem, 9vw, 5rem);
    background: #1f6f54;
    color: #fff;
    border-radius: 0.5rem;
    box-shadow: inset 0 0 0 0.4rem #1f6f54, inset 0 0 0 0.55rem #fff;
    transform-origin: 50% -7rem;
    animation: settle 2.4s ease-out;
  }
  .sign::before {
    content: "";
    position: absolute;
    left: 15%;
    right: 15%;
    bottom: 100%;
    height: 7rem;
    background:
      linear-gradient(to top left, transparent calc(50% - 1.5px), #10241c calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1.5px)) left / 50% 100% no-repeat,
      linear-gradient(to top right, transparent calc(50% - 1.5px), #10241c calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1.5px)) right / 50% 100% no-repeat;
  }
  .sign::after {
    content: "";
    position: absolute;
    left: calc(50% - 0.4rem);
    bottom: calc(100% + 6.6rem);
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    background: #10241c;
  }
  h1 {
    margin: 0;
    font-size: clamp(2.5rem, 11vw, 5rem);
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.03em;
  }
  p { max-width: 34ch; margin: 2.5rem 0 1.75rem; text-wrap: balance; }
  button {
    min-height: 3rem;
    padding: 0 1.5rem;
    border: 0;
    border-radius: 0.375rem;
    background: #10241c;
    color: #fff;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  button:hover { background: #1f6f54; }
  button:focus-visible { outline: 3px solid #10241c; outline-offset: 3px; }
  @keyframes settle {
    0% { transform: rotate(5deg); }
    25% { transform: rotate(-3.2deg); }
    50% { transform: rotate(1.8deg); }
    75% { transform: rotate(-0.8deg); }
    100% { transform: none; }
  }
  @media (prefers-reduced-motion: reduce) { .sign { animation: none; } }
`;
