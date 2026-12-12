import { ChatPromptTemplate } from "@langchain/core/prompts";
import { ChatOllama } from "@langchain/ollama";
import z from "zod";
import { configDotenv } from "dotenv";

const DiagnosisSchema = z.object({
  rootCause: z
    .string()
    .describe("Clear 1-2 sentence explanation of why the API failed."),
  likelyFileOrLayer: z
    .string()
    .describe(
      "Where the bug likely lives (e.g., Controller, Validation DTO/Middleware, Database Query, Auth Guard).",
    ),
  suggestedFix: z
    .string()
    .describe(
      "Actionable step or code snippet to fix the error in Express or NestJS.",
    ),
  confidence: z.enum(["high", "medium", "low"]),
});

export async function analyzeApiFailure(params: {
  method: string;
  path: string;
  statusCode: number;
  responseBody: string;
  requestPayload?: string | undefined;
}) {
  const model = new ChatOllama({
    model: process.env.OLLAMA_MODEL || "llama3.2:3b",
    temperature: 0,
  });

  const structuredLlm = model.withStructuredOutput(DiagnosisSchema);

  const prompt = ChatPromptTemplate.fromMessages([
    [
      "system",
      `You are a senior Node.js, Express, and NestJS backend engineer.
Analyze the failed HTTP API request and error response.
Rules:
1. Do NOT assume NestJS unless NestJS-specific clues appear (such as @nestjs, statusCode/message JSON format, or Nest exceptions). Default to standard Express route/middleware patterns if unclear.
2. If the responseBody is generic (e.g., "Internal Server Error" with no stack trace), set confidence to "low" and explain that the server hid the stack trace, then list the top 2-3 likely causes 
inside an Express route handler (such as missing express.json(), database connection failure, or unhandled async error).
3. Name the model that the user is using at last`,
    ],
    [
      "human",
      `Endpoint: {method} {path}
        Status Code: {statusCode}
        Request Payload: {requestPayload}
        Error Response / Stack Trace:
        {responseBody}`,
    ],
  ]);

  const chain = prompt.pipe(structuredLlm);

  return await chain.invoke({
    method: params.method,
    path: params.path,
    statusCode: params.statusCode,
    requestPayload: params.requestPayload || "None",
    responseBody: params.responseBody,
  });
}
