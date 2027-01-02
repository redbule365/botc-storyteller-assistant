<template>
  <li
    :style="zoom"
    :class="{
      'menu-open': isMenuOpen,
      'lilmonsta-holder': isHoldingLilMonsta,
      'lilmonsta-catching': isCatchingLilMonsta,
      'status-fx-active': Boolean(
        (pluginStatusEffect && pluginStatusEffect.transient) ||
          pluginKillEffect ||
          pluginRevivalEffect ||
          pluginTokenEffect ||
          (pluginFakeDeathEffect && pluginFakeDeathEffect.transient),
      ),
    }"
  >
    <div
      ref="player"
      class="player"
      :data-player-index="index"
      :style="pluginPlayerStyles"
      :class="[
        {
          dead: player.isDead,
          marked: session.markedPlayer === index,
          'no-vote': player.isVoteless,
          you: session.sessionId && player.id && player.id === session.playerId,
          'vote-yes': session.votes[index],
          'vote-lock': voteLocked,
        },
        pluginPlayerClasses,
        displayedRole.team,
      ]"
    >
      <div class="shroud" @click="toggleStatus()">
        <span
          v-if="pluginFakeDeathEffect"
          class="fake-death-shroud"
          :class="[`is-${pluginFakeDeathEffect.alignment}`]"
          aria-hidden="true"
        ></span>
        <span
          v-if="pluginRevivalEffect"
          :key="`revival-shroud-${pluginRevivalEffect.seq}`"
          class="revival-shroud"
          aria-hidden="true"
        ></span>
      </div>
      <div class="life" @click="toggleStatus()"></div>

      <div
        class="night-order first"
        v-if="nightOrder.get(player).first && grimoire.isNightOrder"
      >
        <em>{{ nightOrder.get(player).first }}</em>
        <span v-if="effectiveNightRole.firstNightReminder">{{
          effectiveNightRole.firstNightReminder
        }}</span>
      </div>
      <div
        class="night-order other"
        v-if="nightOrder.get(player).other && grimoire.isNightOrder"
      >
        <em>{{ nightOrder.get(player).other }}</em>
        <span v-if="effectiveNightRole.otherNightReminder">{{
          effectiveNightRole.otherNightReminder
        }}</span>
      </div>

      <transition
        name="role-change"
        mode="out-in"
        type="transition"
        :css="isPluginRoleChanging"
      >
        <Token
          :key="displayedRole.id"
          :role="displayedRole"
          :alignment="effectiveAlignment"
          @set-role="handleTokenClick"
        />
      </transition>

      <transition :name="lilMonstaTransitionName">
        <div
          v-if="isHoldingLilMonsta"
          class="lilmonsta-perch"
          :class="{
            'is-draggable': canDragLilMonsta,
            'is-hovered': isHoveringLilMonsta && !isDraggingLilMonsta,
            'is-pinched': isPinchingLilMonsta && !isDraggingLilMonsta,
            'is-dragging': isDraggingLilMonsta,
          }"
        >
          <img
            class="lilmonsta-perch-icon"
            :src="lilMonstaIconUrl"
            :alt="lilMonstaRoleInfo.name"
            draggable="false"
          />
          <span
            v-if="canDragLilMonsta"
            class="lilmonsta-drag-handle"
            @pointerenter="isHoveringLilMonsta = true"
            @pointerleave="isHoveringLilMonsta = false"
            @pointerdown.stop="onLilMonstaPointerDown"
            @click.stop
          ></span>
          <div
            v-if="lilMonstaRoleInfo.ability"
            class="lilmonsta-tooltip"
            aria-hidden="true"
          >
            <div class="lilmonsta-tooltip-header">
              <img
                class="lilmonsta-tooltip-icon"
                :src="lilMonstaIconUrl"
                alt=""
                draggable="false"
              />
              <div class="lilmonsta-tooltip-title">
                <strong>{{ lilMonstaRoleInfo.name }}</strong>
                <span class="lilmonsta-tooltip-hint">拖动可更换照看者</span>
              </div>
            </div>
            <p class="lilmonsta-tooltip-body">
              {{ lilMonstaRoleInfo.ability }}
            </p>
          </div>
        </div>
      </transition>

      <transition name="status-badge">
        <div
          v-if="pluginStatusEffect && pluginStatusEffect.persistent"
          :key="pluginStatusEffect.persistent"
          class="status-corner-badge"
          :class="[`is-${pluginStatusEffect.persistent}`]"
          :title="pluginStatusEffect.persistentLabel"
        >
          <template v-if="pluginStatusEffect.persistentIcon === 'both'">
            <span class="status-split-half is-tl">
              <font-awesome-icon
                :icon="pluginStatusEffect.persistentPoisonIcon || 'flask'"
                class="status-badge-icon"
              />
            </span>
            <span class="status-split-half is-br">
              <font-awesome-icon icon="beer" class="status-badge-icon" />
            </span>
            <span class="status-split-seam" aria-hidden="true"></span>
          </template>
          <font-awesome-icon
            v-else-if="pluginStatusEffect.persistentIcon"
            :icon="pluginStatusEffect.persistentIcon"
            class="status-badge-icon"
          />
          <span v-else class="status-badge-glyph">{{
            pluginStatusEffect.persistentGlyph
          }}</span>
        </div>
      </transition>

      <transition name="vote-order-badge">
        <div
          v-if="pluginVoteOrder"
          class="vote-order-badge"
          :title="`第 ${pluginVoteOrder} 票`"
        >
          {{ pluginVoteOrder }}
        </div>
      </transition>

      <div
        v-if="pluginStatusEffect && pluginStatusEffect.transient"
        :key="`status-fx-${pluginStatusEffect.transient.seq}`"
        class="status-change-fx"
        :class="[`fx-${pluginStatusEffect.transient.status}`]"
        aria-hidden="true"
      >
        <span class="status-fx-ring"></span>
      </div>

      <div
        v-if="
          pluginFakeDeathEffect &&
          pluginFakeDeathEffect.transient &&
          (pluginFakeDeathEffect.transient.stage === 'reveal-fake' ||
            pluginFakeDeathEffect.transient.stage === 'direct-fake')
        "
        :key="`fake-death-fx-${pluginFakeDeathEffect.transient.seq}`"
        class="fake-death-fx"
        :class="[`is-${pluginFakeDeathEffect.alignment}`]"
        aria-hidden="true"
      >
        <span class="fake-death-fx-ring"></span>
      </div>

      <div
        v-if="pluginRevivalEffect"
        :key="`revival-fx-${pluginRevivalEffect.seq}`"
        class="revival-fx"
        aria-hidden="true"
      >
        <svg
          class="revival-fx-svg"
          viewBox="0 0 170 170"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient
              :id="`revival-beam-${pluginRevivalEffect.seq}`"
              x1="85"
              y1="148"
              x2="85"
              y2="12"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stop-color="#ffd873" stop-opacity="0" />
              <stop offset="35%" stop-color="#ffe7a3" stop-opacity="0.62" />
              <stop offset="72%" stop-color="#fff8de" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
            </linearGradient>
            <radialGradient
              :id="`revival-glow-${pluginRevivalEffect.seq}`"
              cx="50%"
              cy="50%"
              r="50%"
            >
              <stop offset="0%" stop-color="#fff6d6" stop-opacity="0.7" />
              <stop offset="58%" stop-color="#f5c768" stop-opacity="0.24" />
              <stop offset="100%" stop-color="#f5c768" stop-opacity="0" />
            </radialGradient>
          </defs>
          <path
            class="revival-beam"
            d="M52 142 L64 16 L106 16 L118 142 Z"
            :fill="`url(#revival-beam-${pluginRevivalEffect.seq})`"
          />
          <circle
            class="revival-ring-inner"
            cx="85"
            cy="85"
            r="50"
            :fill="`url(#revival-glow-${pluginRevivalEffect.seq})`"
            stroke="#fff2c2"
            stroke-width="1.6"
            stroke-dasharray="10 7"
          />
          <circle
            class="revival-ring-main"
            cx="85"
            cy="85"
            r="56"
            stroke="#f7cf72"
            stroke-width="3.6"
          />
          <g>
            <circle
              class="revival-mote mote-1"
              cx="62"
              cy="96"
              r="3"
              fill="#fff6d1"
            />
            <circle
              class="revival-mote mote-2"
              cx="108"
              cy="102"
              r="2.6"
              fill="#ffd978"
            />
            <circle
              class="revival-mote mote-3"
              cx="84"
              cy="90"
              r="3.4"
              fill="#ffffff"
            />
            <circle
              class="revival-mote mote-4"
              cx="54"
              cy="78"
              r="2.2"
              fill="#f7c85c"
            />
            <circle
              class="revival-mote mote-5"
              cx="114"
              cy="82"
              r="2.4"
              fill="#fff2c2"
            />
            <circle
              class="revival-mote mote-6"
              cx="76"
              cy="108"
              r="2.5"
              fill="#ffe18c"
            />
          </g>
        </svg>
      </div>

      <div
        v-if="pluginTokenEffect"
        :key="`token-fx-${pluginTokenEffect.seq}`"
        class="token-fx"
        :class="[`is-${pluginTokenEffect.type}`]"
        aria-hidden="true"
      >
        <svg
          v-if="pluginTokenEffect.type === 'pithag-transform'"
          class="token-fx-svg pithag-fx-svg"
          viewBox="0 0 180 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient
              :id="`pithag-mist-${pluginTokenEffect.seq}`"
              cx="50%"
              cy="56%"
              r="52%"
            >
              <stop offset="0%" stop-color="#ff5a67" stop-opacity="0.92" />
              <stop offset="46%" stop-color="#9e0814" stop-opacity="0.78" />
              <stop offset="78%" stop-color="#5a040c" stop-opacity="0.46" />
              <stop offset="100%" stop-color="#2b0205" stop-opacity="0" />
            </radialGradient>
            <filter
              :id="`pithag-glow-${pluginTokenEffect.seq}`"
              x="-30%"
              y="-30%"
              width="160%"
              height="160%"
            >
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g class="pithag-mist">
            <circle
              cx="90"
              cy="94"
              r="60"
              :fill="`url(#pithag-mist-${pluginTokenEffect.seq})`"
            />
            <circle cx="66" cy="102" r="30" fill="#8f0b17" opacity="0.48" />
            <circle cx="114" cy="98" r="28" fill="#6b0610" opacity="0.45" />
            <circle cx="92" cy="76" r="26" fill="#c81e2b" opacity="0.38" />
          </g>
          <circle
            class="pithag-sigil-ring"
            cx="90"
            cy="90"
            r="56"
            stroke="#ff8a93"
            stroke-width="2.4"
            stroke-dasharray="10 6"
          />
          <circle
            class="pithag-sigil-ring-inner"
            cx="90"
            cy="90"
            r="48"
            stroke="#f3dca8"
            stroke-width="1.4"
            stroke-dasharray="6 10"
          />
          <g :filter="`url(#pithag-glow-${pluginTokenEffect.seq})`">
            <circle class="pithag-bubble b-1" cx="70" cy="120" r="4.8" fill="#ff7a84" />
            <circle class="pithag-bubble b-2" cx="108" cy="124" r="4" fill="#fca5a5" />
            <circle class="pithag-bubble b-3" cx="88" cy="128" r="5.4" fill="#ef4444" />
            <circle class="pithag-bubble b-4" cx="102" cy="116" r="3.4" fill="#ffd0d4" />
            <circle class="pithag-bubble b-5" cx="78" cy="112" r="3.8" fill="#f3dca8" />
            <circle class="pithag-bubble b-6" cx="94" cy="118" r="3" fill="#ff4554" />
          </g>
        </svg>
        <svg
          v-else-if="pluginTokenEffect.type === 'witch-curse'"
          class="token-fx-svg witch-curse-fx-svg"
          viewBox="0 0 180 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient
              :id="`witch-curse-aura-${pluginTokenEffect.seq}`"
              cx="50%"
              cy="50%"
              r="52%"
            >
              <stop offset="56%" stop-color="#9e0814" stop-opacity="0" />
              <stop offset="80%" stop-color="#dc2626" stop-opacity="0.52" />
              <stop offset="100%" stop-color="#450308" stop-opacity="0" />
            </radialGradient>
            <filter
              :id="`witch-curse-glow-${pluginTokenEffect.seq}`"
              x="-35%"
              y="-35%"
              width="170%"
              height="170%"
            >
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <circle
            class="witch-curse-aura"
            cx="90"
            cy="90"
            r="68"
            :fill="`url(#witch-curse-aura-${pluginTokenEffect.seq})`"
          />
          <g :filter="`url(#witch-curse-glow-${pluginTokenEffect.seq})`">
            <path
              class="witch-curse-vine vine-1"
              d="M 90 30 A 60 60 0 1 0 150 90 A 56 56 0 0 0 96 34"
              stroke="#e31926"
              stroke-width="3.2"
              stroke-linecap="round"
            />
            <path
              class="witch-curse-vine vine-2"
              d="M 90 150 A 60 60 0 1 1 30 90 A 56 56 0 0 1 84 146"
              stroke="#ff7a84"
              stroke-width="2.1"
              stroke-dasharray="10 6"
              stroke-linecap="round"
            />
          </g>
          <g
            class="witch-curse-sigil"
            :filter="`url(#witch-curse-glow-${pluginTokenEffect.seq})`"
          >
            <path
              d="M68 42 Q90 24 112 42 Q90 60 68 42 Z"
              fill="#3d050a"
              stroke="#ff8a93"
              stroke-width="2"
            />
            <circle cx="90" cy="42" r="6.8" fill="#dc2626" />
            <ellipse cx="90" cy="42" rx="2.2" ry="5.5" fill="#1a0204" />
            <circle cx="87.8" cy="39.8" r="1.4" fill="#ffe4e6" />
          </g>
          <circle
            class="witch-curse-ripple"
            cx="90"
            cy="90"
            r="56"
            stroke="#ff5b69"
            stroke-width="2"
          />
        </svg>
      </div>

      <div
        v-if="pluginKillEffect"
        :key="`demon-kill-fx-${pluginKillEffect.seq}`"
        class="demon-kill-fx"
        :class="[
          `is-${pluginKillEffect.stage}`,
          `is-${pluginKillEffect.variant || 'claw'}`,
        ]"
        aria-hidden="true"
      >
        <svg
          v-if="pluginKillEffect.variant === 'shot'"
          class="shot-impact"
          viewBox="0 0 128 128"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <radialGradient
              :id="`shot-vig-${pluginKillEffect.seq}`"
              cx="50%"
              cy="50%"
              r="50%"
            >
              <stop offset="48%" stop-color="#6e050d" stop-opacity="0" />
              <stop offset="86%" stop-color="#7c0711" stop-opacity="0.52" />
              <stop offset="100%" stop-color="#2a0206" stop-opacity="0.82" />
            </radialGradient>
            <radialGradient
              :id="`shot-flash-${pluginKillEffect.seq}`"
              cx="50%"
              cy="50%"
              r="50%"
            >
              <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
              <stop offset="32%" stop-color="#fff0b8" stop-opacity="0.96" />
              <stop offset="68%" stop-color="#e55a24" stop-opacity="0.62" />
              <stop offset="100%" stop-color="#9e0c18" stop-opacity="0" />
            </radialGradient>
            <radialGradient
              :id="`shot-scorch-${pluginKillEffect.seq}`"
              cx="50%"
              cy="50%"
              r="50%"
            >
              <stop offset="0%" stop-color="#070304" stop-opacity="1" />
              <stop offset="44%" stop-color="#190508" stop-opacity="0.96" />
              <stop offset="66%" stop-color="#691216" stop-opacity="0.85" />
              <stop offset="84%" stop-color="#d49348" stop-opacity="0.32" />
              <stop offset="100%" stop-color="#1a0406" stop-opacity="0" />
            </radialGradient>
            <radialGradient
              :id="`shot-smoke-${pluginKillEffect.seq}`"
              cx="50%"
              cy="50%"
              r="50%"
            >
              <stop offset="0%" stop-color="#d8d2cb" stop-opacity="0.55" />
              <stop offset="55%" stop-color="#8c8480" stop-opacity="0.28" />
              <stop offset="100%" stop-color="#4a4448" stop-opacity="0" />
            </radialGradient>
            <filter
              :id="`shot-glow-${pluginKillEffect.seq}`"
              x="-40%"
              y="-40%"
              width="180%"
              height="180%"
            >
              <feGaussianBlur stdDeviation="2.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <circle
            class="shot-vignette"
            cx="64"
            cy="64"
            r="50"
            :fill="`url(#shot-vig-${pluginKillEffect.seq})`"
          />
          <g
            class="shot-sight"
            stroke="#f6d58e"
            stroke-width="1.5"
            fill="none"
          >
            <circle
              cx="66"
              cy="61"
              r="24"
              stroke-dasharray="10 6"
              opacity="0.92"
            />
            <circle cx="66" cy="61" r="14" stroke-width="0.9" opacity="0.7" />
            <path
              d="M66 30 V43 M66 79 V92 M35 61 H48 M84 61 H97"
              stroke-linecap="round"
            />
          </g>
          <g class="shot-wave">
            <circle
              cx="66"
              cy="61"
              r="24"
              stroke="#b31222"
              stroke-width="4.2"
              opacity="0.82"
            />
            <circle
              cx="66"
              cy="61"
              r="28"
              stroke="#f7d688"
              stroke-width="1.3"
              opacity="0.9"
            />
          </g>
          <g
            class="shot-cracks"
            stroke="#220709"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M66 61 L55 48 L47 45" stroke-width="1.8" />
            <path d="M66 61 L79 49 L86 42" stroke-width="1.6" />
            <path d="M66 61 L83 65 L92 71" stroke-width="1.7" />
            <path d="M66 61 L69 78 L64 89" stroke-width="1.5" />
            <path d="M66 61 L50 69 L41 77" stroke-width="1.6" />
            <path d="M66 61 L62 44 L64 36" stroke-width="1.2" opacity="0.8" />
            <path
              d="M55 48 L50 53 M79 49 L85 52 M50 69 L48 62"
              stroke-width="1"
              opacity="0.72"
            />
          </g>
          <g class="shot-blood" fill="#9c0d1b">
            <path
              d="M66 61 C56 54, 46 47, 39 40 C47 44, 57 50, 66 61 Z"
              opacity="0.88"
            />
            <path
              d="M66 61 C76 52, 85 45, 93 38 C87 48, 78 55, 66 61 Z"
              opacity="0.86"
            />
            <path
              d="M66 61 C78 65, 88 70, 96 78 C85 73, 75 68, 66 61 Z"
              opacity="0.84"
            />
            <path
              d="M66 61 C57 71, 49 79, 41 88 C51 80, 59 71, 66 61 Z"
              opacity="0.82"
            />
            <circle cx="37" cy="48" r="2.6" fill="#b51222" />
            <circle cx="94" cy="52" r="2.2" fill="#b51222" />
            <circle cx="84" cy="86" r="2.8" fill="#850814" />
            <circle cx="48" cy="88" r="2.1" fill="#a80f1e" />
            <circle cx="69" cy="31" r="1.9" fill="#b51222" />
            <ellipse
              cx="98"
              cy="65"
              rx="3.2"
              ry="1.6"
              transform="rotate(18 98 65)"
              fill="#8f0a17"
            />
            <ellipse
              cx="34"
              cy="68"
              rx="2.8"
              ry="1.4"
              transform="rotate(-24 34 68)"
              fill="#9c0d1b"
            />
          </g>
          <g class="shot-hole">
            <circle
              cx="66"
              cy="61"
              r="16.5"
              :fill="`url(#shot-scorch-${pluginKillEffect.seq})`"
            />
            <path
              d="M66 51.5 L70 54 L74.5 54.5 L74 59 L76 63.5 L71.8 66.5 L69 70.5 L64.5 69 L60 70 L58.5 65.2 L55.5 61.5 L58.5 57.5 L60.5 53 Z"
              fill="#0b0305"
              stroke="#c96f34"
              stroke-width="1.15"
              stroke-opacity="0.72"
            />
            <circle cx="66" cy="61" r="5.6" fill="#040102" />
            <circle cx="64.5" cy="59.5" r="2.1" fill="#2d090d" opacity="0.55" />
          </g>
          <g
            class="shot-sparks"
            stroke="#ffe49e"
            stroke-linecap="round"
            :filter="`url(#shot-glow-${pluginKillEffect.seq})`"
          >
            <path d="M55 51 L43 41" stroke-width="2" />
            <path d="M77 50 L89 39" stroke-width="1.8" />
            <path d="M79 65 L95 70" stroke-width="2" />
            <path d="M62 74 L56 89" stroke-width="1.7" />
            <path d="M52 63 L36 66" stroke-width="1.8" />
            <path d="M70 48 L74 33" stroke-width="1.5" />
            <circle cx="40" cy="39" r="1.4" fill="#fff7d6" stroke="none" />
            <circle cx="96" cy="72" r="1.3" fill="#fff7d6" stroke="none" />
            <circle cx="91" cy="37" r="1.2" fill="#ffd479" stroke="none" />
          </g>
          <g class="shot-smoke">
            <ellipse
              cx="66"
              cy="58"
              rx="11"
              ry="8"
              :fill="`url(#shot-smoke-${pluginKillEffect.seq})`"
            />
            <path
              d="M65 58 C61 50, 71 45, 67 36 C64 30, 70 25, 73 20"
              stroke="#d5cfc6"
              stroke-width="3.4"
              stroke-linecap="round"
              opacity="0.38"
              :filter="`url(#shot-glow-${pluginKillEffect.seq})`"
            />
          </g>
          <g
            class="shot-flash"
            :filter="`url(#shot-glow-${pluginKillEffect.seq})`"
          >
            <circle
              cx="66"
              cy="61"
              r="24"
              :fill="`url(#shot-flash-${pluginKillEffect.seq})`"
            />
            <path
              d="M66 34 L69.5 55 L89 48 L72 60 L87 75 L69 65 L64 87 L62.5 65.5 L42 71 L59.5 59.5 L46 44 L63 55 Z"
              fill="#fff9e2"
            />
          </g>
        </svg>
        <template v-else-if="pluginKillEffect.variant === 'blade'">
          <span class="blade-impact-vignette"></span>
          <svg
            class="blade-kill-slash"
            viewBox="0 0 144 144"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient
                :id="`blade-steel-${pluginKillEffect.seq}`"
                x1="158"
                y1="-14"
                x2="-14"
                y2="158"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0" />
                <stop offset="22%" stop-color="#ffffff" />
                <stop offset="52%" stop-color="#e4f3ff" />
                <stop offset="80%" stop-color="#8ecbff" />
                <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
              </linearGradient>
              <linearGradient
                :id="`blade-aura-${pluginKillEffect.seq}`"
                x1="154"
                y1="-10"
                x2="-10"
                y2="154"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#b8e2ff" stop-opacity="0" />
                <stop offset="30%" stop-color="#d8f0ff" stop-opacity="0.95" />
                <stop offset="68%" stop-color="#ff3848" stop-opacity="0.72" />
                <stop offset="100%" stop-color="#7a040e" stop-opacity="0" />
              </linearGradient>
              <linearGradient
                :id="`blade-blood-${pluginKillEffect.seq}`"
                x1="126"
                y1="18"
                x2="18"
                y2="126"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#480208" stop-opacity="0.15" />
                <stop offset="24%" stop-color="#e31926" />
                <stop offset="54%" stop-color="#ff303e" />
                <stop offset="82%" stop-color="#9e0814" />
                <stop offset="100%" stop-color="#2e0105" stop-opacity="0.1" />
              </linearGradient>
              <filter
                :id="`blade-glow-${pluginKillEffect.seq}`"
                x="-40%"
                y="-40%"
                width="180%"
                height="180%"
              >
                <feGaussianBlur stdDeviation="3.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <mask :id="`blade-sweep-mask-${pluginKillEffect.seq}`">
                <rect
                  class="blade-sweep-wipe"
                  x="-32"
                  y="-32"
                  width="208"
                  height="208"
                  fill="#fff"
                />
              </mask>
            </defs>
            <!-- Expanding shockwave ring -->
            <circle
              class="blade-shock-ring"
              cx="72"
              cy="72"
              r="42"
              stroke="#e8f5ff"
              stroke-width="2.2"
            />
            <!-- Deep tapered crimson gash that rips open after steel flash -->
            <g class="blade-blood-gash">
              <path
                d="M 130 14 C 102 36, 76 62, 14 130 C 44 106, 78 72, 130 14 Z"
                :fill="`url(#blade-blood-${pluginKillEffect.seq})`"
              />
              <path
                d="M 122 22 C 96 44, 70 70, 22 122 C 48 98, 76 70, 122 22 Z"
                fill="#260104"
                opacity="0.88"
              />
            </g>
            <!-- Razor-tapered sweeping steel blade silhouette (overshoots token) -->
            <g
              class="blade-steel-sweep"
              :mask="`url(#blade-sweep-mask-${pluginKillEffect.seq})`"
              :filter="`url(#blade-glow-${pluginKillEffect.seq})`"
            >
              <path
                d="M 164 -20 C 122 14, 78 58, -20 164 C 24 128, 78 74, 164 -20 Z"
                :fill="`url(#blade-aura-${pluginKillEffect.seq})`"
              />
              <path
                class="blade-steel-flash"
                d="M 162 -18 L -18 162"
                :stroke="`url(#blade-steel-${pluginKillEffect.seq})`"
                stroke-width="7.5"
                stroke-linecap="round"
                stroke-dasharray="260"
                stroke-dashoffset="265"
              />
            </g>
            <!-- High-velocity directional sparks & blood spray streaks -->
            <g class="blade-streaks">
              <path
                class="blade-streak streak-1"
                d="M 28 116 L 6 138"
                stroke="#ff2b3a"
                stroke-width="2.8"
                stroke-linecap="round"
              />
              <path
                class="blade-streak streak-2"
                d="M 38 122 L 18 142"
                stroke="#fff4f4"
                stroke-width="1.8"
                stroke-linecap="round"
              />
              <path
                class="blade-streak streak-3"
                d="M 22 104 L 4 120"
                stroke="#d61220"
                stroke-width="2.2"
                stroke-linecap="round"
              />
              <path
                class="blade-streak streak-4"
                d="M 114 26 L 134 6"
                stroke="#dff2ff"
                stroke-width="2"
                stroke-linecap="round"
              />
            </g>
            <!-- Blinding center cross-glint -->
            <g
              class="blade-impact-spark"
              :filter="`url(#blade-glow-${pluginKillEffect.seq})`"
            >
              <path
                d="M72 40 L75.2 68.8 L104 72 L75.2 75.2 L72 104 L68.8 75.2 L40 72 L68.8 68.8 Z"
                fill="#ffffff"
              />
            </g>
          </svg>
        </template>
        <template v-else-if="pluginKillEffect.variant === 'axe'">
          <span class="axe-impact-vignette"></span>
          <svg
            class="axe-kill-slash"
            viewBox="0 0 144 144"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient
                :id="`axe-aura-${pluginKillEffect.seq}`"
                x1="72"
                y1="-18"
                x2="72"
                y2="162"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#e2e8f0" stop-opacity="0" />
                <stop offset="26%" stop-color="#f1f5f9" stop-opacity="0.95" />
                <stop offset="64%" stop-color="#e31926" stop-opacity="0.82" />
                <stop offset="100%" stop-color="#5a030a" stop-opacity="0" />
              </linearGradient>
              <linearGradient
                :id="`axe-core-${pluginKillEffect.seq}`"
                x1="72"
                y1="-14"
                x2="72"
                y2="156"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0" />
                <stop offset="22%" stop-color="#ffffff" />
                <stop offset="56%" stop-color="#f1f5f9" />
                <stop offset="84%" stop-color="#ff3b47" />
                <stop offset="100%" stop-color="#7a040e" stop-opacity="0" />
              </linearGradient>
              <linearGradient
                :id="`axe-blood-${pluginKillEffect.seq}`"
                x1="72"
                y1="-14"
                x2="72"
                y2="158"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#480208" stop-opacity="0.15" />
                <stop offset="24%" stop-color="#e31926" />
                <stop offset="56%" stop-color="#ff303e" />
                <stop offset="84%" stop-color="#9e0814" />
                <stop offset="100%" stop-color="#2e0105" stop-opacity="0.1" />
              </linearGradient>
              <filter
                :id="`axe-glow-${pluginKillEffect.seq}`"
                x="-40%"
                y="-40%"
                width="180%"
                height="180%"
              >
                <feGaussianBlur stdDeviation="3.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <mask :id="`axe-sweep-mask-${pluginKillEffect.seq}`">
                <rect
                  class="axe-sweep-wipe"
                  x="-24"
                  y="-28"
                  width="192"
                  height="204"
                  fill="#fff"
                />
              </mask>
            </defs>
            <!-- Horizontal heavy-slam shockwave oval -->
            <ellipse
              class="axe-shock-oval"
              cx="72"
              cy="78"
              rx="44"
              ry="19"
              stroke="#f3e8ea"
              stroke-width="2.4"
            />
            <!-- Right-handed heavy cleave (-18deg, top-left to bottom-right) -->
            <g transform="rotate(-18 72 72)">
              <!-- Deep tapered crimson cleave gash (spans full token) -->
              <g class="axe-blood-gash">
                <path
                  d="M 72 -14 C 81 36, 83 102, 72 158 C 61 102, 63 36, 72 -14 Z"
                  :fill="`url(#axe-blood-${pluginKillEffect.seq})`"
                />
                <path
                  d="M 72 -4 C 77 42, 78 98, 72 148 C 66 98, 67 42, 72 -4 Z"
                  fill="#260104"
                  opacity="0.92"
                />
              </g>
              <!-- Heavy tapered steel-and-crimson axe arc -->
              <g
                class="axe-beam-sweep"
                :mask="`url(#axe-sweep-mask-${pluginKillEffect.seq})`"
                :filter="`url(#axe-glow-${pluginKillEffect.seq})`"
              >
                <path
                  d="M 72 -24 C 86 24, 92 78, 72 168 C 56 82, 58 26, 72 -24 Z"
                  :fill="`url(#axe-aura-${pluginKillEffect.seq})`"
                />
                <path
                  class="axe-beam-core"
                  d="M 72 -18 Q 76 68 72 162"
                  :stroke="`url(#axe-core-${pluginKillEffect.seq})`"
                  stroke-width="9.5"
                  stroke-linecap="round"
                  stroke-dasharray="220"
                  stroke-dashoffset="225"
                />
              </g>
              <!-- High-velocity directional blood & steel spark streaks -->
              <g class="axe-streaks">
                <path
                  class="axe-streak axe-streak-1"
                  d="M 62 84 L 38 106"
                  stroke="#ff2b3a"
                  stroke-width="2.8"
                  stroke-linecap="round"
                />
                <path
                  class="axe-streak axe-streak-2"
                  d="M 82 84 L 106 106"
                  stroke="#d61220"
                  stroke-width="2.6"
                  stroke-linecap="round"
                />
                <path
                  class="axe-streak axe-streak-3"
                  d="M 60 72 L 34 76"
                  stroke="#fff4f4"
                  stroke-width="1.8"
                  stroke-linecap="round"
                />
                <path
                  class="axe-streak axe-streak-4"
                  d="M 84 72 L 110 76"
                  stroke="#e2f0ff"
                  stroke-width="1.8"
                  stroke-linecap="round"
                />
              </g>
            </g>
            <!-- Crisp center impact cross-glint -->
            <g
              class="axe-impact-spark"
              :filter="`url(#axe-glow-${pluginKillEffect.seq})`"
            >
              <path
                d="M72 44 L75.2 68.8 L100 72 L75.2 75.2 L72 100 L68.8 75.2 L44 72 L68.8 68.8 Z"
                fill="#ffffff"
              />
            </g>
          </svg>
        </template>
        <template v-else-if="pluginKillEffect.variant === 'curse'">
          <span class="curse-impact-vignette"></span>
          <svg
            class="curse-kill-slash"
            viewBox="0 0 144 144"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient
                :id="`curse-chain-a-${pluginKillEffect.seq}`"
                x1="18"
                y1="20"
                x2="126"
                y2="124"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#5a030a" stop-opacity="0.1" />
                <stop offset="28%" stop-color="#e31926" />
                <stop offset="52%" stop-color="#ff8a93" />
                <stop offset="78%" stop-color="#b91c1c" />
                <stop offset="100%" stop-color="#3b0206" stop-opacity="0.1" />
              </linearGradient>
              <linearGradient
                :id="`curse-chain-b-${pluginKillEffect.seq}`"
                x1="126"
                y1="20"
                x2="18"
                y2="124"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#5a030a" stop-opacity="0.1" />
                <stop offset="28%" stop-color="#dc2626" />
                <stop offset="52%" stop-color="#ffd0d4" />
                <stop offset="78%" stop-color="#9e0814" />
                <stop offset="100%" stop-color="#3b0206" stop-opacity="0.1" />
              </linearGradient>
              <filter
                :id="`curse-glow-${pluginKillEffect.seq}`"
                x="-40%"
                y="-40%"
                width="180%"
                height="180%"
              >
                <feGaussianBlur stdDeviation="3.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <circle
              class="curse-shock-outer"
              cx="72"
              cy="72"
              r="46"
              stroke="#e31926"
              stroke-width="2.8"
            />
            <circle
              class="curse-shock-inner"
              cx="72"
              cy="72"
              r="38"
              stroke="#ff8a93"
              stroke-width="1.8"
              stroke-dasharray="9 6"
            />
            <g :filter="`url(#curse-glow-${pluginKillEffect.seq})`">
              <path
                class="curse-snare-1"
                d="M 18 22 L 126 122"
                :stroke="`url(#curse-chain-a-${pluginKillEffect.seq})`"
                stroke-width="6.5"
                stroke-linecap="round"
              />
              <path
                class="curse-snare-2"
                d="M 126 22 L 18 122"
                :stroke="`url(#curse-chain-b-${pluginKillEffect.seq})`"
                stroke-width="6.5"
                stroke-linecap="round"
              />
              <path
                class="curse-snare-core-1"
                d="M 24 28 L 120 116"
                stroke="#ffe4e6"
                stroke-width="1.8"
                stroke-linecap="round"
              />
              <path
                class="curse-snare-core-2"
                d="M 120 28 L 24 116"
                stroke="#ffe4e6"
                stroke-width="1.8"
                stroke-linecap="round"
              />
            </g>
            <g
              class="curse-impact-spark"
              :filter="`url(#curse-glow-${pluginKillEffect.seq})`"
            >
              <path
                d="M72 38 L76.2 67.8 L106 72 L76.2 76.2 L72 106 L67.8 76.2 L38 72 L67.8 67.8 Z"
                fill="#ffe4e6"
              />
              <circle cx="72" cy="72" r="22" fill="#dc2626" opacity="0.45" />
            </g>
          </svg>
        </template>
        <template v-else>
          <span class="demon-kill-vignette"></span>
          <span class="demon-kill-glint"></span>
          <svg
            class="demon-kill-claws"
            viewBox="0 0 144 144"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient
                :id="`demon-claw-blood-${pluginKillEffect.seq}`"
                x1="118"
                y1="16"
                x2="24"
                y2="128"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#450308" />
                <stop offset="28%" stop-color="#a80a14" />
                <stop offset="56%" stop-color="#dc161e" />
                <stop offset="82%" stop-color="#7c060d" />
                <stop offset="100%" stop-color="#2b0205" />
              </linearGradient>
              <linearGradient
                :id="`demon-claw-sheen-${pluginKillEffect.seq}`"
                x1="112"
                y1="22"
                x2="30"
                y2="122"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#ffd9c4" stop-opacity="0" />
                <stop offset="35%" stop-color="#ffbfb0" stop-opacity="0.95" />
                <stop offset="68%" stop-color="#e5484d" stop-opacity="0.7" />
                <stop offset="100%" stop-color="#7f080d" stop-opacity="0" />
              </linearGradient>
              <filter
                :id="`demon-claw-shadow-${pluginKillEffect.seq}`"
                x="-20%"
                y="-20%"
                width="140%"
                height="140%"
              >
                <feDropShadow
                  dx="0"
                  dy="1"
                  stdDeviation="2.6"
                  flood-color="#5a0207"
                  flood-opacity="0.95"
                />
                <feDropShadow
                  dx="0"
                  dy="0"
                  stdDeviation="5.5"
                  flood-color="#b80c14"
                  flood-opacity="0.55"
                />
              </filter>
              <mask :id="`demon-claw-mask-${pluginKillEffect.seq}-1`">
                <rect
                  class="claw-wipe wipe-1"
                  x="0"
                  y="0"
                  width="144"
                  height="144"
                  fill="#fff"
                />
              </mask>
              <mask :id="`demon-claw-mask-${pluginKillEffect.seq}-2`">
                <rect
                  class="claw-wipe wipe-2"
                  x="0"
                  y="0"
                  width="144"
                  height="144"
                  fill="#fff"
                />
              </mask>
              <mask :id="`demon-claw-mask-${pluginKillEffect.seq}-3`">
                <rect
                  class="claw-wipe wipe-3"
                  x="0"
                  y="0"
                  width="144"
                  height="144"
                  fill="#fff"
                />
              </mask>
              <mask :id="`demon-claw-mask-${pluginKillEffect.seq}-4`">
                <rect
                  class="claw-wipe wipe-4"
                  x="0"
                  y="0"
                  width="144"
                  height="144"
                  fill="#fff"
                />
              </mask>
            </defs>
            <g
              class="claw-slash-group"
              :filter="`url(#demon-claw-shadow-${pluginKillEffect.seq})`"
            >
              <g :mask="`url(#demon-claw-mask-${pluginKillEffect.seq}-1)`">
                <path
                  d="M 96 17 C 76 34, 54 57, 29 90 C 48 67, 68 47, 83 34 C 89 28, 93 23, 96 17 Z"
                  :fill="`url(#demon-claw-blood-${pluginKillEffect.seq})`"
                />
                <path
                  class="claw-sheen"
                  d="M 90 23 C 73 39, 55 58, 36 82"
                  :stroke="`url(#demon-claw-sheen-${pluginKillEffect.seq})`"
                  stroke-width="1.2"
                  stroke-linecap="round"
                />
              </g>
              <g :mask="`url(#demon-claw-mask-${pluginKillEffect.seq}-2)`">
                <path
                  d="M 116 20 C 92 40, 64 68, 25 114 C 36 104, 49 91, 56 83 L 54 88 C 67 74, 83 58, 98 44 L 94 45 C 103 36, 111 28, 116 20 Z"
                  :fill="`url(#demon-claw-blood-${pluginKillEffect.seq})`"
                />
                <path
                  class="claw-sheen"
                  d="M 109 27 C 87 47, 63 72, 34 104"
                  :stroke="`url(#demon-claw-sheen-${pluginKillEffect.seq})`"
                  stroke-width="1.7"
                  stroke-linecap="round"
                />
              </g>
              <g :mask="`url(#demon-claw-mask-${pluginKillEffect.seq}-3)`">
                <path
                  d="M 124 38 C 100 59, 74 86, 37 125 C 50 114, 65 99, 77 88 L 74 93 C 89 79, 104 64, 116 51 C 120 46, 123 42, 124 38 Z"
                  :fill="`url(#demon-claw-blood-${pluginKillEffect.seq})`"
                />
                <path
                  class="claw-sheen"
                  d="M 117 45 C 96 65, 73 89, 46 116"
                  :stroke="`url(#demon-claw-sheen-${pluginKillEffect.seq})`"
                  stroke-width="1.5"
                  stroke-linecap="round"
                />
              </g>
              <g :mask="`url(#demon-claw-mask-${pluginKillEffect.seq}-4)`">
                <path
                  d="M 124 64 C 106 82, 87 101, 61 126 C 77 113, 94 97, 108 83 C 115 76, 120 70, 124 64 Z"
                  :fill="`url(#demon-claw-blood-${pluginKillEffect.seq})`"
                />
                <path
                  class="claw-sheen"
                  d="M 118 70 C 103 86, 87 102, 68 119"
                  :stroke="`url(#demon-claw-sheen-${pluginKillEffect.seq})`"
                  stroke-width="1.1"
                  stroke-linecap="round"
                />
              </g>
            </g>
            <g fill="#a30c14">
              <path
                class="claw-fleck fleck-1"
                d="M 38 96 C 35 99, 31 102, 29 101 C 30 98, 34 95, 38 96 Z"
              />
              <circle class="claw-fleck fleck-2" cx="26" cy="118" r="2.2" />
              <path
                class="claw-fleck fleck-3"
                d="M 55 117 C 52 121, 47 124, 46 122 C 47 119, 51 116, 55 117 Z"
              />
              <circle class="claw-fleck fleck-4" cx="107" cy="24" r="1.7" />
              <circle class="claw-fleck fleck-5" cx="44" cy="127" r="1.5" />
            </g>
          </svg>
        </template>
      </div>

      <div
        v-if="player.gainedRole && player.gainedRole.id"
        class="gained-ability"
        :class="[
          player.gainedRole.team,
          {
            'is-perceived': isPerceivedRole,
            'is-inactive': isGainedRoleInactive,
            'is-draggable': canDragPerceivedBadge,
            'is-dragging': isDraggingPerceived,
            'is-gaining': isGainedAnimating,
          },
        ]"
        @pointerdown="onPerceivedBadgePointerDown"
        @click.stop="onGainedBadgeClick"
      >
        <span
          class="gained-icon"
          :style="{
            backgroundImage: `url(${
              player.gainedRole.image && grimoire.isImageOptIn
                ? player.gainedRole.image
                : require(
                    '../assets/icons/' +
                      (player.gainedRole.imageAlt || player.gainedRole.id) +
                      '.png',
                  )
            })`,
          }"
        ></span>
        <span
          v-if="derivedGainedRole && derivedGainedRole.id"
          class="gained-derived"
          :class="[
            derivedGainedRole.team,
            { 'is-gaining': isDerivedGainedAnimating },
          ]"
        >
          <span
            class="gained-derived-icon"
            :style="{
              backgroundImage: `url(${
                derivedGainedRole.image && grimoire.isImageOptIn
                  ? derivedGainedRole.image
                  : require(
                      '../assets/icons/' +
                        (derivedGainedRole.imageAlt || derivedGainedRole.id) +
                        '.png',
                    )
              })`,
            }"
          ></span>
        </span>
        <div
          class="gained-tooltip"
          v-if="tooltipDisplayRole && tooltipDisplayRole.name"
        >
          <div class="gained-tooltip-header">
            <span
              class="gained-tooltip-icon"
              :style="{
                backgroundImage: `url(${
                  tooltipDisplayRole.image && grimoire.isImageOptIn
                    ? tooltipDisplayRole.image
                    : require(
                        '../assets/icons/' +
                          (tooltipDisplayRole.imageAlt ||
                            tooltipDisplayRole.id) +
                          '.png',
                      )
                })`,
              }"
            ></span>
            <div class="gained-tooltip-title">
              <span class="gained-tooltip-tag">{{
                isPerceivedRole
                  ? "认知覆盖"
                  : derivedGainedRole && derivedGainedRole.id
                  ? "获得能力 · 链式派生"
                  : "获得能力"
              }}</span>
              <strong>{{
                derivedGainedRole && derivedGainedRole.id
                  ? `${player.gainedRole.name} → ${derivedGainedRole.name}`
                  : player.gainedRole.name
              }}</strong>
            </div>
          </div>
          <p class="gained-tooltip-body" v-if="tooltipDisplayRole.ability">
            {{ tooltipDisplayRole.ability }}
          </p>
        </div>
      </div>

      <div
        v-if="isGainedAnimating && player.gainedRole && player.gainedRole.id"
        :key="`gained-fx-${gainedFxSeq}`"
        class="gained-ability-fx"
        :class="[player.gainedRole.team]"
        aria-hidden="true"
      >
        <span class="gained-fx-flash"></span>
        <svg class="gained-fx-sigil" viewBox="0 0 100 100" fill="none">
          <circle
            cx="50"
            cy="50"
            r="42"
            stroke="#e4c17a"
            stroke-width="1.4"
            stroke-dasharray="5 3"
          />
          <circle
            cx="50"
            cy="50"
            r="32"
            stroke="var(--gained-ring)"
            stroke-width="1.2"
          />
          <polygon
            points="50,10 61,39 90,50 61,61 50,90 39,61 10,50 39,39"
            stroke="#f5d88e"
            stroke-width="1.2"
            fill="none"
          />
          <polygon
            points="22,22 78,22 78,78 22,78"
            stroke="#e4c17a"
            stroke-opacity="0.55"
            stroke-width="1"
            fill="none"
          />
        </svg>
        <span class="gained-fx-mote mote-1"></span>
        <span class="gained-fx-mote mote-2"></span>
        <span class="gained-fx-mote mote-3"></span>
        <span class="gained-fx-mote mote-4"></span>
        <span class="gained-fx-mote mote-5"></span>
      </div>

      <!-- Overlay icons -->
      <div class="overlay">
        <font-awesome-icon
          icon="hand-paper"
          class="vote"
          title="举手"
          @click="vote()"
        />
        <font-awesome-icon
          icon="times"
          class="vote"
          title="放下"
          @click="vote()"
        />
        <font-awesome-icon
          icon="times-circle"
          class="cancel"
          title="取消"
          @click="cancel()"
        />
        <font-awesome-icon
          icon="exchange-alt"
          class="swap"
          @click="swapPlayer(player)"
          title="与这名玩家交换座位"
        />
        <font-awesome-icon
          icon="redo-alt"
          class="move"
          @click="movePlayer(player)"
          title="将玩家移动到此座位"
        />
        <font-awesome-icon
          icon="hand-point-right"
          class="nominate"
          @click="nominatePlayer(player)"
          title="提名这名玩家"
        />
      </div>

      <!-- Claimed seat icon -->
      <font-awesome-icon
        icon="chair"
        v-if="player.id && session.sessionId"
        class="seat"
        :class="{ highlight: session.isRolesDistributed }"
      />

      <!-- Ghost vote icon -->
      <font-awesome-icon
        icon="vote-yea"
        class="has-vote"
        v-if="player.isDead && !player.isVoteless"
        @click="updatePlayer('isVoteless', true)"
        title="幽灵票"
      />

      <!-- On block icon -->
      <div class="marked">
        <font-awesome-icon icon="skull" />
      </div>
      <div
        class="name"
        :style="nameBarStyle"
        @click="toggleMenu"
        :class="{ active: isMenuOpen }"
      >
        <span class="seat-number">{{ index + 1 }}.</span>
        <span class="player-name">{{ player.name || "空座位" }}</span>
      </div>

      <transition name="fold">
        <ul class="menu" v-if="isMenuOpen">
          <template v-if="!session.isSpectator">
            <li @click="openRoleModal">
              <font-awesome-icon icon="address-card" />
              更换角色
            </li>
            <li @click="openGainedRoleModal">
              <font-awesome-icon icon="theater-masks" />
              {{
                isPerceivedRole
                  ? player.gainedRole && player.gainedRole.id
                    ? "更换/清除认知覆盖"
                    : "设置认知覆盖"
                  : player.gainedRole && player.gainedRole.id
                  ? "更换/清除获得能力"
                  : "获得能力"
              }}
            </li>
            <li @click="changeName">
              <font-awesome-icon icon="user-edit" />修改名字
            </li>
            <li @click="movePlayer()" :class="{ disabled: session.lockedVote }">
              <font-awesome-icon icon="redo-alt" />
              移动玩家
            </li>
            <li @click="swapPlayer()" :class="{ disabled: session.lockedVote }">
              <font-awesome-icon icon="exchange-alt" />
              交换座位
            </li>
            <li @click="removePlayer" :class="{ disabled: session.lockedVote }">
              <font-awesome-icon icon="times-circle" />
              移除玩家
            </li>
            <li
              @click="updatePlayer('id', '', true)"
              v-if="player.id && session.sessionId"
            >
              <font-awesome-icon icon="chair" />
              清空座位
            </li>
            <template v-if="!session.nomination">
              <li @click="nominatePlayer()">
                <font-awesome-icon icon="hand-point-right" />
                发起提名
              </li>
            </template>
          </template>
          <li
            @click="claimSeat"
            v-if="session.isSpectator"
            :class="{ disabled: player.id && player.id !== session.playerId }"
          >
            <font-awesome-icon icon="chair" />
            <template v-if="!player.id"> 占据座位 </template>
            <template v-else-if="player.id === session.playerId">
              离开座位
            </template>
            <template v-else> 座位已被占用</template>
          </li>
        </ul>
      </transition>
    </div>

    <template v-if="visibleReminders.length">
      <div
        class="reminder"
        :key="reminder.role + ' ' + reminder.name"
        v-for="(reminder, rIndex) in visibleReminders"
        :class="[reminder.role]"
        @pointerdown.stop="onReminderPointerDown($event, reminder)"
        @dragstart.prevent
        @click="removeReminder(reminder)"
      >
        <span
          class="icon"
          :style="{
            backgroundImage: `url(${
              reminder.image && grimoire.isImageOptIn
                ? reminder.image
                : require(
                    '../assets/icons/' +
                      (reminder.imageAlt || reminder.role) +
                      '.png',
                  )
            })`,
          }"
        ></span>
        <span v-if="reminder.role === 'custom'" class="text">{{
          reminder.name
        }}</span>
        <svg v-else viewBox="0 0 150 150" class="reminder-text">
          <path
            d="M 18 78 A 57 57 0 0 0 132 78"
            :id="`reminder-curve-${index}-${rIndex}`"
            fill="transparent"
          />
          <text
            width="150"
            text-anchor="middle"
            class="reminder-label"
            :font-size="reminderFontSize(reminder.name)"
          >
            <textPath
              :xlink:href="`#reminder-curve-${index}-${rIndex}`"
              startOffset="50%"
            >
              {{ reminder.name }}
            </textPath>
          </text>
        </svg>
      </div>
    </template>
    <div class="reminder add" @click="$emit('trigger', ['openReminderModal'])">
      <span class="icon"></span>
    </div>
    <div class="reminderHoverTarget"></div>
  </li>
