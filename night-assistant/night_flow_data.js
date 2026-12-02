(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.NightFlowData = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  const SCRIPT = {
    id: "sects_violets_zh",
    name: "梦殒春宵",
    minPlayers: 7,
    maxPlayers: 15,
  };

  const ROLES = [
    {
      id: "clockmaker",
      name: "钟表匠",
      team: "镇民",
      firstNight: 41,
      firstAction: "唤醒钟表匠。用手势告诉他：恶魔与最近爪牙之间相隔几名玩家。",
      recordHint: "记录告知的数字，便于复盘。",
    },
    {
      id: "dreamer",
      name: "筑梦师",
      team: "镇民",
      firstNight: 42,
      otherNight: 56,
      firstAction: "唤醒筑梦师。让他指一名玩家。展示或告知该玩家可能是的两个角色，其中一个为真。",
      otherAction: "唤醒筑梦师。让他指一名玩家。展示或告知该玩家可能是的两个角色，其中一个为真。",
      recordHint: "记录被查看玩家，以及给出的真角色和假角色。",
      displayTemplate: "你看到的两个可能角色是：\n（填写两个角色）",
    },
    {
      id: "snakecharmer",
      name: "耍蛇人",
      team: "镇民",
      firstNight: 20,
      otherNight: 11,
      firstAction: "唤醒耍蛇人。让他指一名玩家。若指中恶魔，两人交换角色和阵营，并处理新的恶魔信息。",
      otherAction: "唤醒耍蛇人。让他指一名玩家。若指中恶魔，两人交换角色和阵营，并处理新的恶魔信息。",
      recordHint: "记录选择对象；若交换，立即更新魔典角色。",
    },
    {
      id: "mathematician",
      name: "数学家",
      team: "镇民",
      firstNight: 52,
      otherNight: 71,
      firstAction: "唤醒数学家。告诉他：上一夜有多少名玩家因其他角色能力而能力异常。",
      otherAction: "唤醒数学家。告诉他：上一夜有多少名玩家因其他角色能力而能力异常。",
      recordHint: "记录告知的数字。",
      displayTemplate: "数字是：\n（填写数字）",
    },
    {
      id: "flowergirl",
      name: "花艺师",
      team: "镇民",
      otherNight: 57,
      otherAction: "唤醒花艺师。告诉她：今天白天恶魔是否投过票。",
      recordHint: "记录告知的是或否。",
      displayTemplate: "答案是：\n是 / 否",
    },
    {
      id: "town_crier",
      name: "城镇公告员",
      team: "镇民",
      otherNight: 58,
      otherAction: "唤醒城镇公告员。告诉他：今天白天爪牙是否提名过。",
      recordHint: "记录告知的是或否。",
      displayTemplate: "答案是：\n是 / 否",
    },
    {
      id: "oracle",
      name: "神谕者",
      team: "镇民",
      otherNight: 59,
      otherAction: "唤醒神谕者。告诉她：死亡玩家中有多少名邪恶玩家。",
      recordHint: "记录告知的数字。",
      displayTemplate: "死亡玩家中的邪恶数量是：\n（填写数字）",
    },
    {
      id: "seamstress",
      name: "女裁缝",
      team: "镇民",
      firstNight: 43,
      otherNight: 60,
      firstAction: "唤醒女裁缝。若她使用能力，让她选择两名其他玩家，并告知两人是否同阵营。",
      otherAction: "若女裁缝使用能力，唤醒她。让她选择两名玩家，并告知两人是否同阵营。",
      recordHint: "记录两名目标和告知结果。",
      displayTemplate: "他们是否同阵营：\n是 / 否",
    },
    {
      id: "philosopher",
      name: "哲学家",
      team: "镇民",
      firstNight: 2,
      otherNight: 2,
      firstAction: "唤醒哲学家。若他使用能力，让他选择一个善良角色能力；更新魔典，并标记原能力持有者醉酒。",
      otherAction: "若哲学家尚未使用能力，唤醒他。让他选择一个善良角色能力；更新魔典，并标记原能力持有者醉酒。",
      recordHint: "记录选择的角色能力和被影响玩家。",
    },
    {
      id: "artist",
      name: "艺术家",
      team: "镇民",
      otherNight: 90,
      otherAction: "若艺术家使用能力，唤醒他。让他提出一个是非问题，并如实回答。",
      recordHint: "记录问题和回答。",
      displayTemplate: "答案是：\n是 / 否",
    },
    {
      id: "juggler",
      name: "杂耍艺人",
      team: "镇民",
      otherNight: 61,
      otherAction: "若杂耍艺人今天白天猜测过，唤醒他。告诉他猜中的数量。",
      recordHint: "记录告知的数量。",
      displayTemplate: "猜中的数量是：\n（填写数字）",
    },
    {
      id: "sage",
      name: "贤者",
      team: "镇民",
      otherNight: 42,
      otherAction: "若贤者今晚被恶魔杀死，唤醒他。展示两名玩家，其中一名是杀死他的恶魔。",
      recordHint: "记录展示的两名玩家。",
      displayTemplate: "其中一名是杀死你的恶魔：\n（填写两名玩家）",
    },
    {
      id: "savant",
      name: "博学者",
      team: "镇民",
      firstAction: "博学者白天行动。夜晚无需唤醒。",
      recordHint: "白天给出一真一假的两条信息。",
    },
    {
      id: "mutant",
      name: "畸形秀演员",
      team: "外来者",
      firstAction: "畸形秀演员夜晚无需唤醒。白天若公开承认外来者身份，可被处决。",
      recordHint: "夜晚无需记录。",
    },
    {
      id: "sweetheart",
      name: "心上人",
      team: "外来者",
      otherNight: 41,
      otherAction: "若心上人死亡，选择一名玩家使其醉酒。更新魔典状态。",
      recordHint: "记录被醉酒的玩家。",
    },
    {
      id: "barber",
      name: "理发师",
      team: "外来者",
      otherNight: 40,
      otherAction: "若理发师死亡，唤醒恶魔。恶魔可选择两名玩家交换角色。更新魔典。",
      recordHint: "记录是否交换，以及交换的两名玩家。",
    },
    {
      id: "klutz",
      name: "莽夫",
      team: "外来者",
      firstAction: "莽夫夜晚无需唤醒。死亡后必须公开选择一名存活玩家。",
      recordHint: "夜晚无需记录。",
    },
    {
      id: "eviltwin",
      name: "邪恶孪生",
      team: "爪牙",
      firstNight: 23,
      firstAction: "唤醒邪恶孪生及其善良孪生。让双方互相确认，并展示彼此角色。",
      recordHint: "记录善良孪生是谁，以及双方展示的角色。",
    },
    {
      id: "witch",
      name: "女巫",
      team: "爪牙",
      firstNight: 24,
      otherNight: 14,
      firstAction: "唤醒女巫。让她选择一名玩家。该玩家若明天提名会死亡。",
      otherAction: "唤醒女巫。让她选择一名玩家。该玩家若明天提名会死亡。",
      recordHint: "记录被诅咒的玩家。",
    },
    {
      id: "cerenovus",
      name: "洗脑师",
      team: "爪牙",
      firstNight: 25,
      otherNight: 15,
      firstAction: "唤醒洗脑师。让他选择一名玩家和一个善良角色。必要时向该玩家展示被洗脑内容。",
      otherAction: "唤醒洗脑师。让他选择一名玩家和一个善良角色。必要时向该玩家展示被洗脑内容。",
      recordHint: "记录被洗脑玩家和被指定的善良角色。",
      displayTemplate: "你被洗脑为：\n（填写善良角色）",
    },
    {
      id: "pithag",
      name: "坑洞女巫",
      team: "爪牙",
      otherNight: 16,
      otherAction: "唤醒坑洞女巫。让她选择一名玩家和一个角色。更新魔典；若创造恶魔，按规则处理死亡。",
      recordHint: "记录目标玩家和新角色。",
    },
    {
      id: "fanggu",
      name: "方古",
      team: "恶魔",
      otherNight: 29,
      otherAction: "唤醒方古。让他选择一名玩家死亡。若首次杀死外来者，恶魔转移给该外来者。",
      recordHint: "记录死亡目标；若跳转，立即更新魔典。",
    },
    {
      id: "vigormortis",
      name: "亡骨魔",
      team: "恶魔",
      otherNight: 32,
      otherAction: "唤醒亡骨魔。让他选择一名玩家死亡。若杀死爪牙，处理该爪牙保留能力和邻近镇民中毒。",
      recordHint: "记录死亡目标和中毒影响。",
    },
    {
      id: "nodashii",
      name: "诺-达鲺",
      team: "恶魔",
      otherNight: 30,
      otherAction: "唤醒诺-达鲺。让他选择一名玩家死亡。确认两侧镇民中毒状态仍正确。",
      recordHint: "记录死亡目标。",
    },
    {
      id: "vortox",
      name: "涡流",
      team: "恶魔",
      otherNight: 31,
      otherAction: "唤醒涡流。让他选择一名玩家死亡。提醒自己所有镇民能力获得的信息均为错误。",
      recordHint: "记录死亡目标。",
    },
  ];

  const SETUP_STEPS = [
    {
      roleId: "minion_info",
      roleName: "爪牙信息",
      team: "系统",
      order: 10,
      target: "所有爪牙",
      action: "唤醒所有爪牙。让他们互相确认，并展示恶魔是谁。",
      recordHint: "确认爪牙已互认，恶魔已被指认。",
    },
    {
      roleId: "demon_info",
      roleName: "恶魔信息",
      team: "系统",
      order: 20,
      target: "恶魔",
      action: "唤醒恶魔。展示爪牙，并按人数展示不在场角色。",
      recordHint: "记录已展示的爪牙和不在场角色。",
      displayTemplate: "你的爪牙是：\n（填写玩家）\n\n不在场角色是：\n（填写角色）",
    },
  ];

  const TEAM_ORDER = ["镇民", "外来者", "爪牙", "恶魔"];
  const ROLE_BY_ID = Object.fromEntries(ROLES.map(role => [role.id, role]));
  const LEGACY_ROLE_IDS = {
    snake_charmer: "snakecharmer",
    evil_twin: "eviltwin",
    pit_hag: "pithag",
    fang_gu: "fanggu",
    no_dashii: "nodashii",
  };

  function getRoleById(id) {
    return ROLE_BY_ID[id] || ROLE_BY_ID[LEGACY_ROLE_IDS[id]] || null;
  }

  function rolesByTeam() {
    return TEAM_ORDER.map(team => ({
      team,
      roles: ROLES.filter(role => role.team === team),
    }));
  }

  function createDefaultPlayers(count) {
    const numericCount = Number(count);
    if (!Number.isInteger(numericCount) || numericCount < SCRIPT.minPlayers || numericCount > SCRIPT.maxPlayers) {
      throw new Error("梦殒春宵 v1 仅支持 7-15 名玩家");
    }

    return Array.from({ length: numericCount }, (_, index) => ({
      id: "player_" + (index + 1),
      seat: index + 1,
      name: "玩家 " + (index + 1),
      roleId: "",
      status: "alive",
      note: "",
    }));
  }

  function assignedRoles(players) {
    return players
      .map(player => {
        const role = getRoleById(player.roleId);
        return { player: { ...player, roleId: role ? role.id : player.roleId }, role };
      })
      .filter(item => item.role);
  }

  function hasTeam(players, team) {
    return assignedRoles(players).some(item => item.role.team === team);
  }

  function roleTarget(player) {
    return player.name ? player.name + "（座位 " + player.seat + "）" : "座位 " + player.seat;
  }

  function makeRoleStep(item, phase) {
    const order = phase === "first" ? item.role.firstNight : item.role.otherNight;
    const action = phase === "first" ? item.role.firstAction : (item.role.otherAction || item.role.firstAction);

    return {
      id: phase + "_" + item.role.id,
      roleId: item.role.id,
      roleName: item.role.name,
      team: item.role.team,
      order,
      target: roleTarget(item.player),
      action,
      recordHint: item.role.recordHint || "记录关键结果。",
      displayTemplate: item.role.displayTemplate || "",
    };
  }

  function generateNightSteps(players, phase) {
    const nightPhase = phase === "other" ? "other" : "first";
    const assignments = assignedRoles(players);
    const steps = [];

    if (nightPhase === "first") {
      if (hasTeam(players, "爪牙")) {
        steps.push({ ...SETUP_STEPS[0], id: "first_minion_info" });
      }
      if (hasTeam(players, "恶魔")) {
        steps.push({ ...SETUP_STEPS[1], id: "first_demon_info" });
      }
    }

    assignments.forEach(item => {
      const order = nightPhase === "first" ? item.role.firstNight : item.role.otherNight;
      if (typeof order !== "number") return;
      steps.push(makeRoleStep(item, nightPhase));
    });

    return steps.sort((a, b) => a.order - b.order || a.roleName.localeCompare(b.roleName, "zh-CN"));
  }

  return {
    SCRIPT,
    ROLES,
    TEAM_ORDER,
    SETUP_STEPS,
    createDefaultPlayers,
    generateNightSteps,
    getRoleById,
    rolesByTeam,
  };
});
