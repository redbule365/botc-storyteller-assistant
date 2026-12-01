<template>
  <div
    class="assistant-preview"
    :class="[`variant-${variant}`, `phase-${phase}`, { capture }]"
  >
    <div class="scene-backdrop" aria-hidden="true"></div>
    <div class="scene-clouds" aria-hidden="true"></div>

    <nav v-if="!capture" class="preview-toolbar" aria-label="视觉稿选项">
      <div class="preview-title">
        <strong>线下说书助手</strong>
        <span>视觉评审</span>
      </div>
      <div class="toolbar-group" aria-label="布局方案">
        <button
          v-for="option in variantOptions"
          :key="option.value"
          type="button"
          :class="{ active: variant === option.value }"
          @click="setOption('variant', option.value)"
        >
          {{ option.label }}
        </button>
      </div>
      <div class="toolbar-group phase-options" aria-label="流程状态">
        <button
          v-for="option in phaseOptions"
          :key="option.value"
          type="button"
          :class="{ active: phase === option.value }"
          @click="setOption('phase', option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </nav>

    <button class="global-menu" type="button" aria-label="打开魔典菜单">
      <font-awesome-icon icon="cog" />
    </button>

    <main class="table-stage" aria-label="魔典对局预览">
      <div class="table-surface" aria-hidden="true"></div>
      <div class="night-mark" aria-label="当前为夜晚">
        <font-awesome-icon icon="cloud-moon" />
        <span>夜晚</span>
      </div>
      <div class="center-seal" aria-hidden="true"></div>

      <ol class="player-ring" aria-label="玩家座位">
        <li
          v-for="(player, index) in players"
          :key="player.id"
          class="player-seat"
          :class="{
            current: panel.currentPlayerId === player.id,
            selected: panel.selectedPlayerId === player.id,
            evil: player.team === 'minion' || player.team === 'demon',
          }"
          :style="playerPosition(index)"
        >
          <div class="token-wrap">
            <img class="token-paper" :src="tokenPaper" alt="" />
            <img
              class="role-icon"
              :src="player.icon"
              :alt="`${player.role}角色图标`"
            />
            <span class="seat-number">{{ index + 1 }}</span>
            <span
              v-if="panel.selectedPlayerId === player.id"
              class="selected-mark"
            >
              <font-awesome-icon icon="check" />
            </span>
          </div>
          <span class="player-name">{{ player.name }}</span>
          <span v-if="panel.currentPlayerId === player.id" class="player-state">
            当前行动
          </span>
          <span
            v-else-if="panel.selectedPlayerId === player.id"
            class="player-state"
          >
            已选目标
          </span>
        </li>
      </ol>
    </main>

    <section class="bluffs" aria-label="恶魔伪装">
      <div class="bluff-heading">
        <span>恶魔伪装</span>
        <strong>3</strong>
      </div>
      <div class="bluff-list">
        <div v-for="role in bluffRoles" :key="role.name" class="bluff-token">
          <img :src="role.icon" :alt="`${role.name}角色图标`" />
          <span>{{ role.name }}</span>
        </div>
      </div>
    </section>

    <aside class="assistant-panel" aria-label="线下说书助手视觉稿">
      <header class="assistant-header">
        <button type="button" class="icon-button" aria-label="收起助手">
          <font-awesome-icon icon="minus-circle" />
        </button>
        <div class="phase-heading">
          <span>{{ panel.kicker }}</span>
          <h1>{{ panel.title }}</h1>
        </div>
        <button
          type="button"
          class="icon-button close-button"
          aria-label="关闭助手"
        >
          <font-awesome-icon icon="times" />
        </button>
      </header>

      <div class="progress-summary">
        <div>
          <span>流程进度</span>
          <strong>{{ panel.progressLabel }}</strong>
        </div>
        <div class="progress-ticks" aria-hidden="true">
          <span
            v-for="step in panel.progressTotal"
            :key="step"
            :class="{ complete: step <= panel.progressCurrent }"
          ></span>
        </div>
      </div>

      <div class="assistant-content">
        <section class="role-summary">
          <div class="role-medallion" :class="`team-${panel.team}`">
            <img :src="panel.icon" :alt="`${panel.roleName}角色图标`" />
          </div>
          <div class="role-copy">
            <span>{{ panel.teamLabel }}</span>
            <h2>{{ panel.roleName }}</h2>
            <p>{{ panel.actor }}</p>
          </div>
          <span class="step-number">{{ panel.stepLabel }}</span>
        </section>

        <section class="instruction-block">
          <h3>此刻要做</h3>
          <p>{{ panel.instruction }}</p>
        </section>

        <section v-if="panel.warning" class="warning-block" role="status">
          <font-awesome-icon icon="exclamation-triangle" />
          <div>
            <strong>{{ panel.warningTitle }}</strong>
            <p>{{ panel.warning }}</p>
          </div>
        </section>

        <section class="selection-block">
          <div class="selection-heading">
            <h3>{{ panel.selectionTitle }}</h3>
            <span>{{ panel.selectionStatus }}</span>
          </div>
          <label v-if="panel.inputLabel" class="preview-input">
            <span>{{ panel.inputLabel }}</span>
            <input :placeholder="panel.inputPlaceholder" disabled />
          </label>
          <template v-else>
            <div class="selection-row">
              <span>{{ panel.primaryLabel }}</span>
              <strong>{{ panel.primaryValue }}</strong>
            </div>
            <div v-if="panel.secondaryValue" class="selection-row selected-row">
              <span>{{ panel.secondaryLabel }}</span>
              <strong>{{ panel.secondaryValue }}</strong>
            </div>
          </template>
        </section>
      </div>

      <footer class="assistant-actions">
        <button
          v-for="action in panel.actions"
          :key="action.label"
          type="button"
          :class="['action-button', action.kind]"
          :disabled="action.disabled"
        >
          <font-awesome-icon :icon="action.icon" />
          <span>{{ action.label }}</span>
        </button>
      </footer>
    </aside>
  </div>
