import { mulberry32, pick, pickWeighted, randInt, shuffle } from "./prng.ts";

export const GENRES = [
  "Electronic",
  "Synthwave",
  "Pop",
  "Rock",
  "Indie",
  "Folk",
  "Jazz",
  "Metal",
  "Ambient",
  "Hip-Hop",
  "Classical",
  "Funk",
  "Soul",
  "Blues",
  "Punk",
  "Trip-Hop",
  "House",
  "Techno",
  "Country",
  "Reggae",
];

export const DURATION_BUCKETS = Array.from(
  { length: 22 },
  (_, index) => 90 + index * 30,
);

const ARTIST_ADJECTIVES = [
  "Neon",
  "Velvet",
  "Midnight",
  "Copper",
  "Static",
  "Hollow",
  "Paper",
  "Lunar",
  "Amber",
  "Electric",
  "Silver",
  "Quiet",
  "Crystal",
  "Golden",
  "Scarlet",
  "Iron",
  "Painted",
  "Northern",
  "Drifting",
  "Crimson",
  "Pale",
  "Mossy",
  "Feral",
  "Glass",
  "Dusty",
  "Ivory",
  "Sapphire",
  "Bronze",
  "Frozen",
  "Jade",
  "Rusty",
  "Cobalt",
  "Magnetic",
  "Solemn",
  "Wild",
  "Misty",
  "Broken",
  "Velour",
  "Sonic",
  "Wandering",
];

const ARTIST_NOUNS = [
  "Harbor",
  "Fox",
  "Kite",
  "Signal",
  "Bloom",
  "Arcade",
  "Echo",
  "Tide",
  "Lantern",
  "Violet",
  "Circles",
  "Machines",
  "Rivers",
  "Ghosts",
  "Satellites",
  "Compass",
  "Orchard",
  "Canyon",
  "Prism",
  "Wolves",
  "Garden",
  "Engine",
  "Atlas",
  "Cove",
];

const ALBUM_ADJECTIVES = [
  "Distant",
  "Paper",
  "Golden",
  "Silent",
  "Modern",
  "Hollow",
  "Crimson",
  "Electric",
  "Faded",
  "Northern",
  "Endless",
  "Velvet",
  "Broken",
  "Liquid",
  "Painted",
  "Scarlet",
  "Quiet",
  "Iron",
  "Wandering",
  "Midnight",
  "Pale",
  "Magnetic",
  "Dusty",
  "Wild",
  "Frozen",
  "Amber",
  "Static",
  "Lunar",
  "Crystal",
  "Mossy",
  "Rusty",
  "Cobalt",
];

const ALBUM_NOUNS = [
  "Horizons",
  "Machines",
  "Rivers",
  "Echoes",
  "Rooms",
  "Streets",
  "Gardens",
  "Signals",
  "Tides",
  "Lanterns",
  "Dreams",
  "Statues",
  "Cities",
  "Wires",
  "Oceans",
  "Fields",
  "Mirrors",
  "Hours",
  "Seasons",
  "Voyages",
  "Lights",
  "Tunnels",
  "Islands",
  "Windows",
];

const TRACK_ADJECTIVES = [
  "Falling",
  "Burning",
  "Silent",
  "Neon",
  "Paper",
  "Midnight",
  "Golden",
  "Hollow",
  "Electric",
  "Fading",
  "Running",
  "Quiet",
  "Crystal",
  "Broken",
  "Drifting",
  "Wild",
  "Distant",
  "Velvet",
  "Mossy",
  "Liquid",
  "Pale",
  "Frozen",
  "Scarlet",
  "Amber",
  "Lunar",
  "Static",
  "Cobalt",
  "Dusty",
  "Northern",
  "Modern",
  "Endless",
  "Wandering",
  "Painted",
  "Rusty",
  "Iron",
  "Sapphire",
  "Magnetic",
  "Solemn",
  "Misty",
  "Brass",
];

const TRACK_NOUNS = [
  "Skyline",
  "Lights",
  "Waves",
  "Roads",
  "Hearts",
  "Ghosts",
  "Rain",
  "Fire",
  "Mirrors",
  "Windows",
  "Tides",
  "Echoes",
  "Hours",
  "Dreams",
  "Wires",
  "Gardens",
  "Signals",
  "Canyons",
  "Lanterns",
  "Rivers",
  "Streets",
  "Islands",
  "Shadows",
  "Harbors",
];

