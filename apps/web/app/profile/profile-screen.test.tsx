import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProfileScreen } from "./profile-screen";

describe("profile and security", () => {
  it("shows the signed-in person and requires two-step verification", () => {
    const html = renderToStaticMarkup(
      <ProfileScreen
        name="Alex Morgan"
        email="alex.morgan@example.test"
        role="Registered manager"
        homes={["North House"]}
        homesError={null}
        mfaEnrolled={false}
      />,
    );
    expect(html).toContain("Profile and security");
    expect(html).toContain("Alex Morgan");
    expect(html).toContain("North House");
    expect(html).toContain("Required");
    expect(html).toContain("Not recorded yet");
    expect(html).toContain("A shared PIN is not in use.");
    expect(html).not.toContain("Entra");
    expect(html).not.toContain("Windows Hello");
    expect(html).not.toContain("Sarah Mensah");
  });
});