</template>

<script>
import tokenPaper from "../assets/token.png";
import clockmaker from "../assets/icons/clockmaker.png";
import dreamer from "../assets/icons/dreamer.png";
import oracle from "../assets/icons/oracle.png";
import artist from "../assets/icons/artist.png";
import philosopher from "../assets/icons/philosopher.png";
import eviltwin from "../assets/icons/eviltwin.png";
import witch from "../assets/icons/witch.png";
import fanggu from "../assets/icons/fanggu.png";
import savant from "../assets/icons/savant.png";
import snakecharmer from "../assets/icons/snakecharmer.png";
import seamstress from "../assets/icons/seamstress.png";

const variants = ["dock", "overlay"];
const phases = ["setup", "firstNight", "day", "ended"];

const fixtures = {
  setup: {
    kicker: "对局准备",
    title: "确认角色与状态",
    roleName: "梦殒春宵",
    team: "townsfolk",
    teamLabel: "剧本配置",
    actor: "8 名玩家已就座",
    icon: eviltwin,
    progressLabel: "7 / 8",
    progressCurrent: 7,
    progressTotal: 8,
    stepLabel: "待确认",
    instruction: "检查每名玩家的角色与三个恶魔伪装，再指定镜像双子的对立玩家。",
    warningTitle: "还差一项配置",
    warning: "镜像双子的对立玩家尚未确认。",
    selectionTitle: "镜像双子",
    selectionStatus: "等待选择",
    primaryLabel: "行动角色",
    primaryValue: "6 号 阿诚",
    secondaryLabel: "对立玩家",
    secondaryValue: "尚未选择",
    currentPlayerId: "p6",
    selectedPlayerId: "",
    actions: [
      { label: "检查角色", icon: "users", kind: "secondary" },
      { label: "开始首夜", icon: "play", kind: "primary", disabled: true },
    ],
  },
  firstNight: {
    kicker: "第 1 夜",
    title: "首夜执行中",
    roleName: "梦卜者",
    team: "townsfolk",
    teamLabel: "镇民",
    actor: "2 号 小雨",
    icon: dreamer,
    progressLabel: "6 / 12",
    progressCurrent: 6,
    progressTotal: 12,
    stepLabel: "当前步骤",
    instruction: "唤醒梦卜者并选择一名玩家，展示一个可能的角色与一个错误角色。",
    warningTitle: "信息可真可假",
    warning: "梦卜者当前处于中毒状态，仍需正常唤醒和操作。",
    selectionTitle: "玩家目标",
    selectionStatus: "已完成选择",
    primaryLabel: "行动玩家",
    primaryValue: "2 号 小雨",
    secondaryLabel: "已选目标",
    secondaryValue: "6 号 阿诚",
    currentPlayerId: "p2",
    selectedPlayerId: "p6",
    actions: [
      { label: "上一步", icon: "undo", kind: "secondary" },
      { label: "跳过", icon: "forward", kind: "secondary" },
      { label: "完成", icon: "check-square", kind: "primary" },
    ],
  },
  day: {
    kicker: "第 1 天",
    title: "白天记录",
    roleName: "公开讨论",
    team: "townsfolk",
    teamLabel: "白天阶段",
    actor: "记录提名、投票与私聊信息",
    icon: artist,
    progressLabel: "进行中",
    progressCurrent: 4,
    progressTotal: 8,
    stepLabel: "自由记录",
    instruction:
      "在圆桌上记录死亡、提名与投票，并补充需要在夜间回看的关键信息。",
    warningTitle: "胜负条件提醒",
    warning: "当前仅剩三名玩家存活，请在处决后再次确认胜负。",
    selectionTitle: "白天事件",
    selectionStatus: "等待记录",
    inputLabel: "事件内容",
    inputPlaceholder: "例如：4 号声称自己是艺术家",
    currentPlayerId: "",
    selectedPlayerId: "p4",
    actions: [
      { label: "添加记录", icon: "clipboard", kind: "secondary" },
      { label: "进入夜晚", icon: "cloud-moon", kind: "primary" },
    ],
  },
  ended: {
    kicker: "对局结束",
    title: "善良阵营获胜",
    roleName: "结果确认",
    team: "townsfolk",
    teamLabel: "最终状态",
    actor: "恶魔已死亡，特殊胜利条件均未触发",
    icon: oracle,
    progressLabel: "已完成",
    progressCurrent: 8,
    progressTotal: 8,
    stepLabel: "已结算",
    instruction: "向所有玩家公开魔典，回顾关键节点并确认本局记录。",
    warningTitle: "",
    warning: "",
    selectionTitle: "对局摘要",
    selectionStatus: "已保存",
    primaryLabel: "获胜阵营",
    primaryValue: "善良",
    secondaryLabel: "结束原因",
    secondaryValue: "恶魔死亡",
    currentPlayerId: "",
    selectedPlayerId: "",
    actions: [
      { label: "撤销结算", icon: "undo", kind: "secondary" },
      { label: "重新开始", icon: "redo-alt", kind: "primary" },
    ],
  },
};

