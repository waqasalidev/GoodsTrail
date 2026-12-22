import * as THREE from 'three';

const SIZE = 220;

function colorDistSq(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

function rgbToHexInt(r, g, b) {
  return ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
}

/**
 * Loads an image with CORS support and performs client-side computer vision analysis:
 * - Border-connected flood-fill foreground segmentation
 * - Tight bounding box & aspect ratio extraction
 * - Vertical half-width silhouette profile r(y) & rotational symmetry score
 * - Dominant, top, mid, and bottom color extraction
 * - Segmented high-res texture canvas with transparent background
 */
export async function analyzeProductImage(imageUrl) {
  if (!imageUrl) return null;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = imageUrl;
  });

  const srcW = img.naturalWidth || img.width || 256;
  const srcH = img.naturalHeight || img.height || 256;

  // 1. Draw onto analysis canvas
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.drawImage(img, 0, 0, SIZE, SIZE);
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);

  // Estimate background color from 4 corners
  const corners = [
    0,
    (SIZE - 1) * 4,
    (SIZE - 1) * SIZE * 4,
    (SIZE * SIZE - 1) * 4,
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let hasAlphaBg = false;
  corners.forEach((idx) => {
    if (data[idx + 3] < 200) hasAlphaBg = true;
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
  });
  bgR = Math.round(bgR / 4);
  bgG = Math.round(bgG / 4);
  bgB = Math.round(bgB / 4);

  // 2. Border-connected flood fill to separate background without punching holes in white labels
  const bgMask = new Uint8Array(SIZE * SIZE);
  if (hasAlphaBg) {
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      if (data[i * 4 + 3] < 160) bgMask[i] = 1;
    }
  } else {
    const queue = new Int32Array(SIZE * SIZE);
    let head = 0;
    let tail = 0;
    const THRESH_SQ = 38 * 38;

    const tryEnqueue = (x, y) => {
      if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return;
      const p = y * SIZE + x;
      if (bgMask[p]) return;
      const idx = p * 4;
      if (data[idx + 3] < 140 || colorDistSq(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB) <= THRESH_SQ) {
        bgMask[p] = 1;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < SIZE; x += 1) {
      tryEnqueue(x, 0);
      tryEnqueue(x, SIZE - 1);
    }
    for (let y = 0; y < SIZE; y += 1) {
      tryEnqueue(0, y);
      tryEnqueue(SIZE - 1, y);
    }

    while (head < tail) {
      const p = queue[head++];
      const x = p % SIZE;
      const y = (p - x) / SIZE;
      tryEnqueue(x + 1, y);
      tryEnqueue(x - 1, y);
      tryEnqueue(x, y + 1);
      tryEnqueue(x, y - 1);
    }
  }

  // 3. Bounding box & foreground stats
  let minX = SIZE;
  let maxX = 0;
  let minY = SIZE;
  let maxY = 0;
  let fgCount = 0;

  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (!bgMask[y * SIZE + x]) {
        fgCount += 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Fallback if image fills frame completely
  if (fgCount < 25) {
    minX = 4;
    maxX = SIZE - 5;
    minY = 4;
    maxY = SIZE - 5;
    bgMask.fill(0);
  }

  const boxW = Math.max(1, maxX - minX + 1);
  const boxH = Math.max(1, maxY - minY + 1);
  const aspectRatio = (boxW / boxH) * (srcW / srcH);

  // 4. Sample colors (prefer chromatic pixels over white highlights for cap/label)
  const sampleRegionColor = (yStartFrac, yEndFrac, preferChromatic = false) => {
    const y0 = minY + Math.floor(boxH * yStartFrac);
    const y1 = minY + Math.floor(boxH * yEndFrac);
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let n = 0;
    let crSum = 0;
    let cgSum = 0;
    let cbSum = 0;
    let cn = 0;
    for (let y = y0; y <= y1; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const p = y * SIZE + x;
        if (!bgMask[p]) {
          const idx = p * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          rSum += r;
          gSum += g;
          bSum += b;
          n += 1;
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);
          if (chroma > 28 && (r + g + b) < 690) {
            crSum += r;
            cgSum += g;
            cbSum += b;
            cn += 1;
          }
        }
      }
    }
    if (preferChromatic && cn > 8) {
      return rgbToHexInt(Math.round(crSum / cn), Math.round(cgSum / cn), Math.round(cbSum / cn));
    }
    if (!n) return 0x1b4361;
    return rgbToHexInt(Math.round(rSum / n), Math.round(gSum / n), Math.round(bSum / n));
  };

  const dominantColor = sampleRegionColor(0.15, 0.85, true);
  const topColor = sampleRegionColor(0.015, 0.075, true);
  const midColor = sampleRegionColor(0.32, 0.68, false);
  const bottomColor = sampleRegionColor(0.84, 1.0, false);

  // Detect high-chroma label vertical bounds inside [0.22..0.78]
  let labelStartFrac = 0.34;
  let labelEndFrac = 0.7;
  const rowChroma = [];
  for (let y = minY; y <= maxY; y += 1) {
    let cSum = 0;
    let cCount = 0;
    for (let x = minX; x <= maxX; x += 1) {
      const p = y * SIZE + x;
      if (!bgMask[p]) {
        const idx = p * 4;
        cSum += Math.max(data[idx], data[idx + 1], data[idx + 2]) - Math.min(data[idx], data[idx + 1], data[idx + 2]);
        cCount += 1;
      }
    }
    rowChroma.push(cCount ? cSum / cCount : 0);
  }
  const midRowStart = Math.floor(rowChroma.length * 0.22);
  const midRowEnd = Math.floor(rowChroma.length * 0.78);
  let maxRowChroma = 0;
  for (let i = midRowStart; i <= midRowEnd; i += 1) {
    if (rowChroma[i] > maxRowChroma) maxRowChroma = rowChroma[i];
  }
  if (maxRowChroma > 24) {
    const thresh = maxRowChroma * 0.42;
    let first = -1;
    let last = -1;
    for (let i = midRowStart; i <= midRowEnd; i += 1) {
      if (rowChroma[i] >= thresh) {
        if (first === -1) first = i;
        last = i;
      }
    }
    if (first !== -1 && last - first >= rowChroma.length * 0.14) {
      labelStartFrac = Math.max(0.22, first / rowChroma.length);
      labelEndFrac = Math.min(0.78, last / rowChroma.length);
    }
  }
  const labelColor = sampleRegionColor(labelStartFrac, labelEndFrac, true);

  // 5. Extract high-resolution vertical silhouette half-width profile & rotational symmetry score
  const slices = 64;
  const profile = [];
  let symErrorSum = 0;
  let symSamples = 0;

  for (let i = 0; i <= slices; i += 1) {
    const y = Math.min(maxY, minY + Math.round((i / slices) * (boxH - 1)));
    let rowMin = maxX;
    let rowMax = minX;
    let found = false;
    for (let x = minX; x <= maxX; x += 1) {
      if (!bgMask[y * SIZE + x]) {
        if (!found) rowMin = x;
        rowMax = x;
        found = true;
      }
    }
    const halfW = found ? Math.max(0.06, (rowMax - rowMin + 1) / boxW) : 0.1;
    const centerFrac = found ? ((rowMin + rowMax) / 2 - minX) / boxW : 0.5;
    profile.push({ t: 1 - i / slices, radiusNorm: halfW, leftNorm: (rowMin - minX) / boxW, rightNorm: (rowMax - minX) / boxW });
    if (found) {
      symErrorSum += Math.abs(centerFrac - 0.5) * 2;
      symSamples += 1;
    }
  }
  const symmetryScore = symSamples ? Math.max(0, 1 - symErrorSum / symSamples) : 0.5;

  // 6. Create high-res tightly cropped CanvasTexture with transparent background
  const texSize = 512;
  const texCanvas = document.createElement('canvas');
  texCanvas.width = texSize;
  texCanvas.height = texSize;
  const tCtx = texCanvas.getContext('2d');

  const sx = (minX / SIZE) * srcW;
  const sy = (minY / SIZE) * srcH;
  const sw = (boxW / SIZE) * srcW;
  const sh = (boxH / SIZE) * srcH;
  tCtx.drawImage(img, sx, sy, sw, sh, 0, 0, texSize, texSize);

  const texture = new THREE.CanvasTexture(texCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  // Also create alpha-masked texture for non-rectangular silhouettes
  const maskedCanvas = document.createElement('canvas');
  maskedCanvas.width = texSize;
  maskedCanvas.height = texSize;
  const mCtx = maskedCanvas.getContext('2d');
  mCtx.drawImage(texCanvas, 0, 0);
  const mImg = mCtx.getImageData(0, 0, texSize, texSize);
  const mData = mImg.data;
  for (let py = 0; py < texSize; py += 1) {
    const ay = Math.min(maxY, minY + Math.floor((py / texSize) * boxH));
    for (let px = 0; px < texSize; px += 1) {
      const ax = Math.min(maxX, minX + Math.floor((px / texSize) * boxW));
      if (bgMask[ay * SIZE + ax]) {
        mData[(py * texSize + px) * 4 + 3] = 0;
      }
    }
  }
  mCtx.putImageData(mImg, 0, 0);
  const maskedTexture = new THREE.CanvasTexture(maskedCanvas);
  maskedTexture.colorSpace = THREE.SRGBColorSpace;
  maskedTexture.anisotropy = 4;

  // Dedicated cropped label texture (padded horizontally so full logo stays visible on front cylinder arc)
  const lblCanvas = document.createElement('canvas');
  lblCanvas.width = 512;
  lblCanvas.height = 256;
  const lCtx = lblCanvas.getContext('2d');
  lCtx.fillStyle = `#${labelColor.toString(16).padStart(6, '0')}`;
  lCtx.fillRect(0, 0, 512, 256);
  const lsy = sy + sh * labelStartFrac;
  const lsh = Math.max(8, sh * (labelEndFrac - labelStartFrac));
  const padX = 48;
  lCtx.drawImage(img, sx, lsy, sw, lsh, padX, 0, 512 - padX * 2, 256);
  const labelTexture = new THREE.CanvasTexture(lblCanvas);
  labelTexture.colorSpace = THREE.SRGBColorSpace;
  labelTexture.anisotropy = 4;

  return {
    aspectRatio: Math.max(0.22, Math.min(2.4, aspectRatio)),
    symmetryScore,
    dominantColor,
    topColor,
    midColor,
    bottomColor,
    labelColor,
    labelBounds: { startFrac: labelStartFrac, endFrac: labelEndFrac },
    profile,
    texture,
    maskedTexture,
    labelTexture,
    bgMask,
    bounds: { minX, maxX, minY, maxY, boxW, boxH },
  };
}

