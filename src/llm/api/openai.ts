export async function generateWithAPI(prompt: string, model: string): Promise<string> {
  const { generateText } = await import("ai");
  const { openai } = await import("@ai-sdk/openai");

  const result = await generateText({
    model: openai(model),
    prompt,
  });

  return result.text;
}