export default {
  name: "AssistantPreview",
  data() {
    const query = new URLSearchParams(window.location.search);
    const requestedVariant = query.get("variant");
    const requestedPhase = query.get("phase");
    return {
      variant: variants.includes(requestedVariant) ? requestedVariant : "dock",
      phase: phases.includes(requestedPhase) ? requestedPhase : "firstNight",
      capture: query.get("capture") === "1",
      tokenPaper,
      variantOptions: [
        { value: "dock", label: "右侧停靠" },
        { value: "overlay", label: "中央浮层" },
      ],
      phaseOptions: [
        { value: "setup", label: "准备" },
        { value: "firstNight", label: "首夜" },
        { value: "day", label: "白天" },
        { value: "ended", label: "结束" },
      ],
      players: [
        {
          id: "p1",
          name: "阿岚",
          role: "钟表匠",
          team: "townsfolk",
          icon: clockmaker,
        },
        {
          id: "p2",
          name: "小雨",
          role: "梦卜者",
          team: "townsfolk",
          icon: dreamer,
        },
        {
          id: "p3",
          name: "七喜",
          role: "神谕者",
          team: "townsfolk",
          icon: oracle,
        },
        {
          id: "p4",
          name: "老周",
          role: "艺术家",
          team: "townsfolk",
          icon: artist,
        },
        {
          id: "p5",
          name: "苏棠",
          role: "哲学家",
          team: "townsfolk",
          icon: philosopher,
        },
        {
          id: "p6",
          name: "阿诚",
          role: "镜像双子",
          team: "minion",
          icon: eviltwin,
        },
        { id: "p7", name: "玖玖", role: "女巫", team: "minion", icon: witch },
        { id: "p8", name: "南乔", role: "方古", team: "demon", icon: fanggu },
      ],
      bluffRoles: [
        { name: "博学者", icon: savant },
        { name: "舞蛇人", icon: snakecharmer },
        { name: "女裁缝", icon: seamstress },
      ],
    };
  },
  computed: {
    panel() {
      return fixtures[this.phase];
    },
  },
  methods: {
    playerPosition(index) {
      const angle =
        ((index * 360) / this.players.length - 67.5) * (Math.PI / 180);
      const radius = 43;
      return {
        left: 50 + Math.cos(angle) * radius + "%",
        top: 50 + Math.sin(angle) * radius + "%",
      };
    },
    setOption(key, value) {
      this[key] = value;
      const query = new URLSearchParams(window.location.search);
      query.set("variant", this.variant);
      query.set("phase", this.phase);
      window.history.replaceState(
        null,
        "",
        window.location.pathname + "?" + query.toString(),
      );
    },
  },
};
</script>

