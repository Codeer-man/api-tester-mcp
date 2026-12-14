import { ChatPromptTemplate } from "@langchain/core/prompts";
import { ChatOllama } from "@langchain/ollama";
import z from "zod";
import "dotenv/config";
import process from "node:process";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatAnthropic } from "@langchain/anthropic";
import { ChatOpenAI } from "@langchain/openai";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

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

// Factory function: Picks the AI model based on environment variables
function getChatModel(): BaseChatModel {
  const provider = process.env.AI_PROVIDER?.toLowerCase();

  if (provider === "gemini" || (!provider && process.env.GEMINI_API_KEY)) {
    return new ChatGoogleGenerativeAI({
      model: process.env.GEMINI_MODEL!,
      apiKey: process.env.GEMINI_API_KEY!,
      temperature: 0,
    });
  }

  if (
    provider === "anthropic" ||
    provider === "claude" ||
    (!provider && process.env.ANTHROPIC_API_KEY)
  ) {
    return new ChatAnthropic({
      model: process.env.ANTHROPIC_MODEL!,
      apiKey: process.env.ANTHROPIC_API_KEY!,
      temperature: 0,
    });
  }

  if (provider === "openai" || (!provider && process.env.OPENAI_API_KEY)) {
    return new ChatOpenAI({
      model: process.env.OPENAI_MODEL!,
      apiKey: process.env.OPENAI_API_KEY,
      temperature: 0,
    });
  }

  // Default fallback: 100% free local Ollama
  return new ChatOllama({
    model: process.env.OLLAMA_MODEL!,
    baseUrl: process.env.OLLAMA_BASE_URL || "http://localhost:11434",
    temperature: 0,
  });
}

export async function analyzeApiFailure(params: {
  method: string;
  path: string;
  statusCode: number;
  responseBody: string;
  requestPayload?: string | undefined;
}) {
  const model = getChatModel();

  const structuredLlm = model.withStructuredOutput(DiagnosisSchema);

  const prompt = ChatPromptTemplate.fromMessages([
    [
      "system",
      `You are a senior Node.js, Express, and NestJS backend engineer.
Analyze the failed HTTP API request and error response.
Rules:
1. Do NOT assume NestJS unless NestJS-specific clues appear. Default to standard Express route/middleware patterns if unclear.
2. If the responseBody is generic (e.g., "Internal Server Error" with no stack trace), set confidence to "low" and list the top 2-3 likely causes in an Express route handler.`,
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
