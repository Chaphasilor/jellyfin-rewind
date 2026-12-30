import type { Route } from "@playwright/test";
import {
  ADMIN_CREDENTIALS,
  ADMIN_TOKEN,
  adminUser,
  createLibrary,
  createListens,
  defaultServerInfo,
  type FakeListen,
  finampDevice,
  listenColumns,
  playbackReportingPlugin,
  regularUser,
  USER_CREDENTIALS,
  USER_TOKEN,
} from "./data";

export type PlaybackReportingState = {
  installed: boolean;
  status: "Active" | "Disabled" | "Restart";
  version: string;
  maxDataAge: number;
  ignoredUserIds: string[];
};

export type MockJellyfinOptions = {
  serverInfo?: Record<string, unknown>;
  playbackReporting?: Partial<PlaybackReportingState>;
  devices?: Record<string, unknown>[];
  listens?: FakeListen[];
  libraries?: Record<string, unknown>[];
  library?: Partial<ReturnType<typeof createLibrary>>;
  quickConnectEnabled?: boolean;
};

export type MockQuickConnectRequest = {
  secret: string;
  code: string;
  authenticated: boolean;
  userId?: string;
};

export type RecordedRequest = {
  method: string;
  path: string;
  query: string;
  body?: string;
};

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "Authorization, Content-Type",
};

// A tiny silent WAV so <audio> elements load without media errors.
const SILENT_WAV_BASE64 =
  "UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

function json(route: Route, data: unknown, status = 200) {
  return route.fulfill({
    status,
    headers: CORS_HEADERS,
    contentType: "application/json",
    body: JSON.stringify(data),
  });
}

function noContent(route: Route) {
  return route.fulfill({ status: 204, headers: CORS_HEADERS });
}

function sliceItems(items: Record<string, unknown>[], url: URL) {
  const startIndex = Number(url.searchParams.get("startIndex") ?? 0);
  const limit = Number(url.searchParams.get("limit") ?? 0);
  if (limit > 0) return items.slice(startIndex, startIndex + limit);
  return items.slice(startIndex);
}

/**
 * In-memory stand-in for a Jellyfin server, answering the endpoints that
 * Jellyfin Rewind talks to. Install it with `context.route(JELLYFIN_URL + "/**")`.
 */
export class MockJellyfin {
  serverInfo: Record<string, unknown>;
  playbackReporting: PlaybackReportingState;
  devices: Record<string, unknown>[];
  libraries: Record<string, unknown>[];
  library: ReturnType<typeof createLibrary>;
  listens: FakeListen[];

  requests: RecordedRequest[] = [];
  unexpectedRequests: string[] = [];
  offlinePlaybackUploads: string[] = [];

  quickConnectEnabled: boolean;
  quickConnectRequests: MockQuickConnectRequest[] = [];
  private quickConnectCounter = 0;

  constructor(options: MockJellyfinOptions = {}) {
    const library = createLibrary();
    this.library = {
      genres: options.library?.genres ?? library.genres,
      artists: options.library?.artists ?? library.artists,
      albums: options.library?.albums ?? library.albums,
      tracks: options.library?.tracks ?? library.tracks,
    };
    this.serverInfo = { ...defaultServerInfo, ...options.serverInfo };
    this.playbackReporting = {
      installed: true,
      status: "Active",
      version: "16",
      maxDataAge: -1,
      ignoredUserIds: [],
      ...options.playbackReporting,
    };
    this.devices = options.devices ?? [finampDevice];
    this.libraries = options.libraries ?? [
      { Id: "library-music", Name: "Music", CollectionType: "music" },
    ];
    this.listens = options.listens ?? createListens();
    this.quickConnectEnabled = options.quickConnectEnabled ?? true;
  }

  pendingQuickConnect() {
    return this.quickConnectRequests.filter((request) => !request.authenticated)
      .at(-1);
  }

  /** Simulates authorizing a Quick Connect code from the Jellyfin UI. */
  authorizeQuickConnect(code: string, asAdmin = true): boolean {
    const request = this.quickConnectRequests.find((candidate) =>
      candidate.code === code.trim()
    );
    if (!request) return false;
    request.authenticated = true;
    request.userId = asAdmin ? adminUser.Id : regularUser.Id;
    return true;
  }

  /** Simulates a Quick Connect request timing out. */
  expireQuickConnect(secret?: string) {
    const target = secret ?? this.pendingQuickConnect()?.secret;
    if (!target) return;
    this.quickConnectRequests = this.quickConnectRequests.filter((request) =>
      request.secret !== target
    );
  }

  async handle(route: Route): Promise<void> {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const path = decodeURIComponent(url.pathname);
    const body = request.postData() ?? undefined;
    this.requests.push({ method, path, query: url.search, body });

    if (method === "OPTIONS") {
      await noContent(route);
      return;
    }

    try {
      await this.dispatch(route, method, path, url, body);
    } catch (error) {
      await route.fulfill({
        status: 500,
        headers: CORS_HEADERS,
        contentType: "text/plain",
        body: `Mock Jellyfin failed to handle ${method} ${path}: ${error}`,
      });
    }
  }

