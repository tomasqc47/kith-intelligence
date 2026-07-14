import { google } from "@ai-sdk/google";
import { streamText, UIMessage, convertToModelMessages, stepCountIs, smoothStream } from "ai";
import { cookies } from "next/headers";
import { dashboardTools, systemPrompt } from "@/lib/ai-tools";
import { AUTH_COOKIE, verifySessionToken } from "@/lib/auth";

export const maxDuration = 1000;

export async function POST(req: Request) {
  // The proxy already guards this route; keep a direct check as defense in depth.
  const session = (await cookies()).get(AUTH_COOKIE)?.value;
  if (!verifySessionToken(session)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  try {
    const { messages }: { messages: UIMessage[] } = await req.json();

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