</template>

<script>
import { canDropPerceivedRoleTarget } from "@/bluffs";
import {
  consumeLilMonstaDroppedOn,
  createLilMonstaDragGhost,
  markLilMonstaDroppedOn,
} from "@/lilMonstaDrag";
import { resolveCannibalDerivedRole } from "../../plugins/storyteller-assistant/engine/roles/cannibal";
import { isPlayerAbilityActive } from "../../plugins/storyteller-assistant/engine/rules";
import {
  isPlayerHoldingLilMonsta,
  isPlayerTheMarionette,
} from "../../plugins/storyteller-assistant/engine/rules/players";
import Token from "./Token";
import { mapGetters, mapState } from "vuex";

export default {
  components: {
    Token,
  },
  props: {
    player: {
      type: Object,
      required: true,
    },
    isMenuOpen: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    ...mapState("players", ["players"]),
    ...mapState(["grimoire", "session"]),
    ...mapGetters({
      nightOrder: "players/nightOrder",
    }),
    index: function () {
      return this.players.indexOf(this.player);
    },
    isPerceivedRole() {
      const roleId = this.player.role && this.player.role.id;
      return (
        roleId === "wudaozhe" ||
        roleId === "marionette" ||
        roleId === "drunk" ||
        roleId === "lunatic"
      );
    },
    canDragPerceivedBadge() {
      if (this.session.isSpectator) return false;
      const roleId = this.player.role && this.player.role.id;
      if (!["drunk", "marionette", "lunatic", "wudaozhe"].includes(roleId)) {
        return false;
      }
      if (!this.player.gainedRole || !this.player.gainedRole.id) return false;
      const inProgress = this.$plugins?.isGameInProgress
        ? this.$plugins.isGameInProgress(this.$store.state)
        : Boolean(
            this.$store.state.storyteller &&
              this.$store.state.storyteller.phase !== "setup",
          );
      return !inProgress;
    },
    derivedGainedRole() {
      if (this.player.gainedRole?.id !== "cannibal") return null;
      return resolveCannibalDerivedRole({
        player: this.player,
        players: this.players,
        roles: this.$store.state.roles,
      });
    },
    gainedRoleWatchSnapshot() {
      return {
        roleId: (this.player.role && this.player.role.id) || "",
        gainedId: (this.player.gainedRole && this.player.gainedRole.id) || "",
        derivedId: (this.derivedGainedRole && this.derivedGainedRole.id) || "",
      };
    },
    isGainedRoleInactive() {
      if (!this.player.gainedRole?.id || this.isPerceivedRole) return false;
      return !isPlayerAbilityActive(this.player, this.$store.state.roles);
    },
    tooltipDisplayRole() {
      return this.derivedGainedRole && this.derivedGainedRole.id
        ? this.derivedGainedRole
        : this.player.gainedRole;
    },
    effectiveNightRole() {
      if (this.derivedGainedRole && this.derivedGainedRole.id) {
        return this.derivedGainedRole;
      }
      return this.player.gainedRole && this.player.gainedRole.id
        ? this.player.gainedRole
        : this.player.role;
    },
    isHoldingLilMonsta() {
      return isPlayerHoldingLilMonsta(this.player, this.$store.state.roles);
    },
    canDragLilMonsta() {
      return (
        this.isHoldingLilMonsta &&
        !this.session.isSpectator &&
        !this.grimoire.isPublic
      );
    },
    lilMonstaRoleInfo() {
      const role = this.$store.state.roles?.get?.("lilmonsta");
      return {
        name: role?.name || "小怪宝",
        ability: role?.ability || "",
      };
    },
    lilMonstaIconUrl() {
      const role = this.$store.state.roles?.get?.("lilmonsta");
      if (role?.image && this.grimoire.isImageOptIn) {
        return role.image;
      }
      return require("../assets/icons/lilmonsta.png");
    },
    visibleReminders() {
      return (this.player.reminders || []).filter(
        (reminder) =>
          !(
            reminder &&
            reminder.role === "lilmonsta" &&
            (reminder.effect === "isLilMonsta" ||
              reminder.storytellerKey === "lilmonsta-0" ||
              ["Is the Demon", "是恶魔"].includes(reminder.name))
          ),
      );
    },
    displayedRole() {
      if (
        this.isDraggingPerceived &&
        this.player.gainedRole &&
        this.player.gainedRole.id
      ) {
        return this.player.gainedRole;
      }
      return this.player.role;
    },
    effectiveAlignment() {
      const manualAlignment = [...(this.player.reminders || [])]
        .reverse()
        .find(
          (reminder) =>
            ["good", "evil"].includes(reminder.role) ||
            (reminder.role === "bountyhunter" &&
              (reminder.effect === "bountyEvil" ||
                ["邪恶", "Evil"].includes(reminder.name))),
        );
      if (manualAlignment) {
        return manualAlignment.role === "bountyhunter"
          ? "evil"
          : manualAlignment.role;
      }
      if (
        this.isDraggingPerceived &&
        this.player.gainedRole &&
        this.player.gainedRole.id
      ) {
        const roleId = this.player.role && this.player.role.id;
        if (
          roleId !== "marionette" &&
          roleId !== "lunatic" &&
          ["good", "evil"].includes(this.player.alignment)
        ) {
          return this.player.alignment;
        }
        const team = this.player.gainedRole.team;
        if (team === "townsfolk" || team === "outsider") return "good";
        if (team === "minion" || team === "demon") return "evil";
        return "";
      }
      if (isPlayerTheMarionette(this.player, this.$store.state.roles))
        return "evil";
      if (["good", "evil"].includes(this.player.alignment)) {
        return this.player.alignment;
      }
      const team = this.player.role && this.player.role.team;
      if (team === "townsfolk" || team === "outsider") return "good";
      if (team === "minion" || team === "demon") return "evil";
      return "";
    },
    pluginPlayerClasses() {
      return this.$plugins
        ? this.$plugins.getPlayerClasses(this.$store, this.player, this.index)
        : {};
    },
    pluginPlayerStyles() {
      return this.$plugins
        ? this.$plugins.getPlayerStyles(this.$store, this.player, this.index)
        : {};
    },
    pluginStatusEffect() {
      return this.$plugins
        ? this.$plugins.getPlayerStatusEffect(
            this.$store,
            this.player,
            this.index,
          )
        : null;
    },
    pluginVoteOrder() {
      return this.$plugins
        ? this.$plugins.getPlayerVoteOrder(
            this.$store,
            this.player,
            this.index,
          )
        : null;
    },
    pluginKillEffect() {
      return this.$plugins
        ? this.$plugins.getPlayerKillEffect(
            this.$store,
            this.player,
            this.index,
          )
        : null;
    },
    pluginFakeDeathEffect() {
      return this.$plugins
        ? this.$plugins.getPlayerFakeDeathEffect(
            this.$store,
            this.player,
            this.index,
          )
        : null;
    },
    pluginRevivalEffect() {
      return this.$plugins
        ? this.$plugins.getPlayerRevivalEffect(
            this.$store,
            this.player,
            this.index,
          )
        : null;
    },
    pluginTokenEffect() {
      return this.$plugins
        ? this.$plugins.getPlayerTokenEffect(
            this.$store,
            this.player,
            this.index,
          )
        : null;
    },
    isPluginRoleChanging() {
      return this.$plugins
        ? this.$plugins.shouldAnimateRoleChange(
            this.$store,
            this.player,
            this.index,
          )
        : false;
    },
    voteLocked: function () {
      const session = this.session;
      const players = this.players.length;
      if (!session.nomination) return false;
      const indexAdjusted =
        (this.index - 1 + players - session.nomination[1]) % players;
      return indexAdjusted < session.lockedVote - 1;
    },
    zoom: function () {
      let base = 12;
      if (this.players.length < 7) {
        base = 18;
      } else if (this.players.length <= 10) {
        base = 16;
      } else if (this.players.length <= 15) {
        base = 14;
      }
      return { "--player-size": Math.max(4, base + this.grimoire.zoom) };
    },
    nameBarStyle: function () {
      const count = Math.max(5, Math.min(20, this.players.length || 5));
      const ratio = (count - 5) / 15;
      return {
        minWidth: `${Math.round(120 - ratio * 24)}%`,
        maxWidth: `${Math.round(150 - ratio * 44)}%`,
        fontSize: `${Math.round(95 - ratio * 17)}%`,
      };
    },
  },
  data() {
    return {
      isSwap: false,
      isDraggingPerceived: false,
      isDraggingLilMonsta: false,
      isHoveringLilMonsta: false,
      isPinchingLilMonsta: false,
      isCatchingLilMonsta: false,
      lilMonstaCatchTimer: null,
      lilMonstaTransitionName: "lilmonsta-perch",
      suppressNextBadgeClick: false,
      suppressReminderClick: false,
      isGainedAnimating: false,
      gainedFxSeq: 0,
      gainedFxTimer: null,
      isDerivedGainedAnimating: false,
      derivedGainedFxTimer: null,
    };
  },
  watch: {
    isHoldingLilMonsta(next) {
      if (next) {
        const fromDrop = consumeLilMonstaDroppedOn(this.index);
        this.lilMonstaTransitionName = fromDrop
          ? "lilmonsta-perch-settle"
          : "lilmonsta-perch";
        if (fromDrop) {
          this.isCatchingLilMonsta = true;
          clearTimeout(this.lilMonstaCatchTimer);
          this.lilMonstaCatchTimer = setTimeout(() => {
            this.isCatchingLilMonsta = false;
            this.lilMonstaCatchTimer = null;
          }, 280);
        }
      } else {
        this.isHoveringLilMonsta = false;
        this.isPinchingLilMonsta = false;
      }
    },
    gainedRoleWatchSnapshot(next, prev) {
      if (!prev) return;
      if (
        this.isPerceivedRole ||
        this.grimoire.isPublic ||
        this.session.isSpectator
      ) {
        return;
      }
      if (next.roleId !== prev.roleId) return;
      if (next.gainedId && next.gainedId !== prev.gainedId) {
        this.triggerGainedAbilityFx();
      }
      if (next.derivedId && next.derivedId !== prev.derivedId) {
        this.triggerDerivedGainedFx();
      }
    },
  },
  beforeDestroy() {
    this.cleanupReminderDrag();
    this.cleanupPerceivedDrag();
    this.cleanupLilMonstaDrag();
    if (this.lilMonstaCatchTimer) {
      clearTimeout(this.lilMonstaCatchTimer);
      this.lilMonstaCatchTimer = null;
    }
    if (this.gainedFxTimer) {
      clearTimeout(this.gainedFxTimer);
      this.gainedFxTimer = null;
    }
    if (this.derivedGainedFxTimer) {
      clearTimeout(this.derivedGainedFxTimer);
      this.derivedGainedFxTimer = null;
    }
  },
  methods: {
    triggerGainedAbilityFx() {
      if (this.gainedFxTimer) {
        clearTimeout(this.gainedFxTimer);
        this.gainedFxTimer = null;
      }
      this.isGainedAnimating = false;
      this.$nextTick(() => {
        this.gainedFxSeq += 1;
        this.isGainedAnimating = true;
        this.gainedFxTimer = setTimeout(() => {
          this.isGainedAnimating = false;
          this.gainedFxTimer = null;
        }, 960);
      });
    },
    triggerDerivedGainedFx() {
      if (this.derivedGainedFxTimer) {
        clearTimeout(this.derivedGainedFxTimer);
        this.derivedGainedFxTimer = null;
      }
      this.isDerivedGainedAnimating = false;
      this.$nextTick(() => {
        this.isDerivedGainedAnimating = true;
        this.derivedGainedFxTimer = setTimeout(() => {
          this.isDerivedGainedAnimating = false;
          this.derivedGainedFxTimer = null;
        }, 920);
      });
    },
    toggleMenu() {
      this.$emit("trigger", ["toggleMenu"]);
    },
    closeMenu() {
      if (this.isMenuOpen) {
        this.$emit("trigger", ["closeMenu"]);
      }
    },
    handleTokenClick() {
      if (
        this.$plugins &&
        this.$plugins.handlePlayerTokenClick(
          this.$store,
          this.player,
          this.index,
        )
      ) {
        return;
      }
      this.$emit("trigger", ["openRoleModal"]);
    },
    toggleStatus() {
      if (this.grimoire.isPublic) {
        if (!this.player.isDead) {
          this.updatePlayer("isDead", true);
          if (this.player.isMarked) {
            this.updatePlayer("isMarked", false);
          }
          if (this.player.isVoteless) {
            this.updatePlayer("isVoteless", false);
          }
        } else if (this.player.isVoteless) {
          this.updatePlayer("isVoteless", false);
          this.updatePlayer("isDead", false);
        } else {
          this.updatePlayer("isVoteless", true);
        }
      } else {
        this.updatePlayer("isDead", !this.player.isDead);
        if (this.player.isMarked) {
          this.updatePlayer("isMarked", false);
        }
        if (this.player.isVoteless) {
          this.updatePlayer("isVoteless", false);
        }
      }
    },
    changeName() {
      if (this.session.isSpectator) return;
      const name =
        prompt("请输入玩家名字", this.player.name) || this.player.name;
      this.updatePlayer("name", name, true);
    },
    removeReminder(reminder) {
      if (this.suppressReminderClick) return;
      const reminders = [...this.player.reminders];
      reminders.splice(this.player.reminders.indexOf(reminder), 1);
      this.updatePlayer("reminders", reminders, true);
    },
    onReminderPointerDown(event, reminder) {
      if (this.grimoire.isPublic || event.isPrimary === false) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      this.cleanupReminderDrag();
      this.suppressReminderClick = false;
      const sourcePlayer = this.player;
      const sourceEl = event.currentTarget;
      const rect = sourceEl.getBoundingClientRect();
      const pointerId = event.pointerId;
      const startX = event.clientX;
      const startY = event.clientY;
      let ghost = null;
      let targetEl = null;
      let targetPlayer = null;
      let dragging = false;

      const clearTarget = () => {
        targetEl?.classList.remove("reminder-drop-target");
        targetEl = null;
        targetPlayer = null;
      };
      const locateTarget = (e) => {
        clearTarget();
        const el = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest(".player[data-player-index]");
        if (!el || el.closest(".circle") !== this.$el.closest(".circle"))
          return;
        const player = this.players[Number(el.dataset.playerIndex)];
        if (!player || player === sourcePlayer) return;
        targetEl = el;
        targetPlayer = player;
        targetEl.classList.add("reminder-drop-target");
      };
      const onMove = (e) => {
        if (e.pointerId !== pointerId) return;
        if (!dragging) {
          if (Math.hypot(e.clientX - startX, e.clientY - startY) < 6) return;
          dragging = true;
          this.suppressReminderClick = true;
          this.closeMenu();
          ghost = document.createElement("div");
          ghost.className = "circle";
          Object.assign(ghost.style, {
            position: "fixed",
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            margin: "0",
            padding: "0",
            transform: "none",
            zIndex: "10000",
            pointerEvents: "none",
            fontSize: getComputedStyle(sourceEl).fontSize,
          });
          const token = sourceEl.cloneNode(true);
          Object.assign(token.style, {
            position: "absolute",
            width: "100%",
            height: "100%",
            padding: "0",
            margin: "0",
            top: "0",
            left: "0",
            transform: "none",
            transition: "none",
            pointerEvents: "none",
          });
          // Give cloned SVG curves unique IDs while the original remains mounted.
          token.querySelectorAll("[id]").forEach((node) => {
            const oldId = node.id;
            node.id = `${oldId}-drag`;
            token.querySelectorAll("textPath").forEach((path) => {
              if (path.getAttribute("xlink:href") === `#${oldId}`) {
                path.setAttributeNS(
                  "http://www.w3.org/1999/xlink",
                  "xlink:href",
                  `#${node.id}`,
                );
              }
            });
          });
          ghost.appendChild(token);
          document.body.appendChild(ghost);
          sourceEl.classList.add("reminder-dragging");
        }
        e.preventDefault();
        ghost.style.left = `${rect.left + e.clientX - startX}px`;
        ghost.style.top = `${rect.top + e.clientY - startY}px`;
        locateTarget(e);
      };
      const finish = (e, apply) => {
        if (e.pointerId !== pointerId) return;
        if (apply && dragging) {
          locateTarget(e);
          const reminderIndex = sourcePlayer.reminders.indexOf(reminder);
          if (
            targetPlayer &&
            this.players.includes(sourcePlayer) &&
            reminderIndex >= 0 &&
            !this.grimoire.isPublic
          ) {
            const remaining = [...sourcePlayer.reminders];
            remaining.splice(reminderIndex, 1);
            this.$store.commit("players/update", {
              player: targetPlayer,
              property: "reminders",
              value: [...(targetPlayer.reminders || []), reminder],
            });
            this.$store.commit("players/update", {
              player: sourcePlayer,
              property: "reminders",
              value: remaining,
            });
          }
        }
        this.cleanupReminderDrag();
      };
      const onUp = (e) => finish(e, true);
      const onCancel = (e) => finish(e, false);
      this._reminderDragCleanup = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("blur", onBlur);
        clearTarget();
        ghost?.remove();
        sourceEl.classList.remove("reminder-dragging");
      };
      const onBlur = () => this.cleanupReminderDrag();
      window.addEventListener("pointermove", onMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("blur", onBlur);
    },
    cleanupReminderDrag() {
      if (!this._reminderDragCleanup) return;
      this._reminderDragCleanup();
      this._reminderDragCleanup = null;
    },
    reminderFontSize(name) {
      const len = (name || "").length;
      if (len <= 2) return 24;
      if (len <= 4) return 22;
      if (len <= 5) return 20;
      if (len <= 7) return 18;
      return 15;
    },
    updatePlayer(property, value, closeMenu = false) {
      if (
        this.session.isSpectator &&
        property !== "reminders" &&
        property !== "pronouns"
      )
        return;
      this.$store.commit("players/update", {
        player: this.player,
        property,
        value,
      });
      if (this.$plugins) {
        this.$plugins.notify("onPlayerPropertyUpdated", {
          store: this.$store,
          player: this.player,
          playerIndex: this.index,
          property,
          value,
        });
      }
      if (closeMenu) {
        this.closeMenu();
      }
    },
    removePlayer() {
      this.closeMenu();
      this.$emit("trigger", ["removePlayer"]);
    },
    swapPlayer(player) {
      this.closeMenu();
      this.$emit("trigger", ["swapPlayer", player]);
    },
    movePlayer(player) {
      this.closeMenu();
      this.$emit("trigger", ["movePlayer", player]);
    },
    nominatePlayer(player) {
      this.closeMenu();
      this.$emit("trigger", ["nominatePlayer", player]);
    },
    cancel() {
      this.$emit("trigger", ["cancel"]);
    },
    openRoleModal() {
      if (this.session.isSpectator) return;
      this.closeMenu();
      this.$emit("trigger", ["openRoleModal"]);
    },
    onGainedBadgeClick() {
      if (this.suppressNextBadgeClick) {
        this.suppressNextBadgeClick = false;
        return;
      }
      this.openGainedRoleModal();
    },
    onPerceivedBadgePointerDown(event) {
      if (!this.canDragPerceivedBadge) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const role = this.player.role;
      if (!role || !role.id) return;

      this.cleanupPerceivedDrag();
      const startX = event.clientX;
      const startY = event.clientY;
      const sourceIndex = this.index;
      const roleId = role.id;
      const iconUrl =
        role.image && this.grimoire.isImageOptIn
          ? role.image
          : require("../assets/icons/" + (role.imageAlt || role.id) + ".png");

      let ghostEl = null;
      let activeDropEl = null;
      let dropTargetIndex = -1;
      let dragging = false;

      const setDropHighlight = (el, targetIndex) => {
        if (activeDropEl === el) return;
        if (activeDropEl) {
          activeDropEl.classList.remove("perceived-drop-target");
        }
        activeDropEl = el;
        dropTargetIndex = targetIndex;
        if (activeDropEl) {
          activeDropEl.classList.add("perceived-drop-target");
        }
      };

      const createGhost = (x, y) => {
        const el = document.createElement("div");
        el.className = "perceived-drag-ghost";
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        const icon = document.createElement("span");
        icon.className = "perceived-drag-ghost-icon";
        icon.style.backgroundImage = `url(${iconUrl})`;
        el.appendChild(icon);
        document.body.appendChild(el);
        return el;
      };

      const onPointerMove = (moveEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!dragging) {
          if (dx * dx + dy * dy < 36) return;
          dragging = true;
          this.isDraggingPerceived = true;
          this.suppressNextBadgeClick = true;
          this.closeMenu();
          ghostEl = createGhost(moveEvent.clientX, moveEvent.clientY);
        }
        moveEvent.preventDefault();
        if (ghostEl) {
          ghostEl.style.left = `${moveEvent.clientX}px`;
          ghostEl.style.top = `${moveEvent.clientY}px`;
        }
        const hitEls = document.elementsFromPoint(
          moveEvent.clientX,
          moveEvent.clientY,
        );
        const playerEl = hitEls.find(
          (node) =>
            node &&
            node.classList &&
            node.classList.contains("player") &&
            node.dataset &&
            node.dataset.playerIndex !== undefined,
        );
        const parsedIndex = playerEl
          ? Number(playerEl.dataset.playerIndex)
          : -1;
        if (
          playerEl &&
          canDropPerceivedRoleTarget(
            roleId,
            this.players,
            sourceIndex,
            parsedIndex,
          )
        ) {
          setDropHighlight(playerEl, parsedIndex);
        } else {
          setDropHighlight(null, -1);
        }
      };

      const finishDrag = (shouldApply) => {
        const wasDragging = dragging;
        const targetIndex = shouldApply && dragging ? dropTargetIndex : -1;
        if (targetIndex >= 0 && targetIndex !== sourceIndex) {
          this.$store.dispatch("applyPerceivedRoleReminder", {
            playerIndex: targetIndex,
            roleId,
          });
        }
        this.cleanupPerceivedDrag();
        if (wasDragging) {
          setTimeout(() => {
            this.suppressNextBadgeClick = false;
          }, 0);
        }
      };

      const onPointerUp = () => finishDrag(true);
      const onPointerCancel = () => finishDrag(false);

      this._perceivedDragCleanup = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerCancel);
        if (activeDropEl) {
          activeDropEl.classList.remove("perceived-drop-target");
          activeDropEl = null;
        }
        if (ghostEl && ghostEl.parentNode) {
          ghostEl.parentNode.removeChild(ghostEl);
          ghostEl = null;
        }
        this.isDraggingPerceived = false;
      };

      window.addEventListener("pointermove", onPointerMove, { passive: false });
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerCancel);
    },
    cleanupPerceivedDrag() {
      if (this._perceivedDragCleanup) {
        const fn = this._perceivedDragCleanup;
        this._perceivedDragCleanup = null;
        fn();
      }
    },
    onLilMonstaPointerDown(event) {
      if (!this.canDragLilMonsta) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;

      this.cleanupLilMonstaDrag();
      this.isPinchingLilMonsta = true;
      const startX = event.clientX;
      const startY = event.clientY;
      const sourceIndex = this.index;
      const iconUrl = this.lilMonstaIconUrl;

      let ghost = null;
      let activeDropEl = null;
      let dropTargetIndex = -1;
      let dragging = false;

      const setDropHighlight = (el, targetIndex) => {
        if (activeDropEl === el) return;
        if (activeDropEl) {
          activeDropEl.classList.remove("lilmonsta-drop-target");
        }
        activeDropEl = el;
        dropTargetIndex = targetIndex;
        if (activeDropEl) {
          activeDropEl.classList.add("lilmonsta-drop-target");
        }
      };

      const getPerchIconRect = () => {
        const iconEl = this.$el?.querySelector?.(".lilmonsta-perch-icon");
        return iconEl ? iconEl.getBoundingClientRect() : null;
      };

      const getTargetPerchRect = (targetPlayerEl) => {
        if (!targetPlayerEl) return null;
        const playerRect = targetPlayerEl.getBoundingClientRect();
        if (!playerRect || playerRect.width <= 0 || playerRect.height <= 0) {
          return null;
        }
        const isDead = targetPlayerEl.classList.contains("dead");
        const size = playerRect.width * 0.5;
        return {
          left: playerRect.left + playerRect.width * 0.25,
          top: playerRect.top + playerRect.height * (isDead ? -0.32 : -0.26),
          width: size,
          height: size,
        };
      };

      const createGhost = (x, y) => {
        const perchRect = getPerchIconRect();
        const defaultIconUrl = require("../assets/icons/lilmonsta.png");
        const useSpriteSheet = iconUrl === defaultIconUrl;
        // Sprite sheet content occupies ~87.5% of frame vs ~62.2% in lilmonsta.png;
        // size dragged sprite to ~1.12x the resting visual size for a natural pickup feel.
        const spriteSize =
          perchRect && perchRect.width > 0
            ? Math.max(
                44,
                Math.min(
                  78,
                  Math.round(
                    perchRect.width * (useSpriteSheet ? 0.79 : 1.12),
                  ),
                ),
              )
            : 58;
        return createLilMonstaDragGhost({
          iconUrl,
          useSpriteSheet,
          x,
          y,
          spriteSize,
        });
      };

      const onPointerMove = (moveEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!dragging) {
          if (dx * dx + dy * dy < 36) return;
          dragging = true;
          this.isPinchingLilMonsta = false;
          this.isDraggingLilMonsta = true;
          this.closeMenu();
          ghost = createGhost(moveEvent.clientX, moveEvent.clientY);
        }
        moveEvent.preventDefault();
        if (ghost) {
          ghost.updatePointer(moveEvent.clientX, moveEvent.clientY);
        }
        const hitEls = document.elementsFromPoint(
          moveEvent.clientX,
          moveEvent.clientY,
        );
        const playerEl = hitEls.find(
          (node) =>
            node &&
            node.classList &&
            node.classList.contains("player") &&
            node.dataset &&
            node.dataset.playerIndex !== undefined,
        );
        const parsedIndex = playerEl
          ? Number(playerEl.dataset.playerIndex)
          : -1;
        if (
          playerEl &&
          Number.isInteger(parsedIndex) &&
          parsedIndex >= 0 &&
          parsedIndex !== sourceIndex &&
          parsedIndex < this.players.length
        ) {
          setDropHighlight(playerEl, parsedIndex);
        } else {
          setDropHighlight(null, -1);
        }
      };

      const detachListenersAndHighlight = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerCancel);
        if (activeDropEl) {
          activeDropEl.classList.remove("lilmonsta-drop-target");
          activeDropEl = null;
        }
      };

      const cleanup = () => {
        detachListenersAndHighlight();
        if (ghost) {
          ghost.destroy();
          ghost = null;
        }
        this.isPinchingLilMonsta = false;
        this.isDraggingLilMonsta = false;
      };

      const finishDrag = (shouldApply) => {
        const targetIndex = shouldApply && dragging ? dropTargetIndex : -1;
        const targetPlayerEl = activeDropEl;
        if (targetIndex >= 0 && targetIndex !== sourceIndex) {
          const targetRect = getTargetPerchRect(targetPlayerEl);
          if (ghost && targetRect) {
            detachListenersAndHighlight();
            const activeGhost = ghost;
            activeGhost.dropTo(targetRect, () => {
              if (ghost === activeGhost) {
                ghost = null;
              }
              this.isPinchingLilMonsta = false;
              this.isDraggingLilMonsta = false;
              if (this._lilMonstaDragCleanup === cleanup) {
                this._lilMonstaDragCleanup = null;
              }
              markLilMonstaDroppedOn(targetIndex);
              this.$store.dispatch("transferLilMonstaHolder", { targetIndex });
            });
            return;
          }
          this.cleanupLilMonstaDrag();
          this.$store.dispatch("transferLilMonstaHolder", { targetIndex });
          return;
        }
        if (dragging && ghost) {
          detachListenersAndHighlight();
          const activeGhost = ghost;
          activeGhost.returnTo(getPerchIconRect(), () => {
            if (ghost === activeGhost) {
              ghost = null;
            }
            this.isPinchingLilMonsta = false;
            this.isDraggingLilMonsta = false;
            if (this._lilMonstaDragCleanup === cleanup) {
              this._lilMonstaDragCleanup = null;
            }
          });
          return;
        }
        this.cleanupLilMonstaDrag();
      };

      const onPointerUp = () => finishDrag(true);
      const onPointerCancel = () => finishDrag(false);

      this._lilMonstaDragCleanup = cleanup;

      window.addEventListener("pointermove", onPointerMove, { passive: false });
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerCancel);
    },
    cleanupLilMonstaDrag() {
      if (this._lilMonstaDragCleanup) {
        const fn = this._lilMonstaDragCleanup;
        this._lilMonstaDragCleanup = null;
        fn();
      }
    },
    openGainedRoleModal() {
      if (this.session.isSpectator) return;
      this.closeMenu();
      this.$emit("trigger", ["openGainedRoleModal"]);
    },
    claimSeat() {
      this.closeMenu();
      this.$emit("trigger", ["claimSeat"]);
    },
    /**
     * Allow the ST to override a locked vote.
     */
    vote() {
      if (this.session.isSpectator) return;
      if (!this.voteLocked) return;
      this.$store.commit("session/voteSync", [
        this.index,
        !this.session.votes[this.index],
      ]);
    },
  },
};
</script>

