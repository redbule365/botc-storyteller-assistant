const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");

const OVERRIDES_FILE = path.resolve(__dirname, "../copy/overrides.json");
const DISPLAY_PATH = "plugins/storyteller-assistant/copy/overrides.json";
const API_PATH = "/__storyteller_copy_api/overrides";

const CUE_CARDS_FILE = path.resolve(__dirname, "../cue/cards.json");
const CUE_DISPLAY_PATH = "plugins/storyteller-assistant/cue/cards.json";
const CUE_API_PATH = "/__storyteller_copy_api/cue-cards";

const EDITIONS_FILE = path.resolve(__dirname, "../../../src/editions.json");
const EDITIONS_DISPLAY_PATH = "src/editions.json";
const EDITION_TABS_FILE = path.resolve(
  __dirname,
  "../../../src/editionTabs.json",
);
const EDITION_TABS_DISPLAY_PATH = "src/editionTabs.json";
const EDITIONS_ASSETS_DIR = path.resolve(
  __dirname,
  "../../../src/assets/editions",
);
const SCRIPT_IMAGES_DIR = path.resolve(
  __dirname,
  "../../../public/static/scripts",
);
const EDITIONS_API_PATH = "/__storyteller_copy_api/editions";

const MAX_BODY_BYTES = 24 * 1024 * 1024;

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const sanitizeOverridesPayload = (raw) => {
  const sanitized = {
    version: 1,
    updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : "",
    roles: {},
    system: {},
    ui: {},
    screens: {},
    removed: [],
  };

  if (isPlainObject(raw?.roles)) {
    Object.keys(raw.roles).forEach((roleId) => {
      const entry = raw.roles[roleId];
      if (!isPlainObject(entry)) return;
      const next = {};
      if (typeof entry.ability === "string") {
        next.ability = entry.ability.trim() ? entry.ability : "";
      }
      if (typeof entry.firstNightReminder === "string") {
        next.firstNightReminder = entry.firstNightReminder.trim()
          ? entry.firstNightReminder
          : "";
      }
      if (typeof entry.otherNightReminder === "string") {
        next.otherNightReminder = entry.otherNightReminder.trim()
          ? entry.otherNightReminder
          : "";
      }
      if (Object.keys(next).length) {
        sanitized.roles[roleId] = next;
      }
    });
  }

  if (isPlainObject(raw?.system)) {
    Object.keys(raw.system).forEach((stepId) => {
      const entry = raw.system[stepId];
      if (!isPlainObject(entry)) return;
      const next = {};
      if (typeof entry.roleName === "string") {
        next.roleName = entry.roleName.trim() ? entry.roleName : "";
      }
      if (typeof entry.reminder === "string") {
        next.reminder = entry.reminder.trim() ? entry.reminder : "";
      }
      if (Object.keys(next).length) {
        sanitized.system[stepId] = next;
      }
    });
  }

  if (isPlainObject(raw?.ui)) {
    Object.keys(raw.ui).forEach((key) => {
      const value = raw.ui[key];
      if (typeof value === "string") {
        sanitized.ui[key] = value.trim() ? value : "";
      }
    });
  }

  if (isPlainObject(raw?.screens)) sanitized.screens = raw.screens;
  if (Array.isArray(raw?.removed)) {
    sanitized.removed = [
      ...new Set(
        raw.removed.filter((item) => typeof item === "string" && item.trim()),
      ),
    ];
  }
  return sanitized;
};

