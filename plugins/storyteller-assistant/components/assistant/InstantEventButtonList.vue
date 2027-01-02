<template>
  <div
    v-if="visibleItems.length"
    :class="
      isDock ? 'instant-events-dock-list' : 'hub-top-instant-events'
    "
  >
    <button
      v-for="item in visibleItems"
      :key="item.key"
      type="button"
      class="hub-top-arbitrary-btn"
      :class="[item.tone, item.stateClass]"
      :title="item.title"
      :aria-label="item.ariaLabel"
      :aria-pressed="item.ariaPressed"
      @click="onItemClick(item)"
    >
      <font-awesome-icon :icon="item.icon" />
      <span v-if="!item.hideLabel">{{ item.label }}</span>
      <span
        v-if="item.showDot"
        class="arbitrary-alert-dot"
        aria-hidden="true"
      ></span>
    </button>
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";

export default {
  name: "InstantEventButtonList",
  props: {
    layout: {
      type: String,
      default: "top",
      validator: (v) => v === "top" || v === "dock",
    },
    isNight: {
      type: Boolean,
      default: false,
    },
    visibility: {
      type: Object,
      default: () => ({}),
    },
    isBianlianshiPanelActive: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    ...mapState("storyteller", { storyteller: (state) => state }),
    ...mapGetters("storyteller", [
      "currentStep",
      "isArbitraryDeathPanelActive",
      "arbitraryDeathWindowInfo",
      "isSweetheartPanelActive",
      "sweetheartDeathWindowInfo",
      "isKlutzPanelActive",
      "klutzDeathWindowInfo",
      "isMadnessPanelActive",
      "madnessWindowInfo",
      "isAlsaahirPanelActive",
      "activeDayInfo",
      "isArtistPanelActive",
      "jugglerWindowInfo",
      "savantWindowInfo",
      "artistWindowInfo",
      "isAmnesiacPanelActive",
      "amnesiacWindowInfo",
      "isDamselPanelActive",
      "damselGuessWindowInfo",
      "isSlayerPanelActive",
      "slayerWindowInfo",
      "pendingDeathEvent",
      "isPsychopathPanelActive",
      "isTinkerPanelActive",
      "tinkerWindowInfo",
      "isMoonchildPanelActive",
      "moonchildWindowInfo",
      "isFishermanPanelActive",
      "fishermanWindowInfo",
      "isGossipPanelActive",
      "gossipWindowInfo",
      "isGoblinPanelActive",
      "goblinWindowInfo",
      "isMezephelesPanelActive",
      "mezephelesWindowInfo",
      "bianlianshiWindowInfo",
      "philosopherInstantWindowInfo",
    ]),
    isDock() {
      return this.layout === "dock";
    },
    collapsed() {
      return Boolean(this.isDock && this.storyteller.collapsed);
    },
    visibleItems() {
      const v = this.visibility || {};
      const isDock = this.isDock;
      const collapsed = this.collapsed;
      const isNight = this.isNight;
      const hasStep = Boolean(this.currentStep);

      const nightOrDayBackTitle = (dockPrefix) => {
        if (isNight) {
          if (dockPrefix) {
            return hasStep ? "再次点击返回步骤" : "再次点击返回复核";
          }
          return hasStep ? "返回步骤" : "返回复核";
        }
        return dockPrefix ? "再次点击返回白天" : "返回白天";
      };

      const nightOrDaySimpleBack = () => (isNight ? "返回夜晚" : "返回白天");

      const rawConfigs = [
        {
          key: "arbitraryDeath",
          show: Boolean(v.arbitraryDeath),
          active: Boolean(this.isArbitraryDeathPanelActive),
          handled: Boolean(this.arbitraryDeathWindowInfo.handled),
          expired: Boolean(this.arbitraryDeathWindowInfo.windowExpired),
          collapseHideIfHandled: true,
          tone: "",
          mode: "arbitrary",
          alertDot: true,
          dockIcon: "bolt",
          topIcon: "skull",
          topUndoMode: true,
          label: "生死无常",
          activeTitle: isDock
            ? hasStep
              ? "再次点击返回步骤"
              : "再次点击返回复核"
            : hasStep
            ? "返回步骤"
            : "返回复核",
          activeAria: isDock
            ? hasStep
              ? "生死无常（再次点击返回步骤）"
              : "生死无常（再次点击返回复核）"
            : hasStep
            ? "返回步骤"
            : "返回复核",
          handledText: "生死无常（本夜已处理，窗口期内可继续调整）",
          expiredText: this.arbitraryDeathWindowInfo.handled
            ? "生死无常（窗口期已过 · 本夜已处理）"
            : "生死无常（窗口期已过）",
          idleText: "生死无常（本夜尚未处理）",
        },
        {
          key: "sweetheart",
          show: Boolean(v.sweetheart),
          active: Boolean(this.isSweetheartPanelActive),
          handled: Boolean(this.sweetheartDeathWindowInfo.handled),
          collapseHideIfHandled: true,
          tone: "is-sweetheart",
          mode: "attention",
          alertDot: true,
          dockIcon: "heart-broken",
          topIcon: "beer",
          topUndoMode: true,
          label: "心上人",
          activeTitle: nightOrDayBackTitle(isDock),
          activeAria: isDock
            ? isNight
              ? "心上人（再次点击返回夜晚）"
              : "心上人（再次点击返回白天）"
            : nightOrDaySimpleBack(),
          handledText: "心上人死亡（已处理）",
          idleText: "心上人死亡（待指派醉酒）",
        },
        {
          key: "klutz",
          show: Boolean(v.klutz),
          active: Boolean(this.isKlutzPanelActive),
          handled: Boolean(this.klutzDeathWindowInfo.handled),
          collapseHideIfHandled: true,
          tone: "is-sweetheart",
          mode: "attention",
          alertDot: true,
          dockIcon: "dizzy",
          topIcon: "hand-point-right",
          topUndoMode: true,
          label: "呆瓜",
          activeTitle: isDock ? "再次点击返回白天" : "返回白天",
          activeAria: isDock ? "呆瓜（再次点击返回白天）" : "返回白天",
          handledText: "呆瓜死亡（已处理）",
          idleText: "呆瓜死亡（待公开选择）",
        },
        {
          key: "madness",
          show: Boolean(v.madness),
          active: Boolean(this.isMadnessPanelActive),
          handled: Boolean(this.madnessWindowInfo.handled),
          collapseHideIfHandled: true,
          tone: "is-madness",
          mode: "standby",
          dockIcon: "brain",
          topIcon: "theater-masks",
          topUndoMode: true,
          label: "疯狂处决",
          activeTitle: isDock
            ? nightOrDayBackTitle(true)
            : nightOrDaySimpleBack(),
          activeAria: isDock
            ? isNight
              ? "疯狂处决（再次点击返回夜晚）"
              : "疯狂处决（再次点击返回白天）"
            : nightOrDaySimpleBack(),
          handledText: "疯狂处决（已触发）",
          idleText: "疯狂处决（打破疯狂时点击）",
        },
        {
          key: "alsaahir",
          show: Boolean(v.alsaahir),
          active: Boolean(this.isAlsaahirPanelActive),
          handled: false,
          tone: "is-artist",
          mode: "alsaahir",
          dockIcon: "question",
          topIcon: "question",
          label: "戏法师",
        },
        ...[
          ["juggler", "杂耍艺人", "crosshairs"],
          ["savant", "博学者", "book-open"],
        ].map(([key, label, icon]) => ({
          key, label,
          show: Boolean(v[key]),
          active: this.activeDayInfo?.roleId === key,
          handled: Boolean(this[key + "WindowInfo"].handled),
          collapseHideIfHandled: true,
          tone: "is-artist",
          mode: "standby",
          dockIcon: icon,
          topIcon: icon,
          topUndoMode: true,
          activeTitle: "返回白天",
          handledText: label + "（今日已记录）",
          idleText: label,
        })),
        {
          key: "artist",
          show: Boolean(v.artist),
          active: Boolean(this.isArtistPanelActive),
          handled: Boolean(this.artistWindowInfo.handled),
          collapseHideIfHandled: true,
          tone: "is-artist",
          mode: "standby",
          dockIcon: "palette",
          topIcon: "question",
          topUndoMode: true,
          label: "艺术家",
          activeTitle: isDock ? "再次点击返回白天" : "返回白天",
          activeAria: isDock ? "艺术家（再次点击返回白天）" : "返回白天",
          handledText: "艺术家（本局已提问）",
          idleText: "艺术家（每局一次是非提问）",
        },
        {
          key: "amnesiac",
          show: Boolean(v.amnesiac),
          active: Boolean(this.isAmnesiacPanelActive),
          handled: Boolean(this.amnesiacWindowInfo.handled),
          collapseHideIfHandled: true,
          tone: "is-artist",
          mode: "standby",
          dockIcon: "question",
          topIcon: "question",
          topUndoMode: true,
          label: "失忆者",
          activeTitle: isDock ? "再次点击返回白天" : "返回白天",
          activeAria: isDock ? "失忆者（再次点击返回白天）" : "返回白天",
          handledText: "失忆者（今日已询问）",
          idleText: "失忆者（每日一次能力询问）",
        },
        {
          key: "damsel",
          dockOnly: true,
          show: Boolean(v.damsel),
          active: Boolean(this.isDamselPanelActive),
          handled: Boolean(this.damselGuessWindowInfo.handled),
          collapseHideIfHandled: true,
          tone: "is-sweetheart",
          mode: "standby",
          dockIcon: "high-heel",
          topIcon: "high-heel",
          label: "落难少女",
          activeTitle: "再次点击返回白天",
          handledText: "落难少女（已猜测）",
          idleText: "落难少女（爪牙公开猜测）",
        },
        {
          key: "slayer",
          show: Boolean(v.slayer),
          active: Boolean(this.isSlayerPanelActive),
          handled: Boolean(this.slayerWindowInfo.handled),
          tone: "is-slayer",
          mode: "slayer",
          dockIcon: "crosshairs",
          topIcon: "crosshairs",
          label: "猎手",
          fixedTitle: "猎手",
        },
        {
          key: "pendingDeath",
          dockOnly: true,
          show: Boolean(this.pendingDeathEvent),
          active: !collapsed,
          handled: false,
          tone: "is-madness",
          mode: "pendingDeath",
          dockIcon: "hand-point-right",
          topIcon: "hand-point-right",
          label: this.pendingDeathEvent ? this.pendingDeathEvent.name : "",
        },
        {
          key: "psychopath",
          dockOnly: true,
          show: Boolean(v.psychopath),
          active: Boolean(this.isPsychopathPanelActive),
          handled: false,
          tone: "is-madness",
          mode: "standbyAlways",
          dockIcon: "axe",
          topIcon: "axe",
          label: "精神病患者",
          activeTitle: "再次点击返回白天",
          idleText: "精神病患者（提名开始前公开杀人）",
        },
        {
          key: "bianlianshi",
          show: Boolean(v.bianlianshi),
          active: Boolean(this.isBianlianshiPanelActive),
          handled: Boolean(this.bianlianshiWindowInfo.handled),
          tone: "is-sweetheart",
          mode: "standby",
          dockIcon: "theater-masks",
          topIcon: "theater-masks",
          topUndoMode: true,
          label: "变脸师",
          activeTitle: isDock ? "再次点击返回白天" : "返回白天",
          activeAria: isDock ? undefined : "返回白天",
          handledText: "变脸师（已指定今晚能力）",
          idleText: "变脸师（指定今晚获得的善良能力）",
        },
        {
          key: "tinker",
          show: Boolean(v.tinker),
          active: Boolean(this.isTinkerPanelActive),
          handled: Boolean(this.tinkerWindowInfo.handled),
          collapseHideIfHandled: true,
          tone: "is-sweetheart",
          mode: "standby",
          dockIcon: "wrench",
          topIcon: "wrench",
          topUndoMode: true,
          label: "修补匠",
          activeTitle: isDock
            ? nightOrDayBackTitle(true)
            : nightOrDaySimpleBack(),
          activeAria: isDock
            ? isNight
              ? "修补匠（再次点击返回夜晚）"
              : "修补匠（再次点击返回白天）"
            : nightOrDaySimpleBack(),
          handledText: "修补匠（已触发死亡）",
          idleText: "修补匠（随时可能死亡）",
        },
        {
          key: "moonchild",
          show: Boolean(v.moonchild),
          active: Boolean(this.isMoonchildPanelActive),
          handled: Boolean(this.moonchildWindowInfo.handled),
          collapseHideIfHandled: true,
          tone: "is-sweetheart",
          mode: "attention",
          alertDotDockOnly: true,
          dockIcon: "moon",
          topIcon: "moon",
          topUndoMode: true,
          label: "月之子",
          activeTitle: isDock ? "再次点击返回白天" : "返回白天",
          handledText: "月之子（已公开选择）",
          idleText: "月之子（待公开选择）",
        },
        {
          key: "fisherman",
          show: Boolean(v.fisherman),
          active: Boolean(this.isFishermanPanelActive),
          handled: Boolean(this.fishermanWindowInfo.handled),
          collapseHideIfHandled: true,
          tone: "is-artist",
          mode: "standby",
          dockIcon: "book-open",
          topIcon: "book-open",
          topUndoMode: true,
          label: "渔夫",
          activeTitle: isDock ? "再次点击返回白天" : "返回白天",
          handledText: "渔夫（本局已使用建议）",
          idleText: "渔夫（每局一次获取建议）",
        },
        {
          key: "gossip",
          show: Boolean(v.gossip),
          active: Boolean(this.isGossipPanelActive),
          handled: Boolean(this.gossipWindowInfo.handled),
          tone: "is-artist",
          mode: "standby",
          dockIcon: "bullhorn",
          topIcon: "bullhorn",
          topUndoMode: true,
          label: "造谣者",
          activeTitle: isDock ? "再次点击返回白天" : "返回白天",
          handledText: "造谣者（今日声明为真）",
          idleText: "造谣者（记录公开声明）",
        },
        {
          key: "goblin",
          show: Boolean(v.goblin),
          active: Boolean(this.isGoblinPanelActive),
          handled: Boolean(this.goblinWindowInfo.handled),
          tone: "is-madness",
          mode: "standby",
          dockIcon: "mask",
          topIcon: "mask",
          topUndoMode: true,
          label: "哥布林",
          activeTitle: isDock ? "再次点击返回白天" : "返回白天",
          handledText: "哥布林（已公开宣称）",
          idleText: "哥布林（标记公开宣称）",
        },
        {
          key: "mezepheles",
          show: Boolean(v.mezepheles),
          active: Boolean(this.isMezephelesPanelActive),
          handled: Boolean(this.mezephelesWindowInfo.handled),
          collapseHideIfHandled: true,
          tone: "is-madness",
          mode: "standby",
          dockIcon: "key",
          topIcon: "key",
          topUndoMode: true,
          label: "灵言师",
          activeTitle: isDock
            ? nightOrDayBackTitle(true)
            : nightOrDaySimpleBack(),
          handledText: this.mezephelesWindowInfo.used
            ? "灵言师（已转化邪恶）"
            : "灵言师（已标记说出秘密词）",
          idleText: "灵言师（标记说出秘密词）",
        },
        {
          key: "philosopher",
          show: Boolean(v.philosopher),
          active: Boolean(this.philosopherInstantWindowInfo.panelOpen),
          handled: Boolean(this.philosopherInstantWindowInfo.handled),
          collapseHideIfHandled: true,
          tone: this.philosopherInstantWindowInfo.tone || "is-artist",
          mode: this.philosopherInstantWindowInfo.attention
            ? "attention"
            : "standby",
          alertDot: Boolean(this.philosopherInstantWindowInfo.attention),
          dockIcon: "pipe",
          topIcon: "pipe",
          topUndoMode: true,
          label: "哲学家",
          activeTitle: isDock
            ? nightOrDayBackTitle(true)
            : nightOrDaySimpleBack(),
          activeAria: isDock
            ? isNight
              ? "哲学家（再次点击返回夜晚）"
              : "哲学家（再次点击返回白天）"
            : nightOrDaySimpleBack(),
          handledText: this.philosopherInstantWindowInfo.roleName
            ? `哲学家 · ${this.philosopherInstantWindowInfo.roleName}（已处理）`
            : "哲学家（已处理）",
          idleText: this.philosopherInstantWindowInfo.roleName
            ? `哲学家 · ${this.philosopherInstantWindowInfo.roleName}`
            : "哲学家",
        },
      ];

      const isPhiloMode = Boolean(this.storyteller.philosopherInstantMode);
      const philoEventKey = this.philosopherInstantWindowInfo.eventKey;

      return rawConfigs
        .filter((cfg) => {
          if (!cfg.show) return false;
          if (!isDock && cfg.dockOnly) return false;
          if (isDock && collapsed && cfg.collapseHideIfHandled) {
            if (cfg.mode === "arbitrary" ? cfg.expired : cfg.handled) {
              return false;
            }
          }
          return true;
        })
        .map((cfg) => {
          const isOwnActive =
            cfg.key === "philosopher"
              ? cfg.active
              : cfg.active && !(isPhiloMode && philoEventKey === cfg.key);
          const isEffectiveActive =
            cfg.mode === "alsaahir"
              ? isOwnActive
              : cfg.mode === "pendingDeath"
              ? !collapsed
              : !collapsed && isOwnActive;

          let stateClass;
          if (cfg.mode === "pendingDeath") {
            stateClass = { active: isEffectiveActive };
          } else if (cfg.mode === "alsaahir") {
            stateClass = {
              active: isOwnActive,
              "is-standby": !isOwnActive,
            };
          } else if (cfg.mode === "standbyAlways") {
            stateClass = {
              active: isEffectiveActive,
              "is-standby": !isEffectiveActive,
            };
          } else if (cfg.mode === "slayer") {
            stateClass = {
              active: isEffectiveActive,
              "is-standby": !isOwnActive && !cfg.handled,
              "is-handled": cfg.handled,
            };
          } else if (cfg.mode === "arbitrary") {
            stateClass = {
              active: isEffectiveActive,
              "needs-attention":
                !isEffectiveActive && !cfg.handled && !cfg.expired,
              "is-handled": !collapsed && !isOwnActive && cfg.expired,
            };
          } else if (cfg.mode === "attention") {
            stateClass = {
              active: isEffectiveActive,
              "needs-attention": !isEffectiveActive && !cfg.handled,
              "is-handled": !collapsed && !isOwnActive && cfg.handled,
            };
          } else {
            stateClass = {
              active: isEffectiveActive,
              "is-standby": !isEffectiveActive && !cfg.handled,
              "is-handled": !collapsed && !isOwnActive && cfg.handled,
            };
          }

          const title = cfg.fixedTitle
            ? cfg.fixedTitle
            : isEffectiveActive
            ? cfg.activeTitle
            : cfg.expired && cfg.expiredText
            ? cfg.expiredText
            : cfg.handled
            ? cfg.handledText
            : cfg.idleText;

          const ariaLabel = cfg.activeAria
            ? isEffectiveActive
              ? cfg.activeAria
              : cfg.expired && cfg.expiredText
              ? cfg.expiredText
              : cfg.handled
              ? cfg.handledText
              : cfg.idleText
            : undefined;

          const showUndoInTop = Boolean(
            !isDock && cfg.topUndoMode && isOwnActive,
          );
          const showDot = Boolean(
            (cfg.alertDot || (cfg.alertDotDockOnly && isDock)) &&
              !isEffectiveActive &&
              !cfg.handled &&
              !cfg.expired,
          );

          return {
            key: cfg.key,
            tone: cfg.tone,
            stateClass,
            title,
            ariaLabel,
            ariaPressed:
              isDock && cfg.mode !== "alsaahir" && cfg.mode !== "pendingDeath"
                ? isEffectiveActive
                : cfg.mode === "slayer"
                ? cfg.active
                : undefined,
            icon: showUndoInTop
              ? "undo"
              : isDock
              ? cfg.dockIcon
              : cfg.topIcon,
            label: cfg.label,
            hideLabel: showUndoInTop,
            showDot,
          };
        });
    },
  },
  methods: {
    onItemClick(item) {
      if (item.key === "pendingDeath") {
        this.$store.commit("storyteller/setCollapsed", false);
        return;
      }
      this.$emit("trigger", item.key);
    },
  },
};
</script>

