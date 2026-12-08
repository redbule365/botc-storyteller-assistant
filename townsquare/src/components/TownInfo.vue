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
      <li v-if="players.length - teams.traveler >= 5">
        <span>
          {{ teams.townsfolk }}
          <font-awesome-icon class="townsfolk" icon="user-friends" />
        </span>
        <span>
          {{ teams.outsider }}
          <font-awesome-icon
            class="outsider"
            :icon="teams.outsider > 1 ? 'user-friends' : 'user'"
          />
        </span>
        <span>
          {{ teams.minion }}
          <font-awesome-icon
            class="minion"
            :icon="teams.minion > 1 ? 'user-friends' : 'user'"
          />
        </span>
        <span>
          {{ teams.demon }}
          <font-awesome-icon
            class="demon"
            :icon="teams.demon > 1 ? 'user-friends' : 'user'"
          />
        </span>
        <span v-if="teams.traveler">
          {{ teams.traveler }}
          <font-awesome-icon
            class="traveler"
            :icon="teams.traveler > 1 ? 'user-friends' : 'user'"
          />
        </span>
        <span v-if="grimoire.isNight">
          夜晚阶段
          <font-awesome-icon :icon="['fas', 'cloud-moon']" />
        </span>
      </li>
      <li>
        <span class="meta" v-if="!edition.isOfficial">
          {{ edition.name }}
          {{ edition.author ? "作者：" + edition.author : "" }}
        </span>
        <span>
          {{ players.length }}
          <font-awesome-icon class="players" icon="users" />
        </span>
        <span>
          {{ teams.alive }}
          <font-awesome-icon class="alive" icon="heartbeat" />
        </span>
        <span>
          {{ teams.votes }} <font-awesome-icon class="votes" icon="vote-yea" />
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
  min-height: 58px;
  padding: 7px 10px;
  align-items: flex-start;
  align-content: flex-start;
  justify-content: flex-start;
  flex-direction: column;
  gap: 1px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 8px;
  background: rgba(3, 7, 12, 0.86);
  box-shadow: 0 5px 18px rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(7px);

  li {
    font-weight: bold;
    width: auto;
    filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.7));
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-start;
    line-height: 1.35;
    text-shadow:
      0 2px 1px black,
      0 -2px 1px black,
      2px 0 1px black,
      -2px 0 1px black;

    span {
      white-space: nowrap;
    }

    .meta {
      text-align: center;
      flex-basis: 100%;
      font-family: PiratesBay, sans-serif;
      font-weight: normal;
    }

    svg {
      margin-right: 7px;
    }

    .players {
      color: #00f700;
    }
    .alive {
      color: #ff4a50;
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
    min-height: 50px;
    max-width: calc(100vw - 72px);
    padding: 5px 7px;
    font-size: 88%;
  }
}
</style>
