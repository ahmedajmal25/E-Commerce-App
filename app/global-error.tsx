"use client";

// Shown when even the layout can't load, which usually means Django isn't running.
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "sans-serif", textAlign: "center", padding: "20vh 1rem" }}>
        <h1>The store is unavailable right now.</h1>
        <p>Please try again in a moment.</p>
        <button onClick={reset}>Try again</button>
      </body>
    </html>
  );
}
