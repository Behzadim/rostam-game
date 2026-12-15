// استخراج تمیز، برش دقیق حاشیه خالی، هم‌قدسازی و تراز مرکز ثقل فریم‌های رستم
export const ROSTAM_CLEAN_KEY = "rostam_atlas_clean";
export const FRAME_W = 360;
export const FRAME_H = 320;
export const FOOT_BASELINE_Y = 308;

// مختصات نسبی (0 تا 1) هر حالت روی شیت + قد یکسان‌سازی‌شده برای جلوگیری از لرزش
const ROSTAM_POSES = [
  {
    name: "idle_1",
    sx: 0.32,
    sy: 0.018,
    sw: 0.23,
    sh: 0.306,
    targetH: 218,
    alignByBody: true,
    anchorX: 0.615,
  },
  {
    name: "idle_2",
    sx: 0.25,
    sy: 0.735,
    sw: 0.173,
    sh: 0.248,
    targetH: 210,
    alignByBody: true,
    anchorX: 0.565,
  },
  {
    name: "run_1",
    sx: 0.568,
    sy: 0.025,
    sw: 0.194,
    sh: 0.306,
    targetH: 216,
    alignByBody: true,
    anchorX: 0.575,
    exclude: [{ x: 0.742, y: 0.175, w: 0.03, h: 0.16 }], // حذف گوشه شنل run_2
  },
  {
    name: "run_2",
    sx: 0.742,
    sy: 0.095,
    sw: 0.165,
    sh: 0.245,
    targetH: 216,
    alignByBody: true,
    anchorX: 0.59,
    exclude: [{ x: 0.74, y: 0.095, w: 0.024, h: 0.08 }], // حذف مشت run_1
  },
  {
    name: "attack_1",
    sx: 0.33,
    sy: 0.326,
    sw: 0.182,
    sh: 0.37,
    targetH: 244,
    alignByBody: true,
    anchorX: 0.575,
    exclude: [{ x: 0.328, y: 0.44, w: 0.026, h: 0.13 }], // حذف سر گرز پرتره بزرگ
  },
  {
    name: "attack_2",
    sx: 0.511,
    sy: 0.382,
    sw: 0.252,
    sh: 0.314,
    targetH: 222,
    alignByBody: false,
    anchorX: 0.425,
    exclude: [{ x: 0.72, y: 0.58, w: 0.045, h: 0.12 }], // حذف گردوخاک attack_3
  },
  {
    name: "attack_3",
    sx: 0.722,
    sy: 0.45,
    sw: 0.275,
    sh: 0.248,
    targetH: 204,
    alignByBody: true,
    anchorX: 0.555,
    exclude: [{ x: 0.72, y: 0.448, w: 0.045, h: 0.135 }], // حذف قوس نورانی attack_2
  },
  {
    name: "jump",
    sx: 0.425,
    sy: 0.712,
    sw: 0.162,
    sh: 0.268,
    targetH: 212,
    alignByBody: true,
    anchorX: 0.535,
    exclude: [{ x: 0.528, y: 0.895, w: 0.062, h: 0.09 }], // حذف پای فریم dead
  },
  {
    name: "hurt",
    sx: 0.82,
    sy: 0.788,
    sw: 0.172,
    sh: 0.2,
    targetH: 192,
    alignByBody: true,
    anchorX: 0.525,
  },
  {
    name: "dead",
    sx: 0.532,
    sy: 0.875,
    sw: 0.286,
    sh: 0.112,
    targetH: 88,
    alignByBody: false,
    anchorX: 0.5,
  },
];