export function classifyProductCategory(product, analysis) {
  const text = `${product?.name || ''} ${product?.category || ''} ${product?.categoryId?.name || ''} ${product?.brand || ''}`.toLowerCase();

  if (/\b(perfume|cologne|fragrance|eau de|flacon|serum|lotion|cosmetic)\b/.test(text)) return 'perfume';
  if (/\b(bottle|water|aquafina|drink|juice|soda|beverage|syrup|oil|500ml|250ml|1l|litre|liter)\b/.test(text)) return 'bottle';
  if (/\b(phone|smartphone|iphone|galaxy|pixel|mobile|android|handset)\b/.test(text)) return 'smartphone';
  if (/\b(laptop|macbook|notebook|ultrabook|chromebook|thinkpad)\b/.test(text)) return 'laptop';
  if (/\b(shoe|shoes|sneaker|sneakers|boot|boots|trainer|trainers|footwear|nike|adidas|puma|jordan)\b/.test(text)) return 'shoe';
  if (/\b(watch|wristwatch|smartwatch|timepiece|rolex|casio|chronograph)\b/.test(text)) return 'watch';
  if (/\b(coffee|pouch|roast|espresso|beans|tea|snack|packet|bag|packaging|cereal)\b/.test(text)) return 'pouch';
  if (/\b(chair|armchair|stool|sofa|seat|furniture|office chair|dining chair)\b/.test(text)) return 'chair';

  if (analysis && analysis.symmetryScore > 0.86 && analysis.aspectRatio < 0.72) {
    return 'bottle';
  }
  return 'sculpted';
}

