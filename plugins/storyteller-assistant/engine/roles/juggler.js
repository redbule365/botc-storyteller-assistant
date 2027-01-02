export default {
  id: "juggler",
  oncePerGame: true,
  shouldWake({ night, runtime }) {
    return night === (runtime?.jugglerFirstDay || 1) + 1;
  },
};
