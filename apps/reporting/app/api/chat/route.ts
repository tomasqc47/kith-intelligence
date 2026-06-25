import { google } from "@ai-sdk/google";
import { streamText, UIMessage, convertToModelMessages, stepCountIs, smoothStream } from "ai";
import { dashboardTools, systemPrompt } from "@/lib/ai-tools";

export const maxDuration = 100;

export async function POST(req: Request) {
  try {
    const { messages }: { messages: UIMessage[] } = await req.json();
  const safeMessages = messages.filter((msg) => {
      if (msg.role !== "assistant") return true;
      const parts = (msg as any).parts ?? [];
      const hasToolCall = parts.some((p: any) => p.type === "tool-invocation");
      const hasResult = parts.some(
        (p: any) =>
          p.type === "tool-invocation" && p.toolInvocation?.state === "result"
      );
      // If it has tool calls but none have results, drop this message
      if (hasToolCall && !hasResult) return false;
      return true;
    });

    const result = streamText({
      model: google("gemini-3.5-flash"),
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