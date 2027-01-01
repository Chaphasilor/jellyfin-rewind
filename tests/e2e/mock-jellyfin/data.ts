export const ADMIN_TOKEN = "admin-token";
export const USER_TOKEN = "user-token";

export const ADMIN_CREDENTIALS = {
  username: "admin",
  password: "admin-password",
};

export const USER_CREDENTIALS = {
  username: "alice",
  password: "alice-password",
};

export const adminUser = {
  Id: "user-admin",
  Name: "admin",
  PrimaryImageTag: "admin-image-tag",
  Policy: { IsAdministrator: true },
};

export const regularUser = {
  Id: "user-alice",
  Name: "alice",
  PrimaryImageTag: "alice-image-tag",
  Policy: { IsAdministrator: false },
};

export const defaultServerInfo = {
  LocalAddress: "http://jellyfin.test",
  ServerName: "Test Jellyfin",
  Version: "10.10.7",
  ProductName: "Jellyfin Server",
  OperatingSystem: "Linux",
  Id: "server-id",
  StartupWizardCompleted: true,
  PublicAddress: "",
};

export const playbackReportingPlugin = {
  Name: "Playback Reporting",
  Id: "5c53438191a343cb907a35aa02eb9d2c",
  Version: "16",
  Status: "Active",
};

export const finampDevice = {
  Id: "device-alice-phone",
  AppName: "Finamp",
  AppVersion: "0.9.1",
  DeviceName: "alice-phone",
};

// Columns returned by the Playback Reporting plugin for activity queries.
export const listenColumns = [
  "rowid",
  "ItemId",
  "ItemName",
  "DateCreated",
  "PlayDuration",
  "DeviceName",
  "ClientName",
  "PlaybackMethod",
];

export type FakeListen = {
  rowid: string;
  itemId: string;
  itemName: string;
  dateCreated: string;
  playDuration: number;
  deviceName: string;
  clientName: string;
  playbackMethod: string;
};

const pad = (value: number) => String(value).padStart(2, "0");

export function createLibrary() {
  const genres = [
    {
      Id: "genre-electronic",
      Name: "Electronic",
      ImageTags: {},
      ImageBlurHashes: {},
    },
    { Id: "genre-rock", Name: "Rock", ImageTags: {}, ImageBlurHashes: {} },
    { Id: "genre-pop", Name: "Pop", ImageTags: {}, ImageBlurHashes: {} },
  ];

  const artists = [
    {
      Id: "artist-m83",
      Name: "M83",
      ImageTags: {},
      ImageBlurHashes: {},
      BackdropImageTags: [],
      UserData: { LastPlayedDate: "2026-01-15T20:00:00Z", PlayCount: 3 },
    },
    {
      Id: "artist-foo",
      Name: "Foo Fighters",
      ImageTags: {},
      ImageBlurHashes: {},
      BackdropImageTags: [],
      UserData: { LastPlayedDate: "2026-12-10T18:00:00Z", PlayCount: 12 },
    },
    {
      Id: "artist-popstar",
      Name: "Pop Star",
      ImageTags: {},
      ImageBlurHashes: {},
      BackdropImageTags: [],
      UserData: { LastPlayedDate: "2026-06-14T12:00:00Z", PlayCount: 11 },
    },
  ];

  const albums = [
    {
      Id: "album-hurry",
      Name: "Hurry Up, We're Dreaming",
      PremiereDate: "2011-10-18T00:00:00Z",
      ArtistItems: [{ Id: "artist-m83", Name: "M83" }],
      AlbumArtists: [{ Id: "artist-m83", Name: "M83" }],
      ImageTags: {},
      ImageBlurHashes: {},
      UserData: { LastPlayedDate: "2026-01-15T20:00:00Z", PlayCount: 3 },
    },
    {
      Id: "album-colour",
      Name: "The Colour and the Shape",
      PremiereDate: "1997-05-20T00:00:00Z",
      ArtistItems: [{ Id: "artist-foo", Name: "Foo Fighters" }],
      AlbumArtists: [{ Id: "artist-foo", Name: "Foo Fighters" }],
      ImageTags: {},
      ImageBlurHashes: {},
      UserData: { LastPlayedDate: "2026-12-10T18:00:00Z", PlayCount: 12 },
    },
    {
      Id: "album-pop",
      Name: "Pop Hits",
      PremiereDate: "2020-01-01T00:00:00Z",
      ArtistItems: [{ Id: "artist-popstar", Name: "Pop Star" }],
      AlbumArtists: [{ Id: "artist-popstar", Name: "Pop Star" }],
      ImageTags: {},
      ImageBlurHashes: {},
      UserData: { LastPlayedDate: "2026-06-14T12:00:00Z", PlayCount: 11 },
    },
  ];

  const tracks = [
    {
      Id: "track-midnight",
      Name: "Midnight City",
      Type: "Audio",
      AlbumId: "album-hurry",
      ArtistItems: [{ Id: "artist-m83", Name: "M83" }],
      AlbumArtists: [{ Id: "artist-m83", Name: "M83" }],
      GenreItems: [{ Id: "genre-electronic", Name: "Electronic" }],
      RunTimeTicks: 243 * 10_000_000,
      PremiereDate: "2011-10-18T00:00:00Z",
      ImageTags: {},
      ImageBlurHashes: {},
      UserData: {
        IsFavorite: true,
        LastPlayedDate: "2026-01-15T20:00:00Z",
        PlayCount: 3,
      },
    },
    {
      Id: "track-everlong",
      Name: "Everlong",
      Type: "Audio",
      AlbumId: "album-colour",
      ArtistItems: [{ Id: "artist-foo", Name: "Foo Fighters" }],
      AlbumArtists: [{ Id: "artist-foo", Name: "Foo Fighters" }],
      GenreItems: [{ Id: "genre-rock", Name: "Rock" }],
      RunTimeTicks: 250 * 10_000_000,
      PremiereDate: "1997-05-20T00:00:00Z",
      ImageTags: {},
      ImageBlurHashes: {},
      UserData: {
        IsFavorite: true,
        LastPlayedDate: "2026-12-10T18:00:00Z",
        PlayCount: 12,
      },
    },
    {
      Id: "track-skipped",
      Name: "Skipped Song",
      Type: "Audio",
      AlbumId: "album-pop",
      ArtistItems: [{ Id: "artist-popstar", Name: "Pop Star" }],
      AlbumArtists: [{ Id: "artist-popstar", Name: "Pop Star" }],
      GenreItems: [{ Id: "genre-pop", Name: "Pop" }],
      RunTimeTicks: 200 * 10_000_000,
      PremiereDate: "2020-01-01T00:00:00Z",
      ImageTags: {},
      ImageBlurHashes: {},
      UserData: {
        IsFavorite: false,
        LastPlayedDate: "2026-06-14T12:00:00Z",
        PlayCount: 4,
      },
    },
    {
      Id: "track-blinding",
      Name: "Blinding Lights",
      Type: "Audio",
      AlbumId: "album-pop",
      ArtistItems: [{ Id: "artist-popstar", Name: "Pop Star" }],
      AlbumArtists: [{ Id: "artist-popstar", Name: "Pop Star" }],
      GenreItems: [{ Id: "genre-pop", Name: "Pop" }],
      RunTimeTicks: 200 * 10_000_000,
      PremiereDate: "2020-01-01T00:00:00Z",
      ImageTags: {},
      ImageBlurHashes: {},
      UserData: {
        IsFavorite: true,
        LastPlayedDate: "2026-04-12T09:00:00Z",
        PlayCount: 6,
      },
    },
  ];

  return { genres, artists, albums, tracks };
}

