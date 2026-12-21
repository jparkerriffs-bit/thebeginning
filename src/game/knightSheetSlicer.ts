/**
 * Shared slicer for the tribe Knight sheets. Every tribe sheet in
 * /assets/aistudio/ follows the same 693x762 layout (exported at 2x for HD),
 * so frame boxes can be recovered from the transparent row bands instead of
 * being hand-measured per tribe.
 */

export type SpriteRect = readonly [number, number, number, number];

export interface KnightSheetRects {
  stand: SpriteRect[][];
  idle: SpriteRect[][];
  walk: SpriteRect[][];
  carry_idle: SpriteRect[][];
  carry_walk: SpriteRect[][];
  work: SpriteRect[][];
  attack: SpriteRect[][];
  airborne: SpriteRect[][];
}

// 0  run (20 = 5x4) + stand (5 = 5x1)  |  1  worship general
// 2  carry_walk (20 = 5x4) + carry_idle (5 = 5x1)
// 3  chopping wood / hammering (20 = 5x4)  |  4  victory
// 5  punch (20 = 5x4)  |  6  getting punched  |  7  pushing
// 8-9  lighting wood  |  10  preached  |  11  swimming/drowning
// 12  spin kick (20 = 5x4)  |  13  airborne blast tumble (20 = 5x4)
// 14  ghost  |  15  grab trees  |  16  praying/waving (25)
// 17-18  boat/unlisted  |  19  running scared
// 20-21  relaxed idle (25 + 25 = 50 frames = 5 dirs x 10 sequential frames)
// 22  got lighted
const SHEET_ROW_BANDS: readonly (readonly [number, number])[] = [
  [4, 31],
  [38, 64],
  [69, 96],
  [102, 127],
  [134, 166],
  [171, 198],
  [203, 230],
  [236, 263],
  [268, 293],
  [298, 321],
  [326, 352],
  [359, 379],
  [385, 413],
  [418, 441],
  [446, 473],
  [480, 525],
  [532, 562],
  [567, 591],
  [596, 617],
  [624, 652],
  [657, 685],
  [690, 718],
  [725, 755],
];

export function extractKnightSheetRows(image: HTMLImageElement): SpriteRect[][] {
  const scanCanvas = document.createElement('canvas');
  scanCanvas.width = image.naturalWidth;
  scanCanvas.height = image.naturalHeight;
  const scanContext = scanCanvas.getContext('2d', {
    willReadFrequently: true,
  });
  if (!scanContext) {
    throw new Error('Unable to inspect the tribe Knight sprite sheet.');
  }

  scanContext.drawImage(image, 0, 0);
  const pixels = scanContext.getImageData(
    0,
    0,
    image.naturalWidth,
    image.naturalHeight,
  ).data;

  const scaleX = image.naturalWidth / 693;
  const scaleY = image.naturalHeight / 762;
  const minFrameWidth = Math.max(4, Math.round(4 * scaleX));

  return SHEET_ROW_BANDS.map(([baseRowTop, baseRowBottom]) => {
    const rowTop = Math.max(0, Math.floor(baseRowTop * scaleY));
    const rowBottom = Math.min(
      image.naturalHeight - 1,
      Math.ceil((baseRowBottom + 1) * scaleY) - 1,
    );
    const frames: SpriteRect[] = [];
    let frameLeft = -1;
    let frameTop = rowBottom + 1;
    let frameBottom = rowTop - 1;

    const finishFrame = (right: number) => {
      if (
        frameLeft >= 0 &&
        right - frameLeft >= minFrameWidth &&
        frameBottom >= frameTop
      ) {
        frames.push([
          frameLeft,
          frameTop,
          right - frameLeft,
          frameBottom - frameTop + 1,
        ]);
      }
      frameLeft = -1;
      frameTop = rowBottom + 1;
      frameBottom = rowTop - 1;
    };

    for (let x = 0; x < image.naturalWidth; x++) {
      let columnTop = rowBottom + 1;
      let columnBottom = rowTop - 1;
      for (let y = rowTop; y <= rowBottom; y++) {
        if (pixels[(y * image.naturalWidth + x) * 4 + 3] <= 16) continue;
        columnTop = Math.min(columnTop, y);
        columnBottom = Math.max(columnBottom, y);
      }

      if (columnBottom >= columnTop) {
        if (frameLeft < 0) frameLeft = x;
        frameTop = Math.min(frameTop, columnTop);
        frameBottom = Math.max(frameBottom, columnBottom);
      } else if (frameLeft >= 0) {
        finishFrame(x);
      }
    }

    if (frameLeft >= 0) finishFrame(image.naturalWidth);
    return frames;
  });
}

export function buildKnightSheetRects(
  rows: readonly SpriteRect[][],
): KnightSheetRects {
  // Split a contiguous frame list evenly into 5 directional groups
  // (0: Front, 1: Front-Right, 2: Side-Right, 3: Back-Right, 4: Back).
  const splitContiguous5 = (
    frames: readonly SpriteRect[],
    perDirCount: number,
  ): SpriteRect[][] => {
    const perDir: SpriteRect[][] = [];
    for (let d = 0; d < 5; d++) {
      const slice = frames.slice(d * perDirCount, (d + 1) * perDirCount);
      perDir.push(slice.length > 0 ? slice : frames.slice(0, 1));
    }
    return perDir;
  };

  const row0 = rows[0] ?? [];
  const row2 = rows[2] ?? [];
  const row3 = rows[3] ?? [];
  const row5 = rows[5] ?? [];
  const row12 = rows[12] ?? [];
  const row13 = rows[13] ?? [];
  const idleAll = [...(rows[20] ?? []), ...(rows[21] ?? [])];

  const walk = splitContiguous5(row0.slice(0, 20), 4);
  const stand =
    row0.length >= 25
      ? splitContiguous5(row0.slice(20, 25), 1)
      : walk.map((dirFrames) => [dirFrames[0]]);

  const carryWalk = splitContiguous5(row2.slice(0, 20), 4);
  const carryIdle =
    row2.length >= 25
      ? splitContiguous5(row2.slice(20, 25), 1)
      : carryWalk.map((dirFrames) => [dirFrames[0]]);

  const idlePerDir = Math.max(1, Math.floor(idleAll.length / 5));
  const idle = splitContiguous5(idleAll, idlePerDir);

  const work = splitContiguous5(row3, Math.max(1, Math.floor(row3.length / 5)));

  // Row 5 (punch, 5x4) + Row 12 (spin kick, 5x4) = 8 melee attack frames per dir
  const punch = splitContiguous5(row5, Math.max(1, Math.floor(row5.length / 5)));
  const kick = splitContiguous5(row12, Math.max(1, Math.floor(row12.length / 5)));
  const attack = Array.from({ length: 5 }, (_, d) => [...punch[d], ...kick[d]]);

  const airborne = splitContiguous5(
    row13,
    Math.max(1, Math.floor(row13.length / 5)),
  );

  return {
    stand,
    idle,
    walk,
    carry_idle: carryIdle,
    carry_walk: carryWalk,
    work,
    attack,
    airborne,
  };
}
