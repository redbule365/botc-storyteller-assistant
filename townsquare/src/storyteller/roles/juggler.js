export default {
  id: "juggler",
  oncePerGame: true,
  shouldWake({ night }) {
    return night === 2;
  },
};
