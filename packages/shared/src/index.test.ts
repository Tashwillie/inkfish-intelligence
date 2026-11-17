import { describe, expect, it } from "vitest";
import { healthResponse, isMvpRole, MVP_ROLES } from "./index";

describe("shared contracts", () => {
  it("builds a health payload without a rule pack version", () => {
    expect(healthResponse("web")).toEqual({ status: "ok", service: "web" });
  });

  it("includes a rule pack version when the caller has one", () => {
    expect(healthResponse("api", "0.0.0")).toEqual({
      status: "ok",
      service: "api",
      rulePackVersion: "0.0.0",
    });
  });

  it("recognises the six MVP roles", () => {
    expect(MVP_ROLES).toHaveLength(6);
    expect(isMvpRole("registered_manager")).toBe(true);
    expect(isMvpRole("platform_owner")).toBe(false);
  });
});
