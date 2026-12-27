import {
  isPlayerTheMarionette,
  getPlayerRealTeam,
  isPlayerProtectedByMonk,
  isPlayerSoberAndHealthy,
  isRoleAbilityActive,
} from "./players";

export const INFORMATION_POLICY = Object.freeze({
  TRUE: "true",
  ARBITRARY: "arbitrary",
  FALSE: "false",
});

export const getInformationPolicy = ({ actor, players, roles }) => {
  if (isPlayerTheMarionette(actor, roles)) return INFORMATION_POLICY.ARBITRARY;
  const vortoxForcesFalse =
    getPlayerRealTeam(actor, roles) === "townsfolk" &&
    !isPlayerProtectedByMonk(actor, roles) &&
    isRoleAbilityActive(players, "vortox", roles);
  if (vortoxForcesFalse) return INFORMATION_POLICY.FALSE;
  if (!isPlayerSoberAndHealthy(actor, roles)) {
    return INFORMATION_POLICY.ARBITRARY;
  }
  return INFORMATION_POLICY.TRUE;
};
