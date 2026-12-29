// Builds build/hiringroom-<version>.mcpb: dist + production node_modules + manifest.
// The manifest's version and tool list are filled from package.json and the compiled tools,
// so they never drift from the code.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const stage = join(root, "build", "mcpb");
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: "inherit", shell: process.platform === "win32" });

run("npm", ["run", "build"]);
rmSync(join(root, "build"), { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
for (const f of ["package.json", "package-lock.json"]) cpSync(join(root, f), join(stage, f));
cpSync(join(root, "dist"), join(stage, "dist"), { recursive: true });
run("npm", ["ci", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"], stage);

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const { ALL_TOOLS } = await import(pathToFileURL(join(stage, "dist", "tools", "index.js")).href);
const manifest = JSON.parse(readFileSync(join(root, "mcpb", "manifest.json"), "utf8"));
manifest.version = pkg.version;
manifest.tools = ALL_TOOLS.map((t) => ({ name: t.name, description: t.description.split("\n")[0] }));
writeFileSync(join(stage, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);

const out = join(root, "build", `hiringroom-${pkg.version}.mcpb`);
run("npx", ["mcpb", "validate", join(stage, "manifest.json")]);
run("npx", ["mcpb", "pack", stage, out]);
console.log(`\n${out}`);
