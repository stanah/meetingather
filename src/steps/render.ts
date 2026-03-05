import path from "node:path";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import type { Step, PipelineContext } from "../pipeline.js";
import type { Summary, KnowledgeStore } from "../models/types.js";
import { KnowledgeStoreSchema, SummarySchema } from "../models/types.js";

export function renderMeeting(summary: Summary): string {
  const lines: string[] = [];
  lines.push(`# ${summary.meetingId}\n`);
  lines.push(`## 概要\n`);
  lines.push(`${summary.overview}\n`);

  if (summary.topics.length > 0) {
    lines.push(`## トピック\n`);
    for (const topic of summary.topics) {
      lines.push(`### ${topic.title}\n`);
      lines.push(`${topic.summary}\n`);
      if (topic.keyPoints.length > 0) {
        lines.push(`**要点:**`);
        for (const point of topic.keyPoints) { lines.push(`- ${point}`); }
        lines.push("");
      }
    }
  }

  if (summary.actionItems.length > 0) {
    lines.push(`## アクションアイテム\n`);
    lines.push(`| 担当者 | タスク | 期限 |`);
    lines.push(`|--------|--------|------|`);
    for (const item of summary.actionItems) {
      lines.push(`| ${item.assignee} | ${item.task} | ${item.deadline ?? "-"} |`);
    }
    lines.push("");
  }

  if (summary.decisions.length > 0) {
    lines.push(`## 決定事項\n`);
    for (const d of summary.decisions) {
      lines.push(`- **${d.description}** (背景: ${d.context}, 決定者: ${d.decidedBy.join(", ")})`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function renderKnowledge(store: KnowledgeStore, title: string): string {
  const lines: string[] = [];
  lines.push(`# ${title}\n`);

  const byCategory = new Map<string, typeof store.entries>();
  for (const entry of store.entries) {
    const list = byCategory.get(entry.category) ?? [];
    list.push(entry);
    byCategory.set(entry.category, list);
  }

  for (const [category, entries] of byCategory) {
    lines.push(`## ${category}\n`);
    for (const entry of entries) {
      lines.push(`- [${entry.date}] (from: ${entry.sourceMeetingId}): ${JSON.stringify(entry.content)}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export const renderStep: Step<string, string> = {
  name: "render",
  async execute(knowledgePath: string, context: PipelineContext): Promise<string> {
    const renderedDir = path.join(context.outputDir, "rendered");
    const meetingDir = path.join(context.outputDir, "meetings", context.meetingId);
    const summaryPath = path.join(meetingDir, "summary.json");
    const summaryRaw = JSON.parse(readFileSync(summaryPath, "utf-8"));
    const summary = SummarySchema.parse(summaryRaw);

    const meetingRenderedDir = path.join(renderedDir, "meetings");
    mkdirSync(meetingRenderedDir, { recursive: true });
    const meetingMd = renderMeeting(summary);
    const meetingMdPath = path.join(meetingRenderedDir, `${context.meetingId}.md`);
    writeFileSync(meetingMdPath, meetingMd);

    const knowledgeRaw = JSON.parse(readFileSync(knowledgePath, "utf-8"));
    const store = KnowledgeStoreSchema.parse(knowledgeRaw);
    const knowledgeRenderedDir = path.join(renderedDir, "knowledge");
    mkdirSync(knowledgeRenderedDir, { recursive: true });
    const title = path.basename(knowledgePath, ".json");
    const knowledgeMd = renderKnowledge(store, title);
    const knowledgeMdPath = path.join(knowledgeRenderedDir, `${title}.md`);
    writeFileSync(knowledgeMdPath, knowledgeMd);

    return meetingMdPath;
  },
};
