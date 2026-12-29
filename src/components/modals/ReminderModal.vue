<template>
  <Modal
    class="reminders-modal"
    v-if="modals.reminder && availableReminders.length && players[playerIndex]"
    @close="toggleModal('reminder')"
  >
    <h3>选择提醒标记：</h3>
    <ul class="reminders">
      <li
        v-for="(reminder, rIndex) in availableReminders"
        class="reminder"
        :class="[reminder.role]"
        :key="reminder.role + ' ' + reminder.name"
        @click="addReminder(reminder)"
      >
        <span
          class="icon"
          :style="{
            backgroundImage: `url(${
              reminder.image && grimoire.isImageOptIn
                ? reminder.image
                : require(
                    '../../assets/icons/' +
                      (reminder.imageAlt || reminder.role) +
                      '.png',
                  )
            })`,
          }"
        ></span>
        <svg viewBox="0 0 150 150" class="reminder-text">
          <path
            d="M 18 78 A 57 57 0 0 0 132 78"
            :id="`modal-reminder-curve-${rIndex}`"
            fill="transparent"
          />
          <text
            width="150"
            text-anchor="middle"
            class="reminder-label"
            :font-size="reminderFontSize(reminder.name)"
          >
            <textPath
              :xlink:href="`#modal-reminder-curve-${rIndex}`"
              startOffset="50%"
            >
              {{ reminder.name }}
            </textPath>
          </text>
        </svg>
      </li>
    </ul>
  </Modal>
</template>

<script>
import Modal from "./Modal";
import { mapMutations, mapState } from "vuex";
import { hasDemonBluffs } from "../../teensyville";

/**
 * Helper function that maps a reminder name with a role-based object that provides necessary visual data.
 * @param role The role for which the reminder should be generated
 * @return {function(*): {image: string|string[]|string|*, role: *, name: *, imageAlt: string|*}}
 */
const mapReminder =
  ({ id, image, imageAlt }) =>
  (name) => ({
    role: id,
    image,
    imageAlt,
    name,
  });

const PERCEIVED_GLOBAL_REMINDERS = {
  drunk: ["是酒鬼", "Drunk"],
  marionette: ["是提线木偶", "Is the Marionette"],
  lunatic: ["是疯子", "Is the Lunatic"],
  wudaozhe: ["是悟道者", "Is the Wudaozhe"],
};

