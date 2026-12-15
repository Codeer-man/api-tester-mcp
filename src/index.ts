import { FastMCP } from "fastmcp";
import { z } from "zod";
import axios from "axios";
import { analyzeApiFailure } from "./debugger.js";
import { scanProjectRoutes } from "./scanner.js";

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
    baseUrl: z.string().url().optional().default("http://localhost:3000"),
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
    autoDiagnose: z
      .boolean()
      .optional()
      .describe(
        "Automatically analyze 4xx/5xx responses with LangChain (defaults to true)",
      ),
  }),

  execute: async ({
    method,
    path,
    body,
    query,
    headers = {},
    autoDiagnose = true,
  }) => {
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

      const result: Record<string, any> = {
        request: `${upperMethod} ${url}`,
        status: response.status,
        durationMs: Date.now() - startTime,
        data: response.data,
      };

      // Automatically trigger LangChain diagnosis on 4xx or 5xx responses
      if (response.status >= 400 && autoDiagnose) {
        try {
          const responseText =
            typeof response.data === "string"
              ? response.data
              : JSON.stringify(response.data, null, 2);

          result.diagnosis = await analyzeApiFailure({
            method: upperMethod,
            path: cleanPath,
            statusCode: response.status,
            responseBody: responseText,
            requestPayload: body ? JSON.stringify(body) : undefined,
          });
        } catch (diagError: any) {
          result.diagnosisError = `Auto-diagnosis failed: ${diagError.message}`;
        }
      }
      return JSON.stringify(result, null, 2);
    } catch (error: any) {
      return JSON.stringify({
        error: "Request failed",
        message: error.message,
        hint: `Make sure your Express or NestJS server is running at ${state.baseUrl}`,
      });
    }
  },
});

// Tool 3: Diagnose failed Express/NestJS responses using LangChain
server.addTool({
  name: "diagnose_error",
  description:
    "Analyze a failed HTTP response (4xx or 5xx) or stack trace using LangChain to find the root cause and fix.",
  parameters: z.object({
    method: z.string().describe("HTTP method used, e.g., POST"),
    path: z.string().describe("Endpoint path that failed, e.g., /api/users"),
    statusCode: z.number().describe("HTTP error status code, e.g., 500 or 400"),
    responseBody: z
      .string()
      .describe(
        "Raw JSON error response or stack trace returned by the server",
      ),
    requestPayload: z
      .string()
      .optional()
      .describe("Optional JSON string of the request body that was sent"),
  }),
  execute: async ({
    method,
    path,
    statusCode,
    responseBody,
    requestPayload,
  }) => {
    try {
      const diagnosis = await analyzeApiFailure({
        method,
        path,
        statusCode,
        responseBody,
        requestPayload,
      });

      return JSON.stringify(diagnosis, null, 2);
    } catch (error: any) {
      return JSON.stringify({
        error: "LangChain diagnosis failed",
        message: error.message,
        hint: "Ensure Ollama is running locally (ollama serve) and your model is pulled.",
      });
    }
  },
});

// Tool 4: Auto-discover all Express & NestJS routes in a project folder
server.addTool({
  name: "scan_routes",
  description:
    "Scan an Express or NestJS project directory to automatically discover all defined HTTP routes, methods, and source files.",
  parameters: z.object({
    projectPath: z
      .string()
      .describe(
        "Absolute or relative path to the Express or NestJS project root folder",
      ),
  }),
  execute: async ({ projectPath }) => {
    try {
      const routes = await scanProjectRoutes(projectPath);

      if (routes.length === 0) {
        return JSON.stringify({
          message: "No Express or NestJS routes found.",
          hint: "Verify the projectPath points to the folder containing your routes or controllers.",
        });
      }

      return JSON.stringify(
        {
          totalRoutes: routes.length,
          routes,
        },
        null,
        2,
      );
    } catch (error: any) {
      return JSON.stringify({
        error: "Failed to scan project directory",
        message: error.message,
      });
    }
  },
});

server.start({ transportType: "stdio" });
