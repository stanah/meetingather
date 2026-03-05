import path from "node:path";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import type { Step, PipelineContext } from "../pipeline.js";
import type { Summary, KnowledgeStore, KnowledgeEntry } from "../models/types.js";
import { SummarySchema, KnowledgeStoreSchema } from "../models/types.js";

export function findTargetKnowledge(meetingId: string, mappings: Array<{ match: string; target: string }>): string {
  for (const mapping of mappings) {
    const pattern = mapping.match.replace(/\*/g, ".*");
    if (new RegExp(`^${pattern}$`).test(meetingId)) return mapping.target;
  }
  return "knowledge/general.json";
}

export function mergeKnowledgeEntries(existing: KnowledgeStore, summary: Summary): KnowledgeStore {
  const filtered = existing.entries.filter(e => e.sourceMeetingId !== summary.meetingId);
  const now = new Date().toISOString();
  const newEntries: KnowledgeEntry[] = [];

  for (const decision of summary.decisions) {
    newEntries.push({ sourceMeetingId: summary.meetingId, date: now, category: "decision", content: decision });
  }
  for (const item of summary.actionItems) {
    newEntries.push({ sourceMeetingId: summary.meetingId, date: now, category: "action_item", content: item });
  }
  for (const topic of summary.topics) {
    newEntries.push({ sourceMeetingId: summary.meetingId, date: now, category: "topic", content: topic });
  }

  return { entries: [...filtered, ...newEntries] };
}

export const updateDocsStep: Step<string, string> = {
  name: "update-docs",
  async execute(summaryPath: string, context: PipelineContext): Promise<string> {
    const raw = JSON.parse(readFileSync(summaryPath, "utf-8"));
    const summary = SummarySchema.parse(raw);
    const targetRelative = findTargetKnowledge(context.meetingId, context.config.knowledge.mappings);
    const targetPath = path.join(context.outputDir, targetRelative);
    mkdirSync(path.dirname(targetPath), { recursive: true });

    let existing: KnowledgeStore = { entries: [] };
    if (existsSync(targetPath)) {
      existing = KnowledgeStoreSchema.parse(JSON.parse(readFileSync(targetPath, "utf-8")));
    }

    const updated = mergeKnowledgeEntries(existing, summary);
    writeFileSync(targetPath, JSON.stringify(updated, null, 2));
    return targetPath;
  },
};
