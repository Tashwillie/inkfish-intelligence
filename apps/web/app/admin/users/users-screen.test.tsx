import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UsersScreen } from "./users-screen";

describe("users and roles screen", () => {
  it("shows an empty organisation without sample names", () => {
    const html = renderToStaticMarkup(
      <UsersScreen people={[]} homes={[]} authorities={[]} loadError={null} showInvite={false} />,
    );
    expect(html).toContain("Users and roles");
    expect(html).toContain("No users yet");
    expect(html).toContain("Residential support worker");
    expect(html).toContain("Tenant admin");
    expect(html).toContain("A shared PIN is not in use.");
    expect(html).not.toContain("Compass");
    expect(html).not.toContain("Sarah Mensah");
    expect(html).not.toContain("Independent visitor");
  });

  it("lists a person from the directory", () => {
    const html = renderToStaticMarkup(
      <UsersScreen
        people={[
          {
            id: "00000000-0000-4000-8000-000000000501",
            name: "Riley Quinn",
            email: "riley.quinn@example.test",
            status: "invited",
            mfaEnrolled: false,
            signIn: "Not linked",
            roles: [{ role: "shift_lead", scope: "North House" }],
          },
        ]}
        homes={[{ id: "00000000-0000-4000-8000-000000000502", name: "North House" }]}
        authorities={[]}
        loadError={null}
        showInvite={false}
      />,
    );
    expect(html).toContain("Riley Quinn");
    expect(html).toContain("Shift lead");
    expect(html).toContain("North House");
    expect(html).toContain("Invited");
    expect(html).toContain("Not recorded");
  });

  it("does not treat a failed load as an empty organisation", () => {
    const html = renderToStaticMarkup(
      <UsersScreen
        people={[]}
        homes={[]}
        authorities={[]}
        loadError="The user list could not be loaded."
        showInvite={false}
      />,
    );
    expect(html).toContain("The user list could not be loaded.");
    expect(html).not.toContain("No users yet");
  });
});
