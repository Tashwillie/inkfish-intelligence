import { roleLabels, type MvpRole } from "@inkfish/shared";
import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { DataTable } from "../../../components/data-table";
import { EmptyState } from "../../../components/empty-state";
import { KeyFigures } from "../../../components/key-figures";
import { PageHeader } from "../../../components/page-header";
import { StatusChip } from "../../../components/status-chip";
import { InviteForm } from "./invite-form";

export type UsersPerson = {
  id: string;
  name: string;
  email: string;
  status: string;
  mfaEnrolled: boolean;
  signIn: string;
  roles: readonly { role: string; scope: string }[];
};

const permissions: readonly { role: MvpRole; care: string; signOff: string; evidence: string; settings: string }[] = [
  { role: "residential_support_worker", care: "Their home", signOff: "None", evidence: "None", settings: "None" },
  { role: "shift_lead", care: "Their home", signOff: "Their home", evidence: "None", settings: "None" },
  { role: "registered_manager", care: "Their homes", signOff: "None", evidence: "Their homes", settings: "None" },
  { role: "responsible_individual", care: "All homes", signOff: "None", evidence: "All homes", settings: "None" },
  { role: "commissioner", care: "None", signOff: "None", evidence: "Approved only", settings: "None" },
  { role: "tenant_admin", care: "None", signOff: "None", evidence: "None", settings: "Users and homes" },
];

export function UsersScreen({
  people,
  homes,
  authorities,
  loadError,
  showInvite = true,
}: {
  people: readonly UsersPerson[];
  homes: readonly { id: string; name: string }[];
  authorities: readonly { id: string; name: string }[];
  loadError: string | null;
  showInvite?: boolean;
}) {
  const enrolled = people.filter((person) => person.mfaEnrolled).length;

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Settings"
        title="Users and roles"
        description="Role-based access. People see only the homes and records their role allows."
        actions={
          <form action="/sign-out" method="post">
            <Button type="submit">Sign out</Button>
          </form>
        }
      />
      {loadError ? null : (
        <KeyFigures
          figures={[
            { label: "Users", value: String(people.length), note: people.length === 1 ? "1 person" : `${people.length} people` },
            {
              label: "Two-step verification",
              value: "Required",
              note: people.length === 0 ? "Every sign-in" : `${enrolled} of ${people.length} recorded`,
              tone: "green",
            },
            { label: "Inactive 30+ days", value: "Not recorded", note: "Last active is not recorded yet" },
            { label: "Access reviews", value: "Not scheduled", note: "A review date has not been set" },
          ]}
        />
      )}
      <Card
        title="Users"
        flush
        {...(loadError
          ? {}
          : {
              actions: (
                <span className="text-[length:var(--text-small)] text-ink-slate">{people.length} users</span>
              ),
            })}
      >
        {loadError ? (
          <p role="alert" className="m-0 px-[18px] py-4 font-semibold text-[var(--status-red-fg)]">
            {loadError}
          </p>
        ) : people.length === 0 ? (
          <EmptyState icon={null} title="No users yet">
            Invite someone when the organisation is set up. They set their password with the identity provider.
          </EmptyState>
        ) : (
          <DataTable
            label="Users"
            rowKey={(person) => person.id}
            rows={people}
            columns={[
              { header: "Name", cell: (person) => <span className="font-bold">{person.name}</span> },
              { header: "Role", cell: (person) => person.roles.map((role) => roleName(role.role)).join(", ") || "None" },
              { header: "Homes", cell: (person) => person.roles.map((role) => role.scope).join(", ") || "None" },
              { header: "Sign-in", cell: (person) => person.signIn },
              {
                header: "Two-step",
                cell: (person) => (
                  <StatusChip tone={person.mfaEnrolled ? "green" : "neutral"}>
                    {person.mfaEnrolled ? "On" : "Not recorded"}
                  </StatusChip>
                ),
              },
              { header: "Last active", cell: () => "Not recorded" },
              {
                header: "Status",
                cell: (person) => <StatusChip tone={statusTone(person.status)}>{statusLabel(person.status)}</StatusChip>,
              },
            ]}
          />
        )}
      </Card>
      <div className="grid items-start gap-[18px] min-[901px]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card title="Role permissions" flush>
          <p className="m-0 px-[18px] pt-3 text-[length:var(--text-small)] text-ink-slate">
            The six roles for this version. The word is the permission.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[length:var(--text-small)]">
              <thead>
                <tr>
                  {["Role", "Care records", "Shift sign-off", "Evidence", "Settings"].map((header) => (
                    <th key={header} scope="col" className="border-b border-[var(--hairline-strong)] px-3 py-2 text-left font-bold tracking-[0.08em] text-ink-slate uppercase">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {permissions.map((row) => (
                  <tr key={row.role} className="last:[&>td]:border-b-0">
                    <th scope="row" className="border-b border-[var(--hairline-row)] px-3 py-2 text-left font-semibold">
                      {roleLabels[row.role]}
                    </th>
                    <td className="border-b border-[var(--hairline-row)] px-3 py-2">{row.care}</td>
                    <td className="border-b border-[var(--hairline-row)] px-3 py-2">{row.signOff}</td>
                    <td className="border-b border-[var(--hairline-row)] px-3 py-2">{row.evidence}</td>
                    <td className="border-b border-[var(--hairline-row)] px-3 py-2">{row.settings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="flex flex-col gap-[18px]">
          <Card title="Access rules">
            <Rule title="Two-step verification" detail="Required for every user." />
            <Rule title="Children's records" detail="A tenant admin does not see them." />
            <Rule title="Shared tablets" detail="Each person uses their own account. A shared PIN is not in use." />
          </Card>
          {showInvite ? (
            <Card title="Invite user">
              <InviteForm
              homes={homes}
              authorities={authorities}
              roles={(Object.entries(roleLabels) as [MvpRole, string][]).map(([value, label]) => ({ value, label }))}
            />
            </Card>
          ) : null}
        </div>
      </div>
    </main>
  );
}

function Rule({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="border-b border-[var(--hairline)] pb-3 last:border-b-0 last:pb-0">
      <p className="m-0 font-semibold">{title}</p>
      <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{detail}</p>
    </div>
  );
}

function roleName(role: string): string {
  if (role in roleLabels) return roleLabels[role as MvpRole];
  return role;
}

function statusLabel(status: string): string {
  if (status === "active") return "Active";
  if (status === "invited") return "Invited";
  if (status === "disabled") return "Disabled";
  return "Unknown";
}

function statusTone(status: string): "green" | "amber" | "neutral" {
  if (status === "active") return "green";
  if (status === "invited") return "amber";
  return "neutral";
}
