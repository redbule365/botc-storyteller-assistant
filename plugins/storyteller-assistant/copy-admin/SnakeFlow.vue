<template>
  <section class="snake-flow">
    <div class="panels">
      <section>
        <header>
          <strong><font-awesome-icon icon="book-open" />说书人</strong>
        </header>
        <template v-if="editor">
          <template v-for="field in editor.fields">
          <button v-if="editor.view.legacy && field.key === editor.view.legacy[0]" :key="field.key + '-legacy'" class="legacy"
            :aria-expanded="showLegacy" @click="showLegacy = !showLegacy">
            {{ showLegacy ? '▾' : '▸' }} 旧版文案（未使用）
          </button>
          <div v-show="!field.legacy || showLegacy" :key="field.key" class="editor-field"
            :class="{ current: field === editor.active || (editor.fields.length > 1 && field === editor.activeGuide) }" @click="$emit('field-focus', field.key)">
            <div class="row">
              <label :for="field.id" :title="field.description">{{ field.label }}</label>
              <button v-if="field.value" @click.stop="$emit('field-edit', field.key, '')">清空</button>
              <button :disabled="field.value === field.defaultText" :title="field.defaultText"
                @click.stop="$emit('field-reset', field.key)">恢复默认</button>
              <button class="delete-field-btn" title="删除该文案槽位（可在右上角菜单恢复默认）"
                @click.stop="$emit('field-remove', field.key)">删除</button>
            </div>
            <textarea :id="field.id" rows="1" :value="field.value" placeholder="已清空（不显示）"
              @focus="$emit('field-focus', field.key)"
              @input="$emit('field-edit', field.key, $event.target.value)" />
            <div class="tokens" v-if="field.variables && field.variables.length">
              <button v-for="v in field.variables" :key="v.key" :title="v.key === 'roleName' && editor.role ? editor.role.name : v.sample"
                @mousedown.prevent @click="insertVariable(field, v.key)">{{ v.label }}</button>
            </div>
            <div v-if="field.hintScreen" class="field-hint-area">
              <button
                v-if="!field.customHint && openHintKey !== field.hintScreen"
                type="button"
                class="add-field-hint"
                @click.stop="openFieldHint(field)"
              >
                ＋ 添加专属提醒
              </button>
              <div v-else class="field-hint-box">
                <div class="row">
                  <label :for="'editor-screen-hint-' + field.hintScreen">专属提醒</label>
                  <button
                    type="button"
                    @click.stop="clearFieldHint(field)"
                  >
                    {{ field.customHint ? '清空' : '收起' }}
                  </button>
                </div>
                <textarea
                  :id="'editor-screen-hint-' + field.hintScreen"
                  rows="1"
                  :value="field.customHint"
                  placeholder="填写该指引的专属提醒（仅说书人可见）"
                  @focus="$emit('field-focus', field.key)"
                  @input="$emit('hint-edit', field.hintScreen, $event.target.value)"
                />
              </div>
            </div>
          </div>
          </template>
          <div v-if="editor.hints && editor.hints.length" class="integrated-hints">
            <div class="integrated-hints-head">{{ editor.view.hintsLabel || '专属提醒' }}</div>
            <div
              v-for="hint in editor.hints"
              :key="hint.key"
              class="editor-field hint-item"
              :class="{ current: hint === editor.active }"
              @click="$emit('field-focus', hint.key)"
            >
              <div class="row">
                <label :for="hint.id" :title="hint.description">{{ hint.label }}</label>
                <button
                  v-if="isRecordHints"
                  type="button"
                  class="preview-eye-btn"
                  :class="{ visible: !!previewVisibleRecords[hint.key] }"
                  :aria-pressed="!!previewVisibleRecords[hint.key]"
                  :title="previewVisibleRecords[hint.key] ? '在预览中隐藏' : '在预览中显示'"
                  :aria-label="previewVisibleRecords[hint.key] ? '在预览中隐藏' : '在预览中显示'"
                  @click.stop="toggleRecordPreview(hint.key)"
                >
                  <font-awesome-icon :icon="previewVisibleRecords[hint.key] ? 'eye' : 'eye-slash'" />
                </button>
                <button v-if="hint.value" @click.stop="$emit('field-edit', hint.key, '')">清空</button>
                <button :disabled="hint.value === hint.defaultText" :title="hint.defaultText"
                  @click.stop="$emit('field-reset', hint.key)">恢复默认</button>
                <button class="delete-field-btn" title="删除该文案槽位（可在右上角菜单恢复默认）"
                  @click.stop="$emit('field-remove', hint.key)">删除</button>
              </div>
              <textarea :id="hint.id" rows="1" :value="hint.value" placeholder="已清空（不显示）"
                @focus="$emit('field-focus', hint.key)"
                @input="$emit('field-edit', hint.key, $event.target.value)" />
              <div class="tokens" v-if="hint.variables && hint.variables.length">
                <button v-for="v in hint.variables" :key="v.key" :title="v.key === 'roleName' && editor.role ? editor.role.name : v.sample"
                  @mousedown.prevent @click="insertVariable(hint, v.key)">{{ v.label }}</button>
              </div>
            </div>
          </div>
          <div v-if="editor.statusBars && editor.statusBars.length" class="integrated-hints integrated-status-bars">
            <div class="integrated-hints-head">状态栏</div>
            <div
              v-for="bar in editor.statusBars"
              :key="bar.key"
              class="editor-field status-bar-item"
              :class="{ current: bar === editor.active }"
              @click="$emit('field-focus', bar.key)"
            >
              <div class="row">
                <label :for="bar.id" :title="bar.description">{{ bar.label }}</label>
                <button v-if="bar.value" @click.stop="$emit('field-edit', bar.key, '')">清空</button>
                <button :disabled="bar.value === bar.defaultText" :title="bar.defaultText"
                  @click.stop="$emit('field-reset', bar.key)">恢复默认</button>
                <button class="delete-field-btn" title="删除该文案槽位（可在右上角菜单恢复默认）"
                  @click.stop="$emit('field-remove', bar.key)">删除</button>
              </div>
              <textarea :id="bar.id" rows="1" :value="bar.value" placeholder="已清空（不显示）"
                @focus="$emit('field-focus', bar.key)"
                @input="$emit('field-edit', bar.key, $event.target.value)" />
              <div class="tokens" v-if="bar.variables && bar.variables.length">
                <button v-for="v in bar.variables" :key="v.key" :title="v.key === 'roleName' && editor.role ? editor.role.name : v.sample"
                  @mousedown.prevent @click="insertVariable(bar, v.key)">{{ v.label }}</button>
              </div>
            </div>
          </div>
          <p
            v-if="!editor.fields.length && !(editor.hints && editor.hints.length) && !(editor.statusBars && editor.statusBars.length)"
            class="empty-fields-note"
          >
            已删除该模块全部文案，可在右上角菜单恢复默认
          </p>
        </template>
        <template v-else>
        <div v-for="(label, field) in labels" :key="field" class="entry">
          <button
            v-if="field === 'hint' && !draft.hint && activeField !== field"
            class="add-hint"
            @click="showHint"
          >
            ＋ 添加专属提醒
          </button>
          <template v-else>
            <label :for="'flow-' + field">{{ label }}</label>
            <div class="writing">
              <div v-show="activeField === field" class="tokens">
                <button
                  v-for="(name, key) in variables"
                  :key="key"
                  type="button"
                  @mousedown.prevent
                  @click="insert(field, key)"
                >
                  {{ name }}
                </button>
              </div>
              <textarea
                :key="screen.id + scope + field"
                :id="'flow-' + field"
                rows="1"
                :placeholder="'填写' + label"
                :value="draft[field]"
                @focus="
                  activeField = field;
                  $emit('editing', scope !== 'common');
                "
                @blur="
                  activeField = '';
                  $emit('editing', false);
                "
                @input="edit(field, $event.target.value)"
              />
            </div>
          </template>
        </div>
        <details class="reminders" :key="screen.id + scope">
          <summary>
            状态提醒
            <span
              >已关联 {{ linkedCount }}/{{ Object.keys(states).length }}</span
            >
          </summary>
          <div class="row" v-for="(name, key) in states" :key="key">
            <button :aria-pressed="status === key" @click="status = key">
              {{ name }}
            </button>
            <button
              class="reminder"
              :aria-label="name + '选择提醒'"
              @click="
                status = key;
                openPicker('alert');
              "
            >
              {{
                reminderFor(key)
                  ? definitions[reminderFor(key)].label
                  : "＋ 关联"
              }}
            </button>
            <button
              v-if="reminderFor(key)"
              :aria-label="name + '解除关联'"
              @click="edit(key, '')"
            >
              ×
            </button>
          </div>
        </details>
        </template>
      </section>
      <aside class="result">
        <component
          :is="expanded ? 'dialog' : 'section'"
          ref="panel"
          class="panel"
          aria-label="面板预览"
          @close="closePanel"
        >
          <div class="panel-inner">
            <header>
              <strong><font-awesome-icon icon="eye" />面板预览</strong>
              <select
                v-if="editor && editor.conditions" v-model="condition" aria-label="预览状态">
                <option v-for="c in editor.conditions" :key="c.key" :value="c.key">{{ c.label }}</option>
              </select>
              <select v-else-if="editor && (editor.fields.length > 1 || (editor.statusBars && editor.statusBars.length))"
                :value="editor.activeStatusBar ? editor.activeStatusBar.key : (editor.activeGuide ? editor.activeGuide.key : editor.active.key)" aria-label="预览状态"
                @change="$emit('field-focus', $event.target.value)">
                <option v-for="f in editor.fields" :key="f.key" :value="f.key" v-show="!f.legacy || showLegacy">
                  {{ f.label }}
                </option>
                <option v-for="bar in editor.statusBars || []" :key="bar.key" :value="bar.key">
                  {{ bar.label }}
                </option>
              </select>
              <select v-else-if="Object.keys(previewStates).length > 1"
                v-model="previewStatus"
                aria-label="预览状态"
              >
                <option v-for="(name, key) in previewStates" :key="key" :value="key">
                  {{ name }}
                </option>
              </select>
              <button v-if="expanded" @click="$refs.panel.close()">关闭</button>
              <button
                v-else
                ref="expand"
                class="expand"
                aria-label="全屏预览"
                title="全屏预览"
                @click="expandPanel"
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  aria-hidden="true"
                >
                  <path d="M2 7V2H7 M13 2H18V7 M18 13V18H13 M7 18H2V13" />
                </svg>
              </button>
            </header>
            <div
              class="mock-ledger"
              :class="
                editor ? previewPhase : readPhase === 'otherNight'
                  ? 'phase-otherNight'
                  : 'phase-firstNight'
              "
            >
              <div class="mock-header">
                <div class="mock-brand">
                  <span class="mock-emblem"
                    ><font-awesome-icon :icon="previewPhase === 'phase-day' ? 'sun' : 'cloud-moon'"
                  /></span>
                  <div>
                    <small>{{ brandTitle }}</small>
                    <strong>说书人 · {{ stepLabel }}</strong>
                  </div>
                </div>
              </div>
              <div class="mock-body">
                <div class="mock-hero">
                  <div
                    class="mock-medallion"
                    :class="'team-' + sampleRole.team"
                  >
                    <font-awesome-icon
                      :icon="
                        sampleRole.team === 'demon' ? 'skull' : 'theater-masks'
                      "
                    />
                  </div>
                  <div class="mock-flow-title">
                    <h3>{{ preview.title }}</h3>
                    <span
                      class="mock-team-pill"
                      :class="'team-' + sampleRole.team"
                    >
                      {{ ({ townsfolk: "镇", outsider: "外", demon: "魔", minion: "爪" })[sampleRole.team] || "系" }}
                    </span>
                  </div>
                </div>
                <div class="mock-flow-copy">
                  <div
                    v-if="preview.alert"
                    class="mock-flow-alert"
                    :class="alertTone"
                  >
                    <font-awesome-icon :icon="alertIcon" />
                    <span>{{ preview.alert }}</span>
                  </div>
                  <p v-if="!preview.shared">{{ preview.guide || "已清空（不显示）" }}</p>
                  <p v-if="preview.hint" class="mock-flow-hint">{{ preview.hint }}</p>
                  <p
                    v-for="(item, idx) in preview.hints || []"
                    :key="idx"
                    class="mock-flow-hint"
                    :class="{ active: item.active }"
                  >
                    <span v-if="item.label" class="mock-flow-hint-label">{{ item.label }}：</span>{{ item.text }}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </component>
        <section v-if="!editor || canShowCards" class="player" :class="{ empty: !cards.length }">
          <header>
            <strong><font-awesome-icon icon="address-card" />玩家亮牌</strong>
            <div v-if="cards.length > 1" class="pager">
              <button aria-label="上一张" :disabled="page === 0" @click="page--">‹</button>
              <span aria-live="polite">{{ page + 1 }} / {{ cards.length }}</span>
              <button aria-label="下一张" :disabled="page === cards.length - 1" @click="page++">›</button>
            </div>
            <button aria-label="关联已有卡片" @click="openPicker('card')">
              ＋ 关联
            </button>
          </header>
          <div class="carousel"
            @pointerdown="startSwipe" @pointerup="finishSwipe" @pointercancel="swipeStart = null"
            @click.capture="guardSwipe">
          <article
            v-for="(card, index) in cards"
            :inert="page !== index ? '' : null"
            :style="{ transform: 'translateX(-' + page * 100 + '%)' }"
            :key="card.id"
            class="row"
            @dragover.prevent
            @drop.prevent="dropCard(index)"
          >
            <button
              v-if="!editor && cards.length > 1"
              draggable="true"
              title="拖动排序，或使用上下方向键"
              :aria-label="'调整顺序 ' + card.title"
              @dragstart="startDrag($event, index)"
              @dragend="dragIndex = null"
              @keydown.up.prevent="move(index, -1)"
              @keydown.down.prevent="move(index, 1)"
            >
              ⠿
            </button>
            <a
              draggable="false"
              :id="'flow-title-' + card.id"
              :href="'?tab=cue&card=' + encodeURIComponent(card.id)"
              target="_blank"
              rel="noopener"
              :aria-label="'在新标签页编辑 ' + card.title"
            >
              <span class="card-title">{{ card.title }} ↗</span>
              <span class="mini" v-if="card.lines">
                <span v-for="(line, i) in card.lines" :key="i" class="line">
                  <span
                    v-for="(part, j) in line"
                    :key="j"
                    :style="{ color: part.color }"
                    >{{ part.text }}</span
                  >
                </span>
                <span v-if="card.roles.length" class="badges">
                  <img
                    v-for="role in card.roles"
                    :key="role.id"
                    :src="iconFor(role)"
                    :alt="role.name"
                    :title="role.name"
                  />
                </span>
              </span>
            </a>
            <button
              :aria-label="'解除关联 ' + card.title"
              title="解除关联"
              @click="move(index, 0)"
            >
              {{ editor ? "解除" : "×" }}
            </button>
          </article>
          </div>
        </section>
      </aside>
    </div>
    <dialog
      ref="picker"
      aria-labelledby="picker-title"
      @click.self="$refs.picker.close()"
    >
      <div class="picker-body">
        <header>
          <strong id="picker-title">{{
            picker === "card" ? "关联已有卡片" : "选择提醒"
          }}</strong>
          <button aria-label="关闭" @click="$refs.picker.close()">×</button>
        </header>
        <template v-if="picker === 'card'">
          <input
            ref="search"
            v-model.trim="query"
            type="search"
            placeholder="搜索卡片"
            aria-label="搜索卡片"
          />
          <div class="choices">
            <button
              v-for="card in available"
              :key="card.id"
              @click="choose(card.id)"
            >
              {{ card.title }}
            </button>
            <span v-if="!available.length">没有匹配的卡片</span>
          </div>
        </template>
        <div v-else class="choices">
          <button
            v-for="key in alerts"
            :key="key"
            :aria-pressed="key === alertKey"
            @click="choose(key)"
          >
            {{ definitions[key].label }}
          </button>
        </div>
      </div>
    </dialog>
  </section>