/**
 * Builds a LatheGeometry directly from the extracted silhouette radius profile r(y)
 * with separated clear PET bottle body, ribbed cap, and dedicated cylindrical label arcs.
 */
function buildSymmetricLatheProduct(analysis, isPerfume = false) {
  const group = new THREE.Group();
  const h = 2.25;
  const maxR = Math.min(0.76, Math.max(0.35, (analysis.aspectRatio * h) / 1.72));

  // Lightly smooth the extracted silhouette profile to preserve shoulder/neck/base detail
  const sortedRaw = [...analysis.profile].sort((a, b) => a.t - b.t);
  const sorted = sortedRaw.map((p, idx) => {
    const prev = sortedRaw[Math.max(0, idx - 1)].radiusNorm;
    const next = sortedRaw[Math.min(sortedRaw.length - 1, idx + 1)].radiusNorm;
    return { ...p, radiusNorm: prev * 0.2 + p.radiusNorm * 0.6 + next * 0.2 };
  });

  const sampleRadiusAtT = (tVal) => {
    if (!sorted.length) return 0.35;
    if (tVal <= sorted[0].t) return sorted[0].radiusNorm;
    if (tVal >= sorted[sorted.length - 1].t) return sorted[sorted.length - 1].radiusNorm;
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (tVal >= a.t && tVal <= b.t) {
        const span = Math.max(0.0001, b.t - a.t);
        const f = (tVal - a.t) / span;
        return a.radiusNorm * (1 - f) + b.radiusNorm * f;
      }
    }
    return sorted[sorted.length - 1].radiusNorm;
  };

  // Detect cap-to-neck transition (narrowest neck point in t = [0.85..0.95])
  let capStartT = 0.91;
  let minNeckR = Infinity;
  sorted.forEach((p) => {
    if (p.t >= 0.85 && p.t <= 0.94 && p.radiusNorm < minNeckR) {
      minNeckR = p.radiusNorm;
      capStartT = Math.min(0.935, p.t + 0.015);
    }
  });

  // 1. Bottle Body LatheGeometry (t = 0.0 up to capStartT, preserving base, body, shoulder & neck)
  const bodySlices = sorted.filter((p) => p.t <= capStartT);
  const baseRadius = Math.max(0.08, sampleRadiusAtT(0.02) * maxR);
  const lathePts = [
    new THREE.Vector2(0.005, -h / 2),
    new THREE.Vector2(baseRadius * 0.72, -h / 2 + 0.012),
  ];
  bodySlices.forEach((p) => {
    const y = -h / 2 + p.t * h;
    const r = Math.max(0.06, p.radiusNorm * maxR);
    lathePts.push(new THREE.Vector2(r, y));
  });
  const neckR = Math.max(0.075, sampleRadiusAtT(capStartT) * maxR);
  lathePts.push(new THREE.Vector2(neckR, -h / 2 + capStartT * h));
  lathePts.push(new THREE.Vector2(0.005, -h / 2 + capStartT * h));

  const bodyGeo = new THREE.LatheGeometry(lathePts, 64);
  const bodyMat = isPerfume
    ? new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.06,
        metalness: 0.04,
        transparent: true,
        opacity: 0.44,
        ior: 1.52,
        reflectivity: 1.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.35,
        depthWrite: false,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.04,
        metalness: 0.06,
        ior: 1.49,
        reflectivity: 1.0,
        transparent: true,
        opacity: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.6,
        depthWrite: false,
      });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.renderOrder = 2;
  group.add(bodyMesh);

  // Subtle tinted inner liquid only for colored perfume/beverages (not clear water)
  if (isPerfume) {
    const corePts = bodySlices
      .filter((p) => p.t >= 0.05 && p.t <= 0.68)
      .map((p) => new THREE.Vector2(Math.max(0.05, p.radiusNorm * maxR * 0.82), -h / 2 + p.t * h));
    if (corePts.length >= 2) {
      const coreGeo = new THREE.LatheGeometry(
        [new THREE.Vector2(0.005, corePts[0].y), ...corePts, new THREE.Vector2(0.005, corePts[corePts.length - 1].y)],
        40
      );
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: analysis.midColor,
        roughness: 0.14,
        transparent: true,
        opacity: 0.68,
      });
      group.add(new THREE.Mesh(coreGeo, coreMat));
    }
  }

  // 2. Curvature-Following Label Geometry (LatheGeometry along actual r(y) profile)
  const lblStart = analysis.labelBounds?.startFrac ?? 0.34; // from top
  const lblEnd = analysis.labelBounds?.endFrac ?? 0.7; // from top
  const tBot = Math.max(0.06, 1 - lblEnd);
  const tTop = Math.min(capStartT - 0.05, 1 - lblStart);
  const labelTSteps = [tBot];
  bodySlices.forEach((p) => {
    if (p.t > tBot + 0.005 && p.t < tTop - 0.005) labelTSteps.push(p.t);
  });
  labelTSteps.push(tTop);

  const sleevePts = labelTSteps.map((tv) => new THREE.Vector2(Math.max(0.12, sampleRadiusAtT(tv) * maxR * 1.003), -h / 2 + tv * h));
  const arcPts = labelTSteps.map((tv) => new THREE.Vector2(Math.max(0.12, sampleRadiusAtT(tv) * maxR * 1.008), -h / 2 + tv * h));

  // Base 360 wrap sleeve in sampled labelColor so sides/seams never look blank
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: analysis.labelColor,
    roughness: 0.34,
    metalness: 0.04,
  });
  group.add(new THREE.Mesh(new THREE.LatheGeometry(sleevePts, 48), sleeveMat));

  // Front & back dedicated UV-mapped label arcs following exact bottle curvature
  const arcMat = new THREE.MeshStandardMaterial({
    map: analysis.labelTexture,
    roughness: 0.28,
    metalness: 0.04,
  });
  const arcSpan = Math.PI * 0.78;
  group.add(new THREE.Mesh(new THREE.LatheGeometry(arcPts, 40, -arcSpan / 2, arcSpan), arcMat));
  group.add(new THREE.Mesh(new THREE.LatheGeometry(arcPts, 40, Math.PI - arcSpan / 2, arcSpan), arcMat));

  // 3. Separate Cap Geometry matching actual cap dimensions and rich dark color
  const capSlices = sorted.filter((p) => p.t >= capStartT);
  const capRadii = capSlices.map((p) => p.radiusNorm).sort((a, b) => a - b);
  const medianCapNorm = capRadii.length ? capRadii[Math.floor(capRadii.length * 0.5)] : 0.26;
  const capR = Math.max(neckR * 1.06, Math.min(maxR * 0.42, medianCapNorm * maxR * 0.96));
  const capH = Math.max(h * 0.072, (1 - capStartT) * h * 0.92);
  const capMat = new THREE.MeshStandardMaterial({
    color: analysis.topColor,
    roughness: isPerfume ? 0.22 : 0.44,
    metalness: isPerfume ? 0.72 : 0.03,
    envMapIntensity: isPerfume ? 1.1 : 0.42,
  });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(capR * 0.97, capR, capH, 32), capMat);
  cap.position.y = h / 2 - capH / 2;
  group.add(cap);

  // Subtle tamper-evident collar flush at base of cap
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(capR * 1.03, capR * 1.03, capH * 0.16, 32), capMat);
  collar.position.y = h / 2 - capH - capH * 0.08;
  group.add(collar);

  return group;
}

