<template>
  <div
    class="cue-board-backdrop"
    role="dialog"
    aria-modal="true"
    aria-label="夜间亮牌板"
    @click.self="$emit('close')"
  >
    <div class="cue-board-modal" @click.stop>
      <!-- Top Bar -->
      <header class="board-header">
        <div class="board-title-group">
          <span class="board-emblem" aria-hidden="true">
            <font-awesome-icon icon="address-card" />
          </span>
          <div class="board-titles">
            <h3>夜间亮牌板</h3>
            <small v-if="stepLabel"
              >当前步骤：<SeatText :text="stepLabel"
            /></small>
            <small v-else>平板翻转防窥展示 · 兼容旧版卡片 JSON</small>
          </div>
        </div>

        <div class="board-header-actions">
          <button
            class="tool-btn"
            type="button"
            @click="$emit('open-admin')"
            title="打开亮牌卡片配置后台（支持角色绑定与保存到项目文件）"
          >
            <font-awesome-icon icon="cog" />
            <span>后台配置</span>
          </button>
          <button
            class="tool-btn"
            type="button"
            :class="{ active: flipped }"
            @click="$emit('toggle-flip')"
            title="全屏展示时默认旋转 180°"
          >
            <font-awesome-icon icon="redo-alt" />
            <span>180°</span>
          </button>
          <button
            class="tool-btn"
            type="button"
            @click="$emit('toggle-theme')"
            :title="theme === 'dark' ? '切换经典羊皮纸' : '切换暗夜护眼'"
          >
            <font-awesome-icon
              :icon="theme === 'dark' ? 'sun' : 'cloud-moon'"
            />
            <span>{{ theme === "dark" ? "羊皮纸" : "暗夜" }}</span>
          </button>
          <button
            class="tool-btn"
            type="button"
            @click="openExportModal"
            title="多选导出卡片备份 JSON"
          >
            <font-awesome-icon icon="copy" />
            <span>导出</span>
          </button>
          <button
            class="tool-btn"
            type="button"
            @click="triggerImport"
            title="导入卡片备份 JSON（兼容独立版夜间工具）"
          >
            <font-awesome-icon icon="file-upload" />
            <span>导入</span>
          </button>
          <input
            ref="importInput"
            type="file"
            accept=".json"
            class="sr-only-input"
            @change="handleImportFile"
          />
          <button
            class="tool-btn close-btn"
            type="button"
            @click="$emit('close')"
            title="关闭亮牌板"
            aria-label="关闭亮牌板"
          >
            <font-awesome-icon icon="times" />
          </button>
        </div>
      </header>

      <!-- Feedback Toast -->
      <div v-if="notice.text" class="board-notice" :class="notice.type">
        <span>{{ notice.text }}</span>
        <button type="button" class="notice-close" @click="notice.text = ''">
          ✕
        </button>
      </div>

      <!-- Quick Whiteboard Strip -->
      <div class="quick-strip">
        <input
          ref="quickInput"
          :value="quickText"
          type="text"
          class="quick-input"
          placeholder="临时手写大字（回车直接防窥全屏亮牌，或点击存入卡库）"
          @input="quickText = $event.target.value"
          @keydown.enter="handleQuickEnter"
          @keydown.stop
          @keyup.stop
        />
        <button
          class="btn primary"
          type="button"
          :disabled="!quickText.trim()"
          @click="launchQuickCard"
        >
          <font-awesome-icon icon="window-maximize" />
          <span>立即亮牌</span>
        </button>
        <button
          class="btn secondary"
          type="button"
          :disabled="!quickText.trim()"
          @click="saveQuickCard"
        >
          <font-awesome-icon icon="plus-circle" />
          <span>存入卡库</span>
        </button>
      </div>

      <!-- Main Two-Column Body -->
      <div class="board-main">
        <!-- Left List Column -->
        <aside ref="boardSidebar" class="board-sidebar">
          <!-- Step Presets Section -->
          <section v-if="effectivePresets.length" class="card-section">
            <div class="section-head">
              <h4>本步智能推荐</h4>
              <button
                v-if="effectivePresets.length > 1"
                class="mini-link-btn"
                type="button"
                @click="launchPresetSequence(0)"
              >
                <font-awesome-icon icon="play" />
                <span>连播 {{ effectivePresets.length }} 张</span>
              </button>
            </div>
            <div class="card-list">
              <div
                v-for="card in effectivePresets"
                :key="card.id"
                class="card-item preset"
                :class="{ active: selectedKey === card.id }"
                @click="selectCard(card.id)"
              >
                <div class="card-item-info">
                  <div class="card-item-title">
                    <span class="card-icon">{{ card.icon }}</span>
                    <strong>{{ card.title }}</strong>
                    <span
                      v-if="card.roles && card.roles.length"
                      class="token-pill"
                    >
                      含圆牌
                    </span>
                  </div>
                  <small class="card-item-preview">
                    <SeatText :text="plainPreview(card.content)" />
                  </small>
                </div>
                <div class="card-item-actions" @click.stop>
                  <button
                    class="icon-action"
                    type="button"
                    title="临时微调此推荐卡"
                    @click="openEditModal(card)"
                  >
                    ✎
                  </button>
                  <button
                    class="icon-action flash"
                    type="button"
                    title="直接全屏亮牌"
                    @click="launchSingleOrSequence(card)"
                  >
                    ▶
                  </button>
                </div>
              </div>
            </div>
          </section>

          <!-- Custom & Default Library Section -->
          <section class="card-section grow">
            <div class="section-head">
              <h4>常用卡库（{{ libraryCards.length }}）</h4>
              <div class="section-head-actions">
                <button
                  class="mini-link-btn"
                  type="button"
                  @click="openCreateModal"
                  title="新建自定义卡片"
                >
                  <font-awesome-icon icon="plus-circle" />
                  <span>新建</span>
                </button>
                <button
                  class="mini-link-btn muted"
                  type="button"
                  @click="confirmResetDefaults"
                  title="恢复内置默认卡片"
                >
                  恢复默认
                </button>
              </div>
            </div>
            <div class="card-list">
              <div
                v-for="(card, index) in libraryCards"
                :key="card.id"
                :data-card-id="card.id"
                class="card-item"
                :class="{ active: selectedKey === card.id }"
                @click="selectCard(card.id)"
              >
                <div class="card-item-info">
                  <div class="card-item-title">
                    <span class="card-icon">{{ card.icon }}</span>
                    <strong>{{ card.title }}</strong>
                    <span
                      v-if="card.tokenRoles && card.tokenRoles.length"
                      class="token-pill"
                    >
                      含圆牌
                    </span>
                  </div>
                  <small class="card-item-preview">
                    <SeatText :text="plainPreview(card.content)" />
                  </small>
                </div>
                <div class="card-item-actions" @click.stop>
                  <button
                    class="icon-action"
                    type="button"
                    title="编辑卡片"
                    @click="openEditModal(card)"
                  >
                    ✎
                  </button>
                  <button
                    class="icon-action"
                    type="button"
                    :disabled="!canMoveUp(index)"
                    title="上移"
                    @click="moveCard(index, -1)"
                  >
                    ↑
                  </button>
                  <button
                    class="icon-action"
                    type="button"
                    :disabled="index >= libraryCards.length - 1"
                    title="下移"
                    @click="moveCard(index, 1)"
                  >
                    ↓
                  </button>
                  <button
                    class="icon-action danger"
                    type="button"
                    title="删除卡片"
                    @click="deleteLibraryCard(card.id)"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          </section>
        </aside>

        <!-- Right Preview Column -->
        <section class="board-preview-pane">
          <div
            v-if="activeCard && activeCard.storytellerNote"
            class="storyteller-only-note"
          >
            <span class="note-tag">仅说书人可见</span>
            <SeatText :text="activeCard.storytellerNote" />
          </div>

          <div
            class="preview-stage"
            :class="[`theme-${theme}`, { clickable: Boolean(activeCard) }]"
            @click="activeCard && launchActiveCard()"
            title="点击直接全屏防窥展示给玩家"
          >
            <template v-if="activeCard">
              <div class="preview-meta">
                <span>{{ activeCard.icon }} {{ activeCard.title }}</span>
                <span class="preview-hint">点击卡片即可全屏亮牌</span>
              </div>
              <div class="preview-body">
                <div
                  class="preview-text"
                  :style="{ fontSize: previewFontSize }"
                >
                  <div
                    v-for="(line, lineIdx) in activeParsedLines"
                    :key="lineIdx"
                    class="preview-line"
                  >
                    <template v-if="line.length">
                      <SeatText
                        v-for="(seg, segIdx) in line"
                        :key="segIdx"
                        :style="
                          seg.color
                            ? { color: seg.color, '--sa-seat-bg': seg.color }
                            : null
                        "
                        :text="seg.text"
                      />
                    </template>
                    <br v-else />
                  </div>
                </div>
                <div
                  v-if="activeCard.roles && activeCard.roles.length"
                  class="preview-roles"
                >
                  <div
                    v-for="role in activeCard.roles"
                    :key="role.id"
                    class="preview-role-item"
                  >
                    <div class="preview-role-token" :class="[role.team]">
                      <Token :role="role" />
                    </div>
                    <span>{{ role.name }}</span>
                  </div>
                </div>
              </div>
            </template>
            <div v-else class="preview-empty">
              <strong>准备就绪</strong>
              <p>选择左侧卡片，或在顶部输入一句话立即全屏亮牌</p>
            </div>
          </div>

          <div class="preview-actions">
            <button
              class="btn secondary"
              type="button"
              :disabled="!activeCard"
              @click="activeCard && openEditModal(activeCard)"
            >
              <font-awesome-icon icon="user-edit" />
              <span>{{
                activeCard && activeCard.isPreset ? "微调文字" : "编辑此卡"
              }}</span>
            </button>
            <button
              v-if="activeCard && activeCard.isPreset"
              class="btn secondary"
              type="button"
              @click="savePresetAsCustom(activeCard)"
            >
              <font-awesome-icon icon="plus-circle" />
              <span>另存常用</span>
            </button>
            <button
              v-if="
                activeCard && activeCard.isPreset && effectivePresets.length > 1
              "
              class="btn secondary"
              type="button"
              @click="launchPresetSequence(activePresetIndex)"
            >
              <font-awesome-icon icon="play" />
              <span>本步连播 ({{ effectivePresets.length }}张)</span>
            </button>
            <button
              class="btn primary grow"
              type="button"
              :disabled="!activeCard"
              @click="launchActiveCard"
            >
              <font-awesome-icon icon="window-maximize" />
              <span>全屏防窥亮牌</span>
            </button>
          </div>
        </section>
      </div>
    </div>

    <!-- Edit Card Sub-Modal -->
    <div
      v-if="editingCard"
      class="sub-modal-backdrop"
      @click.self="closeEditModal"
    >
      <div class="sub-modal" @click.stop>
        <div class="sub-modal-head">
          <h4>
            {{
              isCreatingCard
                ? "新建常用卡片"
                : editingCard.isPreset
                ? "临时微调本步推荐卡"
                : "编辑卡片"
            }}
          </h4>
          <button
            type="button"
            class="tool-btn close-btn"
            @click="closeEditModal"
          >
            <font-awesome-icon icon="times" />
          </button>
        </div>

        <div class="form-row-split">
          <div class="form-group grow">
            <label>卡片名称</label>
            <input
              v-model="editForm.title"
              type="text"
              placeholder="输入卡片名称"
              @keydown.stop
              @keyup.stop
            />
          </div>
          <div class="form-group icon-field">
            <label>图标 / Emoji</label>
            <input
              v-model="editForm.icon"
              type="text"
              maxlength="4"
              placeholder="😈"
              @keydown.stop
              @keyup.stop
            />
          </div>
        </div>

        <div class="form-group">
          <label>基准字号：{{ editForm.fontSize }}px</label>
          <input
            v-model.number="editForm.fontSize"
            type="range"
            min="24"
            max="80"
            class="font-range"
          />
        </div>

        <div class="form-group">
          <label>卡片内容（选中文字后可点击颜色高亮）</label>
          <div class="color-toolbar">
            <button
              v-for="color in colorPalette"
              :key="color.id"
              type="button"
              class="color-chip"
              :style="{ backgroundColor: color.legacyHex }"
              :title="color.name"
              @click="applyColorToSelection(color.id)"
            >
              {{ color.label }}
            </button>
            <button
              type="button"
              class="color-chip remove"
              title="移除选中文本颜色"
              @click="applyColorToSelection('remove')"
            >
              ✕
            </button>
            <button
              type="button"
              class="newline-btn"
              title="在光标处插入换行"
              @click="insertNewline"
            >
              ↵ 换行
            </button>
          </div>
          <textarea
            ref="editTextarea"
            v-model="editForm.content"
            rows="4"
            placeholder="输入要展示给玩家的文字内容"
            @keydown.stop
            @keyup.stop
          ></textarea>
        </div>

        <div class="sub-modal-actions">
          <button class="btn secondary" type="button" @click="closeEditModal">
            取消
          </button>
          <button
            class="btn primary"
            type="button"
            :disabled="!editForm.title.trim() || !editForm.content.trim()"
            @click="saveEdit"
          >
            <font-awesome-icon icon="check" />
            <span>保存</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Multi-Select Export Sub-Modal -->
    <div
      v-if="showExportModal"
      class="sub-modal-backdrop"
      @click.self="showExportModal = false"
    >
      <div class="sub-modal" @click.stop>
        <div class="sub-modal-head">
          <h4>选择要导出的卡片</h4>
          <button
            type="button"
            class="tool-btn close-btn"
            @click="showExportModal = false"
          >
            <font-awesome-icon icon="times" />
          </button>
        </div>

        <div class="export-toolbar">
          <button
            class="btn secondary compact"
            type="button"
            @click="selectAllExport(true)"
          >
            全选
          </button>
          <button
            class="btn secondary compact"
            type="button"
            @click="selectAllExport(false)"
          >
            取消全选
          </button>
          <span class="export-count">
            已选 {{ exportSelectedIds.length }} / {{ libraryCards.length }} 张
          </span>
        </div>

        <div class="export-list">
          <label
            v-for="card in libraryCards"
            :key="card.id"
            class="export-item"
          >
            <input
              v-model="exportSelectedIds"
              type="checkbox"
              :value="card.id"
            />
            <div class="export-item-text">
              <strong>{{ card.icon }} {{ card.title }}</strong>
              <small>{{ plainPreview(card.content) }}</small>
            </div>
          </label>
        </div>

        <div class="sub-modal-actions">
          <button
            class="btn secondary"
            type="button"
            @click="showExportModal = false"
          >
            取消
          </button>
          <button
            class="btn primary"
            type="button"
            :disabled="!exportSelectedIds.length"
            @click="confirmExport"
          >
            <font-awesome-icon icon="copy" />
            <span>导出选中 JSON</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import Token from "@/components/Token";