const sanitizeCueConfigPayload = (raw) => {
  const sourceCards = Array.isArray(raw?.cards)
    ? raw.cards
    : Array.isArray(raw)
    ? raw
    : [];
  const seen = new Set();
  const cards = [];

  sourceCards.forEach((item, idx) => {
    if (!isPlainObject(item)) return;
    const id =
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim()
        : `custom_${idx}`;
    if (seen.has(id)) return;
    seen.add(id);
    const title =
      typeof item.title === "string" && item.title.trim()
        ? item.title.trim()
        : "自定义卡片";
    const content = typeof item.content === "string" ? item.content : "";
    const icon =
      typeof item.icon === "string" && item.icon.trim()
        ? item.icon.trim().slice(0, 4)
        : "📋";
    const fontSizeNum = Number(item.fontSize);
    const fontSize = Number.isFinite(fontSizeNum)
      ? Math.min(80, Math.max(24, Math.round(fontSizeNum)))
      : 52;
    const boundRoles = Array.isArray(item.boundRoles)
      ? [
          ...new Set(
            item.boundRoles
              .filter((roleId) => typeof roleId === "string" && roleId.trim())
              .map((roleId) => roleId.trim()),
          ),
        ]
      : [];
    const tokenRoles = Array.isArray(item.tokenRoles)
      ? [
          ...new Set(
            item.tokenRoles
              .filter((roleId) => typeof roleId === "string" && roleId.trim())
              .map((roleId) => roleId.trim()),
          ),
        ]
      : [];

    cards.push({
      id,
      title,
      content,
      icon,
      fontSize,
      boundRoles,
      showTokens: Boolean(item.showTokens),
      tokenRoles,
      isDefault: Boolean(item.isDefault),
    });
  });

  return {
    version: 1,
    updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : "",
    cards,
  };
};

const readOverridesFile = () => {
  if (!fs.existsSync(OVERRIDES_FILE)) {
    return {
      version: 1,
      updatedAt: "",
      roles: {},
      system: {},
      ui: {},
    };
  }
  const raw = fs.readFileSync(OVERRIDES_FILE, "utf8");
  return sanitizeOverridesPayload(JSON.parse(raw));
};

const readCueCardsFile = () => {
  if (!fs.existsSync(CUE_CARDS_FILE)) {
    return {
      version: 1,
      updatedAt: "",
      cards: [],
    };
  }
  const raw = fs.readFileSync(CUE_CARDS_FILE, "utf8");
  return sanitizeCueConfigPayload(JSON.parse(raw));
};

const dedupeStrings = (list) => {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  list.forEach((item) => {
    const str = typeof item === "string" ? item.trim() : "";
    if (!str || seen.has(str)) return;
    seen.add(str);
    result.push(str);
  });
  return result;
};

const sanitizeEditionTabsPayload = (rawTabs) => {
  const source = Array.isArray(rawTabs) ? rawTabs : [];
  const seen = new Set();
  const tabs = [];
  const customAll = source.find(
    (item) => isPlainObject(item) && item.id === "all",
  );
  tabs.push({
    id: "all",
    label:
      typeof customAll?.label === "string" && customAll.label.trim()
        ? customAll.label.trim()
        : "全部",
    isBuiltin: true,
  });
  seen.add("all");

  source.forEach((item, index) => {
    if (!isPlainObject(item)) return;
    const id =
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim()
        : `tab_${index}`;
    if (seen.has(id)) return;
    seen.add(id);
    const entry = {
      id,
      label:
        typeof item.label === "string" && item.label.trim()
          ? item.label.trim()
          : id,
      isBuiltin: Boolean(item.isBuiltin),
    };
    if (item.hidden) {
      entry.hidden = true;
    }
    tabs.push(entry);
  });
  return tabs;
};

