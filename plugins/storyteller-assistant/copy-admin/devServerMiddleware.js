const fs = require("fs");
const path = require("path");

const OVERRIDES_FILE = path.resolve(__dirname, "../copy/overrides.json");
const DISPLAY_PATH = "plugins/storyteller-assistant/copy/overrides.json";
const API_PATH = "/__storyteller_copy_api/overrides";

const CUE_CARDS_FILE = path.resolve(__dirname, "../cue/cards.json");
const CUE_DISPLAY_PATH = "plugins/storyteller-assistant/cue/cards.json";
const CUE_API_PATH = "/__storyteller_copy_api/cue-cards";

const MAX_BODY_BYTES = 1024 * 1024;

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const sanitizeOverridesPayload = (raw) => {
  const sanitized = {
    version: 1,
    updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : "",
    roles: {},
    system: {},
    ui: {},
  };

  if (isPlainObject(raw?.roles)) {
    Object.keys(raw.roles).forEach((roleId) => {
      const entry = raw.roles[roleId];
      if (!isPlainObject(entry)) return;
      const next = {};
      if (typeof entry.ability === "string" && entry.ability.trim()) {
        next.ability = entry.ability;
      }
      if (
        typeof entry.firstNightReminder === "string" &&
        entry.firstNightReminder.trim()
      ) {
        next.firstNightReminder = entry.firstNightReminder;
      }
      if (
        typeof entry.otherNightReminder === "string" &&
        entry.otherNightReminder.trim()
      ) {
        next.otherNightReminder = entry.otherNightReminder;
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
      if (typeof entry.roleName === "string" && entry.roleName.trim()) {
        next.roleName = entry.roleName;
      }
      if (typeof entry.reminder === "string" && entry.reminder.trim()) {
        next.reminder = entry.reminder;
      }
      if (Object.keys(next).length) {
        sanitized.system[stepId] = next;
      }
    });
  }

  if (isPlainObject(raw?.ui)) {
    Object.keys(raw.ui).forEach((key) => {
      const value = raw.ui[key];
      if (typeof value === "string" && value.trim()) {
        sanitized.ui[key] = value;
      }
    });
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

  return next();
};

module.exports = {
  API_PATH,
  CUE_API_PATH,
  OVERRIDES_FILE,
  CUE_CARDS_FILE,
  createCopyAdminMiddleware,
};
