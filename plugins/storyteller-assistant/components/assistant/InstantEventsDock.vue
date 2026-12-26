<template>
  <!-- Landscape Right-Side Instant Events Dock -->
  <aside
    v-if="
      storyteller.enabled &&
      !session.isSpectator &&
      !grimoire.isPublic &&
      !isVoting &&
      hasRightDockInstantEvents
    "
    class="instant-events-dock"
    :class="[
      `phase-${storyteller.phase}`,
      hubThemeClass,
      { 'is-collapsed': storyteller.collapsed },
    ]"
    aria-label="即时事件"
  >
    <div class="instant-events-dock-list">
      <button
        v-if="showRightDockArbitraryDeath"
        type="button"
        class="hub-top-arbitrary-btn"
        :class="{
          active: !storyteller.collapsed && isArbitraryDeathPanelActive,
          'needs-attention':
            (storyteller.collapsed || !isArbitraryDeathPanelActive) &&
            !arbitraryDeathWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isArbitraryDeathPanelActive &&
            arbitraryDeathWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isArbitraryDeathPanelActive
            ? currentStep
              ? '再次点击返回步骤'
              : '再次点击返回复核'
            : arbitraryDeathWindowInfo.handled
            ? '生死无常（本夜已处理）'
            : '生死无常（本夜尚未处理）'
        "
        :aria-label="
          !storyteller.collapsed && isArbitraryDeathPanelActive
            ? currentStep
              ? '生死无常（再次点击返回步骤）'
              : '生死无常（再次点击返回复核）'
            : arbitraryDeathWindowInfo.handled
            ? '生死无常（本夜已处理）'
            : '生死无常（本夜尚未处理）'
        "
        :aria-pressed="!storyteller.collapsed && isArbitraryDeathPanelActive"
        @click="$emit('toggle-arbitrary-death')"
      >
        <font-awesome-icon icon="bolt" />
        <span>生死无常</span>
        <span
          v-if="
            (storyteller.collapsed || !isArbitraryDeathPanelActive) &&
            !arbitraryDeathWindowInfo.handled
          "
          class="arbitrary-alert-dot"
          aria-hidden="true"
        ></span>
      </button>

      <button
        v-if="showRightDockSweetheart"
        type="button"
        class="hub-top-arbitrary-btn is-sweetheart"
        :class="{
          active: !storyteller.collapsed && isSweetheartPanelActive,
          'needs-attention':
            (storyteller.collapsed || !isSweetheartPanelActive) &&
            !sweetheartDeathWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isSweetheartPanelActive &&
            sweetheartDeathWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isSweetheartPanelActive
            ? isNight
              ? currentStep
                ? '再次点击返回步骤'
                : '再次点击返回复核'
              : '再次点击返回白天'
            : sweetheartDeathWindowInfo.handled
            ? '心上人死亡（已处理）'
            : '心上人死亡（待指派醉酒）'
        "
        :aria-label="
          !storyteller.collapsed && isSweetheartPanelActive
            ? isNight
              ? '心上人（再次点击返回夜晚）'
              : '心上人（再次点击返回白天）'
            : sweetheartDeathWindowInfo.handled
            ? '心上人死亡（已处理）'
            : '心上人死亡（待指派醉酒）'
        "
        :aria-pressed="!storyteller.collapsed && isSweetheartPanelActive"
        @click="$emit('toggle-sweetheart')"
      >
        <font-awesome-icon icon="heart-broken" />
        <span>心上人</span>
        <span
          v-if="
            (storyteller.collapsed || !isSweetheartPanelActive) &&
            !sweetheartDeathWindowInfo.handled
          "
          class="arbitrary-alert-dot"
          aria-hidden="true"
        ></span>
      </button>

      <button
        v-if="showRightDockKlutz"
        type="button"
        class="hub-top-arbitrary-btn is-sweetheart"
        :class="{
          active: !storyteller.collapsed && isKlutzPanelActive,
          'needs-attention':
            (storyteller.collapsed || !isKlutzPanelActive) &&
            !klutzDeathWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isKlutzPanelActive &&
            klutzDeathWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isKlutzPanelActive
            ? '再次点击返回白天'
            : klutzDeathWindowInfo.handled
            ? '呆瓜死亡（已处理）'
            : '呆瓜死亡（待公开选择）'
        "
        :aria-label="
          !storyteller.collapsed && isKlutzPanelActive
            ? '呆瓜（再次点击返回白天）'
            : klutzDeathWindowInfo.handled
            ? '呆瓜死亡（已处理）'
            : '呆瓜死亡（待公开选择）'
        "
        :aria-pressed="!storyteller.collapsed && isKlutzPanelActive"
        @click="$emit('toggle-klutz')"
      >
        <font-awesome-icon icon="dizzy" />
        <span>呆瓜</span>
        <span
          v-if="
            (storyteller.collapsed || !isKlutzPanelActive) &&
            !klutzDeathWindowInfo.handled
          "
          class="arbitrary-alert-dot"
          aria-hidden="true"
        ></span>
      </button>

      <button
        v-if="showRightDockMadness"
        type="button"
        class="hub-top-arbitrary-btn is-madness"
        :class="{
          active: !storyteller.collapsed && isMadnessPanelActive,
          'is-standby':
            (storyteller.collapsed || !isMadnessPanelActive) &&
            !madnessWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isMadnessPanelActive &&
            madnessWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isMadnessPanelActive
            ? isNight
              ? currentStep
                ? '再次点击返回步骤'
                : '再次点击返回复核'
              : '再次点击返回白天'
            : madnessWindowInfo.handled
            ? '疯狂处决（已触发）'
            : '疯狂处决（打破疯狂时点击）'
        "
        :aria-label="
          !storyteller.collapsed && isMadnessPanelActive
            ? isNight
              ? '疯狂处决（再次点击返回夜晚）'
              : '疯狂处决（再次点击返回白天）'
            : madnessWindowInfo.handled
            ? '疯狂处决（已触发）'
            : '疯狂处决（打破疯狂时点击）'
        "
        :aria-pressed="!storyteller.collapsed && isMadnessPanelActive"
        @click="$emit('toggle-madness')"
      >
        <font-awesome-icon icon="brain" />
        <span>疯狂处决</span>
      </button>

      <button
        v-if="showAlsaahirEvent"
        type="button"
        class="hub-top-arbitrary-btn is-artist"
        :class="{ active: isAlsaahirPanelActive, 'is-standby': !isAlsaahirPanelActive }"
        @click="$emit('toggle-alsaahir')"
      >
        <font-awesome-icon icon="question" />
        <span>戏法师</span>
      </button>
      <button
        v-if="showRightDockArtist"
        type="button"
        class="hub-top-arbitrary-btn is-artist"
        :class="{
          active: !storyteller.collapsed && isArtistPanelActive,
          'is-standby':
            (storyteller.collapsed || !isArtistPanelActive) &&
            !artistWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isArtistPanelActive &&
            artistWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isArtistPanelActive
            ? '再次点击返回白天'
            : artistWindowInfo.handled
            ? '艺术家（本局已提问）'
            : '艺术家（每局一次是非提问）'
        "
        :aria-label="
          !storyteller.collapsed && isArtistPanelActive
            ? '艺术家（再次点击返回白天）'
            : artistWindowInfo.handled
            ? '艺术家（本局已提问）'
            : '艺术家（每局一次是非提问）'
        "
        :aria-pressed="!storyteller.collapsed && isArtistPanelActive"
        @click="$emit('toggle-artist')"
      >
        <font-awesome-icon icon="palette" />
        <span>艺术家</span>
      </button>

      <button
        v-if="showRightDockAmnesiac"
        type="button"
        class="hub-top-arbitrary-btn is-artist"
        :class="{
          active: !storyteller.collapsed && isAmnesiacPanelActive,
          'is-standby':
            (storyteller.collapsed || !isAmnesiacPanelActive) &&
            !amnesiacWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isAmnesiacPanelActive &&
            amnesiacWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isAmnesiacPanelActive
            ? '再次点击返回白天'
            : amnesiacWindowInfo.handled
            ? '失忆者（今日已询问）'
            : '失忆者（每日一次能力询问）'
        "
        :aria-label="
          !storyteller.collapsed && isAmnesiacPanelActive
            ? '失忆者（再次点击返回白天）'
            : amnesiacWindowInfo.handled
            ? '失忆者（今日已询问）'
            : '失忆者（每日一次能力询问）'
        "
        :aria-pressed="!storyteller.collapsed && isAmnesiacPanelActive"
        @click="$emit('toggle-amnesiac')"
      >
        <font-awesome-icon icon="question" />
        <span>失忆者</span>
      </button>

      <button
        v-if="showRightDockDamsel"
        type="button"
        class="hub-top-arbitrary-btn is-sweetheart"
        :class="{
          active: !storyteller.collapsed && isDamselPanelActive,
          'is-standby':
            (storyteller.collapsed || !isDamselPanelActive) &&
            !damselGuessWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isDamselPanelActive &&
            damselGuessWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isDamselPanelActive
            ? '再次点击返回白天'
            : damselGuessWindowInfo.handled
            ? '落难少女（已猜测）'
            : '落难少女（爪牙公开猜测）'
        "
        :aria-pressed="!storyteller.collapsed && isDamselPanelActive"
        @click="$emit('toggle-damsel')"
      >
        <font-awesome-icon icon="crosshairs" />
        <span>落难少女</span>
      </button>

      <button
        v-if="showSlayerEvent"
        type="button"
        class="hub-top-arbitrary-btn is-slayer"
        :class="{
          active: !storyteller.collapsed && isSlayerPanelActive,
          'is-standby': !isSlayerPanelActive && !slayerWindowInfo.handled,
          'is-handled': slayerWindowInfo.handled,
        }"
        title="猎手"
        :aria-pressed="!storyteller.collapsed && isSlayerPanelActive"
        @click="$emit('toggle-slayer')"
      >
        <font-awesome-icon icon="crosshairs" />
        <span>猎手</span>
      </button>

      <button
        v-if="pendingDeathEvent"
        type="button"
        class="hub-top-arbitrary-btn is-madness"
        :class="{ active: !storyteller.collapsed }"
        @click="$store.commit('storyteller/setCollapsed', false)"
      >
        <font-awesome-icon icon="hand-point-right" />
        <span>{{ pendingDeathEvent.name }}</span>
      </button>
      <button
        v-if="showRightDockPsychopath"
        type="button"
        class="hub-top-arbitrary-btn is-madness"
        :class="{
          active: !storyteller.collapsed && isPsychopathPanelActive,
          'is-standby': storyteller.collapsed || !isPsychopathPanelActive,
        }"
        :title="
          !storyteller.collapsed && isPsychopathPanelActive
            ? '再次点击返回白天'
            : '精神病患者（提名开始前公开杀人）'
        "
        :aria-pressed="!storyteller.collapsed && isPsychopathPanelActive"
        @click="$emit('toggle-psychopath')"
      >
        <font-awesome-icon icon="skull-crossbones" />
        <span>精神病患者</span>
      </button>

      <button
        v-if="showRightDockBianlianshi"
        type="button"
        class="hub-top-arbitrary-btn is-sweetheart"
        :class="{
          active: !storyteller.collapsed && isBianlianshiPanelActive,
          'is-standby':
            (storyteller.collapsed || !isBianlianshiPanelActive) &&
            !bianlianshiWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isBianlianshiPanelActive &&
            bianlianshiWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isBianlianshiPanelActive
            ? '再次点击返回白天'
            : bianlianshiWindowInfo.handled
            ? '变脸师（已指定今晚能力）'
            : '变脸师（指定今晚获得的善良能力）'
        "
        :aria-pressed="!storyteller.collapsed && isBianlianshiPanelActive"
        @click="$emit('toggle-bianlianshi')"
      >
        <font-awesome-icon icon="theater-masks" />
        <span>变脸师</span>
      </button>

      <button
        v-if="showRightDockTinker"
        type="button"
        class="hub-top-arbitrary-btn is-sweetheart"
        :class="{
          active: !storyteller.collapsed && isTinkerPanelActive,
          'is-standby':
            (storyteller.collapsed || !isTinkerPanelActive) &&
            !tinkerWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isTinkerPanelActive &&
            tinkerWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isTinkerPanelActive
            ? isNight
              ? currentStep
                ? '再次点击返回步骤'
                : '再次点击返回复核'
              : '再次点击返回白天'
            : tinkerWindowInfo.handled
            ? '修补匠（已触发死亡）'
            : '修补匠（随时可能死亡）'
        "
        :aria-label="
          !storyteller.collapsed && isTinkerPanelActive
            ? isNight
              ? '修补匠（再次点击返回夜晚）'
              : '修补匠（再次点击返回白天）'
            : tinkerWindowInfo.handled
            ? '修补匠（已触发死亡）'
            : '修补匠（随时可能死亡）'
        "
        :aria-pressed="!storyteller.collapsed && isTinkerPanelActive"
        @click="$emit('toggle-tinker')"
      >
        <font-awesome-icon icon="wrench" />
        <span>修补匠</span>
      </button>

      <button
        v-if="showRightDockMoonchild"
        type="button"
        class="hub-top-arbitrary-btn is-sweetheart"
        :class="{
          active: !storyteller.collapsed && isMoonchildPanelActive,
          'needs-attention':
            (storyteller.collapsed || !isMoonchildPanelActive) &&
            !moonchildWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isMoonchildPanelActive &&
            moonchildWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isMoonchildPanelActive
            ? '再次点击返回白天'
            : moonchildWindowInfo.handled
            ? '月之子（已公开选择）'
            : '月之子（待公开选择）'
        "
        :aria-pressed="!storyteller.collapsed && isMoonchildPanelActive"
        @click="$emit('toggle-moonchild')"
      >
        <font-awesome-icon icon="moon" />
        <span>月之子</span>
        <span
          v-if="
            (storyteller.collapsed || !isMoonchildPanelActive) &&
            !moonchildWindowInfo.handled
          "
          class="arbitrary-alert-dot"
          aria-hidden="true"
        ></span>
      </button>

      <button
        v-if="showRightDockFisherman"
        type="button"
        class="hub-top-arbitrary-btn is-artist"
        :class="{
          active: !storyteller.collapsed && isFishermanPanelActive,
          'is-standby':
            (storyteller.collapsed || !isFishermanPanelActive) &&
            !fishermanWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isFishermanPanelActive &&
            fishermanWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isFishermanPanelActive
            ? '再次点击返回白天'
            : fishermanWindowInfo.handled
            ? '渔夫（本局已使用建议）'
            : '渔夫（每局一次获取建议）'
        "
        :aria-pressed="!storyteller.collapsed && isFishermanPanelActive"
        @click="$emit('toggle-fisherman')"
      >
        <font-awesome-icon icon="book-open" />
        <span>渔夫</span>
      </button>

      <button
        v-if="showRightDockGossip"
        type="button"
        class="hub-top-arbitrary-btn is-artist"
        :class="{
          active: !storyteller.collapsed && isGossipPanelActive,
          'is-standby':
            (storyteller.collapsed || !isGossipPanelActive) &&
            !gossipWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isGossipPanelActive &&
            gossipWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isGossipPanelActive
            ? '再次点击返回白天'
            : gossipWindowInfo.handled
            ? '造谣者（今日声明为真）'
            : '造谣者（记录公开声明）'
        "
        :aria-pressed="!storyteller.collapsed && isGossipPanelActive"
        @click="$emit('toggle-gossip')"
      >
        <font-awesome-icon icon="bullhorn" />
        <span>造谣者</span>
      </button>

      <button
        v-if="showRightDockGoblin"
        type="button"
        class="hub-top-arbitrary-btn is-madness"
        :class="{
          active: !storyteller.collapsed && isGoblinPanelActive,
          'is-standby':
            (storyteller.collapsed || !isGoblinPanelActive) &&
            !goblinWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isGoblinPanelActive &&
            goblinWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isGoblinPanelActive
            ? '再次点击返回白天'
            : goblinWindowInfo.handled
            ? '哥布林（已公开宣称）'
            : '哥布林（标记公开宣称）'
        "
        :aria-pressed="!storyteller.collapsed && isGoblinPanelActive"
        @click="$emit('toggle-goblin')"
      >
        <font-awesome-icon icon="mask" />
        <span>哥布林</span>
      </button>

      <button
        v-if="showRightDockMezepheles"
        type="button"
        class="hub-top-arbitrary-btn is-madness"
        :class="{
          active: !storyteller.collapsed && isMezephelesPanelActive,
          'is-standby':
            (storyteller.collapsed || !isMezephelesPanelActive) &&
            !mezephelesWindowInfo.handled,
          'is-handled':
            !storyteller.collapsed &&
            !isMezephelesPanelActive &&
            mezephelesWindowInfo.handled,
        }"
        :title="
          !storyteller.collapsed && isMezephelesPanelActive
            ? isNight
              ? currentStep
                ? '再次点击返回步骤'
                : '再次点击返回复核'
              : '再次点击返回白天'
            : mezephelesWindowInfo.used
            ? '灵言师（已转化邪恶）'
            : mezephelesWindowInfo.handled
            ? '灵言师（已标记说出秘密词）'
            : '灵言师（标记说出秘密词）'
        "
        :aria-pressed="!storyteller.collapsed && isMezephelesPanelActive"
        @click="$emit('toggle-mezepheles')"
      >
        <font-awesome-icon icon="key" />
        <span>灵言师</span>
      </button>
    </div>
  </aside>
