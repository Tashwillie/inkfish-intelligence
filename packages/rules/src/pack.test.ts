import { describe, expect, it } from "vitest";
import { loadRulePack, RULE_PACK_VERSION } from "./index";

describe("rule pack", () => {
  it("ships pack 1.0.0 for the 2015 Quality Standards", () => {
    const pack = loadRulePack();
    expect(pack.id).toBe("sccif-ch-2026-04");
    expect(pack.version).toBe(RULE_PACK_VERSION);
    expect(pack.version).toBe("1.0.0");
    expect(pack.rules).toHaveLength(15);
  });
});
