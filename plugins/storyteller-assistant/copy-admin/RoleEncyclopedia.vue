<template>
  <div class="role-encyclopedia">
    <div
      v-if="!hideFilterBar"
      class="encyclopedia-filter-bar"
      role="tablist"
      aria-label="角色合集筛选"
    >
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        role="tab"
        class="team-chip"
        :class="{ active: currentTab === tab.id }"
        :aria-selected="currentTab === tab.id"
        @click="localActiveTab = tab.id"
      >
        <span>{{ tab.label }}</span>
        <em class="chip-count">{{ tabCounts[tab.id] || 0 }}</em>
      </button>
    </div>

    <div v-if="filteredGroups.length" class="encyclopedia-body">
      <section
        v-for="group in filteredGroups"
        :key="group.team"
        class="team-group"
      >
        <h3 class="team-heading" :class="`team-${group.team}`">
          <span class="team-heading-text">{{ group.label }}</span>
          <span class="team-heading-count">
            {{ group.developedCount }} / {{ group.roles.length }}
          </span>
        </h3>
        <ul class="role-grid">
          <li
            v-for="entry in group.roles"
            :key="entry.key"
            class="role-cell"
            :class="{ undeveloped: !entry.isDeveloped }"
            @mouseenter="showTooltip(entry, $event)"
            @mouseleave="hideTooltip"
          >
            <div v-if="entry.isDeveloped" class="role-logo-box">
              <img
                v-if="getRoleIconUrl(entry.role)"
                class="role-logo"
                :src="getRoleIconUrl(entry.role)"
                :alt="entry.name"
                loading="lazy"
                draggable="false"
              />
            </div>
            <div
              v-else
              class="role-logo-box placeholder-logo"
              :class="`team-${entry.team}`"
            >
              <span class="placeholder-mark" aria-hidden="true">?</span>
              <span class="placeholder-badge">待开发</span>
            </div>
            <span class="role-name">{{ entry.name }}</span>
          </li>
        </ul>
      </section>
    </div>

    <div v-else class="encyclopedia-empty">
      <p>暂无匹配角色</p>
    </div>

    <div
      v-if="tooltip.visible"
      class="encyclopedia-tooltip"
      :class="[
        `side-${tooltip.side}`,
        { undeveloped: tooltip.isUndeveloped },
      ]"
      :style="tooltip.style"
      role="tooltip"
    >
      {{ tooltip.text }}
    </div>
  </div>
</template>

<script>
import {
  ENCYCLOPEDIA_TABS,
  getRoleEncyclopediaSections,
} from "../../../src/roleEncyclopedia";

const ICON_CACHE = new Map();
const TEAM_ORDER = [
  { team: "townsfolk", label: "镇民" },
  { team: "outsider", label: "外来者" },
  { team: "minion", label: "爪牙" },
  { team: "demon", label: "恶魔" },
  { team: "traveler", label: "旅行者" },
  { team: "fabled", label: "传奇角色" },
  { team: "loric", label: "奇遇角色" },
];

