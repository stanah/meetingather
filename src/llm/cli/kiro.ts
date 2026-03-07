import { runCommand } from "../../utils/subprocess.js";

function stripAnsi(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1B(?:\[[0-9;?]*[A-Za-z]|\][^\x07]*\x07|\(B)/g, "").trim();
}

export function extractContent(rawOutput: string): string {
  const stripped = stripAnsi(rawOutput);
  // Try to extract JSON from code blocks or raw output
  const jsonBlockMatch = stripped.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
  if (jsonBlockMatch) {
    return jsonBlockMatch[1].trim();
  }
  // Try to find raw JSON object/array
  const jsonMatch = stripped.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
  if (jsonMatch) {
    return jsonMatch[1].trim();
  }
  // Fallback: filter non-content lines
  const lines = stripped.split("\n").filter((line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith(">")) return false;
    if (trimmed.startsWith("▸ Credits:")) return false;
    if (trimmed === "") return false;
    return true;
  });
  return lines.join("\n").trim();
}

export async function generateWithCLI(prompt: string): Promise<string> {
  const result = await runCommand("kiro-cli", ["chat", "--no-interactive", "--wrap", "never", prompt], {
    timeout: 120000,
  });

  if (result.exitCode !== 0) {
    throw new Error(`Kiro CLI failed: ${result.stderr}`);
  }

  return extractContent(result.stdout);
}