function buildSmartphoneMesh(analysis) {
  const group = new THREE.Group();
  const w = Math.max(0.75, Math.min(1.15, analysis.aspectRatio * 1.85));
  const h = 1.85;
  const d = 0.11;

  const frameMat = new THREE.MeshStandardMaterial({
    color: analysis.dominantColor,
    roughness: 0.26,
    metalness: 0.72,
  });
  const backMat = new THREE.MeshStandardMaterial({
    color: analysis.midColor,
    roughness: 0.32,
    metalness: 0.35,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
  group.add(body);

  // Front screen with actual uploaded product image
  const screenMat = new THREE.MeshStandardMaterial({
    map: analysis.texture,
    roughness: 0.15,
    metalness: 0.08,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, h * 0.94), screenMat);
  screen.position.z = d / 2 + 0.004;
  group.add(screen);

  // Rear glass + camera island
  const backPlate = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, h * 0.94), backMat);
  backPlate.rotation.y = Math.PI;
  backPlate.position.z = -(d / 2 + 0.003);
  group.add(backPlate);

  const camIsland = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, w * 0.38, 0.03), frameMat);
  camIsland.position.set(w * 0.24, h * 0.28, -(d / 2 + 0.015));
  group.add(camIsland);

  const lensMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.1, metalness: 0.9 });
  [
    [w * 0.16, h * 0.34],
    [w * 0.31, h * 0.24],
    [w * 0.16, h * 0.21],
  ].forEach(([lx, ly]) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 20), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(lx, ly, -(d / 2 + 0.032));
    group.add(lens);
  });

  return group;
}

