import { FastMCP } from "fastmcp";
import { z } from "zod";
import axios from "axios";

const server = new FastMCP({
  name: "node-api-tester-mcp",
  version: "0.1.0",
});

// In-memory state for your Express or NestJS target server
const state = {
  baseUrl: "http://localhost:3000",
  authToken: null as string | null,
};

// Tool 1: Set base URL (e.g., port 3000 for NestJS, 5000 for Express) and JWT
server.addTool({
  name: "configure_target",
  description:
    "Set the base URL and optional Bearer JWT token for your Express or NestJS server.",
  parameters: z.object({
    baseUrl: z
      .string()
      .url()
      .optional()
      .describe("e.g., http://localhost:3000"),
    authToken: z
      .string()
      .optional()
      .describe("JWT token without 'Bearer ' prefix"),
  }),
  execute: async ({ baseUrl, authToken }) => {
    if (baseUrl) state.baseUrl = baseUrl.replace(/\/$/, "");
    if (authToken !== undefined) state.authToken = authToken || null;

    return JSON.stringify({
      status: "configured",
      baseUrl: state.baseUrl,
      hasAuthToken: Boolean(state.authToken),
    });
  },
});

// Tool 2: Send HTTP requests to any Express or NestJS route
server.addTool({
  name: "send_request",
  description:
    "Send an HTTP request to an Express or NestJS endpoint and inspect the response.",
  // Replace your send_request parameters block with this:
  parameters: z.object({
    method: z
      .string()
      .describe("HTTP method: GET, POST, PUT, PATCH, or DELETE"),
    path: z
      .string()
      .describe("Endpoint path starting with /, e.g., /api/users"),
    body: z
      .record(z.string(), z.any())
      .optional()
      .describe("JSON request payload"),
    query: z
      .record(z.string(), z.string())
      .optional()
      .describe("URL query parameters"),
    headers: z
      .record(z.string(), z.string())
      .optional()
      .describe("Optional custom HTTP headers"),
  }),

  execute: async ({ method, path, body, query, headers = {} }) => {
    const upperMethod = method.toUpperCase();
    if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(upperMethod)) {
      return JSON.stringify({ error: `Unsupported HTTP method: ${method}` });
    }

    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const url = `${state.baseUrl}${cleanPath}`;

    const requestHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      ...headers,
    };

    if (state.authToken) {
      requestHeaders["Authorization"] = `Bearer ${state.authToken}`;
    }

    const startTime = Date.now();
    try {
      const response = await axios({
        method,
        url,
        data: body,
        params: query,
        headers: requestHeaders,
        validateStatus: () => true, // Return 4xx/5xx responses instead of throwing
      });

      return JSON.stringify(
        {
          request: `${method} ${url}`,
          status: response.status,
          durationMs: Date.now() - startTime,
          data: response.data,
        },
        null,
        2,
      );
    } catch (error: any) {
      return JSON.stringify({
        error: "Request failed",
        message: error.message,
        hint: `Make sure your Express or NestJS server is running at ${state.baseUrl}`,
      });
    }
  },
});

server.start({ transportType: "stdio" });