<style lang="scss">
@import "../vars.scss";

.fold-enter-active,
.fold-leave-active {
  transition: transform 250ms ease-in-out;
  transform-origin: left center;
  transform: perspective(200px);
}
.fold-enter,
.fold-leave-to {
  transform: perspective(200px) rotateY(90deg);
}

/***** Player token *****/
.circle .player {
  margin-bottom: 10px;

  &:before {
    content: " ";
    display: block;
    padding-top: 100%;
  }

  .shroud {
    top: 0;
    left: 40%;
    position: absolute;
    width: 20%;
    height: 15%;
    cursor: pointer;
    transform: rotateX(0deg);
    transform-origin: top center;
    transition: transform 200ms ease-in-out;
    z-index: 2;
    filter: drop-shadow(0 0 5px rgba(0, 0, 0, 0.8));

    &:before {
      content: " ";
      background: url("../assets/shroud.png") center -10px no-repeat;
      background-size: auto 110%;
      position: absolute;
      margin-left: -250%;
      width: 500%;
      height: 300%;
      left: 50%;
      top: -90%;
      opacity: 0;
      transform: perspective(400px) scale(1.5);
      transform-origin: top center;
      transition: all 200ms;
      pointer-events: none;
    }

    .fake-death-shroud,
    .revival-shroud {
      background: url("../assets/shroud.png") center -10px no-repeat;
      background-size: auto 110%;
      position: absolute;
      margin-left: -250%;
      width: 500%;
      height: 300%;
      left: 50%;
      top: 0;
      transform-origin: top center;
      pointer-events: none;
    }

    #townsquare.spectator & {
      pointer-events: none;
    }

    #townsquare:not(.spectator) &:hover:before {
      opacity: 0.5;
      top: -10px;
      transform: scale(1);
    }
  }

  &.dead .shroud:before {
    opacity: 1;
    top: 0;
    transform: perspective(400px) scale(1);
  }

  #townsquare:not(.spectator) &.dead .shroud:hover:before {
    opacity: 1;
  }
}

