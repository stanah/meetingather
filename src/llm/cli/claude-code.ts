import { runCommand } from "../../utils/subprocess.js";

export async function generateWithCLI(prompt: string): Promise<string> {
  const result = await runCommand("claude", ["--print", prompt], {
    timeout: 120000,
  });

  if (result.exitCode !== 0) {
    throw new Error(`Claude Code CLI failed: ${result.stderr}`);
  }

  return result.stdout;
}