// حذف خودکار پس‌زمینه سفید (اگر فایل از قبل شفاف باشد، بدون اتلاف وقت رد می‌شود)
function stripWhiteBackground(ctx, w, h) {
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  if (data[3] < 200) return;

  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgWhite = (idx) => {
    const p = idx * 4;
    return (
      data[p + 3] > 10 &&
      data[p] > 228 &&
      data[p + 1] > 228 &&
      data[p + 2] > 228
    );
  };

  const enqueue = (idx) => {
    if (!visited[idx] && isBgWhite(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueue(x);
    enqueue((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    enqueue(y * w);
    enqueue(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    data[idx * 4 + 3] = 0;

    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) enqueue(idx - 1);
    if (x < w - 1) enqueue(idx + 1);
    if (y > 0) enqueue(idx - w);
    if (y < h - 1) enqueue(idx + w);
  }

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    if (data[p + 3] === 0) continue;
    const r = data[p],
      g = data[p + 1],
      b = data[p + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    if (minC > 246 && maxC - minC <= 6) {
      data[p + 3] = 0;
    }
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (data[p + 3] === 0) continue;

      const hasClearNeighbor =
        data[(idx - 1) * 4 + 3] === 0 ||
        data[(idx + 1) * 4 + 3] === 0 ||
        data[(idx - w) * 4 + 3] === 0 ||
        data[(idx + w) * 4 + 3] === 0;

      if (hasClearNeighbor) {
        const r = data[p],
          g = data[p + 1],
          b = data[p + 2];
        const minC = Math.min(r, g, b);
        const maxC = Math.max(r, g, b);
        if (minC > 195 && maxC - minC < 32) {
          data[p + 3] = Math.round(((255 - minC) / 60) * 140);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

// پیدا کردن دقیق کادر پیکسل‌های واقعی کاراکتر و مرکز ثقل پا و تنه (حذف کامل لرزش افقی و عمودی)
function findOpaqueBounds(ctx, w, h) {
  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { minX: 0, minY: 0, width: w, height: h, bodyCenterX: w / 2 };
  }

  const trimW = maxX - minX + 1;
  const trimH = maxY - minY + 1;

  // محاسبه مرکز افقی بخش ۴۵٪ تا ۹۲٪ ارتفاع (کمر و پاها) تا حرکت شنل یا گرز لرزش ندهد
  const bandTop = minY + Math.floor(trimH * 0.45);
  const bandBottom = minY + Math.floor(trimH * 0.92);
  let sumX = 0;
  let count = 0;

  for (let y = bandTop; y <= bandBottom; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (data[(y * w + x) * 4 + 3] > 28) {
        sumX += x - minX;
        count++;
      }
    }
  }

  const bodyCenterX = count > 0 ? sumX / count : trimW / 2;
  return { minX, minY, width: trimW, height: trimH, bodyCenterX };
}

export function buildRostamAtlasAndAnims(scene, rawTextureKey) {
  if (!scene.textures.exists(ROSTAM_CLEAN_KEY)) {
    const srcImg = scene.textures.get(rawTextureKey).getSourceImage();
    const imgW = srcImg.width;
    const imgH = srcImg.height;

    const sourceCanvas = document.createElement("canvas");
    sourceCanvas.width = imgW;
    sourceCanvas.height = imgH;
    const sctx = sourceCanvas.getContext("2d", { willReadFrequently: true });
    sctx.drawImage(srcImg, 0, 0);
    stripWhiteBackground(sctx, imgW, imgH);

    const stripW = FRAME_W * ROSTAM_POSES.length;
    const canvasTex = scene.textures.createCanvas(
      ROSTAM_CLEAN_KEY,
      stripW,
      FRAME_H,
    );
    const outCtx = canvasTex.getContext();

    const scratch = document.createElement("canvas");
    const scratchCtx = scratch.getContext("2d", { willReadFrequently: true });

    ROSTAM_POSES.forEach((pose, idx) => {
      const px = Math.round(pose.sx * imgW);
      const py = Math.round(pose.sy * imgH);
      const pw = Math.round(pose.sw * imgW);
      const ph = Math.round(pose.sh * imgH);

      scratch.width = pw;
      scratch.height = ph;
      scratchCtx.clearRect(0, 0, pw, ph);
      scratchCtx.drawImage(sourceCanvas, px, py, pw, ph, 0, 0, pw, ph);

      if (pose.exclude) {
        pose.exclude.forEach((ex) => {
          const exX = Math.round(ex.x * imgW) - px;
          const exY = Math.round(ex.y * imgH) - py;
          const exW = Math.round(ex.w * imgW);
          const exH = Math.round(ex.h * imgH);
          scratchCtx.clearRect(exX, exY, exW, exH);
        });
      }

      // برش دقیق حاشیه‌های خالی اطراف کاراکتر در هر فریم
      const bounds = findOpaqueBounds(scratchCtx, pw, ph);

      let drawH = pose.targetH;
      let drawW = (bounds.width / bounds.height) * drawH;

      // حاشیه امن ۴ پیکسلی داخل هر قاب برای جلوگیری از نشت فریم‌های کناری
      const maxW = FRAME_W - 8;
      const maxH = FOOT_BASELINE_Y - 6;
      if (drawW > maxW) {
        const ratio = maxW / drawW;
        drawW *= ratio;
        drawH *= ratio;
      }
      if (drawH > maxH) {
        const ratio = maxH / drawH;
        drawW *= ratio;
        drawH *= ratio;
      }

      const finalW = Math.round(drawW);
      const finalH = Math.round(drawH);
      const slotX = idx * FRAME_W;
      const centerX = slotX + FRAME_W / 2;
      const anchorRatio = pose.alignByBody
        ? bounds.bodyCenterX / bounds.width
        : pose.anchorX;

      let destX = Math.round(centerX - finalW * anchorRatio);
      const destY = Math.round(FOOT_BASELINE_Y - finalH);

      destX = Math.max(
        slotX + 4,
        Math.min(slotX + FRAME_W - finalW - 4, destX),
      );

      outCtx.drawImage(
        scratch,
        bounds.minX,
        bounds.minY,
        bounds.width,
        bounds.height,
        destX,
        destY,
        finalW,
        finalH,
      );
      canvasTex.add(pose.name, 0, slotX, 0, FRAME_W, FRAME_H);
    });

    canvasTex.refresh();
  }

  const ensureAnim = (key, config) => {
    if (!scene.anims.exists(key)) {
      scene.anims.create({ key, ...config });
    }
  };

  ensureAnim("rostam_idle", {
    frames: [{ key: ROSTAM_CLEAN_KEY, frame: "idle_1" }],
    frameRate: 1,
    repeat: -1,
  });

  ensureAnim("rostam_run", {
    frames: [
      { key: ROSTAM_CLEAN_KEY, frame: "run_1" },
      { key: ROSTAM_CLEAN_KEY, frame: "run_2" },
    ],
    frameRate: 6,
    repeat: -1,
  });

  ensureAnim("rostam_jump", {
    frames: [{ key: ROSTAM_CLEAN_KEY, frame: "jump" }],
    frameRate: 1,
    repeat: 0,
  });

  ensureAnim("rostam_attack", {
    frames: [
      { key: ROSTAM_CLEAN_KEY, frame: "attack_1", duration: 95 },
      { key: ROSTAM_CLEAN_KEY, frame: "attack_2", duration: 135 },
      { key: ROSTAM_CLEAN_KEY, frame: "attack_3", duration: 120 },
      { key: ROSTAM_CLEAN_KEY, frame: "idle_2", duration: 75 },
    ],
    repeat: 0,
  });

  ensureAnim("rostam_hurt", {
    frames: [{ key: ROSTAM_CLEAN_KEY, frame: "hurt" }],
    frameRate: 1,
    repeat: 0,
  });

  ensureAnim("rostam_dead", {
    frames: [{ key: ROSTAM_CLEAN_KEY, frame: "dead" }],
    frameRate: 1,
    repeat: 0,
  });
}
