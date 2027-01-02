import projectCueConfigJSON from "./cards.json";

export const CUE_CARDS_STORAGE_KEY = "storyteller_cue_cards_v1";
export const CUE_PREFS_STORAGE_KEY = "storyteller_cue_prefs_v1";
export const CUE_API_ENDPOINT = "/__storyteller_copy_api/cue-cards";

export const CUE_COLOR_PALETTE = [
  {
    id: "red",
    label: "红",
    name: "红色",
    legacyHex: "#d64545",
    darkHex: "#ff7875",
    parchmentHex: "#c0392b",
  },
  {
    id: "blue",
    label: "蓝",
    name: "蓝色",
    legacyHex: "#4b7db4",
    darkHex: "#7bb3ff",
    parchmentHex: "#245ca8",
  },
  {
    id: "purple",
    label: "紫",
    name: "紫色",
    legacyHex: "#7a6b8e",
    darkHex: "#c99cff",
    parchmentHex: "#6f4a99",
  },
  {
    id: "green",
    label: "绿",
    name: "绿色",
    legacyHex: "#5a9d6f",
    darkHex: "#72d896",
    parchmentHex: "#2d7d46",
  },
  {
    id: "orange",
    label: "橙",
    name: "橙色",
    legacyHex: "#d89454",
    darkHex: "#ffb86c",
    parchmentHex: "#b85d19",
  },
  {
    id: "gold",
    label: "金",
    name: "金色",
    legacyHex: "#d8b26e",
    darkHex: "#f3dca8",
    parchmentHex: "#8d6218",
  },
];

export const CUE_DYNAMIC_VARIABLES = [
  { token: "{{alignment}}", label: "换角后阵营", desc: "按实际阵营着色的善良或邪恶" },
  { token: "{{alignedRole}}", label: "阵营色角色", desc: "舞蛇人换角或双子通知中的角色名" },
  { token: "{{alignedSeat}}", label: "阵营色座位", desc: "双子通知中对方的座位与昵称" },
  { token: "{{dayNumber}}", label: "公告天数", desc: "利维坦即将到来的白天序号" },
  { token: "{{sageSeats}}", label: "贤者座位", desc: "贤者选中的两名玩家" },
  {
    token: "{{targetRole}}",
    label: "选中角色名",
    desc: "洗脑师 / 麻脸巫婆 / 哲学家等选定的角色名称",
  },
  {
    token: "{{goodRole}}",
    label: "筑梦师善良角色",
    desc: "筑梦师步骤中选定的善良角色名称",
  },
  {
    token: "{{evilRole}}",
    label: "筑梦师邪恶角色",
    desc: "筑梦师步骤中选定的邪恶角色名称",
  },
  {
    token: "{{bluffs}}",
    label: "恶魔伪装",
    desc: "魔典左下角已配置的 3 个不在场善良角色",
  },
  {
    token: "{{demonSeats}}",
    label: "恶魔座位",
    desc: "当前在场恶魔的座位号与昵称",
  },
  {
    token: "{{minionSeats}}",
    label: "爪牙座位",
    desc: "当前在场爪牙的座位号与昵称",
  },
  {
    token: "{{marionetteSeat}}",
    label: "提线木偶座位",
    desc: "当前在场提线木偶的座位号与昵称",
  },
  {
    token: "{{actorSeat}}",
    label: "发动能力玩家座位",
    desc: "当前步骤发动能力玩家的座位号与昵称（如守夜人）",
  },
  {
    token: "{{answer}}",
    label: "结果/数字/方向",
    desc: "数字类角色结果、修行者方向或郎中词语等动态内容",
  },
  {
    token: "{{targetPlayers}}",
    label: "选中玩家",
    desc: "当前夜间步骤在魔典中点选的目标玩家",
  },
  {
    token: "{{goodTwinSeat}}",
    label: "善良双子座位",
    desc: "镜像双子对立的善良玩家座位号与昵称",
  },
  {
    token: "{{evilTwinSeat}}",
    label: "镜像双子座位",
    desc: "镜像双子本人的座位号与昵称",
  },
  {
    token: "{{lunaticSeat}}",
    label: "疯子座位",
    desc: "当前在场疯子的座位号与昵称",
  },
  {
    token: "{{lunaticMinionSeats}}",
    label: "疯子假爪牙座位",
    desc: "准备阶段为疯子配置的假爪牙座位号与昵称",
  },
  {
    token: "{{lunaticMarionetteSeat}}",
    label: "疯子假提线木偶座位",
    desc: "为疯子配置的假提线木偶座位号与昵称",
  },
  {
    token: "{{lunaticChoice}}",
    label: "疯子选择提示",
    desc: "有目标时显示“选择了”，无目标时留空",
  },
  {
    token: "{{lunaticAttackSeats}}",
    label: "疯子选择目标",
    desc: "疯子当晚选择攻击的玩家座位号与昵称（若疯子未选目标如疯子珀憋刀，则显示“没有选择目标”）",
  },
  {
    token: "{{outsiderRoles}}",
    label: "在场外来者角色",
    desc: "当前在场的外来者角色名称（如教父首夜得知）",
  },
  {
    token: "{{currentDemon}}",
    label: "当前恶魔种类",
    desc: "当前在场恶魔的角色名称（如红唇女郎接班时展示）",
  },
];

