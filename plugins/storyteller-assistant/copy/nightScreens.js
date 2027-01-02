import {
  resolveUiCopy,
  resolveRoleReminder,
  formatCopyTemplate,
} from "./storage";

export const snakeScreens = [
  {
    id: "snakecharmer.choose",
    label: "选择目标",
    condition: "每夜行动",
    audience: "能力持有者",
    card: "custom_1797010750240_o2hz",
  },
  {
    id: "snakecharmer.newDemon",
    label: "告知新恶魔",
    condition: "成功换角",
    audience: "原能力持有者",
    card: "you_are",
    prefix: "nightFollowUpSnakeCharmerNewDemon",
  },
  {
    id: "snakecharmer.oldDemon",
    label: "唤醒原恶魔",
    condition: "成功换角并完成告知",
    audience: "原恶魔",
    card: "custom_1796883999433_8jbl",
    prefix: "nightFollowUpSnakeCharmerOldDemon",
  },
];

export function copyKey(screen, field) {
  if (
    !["title", "guide", "hint"].includes(field) ||
    (!screen.prefix && field === "guide")
  )
    return "";
  return (
    (screen.prefix || "nightFollowUpSnakeCharmerChoose") +
    { title: "Title", guide: "Reminder", hint: "Hint" }[field]
  );
}

export function activeSnakeScreen(step, follow) {
  if (step?.roleId !== "snakecharmer") return null;
  if (!follow) return snakeScreens[0];
  return follow.kind === "snakecharmer"
    ? snakeScreens.find(
        (screen) => screen.id === "snakecharmer." + follow.stage,
      )
    : null;
}

export const statusKeys = {
  poisoned: "abnormalStatusAlert",
  drunk: "abnormalStatusAlert",
  both: "abnormalStatusAlert",
  inactive: "inactiveAbilityAlert",
  falseInfo: "vortoxAlert",
};

export function screenFields(screen, overrides, phase) {
  const config = overrides?.screens?.[screen.id];
  return { ...config?.common, ...config?.[phase] };
}

export function cardRefs(screen, fields) {
  return fields.cards ?? (screen.prefix ? [{ id: screen.card }] : []);
}

export const twinTaskDefaults = {
  introduce: [{ id: "eviltwin_reconfig_to_evil" }, { id: "eviltwin_reconfig_to_twin" }],
  notifyRoleChange: [{ id: "eviltwin_role_changed" }],
};

export function unlinkDeletedCards(overrides, deletedIds) {
  const screens = { ...overrides.screens };
  let changed = false;
  const unlink = (id, scope, refs) => {
    if (!refs?.some(card => deletedIds.has(card.id))) return;
    // An explicit empty list suppresses the default cards for this scene.
    screens[id] = {
      ...screens[id],
      [scope]: {
        ...screens[id]?.[scope],
        cards: refs.filter(card => !deletedIds.has(card.id)),
      },
    };
    changed = true;
  };
  for (const [id, config] of Object.entries(screens)) {
    for (const [scope, fields] of Object.entries(config)) {
      unlink(id, scope, fields.cards);
    }
  }
  for (const screen of snakeScreens) {
    if (!screens[screen.id]?.common?.cards) {
      unlink(screen.id, "common", cardRefs(screen, {}));
    }
  }
  for (const [stage, refs] of Object.entries(twinTaskDefaults)) {
    const id = "eviltwin." + stage;
    if (!screens[id]?.common?.cards) unlink(id, "common", refs);
  }
  return changed ? { ...overrides, screens } : overrides;
}

// Compare effective fields, including legacy role reminders.
function nightSignature(screens, overrides, phase) {
  return JSON.stringify(
    screens.map((screen) => {
      const fields = screenFields(screen, overrides, phase);
      const alerts = ["healthy", ...Object.keys(statusKeys)].map(
        (status) =>
          fields[status] ?? (screen.prefix ? "" : statusKeys[status] || ""),
      );
      return [
        screen.id,
        screenCopy(screen, overrides, phase),
        alerts,
        cardRefs(screen, fields),
      ];
    }),
  );
}

