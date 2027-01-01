import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { deflateSync } from "node:zlib";
import type { Catalog } from "./catalog.ts";

const execFileAsync = promisify(execFile);

const CRC_TABLE = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < data.length; index++) {
    crc = CRC_TABLE[(crc ^ data[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function hslToRgb(
  hue: number,
  saturation: number,
  lightness: number,
): [number, number, number] {
  const h = (((hue % 360) + 360) % 360) / 360;
  const hueToRgb = (p: number, q: number, t: number) => {
    let value = t;
    if (value < 0) value += 1;
    if (value > 1) value -= 1;
    if (value < 1 / 6) return p + (q - p) * 6 * value;
    if (value < 1 / 2) return q;
    if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
    return p;
  };
  const q = lightness < 0.5
    ? lightness * (1 + saturation)
    : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  return [
    Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
    Math.round(hueToRgb(p, q, h) * 255),
    Math.round(hueToRgb(p, q, h - 1 / 3) * 255),
  ];
}

/** Generates a distinct 320x320 PNG cover for every album seed. */
export function createCoverPng(seed: number, size = 320): Buffer {
  const baseHue = (seed * 137.508) % 360;
  const accentHue = (baseHue + 90 + ((seed * 53) % 180)) % 360;
  const shadeHue = (baseHue + 210) % 360;
  const colorA = hslToRgb(baseHue, 0.55, 0.38);
  const colorB = hslToRgb(accentHue, 0.65, 0.58);
  const colorC = hslToRgb(shadeHue, 0.75, 0.72);
  const pattern = seed % 4;

  const stride = size * 3 + 1;
  const raw = Buffer.alloc(stride * size);

  const mix = (
    first: [number, number, number],
    second: [number, number, number],
    amount: number,
  ): [number, number, number] => [
    Math.round(first[0] + (second[0] - first[0]) * amount),
    Math.round(first[1] + (second[1] - first[1]) * amount),
    Math.round(first[2] + (second[2] - first[2]) * amount),
  ];

  for (let y = 0; y < size; y++) {
    const rowOffset = y * stride;
    raw[rowOffset] = 0;
    const normalizedY = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const normalizedX = x / (size - 1);
      let color: [number, number, number];

      if (pattern === 0) {
        color = mix(colorA, colorB, (normalizedX + normalizedY) / 2);
        if (Math.hypot(normalizedX - 0.5, normalizedY - 0.5) < 0.24) {
          color = colorC;
        }
      } else if (pattern === 1) {
        color = normalizedX < 0.5 ? colorA : colorB;
        if (normalizedY > 0.38 && normalizedY < 0.62) color = colorC;
      } else if (pattern === 2) {
        const stripe = Math.floor((normalizedX + normalizedY * 0.6) * 10);
        color = stripe % 2 === 0 ? colorA : colorB;
        if (Math.hypot(normalizedX - 0.7, normalizedY - 0.3) < 0.14) {
          color = colorC;
        }
      } else {
        color = (normalizedX < 0.5) === (normalizedY < 0.5) ? colorA : colorB;
        if (
          Math.abs(normalizedX - 0.5) + Math.abs(normalizedY - 0.5) < 0.28
        ) {
          color = colorC;
        }
      }

      const shade = 1 - normalizedY * 0.18;
      const offset = rowOffset + 1 + x * 3;
      raw[offset] = Math.min(255, Math.round(color[0] * shade));
      raw[offset + 1] = Math.min(255, Math.round(color[1] * shade));
      raw[offset + 2] = Math.min(255, Math.round(color[2] * shade));
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // color type: truecolor RGB
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function syncsafe(value: number): Buffer {
  return Buffer.from([
    (value >>> 21) & 0x7f,
    (value >>> 14) & 0x7f,
    (value >>> 7) & 0x7f,
    value & 0x7f,
  ]);
}

function id3Frame(id: string, data: Buffer): Buffer {
  const header = Buffer.alloc(10);
  header.write(id, 0, "ascii");
  header.writeUInt32BE(data.length, 4);
  return Buffer.concat([header, data]);
}

function textFrame(id: string, text: string): Buffer {
  return id3Frame(
    id,
    Buffer.concat([Buffer.from([0]), Buffer.from(text, "latin1")]),
  );
}

function apicFrame(cover: Buffer): Buffer {
  return id3Frame(
    "APIC",
    Buffer.concat([
      Buffer.from([0]), // ISO-8859-1 text encoding
      Buffer.from("image/png\0", "ascii"),
      Buffer.from([3]), // picture type: front cover
      Buffer.from("\0", "ascii"), // empty description
      cover,
    ]),
  );
}

export type Mp3Tags = {
  title: string;
  artist: string;
  albumArtist: string;
  album: string;
  genre: string;
  year: number;
  trackNumber: number;
  trackTotal: number;
};

/** Prepends an ID3v2.3 tag (with embedded cover) to a raw MP3 stream. */
export function tagMp3(audio: Buffer, tags: Mp3Tags, cover: Buffer): Buffer {
  const frames = Buffer.concat([
    textFrame("TIT2", tags.title),
    textFrame("TPE1", tags.artist),
    textFrame("TPE2", tags.albumArtist),
    textFrame("TALB", tags.album),
    textFrame("TCON", tags.genre),
    textFrame("TYER", String(tags.year)),
    textFrame("TRCK", `${tags.trackNumber}/${tags.trackTotal}`),
    apicFrame(cover),
  ]);
  return Buffer.concat([
    Buffer.from("ID3\x03\x00\x00", "latin1"),
    syncsafe(frames.length),
    frames,
    audio,
  ]);
}

export async function findFfmpeg(): Promise<string> {
  const candidates = [process.env.FFMPEG_PATH, "ffmpeg"].filter(
    (candidate): candidate is string => !!candidate,
  );
  for (const candidate of candidates) {
    try {
      await execFileAsync(candidate, ["-version"]);
      return candidate;
    } catch {
      // try the next candidate
    }
  }
  throw new Error(
    "ffmpeg is required to generate the real-Jellyfin test media (install it or set FFMPEG_PATH)",
  );
}

async function generateBaseMp3(
  ffmpeg: string,
  durationSeconds: number,
  outputPath: string,
): Promise<void> {
  const frequency = 160 + ((durationSeconds * 7) % 420);
  await execFileAsync(ffmpeg, [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=${frequency}:sample_rate=8000:duration=${durationSeconds}`,
    "-ac",
    "1",
    "-ar",
    "8000",
    "-c:a",
    "libmp3lame",
    "-b:a",
    "8k",
    "-id3v2_version",
    "0",
    "-write_id3v1",
    "0",
    "-write_xing",
    "0",
    outputPath,
  ]);
}

/**
 * Writes the generated library (MP3 files, covers) into `<workDir>/media`.
 * Returns the path to the media root.
 */
export async function writeMediaLibrary(
  catalog: Catalog,
  workDir: string,
  ffmpeg: string,
): Promise<string> {
  const mediaDir = join(workDir, "media");
  const basesDir = join(workDir, "bases");
  mkdirSync(mediaDir, { recursive: true });
  mkdirSync(basesDir, { recursive: true });

  const baseFiles = new Map<number, Buffer>();
  const durations = [
    ...new Set(catalog.tracks.map((track) => track.durationSeconds)),
  ].sort((a, b) => a - b);
  const queue = [...durations];
  const worker = async () => {
    for (;;) {
      const duration = queue.shift();
      if (duration === undefined) return;
      const outputPath = join(basesDir, `base-${duration}.mp3`);
      await generateBaseMp3(ffmpeg, duration, outputPath);
      baseFiles.set(duration, readFileSync(outputPath));
    }
  };
  await Promise.all(Array.from({ length: 6 }, () => worker()));

  const covers = new Map<string, Buffer>();
  for (const album of catalog.albums) {
    const cover = createCoverPng(album.coverSeed);
    covers.set(album.id, cover);
    const folder = join(mediaDir, ...album.folder.split("/"));
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "cover.png"), cover);
  }

  for (const track of catalog.tracks) {
    const audio = baseFiles.get(track.durationSeconds);
    const cover = covers.get(track.albumId);
    if (!audio || !cover) {
      throw new Error(`Missing base audio or cover for ${track.id}`);
    }
    const mp3 = tagMp3(
      audio,
      {
        title: track.title,
        artist: track.artist,
        albumArtist: track.artist,
        album: track.albumTitle,
        genre: track.genre,
        year: track.year,
        trackNumber: track.trackNumber,
        trackTotal: track.albumTrackCount,
      },
      cover,
    );
    const target = join(mediaDir, ...track.relativePath.split("/"));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, mp3);
  }

  rmSync(basesDir, { recursive: true, force: true });
  return mediaDir;
}
