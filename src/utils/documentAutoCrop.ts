export interface AutoCropResult {
  dataUrl: string;
  cropped: boolean;
  angleDeg: number;
}

interface Point2D {
  x: number;
  y: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for auto-crop'));
    img.src = src;
  });
}

function computeOtsuThreshold(values: Uint8Array): number {
  const hist = new Int32Array(256);
  for (let i = 0; i < values.length; i++) {
    hist[values[i]]++;
  }
  const total = values.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];

  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const betweenVar = wB * wF * (mB - mF) * (mB - mF);
    if (betweenVar > maxVar) {
      maxVar = betweenVar;
      threshold = t;
    }
  }
  return threshold;
}

function largestBrightComponentPoints(
  mask: Uint8Array,
  width: number,
  height: number
): Point2D[] {
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let bestCount = 0;
  let bestMaskIndices: number[] = [];

  // Prefer components touching the central area of the image
  const cxMin = Math.floor(width * 0.2);
  const cxMax = Math.floor(width * 0.8);
  const cyMin = Math.floor(height * 0.2);
  const cyMax = Math.floor(height * 0.8);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const startIdx = y * width + x;
      if (mask[startIdx] === 0 || visited[startIdx] === 1) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = startIdx;
      visited[startIdx] = 1;
      const component: number[] = [];
      let centerHits = 0;

      while (head < tail) {
        const idx = queue[head++];
        component.push(idx);
        const px = idx % width;
        const py = (idx - px) / width;
        if (px >= cxMin && px <= cxMax && py >= cyMin && py <= cyMax) {
          centerHits++;
        }

        if (px > 0) {
          const n = idx - 1;
          if (mask[n] === 1 && visited[n] === 0) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (px < width - 1) {
          const n = idx + 1;
          if (mask[n] === 1 && visited[n] === 0) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (py > 0) {
          const n = idx - width;
          if (mask[n] === 1 && visited[n] === 0) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (py < height - 1) {
          const n = idx + width;
          if (mask[n] === 1 && visited[n] === 0) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }

      const score = component.length + centerHits * 2;
      if (centerHits > 0 && score > bestCount) {
        bestCount = score;
        bestMaskIndices = component;
      }
    }
  }

  if (bestMaskIndices.length === 0) return [];

  // Extract boundary pixels of the chosen component
  const compSet = new Uint8Array(width * height);
  for (const idx of bestMaskIndices) compSet[idx] = 1;

  const boundary: Point2D[] = [];
  for (const idx of bestMaskIndices) {
    const px = idx % width;
    const py = (idx - px) / width;
    const isBorder =
      px === 0 ||
      px === width - 1 ||
      py === 0 ||
      py === height - 1 ||
      compSet[idx - 1] === 0 ||
      compSet[idx + 1] === 0 ||
      compSet[idx - width] === 0 ||
      compSet[idx + width] === 0;
    if (isBorder) {
      boundary.push({ x: px, y: py });
    }
  }

  return boundary;
}

function convexHull(points: Point2D[]): Point2D[] {
  if (points.length <= 3) return points;
  const sorted = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
  const cross = (o: Point2D, a: Point2D, b: Point2D) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: Point2D[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: Point2D[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function polygonArea(pts: Point2D[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(area) / 2;
}

function detectDocumentQuad(
  data: Uint8ClampedArray,
  width: number,
  height: number
): [Point2D, Point2D, Point2D, Point2D] | null {
  const n = width * height;
  const scoreMap = new Uint8Array(n);

  // Paper brightness metric: high luminance, penalized by strong color saturation
  for (let i = 0; i < n; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const val = Math.max(0, Math.min(255, Math.round(lum - 0.35 * sat)));
    scoreMap[i] = val;
  }

  // Compare center mean vs outer border mean to confirm lighter paper on darker background
  let borderSum = 0;
  let borderCount = 0;
  let centerSum = 0;
  let centerCount = 0;
  const marginX = Math.max(2, Math.floor(width * 0.06));
  const marginY = Math.max(2, Math.floor(height * 0.06));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = scoreMap[y * width + x];
      if (x < marginX || x >= width - marginX || y < marginY || y >= height - marginY) {
        borderSum += v;
        borderCount++;
      } else if (
        x > width * 0.3 &&
        x < width * 0.7 &&
        y > height * 0.3 &&
        y < height * 0.7
      ) {
        centerSum += v;
        centerCount++;
      }
    }
  }

  const borderMean = borderCount > 0 ? borderSum / borderCount : 0;
  const centerMean = centerCount > 0 ? centerSum / centerCount : 0;
  if (centerMean - borderMean < 14) {
    return null;
  }

  const otsu = computeOtsuThreshold(scoreMap);
  const threshold = Math.max(otsu, Math.round((borderMean + centerMean) * 0.48));

  const mask = new Uint8Array(n);
  let foregroundCount = 0;
  for (let i = 0; i < n; i++) {
    if (scoreMap[i] >= threshold) {
      mask[i] = 1;
      foregroundCount++;
    }
  }

  const fgRatio = foregroundCount / n;
  if (fgRatio < 0.12 || fgRatio > 0.93) {
    return null;
  }

  const boundary = largestBrightComponentPoints(mask, width, height);
  if (boundary.length < 24) return null;

  const hull = convexHull(boundary);
  if (hull.length < 4) return null;

  // Find extreme quadrilateral corners on the convex hull
  let tl = hull[0];
  let tr = hull[0];
  let br = hull[0];
  let bl = hull[0];
  let minSum = Infinity;
  let maxSum = -Infinity;
  let minDiff = Infinity;
  let maxDiff = -Infinity;

  for (const p of hull) {
    const sum = p.x + p.y;
    const diff = p.x - p.y;
    if (sum < minSum) {
      minSum = sum;
      tl = p;
    }
    if (sum > maxSum) {
      maxSum = sum;
      br = p;
    }
    if (diff > maxDiff) {
      maxDiff = diff;
      tr = p;
    }
    if (diff < minDiff) {
      minDiff = diff;
      bl = p;
    }
  }

  const quad: [Point2D, Point2D, Point2D, Point2D] = [tl, tr, br, bl];
  const area = polygonArea(quad);
  const imgArea = width * height;
  if (area < imgArea * 0.14 || area > imgArea * 0.94) {
    return null;
  }

  const dist = (a: Point2D, b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y);
  const topW = dist(tl, tr);
  const bottomW = dist(bl, br);
  const leftH = dist(tl, bl);
  const rightH = dist(tr, br);

  if (
    Math.min(topW, bottomW) < width * 0.2 ||
    Math.min(leftH, rightH) < height * 0.2
  ) {
    return null;
  }

  return quad;
}

function estimateSkewAngleDeg(
  data: Uint8ClampedArray,
  width: number,
  height: number
): number {
  const lum = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    lum[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }

  // Collect strong vertical-gradient edge points (horizontal text/table lines)
  const edgePoints: Array<{ x: number; y: number }> = [];
  const step = 2;
  const xMin = Math.floor(width * 0.1);
  const xMax = Math.floor(width * 0.9);
  const yMin = Math.floor(height * 0.1);
  const yMax = Math.floor(height * 0.9);

  for (let y = yMin; y < yMax - 1; y += step) {
    for (let x = xMin; x < xMax; x += step) {
      const gy = Math.abs(lum[(y + 1) * width + x] - lum[(y - 1) * width + x]);
      if (gy > 26) {
        edgePoints.push({ x: x - width / 2, y: y - height / 2 });
      }
    }
  }

  if (edgePoints.length < 80) return 0;

  let bestAngle = 0;
  let bestScore = -1;
  const binCount = height;

  for (let angleDeg = -10; angleDeg <= 10; angleDeg += 0.25) {
    const rad = (angleDeg * Math.PI) / 180;
    const sinA = Math.sin(rad);
    const cosA = Math.cos(rad);
    const bins = new Int32Array(binCount);
    const halfH = height / 2;

    for (let i = 0; i < edgePoints.length; i++) {
      const p = edgePoints[i];
      const ry = Math.round(-p.x * sinA + p.y * cosA + halfH);
      if (ry >= 0 && ry < binCount) {
        bins[ry]++;
      }
    }

    let variance = 0;
    for (let b = 0; b < binCount; b++) {
      variance += bins[b] * bins[b];
    }

    if (variance > bestScore) {
      bestScore = variance;
      bestAngle = angleDeg;
    }
  }

  return Math.abs(bestAngle) >= 0.75 ? Math.round(bestAngle * 100) / 100 : 0;
}

function warpPerspective(
  srcImageData: ImageData,
  quad: [Point2D, Point2D, Point2D, Point2D]
): { canvas: HTMLCanvasElement; angleDeg: number } {
  const [tl, tr, br, bl] = quad;
  const dist = (a: Point2D, b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y);

  const widthTop = dist(tl, tr);
  const widthBottom = dist(bl, br);
  const heightLeft = dist(tl, bl);
  const heightRight = dist(tr, br);

  const outW = Math.max(200, Math.round(Math.max(widthTop, widthBottom)));
  const outH = Math.max(200, Math.round(Math.max(heightLeft, heightRight)));

  // Heckbert unit-square-to-quad homography coefficients
  const x0 = tl.x;
  const y0 = tl.y;
  const x1 = tr.x;
  const y1 = tr.y;
  const x2 = br.x;
  const y2 = br.y;
  const x3 = bl.x;
  const y3 = bl.y;

  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const sx = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sy = y0 - y1 + y2 - y3;

  const denom = dx1 * dy2 - dx2 * dy1 || 1e-6;
  const g = (sx * dy2 - sy * dx2) / denom;
  const h = (dx1 * sy - dy1 * sx) / denom;

  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + h * x3;
  const c = x0;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + h * y3;
  const f = y0;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Canvas context unavailable');
  }

  const outImg = outCtx.createImageData(outW, outH);
  const srcW = srcImageData.width;
  const srcH = srcImageData.height;
  const src = srcImageData.data;
  const dst = outImg.data;

  for (let py = 0; py < outH; py++) {
    const v = py / outH;
    for (let px = 0; px < outW; px++) {
      const u = px / outW;
      const w = g * u + h * v + 1;
      const sxFloat = (a * u + b * v + c) / w;
      const syFloat = (d * u + e * v + f) / w;

      const x0i = Math.max(0, Math.min(srcW - 1, Math.floor(sxFloat)));
      const y0i = Math.max(0, Math.min(srcH - 1, Math.floor(syFloat)));
      const x1i = Math.min(srcW - 1, x0i + 1);
      const y1i = Math.min(srcH - 1, y0i + 1);

      const fx = Math.max(0, Math.min(1, sxFloat - x0i));
      const fy = Math.max(0, Math.min(1, syFloat - y0i));

      const i00 = (y0i * srcW + x0i) * 4;
      const i10 = (y0i * srcW + x1i) * 4;
      const i01 = (y1i * srcW + x0i) * 4;
      const i11 = (y1i * srcW + x1i) * 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const outIdx = (py * outW + px) * 4;
      dst[outIdx] = Math.round(src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11);
      dst[outIdx + 1] = Math.round(
        src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11
      );
      dst[outIdx + 2] = Math.round(
        src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11
      );
      dst[outIdx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const topAngle = (Math.atan2(tr.y - tl.y, tr.x - tl.x) * 180) / Math.PI;
  return { canvas: outCanvas, angleDeg: Math.round(topAngle * 10) / 10 };
}

function rotateAndTrimDeskew(
  img: HTMLImageElement,
  angleDeg: number
): HTMLCanvasElement {
  const rad = (-angleDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));

  // Crop slightly inward so rotation leaves zero black corner triangles
  const scaleCrop = 1 / (absCos + absSin * (img.width / Math.max(1, img.height)));
  const outW = Math.max(100, Math.round(img.width * Math.min(1, scaleCrop)));
  const outH = Math.max(100, Math.round(img.height * Math.min(1, scaleCrop)));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outW, outH);
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate(rad);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  return canvas;
}

/**
 * Enhances a document canvas in-place for OCR readability:
 * 1. Normalizes uneven lighting / shadows using a coarse local-maximum paper background map
 *    (white balance + shadow removal while preserving blue/red ink hues).
 * 2. Applies gentle contrast curve to darken faint handwriting and brighten paper.
 * 3. Applies a light unsharp mask to crisp up small digits, commas, and Arabic dots.
 */
function enhanceCanvasReadability(canvas: HTMLCanvasElement): void {
  const w = canvas.width;
  const h = canvas.height;
  if (w < 32 || h < 32) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const src = imgData.data;

  // Step 1: Estimate local paper brightness on a coarse grid (cell ~36-48px)
  const gridW = Math.max(8, Math.min(48, Math.round(w / 44)));
  const gridH = Math.max(8, Math.min(48, Math.round(h / 44)));
  const bgR = new Float32Array(gridW * gridH);
  const bgG = new Float32Array(gridW * gridH);
  const bgB = new Float32Array(gridW * gridH);

  for (let gy = 0; gy < gridH; gy++) {
    const y0 = Math.floor((gy * h) / gridH);
    const y1 = Math.min(h, Math.floor(((gy + 1) * h) / gridH));
    const stepY = Math.max(1, Math.floor((y1 - y0) / 10));
    for (let gx = 0; gx < gridW; gx++) {
      const x0 = Math.floor((gx * w) / gridW);
      const x1 = Math.min(w, Math.floor(((gx + 1) * w) / gridW));
      const stepX = Math.max(1, Math.floor((x1 - x0) / 10));

      // Take the ~85th percentile bright pixel per channel in the cell to represent paper
      const samplesR: number[] = [];
      const samplesG: number[] = [];
      const samplesB: number[] = [];
      for (let y = y0; y < y1; y += stepY) {
        for (let x = x0; x < x1; x += stepX) {
          const idx = (y * w + x) * 4;
          samplesR.push(src[idx]);
          samplesG.push(src[idx + 1]);
          samplesB.push(src[idx + 2]);
        }
      }
      if (samplesR.length === 0) {
        bgR[gy * gridW + gx] = 245;
        bgG[gy * gridW + gx] = 245;
        bgB[gy * gridW + gx] = 245;
      } else {
        samplesR.sort((a, b) => a - b);
        samplesG.sort((a, b) => a - b);
        samplesB.sort((a, b) => a - b);
        const pIdx = Math.min(samplesR.length - 1, Math.floor(samplesR.length * 0.85));
        bgR[gy * gridW + gx] = Math.max(70, samplesR[pIdx]);
        bgG[gy * gridW + gx] = Math.max(70, samplesG[pIdx]);
        bgB[gy * gridW + gx] = Math.max(70, samplesB[pIdx]);
      }
    }
  }

  // Smooth the coarse background grid slightly (3x3 box pass) to avoid block seams
  const smoothGrid = (arr: Float32Array): Float32Array => {
    const out = new Float32Array(arr.length);
    for (let gy = 0; gy < gridH; gy++) {
      for (let gx = 0; gx < gridW; gx++) {
        let sum = 0;
        let cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = gy + dy;
          if (ny < 0 || ny >= gridH) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = gx + dx;
            if (nx < 0 || nx >= gridW) continue;
            sum += arr[ny * gridW + nx];
            cnt++;
          }
        }
        out[gy * gridW + gx] = sum / cnt;
      }
    }
    return out;
  };

  const sBgR = smoothGrid(bgR);
  const sBgG = smoothGrid(bgG);
  const sBgB = smoothGrid(bgB);

  const normalized = new Uint8ClampedArray(src.length);
  const targetPaper = 250;

  for (let y = 0; y < h; y++) {
    const fy = (y / h) * gridH - 0.5;
    const gy0 = Math.max(0, Math.min(gridH - 1, Math.floor(fy)));
    const gy1 = Math.min(gridH - 1, gy0 + 1);
    const wy = Math.max(0, Math.min(1, fy - gy0));

    for (let x = 0; x < w; x++) {
      const fx = (x / w) * gridW - 0.5;
      const gx0 = Math.max(0, Math.min(gridW - 1, Math.floor(fx)));
      const gx1 = Math.min(gridW - 1, gx0 + 1);
      const wx = Math.max(0, Math.min(1, fx - gx0));

      const i00 = gy0 * gridW + gx0;
      const i10 = gy0 * gridW + gx1;
      const i01 = gy1 * gridW + gx0;
      const i11 = gy1 * gridW + gx1;

      const w00 = (1 - wx) * (1 - wy);
      const w10 = wx * (1 - wy);
      const w01 = (1 - wx) * wy;
      const w11 = wx * wy;

      const localR = sBgR[i00] * w00 + sBgR[i10] * w10 + sBgR[i01] * w01 + sBgR[i11] * w11;
      const localG = sBgG[i00] * w00 + sBgG[i10] * w10 + sBgG[i01] * w01 + sBgG[i11] * w11;
      const localB = sBgB[i00] * w00 + sBgB[i10] * w10 + sBgB[i01] * w01 + sBgB[i11] * w11;

      const idx = (y * w + x) * 4;
      let nr = (src[idx] / localR) * targetPaper;
      let ng = (src[idx + 1] / localG) * targetPaper;
      let nb = (src[idx + 2] / localB) * targetPaper;

      // Gentle contrast curve: keep paper clean white (>222 -> pushed toward 252)
      // and slightly deepen mid-dark strokes so faint pen ink reads clearly
      const boostChannel = (v: number): number => {
        const clamped = Math.max(0, Math.min(255, v));
        if (clamped >= 224) {
          return Math.min(255, 224 + (clamped - 224) * 1.15);
        }
        // Subtle darkening/contrast in [40..224]
        const t = clamped / 224;
        const curved = t * t * (0.35 + 0.65 * t) * 224 * 0.3 + clamped * 0.7;
        return Math.max(0, Math.min(255, curved));
      };

      nr = boostChannel(nr);
      ng = boostChannel(ng);
      nb = boostChannel(nb);

      normalized[idx] = Math.round(nr);
      normalized[idx + 1] = Math.round(ng);
      normalized[idx + 2] = Math.round(nb);
      normalized[idx + 3] = 255;
    }
  }

  // Step 2: Light unsharp mask (luminance-aware, clamped to avoid noise halos)
  const out = imgData.data;
  const amount = 0.42;
  const stride = w * 4;

  for (let y = 0; y < h; y++) {
    const yPrev = y > 0 ? y - 1 : 0;
    const yNext = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xPrev = x > 0 ? x - 1 : 0;
      const xNext = x < w - 1 ? x + 1 : w - 1;

      const idx = y * stride + x * 4;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        out[idx] = normalized[idx];
        out[idx + 1] = normalized[idx + 1];
        out[idx + 2] = normalized[idx + 2];
        out[idx + 3] = 255;
        continue;
      }

      const up = yPrev * stride + x * 4;
      const dn = yNext * stride + x * 4;
      const lf = y * stride + xPrev * 4;
      const rt = y * stride + xNext * 4;

      for (let c = 0; c < 3; c++) {
        const center = normalized[idx + c];
        const blur =
          (center * 4 +
            normalized[up + c] +
            normalized[dn + c] +
            normalized[lf + c] +
            normalized[rt + c]) /
          8;
        const diff = center - blur;
        // Skip tiny sensor grain (<3 intensity levels)
        const sharp = Math.abs(diff) > 3 ? center + diff * amount : center;
        out[idx + c] = Math.max(0, Math.min(255, Math.round(sharp)));
      }
      out[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

export async function enhanceDocumentScan(sourceDataUrl: string): Promise<string> {
  const img = await loadImage(sourceDataUrl);
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;
  if (origW < 32 || origH < 32) return sourceDataUrl;

  const maxDim = 3200;
  const scale = Math.min(1, maxDim / Math.max(origW, origH));
  const outW = Math.max(32, Math.round(origW * scale));
  const outH = Math.max(32, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return sourceDataUrl;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, outW, outH);
  enhanceCanvasReadability(canvas);

  return canvas.toDataURL('image/jpeg', 0.95);
}

export async function autoCropAndStraightenDocument(
  sourceDataUrl: string
): Promise<AutoCropResult> {
  const img = await loadImage(sourceDataUrl);
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;

  if (origW < 60 || origH < 60) {
    return { dataUrl: sourceDataUrl, cropped: false, angleDeg: 0 };
  }

  // Downscale for fast edge & quad detection (600px improves border & angle accuracy)
  const analysisMaxDim = 600;
  const scale = Math.min(1, analysisMaxDim / Math.max(origW, origH));
  const smallW = Math.max(32, Math.round(origW * scale));
  const smallH = Math.max(32, Math.round(origH * scale));

  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = smallW;
  smallCanvas.height = smallH;
  const smallCtx = smallCanvas.getContext('2d');
  if (!smallCtx) {
    return { dataUrl: sourceDataUrl, cropped: false, angleDeg: 0 };
  }
  smallCtx.imageSmoothingEnabled = true;
  smallCtx.imageSmoothingQuality = 'high';
  smallCtx.drawImage(img, 0, 0, smallW, smallH);
  const smallImgData = smallCtx.getImageData(0, 0, smallW, smallH);

  const detectedQuad = detectDocumentQuad(smallImgData.data, smallW, smallH);

  if (detectedQuad) {
    // Expand quad slightly (1.5%) in source coords to protect edge text from clipping
    const cx =
      (detectedQuad[0].x + detectedQuad[1].x + detectedQuad[2].x + detectedQuad[3].x) / 4;
    const cy =
      (detectedQuad[0].y + detectedQuad[1].y + detectedQuad[2].y + detectedQuad[3].y) / 4;

    const fullQuad = detectedQuad.map((p) => {
      const ex = cx + (p.x - cx) * 1.015;
      const ey = cy + (p.y - cy) * 1.015;
      return {
        x: Math.max(0, Math.min(origW - 1, ex / scale)),
        y: Math.max(0, Math.min(origH - 1, ey / scale)),
      };
    }) as [Point2D, Point2D, Point2D, Point2D];

    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = origW;
    fullCanvas.height = origH;
    const fullCtx = fullCanvas.getContext('2d');
    if (!fullCtx) {
      return { dataUrl: sourceDataUrl, cropped: false, angleDeg: 0 };
    }
    fullCtx.drawImage(img, 0, 0, origW, origH);
    const fullImgData = fullCtx.getImageData(0, 0, origW, origH);

    const { canvas: warpedCanvas, angleDeg } = warpPerspective(fullImgData, fullQuad);
    return {
      dataUrl: warpedCanvas.toDataURL('image/jpeg', 0.95),
      cropped: true,
      angleDeg,
    };
  }

  // Fallback: detect subtle tilt angle of horizontal text/table lines and straighten
  const skewDeg = estimateSkewAngleDeg(smallImgData.data, smallW, smallH);
  if (Math.abs(skewDeg) >= 0.75) {
    const straightenedCanvas = rotateAndTrimDeskew(img, skewDeg);
    return {
      dataUrl: straightenedCanvas.toDataURL('image/jpeg', 0.95),
      cropped: true,
      angleDeg: skewDeg,
    };
  }

  return { dataUrl: sourceDataUrl, cropped: false, angleDeg: 0 };
}