<style scoped lang="scss">
@import "@/vars.scss";

$gold: #d8b26e;
$gold-bright: #f5dfb0;
$ink: #f6efe0;
$ink-muted: rgba(246, 239, 224, 0.72);

.hub-top-instant-events {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  flex-shrink: 0;
}

@media (min-aspect-ratio: 6/5) {
  .hub-top-instant-events {
    display: none;
  }
}

.instant-events-dock-list {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .hub-top-arbitrary-btn {
    width: 100%;
    justify-content: flex-start;
    padding: 6px 10px;
    border-radius: 10px;
    font-size: 66%;
    gap: 6px;

    &.active {
      justify-content: flex-start;
      padding: 6px 10px;
      border-color: $gold-bright;
      background: linear-gradient(
        135deg,
        rgba($demon, 0.72),
        rgba(46, 14, 20, 0.92)
      );
      color: #fff8e7;
      box-shadow:
        0 0 0 1px rgba($gold-bright, 0.48),
        0 0 14px rgba($gold, 0.32);

      &.is-sweetheart {
        background: linear-gradient(
          135deg,
          rgba($outsider, 0.68),
          rgba(16, 32, 50, 0.92)
        );
      }

      &.is-madness {
        background: linear-gradient(
          135deg,
          rgba(148, 56, 192, 0.68),
          rgba(34, 14, 48, 0.92)
        );
      }

      &.is-artist {
        background: linear-gradient(
          135deg,
          rgba($townsfolk, 0.68),
          rgba(16, 28, 48, 0.92)
        );
      }

      &:hover {
        border-color: #fff3d1;
        box-shadow:
          0 0 0 1px rgba($gold-bright, 0.65),
          0 0 16px rgba($gold, 0.44);
      }
    }
  }
}