/****** Life token *******/
.player {
  z-index: 2;
  .life {
    border-radius: 50%;
    width: 100%;
    background: url("../assets/life.png") center center;
    background-size: 100%;
    border: 1px solid rgba(77, 52, 27, 0.65);
    box-shadow:
      0 2px 8px rgba(20, 13, 7, 0.52),
      inset 0 0 3px rgba(255, 244, 210, 0.42);
    cursor: pointer;
    transition: transform 200ms ease-in-out;
    transform: perspective(400px) rotateY(180deg);
    backface-visibility: hidden;
    position: absolute;
    left: 0;
    top: 0;

    &:before {
      content: " ";
      display: block;
      padding-top: 100%;
    }
  }

  &.dead {
    &.no-vote .life:after {
      display: none;
    }

    .life {
      background-image: url("../assets/death.png");

      &:after {
        content: " ";
        position: absolute;
        left: 50%;
        top: 50%;
        width: 50%;
        height: 50%;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        box-sizing: content-box;
        background: url("../assets/life.png") center center no-repeat;
        background-size: 200%;
        border: 2px solid rgba(92, 65, 36, 0.88);
        box-shadow:
          0 2px 8px rgba(0, 0, 0, 0.78),
          inset 0 0 5px rgba(36, 22, 10, 0.55);
        pointer-events: none;
      }
    }
  }

  &.traveler .life {
    filter: grayscale(100%);
  }
}

