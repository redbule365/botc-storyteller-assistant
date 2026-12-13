// 《暗流涌动》（Trouble Brewing）简体中文词条。
// 术语对齐钟楼百科 / 官方中文剧本标准口径。
export default {
  washerwoman: {
    name: "洗衣妇",
    reminders: ["镇民", "错误"],
    ability:
      "在你的首个夜晚，你会得知两名玩家和一个镇民角色：这两名玩家之一是该角色。",
    firstNightReminder:
      "展示那个镇民角色标记。指向被你标记“镇民”和“错误”的两名玩家。",
  },
  librarian: {
    name: "图书管理员",
    reminders: ["外来者", "错误"],
    ability:
      "在你的首个夜晚，你会得知两名玩家和一个外来者角色：这两名玩家之一是该角色（或者你会得知没有外来者在场）。",
    firstNightReminder:
      "展示那个外来者角色标记。指向被你标记“外来者”和“错误”的两名玩家。",
  },
  investigator: {
    name: "调查员",
    reminders: ["爪牙", "错误"],
    ability:
      "在你的首个夜晚，你会得知两名玩家和一个爪牙角色：这两名玩家之一是该角色（或者你会得知没有爪牙在场）。",
    firstNightReminder:
      "展示那个爪牙角色标记。指向被你标记“爪牙”和“错误”的两名玩家。",
  },
  chef: {
    name: "厨师",
    ability: "在你的首个夜晚，你会得知场上邻座的邪恶玩家有多少对。",
    firstNightReminder: "给他展示数字手势来告诉他场上邻座邪恶玩家有多少对。",
  },
  empath: {
    name: "共情者",
    ability: "每个夜晚，你会得知与你邻近的两名存活的玩家中邪恶玩家的数量。",
    firstNightReminder:
      "给他展示数字手势来告诉他与他邻近的存活玩家有几人是邪恶的。",
    otherNightReminder:
      "给他展示数字手势来告诉他与他邻近的存活玩家有几人是邪恶的。",
  },
  fortuneteller: {
    name: "占卜师",
    reminders: ["干扰项"],
    ability:
      "每个夜晚，你要选择两名玩家：你会得知他们之中是否有恶魔。会有一名善良玩家始终被你的能力当作恶魔。",
    firstNightReminder:
      "让占卜师选择两名玩家。如果其中有恶魔或“干扰项”，点头示意，否则摇头。",
    otherNightReminder:
      "让占卜师选择两名玩家。如果其中有恶魔或“干扰项”，点头示意，否则摇头。",
  },
  undertaker: {
    name: "送葬者",
    reminders: ["死于今日"],
    ability: "每个夜晚*，你会得知今天白天死于处决的玩家的角色。",
    otherNightReminder:
      "如果有玩家今天白天死于处决，唤醒送葬者并对他展示那名玩家的角色标记。",
  },
  monk: {
    name: "僧侣",
    reminders: ["保护"],
    ability:
      "每个夜晚*，你要选择除你以外的一名玩家：当晚恶魔的负面能力对他无效。",
    otherNightReminder: "让僧侣选择除自己外的一名玩家。标记那名玩家被保护。",
  },
  ravenkeeper: {
    name: "守鸦人",
    ability:
      "如果你在夜晚死亡，你会被唤醒，然后你要选择一名玩家：你会得知他的角色。",
    otherNightReminder:
      "如果守鸦人今晚死亡，唤醒他并让他选择一名玩家。对他展示那名玩家的角色标记。",
  },
  virgin: {
    name: "贞洁者",
    reminders: ["失去能力"],
    ability: "当你首次被提名时，如果提名你的玩家是镇民，他立刻被处决。",
  },
  slayer: {
    name: "猎手",
    reminders: ["失去能力"],
    ability:
      "每局游戏限一次，你可以在白天时公开选择一名玩家：如果他是恶魔，他死亡。",
  },
  soldier: {
    name: "士兵",
    ability: "恶魔的负面能力对你无效。",
  },
  mayor: {
    name: "镇长",
    ability:
      "如果只有三名玩家存活且白天没有人被处决，你的阵营获胜。如果你在夜晚即将死亡，可能会有一名其他玩家代替你死亡。",
  },
  butler: {
    name: "管家",
    reminders: ["主人"],
    ability:
      "每个夜晚，你要选择除你以外的一名玩家：明天白天，只有他投票时你才能投票。",
    firstNightReminder: "让管家选择一名玩家。标记那名玩家为他的主人。",
    otherNightReminder: "让管家选择一名玩家。标记那名玩家为他的主人。",
  },
  drunk: {
    name: "酒鬼",
    reminders: [],
    remindersGlobal: ["是酒鬼"],
    ability: "你不知道你是酒鬼。你以为你是一个镇民角色，但其实你不是。",
  },
  recluse: {
    name: "陌客",
    ability: "你可能会被当作邪恶阵营、爪牙角色或恶魔角色，即使你已死亡。",
  },
  saint: {
    name: "圣徒",
    ability: "如果你死于处决，你的阵营落败。",
  },
  poisoner: {
    name: "投毒者",
    reminders: ["中毒"],
    ability: "每个夜晚，你要选择一名玩家：他在当晚和明天白天中毒。",
    firstNightReminder: "让投毒者选择一名玩家。标记那名玩家中毒。",
    otherNightReminder: "让投毒者选择一名玩家。标记那名玩家中毒。",
  },
  spy: {
    name: "间谍",
    ability:
      "每个夜晚，你能查看魔典。你可能会被当作善良阵营、镇民角色或外来者角色，即使你已死亡。",
    firstNightReminder: "将魔典展示给间谍，他想看多久就看多久。",
    otherNightReminder: "将魔典展示给间谍，他想看多久就看多久。",
  },
  scarletwoman: {
    name: "红唇女郎",
    reminders: ["是恶魔"],
    ability:
      "如果大于等于五名玩家存活时（旅行者不计算在内）恶魔死亡，你变成那个恶魔。",
    otherNightReminder:
      "如果红唇女郎今天变成了小恶魔，对她展示“你是”信息标记，和小恶魔角色标记。",
  },
  baron: {
    name: "男爵",
    ability: "会有额外的外来者在场。[+2 外来者]",
  },
  imp: {
    name: "小恶魔",
    reminders: ["死亡"],
    ability:
      "每个夜晚*，你要选择一名玩家：他死亡。如果你以这种方式自杀，一名爪牙会变成小恶魔。",
    otherNightReminder:
      "让小恶魔选择一名玩家。标记那名玩家死亡。如果小恶魔选择了自己：用一个备用的小恶魔标记替换一个存活的爪牙角色标记。让原来的小恶魔重新入睡。唤醒新的小恶魔。对他展示“你是”信息标记，和小恶魔角色标记。",
  },
  bureaucrat: {
    name: "官员",
    reminders: ["3票"],
    ability:
      "每个夜晚，你要选择除你以外的一名玩家：明天白天，他的投票算作三票。",
    firstNightReminder: "官员指向一名玩家。将3票标记放在那名玩家旁。",
    otherNightReminder: "官员指向一名玩家。将3票标记放在那名玩家旁。",
  },
  thief: {
    name: "窃贼",
    reminders: ["负票"],
    ability:
      "每个夜晚，你要选择除你以外的一名玩家：明天白天他的投票会被算作负数。",
    firstNightReminder: "窃贼指向一名玩家。将负票标记放在那名玩家旁。",
    otherNightReminder: "窃贼指向一名玩家。将负票标记放在那名玩家旁。",
  },
  gunslinger: {
    name: "枪手",
    ability:
      "每个白天，当首次投票被统计后，你可以选择一名刚投过票的玩家：他死亡。",
  },
  scapegoat: {
    name: "替罪羊",
    ability: "如果你的阵营的一名玩家被处决，你可能会代替他被处决。",
  },
  beggar: {
    name: "乞丐",
    ability:
      "你只能使用投票标记投票。死亡的玩家可以将他的投票标记给你，如果他这么做，你会得知他的阵营。你不会中毒和醉酒。",
  },
};
