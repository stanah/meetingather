export async function generateWithAPI(prompt: string, model: string): Promise<string> {
  const { generateText } = await import("ai");
  const { anthropic } = await import("@ai-sdk/anthropic");

  const result = await generateText({
    model: anthropic(model),
    prompt,
  });

  return result.text;
}
