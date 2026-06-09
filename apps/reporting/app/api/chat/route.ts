import { google } from "@ai-sdk/google";
import { streamText, UIMessage, convertToModelMessages, stepCountIs, smoothStream } from "ai";
import { dashboardTools, systemPrompt } from "@/lib/ai-tools";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { messages }: { messages: UIMessage[] } = await req.json();

    const result = streamText({
      model: google("gemini-3-flash-preview"),
      system: systemPrompt,
      messages: await convertToModelMessages(messages),
      tools: dashboardTools,
      stopWhen: stepCountIs(15),
      toolChoice: "auto",
experimental_transform: smoothStream({ delayInMs: 15 }),
maxRetries: 5,
  });

   return result.toUIMessageStreamResponse();
  } catch (error: any) {
    // Check for the specific 503 error to provide a better UX
    if (error.statusCode === 503) {
      return new Response(
        JSON.stringify({ error: "AI services are currently overloaded. Please wait a moment." }),
        { status: 503 }
      );
    }
    
    console.error("Chat route error:", error);
    return new Response("Internal Server Error", { status: 500 });
  }
}