import { roleViews } from "../copy/events";

export function sharedNight(role, overrides) {
  if (
    !role.hasFirstNight ||
    !role.hasOtherNight ||
    roleViews[role.id] ||
    role.defaultFirstNightReminder !== role.defaultOtherNightReminder
  )
    return false;
  const draft = overrides.roles[role.id] || {};
  const screen = (phase) => overrides.screens?.[role.id + "." + phase]?.common || {};
  return (
    (draft.firstNightReminder ?? role.defaultFirstNightReminder) ===
      (draft.otherNightReminder ?? role.defaultOtherNightReminder) &&
    JSON.stringify(screen("firstNight").cards) ===
      JSON.stringify(screen("otherNight").cards) &&
    (screen("firstNight").hint || "") === (screen("otherNight").hint || "")
  );
}

export function moduleForCopy(item) {
  if (item.key.startsWith("nightFollowUpSnakeCharmer")) return "flow";
  if (item.key.startsWith("nightFollowUpCerenovus")) return "followUp";
  if (item.key.startsWith("setup")) return "setup";
  if (item.group === "instant") return "instant";
  if (
    item.key.startsWith("helperFlowergirl") ||
    item.key.startsWith("helperTowncrier")
  )
    return "record";
  return "hint";
}

export function editorViews(item, helpers, overrides, nightTabs) {
  const { raw, kind } = item;
  const views = [];
  const add = (id, label, keys, options = {}) => {
    if (keys.length || (options.hints && options.hints.length)) {
      views.push({ id, label, keys, ...options });
    }
  };
  const fields = (group) =>
    helpers.filter((h) => moduleForCopy(h) === group).map((h) => h.key);
  if (kind === "event") views.push(...raw.views);
  else if (kind === "ui")
    add("text", raw.label, [raw.key], {
      phase:
        raw.group === "night" || raw.group === "statusBar"
          ? "otherNight"
          : raw.group,
    });
  else if (kind === "system") {
    add("step", "夜间指引", ["roleName", "reminder"], {
      phase: "firstNight",
      cards: raw.id + ".firstNight",
      fieldMeta: {
        reminder: {
          phase: "firstNight",
          stepLabel: "夜间指引",
          cards: raw.id + ".firstNight",
          hintScreen: raw.id + ".firstNight",
        },
      },
      hints: helpers.map((h) => h.key),
    });
  } else if (roleViews[raw.id]) views.push(...roleViews[raw.id]);
  else {
    const setupKeys = fields("setup");
    const hintKeys = fields("hint");
    const recordKeys = fields("record");
    const allHintKeys = hintKeys.concat(recordKeys);
    const hintsLabel =
      !hintKeys.length && recordKeys.length ? "辅助记录" : "专属提醒";
    const hasNight = raw.hasFirstNight || raw.hasOtherNight;
    add("setup", "开局准备", setupKeys, {
      phase: "setup",
      hints: !hasNight && raw.id !== "snakecharmer" ? allHintKeys : [],
      hintsLabel,
    });
    if (raw.id === "snakecharmer") {
      views.push(...nightTabs);
      if (allHintKeys.length) add("guide", "角色提醒", allHintKeys);
    } else if (hasNight) {
      const nightKeys = [];
      const fieldMeta = {};
      if (raw.hasFirstNight) {
        nightKeys.push("firstNightReminder");
        fieldMeta.firstNightReminder = {
          phase: "firstNight",
          stepLabel: "首夜唤醒",
          cards: raw.id + ".firstNight",
          hintScreen: raw.id + ".firstNight",
        };
      }
      if (raw.hasOtherNight) {
        nightKeys.push("otherNightReminder");
        fieldMeta.otherNightReminder = {
          phase: "otherNight",
          stepLabel: "其他夜唤醒",
          cards: raw.id + ".otherNight",
          hintScreen: raw.id + ".otherNight",
        };
      }
      const firstPhase = raw.hasFirstNight ? "firstNight" : "otherNight";
      add("night", "夜间唤醒", nightKeys, {
        phase: firstPhase,
        cards: raw.id + "." + firstPhase,
        fieldMeta,
        hints: allHintKeys,
        hintsLabel,
      });
      if (raw.id === "cerenovus") {
        const followUpKeys = fields("followUp");
        add("followUp", "唤醒目标", followUpKeys, {
          phase: firstPhase,
          cards: "cerenovus.followUp",
          preset: "cerenovusFollowUp",
          titleKey: "nightFollowUpCerenovusTitle",
        });
      }
    } else if (!setupKeys.length && allHintKeys.length) {
      add("guide", hintsLabel === "辅助记录" ? "辅助记录" : "角色提醒", allHintKeys);
    }
  }
  return views.map((v) =>
    v.screen ? v : { ...v, scope: "common", screen: { id: v.id } },
  );
}
