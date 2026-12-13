import {
  formatPlayerLabel,
  isPlayerAbilityActive,
  isPlayerProtectedByMonk,
} from "../rules";

export const isImpSelfTarget = (step, targetIndex) => {
  if (!step || targetIndex === undefined || targetIndex < 0) return false;
  const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
  return sourceIndex === targetIndex;
};

export const getImpStarpassCandidates = (
  players = [],
  impIndex = -1,
  roles = null,
) => {
  const candidates = [];
  players.forEach((player, index) => {
    if (index === impIndex || player.isDead) return;
    if (player.role?.team !== "minion") return;
    const isActiveScarletWoman =
      player.role?.id === "scarletwoman" &&
      isPlayerAbilityActive(player, roles);
    candidates.push({
      playerIndex: index,
      isActiveScarletWoman,
    });
  });
  candidates.sort(
    (a, b) => Number(b.isActiveScarletWoman) - Number(a.isActiveScarletWoman),
  );
  return candidates.map((item) => item.playerIndex);
};

export const getImpTargetProtectionReason = (player, roles) => {
  if (!player) return "";
  if (isPlayerProtectedByMonk(player, roles)) return "monk";
  if (player.role?.id === "soldier" && isPlayerAbilityActive(player, roles)) {
    return "soldier";
  }
  return "";
};

export const isImpTargetActiveMayor = (player, roles) =>
  Boolean(player?.role?.id === "mayor" && isPlayerAbilityActive(player, roles));

export const getImpMayorBounceCandidates = (players = [], mayorIndex = -1) =>
  players
    .map((player, index) => ({ player, index }))
    .filter(({ player, index }) => index !== mayorIndex && !player.isDead)
    .map(({ index }) => index);

export default {
  id: "imp",
  action: {
    players: 1,
    selectionMode: "imp",
    reminderIndex: 0,
    reminderTargets: "first",
  },
  reminders: {
    0: { lifecycle: "event", effect: "killedByDemon" },
  },
  onUse({
    players,
    roles,
    step,
    night,
    selectedPlayerIndexes = [],
    impDecision = "",
    impSecondaryIndex = -1,
  }) {
    const sourceIndex = step.sourcePlayerIndex ?? step.actorIndexes?.[0];
    const targetIndex = selectedPlayerIndexes[0];
    const source = players[sourceIndex];
    const target = players[targetIndex];
    const impRole = roles.get("imp");
    const deadReminderName = impRole?.reminders?.[0] || "死亡";
    if (!source || !target) return {};

    // 1. Imp self-kill (Starpass)
    if (targetIndex === sourceIndex) {
      const candidates = getImpStarpassCandidates(players, sourceIndex, roles);
      const heirIndex =
        candidates.includes(impSecondaryIndex) && impSecondaryIndex >= 0
          ? impSecondaryIndex
          : candidates[0] ?? -1;
      const heir = heirIndex >= 0 ? players[heirIndex] : null;
      const roleChanges = [];
      const reminders = [
        {
          playerIndex: sourceIndex,
          reminder: {
            role: "imp",
            imageAlt: "imp",
            name: deadReminderName,
            lifecycle: "event",
            effect: "killedByDemon",
            storytellerNight: night,
            storytellerKey: `imp-dead-${source.storytellerId || sourceIndex}`,
          },
        },
      ];
      if (heir && impRole) {
        roleChanges.push({
          playerIndex: heirIndex,
          role: impRole,
          preserveAlignment: true,
        });
      }
      return {
        suppressDemonKill: true,
        suppressGenericReminder: true,
        deaths: [sourceIndex],
        roleChanges,
        reminders,
        eventText: heir
          ? `小恶魔${formatPlayerLabel(
              source,
              sourceIndex,
            )}自杀传位，${formatPlayerLabel(heir, heirIndex)}成为新的小恶魔`
          : `小恶魔${formatPlayerLabel(
              source,
              sourceIndex,
            )}自杀（场上无存活爪牙可传位）`,
      };
    }

    // 2. Monk protection or Soldier immunity
    const protection = getImpTargetProtectionReason(target, roles);
    if (protection === "monk") {
      return {
        suppressDemonKill: true,
        suppressGenericReminder: true,
        eventText: `小恶魔选择${formatPlayerLabel(
          target,
          targetIndex,
        )}，但因僧侣保护免疫死亡`,
      };
    }
    if (protection === "soldier") {
      return {
        suppressDemonKill: true,
        suppressGenericReminder: true,
        eventText: `小恶魔选择${formatPlayerLabel(
          target,
          targetIndex,
        )}，但因士兵能力免疫恶魔杀害`,
      };
    }

    // 3. Mayor bounce / no-death / kill-mayor resolution
    if (isImpTargetActiveMayor(target, roles)) {
      const mode = impDecision || "bounce";
      if (mode === "noDeath") {
        return {
          suppressDemonKill: true,
          suppressGenericReminder: true,
          eventText: `小恶魔选择镇长${formatPlayerLabel(
            target,
            targetIndex,
          )}，说书人裁定本夜无人死亡`,
        };
      }
      if (mode === "bounce") {
        const bounceTarget =
          impSecondaryIndex >= 0 ? players[impSecondaryIndex] : null;
        if (bounceTarget) {
          const bounceProtection = getImpTargetProtectionReason(
            bounceTarget,
            roles,
          );
          if (bounceProtection === "monk" || bounceProtection === "soldier") {
            return {
              suppressDemonKill: true,
              suppressGenericReminder: true,
              eventText: `小恶魔选择镇长${formatPlayerLabel(
                target,
                targetIndex,
              )}，弹刀至${formatPlayerLabel(
                bounceTarget,
                impSecondaryIndex,
              )}，但目标免疫恶魔杀害`,
            };
          }
          return {
            suppressDemonKill: true,
            suppressGenericReminder: true,
            deaths: [impSecondaryIndex],
            reminders: [
              {
                playerIndex: impSecondaryIndex,
                reminder: {
                  role: "imp",
                  imageAlt: "imp",
                  name: deadReminderName,
                  lifecycle: "event",
                  effect: "killedByDemon",
                  storytellerNight: night,
                  storytellerKey: `imp-bounce-${
                    bounceTarget.storytellerId || impSecondaryIndex
                  }`,
                },
              },
            ],
            eventText: `小恶魔选择镇长${formatPlayerLabel(
              target,
              targetIndex,
            )}，触发弹刀，${formatPlayerLabel(
              bounceTarget,
              impSecondaryIndex,
            )}代替死亡`,
          };
        }
      }
      // mode === "killMayor" falls through to normal demon kill
    }

    return {};
  },
};
