import { buildEvilTwinTaskPresetCards, buildStepPresetCards } from "../cue/stepPresets";
import { getRoleBehavior } from "../engine/roles";

// Use the same resolver as CueDockOverlay. Only the sample table is synthetic.
function night({ actor: roleId, view, activePhase }, context) {
  const { roles } = context;
  const phase = activePhase || view.phase;
  return buildStepPresetCards({
    ...context,
    phase,
    night: phase === "otherNight" ? 2 : 1,
    selection: {},
    players: (roles.has(roleId) ? [roleId] : ["imp", "poisoner", "chef"]).map((id) => ({
      role: roles.get(id),
    })),
    step: {
      id: phase + "." + roleId,
      roleId,
      action: getRoleBehavior(roleId).action,
      actorIndexes: [0],
      sourcePlayerIndex: 0,
    },
  });
}

function twins({ actor, role, view }, context) {
  const { roles } = context;
  const players = [
    { role: { ...roles.get(actor), reminders: ["Twin"] } },
    { role: roles.get("imp") },
    { role: roles.get("chef") },
    { role, reminders: [{ role: actor, name: "Twin" }] },
  ];
  return view.phase === "firstNight"
    ? buildStepPresetCards({
        ...context,
        players,
        phase: view.phase,
        selection: {},
        step: { roleId: actor, actorIndexes: [0], sourcePlayerIndex: 0 },
      })
    : buildEvilTwinTaskPresetCards({
        ...context,
        players,
        task: { stage: view.id, sourcePlayerIndex: 0, twinPlayerIndex: 3 },
      });
}

function cerenovusFollowUp({ actor: roleId, view, activePhase }, context) {
  const { roles } = context;
  const phase = activePhase || view.phase || "firstNight";
  return buildStepPresetCards({
    ...context,
    phase,
    night: phase === "otherNight" ? 2 : 1,
    selection: {
      playerIndexes: [1],
      characterId: "clockmaker",
      followUpNotify: {
        kind: "cerenovus",
        actorIndex: 0,
        targetIndex: 1,
        characterId: "clockmaker",
      },
    },
    players: [
      { role: roles.get("cerenovus") },
      { role: roles.get("sweetheart") },
    ],
    step: {
      id: phase + "." + roleId,
      roleId,
      action: getRoleBehavior(roleId).action,
      actorIndexes: [0],
      sourcePlayerIndex: 0,
    },
  });
}

const presets = { night, twins, cerenovusFollowUp };
export function previewCards(editor, context) {
  return presets[editor.view.preset || "night"](editor, context).filter(
    (card) => card.sourceCardId,
  );
}
