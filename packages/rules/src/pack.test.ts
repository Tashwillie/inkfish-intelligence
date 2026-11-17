import { describe, expect, it } from "vitest";
import { loadRulePack, RULE_PACK_VERSION } from "./index";

describe("rule pack", () => {
  it("ships an empty pack until the first rules are added", () => {
    const pack = loadRulePack();
    expect(pack.version).toBe(RULE_PACK_VERSION);
    expect(pack.version).toBe("0.0.0");
    expect(pack.rules).toEqual([]);
  });
});