export default {
  name: "RoleEncyclopedia",
  props: {
    editions: {
      type: Array,
      default: null,
    },
    searchQuery: {
      type: String,
      default: "",
    },
    onlyDeveloped: {
      type: Boolean,
      default: false,
    },
    activeTab: {
      type: String,
      default: "all",
    },
    hideFilterBar: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      tabs: ENCYCLOPEDIA_TABS,
      localActiveTab: "all",
      tooltip: {
        visible: false,
        text: "",
        side: "right",
        isUndeveloped: false,
        style: {},
      },
    };
  },
  computed: {
    currentTab() {
      return this.hideFilterBar ? this.activeTab : this.localActiveTab;
    },
    allSections() {
      return getRoleEncyclopediaSections(this.editions);
    },
    tabCounts() {
      const counts = { all: 0 };
      this.allSections.forEach((section) => {
        let count = 0;
        section.groups.forEach((group) => {
          group.roles.forEach((entry) => {
            if (!this.onlyDeveloped || entry.isDeveloped) {
              count += 1;
            }
          });
        });
        counts[section.id] = count;
        counts.all += count;
      });
      return counts;
    },
    filteredGroups() {
      const keyword = String(this.searchQuery || "")
        .trim()
        .toLowerCase();

      const targetSections = this.allSections.filter(
        (section) => this.currentTab === "all" || section.id === this.currentTab,
      );

      const bucketMap = new Map(
        TEAM_ORDER.map((item) => [
          item.team,
          { team: item.team, label: item.label, roles: [], developedCount: 0 },
        ]),
      );

      targetSections.forEach((section) => {
        section.groups.forEach((group) => {
          const bucket = bucketMap.get(group.team);
          if (!bucket) return;
          group.roles.forEach((entry) => {
            if (this.onlyDeveloped && !entry.isDeveloped) return;
            if (
              keyword &&
              !entry.name.toLowerCase().includes(keyword) &&
              !entry.wikiName.toLowerCase().includes(keyword) &&
              !section.label.toLowerCase().includes(keyword) &&
              !group.label.toLowerCase().includes(keyword)
            ) {
              return;
            }
            bucket.roles.push(entry);
            if (entry.isDeveloped) {
              bucket.developedCount += 1;
            }
          });
        });
      });

      return TEAM_ORDER.map((item) => bucketMap.get(item.team)).filter(
        (group) => group && group.roles.length > 0,
      );
    },
  },
  mounted() {
    window.addEventListener("scroll", this.hideTooltip, true);
    window.addEventListener("resize", this.hideTooltip);
  },
  beforeDestroy() {
    window.removeEventListener("scroll", this.hideTooltip, true);
    window.removeEventListener("resize", this.hideTooltip);
  },
  methods: {
    getRoleIconUrl(role) {
      const key = (role && (role.imageAlt || role.id)) || "";
      if (!key) return "";
      if (ICON_CACHE.has(key)) return ICON_CACHE.get(key);
      let url = "";
      try {
        url = require("../../../src/assets/icons/" + key + ".png");
      } catch (e) {
        url = "";
      }
      ICON_CACHE.set(key, url);
      return url;
    },
    showTooltip(entry, event) {
      const target = event && event.currentTarget;
      if (!target) return;

      const text = entry.isDeveloped
        ? (entry.role && entry.role.ability) || "暂无能力描述"
        : "待开发";

      const rect = target.getBoundingClientRect();
      const tooltipWidth = entry.isDeveloped ? 268 : 96;
      const gap = 12;
      const margin = 12;
      const vw = window.innerWidth || document.documentElement.clientWidth;
      const vh = window.innerHeight || document.documentElement.clientHeight;

      let side = "right";
      let left = rect.right + gap;
      if (left + tooltipWidth + margin > vw) {
        side = "left";
        left = Math.max(margin, rect.left - tooltipWidth - gap);
      }

      const centerY = rect.top + rect.height / 2;
      const clampedTop = Math.min(Math.max(centerY, 56), vh - 56);

      this.tooltip = {
        visible: true,
        text,
        side,
        isUndeveloped: !entry.isDeveloped,
        style: {
          top: `${clampedTop}px`,
          left: `${left}px`,
          width: entry.isDeveloped ? `${tooltipWidth}px` : "auto",
        },
      };
    },
    hideTooltip() {
      if (this.tooltip.visible) {
        this.tooltip.visible = false;
      }
    },
  },
};
</script>

<style scoped lang="scss">
$brown-dark: #4e3c0f;
$brown-accent: #795d18;
$gold-rule: #8f7127;
$sepia-rule: #bba98c;
$sepia-soft: #d2c5ae;
$ink: #222222;
$ink-muted: #766a54;
$serif: "Merriweather", "Noto Serif SC", "Songti SC", "STSong", Georgia, serif;

$team-townsfolk: #235fa8;
$team-outsider: #197687;
$team-minion: #b8521e;
$team-demon: #a92834;
$team-traveler: #653fa8;
$team-fabled: #8f6415;

.role-encyclopedia {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-bottom: 18px;
}

.encyclopedia-filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba($sepia-rule, 0.55);
}

.team-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid $sepia-soft;
  background: rgba(255, 250, 240, 0.72);
  color: $ink-muted;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition:
    color 160ms ease,
    border-color 160ms ease,
    background 160ms ease,
    box-shadow 160ms ease;

  .chip-count {
    font-style: normal;
    font-size: 11.5px;
    font-weight: 500;
    opacity: 0.78;
    font-variant-numeric: tabular-nums;
  }

  &:hover {
    color: $brown-dark;
    border-color: $gold-rule;
    background: #f5ecdc;
  }

  &.active {
    color: #fffaf0;
    border-color: $brown-dark;
    background: $brown-dark;
    box-shadow: 0 2px 8px rgba($brown-dark, 0.2);

    .chip-count {
      opacity: 0.9;
    }
  }
}

