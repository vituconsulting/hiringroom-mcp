// Writes the server as one self-contained file into a plugin folder: <plugin dir>/server/hiringroom-mcp.mjs.
// Usage: node scripts/bundle-plugin.mjs <plugin dir>
// Not minified, so a change can be read in the plugin repo's diff. Licence comments stay at the end.
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const plugin = process.argv[2] && resolve(process.argv[2]);
if (!plugin || !existsSync(join(plugin, ".claude-plugin", "plugin.json"))) {
  console.error("usage: node scripts/bundle-plugin.mjs <plugin dir> (a folder with .claude-plugin/plugin.json)");
  process.exit(1);
}
const outfile = join(plugin, "server", "hiringroom-mcp.mjs");
await build({
  absWorkingDir: root,
  entryPoints: ["src/index.ts"],
  outfile,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  legalComments: "eof",
  // CommonJS dependencies (mammoth) call require(), which an ES module does not have.
  banner: { js: 'import { createRequire as __createRequire } from "node:module";\nconst require = __createRequire(import.meta.url);' },
});
console.log(`${outfile} (${(statSync(outfile).size / 1024).toFixed(0)} KB)`);