const sanitizeEditionsArrayPayload = (rawEditions) => {
  const source = Array.isArray(rawEditions) ? rawEditions : [];
  const seen = new Set();
  const editions = [];
  source.forEach((raw, index) => {
    if (!isPlainObject(raw)) return;
    const id =
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id.trim()
        : `custom_edition_${index}`;
    if (seen.has(id)) return;
    seen.add(id);
    const isOfficial = Boolean(raw.isOfficial);
    const isTeensyville = Boolean(raw.isTeensyville);
    const next = {
      id,
      name:
        typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : id,
      author: typeof raw.author === "string" ? raw.author.trim() : "",
      description: typeof raw.description === "string" ? raw.description : "",
      playerRange:
        typeof raw.playerRange === "string" && raw.playerRange.trim()
          ? raw.playerRange.trim()
          : isTeensyville
          ? "支持5 - 6"
          : "支持7 - 15",
      level:
        typeof raw.level === "string" && raw.level.trim()
          ? raw.level.trim()
          : "进阶",
      roles: dedupeStrings(raw.roles),
      isOfficial,
    };

    const minPlayers = Number(raw.minPlayers);
    if (Number.isFinite(minPlayers) && minPlayers > 0) {
      next.minPlayers = Math.round(minPlayers);
    }
    const maxPlayers = Number(raw.maxPlayers);
    if (Number.isFinite(maxPlayers) && maxPlayers > 0) {
      next.maxPlayers = Math.round(maxPlayers);
    }
    if (isTeensyville) {
      next.isTeensyville = true;
      if (!next.maxPlayers || next.maxPlayers > 6) {
        next.maxPlayers = 6;
      }
    }
    if (raw.isMedium) {
      next.isMedium = true;
    }
    if (typeof raw.category === "string" && raw.category.trim()) {
      next.category = raw.category.trim();
    }
    if (typeof raw.version === "string" && raw.version.trim()) {
      next.version = raw.version.trim();
    }
    if (Array.isArray(raw.fabled)) {
      const fabled = dedupeStrings(raw.fabled);
      if (fabled.length) next.fabled = fabled;
    }
    if (Array.isArray(raw.jinxes)) {
      const jinxes = raw.jinxes
        .filter((item) => typeof item === "string" && item.trim())
        .map((item) => item.trim());
      if (jinxes.length) next.jinxes = jinxes;
    }
    if (Array.isArray(raw.tabs)) {
      next.tabs = dedupeStrings(raw.tabs).filter((tabId) => tabId !== "all");
    }
    if (raw.hidden) {
      next.hidden = true;
    }
    if (typeof raw.coverImage === "string" && raw.coverImage.trim()) {
      next.coverImage = raw.coverImage.trim();
    }
    if (isPlainObject(raw.scriptImages)) {
      const back =
        typeof raw.scriptImages.back === "string"
          ? raw.scriptImages.back.trim()
          : "";
      const front =
        typeof raw.scriptImages.front === "string"
          ? raw.scriptImages.front.trim()
          : "";
      if (back || front) {
        next.scriptImages = {};
        if (back) next.scriptImages.back = back;
        if (front) next.scriptImages.front = front;
      }
    }
    editions.push(next);
  });
  return editions;
};

const readEditionsProjectConfig = () => {
  const editions = fs.existsSync(EDITIONS_FILE)
    ? sanitizeEditionsArrayPayload(
        JSON.parse(fs.readFileSync(EDITIONS_FILE, "utf8")),
      )
    : [];
  const tabs = fs.existsSync(EDITION_TABS_FILE)
    ? sanitizeEditionTabsPayload(
        JSON.parse(fs.readFileSync(EDITION_TABS_FILE, "utf8")),
      )
    : sanitizeEditionTabsPayload([]);
  return {
    version: 1,
    updatedAt: "",
    editions,
    tabs,
  };
};

