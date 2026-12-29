import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ConfigError, DEFAULT_LIMITS, loadConfig, parseEnvFile } from "../src/config.js";

const GOOD = "HR_CLIENT_ID=cid\nHR_CLIENT_SECRET=s3cr3t\nHR_USERNAME=api@x.com\nHR_PASSWORD='p4ss word'\n";

function envFile(content: string, mode = 0o600): string {
  const dir = mkdtempSync(join(tmpdir(), "hrcfg-"));
  const file = join(dir, ".env");
  writeFileSync(file, content);
  chmodSync(file, mode);
  return file;
}

describe("parseEnvFile", () => {
  it("parses keys, strips quotes, skips comments and blanks", () => {
    expect(parseEnvFile("# c\n\nA=1\nB=\"two\"\nC='three'\n D = x \n")).toEqual({ A: "1", B: "two", C: "three", D: "x" });
  });
});

describe("loadConfig", () => {
  it("loads credentials and default limits", () => {
    const cfg = loadConfig({ HIRINGROOM_ENV_FILE: envFile(GOOD), HR_MCP_AUDIT_DIR: "/tmp/a" });
    expect(cfg.hr).toEqual({ clientId: "cid", clientSecret: "s3cr3t", username: "api@x.com", password: "p4ss word" });
    expect(cfg.limits).toEqual(DEFAULT_LIMITS);
    expect(cfg.auditDir).toBe("/tmp/a");
  });

  it("fails when the file is missing", () => {
    expect(() => loadConfig({ HIRINGROOM_ENV_FILE: "/nope/.env" })).toThrow(/no se encontró/);
  });

  it("fails when the file is readable by others", () => {
    expect(() => loadConfig({ HIRINGROOM_ENV_FILE: envFile(GOOD, 0o644) })).toThrow(/600/);
  });

  it("skips the permission check on Windows, where POSIX modes don't exist", () => {
    const cfg = loadConfig({ HIRINGROOM_ENV_FILE: envFile(GOOD, 0o644) }, "win32");
    expect(cfg.hr.clientId).toBe("cid");
  });

  it("names missing keys without leaking values", () => {
    const file = envFile("HR_CLIENT_ID=cid\nHR_CLIENT_SECRET=s3cr3t\n");
    let err: unknown;
    try {
      loadConfig({ HIRINGROOM_ENV_FILE: file });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(ConfigError);
    expect((err as Error).message).toContain("HR_USERNAME");
    expect((err as Error).message).toContain("HR_PASSWORD");
    expect((err as Error).message).not.toContain("s3cr3t");
  });

  it("overrides limits from env and rejects bad values", () => {
    const file = envFile(GOOD);
    expect(loadConfig({ HIRINGROOM_ENV_FILE: file, HR_MCP_CONCURRENCY: "2" }).limits.concurrency).toBe(2);
    expect(() => loadConfig({ HIRINGROOM_ENV_FILE: file, HR_MCP_CONCURRENCY: "x" })).toThrow(/HR_MCP_CONCURRENCY/);
  });

  it("rejects non-integer values for count limits, naming the env var", () => {
    const file = envFile(GOOD);
    for (const [envVar, value] of [
      ["HR_MCP_CONCURRENCY", "2.5"],
      ["HR_MCP_PERFIL_MAX_SCAN", "10.1"],
      ["HR_MCP_PERFIL_CV_TOP", "3.5"],
      ["HR_MCP_CV_MAX_BYTES", "1000.5"],
      ["HR_MCP_CV_DEFAULT_CHARS", "100.9"],
      ["HR_MCP_CV_MAX_CHARS", "200.2"],
      ["HR_MCP_RESPONSE_MAX_BYTES", "5000.5"],
    ]) {
      expect(() => loadConfig({ HIRINGROOM_ENV_FILE: file, [envVar]: value })).toThrow(new RegExp(envVar));
    }
  });
});

describe("loadConfig with credentials from the environment (desktop extension)", () => {
  const CREDS = { HR_CLIENT_ID: "cid", HR_CLIENT_SECRET: "s3cr3t", HR_USERNAME: "api@x.com", HR_PASSWORD: "p4ss" };

  it("reads credentials from env when HR_MCP_CREDENTIALS_FROM_ENV=1, with no secrets file", () => {
    const cfg = loadConfig({ ...CREDS, HR_MCP_CREDENTIALS_FROM_ENV: "1", HIRINGROOM_ENV_FILE: "/nope/.env" });
    expect(cfg.hr).toEqual({ clientId: "cid", clientSecret: "s3cr3t", username: "api@x.com", password: "p4ss" });
  });

  it("ignores credentials in env unless the flag is set", () => {
    expect(() => loadConfig({ ...CREDS, HIRINGROOM_ENV_FILE: "/nope/.env" })).toThrow(/no se encontró/);
  });

  it("names missing or unsubstituted keys without leaking values", () => {
    let err: unknown;
    try {
      loadConfig({
        HR_MCP_CREDENTIALS_FROM_ENV: "1",
        HR_CLIENT_ID: "cid",
        HR_CLIENT_SECRET: "s3cr3t",
        HR_USERNAME: "${user_config.username}",
      });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(ConfigError);
    expect((err as Error).message).toContain("HR_USERNAME");
    expect((err as Error).message).toContain("HR_PASSWORD");
    expect((err as Error).message).not.toContain("HR_CLIENT_ID");
    expect((err as Error).message).not.toContain("s3cr3t");
  });
});
