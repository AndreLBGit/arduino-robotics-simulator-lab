'use client';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="note">
      <h1>The page has an error</h1>
      <p>Your saved projects are safe. Try again.</p>
      {error.digest ? <p className="dim">Error number: {error.digest}</p> : null}
      <button className="btn primary" type="button" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