const COLOR_HEX_TO_ID = CUE_COLOR_PALETTE.reduce((acc, item) => {
  acc[item.legacyHex.toLowerCase()] = item.id;
  acc[item.darkHex.toLowerCase()] = item.id;
  acc[item.parchmentHex.toLowerCase()] = item.id;
  acc[item.id] = item.id;
  return acc;
}, {});

const COLOR_BY_ID = CUE_COLOR_PALETTE.reduce((acc, item) => {
  acc[item.id] = item;
  return acc;
}, {});

const CORE_CUE_CARDS = [
  {
    id: "lunatic_marionette",
    title: "向疯子展示假提线木偶",
    content: "<span style=\"color: #d89454\">{{lunaticMarionetteSeat}}</span>是你的<span style=\"color: #d64545\">提线木偶</span>",
    icon: "😵",
    fontSize: 50,
    boundRoles: ["lunatic"],
    showTokens: false,
    tokenRoles: ["marionette"],
    isDefault: true,
  },
  {
    id: "absent",
    title: "不在场角色",
    content: "以下三名角色不在场",
    icon: "❌",
    fontSize: 52,
    boundRoles: ["demon-info"],
    showTokens: true,
    isDefault: true,
  },
  {
    id: "demon",
    title: "恶魔信息",
    content: "他是恶魔",
    icon: "😈",
    fontSize: 56,
    boundRoles: ["minion-info"],
    showTokens: false,
    isDefault: true,
  },
  {
    id: "mad_as",
    title: "洗脑提示",
    content: '你被洗脑为：\n<span style="color: #d89454">{{targetRole}}</span>',
    icon: "🧠",
    fontSize: 48,
    boundRoles: ["cerenovus"],
    showTokens: true,
    isDefault: true,
  },
  {
    id: "barber_wake",
    title: "理发师",
    content: "理发师已死亡\n可选择两名玩家交换角色",
    icon: "💈",
    fontSize: 48,
    boundRoles: ["barber"],
    showTokens: false,
    tokenRoles: ["barber"],
    isDefault: true,
  },
  {
    id: "you_are",
    title: "你的新角色",
    content: "你现在是{{alignment}}的\n{{alignedRole}}",
    icon: "🎭",
    fontSize: 54,
    boundRoles: ["snakecharmer"],
    showTokens: true,
    isDefault: true,
  },
  {
    id: "chosen_by",
    title: "能力选中",
    content: "该角色选中了你",
    icon: "👉",
    fontSize: 52,
    boundRoles: [],
    showTokens: false,
    isDefault: true,
  },
  {
    id: "eviltwin_to_evil",
    title: "告知镜像双子",
    content:
      '你的对立双子是\n<span style="color: #4b7db4">{{goodTwinSeat}}</span>',
    icon: "👯",
    fontSize: 48,
    boundRoles: ["eviltwin"],
    showTokens: true,
    isDefault: true,
  },
  {
    id: "eviltwin_to_good",
    title: "告知善良双子",
    content:
      '你的对立双子是\n<span style="color: #d64545">{{evilTwinSeat}}</span>',
    icon: "👯",
    fontSize: 48,
    boundRoles: ["eviltwin"],
    showTokens: true,
    isDefault: true,
  },
  {
    id: "fanggu_jump",
    title: "外来接方古",
    content:
      '你现在是<span style="color: #d64545">邪恶</span>的<span style="color: #d64545">方古</span>',
    icon: "😈",
    fontSize: 52,
    boundRoles: ["fanggu"],
    showTokens: true,
    isDefault: true,
  },
  {
    id: "seamstress_same",
    title: "同阵营（是）",
    content: '<span style="color: #5a9d6f">是</span>\n他们属于同一阵营',
    icon: "🧵",
    fontSize: 54,
    boundRoles: ["seamstress"],
    showTokens: false,
    isDefault: true,
  },
  {
    id: "seamstress_diff",
    title: "不同阵营（否）",
    content: '<span style="color: #d64545">否</span>\n他们属于不同阵营',
    icon: "🧵",
    fontSize: 54,
    boundRoles: ["seamstress"],
    showTokens: false,
    isDefault: true,
  },
  {
    id: "clockmaker_num",
    title: "钟表匠数字",
    content: '<span style="color: #d8b26e">{{answer}}</span>',
    icon: "⏱️",
    fontSize: 64,
    boundRoles: ["clockmaker"],
    showTokens: false,
    isDefault: true,
  },
  {
    id: "oracle_num",
    title: "神谕者数字",
    content: '<span style="color: #d8b26e">0</span>',
    icon: "🔮",
    fontSize: 54,
    boundRoles: ["oracle"],
    showTokens: false,
    isDefault: true,
  },
  {
    id: "mathematician_num",
    title: "数学家数字",
    content: '<span style="color: #d8b26e">0</span>',
    icon: "🔢",
    fontSize: 60,
    boundRoles: ["mathematician"],
    showTokens: false,
    isDefault: true,
  },
  {
    id: "juggler_num",
    title: "杂耍艺人数字",
    content: '<span style="color: #d8b26e">{{answer}}</span>',
    icon: "🔢",
    fontSize: 60,
    boundRoles: ["juggler"],
    showTokens: false,
    isDefault: true,
  },
  {
    id: "dreamer_pair",
    title: "筑梦师信息",
    content:
      '该玩家可能是：\n<span style="color: #4b7db4">{{goodRole}}</span> / <span style="color: #d64545">{{evilRole}}</span>',
    icon: "🌙",
    fontSize: 44,
    boundRoles: ["dreamer"],
    showTokens: true,
    isDefault: true,
  },
  {
    id: "sage_info",
    title: "贤者信息",
    content: "{{sageSeats}}\n其中一名是杀死你的恶魔",
    icon: "🦉",
    fontSize: 52,
    boundRoles: ["sage"],
    showTokens: false,
    isDefault: true,
  },
  {
    id: "lunatic_reveal_to_demon",
    title: "告知真恶魔疯子",
    content:
      '<span style="color: #d89454">{{lunaticSeat}}</span>\n是<span style="color: #4b7db4">疯子</span>',
    icon: "😵",
    fontSize: 50,
    boundRoles: ["lunatic"],
    showTokens: false,
    tokenRoles: ["lunatic"],
    isDefault: true,
  },
  {
    id: "lunatic_attack_to_demon",
    title: "告知恶魔疯子目标",
    content:
      '疯子{{lunaticChoice}}<span style="color: #d89454">{{lunaticAttackSeats}}</span>',
    icon: "🤪",
    fontSize: 48,
    boundRoles: ["lunatic"],
    showTokens: false,
    tokenRoles: ["lunatic"],
    isDefault: true,
  },
  {
    id: "marionette_reveal",
    title: "提线木偶",
    content:
      '<span style="color: #d89454">{{marionetteSeat}}</span>是你的<span style="color: #d64545">提线木偶</span>',
    icon: "🎭",
    fontSize: 48,
    boundRoles: ["marionette"],
    showTokens: false,
    tokenRoles: ["marionette"],
    isDefault: true,
  },
  {
    id: "yinyangshi_roles",
    title: "阴阳师信息",
    content: "其中有且只有两个角色在场",
    icon: "☯️",
    fontSize: 48,
    boundRoles: ["yinyangshi"],
    showTokens: true,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "nightwatchman_reveal",
    title: "守夜人",
    content:
      '<span style="color: #4b7db4">{{actorSeat}}</span>是<span style="color: #4b7db4">守夜人</span>',
    icon: "🔦",
    fontSize: 50,
    boundRoles: ["nightwatchman"],
    showTokens: false,
    tokenRoles: ["nightwatchman"],
    isDefault: true,
  },
  {
    id: "shugenja_info",
    title: "修行者信息",
    content: '<span style="color: #d8b26e">{{answer}}</span>',
    icon: "🧭",
    fontSize: 56,
    boundRoles: ["shugenja"],
    showTokens: false,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "general_info",
    title: "将军信息",
    content: '<span style="color: #d8b26e">{{answer}}</span>',
    icon: "🎖️",
    fontSize: 56,
    boundRoles: ["general"],
    showTokens: false,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "langzhong_info",
    title: "郎中信息",
    content: '<span style="color: #d8b26e">{{answer}}</span>',
    icon: "🩺",
    fontSize: 48,
    boundRoles: ["langzhong"],
    showTokens: false,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "dianxiaoer_info",
    title: "店小二信息",
    content:
      '<span style="color: #4b7db4">{{targetPlayers}}</span>\n是<span style="color: #4b7db4">善良</span>玩家',
    icon: "🏮",
    fontSize: 44,
    boundRoles: ["dianxiaoer"],
    showTokens: false,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "highpriestess_info",
    title: "女祭司信息",
    content: '请与<span style="color: #d89454">{{targetPlayers}}</span>交流',
    icon: "🕯️",
    fontSize: 46,
    boundRoles: ["highpriestess"],
    showTokens: false,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "pixie_info",
    title: "小精灵信息",
    content: '<span style="color: #4b7db4">{{targetRole}}</span>',
    icon: "🧚",
    fontSize: 48,
    boundRoles: ["pixie"],
    showTokens: true,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "alchemist_info",
    title: "炼金术士信息",
    content: '你拥有<span style="color: #d64545">{{targetRole}}</span>的能力',
    icon: "⚗️",
    fontSize: 46,
    boundRoles: ["alchemist"],
    showTokens: true,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "steward_info",
    title: "事务官信息",
    content:
      '<span style="color: #4b7db4">{{targetPlayers}}</span>是<span style="color: #4b7db4">善良</span>玩家',
    icon: "☞",
    fontSize: 44,
    boundRoles: ["steward"],
    showTokens: false,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "bingbi_info",
    title: "秉笔信息",
    content:
      '<span style="color: #d64545">{{targetPlayers}}</span>是<span style="color: #d64545">邪恶</span>玩家',
    icon: "☞",
    fontSize: 44,
    boundRoles: ["bingbi"],
    showTokens: false,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "widow_grimoire",
    title: "寡妇查看魔典",
    content: "请查看魔典",
    icon: "🕷️",
    fontSize: 58,
    boundRoles: ["widow"],
    showTokens: false,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "widow_in_play",
    title: "通知善良玩家寡妇在场",
    content: '场上有一名<span style="color: #d64545">寡妇</span>',
    icon: "🕷️",
    fontSize: 50,
    boundRoles: ["widow"],
    showTokens: true,
    tokenRoles: ["widow"],
    isDefault: true,
  },
  {
    id: "bountyhunter_info",
    title: "赏金猎人信息",
    content:
      '<span style="color: #d64545">{{targetPlayers}}</span>是<span style="color: #d64545">邪恶</span>玩家',
    icon: "🎯",
    fontSize: 44,
    boundRoles: ["bountyhunter"],
    showTokens: false,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "bountyhunter_evil_notify",
    title: "赏金猎人转邪恶通知",
    content: '你现在是<span style="color: #d64545">邪恶</span>阵营',
    icon: "👎",
    fontSize: 54,
    boundRoles: ["bountyhunter"],
    showTokens: false,
    tokenRoles: [],
    isDefault: true,
  },
  {
    id: "lilmonsta_offer",
    title: "小怪宝单独询问",
    content: '你愿意今晚照看<span style="color: #d64545">小怪宝</span>吗？',
    icon: "👾",
    fontSize: 46,
    boundRoles: ["lilmonsta"],
    showTokens: true,
    tokenRoles: ["lilmonsta"],
    isDefault: true,
  },
  {
    id: "lilmonsta_hold",
    title: "小怪宝照看投票",
    content:
      '请共同指向一名玩家\n由他今晚照看<span style="color: #d64545">小怪宝</span>',
    icon: "👾",
    fontSize: 46,
    boundRoles: ["lilmonsta"],
    showTokens: true,
    tokenRoles: ["lilmonsta"],
    isDefault: true,
  },
];

