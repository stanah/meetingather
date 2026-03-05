import { describe, it, expect } from "vitest";
import { findTargetKnowledge, mergeKnowledgeEntries } from "../../src/steps/update-docs.js";
import type { Summary, KnowledgeStore } from "../../src/models/types.js";

describe("findTargetKnowledge", () => {
  it("should match meeting id to knowledge target", () => {
    const mappings = [
      { match: "weekly-standup*", target: "knowledge/team-status.json" },
      { match: "*", target: "knowledge/general.json" },
    ];
    expect(findTargetKnowledge("weekly-standup-2026-03-05", mappings)).toBe("knowledge/team-status.json");
    expect(findTargetKnowledge("design-review-2026-03-05", mappings)).toBe("knowledge/general.json");
  });
});

describe("mergeKnowledgeEntries", () => {
  it("should add new entries to knowledge store", () => {
    const existing: KnowledgeStore = { entries: [] };
    const summary: Summary = {
      meetingId: "test-meeting",
      overview: "テスト",
      topics: [{ title: "進捗", summary: "順調", keyPoints: ["完了"] }],
      actionItems: [{ assignee: "Alice", task: "レビュー" }],
      decisions: [{ description: "リリース日決定", context: "スケジュール", decidedBy: ["Bob"] }],
    };
    const result = mergeKnowledgeEntries(existing, summary);
    expect(result.entries.length).toBeGreaterThan(0);
    expect(result.entries[0].sourceMeetingId).toBe("test-meeting");
  });

  it("should replace entries from same meetingId", () => {
    const existing: KnowledgeStore = {
      entries: [{
        sourceMeetingId: "test-meeting",
        date: "2026-03-05T10:00:00Z",
        category: "decision",
        content: { description: "既存" },
      }],
    };
    const summary: Summary = {
      meetingId: "test-meeting",
      overview: "テスト",
      topics: [],
      actionItems: [],
      decisions: [{ description: "新しい決定", context: "context", decidedBy: ["Alice"] }],
    };
    const result = mergeKnowledgeEntries(existing, summary);
    const fromThisMeeting = result.entries.filter(e => e.sourceMeetingId === "test-meeting");
    expect(fromThisMeeting).toHaveLength(1);
    expect((fromThisMeeting[0].content as any).description).toBe("新しい決定");
  });
});
