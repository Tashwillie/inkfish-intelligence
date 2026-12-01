import { PageHeader } from "../../components/page-header";

export const metadata = { title: "Maintenance · Inkfish Intelligence" };

export default function MaintenancePage() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-6 py-16">
      <PageHeader
        eyebrow="Status"
        title="Down for maintenance"
        description="Inkfish Intelligence is briefly unavailable. Your records are safe. Try again shortly."
      />
    </main>
  );
}
