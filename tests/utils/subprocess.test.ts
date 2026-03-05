import { describe, it, expect } from "vitest";
import { runCommand } from "../../src/utils/subprocess.js";

describe("runCommand", () => {
  it("should execute a simple command and return stdout", async () => {
    const result = await runCommand("echo", ["hello"]);
    expect(result.stdout.trim()).toBe("hello");
    expect(result.exitCode).toBe(0);
  });

  it("should return non-zero exit code for failing command", async () => {
    const result = await runCommand("false", []);
    expect(result.exitCode).not.toBe(0);
  });

  it("should capture stderr", async () => {
    const result = await runCommand("sh", ["-c", 'echo "error message" >&2']);
    expect(result.stderr.trim()).toBe("error message");
  });
});