</template>

<script>
import { mapGetters, mapState } from "vuex";

export default {
  name: "InstantEventsDock",
  props: {
    hubThemeClass: {
      type: String,
      default: "",
    },
    isVoting: {
      type: Boolean,
      default: false,
    },
    isNight: {
      type: Boolean,
      default: false,
    },
    showArbitraryDeathEvent: {
      type: Boolean,
      default: false,
    },
    showSweetheartEvent: {
      type: Boolean,
      default: false,
    },
    showKlutzEvent: {
      type: Boolean,
      default: false,
    },
    showMadnessEvent: {
      type: Boolean,
      default: false,
    },
    showAlsaahirEvent: {
      type: Boolean,
      default: false,
    },
    showArtistEvent: {
      type: Boolean,
      default: false,
    },
    showAmnesiacEvent: {
      type: Boolean,
      default: false,
    },
    showDamselEvent: {
      type: Boolean,
      default: false,
    },
    showSlayerEvent: Boolean,
    showPsychopathEvent: {
      type: Boolean,
      default: false,
    },
    showBianlianshiEvent: {
      type: Boolean,
      default: false,
    },
    showTinkerEvent: {
      type: Boolean,
      default: false,
    },
    showMoonchildEvent: {
      type: Boolean,
      default: false,
    },
    showFishermanEvent: {
      type: Boolean,
      default: false,
    },
    showGossipEvent: {
      type: Boolean,
      default: false,
    },
    showGoblinEvent: {
      type: Boolean,
      default: false,
    },
    showMezephelesEvent: {
      type: Boolean,
      default: false,
    },
    isBianlianshiPanelActive: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    ...mapState(["session", "grimoire"]),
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
      "isArtistPanelActive",
      "artistWindowInfo",
      "isAmnesiacPanelActive",
      "amnesiacWindowInfo",
      "isDamselPanelActive",
      "damselGuessWindowInfo",
      "isSlayerPanelActive",
      "slayerWindowInfo",
      "pendingDeathEvent",
      "isPsychopathPanelActive",
      "psychopathKillWindowInfo",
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
    ]),
    showRightDockArbitraryDeath() {
      return Boolean(
        this.showArbitraryDeathEvent &&
          (!this.storyteller.collapsed ||
            !this.arbitraryDeathWindowInfo.handled),
      );
    },
    showRightDockSweetheart() {
      return Boolean(
        this.showSweetheartEvent &&
          (!this.storyteller.collapsed ||
            !this.sweetheartDeathWindowInfo.handled),
      );
    },
    showRightDockKlutz() {
      return Boolean(
        this.showKlutzEvent &&
          (!this.storyteller.collapsed || !this.klutzDeathWindowInfo.handled),
      );
    },
    showRightDockMadness() {
      return Boolean(
        this.showMadnessEvent &&
          (!this.storyteller.collapsed || !this.madnessWindowInfo.handled),
      );
    },
    showRightDockArtist() {
      return Boolean(
        this.showArtistEvent &&
          (!this.storyteller.collapsed || !this.artistWindowInfo.handled),
      );
    },
    showRightDockAmnesiac() {
      return Boolean(
        this.showAmnesiacEvent &&
          (!this.storyteller.collapsed || !this.amnesiacWindowInfo.handled),
      );
    },
    showRightDockDamsel() {
      return Boolean(
        this.showDamselEvent &&
          (!this.storyteller.collapsed || !this.damselGuessWindowInfo.handled),
      );
    },
    showRightDockPsychopath() {
      return Boolean(this.showPsychopathEvent);
    },
    showRightDockBianlianshi() {
      return Boolean(this.showBianlianshiEvent);
    },
    showRightDockTinker() {
      return Boolean(
        this.showTinkerEvent &&
          (!this.storyteller.collapsed || !this.tinkerWindowInfo.handled),
      );
    },
    showRightDockMoonchild() {
      return Boolean(
        this.showMoonchildEvent &&
          (!this.storyteller.collapsed || !this.moonchildWindowInfo.handled),
      );
    },
    showRightDockFisherman() {
      return Boolean(
        this.showFishermanEvent &&
          (!this.storyteller.collapsed || !this.fishermanWindowInfo.handled),
      );
    },
    showRightDockGossip() {
      return Boolean(this.showGossipEvent);
    },
    showRightDockGoblin() {
      return Boolean(this.showGoblinEvent);
    },
    showRightDockMezepheles() {
      return Boolean(
        this.showMezephelesEvent &&
          (!this.storyteller.collapsed || !this.mezephelesWindowInfo.handled),
      );
    },
    hasRightDockInstantEvents() {
      return Boolean(
        this.showRightDockArbitraryDeath ||
          this.showRightDockSweetheart ||
          this.showRightDockKlutz ||
          this.showRightDockMadness ||
          this.showAlsaahirEvent ||
          this.showRightDockArtist ||
          this.showRightDockAmnesiac ||
          this.showRightDockDamsel ||
          this.showSlayerEvent ||
          this.pendingDeathEvent ||
          this.showRightDockPsychopath ||
          this.showRightDockBianlianshi ||
          this.showRightDockTinker ||
          this.showRightDockMoonchild ||
          this.showRightDockFisherman ||
          this.showRightDockGossip ||
          this.showRightDockGoblin ||
          this.showRightDockMezepheles,
      );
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

/* Landscape Right-Side Instant Events Dock (hidden on portrait / near-square) */
.instant-events-dock {
  display: none;
  position: fixed;
  top: 50%;
  right: clamp(8px, 1.4vw, 18px);
  transform: translateY(-50%);
  z-index: 46;
  min-width: 104px;
  max-width: 148px;
  flex-direction: column;
  gap: 7px;
  color: $ink;
  isolation: isolate;

  button {
    font-family: inherit;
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

@media (min-aspect-ratio: 6/5) {
  .instant-events-dock {
    display: flex;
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

  .instant-events-dock,
  .instant-events-dock * {
    transition: none !important;
  }
}
</style>