#townsquare.public .player {
  .shroud {
    transform: perspective(400px) rotateX(90deg);
    pointer-events: none;
  }

  .life {
    transform: perspective(400px) rotateY(0deg);
  }

  &.traveler:not(.dead) .token {
    transform: perspective(400px) scale(0.8);
    pointer-events: none;
    transition-delay: 0s;
  }

  &.traveler.dead .token {
    transition-delay: 0s;
  }
}

/***** Role token ******/
.player .token {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  transition: transform 200ms ease-in-out;
  transform: perspective(400px) rotateY(0deg);
  backface-visibility: hidden;
}

#townsquare.public .circle .token {
  transform: perspective(400px) rotateY(-180deg);
}

/***** Gained ability badge ******/
.player .gained-ability {
  --gained-glow: rgba(228, 193, 122, 0.48);
  --gained-ring: rgba(228, 193, 122, 0.65);
  --gained-tooltip-border: #c9a667;

  position: absolute;
  top: -4%;
  right: -4%;
  width: 40%;
  aspect-ratio: 1 / 1;
  border-radius: 50%;
  box-sizing: border-box;
  background: radial-gradient(
    circle at 35% 28%,
    #3c2e28 0%,
    #1d1514 68%,
    #0e0a0a 100%
  );
  border: 2px solid #e4c17a;
  box-shadow:
    0 3px 10px rgba(0, 0, 0, 0.8),
    0 0 0 2px rgba(20, 13, 10, 0.92),
    0 0 12px var(--gained-glow),
    inset 0 1px 2px rgba(255, 238, 196, 0.55),
    inset 0 0 8px rgba(0, 0, 0, 0.75);
  cursor: pointer;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    transform 180ms ease,
    opacity 200ms ease,
    filter 200ms ease,
    box-shadow 200ms ease;

  &:before {
    content: "";
    display: block;
    padding-top: 100%;
  }

  &:after {
    content: "";
    position: absolute;
    inset: 2px;
    border-radius: 50%;
    border: 1px solid var(--gained-ring);
    pointer-events: none;
  }

  &.townsfolk {
    --gained-glow: rgba(31, 101, 255, 0.55);
    --gained-ring: rgba(90, 162, 255, 0.75);
  }
  &.outsider {
    --gained-glow: rgba(70, 213, 255, 0.52);
    --gained-ring: rgba(70, 213, 255, 0.78);
  }
  &.minion {
    --gained-glow: rgba(255, 105, 0, 0.55);
    --gained-ring: rgba(255, 138, 61, 0.78);
  }
  &.demon {
    --gained-glow: rgba(206, 1, 0, 0.6);
    --gained-ring: rgba(255, 84, 84, 0.8);
  }
  &.traveler {
    --gained-glow: rgba(204, 4, 255, 0.52);
    --gained-ring: rgba(217, 94, 255, 0.78);
  }

  .gained-icon {
    position: absolute;
    inset: 9%;
    background-position: center center;
    background-repeat: no-repeat;
    background-size: contain;
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));
    pointer-events: none;
  }

  &.is-inactive {
    opacity: 0.45;
    filter: grayscale(88%);
    --gained-glow: rgba(160, 160, 160, 0.16);
    --gained-ring: rgba(180, 180, 180, 0.36);

    &:hover {
      opacity: 0.88;
    }
  }

  .gained-derived {
    --derived-glow: rgba(228, 193, 122, 0.5);
    --derived-ring: rgba(228, 193, 122, 0.72);

    position: absolute;
    top: 72%;
    right: -22%;
    width: 74%;
    aspect-ratio: 1 / 1;
    border-radius: 50%;
    box-sizing: border-box;
    background: radial-gradient(
      circle at 35% 28%,
      #47362e 0%,
      #1f1615 70%,
      #0e0a0a 100%
    );
    border: 1.5px solid #f0d28c;
    box-shadow:
      0 3px 9px rgba(0, 0, 0, 0.88),
      0 0 0 1.5px rgba(20, 13, 10, 0.94),
      0 0 10px var(--derived-glow),
      inset 0 1px 2px rgba(255, 240, 200, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2;
    pointer-events: none;

    &:after {
      content: "";
      position: absolute;
      inset: 1.5px;
      border-radius: 50%;
      border: 1px solid var(--derived-ring);
      pointer-events: none;
    }

    &.townsfolk {
      --derived-glow: rgba(31, 101, 255, 0.58);
      --derived-ring: rgba(110, 178, 255, 0.82);
    }
    &.outsider {
      --derived-glow: rgba(70, 213, 255, 0.54);
      --derived-ring: rgba(96, 220, 255, 0.82);
    }
    &.minion {
      --derived-glow: rgba(255, 105, 0, 0.56);
      --derived-ring: rgba(255, 148, 76, 0.82);
    }
    &.demon {
      --derived-glow: rgba(206, 1, 0, 0.62);
      --derived-ring: rgba(255, 96, 96, 0.82);
    }
    &.traveler {
      --derived-glow: rgba(204, 4, 255, 0.54);
      --derived-ring: rgba(220, 108, 255, 0.82);
    }
  }

  .gained-derived-icon {
    position: absolute;
    inset: 10%;
    background-position: center center;
    background-repeat: no-repeat;
    background-size: contain;
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));
    pointer-events: none;
  }

  .gained-tooltip {
    display: flex;
    flex-direction: column;
    gap: 6px;
    position: absolute;
    left: 122%;
    top: 50%;
    transform: translateY(-50%);
    width: 248px;
    padding: 9px 11px;
    border-radius: 10px;
    border: 1.5px solid var(--gained-tooltip-border);
    background: linear-gradient(
      180deg,
      rgba(34, 23, 20, 0.97) 0%,
      rgba(16, 11, 10, 0.97) 100%
    );
    color: #f4ece0;
    font-size: 72%;
    line-height: 1.4;
    text-align: left;
    box-shadow:
      0 8px 20px rgba(0, 0, 0, 0.78),
      0 0 0 1px rgba(0, 0, 0, 0.75),
      inset 0 1px 0 rgba(255, 236, 194, 0.2);
    opacity: 0;
    pointer-events: none;
    transition: opacity 180ms ease-in-out;
    z-index: 30;

    .gained-tooltip-header {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-bottom: 6px;
      border-bottom: 1px solid rgba(228, 193, 122, 0.24);
    }

    .gained-tooltip-icon {
      flex: 0 0 auto;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background-color: rgba(255, 245, 224, 0.08);
      background-position: center center;
      background-repeat: no-repeat;
      background-size: 86%;
      border: 1px solid var(--gained-ring);
    }

    .gained-tooltip-title {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;

      .gained-tooltip-tag {
        font-size: 82%;
        color: rgba(243, 220, 168, 0.76);
        letter-spacing: 0.04em;
      }

      strong {
        color: #f8e5b8;
        font-size: 108%;
        line-height: 1.2;
      }
    }

    .gained-tooltip-body {
      margin: 0;
      color: rgba(246, 239, 229, 0.92);
    }

    &:before {
      content: " ";
      border: 8px solid transparent;
      border-right-color: var(--gained-tooltip-border);
      width: 0;
      height: 0;
      position: absolute;
      right: 100%;
      top: 50%;
      transform: translateY(-50%);
    }
  }

  &.is-perceived {
    --gained-glow: rgba(167, 139, 250, 0.52);
    --gained-ring: rgba(196, 181, 232, 0.78);
    --gained-tooltip-border: #a995d8;

    top: -6%;
    right: -6%;
    width: 41%;
    background: radial-gradient(
      circle at 35% 28%,
      rgba(49, 41, 72, 0.95) 0%,
      rgba(24, 20, 38, 0.95) 70%,
      rgba(14, 12, 24, 0.97) 100%
    );
    border: 2px solid #c4b5e8;
    box-shadow:
      0 3px 10px rgba(0, 0, 0, 0.8),
      0 0 0 2px rgba(18, 14, 28, 0.9),
      0 0 14px rgba(167, 139, 250, 0.5),
      inset 0 1px 2px rgba(236, 228, 255, 0.5),
      inset 0 0 8px rgba(0, 0, 0, 0.6);

    &:after {
      border-color: rgba(196, 181, 232, 0.45);
    }

    .gained-tooltip {
      background: linear-gradient(
        180deg,
        rgba(31, 24, 46, 0.97) 0%,
        rgba(16, 13, 25, 0.98) 100%
      );
      color: #f0ecf8;
      box-shadow:
        0 8px 20px rgba(0, 0, 0, 0.78),
        0 0 0 1px rgba(0, 0, 0, 0.75),
        0 0 14px rgba(155, 128, 224, 0.22),
        inset 0 1px 0 rgba(216, 202, 252, 0.2);

      .gained-tooltip-header {
        border-bottom-color: rgba(196, 181, 232, 0.24);
      }

      .gained-tooltip-icon {
        background-color: rgba(196, 181, 232, 0.1);
        border: 1px solid rgba(196, 181, 232, 0.78);
      }

      .gained-tooltip-title {
        .gained-tooltip-tag {
          color: #cbb8f5;
        }

        strong {
          color: #ebe4ff;
        }
      }
    }

    &:hover {
      box-shadow:
        0 5px 15px rgba(0, 0, 0, 0.88),
        0 0 0 2px rgba(18, 14, 28, 0.94),
        0 0 18px rgba(167, 139, 250, 0.68),
        inset 0 0 10px rgba(210, 196, 252, 0.34);
    }

    &.is-draggable {
      cursor: grab;
      touch-action: none;
      user-select: none;
    }

    &.is-dragging {
      opacity: 0;
      pointer-events: none;
      cursor: grabbing;

      .gained-tooltip {
        opacity: 0 !important;
      }
    }
  }

  &:hover {
    transform: scale(1.12);
    z-index: 26;
    box-shadow:
      0 5px 15px rgba(0, 0, 0, 0.88),
      0 0 0 2px rgba(20, 13, 10, 0.95),
      0 0 18px var(--gained-glow),
      0 0 10px rgba(243, 214, 150, 0.45),
      inset 0 1px 3px rgba(255, 240, 200, 0.78);

    .gained-tooltip {
      opacity: 1;
    }
  }

  #townsquare.public &,
  #townsquare.spectator & {
    opacity: 0;
    pointer-events: none;
  }

  &.is-gaining {
    animation: gained-ability-forge 880ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .gained-derived.is-gaining {
    animation: gained-ability-forge 820ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
}

.player .gained-ability-fx {
  --gained-glow: rgba(228, 193, 122, 0.48);
  --gained-ring: rgba(228, 193, 122, 0.72);

  position: absolute;
  top: -4%;
  right: -4%;
  width: 40%;
  aspect-ratio: 1 / 1;
  pointer-events: none;
  z-index: 6;

  &.townsfolk {
    --gained-glow: rgba(31, 101, 255, 0.55);
    --gained-ring: rgba(90, 162, 255, 0.8);
  }
  &.outsider {
    --gained-glow: rgba(70, 213, 255, 0.52);
    --gained-ring: rgba(70, 213, 255, 0.8);
  }
  &.minion {
    --gained-glow: rgba(255, 105, 0, 0.55);
    --gained-ring: rgba(255, 138, 61, 0.82);
  }
  &.demon {
    --gained-glow: rgba(206, 1, 0, 0.6);
    --gained-ring: rgba(255, 84, 84, 0.84);
  }
  &.traveler {
    --gained-glow: rgba(204, 4, 255, 0.52);
    --gained-ring: rgba(217, 94, 255, 0.82);
  }

  .gained-fx-flash {
    position: absolute;
    inset: -14%;
    border-radius: 50%;
    background: radial-gradient(
      circle,
      rgba(255, 244, 206, 0.92) 0%,
      var(--gained-glow) 45%,
      transparent 72%
    );
    opacity: 0;
    animation: gained-fx-core-flash 680ms ease-out 200ms forwards;
  }

  .gained-fx-sigil {
    position: absolute;
    inset: -34%;
    width: 168%;
    height: 168%;
    opacity: 0;
    animation: gained-fx-sigil-spin 860ms cubic-bezier(0.25, 0.85, 0.3, 1)
      forwards;
  }

  .gained-fx-mote {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: #fae2a3;
    box-shadow:
      0 0 6px #f5d88e,
      0 0 10px var(--gained-glow);
    opacity: 0;
    animation: gained-fx-mote-rise 820ms ease-out var(--mote-delay, 180ms)
      forwards;

    &.mote-1 {
      --mote-x: -14px;
      --mote-delay: 180ms;
    }
    &.mote-2 {
      --mote-x: 12px;
      --mote-delay: 240ms;
    }
    &.mote-3 {
      --mote-x: -5px;
      --mote-delay: 290ms;
    }
    &.mote-4 {
      --mote-x: 16px;
      --mote-delay: 340ms;
    }
    &.mote-5 {
      --mote-x: -16px;
      --mote-delay: 370ms;
    }
  }

  #townsquare.public &,
  #townsquare.spectator & {
    display: none;
  }
}

