<template>
  <div class="town-info-root">
    <div
      v-if="edition && (edition.id || edition.logo)"
      class="edition-center"
      :class="['edition-' + edition.id, { watermark: isCenterOccupied }]"
      :style="{
        backgroundImage: `url(${
          edition.logo && grimoire.isImageOptIn
            ? edition.logo
            : require('../assets/editions/' + (edition.id || 'custom') + '.png')
        })`,
      }"
    ></div>
    <ul class="info">
      <li
        class="edition"
        :class="['edition-' + edition.id]"
        :style="{
          backgroundImage: `url(${
            edition.logo && grimoire.isImageOptIn
              ? edition.logo
              : require('../assets/editions/' + edition.id + '.png')
          })`,
        }"
      ></li>
      <li v-if="players.length - teams.traveler < 5">请添加更多玩家！</li>
      <li v-if="players.length - teams.traveler >= 5" class="stats-row">
        <span class="stat-item">
          {{ teams.townsfolk }}<span class="role-label townsfolk">民</span>
        </span>
        <span class="stat-item">
          {{ teams.outsider }}<span class="role-label outsider">外</span>
        </span>
        <span class="stat-item">
          {{ teams.minion }}<span class="role-label minion">爪</span>
        </span>
        <span class="stat-item">
          {{ teams.demon }}<span class="role-label demon">恶</span>
        </span>
        <span v-if="teams.traveler" class="stat-item">
          {{ teams.traveler }}<span class="role-label traveler">旅</span>
        </span>
      </li>
      <li v-if="!edition.isOfficial" class="meta-row">
        <span class="meta">
          {{ edition.name }}
          {{ edition.author ? "作者：" + edition.author : "" }}
        </span>
      </li>
      <li class="stats-row">
        <span class="stat-item">
          {{ players.length }}
          <font-awesome-icon class="players" icon="user" />
        </span>
        <span class="stat-item">
          {{ teams.alive }}
          <font-awesome-icon class="alive" icon="heartbeat" />
        </span>
        <span class="stat-item">
          {{ teams.votes }}
          <font-awesome-icon class="votes" icon="vote-yea" />
        </span>
      </li>
    </ul>
  </div>
</template>

<script>
import gameJSON from "./../game";
import { mapState } from "vuex";

export default {
  computed: {
    teams: function () {
      const { players } = this.$store.state.players;
      const nonTravelers = this.$store.getters["players/nonTravelers"];
      const alive = players.filter((player) => player.isDead !== true).length;
      return {
        ...gameJSON[nonTravelers - 5],
        traveler: players.length - nonTravelers,
        alive,
        votes:
          alive +
          players.filter(
            (player) => player.isDead === true && player.isVoteless !== true,
          ).length,
      };
    },
    ...mapState(["edition", "grimoire"]),
    ...mapState("players", ["players"]),
    isCenterOccupied() {
      return this.$plugins
        ? this.$plugins.isCenterOccupied(this.$store)
        : false;
    },
  },
};
</script>

<style lang="scss" scoped>
@import "../vars.scss";

.info {
  position: fixed;
  z-index: 60;
  top: 10px;
  left: 10px;
  display: flex;
  width: auto;
  max-width: calc(100vw - 100px);
  min-height: 48px;
  padding: 6px 10px;
  align-items: flex-start;
  align-content: flex-start;
  justify-content: flex-start;
  flex-direction: column;
  gap: 2px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  background: rgba(3, 7, 12, 0.26);
  box-shadow: 0 5px 18px rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);

  li {
    font-weight: bold;
    width: auto;
    filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.75));
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-start;
    line-height: 1.3;
    text-shadow:
      0 2px 1px black,
      0 -1px 1px black,
      1px 0 1px black,
      -1px 0 1px black;

    &.stats-row {
      display: grid;
      grid-template-columns: repeat(4, minmax(34px, auto));
      grid-auto-flow: column;
      grid-auto-columns: max-content;
      column-gap: 6px;
      align-items: center;
    }

    span {
      white-space: nowrap;
    }

    .stat-item {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      font-variant-numeric: tabular-nums;
    }

    .meta {
      text-align: left;
      flex-basis: 100%;
      font-family: PiratesBay, sans-serif;
      font-weight: normal;
    }

    .players {
      color: #c4cad4;
    }
    .alive {
      color: #34d399;
    }
    .votes {
      color: #fff;
    }
    .townsfolk {
      color: $townsfolk;
    }
    .outsider {
      color: $outsider;
    }
    .minion {
      color: $minion;
    }
    .demon {
      color: $demon;
    }
    .traveler {
      color: $traveler;
    }
  }

  li.edition {
    display: none;
  }
}

.edition-center {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: min(36vh, 34vw);
  height: min(24vh, 22vw);
  background-position: center center;
  background-size: contain;
  background-repeat: no-repeat;
  pointer-events: none;
  z-index: 1;
  opacity: 0.92;
  filter: drop-shadow(0 6px 18px rgba(0, 0, 0, 0.75));
  transition:
    opacity 320ms ease,
    filter 320ms ease,
    transform 320ms ease;

  &.watermark {
    opacity: 0.16;
    filter: blur(1.5px) saturate(0.8) drop-shadow(0 6px 18px rgba(0, 0, 0, 0.5));
    transform: translate(-50%, -50%) scale(0.96);
  }
}

@media (max-width: 700px) {
  .edition-center {
    width: min(26vh, 42vw);
    height: min(18vh, 28vw);
  }
  .info {
    top: 6px;
    left: 6px;
    min-height: 44px;
    max-width: calc(100vw - 72px);
    padding: 4px 7px;
    font-size: 88%;

    li.stats-row {
      grid-template-columns: repeat(4, minmax(30px, auto));
      column-gap: 5px;
    }
  }
}
</style>
