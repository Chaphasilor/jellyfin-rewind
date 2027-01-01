import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import {
  buildCatalog,
  buildListens,
  type Catalog,
  type CatalogExpectations,
  deriveExpectations,
  type SeededListen,
} from "./catalog.ts";
import { createCoverPng, findFfmpeg, writeMediaLibrary } from "./media.ts";

const execFileAsync = promisify(execFile);

// Jellyfin's `latest` tag tracks the latest stable release (`unstable` is nightly).
const DEFAULT_JELLYFIN_IMAGE = "jellyfin/jellyfin:latest";
const JellyfinImage = process.env.E2E_JELLYFIN_IMAGE ?? DEFAULT_JELLYFIN_IMAGE;

const ADMIN_NAME = "admin";
const ADMIN_PASSWORD = "admin-password";
const ALICE_NAME = "alice";
const ALICE_PASSWORD = "alice-password";

const PLAYBACK_REPORTING_PLUGIN_ID = "5c53438191a343cb907a35aa02eb9d2c";
const LISTEN_BATCH_SIZE = 250;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type JellyfinApiResponse = {
  status: number;
  text: string;
};

export class JellyfinClient {
  readonly baseUrl: string;
  readonly clientName: string;
  readonly deviceName: string;
  readonly deviceId: string;

  constructor(
    baseUrl: string,
    clientName = "Jellyfin Rewind E2E",
    deviceName = "Playwright",
    deviceId = "jellyfin-rewind-e2e",
  ) {
    this.baseUrl = baseUrl;
    this.clientName = clientName;
    this.deviceName = deviceName;
    this.deviceId = deviceId;
  }

  authHeader(token?: string) {
    return `MediaBrowser Client="${this.clientName}", Device="${this.deviceName}", DeviceId="${this.deviceId}", Version="0.2026.0"${
      token ? `, Token="${token}"` : ""
    }`;
  }

  async request(
    method: string,
    path: string,
    options: { token?: string; body?: unknown } = {},
  ): Promise<JellyfinApiResponse> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: this.authHeader(options.token),
    };
    let body: string | undefined;
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.body);
    }
    const response = await fetch(this.baseUrl + path, {
      method,
      headers,
      body,
    });
    return { status: response.status, text: await response.text() };
  }

  async expect(
    method: string,
    path: string,
    expectedStatuses: number[],
    options: { token?: string; body?: unknown } = {},
  ): Promise<JellyfinApiResponse> {
    const response = await this.request(method, path, options);
    if (!expectedStatuses.includes(response.status)) {
      throw new Error(
        `${method} ${path} returned ${response.status} (expected ${
          expectedStatuses.join("/")
        }): ${response.text.slice(0, 500)}`,
      );
    }
    return response;
  }

  async json<T>(
    method: string,
    path: string,
    expectedStatuses: number[],
    options: { token?: string; body?: unknown } = {},
  ): Promise<T> {
    const response = await this.expect(
      method,
      path,
      expectedStatuses,
      options,
    );
    return JSON.parse(response.text || "null") as T;
  }

  async queryPlaybackReporting<T = unknown>(
    sql: string,
    token: string,
  ): Promise<{ colums: string[]; results: string[][]; message: string }> {
    return await this.json(
      "POST",
      `/user_usage_stats/submit_custom_query?stamp=${Date.now()}`,
      [200],
      { token, body: { CustomQueryString: sql } },
    ) as { colums: string[]; results: string[][]; message: string } & T;
  }
}

export type JellyfinAccount = {
  id: string;
  name: string;
  password: string;
  token: string;
};

export type RealJellyfinServer = {
  url: string;
  containerName: string;
  workDir: string;
  admin: JellyfinAccount;
  alice: JellyfinAccount;
  catalog: Catalog;
  expectations: CatalogExpectations;
  listens: SeededListen[];
  /** Catalog track id -> real Jellyfin item id. */
  trackItemIds: Map<string, string>;
  api: JellyfinClient;
  registerFinampDevice(): Promise<void>;
  stop(): Promise<void>;
};

async function runDocker(args: string[]): Promise<string> {
  const { stdout } = await execFileAsync("docker", args);
  return stdout;
}

async function getFreePort(): Promise<number> {
  return await new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address && typeof address === "object") {
        const { port } = address;
        server.close(() => resolve(port));
      } else {
        reject(new Error("Could not allocate a local port"));
      }
    });
  });
}