@keyframes gained-ability-forge {
  0% {
    opacity: 0;
    transform: scale(0.22);
    filter: brightness(2.2) blur(3px);
  }
  38% {
    opacity: 0.85;
    transform: scale(0.82);
    filter: brightness(1.6) blur(1px);
  }
  68% {
    opacity: 1;
    transform: scale(1.1);
    filter: brightness(1.25) blur(0);
    box-shadow:
      0 3px 10px rgba(0, 0, 0, 0.8),
      0 0 0 2px rgba(20, 13, 10, 0.92),
      0 0 24px var(--gained-glow),
      0 0 18px rgba(240, 210, 140, 0.85);
  }
  100% {
    opacity: 1;
    transform: scale(1);
    filter: brightness(1) blur(0);
  }
}

@keyframes gained-fx-sigil-spin {
  0% {
    opacity: 0;
    transform: scale(2.15) rotate(-75deg);
  }
  28% {
    opacity: 0.95;
    transform: scale(1.45) rotate(-18deg);
  }
  62% {
    opacity: 0.85;
    transform: scale(1.06) rotate(32deg);
  }
  100% {
    opacity: 0;
    transform: scale(0.88) rotate(75deg);
  }
}

@keyframes gained-fx-core-flash {
  0% {
    opacity: 0;
    transform: scale(0.4);
  }
  35% {
    opacity: 0.95;
    transform: scale(1.45);
  }
  100% {
    opacity: 0;
    transform: scale(2.1);
  }
}

