<template>
  <div id="controls">
    <span
      class="nomlog-summary"
      v-show="session.voteHistory.length && session.sessionId"
      @click="toggleModal('voteHistory')"
      :title="`${session.voteHistory.length} 条投票记录`"
    >
      <font-awesome-icon icon="book-dead" />
      {{ session.voteHistory.length }}
    </span>
    <span
      class="session"
      :class="{
        spectator: session.isSpectator,
        reconnecting: session.isReconnecting,
      }"
      v-if="session.sessionId"
      @click="leaveSession"
      :title="`${session.playerCount} 名其他玩家在此房间${
        session.ping ? '（延迟 ' + session.ping + 'ms）' : ''
      }`"
    >
      <font-awesome-icon icon="broadcast-tower" />
      {{ session.playerCount }}
    </span>
    <span
      class="reminders-toggle"
      :class="{ hidden: grimoire.isRemindersHidden }"
      v-if="players.length && !session.isSpectator && !grimoire.isPublic"
      @click="toggleRemindersHidden"
      :title="
        grimoire.isRemindersHidden
          ? `展开提醒标记（已收起 ${reminderCount} 个）`
          : '收起提醒标记'
      "
    >
      <span class="reminders-icon-wrap">
        <font-awesome-icon icon="tags" />
      </span>
      <span v-if="grimoire.isRemindersHidden && reminderCount" class="badge">{{
        reminderCount
      }}</span>
    </span>
    <div class="menu" ref="menu" :class="{ open: grimoire.isMenuOpen }">
      <font-awesome-icon icon="cog" @click="toggleMenu" />
      <ul>
        <li class="tabs" :class="tab">
          <font-awesome-icon
            icon="book-open"
            title="对局"
            @click="tab = 'grimoire'"
          />
          <font-awesome-icon
            icon="theater-masks"
            title="配板"
            v-if="!session.isSpectator || players.length"
            @click="tab = 'setup'"
          />
          <font-awesome-icon
            icon="users"
            title="帮助"
            @click="tab = 'reference'"
          />
          <font-awesome-icon
            icon="wrench"
            title="设置"
            @click="tab = 'settings'"
          />
        </li>

        <template v-if="tab === 'grimoire'">
          <!-- Match / Grimoire -->
          <li class="headline">对局</li>
          <li
            v-for="item in grimoirePluginMenuItems"
            :key="item.id"
            @click="item.action($store)"
          >
            {{ item.label }}
            <em>
              <font-awesome-icon :icon="item.icon($store)" />
            </em>
          </li>
          <li @click="toggleNight" v-if="!session.isSpectator">
            <template v-if="!grimoire.isNight">切换至夜晚</template>
            <template v-if="grimoire.isNight">切换至白天</template>
          </li>
          <li @click="toggleGrimoire" v-if="players.length">
            <template v-if="!grimoire.isPublic">隐藏</template>
            <template v-if="grimoire.isPublic">显示</template>
          </li>
          <li @click="toggleNightOrder" v-if="players.length">
            夜晚顺序
            <em>
              <font-awesome-icon
                :icon="[
                  'fas',
                  grimoire.isNightOrder ? 'check-square' : 'square',
                ]"
              />
            </em>
          </li>
          <li
            @click="toggleRemindersHidden"
            v-if="players.length && !session.isSpectator && !grimoire.isPublic"
          >
            提醒标记
            <em>
              <font-awesome-icon
                :icon="[
                  'fas',
                  grimoire.isRemindersHidden ? 'square' : 'check-square',
                ]"
              />
            </em>
          </li>
          <li
            @click="restartGame"
            v-if="!session.isSpectator && players.length"
          >
            重新开始
            <em><font-awesome-icon icon="redo-alt" /></em>
          </li>
        </template>

        <template
          v-if="tab === 'setup' && (!session.isSpectator || players.length)"
        >
          <!-- Setup: Characters & Seats -->
          <li class="headline">配板</li>
          <li v-if="!session.isSpectator" @click="toggleModal('edition')">
            选择剧本
          </li>
          <li
            @click="toggleModal('roles')"
            v-if="!session.isSpectator && players.length"
          >
            配置角色
          </li>
          <li v-if="!session.isSpectator" @click="toggleModal('fabled')">
            传奇/奇遇角色
            <em><font-awesome-icon icon="dragon" /></em>
          </li>
          <li @click="clearRoles" v-if="players.length">
            重置角色
            <em><font-awesome-icon icon="trash-alt" /></em>
          </li>
          <template v-if="!session.isSpectator">
            <li @click="addPlayer" v-if="players.length < maxPlayers">
              添加座位
            </li>
            <li @click="randomizeSeatings" v-if="players.length > 2">
              随机排列座位
              <em><font-awesome-icon icon="dice" /></em>
            </li>
            <li @click="clearPlayers" v-if="players.length">
              移除全部玩家
              <em><font-awesome-icon icon="trash-alt" /></em>
            </li>
          </template>
        </template>

        <template v-if="tab === 'reference'">
          <!-- Help & Session -->
          <li class="headline">帮助</li>
          <li @click="toggleModal('reference')">
            角色能力表
          </li>
          <li @click="toggleModal('nightOrder')">
            夜晚顺序表
          </li>
          <li
            v-if="session.voteHistory.length || !session.isSpectator"
            @click="toggleModal('voteHistory')"
          >
            投票记录
          </li>
          <li @click="toggleModal('gameState')">
            游戏状态 JSON
            <em><font-awesome-icon icon="file-code" /></em>
          </li>
          <template v-if="!session.sessionId">
            <li @click="hostSession">创建房间（说书人）</li>
            <li @click="joinSession">加入房间（玩家）</li>
          </template>
          <template v-else>
            <li v-if="session.ping">
              连接{{ session.isSpectator ? "说书人" : "玩家" }}的延迟
              <em>{{ session.ping }}ms</em>
            </li>
            <li @click="copySessionUrl">
              复制玩家链接
              <em><font-awesome-icon icon="copy" /></em>
            </li>
            <li v-if="!session.isSpectator" @click="distributeRoles">
              发送角色
              <em><font-awesome-icon icon="theater-masks" /></em>
            </li>
            <li @click="leaveSession">
              离开房间
              <em>{{ session.sessionId }}</em>
            </li>
          </template>
        </template>

        <template v-if="tab === 'settings'">
          <!-- Settings & Plugin Config -->
          <li class="headline">设置</li>
          <li v-if="players.length">
            缩放
            <em>
              <font-awesome-icon
                @click="setZoom(grimoire.zoom - 1)"
                icon="search-minus"
              />
              {{ Math.round(100 + grimoire.zoom * 10) }}%
              <font-awesome-icon
                @click="setZoom(grimoire.zoom + 1)"
                icon="search-plus"
              />
            </em>
          </li>
          <li v-if="wakeLockState.supported" @click="toggleWakeLock">
            屏幕常亮
            <em
              ><font-awesome-icon
                :icon="[
                  'fas',
                  wakeLockState.enabled ? 'check-square' : 'square',
                ]"
            /></em>
          </li>
          <li @click="toggleMuted">
            静音
            <em
              ><font-awesome-icon
                :icon="['fas', grimoire.isMuted ? 'volume-mute' : 'volume-up']"
            /></em>
          </li>
          <li @click="toggleStatic">
            关闭动画
            <em
              ><font-awesome-icon
                :icon="['fas', grimoire.isStatic ? 'check-square' : 'square']"
            /></em>
          </li>
          <li @click="setBackground">
            背景图
            <em><font-awesome-icon icon="image" /></em>
          </li>
          <li v-if="!edition.isOfficial" @click="imageOptIn">
            <small>显示自定义图片</small>
            <em
              ><font-awesome-icon
                :icon="[
                  'fas',
                  grimoire.isImageOptIn ? 'check-square' : 'square',
                ]"
            /></em>
          </li>
          <li
            v-for="item in settingsPluginMenuItems"
            :key="item.id"
            @click="item.action($store)"
          >
            {{ item.label }}
            <em>
              <font-awesome-icon :icon="item.icon($store)" />
            </em>
          </li>
          <li @click="handleCheckUpdate">
            {{ updateMenuLabel }}
            <em>
              <font-awesome-icon
                icon="redo-alt"
                :spin="pwaState.isChecking || pwaState.isUpdating"
              />
            </em>
          </li>
        </template>
      </ul>
    </div>
  </div>
</template>

<script>
import { mapActions, mapMutations, mapState } from "vuex";
import { applyPwaUpdate, checkForPwaUpdate, pwaState } from "../pwa";
import { toggleWakeLock, wakeLockState } from "../wakeLock";
import { getEditionMaxPlayers } from "../teensyville";

export default {
  computed: {
    ...mapState(["grimoire", "session", "edition"]),
    ...mapState("players", ["players"]),
    reminderCount() {
      return this.players.reduce(
        (sum, player) => sum + (player.reminders ? player.reminders.length : 0),
        0,
      );
    },
    maxPlayers() {
      return getEditionMaxPlayers(this.edition);
    },
    grimoirePluginMenuItems() {
      return this.$plugins
        ? this.$plugins.getMenuItems("grimoire", this.$store)
        : [];
    },
    settingsPluginMenuItems() {
      return this.$plugins
        ? this.$plugins.getMenuItems("settings", this.$store)
        : [];
    },
    updateMenuLabel() {
      if (this.pwaState.isUpdating) return "更新中...";
      if (this.pwaState.isChecking) return "检查中...";
      if (this.pwaState.updateAvailable) return "立即更新";
      if (this.updateCheckFeedback) return this.updateCheckFeedback;
      return "检查更新";
    },
  },
  data() {
    return {
      tab: "grimoire",
      wakeLockState,
      pwaState,
      updateCheckFeedback: "",
      updateFeedbackTimer: null,
    };
  },
  mounted() {
    document.addEventListener("click", this.handleOutsideClick, true);
  },
  beforeDestroy() {
    document.removeEventListener("click", this.handleOutsideClick, true);
    if (this.updateFeedbackTimer) {
      clearTimeout(this.updateFeedbackTimer);
      this.updateFeedbackTimer = null;
    }
  },
  methods: {
    handleOutsideClick(event) {
      if (!this.grimoire.isMenuOpen) return;
      const menuEl = this.$refs.menu;
      if (!menuEl || menuEl.contains(event.target)) return;
      this.toggleMenu(false);
    },
    async handleCheckUpdate() {
      if (this.pwaState.isChecking || this.pwaState.isUpdating) return;
      if (this.pwaState.updateAvailable) {
        applyPwaUpdate();
        return;
      }
      if (this.updateFeedbackTimer) {
        clearTimeout(this.updateFeedbackTimer);
        this.updateFeedbackTimer = null;
      }
      this.updateCheckFeedback = "";
      const result = await checkForPwaUpdate();
      const feedbackMap = {
        "up-to-date": "已是最新",
        offline: "当前离线",
        unsupported: "未启用离线更新",
        checking: "后台下载中",
        error: "检查失败",
      };
      const feedback = feedbackMap[result?.status];
      if (feedback) {
        this.updateCheckFeedback = feedback;
        this.updateFeedbackTimer = setTimeout(() => {
          this.updateCheckFeedback = "";
          this.updateFeedbackTimer = null;
        }, 3000);
      }
    },
    setBackground() {
      const background = prompt("请输入自定义背景图片地址");
      if (background || background === "") {
        this.$store.commit("setBackground", background);
      }
    },
    hostSession() {
      if (this.session.sessionId) return;
      const sessionId = prompt(
        "请输入房间编号或名称",
        Math.round(Math.random() * 10000),
      );
      if (sessionId) {
        this.$store.commit("session/clearVoteHistory");
        this.$store.commit("session/setSpectator", false);
        this.$store.commit("session/setSessionId", sessionId);
        this.copySessionUrl();
      }
    },
    copySessionUrl() {
      const url = window.location.href.split("#")[0];
      const link = url + "#" + this.session.sessionId;
      navigator.clipboard.writeText(link);
    },
    distributeRoles() {
      if (this.session.isSpectator) return;
      const popup = "是否将已分配的角色发送给所有已入座玩家？";
      if (confirm(popup)) {
        this.$store.commit("session/distributeRoles", true);
        setTimeout(
          (() => {
            this.$store.commit("session/distributeRoles", false);
          }).bind(this),
          2000,
        );
      }
    },
    imageOptIn() {
      const popup =
        "确定要显示自定义图片吗？恶意剧本文件的作者可能借此追踪你的 IP 地址。";
      if (this.grimoire.isImageOptIn || confirm(popup)) {
        this.toggleImageOptIn();
      }
    },
    joinSession() {
      if (this.session.sessionId) return this.leaveSession();
      let sessionId = prompt("请输入要加入的房间编号、名称或链接");
      if (sessionId.match(/^https?:\/\//i)) {
        sessionId = sessionId.split("#").pop();
      }
      if (sessionId) {
        this.$store.commit("session/clearVoteHistory");
        this.$store.commit("session/setSpectator", true);
        this.$store.commit("toggleGrimoire", false);
        this.$store.commit("session/setSessionId", sessionId);
      }
    },
    leaveSession() {
      if (confirm("确定要离开当前联机房间吗？")) {
        this.$store.commit("session/setSpectator", false);
        this.$store.commit("session/setSessionId", "");
      }
    },
    addPlayer() {
      if (this.session.isSpectator) return;
      if (this.players.length >= this.maxPlayers) return;
      this.$store.commit("players/add", "空座位");
    },
    removeLastPlayer() {
      if (this.session.isSpectator || this.session.lockedVote) return;
      const lastIndex = this.players.length - 1;
      if (lastIndex < 0) return;
      const { nomination } = this.session;
      if (nomination) {
        if (nomination.includes(lastIndex)) {
          this.$store.commit("session/nomination");
        } else if (nomination[0] > lastIndex || nomination[1] > lastIndex) {
          this.$store.commit("session/setNomination", [
            nomination[0] > lastIndex ? nomination[0] - 1 : nomination[0],
            nomination[1] > lastIndex ? nomination[1] - 1 : nomination[1],
          ]);
        }
      }
      this.$store.commit("players/remove", lastIndex);
    },
    randomizeSeatings() {
      if (this.session.isSpectator) return;
      if (confirm("确定要随机排列座位吗？")) {
        this.$store.dispatch("players/randomize");
      }
    },
    clearPlayers() {
      if (this.session.isSpectator) return;
      if (confirm("确定要移除全部玩家吗？")) {
        // abort vote if in progress
        if (this.session.nomination) {
          this.$store.commit("session/nomination");
        }
        this.$store.commit("players/clear");
      }
    },
    clearRoles() {
      if (confirm("确定要移除全部玩家角色吗？")) {
        this.$store.dispatch("players/clearRoles");
      }
    },
    toggleNight() {
      const isNight = !this.grimoire.isNight;
      this.setNightState({
        isNight,
        deadPlayerIndexes: this.players
          .map((player, index) => (player.isDead ? index : -1))
          .filter((index) => index >= 0),
      });
    },
    toggleWakeLock() {
      toggleWakeLock();
    },
    restartGame() {
      if (
        confirm(
          "确定要重新开始吗？玩家、座位、角色及开局配置会保留，死亡、帷幕、局内状态标记、投票记录和说书助手进度会被清空。",
        )
      ) {
        this.restartGameState();
      }
    },
    ...mapActions({
      setNightState: "setNight",
      restartGameState: "restartGame",
    }),
    ...mapMutations([
      "toggleGrimoire",
      "toggleMenu",
      "toggleImageOptIn",
      "toggleMuted",
      "toggleNightOrder",
      "toggleRemindersHidden",
      "toggleStatic",
      "setZoom",
      "toggleModal",
    ]),
  },
};
</script>

<style scoped lang="scss">
@import "../vars.scss";

// success animation
@keyframes greenToWhite {
  from {
    color: green;
  }
  to {
    color: white;
  }
}

// Controls
#controls {
  position: absolute;
  right: 3px;
  top: 3px;
  text-align: right;
  padding-right: 50px;
  z-index: 75;

  svg {
    filter: drop-shadow(0 0 5px rgba(0, 0, 0, 1));
    &.success {
      animation: greenToWhite 1s normal forwards;
      animation-iteration-count: 1;
    }
  }

  > span {
    display: inline-block;
    cursor: pointer;
    z-index: 5;
    margin-top: 7px;
    margin-left: 10px;
  }

  span.nomlog-summary {
    color: $townsfolk;
  }

  span.session {
    color: $demon;
    &.spectator {
      color: $townsfolk;
    }
    &.reconnecting {
      animation: blink 1s infinite;
    }
  }

  span.reminders-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 24px;
    padding: 0 2px;
    gap: 3px;
    margin-top: 8px;
    color: #d8dee9;
    font-size: 72%;
    vertical-align: top;
    transition: color 180ms ease;

    &:hover {
      color: #f4d692;
    }

    &.hidden {
      color: #f5d68e;
    }

    .reminders-icon-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;

      &::after {
        content: "";
        position: absolute;
        left: 50%;
        top: 50%;
        width: 145%;
        height: 2px;
        border-radius: 999px;
        background: currentColor;
        box-shadow: 0 0 0 1px rgba(10, 12, 18, 0.85);
        transform: translate(-50%, -50%) rotate(-45deg) scaleX(0);
        opacity: 0;
        pointer-events: none;
        transition:
          transform 160ms ease,
          opacity 160ms ease;
      }
    }

    &:hover .reminders-icon-wrap::after,
    &.hidden .reminders-icon-wrap::after {
      transform: translate(-50%, -50%) rotate(-45deg) scaleX(1);
      opacity: 1;
    }

    &.hidden:hover .reminders-icon-wrap::after {
      opacity: 0.25;
    }

    .badge {
      font-size: 86%;
      font-weight: 700;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }
  }
}

@keyframes blink {
  50% {
    opacity: 0.5;
    color: gray;
  }
}

.menu {
  width: 220px;
  transform-origin: 200px 22px;
  transition: transform 500ms cubic-bezier(0.68, -0.55, 0.27, 1.55);
  transform: rotate(-90deg);
  position: absolute;
  right: 0;
  top: 0;

  &.open {
    transform: rotate(0deg);
  }

  &:not(.open) ul {
    pointer-events: none;
  }

  > svg {
    cursor: pointer;
    background: rgba(0, 0, 0, 0.5);
    border: 3px solid black;
    width: 40px;
    height: 50px;
    margin-bottom: -8px;
    border-bottom: 0;
    border-radius: 10px 10px 0 0;
    padding: 5px 5px 15px;
  }

  a {
    color: white;
    text-decoration: none;
    &:hover {
      color: red;
    }
  }

  ul {
    display: flex;
    list-style-type: none;
    padding: 0;
    margin: 0;
    flex-direction: column;
    overflow: hidden;
    box-shadow: 0 0 10px black;
    border: 3px solid black;
    border-radius: 10px 0 10px 10px;

    li {
      padding: 2px 5px;
      color: white;
      text-align: left;
      background: rgba(0, 0, 0, 0.7);
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 30px;

      &.tabs {
        display: flex;
        padding: 0;
        svg {
          flex-grow: 1;
          flex-shrink: 0;
          height: 35px;
          border-bottom: 3px solid black;
          border-right: 3px solid black;
          padding: 8px 0;
          cursor: pointer;
          transition: color 250ms;
          &:hover {
            color: red;
          }
          &:last-child {
            border-right: 0;
          }
        }
        &.grimoire .fa-book-open,
        &.setup .fa-theater-masks,
        &.reference .fa-users,
        &.settings .fa-wrench {
          background: linear-gradient(
            to bottom,
            $townsfolk 0%,
            rgba(0, 0, 0, 0.5) 100%
          );
        }
      }

      &:not(.headline):not(.tabs):hover {
        cursor: pointer;
        color: red;
      }

      em {
        flex-grow: 0;
        font-style: normal;
        margin-left: 10px;
        font-size: 80%;
      }
    }

    .headline {
      font-family: PiratesBay, sans-serif;
      letter-spacing: 1px;
      padding: 0 10px;
      text-align: center;
      justify-content: center;
      background: linear-gradient(
        to right,
        $townsfolk 0%,
        rgba(0, 0, 0, 0.5) 20%,
        rgba(0, 0, 0, 0.5) 80%,
        $demon 100%
      );
    }
  }
}
</style>
