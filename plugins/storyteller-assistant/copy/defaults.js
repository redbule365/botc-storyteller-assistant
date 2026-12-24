import rolesJSON from "@/roles.json";
import { localizeRoleBase } from "@/locales";
import {
  SUPPORTED_EDITIONS,
  SUPPORTED_EDITION_MAP,
  SUPPORTED_EDITION_SET,
  getPrimarySupportedEditionId,
  getSupportedEditionsForRole,
  isRoleInSupportedEdition,
} from "../editions";

export { SUPPORTED_EDITIONS, SUPPORTED_EDITION_MAP, SUPPORTED_EDITION_SET };

export const TEAM_ORDER = [
  "townsfolk",
  "outsider",
  "minion",
  "demon",
  "traveler",
];

export const TEAM_LABELS = {
  townsfolk: "镇民",
  outsider: "外来者",
  minion: "爪牙",
  demon: "恶魔",
  traveler: "旅行者",
  fabled: "传奇",
};

export const UI_GROUP_LABELS = {
  setup: "顶栏与准备阶段",
  night: "夜间指引与状态告警",
  day: "白天与终局提示",
};

export const DEFAULT_SYSTEM_STEPS = [
  {
    id: "teensyville-info",
    order: 0.5,
    team: "system",
    phaseLabel: "首夜（汀模式）",
    defaultRoleName: "汀模式首夜提示",
    defaultReminder:
      "本局为汀西维尔模式：恶魔与爪牙不互认，恶魔无伪装角色。无需唤醒邪恶阵营，直接进入首夜角色唤醒。",
    description:
      "汀西维尔模式（汀剧本或 5–6 人对局）的首夜第 1 步系统提示，提醒说书人恶魔与爪牙不互认且恶魔无伪装。",
  },
  {
    id: "minion-info",
    order: 5,
    team: "minion",
    phaseLabel: "首夜（7人及以上）",
    defaultRoleName: "爪牙信息",
    defaultReminder: "唤醒所有爪牙，展示“他是恶魔”信息标记并指向恶魔。",
    description:
      "7人及以上对局的首夜固定系统步骤，用于让爪牙互相确认并得知恶魔座位。",
  },
  {
    id: "demon-info",
    order: 8,
    team: "demon",
    phaseLabel: "首夜（7人及以上）",
    defaultRoleName: "恶魔信息与伪装",
    defaultReminder:
      "唤醒恶魔，展示“他们是你的爪牙”信息标记并指向所有爪牙；展示“这些角色不在场”信息标记和三个不在场的善良角色。",
    description:
      "7人及以上对局的首夜固定系统步骤，用于告知恶魔爪牙座位及三个不在场的善良伪装角色。",
  },
];

export const DEFAULT_SYSTEM_STEP_MAP = Object.freeze(
  DEFAULT_SYSTEM_STEPS.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {}),
);