@keyframes gained-fx-mote-rise {
  0% {
    opacity: 0;
    transform: translate(var(--mote-x, 0px), 6px) scale(0.3);
  }
  25% {
    opacity: 1;
    transform: translate(var(--mote-x, 0px), -4px) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(calc(var(--mote-x, 0px) * 1.3), -34px) scale(0.2);
  }
}

@media (prefers-reduced-motion: reduce) {
  .player .gained-ability.is-gaining,
  .player .gained-ability .gained-derived.is-gaining,
  .player .gained-ability-fx .gained-fx-flash,
  .player .gained-ability-fx .gained-fx-sigil,
  .player .gained-ability-fx .gained-fx-mote {
    animation: none;
  }
}

.player.perceived-drop-target > .token {
  box-shadow:
    0 0 0 3px rgba(240, 212, 138, 0.94),
    0 0 24px rgba(212, 175, 55, 0.78);
  transform: scale(1.06);
  transition:
    transform 120ms ease,
    box-shadow 120ms ease;
}

.perceived-drag-ghost {
  position: fixed;
  z-index: 9999;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(
    circle at 35% 28%,
    rgba(49, 41, 72, 0.96) 0%,
    rgba(24, 20, 38, 0.96) 72%,
    rgba(14, 12, 24, 0.98) 100%
  );
  border: 2px solid #f0d48a;
  box-shadow:
    0 8px 22px rgba(0, 0, 0, 0.82),
    0 0 18px rgba(212, 175, 55, 0.65);

  .perceived-drag-ghost-icon {
    width: 82%;
    height: 82%;
    background-size: contain;
    background-position: center;
    background-repeat: no-repeat;
  }
}

.player.dead .gained-ability {
  filter: grayscale(85%);
  opacity: 0.55;

  &:hover {
    opacity: 0.92;
  }
}

#townsquare .player .token.role-change-leave-active,
#townsquare .player .token.role-change-enter-active {
  transition: transform 180ms ease-in-out;
  animation-delay: 0s;

  .ability {
    opacity: 0 !important;
    visibility: hidden !important;
    transition: none !important;
  }
}

#townsquare .player .token.role-change-leave-to {
  transform: perspective(400px) rotateY(90deg);
}

#townsquare .player .token.role-change-enter {
  transform: perspective(400px) rotateY(-90deg);
}

/****** Player choice icons *******/
.player .overlay {
  width: 100%;
  position: absolute;
  pointer-events: none;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  &:after {
    content: " ";
    display: block;
    padding-top: 100%;
  }
}
.player .overlay svg {
  position: absolute;
  filter: drop-shadow(0 0 3px black);
  z-index: 2;
  cursor: pointer;
  &.swap,
  &.move,
  &.nominate,
  &.vote,
  &.cancel {
    width: 50%;
    height: 60%;
    opacity: 0;
    pointer-events: none;
    transition: all 250ms;
    transform: scale(0.2);
    * {
      stroke-width: 10px;
      stroke: white;
      fill: url(#default);
    }
    &:hover *,
    &.fa-hand-paper * {
      fill: url(#demon);
    }
    &.fa-times * {
      fill: url(#townsfolk);
    }
  }
}

// other player voted yes, but is not locked yet
#townsquare.vote .player.vote-yes .overlay svg.vote.fa-hand-paper {
  opacity: 0.5;
  transform: scale(1);
}

// you voted yes | a locked vote yes | a locked vote no
#townsquare.vote .player.you.vote-yes .overlay svg.vote.fa-hand-paper,
#townsquare.vote .player.vote-lock.vote-yes .overlay svg.vote.fa-hand-paper,
#townsquare.vote .player.vote-lock:not(.vote-yes) .overlay svg.vote.fa-times {
  opacity: 1;
  transform: scale(1);
}

// a locked vote can be clicked on by the ST
#townsquare.vote:not(.spectator) .player.vote-lock .overlay svg.vote {
  pointer-events: all;
}

li.from:not(.nominate) .player .overlay svg.cancel {
  opacity: 1;
  transform: scale(1);
  pointer-events: all;
}

li.swap:not(.from) .player .overlay svg.swap,
li.nominate .player .overlay svg.nominate,
li.move:not(.from) .player .overlay svg.move {
  opacity: 1;
  transform: scale(1);
  pointer-events: all;
}

/****** Vote icon ********/
.player .has-vote {
  color: #fff;
  filter: drop-shadow(0 0 3px black);
  transition: opacity 250ms;
  z-index: 2;

  #townsquare.public & {
    opacity: 0;
    pointer-events: none;
  }
}

.has-vote {
  position: absolute;
  margin-top: -15%;
  right: 2px;
}

/****** Session seat glow *****/
@mixin glow($name, $color) {
  @keyframes #{$name}-glow {
    0% {
      box-shadow: 0 0 rgba($color, 1);
      border-color: $color;
    }
    50% {
      border-color: black;
    }
    100% {
      box-shadow: 0 0 20px 16px transparent;
      border-color: $color;
    }
  }

  .player.you.#{$name} .token {
    animation: #{$name}-glow 5s ease-in-out infinite;
  }
}

@include glow("townsfolk", $townsfolk);
@include glow("outsider", $outsider);
@include glow("demon", $demon);
@include glow("minion", $minion);
@include glow("traveler", $traveler);