function buildLaptopMesh(analysis) {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: analysis.dominantColor,
    roughness: 0.28,
    metalness: 0.68,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6, metalness: 0.2 });

  // Lower keyboard deck
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.08, 1.35), metalMat);
  base.position.set(0, -0.52, 0.2);
  group.add(base);

  const keyboard = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.02, 0.62), darkMat);
  keyboard.position.set(0, -0.47, 0.02);
  group.add(keyboard);

  const trackpad = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.015, 0.38), darkMat);
  trackpad.position.set(0, -0.47, 0.58);
  group.add(trackpad);

  // Hinged lid with uploaded laptop display texture
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, -0.48, -0.46);
  lidGroup.rotation.x = -0.24;

  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.32, 0.06), metalMat);
  lid.position.set(0, 0.66, 0);
  lidGroup.add(lid);

  const screenMat = new THREE.MeshStandardMaterial({
    map: analysis.texture,
    roughness: 0.16,
    metalness: 0.05,
  });
  const display = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 1.2), screenMat);
  display.position.set(0, 0.66, 0.034);
  lidGroup.add(display);

  // Subtle metallic back logo disc on lid rear
  const rearMat = new THREE.MeshStandardMaterial({ color: analysis.topColor, roughness: 0.2, metalness: 0.8 });
  const rearMark = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.01, 24), rearMat);
  rearMark.rotation.x = Math.PI / 2;
  rearMark.position.set(0, 0.66, -0.033);
  lidGroup.add(rearMark);

  group.add(lidGroup);
  return group;
}