async function waitForPublicInfo(url: string, timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${url}/System/Info/Public`);
      if (response.ok) {
        const info = await response.json() as {
          StartupWizardCompleted?: unknown;
        };
        // Newer Jellyfin versions briefly serve partial responses during boot.
        if (typeof info.StartupWizardCompleted === "boolean") return;
      }
    } catch {
      // server not listening yet
    }
    await sleep(1000);
  }
  throw new Error(`Jellyfin did not become ready at ${url}`);
}

async function authenticate(
  api: JellyfinClient,
  username: string,
  password: string,
): Promise<{ id: string; token: string }> {
  const result = await api.json<
    { AccessToken: string; User: { Id: string } }
  >("POST", "/Users/AuthenticateByName", [200], {
    body: { Username: username, Pw: password },
  });
  return { id: result.User.Id, token: result.AccessToken };
}

async function waitForLibraryReady(
  api: JellyfinClient,
  token: string,
  userId: string,
  catalog: Catalog,
  timeoutMs: number,
) {
  const expectedAlbumTitles = new Set(
    catalog.albums.map((album) => album.title),
  );
  const deadline = Date.now() + timeoutMs;
  let summary = "";
  while (Date.now() < deadline) {
    const tracks = await api.json<{
      Items: { GenreItems?: unknown[]; ArtistItems?: unknown[] }[];
      TotalRecordCount: number;
    }>(
      "GET",
      `/Users/${userId}/Items?Recursive=true&IncludeItemTypes=Audio&EnableTotalRecordCount=true&Limit=${
        catalog.tracks.length + 100
      }&Fields=Genres`,
      [200],
      { token },
    );
    const albums = await api.json<{
      Items: { Name?: string; ImageTags?: Record<string, string> }[];
    }>(
      "GET",
      `/Users/${userId}/Items?Recursive=true&IncludeItemTypes=MusicAlbum&EnableTotalRecordCount=false&Limit=${
        catalog.albums.length + 100
      }&Fields=Genres`,
      [200],
      { token },
    );

    const taggedTracks = tracks.Items.filter((item) =>
      (item.GenreItems?.length ?? 0) > 0 && (item.ArtistItems?.length ?? 0) > 0
    ).length;
    const albumTitles = new Set(albums.Items.map((album) =>
      album.Name
    ));
    const taggedAlbums = albums.Items.filter((album) =>
      album.Name !== undefined && expectedAlbumTitles.has(album.Name)
    ).length;
    const covers = albums.Items.filter((album) =>
      !!album.ImageTags?.Primary
    ).length;
    summary =
      `tracks=${tracks.TotalRecordCount}/${catalog.tracks.length} taggedTracks=${taggedTracks} albums=${albums.Items.length}/${catalog.albums.length} taggedAlbums=${taggedAlbums} covers=${covers}`;

    if (
      tracks.TotalRecordCount === catalog.tracks.length &&
      taggedTracks === catalog.tracks.length &&
      taggedAlbums === catalog.albums.length &&
      covers === catalog.albums.length
    ) {
      return;
    }
    await sleep(2000);
  }
  throw new Error(`Library did not finish scanning in time (${summary})`);
}

function escapeSql(value: string) {
  return value.replaceAll("'", "''");
}

function listensToInsertSql(
  listens: SeededListen[],
  userId: string,
  tracks: {
    id: string;
    itemId: string;
    artist: string;
    title: string;
  }[],
): string {
  const tracksById = new Map(tracks.map((track) => [track.id, track]));
  const values = listens.map((listen) => {
    const track = tracksById.get(listen.trackId)!;
    const itemName = escapeSql(`${track.artist} - ${track.title}`);
    return `('${listen.date}.0000000', '${userId}', '${track.itemId}', 'Audio', '${itemName}', '${listen.playbackMethod}', '${
      escapeSql(listen.clientName)
    }', '${escapeSql(listen.deviceName)}', ${listen.playDuration})`;
  });
  return `INSERT INTO PlaybackActivity (DateCreated, UserId, ItemId, ItemType, ItemName, PlaybackMethod, ClientName, DeviceName, PlayDuration) VALUES ${
    values.join(", ")
  }`;
}

