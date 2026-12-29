import type { Config } from "./config.js";
import { TtlCache } from "./hr/catalog.js";
import { HrClient } from "./hr/client.js";
import type { ToolContext } from "./tools/context.js";

/**
 * Loads the configuration on the first tool call, and again on every call until it loads. A server without
 * credentials then starts and each tool answers what is missing, instead of dying with a message that only
 * the host's log keeps; once the person fills them in, the next call works without a restart.
 */
export function lazyContext(load: () => Config): ToolContext {
  let ready: ToolContext | undefined;
  const get = (): ToolContext => {
    if (ready) return ready;
    const { hr, limits } = load();
    ready = {
      hr: new HrClient({ credentials: hr, concurrency: limits.concurrency, timeoutMs: limits.requestTimeoutMs }),
      cache: new TtlCache(limits.cacheTtlMs),
      limits,
      now: () => new Date(),
    };
    return ready;
  };
  return {
    get hr() {
      return get().hr;
    },
    get cache() {
      return get().cache;
    },
    get limits() {
      return get().limits;
    },
    now: () => new Date(),
  };
}
