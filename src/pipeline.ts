import type { Config } from "./config.js";

export interface PipelineContext {
  config: Config;
  outputDir: string;
  meetingId: string;
  fromStep?: string;
}

export interface Step<TInput, TOutput> {
  name: string;
  execute(input: TInput, context: PipelineContext): Promise<TOutput>;
}

export class Pipeline {
  constructor(private steps: Step<any, any>[]) {}

  async run(initialInput: any, context: PipelineContext): Promise<any> {
    let startIndex = 0;

    if (context.fromStep) {
      startIndex = this.steps.findIndex((s) => s.name === context.fromStep);
      if (startIndex === -1) {
        throw new Error(`Step not found: ${context.fromStep}`);
      }
    }

    let current = initialInput;
    for (let i = startIndex; i < this.steps.length; i++) {
      const step = this.steps[i];
      console.log(`[${step.name}] Starting...`);
      current = await step.execute(current, context);
      console.log(`[${step.name}] Done.`);
    }

    return current;
  }

  getStepNames(): string[] {
    return this.steps.map((s) => s.name);
  }
}