const downloadBinaryBuffer = (urlStr, redirectCount = 0) =>
  new Promise((resolve, reject) => {
    if (redirectCount > 5) {
      reject(new Error("重定向次数过多"));
      return;
    }
    let parsedUrl;
    try {
      parsedUrl = new URL(urlStr);
    } catch (err) {
      reject(new Error("无效图片地址"));
      return;
    }
    const client = parsedUrl.protocol === "https:" ? https : http;
    const req = client.get(
      urlStr,
      {
        headers: {
          "User-Agent": "BOTC-Storyteller-Assistant/1.0",
        },
        timeout: 12000,
      },
      (response) => {
        if (
          response.statusCode >= 300 &&
          response.statusCode < 400 &&
          response.headers.location
        ) {
          const nextUrl = new URL(response.headers.location, urlStr).toString();
          response.resume();
          downloadBinaryBuffer(nextUrl, redirectCount + 1)
            .then(resolve)
            .catch(reject);
          return;
        }
        if (response.statusCode !== 200) {
          response.resume();
          reject(new Error(`HTTP ${response.statusCode}`));
          return;
        }
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => resolve(Buffer.concat(chunks)));
        response.on("error", reject);
      },
    );
    req.on("timeout", () => {
      req.destroy(new Error("下载超时"));
    });
    req.on("error", reject);
  });

const persistCoverImages = async (editions) => {
  const savedCovers = [];
  const failedCovers = [];
  if (!fs.existsSync(EDITIONS_ASSETS_DIR)) {
    fs.mkdirSync(EDITIONS_ASSETS_DIR, { recursive: true });
  }

  for (let i = 0; i < editions.length; i += 1) {
    const edition = editions[i];
    const cover = edition.coverImage;
    if (!cover) continue;
    const safeId = edition.id.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeId) continue;
    const targetFile = path.join(EDITIONS_ASSETS_DIR, `${safeId}.png`);

    if (cover.startsWith("data:image/")) {
      const commaIdx = cover.indexOf(",");
      if (commaIdx > -1) {
        try {
          const buffer = Buffer.from(cover.slice(commaIdx + 1), "base64");
          fs.writeFileSync(targetFile, buffer);
          delete edition.coverImage;
          savedCovers.push(edition.id);
        } catch (err) {
          failedCovers.push({ id: edition.id, error: err.message });
        }
      }
    } else if (/^https?:\/\//i.test(cover)) {
      try {
        const buffer = await downloadBinaryBuffer(cover);
        if (buffer && buffer.length > 0) {
          fs.writeFileSync(targetFile, buffer);
          delete edition.coverImage;
          savedCovers.push(edition.id);
        }
      } catch (err) {
        failedCovers.push({ id: edition.id, error: err.message });
      }
    }
  }

  return { savedCovers, failedCovers };
};

const detectImageExtension = (source, buffer) => {
  if (typeof source === "string" && source.startsWith("data:image/")) {
    const mimeMatch = source.match(/^data:image\/([a-z0-9.+-]+);/i);
    if (mimeMatch) {
      const subtype = mimeMatch[1].toLowerCase();
      if (subtype === "jpeg" || subtype === "jpg") return "jpg";
      if (subtype === "png") return "png";
      if (subtype === "webp") return "webp";
      if (subtype === "gif") return "gif";
    }
  }
  if (Buffer.isBuffer(buffer) && buffer.length >= 12) {
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return "png";
    }
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return "jpg";
    }
    if (
      buffer.slice(0, 4).toString("ascii") === "RIFF" &&
      buffer.slice(8, 12).toString("ascii") === "WEBP"
    ) {
      return "webp";
    }
    if (buffer.slice(0, 4).toString("ascii") === "GIF8") {
      return "gif";
    }
  }
  if (typeof source === "string" && /^https?:\/\//i.test(source)) {
    try {
      const ext = path.extname(new URL(source).pathname).toLowerCase();
      if (ext === ".jpeg" || ext === ".jpg") return "jpg";
      if (ext === ".png") return "png";
      if (ext === ".webp") return "webp";
      if (ext === ".gif") return "gif";
    } catch (e) {
      // ignore invalid URL
    }
  }
  return "jpg";
};

