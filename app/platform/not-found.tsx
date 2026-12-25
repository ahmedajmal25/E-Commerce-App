import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="display text-6xl">There&apos;s nothing at this address.</h1>
      <p className="mt-4">The page may have moved, or the link may have a typo in it.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/dashboard" className="btn btn-primary">Go to your dashboard</Link>
        <Link href="/" className="btn btn-secondary">Go to the front page</Link>
      </div>
    </main>
  );
}
