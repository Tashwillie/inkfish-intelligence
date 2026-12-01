import { describe, expect, it } from "vitest";
import { assertNoPersonName, MessageRejected, sendSms } from "./email";

describe("notifications", () => {
  it("rejects a person's name and does not send SMS", () => {
    expect(() => assertNoPersonName("Your training is due.")).not.toThrow();
    expect(() => assertNoPersonName("Tell Rowan Hale the training is due.")).toThrow(MessageRejected);
    expect(() => sendSms()).toThrow(/No UK provider/);
  });
});
