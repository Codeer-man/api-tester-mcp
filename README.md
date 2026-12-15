# API Tester MCP

**Test, debug, and diagnose REST APIs directly from your AI coding assistant.**

API Tester MCP is an open-standard [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server built with Node.js, TypeScript, FastMCP, and LangChain.

It allows AI coding assistants such as GitHub Copilot, Claude Desktop, and Cursor to interact with your local REST APIs through natural language.

Instead of switching between your editor, Postman, and terminal logs, you can ask your AI assistant to send HTTP requests, manage JWT authentication, inspect API responses, and diagnose common backend errors.

The project currently focuses on **Express.js and NestJS backends**.

## ✨ Features

- **HTTP Request Runner:** Execute GET, POST, PUT, PATCH, and DELETE requests with JSON bodies, query parameters, and custom headers.
- **Target Configuration:** Set your local API base URL and configure authentication for subsequent requests.
- **JWT Authentication:** Automatically attach Bearer tokens to requests without manually adding authorization headers each time.
- **Automatic Error Diagnosis:** Analyze failed 4xx and 5xx responses using LangChain.
- **Structured AI Diagnostics:** Get organized error analysis containing the likely root cause, affected backend layer, suggested fix, and confidence level.
- **Standalone Error Analysis:** Send raw error responses or stack traces to the AI for independent diagnosis.
- **Local AI Support:** Use Ollama to run diagnostics locally without requiring a cloud AI API key.

## 🛠️ Tech Stack

| Technology | Purpose                                |
| ---------- | -------------------------------------- |
| Node.js    | Runtime                                |
| TypeScript | Programming language                   |
| FastMCP    | MCP server implementation              |
| Zod        | Input validation and structured output |
| LangChain  | AI orchestration and diagnostics       |
| Ollama     | Local LLM inference                    |
| Axios      | HTTP request execution                 |

## 🚀 Getting Started

### Prerequisites

Before starting, make sure you have:

- Node.js installed.
- Git installed.
- AI api key or ollama and there model name
- An MCP-compatible AI client, such as VS Code or Cursor.

### 1. Clone the repository

```bash
git clone https://github.com/Codeer-man/api-tester-mcp.git

cd api-tester-mcp

npm install
```

### 2. Configure AI Provider

API Tester MCP supports multiple LLM providers through LangChain. You can choose your preferred AI model using environment variables without modifying the source code.

Supported providers:

| Provider         |
| ---------------- |
| Google Gemini    |
| Anthropic Claude |
| OpenAI           |
| Ollama           |

The server automatically initializes the selected model based on your environment configuration.

### Configure Your AI Provider

Create a `.env` file in the project root.

**Option 1: Google Gemini**

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

**Option 2: Anthropic Claude**

```env
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=your_anthropic_api_key
ANTHROPIC_MODEL=claude-3-5-haiku-latest
```

**Option 3: OpenAI**

```env
AI_PROVIDER=openai
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4o-mini
```

**Option 4: Local Ollama**

```env
AI_PROVIDER=ollama
OLLAMA_MODEL=qwen2.5-coder:1.5b
OLLAMA_BASE_URL=http://localhost:11434
```

### Automatic Provider Selection

The server uses a centralized `getChatModel()` factory function to initialize the appropriate LangChain chat model.

Provider selection follows this logic:

1. If `AI_PROVIDER` is specified, the corresponding provider is selected.
2. If `AI_PROVIDER` is not specified, the server checks for available API keys in this order: Gemini, Anthropic, then OpenAI.
3. If no cloud provider is configured, it falls back to local Ollama.

**Note:** Cloud providers require their respective API keys. Ollama runs locally and does not require a cloud API key.

Once configured, all AI-powered diagnostics use the selected model through the same LangChain interface.

### 3. Build and run

Build the TypeScript project:

```bash
npm run build
```

Inspect the MCP server:

```bash
npm run inspect
```

The server uses standard input/output (stdio) transport to communicate with MCP clients.

## 🔌 Connecting to AI Editors

### VS Code (GitHub Copilot)

Create or update `.vscode/mcp.json` in your workspace:

```json
{
  "servers": {
    "api-tester-mcp": {
      "type": "stdio",
      "command": "npx",
      "args": ["tsx", "C:/absolute/path/to/api-tester-mcp/src/index.ts"],
      "env": {
        "OLLAMA_MODEL": "llama3.2:3b",
        "OLLAMA_BASE_URL": "http://localhost:11434"
      }
    }
  }
}
```

Replace the example path with the actual absolute path to your project.

Restart or reload the MCP server from VS Code.

### Cursor

1. Open Cursor Settings.
2. Navigate to **MCP**.
3. Add a new MCP server.
4. Configure the server using the following command:

```bash
npx tsx /absolute/path/to/api-tester-mcp/src/index.ts
```

For environment variables, configure the server through its MCP configuration.

### Claude Desktop

Add the following configuration to your Claude Desktop MCP configuration file:

```json
{
  "mcpServers": {
    "api-tester-mcp": {
      "command": "npx",
      "args": ["tsx", "/absolute/path/to/api-tester-mcp/src/index.ts"],
      "env": {
        "AI_PROVIDER": "claude",
        "ANTHROPIC_MODEL": "",
        "ANTHROPIC_API_KEY": ""
      }
    }
  }
}
```

Restart Claude Desktop after saving the configuration.

## 🔧 Available MCP Tools

API Tester MCP currently exposes three tools.

### 1. `configure_target`

Configure the backend API that the assistant should interact with.

**Parameters:**

| Parameter   | Type   | Required | Description                         |
| ----------- | ------ | -------- | ----------------------------------- |
| `baseUrl`   | string | No       | Base URL of your backend API        |
| `authToken` | string | No       | JWT token without the Bearer prefix |

**Example:**

```json
{
  "baseUrl": "http://localhost:3000",
  "authToken": "your-jwt-token"
}
```

The configuration is stored in memory and reused by subsequent requests within the same MCP server process.

### 2. `send_request`

Execute HTTP requests against your configured backend.

**Parameters:**

| Parameter      | Type    | Required | Description                                              |
| -------------- | ------- | -------- | -------------------------------------------------------- |
| `method`       | string  | Yes      | GET, POST, PUT, PATCH, DELETE                            |
| `path`         | string  | Yes      | API endpoint path                                        |
| `body`         | object  | No       | JSON request payload                                     |
| `query`        | object  | No       | URL query parameters                                     |
| `headers`      | object  | No       | Custom request headers                                   |
| `autoDiagnose` | boolean | No       | Automatically diagnose 4xx/5xx responses (default: true) |

**Example:**

```json
{
  "method": "POST",
  "path": "/api/auth/login",
  "body": {
    "email": "test@example.com",
    "password": "password123"
  }
}
```

**Response includes:**

- Request method and URL.
- HTTP status code.
- Response duration in milliseconds.
- API response data.
- AI diagnosis when automatic diagnosis is enabled and the response status is 400 or higher.

### 3. `diagnose_error`

Analyze an API failure or raw backend stack trace without executing another HTTP request.

**Parameters:**

| Parameter        | Type   | Required | Description                      |
| ---------------- | ------ | -------- | -------------------------------- |
| `method`         | string | Yes      | HTTP method                      |
| `path`           | string | Yes      | Failed endpoint                  |
| `statusCode`     | number | Yes      | HTTP status code                 |
| `responseBody`   | string | Yes      | Error response or stack trace    |
| `requestPayload` | string | No       | JSON request payload as a string |

**Example:**

```json
{
  "method": "POST",
  "path": "/api/orders",
  "statusCode": 500,
  "responseBody": "TypeError: Cannot read properties of undefined"
}
```

### Example AI Diagnosis

The AI uses LangChain structured output with Zod to return a consistent diagnosis:

```json
{
  "rootCause": "The controller is accessing a property on an undefined object.",
  "likelyFileOrLayer": "Order Controller",
  "suggestedFix": "Validate the request data before accessing its properties.",
  "confidence": "high"
}
```

The diagnosis is based on the available response, request payload, and error information. It is a suggested analysis, not a guarantee that the identified cause is correct.

## 💬 Example Prompts

Once connected, you can interact with your backend using natural language.

**Configure your backend**

> Set my target API to http://localhost:5000.

**Test an authentication endpoint**

> Test POST /api/auth/register with a sample email and password.

**Test protected routes**

> Log in using POST /api/auth/login, configure the returned JWT token, and test GET /api/users/profile.

**Debug an API failure**

> My POST /api/orders endpoint is returning a 500 error. Test it and help me identify the likely issue.

**Analyze an existing stack trace**

> Analyze this stack trace and suggest where the problem might be in my Express application.

## 🗺️ Project Roadmap

The project is being developed incrementally through agile sprints.

- [x] **v0.1.0 – Sprint 1: Core API Testing**
  - HTTP request execution.
  - Support for GET, POST, PUT, PATCH, and DELETE.
  - Target base URL configuration.
  - JWT authentication state management.

- [ ] **v0.2.0 – Sprint 2: AI-Powered Error Diagnostics** _(In Progress)_
  - LangChain integration.
  - Structured error diagnosis using Zod.
  - Automatic diagnosis of 4xx/5xx responses.
  - Multi-LLM provider support (Gemini, Claude, OpenAI, and Ollama).

- [ ] **v0.3.0 – Sprint 3: Automatic Route Discovery**
  - Express router discovery.
  - NestJS controller and decorator discovery.
  - OpenAPI/Swagger specification support.

- [ ] **v0.4.0 – Sprint 4: Automated Testing**
  - Edge-case and input fuzzing.
  - Automated test-case generation.
  - Jest/Supertest regression test generation.

## ⚠️ Current Limitations

- The project is still under active development.
- AI-powered diagnostics currently use Ollama.
- Target URL and authentication state are stored in memory.
- Route discovery and automated test generation are planned features, not currently implemented.
- AI-generated diagnoses should be reviewed before applying suggested fixes.

## 🤝 Contributing

Contributions, suggestions, and bug reports are welcome!

If you find an issue or have an idea for improving API Tester MCP:

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Submit a pull request.

For bugs and feature requests, please open an issue on GitHub.

## 📄 License

This project is currently distributed under the ISC license.

---

**Built with Node.js, TypeScript, FastMCP, and LangChain.**

[GitHub Repository](https://github.com/Codeer-man/api-tester-mcp)