// Include project system templates on reset and when upgrading older libraries.
const coreIds = new Set(CORE_CUE_CARDS.map((card) => card.id));
export const DEFAULT_CUE_CARDS = [
  ...CORE_CUE_CARDS,
  ...projectCueConfigJSON.cards.filter((card) => card.isDefault && !coreIds.has(card.id)),
];

export const DEFAULT_CUE_CARD_IDS = new Set(
  DEFAULT_CUE_CARDS.map((card) => card.id),
);

export const DEFAULT_CUE_PREFS = {
  theme: "dark", // "dark" | "parchment"
  flipped: false,
};

const clampFontSize = (value, fallback = 52) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(80, Math.max(24, Math.round(num)));
};

const parseTimestamp = (value) => {
  if (typeof value !== "string" || !value) return 0;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
};

const normalizeBoundRoles = (rawRoles, fallback = []) => {
  if (!Array.isArray(rawRoles)) return [...fallback];
  const seen = new Set();
  const result = [];
  rawRoles.forEach((roleId) => {
    if (typeof roleId !== "string") return;
    const trimmed = roleId.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    result.push(trimmed);
  });
  return result;
};

export const cloneDefaultCueCards = () =>
  DEFAULT_CUE_CARDS.map((card) => ({
    ...card,
    boundRoles: [...card.boundRoles],
    tokenRoles: [...(card.tokenRoles || [])],
  }));

