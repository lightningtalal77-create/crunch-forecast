import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import type { IncomingMessage } from "node:http";
import vercel from "./vercel.json" with { type: "json" };

// `npm run preview` sends the same security headers as production.
const securityHeaders = Object.fromEntries(vercel.headers[0]!.headers.map((h) => [h.key, h.value]));

/**
 * Serves /api/* locally with the same handlers Vercel deploys,
 * so `npm run dev` behaves like production.
 */
function localApi(): Plugin {
  return {
    name: "crunch-local-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();
        const name = req.url.slice(5).split("?")[0];
        if (name !== "extract" && name !== "plan-worries") return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`);
          const body = await readBody(req);
          const request = new Request(`http://localhost${req.url}`, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
          });
          const handler = req.method === "POST" ? mod.POST : undefined;
          const response: Response = handler
            ? await handler(request)
            : new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (err) {
          server.config.logger.error(String(err));
          res.statusCode = 500;
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ error: "Server error" }));
        }
      });
    },
  };
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 400_000) {
        reject(new Error("Body too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

export default defineConfig(({ mode }) => {
  // Server-only: copied to the dev server's environment, never into the browser bundle.
  const env = loadEnv(mode, process.cwd(), "ANTHROPIC_");
  if (env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY ??= env.ANTHROPIC_API_KEY;
  return {
    plugins: [react(), localApi()],
    preview: { headers: securityHeaders },
    test: { environment: "node", include: ["tests/**/*.test.ts"] },
  };
});