const persistScriptImages = async (editions) => {
  const savedScriptImages = [];
  const failedScriptImages = [];
  if (!fs.existsSync(SCRIPT_IMAGES_DIR)) {
    fs.mkdirSync(SCRIPT_IMAGES_DIR, { recursive: true });
  }

  const sides = ["back", "front"];
  for (let i = 0; i < editions.length; i += 1) {
    const edition = editions[i];
    if (!isPlainObject(edition.scriptImages)) continue;
    const safeId = edition.id.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeId) continue;

    for (let s = 0; s < sides.length; s += 1) {
      const side = sides[s];
      const value = edition.scriptImages[side];
      if (typeof value !== "string" || !value.trim()) continue;

      let buffer = null;
      if (value.startsWith("data:image/")) {
        const commaIdx = value.indexOf(",");
        if (commaIdx > -1) {
          try {
            buffer = Buffer.from(value.slice(commaIdx + 1), "base64");
          } catch (err) {
            failedScriptImages.push({
              id: edition.id,
              side,
              error: err.message,
            });
            continue;
          }
        }
      } else if (/^https?:\/\//i.test(value)) {
        try {
          buffer = await downloadBinaryBuffer(value);
        } catch (err) {
          failedScriptImages.push({
            id: edition.id,
            side,
            error: err.message,
          });
          continue;
        }
      } else {
        continue;
      }

      if (buffer && buffer.length > 0) {
        try {
          const ext = detectImageExtension(value, buffer);
          const fileName = `${safeId}-${side}.${ext}`;
          const targetFile = path.join(SCRIPT_IMAGES_DIR, fileName);
          ["jpg", "png", "webp", "gif"].forEach((candidateExt) => {
            if (candidateExt === ext) return;
            const stalePath = path.join(
              SCRIPT_IMAGES_DIR,
              `${safeId}-${side}.${candidateExt}`,
            );
            if (fs.existsSync(stalePath)) {
              try {
                fs.unlinkSync(stalePath);
              } catch (e) {
                // ignore stale file cleanup error
              }
            }
          });
          fs.writeFileSync(targetFile, buffer);
          const versionHash = crypto
            .createHash("sha256")
            .update(buffer)
            .digest("hex")
            .slice(0, 8);
          edition.scriptImages[side] =
            `static/scripts/${fileName}?v=${versionHash}`;
          savedScriptImages.push(`${edition.id}:${side}`);
        } catch (err) {
          failedScriptImages.push({
            id: edition.id,
            side,
            error: err.message,
          });
        }
      }
    }
  }

  return { savedScriptImages, failedScriptImages };
};

const sendJson = (res, statusCode, payload) => {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
};

const readJsonBody = (req, res, onParsed) => {
  let body = "";
  let size = 0;
  let aborted = false;

  req.on("data", (chunk) => {
    if (aborted) return;
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      aborted = true;
      sendJson(res, 413, { error: "请求体过大，超过 1MB 限制。" });
      return;
    }
    body += chunk.toString("utf8");
  });

  req.on("end", () => {
    if (aborted) return;
    try {
      const parsed = JSON.parse(body || "{}");
      onParsed(parsed);
    } catch (err) {
      sendJson(res, 400, {
        error: `写入项目配置文件失败：${err.message}`,
      });
    }
  });

  req.on("error", (err) => {
    if (aborted) return;
    aborted = true;
    sendJson(res, 500, { error: `请求读取异常：${err.message}` });
  });
};

