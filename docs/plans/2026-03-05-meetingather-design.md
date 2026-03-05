# meetingather 設計ドキュメント

## 概要

Teams会議の録画ファイルからWhisperXで話者識別・文字起こしを行い、LLMで清書・要約し、構造化されたナレッジJSONを蓄積、Markdownドキュメントを生成するパイプライン型CLIツール。

## 要件

- **入力**: Teams録画ファイル（動画 .mp4 / 音声 .wav, .m4a 両対応）、手動配置（将来的に自動化検討）
- **文字起こし**: WhisperX（話者識別付き）、サブプロセス実行
- **LLM処理**: 清書・要約・ドキュメント更新。複数LLMプロバイダー切り替え可能
- **LLM実行方法**: API直呼び（Vercel AI SDK）とCLIツール経由（Claude Code / Kiro）の両方対応、設定で切り替え
- **出力**: JSONをソースオブトゥルースとし、Markdownはテンプレートからレンダリング
- **実行環境**: mac / linux、CPU環境
- **言語**: TypeScript (Node.js 20+)

## アーキテクチャ

### ディレクトリ構成

```
meetingather/
├── package.json
├── tsconfig.json
├── config.yaml              # デフォルト設定
├── templates/               # 出力テンプレート
│   └── default.md.hbs       # Handlebars テンプレート
├── src/
│   ├── index.ts             # CLIエントリポイント
│   ├── pipeline.ts          # パイプラインオーケストレーション
│   ├── steps/
│   │   ├── extract.ts       # 音声抽出 (ffmpeg サブプロセス)
│   │   ├── transcribe.ts    # WhisperX サブプロセス呼び出し
│   │   ├── refine.ts        # LLMによる清書
│   │   ├── summarize.ts     # LLMによる要約
│   │   ├── update-docs.ts   # ナレッジJSON更新
│   │   └── render.ts        # JSON → Markdown レンダリング
│   ├── llm/
│   │   ├── provider.ts      # LLMプロバイダーインターフェース
│   │   ├── api/             # API直呼び
│   │   │   ├── claude.ts
│   │   │   └── openai.ts
│   │   └── cli/             # CLIツール経由
│   │       ├── claude-code.ts
│   │       └── kiro.ts
│   ├── models/
│   │   └── types.ts         # Zod スキーマ + TypeScript型
│   └── utils/
│       └── subprocess.ts    # サブプロセスユーティリティ
├── tests/
└── docs/
    └── plans/
```

### 技術スタック

| 用途 | ライブラリ |
|------|-----------|
| CLI | Commander.js または oclif |
| スキーマ/バリデーション | Zod |
| LLM (API) | Vercel AI SDK (ai) |
| LLM (Claude直接) | @anthropic-ai/sdk |
| LLM (OpenAI直接) | openai |
| テンプレート | Handlebars |
| 設定 | cosmiconfig + yaml |
| テスト | Vitest |
| ビルド | tsup |
| ランタイム | Node.js 20+ |

### データフロー

```
InputFile (.mp4/.wav/.m4a)
  → extract.ts → audio.wav
  → transcribe.ts → transcript.json (WhisperX話者識別済み)
  → refine.ts → refined_transcript.json (清書済み)
  → summarize.ts → summary.json (要約+アクションアイテム)
  → update-docs.ts → knowledge/*.json に情報追記
  → render.ts → rendered/*.md にMarkdown生成
```

### CLIインターフェース

```bash
# 一気通貫実行
meetingather run meeting.mp4 --config config.yaml

# 個別ステップ実行
meetingather transcribe meeting.mp4
meetingather summarize output/2026-03-05/transcript.json

# 途中のステップから再実行
meetingather run meeting.mp4 --from summarize

# ドキュメント更新のみ
meetingather update-docs output/2026-03-05/summary.json --target docs/project.md

# レンダリングのみ
meetingather render knowledge/projects/alpha.json
```

## データモデル

### ストレージ構成

JSONをソースオブトゥルースとし、Markdownはビューとして生成する。これにより肥大化しても情報追加・取得をスクリプトで効率的に行える。

```
output/
├── meetings/
│   └── 2026-03-05-weekly-standup/
│       ├── audio.wav
│       ├── transcript.json
│       ├── refined_transcript.json
│       ├── summary.json
│       └── metadata.json
├── knowledge/                    # 蓄積型ナレッジストア（ソースオブトゥルース）
│   ├── projects/
│   │   └── project-alpha.json
│   └── decisions/
│       └── decisions.json
└── rendered/                     # JSONから生成されたMarkdown
    ├── meetings/
    │   └── 2026-03-05-weekly-standup.md
    └── knowledge/
        ├── project-alpha.md
        └── decisions.md
```

### Zodスキーマ

