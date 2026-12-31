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
  transition: "顶栏与过场",
  setup: "准备阶段",
  night: "夜间指引与交互",
  nightHelper: "夜间角色辅助",
  day: "白天与提名处决",
  instant: "即时事件与中断",
  endgame: "终局提示",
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
  // === 顶栏与过场 (transition) ===
  {
    key: "brandTitle",
    group: "transition",
    label: "手札主标题",
    description: "显示在说书助手展开状态顶部左上角的品牌小标题。",
    defaultText: "说书人手札",
  },
  {
    key: "brandCollapsedHint",
    group: "transition",
    label: "收起角标提示",
    description: "说书助手收起为右下角胶囊角标时显示的提示文字。",
    defaultText: "点击展开手札",
  },
  {
    key: "transitionFirstNightTitle",
    group: "transition",
    label: "首夜过场标题",
    description: "进入首夜时的全屏过场大标题。",
    defaultText: "首夜降临",
  },
  {
    key: "transitionFirstNightSubtitle",
    group: "transition",
    label: "首夜过场副标题",
    description: "进入首夜时的全屏过场副标题。",
    defaultText: "请所有玩家闭眼",
  },
  {
    key: "transitionFirstNightTeensySubtitle",
    group: "transition",
    label: "首夜汀模式简版副标题",
    description: "减弱动效模式下进入汀西维尔首夜时展示的合并副标题。",
    defaultText: "请所有玩家闭眼 · {{rules}}",
    variables: [
      { key: "rules", label: "汀模式规则摘要", sample: "恶魔与爪牙不互认 · 恶魔无伪装" },
    ],
  },
  {
    key: "transitionTeensyTitle",
    group: "transition",
    label: "汀模式过场标题",
    description: "首夜汀西维尔模式第二拍过场的大标题。",
    defaultText: "汀西维尔模式",
  },
  {
    key: "transitionOtherNightTitle",
    group: "transition",
    label: "其他夜晚过场标题",
    description: "进入第 2 夜及以后时的过场大标题。",
    defaultText: "夜幕降临",
  },
  {
    key: "transitionOtherNightKicker",
    group: "transition",
    label: "其他夜晚过场角标",
    description: "进入第 2 夜及以后时的过场上方夜数角标。",
    defaultText: "第 {{night}} 夜",
    variables: [{ key: "night", label: "夜数", sample: "2" }],
  },
  {
    key: "transitionDayTitle",
    group: "transition",
    label: "白天过场标题",
    description: "进入白天阶段时的过场大标题。",
    defaultText: "天亮了",
  },
  {
    key: "transitionDayKicker",
    group: "transition",
    label: "白天过场角标",
    description: "进入白天阶段时的过场上方天数角标。",
    defaultText: "第 {{day}} 天",
    variables: [{ key: "day", label: "天数", sample: "1" }],
  },
  {
    key: "transitionSkipHint",
    group: "transition",
    label: "过场跳过提示",
    description: "首夜过场底部的跳过提示文案。",
    defaultText: "点击任意位置跳过",
  },
  {
    key: "transitionContinueHint",
    group: "transition",
    label: "过场继续提示",
    description: "汀西维尔规则过场底部的手动继续提示文案。",
    defaultText: "点击任意位置继续",
  },

  // === 准备阶段 (setup) ===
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
    key: "setupEvilTwinPickPrompt",
    group: "setup",
    label: "准备阶段点选对立双子",
    description: "准备阶段进入镜像双子点选状态时，清单右侧的提示语。",
    defaultText: "请点圆桌{{alignment}}玩家",
    variables: [{ key: "alignment", label: "目标阵营", sample: "善良" }],
  },
  {
    key: "setupEvilTwinNoAlignment",
    group: "setup",
    label: "准备阶段无对立阵营玩家",
    description: "准备阶段无对应阵营玩家可供镜像双子绑定时的提示语。",
    defaultText: "无{{alignment}}玩家",
    variables: [{ key: "alignment", label: "目标阵营", sample: "善良" }],
  },
  {
    key: "setupRedHerringPickPrompt",
    group: "setup",
    label: "占卜师天敌选择提示",
    description: "准备阶段为占卜师点选干扰项时的提示语。",
    defaultText: "请点圆桌善良玩家",
  },

  // === 夜间指引与交互 (night) ===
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
    key: "drunkAlert",
    group: "night",
    label: "醉酒状态告警",
    description: "当前唤醒角色处于醉酒状态时显示的琥珀色提醒条。",
    defaultText: "醉酒 · 信息可真可假",
  },
  {
    key: "poisonedAlert",
    group: "night",
    label: "中毒状态告警",
    description: "当前唤醒角色处于中毒状态时显示的红色提醒条。",
    defaultText: "中毒 · 信息可真可假",
  },
  {
    key: "drunkPoisonAlert",
    group: "night",
    label: "醉酒/中毒状态告警",
    description: "当前唤醒角色同时处于醉酒与中毒状态时显示的红色提醒条。",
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
    key: "nightNoTargetNeeded",
    group: "night",
    label: "无需选择目标提示",
    description: "当前步骤无需点选圆桌座位时显示的占位文案。",
    defaultText: "无需选择目标",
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
    key: "nightNodashiiWudaozheReminder",
    group: "night",
    label: "诺-达鲺致毒前悟道者指引",
    description: "诺-达鲺致毒前临时插入悟道者觉醒步骤的唤醒指引。",
    defaultText: "诺-达鲺致毒前，选择不在场镇民。",
  },
  {
    key: "nightDemonInfoPoppyBlockedTitle",
    group: "night",
    label: "恶魔信息标题（罂粟屏蔽互认）",
    description: "罂粟种植者在场屏蔽邪恶互认时，恶魔信息步骤的标题。",
    defaultText: "{{roleName}}（仅伪装）",
    variables: [{ key: "roleName", label: "恶魔信息原标题", sample: "恶魔信息与伪装" }],
  },
  {
    key: "nightDemonInfoPoppyBlockedReminder",
    group: "night",
    label: "恶魔信息指引（仅伪装）",
    description: "罂粟种植者屏蔽互认或没有可指认的爪牙时使用。",
    defaultText: "仅向恶魔展示伪装。",
  },
  {
    key: "nightMarionetteRevealReminder",
    group: "night",
    label: "首夜告知恶魔提线木偶",
    description: "首夜向恶魔指认提线木偶座位的唤醒指引。",
    defaultText: "唤醒恶魔，告知{{seat}}号是提线木偶",
    variables: [{ key: "seat", label: "提线木偶座号", sample: "4" }],
  },
  {
    key: "nightScarletWomanNotifyTitle",
    group: "night",
    label: "红唇女郎接班步骤标题",
    description: "红唇女郎接班成为恶魔时的夜间通知标题。",
    defaultText: "{{roleName}}（接班恶魔）",
    variables: [{ key: "roleName", label: "角色名", sample: "红唇女郎" }],
  },
  {
    key: "nightRoleChangeNotifyTitle",
    group: "night",
    label: "夜间改角通知标题",
    description: "玩家夜间角色发生变更时插入的通知步骤标题。",
    defaultText: "改角通知",
  },
  {
    key: "nightRoleChangeNotifyReminder",
    group: "night",
    label: "夜间改角通知指引",
    description: "唤醒角色发生变更的玩家并告知其新角色的指引文案。",
    defaultText: "唤醒 {{seat}} 号，告知其新角色「{{roleName}}」",
    variables: [
      { key: "seat", label: "玩家座号", sample: "5" },
      { key: "roleName", label: "新角色名", sample: "小恶魔" },
    ],
  },
  {
    key: "nightTaowuExtraKillReminder",
    group: "night",
    label: "梼杌额外击杀指引",
    description: "梼杌触发额外一次夜间击杀时的唤醒指引。",
    defaultText: "梼杌可再击杀一名玩家。",
  },
  {
    key: "nightFollowUpExorcistTitle",
    group: "night",
    label: "驱魔人命中后二次唤醒标题",
    description: "驱魔人命中恶魔后，告知恶魔停止行动界面的标题。",
    defaultText: "唤醒恶魔",
  },
  {
    key: "nightFollowUpExorcistReminder",
    group: "night",
    label: "驱魔人命中后二次唤醒指引",
    description: "驱魔人命中恶魔后，唤醒恶魔并展示驱魔人标记的指引文案。",
    defaultText:
      "唤醒 {{target}}，展示驱魔人标记并指向 {{actor}}，恶魔今晚不再行动",
    variables: [
      { key: "target", label: "恶魔玩家", sample: "3号" },
      { key: "actor", label: "驱魔人玩家", sample: "7号" },
    ],
  },
  {
    key: "nightFollowUpSnakeCharmerNewDemonTitle",
    group: "night",
    label: "舞蛇人命中·告知新恶魔标题",
    description: "舞蛇人选中恶魔后，第一步告知新恶魔界面的标题。",
    defaultText: "告知新恶魔",
  },
  {
    key: "nightFollowUpSnakeCharmerNewDemonReminder",
    group: "night",
    label: "舞蛇人命中·告知新恶魔指引",
    description: "舞蛇人选中恶魔后，告知原舞蛇人成为新恶魔的指引文案。",
    defaultText: "告知 {{actor}} 成为{{alignment}}的{{roleName}}，随后让其入睡",
    variables: [
      { key: "actor", label: "新恶魔玩家", sample: "2号" },
      { key: "alignment", label: "新阵营", sample: "邪恶" },
      { key: "roleName", label: "恶魔角色名", sample: "涡流" },
    ],
  },
  {
    key: "nightFollowUpSnakeCharmerOldDemonTitle",
    group: "night",
    label: "舞蛇人命中·唤醒原恶魔标题",
    description: "舞蛇人选中恶魔后，第二步唤醒原恶魔界面的标题。",
    defaultText: "唤醒原恶魔",
  },
  {
    key: "nightFollowUpSnakeCharmerOldDemonReminder",
    group: "night",
    label: "舞蛇人命中·唤醒原恶魔指引",
    description: "舞蛇人选中恶魔后，唤醒原恶魔告知其变为中毒舞蛇人的指引文案。",
    defaultText: "唤醒 {{target}}，告知其现在是{{alignment}}且中毒的{{roleName}}",
    variables: [
      { key: "target", label: "原恶魔玩家", sample: "6号" },
      { key: "alignment", label: "新阵营", sample: "善良" },
      { key: "roleName", label: "角色名", sample: "舞蛇人" },
    ],
  },
  {
    key: "nightFollowUpNightwatchmanTitle",
    group: "night",
    label: "守夜人二次唤醒标题",
    description: "守夜人选择目标后，唤醒该玩家告知守夜人身份界面的标题。",
    defaultText: "唤醒玩家",
  },
  {
    key: "nightFollowUpNightwatchmanReminder",
    group: "night",
    label: "守夜人二次唤醒指引",
    description: "守夜人选择目标后，唤醒目标玩家并指向守夜人的指引文案。",
    defaultText: "唤醒 {{target}}，展示守夜人标记并指向 {{actor}}",
    variables: [
      { key: "target", label: "被告知玩家", sample: "5号" },
      { key: "actor", label: "守夜人玩家", sample: "1号" },
    ],
  },
  {
    key: "nightFollowUpWidowTitle",
    group: "night",
    label: "寡妇二次唤醒标题",
    description: "寡妇下毒后，唤醒一名善良玩家告知寡妇在场界面的标题。",
    defaultText: "唤醒善良玩家",
  },
  {
    key: "nightFollowUpWidowReminderPending",
    group: "night",
    label: "寡妇二次唤醒待选指引",
    description: "寡妇第二屏尚未选择善良玩家时的指引文案。",
    defaultText: "请选择一名善良玩家，唤醒并告知其寡妇在场",
  },
  {
    key: "nightFollowUpWidowReminderChosen",
    group: "night",
    label: "寡妇二次唤醒已选指引",
    description: "寡妇第二屏已选择善良玩家后的指引文案。",
    defaultText: "唤醒 {{target}}，告知其寡妇在场",
    variables: [{ key: "target", label: "知情玩家", sample: "3号" }],
  },
  {
    key: "nightFollowUpFangguTitle",
    group: "night",
    label: "方古转化二次唤醒标题",
    description: "方古首次选中外来者并发生转化后，唤醒新方古界面的标题。",
    defaultText: "唤醒新方古",
  },
  {
    key: "nightFollowUpFangguReminder",
    group: "night",
    label: "方古转化二次唤醒指引",
    description: "方古首次选中外来者并发生转化后，唤醒新方古告知身份的指引文案。",
    defaultText: "唤醒 {{target}}，告知其：你现在是邪恶的方古",
    variables: [{ key: "target", label: "新方古玩家", sample: "4号" }],
  },
  {
    key: "nightDianxiaoerPrompt",
    group: "night",
    label: "店小二选人顺序提示",
    description: "店小二夜间步骤交互区的选人提示。",
    defaultText: "先选熟客，再选醉酒玩家",
  },
  {
    key: "nightVigormortisPoisonHint",
    group: "night",
    label: "维格莫提斯致毒提示",
    description: "维格莫提斯击杀爪牙后，提示选择邻近镇民中毒的占位文案。",
    defaultText: "请选择一名邻近镇民中毒",
  },
  {
    key: "nightAlHadikhiaPrompt",
    group: "night",
    label: "哈迪寂亚生死裁定引导",
    description: "哈迪寂亚选满三人后，提示依次记录三人生死选择的引导语。",
    defaultText: "依次为 1 / 2 / 3 号目标选择生死",
  },
  {
    key: "nightAlHadikhiaAllLiveWarning",
    group: "night",
    label: "哈迪寂亚三人全活告警",
    description: "哈迪寂亚三名目标结算后均存活时触发全部死亡规则的提示。",
    defaultText: "三人皆存活 → 触发规则：三名目标全部死亡",
  },
  {
    key: "nightAlHadikhiaPreview",
    group: "night",
    label: "哈迪寂亚结算预览",
    description: "哈迪寂亚三人生死选择完成后的死亡/复活人数预览文案。",
    defaultText: "结算预览：死亡 {{deaths}} 人，复活 {{revivals}} 人",
    variables: [
      { key: "deaths", label: "死亡人数", sample: "1" },
      { key: "revivals", label: "复活人数", sample: "0" },
    ],
  },
  {
    key: "nightEngineerPrompt",
    group: "night",
    label: "工程师交互区标题",
    description: "工程师夜间步骤交互区的标题提示。",
    defaultText: "工程师能力（每局限一次）",
  },
  {
    key: "nightHuntsmanHitDamselPrompt",
    group: "night",
    label: "巡山人命中落难少女提示",
    description: "巡山人选中落难少女时，提示为其选择不在场镇民的标题。",
    defaultText: "命中落难少女",
  },
  {
    key: "nightMezephelesFirstPrompt",
    group: "night",
    label: "灵言师首夜关键词标题",
    description: "灵言师首夜记录秘密关键词时的交互标题。",
    defaultText: "灵言师秘密关键词",
  },
  {
    key: "nightMezephelesOtherPrompt",
    group: "night",
    label: "灵言师他夜转化引导",
    description: "灵言师其他夜晚展示已记录关键词并引导点选转化玩家的文案。",
    defaultText: "关键词：{{word}} · 点选说出关键词的善良玩家（无则直接完成）",
    variables: [{ key: "word", label: "秘密关键词", sample: "黄昏" }],
  },
  {
    key: "nightPitHagDamselJinxPrompt",
    group: "night",
    label: "麻脸巫婆+落难少女灯神相克提示",
    description: "麻脸巫婆创造落难少女触发灯神相克时的提示文案。",
    defaultText: "灯神相克：由说书人指定变为落难少女的玩家",
  },
  {
    key: "nightSailorDrunkPrompt",
    group: "night",
    label: "水手选择醉酒对象提示",
    description: "水手选择其他玩家后，由说书人决定醉酒对象的标题。",
    defaultText: "选择醉酒对象",
  },
  {
    key: "nightInnkeeperDrunkHint",
    group: "night",
    label: "旅店老板指定醉酒引导",
    description: "旅店老板选满两名保护目标后，提示点击目标筹码设醉酒的文案。",
    defaultText: "点击上方目标选择醉酒玩家",
  },
  {
    key: "nightImpStarpassPrompt",
    group: "night",
    label: "小恶魔自杀传位标题",
    description: "小恶魔选择自己时，提示选择接班爪牙的标题。",
    defaultText: "自杀传位 · 选择接班爪牙",
  },
  {
    key: "nightImpNoMinionWarning",
    group: "night",
    label: "小恶魔无爪牙传位告警",
    description: "小恶魔自杀但场上已无存活爪牙时的警告文案。",
    defaultText: "场上无存活爪牙可传位，原小恶魔将直接死亡",
  },
  {
    key: "nightImpMayorPrompt",
    group: "night",
    label: "小恶魔命中健康镇长标题",
    description: "小恶魔击杀目标为健康镇长时的裁定标题。",
    defaultText: "目标为健康镇长 · 选择裁定",
  },
  {
    key: "nightArbitraryDemonPrompt",
    group: "night",
    label: "生死无常夜恶魔击杀裁定标题",
    description: "生死无常夜下恶魔执行击杀时的裁定标题。",
    defaultText: "生死无常裁定",
  },
  {
    key: "nightSageVortoxGuide",
    group: "night",
    label: "贤者指引（涡流生效）",
    description: "涡流在场时贤者触发选人的引导文案。",
    defaultText: "涡流在场：请选择 2 名非恶魔玩家",
  },
  {
    key: "nightSageArbitraryGuide",
    group: "night",
    label: "贤者指引（醉酒/中毒）",
    description: "贤者处于醉酒或中毒状态时的选人引导文案。",
    defaultText: "醉酒/中毒：可任意选择 2 名玩家",
  },
  {
    key: "nightSageReadyGuide",
    group: "night",
    label: "贤者指引（已选齐目标）",
    description: "贤者已锁定恶魔并选定干扰项时的操作提示。",
    defaultText: "已选定恶魔与干扰项，可亮牌或点其他座位替换干扰项",
  },
  {
    key: "nightSageNeedDecoyGuide",
    group: "night",
    label: "贤者指引（待选干扰项）",
    description: "贤者已自动锁定杀手恶魔、待选干扰项时的提示。",
    defaultText: "已锁定恶魔，请再点选 1 名干扰项",
  },
  {
    key: "nightSageDefaultGuide",
    group: "night",
    label: "贤者指引（默认选人）",
    description: "贤者未锁定特定恶魔时的通用选人引导。",
    defaultText: "请点选 2 名玩家展示给贤者",
  },

  // === 夜间角色辅助 (nightHelper) ===
  {
    key: "helperVotingHeadline",
    group: "nightHelper",
    label: "卖花女孩/城镇公告员结果标题",
    description: "卖花女孩与城镇公告员辅助面板的客观结果标题。",
    defaultText: "{{roleLabel}} · 客观结果 {{result}}",
    variables: [
      { key: "roleLabel", label: "检测类型", sample: "恶魔投票" },
      { key: "result", label: "客观结果", sample: "是" },
    ],
  },
  {
    key: "helperChambermaidHeadline",
    group: "nightHelper",
    label: "侍女参考唤醒人数",
    description: "侍女选中目标后，辅助面板显示的参考唤醒人数标题。",
    defaultText: "参考唤醒人数：{{count}} 人",
    variables: [{ key: "count", label: "唤醒人数", sample: "1" }],
  },
  {
    key: "helperBalloonistOtherHeadline",
    group: "nightHelper",
    label: "气球驾驶员他夜类型提示",
    description: "气球驾驶员其他夜晚提示上晚得知角色类型的标题。",
    defaultText: "上一晚得知了：{{lastTeam}}",
    variables: [
      { key: "lastTeam", label: "上晚类型", sample: "镇民" },
      { key: "lastPlayer", label: "上晚玩家", sample: "2号" },
      { key: "teams", label: "今晚可选类型", sample: "外来者、爪牙、恶魔" },
    ],
  },
  {
    key: "helperAmnesiacHeadline",
    group: "nightHelper",
    label: "失忆者夜间辅助标题",
    description: "失忆者夜间辅助面板的标题文案。",
    defaultText: "失忆者：按自定义能力决定是否唤醒与给出信息",
  },
  {
    key: "helperAmnesiacDetailWithNote",
    group: "nightHelper",
    label: "失忆者已记录能力",
    description: "已填写失忆者自定义能力备注时显示的详情文案。",
    defaultText: "当前能力：{{note}}",
    variables: [{ key: "note", label: "能力备注", sample: "每夜得知存活外来者数量" }],
  },
  {
    key: "helperAmnesiacDetailEmpty",
    group: "nightHelper",
    label: "失忆者未记录能力引导",
    description: "尚未填写失忆者能力备注时的引导文案。",
    defaultText: "可在下方记录本局设定的失忆者能力",
  },
  {
    key: "helperLunaticPoChargedHeadline",
    group: "nightHelper",
    label: "疯子他夜辅助（认知珀已憋刀）",
    description: "疯子认知为珀且处于憋刀状态时的辅助标题。",
    defaultText: "疯子{{perceived}}：已憋刀，点选 3 名目标（不会产生真实效果）",
    variables: [{ key: "perceived", label: "认知恶魔后缀", sample: "（珀）" }],
  },
  {
    key: "helperLunaticPoNormalHeadline",
    group: "nightHelper",
    label: "疯子他夜辅助（认知珀常规）",
    description: "疯子认知为珀且未憋刀时的辅助标题。",
    defaultText: "疯子{{perceived}}：点选 1 名目标或憋刀（不会产生真实效果）",
    variables: [{ key: "perceived", label: "认知恶魔后缀", sample: "（珀）" }],
  },
  {
    key: "helperLunaticSelectHeadline",
    group: "nightHelper",
    label: "疯子他夜辅助（选目标）",
    description: "疯子其他夜晚需要选择指定人数目标时的辅助标题。",
    defaultText: "疯子{{perceived}}：点选 {{count}} 名目标（不会产生真实效果）",
    variables: [
      { key: "perceived", label: "认知恶魔后缀", sample: "（小恶魔）" },
      { key: "count", label: "目标人数", sample: "1" },
    ],
  },
  {
    key: "helperLunaticNoTargetHeadline",
    group: "nightHelper",
    label: "疯子他夜辅助（无需选目标）",
    description: "疯子其他夜晚无需选人时的辅助标题。",
    defaultText: "疯子{{perceived}}：本夜无需选择目标",
    variables: [{ key: "perceived", label: "认知恶魔后缀", sample: "（利维坦）" }],
  },
  {
    key: "helperLunaticTeensyHeadline",
    group: "nightHelper",
    label: "疯子首夜辅助（汀模式）",
    description: "6人及以下对局中疯子首夜的辅助提示。",
    defaultText: "疯子{{perceived}}（6人及以下）：无需展示假爪牙与伪装",
    variables: [{ key: "perceived", label: "认知恶魔后缀", sample: "（小恶魔）" }],
  },
  {
    key: "helperLunaticInformDemon",
    group: "nightHelper",
    label: "疯子告知真恶魔详情",
    description: "提示说书人告知真恶魔疯子座位的辅助文案。",
    defaultText: "告知真恶魔（{{demon}}）：疯子是 {{lunatic}}",
    variables: [
      { key: "demon", label: "真恶魔玩家", sample: "6号" },
      { key: "lunatic", label: "疯子玩家", sample: "2号" },
    ],
  },
  {
    key: "helperLunaticSeatDetail",
    group: "nightHelper",
    label: "疯子座位详情",
    description: "无真恶魔时展示疯子座位的兜底文案。",
    defaultText: "疯子座位：{{lunatic}}",
    variables: [{ key: "lunatic", label: "疯子玩家", sample: "2号" }],
  },
  {
    key: "helperLunaticNonKillingWarning",
    group: "nightHelper",
    label: "疯子非夜杀恶魔提醒",
    description: "疯子认知为夜晚不杀人的恶魔时的提醒文案。",
    defaultText: "疯子认知的恶魔夜晚不杀人，他夜无需再唤醒疯子选择击杀目标。",
  },
  {
    key: "helperLunaticFirstNightAttackWarning",
    group: "nightHelper",
    label: "疯子首夜行动恶魔提醒",
    description: "疯子认知为普卡等首夜选目标恶魔时的提醒文案。",
    defaultText: "疯子认知为首夜行动恶魔（如普卡），可点选 1 名目标并告知真恶魔。",
  },
  {
    key: "helperWidowHeadline",
    group: "nightHelper",
    label: "寡妇夜间辅助标题",
    description: "寡妇首夜辅助面板标题。",
    defaultText: "寡妇：展示魔典并点选一名玩家永久中毒",
  },
  {
    key: "helperWidowDetailChosen",
    group: "nightHelper",
    label: "寡妇已指定知情玩家",
    description: "寡妇步骤已指定知情善良玩家时的详情文案。",
    defaultText: "已指定知情善良玩家：{{player}}",
    variables: [{ key: "player", label: "知情玩家", sample: "3号" }],
  },
  {
    key: "helperWidowDetailPending",
    group: "nightHelper",
    label: "寡妇待指定知情玩家",
    description: "寡妇步骤尚未指定知情善良玩家时的引导文案。",
    defaultText: "随后从下方选定一名善良玩家，告知其寡妇在场",
  },
  {
    key: "helperWidowPickLabel",
    group: "nightHelper",
    label: "寡妇知情玩家选择标签",
    description: "寡妇内嵌选人区上方的标签文案。",
    defaultText: "指定知情善良玩家（通知其寡妇在场）：",
  },
  {
    key: "helperLeviathanHeadline",
    group: "nightHelper",
    label: "利维坦天数状态标题",
    description: "利维坦夜间辅助面板的天数与善良处决计数标题。",
    defaultText: "利维坦：第 {{day}} / 5 天（已处决善良 {{goodExecutions}} / 1）",
    variables: [
      { key: "day", label: "当前天数", sample: "2" },
      { key: "goodExecutions", label: "已处决善良次数", sample: "0" },
    ],
  },
  {
    key: "helperLeviathanDetail",
    group: "nightHelper",
    label: "利维坦黎明播报提示",
    description: "利维坦夜间辅助面板的天亮播报指引。",
    defaultText:
      "完成本步将自动更新“第{{day}}天”标记；天亮时向所有玩家宣布：“利维坦在场，今天是第 {{day}} 天。”",
    variables: [{ key: "day", label: "当前天数", sample: "2" }],
  },
  {
    key: "helperLeviathanDay5Warning",
    group: "nightHelper",
    label: "利维坦第 5 天终局告警",
    description: "利维坦进入第 5 天时的邪恶获胜预警。",
    defaultText: "第 5 天结束时若利维坦仍存活，邪恶阵营将直接获胜！",
  },
  {
    key: "helperGoonTriggerWarning",
    group: "nightHelper",
    label: "莽夫触发告警",
    description: "夜间有角色首次选中莽夫时显示的触发告警。",
    defaultText:
      "选中莽夫（{{goon}}）：确认后 {{actor}} 将醉酒至黄昏，莽夫转为{{alignment}}阵营{{outcome}}",
    variables: [
      { key: "goon", label: "莽夫玩家", sample: "4号" },
      { key: "actor", label: "行动玩家", sample: "1号" },
      { key: "alignment", label: "莽夫新阵营", sample: "邪恶" },
      { key: "outcome", label: "能力结果后缀", sample: "，本次能力失效！" },
    ],
  },
  {
    key: "helperDemonInfoLunaticWarning",
    group: "nightHelper",
    label: "恶魔信息·疯子在场提醒",
    description: "首夜恶魔信息步骤中提示疯子座位的提醒文案。",
    defaultText: "疯子在场：{{lunatic}}",
    variables: [{ key: "lunatic", label: "疯子玩家", sample: "2号" }],
  },
  {
    key: "helperDemonLunaticAttacksWarning",
    group: "nightHelper",
    label: "真恶魔步骤·疯子目标提醒",
    description: "真恶魔行动时提示疯子今晚所选目标的提醒文案。",
    defaultText: "疯子今晚选择了：{{targets}}",
    variables: [{ key: "targets", label: "疯子所选目标", sample: "3号" }],
  },
  {
    key: "helperPrevNightNoRepeatDetail",
    group: "nightHelper",
    label: "上夜目标不可重复提醒",
    description: "驱魔人、魔鬼代言人等角色提示上夜目标不可重复选择的文案。",
    defaultText: "上夜目标：{{player}}（今晚不可重复选）",
    variables: [{ key: "player", label: "上夜目标", sample: "5号" }],
  },
  {
    key: "helperExorcistInactiveHeadline",
    group: "nightHelper",
    label: "驱魔人能力无效提示",
    description: "驱魔人醉酒/中毒选中目标时的辅助标题。",
    defaultText: "驱魔无效",
  },
  {
    key: "helperExorcistHitHeadline",
    group: "nightHelper",
    label: "驱魔人命中恶魔提示",
    description: "驱魔人命中恶魔时的辅助标题。",
    defaultText: "命中恶魔 {{target}}！",
    variables: [{ key: "target", label: "恶魔玩家", sample: "3号" }],
  },
  {
    key: "helperExorcistHitWarning",
    group: "nightHelper",
    label: "驱魔人命中后续提醒",
    description: "驱魔人命中恶魔时提示确认后将进入二次唤醒界面的警告。",
    defaultText: "确认后进入唤醒恶魔告知界面，恶魔今晚不再行动",
  },
  {
    key: "helperGamblerCorrectHeadline",
    group: "nightHelper",
    label: "赌徒猜对预览",
    description: "赌徒选人并选角色后，判定猜对时的预览标题。",
    defaultText: "猜对：{{target}} 确实是「{{roleName}}」（赌徒存活）",
    variables: [
      { key: "target", label: "目标玩家", sample: "4号" },
      { key: "roleName", label: "真实角色名", sample: "僧侣" },
    ],
  },
  {
    key: "helperGamblerWrongHeadline",
    group: "nightHelper",
    label: "赌徒猜错预览",
    description: "赌徒选人并选角色后，判定猜错时的预览标题。",
    defaultText: "猜错：{{target}} 实际为「{{roleName}}」",
    variables: [
      { key: "target", label: "目标玩家", sample: "4号" },
      { key: "roleName", label: "真实角色名", sample: "小恶魔" },
    ],
  },
  {
    key: "helperGamblerDiesWarning",
    group: "nightHelper",
    label: "赌徒猜错死亡告警",
    description: "赌徒猜错且无保护时的死亡告警。",
    defaultText: "确认后赌徒将死亡",
  },
  {
    key: "helperGamblerProtectedWarning",
    group: "nightHelper",
    label: "赌徒受保护免死提醒",
    description: "赌徒猜错但因保护效果免死时的提醒文案。",
    defaultText: "赌徒因{{reason}}不会死亡",
    variables: [{ key: "reason", label: "保护原因", sample: "旅店老板保护" }],
  },
  {
    key: "helperProfessorSuccessHeadline",
    group: "nightHelper",
    label: "教授复活成功预览",
    description: "教授选中镇民玩家时的复活成功预览。",
    defaultText: "{{target}} 是镇民（{{roleName}}），确认后复活",
    variables: [
      { key: "target", label: "目标玩家", sample: "2号" },
      { key: "roleName", label: "角色名", sample: "洗衣妇" },
    ],
  },
  {
    key: "helperProfessorFailHeadline",
    group: "nightHelper",
    label: "教授复活失败预览",
    description: "教授选中非镇民玩家时的复活失败预览。",
    defaultText: "{{target}} 非镇民（{{roleName}}），复活将失败",
    variables: [
      { key: "target", label: "目标玩家", sample: "6号" },
      { key: "roleName", label: "角色名", sample: "酒鬼" },
    ],
  },
  {
    key: "helperMoonchildHeadline",
    group: "nightHelper",
    label: "月之子结算目标标题",
    description: "夜晚结算月之子白日所选目标时的标题。",
    defaultText: "月之子选择了 {{target}}（{{alignment}}）",
    variables: [
      { key: "target", label: "目标玩家", sample: "5号" },
      { key: "alignment", label: "目标阵营", sample: "善良" },
    ],
  },
  {
    key: "helperMoonchildGoodDetail",
    group: "nightHelper",
    label: "月之子选中善良说明",
    description: "月之子白日选中善良玩家时的结算说明。",
    defaultText: "确认后该善良玩家将死亡（受保护除外）",
  },
  {
    key: "helperMoonchildEvilDetail",
    group: "nightHelper",
    label: "月之子选中邪恶说明",
    description: "月之子白日选中邪恶玩家时的结算说明。",
    defaultText: "目标为邪恶阵营，今晚无人死亡",
  },
  {
    key: "helperZombuulFakeDeadHeadline",
    group: "nightHelper",
    label: "僵怖假死状态提醒",
    description: "僵怖处于假死状态时夜间辅助面板的标题。",
    defaultText: "僵怖当前处于假死状态（仍存活）",
  },
  {
    key: "helperPukkaPoisonedHeadline",
    group: "nightHelper",
    label: "普卡上夜中毒结算标题",
    description: "普卡其他夜晚提示上夜中毒玩家即将毒发死亡的标题。",
    defaultText: "上夜中毒：{{targets}}（确认后毒发死亡并恢复健康）",
    variables: [{ key: "targets", label: "上夜中毒玩家", sample: "3号" }],
  },
  {
    key: "helperPoChargedHeadline",
    group: "nightHelper",
    label: "珀已憋刀三杀提示",
    description: "珀处于已憋刀状态时的辅助提示。",
    defaultText: "珀已憋刀 · 今晚必须选择 3 名玩家死亡",
  },
  {
    key: "helperPoNormalHeadline",
    group: "nightHelper",
    label: "珀常规选择提示",
    description: "珀未憋刀时的辅助提示。",
    defaultText: "选 1 名玩家击杀，或选择憋刀（下夜 3 杀）",
  },

  // === 白天与提名处决 (day) ===
  {
    key: "dayDefaultNote",
    group: "day",
    label: "白天默认操作指引",
    description: "白天阶段且无胜负预警时显示的操作说明。",
    defaultText: "自由讨论与提名处决，结束后入夜。",
  },
  {
    key: "dayPeacefulNightBanner",
    group: "day",
    label: "黎明平安夜播报",
    description: "昨夜无人死亡且无人复活时，黎明横幅与顶部播报显示的文案。",
    defaultText: "昨夜平安夜，无人死亡",
  },
  {
    key: "dayPeacefulDayToast",
    group: "day",
    label: "平安日播报",
    description: "确认今日无人被处决时，顶部播报显示的文案。",
    defaultText: "今天没有人被处决",
  },
  {
    key: "daySummaryEmpty",
    group: "day",
    label: "白天记录空态提示",
    description: "白天记录背面无死亡、无提名、无处决时显示的占位文案。",
    defaultText: "今日暂无记录",
  },
  {
    key: "dayExecutionPrompt",
    group: "day",
    label: "执行处决面板标题",
    description: "白天进入处决选择面板时的顶部提示标题。",
    defaultText: "执行处决",
  },
  {
    key: "dayExecutionPeacefulConfirm",
    group: "day",
    label: "确认平安日提示",
    description: "点击平安日二次确认时的提示文案。",
    defaultText: "确认今日平安日，无人被处决？",
  },
  {
    key: "dayExecutionSelectEmpty",
    group: "day",
    label: "未选处决目标提示",
    description: "处决选择面板中尚未点击圆桌玩家时的提示文案。",
    defaultText: "请点击圆桌中被处决的玩家",
  },
  {
    key: "dayExecutionMastermindNote",
    group: "day",
    label: "处决预览·主谋触发提示",
    description: "处决恶魔将触发主谋额外一天时的预览提示。",
    defaultText: "恶魔死于处决将触发主谋能力：额外进行一个夜晚和一个白天",
  },
  {
    key: "dayExecutionMinstrelNote",
    group: "day",
    label: "处决预览·吟游诗人触发提示",
    description: "处决爪牙将触发吟游诗人全员醉酒时的预览提示。",
    defaultText: "处决爪牙将触发吟游诗人：全员醉酒至明日黄昏",
  },
  {
    key: "dayExecutionPsychopathNote",
    group: "day",
    label: "处决预览·精神病患者猜拳提示",
    description: "处决精神病患者需要与提名者猜拳时的预览提示。",
    defaultText: "精神病患者被处决：需与提名者猜拳，仅输时死亡",
  },
  {
    key: "dayNominationDragHint",
    group: "day",
    label: "提名拖拽引导提示",
    description: "白天开启提名模式时顶部悬浮条的操作引导文案。",
    defaultText: "按住圆牌拖向目标提名 · 单击自提",
  },

  // === 即时事件与中断 (instant) ===
  {
    key: "instantEvilTwinConflictReason",
    group: "instant",
    label: "镜像双子中断·阵营冲突原因",
    description: "原对立双子与镜像双子变为同阵营时显示的告警原因。",
    defaultText: "阵营冲突 · {{prevTwin}}与镜像双子同阵营，需立即重选",
    variables: [{ key: "prevTwin", label: "原对立双子描述", sample: "原对立双子（3号）" }],
  },
  {
    key: "instantEvilTwinRecoveredReason",
    group: "instant",
    label: "镜像双子中断·恢复健康原因",
    description: "镜像双子恢复清醒健康且无有效对立双子时的告警原因。",
    defaultText: "镜像双子恢复清醒健康 · 当前无有效对立双子，需立即重选",
  },
  {
    key: "instantEvilTwinEnteredReason",
    group: "instant",
    label: "镜像双子中断·新入场原因",
    description: "对局中途新出现镜像双子时的告警原因。",
    defaultText: "镜像双子新入场 · 需立即为其配置一名对立双子",
  },
  {
    key: "instantEvilTwinPickPrompt",
    group: "instant",
    label: "镜像双子中断·点选对立双子",
    description: "镜像双子即时重选阶段的操作引导文案。",
    defaultText: "请点击圆桌中的一名{{alignment}}玩家作为新对立双子（存活/死亡皆可选）",
    variables: [{ key: "alignment", label: "目标阵营", sample: "善良" }],
  },
  {
    key: "instantEvilTwinNoCandidates",
    group: "instant",
    label: "镜像双子中断·无可选目标",
    description: "镜像双子即时重选阶段场上无对立阵营玩家时的告警。",
    defaultText: "当前场上没有可选的{{alignment}}玩家",
    variables: [{ key: "alignment", label: "目标阵营", sample: "善良" }],
  },
  {
    key: "instantEvilTwinIntroNight",
    group: "instant",
    label: "镜像双子互认指引（夜间）",
    description: "夜间重新指定对立双子后，唤醒双方互认的指引文案。",
    defaultText:
      "立即唤醒镜像双子与新对立双子（{{twin}}），让双方进行眼神接触，并分别展示对方的角色标记（{{roleName}} / 镜像双子）。",
    variables: [
      { key: "twin", label: "新对立双子", sample: "4号" },
      { key: "roleName", label: "对立双子角色", sample: "僧侣" },
    ],
  },
  {
    key: "instantEvilTwinIntroDay",
    group: "instant",
    label: "镜像双子互认指引（白天）",
    description: "白天重新指定对立双子后，私下告知双方的指引文案。",
    defaultText:
      "请私下告知镜像双子与新对立双子（{{twin}}）彼此互为对立双子，并分别告知对方的角色（{{roleName}} / 镜像双子）。",
    variables: [
      { key: "twin", label: "新对立双子", sample: "4号" },
      { key: "roleName", label: "对立双子角色", sample: "僧侣" },
    ],
  },
  {
    key: "instantEvilTwinRoleChangeNight",
    group: "instant",
    label: "镜像双子对立变身指引（夜间）",
    description: "夜间对立双子角色变化时，唤醒镜像双子通知的指引文案。",
    defaultText:
      "立即唤醒镜像双子，告知其对立双子（{{twin}}）的角色已变为「{{roleName}}」。",
    variables: [
      { key: "twin", label: "对立双子", sample: "4号" },
      { key: "roleName", label: "新角色名", sample: "筑墓人" },
    ],
  },
  {
    key: "instantEvilTwinRoleChangeDay",
    group: "instant",
    label: "镜像双子对立变身指引（白天）",
    description: "白天对立双子角色变化时，私下通知镜像双子的指引文案。",
    defaultText:
      "请私下告知镜像双子，其对立双子（{{twin}}）的角色已变为「{{roleName}}」。",
    variables: [
      { key: "twin", label: "对立双子", sample: "4号" },
      { key: "roleName", label: "新角色名", sample: "筑墓人" },
    ],
  },
  {
    key: "instantRedHerringTurnedEvilReason",
    group: "instant",
    label: "占卜师宿敌中断·转邪恶原因",
    description: "占卜师原宿敌加入邪恶阵营时显示的告警原因。",
    defaultText: "{{prevRedHerring}}已加入邪恶阵营，需立即重配善良宿敌",
    variables: [
      { key: "prevRedHerring", label: "原宿敌描述", sample: "原宿敌（3号）" },
    ],
  },
  {
    key: "instantRedHerringPickPrompt",
    group: "instant",
    label: "占卜师宿敌中断·点选新宿敌",
    description: "占卜师宿敌即时重配阶段的操作引导文案。",
    defaultText: "请点击圆桌中的一名善良玩家作为新宿敌（存活/死亡皆可选）",
  },
  {
    key: "instantRedHerringNoCandidates",
    group: "instant",
    label: "占卜师宿敌中断·无可选目标",
    description: "占卜师宿敌即时重配阶段场上无善良玩家时的告警。",
    defaultText: "当前场上没有可选的善良玩家",
  },
  {
    key: "instantSweetheartTitle",
    group: "instant",
    label: "心上人死亡面板标题",
    description: "心上人死亡即时裁定面板的标题。",
    defaultText: "心上人死亡",
  },
  {
    key: "instantSweetheartHealthWarning",
    group: "instant",
    label: "心上人异常状态告警",
    description: "心上人死亡时处于中毒或醉酒状态的告警文案。",
    defaultText:
      "心上人死亡时处于{{status}}状态，能力通常失效，可直接选择「不触发醉酒」",
    variables: [{ key: "status", label: "异常状态", sample: "中毒" }],
  },
  {
    key: "instantSweetheartPickPrompt",
    group: "instant",
    label: "心上人选人致醉引导",
    description: "心上人死亡后提示点选永久醉酒目标的引导文案。",
    defaultText: "点选圆桌中一名玩家，使其永久醉酒",
  },
  {
    key: "instantBoomdandyKeepPrompt",
    group: "instant",
    label: "炸弹人保留三人引导",
    description: "炸弹人被处决后（剩余存活超过3人）选择保留三人的引导语。",
    defaultText: "选择保留的三名存活玩家",
  },
  {
    key: "instantBoomdandyKillPrompt",
    group: "instant",
    label: "炸弹人倒数指认引导",
    description: "炸弹人倒数十声选择被指最多玩家的引导语。",
    defaultText: "倒数十声，选择被指最多的存活玩家",
  },
  {
    key: "instantPixiePrompt",
    group: "instant",
    label: "小精灵疯狂判定引导",
    description: "小精灵对应镇民死亡时询问是否疯狂证明自己的引导语。",
    defaultText: "是否疯狂地证明自己是{{roleName}}？",
    variables: [{ key: "roleName", label: "目标镇民角色", sample: "占卜师" }],
  },
  {
    key: "instantCerenovusAbsentWarning",
    group: "instant",
    label: "洗脑师不在场告警",
    description: "疯狂裁定面板中洗脑师不在场时的提醒文案。",
    defaultText: "洗脑师当前不在场，建议确认是否仍生效",
  },
  {
    key: "instantCerenovusDeadWarning",
    group: "instant",
    label: "洗脑师已死亡告警",
    description: "疯狂裁定面板中洗脑师已死亡时的提醒文案。",
    defaultText: "洗脑师已死亡，能力通常已失效",
  },
  {
    key: "instantMutantDetail",
    group: "instant",
    label: "突变体疯狂说明",
    description: "突变体疯狂裁定条目的说明文案。",
    defaultText: "不可对自己是外来者保持疯狂",
  },
  {
    key: "instantAlsaahirSubMeta",
    group: "instant",
    label: "先知即时面板说明",
    description: "先知白日猜测即时面板的副标题说明。",
    defaultText: "每局限一次，猜中邪恶直接获胜",
  },
  {
    key: "instantSlayerPickPrompt",
    group: "instant",
    label: "猎手选人引导",
    description: "猎手白日开枪即时面板的选人引导文案。",
    defaultText: "点选圆桌中一名存活玩家",
  },
  {
    key: "instantPsychopathSubMeta",
    group: "instant",
    label: "精神病患者即时面板说明",
    description: "精神病患者白日行凶即时面板的副标题说明。",
    defaultText: "公开选择一名存活玩家使其死亡",
  },
  {
    key: "instantBianlianshiSubMeta",
    group: "instant",
    label: "变脸师即时面板说明",
    description: "变脸师白日/即时选择获得善良角色面板的副标题说明。",
    defaultText: "选择今晚获得的善良角色，至下个黄昏失效",
  },

  // === 终局提示 (endgame) ===
  {
    key: "potentialEndDemonDeadTwin",
    group: "endgame",
    label: "胜负预警（恶魔死亡+镜像双子）",
    description: "恶魔死亡但镜像双子仍在场时显示的白天预警文案。",
    defaultText: "恶魔已死，但镜像双子在场，请确认胜负。",
  },
  {
    key: "potentialEndDemonDead",
    group: "endgame",
    label: "胜负预警（恶魔死亡）",
    description: "恶魔死亡且可能满足善良阵营胜利条件时显示的预警文案。",
    defaultText: "恶魔已死，善良可能获胜，请确认能力。",
  },
  {
    key: "potentialEndTwoAlive",
    group: "endgame",
    label: "胜负预警（仅剩两人存活）",
    description: "场上仅剩两名非旅行者存活时显示的邪恶胜负预警文案。",
    defaultText: "仅剩两人存活，邪恶可能获胜，请确认能力。",
  },
  {
    key: "finishGameModalTitle",
    group: "endgame",
    label: "结束对局弹窗标题",
    description: "终局结算弹窗顶部标题。",
    defaultText: "结束对局",
  },
];