export const LISTEN_DEVICES = [
  "Living Room",
  "Kitchen Speaker",
  "Bedroom Speaker",
  "Office PC",
  "Car Stereo",
  "Studio Monitors",
  "Pixel 9",
  "Galaxy S25",
  "iPhone 15",
  "Living Room TV",
  "Kitchen Display",
  "Garage Speaker",
  "Patio Speaker",
  "Basement AV",
  "Laptop",
  "Workstation",
  "Tablet",
  "Dorm Speaker",
  "Cabin Bluetooth",
  "Bathroom Speaker",
];

export const LISTEN_CLIENTS = [
  "Jellyfin Web",
  "Finamp",
  "Jellyfin Media Player",
  "Android TV",
  "iOS App",
  "Android App",
  "Symfonium",
  "Findroid",
];

const ARTIST_COUNT = 70;
const ALBUM_COUNT = 100;
const TARGET_LIBRARY_TRACKS = 500;
export const TOTAL_LISTENS = 10_000;

export type CatalogArtist = {
  id: string;
  name: string;
};

export type CatalogAlbum = {
  id: string;
  index: number;
  title: string;
  artistId: string;
  artist: string;
  genre: string;
  year: number;
  /** Track count of the full album, including tracks not in the library. */
  totalTracks: number;
  /** Number of album tracks that are actually present in the library. */
  libraryTrackCount: number;
  coverSeed: number;
  /** Album folder relative to the media root, using forward slashes. */
  folder: string;
};

export type CatalogTrack = {
  id: string;
  albumId: string;
  albumTitle: string;
  albumTrackCount: number;
  artistId: string;
  artist: string;
  genre: string;
  year: number;
  title: string;
  trackNumber: number;
  durationSeconds: number;
  /** File path relative to the media root, using forward slashes. */
  relativePath: string;
};

export type Catalog = {
  albums: CatalogAlbum[];
  tracks: CatalogTrack[];
  artists: CatalogArtist[];
  genres: string[];
  durationBuckets: number[];
};

function cartesian(first: string[], second: string[]): string[] {
  const result: string[] = [];
  for (const a of first) {
    for (const b of second) {
      result.push(`${a} ${b}`);
    }
  }
  return result;
}

const pad = (value: number, length: number) =>
  String(value).padStart(length, "0");