const createCopyAdminMiddleware = () => (req, res, next) => {
  const urlPath = (req.url || "").split("?")[0];

  if (urlPath === API_PATH) {
    if (req.method === "GET") {
      try {
        const overrides = readOverridesFile();
        return sendJson(res, 200, {
          available: true,
          filePath: DISPLAY_PATH,
          overrides,
        });
      } catch (err) {
        return sendJson(res, 500, {
          error: `读取项目配置文件失败：${err.message}`,
        });
      }
    }

    if (req.method === "POST") {
      readJsonBody(req, res, (parsed) => {
        const source = isPlainObject(parsed.overrides)
          ? parsed.overrides
          : parsed;
        const sanitized = sanitizeOverridesPayload(source);
        sanitized.updatedAt = new Date().toISOString();
        fs.writeFileSync(
          OVERRIDES_FILE,
          `${JSON.stringify(sanitized, null, 2)}\n`,
          "utf8",
        );
        sendJson(res, 200, {
          ok: true,
          filePath: DISPLAY_PATH,
          overrides: sanitized,
        });
      });
      return undefined;
    }

    return sendJson(res, 405, { error: "仅支持 GET 与 POST 请求。" });
  }

  if (urlPath === CUE_API_PATH) {
    if (req.method === "GET") {
      try {
        const config = readCueCardsFile();
        return sendJson(res, 200, {
          available: true,
          filePath: CUE_DISPLAY_PATH,
          config,
        });
      } catch (err) {
        return sendJson(res, 500, {
          error: `读取项目亮牌配置文件失败：${err.message}`,
        });
      }
    }

    if (req.method === "POST") {
      readJsonBody(req, res, (parsed) => {
        const source = isPlainObject(parsed.config) ? parsed.config : parsed;
        const sanitized = sanitizeCueConfigPayload(source);
        sanitized.updatedAt = new Date().toISOString();
        fs.writeFileSync(
          CUE_CARDS_FILE,
          `${JSON.stringify(sanitized, null, 2)}\n`,
          "utf8",
        );
        sendJson(res, 200, {
          ok: true,
          filePath: CUE_DISPLAY_PATH,
          config: sanitized,
        });
      });
      return undefined;
    }

    return sendJson(res, 405, { error: "仅支持 GET 与 POST 请求。" });
  }

  if (urlPath === EDITIONS_API_PATH) {
    if (req.method === "GET") {
      try {
        const config = readEditionsProjectConfig();
        return sendJson(res, 200, {
          available: true,
          filePath: EDITIONS_DISPLAY_PATH,
          tabsFilePath: EDITION_TABS_DISPLAY_PATH,
          config,
        });
      } catch (err) {
        return sendJson(res, 500, {
          error: `读取项目剧本配置文件失败：${err.message}`,
        });
      }
    }

    if (req.method === "POST") {
      readJsonBody(req, res, async (parsed) => {
        try {
          const source = isPlainObject(parsed.config) ? parsed.config : parsed;
          const editions = sanitizeEditionsArrayPayload(source.editions);
          const tabs = sanitizeEditionTabsPayload(source.tabs);
          const { savedCovers, failedCovers } =
            await persistCoverImages(editions);
          const { savedScriptImages, failedScriptImages } =
            await persistScriptImages(editions);
          fs.writeFileSync(
            EDITIONS_FILE,
            `${JSON.stringify(editions, null, 2)}\n`,
            "utf8",
          );
          fs.writeFileSync(
            EDITION_TABS_FILE,
            `${JSON.stringify(tabs, null, 2)}\n`,
            "utf8",
          );
          sendJson(res, 200, {
            ok: true,
            filePath: EDITIONS_DISPLAY_PATH,
            tabsFilePath: EDITION_TABS_DISPLAY_PATH,
            savedCovers,
            failedCovers,
            savedScriptImages,
            failedScriptImages,
            config: {
              version: 1,
              updatedAt: new Date().toISOString(),
              editions,
              tabs,
            },
          });
        } catch (err) {
          sendJson(res, 500, {
            error: `写入项目剧本配置文件失败：${err.message}`,
          });
        }
      });
      return undefined;
    }

    return sendJson(res, 405, { error: "仅支持 GET 与 POST 请求。" });
  }

  return next();
};

module.exports = {
  API_PATH,
  CUE_API_PATH,
  EDITIONS_API_PATH,
  OVERRIDES_FILE,
  CUE_CARDS_FILE,
  EDITIONS_FILE,
  EDITION_TABS_FILE,
  sanitizeOverridesPayload,
  createCopyAdminMiddleware,
};
