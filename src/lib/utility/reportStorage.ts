import { browser } from "$app/environment";
import { get } from "svelte/store";
import { rewindReport, year } from "$lib/globals";
import type { RewindReport } from "$lib/types";

const REPORT_STORAGE_KEY = "rewindReport";
const LIGHT_REPORT_STORAGE_KEY = "rewindReportLight";
const REPORT_DOWNLOADED_STORAGE_KEY = "rewindReportDownloaded";

function isValidRewindReport(value: unknown): value is RewindReport {
  if (!value || typeof value !== "object") return false;
  const report = (value as RewindReport).jellyfinRewindReport;
  return (
    !!report &&
    report.year === year &&
    !!report.generalStats &&
    Array.isArray(report.tracks?.duration?.playbackReport) &&
    Array.isArray(report.albums?.duration?.playbackReport) &&
    Array.isArray(report.artists?.duration?.playbackReport) &&
    Array.isArray(report.genres?.duration?.playbackReport)
  );
}

export function saveRewindReport(report: RewindReport): boolean {
  if (!browser) return false;
  try {
    const serialized = JSON.stringify(report);
    console.log(
      `Storing Rewind report in localStorage (${serialized.length} chars)`,
    );
    localStorage.removeItem(LIGHT_REPORT_STORAGE_KEY);
    localStorage.removeItem(REPORT_DOWNLOADED_STORAGE_KEY);
    localStorage.setItem(REPORT_STORAGE_KEY, serialized);
    return true;
  } catch (err) {
    console.warn(`Couldn't save Rewind report to localStorage:`, err);
    return false;
  }
}

export function restoreRewindReport(): RewindReport | undefined {
  if (!browser) return undefined;
  for (const key of [REPORT_STORAGE_KEY, LIGHT_REPORT_STORAGE_KEY]) {
    try {
      const serialized = localStorage.getItem(key);
      if (!serialized) continue;
      const report = JSON.parse(serialized);
      if (isValidRewindReport(report)) {
        console.log(`Restored Rewind report from localStorage (${key})`);
        return report;
      }
      console.warn(`Ignoring invalid or outdated stored report in ${key}`);
    } catch (err) {
      console.warn(
        `Couldn't restore Rewind report from localStorage (${key}):`,
        err,
      );
    }
  }
  return undefined;
}

export function ensureRewindReportLoaded() {
  if (!browser) return;
  if (get(rewindReport)?.jellyfinRewindReport) return;
  const restored = restoreRewindReport();
  if (restored) {
    rewindReport.set(restored);
  }
}

export function deleteRewindReport() {
  if (browser) {
    try {
      localStorage.removeItem(REPORT_STORAGE_KEY);
      localStorage.removeItem(LIGHT_REPORT_STORAGE_KEY);
      localStorage.removeItem(REPORT_DOWNLOADED_STORAGE_KEY);
    } catch (err) {
      console.warn(`Couldn't delete stored Rewind report:`, err);
    }
  }
  rewindReport.set(undefined as unknown as RewindReport);
}

export function isRewindReportDownloaded(): boolean {
  if (!browser) return false;
  try {
    return localStorage.getItem(REPORT_DOWNLOADED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setRewindReportDownloaded(downloaded: boolean) {
  if (!browser) return;
  try {
    localStorage.setItem(
      REPORT_DOWNLOADED_STORAGE_KEY,
      JSON.stringify(downloaded),
    );
  } catch (err) {
    console.warn(`Couldn't store Rewind report download state:`, err);
  }
}
