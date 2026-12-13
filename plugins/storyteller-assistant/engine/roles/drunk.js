export default {
  id: "drunk",
  remindersGlobal: {
    0: {
      lifecycle: "identity",
      effect: "drunk",
    },
  },
  resolveNightRole({ baseRole, player, roles }) {
    if (player?.gainedRole?.id) {
      return roles.get(player.gainedRole.id) || player.gainedRole;
    }
    return baseRole;
  },
};
