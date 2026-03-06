import { describe, it, expect } from "vitest";
import { extractContent } from "../../src/llm/cli/kiro.js";

describe("extractContent", () => {
  it("should strip ANSI codes and extract content", () => {
    const raw = `\x1B[38;5;252m\x1B[0m\x1B[?25l\x1B[38;5;141m> \x1B[0m\x1B[1mjson\n\x1B[0m\x1B[38;5;10m{"test": true}\n\x1B[0m\x1B[0m\x1B[0m\n\x1B[38;5;8m\n ▸ Credits: 0.03 • Time: 3s\n\n\x1B[0m\x1B[1G\x1B[0m\x1B[0m\x1B[?25h`;
    const result = extractContent(raw);
    expect(result).toContain('{"test": true}');
    expect(result).not.toContain("Credits");
    expect(result).not.toContain("\x1B");
  });

  it("should handle multiline JSON output", () => {
    const raw = `\x1B[0m> response\n{\n  "meetingId": "test",\n  "overview": "概要"\n}\n\n ▸ Credits: 0.1 • Time: 5s\n`;
    const result = extractContent(raw);
    expect(result).toContain('"meetingId": "test"');
    expect(result).toContain('"overview": "概要"');
  });
});
