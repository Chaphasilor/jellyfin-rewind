import { version } from "$app/environment";
import { endSql as endExclusiveSql, startSql } from "$lib/globals.ts";
import { deleteRewindReport } from "$lib/utility/reportStorage.ts";
import type {
  JellyfinResponse_QuickConnectResult,
  JellyfinResponse_SystemInfoPublic,
  JellyfinResponse_UsersAuthenticateByName,
  JellyfinResponse_UsersMe,
  Result,
  User,
} from "$lib/types.ts";
import { logAndReturn } from "$lib/utility/logging.ts";
import { getServerUrlCandidates } from "$lib/utility/other.ts";
import { authState } from "./state.svelte.ts";

const SERVER_PROBE_TIMEOUT_MS = 6_000;
const SERVER_PROBE_FALLBACK_TIMEOUT_MS = 4_000;

class Jellyfin {
  token?: string;
  targetUserToken?: string;
  header?: string;

  get baseurl() {
    return authState.baseurl;
  }
  set baseurl(value: string | undefined) {
    authState.baseurl = value;
  }

  get serverInfo() {
    return authState.serverInfo;
  }
  set serverInfo(value: JellyfinResponse_SystemInfoPublic | undefined) {
    authState.serverInfo = value;
  }

  get user() {
    return authState.user;
  }
  set user(value: User | undefined) {
    authState.user = value;
  }

  get targetUser() {
    return authState.targetUser;
  }
  set targetUser(value: User | undefined) {
    authState.targetUser = value;
  }

  get lastLoginUsedQuickConnect() {
    return authState.lastLoginUsedQuickConnect;
  }
  set lastLoginUsedQuickConnect(value: boolean) {
    authState.lastLoginUsedQuickConnect = value;
  }

  get userId() {
    return this.targetUser?.id ?? this.user?.id;
  }

  constructor() {
    // restore session if possible
    this.load();
  }

  async connectToURL(url: string): Promise<Result<undefined>> {
    console.log(`url:`, url);

    const candidates = getServerUrlCandidates(url);
    if (candidates.length === 0) {
      return logAndReturn("connectToUrl", {
        success: false,
        reason: "The Given URL is invalid",
      });
    }

    let lastError: Result<JellyfinResponse_SystemInfoPublic> | undefined;
    for (const [index, candidate] of candidates.entries()) {
      const baseurl = candidate.toString().replace(/\/+$/, "");
      const timeoutMs = index === 0
        ? SERVER_PROBE_TIMEOUT_MS +
        (candidates.length - 1) * SERVER_PROBE_FALLBACK_TIMEOUT_MS
        : SERVER_PROBE_FALLBACK_TIMEOUT_MS;
      const ping = await this.pingServer(timeoutMs, baseurl);
      if (!ping.success) {
        lastError = ping;
        continue;
      }

      this.baseurl = baseurl;
      this.updateHeader();
      console.log(`connectToURL baseUrl:`, this.baseurl);

      if (!this.isServerSupported(ping.data)) {
        return logAndReturn("connectToUrl", {
          success: false,
          reason: "The server does meat the version requirements",
        });
      }

      if (!ping.data.StartupWizardCompleted) {
        return logAndReturn("connectToUrl", {
          success: false,
          reason:
            "The servers setup appears to be not completed yet. Please Complete the Startup Wizard",
        });
      }

      this.serverInfo = ping.data;
      return logAndReturn("connectToUrl", { success: true });
    }

    return logAndReturn(
      "connectToUrl",
      lastError ?? {
        success: false,
        reason: "The Given URL is invalid",
      },
    );
  }

