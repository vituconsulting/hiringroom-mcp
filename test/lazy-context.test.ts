import { describe, expect, it } from "vitest";
import { ConfigError, DEFAULT_LIMITS, type Config, parseEnvFile } from "../src/config.js";
import { lazyContext } from "../src/lazy-context.js";
import { errorMessage } from "../src/tools/define.js";

const config: Config = { hr: { clientId: "c", clientSecret: "s", username: "u", password: "p" }, limits: DEFAULT_LIMITS, auditDir: "/tmp/x" };

describe("lazyContext", () => {
  it("fails on each use while the credentials are missing, then loads them once", () => {
    let filled = false;
    let loads = 0;
    const ctx = lazyContext(() => {
      loads++;
      if (!filled) throw new ConfigError("no se encontró el archivo de secretos: /home/a/.env");
      return config;
    });
    expect(() => ctx.limits).toThrow(ConfigError);
    expect(() => ctx.hr).toThrow(ConfigError);
    filled = true;
    expect(ctx.limits).toBe(DEFAULT_LIMITS);
    expect(ctx.hr).toBe(ctx.hr);
    expect(ctx.cache).toBe(ctx.cache);
    expect(loads).toBe(3);
  });

  it("tells the person what is missing", () => {
    expect(errorMessage(new ConfigError("faltan claves en /home/a/.env: HR_PASSWORD"))).toBe(
      "HiringRoom no está configurado en esta computadora: faltan claves en /home/a/.env: HR_PASSWORD",
    );
  });
});

describe("parseEnvFile on Windows", () => {
  it("ignores a BOM and CRLF line ends", () => {
    expect(parseEnvFile("\uFEFFHR_CLIENT_ID=abc\r\nHR_USERNAME=x\r\n")).toEqual({ HR_CLIENT_ID: "abc", HR_USERNAME: "x" });
  });
});
