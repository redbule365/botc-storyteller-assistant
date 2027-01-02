<template>
  <button
    v-show="playing"
    class="arbitrary-death-animation"
    type="button"
    aria-label="跳过生死无常动效"
    @click.stop="stop"
    @pointerdown.stop
    @mousedown.stop
    @touchstart.stop
  >
    <canvas ref="canvas"></canvas>
  </button>
</template>
<script>
import clouds from "@/assets/clouds.png";
const duration = 3200;
const { sin, PI: pi } = Math;
function drawFrame(c, cloud, t) {
  const { width, height } = c.canvas;
  const scale = Math.min(width / 736, height / 880);
  const v = Math.min(1, t * 2.5, (duration / 1000 - t) / 0.6);
  c.clearRect(0, 0, width, height);
  c.save();
  c.translate(width / 2, height / 2);
  c.textAlign = "center";
  c.textBaseline = "middle";
  const clamp = (x) => Math.max(0, Math.min(x, 1)),
    ease = (x) => 1 - (1 - clamp(x)) ** 3;
  function group(x, y, a, f) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    f();
    c.restore();
  }
  function path(d, color, width = 0) {
    let p = new Path2D(d);
    if (width) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(p);
    } else {
      c.fillStyle = color;
      c.fill(p);
    }
  }
  function ring(r, color, w = 1) {
    c.beginPath();
    c.arc(0, 0, r, 0, pi * 2);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function glow(x, y, r, color) {
    let g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function metal(y, h) {
    let g = c.createLinearGradient(0, y, 0, y + h);
    ["#82532b", "#fff3bd", "#c6863e", "#ffe6a0", "#925728"].forEach((v, i) =>
      g.addColorStop(i / 4, v),
    );
    return g;
  }
  function clock(t, g) {
    ring(302, g, 3);
    ring(295, g);
    ring(251, g, 2);
    ring(242, g);
    for (let i = 0; i < 60; i++)
      group(0, 0, (i * pi) / 30, () => {
        path("M0 -291V" + (i % 5 ? -280 : -253), g, i % 5 ? 1 : 3);
        if (!(i % 5)) {
          c.fillStyle = g;
          c.font = "29px Georgia";
          c.fillText(
            "XII I II III IV V VI VII VIII IX X XI".split(" ")[i / 5],
            0,
            -218,
          );
          path("M0 -195L5 -179L0 -165L-5 -179Z", g);
        }
      });
    let turn = ease((t - 0.28) / 0.85);
    for (let i of [1, 2])
      group(0, 0, (i == 1 ? 1 : -1) - turn * 2 * pi * i, () => {
        c.scale(1, i == 1 ? 0.72 : 1);
        path(
          "M0 -251L14 -190L4 -205L4 41L11 58L0 84L-11 58L-4 41L-4 -205L-14 -190Z",
          g,
        );
      });
    ring(14, g, 8);
    if (t > 1.1) {
      c.shadowColor = "#ff2512";
      c.shadowBlur = 16;
      c.globalAlpha *= clamp((t - 1.1) * 5);
      for (let a of [0.4, 2.3, 4.18])
        group(0, 0, a, () => {
          path(
            "M0 0L24 -80L11 -115L42 -182L31 -191L70 -312L39 -193L49 -181L17 -114L30 -80Z",
            "#ff6943",
          );
          path("M42 -181L98 -218L118 -270L101 -215Z", "#f34");
        });
    }
  }
  c.globalAlpha = v;
  c.fillStyle = "#080308fa";
  c.fillRect(-width / 2, -height / 2, width, height);
  c.scale(scale, scale);
  glow(0, 0, 620, "#731521");
  c.save();
  c.globalCompositeOperation = "screen";
  c.globalAlpha *= 0.14;
  if (cloud.complete && cloud.naturalWidth)
    for (let s of [-1, 1])
      group(s * (610 - 275 * ease(t / 2)), 65, s * t * 0.18, () =>
        c.drawImage(cloud, -550, -520, 1100, 1040),
      );
  c.restore();
  c.globalAlpha *= ease((t - 0.14) / 0.45);
  group(0, 0, 0, () => {
    let z = 0.8 + 0.2 * ease(t / 0.68);
    c.scale(z, z);
    clock(t, metal(-300, 600));
  });
  for (let i = 0; i < 230; i++) {
    let x = sin(i * 591) * 680 + sin(i + t) * 29,
      y = 420 - ((i * 113 + t * (55 + (i % 89))) % 880);
    c.fillStyle = i % 3 ? "#e34b25" : "#ffdb8a";
    c.fillRect(x, y, 1 + (i % 2), 1 + (i % 4));
  }
  if (t > 1.28) {
    c.globalAlpha *= ease((t - 1.28) / 0.48);
    group(0, 0, 0, () => {
      c.scale(1, 0.33);
      glow(0, 0, 490, "#080208");
      glow(0, 0, 440, "#0c0205");
      c.scale(1, 1 / 0.33);
      c.shadowColor = "#bd270e";
      c.shadowBlur = 20;
      c.font = 'bold 95px "STKaiti","KaiTi","SimSun",serif';
      c.fillStyle = metal(-52, 110);
      c.strokeStyle = "#2a0905";
      c.lineWidth = 5;
      Array.from("生死无常").forEach((s, i) => {
        let x = (i - 1.5) * (112 + 50 * (1 - ease((t - 1.28) / 0.66)));
        c.strokeText(s, x, 0);
        c.fillText(s, x, 0);
      });
      path("M-210 74L-15 73L0 67L15 73L210 74L15 75L0 81L-15 75Z", "#f2c57e");
    });
  }

  c.restore();
}
export default {
  name: "ArbitraryDeathAnimation",
  data() {
    return { playing: false };
  },
  mounted() {
    this.cloud = new Image();
    this.cloud.src = clouds;
    const hasPithagTransform = (storyteller) =>
      Object.values(storyteller?.tokenEffectAnimations || {}).some(
        (entry) => entry?.type === "pithag-transform",
      );
    // Only a live ruling should play the effect. Undo and hydration also restore the flag.
    let active = this.$store.state.storyteller.arbitraryDeathsTonight;
    let pendingPlay = false;
    this.unsubscribe = this.$store.subscribe(({ type }, { storyteller }) => {
      const wasActive = active;
      active = storyteller.arbitraryDeathsTonight;
      if (
        !active ||
        storyteller.phase !== "otherNight" ||
        !storyteller.enabled
      ) {
        pendingPlay = false;
        if (this.playing) this.stop();
        return;
      }
      if (!wasActive && type === "storyteller/setArbitraryDeathsTonight") {
        if (hasPithagTransform(storyteller)) {
          pendingPlay = true;
        } else {
          this.play();
        }
        return;
      }
      if (pendingPlay && !hasPithagTransform(storyteller)) {
        pendingPlay = false;
        this.play();
      }
    });
  },
  beforeDestroy() {
    this.unsubscribe();
    this.stop();
  },
  methods: {
    play() {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const canvas = this.$refs.canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      this.playing = true;
      const start = performance.now();
      const tick = (now) => {
        const elapsed = Math.max(0, now - start);
        if (elapsed >= duration) return this.stop();
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.round(window.innerWidth * ratio),
          h = Math.round(window.innerHeight * ratio);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        drawFrame(ctx, this.cloud, elapsed / 1000);
        this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(this.frame);
      this.playing = false;
      this.$refs.canvas.width = 0;
    },
  },
};
</script>
<style scoped>
.arbitrary-death-animation {
  position: fixed;
  inset: 0;
  z-index: 10000;
  width: 100%;
  height: 100%;
  padding: 0;
  margin: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  touch-action: none;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