  async getData(
    route: string,
    timeoutMs?: number,
    baseurl = this.baseurl,
  ): Promise<Result<object>> {
    if (!baseurl) {
      return {
        success: false,
        reason: "No URL given.",
      };
    }

    return logAndReturn(
      "getData",
      (await fetch(`${baseurl}/${route}`, {
        headers: {
          Authorization: this.header ?? "",
        },
        signal: timeoutMs === undefined
          ? undefined
          : AbortSignal.timeout(timeoutMs),
      })
        .then(async (response) => {
          if (response.status != 200) {
            return {
              success: false,
              reason:
                `Server didnt respond with code 200 but instead with ${response.status}: ${response.statusText}`,
            };
          }
          return {
            success: true,
            data: await response.json(),
          };
        })
        .catch((err) => ({
          success: false,
          reason: err,
        }))) as Result<Response>,
    );
  }

  async fetchData(route: string, data: object): Promise<Result<any>> {
    if (!this.baseurl) {
      return {
        success: false,
        reason: "No URL given.",
      };
    }

    return logAndReturn(
      "fetchData",
      (await fetch(`${this.baseurl}/${route}`, {
        method: "POST",
        headers: {
          Authorization: this.header ?? "",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      })
        .then(async (response) => {
          if (response.status == 401) {
            return {
              success: false,
              reason:
                "Authentication Failed. Token expired? You might need to login again.",
            };
          }
          if (response.status != 200) {
            return {
              success: false,
              reason:
                `Server didn't respond with code 200 but instead with ${response.status}: ${await response
                  .text()}`,
            };
          }
          return {
            success: true,
            data: await response.json(),
          };
        })
        .catch((err) => ({
          success: false,
          reason: err,
        }))) as Result<any>,
    );
  }

  async pingServer(
    timeoutMs?: number,
    baseurl?: string,
  ): Promise<Result<JellyfinResponse_SystemInfoPublic>> {
    const data = await this.getData("System/Info/Public", timeoutMs, baseurl);
    if (!data.success) return data;

    // be really sure its a Jellyfin server
    const localAddress = Object.hasOwn(data.data, "LocalAddress");
    const startup = Object.hasOwn(data.data, "StartupWizardCompleted");
    const isJellyfin = localAddress && startup;
    if (!isJellyfin) {
      return logAndReturn("pingServer", {
        success: false,
        reason:
          "Could not determine with confidence that the given url leads to a jellyfin endpoint",
      });
    }

    return logAndReturn("pingServer", {
      success: true,
      data: data.data as JellyfinResponse_SystemInfoPublic,
    });
  }

  private isServerSupported(json: JellyfinResponse_SystemInfoPublic) {
    const [majorV, minorV, _] = json.Version.split(".").map(Number);
    return logAndReturn(
      "isServerSupported",
      majorV > 10 || (majorV == 10 && minorV >= 7),
    );
  }

  get deviceProfile() {
    return {
      clientName: `Jellyfin Rewind`,
      clientVersion: version,
      deviceName: `Chrome`,
      deviceId: `90a83627-401a-4f19-bf93-be8ccf521b27`,
    };
  }

  private updateHeader(token: string = this.token || "") {
    this.header = "MediaBrowser ";
    this.header += `Client="${this.deviceProfile.clientName}", `;
    this.header += `Device="${this.deviceProfile.deviceName}", `;
    this.header += `DeviceId="${this.deviceProfile.deviceId}", `;
    this.header += `Version="${this.deviceProfile.clientVersion}", `;
    this.header += `Token="${token}", `;
    logAndReturn("updateHeader", this.header);
  }

  private async authenticateWith(
    route: string,
    body: object,
    logId: string,
    { asAdminTarget = false, viaQuickConnect = false } = {},
  ): Promise<Result<undefined>> {
    const auth = (await this.fetchData(route, body)) as Result<
      JellyfinResponse_UsersAuthenticateByName
    >;

    if (!auth.success) {
      return logAndReturn(logId, auth);
    }

    if (asAdminTarget && !auth.data.User.Policy.IsAdministrator) {
      return logAndReturn(logId, {
        success: false,
        reason: "This account is not an administrator.",
      });
    }

    if (asAdminTarget) {
      // move existing login to target user
      this.targetUserToken = this.token;
      this.targetUser = this.user;
    }

    this.token = auth.data.AccessToken;
    this.user = {
      id: auth.data.User.Id,
      name: auth.data.User.Name,
      isAdmin: auth.data.User.Policy.IsAdministrator,
      PrimaryImageTag: auth.data.User.PrimaryImageTag,
    };
    this.lastLoginUsedQuickConnect = viaQuickConnect;
    if (viaQuickConnect) {
      sessionStorage.setItem("lastLoginUsedQuickConnect", "true");
    } else {
      sessionStorage.removeItem("lastLoginUsedQuickConnect");
    }

    this.updateHeader();
    this.saveToLocalStorage();

    return logAndReturn(logId, { success: true });
  }

  async userLogin(Username: string, Pw: string): Promise<Result<undefined>> {
    return this.authenticateWith(
      "Users/AuthenticateByName",
      { Username, Pw },
      "userLogin",
    );
  }

  async adminUserLogin(
    Username: string,
    Pw: string,
  ): Promise<Result<undefined>> {
    return this.authenticateWith(
      "Users/AuthenticateByName",
      { Username, Pw },
      "userLogin",
      { asAdminTarget: true },
    );
  }

  async quickConnectLogin(secret: string): Promise<Result<undefined>> {
    return this.authenticateWith(
      "Users/AuthenticateWithQuickConnect",
      { Secret: secret },
      "quickConnectLogin",
      { viaQuickConnect: true },
    );
  }

  async adminQuickConnectLogin(secret: string): Promise<Result<undefined>> {
    return this.authenticateWith(
      "Users/AuthenticateWithQuickConnect",
      { Secret: secret },
      "quickConnectLogin",
      { asAdminTarget: true, viaQuickConnect: true },
    );
  }

  private async quickConnectRequest(
    route: string,
    options: { method?: string; body?: object } = {},
  ): Promise<Result<{ status: number; data: any }>> {
    if (!this.baseurl) {
      return { success: false, reason: "No URL given." };
    }
    try {
      const response = await fetch(`${this.baseurl}/${route}`, {
        method: options.method ?? "GET",
        headers: {
          Authorization: this.header ?? "",
          ...(options.body ? { "Content-Type": "application/json" } : {}),
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
      const text = await response.text();
      let data: any = text;
      try {
        data = JSON.parse(text);
      } catch {
        // non-JSON response, keep raw text
      }
      return logAndReturn("quickConnectRequest", {
        success: true,
        data: { status: response.status, data },
      });
    } catch (err) {
      return logAndReturn("quickConnectRequest", {
        success: false,
        reason: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async quickConnectEnabled(): Promise<Result<boolean>> {
    const response = await this.quickConnectRequest("QuickConnect/Enabled");
    if (!response.success) {
      return logAndReturn("quickConnectEnabled", response);
    }
    if (response.data.status !== 200) {
      return logAndReturn("quickConnectEnabled", {
        success: false,
        reason:
          `Server didn't respond with code 200 but instead with ${response.data.status}: ${response.data.data}`,
      });
    }
    return logAndReturn("quickConnectEnabled", {
      success: true,
      data: response.data.data === true,
    });
  }

  async initiateQuickConnect(): Promise<
    Result<JellyfinResponse_QuickConnectResult>
  > {
    // Jellyfin 10.9+ requires POST, older versions only accept GET
    let response = await this.quickConnectRequest("QuickConnect/Initiate", {
      method: "POST",
    });
    if (!response.success) {
      return logAndReturn("initiateQuickConnect", response);
    }
    if (response.data.status === 405 || response.data.status === 404) {
      response = await this.quickConnectRequest("QuickConnect/Initiate");
      if (!response.success) {
        return logAndReturn("initiateQuickConnect", response);
      }
    }
    if (response.data.status === 401) {
      return logAndReturn("initiateQuickConnect", {
        success: false,
        reason: "Quick Connect is disabled on this server.",
      });
    }
    if (response.data.status !== 200) {
      return logAndReturn("initiateQuickConnect", {
        success: false,
        reason:
          `Server didn't respond with code 200 but instead with ${response.data.status}: ${response.data.data}`,
      });
    }
    return logAndReturn("initiateQuickConnect", {
      success: true,
      data: response.data.data as JellyfinResponse_QuickConnectResult,
    });
  }

  async getQuickConnectState(
    secret: string,
  ): Promise<Result<JellyfinResponse_QuickConnectResult>> {
    const response = await this.quickConnectRequest(
      `QuickConnect/Connect?secret=${encodeURIComponent(secret)}`,
    );
    if (!response.success) {
      return logAndReturn("getQuickConnectState", response);
    }
    if (response.data.status === 404) {
      return logAndReturn("getQuickConnectState", {
        success: false,
        reason: "Quick Connect code expired",
      });
    }
    if (response.data.status !== 200) {
      return logAndReturn("getQuickConnectState", {
        success: false,
        reason:
          `Server didn't respond with code 200 but instead with ${response.data.status}: ${response.data.data}`,
      });
    }
    return logAndReturn("getQuickConnectState", {
      success: true,
      data: response.data.data as JellyfinResponse_QuickConnectResult,
    });
  }

  async targetUserTokenLogin(token: string): Promise<Result<undefined>> {
    this.targetUserToken = token;
    this.updateHeader(this.targetUserToken);

    const auth = (await this.getData(
      "Users/Me",
    )) as Result<JellyfinResponse_UsersMe>;

    if (!auth.success) {
      this.targetUserToken = undefined; // revert token
      this.updateHeader(); // revert header
      return logAndReturn("tokenLogin", auth);
    }

    this.targetUser = {
      id: auth.data.Id,
      name: auth.data.Name,
      isAdmin: auth.data.Policy.IsAdministrator,
      PrimaryImageTag: auth.data.PrimaryImageTag,
    };

    this.updateHeader(); // revert header to default token (admin user token)
    this.saveToLocalStorage();

    return logAndReturn("tokenLogin", { success: true });
  }
  async tokenLogin(token: string): Promise<Result<undefined>> {
    const tmpToken = this.token;
    this.token = token; // temporary change token
    this.updateHeader(); // and thus update the header

    const auth = (await this.getData(
      "Users/Me",
    )) as Result<JellyfinResponse_UsersMe>;

    if (!auth.success) {
      this.token = tmpToken; // revert token
      this.updateHeader(); // and header
      return logAndReturn("tokenLogin", auth);
    }

    this.user = {
      id: auth.data.Id,
      name: auth.data.Name,
      isAdmin: auth.data.Policy.IsAdministrator,
      PrimaryImageTag: auth.data.PrimaryImageTag,
    };

    this.updateHeader();
    this.saveToLocalStorage();

    return logAndReturn("tokenLogin", { success: true });
  }

  private saveToLocalStorage(): Result<undefined> {
    // if (!this.token) {
    //   return logAndReturn("save", {
    //     success: false,
    //     reason: "Storing a session without a token is unnecessary",
    //   });
    // }
    const oldSession = localStorage.getItem("session");
    let oldToken: string | undefined;
    let oldUrl: string | undefined;
    let oldTargetUserToken: string | undefined;
    if (oldSession) {
      const { token, url, targetUserToken } = JSON.parse(oldSession);
      oldToken = token;
      oldUrl = url;
      oldTargetUserToken = targetUserToken;
    }

    localStorage.setItem(
      "session",
      JSON.stringify({
        token: this.token ?? oldToken,
        url: this.baseurl ?? oldUrl,
        targetUserToken: this.targetUserToken ?? oldTargetUserToken,
      }),
    );
    return logAndReturn("save", { success: true });
  }

  private loadPromise?: Promise<unknown>;

  load(): Promise<unknown> {
    if (!this.loadPromise) {
      this.loadPromise = this.loadSession().finally(() => {
        this.loadPromise = undefined;
      });
    }
    return this.loadPromise;
  }

  private async loadSession() {
    this.lastLoginUsedQuickConnect =
      sessionStorage.getItem("lastLoginUsedQuickConnect") === "true";
    const storedData = localStorage.getItem("session");
    if (storedData == null) {
      return logAndReturn("load", {
        success: false,
        reason: "No session stored",
      });
    }
    const { token, url, targetUserToken } = JSON.parse(storedData);
    const connection = await this.connectToURL(url);
    if (!connection.success) {
      return logAndReturn("load", connection);
    }
    await this.tokenLogin(token);
    await this.targetUserTokenLogin(targetUserToken);
  }

  terminateSession() {
    this.token = undefined;
    this.targetUserToken = undefined;
    this.baseurl = undefined;
    this.serverInfo = undefined;
    this.user = undefined;
    this.targetUser = undefined;
    this.header = undefined;
    this.lastLoginUsedQuickConnect = false;
    sessionStorage.removeItem("lastLoginUsedQuickConnect");
    localStorage.removeItem("session");
    deleteRewindReport();
    logAndReturn("terminate", "jellyfin object reset");
  }

  async queryPlaybackReporting<
    O extends {
      conditions: string[];
      groupBy: string | false;
      orderBy: string | false;
      ascending: boolean;
      limit: number | false;
      toInt: string[];
      toDate: string[];
    },
  >(options?: Partial<O>): Promise<Result<object[]>> {
    const headers = [
      "rowid",
      "ItemId",
      "ItemName",
      "DateCreated",
      "PlayDuration",
      "DeviceName",
      "ClientName",
      "PlaybackMethod",
    ];

    // have default values and overwrite them
    const modifiers = Object.assign(
      {
        conditions: [],
        groupBy: false,
        orderBy: false,
        ascending: false,
        limit: false,
        toInt: ["PlayDuration"],
        toDate: ["DateCreated"],
      },
      options,
    ) as unknown as O;

    // always limit to Date, User and Audio
    modifiers.conditions.push(
      `DateCreated >= '${startSql}'`,
      `DateCreated < '${endExclusiveSql}'`,
      `UserId = '${this.userId}'`,
      `ItemType='Audio'`,
      // `PlayDuration > 0`, actually, we want to be able to tell how many tracks were completely skipped, including within one second
    );

    // make sql query
    let query = `SELECT ${headers.join(", ")} FROM PlaybackActivity`;
    query += ` WHERE ${modifiers.conditions.join(" AND ")}`;
    query += modifiers.groupBy ? ` GROUP BY ${modifiers.groupBy}` : "";
    query += modifiers.orderBy ? ` ORDER BY ${modifiers.orderBy}` : "";
    query += modifiers.orderBy ? modifiers.ascending ? " ASC" : " DESC" : "";
    query += modifiers.limit ? ` LIMIT ${modifiers.limit}` : "";

    logAndReturn("query Playback Reporting", query);

    const path = `user_usage_stats/submit_custom_query?stamp=${Date.now()}`;
    const body = { CustomQueryString: query };
    const resultData = (await this.fetchData(path, body)) as Result<{
      colums: string[]; //!!! the plugin returns the data with a typo
      results: string[];
      message: "";
    }>;

    if (!resultData.success) {
      return logAndReturn("query Playback Reporting", resultData);
    }

    const data = resultData.data;
    // message usually mean an error has occurred
    if (data.message != "") {
      return logAndReturn("query Playback Reporting", {
        success: false,
        reason: data.message,
      });
    }

    const { colums: columns, results } = data;

    const mapped = results.map((row) => {
      const item = {};
      for (let i = 0; i < columns.length; i++) {
        const column = columns[i];

        const cell = row[i];
        const value = modifiers.toInt.includes(column)
          ? Number(cell)
          : modifiers.toDate.includes(column)
            ? new Date(cell.replace(" ", "T") + "Z") //!!! the plugin doesn't return proper ISO strings, so JavaScript assumes local time when parsing
            : cell;
        // @ts-ignore
        item[column] = value;
      }
      return item;
    });

    return logAndReturn("query Playback Reporting", {
      success: true,
      data: mapped,
    });
  }
}

export default new Jellyfin();