<style lang="scss">
@import "../vars.scss";

@font-face {
  font-family: PiratesBay;
  src: url("../assets/fonts/piratesbay.ttf") format("truetype");
  font-display: swap;
}

:root {
  --preview-ink: #080d14;
  --preview-surface: rgba(9, 16, 26, 0.96);
  --preview-surface-raised: #111c2a;
  --preview-line: rgba(217, 227, 238, 0.18);
  --preview-text: #f1f4f7;
  --preview-muted: #aab5c1;
  --preview-blue: #4b7dcf;
  --preview-blue-soft: rgba(75, 125, 207, 0.2);
  --preview-gold: #e5b86d;
  --preview-gold-soft: rgba(126, 81, 25, 0.32);
  --preview-danger: #bc5c58;
  --preview-radius-panel: 12px;
  --preview-radius-control: 8px;
  --layer-scene: 1;
  --layer-panel: 30;
  --layer-menu: 40;
  --layer-toolbar: 50;
}

html,
body,
#assistant-preview {
  width: 100%;
  min-width: 0;
  min-height: 100%;
  margin: 0;
}

body {
  overflow: hidden;
  background: var(--preview-ink);
  color: var(--preview-text);
  font-family: "Microsoft YaHei UI", "PingFang SC", "Noto Sans CJK SC",
    sans-serif;
  -webkit-font-smoothing: antialiased;
}

button,
input {
  font: inherit;
}

button:focus-visible,
input:focus-visible {
  outline: 3px solid #8eb4ef;
  outline-offset: 2px;
}

.assistant-preview {
  position: relative;
  width: 100%;
  min-height: 100dvh;
  overflow: hidden;
  isolation: isolate;
  background: #0b121c;
}