.player.you .token {
  animation: townsfolk-glow 5s ease-in-out infinite;
}

/****** Marked icon ******/
.player .marked {
  position: absolute;
  width: 100%;
  top: 0;
  filter: drop-shadow(0px 0px 6px black);
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: opacity 250ms;
  opacity: 0;
  &:before {
    content: " ";
    padding-top: 100%;
    display: block;
  }
  svg {
    height: 60%;
    width: 60%;
    position: absolute;
    stroke: white;
    stroke-width: 15px;
    path {
      fill: white;
    }
  }
}
.player.marked .marked {
  opacity: 0.5;
}

/****** Seat icon ********/
.player .seat {
  position: absolute;
  left: 2px;
  margin-top: -15%;
  color: #fff;
  filter: drop-shadow(0 0 3px black);
  cursor: default;
  z-index: 2;
  &.highlight {
    animation-iteration-count: 1;
    animation: redToWhite 1s normal forwards;
  }
}

// highlight animation
@keyframes redToWhite {
  from {
    color: $demon;
  }
  to {
    color: white;
  }
}

.player.you .seat {
  color: $townsfolk;
}

/***** Player name *****/
.player > .name {
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.3em;
  font-size: 90%;
  line-height: 1.05;
  cursor: pointer;
  white-space: nowrap;
  width: fit-content;
  background: rgba(26, 16, 11, 0.94);
  border: 1.5px solid #8c785b;
  border-radius: 999px;
  top: 4px;
  box-shadow:
    0 2px 6px rgba(0, 0, 0, 0.75),
    0 0 0 1px rgba(0, 0, 0, 0.6);
  padding: 0.02em 0.55em 0.02em 0.45em;

  svg {
    flex-shrink: 0;
    margin-left: 2px;
  }

  .seat-number {
    flex: 0 0 auto;
    color: #e2c488;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .player-name,
  .pronouns span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: center;
    flex: 1 1 auto;
    min-width: 0;
  }

  #townsquare:not(.spectator) &:hover,
  &.active {
    color: red;
  }

  &:hover .pronouns {
    opacity: 1;
    color: white;
  }

  .pronouns {
    display: flex;
    position: absolute;
    right: 110%;
    max-width: 250px;
    z-index: 25;
    background: rgba(0, 0, 0, 0.5);
    border-radius: 10px;
    border: 3px solid black;
    filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.5));
    align-items: center;
    pointer-events: none;
    opacity: 0;
    transition: opacity 200ms ease-in-out;
    padding: 0 4px;
    bottom: -3px;

    &:before {
      content: " ";
      border: 10px solid transparent;
      width: 0;
      height: 0;
      border-left-color: black;
      position: absolute;
      margin-left: 2px;
      left: 100%;
    }
  }
}

.player.dead > .name {
  opacity: 0.5;
}

/***** Player menu *****/
.player > .menu {
  position: absolute;
  left: 110%;
  bottom: -5px;
  z-index: 50;
  text-align: left;
  white-space: nowrap;
  background: rgba(0, 0, 0, 0.5);
  padding: 2px 5px;
  border-radius: 10px;
  border: 3px solid #000;
  margin-left: 15px;
  cursor: pointer;
  box-shadow: 0 0 5px rgba(0, 0, 0, 0.5);

  &:before {
    content: " ";
    width: 0;
    height: 0;
    position: absolute;
    border: 10px solid transparent;
    border-right-color: black;
    right: 100%;
    bottom: 5px;
    margin-right: 2px;
  }

  li:hover {
    color: red;
  }

  li.disabled {
    cursor: not-allowed;
    opacity: 0.5;
    &:hover {
      color: white;
    }
  }

  svg {
    margin-right: 2px;
  }
}

/***** Ability text *****/
#townsquare.public .circle .ability,
#townsquare.vote .circle .ability {
  display: none;
}
.circle .player .shroud:hover ~ .token .ability,
.circle .player .token:hover .ability {
  opacity: 1;
}
.circle .player .shroud:hover ~ .token ::v-deep .name .label {
  fill: white;
  stroke: rgba(0, 0, 0, 0.85);
  stroke-width: 1.5px;
  paint-order: stroke fill;
  stroke-linejoin: round;
}

/**** Night reminders ****/
.player .night-order {
  z-index: 3;
}

.player.dead .night-order em {
  color: #ddd;
  background: linear-gradient(180deg, rgba(0, 0, 0, 1) 0%, gray 100%);
}

/***** Reminder token *****/
.circle .reminder {
  touch-action: none;
  user-select: none;
  background: url("../assets/reminder-purple.svg") center center;
  background-size: 100%;
  width: 50%;
  height: 0;
  padding-bottom: 50%;
  box-sizing: content-box;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 5px 0 0 -25%;
  border-radius: 50%;
  border: 1.5px solid rgba(18, 8, 24, 0.9);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.65);
  transition: all 200ms;
  cursor: pointer;

  &.reminder-dragging {
    opacity: 0.3;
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

  .text {
    line-height: 90%;
    color: #f0d8a0;
    font-size: 50%;
    font-weight: bold;
    text-align: center;
    margin-top: 50%;
    height: 100%;
    width: 100%;
    position: absolute;
    top: 15%;
    text-shadow:
      0 1px 2px rgba(18, 8, 22, 0.95),
      0 -1px 2px rgba(18, 8, 22, 0.95),
      1px 0 2px rgba(18, 8, 22, 0.95),
      -1px 0 2px rgba(18, 8, 22, 0.95);
  }

  .icon,
  &:after {
    content: " ";
    position: absolute;
    top: 2%;
    width: 82%;
    height: 82%;
    background-size: 100%;
    background-position: center 0;
    background-repeat: no-repeat;
    background-image: url("../assets/icons/plus.png");
    transition: opacity 200ms;
  }

  &:after {
    background-image: url("../assets/icons/x.png");
    opacity: 0;
    top: 5%;
  }

  &.add {
    opacity: 0;
    top: 30px;
    &:after {
      display: none;
    }
    .icon {
      top: 5%;
    }
  }

  &.custom {
    .icon {
      display: none;
    }
    .text {
      font-size: 70%;
      word-break: break-word;
      margin-top: 0;
      display: flex;
      align-items: center;
      align-content: center;
      justify-content: center;
      border-radius: 50%;
      top: 0;
    }
  }

  &:hover:before {
    opacity: 0;
  }
  &:hover:after {
    opacity: 1;
  }
}

.circle .player.reminder-drop-target > .token {
  box-shadow:
    0 0 0 1px rgba(230, 199, 132, 0.7),
    0 0 16px rgba(212, 175, 85, 0.45);
}

.circle .reminderHoverTarget {
  opacity: 0;
  width: calc(50% + 8px);
  padding-top: calc(50% + 38px);
  margin-top: calc(-25% - 33px);
  margin-left: calc(-25% - 1px);
  border-radius: 0 0 999px 999px;
  pointer-events: auto;
  transform: none !important;
  z-index: -1;
}

.circle li:hover .reminder.add {
  opacity: 1;
  top: 0;
}
.circle li:hover .reminder.add:before {
  opacity: 1;
}

#townsquare.public .reminder {
  opacity: 0;
  pointer-events: none;
}

#townsquare.reminders-hidden .reminder,
#townsquare.reminders-hidden .reminderHoverTarget {
  opacity: 0 !important;
  pointer-events: none !important;
}

/***** Lil' Monsta perched on babysitter token *****/
.player .lilmonsta-perch {
  position: absolute;
  left: 50%;
  top: -26%;
  width: 50%;
  height: 50%;
  transform: translateX(-50%);
  transform-origin: center 78%;
  pointer-events: none;
  user-select: none;
  z-index: 12;
  transition: top 220ms ease;

  .lilmonsta-perch-icon {
    position: relative;
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
    transform-origin: 50% 74%;
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35));
    animation: lilmonsta-idle-breathe 3.8s ease-in-out infinite;
    transition:
      transform 140ms cubic-bezier(0.22, 1, 0.36, 1),
      filter 160ms ease;
  }

  &.is-hovered .lilmonsta-perch-icon {
    animation: lilmonsta-hover-alert 460ms ease-in-out infinite;
    filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.55));
  }

  &.is-pinched .lilmonsta-perch-icon {
    animation: none;
    transform: translateY(-4px) scale(0.95, 1.07);
    filter: drop-shadow(0 5px 8px rgba(0, 0, 0, 0.62));
  }

  #townsquare.public &,
  #townsquare.spectator & {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }

  &.is-dragging {
    opacity: 0;
    pointer-events: none;

    .lilmonsta-tooltip {
      opacity: 0 !important;
    }
  }

  .lilmonsta-drag-handle {
    position: absolute;
    top: 4%;
    left: 12%;
    right: 12%;
    bottom: 48%;
    pointer-events: auto;
    cursor: grab;
    touch-action: none;
    user-select: none;
    border-radius: 999px;

    &:active {
      cursor: grabbing;
    }

    &:hover ~ .lilmonsta-tooltip {
      opacity: 1;
    }
  }

  .lilmonsta-tooltip {
    display: flex;
    flex-direction: column;
    gap: 6px;
    position: absolute;
    left: 50%;
    top: 96%;
    transform: translateX(-50%);
    width: 244px;
    padding: 9px 11px;
    border-radius: 10px;
    border: 1.5px solid rgba(212, 175, 106, 0.72);
    background: linear-gradient(
      180deg,
      rgba(34, 23, 20, 0.97) 0%,
      rgba(16, 11, 10, 0.97) 100%
    );
    color: #f4ece0;
    font-size: 72%;
    line-height: 1.45;
    text-align: left;
    box-shadow:
      0 8px 20px rgba(0, 0, 0, 0.78),
      0 0 0 1px rgba(0, 0, 0, 0.75),
      inset 0 1px 0 rgba(255, 236, 194, 0.2);
    opacity: 0;
    pointer-events: none;
    transition: opacity 180ms ease-in-out;
    z-index: 35;

    .lilmonsta-tooltip-header {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-bottom: 5px;
      border-bottom: 1px solid rgba(243, 214, 150, 0.2);
    }

    .lilmonsta-tooltip-icon {
      width: 26px;
      height: 26px;
      object-fit: contain;
      flex-shrink: 0;
      filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.75));
    }

    .lilmonsta-tooltip-title {
      display: flex;
      flex-direction: column;
      min-width: 0;

      strong {
        color: #f7e4bc;
        font-size: 1.06em;
        line-height: 1.2;
      }

      .lilmonsta-tooltip-hint {
        color: rgba(235, 214, 176, 0.68);
        font-size: 0.85em;
        line-height: 1.2;
        margin-top: 2px;
      }
    }

    .lilmonsta-tooltip-body {
      margin: 0;
      color: #f4ece0;
      white-space: normal;
      word-break: break-word;
    }
  }

  &:hover {
    z-index: 32;
  }
}

.player.lilmonsta-drop-target > .token {
  box-shadow:
    0 0 0 3px rgba(240, 212, 138, 0.94),
    0 0 24px rgba(212, 175, 55, 0.78);
  transform: scale(1.06);
  transition:
    transform 120ms ease,
    box-shadow 120ms ease;
}

.player.lilmonsta-catching > .token {
  animation: lilmonsta-token-catch 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.lilmonsta-drag-ghost {
  position: fixed;
  z-index: 9999;
  width: 74px;
  height: 74px;
  pointer-events: none;
  will-change: left, top;

  .lilmonsta-drag-body {
    width: 100%;
    height: 100%;
    will-change: transform;
  }

  .lilmonsta-drag-sprite {
    width: 100%;
    height: 100%;
    background-repeat: no-repeat;
    background-size: 400% 100%;
    filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.72));
  }

  .lilmonsta-drag-ghost-icon {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
    filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.8));
  }
}

.player.dead .lilmonsta-perch {
  top: -32%;
}

.lilmonsta-perch-enter-active {
  animation: lilmonsta-hop-in 480ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.lilmonsta-perch-settle-enter-active {
  animation: lilmonsta-drop-settle 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.lilmonsta-perch-leave-active,
.lilmonsta-perch-settle-leave-active {
  transition:
    opacity 220ms ease-in,
    transform 220ms ease-in;
}

.lilmonsta-perch-leave-to,
.lilmonsta-perch-settle-leave-to {
  opacity: 0;
  transform: translate(-50%, -18%) scale(0.72);
}

@keyframes lilmonsta-idle-breathe {
  0%,
  100% {
    transform: translateY(0) scale(1, 1) rotate(0deg);
  }
  30% {
    transform: translateY(-1.2px) scale(0.988, 1.024) rotate(-1.1deg);
  }
  65% {
    transform: translateY(0.6px) scale(1.022, 0.982) rotate(1deg);
  }
}

@keyframes lilmonsta-hover-alert {
  0%,
  100% {
    transform: translateY(-2.5px) scale(1.03, 0.99) rotate(0deg);
  }
  25% {
    transform: translateY(-3.5px) scale(1.01, 1.03) rotate(-3.2deg);
  }
  75% {
    transform: translateY(-3.5px) scale(1.01, 1.03) rotate(3.2deg);
  }
}

@keyframes lilmonsta-drop-settle {
  0% {
    opacity: 1;
    transform: translate(-50%, 1.5%) scale(1.07, 0.93);
  }
  100% {
    opacity: 1;
    transform: translate(-50%, 0) scale(1, 1);
  }
}

@keyframes lilmonsta-token-catch {
  0%,
  100% {
    transform: translateY(0);
  }
}

@keyframes lilmonsta-hop-in {
  0% {
    opacity: 0;
    transform: translate(-50%, -30%) scale(0.54) rotate(-8deg);
  }
  58% {
    opacity: 1;
    transform: translate(-50%, 3%) scale(1.1, 0.92) rotate(3deg);
  }
  80% {
    opacity: 1;
    transform: translate(-50%, -3%) scale(0.97, 1.04) rotate(-1deg);
  }
  100% {
    opacity: 1;
    transform: translate(-50%, 0) scale(1) rotate(0deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .player .lilmonsta-perch .lilmonsta-perch-icon,
  .player .lilmonsta-perch.is-hovered .lilmonsta-perch-icon,
  .player.lilmonsta-catching > .token {
    animation: none;
  }

  .lilmonsta-perch-enter-active,
  .lilmonsta-perch-settle-enter-active {
    animation: none;
    transition: opacity 200ms ease;
  }

  .lilmonsta-perch-enter,
  .lilmonsta-perch-settle-enter {
    opacity: 0;
  }

  .lilmonsta-perch-leave-to,
  .lilmonsta-perch-settle-leave-to {
    transform: translateX(-50%);
  }
}
</style>