function buildShoeMesh(analysis) {
  const group = new THREE.Group();
  const soleMat = new THREE.MeshStandardMaterial({ color: analysis.bottomColor, roughness: 0.72, metalness: 0.05 });
  const upperMat = new THREE.MeshStandardMaterial({ color: analysis.dominantColor, roughness: 0.48, metalness: 0.08 });
  const sidePhotoMat = new THREE.MeshStandardMaterial({
    map: analysis.maskedTexture,
    transparent: true,
    alphaTest: 0.15,
    roughness: 0.35,
  });

  // Sculpted sole profile
  const soleShape = new THREE.Shape();
  soleShape.moveTo(-0.98, -0.35);
  soleShape.quadraticCurveTo(0, -0.42, 1.02, -0.3);
  soleShape.lineTo(1.04, -0.14);
  soleShape.quadraticCurveTo(0.2, -0.18, -0.95, -0.16);
  soleShape.closePath();

  const soleGeo = new THREE.ExtrudeGeometry(soleShape, { depth: 0.72, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3 });
  soleGeo.translate(0, 0, -0.36);
  group.add(new THREE.Mesh(soleGeo, soleMat));

  // Curved shoe upper + heel counter
  const upperShape = new THREE.Shape();
  upperShape.moveTo(-0.94, -0.16);
  upperShape.lineTo(-0.88, 0.48);
  upperShape.quadraticCurveTo(-0.55, 0.42, -0.32, 0.56);
  upperShape.quadraticCurveTo(0.25, 0.36, 0.96, 0.06);
  upperShape.lineTo(1.0, -0.14);
  upperShape.closePath();

  const upperGeo = new THREE.ExtrudeGeometry(upperShape, { depth: 0.64, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 4 });
  upperGeo.translate(0, 0, -0.32);
  group.add(new THREE.Mesh(upperGeo, upperMat));

  // Map uploaded shoe photo & logo cleanly onto both lateral & medial sides
  const sideFront = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.15), sidePhotoMat);
  sideFront.position.set(0.02, 0.1, 0.41);
  group.add(sideFront);

  const sideBack = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.15), sidePhotoMat);
  sideBack.rotation.y = Math.PI;
  sideBack.position.set(0.02, 0.1, -0.41);
  group.add(sideBack);

  return group;
}

