/**
 * Instance configuration.
 *
 * Every value is resolved in this order, the first valid one wins:
 *  1. runtime: `window.__JELLYFIN_REWIND_CONFIG__`, set by `config.js` (see
 *     `static/config.js`). The Docker image regenerates that file on container
 *     start from the `TARGET_YEAR`, `DEFAULT_SERVER_URL` and `LOCK_SERVER_URL`
 *     environment variables, so no rebuild is needed.
 *  2. build time: `VITE_TARGET_YEAR`, `VITE_DEFAULT_SERVER_URL` and
 *     `VITE_LOCK_SERVER_URL` (Docker build args or `.env`).
 *  3. the fallbacks below.
 */

import { normalizeServerUrl } from "./utility/other";

export type RuntimeConfig = {
  targetYear?: number | string;
  defaultServerUrl?: string;
  lockServerUrl?: boolean | string;
};

declare global {
  interface Window {
    __JELLYFIN_REWIND_CONFIG__?: RuntimeConfig;
  }
}

const FALLBACK_TARGET_YEAR = 2025;

const runtime: RuntimeConfig =
  (typeof window !== "undefined" && window.__JELLYFIN_REWIND_CONFIG__) || {};

const buildTime: RuntimeConfig = {
  targetYear: import.meta.env.VITE_TARGET_YEAR,
  defaultServerUrl: import.meta.env.VITE_DEFAULT_SERVER_URL,
  lockServerUrl: import.meta.env.VITE_LOCK_SERVER_URL,
};

function isSet(value: unknown) {
  return value !== undefined && value !== null && value !== "";
}

function warnInvalid(key: keyof RuntimeConfig, source: string, value: unknown) {
  console.warn(`[config] ignoring invalid ${key} from ${source}:`, value);
}

function resolve<K extends keyof RuntimeConfig, T>(
  key: K,
  parse: (value: NonNullable<RuntimeConfig[K]>) => T | undefined,
): T | undefined {
  const sources: [string, RuntimeConfig][] = [
    ["config.js", runtime],
    ["build time", buildTime],
  ];
  for (const [source, values] of sources) {
    const value = values[key];
    if (!isSet(value)) continue;
    const parsed = parse(value!);
    if (parsed !== undefined) return parsed;
    warnInvalid(key, source, value);
  }
  return undefined;
}

function parseYear(value: number | string) {
  const year = Number(value);
  return Number.isInteger(year) && year >= 2000 && year <= 9999
    ? year
    : undefined;
}

function parseServerUrl(value: string) {
  try {
    return normalizeServerUrl(new URL(String(value).trim()));
  } catch {
    return undefined;
  }
}

function parseBoolean(value: boolean | string) {
  if (typeof value === "boolean") return value;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off"].includes(normalized)) return false;
  return undefined;
}

/** The year the Rewind report is generated for. */
export const targetYear: number = resolve("targetYear", parseYear) ??
  FALLBACK_TARGET_YEAR;

/** Jellyfin server URL pre-filled on the login page (normalized), if any. */
export const defaultServerUrl: string | undefined = resolve(
  "defaultServerUrl",
  parseServerUrl,
);

/**
 * Whether users are restricted to `defaultServerUrl`.
 * This is a convenience for single-server instances, not a security boundary:
 * everything runs in the browser, access control is up to the Jellyfin server.
 */
export const serverUrlLocked: boolean = (() => {
  const locked = resolve("lockServerUrl", parseBoolean) ?? false;
  if (locked && !defaultServerUrl) {
    console.warn(
      `[config] lockServerUrl is enabled but no valid defaultServerUrl is set, ignoring the lock`,
    );
    return false;
  }
  return locked;
})();
