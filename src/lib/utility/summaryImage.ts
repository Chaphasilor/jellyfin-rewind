export type SummaryImageStat = {
  label: string;
  value?: string;
  sub?: string;
};

export type SummaryImageDelta = {
  moreStreams: number;
  moreTracks: number;
  moreArtists: number;
  moreAlbums: number;
};

export type SummaryImageData = {
  userName?: string;
  year?: number;
  totalMinutes: number;
  numericStats: SummaryImageStat[];
  mediumStats: SummaryImageStat[];
  topTrack?: { name?: string; artists?: string; imageSrc?: string };
  topArtist?: { name?: string; imageSrc?: string };
  mostSuccessive?: { name?: string; artists?: string; imageSrc?: string };
  delta?: SummaryImageDelta;
  avatarSrc?: string;
  backgroundSrc?: string;
};

const CANVAS_WIDTH = 1080;
const CANVAS_FONT = "Quicksand, sans-serif";

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
  radius = 0,
) {
  ctx.save();
  if (radius > 0) {
    roundRectPath(ctx, x, y, width, height, radius);
    ctx.clip();
  }
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.max(width / iw, height / ih);
  const sw = width / scale;
  const sh = height / scale;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, width, height);
  ctx.restore();
}

function drawContainedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
  padding: number,
) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const maxW = width - padding * 2;
  const maxH = height - padding * 2;
  const scale = Math.min(maxW / iw, maxH / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, x + (width - dw) / 2, y + (height - dh) / 2, dw, dh);
}

function fitCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (
    trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth
  ) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trimEnd()}…`;
}

function drawCanvasTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  fill = "rgba(0, 0, 0, 0.28)",
) {
  roundRectPath(ctx, x, y, width, height, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 4;
  ctx.stroke();
}

async function loadDrawableImage(src: string | null | undefined) {
  if (!src) return null;
  const load = (url: string) =>
    new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  if (src.startsWith("data:") || src.startsWith("blob:")) {
    return load(src);
  }
  try {
    const response = await fetch(src);
    if (!response.ok) return null;
    const objectUrl = URL.createObjectURL(await response.blob());
    try {
      return await load(objectUrl);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch (error) {
    console.warn(`Failed to load image for export:`, error);
    return null;
  }
}

function formatCount(value: number | string | undefined) {
  return (
    value?.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") ??
      "0"
  );
}

export function summaryImageFilename(data: SummaryImageData) {
  const safeName = (data.userName ?? "rewind")
    .replace(/[^a-z0-9_-]+/gi, "-")
    .replace(/^-+|-+$/g, "") || "rewind";
  return `jellyfin-rewind-summary-${data.year ?? "rewind"}-${safeName}.png`;
}

function triggerImageDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function renderSummaryImage(data: SummaryImageData) {
  await document.fonts.load(`700 48px Quicksand`).catch(() => undefined);
  await document.fonts.load(`500 28px Quicksand`).catch(() => undefined);
  await document.fonts.ready;

  const innerX = 56;
  const innerW = CANVAS_WIDTH - innerX * 2;
  const gap = 28;
  const headerH = 84;
  const logoH = 128;
  const heroH = 176;
  const imageRowH = 392;
  const smallRowH = 112;
  const mediumRowH = 118;
  const successiveRowH = 112;
  const deltaRowH = 126;

  const smallCols = Math.max(1, Math.min(4, data.numericStats.length));
  const smallRows = Math.ceil(data.numericStats.length / smallCols);
  const smallBlockH = smallRows * smallRowH +
    Math.max(0, smallRows - 1) * 18;
  const mediumCols = Math.max(1, Math.min(2, data.mediumStats.length));
  const mediumRows = Math.ceil(data.mediumStats.length / mediumCols);
  const mediumBlockH = mediumRows * mediumRowH +
    Math.max(0, mediumRows - 1) * 18;

  let contentBottom = 52;
  contentBottom += headerH + gap;
  contentBottom += logoH + gap;
  contentBottom += heroH + gap;
  contentBottom += imageRowH + gap;
  if (data.numericStats.length) contentBottom += smallBlockH + gap;
  if (data.mediumStats.length) contentBottom += mediumBlockH + gap;
  if (data.mostSuccessive) contentBottom += successiveRowH + gap;
  if (data.delta) contentBottom += deltaRowH + gap;
  const height = contentBottom + 56;

  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#030b13";
  ctx.fillRect(0, 0, CANVAS_WIDTH, height);

  const backgroundImg = await loadDrawableImage(data.backgroundSrc);
  if (backgroundImg) {
    const blurCanvas = document.createElement("canvas");
    blurCanvas.width = 64;
    blurCanvas.height = Math.max(64, Math.round(64 * height / CANVAS_WIDTH));
    const blurCtx = blurCanvas.getContext("2d");
    if (blurCtx) {
      drawCoverImage(
        blurCtx,
        backgroundImg,
        0,
        0,
        blurCanvas.width,
        blurCanvas.height,
      );
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.drawImage(blurCanvas, 0, 0, CANVAS_WIDTH, height);
      ctx.restore();
    }
  }
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "rgba(3, 11, 19, 0.35)");
  gradient.addColorStop(0.45, "rgba(3, 11, 19, 0.8)");
  gradient.addColorStop(1, "rgba(3, 11, 19, 0.96)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CANVAS_WIDTH, height);

  let avatarImg = await loadDrawableImage(data.avatarSrc);
  let avatarIsIcon = false;
  if (!avatarImg) {
    avatarImg = await loadDrawableImage("/media/jellyfin-rewind-icon.png");
    avatarIsIcon = true;
  }

  let cursorY = 52;

  if (avatarImg) {
    const avatarSize = 84;
    const cx = innerX + avatarSize / 2;
    const cy = cursorY + avatarSize / 2;
    ctx.save();
    roundRectPath(ctx, innerX, cursorY, avatarSize, avatarSize, avatarSize / 2);
    ctx.clip();
    ctx.fillStyle = "#0b1723";
    ctx.fillRect(innerX, cursorY, avatarSize, avatarSize);
    if (avatarIsIcon) {
      drawContainedImage(
        ctx,
        avatarImg,
        innerX,
        cursorY,
        avatarSize,
        avatarSize,
        16,
      );
    } else {
      drawCoverImage(ctx, avatarImg, innerX, cursorY, avatarSize, avatarSize);
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(0, 164, 220, 0.7)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, avatarSize / 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  const headerTextX = innerX + 84 + 24;
  const headerTextMaxW = innerW - 84 - 24;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 34px ${CANVAS_FONT}`;
  ctx.fillText(
    fitCanvasText(ctx, data.userName ?? "", headerTextMaxW),
    headerTextX,
    cursorY + 29,
  );
  ctx.fillStyle = "#9ca3af";
  ctx.font = `500 26px ${CANVAS_FONT}`;
  ctx.fillText(
    fitCanvasText(
      ctx,
      `Jellyfin Rewind ${data.year ?? ""} Report`,
      headerTextMaxW,
    ),
    headerTextX,
    cursorY + 66,
  );
  cursorY += headerH + gap;

  const logoImg = await loadDrawableImage("/jellyfin/banner-dark.svg");
  if (logoImg) {
    drawContainedImage(
      ctx,
      logoImg,
      (CANVAS_WIDTH - 420) / 2,
      cursorY,
      420,
      108,
      0,
    );
  }
  cursorY += logoH + gap;

  ctx.textAlign = "center";
  ctx.fillStyle = "#00A4DC";
  ctx.font = `700 116px ${CANVAS_FONT}`;
  ctx.fillText(
    formatCount(data.totalMinutes),
    CANVAS_WIDTH / 2,
    cursorY + 64,
  );
  ctx.fillStyle = "#e5e7eb";
  ctx.font = `500 36px ${CANVAS_FONT}`;
  ctx.fillText(
    `minutes listened in ${data.year ?? ""}`,
    CANVAS_WIDTH / 2,
    cursorY + 146,
  );
  cursorY += heroH + gap;

  const imageGap = 24;
  const imageTileW = (innerW - imageGap) / 2;
  const drawImageTile = (
    x: number,
    label: string,
    img: HTMLImageElement | null,
    title: string,
    subtitle?: string,
  ) => {
    drawCanvasTile(ctx, x, cursorY, imageTileW, imageRowH);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#d1d5db";
    ctx.font = `500 24px ${CANVAS_FONT}`;
    ctx.fillText(label, x + imageTileW / 2, cursorY + 44);
    const imageSize = 196;
    const imageX = x + (imageTileW - imageSize) / 2;
    const imageY = cursorY + 76;
    if (img) {
      drawCoverImage(ctx, img, imageX, imageY, imageSize, imageSize, 16);
    } else {
      drawCanvasTile(
        ctx,
        imageX,
        imageY,
        imageSize,
        imageSize,
        "rgba(0, 164, 220, 0.12)",
      );
    }
    ctx.fillStyle = "#00A4DC";
    ctx.font = `700 30px ${CANVAS_FONT}`;
    ctx.fillText(
      fitCanvasText(ctx, title, imageTileW - 44),
      x + imageTileW / 2,
      cursorY + 318,
    );
    if (subtitle) {
      ctx.fillStyle = "#9ca3af";
      ctx.font = `500 22px ${CANVAS_FONT}`;
      ctx.fillText(
        fitCanvasText(ctx, subtitle, imageTileW - 44),
        x + imageTileW / 2,
        cursorY + 356,
      );
    }
  };

  const topTrackImg = await loadDrawableImage(data.topTrack?.imageSrc);
  const topArtistImg = await loadDrawableImage(data.topArtist?.imageSrc);
  drawImageTile(
    innerX,
    "Top Track",
    topTrackImg,
    data.topTrack?.name ?? "—",
    data.topTrack?.artists,
  );
  drawImageTile(
    innerX + imageTileW + imageGap,
    "Top Artist",
    topArtistImg,
    data.topArtist?.name ?? "—",
  );
  cursorY += imageRowH + gap;

  if (data.numericStats.length) {
    const smallGap = 18;
    for (let row = 0; row < smallRows; row++) {
      const rowStats = data.numericStats.slice(
        row * smallCols,
        row * smallCols + smallCols,
      );
      const smallW = (innerW - smallGap * (rowStats.length - 1)) /
        rowStats.length;
      const rowY = cursorY + row * (smallRowH + smallGap);
      rowStats.forEach((stat, index) => {
        const x = innerX + index * (smallW + smallGap);
        drawCanvasTile(ctx, x, rowY, smallW, smallRowH, "rgba(0, 0, 0, 0.24)");
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#00A4DC";
        ctx.font = `700 36px ${CANVAS_FONT}`;
        ctx.fillText(
          fitCanvasText(ctx, stat.value ?? "", smallW - 20),
          x + smallW / 2,
          rowY + 44,
        );
        ctx.fillStyle = "#d1d5db";
        ctx.font = `500 22px ${CANVAS_FONT}`;
        ctx.fillText(
          fitCanvasText(ctx, stat.label, smallW - 20),
          x + smallW / 2,
          rowY + 84,
        );
      });
    }
    cursorY += smallBlockH + gap;
  }

  if (data.mediumStats.length) {
    const mediumGap = 18;
    for (let row = 0; row < mediumRows; row++) {
      const rowStats = data.mediumStats.slice(
        row * mediumCols,
        row * mediumCols + mediumCols,
      );
      const mediumW = (innerW - mediumGap * (rowStats.length - 1)) /
        rowStats.length;
      const rowY = cursorY + row * (mediumRowH + mediumGap);
      rowStats.forEach((stat, index) => {
        const x = innerX + index * (mediumW + mediumGap);
        drawCanvasTile(
          ctx,
          x,
          rowY,
          mediumW,
          mediumRowH,
          "rgba(0, 0, 0, 0.24)",
        );
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#d1d5db";
        ctx.font = `500 21px ${CANVAS_FONT}`;
        ctx.fillText(
          fitCanvasText(ctx, stat.label, mediumW - 24),
          x + mediumW / 2,
          rowY + 30,
        );
        ctx.fillStyle = "#00A4DC";
        ctx.font = `700 28px ${CANVAS_FONT}`;
        ctx.fillText(
          fitCanvasText(ctx, stat.value ?? "", mediumW - 24),
          x + mediumW / 2,
          rowY + (stat.sub ? 66 : 72),
        );
        if (stat.sub) {
          ctx.fillStyle = "#9ca3af";
          ctx.font = `500 19px ${CANVAS_FONT}`;
          ctx.fillText(
            fitCanvasText(ctx, stat.sub, mediumW - 24),
            x + mediumW / 2,
            rowY + 96,
          );
        }
      });
    }
    cursorY += mediumBlockH + gap;
  }

  if (data.mostSuccessive) {
    drawCanvasTile(ctx, innerX, cursorY, innerW, successiveRowH);
    const imgSize = 84;
    const imgX = innerX + 20;
    const imgY = cursorY + (successiveRowH - imgSize) / 2;
    const successiveImg = await loadDrawableImage(data.mostSuccessive.imageSrc);
    if (successiveImg) {
      drawCoverImage(ctx, successiveImg, imgX, imgY, imgSize, imgSize, 12);
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const textX = imgX + imgSize + 24;
    const textMaxW = innerX + innerW - textX - 20;
    ctx.fillStyle = "#d1d5db";
    ctx.font = `500 21px ${CANVAS_FONT}`;
    ctx.fillText(
      fitCanvasText(ctx, "Most Successive Streams", textMaxW),
      textX,
      cursorY + 28,
    );
    ctx.fillStyle = "#00A4DC";
    ctx.font = `700 30px ${CANVAS_FONT}`;
    ctx.fillText(
      fitCanvasText(ctx, data.mostSuccessive.name ?? "—", textMaxW),
      textX,
      cursorY + 60,
    );
    ctx.fillStyle = "#9ca3af";
    ctx.font = `500 21px ${CANVAS_FONT}`;
    ctx.fillText(
      fitCanvasText(ctx, data.mostSuccessive.artists ?? "", textMaxW),
      textX,
      cursorY + 90,
    );
    cursorY += successiveRowH + gap;
  }

  if (data.delta) {
    drawCanvasTile(
      ctx,
      innerX,
      cursorY,
      innerW,
      deltaRowH,
      "rgba(0, 0, 0, 0.24)",
    );
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#e5e7eb";
    ctx.font = `600 26px ${CANVAS_FONT}`;
    if (data.delta.moreStreams > 0) {
      const label = `${
        formatCount(Math.round(data.delta.moreStreams))
      } more streams than last year`;
      ctx.fillText(
        fitCanvasText(ctx, label, innerW - 48),
        CANVAS_WIDTH / 2,
        cursorY + 34,
      );
    }
    const deltaItems = [
      { value: data.delta.moreTracks, label: "more tracks" },
      { value: data.delta.moreArtists, label: "more artists" },
      { value: data.delta.moreAlbums, label: "more albums" },
    ];
    deltaItems.forEach((item, index) => {
      const cx = innerX + (innerW * (index + 0.5)) / deltaItems.length;
      ctx.fillStyle = "#00A4DC";
      ctx.font = `700 30px ${CANVAS_FONT}`;
      ctx.fillText(formatCount(Math.round(item.value)), cx, cursorY + 74);
      ctx.fillStyle = "#d1d5db";
      ctx.font = `500 20px ${CANVAS_FONT}`;
      ctx.fillText(item.label, cx, cursorY + 104);
    });
    cursorY += deltaRowH + gap;
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#6b7280";
  ctx.font = `500 22px ${CANVAS_FONT}`;
  ctx.fillText(
    `Jellyfin Rewind ${data.year ?? ""} · jellyfin-rewind.chaphasilor.xyz`,
    CANVAS_WIDTH / 2,
    height - 30,
  );

  return await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export async function downloadSummaryImage(data: SummaryImageData) {
  const blob = await renderSummaryImage(data);
  if (!blob) {
    console.warn(`Couldn't render summary image`);
    return;
  }
  triggerImageDownload(blob, summaryImageFilename(data));
}

export async function shareSummaryImage(data: SummaryImageData) {
  const blob = await renderSummaryImage(data);
  if (!blob) {
    console.warn(`Couldn't render summary image`);
    return;
  }
  const filename = summaryImageFilename(data);
  const file = new File([blob], filename, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: `Jellyfin Rewind ${data.year ?? ""}`,
        text: `My Jellyfin Rewind ${data.year ?? ""}`,
      });
      return;
    } catch (error) {
      if ((error as DOMException)?.name === "AbortError") return;
    }
  }
  triggerImageDownload(blob, filename);
}