export function snakeNightTabs(
  overrides,
  {
    firstNight = snakeScreens,
    otherNight = snakeScreens,
    keepSeparate = false,
  } = {},
) {
  const tabs = (screens, scope, prefix) =>
    screens.map((screen) => ({
      screen,
      scope,
      id: screen.id + ":" + scope,
      label: prefix + screen.label,
    }));
  if (
    !keepSeparate &&
    nightSignature(firstNight, overrides, "firstNight") ===
      nightSignature(otherNight, overrides, "otherNight")
  ) {
    return tabs(firstNight, "common", "");
  }
  return [
    ...tabs(firstNight, "firstNight", "首夜·"),
    ...tabs(otherNight, "otherNight", "其他夜·"),
  ];
}

export function editSnakeField(overrides, screen, scope, field, value) {
  const next = JSON.parse(JSON.stringify(overrides));
  const config = next.screens[screen.id] || {};
  const key = copyKey(screen, field);
  if (scope === "common") {
    // Equal values can still be backed by separate saved entries.
    for (const phase of ["firstNight", "otherNight"]) {
      if (config[phase]) delete config[phase][field];
    }
    if (key) {
      next.ui[key] = value;
      return next;
    }
    if (field === "guide") {
      next.roles.snakecharmer = {
        ...next.roles.snakecharmer,
        firstNightReminder: value,
        otherNightReminder: value,
      };
      return next;
    }
  }
  config[scope] = { ...config[scope], [field]: value };
  next.screens[screen.id] = config;
  return next;
}

export function screenCards(screen, overrides, phase, library) {
  const refs = cardRefs(screen, screenFields(screen, overrides, phase));
  return refs
    .map((ref) => ({
      ...library.find((card) => card.id === ref.id),
      ...ref,
    }))
    .filter((card) => typeof card.content === "string");
}

export function liveSnakeCopy(
  step,
  follow,
  storyteller,
  players,
  roles,
  playerLabel,
) {
  const screen = activeSnakeScreen(step, follow);
  if (!screen) return null;
  const actor =
    follow?.actorIndex ?? step.sourcePlayerIndex ?? step.actorIndexes?.[0];
  const vars = { actor: actor >= 0 ? playerLabel(actor) : "" };
  if (follow) {
    const demon = follow.stage === "newDemon";
    const index = demon ? actor : follow.targetIndex;
    const roleId = demon ? follow.newDemonRoleId : follow.newCharmerRoleId;
    const alignment = demon
      ? follow.newDemonAlignment || "evil"
      : follow.newCharmerAlignment;
    vars.target = playerLabel(follow.targetIndex);
    vars.alignment = alignment === "evil" ? "邪恶" : "善良";
    vars.roleName =
      roles.get(roleId)?.name ||
      players[index]?.role?.name ||
      (demon ? "恶魔" : "舞蛇人");
  }
  return screenCopy(
    screen,
    storyteller.copyOverrides,
    storyteller.phase,
    vars,
    step,
  );
}

export function screenCopy(screen, overrides, phase, vars, step = {}) {
  const fields = screenFields(screen, overrides, phase);
  const titleKey = copyKey(screen, "title");
  const title =
    fields.title ??
    overrides?.ui?.[titleKey] ??
    ((!screen.prefix && step.roleName) || resolveUiCopy(overrides, titleKey));
  const guide =
    fields.guide ??
    (screen.prefix
      ? resolveUiCopy(overrides, screen.prefix + "Reminder")
      : resolveRoleReminder(
          overrides,
          "snakecharmer",
          phase === "common" ? "firstNight" : phase,
          step.reminder,
        ));
  const status =
    screen === snakeScreens[2]
      ? "poisoned"
      : screen === snakeScreens[1]
      ? "healthy"
      : step.healthStatus && step.healthStatus !== "healthy"
      ? step.healthStatus
      : step.abilityActive === false
      ? "inactive"
      : step.informationPolicy === "false"
      ? "falseInfo"
      : "healthy";
  const alertKey = fields[status] ?? (!screen.prefix ? statusKeys[status] : "");
  return {
    title: formatCopyTemplate(title, vars),
    guide: formatCopyTemplate(guide, vars),
    hint: formatCopyTemplate(
      fields.hint ?? resolveUiCopy(overrides, copyKey(screen, "hint")),
      vars,
    ),
    alert: alertKey ? resolveUiCopy(overrides, alertKey, vars) : "",
  };
}
