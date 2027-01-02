// Each field has one editing location. Multiple roles can link to the same event.
const view = (id, label, keys, options = {}) => ({ id, label, keys, ...options });
const event = (id, label, roles, views, serial = false) => ({
  id,
  label,
  roles,
  views,
  serial,
  keys: views.flatMap((v) => v.keys),
});
const simple = (id, label, fields, health = false) => {
  const prefix = "instant" + id[0].toUpperCase() + id.slice(1);
  const states = health ? ["Poisoned", "Drunk", "Both"].map((s) => prefix + s) : [];
  return event(id, label, [id], [view("panel", label, [...fields, ...states])]);
};

export const roleViews = {
  eviltwin: [
    {
      id: "pair",
      legacy: ["evilTwinCardDesc", "evilTwinSelectingPrompt", "evilTwinNoCandidates"],
      phase: "setup",
      label: "指定双子",
      keys: [
        "setupEvilTwinHint",
        "setupEvilTwinPickPrompt",
        "setupEvilTwinNoAlignment",
        "evilTwinCardDesc",
        "evilTwinSelectingPrompt",
        "evilTwinNoCandidates",
      ],
    },
    {
      id: "first",
      label: "首夜互认",
      preset: "twins",
      sampleRole: "monk",
      cards: "eviltwin.first",
      phase: "firstNight",
      keys: ["firstNightReminder"],
    },
    { id: "end", label: "胜负预警", keys: ["potentialEndDemonDeadTwin"] },
  ],
};

const deathPreview = {
  phase: "otherNight",
  titleKey: "arbitraryDeathsTitle",
  conditions: {
    arbitraryDeathsRecDemonChanged: "原恶魔换型",
    arbitraryDeathsRecEvilDemon: "新邪恶恶魔",
    arbitraryDeathsRecGoodDemon: "新善良恶魔",
  },
};

export const events = [
  event(
    "arbitraryDeath",
    "生死无常",
    ["pithag"],
    [
      view(
        "banner",
        "提醒横幅",
        [deathPreview.titleKey, ...Object.keys(deathPreview.conditions)],
        deathPreview,
      ),
      view("deaths", "死亡裁定面板", ["arbitraryDeathsPanelPrompt"], deathPreview),
    ],
  ),
  event(
    "madness",
    "疯狂处决",
    ["cerenovus", "mutant"],
    [
      view("panel", "疯狂处决", [
        "instantMadnessPrompt",
        "instantCerenovusAbsentWarning",
        "instantCerenovusDeadWarning",
        "instantMutantDetail",
      ]),
    ],
  ),
  event(
    "twinRepair",
    "重新配对",
    ["eviltwin"],
    [
      {
        id: "reselect",
        label: "重选双子",
        keys: [
          "instantEvilTwinConflictReason",
          "instantEvilTwinRecoveredReason",
          "instantEvilTwinEnteredReason",
          "instantEvilTwinPickPrompt",
          "instantEvilTwinNoCandidates",
        ],
      },
      {
        id: "introduce",
        label: "重新互认",
        preset: "twins",
        sampleRole: "monk",
        cards: "eviltwin.introduce",
        keys: ["instantEvilTwinIntroNight", "instantEvilTwinIntroDay"],
      },
    ],
    true,
  ),
  event(
    "twinChange",
    "换角通知",
    ["eviltwin"],
    [
      {
        id: "notifyRoleChange",
        label: "换角通知",
        preset: "twins",
        cards: "eviltwin.notifyRoleChange",
        sampleRole: "undertaker",
        keys: ["instantEvilTwinRoleChangeNight", "instantEvilTwinRoleChangeDay"],
      },
    ],
  ),
  event(
    "redHerring",
    "重选干扰项",
    ["fortuneteller"],
    [
      view("pick", "重选干扰项", [
        "instantRedHerringTurnedEvilReason",
        "instantRedHerringPickPrompt",
        "instantRedHerringNoCandidates",
      ]),
    ],
  ),
  simple("sweetheart", "心上人死亡", [
    "instantSweetheartTitle",
    "instantSweetheartHealthWarning",
    "instantSweetheartPickPrompt",
  ]),
  simple("klutz", "呆瓜死亡", ["instantKlutzPrompt"], true),
  simple("alsaahir", "戏法师猜测", ["instantGuessDemon", "instantGuessMinion"]),
  simple("juggler", "杂耍艺人猜测", ["instantJugglerLabel"]),
  simple("savant", "博学者信息", ["instantSavantLabel"]),
  simple("artist", "艺术家提问", ["instantArtistPrompt"], true),
  simple("amnesiac", "失忆者猜测", ["instantAmnesiacPrompt"], true),
  simple("damsel", "落难少女猜测", ["instantAlsaahirSubMeta", "instantDamselPrompt"]),
  simple("slayer", "猎手开枪", ["instantSlayerPickPrompt"]),
  simple("psychopath", "精神病患者击杀", ["instantPsychopathSubMeta", "instantPsychopathPrompt"]),
  simple("bianlianshi", "变脸师换角", ["instantBianlianshiSubMeta"]),
  simple("tinker", "修补匠死亡", ["instantTinkerPrompt"], true),
  simple("moonchild", "月之子选择", ["instantMoonchildPrompt"], true),
  simple("fisherman", "渔夫建议", ["instantFishermanPrompt", "instantFishermanUsedPrompt"], true),
  simple("gossip", "造谣者声明", ["instantGossipPrompt"], true),
  simple("goblin", "哥布林宣称", ["instantGoblinPrompt"], true),
  simple("mezepheles", "灵言师秘密词", ["instantMezephelesPrompt"], true),
  event(
    "boomdandy",
    "炸弹人处决",
    ["boomdandy"],
    [
      view("keep", "保留三人", ["instantBoomdandyKeepPrompt"]),
      view("kill", "倒数指认", ["instantBoomdandyKillPrompt"]),
    ],
    true,
  ),
  simple("pixie", "小精灵获得能力", ["instantPixiePrompt"]),
];

export const eventOwners = Object.fromEntries(
  events.flatMap((event) => event.keys.map((key) => [key, { kind: "event", id: event.id }])),
);
export const eventCards = events.flatMap((e) => e.views.map((v) => v.cards).filter(Boolean));
