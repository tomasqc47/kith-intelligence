import { google } from "@ai-sdk/google";
import { streamText, UIMessage, convertToModelMessages, stepCountIs, smoothStream } from "ai";
import { dashboardTools, systemPrompt } from "@/lib/ai-tools";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { messages }: { messages: UIMessage[] } = await req.json();

    const result = streamText({
      model: google("gemini-3.5-flash"),
      system: systemPrompt,
      messages: await convertToModelMessages(messages),
      tools: dashboardTools,
      stopWhen: stepCountIs(15),
      toolChoice: "auto",
experimental_transform: smoothStream({ delayInMs: 1 }),
  });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error("Chat route error:", error);
    throw error;
  }
}