</template>

<script>
import {
  cardRefs,
  editSnakeField,
  snakeScreens,
  screenCopy,
  screenFields,
  statusKeys,
  copyKey,
} from "../copy/nightScreens";
import { buildStepPresetCards } from "../cue/stepPresets";
import { parseCueRichLines } from "../cue/storage";
import { DEFAULT_ROLE_COPY_MAP, DEFAULT_UI_ITEM_MAP } from "../copy/defaults";
import { resolveRoleReminder, resolveUiCopy } from "../copy/storage";
import { previewCards } from "./previewCards";
import { focusMatch } from "./copySearch";

const roles = new Map(Object.entries(DEFAULT_ROLE_COPY_MAP));

export default {
  props: {
    editor: Object,
    scope: String,
    stepLabel: String,
    brandTitle: String,
    screen: Object,
    overrides: Object,
    library: Array,
    target: Object,
  },
  data: () => ({
    condition: "",
    page: 0,
    swipeStart: null,
    swiped: false,
    showLegacy: false,
    expanded: false,
    status: "healthy",
    activeField: "",
    openHintKey: "",
    previewVisibleRecords: {},
    query: "",
    picker: "",
    dragIndex: null,
    labels: { title: "标题", guide: "指引", hint: "专属提醒" },
    alerts: [...new Set(Object.values(statusKeys))],
    definitions: DEFAULT_UI_ITEM_MAP,
  }),
  computed: {
    readPhase() {
      return this.scope === "common" ? "firstNight" : this.scope;
    },
    isRecordHints() {
      return this.editor?.view?.hintsLabel === "辅助记录";
    },
    canShowCards() {
      const cardsKey = this.editor.activeCards || this.editor.view.cards;
      return !!cardsKey && !this.editor.active?.key?.endsWith("Day");
    },
    previewPhase() {
      if (!this.editor) return "";
      const phase = this.editor.activePhase || this.editor.view.phase;
      if (phase) return "phase-" + phase;
      if (this.editor.active?.key?.startsWith("setup")) return "phase-setup";
      return this.editor.active?.key?.endsWith("Night") ? "phase-otherNight" : "phase-day";
    },
    states() {
      if (this.editor) {
        const cardsKey = this.editor.activeCards || this.editor.view.cards;
        const phase = this.editor.activePhase || this.editor.view.phase;
        if (cardsKey && roles.has(this.editor.actor) && phase) {
          return {
            healthy: "正常",
            drunk: "醉酒",
            poisoned: "中毒",
            both: "醉酒且中毒",
            inactive: "能力失效",
            falseInfo: "涡流信息必错",
          };
        }
        return { healthy: "正常" };
      }
      if (this.screen === snakeScreens[2]) return { poisoned: "中毒" };
      if (this.screen.prefix) return { healthy: "换角成功" };
      return {
        healthy: "正常",
        drunk: "醉酒",
        poisoned: "中毒",
        both: "醉酒且中毒",
        inactive: "能力失效",
        falseInfo: "涡流信息必错",
      };
    },
    previewStates() {
      if (!this.states.drunk) return this.states;
      const options = { ...this.states, poisoned: "醉酒/中毒" };
      delete options.drunk;
      delete options.both;
      return options;
    },
    previewStatus: {
      get() {
        return ["drunk", "both"].includes(this.status) ? "poisoned" : this.status;
      },
      set(value) {
        this.status = value;
      },
    },
    variables() {
      return this.screen.prefix
        ? {
            actor: "行动者",
            target: "原恶魔",
            roleName: "新角色",
            alignment: "新阵营",
          }
        : { actor: "行动者" };
    },
    fields() {
      return screenFields(this.screen, this.overrides, this.readPhase);
    },
    alertKey() {
      return this.reminderFor(this.status);
    },
    activeAlertKey() {
      if (this.editor && this.alerts.includes(this.editor.active?.key)) {
        return this.editor.active.key;
      }
      return this.editor ? statusKeys[this.status] : this.alertKey;
    },
    alertTone() {
      if (this.editor?.activeStatusBar) {
        return "danger";
      }
      if (this.activeAlertKey === "vortoxAlert") return "danger";
      if (this.activeAlertKey === "inactiveAbilityAlert") return "warning";
      if (this.editor && this.alerts.includes(this.editor.active?.key)) {
        return "danger";
      }
      return ["poisoned", "both", "falseInfo"].includes(this.status)
        ? "danger"
        : "warning";
    },
    alertIcon() {
      return this.activeAlertKey === "vortoxAlert" || this.status === "falseInfo"
        ? "vortox-cyclone"
        : "exclamation-triangle";
    },
    draft() {
      return screenCopy(this.screen, this.overrides, this.readPhase);
    },
    linkedCount() {
      return Object.keys(this.states).filter((key) => this.reminderFor(key))
        .length;
    },
    cards() {
      if (this.editor) {
        if (!this.canShowCards) return [];
        const context = { roles, libraryCards: this.library, copyOverrides: this.overrides };
        return previewCards(this.editor, context).map(card => ({
          id: card.sourceCardId, title: card.title,
          lines: parseCueRichLines(card.content), roles: card.roles || [],
        }));
      }
      const followUpNotify = this.screen.prefix
        ? {
            kind: "snakecharmer",
            stage: this.screen.id.split(".")[1],
            actorIndex: 0,
            targetIndex: 1,
            newDemonRoleId: "imp",
            newCharmerRoleId: "snakecharmer",
          }
        : null;
      const presets = buildStepPresetCards({
        copyOverrides: this.overrides,
        phase: this.readPhase,
        roles,
        players: ["imp", "snakecharmer"].map((id) => ({ role: roles.get(id) })),
        step: { roleId: "snakecharmer", actorIndexes: [0] },
        libraryCards: this.library,
        selection: { followUpNotify },
      });
      return this.refs().map((ref) => {
        const card = presets.find((item) => item.sourceCardId === ref.id);
        return {
          id: ref.id,
          title: card?.title || ref.title || ref.id,
          lines: card && parseCueRichLines(card.content),
          roles: card?.roles || [],
        };
      });
    },
    available() {
      const linked = new Set(this.cards.map((card) => card.id));
      const query = this.query.toLowerCase();
      const rank = (card) => {
        if (card.id === this.screen.card) return 0;
        return card.boundRoles?.includes(this.editor ? this.editor.actor : "snakecharmer") ? 1 : 2;
      };
      return this.library
        .filter(
          (card) =>
            !linked.has(card.id) && card.title.toLowerCase().includes(query),
        )
        .sort((a, b) => rank(a) - rank(b));
    },
    sampleRole() {
      if (this.editor) return roles.get(this.editor.actor) || { team: "system" };
      return roles.get(
        this.screen === snakeScreens[1] ? "imp" : "snakecharmer",
      );
    },
    preview() {
      if (this.editor) {
        const { title, guide, conditions, active, activeGuide, activeHint, activeStatusBar, hints = [], view } = this.editor;
        const alert = conditions?.find(c => c.key === this.condition) || conditions?.[0];
        const isStatusBarEdit = this.alerts.includes(active?.key);
        const shared = view.titleKey === active?.key || view.conditions?.[active?.key] || isStatusBarEdit;
        const statusKey = statusKeys[this.status];
        const warning = activeStatusBar
          ? activeStatusBar.formatted
          : isStatusBarEdit
            ? guide
            : statusKey && resolveUiCopy(this.overrides, statusKey, { actor: "1号" });
        const previewHints = [];
        if (activeGuide?.customHint && activeGuide.customHint.trim()) {
          previewHints.push({ text: activeGuide.customHint, active: !activeHint });
        }
        for (const item of hints) {
          if (this.isRecordHints && !this.previewVisibleRecords[item.key]) {
            continue;
          }
          if (item.formatted && item.formatted.trim()) {
            previewHints.push({
              label: item.label,
              text: item.formatted,
              active: activeHint?.key === item.key,
            });
          }
        }
        return {
          title,
          guide: shared ? "" : guide,
          hints: previewHints,
          alert: alert?.value || warning,
          shared,
        };
      }
      const demon = this.screen === snakeScreens[1];
      return screenCopy(
        this.screen,
        this.overrides,
        this.readPhase,
        {
          actor: "1号",
          target: "2号",
          alignment: demon ? "邪恶" : "善良",
          roleName: this.sampleRole.name,
        },
        { reminder: this.draft.guide, healthStatus: this.status },
      );
    },
  },
  watch: {
    "cards.length"(count) {
      this.page = Math.min(this.page, Math.max(0, count - 1));
    },
    "editor.active.key": {
      immediate: true,
      handler(key) {
        if (this.editor?.view.conditions?.[key]) this.condition = key;
        else if (!this.condition) this.condition = this.editor?.conditions?.[0]?.key || "";
        if (this.editor?.active.legacy) this.showLegacy = true;
      },
    },
    "screen.id": {
      immediate: true,
      handler() {
        this.page = 0;
        this.showLegacy = Boolean(this.editor?.active?.legacy);
        this.activeField = "";
        this.openHintKey = "";
        this.status = Object.keys(this.states)[0];
      },
    },
    scope() {
      this.activeField = "";
      this.status = Object.keys(this.states)[0];
    },
    target(hit) {
      if (!hit || hit.screen.id !== this.screen.id) return;
      this.$nextTick(() =>
        focusMatch(
          document.getElementById(
            "flow-" + hit.field + (hit.card ? "-" + hit.card : ""),
          ),
          hit,
        ),
      );
    },
  },
  methods: {
    toggleRecordPreview(key) {
      this.$set(this.previewVisibleRecords, key, !this.previewVisibleRecords[key]);
    },
    startSwipe(event) {
      this.swiped = false;
      if (event.target.closest("[draggable=true]") || this.cards.length < 2 || !event.isPrimary || event.button !== 0) return;
      this.swipeStart = event.clientX;
      event.target.setPointerCapture(event.pointerId);
    },
    finishSwipe(event) {
      if (this.swipeStart === null) return;
      const delta = event.clientX - this.swipeStart;
      this.swipeStart = null;
      if (Math.abs(delta) < 32) return;
      this.swiped = true;
      this.page = Math.max(0, Math.min(this.cards.length - 1, this.page - Math.sign(delta)));
    },
    guardSwipe(event) {
      if (!this.swiped || !event.detail) return;
      this.swiped = false;
      event.preventDefault();
      event.stopPropagation();
    },
    insertVariable(field, key) {
      const el = document.getElementById(field.id);
      el.setRangeText("{{" + key + "}}", el.selectionStart, el.selectionEnd, "end");
      this.$emit("field-edit", field.key, el.value);
      el.focus();
    },
    expandPanel() {
      this.expanded = true;
      this.$nextTick(() => this.$refs.panel.showModal());
    },
    closePanel() {
      this.expanded = false;
      this.$nextTick(() => this.$refs.expand.focus({ preventScroll: true }));
    },
    showHint() {
      this.activeField = "hint";
      this.$nextTick(() => document.getElementById("flow-hint")?.focus());
    },
    openFieldHint(field) {
      this.$emit("field-focus", field.key);
      this.openHintKey = field.hintScreen;
      this.$nextTick(() =>
        document.getElementById("editor-screen-hint-" + field.hintScreen)?.focus(),
      );
    },
    clearFieldHint(field) {
      if (field.customHint) {
        this.$emit("hint-edit", field.hintScreen, "");
      }
      if (this.openHintKey === field.hintScreen) this.openHintKey = "";
    },
    iconFor(role) {
      try {
        return require(`@/assets/icons/${role.imageAlt || role.id}.png`);
      } catch {
        return "";
      }
    },
    edit(field, value) {
      if (this.editor && field === "cards") {
        const cardsKey = this.editor.activeCards || this.editor.view.cards;
        const prevCommon = this.overrides.screens?.[cardsKey]?.common || {};
        const nextCommon = { ...prevCommon, cards: value };
        const screens = { ...this.overrides.screens, [cardsKey]: { common: nextCommon } };
        if (this.editor.view.mirror) {
          const mirrorPrev = this.overrides.screens?.[this.editor.view.mirror]?.common || {};
          screens[this.editor.view.mirror] = { common: { ...mirrorPrev, cards: value } };
        }
        this.$emit("change", { ...this.overrides, screens });
        return;
      }
      const next = editSnakeField(
        this.overrides,
        this.screen,
        this.scope,
        field,
        value,
      );
      this.$emit("change", next, {
        mergeKey: field === "cards" ? "" : this.screen.id + this.scope + field,
      });
    },
    reset() {
      const next = JSON.parse(JSON.stringify(this.overrides));
      if (this.scope === "common") {
        for (const field of Object.keys(this.labels))
          delete next.ui[copyKey(this.screen, field)];
        if (!this.screen.prefix && next.roles.snakecharmer) {
          delete next.roles.snakecharmer.firstNightReminder;
          delete next.roles.snakecharmer.otherNightReminder;
        }
      }
      const config = next.screens[this.screen.id];
      if (this.scope === "common") {
        delete next.screens[this.screen.id];
      } else {
        if (config) delete config[this.scope];
        const role = next.roles.snakecharmer;
        if (
          !this.screen.prefix &&
          role &&
          resolveRoleReminder(this.overrides, "snakecharmer", "firstNight") !==
            resolveRoleReminder(this.overrides, "snakecharmer", "otherNight")
        ) {
          delete role[this.scope + "Reminder"];
        }
      }
      this.$emit("change", next);
    },
    refs() {
      if (this.editor) return this.cards.map(({ id }) => ({ id }));
      return [...cardRefs(this.screen, this.fields)];
    },
    reminderFor(key) {
      return (
        this.fields[key] ?? (this.screen.prefix ? "" : statusKeys[key] || "")
      );
    },
    openPicker(type) {
      this.query = "";
      this.picker = type;
      this.$nextTick(() => {
        this.$refs.picker.showModal();
        if (type === "card") this.$refs.search.focus();
      });
    },
    choose(key) {
      this.$refs.picker.close();
      if (this.picker === "card") {
        const refs = this.refs();
        this.edit("cards", [...refs, { id: key }]);
        this.page = refs.length;
      } else {
        this.edit(this.status, key);
      }
    },
    startDrag(event, index) {
      this.dragIndex = index;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", this.cards[index].title);
    },
    dropCard(index) {
      if (this.dragIndex !== null && index !== this.dragIndex) {
        this.move(this.dragIndex, index - this.dragIndex);
      }
      this.dragIndex = null;
    },
    move(index, direction) {
      const refs = this.refs();
      const target = index + direction;
      if (target < 0 || target >= refs.length) return;
      const [ref] = refs.splice(index, 1);
      if (direction) {
        refs.splice(target, 0, ref);
        this.page = target;
      }
      this.edit("cards", refs);
    },
    insert(field, key) {
      const el = document.getElementById("flow-" + field);
      el.focus();
      el.setRangeText(
        "{{" + key + "}}",
        el.selectionStart,
        el.selectionEnd,
        "end",
      );
      el.dispatchEvent(new Event("input", { bubbles: true }));
    },
  },
};
</script>