.scene-backdrop,
.scene-clouds {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.scene-backdrop {
  z-index: 0;
  background:
    linear-gradient(180deg, rgba(4, 10, 16, 0.28), rgba(2, 7, 12, 0.76)),
    url("../assets/background.jpg") center / cover no-repeat;
}

.scene-clouds {
  z-index: 0;
  opacity: 0.2;
  background:
    linear-gradient(90deg, rgba(8, 17, 28, 0.2), rgba(17, 37, 57, 0.44)),
    url("../assets/clouds.png") center / 1400px auto repeat-x;
}

.preview-toolbar {
  position: fixed;
  z-index: var(--layer-toolbar);
  top: 14px;
  left: 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 50px;
  padding: 6px;
  border: 1px solid rgba(232, 239, 246, 0.2);
  border-radius: var(--preview-radius-panel);
  background: rgba(8, 14, 22, 0.94);
  box-shadow: 0 12px 30px rgba(1, 6, 12, 0.34);
  backdrop-filter: blur(14px);
}

.preview-title {
  display: grid;
  gap: 1px;
  padding: 0 8px;
  line-height: 1.15;
}

.preview-title strong {
  font-size: 14px;
}

.preview-title span {
  color: var(--preview-muted);
  font-size: 11px;
}

.toolbar-group {
  display: flex;
  gap: 4px;
}

.toolbar-group button {
  min-height: 40px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: var(--preview-radius-control);
  background: transparent;
  color: var(--preview-muted);
  cursor: pointer;
}

.toolbar-group button:hover,
.toolbar-group button.active {
  border-color: rgba(142, 180, 239, 0.38);
  background: var(--preview-blue-soft);
  color: var(--preview-text);
}

.phase-options {
  padding-left: 6px;
  border-left: 1px solid var(--preview-line);
}

.global-menu {
  position: fixed;
  z-index: var(--layer-menu);
  top: 14px;
  right: 14px;
  display: grid;
  width: 48px;
  height: 48px;
  place-items: center;
  padding: 0;
  border: 1px solid rgba(235, 241, 247, 0.24);
  border-radius: var(--preview-radius-control);
  background: rgba(8, 14, 22, 0.94);
  color: var(--preview-text);
  box-shadow: 0 10px 24px rgba(0, 5, 10, 0.42);
  cursor: pointer;
}

.global-menu svg {
  width: 21px;
  height: 21px;
}

.table-stage {
  position: absolute;
  z-index: var(--layer-scene);
  inset: 0;
  display: grid;
  place-items: center;
  min-width: 0;
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.variant-dock .table-stage {
  right: clamp(390px, 40vw, 430px);
}

.table-surface {
  position: absolute;
  width: min(74vh, 88%);
  max-width: 760px;
  aspect-ratio: 1;
  border: 1px solid rgba(213, 225, 237, 0.09);
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(20, 39, 58, 0.48) 0 40%,
    rgba(6, 14, 22, 0.12) 62%,
    transparent 72%
  );
  box-shadow: inset 0 0 90px rgba(0, 4, 8, 0.38);
}

.center-seal {
  width: min(25vh, 180px);
  aspect-ratio: 1;
  border: 1px solid rgba(215, 224, 234, 0.12);
  border-radius: 50%;
  opacity: 0.17;
  background: url("../assets/demon-head.png") center / 78% no-repeat;
  filter: grayscale(1);
}

.variant-overlay .center-seal {
  opacity: 0.08;
}

.night-mark {
  position: absolute;
  top: 82px;
  left: 20px;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 12px;
  border: 1px solid rgba(142, 180, 239, 0.24);
  border-radius: var(--preview-radius-control);
  background: rgba(8, 17, 28, 0.72);
  color: #c9dcf5;
  font-size: 13px;
}

.player-ring {
  position: absolute;
  width: min(72vh, 86%);
  max-width: 720px;
  aspect-ratio: 1;
  margin: 0;
  padding: 0;
  list-style: none;
}

.player-seat {
  position: absolute;
  z-index: 2;
  display: grid;
  width: clamp(64px, 9vh, 78px);
  justify-items: center;
  transform: translate(-50%, -50%);
}

.token-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  border: 3px solid rgba(5, 9, 14, 0.9);
  border-radius: 50%;
  background: #d7c69f;
  box-shadow: 0 8px 18px rgba(0, 3, 7, 0.5);
  transition:
    transform 160ms ease,
    border-color 160ms ease;
}

