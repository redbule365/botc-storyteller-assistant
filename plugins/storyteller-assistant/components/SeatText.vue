<script>
import { parseCircledSeatSegments } from "../engine/rules/players";

export default {
  name: "SeatText",
  functional: true,
  props: {
    text: {
      type: [String, Number],
      default: "",
    },
    tag: {
      type: String,
      default: "span",
    },
  },
  render(h, { props, data }) {
    const raw =
      props.text === null || props.text === undefined ? "" : String(props.text);
    const segments = parseCircledSeatSegments(raw);
    const children = segments.map((seg) => {
      if (seg.type !== "seat") return seg.text;
      const badge = h("span", { staticClass: "sa-seat-sup" }, seg.seat);
      if (!seg.anchor) return badge;
      return h("span", { staticClass: "sa-seat-anchor" }, [badge, seg.anchor]);
    });
    const mergedData = Object.assign({}, data, {
      staticClass: data.staticClass
        ? `${data.staticClass} sa-seat-text`
        : "sa-seat-text",
    });
    return h(props.tag || "span", mergedData, children);
  },
};
</script>

<style lang="scss">
.sa-seat-text {
  display: inline;
}

.sa-seat-anchor {
  display: inline;
  white-space: nowrap;
}

.sa-seat-sup {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  font-size: 0.58em;
  font-weight: 800;
  font-style: normal;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  line-height: 1;
  min-width: 1.38em;
  height: 1.38em;
  padding: 0 0.24em;
  border-radius: 999px;
  background: linear-gradient(180deg, #f3d796 0%, #cfa454 100%);
  color: #1a130b;
  text-shadow: none;
  text-decoration: none;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.55);
  vertical-align: baseline;
  transform: translateY(-0.44em);
  margin-right: 0.16em;
  flex-shrink: 0;
  user-select: none;
}
</style>
