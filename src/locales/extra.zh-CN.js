// 《无上愉悦》（No Greater Joy）与《窃窃私语》（Laissez un Faire）扩展角色简体中文词条。
// 术语对齐官方中文剧本 JSON 标准口径。
export default {
  balloonist: {
    name: "气球驾驶员",
    reminders: ["得知"],
    ability:
      "每个夜晚，你会得知一名与上个夜晚得知的玩家角色类型不同的玩家。[+0或+1外来者]",
    firstNightReminder:
      "选择一名玩家并告知气球驾驶员。在该玩家旁边放置“得知”标记。",
    otherNightReminder:
      "选择一名与当前带有“得知”标记的玩家角色类型不同的玩家，并告知气球驾驶员。将“得知”标记移动到该玩家旁边。",
  },
  amnesiac: {
    name: "失忆者",
    reminders: ["？"],
    ability:
      "你不知道你的能力是什么。每个白天你可以找说书人猜测一次，你会得知你的猜测有多准确。",
    firstNightReminder:
      "决定失忆者的能力。如果失忆者的能力会让他在今晚醒来：唤醒他并执行其能力。",
    otherNightReminder:
      "如果失忆者的能力会让他在今晚醒来：唤醒他并执行其能力。",
  },
  fisherman: {
    name: "渔夫",
    reminders: ["失去能力"],
    ability:
      "每局游戏限一次，在白天时，你可以让说书人给你一些能帮助你的阵营获胜的建议。",
  },
  cannibal: {
    name: "食人族",
    reminders: ["中毒", "死于处决"],
    ability:
      "你拥有上个死于处决的玩家的能力。如果该玩家属于邪恶阵营，你中毒直到下个善良玩家死于处决。",
  },
  widow: {
    name: "寡妇",
    reminders: ["中毒"],
    remindersGlobal: ["被知晓"],
    ability:
      "在你的首个夜晚，你能查看魔典并选择一名玩家：他中毒。随后，始终会有一名善良玩家知道寡妇在场。",
    firstNightReminder:
      "给寡妇展示魔典，她想看多久就看多久。等她看完后，让她指向一个玩家。那个玩家中毒。唤醒一名善良玩家，告诉他场上有寡妇。",
  },
  goblin: {
    name: "哥布林",
    reminders: ["已公开声明"],
    ability:
      "如果你在被提名后公开声明自己是哥布林且在那个白天被处决，你的阵营获胜。",
  },
  leviathan: {
    name: "利维坦",
    reminders: ["第一天", "第二天", "第三天", "第四天", "第五天", "善良被处决"],
    ability:
      "如果多于一名善良玩家被处决，邪恶阵营获胜。所有玩家都知道利维坦在场。在第五个白天结束时，邪恶阵营获胜。",
    firstNightReminder:
      "放置利维坦的第一天标记，宣告利维坦在场，现在是第一天。",
    otherNightReminder: "将利维坦的标记转换到下一天。",
  },
  noble: {
    name: "贵族",
    reminders: ["得知"],
    ability: "在你的首个夜晚，你会得知三名玩家：其中有且只有一名玩家是邪恶的。",
    firstNightReminder: "以任意顺序指向三名玩家，其中一名邪恶。",
  },
  engineer: {
    name: "工程师",
    reminders: ["失去能力"],
    ability:
      "每局游戏限一次，在夜晚时，你可以选择让恶魔变成你选择的恶魔角色，或让所有爪牙变成你选择的爪牙角色。",
    firstNightReminder:
      "工程师选择不使用能力，或在剧本列表中选择恶魔或爪牙角色。如果他选择爪牙角色，则需要选择对应数量的爪牙。然后将这些玩家依次唤醒，并告知他们变成了什么角色。",
    otherNightReminder:
      "工程师选择不使用能力，或在剧本列表中选择恶魔或爪牙角色。如果他选择爪牙角色，则需要选择对应数量的爪牙。然后将这些玩家依次唤醒，并告知他们变成了什么角色。",
  },
  huntsman: {
    name: "巡山人",
    reminders: ["失去能力"],
    ability:
      "每局游戏限一次，在夜晚时，你可以选择一名存活的玩家：如果你选中了落难少女，她会变成一个不在场的镇民角色。[+落难少女]",
    firstNightReminder:
      "巡山人选择不使用能力，或指向一名玩家。如果他指向了落难少女，则为落难少女安排一个新的不在场镇民角色，将其唤醒并告知她新的角色。",
    otherNightReminder:
      "巡山人选择不使用能力，或指向一名玩家。如果他指向了落难少女，则为落难少女安排一个新的不在场镇民角色，将其唤醒并告知她新的角色。",
  },
  farmer: {
    name: "农夫",
    reminders: [],
    ability: "如果你在夜晚死亡，一名存活的善良玩家会变成农夫。",
    otherNightReminder:
      "如果农夫在夜晚死去，则选择另一位善良玩家成为农夫。唤醒这名玩家，并告知他成为了农夫。",
  },
  poppygrower: {
    name: "罂粟种植者",
    reminders: ["邪恶角色互认"],
    ability: "爪牙和恶魔互相不认识。如果你死亡，当晚他们会互相认识。",
    firstNightReminder: "不要让恶魔和爪牙相认。",
    otherNightReminder: "如果罂粟种植者死亡，安排恶魔和爪牙相认环节。",
  },
  atheist: {
    name: "无神论者",
    reminders: [],
    ability:
      "说书人可以打破游戏规则。如果说书人被处决，善良阵营获胜，即使你已死亡。[无邪恶角色在场]",
  },
  damsel: {
    name: "落难少女",
    reminders: ["已被猜测"],
    ability:
      "所有爪牙都知道落难少女在场。每局游戏限一次，任意爪牙可以公开猜测你是落难少女，如果猜对，你的阵营落败。",
    firstNightReminder: "唤醒所有爪牙，并告知他们场中有落难少女。",
    otherNightReminder: "如果被巡山人选中，唤醒并为其展示新角色。",
  },
  golem: {
    name: "魔像",
    reminders: ["无法提名"],
    ability:
      "每局游戏你只能发起提名一次。当你发起提名时，如果被你提名的玩家不是恶魔，他死亡。",
  },
  mezepheles: {
    name: "灵言师",
    reminders: ["邪恶", "失去能力"],
    ability:
      "在你的首个夜晚，你会得知一个关键词。首个说出该关键词的善良玩家会在当晚转变为邪恶阵营。",
    firstNightReminder: "告诉灵言师他的秘密词语。",
    otherNightReminder:
      "唤醒第一个说出灵言师词语的玩家并告知他已经变成邪恶阵营。",
  },
  psychopath: {
    name: "精神病患者",
    reminders: [],
    ability:
      "每个白天，在提名开始前，你可以公开选择一名玩家：他死亡。如果你被处决，提名你的玩家需要和你猜拳，只有你输了你才会死亡。",
  },
  alhadikhia: {
    name: "哈迪寂亚",
    reminders: ["1", "2", "3", "选择死", "选择生"],
    ability:
      "每个夜晚*，你要选择三名玩家（所有玩家都会得知你选了谁）：他们分别秘密决定自己的生死，然后如果他们都存活则都死亡。",
    otherNightReminder:
      "哈迪寂亚选择三名玩家。对所有人宣告第一位玩家，然后唤醒他并让他秘密选择活着还是死去。依次对第二第三位玩家如此做。如果三名玩家都选择活着，他们都死去。",
  },
  bianlianshi: {
    name: "变脸师",
    reminders: [],
    remindersGlobal: ["是变脸师"],
    ability:
      "每个白天，如果你“疯狂”地证明自己是一个善良角色（与之前不同），你可能会在当晚获得那个角色的能力，直到下个黄昏。",
  },
  marionette: {
    name: "提线木偶",
    reminders: [],
    remindersGlobal: ["是提线木偶"],
    ability:
      "你以为你是一个善良角色，但其实你不是。恶魔会知道你是提线木偶。[提线木偶会与恶魔邻座]",
    firstNightReminder:
      "选择一个邻近恶魔的善良玩家放置提线木偶标记。唤醒恶魔并告知他谁是提线木偶。",
  },
};
