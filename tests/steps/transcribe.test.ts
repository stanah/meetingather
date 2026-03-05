import { describe, it, expect } from "vitest";
import { getTranscriberEngine } from "../../src/steps/transcribe.js";

describe("getTranscriberEngine", () => {
  it("should return whisperx for whisperx engine", () => {
    expect(getTranscriberEngine("whisperx")).toBe("whisperx");
  });

  it("should return moonshine for moonshine engine", () => {
    expect(getTranscriberEngine("moonshine")).toBe("moonshine");
  });

  it("should throw for unknown engine", () => {
    expect(() => getTranscriberEngine("unknown" as any)).toThrow("Unknown transcriber engine: unknown");
  });
});