export const DEFAULT_UI_ITEM_MAP = Object.freeze(
  DEFAULT_UI_ITEMS.reduce((acc, item) => {
    acc[item.key] = item;
    return acc;
  }, {}),
);

export const HELPER_UI_OWNER_MAP = Object.freeze({
  potentialEndDemonDeadTwin: { kind: "role", id: "eviltwin" },
  setupEvilTwinHint: { kind: "role", id: "eviltwin" },
  evilTwinCardDesc: { kind: "role", id: "eviltwin" },
  evilTwinNoCandidates: { kind: "role", id: "eviltwin" },
  setupEvilTwinPickPrompt: { kind: "role", id: "eviltwin" },
  setupEvilTwinNoAlignment: { kind: "role", id: "eviltwin" },
  setupRedHerringPickPrompt: { kind: "role", id: "fortuneteller" },
  evilTwinSelectingPrompt: { kind: "role", id: "eviltwin" },
  vortoxAlert: { kind: "role", id: "vortox" },
  philosopherPrompt: { kind: "role", id: "philosopher" },
  barberPrompt: { kind: "role", id: "barber" },
  gossipPrompt: { kind: "role", id: "gossip" },
  tinkerPrompt: { kind: "role", id: "tinker" },
  nightNodashiiWudaozheReminder: { kind: "role", id: "wudaozhe" },
  nightMarionetteRevealReminder: { kind: "role", id: "marionette" },
  nightScarletWomanNotifyTitle: { kind: "role", id: "scarletwoman" },
  nightTaowuExtraKillReminder: { kind: "role", id: "taowu" },
  nightFollowUpExorcistTitle: { kind: "role", id: "exorcist" },
  nightFollowUpExorcistReminder: { kind: "role", id: "exorcist" },
  nightFollowUpSnakeCharmerNewDemonTitle: { kind: "role", id: "snakecharmer" },
  nightFollowUpSnakeCharmerNewDemonReminder: { kind: "role", id: "snakecharmer" },
  nightFollowUpSnakeCharmerOldDemonTitle: { kind: "role", id: "snakecharmer" },
  nightFollowUpSnakeCharmerOldDemonReminder: { kind: "role", id: "snakecharmer" },
  nightFollowUpNightwatchmanTitle: { kind: "role", id: "nightwatchman" },
  nightFollowUpNightwatchmanReminder: { kind: "role", id: "nightwatchman" },
  nightDianxiaoerPrompt: { kind: "role", id: "dianxiaoer" },
  nightVigormortisPoisonHint: { kind: "role", id: "vigormortis" },
  nightAlHadikhiaPrompt: { kind: "role", id: "alhadikhia" },
  nightAlHadikhiaAllLiveWarning: { kind: "role", id: "alhadikhia" },
  nightAlHadikhiaPreview: { kind: "role", id: "alhadikhia" },
  nightEngineerPrompt: { kind: "role", id: "engineer" },
  nightHuntsmanHitDamselPrompt: { kind: "role", id: "huntsman" },
  nightMezephelesFirstPrompt: { kind: "role", id: "mezepheles" },
  nightMezephelesOtherPrompt: { kind: "role", id: "mezepheles" },
  nightPitHagDamselJinxPrompt: { kind: "role", id: "pithag" },
  nightSailorDrunkPrompt: { kind: "role", id: "sailor" },
  nightInnkeeperDrunkHint: { kind: "role", id: "innkeeper" },
  nightImpStarpassPrompt: { kind: "role", id: "imp" },
  nightImpNoMinionWarning: { kind: "role", id: "imp" },
  nightImpMayorPrompt: { kind: "role", id: "imp" },
  nightSageVortoxGuide: { kind: "role", id: "sage" },
  nightSageArbitraryGuide: { kind: "role", id: "sage" },
  nightSageReadyGuide: { kind: "role", id: "sage" },
  nightSageNeedDecoyGuide: { kind: "role", id: "sage" },
  nightSageDefaultGuide: { kind: "role", id: "sage" },
  dayExecutionMastermindNote: { kind: "role", id: "mastermind" },
  dayExecutionMinstrelNote: { kind: "role", id: "minstrel" },
  dayExecutionPsychopathNote: { kind: "role", id: "psychopath" },
  instantEvilTwinConflictReason: { kind: "role", id: "eviltwin" },
  instantEvilTwinRecoveredReason: { kind: "role", id: "eviltwin" },
  instantEvilTwinEnteredReason: { kind: "role", id: "eviltwin" },
  instantEvilTwinPickPrompt: { kind: "role", id: "eviltwin" },
  instantEvilTwinNoCandidates: { kind: "role", id: "eviltwin" },
  instantEvilTwinIntroNight: { kind: "role", id: "eviltwin" },
  instantEvilTwinIntroDay: { kind: "role", id: "eviltwin" },
  instantEvilTwinRoleChangeNight: { kind: "role", id: "eviltwin" },
  instantEvilTwinRoleChangeDay: { kind: "role", id: "eviltwin" },
  instantRedHerringTurnedEvilReason: { kind: "role", id: "fortuneteller" },
  instantRedHerringPickPrompt: { kind: "role", id: "fortuneteller" },
  instantRedHerringNoCandidates: { kind: "role", id: "fortuneteller" },
  instantSweetheartTitle: { kind: "role", id: "sweetheart" },
  instantSweetheartHealthWarning: { kind: "role", id: "sweetheart" },
  instantSweetheartPickPrompt: { kind: "role", id: "sweetheart" },
  instantBoomdandyKeepPrompt: { kind: "role", id: "boomdandy" },
  instantBoomdandyKillPrompt: { kind: "role", id: "boomdandy" },
  instantPixiePrompt: { kind: "role", id: "pixie" },
  instantCerenovusAbsentWarning: { kind: "role", id: "cerenovus" },
  instantCerenovusDeadWarning: { kind: "role", id: "cerenovus" },
  instantMutantDetail: { kind: "role", id: "mutant" },
  instantAlsaahirSubMeta: { kind: "role", id: "alsaahir" },
  instantSlayerPickPrompt: { kind: "role", id: "slayer" },
  instantPsychopathSubMeta: { kind: "role", id: "psychopath" },
  instantBianlianshiSubMeta: { kind: "role", id: "bianlianshi" },
  helperChambermaidHeadline: { kind: "role", id: "chambermaid" },
  helperBalloonistOtherHeadline: { kind: "role", id: "balloonist" },
  helperAmnesiacHeadline: { kind: "role", id: "amnesiac" },
  helperAmnesiacDetailWithNote: { kind: "role", id: "amnesiac" },
  helperAmnesiacDetailEmpty: { kind: "role", id: "amnesiac" },
  helperLunaticPoChargedHeadline: { kind: "role", id: "lunatic" },
  helperLunaticPoNormalHeadline: { kind: "role", id: "lunatic" },
  helperLunaticSelectHeadline: { kind: "role", id: "lunatic" },
  helperLunaticNoTargetHeadline: { kind: "role", id: "lunatic" },
  helperLunaticTeensyHeadline: { kind: "role", id: "lunatic" },
  helperLunaticInformDemon: { kind: "role", id: "lunatic" },
  helperLunaticSeatDetail: { kind: "role", id: "lunatic" },
  helperLunaticNonKillingWarning: { kind: "role", id: "lunatic" },
  helperLunaticFirstNightAttackWarning: { kind: "role", id: "lunatic" },
  helperDemonLunaticAttacksWarning: { kind: "role", id: "lunatic" },
  helperWidowHeadline: { kind: "role", id: "widow" },
  helperWidowDetailChosen: { kind: "role", id: "widow" },
  helperWidowDetailPending: { kind: "role", id: "widow" },
  helperWidowPickLabel: { kind: "role", id: "widow" },
  nightFollowUpWidowTitle: { kind: "role", id: "widow" },
  nightFollowUpWidowReminderPending: { kind: "role", id: "widow" },
  nightFollowUpWidowReminderChosen: { kind: "role", id: "widow" },
  nightFollowUpFangguTitle: { kind: "role", id: "fanggu" },
  nightFollowUpFangguReminder: { kind: "role", id: "fanggu" },
  helperLeviathanHeadline: { kind: "role", id: "leviathan" },
  helperLeviathanDetail: { kind: "role", id: "leviathan" },
  helperLeviathanDay5Warning: { kind: "role", id: "leviathan" },
  helperGoonTriggerWarning: { kind: "role", id: "goon" },
  helperExorcistInactiveHeadline: { kind: "role", id: "exorcist" },
  helperExorcistHitHeadline: { kind: "role", id: "exorcist" },
  helperExorcistHitWarning: { kind: "role", id: "exorcist" },
  helperGamblerCorrectHeadline: { kind: "role", id: "gambler" },
  helperGamblerWrongHeadline: { kind: "role", id: "gambler" },
  helperGamblerDiesWarning: { kind: "role", id: "gambler" },
  helperGamblerProtectedWarning: { kind: "role", id: "gambler" },
  helperProfessorSuccessHeadline: { kind: "role", id: "professor" },
  helperProfessorFailHeadline: { kind: "role", id: "professor" },
  helperMoonchildHeadline: { kind: "role", id: "moonchild" },
  helperMoonchildGoodDetail: { kind: "role", id: "moonchild" },
  helperMoonchildEvilDetail: { kind: "role", id: "moonchild" },
  helperZombuulFakeDeadHeadline: { kind: "role", id: "zombuul" },
  helperPukkaPoisonedHeadline: { kind: "role", id: "pukka" },
  helperPoChargedHeadline: { kind: "role", id: "po" },
  helperPoNormalHeadline: { kind: "role", id: "po" },
  nightDemonInfoPoppyBlockedReminder: { kind: "system", id: "demon-info" },
  helperDemonInfoLunaticWarning: { kind: "system", id: "demon-info" },
});

const roleHelperBuckets = {};
const systemHelperBuckets = {};
DEFAULT_UI_ITEMS.forEach((item) => {
  const owner = HELPER_UI_OWNER_MAP[item.key];
  if (!owner) return;
  if (owner.kind === "role") {
    if (!roleHelperBuckets[owner.id]) roleHelperBuckets[owner.id] = [];
    roleHelperBuckets[owner.id].push(item);
  } else if (owner.kind === "system") {
    if (!systemHelperBuckets[owner.id]) systemHelperBuckets[owner.id] = [];
    systemHelperBuckets[owner.id].push(item);
  }
});

export const ROLE_HELPER_UI_ITEMS_MAP = Object.freeze(roleHelperBuckets);
export const SYSTEM_HELPER_UI_ITEMS_MAP = Object.freeze(systemHelperBuckets);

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