export function buildCatalog(): Catalog {
  const rng = mulberry32(0x5eed2026);

  const artistNames = shuffle(
    cartesian(ARTIST_ADJECTIVES, ARTIST_NOUNS),
    rng,
  ).slice(0, ARTIST_COUNT);
  const albumTitles = shuffle(
    cartesian(ALBUM_ADJECTIVES, ALBUM_NOUNS),
    rng,
  ).slice(0, ALBUM_COUNT);
  const trackTitles = shuffle(
    cartesian(TRACK_ADJECTIVES, TRACK_NOUNS),
    rng,
  ).slice(0, 600);

  const artists: CatalogArtist[] = artistNames.map((name, index) => ({
    id: `artist-${pad(index, 3)}`,
    name,
  }));

  // Every artist gets one album; the remaining albums are handed out
  // round-robin so roughly a third of the artists have multiple albums.
  const albumCounts = artists.map(() => 1);
  const artistOrder = shuffle(artists.map((_, index) => index), rng);
  let assignedAlbums = artists.length;
  for (let cursor = 0; assignedAlbums < ALBUM_COUNT; cursor++) {
    const artistIndex = artistOrder[cursor % artistOrder.length];
    if (albumCounts[artistIndex] < 4) {
      albumCounts[artistIndex]++;
      assignedAlbums++;
    }
  }

  type Skeleton = {
    title: string;
    artistIndex: number;
    genre: string;
    year: number;
    totalTracks: number;
    libraryTrackCount: number;
    isPartial: boolean;
  };

  const skeletons: Skeleton[] = [];
  for (let artistIndex = 0; artistIndex < artists.length; artistIndex++) {
    for (let count = 0; count < albumCounts[artistIndex]; count++) {
      const isSingle = rng() < 0.15;
      const totalTracks = isSingle ? 1 : randInt(rng, 2, 8);
      const isPartial = !isSingle && rng() < 0.22;
      const libraryTrackCount = isPartial
        ? randInt(rng, 1, Math.min(5, totalTracks - 1))
        : totalTracks;
      skeletons.push({
        title: albumTitles[skeletons.length],
        artistIndex,
        genre: GENRES[skeletons.length % GENRES.length],
        year: randInt(rng, 1992, 2025),
        totalTracks,
        libraryTrackCount,
        isPartial,
      });
    }
  }

  // Nudge the album sizes so the library lands at ~500 tracks.
  let libraryTrackTotal = skeletons.reduce(
    (sum, album) => sum + album.libraryTrackCount,
    0,
  );
  for (
    let cursor = 0;
    libraryTrackTotal < TARGET_LIBRARY_TRACKS && cursor < 100_000;
    cursor++
  ) {
    const album = skeletons[cursor % skeletons.length];
    if (!album.isPartial && album.totalTracks > 1 && album.totalTracks < 8) {
      album.totalTracks++;
      album.libraryTrackCount++;
      libraryTrackTotal++;
    }
  }
  for (
    let cursor = 0;
    libraryTrackTotal > TARGET_LIBRARY_TRACKS && cursor < 100_000;
    cursor++
  ) {
    const album = skeletons[cursor % skeletons.length];
    if (!album.isPartial && album.totalTracks > 2) {
      album.totalTracks--;
      album.libraryTrackCount--;
      libraryTrackTotal--;
    }
  }

  const albums: CatalogAlbum[] = [];
  const tracks: CatalogTrack[] = [];
  let trackCursor = 0;

  for (let index = 0; index < skeletons.length; index++) {
    const skeleton = skeletons[index];
    const artist = artists[skeleton.artistIndex];
    const folder = `${artist.name}/${skeleton.year} - ${skeleton.title}`;
    const album: CatalogAlbum = {
      id: `album-${pad(index, 3)}`,
      index,
      title: skeleton.title,
      artistId: artist.id,
      artist: artist.name,
      genre: skeleton.genre,
      year: skeleton.year,
      totalTracks: skeleton.totalTracks,
      libraryTrackCount: skeleton.libraryTrackCount,
      coverSeed: index,
      folder,
    };
    albums.push(album);

    for (
      let trackNumber = 1;
      trackNumber <= skeleton.libraryTrackCount;
      trackNumber++
    ) {
      const title = trackTitles[trackCursor];
      const bucketIndex = Math.min(
        DURATION_BUCKETS.length - 1,
        Math.floor(Math.pow(rng(), 3) * DURATION_BUCKETS.length),
      );
      tracks.push({
        id: `track-${pad(trackCursor, 3)}`,
        albumId: album.id,
        albumTitle: album.title,
        albumTrackCount: skeleton.totalTracks,
        artistId: artist.id,
        artist: artist.name,
        genre: album.genre,
        year: album.year,
        title,
        trackNumber,
        durationSeconds: DURATION_BUCKETS[bucketIndex],
        relativePath: `${folder}/${pad(trackNumber, 2)} - ${title}.mp3`,
      });
      trackCursor++;
    }
  }

  return {
    albums,
    tracks,
    artists,
    genres: [...GENRES],
    durationBuckets: [...DURATION_BUCKETS],
  };
}

export type SeededListen = {
  trackId: string;
  date: string;
  month: number;
  playDuration: number;
  deviceName: string;
  clientName: string;
  playbackMethod: string;
};

const MONTH_DAYS = 28;

