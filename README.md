api-tester-mcp

An open-standard Model Context Protocol (MCP) server built with Node.js, TypeScript, FastMCP, and LangChain that turns AI coding assistants (GitHub Copilot, Claude Desktop, Cursor) into autonomous REST API testers and debuggers for Express and NestJS backends.
Instead of switching between your editor and Postman or manually reading stack traces, you can instruct your AI assistant in plain English to hit local endpoints, manage JWT authentication, and run structured root-cause diagnostics on 4xx/5xx failures.

Features

• Live HTTP Request Runner (send_request): Sends GET, POST, PUT, PATCH, and DELETE requests with JSON payloads, query parameters, and custom headers, measuring response latency in milliseconds.
• Session & Auth State (configure_target): Stores your target base URL (e.g., http://localhost:3000 or http://localhost:5000) and injects Bearer JWT tokens automatically across subsequent requests.
• Automatic AI Root-Cause Diagnostics (diagnose_error & Auto-Diagnose): Uses LangChain's structured output (withStructuredOutput + Zod) to automatically analyze failed 4xx/5xx responses or raw stack traces, identifying the likely file/layer and suggesting actionable fixes.
• Multi-LLM Provider Support: Works out of the box with Google Gemini, Anthropic Claude, OpenAI, or 100% local models via Ollama using simple environment variables.
• Universal MCP Compatibility: Connects via standard stdio transport to VS Code (GitHub Copilot), Claude Desktop, Cursor, Cline, and Windsurf.

Tech Stack

• Runtime & Language: Node.js, TypeScript
• MCP Framework: FastMCP, Zod
• AI & Orchestration: LangChain (@langchain/core, @langchain/google-genai, @langchain/anthropic, @langchain/openai, @langchain/ollama)
• HTTP Client: Axios

Getting Started

1. Clone & Install Dependencies

bash
git clone https://github.com/<your-username>/api-tester-mcp.git
cd api-tester-mcp
npm install
Use code with caution.

2. Configure Your AI Provider (.env)

Create a .env file in the project root (or pass variables directly in your AI editor's MCP configuration). The server automatically detects whichever provider you configure, falling back to local Ollama if no cloud API key is set:
env

# Option 1: Google Gemini (Recommended for fast free-tier responses)

AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash

# Option 2: Anthropic Claude

# AI_PROVIDER=claude

# ANTHROPIC_API_KEY=your_anthropic_api_key_here

# Option 3: OpenAI

# AI_PROVIDER=openai

# OPENAI_API_KEY=your_openai_api_key_here

# Option 4: Local Ollama (Default fallback — no API key required)

# AI_PROVIDER=ollama

# OLLAMA_MODEL=qwen2.5-coder:1.5b

# OLLAMA_BASE_URL=http://localhost:11434

Use code with caution.

3. Build or Inspect Locally

bash

# Compile TypeScript to dist/

npm run build

# Open the visual MCP Inspector UI in your browser

npm run inspect
Use code with caution.

Connecting to AI Editors

VS Code (GitHub Copilot)

Create or update .vscode/mcp.json in your workspace (or your global VS Code mcp.json):
json
{
"servers": {
"api-tester-mcp": {
"command": "npx",
"args": ["tsx", "/absolute/path/to/api-tester-mcp/src/index.ts"],
"env": {
"GEMINI_API_KEY": "your_gemini_api_key_here"
}
}
}
}
Use code with caution.

Claude Desktop

Add the server to your claude_desktop_config.json:
json
{
"mcpServers": {
"api-tester-mcp": {
"command": "npx",
"args": ["tsx", "/absolute/path/to/api-tester-mcp/src/index.ts"],
"env": {
"GEMINI_API_KEY": "your_gemini_api_key_here"
}
}
}
}
Use code with caution.

Cursor

Go to Settings > Cursor Settings > MCP > Add New MCP Server, choose stdio, and set the command to:
bash
npx tsx /absolute/path/to/api-tester-mcp/src/index.ts
Use code with caution.

Available MCP Tools

Tool Name Description
configure_target
Sets the base URL (default http://localhost:3000) and optional Bearer JWT token for protected routes.
send_request
Executes an HTTP request against your running server. Automatically runs LangChain root-cause diagnosis if the status code is 400 or higher (autoDiagnose: true).
diagnose_error
Standalone tool that analyzes raw error messages, HTTP status codes, and stack traces from logs or terminal output.

Example Prompts in Your AI Editor

• "Set the target API to http://localhost:5000 and test POST /api/auth/register with a sample email and password."
• "Log in using POST /api/auth/login, save the returned JWT token, and verify GET /api/users/profile."
• "My POST /api/orders route is returning a 500 error. Test it and tell me what is broken in my Express controller."

Project Roadmap (Agile Releases)

• [x] v0.1.0 (Sprint 1): Core HTTP runner (send_request) and session/JWT state manager (configure_target).
• [x] v0.2.0 (Sprint 2): LangChain structured error diagnostics (diagnose_error) with automatic 4xx/5xx analysis and multi-LLM provider support.
• [ ] v0.3.0 (Sprint 3): Auto-route discovery for Express router files, NestJS @Controller decorators, and OpenAPI/Swagger specs.
• [ ] v0.4.0 (Sprint 4): Automated edge-case fuzzing and Jest/Supertest regression file generation.

License

MIT
