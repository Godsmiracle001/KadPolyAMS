"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="page-loading">
      <h1>We couldn’t load this page</h1>
      <p>Check the server and database connection, then try again.</p>
      <button onClick={reset}>Try again</button>
    </main>
  );
}
