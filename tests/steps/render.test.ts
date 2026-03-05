import { describe, it, expect } from "vitest";
import { renderMeeting, renderKnowledge } from "../../src/steps/render.js";
import type { Summary, KnowledgeStore } from "../../src/models/types.js";

describe("renderMeeting", () => {
  it("should render a meeting summary to markdown", () => {
    const summary: Summary = {
      meetingId: "2026-03-05-weekly",
      overview: "週次定例の内容です",
      topics: [{ title: "進捗報告", summary: "順調に進行中", keyPoints: ["タスクA完了", "タスクB進行中"] }],
      actionItems: [{ assignee: "Alice", task: "レビュー依頼", deadline: "3/7" }],
      decisions: [{ description: "リリース日を3/10に決定", context: "スケジュール議論", decidedBy: ["Alice", "Bob"] }],
    };
    const md = renderMeeting(summary);
    expect(md).toContain("# 2026-03-05-weekly");
    expect(md).toContain("週次定例の内容です");
    expect(md).toContain("進捗報告");
    expect(md).toContain("Alice");
    expect(md).toContain("リリース日を3/10に決定");
  });
});

describe("renderKnowledge", () => {
  it("should render knowledge entries to markdown", () => {
    const store: KnowledgeStore = {
      entries: [{
        sourceMeetingId: "meeting-1",
        date: "2026-03-05T10:00:00Z",
        category: "decision",
        content: { description: "リリース日決定" },
      }],
    };
    const md = renderKnowledge(store, "general");
    expect(md).toContain("decision");
    expect(md).toContain("リリース日決定");
  });
});
