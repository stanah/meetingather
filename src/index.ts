#!/usr/bin/env node
import { Command } from "commander";
import path from "node:path";
import { loadConfig } from "./config.js";
import { Pipeline } from "./pipeline.js";
import { extractStep } from "./steps/extract.js";
import { transcribeStep } from "./steps/transcribe.js";
import { diarizeStep } from "./steps/diarize.js";
import { refineStep } from "./steps/refine.js";
import { summarizeStep } from "./steps/summarize.js";
import { updateDocsStep } from "./steps/update-docs.js";
import { renderStep } from "./steps/render.js";

const program = new Command();

program
  .name("meetingather")
  .description("Teams会議録画から議事録生成・ナレッジ管理を行うCLIツール")
  .version("0.1.0");

program
  .command("run")
  .description("一気通貫で全ステップを実行")
  .argument("<input>", "入力ファイル (.mp4, .wav, .m4a)")
  .option("-c, --config <path>", "設定ファイルのパス")
  .option("--from <step>", "指定ステップから再実行 (extract, transcribe, diarize, refine, summarize, update-docs, render)")
  .option("--meeting-id <id>", "会議ID (省略時はファイル名+日付から生成)")
  .action(async (input: string, options: { config?: string; from?: string; meetingId?: string }) => {
    const config = await loadConfig(options.config);
    const inputPath = path.resolve(input);
    const meetingId =
      options.meetingId ??
      `${new Date().toISOString().slice(0, 10)}-${path.basename(input, path.extname(input))}`;

    const pipeline = new Pipeline([
      extractStep,
      transcribeStep,
      diarizeStep,
      refineStep,
      summarizeStep,
      updateDocsStep,
      renderStep,
    ]);

    const result = await pipeline.run(inputPath, {
      config,
      outputDir: path.resolve(config.output.dir),
      meetingId,
      fromStep: options.from,
    });

    console.log(`Complete: ${result}`);
  });

program
  .command("transcribe")
  .description("文字起こしのみ実行")
  .argument("<input>", "入力ファイル")
  .option("-c, --config <path>", "設定ファイルのパス")
  .option("--meeting-id <id>", "会議ID")
  .action(async (input: string, options: { config?: string; meetingId?: string }) => {
    const config = await loadConfig(options.config);
    const inputPath = path.resolve(input);
    const meetingId =
      options.meetingId ??
      `${new Date().toISOString().slice(0, 10)}-${path.basename(input, path.extname(input))}`;

    const pipeline = new Pipeline([extractStep, transcribeStep, diarizeStep]);
    const result = await pipeline.run(inputPath, {
      config,
      outputDir: path.resolve(config.output.dir),
      meetingId,
    });

    console.log(`Transcript saved: ${result}`);
  });

program
  .command("render")
  .description("JSONからMarkdownをレンダリング")
  .argument("<input>", "ナレッジJSONまたはサマリーJSONのパス")
  .option("-c, --config <path>", "設定ファイルのパス")
  .option("--meeting-id <id>", "会議ID")
  .action(async (input: string, options: { config?: string; meetingId?: string }) => {
    const config = await loadConfig(options.config);
    const inputPath = path.resolve(input);
    const meetingId = options.meetingId ?? "unknown";

    const result = await renderStep.execute(inputPath, {
      config,
      outputDir: path.resolve(config.output.dir),
      meetingId,
    });

    console.log(`Rendered: ${result}`);
  });

program.parse();