// Only upgrade exact historical templates, preserving user edits.
const legacyContents = {
  lunatic_attack_to_demon: "疯子选择了<span style=\"color: #d89454\">{{lunaticAttackSeats}}</span>",
  you_are: "你现在是<span style=\"color: #d64545\">邪恶</span>的<span style=\"color: #d64545\">{{targetRole}}</span>",
  custom_1796883999433_8jbl: "你现在是<span style=\"color: #4b7db4\">善良</span>的<span style=\"color: #4b7db4\">舞蛇人</span>",
  leviathan_day: "今天是第\n<span style=\"color: #d8b26e\">1</span>天",
  sage_info: "其中一名是杀死你的恶魔",
  mathematician_num: "<span style=\"color: #d8b26e\">0</span>",
  juggler_num: "<span style=\"color: #d8b26e\">0</span>",
};

export const normalizeCueCard = (raw = {}, fallbackId = "") => {
  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : fallbackId ||
        `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const defaultCard = DEFAULT_CUE_CARDS.find((item) => item.id === id);
  const title =
    typeof raw.title === "string" && raw.title.trim()
      ? raw.title.trim()
      : defaultCard
      ? defaultCard.title
      : "自定义卡片";
  const upgrade =
    defaultCard && typeof raw.content === "string" && raw.content === legacyContents[id];
  if (
    upgrade &&
    id === "custom_1796883999433_8jbl" &&
    !raw.showTokens &&
    raw.tokenRoles?.length === 1 &&
    raw.tokenRoles[0] === "snakecharmer"
  ) {
    raw = { ...raw, tokenRoles: [], showTokens: true };
  }
  const content = upgrade || typeof raw.content !== "string"
    ? defaultCard?.content || ""
    : raw.content;
  const icon =
    typeof raw.icon === "string" && raw.icon.trim()
      ? raw.icon.trim().slice(0, 4)
      : defaultCard
      ? defaultCard.icon
      : "📋";

  return {
    id,
    title,
    content,
    icon,
    fontSize: clampFontSize(
      raw.fontSize,
      defaultCard ? defaultCard.fontSize : 52,
    ),
    boundRoles: normalizeBoundRoles(
      raw.boundRoles,
      defaultCard ? defaultCard.boundRoles : [],
    ),
    showTokens:
      typeof raw.showTokens === "boolean"
        ? raw.showTokens
        : Boolean(defaultCard && defaultCard.showTokens),
    tokenRoles: normalizeBoundRoles(
      raw.tokenRoles,
      defaultCard && defaultCard.tokenRoles ? defaultCard.tokenRoles : [],
    ),
    isDefault: DEFAULT_CUE_CARD_IDS.has(id),
  };
};

export const normalizeCueCardList = (raw) => {
  if (Array.isArray(raw)) {
    const seen = new Set();
    const list = [];
    raw.forEach((item, index) => {
      if (!item || typeof item !== "object") return;
      const card = normalizeCueCard(item, `custom_${index}`);
      if (seen.has(card.id)) return;
      seen.add(card.id);
      list.push(card);
    });
    return list;
  }

  // Backward compatibility with legacy blood_on_clocktower_night.html object map
  if (raw && typeof raw === "object") {
    const entries = Object.keys(raw)
      .filter((key) => raw[key] && typeof raw[key] === "object")
      .map((key, idx) => ({
        key,
        order: typeof raw[key].order === "number" ? raw[key].order : 1000 + idx,
        value: raw[key],
      }))
      .sort((a, b) => a.order - b.order);

    if (entries.length) {
      return entries.map(({ key, value }) => normalizeCueCard(value, key));
    }
  }

  return cloneDefaultCueCards();
};

export const normalizeCueConfig = (raw) => {
  if (Array.isArray(raw)) {
    return {
      version: 1,
      updatedAt: "",
      cards: normalizeCueCardList(raw),
    };
  }
  if (raw && typeof raw === "object") {
    return {
      version: 1,
      updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : "",
      cards: normalizeCueCardList(raw.cards || raw),
    };
  }
  return {
    version: 1,
    updatedAt: "",
    cards: cloneDefaultCueCards(),
  };
};

export const getProjectCueConfig = () =>
  normalizeCueConfig(projectCueConfigJSON);

const canonicalCardsSignature = (cards) =>
  JSON.stringify(
    normalizeCueCardList(cards).map((card) => ({
      id: card.id,
      title: card.title,
      content: card.content,
      icon: card.icon,
      fontSize: card.fontSize,
      boundRoles: card.boundRoles,
      showTokens: card.showTokens,
      tokenRoles: card.tokenRoles,
    })),
  );

export const areCueCardListsEqual = (a, b) =>
  canonicalCardsSignature(a) === canonicalCardsSignature(b);

export const loadCueConfig = () => {
  const project = getProjectCueConfig();
  if (typeof window === "undefined" || !window.localStorage) {
    return project;
  }
  try {
    const saved = window.localStorage.getItem(CUE_CARDS_STORAGE_KEY);
    if (!saved) return project;
    const raw = JSON.parse(saved);
    const local = normalizeCueConfig(raw);
    if (parseTimestamp(project.updatedAt) > parseTimestamp(local.updatedAt)) {
      return project;
    }
    const existingIds = new Set(local.cards.map((card) => card.id));
    const removedDefaults = new Set(raw.removedDefaults || []);
    const missingSystemCards = project.cards.filter(
      (card) => card.isDefault && !existingIds.has(card.id) && !removedDefaults.has(card.id),
    );
    if (missingSystemCards.length) {
      return {
        ...local,
        cards: [...local.cards, ...missingSystemCards],
      };
    }
    return local;
  } catch (e) {
    return project;
  }
};

export const loadCueCards = () => loadCueConfig().cards;

export const saveCueCards = (cards, { updatedAt } = {}) => {
  const config = {
    version: 1,
    updatedAt:
      typeof updatedAt === "string" && updatedAt
        ? updatedAt
        : new Date().toISOString(),
    cards: normalizeCueCardList(cards),
  };
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      // Only backfill new system cards, not defaults removed in the editor.
      const ids = new Set(config.cards.map(card => card.id));
      const removedDefaults = projectCueConfigJSON.cards
        .filter(card => card.isDefault && !ids.has(card.id))
        .map(card => card.id);
      window.localStorage.setItem(
        CUE_CARDS_STORAGE_KEY,
        JSON.stringify({ ...config, removedDefaults }),
      );
    } catch (e) {
      // ignore storage errors
    }
  }
  return config;
};

export const fetchProjectCueStatus = async () => {
  const fallback = getProjectCueConfig();
  if (typeof fetch !== "function") {
    return {
      available: false,
      filePath: "",
      config: fallback,
    };
  }
  try {
    const response = await fetch(CUE_API_ENDPOINT, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) {
      return { available: false, filePath: "", config: fallback };
    }
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return { available: false, filePath: "", config: fallback };
    }
    const data = await response.json();
    if (!data || !data.available) {
      return { available: false, filePath: "", config: fallback };
    }
    return {
      available: true,
      filePath: data.filePath || "",
      config: normalizeCueConfig(data.config),
    };
  } catch (e) {
    return { available: false, filePath: "", config: fallback };
  }
};

export const persistCueCardsToProject = async (cards) => {
  const normalizedCards = normalizeCueCardList(cards);
  const response = await fetch(CUE_API_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      config: {
        version: 1,
        cards: normalizedCards,
      },
    }),
  });
  let data = null;
  try {
    data = await response.json();
  } catch (e) {
    data = null;
  }
  if (!response.ok || !data || !data.ok) {
    throw new Error(
      (data && data.error) || `写入项目亮牌配置失败（HTTP ${response.status}）`,
    );
  }
  return {
    filePath: data.filePath || "",
    config: normalizeCueConfig(data.config),
  };
};

export const loadCuePrefs = () => {
  if (typeof window === "undefined") return { ...DEFAULT_CUE_PREFS };
  try {
    const saved = window.localStorage.getItem(CUE_PREFS_STORAGE_KEY);
    if (!saved) return { ...DEFAULT_CUE_PREFS };
    const parsed = JSON.parse(saved);
    return {
      theme: parsed?.theme === "parchment" ? "parchment" : "dark",
      flipped: Boolean(parsed?.flipped),
    };
  } catch (e) {
    return { ...DEFAULT_CUE_PREFS };
  }
};

export const saveCuePrefs = (prefs = {}) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CUE_PREFS_STORAGE_KEY,
      JSON.stringify({
        theme: prefs.theme === "parchment" ? "parchment" : "dark",
        flipped: Boolean(prefs.flipped),
      }),
    );
  } catch (e) {
    // ignore storage errors
  }
};

export const buildCueExportPayload = (cards = []) => {
  const cardsMap = {};
  cards.forEach((card, index) => {
    const normalized = normalizeCueCard(card);
    cardsMap[normalized.id] = {
      title: normalized.title,
      content: normalized.content,
      icon: normalized.icon,
      fontSize: normalized.fontSize,
      boundRoles: normalized.boundRoles,
      showTokens: normalized.showTokens,
      tokenRoles: normalized.tokenRoles,
      order: index,
      isDefault: normalized.isDefault,
    };
  });
  return {
    version: "1.0",
    exportTime: new Date().toISOString(),
    cards: cardsMap,
  };
};

export const parseCueImportPayload = (rawText) => {
  const parsed = typeof rawText === "string" ? JSON.parse(rawText) : rawText;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("无效的 JSON 卡片文件");
  }
  const source = parsed.cards || parsed;
  if (
    !source ||
    typeof source !== "object" ||
    (Array.isArray(source) ? !source.length : !Object.keys(source).length)
  ) {
    throw new Error("未在文件中找到可导入的卡片数据");
  }
  return normalizeCueCardList(source);
};

export const mergeImportedCueCards = (
  existingCards,
  importedCards,
  mode = "merge",
) => {
  if (mode === "replace") {
    const defaults = cloneDefaultCueCards();
    const importedMap = new Map(importedCards.map((card) => [card.id, card]));
    const merged = defaults.map((def) => importedMap.get(def.id) || def);
    importedCards.forEach((card) => {
      if (!DEFAULT_CUE_CARD_IDS.has(card.id)) {
        merged.push(card);
      }
    });
    return merged;
  }

  const next = existingCards.map((card) => ({
    ...card,
    boundRoles: [...(card.boundRoles || [])],
    tokenRoles: [...(card.tokenRoles || [])],
  }));
  const indexById = new Map(next.map((card, idx) => [card.id, idx]));
  importedCards.forEach((card) => {
    const copy = {
      ...card,
      boundRoles: [...(card.boundRoles || [])],
      tokenRoles: [...(card.tokenRoles || [])],
    };
    if (indexById.has(card.id)) {
      next[indexById.get(card.id)] = copy;
    } else {
      indexById.set(card.id, next.length);
      next.push(copy);
    }
  });
  return next;
};

/**
 * Resolve a color token/hex from legacy <span style="color: ..."> markup
 * to a high-contrast color suitable for the active display theme.
 */
export const resolveCueColorHex = (rawColor, theme = "dark") => {
  if (!rawColor || typeof rawColor !== "string") return "";
  const cleaned = rawColor.trim().toLowerCase();
  const paletteId = COLOR_HEX_TO_ID[cleaned];
  if (paletteId && COLOR_BY_ID[paletteId]) {
    return theme === "parchment"
      ? COLOR_BY_ID[paletteId].parchmentHex
      : COLOR_BY_ID[paletteId].darkHex;
  }
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(cleaned)) {
    return cleaned;
  }
  return "";
};

const SPAN_COLOR_REGEX =
  /<span\b[^>]*style=["'][^"']*color\s*:\s*([^;"']+)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi;

export const stripColorMarkup = (text = "") =>
  String(text)
    .replace(/<span\b[^>]*>/gi, "")
    .replace(/<\/span>/gi, "");

export const wrapSelectionWithColor = (text = "", colorId = "") => {
  const cleaned = stripColorMarkup(text);
  if (colorId === "remove" || !COLOR_BY_ID[colorId]) {
    return cleaned;
  }
  return `<span style="color: ${COLOR_BY_ID[colorId].legacyHex}">${cleaned}</span>`;
};

/**
 * Safely parse card content into structured lines/segments so Vue can render
 * rich colored text without v-html injection risk.
 */
export const parseCueRichLines = (content = "", theme = "dark") => {
  const normalized = String(content || "").replace(/\r\n/g, "\n");
  const segments = [];
  let lastIndex = 0;
  SPAN_COLOR_REGEX.lastIndex = 0;
  let match;

  while ((match = SPAN_COLOR_REGEX.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        text: normalized.slice(lastIndex, match.index),
        color: "",
      });
    }
    segments.push({
      text: stripColorMarkup(match[2]),
      color: resolveCueColorHex(match[1], theme),
    });
    lastIndex = SPAN_COLOR_REGEX.lastIndex;
  }

  if (lastIndex < normalized.length) {
    segments.push({
      text: normalized.slice(lastIndex),
      color: "",
    });
  }

  const lines = [[]];
  segments.forEach((seg) => {
    const parts = seg.text.split("\n");
    parts.forEach((part, idx) => {
      if (idx > 0) {
        lines.push([]);
      }
      if (part) {
        lines[lines.length - 1].push({
          text: part,
          color: seg.color,
        });
      }
    });
  });

  return lines;
};

export const getCuePlainPreview = (content = "") =>
  stripColorMarkup(String(content || ""))
    .replace(/\s*\n\s*/g, " · ")
    .trim();

let bluffsFullscreenHandler = null;

export const registerBluffsFullscreenHandler = (handler) => {
  bluffsFullscreenHandler = typeof handler === "function" ? handler : null;
};

export const triggerBluffsFullscreen = (payload = {}) => {
  if (typeof bluffsFullscreenHandler !== "function") return false;
  bluffsFullscreenHandler(payload);
  return true;
};
