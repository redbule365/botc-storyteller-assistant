export default {
  id: "marionette",
  remindersGlobal: {
    0: { lifecycle: "identity", effect: "isMarionette" },
  },
  resolveNightRole({ player, roles }) {
    const perceived =
      player.role.id === "marionette" ? player.gainedRole : player.role;
    if (perceived?.id === "lunatic") return {};
    return roles.get(perceived?.id) || perceived || {};
  },
};