```typescript
const UtteranceSchema = z.object({
  speaker: z.string(),
  start: z.number(),
  end: z.number(),
  text: z.string(),
});

const TranscriptSchema = z.object({
  meetingId: z.string(),
  date: z.string().datetime(),
  participants: z.array(z.string()),
  utterances: z.array(UtteranceSchema),
});

const TopicSchema = z.object({
  title: z.string(),
  summary: z.string(),
  keyPoints: z.array(z.string()),
});

const ActionItemSchema = z.object({
  assignee: z.string(),
  task: z.string(),
  deadline: z.string().optional(),
});

const DecisionSchema = z.object({
  description: z.string(),
  context: z.string(),
  decidedBy: z.array(z.string()),
});

const SummarySchema = z.object({
  meetingId: z.string(),
  overview: z.string(),
  topics: z.array(TopicSchema),
  actionItems: z.array(ActionItemSchema),
  decisions: z.array(DecisionSchema),
});

const KnowledgeEntrySchema = z.object({
  sourceMeetingId: z.string(),
  date: z.string().datetime(),
  category: z.string(),
  content: z.record(z.unknown()),
});
```

## 各ステップ詳細

### Step 1: 音声抽出 (extract.ts)
- 入力が動画か音声かを拡張子/MIME typeで判別
- 動画の場合: `ffmpeg -i input.mp4 -vn -acodec pcm_s16le -ar 16000 -ac 1 output.wav`
- 音声ファイルの場合はそのまま（必要ならWAV 16kHz monoに変換）

### Step 2: 文字起こし (transcribe.ts)
- WhisperXをサブプロセスで実行: `whisperx audio.wav --diarize --language ja --output_format json`
- 話者識別(diarization)を含めた結果JSONをパース
- Zodスキーマでバリデーション

### Step 3: 清書 (refine.ts)
- 文字起こし結果をLLMに渡し以下を実行:
  - フィラー除去（「えーと」「あの」等）
  - 文法の修正
  - 話者名の推定（可能な場合）
- Structured Output（JSON mode）で結果を返却

### Step 4: 要約 (summarize.ts)
- 清書済みテキストから: 全体概要、トピック別要約、アクションアイテム抽出、意思決定事項抽出
- テンプレート内のプロンプト指示でカスタマイズ可能

### Step 5: ナレッジ更新 (update-docs.ts)
- summary.jsonから情報を抽出し、対象のナレッジJSONに追記
- 既存エントリとの重複チェック（meetingIdベース）
- 設定ファイルのmappingsでどの会議→どのナレッジファイルに追記するかを定義

### Step 6: レンダリング (render.ts)
- ナレッジJSON / 会議JSONをHandlebarsテンプレートでMarkdownに変換

### パイプライン制御 (pipeline.ts)

```typescript
interface Step<TInput, TOutput> {
  name: string;
  execute(input: TInput, context: PipelineContext): Promise<TOutput>;
}
```

- 各ステップはStepインターフェースを実装
- 中間結果のJSONパスを引き回し、ステップ間のデータ受け渡し
- `--from` オプションで途中のステップから再実行可能

## LLMプロバイダー

### API直呼び
- Vercel AI SDKで統一的なインターフェース
- Claude (Anthropic SDK) / OpenAI をサポート

### CLIツール経由
- Claude Code: `claude --print` モードでプロンプトを渡し標準出力から結果取得
- Kiro: 同様のサブプロセス呼び出し

### 切り替え
- config.yamlのllm.default_providerで "api" / "cli" を選択
- ステップごとの上書きも可能

## 設定ファイル

```yaml
llm:
  default_provider: api
  api:
    provider: claude
    model: claude-sonnet-4-5-20250514
  cli:
    command: claude

whisperx:
  language: ja
  model: large-v3
  device: cpu

output:
  dir: ./output
  template: ./templates/default.md.hbs

knowledge:
  mappings:
    - match: "weekly-standup*"
      target: knowledge/projects/team-status.json
    - match: "*"
      target: knowledge/general.json
```

## エラーハンドリング

- 各ステップは成功/失敗を明示的に返却
- 失敗時は中間JSONが保存済みのため `--from <step>` で途中から再実行
- LLM呼び出しの一時的エラー（レートリミット等）はexponential backoffでリトライ
- サブプロセス（ffmpeg, WhisperX）の異常終了はエラーメッセージ付きで報告

## テスト戦略

- **ユニットテスト**: 各ステップのロジック（モックLLM/サブプロセス）
- **統合テスト**: サンプル音声ファイルを使った一気通貫テスト
- **スナップショットテスト**: テンプレートレンダリングの出力検証

## 将来的な拡張

- Teams APIによる録画ファイルの自動取得
- タスクキュー化による並列処理
- Web UIでの進捗監視
- 追加のLLMプロバイダー対応