export const DEFAULT_UI_ITEMS = [
  {
    key: "brandTitle",
    group: "setup",
    label: "手札主标题",
    description: "显示在说书助手展开状态顶部左上角的品牌小标题。",
    defaultText: "说书人手札",
  },
  {
    key: "brandCollapsedHint",
    group: "setup",
    label: "收起角标提示",
    description: "说书助手收起为右下角胶囊角标时显示的提示文字。",
    defaultText: "点击展开手札",
  },
  {
    key: "unsupportedEditionTitle",
    group: "setup",
    label: "未接入剧本标题",
    description: "当魔典当前剧本尚未接入说书助手时显示的告警标题。",
    defaultText: "当前支持暗流涌动、黯月初升、梦殒春宵、无上愉悦与窃窃私语",
  },
  {
    key: "unsupportedEditionDesc",
    group: "setup",
    label: "未接入剧本说明",
    description: "提示说书人先切换至已支持剧本再配置角色的说明文案。",
    defaultText:
      "请先切换至《暗流涌动》《黯月初升》《梦殒春宵》《无上愉悦》或《窃窃私语》剧本。",
  },
  {
    key: "setupNote",
    group: "setup",
    label: "准备阶段操作指引",
    description: "开局准备卡片中引导分配座位、角色与恶魔伪装的说明。",
    defaultText: "点击圆桌座位可随时改名或换角色。",
  },
  {
    key: "setupMinPlayersHint",
    group: "setup",
    label: "人数不足提示",
    description: "座位少于 5 名玩家时，在“开始首夜”按钮上方显示的提示。",
    defaultText: "至少需要 5 名玩家",
  },
  {
    key: "setupUnassignedHint",
    group: "setup",
    label: "未分配角色提示",
    description: "仍有座位未分配角色时显示的阻止开局提示。",
    defaultText: "还有座位未分配角色",
  },
  {
    key: "setupEvilTwinHint",
    group: "setup",
    label: "未指定对立双子提示",
    description: "在场存在镜像双子但尚未指定善良对立双子时显示的开局提示。",
    defaultText: "请指定镜像双子的对立双子",
  },
  {
    key: "evilTwinCardDesc",
    group: "setup",
    label: "镜像双子配置引导",
    description: "镜像双子前置配置卡片中未选择对立双子时的说明文案。",
    defaultText: "点选一名对立阵营玩家作为对立双子",
  },
  {
    key: "evilTwinNoCandidates",
    group: "setup",
    label: "镜像双子无可选目标",
    description: "当前魔典中没有可选对立阵营玩家时的警告提示。",
    defaultText: "暂无可选的对立阵营玩家",
  },
  {
    key: "evilTwinSelectingPrompt",
    group: "night",
    label: "点选对立双子提示",
    description: "夜间或中途进入镜像双子目标选择状态时卡片中的引导文案。",
    defaultText: "请点击圆桌中的一名对立阵营玩家",
  },
  {
    key: "guideLabel",
    group: "night",
    label: "唤醒指引标签",
    description: "夜间羊皮纸指引卡片左上角的标题标签。",
    defaultText: "指引",
  },
  {
    key: "vortoxAlert",
    group: "night",
    label: "涡流错误信息告警",
    description: "涡流在场且当前步骤为镇民获取信息时显示的红色告警条。",
    defaultText: "涡流生效 · 必须给假信息",
  },
  {
    key: "drunkPoisonAlert",
    group: "night",
    label: "醉酒/中毒状态告警",
    description: "当前唤醒角色处于醉酒或中毒状态时显示的琥珀色提醒条。",
    defaultText: "醉酒/中毒 · 信息可真可假",
  },
  {
    key: "inactiveAbilityAlert",
    group: "night",
    label: "能力未生效提醒",
    description: "角色能力不生效但仍需走完唤醒流程时显示的提醒文案。",
    defaultText: "能力未生效 · 仍需正常唤醒",
  },
  {
    key: "arbitraryDeathsTitle",
    group: "night",
    label: "生死无常夜标题",
    description: "麻脸巫婆创造新恶魔触发“由说书人决定死亡”时的告警与面板标题。",
    defaultText: "生死无常夜",
  },
  {
    key: "arbitraryDeathsRecDemonChanged",
    group: "night",
    label: "生死无常建议（原恶魔换型）",
    description:
      "麻脸巫婆将原有恶魔变为另一种恶魔时，在横幅与死亡裁定面板中显示的建议文案。",
    defaultText: "原恶魔变换种类，建议本夜无人死亡",
  },
  {
    key: "arbitraryDeathsRecEvilDemon",
    group: "night",
    label: "生死无常建议（新邪恶恶魔）",
    description:
      "麻脸巫婆将邪恶非恶魔玩家变为新恶魔时，在横幅与死亡裁定面板中显示的建议文案。",
    defaultText: "创造了新的邪恶恶魔，建议原恶魔与另一名玩家死亡",
  },
  {
    key: "arbitraryDeathsRecGoodDemon",
    group: "night",
    label: "生死无常建议（善良恶魔）",
    description:
      "麻脸巫婆将善良玩家变为恶魔时，在横幅与死亡裁定面板中显示的建议文案。",
    defaultText: "创造了善良恶魔，建议善良恶魔死亡",
  },
  {
    key: "arbitraryDeathsPanelPrompt",
    group: "night",
    label: "死亡裁定面板操作引导",
    description:
      "在生死无常死亡裁定面板中，提示说书人点击圆桌存活座位加入待判死名单的引导语。",
    defaultText: "点选圆桌存活玩家加入待判死名单（不限人数与身份）",
  },
  {
    key: "philosopherPrompt",
    group: "night",
    label: "哲学家技能确认标题",
    description: "唤醒哲学家时询问是否发动能力的交互卡片标题。",
    defaultText: "发动哲学家能力？",
  },
  {
    key: "oncePerGamePrompt",
    group: "night",
    label: "一次性技能确认标题",
    description: "女裁缝、聚骨者等限一次角色唤醒时的确认标题。",
    defaultText: "发动一次性能力？",
  },
  {
    key: "barberPrompt",
    group: "night",
    label: "理发师技能确认标题",
    description: "理发师死亡后唤醒恶魔询问是否交换两名玩家角色的交互卡片标题。",
    defaultText: "恶魔是否今晚理发？",
  },
  {
    key: "gossipPrompt",
    group: "night",
    label: "造谣者夜间裁定标题",
    description: "夜晚结算造谣者白日公开声明真假时的确认标题。",
    defaultText: "声明是否为真",
  },
  {
    key: "tinkerPrompt",
    group: "night",
    label: "修补匠夜间裁定标题",
    description: "夜晚决定是否让修补匠死亡时的确认标题。",
    defaultText: "今晚是否令修补匠死亡？",
  },
  {
    key: "selectTargetEmptyHint",
    group: "night",
    label: "未选目标引导提示",
    description: "夜间需要点击圆桌玩家但尚未选择目标时的引导文字。",
    defaultText: "请点击圆桌中的高亮座位",
  },
  {
    key: "nightCompleteTitle",
    group: "night",
    label: "夜晚完成标题",
    description: "所有夜间步骤处理完成后显示的标题。",
    defaultText: "夜晚已完成",
  },
  {
    key: "nightCompleteDesc",
    group: "night",
    label: "夜晚完成说明",
    description: "夜晚结束前提醒说书人复核死亡与状态标记的文案。",
    defaultText: "核对死亡与状态标记后，唤醒众人迎来黎明。",
  },
  {
    key: "dayDefaultNote",
    group: "day",
    label: "白天默认操作指引",
    description: "白天阶段且无胜负预警时显示的操作说明。",
    defaultText: "自由讨论与提名处决，结束后入夜。",
  },
  {
    key: "potentialEndDemonDeadTwin",
    group: "day",
    label: "胜负预警（恶魔死亡+镜像双子）",
    description: "恶魔死亡但镜像双子仍在场时显示的白天预警文案。",
    defaultText: "恶魔已死，但镜像双子在场，请确认胜负。",
  },
  {
    key: "potentialEndDemonDead",
    group: "day",
    label: "胜负预警（恶魔死亡）",
    description: "恶魔死亡且可能满足善良阵营胜利条件时显示的预警文案。",
    defaultText: "恶魔已死，善良可能获胜，请确认能力。",
  },
  {
    key: "potentialEndTwoAlive",
    group: "day",
    label: "胜负预警（仅剩两人存活）",
    description: "场上仅剩两名非旅行者存活时显示的邪恶胜负预警文案。",
    defaultText: "仅剩两人存活，邪恶可能获胜，请确认能力。",
  },
];

