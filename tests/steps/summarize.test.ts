import { describe, it, expect } from "vitest";
import { buildSummarizePrompt } from "../../src/steps/summarize.js";
import type { Transcript } from "../../src/models/types.js";

describe("buildSummarizePrompt", () => {
  it("should include transcript content in the prompt", () => {
    const transcript: Transcript = {
      meetingId: "test",
      date: "2026-03-05T10:00:00Z",
      participants: ["Alice", "Bob"],
      utterances: [
        { speaker: "Alice", start: 0, end: 5, text: "今週の進捗を報告します。タスクAが完了しました。" },
        { speaker: "Bob", start: 6, end: 10, text: "タスクBは来週月曜までに完了予定です。" },
      ],
    };
    const prompt = buildSummarizePrompt(transcript);
    expect(prompt).toContain("タスクAが完了");
    expect(prompt).toContain("overview");
    expect(prompt).toContain("actionItems");
    expect(prompt).toContain("decisions");
  });
});
