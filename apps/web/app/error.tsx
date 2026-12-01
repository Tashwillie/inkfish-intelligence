"use client";

import { Button } from "../components/button";
import { PageHeader } from "../components/page-header";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-6 py-16">
      <PageHeader
        eyebrow="Status"
        title="Something went wrong"
        description="The page could not be shown. No record text is included in this message. Try again."
      />
      <Button onClick={() => reset()} variant="primary">
        Try again
      </Button>
    </main>
  );
}