  private userForRequest(route: Route) {
    const authorization = route.request().headers()["authorization"] ?? "";
    const token = /Token="([^"]*)"/.exec(authorization)?.[1];
    if (token === ADMIN_TOKEN) return adminUser;
    if (token === USER_TOKEN) return regularUser;
    return undefined;
  }

  private async dispatch(
    route: Route,
    method: string,
    path: string,
    url: URL,
    body: string | undefined,
  ) {
    if (method === "GET" && path === "/System/Info/Public") {
      return json(route, this.serverInfo);
    }

    if (method === "GET" && path === "/QuickConnect/Enabled") {
      return json(route, this.quickConnectEnabled);
    }

    if (method === "POST" && path === "/QuickConnect/Initiate") {
      if (!this.quickConnectEnabled) {
        return route.fulfill({
          status: 401,
          headers: CORS_HEADERS,
          contentType: "text/plain",
          body: "Quick connect is disabled",
        });
      }
      const counter = ++this.quickConnectCounter;
      const request: MockQuickConnectRequest = {
        secret: `quick-connect-secret-${counter}`,
        code: String(100000 + counter),
        authenticated: false,
      };
      this.quickConnectRequests.push(request);
      return json(route, {
        Authenticated: false,
        Secret: request.secret,
        Code: request.code,
        DeviceId: "90a83627-401a-4f19-bf93-be8ccf521b27",
        DeviceName: "Chrome",
        AppName: "Jellyfin Rewind",
        AppVersion: "0.2026.0",
        DateAdded: new Date().toISOString(),
      });
    }

    if (method === "GET" && path === "/QuickConnect/Connect") {
      const secret = url.searchParams.get("secret") ?? "";
      const request = this.quickConnectRequests.find((candidate) =>
        candidate.secret === secret
      );
      if (!request) {
        return route.fulfill({
          status: 404,
          headers: CORS_HEADERS,
          contentType: "text/plain",
          body: "Unknown secret",
        });
      }
      return json(route, {
        Authenticated: request.authenticated,
        Secret: request.secret,
        Code: request.code,
        DeviceId: "90a83627-401a-4f19-bf93-be8ccf521b27",
        DeviceName: "Chrome",
        AppName: "Jellyfin Rewind",
        AppVersion: "0.2026.0",
        DateAdded: new Date().toISOString(),
      });
    }

    if (method === "POST" && path === "/Users/AuthenticateWithQuickConnect") {
      const payload = JSON.parse(body ?? "{}") as { Secret?: string };
      const request = this.quickConnectRequests.find((candidate) =>
        candidate.secret === payload.Secret
      );
      if (!request?.authenticated) {
        return json(route, { error: "Unauthorized" }, 401);
      }
      const user = request.userId === regularUser.Id
        ? { ...regularUser, token: USER_TOKEN }
        : { ...adminUser, token: ADMIN_TOKEN };
      return json(route, {
        AccessToken: user.token,
        SessionInfo: { Id: `session-${user.Id}` },
        User: user,
      });
    }

    if (method === "POST" && path === "/Users/AuthenticateByName") {
      const credentials = JSON.parse(body ?? "{}") as {
        Username?: string;
        Pw?: string;
      };
      let user:
        | (typeof adminUser & { token: string })
        | (typeof regularUser & { token: string })
        | undefined;
      if (
        credentials.Username === ADMIN_CREDENTIALS.username &&
        credentials.Pw === ADMIN_CREDENTIALS.password
      ) {
        user = { ...adminUser, token: ADMIN_TOKEN };
      } else if (
        credentials.Username === USER_CREDENTIALS.username &&
        credentials.Pw === USER_CREDENTIALS.password
      ) {
        user = { ...regularUser, token: USER_TOKEN };
      }
      if (!user) {
        return json(route, { error: "Unauthorized" }, 401);
      }
      return json(route, {
        AccessToken: user.token,
        SessionInfo: { Id: `session-${user.Id}` },
        User: user,
      });
    }

    if (method === "GET" && path === "/Users/Me") {
      const user = this.userForRequest(route);
      if (!user) return json(route, { error: "Unauthorized" }, 401);
      return json(route, user);
    }

    if (method === "GET" && path === "/UserViews") {
      return json(route, { Items: this.libraries });
    }

    if (method === "GET" && path === "/Devices") {
      return json(route, { Items: this.devices });
    }

    if (method === "GET" && path === "/Plugins") {
      return json(
        route,
        this.playbackReporting.installed
          ? [{
            ...playbackReportingPlugin,
            Status: this.playbackReporting.status,
            Version: this.playbackReporting.version,
          }]
          : [],
      );
    }

    if (
      path === "/System/Configuration/playback_reporting" &&
      method === "GET"
    ) {
      return json(route, { MaxDataAge: this.playbackReporting.maxDataAge });
    }

    if (
      path === "/System/Configuration/playback_reporting" &&
      method === "POST"
    ) {
      const settings = JSON.parse(body ?? "{}") as Record<string, unknown>;
      if (settings.MaxDataAge !== undefined) {
        this.playbackReporting.maxDataAge = Number(settings.MaxDataAge);
      }
      return noContent(route);
    }

    if (method === "GET" && path === "/user_usage_stats/user_list") {
      return json(
        route,
        [adminUser, regularUser].map((user) => ({
          id: user.Id,
          name: user.Name,
          in_list: this.playbackReporting.ignoredUserIds.includes(user.Id),
        })),
      );
    }

    if (
      method === "POST" && path === "/user_usage_stats/submit_custom_query"
    ) {
      return this.handlePlaybackReportingQuery(route, body);
    }

    if (
      method === "POST" &&
      path === "/Packages/Installed/Playback Reporting"
    ) {
      this.playbackReporting.installed = true;
      this.playbackReporting.status = "Active";
      return noContent(route);
    }

    if (
      method === "POST" &&
      /^\/Plugins\/[^/]+\/[^/]+\/Enable$/.test(path)
    ) {
      this.playbackReporting.status = "Active";
      return noContent(route);
    }

    if (method === "POST" && path === "/System/Restart") {
      this.playbackReporting.status = "Active";
      return route.fulfill({ status: 200, headers: CORS_HEADERS });
    }

    if (method === "POST" && path === "/System/Shutdown") {
      return route.fulfill({ status: 200, headers: CORS_HEADERS });
    }

    if (method === "GET" && path === "/Artists") {
      return json(route, { Items: sliceItems(this.library.artists, url) });
    }

    if (method === "GET" && path === "/Artists/AlbumArtists") {
      return json(route, { Items: sliceItems(this.library.artists, url) });
    }

    if (method === "GET" && path === "/Genres") {
      return json(route, { Items: sliceItems(this.library.genres, url) });
    }

    if (method === "GET" && /^\/Users\/[^/]+\/Items$/.test(path)) {
      return this.handleItems(route, url);
    }

    if (
      method === "GET" &&
      /^\/(Items|Users)\/[^/]+\/Images\/Primary$/.test(path)
    ) {
      return route.fulfill({ status: 404, headers: CORS_HEADERS });
    }

    if (method === "GET" && /^\/Audio\/[^/]+\/universal$/.test(path)) {
      return route.fulfill({
        status: 200,
        headers: { ...CORS_HEADERS, "content-type": "audio/wav" },
        body: Buffer.from(SILENT_WAV_BASE64, "base64"),
      });
    }

    this.unexpectedRequests.push(`${method} ${path}`);
    return route.fulfill({
      status: 404,
      headers: CORS_HEADERS,
      contentType: "text/plain",
      body: `Unmocked Jellyfin endpoint: ${method} ${path}`,
    });
  }

  private async handleItems(route: Route, url: URL) {
    const params = url.searchParams;
    const includeItemTypes = params.get("includeItemTypes") ??
      params.get("IncludeItemTypes");
    let items: Record<string, unknown>[];

    if (includeItemTypes === "MusicAlbum") {
      items = this.library.albums;
    } else if (includeItemTypes === "MusicArtist") {
      items = this.library.artists;
    } else if (includeItemTypes === "Audio") {
      items = this.library.tracks;
      const ids = params.get("ids");
      if (ids) {
        const wanted = new Set(ids.split(","));
        items = items.filter((track) => wanted.has(String(track.Id)));
      }
    } else {
      // Feature slides ask for the tracks of the group they highlight.
      items = this.library.tracks;
      const artistIds = params.get("ArtistIds");
      const genreIds = params.get("GenreIds");
      const parentId = params.get("ParentId");
      if (artistIds) {
        items = items.filter((track) =>
          [
            ...(track.ArtistItems as { Id: string }[]),
            ...(track.AlbumArtists as { Id: string }[]),
          ].some((artist) => artist.Id === artistIds)
        );
      } else if (genreIds) {
        items = items.filter((track) =>
          (track.GenreItems as { Id: string }[]).some((genre) =>
            genre.Id === genreIds
          )
        );
      } else if (parentId) {
        items = items.filter((track) => track.AlbumId === parentId);
      }
    }

    return json(route, { Items: sliceItems(items, url) });
  }

  private handlePlaybackReportingQuery(route: Route, body: string | undefined) {
    const payload = JSON.parse(body ?? "{}") as { CustomQueryString?: string };
    const query = payload.CustomQueryString ?? "";

    if (query.trimStart().toUpperCase().startsWith("INSERT")) {
      this.offlinePlaybackUploads.push(query);
      return json(route, {
        colums: [],
        results: [],
        message: "Query executed",
      });
    }

    if (query.includes("FROM PlaybackActivity")) {
      return json(route, {
        colums: listenColumns,
        results: this.listens.map((listen) => [
          listen.rowid,
          listen.itemId,
          listen.itemName,
          listen.dateCreated,
          String(listen.playDuration),
          listen.deviceName,
          listen.clientName,
          listen.playbackMethod,
        ]),
        message: "",
      });
    }

    return json(route, {
      colums: [],
      results: [],
      message: `Unsupported query: ${query}`,
    });
  }
}