.hub-top-arbitrary-btn {
  position: relative;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 99px;
  border: 1px solid rgba(#ff7878, 0.68);
  background: linear-gradient(
    135deg,
    rgba($demon, 0.52),
    rgba(32, 10, 14, 0.82)
  );
  color: #ffe8e8;
  font-family: inherit;
  font-size: 62%;
  font-weight: 700;
  line-height: 1.25;
  white-space: nowrap;
  cursor: pointer;
  text-shadow: none;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
  transition:
    border-color 180ms ease,
    background-color 180ms ease,
    color 180ms ease,
    opacity 180ms ease,
    box-shadow 180ms ease,
    transform 120ms ease;

  &:hover {
    border-color: rgba(#ff9a9a, 0.92);
    background: linear-gradient(
      135deg,
      rgba($demon, 0.68),
      rgba(40, 12, 16, 0.88)
    );
  }

  &:active {
    transform: scale(0.97);
  }

  &.is-sweetheart {
    border-color: rgba($outsider, 0.72);
    background: linear-gradient(
      135deg,
      rgba($outsider, 0.44),
      rgba(14, 24, 38, 0.84)
    );
    color: #e6f4ff;

    &:hover {
      border-color: rgba(#7bc8ff, 0.92);
      background: linear-gradient(
        135deg,
        rgba($outsider, 0.62),
        rgba(18, 32, 48, 0.9)
      );
    }

    &.needs-attention {
      border-color: rgba(#7bc8ff, 0.95);
      background: linear-gradient(
        135deg,
        rgba($outsider, 0.68),
        rgba(16, 30, 48, 0.92)
      );
      color: #f2f9ff;
    }
  }

  &.is-madness.is-standby {
    border-color: rgba(#d78bff, 0.52);
    background: linear-gradient(
      135deg,
      rgba(130, 46, 170, 0.42),
      rgba(26, 12, 38, 0.84)
    );
    color: #f4e4ff;

    &:hover {
      border-color: rgba(#e6b3ff, 0.85);
      background: linear-gradient(
        135deg,
        rgba(150, 56, 194, 0.58),
        rgba(34, 14, 48, 0.9)
      );
    }
  }

  &.is-slayer.is-standby {
    color: #ffe5aa;
    border-color: #b68b4d;
    background: linear-gradient(135deg, #54351f, #24191b);

    &:hover {
      border-color: #ffdb88;
      color: #fff2ce;
    }
  }

  &.is-artist.is-standby {
    border-color: rgba($townsfolk, 0.62);
    background: linear-gradient(
      135deg,
      rgba($townsfolk, 0.42),
      rgba(14, 24, 38, 0.84)
    );
    color: #e6f4ff;

    &:hover {
      border-color: rgba(#7bc8ff, 0.88);
      background: linear-gradient(
        135deg,
        rgba($townsfolk, 0.58),
        rgba(18, 32, 48, 0.9)
      );
    }
  }

  &.needs-attention {
    border-color: rgba(#ff9191, 0.92);
    background: linear-gradient(
      135deg,
      rgba($demon, 0.72),
      rgba(48, 12, 18, 0.9)
    );
    color: #fff2f2;
    animation: arbitrary-btn-pulse 1.9s ease-in-out infinite;
  }

  &.is-handled {
    border-color: rgba($gold, 0.26);
    background: rgba(0, 0, 0, 0.36);
    color: $ink-muted;
    opacity: 0.78;
    box-shadow: none;

    &:hover {
      opacity: 1;
      border-color: rgba($gold, 0.52);
      background: rgba(0, 0, 0, 0.48);
      color: #f3e4c6;
    }
  }

  &.active {
    justify-content: center;
    padding: 4px 8px;
    border-color: rgba($gold, 0.56);
    background: rgba(0, 0, 0, 0.5);
    color: #f6e7c8;

    &:hover {
      border-color: rgba($gold-bright, 0.85);
      background: rgba($gold, 0.2);
    }
  }
}

.arbitrary-alert-dot {
  position: absolute;
  top: -3px;
  right: -3px;
  width: 8px;
  height: 8px;
  border-radius: 99px;
  background: #ff4d4f;
  border: 1.5px solid #180d1e;
  pointer-events: none;

  &::before {
    content: "";
    position: absolute;
    inset: -2px;
    border-radius: 99px;
    background: #ff6b6b;
    animation: arbitrary-dot-ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;
  }
}

@keyframes arbitrary-btn-pulse {
  0%,
  100% {
    box-shadow:
      0 0 0 0 rgba(255, 92, 92, 0.55),
      0 2px 10px rgba(180, 20, 30, 0.55);
    border-color: rgba(255, 130, 130, 0.9);
  }
  50% {
    box-shadow:
      0 0 0 5px rgba(255, 92, 92, 0),
      0 0 14px rgba(255, 86, 86, 0.72);
    border-color: rgba(255, 185, 185, 1);
  }
}

@keyframes arbitrary-dot-ping {
  0% {
    transform: scale(1);
    opacity: 0.9;
  }
  75%,
  100% {
    transform: scale(2.1);
    opacity: 0;
  }
}

@media (max-height: 620px) {
  .instant-events-dock-list {
    gap: 5px;

    .hub-top-arbitrary-btn {
      padding: 5px 8px;
      font-size: 64%;

      &.active {
        padding: 5px 8px;
      }
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .hub-top-arbitrary-btn.needs-attention,
  .arbitrary-alert-dot::before {
    animation: none;
  }

  .instant-events-dock-list * {
    transition: none !important;
  }
}
</style>
