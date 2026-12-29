#!/usr/bin/env node
import "./stdout-guard.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createFileAudit } from "./audit.js";
import { ConfigError, auditDir, loadConfig } from "./config.js";
import { lazyContext } from "./lazy-context.js";
import { logError } from "./log.js";
import { createServer } from "./server.js";

async function main(): Promise<void> {
  // Missing or bad credentials surface as a tool error the person can read, not as a crash.
  try {
    loadConfig();
  } catch (err) {
    if (!(err instanceof ConfigError)) throw err;
    logError(err.message);
  }
  const server = createServer(lazyContext(() => loadConfig()), createFileAudit(auditDir()));
  await server.connect(new StdioServerTransport());
}

main().catch((err) => {
  logError("fallo al iniciar", { error: String(err) });
  process.exit(1);
});