.token-paper,
.role-icon {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.token-paper {
  object-fit: cover;
}

.role-icon {
  padding: 13%;
  object-fit: contain;
  mix-blend-mode: multiply;
}

.player-seat.evil .token-wrap {
  border-color: rgba(144, 45, 44, 0.9);
}

.player-seat.current .token-wrap {
  border-color: var(--preview-gold);
  transform: scale(1.08);
  box-shadow:
    0 8px 22px rgba(0, 3, 7, 0.56),
    inset 0 0 0 2px rgba(255, 238, 199, 0.7);
}

.player-seat.selected .token-wrap {
  border-color: #73a2e0;
  transform: scale(1.06);
  box-shadow:
    0 8px 22px rgba(0, 3, 7, 0.56),
    inset 0 0 0 2px rgba(213, 231, 255, 0.72);
}

.seat-number,
.selected-mark {
  position: absolute;
  z-index: 2;
  display: grid;
  width: 23px;
  height: 23px;
  place-items: center;
  border: 2px solid rgba(240, 244, 248, 0.7);
  border-radius: 50%;
  background: #101927;
  color: var(--preview-text);
  font-size: 11px;
  font-weight: 700;
}

.seat-number {
  top: -6px;
  left: -5px;
}

.selected-mark {
  right: -5px;
  bottom: -4px;
  background: #3767aa;
}

.player-name {
  max-width: 112px;
  margin-top: 5px;
  padding: 3px 8px;
  overflow: hidden;
  border: 1px solid rgba(230, 236, 242, 0.16);
  border-radius: 7px;
  background: rgba(5, 10, 17, 0.86);
  color: var(--preview-text);
  font-size: 12px;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-state {
  margin-top: 3px;
  color: var(--preview-gold);
  font-size: 10px;
  font-weight: 700;
}

.player-seat.selected .player-state {
  color: #9fc1ef;
}

.bluffs {
  position: fixed;
  z-index: 8;
  bottom: 16px;
  left: 16px;
  display: flex;
  align-items: stretch;
  border: 1px solid rgba(228, 236, 244, 0.16);
  border-radius: var(--preview-radius-panel);
  background: rgba(8, 14, 22, 0.88);
  box-shadow: 0 12px 26px rgba(0, 4, 8, 0.32);
  backdrop-filter: blur(10px);
}

.bluff-heading {
  display: grid;
  min-width: 72px;
  align-content: center;
  justify-items: center;
  padding: 8px 10px;
  border-right: 1px solid var(--preview-line);
  color: var(--preview-muted);
  font-size: 11px;
}

.bluff-heading strong {
  color: var(--preview-text);
  font-family: PiratesBay, sans-serif;
  font-size: 20px;
  font-weight: 400;
}

.bluff-list {
  display: flex;
  gap: 4px;
  padding: 7px;
}

.bluff-token {
  display: grid;
  width: 54px;
  justify-items: center;
  color: var(--preview-muted);
  font-size: 9px;
}

.bluff-token img {
  width: 38px;
  height: 38px;
  padding: 4px;
  border-radius: 50%;
  background: #d5c49e;
  object-fit: contain;
  mix-blend-mode: normal;
}

.assistant-panel {
  position: fixed;
  z-index: var(--layer-panel);
  display: flex;
  max-height: calc(100dvh - 94px);
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(223, 232, 241, 0.22);
  border-radius: var(--preview-radius-panel);
  background: var(--preview-surface);
  box-shadow:
    0 22px 54px rgba(0, 4, 9, 0.54),
    inset 0 1px 0 rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(16px) saturate(118%);
}

.variant-dock .assistant-panel {
  top: 74px;
  right: 16px;
  bottom: 16px;
  width: clamp(360px, 38vw, 400px);
}

.variant-overlay .assistant-panel {
  top: 50%;
  left: 50%;
  width: min(378px, calc(100vw - 32px));
  transform: translate(-50%, -50%);
}

.assistant-header {
  display: grid;
  min-height: 68px;
  grid-template-columns: 46px 1fr 46px;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-bottom: 1px solid var(--preview-line);
  background: linear-gradient(
    90deg,
    rgba(48, 91, 151, 0.28),
    transparent 48%,
    rgba(119, 45, 43, 0.24)
  );
}

.icon-button {
  display: grid;
  width: 46px;
  min-height: 46px;
  place-items: center;
  padding: 0;
  border: 1px solid rgba(223, 231, 239, 0.22);
  border-radius: var(--preview-radius-control);
  background: rgba(255, 255, 255, 0.05);
  color: var(--preview-text);
  cursor: pointer;
}

.icon-button:hover {
  background: rgba(255, 255, 255, 0.1);
}

.close-button {
  color: #f1b0ad;
}

.phase-heading {
  min-width: 0;
  text-align: center;
}

.phase-heading span {
  display: block;
  margin-bottom: 2px;
  color: #b8c7d8;
  font-size: 11px;
}

.phase-heading h1 {
  margin: 0;
  overflow: hidden;
  color: var(--preview-text);
  font-family: PiratesBay, "Microsoft YaHei UI", sans-serif;
  font-size: 22px;
  font-weight: 400;
  letter-spacing: 0.5px;
  line-height: 1.15;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.progress-summary {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 14px;
  min-height: 50px;
  padding: 8px 16px;
  border-bottom: 1px solid var(--preview-line);
  background: rgba(255, 255, 255, 0.025);
}

.progress-summary > div:first-child {
  display: grid;
  gap: 1px;
}

.progress-summary span {
  color: var(--preview-muted);
  font-size: 10px;
}

.progress-summary strong {
  color: var(--preview-text);
  font-size: 14px;
}

.progress-ticks {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 4px;
}

.progress-ticks span {
  height: 4px;
  border-radius: 2px;
  background: rgba(220, 229, 238, 0.14);
}

.progress-ticks span.complete {
  background: #668fc8;
}

.assistant-content {
  display: grid;
  gap: 12px;
  padding: 14px 16px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.role-summary {
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
}

.role-medallion {
  display: grid;
  width: 58px;
  height: 58px;
  place-items: center;
  border: 2px solid #5f88be;
  border-radius: 50%;
  background: #d5c49f;
  box-shadow: inset 0 0 0 3px rgba(10, 17, 25, 0.72);
}

.role-medallion.team-minion,
.role-medallion.team-demon {
  border-color: #a95652;
}

.role-medallion img {
  width: 78%;
  height: 78%;
  object-fit: contain;
  mix-blend-mode: multiply;
}

.role-copy {
  min-width: 0;
}

.role-copy span {
  color: #91afd3;
  font-size: 10px;
  font-weight: 700;
}

.role-copy h2 {
  margin: 1px 0 2px;
  color: var(--preview-text);
  font-size: 20px;
  line-height: 1.15;
}

.role-copy p {
  margin: 0;
  overflow: hidden;
  color: var(--preview-muted);
  font-size: 12px;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.step-number {
  align-self: start;
  padding: 5px 7px;
  border: 1px solid rgba(145, 175, 211, 0.24);
  border-radius: 6px;
  color: #b8cbe1;
  font-size: 10px;
  white-space: nowrap;
}

.instruction-block,
.selection-block {
  padding: 12px;
  border: 1px solid var(--preview-line);
  border-radius: var(--preview-radius-control);
  background: rgba(255, 255, 255, 0.025);
}

.instruction-block h3,
.selection-heading h3 {
  margin: 0 0 6px;
  color: var(--preview-text);
  font-size: 12px;
}

.instruction-block p {
  margin: 0;
  color: #d7dee5;
  font-size: 13px;
  line-height: 1.6;
}

.warning-block {
  display: grid;
  grid-template-columns: 22px 1fr;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid rgba(229, 184, 109, 0.42);
  border-radius: var(--preview-radius-control);
  background: var(--preview-gold-soft);
  color: #f1cf94;
}

.warning-block > svg {
  margin-top: 2px;
}

.warning-block strong {
  display: block;
  margin-bottom: 2px;
  font-size: 12px;
}

.warning-block p {
  margin: 0;
  color: #e2c897;
  font-size: 11px;
  line-height: 1.45;
}

.selection-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}

.selection-heading h3 {
  margin: 0;
}

.selection-heading span {
  color: #93b7e5;
  font-size: 10px;
  white-space: nowrap;
}

.selection-row {
  display: flex;
  min-height: 32px;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--preview-muted);
  font-size: 11px;
}

.selection-row + .selection-row {
  border-top: 1px solid rgba(222, 230, 238, 0.1);
}

.selection-row strong {
  color: var(--preview-text);
  font-size: 12px;
}

.selected-row strong {
  color: #a9c8ee;
}

.preview-input {
  display: grid;
  gap: 6px;
  color: var(--preview-muted);
  font-size: 11px;
}

.preview-input input {
  min-height: 44px;
  padding: 0 10px;
  border: 1px solid rgba(219, 229, 239, 0.22);
  border-radius: var(--preview-radius-control);
  background: var(--preview-surface-raised);
  color: var(--preview-text);
  opacity: 1;
}

.preview-input input::placeholder {
  color: #8e9dac;
  opacity: 1;
}

.assistant-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px 14px;
  border-top: 1px solid var(--preview-line);
  background: #0b1420;
}

.action-button {
  display: inline-flex;
  min-width: 92px;
  min-height: 46px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 13px;
  border: 1px solid rgba(222, 231, 240, 0.22);
  border-radius: var(--preview-radius-control);
  background: rgba(255, 255, 255, 0.05);
  color: var(--preview-text);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition:
    transform 120ms ease,
    background 120ms ease;
}

.action-button:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.1);
}