import SeatText from "./SeatText";
import { resolveCueTokenRoles } from "../cue/stepPresets";
import {
  CUE_COLOR_PALETTE,
  buildCueExportPayload,
  cloneDefaultCueCards,
  getCuePlainPreview,
  mergeImportedCueCards,
  normalizeCueCard,
  parseCueImportPayload,
  parseCueRichLines,
  wrapSelectionWithColor,
} from "../cue/storage";

export default {
  name: "CueBoardModal",
  components: { SeatText, Token },
  props: {
    libraryCards: {
      type: Array,
      default: () => [],
    },
    presetCards: {
      type: Array,
      default: () => [],
    },
    roles: {
      type: [Object, Map],
      default: null,
    },
    stepLabel: {
      type: String,
      default: "",
    },
    theme: {
      type: String,
      default: "dark",
    },
    flipped: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      quickText: "",
      selectedKey: "",
      presetOverrides: {},
      editingCard: null,
      isCreatingCard: false,
      editForm: {
        title: "",
        icon: "",
        fontSize: 52,
        content: "",
      },
      showExportModal: false,
      exportSelectedIds: [],
      notice: {
        type: "info",
        text: "",
      },
      colorPalette: CUE_COLOR_PALETTE,
    };
  },
  computed: {
    effectivePresets() {
      return this.presetCards.map((card) => {
        const override = this.presetOverrides[card.id];
        return override ? { ...card, ...override } : card;
      });
    },
    effectiveLibraryCards() {
      return this.libraryCards.map((card) => ({
        ...card,
        roles: resolveCueTokenRoles(card.tokenRoles, this.roles),
      }));
    },
    allSelectableCards() {
      return [...this.effectivePresets, ...this.effectiveLibraryCards];
    },
    activeCard() {
      if (!this.allSelectableCards.length) return null;
      return (
        this.allSelectableCards.find((card) => card.id === this.selectedKey) ||
        this.allSelectableCards[0]
      );
    },
    activePresetIndex() {
      if (!this.activeCard || !this.activeCard.isPreset) return 0;
      const idx = this.effectivePresets.findIndex(
        (card) => card.id === this.activeCard.id,
      );
      return idx >= 0 ? idx : 0;
    },
    activeParsedLines() {
      if (!this.activeCard) return [];
      return parseCueRichLines(this.activeCard.content, this.theme);
    },
    previewFontSize() {
      const base = Number(this.activeCard?.fontSize) || 52;
      const clamped = Math.min(Math.max(Math.round(base * 0.72), 20), 54);
      return `${clamped}px`;
    },
  },
  watch: {
    stepLabel() {
      if (this.presetCards && this.presetCards.length) {
        this.selectedKey = this.presetCards[0].id;
      }
    },
    presetCards: {
      immediate: true,
      handler(next) {
        if (
          this.selectedKey &&
          this.allSelectableCards.some((card) => card.id === this.selectedKey)
        ) {
          return;
        }
        if (next && next.length) {
          this.selectedKey = next[0].id;
        } else {
          this.selectedKey = this.libraryCards[0]?.id || "";
        }
      },
    },
  },
  methods: {
    plainPreview(content) {
      return getCuePlainPreview(content);
    },
    showNotice(text, type = "info") {
      this.notice = { text, type };
    },
    selectCard(key) {
      this.selectedKey = key;
    },
    scrollCardIntoView(cardId) {
      this.$nextTick(() => {
        const sidebar = this.$refs.boardSidebar;
        if (!sidebar) return;
        const el = sidebar.querySelector(`[data-card-id="${cardId}"]`);
        if (el && typeof el.scrollIntoView === "function") {
          el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
    },
    handleQuickEnter(event) {
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      this.launchQuickCard();
    },
    launchQuickCard() {
      const text = this.quickText.trim();
      if (!text) return;
      this.$emit("launch-fullscreen", {
        cards: [
          {
            id: `quick_${Date.now()}`,
            title: "临时提示",
            content: text,
            icon: "⚡",
            fontSize: 56,
          },
        ],
        index: 0,
      });
    },
    saveQuickCard() {
      const inputEl = this.$refs.quickInput;
      const raw = inputEl ? inputEl.value : this.quickText;
      const text = String(raw || "").trim();
      if (!text) return;
      const created = normalizeCueCard({
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: text.slice(0, 12) + (text.length > 12 ? "…" : ""),
        content: text,
        icon: "📋",
        fontSize: 52,
      });
      const next = [...this.libraryCards, created];
      this.$emit("update-cards", next);
      this.selectedKey = created.id;
      this.quickText = "";
      if (inputEl) inputEl.value = "";
      this.scrollCardIntoView(created.id);
      this.showNotice("已存入常用卡库");
    },
    launchActiveCard() {
      if (!this.activeCard) return;
      if (this.activeCard.isPreset) {
        this.launchPresetSequence(this.activePresetIndex);
        return;
      }
      const idx = this.effectiveLibraryCards.findIndex(
        (card) => card.id === this.activeCard.id,
      );
      this.$emit("launch-fullscreen", {
        cards: this.effectiveLibraryCards,
        index: idx >= 0 ? idx : 0,
      });
    },
    launchSingleOrSequence(card) {
      const idx = this.effectivePresets.findIndex(
        (item) => item.id === card.id,
      );
      this.launchPresetSequence(idx >= 0 ? idx : 0);
    },
    launchPresetSequence(startIndex = 0) {
      if (!this.effectivePresets.length) return;
      this.$emit("launch-fullscreen", {
        cards: this.effectivePresets,
        index: Math.min(
          Math.max(0, startIndex),
          this.effectivePresets.length - 1,
        ),
      });
    },
    canMoveUp(index) {
      return index > 0;
    },
    moveCard(index, delta) {
      const target = index + delta;
      if (target < 0 || target >= this.libraryCards.length) return;
      const next = [...this.libraryCards];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      this.$emit("update-cards", next);
    },
    deleteLibraryCard(cardId) {
      const next = this.libraryCards.filter((card) => card.id !== cardId);
      this.$emit("update-cards", next);
      if (this.selectedKey === cardId) {
        this.selectedKey = this.effectivePresets[0]?.id || next[0]?.id || "";
      }
    },
    savePresetAsCustom(card) {
      const created = normalizeCueCard({
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: card.title,
        content: card.content,
        icon: card.icon || "📋",
        fontSize: card.fontSize || 52,
        tokenRoles: (card.roles || [])
          .map((role) => role && role.id)
          .filter(Boolean),
      });
      const next = [...this.libraryCards, created];
      this.$emit("update-cards", next);
      this.selectedKey = created.id;
      this.scrollCardIntoView(created.id);
      this.showNotice(`已另存「${created.title}」到常用卡库`);
    },
    confirmResetDefaults() {
      if (
        typeof window !== "undefined" &&
        !window.confirm("确定要恢复内置默认卡片吗？（会保留你新建的自定义卡）")
      ) {
        return;
      }
      const defaults = cloneDefaultCueCards();
      const customOnly = this.libraryCards.filter((card) => !card.isDefault);
      this.$emit("update-cards", [...defaults, ...customOnly]);
      this.showNotice("已恢复内置默认卡片");
    },
    openCreateModal() {
      this.isCreatingCard = true;
      this.editingCard = { id: "" };
      this.editForm = {
        title: "",
        icon: "📋",
        fontSize: 52,
        content: "",
      };
    },
    openEditModal(card) {
      this.isCreatingCard = false;
      this.editingCard = card;
      this.editForm = {
        title: card.title || "",
        icon: card.icon || "📋",
        fontSize: Number(card.fontSize) || 52,
        content: card.content || "",
      };
    },
    closeEditModal() {
      this.editingCard = null;
      this.isCreatingCard = false;
    },
    applyColorToSelection(colorId) {
      const textarea = this.$refs.editTextarea;
      if (!textarea) return;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      if (start === end) {
        this.showNotice("请先在文本框中选中要变色的文字", "warning");
        return;
      }
      const selected = this.editForm.content.slice(start, end);
      const replaced = wrapSelectionWithColor(selected, colorId);
      this.editForm.content =
        this.editForm.content.slice(0, start) +
        replaced +
        this.editForm.content.slice(end);
      this.$nextTick(() => {
        textarea.focus();
        textarea.setSelectionRange(start, start + replaced.length);
      });
    },
    insertNewline() {
      const textarea = this.$refs.editTextarea;
      if (!textarea) return;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      this.editForm.content =
        this.editForm.content.slice(0, start) +
        "\n" +
        this.editForm.content.slice(end);
      this.$nextTick(() => {
        textarea.focus();
        textarea.setSelectionRange(start + 1, start + 1);
      });
    },
    saveEdit() {
      if (!this.editingCard) return;
      const title = this.editForm.title.trim();
      const content = this.editForm.content.trim();
      if (!title || !content) return;

      const patch = {
        title,
        icon: this.editForm.icon.trim().slice(0, 4) || "📋",
        fontSize: Number(this.editForm.fontSize) || 52,
        content,
      };

      if (this.isCreatingCard) {
        const created = normalizeCueCard({
          id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          ...patch,
        });
        const next = [...this.libraryCards, created];
        this.$emit("update-cards", next);
        this.selectedKey = created.id;
        this.scrollCardIntoView(created.id);
        this.showNotice("已新建卡片并存入常用卡库");
      } else if (this.editingCard.isPreset) {
        this.$set(this.presetOverrides, this.editingCard.id, patch);
        this.selectedKey = this.editingCard.id;
        this.showNotice("已更新本步临时亮牌内容");
      } else {
        const next = this.libraryCards.map((card) =>
          card.id === this.editingCard.id ? { ...card, ...patch } : card,
        );
        this.$emit("update-cards", next);
        this.showNotice("卡片已保存");
      }
      this.closeEditModal();
    },
    openExportModal() {
      this.exportSelectedIds = this.libraryCards.map((card) => card.id);
      this.showExportModal = true;
    },
    selectAllExport(checked) {
      this.exportSelectedIds = checked
        ? this.libraryCards.map((card) => card.id)
        : [];
    },
    confirmExport() {
      const selected = this.libraryCards.filter((card) =>
        this.exportSelectedIds.includes(card.id),
      );
      if (!selected.length) return;
      const payload = buildCueExportPayload(selected);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `血染钟楼亮牌卡片_${Date.now()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      this.showExportModal = false;
      this.showNotice(`已导出 ${selected.length} 张卡片 JSON`);
    },
    triggerImport() {
      if (this.$refs.importInput) {
        this.$refs.importInput.click();
      }
    },
    handleImportFile(event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const imported = parseCueImportPayload(e.target.result);
          const merged = mergeImportedCueCards(
            this.libraryCards,
            imported,
            "merge",
          );
          this.$emit("update-cards", merged);
          this.showNotice(`已成功导入并合并 ${imported.length} 张卡片`);
        } catch (error) {
          this.showNotice(`导入失败：${error.message}`, "warning");
        }
      };
      reader.readAsText(file);
    },
  },
};
</script>

<style scoped lang="scss">
@import "@/vars.scss";

$gold: #d8b26e;
$gold-bright: #f3dca8;
$parchment-ink: #efe4cc;
$parchment-muted: rgba(239, 228, 204, 0.72);

.cue-board-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(5, 4, 8, 0.76);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(10px, 2vw, 24px);
}

.cue-board-modal {
  width: min(1040px, 100%);
  height: min(760px, 92dvh);
  display: flex;
  flex-direction: column;
  color: $parchment-ink;
  border-radius: 16px;
  border: 2px solid rgba(0, 0, 0, 0.92);
  background: radial-gradient(
      110% 45% at 50% 0%,
      rgba($gold, 0.12),
      rgba(16, 13, 20, 0) 60%
    ),
    #110e15;
  box-shadow:
    inset 0 0 0 1px rgba($gold, 0.3),
    0 24px 64px rgba(0, 0, 0, 0.8);
  overflow: hidden;
}

.board-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid rgba($gold, 0.24);
  background: linear-gradient(180deg, rgba($gold, 0.1), rgba(0, 0, 0, 0.24));
  flex-shrink: 0;
}

.board-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.board-emblem {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid rgba($gold, 0.5);
  background: radial-gradient(
    circle at 35% 30%,
    rgba($gold, 0.28),
    rgba(0, 0, 0, 0.75)
  );
  color: $gold-bright;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  flex-shrink: 0;
}

.board-titles {
  min-width: 0;
  line-height: 1.25;

  h3 {
    margin: 0;
    font-size: 17px;
    color: #fff8e7;
    letter-spacing: 0.04em;
  }

  small {
    display: block;
    font-size: 12px;
    color: $parchment-muted;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.board-header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.tool-btn {
  min-height: 34px;
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid rgba($gold, 0.28);
  background: rgba(255, 240, 212, 0.05);
  color: $parchment-ink;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition:
    border-color 150ms ease,
    background 150ms ease;

  &:hover {
    border-color: $gold-bright;
    background: rgba($gold, 0.14);
  }

  &.active {
    border-color: $gold-bright;
    background: rgba($gold, 0.24);
    color: #fff;
  }

  &.close-btn {
    padding: 5px 10px;
    &:hover {
      border-color: rgba($demon, 0.8);
      background: rgba($demon, 0.24);
      color: #ffb0b0;
    }
  }
}

.sr-only-input {
  display: none;
}

.board-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 16px;
  font-size: 13px;
  background: rgba($townsfolk, 0.2);
  border-bottom: 1px solid rgba($townsfolk, 0.45);
  color: #dce9ff;

  &.warning {
    background: rgba($minion, 0.2);
    border-bottom-color: rgba($minion, 0.5);
    color: #ffe2be;
  }

  .notice-close {
    background: none;
    border: none;
    color: inherit;
    cursor: pointer;
    font-size: 14px;
    padding: 0 4px;
  }
}

.quick-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-bottom: 1px solid rgba($gold, 0.18);
  background: rgba(0, 0, 0, 0.26);
  flex-shrink: 0;
}

.quick-input {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 38px;
  padding: 6px 12px;
  border-radius: 9px;
  border: 1px solid rgba($gold, 0.34);
  background: rgba(255, 248, 232, 0.06);
  color: #fff8e7;
  font: inherit;
  font-size: 14px;

  &::placeholder {
    color: rgba(239, 228, 204, 0.48);
  }

  &:focus {
    outline: none;
    border-color: $gold-bright;
    background: rgba(255, 248, 232, 0.1);
  }
}

.board-main {
  flex: 1 1 auto;
  display: grid;
  grid-template-columns: minmax(270px, 38%) 1fr;
  min-height: 0;
  overflow: hidden;
}

.board-sidebar {
  border-right: 1px solid rgba($gold, 0.2);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow-y: auto;
}

.board-sidebar,
.preview-body,
.sub-modal,
.export-list {
  scrollbar-width: thin;
  scrollbar-color: rgba($gold-bright, 0.32) transparent;

  &::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
    margin: 4px 0;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba($gold-bright, 0.28);
    border-radius: 999px;

    &:hover {
      background: rgba($gold-bright, 0.5);
    }
  }
}

.card-section {
  display: flex;
  flex-direction: column;
  gap: 8px;

  &.grow {
    flex: 1 1 auto;
  }
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  h4 {
    margin: 0;
    font-size: 12px;
    letter-spacing: 0.08em;
    color: $gold;
    text-transform: uppercase;
  }
}

.section-head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.mini-link-btn {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.38);
  background: rgba($gold, 0.14);
  color: $gold-bright;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;

  &.muted {
    border-color: rgba($gold, 0.2);
    background: transparent;
    color: $parchment-muted;
  }

  &:hover {
    border-color: $gold-bright;
    color: #fff;
  }
}

.card-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.card-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid rgba($gold, 0.22);
  background: rgba(255, 244, 218, 0.04);
  cursor: pointer;
  transition:
    border-color 150ms ease,
    background 150ms ease;

  &.preset {
    border-color: rgba($townsfolk, 0.45);
    background: rgba($townsfolk, 0.12);
  }

  &:hover {
    border-color: rgba($gold-bright, 0.65);
    background: rgba(255, 244, 218, 0.08);
  }

  &.active {
    border-color: $gold-bright;
    background: linear-gradient(135deg, rgba($gold, 0.22), rgba($gold, 0.08));
    box-shadow: inset 0 0 0 1px rgba($gold-bright, 0.25);
  }
}

.card-item-info {
  flex: 1 1 auto;
  min-width: 0;
}

.card-item-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #fff8e7;

  strong {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.token-pill {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba($gold, 0.24);
  color: $gold-bright;
  flex-shrink: 0;
}

.card-item-preview {
  display: block;
  margin-top: 3px;
  font-size: 12px;
  color: $parchment-muted;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-item-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.icon-action {
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 6px;
  border: 1px solid rgba($gold, 0.28);
  background: rgba(0, 0, 0, 0.36);
  color: $parchment-ink;
  font: inherit;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: $gold-bright;
    background: rgba($gold, 0.22);
    color: #fff;
  }

  &.flash {
    border-color: rgba(#7aa5ff, 0.6);
    background: rgba($townsfolk, 0.35);
    color: #fff;
  }

  &.danger:hover:not(:disabled) {
    border-color: rgba($demon, 0.8);
    background: rgba($demon, 0.28);
    color: #ffb2b2;
  }

  &:disabled {
    opacity: 0.3;
    cursor: not-allowed;
  }
}

.board-preview-pane {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  overflow: hidden;
}

.storyteller-only-note {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid rgba($minion, 0.45);
  background: rgba($minion, 0.14);
  color: #ffe3c2;
  font-size: 13px;
  line-height: 1.4;
  flex-shrink: 0;

  .note-tag {
    padding: 2px 7px;
    border-radius: 6px;
    background: rgba($minion, 0.35);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    flex-shrink: 0;
  }
}

.preview-stage {
  flex: 1 1 auto;
  min-height: 0;
  border-radius: 14px;
  padding: 18px 22px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition:
    transform 150ms ease,
    box-shadow 150ms ease;

  &.clickable {
    cursor: pointer;
    &:hover {
      box-shadow: 0 0 0 2px rgba($gold-bright, 0.5);
    }
  }

  &.theme-dark {
    border: 2px solid rgba($gold, 0.36);
    background: radial-gradient(
      90% 80% at 50% 50%,
      #1a1522 0%,
      #0c0a10 75%,
      #070609 100%
    );
    color: #fff6e5;
  }

  &.theme-parchment {
    border: 3px solid #7a6b8e;
    background: linear-gradient(135deg, #efe6d3 0%, #faf6f0 100%);
    color: #543419;
  }
}

.preview-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;
  color: $gold;
  margin-bottom: 8px;
  flex-shrink: 0;

  .theme-parchment & {
    color: #5a4a7a;
  }

  .preview-hint {
    font-weight: 500;
    font-size: 12px;
    opacity: 0.72;
  }
}

.preview-body {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  text-align: center;
  overflow-y: auto;
}

.preview-text {
  font-weight: 800;
  line-height: 1.35;
  word-break: break-word;

  .preview-line {
    min-height: 0.6em;
  }

  ::v-deep .sa-seat-sup {
    font-size: 0.36em;
    min-width: 1.34em;
    height: 1.34em;
    padding: 0 0.22em;
    transform: translateY(-1.25em);
    margin-right: 0.12em;
    background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.22) 0%,
        rgba(0, 0, 0, 0.14) 100%
      ),
      var(--sa-seat-bg, #fff6e5);
    color: #1a130b;
  }

  .theme-parchment & ::v-deep .sa-seat-sup {
    background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.16) 0%,
        rgba(0, 0, 0, 0.18) 100%
      ),
      var(--sa-seat-bg, #543419);
    color: #fbf6ec;
  }
}

.preview-roles {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 16px;
}

.preview-role-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 700;
}

.preview-role-token {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  padding: 2px;
  pointer-events: none;

  &.townsfolk {
    box-shadow: 0 0 14px rgba($townsfolk, 0.55);
  }
  &.outsider {
    box-shadow: 0 0 14px rgba($outsider, 0.55);
  }
  &.minion {
    box-shadow: 0 0 14px rgba($minion, 0.55);
  }
  &.demon {
    box-shadow: 0 0 14px rgba($demon, 0.6);
  }

  ::v-deep .token {
    width: 100%;
    height: 100%;
    position: relative;
  }
}

.preview-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 8px;
  opacity: 0.75;

  strong {
    font-size: 20px;
  }

  p {
    margin: 0;
    font-size: 14px;
  }
}

.preview-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.btn {
  min-height: 40px;
  padding: 6px 14px;
  border-radius: 10px;
  border: 1px solid rgba($gold, 0.34);
  background: linear-gradient(
    180deg,
    rgba(56, 48, 44, 0.85),
    rgba(18, 14, 17, 0.94)
  );
  color: $parchment-ink;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;

  &:hover:not(:disabled) {
    border-color: $gold-bright;
    color: #fff;
  }

  &.primary {
    border-color: rgba(#7aa5ff, 0.78);
    background: linear-gradient(
      180deg,
      rgba($townsfolk, 0.94),
      rgba(#10358a, 0.96)
    );
    color: #fff;
  }

  &.grow {
    flex: 1 1 auto;
  }

  &.compact {
    min-height: 32px;
    padding: 4px 10px;
    font-size: 13px;
  }

  &:disabled {
    opacity: 0.38;
    cursor: not-allowed;
  }
}

/* Sub-modals (Edit / Export) */
.sub-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1300;
  background: rgba(0, 0, 0, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.sub-modal {
  width: min(560px, 100%);
  max-height: 86dvh;
  overflow-y: auto;
  padding: 18px;
  border-radius: 14px;
  border: 1px solid rgba($gold, 0.45);
  background: #17131d;
  color: $parchment-ink;
  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.82);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sub-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;

  h4 {
    margin: 0;
    font-size: 16px;
    color: $gold-bright;
  }
}

.form-row-split {
  display: flex;
  gap: 10px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;

  &.grow {
    flex: 1 1 auto;
  }

  &.icon-field {
    width: 110px;
    flex-shrink: 0;
  }

  label {
    font-size: 12px;
    font-weight: 700;
    color: $gold;
  }

  input[type="text"],
  textarea {
    width: 100%;
    padding: 9px 11px;
    border-radius: 8px;
    border: 1px solid rgba($gold, 0.35);
    background: rgba(255, 248, 232, 0.06);
    color: #fff8e7;
    font: inherit;
    font-size: 14px;
    box-sizing: border-box;

    &:focus {
      outline: none;
      border-color: $gold-bright;
    }
  }

  textarea {
    resize: vertical;
    min-height: 92px;
  }
}

.font-range {
  width: 100%;
  accent-color: $gold;
  cursor: pointer;
}

.color-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.color-chip {
  width: 30px;
  height: 30px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.35);
  color: #fff;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;

  &.remove {
    background: #5c5266;
  }
}

.newline-btn {
  height: 30px;
  padding: 0 10px;
  border-radius: 6px;
  border: 1px solid rgba($gold, 0.35);
  background: rgba($gold, 0.14);
  color: $gold-bright;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.export-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;

  .export-count {
    margin-left: auto;
    font-size: 12px;
    color: $parchment-muted;
  }
}

.export-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: 300px;
  overflow-y: auto;
}

.export-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 8px;
  border: 1px solid rgba($gold, 0.24);
  background: rgba(255, 244, 218, 0.04);
  cursor: pointer;

  input[type="checkbox"] {
    width: 18px;
    height: 18px;
    accent-color: $gold;
  }

  .export-item-text {
    min-width: 0;
    flex: 1;

    strong {
      display: block;
      font-size: 14px;
      color: #fff8e7;
    }

    small {
      display: block;
      font-size: 12px;
      color: $parchment-muted;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
}

.sub-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid rgba($gold, 0.18);
}

@media (max-width: 780px) {
  .board-main {
    grid-template-columns: 1fr;
    grid-template-rows: 46% 54%;
  }

  .board-sidebar {
    border-right: none;
    border-bottom: 1px solid rgba($gold, 0.2);
  }

  .quick-strip {
    flex-wrap: wrap;
  }
}
</style>