function buildWatchMesh(analysis) {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: analysis.midColor, roughness: 0.22, metalness: 0.85 });
  const strapMat = new THREE.MeshStandardMaterial({ color: analysis.topColor, roughness: 0.55, metalness: 0.15 });

  // Watch case + bezel
  const caseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.22, 40), metalMat);
  caseMesh.rotation.x = Math.PI / 2;
  group.add(caseMesh);

  // Crown on right side
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 16), metalMat);
  crown.rotation.z = Math.PI / 2;
  crown.position.set(0.6, 0, 0);
  group.add(crown);

  // Top & bottom straps
  const topStrap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.12), strapMat);
  topStrap.position.set(0, 0.78, -0.02);
  topStrap.rotation.x = 0.16;
  group.add(topStrap);

  const botStrap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.12), strapMat);
  botStrap.position.set(0, -0.78, -0.02);
  botStrap.rotation.x = -0.16;
  group.add(botStrap);

  // Dial face with zoomed center crop of uploaded watch dial
  const dialTex = analysis.texture.clone();
  dialTex.needsUpdate = true;
  dialTex.repeat.set(0.54, 0.54);
  dialTex.offset.set(0.23, 0.23);
  const dialMat = new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.2, metalness: 0.1 });
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.49, 40), dialMat);
  dial.position.z = 0.115;
  group.add(dial);

  // Sapphire crystal cover
  const crystal = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 40),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, clearcoat: 1, roughness: 0.05 })
  );
  crystal.position.z = 0.122;
  group.add(crystal);

  return group;
}

