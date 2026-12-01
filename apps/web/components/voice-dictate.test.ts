import { describe, expect, it } from "vitest";
import { suggestStandardCodes, tidyTranscript } from "./voice-dictate";

describe("voice dictate helpers", () => {
  it("tidies spacing and capitalises", () => {
    expect(tidyTranscript("  child b chose pasta  ")).toBe("Child b chose pasta.");
  });

  it("does not tick a tag by itself", () => {
    expect(suggestStandardCodes("school today")).toEqual(["QS3"]);
  });

  it("suggests Quality Standards from keywords without inventing names", () => {
    const codes = suggestStandardCodes(
      "He said he wants to see his brother more and raise it with his social worker.",
    );
    expect(codes).toContain("QS2");
    expect(codes).toContain("QS6");
    expect(codes).not.toContain("Child B");
  });
});
