import { type Writable } from "svelte/store";
import { InformationSource, type Result } from "$lib/types.ts";

/**
 * Forgotten favorites depend on accurate "last played" timestamps, which only
 * the Playback Reporting plugin provides for the whole year. Only fall back to
 * Jellyfin when the plugin didn't deliver any listens, never to the average.
 */
export function getForgottenFavoritesSource(
  report: { playbackReportAvailable?: boolean } | undefined,
): InformationSource {
  return report?.playbackReportAvailable
    ? InformationSource.PLAYBACK_REPORTING
    : InformationSource.JELLYFIN;
}

export async function getCurrentWritableValue<T>(
  writable: Writable<T>,
): Promise<T | undefined> {
  return await new Promise<T | undefined>((
    resolve,
  ) =>
    writable.subscribe((value: T) => {
      resolve(value);
    })
  );
}

export function stringToUrl(url: string): Result<URL> {
  let success = true;
  let data: URL | null = null;
  try {
    data = new URL(url);
  } catch {
    success = false;
  }

  if (success) {
    return {
      success,
      data: data as URL,
    };
  }
  return {
    success,
    reason: "The Given URL is invalid",
  };
}

const DEFAULT_JELLYFIN_PORT = "8096";
const HAS_PORT_REGEX = /[^/]:\d+/;

/**
 * Builds the server URL variants to probe, mirroring Finamp's fallback order:
 * HTTPS first, then HTTP if no protocol was given, then port 8096 if no
 * port was given.
 */
export function getServerUrlCandidates(rawUrl: string): URL[] {
  const trimmed = rawUrl.trim();
  if (!trimmed) return [];

  const unspecifiedProtocol = !/^https?:\/\//i.test(trimmed);
  const urlString = (unspecifiedProtocol ? `https://${trimmed}` : trimmed)
    .replace(/\/+$/, "");

  const parsed = stringToUrl(urlString);
  if (!parsed.success || !parsed.data) return [];

  const unspecifiedPort = !HAS_PORT_REGEX.test(urlString);
  const candidates: URL[] = [];
  const add = (url: URL) => {
    const href = url.toString();
    if (!candidates.some((candidate) => candidate.toString() === href)) {
      candidates.push(url);
    }
  };

  let current = parsed.data;
  add(current);

  if (unspecifiedProtocol) {
    current = new URL(current.toString());
    current.protocol = "http:";
    add(current);
  }

  if (unspecifiedPort) {
    current = new URL(current.toString());
    current.port = DEFAULT_JELLYFIN_PORT;
    add(current);
  }

  return candidates;
}

export function getConnectionErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const normalized = message.toLowerCase();

  if (
    normalized.includes("timed out") ||
    normalized.includes("timeouterror") ||
    normalized.includes("aborted")
  ) {
    return "Connection timed out. Check the server address and network.";
  }
  if (
    normalized.includes("failed to fetch") ||
    normalized.includes("networkerror") ||
    normalized.includes("load failed")
  ) {
    return "Could not reach the server. Check the address and network.";
  }
  if (
    normalized.includes("authentication failed") ||
    normalized.includes("unauthorized")
  ) {
    return "Incorrect username or password.";
  }
  if (normalized.includes("invalid")) {
    return "Enter a valid server address.";
  }
  if (
    normalized.includes("jellyfin endpoint") ||
    normalized.includes("determine")
  ) {
    return "That address does not look like a Jellyfin server.";
  }
  if (normalized.includes("version")) {
    return "This Jellyfin server version is not supported.";
  }
  if (normalized.includes("startup") || normalized.includes("setup")) {
    return "Complete the Jellyfin setup wizard first.";
  }
  const statusMatch = /instead with (\d{3})/.exec(message);
  if (statusMatch) {
    return `Server responded with HTTP ${statusMatch[1]}.`;
  }
  return "Could not connect to the server.";
}

export function getDayOfYear(date: Date) {
  const firstDay = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - firstDay.getTime(); // ms
  const oneDay = 1000 * 60 * 60 * 24;
  const day = Math.floor(diff / oneDay);
  return day;
}

export function indexOfMax(arr: any[]) {
  return arr.indexOf(Math.max(...arr));
}
export function indexOfMin(arr: any[]) {
  let min = Infinity;
  let index = 0;
  arr.forEach((v, i) => {
    if (v != 0 && v < min) {
      min = v;
      index = i;
    }
  });
  return index;
}

export function showPlaying(itemQuery: any, itemId: any, idRange: number) {
  for (let i = 0; i < idRange; i++) {
    const itemOverlay = document.querySelector(`${itemQuery}-${i}`);
    if (itemOverlay) {
      itemOverlay.innerHTML = ``;
      itemOverlay.classList.add(`hidden`);
    }
  }

  const playingItemOverlay = document.querySelector(`${itemQuery}-${itemId}`);

  // animated bars
  if (playingItemOverlay) {
    playingItemOverlay.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" class="w-8 h-8 icon icon-tabler icon-tabler-antenna-bars-5" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
        <line x1="6" y1="18" x2="6" y2="15">
          <animate attributeName="y2" values="0;16;0" begin="0.0s" dur="0.7s" repeatCount="indefinite" />
        </line>
        <line x1="10" y1="18" x2="10" y2="12">
          <animate attributeName="y2" values="0;16;0" begin="0.2s" dur="0.7s" repeatCount="indefinite" />
        </line>
        <line x1="14" y1="18" x2="14" y2="9">
          <animate attributeName="y2" values="0;16;0" begin="0.3s" dur="0.7s" repeatCount="indefinite" />
        </line>
        <line x1="18" y1="18" x2="18" y2="6">
          <animate attributeName="y2" values="0;16;0" begin="0.4s" dur="0.7s" repeatCount="indefinite" />
        </line>
      </svg>
    `;
    playingItemOverlay.classList.remove(`hidden`);
  }
}
