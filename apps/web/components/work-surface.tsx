const signOutClass =
  "inline-flex min-h-10 items-center rounded-flat border border-ink-teal bg-ink-teal px-4 font-semibold text-white";

export function WorkSurface({
  title,
  summary,
  roleLabel,
  name,
}: {
  title: string;
  summary: string;
  roleLabel: string;
  name: string;
}) {
  return (
    <main className="mx-auto flex max-w-[720px] flex-col gap-4 px-6 py-16">
      <h1 className="text-ink-deep">{title}</h1>
      <p>{summary}</p>
      <p>
        Signed in as {name}, {roleLabel}.
      </p>
      <SignOut />
    </main>
  );
}

export function AccessDenied({ href }: { href: string }) {
  return (
    <main className="mx-auto flex max-w-[720px] flex-col gap-4 px-6 py-16">
      <h1 className="text-ink-deep">You can&apos;t open this page.</h1>
      <p>Your role does not include it.</p>
      <a href={href}>Back to your work</a>
      <SignOut />
    </main>
  );
}

function SignOut() {
  return (
    <form action="/sign-out" method="post">
      <button type="submit" className={signOutClass}>
        Sign out
      </button>
    </form>
  );
}