export function createListens(): FakeListen[] {
  const listens: FakeListen[] = [];
  let rowid = 1;
  const add = (
    itemId: string,
    itemName: string,
    dateCreated: string,
    playDuration: number,
    options: Partial<FakeListen> = {},
  ) => {
    listens.push({
      rowid: String(rowid++),
      itemId,
      itemName,
      dateCreated,
      playDuration,
      deviceName: "Living Room",
      clientName: "Jellyfin Web",
      playbackMethod: "DirectPlay",
      ...options,
    });
  };

  // Midnight City: three full plays in January, then never again.
  add("track-midnight", "M83 - Midnight City", "2026-01-05 20:00:00", 243);
  add("track-midnight", "M83 - Midnight City", "2026-01-10 20:00:00", 243);
  add("track-midnight", "M83 - Midnight City", "2026-01-15 20:00:00", 243);

  // Everlong: a full play every month, so the playback report is complete.
  for (let month = 1; month <= 12; month++) {
    add(
      "track-everlong",
      "Foo Fighters - Everlong",
      `2026-${pad(month)}-10 18:00:00`,
      250,
      {
        playbackMethod: month === 1
          ? "DirectPlay"
          : month <= 4
          ? "Transcode"
          : "DirectStream",
        deviceName: month === 1 ? "Living Room" : "Kitchen Speaker",
        clientName: month === 1 ? "Jellyfin Web" : "Finamp",
      },
    );
  }

  // Skipped Song: partial skips, a full skip and one complete play.
  const skippedOptions = {
    deviceName: "Kitchen Speaker",
    clientName: "Finamp",
  };
  add(
    "track-skipped",
    "Pop Star - Skipped Song",
    "2026-03-14 12:00:00",
    80,
    skippedOptions,
  );
  add(
    "track-skipped",
    "Pop Star - Skipped Song",
    "2026-04-14 12:00:00",
    80,
    skippedOptions,
  );
  add(
    "track-skipped",
    "Pop Star - Skipped Song",
    "2026-05-14 12:00:00",
    20,
    skippedOptions,
  );
  add(
    "track-skipped",
    "Pop Star - Skipped Song",
    "2026-06-14 12:00:00",
    200,
    skippedOptions,
  );

  // Blinding Lights: six full plays in spring, then silence.
  const blindingDates = [
    "2026-02-11 09:00:00",
    "2026-02-12 09:00:00",
    "2026-03-11 09:00:00",
    "2026-03-12 09:00:00",
    "2026-04-11 09:00:00",
    "2026-04-12 09:00:00",
  ];
  for (const date of blindingDates) {
    add("track-blinding", "Pop Star - Blinding Lights", date, 200);
  }

  return listens.sort((a, b) => a.dateCreated.localeCompare(b.dateCreated));
}
