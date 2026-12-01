import { Button } from "../components/button";
import { PageHeader } from "../components/page-header";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-6 py-16">
      <PageHeader
        eyebrow="Status"
        title="Page not found"
        description="That page is not here. Check the address, or go back to the start."
      />
      <Button href="/" variant="primary">
        Home
      </Button>
    </main>
  );
}
