import { z } from "zod";

export const UtteranceSchema = z.object({
  speaker: z.string(),
  start: z.number(),
  end: z.number(),
  text: z.string(),
});
export type Utterance = z.infer<typeof UtteranceSchema>;

export const TranscriptSchema = z.object({
  meetingId: z.string(),
  date: z.string().datetime(),
  participants: z.array(z.string()),
  utterances: z.array(UtteranceSchema),
});
export type Transcript = z.infer<typeof TranscriptSchema>;

export const TopicSchema = z.object({
  title: z.string(),
  summary: z.string(),
  keyPoints: z.array(z.string()),
});
export type Topic = z.infer<typeof TopicSchema>;

export const ActionItemSchema = z.object({
  assignee: z.string(),
  task: z.string(),
  deadline: z.string().optional(),
});
export type ActionItem = z.infer<typeof ActionItemSchema>;

export const DecisionSchema = z.object({
  description: z.string(),
  context: z.string(),
  decidedBy: z.array(z.string()),
});
export type Decision = z.infer<typeof DecisionSchema>;

export const SummarySchema = z.object({
  meetingId: z.string(),
  overview: z.string(),
  topics: z.array(TopicSchema),
  actionItems: z.array(ActionItemSchema),
  decisions: z.array(DecisionSchema),
});
export type Summary = z.infer<typeof SummarySchema>;

export const KnowledgeEntrySchema = z.object({
  sourceMeetingId: z.string(),
  date: z.string().datetime(),
  category: z.string(),
  content: z.record(z.string(), z.unknown()),
});
export type KnowledgeEntry = z.infer<typeof KnowledgeEntrySchema>;

export const KnowledgeStoreSchema = z.object({
  entries: z.array(KnowledgeEntrySchema),
});
export type KnowledgeStore = z.infer<typeof KnowledgeStoreSchema>;

export const MetadataSchema = z.object({
  meetingId: z.string(),
  title: z.string(),
  date: z.string().datetime(),
  inputFile: z.string(),
  participants: z.array(z.string()),
});
export type Metadata = z.infer<typeof MetadataSchema>;
