import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server.js";

const mcpHandler = createMcpHandler(() => createServer());

export default {
  async fetch(request: Request, env: unknown, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") {
      return new Response(
        "ÖV Connector — Swiss Public Transport MCP server. Connect via POST /mcp.",
        { headers: { "content-type": "text/plain; charset=utf-8" } },
      );
    }
    return mcpHandler(request, env, ctx);
  },
} satisfies ExportedHandler;