.encyclopedia-body {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.team-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.team-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 0;
  padding: 0 0 4px 8px;
  border-left: 3px solid rgba($gold-rule, 0.55);
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: $brown-dark;

  &.team-townsfolk {
    color: $team-townsfolk;
    border-left-color: $team-townsfolk;
  }
  &.team-outsider {
    color: $team-outsider;
    border-left-color: $team-outsider;
  }
  &.team-minion {
    color: $team-minion;
    border-left-color: $team-minion;
  }
  &.team-demon {
    color: $team-demon;
    border-left-color: $team-demon;
  }
  &.team-traveler {
    color: $team-traveler;
    border-left-color: $team-traveler;
  }
  &.team-fabled,
  &.team-loric {
    color: $team-fabled;
    border-left-color: $team-fabled;
  }
}

.team-heading-count {
  font-size: 12px;
  font-weight: 500;
  color: $ink-muted;
  font-variant-numeric: tabular-nums;
}

.role-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 14px 10px;
  justify-items: center;
  align-items: start;
  list-style: none;
  margin: 0;
  padding: 2px 2px 6px;
}

.role-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 94px;
  padding: 6px 4px 8px;
  border-radius: 10px;
  cursor: default;
  transition:
    transform 180ms ease,
    background-color 180ms ease;

  &:hover {
    transform: translateY(-2px);
    background-color: rgba($brown-accent, 0.08);
    z-index: 4;

    .role-logo {
      transform: scale(1.06);
      filter: drop-shadow(0 4px 8px rgba(48, 34, 14, 0.28));
    }

    .role-name {
      color: $brown-dark;
    }

    .placeholder-logo {
      border-color: $gold-rule;
    }
  }
}

.role-logo-box {
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.role-logo {
  width: 72px;
  height: 72px;
  object-fit: contain;
  display: block;
  user-select: none;
  filter: drop-shadow(0 2px 4px rgba(42, 28, 12, 0.2));
  transition:
    transform 180ms ease,
    filter 180ms ease;
}

.role-name {
  font-size: 13px;
  font-weight: 400;
  line-height: 1.3;
  color: $ink;
  text-align: center;
  max-width: 88px;
  word-break: keep-all;
  transition: color 160ms ease;
}

.role-cell.undeveloped .role-name {
  color: $ink-muted;
}

/* 未开发角色占位图标 */
.placeholder-logo {
  width: 64px;
  height: 64px;
  margin: 4px;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  box-sizing: border-box;
  background: rgba(218, 206, 185, 0.55);
  border: 1.5px dashed rgba($brown-accent, 0.38);
  color: $ink-muted;
  user-select: none;
  transition: border-color 180ms ease;
}

.placeholder-mark {
  font-family: $serif;
  font-size: 20px;
  font-weight: 700;
  line-height: 1;
  color: rgba($brown-accent, 0.48);
}

.placeholder-badge {
  font-size: 10px;
  line-height: 1.15;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba($brown-accent, 0.14);
  color: $brown-accent;
  letter-spacing: 0.4px;
}

.encyclopedia-empty {
  padding: 56px 16px;
  text-align: center;
  color: $ink-muted;
  font-size: 14px;
}

/* 还原魔典 Token.vue 的黑底描边悬浮能力气泡 */
.encyclopedia-tooltip {
  position: fixed;
  transform: translateY(-50%);
  z-index: 260;
  padding: 8px 12px;
  border-radius: 10px;
  border: 2.5px solid #120e0a;
  background: rgba(16, 13, 10, 0.92);
  color: #f6f1e6;
  font-size: 13px;
  line-height: 1.55;
  text-align: left;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.42);
  pointer-events: none;

  &.undeveloped {
    padding: 6px 12px;
    color: #e6d1a0;
    text-align: center;
    white-space: nowrap;
  }

  &::before {
    content: "";
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: 0;
    height: 0;
    border: 8px solid transparent;
  }

  &.side-right::before {
    right: 100%;
    border-right-color: #120e0a;
  }

  &.side-left::before {
    left: 100%;
    border-left-color: #120e0a;
  }
}
</style>
