export const AMNESIAC_GUESS_RATINGS = Object.freeze([
  { id: "cold", label: "冷（方向无关）", short: "冷" },
  { id: "warm", label: "温（略有沾边）", short: "温" },
  { id: "hot", label: "热（非常接近）", short: "热" },
  { id: "bingo", label: "宾果！（完全猜中）", short: "宾果！" },
]);

export default {
  id: "amnesiac",
  information: true,
  reminders: {
    0: { lifecycle: "continuous", effect: "amnesiacMarker" },
  },
};
