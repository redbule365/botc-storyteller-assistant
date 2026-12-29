<template>
  <Modal
    class="characters"
    @close="toggleModal('reference')"
    v-if="modals.reference && roles.size"
  >
    <font-awesome-icon
      @click="toggleModal('nightOrder')"
      icon="cloud-moon"
      class="toggle"
      title="显示夜晚顺序表"
    />
    <h3>
      角色能力表
      <font-awesome-icon icon="address-card" />
      {{ edition.name || "自定义剧本" }}
    </h3>
    <div
      v-for="(teamRoles, team) in rolesGrouped"
      :key="team"
      :class="['team', team]"
    >
      <aside>
        <h4>{{ teamName(team) }}</h4>
      </aside>
      <ul>
        <li v-for="role in teamRoles" :class="[team]" :key="role.id">
          <span
            class="icon"
            v-if="role.id"
            :style="{
              backgroundImage: `url(${
                role.image && grimoire.isImageOptIn
                  ? role.image
                  : require(
                      '../../assets/icons/' +
                        (role.imageAlt || role.id) +
                        '.png',
                    )
              })`,
            }"
          ></span>
          <div class="role">
            <span class="player" v-if="Object.keys(playersByRole).length">{{
              playersByRole[role.id] ? playersByRole[role.id].join(", ") : ""
            }}</span>
            <span class="name">{{ role.name }}</span>
            <span class="ability">{{ role.ability }}</span>
          </div>
        </li>
        <li :class="[team]"></li>
        <li :class="[team]"></li>
      </ul>
    </div>

    <div class="team jinxed" v-if="jinxed.length">
      <aside>
        <h4>相克规则</h4>
      </aside>
      <ul>
        <li v-for="(jinx, index) in jinxed" :key="index">
          <span
            v-if="jinx.firstIcon"
            class="icon"
            :style="{
              backgroundImage: `url(${jinx.firstIcon})`,
            }"
          ></span>
          <span
            v-if="jinx.secondIcon"
            class="icon"
            :style="{
              backgroundImage: `url(${jinx.secondIcon})`,
            }"
          ></span>
          <div class="role">
            <span class="name" v-if="jinx.title">{{ jinx.title }}</span>
            <span class="ability">{{ jinx.reason }}</span>
          </div>
        </li>
        <li></li>
        <li></li>
      </ul>
    </div>
  </Modal>
</template>

<script>
import Modal from "./Modal";
import { mapMutations, mapState } from "vuex";

export default {
  components: {
    Modal,
  },
  computed: {
    /**
     * Return a list of jinxes for display.
     * Prefer edition-level configured jinxes (from EditionsAdmin / editions.json),
     * falling back to the global hatred.json map when none are configured.
     * @returns {*[]} [{firstIcon, secondIcon, title, reason}]
     */
    jinxed: function () {
      const editionJinxes = Array.isArray(this.edition && this.edition.jinxes)
        ? this.edition.jinxes
            .filter((item) => typeof item === "string" && item.trim())
            .map((item) => item.trim())
        : [];
      if (editionJinxes.length) {
        return editionJinxes.map((entry) => this.parseEditionJinx(entry));
      }

      const jinxed = [];
      this.roles.forEach((role) => {
        if (this.jinxes.get(role.id)) {
          this.jinxes.get(role.id).forEach((reason, second) => {
            const secondRole = this.roles.get(second);
            if (secondRole) {
              jinxed.push({
                firstIcon: this.getRoleIcon(role),
                secondIcon: this.getRoleIcon(secondRole),
                title: `${role.name} 与 ${secondRole.name}`,
                reason,
              });
            }
          });
        }
      });
      return jinxed;
    },
    rolesGrouped: function () {
      const rolesGrouped = {};
      this.roles.forEach((role) => {
        if (!rolesGrouped[role.team]) {
          rolesGrouped[role.team] = [];
        }
        rolesGrouped[role.team].push(role);
      });
      delete rolesGrouped["traveler"];
      return rolesGrouped;
    },
    playersByRole: function () {
      const players = {};
      this.players.forEach(({ name, role }) => {
        if (role && role.id && role.team !== "traveler") {
          if (!players[role.id]) {
            players[role.id] = [];
          }
          players[role.id].push(name);
        }
      });
      return players;
    },
    ...mapState(["roles", "fabled", "modals", "edition", "grimoire", "jinxes"]),
    ...mapState("players", ["players"]),
  },
  methods: {
    getRoleIcon(role) {
      if (!role) return "";
      if (role.id) {
        try {
          return require("../../assets/icons/" + role.id + ".png");
        } catch (e) {
          // fallback to role.image below
        }
      }
      return role.image || "";
    },
    findRoleByLabel(label) {
      const key = String(label || "").trim();
      if (!key) return null;
      const lowerKey = key.toLowerCase();
      const pools = [this.roles, this.fabled];
      for (const pool of pools) {
        if (!pool || typeof pool.forEach !== "function") continue;
        let matched = null;
        pool.forEach((role) => {
          if (matched || !role) return;
          if (
            role.name === key ||
            (role.id && role.id.toLowerCase() === lowerKey)
          ) {
            matched = role;
          }
        });
        if (matched) return matched;
      }
      return null;
    },
    parseEditionJinx(entry) {
      const match = entry.match(/^([^：:]+)[：:]\s*(.*)$/);
      if (!match) {
        return {
          firstIcon: "",
          secondIcon: "",
          title: "",
          reason: entry,
        };
      }
      const rawTitle = match[1].trim();
      const reason = match[2].trim();
      const parts = rawTitle
        .split(/\s*(?:[&＆+＋]|与|和)\s*/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length === 2) {
        const first = this.findRoleByLabel(parts[0]);
        const second = this.findRoleByLabel(parts[1]);
        return {
          firstIcon: this.getRoleIcon(first),
          secondIcon: this.getRoleIcon(second),
          title: `${first ? first.name : parts[0]} 与 ${
            second ? second.name : parts[1]
          }`,
          reason,
        };
      }
      return {
        firstIcon: "",
        secondIcon: "",
        title: rawTitle,
        reason,
      };
    },
    teamName(team) {
      return (
        {
          townsfolk: "镇民",
          outsider: "外来者",
          minion: "爪牙",
          demon: "恶魔",
          traveler: "旅行者",
          fabled: "传奇角色",
        }[team] || team
      );
    },
    ...mapMutations(["toggleModal"]),
  },
};
</script>