export async function startRealJellyfin(): Promise<RealJellyfinServer> {
  const startedAt = Date.now();
  const step = (name: string) => {
    console.info(
      `[real-jellyfin] ${name} (+${
        ((Date.now() - startedAt) / 1000).toFixed(1)
      }s)`,
    );
  };

  // Fail early with a helpful message when docker is not usable.
  try {
    await runDocker(["info"]);
  } catch (error) {
    throw new Error(`Docker is not available: ${error}`);
  }
  const ffmpeg = await findFfmpeg();
  step("docker and ffmpeg available");

  if (JellyfinImage === DEFAULT_JELLYFIN_IMAGE) {
    // Refresh `latest` so we don't test against a stale local image.
    for (let attempt = 1;; attempt++) {
      try {
        await runDocker(["pull", JellyfinImage]);
        break;
      } catch (error) {
        if (attempt >= 3) throw error;
        await sleep(2000);
      }
    }
    step("jellyfin image pulled");
  }

  const containerName = `jellyfin-rewind-e2e-${process.pid}-${
    Math.random().toString(36).slice(2, 8)
  }`;
  const workDir = mkdtempSync(join(tmpdir(), "jellyfin-rewind-e2e-"));
  const configDir = join(workDir, "config");
  const cacheDir = join(workDir, "cache");
  const mediaDir = join(workDir, "media");
  mkdirSync(configDir, { recursive: true });
  mkdirSync(cacheDir, { recursive: true });
  mkdirSync(mediaDir, { recursive: true });

  const port = await getFreePort();
  const url = `http://127.0.0.1:${port}`;

  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    try {
      await runDocker(["rm", "-f", containerName]);
    } catch {
      // container may already be gone
    }
    rmSync(workDir, { recursive: true, force: true });
  };

  try {
    await runDocker([
      "run",
      "-d",
      "--name",
      containerName,
      "-p",
      `127.0.0.1:${port}:8096`,
      "-v",
      `${configDir}:/config`,
      "-v",
      `${cacheDir}:/cache`,
      "-v",
      `${mediaDir}:/media`,
      JellyfinImage,
    ]);

    await waitForPublicInfo(url, 120_000);
    step("container ready");

    const api = new JellyfinClient(url);

    // First-run wizard
    await api.expect("POST", "/Startup/Configuration", [204], {
      body: {
        UICulture: "en-US",
        MetadataCountryCode: "US",
        PreferredMetadataLanguage: "en",
      },
    });
    // Initializes the default user before it can be updated.
    await api.expect("GET", "/Startup/User", [200]);
    await api.expect("POST", "/Startup/User", [204], {
      body: { Name: ADMIN_NAME, Password: ADMIN_PASSWORD },
    });
    await api.expect("POST", "/Startup/Complete", [204]);

    const adminAuth = await authenticate(api, ADMIN_NAME, ADMIN_PASSWORD);
    const admin: JellyfinAccount = {
      id: adminAuth.id,
      name: ADMIN_NAME,
      password: ADMIN_PASSWORD,
      token: adminAuth.token,
    };

    await api.expect("POST", "/Users/New", [200], {
      token: admin.token,
      body: { Name: ALICE_NAME, Password: ALICE_PASSWORD },
    });
    const aliceAuth = await authenticate(api, ALICE_NAME, ALICE_PASSWORD);
    const alice: JellyfinAccount = {
      id: aliceAuth.id,
      name: ALICE_NAME,
      password: ALICE_PASSWORD,
      token: aliceAuth.token,
    };

    // Give the main account a profile picture, but leave the admin account
    // without one so both avatar states are covered.
    const avatarResponse = await fetch(
      `${url}/Users/${alice.id}/Images/Primary`,
      {
        method: "POST",
        headers: {
          Authorization: api.authHeader(admin.token),
          "Content-Type": "image/png",
        },
        body: createCoverPng(2, 128).toString("base64"),
      },
    );
    if (!avatarResponse.ok) {
      throw new Error(
        `Uploading alice's profile image failed (${avatarResponse.status}): ${await avatarResponse
          .text()}`,
      );
    }

    // Generate the catalog and the media files before creating the library,
    // so the initial scan picks everything up.
    step("users created");
    const catalog = buildCatalog();
    const listens = buildListens(catalog.tracks);
    await writeMediaLibrary(catalog, workDir, ffmpeg);
    step("media generated");

    await api.expect(
      "POST",
      `/Library/VirtualFolders?name=Music&collectionType=music&paths=${
        encodeURIComponent("/media")
      }&refreshLibrary=true`,
      [204],
      {
        token: admin.token,
        body: {
          LibraryOptions: {
            Enabled: true,
            EnableRealtimeMonitor: false,
            EnableInternetProviders: false,
            SaveLocalMetadata: false,
            PathInfos: [{ Path: "/media" }],
            // Only use embedded tags and local files, no remote lookups.
            TypeOptions: ["Audio", "MusicAlbum", "MusicArtist"].map((type) => ({
              Type: type,
              MetadataFetchers: [],
              MetadataFetcherOrder: [],
              ImageFetchers: [],
              ImageFetcherOrder: [],
              ImageOptions: [],
            })),
          },
        },
      },
    );

    step("library folder created");
    await waitForLibraryReady(api, admin.token, admin.id, catalog, 300_000);
    step("library scanned");

    const items = await api.json<
      { Items: { Id: string; Path?: string; Name?: string }[] }
    >(
      "GET",
      `/Users/${admin.id}/Items?Recursive=true&IncludeItemTypes=Audio&Limit=${
        catalog.tracks.length + 100
      }&Fields=Path`,
      [200],
      { token: admin.token },
    );
    const itemByRelativePath = new Map<string, string>();
    for (const item of items.Items) {
      if (!item.Path) continue;
      const normalized = item.Path.replaceAll("\\", "/");
      const marker = "/media/";
      const index = normalized.indexOf(marker);
      itemByRelativePath.set(
        index >= 0 ? normalized.slice(index + marker.length) : normalized,
        item.Id,
      );
    }
    const trackItemIds = new Map<string, string>();
    for (const track of catalog.tracks) {
      const itemId = itemByRelativePath.get(track.relativePath);
      if (!itemId) {
        throw new Error(
          `Could not match scanned item for ${track.relativePath}`,
        );
      }
      trackItemIds.set(track.id, itemId);
    }

    // Install the Playback Reporting plugin and restart so it becomes active.
    await api.expect(
      "POST",
      `/Packages/Installed/Playback%20Reporting?AssemblyGuid=${PLAYBACK_REPORTING_PLUGIN_ID}`,
      [204],
      { token: admin.token },
    );
    await runDocker(["restart", containerName]);
    await waitForPublicInfo(url, 120_000);
    const pluginDeadline = Date.now() + 120_000;
    let pluginActive = false;
    while (Date.now() < pluginDeadline) {
      const plugins = await api.json<{ Name: string; Status: string }[]>(
        "GET",
        "/Plugins",
        [200],
        { token: admin.token },
      );
      const plugin = plugins.find((entry) =>
        entry.Name === "Playback Reporting"
      );
      if (plugin?.Status === "Active") {
        pluginActive = true;
        break;
      }
      await sleep(2000);
    }
    if (!pluginActive) {
      throw new Error("Playback Reporting plugin did not become active");
    }
    step("playback reporting plugin active");

    // Keep playback history forever so the app doesn't report a retention issue.
    const settings = await api.json<Record<string, unknown>>(
      "GET",
      "/System/Configuration/playback_reporting",
      [200],
      { token: admin.token },
    );
    await api.expect(
      "POST",
      "/System/Configuration/playback_reporting",
      [204],
      {
        token: admin.token,
        body: { ...settings, MaxDataAge: -1 },
      },
    );

    // Seed listens for both accounts (the recorded user is the target user).
    const listenTracks = catalog.tracks.map((track) => ({
      id: track.id,
      itemId: trackItemIds.get(track.id)!,
      artist: track.artist,
      title: track.title,
    }));
    for (const account of [admin, alice]) {
      for (
        let offset = 0;
        offset < listens.length;
        offset += LISTEN_BATCH_SIZE
      ) {
        const batch = listens.slice(offset, offset + LISTEN_BATCH_SIZE);
        const result = await api.queryPlaybackReporting(
          listensToInsertSql(batch, account.id, listenTracks),
          admin.token,
        );
        if (!result.message.toLowerCase().includes("query executed")) {
          throw new Error(
            `Inserting listens failed: ${result.message.slice(0, 300)}`,
          );
        }
      }
      const countResult = await api.queryPlaybackReporting(
        `SELECT COUNT(*) FROM PlaybackActivity WHERE UserId = '${account.id}'`,
        admin.token,
      );
      const inserted = Number(countResult.results[0][0]);
      if (inserted !== listens.length) {
        throw new Error(
          `Expected ${listens.length} listens for ${account.name}, found ${inserted}`,
        );
      }
    }

    step("listens seeded");

    const registerFinampDevice = async () => {
      const finamp = new JellyfinClient(
        url,
        "Finamp",
        "Test Phone",
        "finamp-e2e-device",
      );
      await finamp.expect("POST", "/Users/AuthenticateByName", [200], {
        body: { Username: ALICE_NAME, Pw: ALICE_PASSWORD },
      });
    };

    return {
      url,
      containerName,
      workDir,
      admin,
      alice,
      catalog,
      expectations: deriveExpectations(catalog, listens),
      listens,
      trackItemIds,
      api,
      registerFinampDevice,
      stop,
    };
  } catch (error) {
    await stop();
    throw error;
  }
}
