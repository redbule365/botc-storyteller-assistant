export const DEFAULT_EDITION_THEME_COLOR = "#4aa8ff";

const IMAGE_COLOR_CACHE = new Map();

export const normalizeHexColor = (raw) => {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return "";
  const shortMatch = trimmed.match(/^#([0-9a-f]{3})$/);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (/^#[0-9a-f]{6}$/.test(trimmed)) {
    return trimmed;
  }
  return "";
};

export const hexToRgb = (hex) => {
  const normalized = normalizeHexColor(hex) || DEFAULT_EDITION_THEME_COLOR;
  const num = parseInt(normalized.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
};

export const rgbToHex = (r, g, b) => {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
};

export const rgbToHsl = (r, g, b) => {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) {
    return { h: 0, s: 0, l };
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return { h: (h / 6) * 360, s, l };
};

export const hslToRgb = (h, s, l) => {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s <= 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
};

const relativeLuminance = (r, g, b) => {
  const toLinear = (c) => {
    const n = c / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
};

export const pickThemeColorFromImageData = (rgbaData) => {
  if (!rgbaData || rgbaData.length < 4) {
    return DEFAULT_EDITION_THEME_COLOR;
  }
  const BUCKET_COUNT = 36;
  const buckets = Array.from({ length: BUCKET_COUNT }, () => ({
    weight: 0,
    rSum: 0,
    gSum: 0,
    bSum: 0,
  }));

  const totalPixels = Math.floor(rgbaData.length / 4);
  const stride = Math.max(1, Math.floor(totalPixels / 2500));

  for (let p = 0; p < totalPixels; p += stride) {
    const i = p * 4;
    const a = rgbaData[i + 3];
    if (a < 140) continue;
    const r = rgbaData[i];
    const g = rgbaData[i + 1];
    const b = rgbaData[i + 2];
    const { h, s, l } = rgbToHsl(r, g, b);
    if (l < 0.14 || l > 0.88 || s < 0.18) continue;

    const midtoneFactor = Math.max(0.15, 1 - Math.abs(l - 0.5) * 1.3);
    const weight = s * s * midtoneFactor * (a / 255);
    const bucketIdx = Math.floor((h % 360) / (360 / BUCKET_COUNT));
    const bucket = buckets[bucketIdx];
    bucket.weight += weight;
    bucket.rSum += r * weight;
    bucket.gSum += g * weight;
    bucket.bSum += b * weight;
  }

  let best = null;
  for (const bucket of buckets) {
    if (bucket.weight > 0 && (!best || bucket.weight > best.weight)) {
      best = bucket;
    }
  }
  if (!best || best.weight <= 0) {
    return DEFAULT_EDITION_THEME_COLOR;
  }

  const avgR = best.rSum / best.weight;
  const avgG = best.gSum / best.weight;
  const avgB = best.bSum / best.weight;
  const hsl = rgbToHsl(avgR, avgG, avgB);
  const normalizedS = Math.max(0.58, Math.min(0.92, hsl.s));
  const normalizedL = Math.max(0.54, Math.min(0.68, hsl.l));
  const rgb = hslToRgb(hsl.h, normalizedS, normalizedL);
  return rgbToHex(rgb.r, rgb.g, rgb.b);
};

export const buildVoteThemeVars = (hexColor) => {
  const baseHex = normalizeHexColor(hexColor) || DEFAULT_EDITION_THEME_COLOR;
  const baseRgb = hexToRgb(baseHex);
  const { h, s, l } = rgbToHsl(baseRgb.r, baseRgb.g, baseRgb.b);

  const glowSat = Math.max(0.55, Math.min(0.95, s));
  const outlineRgb = hslToRgb(h, Math.min(0.96, glowSat), Math.max(0.68, Math.min(0.8, l + 0.12)));
  const softRgb = hslToRgb(h, Math.min(0.92, glowSat), Math.max(0.74, Math.min(0.86, l + 0.18)));

  const badgeLightRgb = hslToRgb(h, Math.min(0.95, glowSat), Math.max(0.56, Math.min(0.74, l + 0.08)));
  const badgeMidRgb = hslToRgb(h, Math.min(0.92, glowSat), Math.max(0.4, Math.min(0.58, l - 0.06)));
  const badgeDeepRgb = hslToRgb(h, Math.min(0.9, glowSat), Math.max(0.24, Math.min(0.38, l - 0.22)));
  const badgeBorderRgb = hslToRgb(h, Math.min(0.95, glowSat), Math.max(0.78, Math.min(0.9, l + 0.22)));

  const isLightBadge =
    relativeLuminance(badgeMidRgb.r, badgeMidRgb.g, badgeMidRgb.b) > 0.44;

  return {
    "--vote-theme-color": baseHex,
    "--vote-theme-outline": rgbToHex(outlineRgb.r, outlineRgb.g, outlineRgb.b),
    "--vote-theme-glow": `rgba(${baseRgb.r}, ${baseRgb.g}, ${baseRgb.b}, 0.88)`,
    "--vote-theme-glow-soft": `rgba(${softRgb.r}, ${softRgb.g}, ${softRgb.b}, 0.65)`,
    "--vote-theme-badge-bg": `radial-gradient(circle at 32% 28%, ${rgbToHex(
      badgeLightRgb.r,
      badgeLightRgb.g,
      badgeLightRgb.b,
    )} 0%, ${rgbToHex(badgeMidRgb.r, badgeMidRgb.g, badgeMidRgb.b)} 62%, ${rgbToHex(
      badgeDeepRgb.r,
      badgeDeepRgb.g,
      badgeDeepRgb.b,
    )} 100%)`,
    "--vote-theme-badge-border": rgbToHex(
      badgeBorderRgb.r,
      badgeBorderRgb.g,
      badgeBorderRgb.b,
    ),
    "--vote-theme-badge-ink": isLightBadge ? "#0c1322" : "#f6fbff",
    "--vote-theme-badge-ink-shadow": isLightBadge
      ? "0 1px 1px rgba(255, 255, 255, 0.5)"
      : "0 1px 2px rgba(4, 14, 34, 0.85)",
  };
};

export const extractThemeColorFromImageUrl = (url) => {
  if (!url || typeof window === "undefined" || typeof document === "undefined") {
    return Promise.resolve(DEFAULT_EDITION_THEME_COLOR);
  }
  if (IMAGE_COLOR_CACHE.has(url)) {
    return IMAGE_COLOR_CACHE.get(url);
  }
  const promise = new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith("data:") && !url.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve(DEFAULT_EDITION_THEME_COLOR);
          return;
        }
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        resolve(pickThemeColorFromImageData(data));
      } catch (err) {
        resolve(DEFAULT_EDITION_THEME_COLOR);
      }
    };
    img.onerror = () => resolve(DEFAULT_EDITION_THEME_COLOR);
    img.src = url;
  });
  IMAGE_COLOR_CACHE.set(url, promise);
  return promise;
};
