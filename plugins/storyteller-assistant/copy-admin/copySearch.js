// Match visible card text while retaining offsets into the editable markup.
export function matchText(value, keyword, colored = false) {
  if (!value || !keyword) return null;
  const source = value.replace(/\r\n?/g, "\n");
  const tags = /<\/?span\b[^>]*>/gi;
  const text = colored ? source.replace(tags, "") : source;
  const index = text.toLowerCase().indexOf(keyword.toLowerCase());
  if (index < 0) return null;
  const end = index + keyword.length;
  let startOffset = index;
  let endOffset = end;
  if (colored) {
    for (const tag of source.matchAll(tags)) {
      if (tag.index <= startOffset) {
        startOffset += tag[0].length;
        endOffset += tag[0].length;
      } else {
        // Replacing a selection must never remove half of a color span.
        endOffset = Math.min(endOffset, tag.index);
        break;
      }
    }
  }
  return {
    before: (index > 12 ? "…" : "") + text.slice(Math.max(0, index - 12), index),
    match: text.slice(index, end),
    after: text.slice(end, end + 22) + (text.length > end + 22 ? "…" : ""),
    startOffset,
    endOffset,
  };
}

export function focusMatch(input, hit) {
  if (!input) return;
  const details = input.closest("details");
  if (details) details.open = true;
  input.focus({ preventScroll: true });
  input.scrollIntoView({ block: "center" });
  if (hit.inField) input.setSelectionRange(hit.startOffset, hit.endOffset);
}

export function searchCopy(items, cards, keyword, overrides, helpersFor, uiValue) {
  const names = [];
  const fields = [];
  const screens = overrides?.screens || {};
  const removed = new Set(Array.isArray(overrides?.removed) ? overrides.removed : []);
  for (const item of items) {
    const { kind, raw, uid, title } = item;
    const add = (id, label, value, meta = [], extra = {}) => {
      const body = matchText(value, keyword);
      const hit = body || meta.map(text => matchText(text, keyword)).find(Boolean);
      if (hit) fields.push({ uid, title, id, label, ...extra, ...hit, inField: !!body });
    };
    const addScreenHint = (screenId, label, extra = {}) => {
      const hint = screens[screenId]?.common?.hint;
      if (hint) {
        add("editor-screen-hint-" + screenId, label, hint, [], {
          hintScreen: screenId,
          ...extra,
        });
      }
    };
    if (kind === "role") {
      const name = [title, item.englishName, item.codeId]
        .map(text => matchText(text, keyword)).find(Boolean);
      if (name) names.push({ uid, title, label: item.subtitle, ...name, id: "" });
      const draft = overrides.roles?.[raw.id] || {};
      if (!removed.has(`role:${raw.id}.ability`)) {
        add("editor-role-ability", "角色能力", draft.ability ?? raw.defaultAbility);
      }
      if (raw.hasFirstNight && !removed.has(`role:${raw.id}.firstNightReminder`)) {
        add("editor-fn-reminder", "首夜指引",
          draft.firstNightReminder ?? raw.defaultFirstNightReminder, [], { phase: "firstNight" });
        addScreenHint(raw.id + ".firstNight", "首夜专属提醒", {
          phase: "firstNight",
          focusKey: "firstNightReminder",
        });
      }
      if (raw.hasOtherNight && !removed.has(`role:${raw.id}.otherNightReminder`)) {
        add("editor-on-reminder", "他夜指引",
          draft.otherNightReminder ?? raw.defaultOtherNightReminder, [], { phase: "otherNight" });
        addScreenHint(raw.id + ".otherNight", "他夜专属提醒", {
          phase: "otherNight",
          focusKey: "otherNightReminder",
        });
      }
    } else if (kind === "event") {
      const name = [title, item.subtitle, item.codeId].map(text => matchText(text, keyword)).find(Boolean);
      if (name) names.push({ uid, title, label: item.subtitle, ...name, id: "" });
    } else if (kind === "system") {
      const draft = overrides.system?.[raw.id] || {};
      if (!removed.has(`system:${raw.id}.roleName`)) {
        add("editor-system-name", "步骤名称", draft.roleName ?? raw.defaultRoleName, [item.codeId]);
      }
      if (!removed.has(`system:${raw.id}.reminder`)) {
        add("editor-system-reminder", "夜间指引", draft.reminder ?? raw.defaultReminder);
        addScreenHint(raw.id + ".firstNight", "夜间专属提醒", { focusKey: "reminder" });
      }
    } else if (!removed.has(`ui:${raw.key}`)) {
      add("editor-ui-text", item.subtitle, uiValue(raw.key), [title, item.codeId, raw.description]);
      addScreenHint("field." + raw.key, "专属提醒", { focusKey: raw.key });
    }
    for (const helper of helpersFor(item)) {
      if (removed.has(`ui:${helper.key}`)) continue;
      add("editor-helper-" + helper.key, helper.label, uiValue(helper.key),
        [helper.label, helper.key, helper.description], { helper });
      addScreenHint("field." + helper.key, helper.label + "·专属提醒", {
        helper,
        focusKey: helper.key,
      });
    }
  }
  for (const card of cards) {
    for (const id of ["title", "content"]) {
      const hit = matchText(card[id], keyword, id === "content");
      if (hit) fields.push({ uid: "cue:" + card.id, cardId: card.id,
        title: card.title, label: id === "title" ? "亮牌名称" : "亮牌正文",
        id, ...hit, inField: true });
    }
  }
  return names.concat(fields);
}