<style scoped lang="scss">
.snake-flow {
  container-type: inline-size;
  color: #eee4d4;
  --rule: rgba(211, 179, 129, 0.18);
  --gold: #e5bf81;

  .panels {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
    gap: 16px;
  }
  section {
    background: #19181f;
    border-radius: 12px;
    padding: 14px clamp(14px, 2cqw, 24px);
  }
  .result {
    position: sticky;
    top: calc(var(--topbar-height, 73px) + 16px);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  .panel {
    header {
      margin-bottom: 12px;
    }
    header strong {
      margin-right: auto;
    }
    select {
      max-width: 52%;
      min-width: 0;
      background: #100f15;
      border: 1px solid var(--rule);
      border-radius: 6px;
      color: #e5d7c4;
      padding: 5px;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .expand {
      display: grid;
      place-items: center;
      width: 31px;
      height: 31px;
    }
  }
  dialog.panel {
    box-sizing: border-box;
    inset: 0;
    margin: 0;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    border: none;
    border-radius: 0;
    padding: clamp(12px, 3vw, 36px);
    background: #0d0c11;
    scrollbar-width: thin;
    scrollbar-color: #82683c #16141a;
    &[open] {
      display: flex;
    }
    .panel-inner {
      width: min(100%, 600px);
      margin: auto;
    }
  }
  .mock-body {
    padding: 18px;
  }
  .mock-medallion,
  .mock-team-pill {
    flex-shrink: 0;
  }
  .mock-flow-title {
    display: flex;
    align-items: center;
    gap: 8px;
    h3 {
      margin: 0;
      font-size: 20px;
      overflow-wrap: anywhere;
    }
  }
  .mock-flow-copy p {
    overflow-wrap: anywhere;
    margin: 0;
    font-size: 15px;
    line-height: 1.7;
    white-space: pre-wrap;
    & + p {
      margin-top: 6px;
    }
  }
  .mock-flow-copy .mock-flow-hint {
    margin-top: 8px;
    padding: 7px 10px;
    border-radius: 7px;
    border: 1px solid rgba(#e5bf81, 0.24);
    background: rgba(#e5bf81, 0.08);
    color: #edd8b1;
    font-size: 13px;
    line-height: 1.55;
    &.active {
      border-color: rgba(#e5bf81, 0.52);
      background: rgba(#e5bf81, 0.14);
    }
  }
  .mock-flow-hint-label {
    color: var(--gold);
    font-weight: 700;
  }
  .mock-flow-alert {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-bottom: 6px;
    padding: 3px 8px;
    border-radius: 7px;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.25;
    overflow-wrap: anywhere;
    &.warning {
      border: 1px solid rgba(#f0b95c, 0.52);
      background: rgba(#7a4804, 0.36);
      color: #ffe3ab;
    }
    &.danger {
      border: 1px solid rgba(#ff6e6e, 0.58);
      background: rgba(#7c0d0d, 0.42);
      color: #ffd0d0;
    }
  }
  .empty header {
    justify-content: flex-start;
    gap: 18px;
    margin: 0;
  }
  header,
  .row,
  .tokens,
  header strong {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  header {
    justify-content: space-between;
    min-height: 38px;
    margin-bottom: 5px;
  }
  header strong {
    color: #f4d7a2;
    font:
      bold 18px "楷体",
      "Kaiti SC",
      serif;
    svg {
      color: var(--gold);
      font-size: 14px;
    }
  }
  button,
  input,
  textarea {
    box-sizing: border-box;
    font: inherit;
    color: inherit;
    background: transparent;
    border: 0;
  }
  button {
    font-size: 13px;
    padding: 6px 8px;
    color: #d7ccbe;
    cursor: pointer;
    border-radius: 4px;
    &:hover,
    &:focus-visible {
      color: #ffe3ac;
      background: #352b24;
    }
    &:focus-visible {
      outline: 1px solid var(--gold);
    }
  }
  header button {
    color: #bfafa1;
  }
  .legacy { margin-top: 10px; }
  .pager {
    display: flex;
    align-items: center;
    color: var(--gold);
    font: 14px Georgia, serif;
    button { font-size: 24px; padding: 0 10px; }
    button:disabled { opacity: .35; cursor: default; }
  }
  .carousel article .mini {
    margin-top: 5px;
    padding: 10px 8px;
    .badges { margin-top: 4px; }
    .badges img { width: 46px; }
  }
  .carousel {
    display: flex;
    overflow: hidden;
    touch-action: pan-y pinch-zoom;
    user-select: none;
    article { flex: 0 0 100%; min-width: 0; transition: transform .22s ease; }
    img { pointer-events: none; }
    @media (prefers-reduced-motion: reduce) { article { transition: none; } }
  }
  .editor-field {
    padding: 10px 10px 12px;
    margin-bottom: 8px;
    border: 1px solid var(--rule);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.015);
    cursor: pointer;
    transition: border-color 0.16s ease, background 0.16s ease;
    label { margin-right: auto; line-height: 1.5; }
    &.current {
      border-color: rgba(#e5bf81, 0.55);
      background: rgba(#e5bf81, 0.05);
      label { color: var(--gold); }
    }
    button { flex-shrink: 0; padding: 5px; }
    button:disabled { opacity: .45; cursor: default; }
    .delete-field-btn { color: #b7a48a; }
    .delete-field-btn:hover,
    .delete-field-btn:focus-visible { color: #ffe3ac; }
  }
  .empty-fields-note {
    margin: 12px 0 4px;
    padding: 14px 12px;
    border: 1px dashed var(--rule);
    border-radius: 8px;
    font-size: 13px;
    color: var(--muted);
    text-align: center;
  }
  .field-hint-area {
    margin-top: 8px;
  }
  .add-field-hint {
    padding: 4px 8px;
    font-size: 12px;
    color: #d9c39b;
    border: 1px dashed rgba(#e5bf81, 0.3);
    border-radius: 6px;
    &:hover,
    &:focus-visible {
      border-color: rgba(#e5bf81, 0.6);
      color: #ffe3ac;
      background: rgba(#e5bf81, 0.1);
    }
  }
  .field-hint-box {
    padding: 6px 8px 8px;
    border-radius: 6px;
    border: 1px solid rgba(#e5bf81, 0.24);
    background: rgba(#e5bf81, 0.04);
    label {
      font-size: 12px;
      color: var(--gold);
    }
  }
  .integrated-hints {
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px dashed var(--rule);
  }
  .integrated-hints-head {
    margin-bottom: 8px;
    font-size: 12px;
    font-weight: 700;
    color: var(--gold);
    letter-spacing: 0.04em;
  }
  .preview-eye-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 24px;
    border-radius: 5px;
    border: 1px solid transparent;
    color: #9f9285;
    transition: color 0.16s ease, border-color 0.16s ease, background 0.16s ease;
    &:hover,
    &:focus-visible {
      color: #f3d79e;
      border-color: rgba(#e5bf81, 0.35);
      background: rgba(#e5bf81, 0.1);
    }
    &.visible {
      color: var(--gold);
      border-color: rgba(#e5bf81, 0.45);
      background: rgba(#e5bf81, 0.14);
    }
  }
  .entry {
    display: grid;
    grid-template-columns: 66px minmax(0, 1fr);
    margin: 10px 0;
  }
  label {
    color: #bcae9f;
    font-size: 14px;
    line-height: 38px;
  }
  .add-hint {
    grid-column: 1 / -1;
    justify-self: start;
    padding: 7px 0;
    color: #c6b7a9;
  }
  .reminders {
    border-top: 1px solid var(--rule);
    margin-top: 15px;
    padding-top: 8px;
    font-size: 14px;
    summary {
      cursor: pointer;
      display: flex;
      align-items: center;
      padding: 9px 0;
      gap: 10px;
      span {
        margin-left: auto;
        color: #bcae9f;
        font-size: 13px;
      }
      &::after {
        content: "›";
        font: 20px/1 Georgia;
        color: var(--gold);
      }
      &:hover {
        color: var(--gold);
      }
    }
    &[open] summary::after {
      transform: rotate(90deg);
    }
    .row {
      padding: 5px 0;
      button {
        padding: 6px;
      }
      button[aria-pressed="true"] {
        color: var(--gold);
        background: #332c27;
      }
      .reminder {
        margin-left: auto;
        color: #d9c8ae;
      }
    }
  }
  .writing {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  textarea,
  input {
    display: block;
    width: 100%;
    padding: 6px 10px;
    font-size: 15px;
    line-height: 1.6;
    background: transparent;
    border: 1px solid transparent;
    border-radius: 6px;
    resize: none;
    field-sizing: content;
    min-height: 38px;
    &:hover {
      background: #24232b;
    }
    &:focus {
      outline: none;
      background: #201d22;
      border-color: var(--gold);
    }
  }
  .tokens {
    flex-wrap: wrap;
    gap: 3px;
    order: 1;
    margin-top: 4px;
    button {
      color: var(--gold);
      padding: 4px 6px;
    }
  }
  article {
    align-items: baseline;
    padding: 4px 0 10px;
    a {
      flex: 1;
      min-width: 0;
      text-decoration: none;
      color: #d8cbb8;
      font-size: 14px;
      overflow-wrap: anywhere;
      &:hover,
      &:focus-visible {
        color: var(--gold);
      }
      &:hover .mini,
      &:focus-visible .mini {
        border-color: var(--gold);
      }
    }
    .mini {
      display: grid;
      text-align: center;
      padding: 22px 8px;
      margin-top: 10px;
      background: #0d0c11;
      color: #f6ecdb;
      font:
        bold clamp(18px, 2.2cqw, 24px) / 1.55 "楷体",
        serif;
      border-radius: 8px;
      border: 1px solid var(--rule);
    }
    .line {
      min-height: 1.5em;
      white-space: pre-wrap;
    }
    .badges {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      margin-top: 10px;
      gap: 5px;
      img {
        width: 58px;
        border-radius: 50%;
        background: #ecdfc3;
        box-shadow: inset 0 0 9px #855b2c;
      }
    }
  }
  article button:last-child,
  .reminders .row button:last-child:not(.reminder),
  dialog header button {
    font-size: 18px;
  }
  [draggable] {
    cursor: grab;
    font-size: 18px;
  }
  dialog {
    padding: 0;
    width: min(380px, 90vw);
    background: #18151c;
    color: inherit;
    border: 1px solid #82683c;
    border-radius: 10px;
    box-shadow: 0 18px 48px #0009;
    &::backdrop {
      background: #040307b8;
    }
  }
  .picker-body {
    padding: 12px 18px 18px;
  }
  input {
    background: #100e14;
    margin-bottom: 8px;
  }
  .choices {
    display: grid;
    max-height: min(55vh, 100dvh - 165px);
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #82683c #16141a;
    button {
      text-align: left;
      padding: 10px;
      font-size: 14px;
      border-bottom: 1px solid var(--rule);
      &[aria-pressed="true"] {
        color: var(--gold);
        background: #322921;
      }
    }
  }
  @container (max-width: 720px) {
    .result {
      position: static;
    }
    .panels {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @container (max-width: 400px) {
    .entry {
      grid-template-columns: minmax(0, 1fr);
    }
    label {
      line-height: 26px;
    }
    .reminders .row {
      gap: 2px;
      flex-wrap: wrap;
    }
  }
}
</style>