export function buildListens(tracks: CatalogTrack[]): SeededListen[] {
  const rng = mulberry32(0xbeef2026);
  const listens: SeededListen[] = [];

  const pad2 = (value: number) => String(value).padStart(2, "0");

  const addListen = (
    track: CatalogTrack,
    month: number,
    kind: "full" | "partial" | "skip",
    forcedDay?: number,
  ) => {
    const day = forcedDay ?? randInt(rng, 1, MONTH_DAYS);
    const hour = randInt(rng, 6, 23);
    const minute = randInt(rng, 0, 59);
    let playDuration: number;
    if (kind === "full") {
      playDuration = track.durationSeconds;
    } else if (kind === "partial") {
      playDuration = Math.round(
        track.durationSeconds * (0.4 + rng() * 0.25),
      );
    } else {
      playDuration = Math.round(
        track.durationSeconds * (0.08 + rng() * 0.18),
      );
    }
    listens.push({
      trackId: track.id,
      date: `2026-${pad2(month + 1)}-${pad2(day)} ${pad2(hour)}:${
        pad2(minute)
      }:00`,
      month,
      playDuration,
      deviceName: pick(LISTEN_DEVICES, rng),
      clientName: pick(LISTEN_CLIENTS, rng),
      playbackMethod: pickWeighted<SeededListen["playbackMethod"]>(
        [["DirectPlay", 60], ["Transcode", 25], ["DirectStream", 15]],
        rng,
      ),
    });
  };

  const order = shuffle(tracks.map((_, index) => index), rng);
  const hero = tracks[order[0]];
  const neverSkipped = order.slice(1, 10).map((index) => tracks[index]);
  const forgotten = order.slice(10, 70).map((index) => tracks[index]);
  const skipped = order.slice(70, 110).map((index) => tracks[index]);

  const protectedIds = new Set([
    hero.id,
    ...neverSkipped.map((track) => track.id),
  ]);
  const forgottenIds = new Set(forgotten.map((track) => track.id));

  // Hero track: ~6-7 full plays every month, so the playback report is complete.
  for (let index = 0; index < 80; index++) {
    addListen(hero, index % 12, "full", 1 + ((index * 5) % MONTH_DAYS));
  }

  for (const track of neverSkipped) {
    const count = randInt(rng, 6, 15);
    for (let index = 0; index < count; index++) {
      addListen(track, randInt(rng, 0, 11), "full");
    }
  }

  // Forgotten favorites: played only in January - May.
  for (const track of forgotten) {
    const fullCount = randInt(rng, 1, 3);
    for (let index = 0; index < fullCount; index++) {
      addListen(track, randInt(rng, 0, 4), "full");
    }
    if (rng() < 0.3) {
      addListen(track, randInt(rng, 0, 4), rng() < 0.5 ? "partial" : "skip");
    }
  }

  for (const track of skipped) {
    const fullCount = randInt(rng, 1, 3);
    const partialCount = randInt(rng, 1, 3);
    const skipCount = randInt(rng, 1, 4);
    for (let index = 0; index < fullCount; index++) {
      addListen(track, randInt(rng, 0, 11), "full");
    }
    for (let index = 0; index < partialCount; index++) {
      addListen(track, randInt(rng, 0, 11), "partial");
    }
    for (let index = 0; index < skipCount; index++) {
      addListen(track, randInt(rng, 0, 11), "skip");
    }
  }

  const fillerPool = tracks.filter((track) => !protectedIds.has(track.id));
  while (listens.length < TOTAL_LISTENS) {
    const track = pick(fillerPool, rng);
    const kind = pickWeighted<"full" | "partial" | "skip">(
      [["full", 62], ["partial", 18], ["skip", 20]],
      rng,
    );
    const month = forgottenIds.has(track.id)
      ? randInt(rng, 0, 4)
      : randInt(rng, 0, 11);
    addListen(track, month, kind);
  }

  return listens;
}

export type CatalogExpectations = {
  trackCount: number;
  albumCount: number;
  artistCount: number;
  genreCount: number;
  listenCount: number;
  topTrackId: string;
  topTrackName: string;
  topTrackArtist: string;
  leastSkippedTrackIds: string[];
  mostSkippedTrackIds: string[];
};

/** Derives the expectations for the generated data without touching Jellyfin. */
export function deriveExpectations(
  catalog: Catalog,
  listens: SeededListen[],
): CatalogExpectations {
  const counters = new Map<
    string,
    { fullPlays: number; partialSkips: number; fullSkips: number }
  >();
  for (const listen of listens) {
    const entry = counters.get(listen.trackId) ?? {
      fullPlays: 0,
      partialSkips: 0,
      fullSkips: 0,
    };
    const track = catalog.tracks.find((candidate) =>
      candidate.id === listen.trackId
    )!;
    const ratio = listen.playDuration / track.durationSeconds;
    if (ratio >= 0.7) entry.fullPlays++;
    else if (ratio >= 0.3) entry.partialSkips++;
    else entry.fullSkips++;
    counters.set(listen.trackId, entry);
  }

  const tracksById = new Map(catalog.tracks.map((track) => [track.id, track]));

  const ranked = [...counters.entries()].sort(([, a], [, b]) =>
    (b.fullPlays + b.partialSkips) - (a.fullPlays + a.partialSkips)
  );
  const topTrack = tracksById.get(ranked[0][0])!;

  const leastSkippedTrackIds = [...counters.entries()]
    .filter(([, value]) =>
      value.fullPlays > 5 && value.partialSkips === 0 && value.fullSkips === 0
    )
    .map(([trackId]) => trackId);

  const mostSkippedTrackIds = [...counters.entries()]
    .filter(([, value]) => value.partialSkips > 0 || value.fullSkips > 0)
    .map(([trackId]) => trackId);

  return {
    trackCount: catalog.tracks.length,
    albumCount: catalog.albums.length,
    artistCount: catalog.artists.length,
    genreCount: catalog.genres.length,
    listenCount: listens.length,
    topTrackId: topTrack.id,
    topTrackName: topTrack.title,
    topTrackArtist: topTrack.artist,
    leastSkippedTrackIds,
    mostSkippedTrackIds,
  };
}