.action-button:active:not(:disabled) {
  transform: translateY(1px);
}

.action-button.primary {
  border-color: #7599ca;
  background: #355f98;
  color: #f5f8fc;
}

.action-button:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}

.variant-overlay .assistant-header {
  min-height: 64px;
}

.variant-overlay .assistant-content {
  gap: 10px;
  padding-top: 12px;
}

.variant-overlay .instruction-block,
.variant-overlay .selection-block {
  padding: 10px 11px;
}

.variant-overlay .role-summary {
  grid-template-columns: 52px minmax(0, 1fr) auto;
}

.variant-overlay .role-medallion {
  width: 52px;
  height: 52px;
}

.variant-overlay .assistant-actions {
  padding-top: 10px;
  padding-bottom: 11px;
}

.variant-overlay .action-button {
  min-width: 0;
  flex: 1 1 0;
  padding: 0 9px;
}

@media (max-width: 980px) {
  .preview-toolbar {
    right: 76px;
  }

  .phase-options {
    display: none;
  }

  .variant-dock .table-stage {
    right: 370px;
  }

  .variant-dock .assistant-panel {
    width: 344px;
  }

  .player-ring {
    width: min(68vh, 88%);
  }
}

@media (max-width: 760px) {
  body {
    overflow-y: auto;
  }

  .assistant-preview {
    min-height: 100dvh;
  }

  .preview-toolbar {
    right: 12px;
    left: 12px;
    flex-wrap: wrap;
  }

  .preview-title {
    flex: 1 1 auto;
  }

  .global-menu {
    display: none;
  }

  .table-stage,
  .variant-dock .table-stage {
    inset: 0;
    bottom: 48vh;
  }

  .player-ring {
    width: min(48vh, 92vw);
  }

  .player-seat {
    width: clamp(50px, 7vh, 62px);
  }

  .night-mark,
  .bluffs {
    display: none;
  }

  .variant-dock .assistant-panel,
  .variant-overlay .assistant-panel {
    top: auto;
    right: 12px;
    bottom: 12px;
    left: 12px;
    width: auto;
    max-height: 58vh;
    transform: none;
  }

  .assistant-content {
    grid-template-columns: 1fr;
  }
}

@media (max-height: 720px) and (min-width: 761px) {
  .assistant-content {
    gap: 8px;
    padding-top: 10px;
    padding-bottom: 10px;
  }

  .role-medallion {
    width: 50px;
    height: 50px;
  }

  .role-summary {
    grid-template-columns: 50px minmax(0, 1fr) auto;
  }

  .instruction-block,
  .selection-block {
    padding-top: 9px;
    padding-bottom: 9px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .assistant-preview *,
  .assistant-preview *::before,
  .assistant-preview *::after {
    scroll-behavior: auto !important;
    transition: none !important;
  }
}

@media (prefers-reduced-transparency: reduce) {
  .preview-toolbar,
  .bluffs,
  .assistant-panel {
    background: #0b1420;
    backdrop-filter: none;
  }
}
</style>
