import { PageHeader } from "../../components/page-header";

export const metadata = { title: "Offline · Inkfish Intelligence" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-6 py-16">
      <PageHeader
        eyebrow="Status"
        title="You are offline"
        description="A draft you already started can stay on this device. New records need a connection. Nothing is sent until you are back online."
      />
    </main>
  );
}