export default {
  components: { Modal },
  props: ["playerIndex"],
  computed: {
    availableReminders() {
      let reminders = [];
      const { players, bluffs } = this.$store.state.players;
      const allowBluffs = hasDemonBluffs({
        players,
        edition: this.$store.state.edition,
      });
      this.$store.state.roles.forEach((role) => {
        // add reminders from player roles and gained abilities
        if (
          players.some(
            (p) =>
              p.role.id === role.id ||
              (p.gainedRole && p.gainedRole.id === role.id),
          )
        ) {
          reminders = [...reminders, ...role.reminders.map(mapReminder(role))];
        }
        // add reminders from bluff/other roles
        else if (allowBluffs && bluffs.some((bluff) => bluff.id === role.id)) {
          reminders = [...reminders, ...role.reminders.map(mapReminder(role))];
        }
        // add global reminders
        if (role.remindersGlobal && role.remindersGlobal.length) {
          const currentPlayer = players[this.playerIndex];
          const hideSelfConvertedGlobal =
            Boolean(PERCEIVED_GLOBAL_REMINDERS[role.id]) &&
            currentPlayer?.role?.id === role.id;
          if (!hideSelfConvertedGlobal) {
            reminders = [
              ...reminders,
              ...role.remindersGlobal.map(mapReminder(role)),
            ];
          }
        }
      });
      // add fabled reminders
      this.$store.state.players.fabled.forEach((role) => {
        reminders = [...reminders, ...role.reminders.map(mapReminder(role))];
      });

      // add out of script traveler reminders
      this.$store.state.otherTravelers.forEach((role) => {
        if (
          players.some(
            (p) =>
              p.role.id === role.id ||
              (p.gainedRole && p.gainedRole.id === role.id),
          )
        ) {
          reminders = [...reminders, ...role.reminders.map(mapReminder(role))];
        }
      });

      reminders.push({ role: "good", name: "善良" });
      reminders.push({ role: "evil", name: "邪恶" });
      reminders.push({ role: "custom", name: "自定义备注" });
      return reminders;
    },
    ...mapState(["modals", "grimoire"]),
    ...mapState("players", ["players"]),
  },
  methods: {
    reminderFontSize(name) {
      const len = (name || "").length;
      if (len <= 2) return 24;
      if (len <= 4) return 22;
      if (len <= 5) return 20;
      if (len <= 7) return 18;
      return 15;
    },
    isPerceivedGlobalReminder(reminder) {
      const fallbackNames =
        reminder && PERCEIVED_GLOBAL_REMINDERS[reminder.role];
      if (!fallbackNames) return false;
      const targetRole = this.$store.state.roles.get(reminder.role);
      const globalNames = targetRole?.remindersGlobal || [];
      return (
        globalNames.includes(reminder.name) ||
        fallbackNames.includes(reminder.name)
      );
    },
    isLilMonstaHolderReminder(reminder) {
      if (!reminder || reminder.role !== "lilmonsta") return false;
      const lilMonstaRole = this.$store.state.roles.get("lilmonsta");
      const globalName = lilMonstaRole?.remindersGlobal?.[0];
      return (
        reminder.effect === "isLilMonsta" ||
        reminder.storytellerKey === "lilmonsta-0" ||
        (Boolean(globalName) && reminder.name === globalName) ||
        ["Is the Demon", "是恶魔"].includes(reminder.name)
      );
    },
    addReminder(reminder) {
      const player = this.$store.state.players.players[this.playerIndex];
      if (this.isPerceivedGlobalReminder(reminder)) {
        this.$store.dispatch("applyPerceivedRoleReminder", {
          playerIndex: this.playerIndex,
          roleId: reminder.role,
        });
        this.$store.commit("toggleModal", "reminder");
        return;
      }
      if (this.isLilMonstaHolderReminder(reminder)) {
        this.$store.dispatch("transferLilMonstaHolder", {
          targetIndex: this.playerIndex,
        });
        this.$store.commit("toggleModal", "reminder");
        return;
      }
      let value;
      if (reminder.role === "custom") {
        const name = prompt("请输入自定义提醒内容");
        if (!name) return;
        value = [...player.reminders, { role: "custom", name }];
      } else {
        value = [...player.reminders, reminder];
      }
      this.$store.commit("players/update", {
        player,
        property: "reminders",
        value,
      });
      this.$store.commit("toggleModal", "reminder");
    },
    ...mapMutations(["toggleModal"]),
  },
};
</script>

<style scoped lang="scss">
ul.reminders .reminder {
  background: url("../../assets/reminder-purple.svg") center center;
  background-size: 100%;
  width: clamp(44px, min(14vh, 14vw), 100px);
  height: clamp(44px, min(14vh, 14vw), 100px);
  flex-shrink: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  margin: 1%;

  border-radius: 50%;
  border: 1.5px solid rgba(18, 8, 24, 0.9);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.65);
  cursor: pointer;
  line-height: 100%;
  transition: transform 500ms ease;

  .icon {
    position: absolute;
    top: 2%;
    width: 82%;
    height: 82%;
    background-size: 100%;
    background-position: center 20%;
    background-repeat: no-repeat;
  }

  .reminder-text {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;

    .reminder-label {
      fill: #f0d8a0;
      font-weight: 600;
      letter-spacing: 1px;
      stroke: rgba(18, 8, 22, 0.85);
      stroke-width: 2.6px;
      paint-order: stroke fill;
      stroke-linejoin: round;
    }
  }

  &:hover {
    transform: scale(1.2);
  }
}
</style>
