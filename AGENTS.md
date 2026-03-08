# AGENTS.md

This file provides guidance to AI Agents when working with code in this repository.

## Project Overview

meetingather is a CLI tool that generates meeting minutes and manages knowledge from Teams meeting recordings. It processes video/audio files through a multi-step pipeline: audio extraction → transcription → speaker diarization → text refinement → summarization → knowledge update → Markdown rendering.

## Commands

```bash
pnpm install          # Install dependencies
pnpm run build        # TypeScript compile (tsc)
pnpm run test         # Run all tests (vitest)
npx vitest run tests/steps/extract.test.ts  # Run a single test file
```

Build for distribution uses tsup (see `tsup.config.ts`), targeting ESM + Node 20.

## Architecture

### Pipeline (`src/pipeline.ts`)

Sequential step-based pipeline where each step's output becomes the next step's input. Steps implement `Step<TInput, TOutput>` interface. The `--from` flag enables re-running from a specific step.

**Full pipeline order:**
1. **extract** - ffmpeg で動画/音声から WAV (16kHz mono) を抽出
2. **transcribe** - WhisperX or Moonshine で文字起こし → `transcript.json`
3. **diarize** - FoxNoseTech/diarize (Python, uv run) で話者分離 → transcript に話者割当
4. **refine** - LLM でフィラー除去・文法修正 → `refined_transcript.json`
5. **summarize** - LLM で要約・アクションアイテム・決定事項抽出 → `summary.json`
6. **update-docs** - ナレッジストア (JSON) にマージ
7. **render** - Markdown 出力

### LLM Provider (`src/llm/`)

Two-tier provider system configured via `llm.defaultProvider`:
- **API mode** (`api/`): Vercel AI SDK (`ai` package) with `@ai-sdk/anthropic` or `@ai-sdk/openai`
- **CLI mode** (`cli/`): Subprocess calls to `claude` (Claude Code) or `kiro-cli`

Factory function `createLLMProvider()` returns a unified `LLMProvider` interface with `generate(prompt, options)`.

### Transcriber Engines (`src/steps/transcribers/`)

Switchable via `config.transcriber.engine`:
- **whisperx** - Python WhisperX via subprocess (`uv run whisperx`)
- **moonshine** - moonshine-voice via subprocess (`npx moonshine`)

### Configuration (`src/config.ts`)

Zod schemas with cosmiconfig. Supports `config.yaml` or cosmiconfig conventions. Key sections: `llm`, `transcriber`, `output`, `knowledge`.

### Data Models (`src/models/types.ts`)

All domain types are Zod schemas: `Transcript`, `Summary`, `KnowledgeStore`, etc. Used for both validation and type inference.

### External Dependencies

- **ffmpeg** - audio extraction from video
- **uv** (Python) - runs WhisperX and diarize scripts
- Python venv at `.venv/` with WhisperX, pyannote, diarize dependencies

## Conventions

- ESM modules (`"type": "module"`) — imports use `.js` extension
- Tests in `tests/` mirror `src/` structure, using vitest with globals enabled
- Prompts to LLM are in Japanese, requesting JSON-only responses
- Output directory structure: `output/meetings/{meetingId}/` for per-meeting artifacts
