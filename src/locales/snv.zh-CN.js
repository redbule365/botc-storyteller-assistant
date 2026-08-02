// 《梦殒春宵》简体中文工作稿。
// 术语参考钟楼百科；translationStatus 为 draft 的条目仍可由说书人按本地规则调整。
export default {
  clockmaker: {
    name: "钟表匠",
    ability: "在你的首个夜晚，你会得知恶魔与最近的爪牙之间相隔几名玩家。",
    firstNightReminder: "用手势告知恶魔与最近爪牙之间的距离（1、2、3……）。",
  },
  dreamer: {
    name: "筑梦师",
    ability:
      "每个夜晚，选择一名玩家（不能选择你自己或旅行者）：你会得知一个善良角色和一个邪恶角色，其中一个是他的角色。",
    firstNightReminder:
      "筑梦师选择一名玩家。展示一个善良角色和一个邪恶角色，其中一个是该玩家的角色。",
    otherNightReminder:
      "筑梦师选择一名玩家。展示一个善良角色和一个邪恶角色，其中一个是该玩家的角色。",
  },
  snakecharmer: {
    name: "舞蛇人",
    reminders: ["中毒"],
    ability:
      "每个夜晚，选择一名存活玩家：如果选中恶魔，你与他交换角色和阵营，随后新的舞蛇人中毒。",
    firstNightReminder:
      "舞蛇人选择一名玩家。若选中恶魔，交换双方角色与阵营，分别唤醒并告知新角色；新的舞蛇人中毒。",
    otherNightReminder:
      "舞蛇人选择一名玩家。若选中恶魔，交换双方角色与阵营，分别唤醒并告知新角色；新的舞蛇人中毒。",
  },
  mathematician: {
    name: "数学家",
    reminders: ["异常"],
    ability:
      "每个夜晚，你会得知从黎明开始，有多少名玩家的能力因其他角色的能力而未正常生效。",
    firstNightReminder: "用手势告知因其他角色能力而异常生效的玩家数量。",
    otherNightReminder:
      "用手势告知自黎明起因其他角色能力而异常生效的玩家数量。",
  },
  flowergirl: {
    name: "卖花女孩",
    reminders: ["恶魔已投票", "恶魔未投票"],
    ability: "每个夜晚*，你会得知今天是否有恶魔投过票。",
    otherNightReminder:
      "点头或摇头，告知今天是否有恶魔投票；更新对应提醒标记。",
  },
  towncrier: {
    name: "城镇公告员",
    reminders: ["爪牙未提名", "爪牙已提名"],
    ability: "每个夜晚*，你会得知今天是否有爪牙发起过提名。",
    otherNightReminder:
      "点头或摇头，告知今天是否有爪牙发起提名；更新对应提醒标记。",
  },
  oracle: {
    name: "神谕者",
    ability: "每个夜晚*，你会得知死亡玩家中邪恶玩家的数量。",
    otherNightReminder: "用手势告知死亡玩家中邪恶玩家的数量。",
  },
  savant: {
    name: "博学者",
    ability:
      "每个白天，你可以私下拜访说书人并得知两条信息：一条正确，一条错误。",
  },
  seamstress: {
    name: "女裁缝",
    reminders: ["无能力"],
    ability:
      "每局游戏限一次，在夜晚选择两名其他玩家：你会得知他们是否同一阵营。",
    firstNightReminder:
      "裁缝可暂不使用能力，或选择两名其他玩家。点头或摇头告知两人是否同阵营。",
    otherNightReminder:
      "若尚未使用能力，裁缝可选择两名其他玩家。点头或摇头告知两人是否同阵营。",
  },
  philosopher: {
    name: "哲学家",
    reminders: ["醉酒", "哲学家能力"],
    ability:
      "每局游戏限一次，在夜晚选择一个善良角色：你获得该角色的能力；如果该角色在场，他醉酒。",
    firstNightReminder:
      "哲学家可暂不使用，或选择一个善良角色。记录获得的能力；若该角色在场，使其醉酒。",
    otherNightReminder:
      "若尚未使用能力，哲学家可选择一个善良角色。记录获得的能力；若该角色在场，使其醉酒。",
  },
  artist: {
    name: "艺术家",
    reminders: ["无能力"],
    ability: "每局游戏限一次，在白天私下向说书人询问一个是非问题。",
  },
  juggler: {
    name: "杂耍艺人",
    reminders: ["猜中"],
    ability:
      "在你的首个白天，公开猜测至多五名玩家的角色；当晚你会得知猜对的数量。",
    otherNightReminder:
      "若今天是杂耍艺人的首个白天，用手势告知猜对的数量，然后移除相关标记。",
  },
  sage: {
    name: "贤者",
    ability: "如果恶魔杀死了你，你会得知恶魔是两名玩家中的一名。",
    otherNightReminder: "若贤者被恶魔杀死，指向两名玩家，其中一名是该恶魔。",
  },
  mutant: {
    name: "畸形秀演员",
    ability: "如果你疯狂地证明自己是外来者，你可能会被处决。",
  },
  sweetheart: {
    name: "心上人",
    reminders: ["醉酒"],
    ability: "当你死亡时，一名玩家从此醉酒。",
    otherNightReminder: "若心上人死亡，选择一名玩家使其醉酒，并放置提醒标记。",
  },
  barber: {
    name: "理发师",
    reminders: ["今晚理发"],
    ability:
      "如果你在今天或今晚死亡，恶魔可以选择两名玩家（不能选择另一名恶魔）交换角色。",
    otherNightReminder:
      "若理发师今天或今晚死亡，唤醒恶魔。恶魔可选择两名玩家交换角色；分别唤醒并告知新角色。",
  },
  klutz: {
    name: "呆瓜",
    ability:
      "当你得知自己死亡时，公开选择一名存活玩家：如果他是邪恶阵营，你的阵营落败。",
  },
  eviltwin: {
    name: "镜像双子",
    reminders: ["对立双子"],
    ability:
      "你与一名对立阵营玩家互相认识。善良双子被处决时邪恶阵营获胜；你们都存活时善良阵营无法获胜。",
    firstNightReminder:
      "同时唤醒镜像双子与对立双子，让双方互认；分别向双方展示对方的角色信息。",
  },
  witch: {
    name: "女巫",
    reminders: ["被诅咒"],
    ability:
      "每个夜晚，选择一名玩家：如果他明天发起提名，他死亡。只有三名玩家存活时你失去此能力。",
    firstNightReminder: "女巫选择一名玩家；若该玩家明天发起提名，他立即死亡。",
    otherNightReminder:
      "若存活玩家不少于四名，女巫选择一名玩家；若该玩家明天发起提名，他立即死亡。",
  },
  cerenovus: {
    name: "洗脑师",
    reminders: ["疯狂"],
    ability:
      "每个夜晚，选择一名玩家和一个善良角色：他明天需要疯狂地证明自己是该角色，否则可能被处决。",
    firstNightReminder:
      "洗脑师选择一名玩家和一个善良角色。唤醒该玩家并告知洗脑师与被选角色。",
    otherNightReminder:
      "洗脑师选择一名玩家和一个善良角色。唤醒该玩家并告知洗脑师与被选角色。",
  },
  pithag: {
    name: "麻脸巫婆",
    ability:
      "每个夜晚*，选择一名玩家和一个不在场角色，该玩家变成此角色。如果因此创造恶魔，今晚的死亡由说书人决定。",
    otherNightReminder:
      "麻脸巫婆选择一名玩家和一个角色。若角色不在场，更换角色标记并唤醒该玩家告知新角色。",
  },
  fanggu: {
    name: "方古",
    reminders: ["死亡", "已转化"],
    ability:
      "每个夜晚*，选择一名玩家：他死亡。首个因此死亡的外来者变成邪恶方古，你改为死亡。[+1外来者]",
    otherNightReminder:
      "方古选择一名玩家使其死亡。若首次杀死外来者，原方古改为死亡，该玩家变成邪恶方古并得知新角色与阵营。",
  },
  vigormortis: {
    name: "亡骨魔",
    reminders: ["死亡", "保留能力", "中毒"],
    ability:
      "每个夜晚*，选择一名玩家：他死亡。被你杀死的爪牙保留能力，并使相邻的一名镇民中毒。[-1外来者]",
    otherNightReminder:
      "亡骨魔选择一名玩家使其死亡。若杀死爪牙，该爪牙保留能力，并使其相邻的一名镇民中毒。",
  },
  nodashii: {
    name: "诺-达鲺",
    reminders: ["死亡", "中毒"],
    ability: "每个夜晚*，选择一名玩家：他死亡。与你最近的两名镇民中毒。",
    otherNightReminder:
      "诺-达鲺选择一名玩家使其死亡；确认最近的两名镇民仍正确标记为中毒。",
  },
  vortox: {
    name: "涡流",
    reminders: ["死亡"],
    ability:
      "每个夜晚*，选择一名玩家：他死亡。镇民能力产生错误信息。每个白天若无人被处决，邪恶阵营获胜。",
    otherNightReminder:
      "涡流选择一名玩家使其死亡。确认今日曾有玩家被处决，并确保镇民信息均为错误。",
  },
  barista: {
    name: "咖啡师",
    reminders: ["清醒且健康", "能力生效两次"],
    ability:
      "每个夜晚，直至黄昏：一名玩家恢复清醒健康并获得正确信息，或他的能力生效两次。他会得知是哪一种。",
    firstNightReminder:
      "选择一名玩家，告知其受到哪一种咖啡师效果，并按该效果处理。",
    otherNightReminder:
      "选择一名玩家，告知其受到哪一种咖啡师效果，并按该效果处理。",
  },
  harlot: {
    name: "流莺",
    reminders: ["死亡"],
    ability:
      "每个夜晚*，选择一名存活玩家：若他同意，你得知他的角色，但你们可能都会死亡。",
    otherNightReminder:
      "流莺选择一名玩家。询问对方是否同意；若同意，向流莺展示其角色，然后决定两人是否死亡。",
  },
  butcher: {
    name: "屠夫",
    ability: "每个白天，在首次处决后，你可以再次发起提名。",
  },
  bonecollector: {
    name: "聚骨者",
    reminders: ["无能力", "保留能力"],
    ability: "每局游戏限一次，在夜晚选择一名死亡玩家：他重新获得能力直到黄昏。",
    otherNightReminder:
      "聚骨者可暂不使用，或选择一名死亡玩家，使其恢复能力直到黄昏。",
  },
  deviant: {
    name: "怪咖",
    ability: "如果你今天逗笑了大家，你不会因流放而死亡。",
  },
};