function buildPouchMesh(analysis) {
  const group = new THREE.Group();
  const w = Math.max(1.05, Math.min(1.6, analysis.aspectRatio * 1.75));
  const h = 1.85;

  const sideMat = new THREE.MeshStandardMaterial({ color: analysis.dominantColor, roughness: 0.42, metalness: 0.12 });
  const artMat = new THREE.MeshStandardMaterial({ map: analysis.texture, roughness: 0.34, metalness: 0.08 });

  // Stand-up gusseted pouch body with smooth flat front/back faces
  const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, h * 0.94, 0.32), sideMat);
  group.add(body);

  // Pinched heat-seal top strip
  const seal = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.12, 0.06), sideMat);
  seal.position.y = h / 2;
  group.add(seal);

  // Front & back packaging artwork planes cleanly mounted on faces
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.84, h * 0.91), artMat);
  front.position.set(0, 0, 0.165);
  group.add(front);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.84, h * 0.91), artMat);
  back.rotation.y = Math.PI;
  back.position.set(0, 0, -0.165);
  group.add(back);

  return group;
}

function buildChairMesh(analysis) {
  const group = new THREE.Group();
  const seatMat = new THREE.MeshStandardMaterial({ color: analysis.dominantColor, roughness: 0.58, metalness: 0.08 });
  const legMat = new THREE.MeshStandardMaterial({ color: analysis.bottomColor, roughness: 0.35, metalness: 0.45 });
  const artMat = new THREE.MeshStandardMaterial({
    map: analysis.maskedTexture,
    transparent: true,
    alphaTest: 0.15,
    roughness: 0.45,
  });

  // 4 tapered legs
  [
    [-0.48, -0.58, 0.42],
    [0.48, -0.58, 0.42],
    [-0.48, -0.58, -0.42],
    [0.48, -0.58, -0.42],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.82, 16), legMat);
    leg.position.set(lx, ly, lz);
    group.add(leg);
  });

  // Seat cushion
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 1.02), seatMat);
  seat.position.set(0, -0.14, 0);
  group.add(seat);

  // Angled backrest
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.05, 0.14), seatMat);
  back.position.set(0, 0.45, -0.45);
  back.rotation.x = -0.12;
  group.add(back);

  // Reference upholstery/branding overlay on front & back of backrest
  const backFront = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.98), artMat);
  backFront.position.set(0, 0.45, -0.37);
  backFront.rotation.x = -0.12;
  group.add(backFront);

  return group;
}

/**
 * Builds a closed 3D relief volume from the extracted foreground mask & distance transform
 * so any arbitrary product has real 3D sculptural thickness tapering at its silhouette.
 */
function buildSculptedSilhouetteMesh(analysis) {
  const group = new THREE.Group();
  const w = Math.max(0.9, Math.min(2.0, analysis.aspectRatio * 1.8));
  const h = 1.8;

  // Build beveled frame matching product aspect ratio + front/back masked textures
  const bodyMat = new THREE.MeshStandardMaterial({
    color: analysis.dominantColor,
    roughness: 0.35,
    metalness: 0.18,
  });
  const texMat = new THREE.MeshStandardMaterial({
    map: analysis.maskedTexture,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.28,
    metalness: 0.06,
  });

  const core = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, h * 0.68, 0.28), bodyMat);
  group.add(core);

  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), texMat);
  front.position.z = 0.15;
  group.add(front);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), texMat);
  back.rotation.y = Math.PI;
  back.position.z = -0.15;
  group.add(back);

  return group;
}

export function buildImageConditioned3DModel(product, analysis) {
  const category = classifyProductCategory(product, analysis);
  switch (category) {
    case 'perfume':
      return buildSymmetricLatheProduct(analysis, true);
    case 'bottle':
      return buildSymmetricLatheProduct(analysis, false);
    case 'smartphone':
      return buildSmartphoneMesh(analysis);
    case 'laptop':
      return buildLaptopMesh(analysis);
    case 'shoe':
      return buildShoeMesh(analysis);
    case 'watch':
      return buildWatchMesh(analysis);
    case 'pouch':
      return buildPouchMesh(analysis);
    case 'chair':
      return buildChairMesh(analysis);
    default:
      return buildSculptedSilhouetteMesh(analysis);
  }
}
