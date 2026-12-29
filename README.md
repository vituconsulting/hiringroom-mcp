# hiringroom-mcp

Local stdio MCP server that gives Claude Code or Claude Desktop **read-only** access to Patagonia Resources' HiringRoom account.
Design: `docs/specs/2026-09-23-hiringroom-mcp-design.md`.

## Requirements

- Node 22+ (the desktop extension uses the Node bundled with Claude Desktop)
- A read-only HiringRoom service user plus the API `client_id` / `client_secret`

## Setup

```bash
npm ci && npm run build
mkdir -p ~/.config/hiringroom-mcp
cp .env.example ~/.config/hiringroom-mcp/.env   # fill it in
chmod 600 ~/.config/hiringroom-mcp/.env
claude mcp add --scope user hiringroom -- node "$(pwd)/dist/index.js"
```

On Windows (PowerShell):

```powershell
npm ci; npm run build
mkdir -Force $HOME\.config\hiringroom-mcp
copy .env.example $HOME\.config\hiringroom-mcp\.env   # fill it in
claude mcp add --scope user hiringroom -- node "$PWD\dist\index.js"
```

Windows has no POSIX file modes, so the `chmod 600` check is skipped there; the file is protected by the NTFS permissions of your user profile. Keep it under `$HOME` (or point `HIRINGROOM_ENV_FILE` somewhere equally private).

Restart Claude Code and run `/mcp` to check that `hiringroom` is connected.

## Claude plugin (vitu-plugins)

The `hiringroom` plugin in `vituconsulting/vitu-plugins` carries this server as a single file, so nobody has to clone or build it. After a change here, rebuild it into a checkout of that repo and bump the plugin's version:

```bash
npm ci && npm run bundle:plugin -- ../vitu-plugins/plugins/hiringroom
```

It reads the same `~/.config/hiringroom-mcp/.env`. Without credentials the server still starts, and every tool answers what is missing.

## Desktop extension (Claude Desktop, whole organization)

```bash
npm ci && npm run pack:mcpb   # writes build/hiringroom-<version>.mcpb
```

The bundle carries `dist/`, production `node_modules` and `mcpb/manifest.json`, with the version and tool list filled from `package.json` and the compiled tools. It has no secrets; each person enters the four HiringRoom values when enabling it, and Claude Desktop keeps the client secret and password in the OS keychain.

- One person: double-click the `.mcpb`, or Claude Desktop → Settings → Extensions → drag the file in → Install, then fill in the fields.
- Organization (Team/Enterprise Owner): Organization settings → Connectors → Desktop → upload the `.mcpb` and add it to the allowlist; members then install it from Claude Desktop. Turning the allowlist on removes every extension people installed outside it.

## Tools

| Tool | Purpose |
|---|---|
| `buscar_vacantes` | Filter vacancies by status, client/area, creation dates, name text |
| `ver_vacante` | Vacancy detail, pipeline counts by stage, notes, questions, optional stats |
| `buscar_postulantes` | Filter applications by vacancy, name, email, stage, status, dates |
| `ver_postulante` | Full profile, records, attachments (`incluir_sensibles` for DNI/birth date) |
| `leer_cv` | Text of a PDF/DOCX CV |
| `buscar_por_perfil` | Scoped keyword cross-search with ranking and match reasons |
| `reporte_contrataciones` | Hires in a range (≤365 days), by vacancy and month |
| `reporte_movimientos_vacantes` | Vacancy status changes (≤90 days) |
| `postulaciones_por_dia` | Applications per day (≤31 days) + top vacancies |
| `catalogos` | Pipelines/stages, clients, areas, reject reasons, sources |

## Operations

- Secrets: `~/.config/hiringroom-mcp/.env` (override with `HIRINGROOM_ENV_FILE`). Must be mode 600 (not checked on Windows). Credentials are read only from this file, never from the process environment, except in the desktop extension, whose manifest sets `HR_MCP_CREDENTIALS_FROM_ENV=1`; the `HR_MCP_*` limits and path overrides are process env vars (e.g. `claude mcp add -e HR_MCP_CONCURRENCY=3 ...`).
- `leer_cv` returns the full CV text verbatim, which usually contains personal data such as DNI or date of birth; asking for a CV counts as the explicit request for that data.
- Audit log: `~/.local/state/hiringroom-mcp/audit.jsonl` (override with `HR_MCP_AUDIT_DIR`). One line per call; emails and names are hashed.
- Limits: see `src/config.ts` (`HR_MCP_*` env vars).
- `npm test` — unit + tool tests (synthetic data). `npm run smoke` — manual read-only check against the real API; prints counts, timings and key names only.