<style lang="scss" scoped>
@import "../../vars.scss";

.toggle {
  position: absolute;
  left: 20px;
  top: 15px;
  cursor: pointer;
  &:hover {
    color: red;
  }
}

h3 {
  margin: 0 40px;
  svg {
    vertical-align: middle;
  }
}

.townsfolk {
  .name {
    color: $townsfolk;
  }
  aside {
    background: linear-gradient(-90deg, $townsfolk, transparent);
  }
}
.outsider {
  .name {
    color: $outsider;
  }
  aside {
    background: linear-gradient(-90deg, $outsider, transparent);
  }
}
.minion {
  .name {
    color: $minion;
  }
  aside {
    background: linear-gradient(-90deg, $minion, transparent);
  }
}
.demon {
  .name {
    color: $demon;
  }
  aside {
    background: linear-gradient(-90deg, $demon, transparent);
  }
}

.jinxed {
  .name {
    color: $fabled;
  }
  aside {
    background: linear-gradient(-90deg, $fabled, transparent);
  }
}

.team {
  display: flex;
  align-items: stretch;
  width: 100%;
  &:not(:last-child):after {
    content: " ";
    display: block;
    width: 25%;
    height: 1px;
    background: linear-gradient(90deg, #ffffffaa, transparent);
    position: absolute;
    left: 0;
    bottom: 0;
  }
  aside {
    width: 30px;
    display: flex;
    flex-grow: 0;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    align-content: center;
    overflow: hidden;
    text-shadow: 0 0 4px black;
  }

  h4 {
    text-transform: uppercase;
    text-align: center;
    transform: rotate(90deg);
    transform-origin: center;
    font-size: 80%;
  }

  &.jinxed {
    .icon {
      margin: 0 -5px;
    }
  }
}

ul {
  flex-grow: 1;
  display: flex;
  padding: 5px 0;

  li {
    display: flex;
    align-items: center;
    flex-grow: 1;
    width: 420px;
    .icon {
      width: 8vh;
      background-size: cover;
      background-position: 0 -5px;
      flex-shrink: 0;
      flex-grow: 0;
      &:after {
        content: " ";
        display: block;
        padding-top: 75%;
      }
    }
    .role {
      line-height: 80%;
      flex-grow: 1;
    }
    .name {
      font-weight: bold;
      font-size: 75%;
      display: block;
    }
    .player {
      color: #888;
      float: right;
      font-size: 60%;
    }
    .ability {
      font-size: 70%;
    }
  }
}

/** break into 1 column below 1200px **/
@media screen and (max-width: 1199.98px) {
  .modal {
    max-width: 60%;
  }
  ul {
    li {
      .icon {
        width: 6vh;
      }
      .role {
        line-height: 100%;
      }
      .name {
        font-size: 100%;
      }
      .player {
        font-size: 100%;
      }
      .ability {
        font-size: 90%;
      }
    }
  }
}

/** trim icon size on maximized one-column sheet **/
@media screen and (max-width: 991.98px) {
  .characters .modal.maximized ul li .icon {
    width: 5.1vh;
  }
}

/** hide players when town square is set to "public" **/
#townsquare.public ~ .characters .modal .player {
  display: none;
}
</style>
