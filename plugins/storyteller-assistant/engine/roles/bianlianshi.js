export const isBianlianshiChoice = (role, edition) =>
  (role?.team === "townsfolk" || role?.team === "outsider") &&
  role.id !== "bianlianshi" &&
  edition?.roles?.includes(role.id);

export default {
  id: "bianlianshi",
  resolveNightRole({ baseRole, player, roles, runtime, night }) {
    // The public choice resolves once, even after the borrowed ability expires.
    if (
      night &&
      runtime?.bianlianshiMoonchildNight === night &&
      !runtime.deathHandled
    )
      return roles.get("moonchild") || baseRole;
    const gained = player?.gainedRole;
    return gained?.id ? roles.get(gained.id) || gained : baseRole;
  },
};