export const DEFAULT_UI_ITEM_MAP = Object.freeze(
  DEFAULT_UI_ITEMS.reduce((acc, item) => {
    acc[item.key] = item;
    return acc;
  }, {}),
);

const EDITION_ORDER = SUPPORTED_EDITIONS.map((edition) => edition.id);

const engineerReminder = "可更换恶魔角色，或按爪牙人数更换全部爪牙角色。";
const huntsmanReminder =
  "可选一名存活玩家。若是落难少女，将其变为不在场的镇民。";
const NIGHT_REMINDERS = {
  noble: { first: "指向三名玩家，告知其中恰有一人邪恶。" },
  engineer: { first: engineerReminder, other: engineerReminder },
  huntsman: { first: huntsmanReminder, other: huntsmanReminder },
  farmer: { other: "若农夫今夜死亡，选一名存活的善良玩家变为农夫。" },
  poppygrower: {
    first: "跳过邪恶互认，仅向恶魔展示伪装。",
    other: "罂粟种植者死亡后，安排恶魔与爪牙互认。",
  },
  damsel: {
    first: "分别告知各爪牙落难少女在场。",
    other: "若新出现落难少女，分别告知各爪牙她在场。",
  },
  mezepheles: {
    first: "记录关键词并展示给灵言师。",
    other: "若有善良玩家说出关键词，将首位说出者转为邪恶并通知本人。",
  },
  alhadikhia: {
    other: "选三人，依次公开点名并私下询问生死。若结算后三人全活，则全部死亡。",
  },
};

export const DEFAULT_ROLE_COPY_ITEMS = rolesJSON
  .filter((role) => isRoleInSupportedEdition(role))
  .map((rawRole) => {
    const localized = localizeRoleBase(rawRole);
    const reminders = NIGHT_REMINDERS[rawRole.id];
    const editions = getSupportedEditionsForRole(rawRole);
    const primaryEdition = getPrimarySupportedEditionId(rawRole);
    const defaultAbility = localized.ability || rawRole.ability || "";
    return {
      id: rawRole.id,
      edition: primaryEdition,
      editions,
      editionName: editions
        .map((id) => SUPPORTED_EDITION_MAP[id]?.name || id)
        .join(" / "),
      name: localized.name || rawRole.name,
      nameEnglish: rawRole.name,
      team: rawRole.team,
      ability: defaultAbility,
      defaultAbility,
      firstNight: Number(rawRole.firstNight) || 0,
      otherNight: Number(rawRole.otherNight) || 0,
      hasFirstNight: Boolean(rawRole.firstNight),
      hasOtherNight: Boolean(rawRole.otherNight),
      defaultFirstNightReminder:
        reminders?.first ||
        localized.firstNightReminder ||
        rawRole.firstNightReminder ||
        "",
      defaultOtherNightReminder:
        reminders?.other ||
        localized.otherNightReminder ||
        rawRole.otherNightReminder ||
        "",
    };
  })
  .sort((a, b) => {
    const editionDiff =
      EDITION_ORDER.indexOf(a.edition) - EDITION_ORDER.indexOf(b.edition);
    if (editionDiff !== 0) return editionDiff;
    const teamDiff = TEAM_ORDER.indexOf(a.team) - TEAM_ORDER.indexOf(b.team);
    if (teamDiff !== 0) return teamDiff;
    const orderA = a.firstNight || a.otherNight || 999;
    const orderB = b.firstNight || b.otherNight || 999;
    return orderA - orderB;
  });

export const DEFAULT_ROLE_COPY_MAP = Object.freeze(
  DEFAULT_ROLE_COPY_ITEMS.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {}),
);
