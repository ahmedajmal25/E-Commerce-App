"use client";

// Shown when even the layout can't load, which usually means Django isn't running.
// It replaces the whole page, so it can't count on the site's styles.
export default function GlobalError() {
  return (
    <html lang="en">
      <body style={{ font: "18px/1.5 system-ui, sans-serif", margin: 0, padding: "20vh 6vw" }}>
        <title>Can&apos;t be reached right now</title>
        <h1 style={{ fontSize: "2rem", lineHeight: 1.15, margin: 0 }}>We couldn&apos;t reach this site</h1>
        <p>It should be back in a moment.</p>
        <button
          onClick={() => window.location.reload()}
          style={{ font: "inherit", padding: "0.6rem 1.25rem", cursor: "pointer" }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
