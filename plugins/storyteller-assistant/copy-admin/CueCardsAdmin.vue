<template>
  <div class="cue-admin-parchment">
    <!-- Top Status Banner -->
    <div class="parchment-header">
      <div class="parchment-title">
        <h2>血染钟楼 · 夜间亮牌卡片配置</h2>
        <p>
          支持为不同角色/夜晚步骤绑定专属亮牌文案；修改自动同步至魔典，点击“保存到项目文件”可随
          Git 同步至平板与其他设备。
        </p>
      </div>
      <div class="parchment-header-actions">
        <span
          class="sync-badge"
          :class="{ dirty: fileSyncAvailable && hasUnsavedProjectChanges }"
          :title="projectSaveTooltip"
        >
          {{
            fileSyncAvailable
              ? hasUnsavedProjectChanges
                ? "有未写入项目文件的修改"
                : "已同步至 cue/cards.json"
              : "已保存至浏览器本地存储"
          }}
        </span>
        <button
          v-if="fileSyncAvailable"
          type="button"
          class="p-btn"
          :class="{ highlight: hasUnsavedProjectChanges }"
          :disabled="isSavingToProject || !hasUnsavedProjectChanges"
          @click="saveToProjectFile"
        >
          {{
            isSavingToProject
              ? "保存中…"
              : hasUnsavedProjectChanges
              ? "💾 保存到项目文件"
              : "✓ 已同步项目文件"
          }}
        </button>
        <button
          type="button"
          class="p-btn secondary"
          @click="confirmResetDefaults"
          title="恢复默认内置卡片（保留自定义卡）"
        >
          ↺ 恢复默认
        </button>
      </div>
    </div>

    <div class="parchment-main">
      <!-- Left Panel -->
      <div class="left-panel">
        <!-- Custom Card Section -->
        <div class="custom-card-section">
          <div class="custom-card-top">
            <h3>自定义卡片</h3>
            <div class="custom-card-buttons">
              <button
                type="button"
                class="add-card-btn"
                title="新建亮牌卡片"
                @click="openCreateModal"
              >
                + 新建
              </button>
              <button
                type="button"
                @click="openExportModal"
                title="导出卡片 JSON"
              >
                📥 导出
              </button>
              <button
                type="button"
                @click="triggerImport"
                title="导入卡片 JSON（兼容老版工具）"
              >
                📤 导入
              </button>
              <input
                ref="importFile"
                type="file"
                accept=".json"
                class="hidden-file"
                @change="handleFileImport"
              />
            </div>
          </div>

          <div class="role-filter-row">
            <select
              id="cue-edition-filter"
              v-model="editionFilter"
              class="edition-filter-select"
              aria-label="按剧本筛选"
            >
              <option value="all">全部剧本</option>
              <option
                v-for="ed in supportedEditions"
                :key="ed.id"
                :value="ed.id"
              >
                {{ ed.name }}
              </option>
            </select>
            <select
              id="cue-team-filter"
              v-model="teamFilter"
              class="team-filter-select"
              aria-label="按角色类型筛选"
            >
              <option value="all">全部类型</option>
              <option
                v-for="team in teamFilterOptions"
                :key="team.id"
                :value="team.id"
              >
                {{ team.label }}
              </option>
            </select>
            <select
              id="cue-role-filter"
              v-model="roleFilter"
              class="role-filter-select"
              aria-label="按绑定角色筛选"
            >
              <option value="all">
                全部卡片（{{ filteredByEditionCount }}）
              </option>
              <option v-if="teamFilter === 'all'" value="global">
                仅全局通用卡
              </option>
              <optgroup
                v-for="group in visibleBindableRoleGroups"
                :key="group.label"
                :label="group.label"
              >
                <option
                  v-for="role in group.items"
                  :key="role.id"
                  :value="role.id"
                >
                  {{ role.name }}
                </option>
              </optgroup>
            </select>
            <button
              v-if="roleFilter !== 'all' && roleFilter !== 'global'"
              type="button"
              class="jump-copy-btn"
              :title="`跳转到「${getRoleName(roleFilter)}」说书指引文案`"
              @click="jumpToCopy(roleFilter)"
            >
              📖 指引文案 ↗
            </button>
          </div>
        </div>

        <!-- Card Selector -->
        <div class="card-selector">
          <div class="selector-head">
            <h3>卡片列表（{{ filteredCards.length }}）</h3>
          </div>

          <div v-if="!filteredCards.length" class="empty-list-tip">
            当前筛选条件下暂无卡片，可点击上方添加或切换筛选。
          </div>

          <div v-else ref="cardList" class="card-buttons">
            <div
              v-for="group in displayGroups"
              :key="group.key"
              class="card-group"
            >
              <div v-if="group.showHeader" class="card-group-header">
                <button
                  type="button"
                  class="card-group-toggle"
                  @click="toggleGroupCollapse(group.key)"
                >
                  <span class="group-caret">{{
                    collapsedGroups[group.key] ? "▸" : "▾"
                  }}</span>
                  <strong>{{ group.label }}</strong>
                  <span v-if="group.groupLabel" class="group-team-tag">
                    {{ group.groupLabel }}
                  </span>
                  <span class="group-count">{{ group.cards.length }}</span>
                </button>
                <button
                  v-if="group.roleId"
                  type="button"
                  class="group-copy-link"
                  :title="`跳转到「${group.label}」说书指引文案`"
                  @click.stop="jumpToCopy(group.roleId)"
                >
                  📖 指引文案 ↗
                </button>
              </div>

              <div
                v-show="!group.showHeader || !collapsedGroups[group.key]"
                class="card-group-items"
              >
                <div
                  v-for="card in group.cards"
                  :key="`${group.key}:${card.id}`"
                  :data-card-id="card.id"
                  class="card-btn"
                  :class="{ active: selectedCardId === card.id }"
                  @click="selectCard(card.id)"
                >
                  <div class="card-btn-left">
                    <strong>{{ card.icon }} {{ card.title }}</strong>
                    <div class="binding-chips">
                      <span
                        v-if="!card.boundRoles || !card.boundRoles.length"
                        class="bind-chip global"
                      >
                        全局通用
                      </span>
                      <button
                        v-for="roleId in card.boundRoles || []"
                        :key="roleId"
                        type="button"
                        class="bind-chip bind-chip-link"
                        :title="`跳转到「${getRoleName(roleId)}」说书指引文案`"
                        @click.stop="jumpToCopy(roleId)"
                      >
                        {{ getRoleName(roleId) }} ↗
                      </button>
                      <span
                        v-if="
                          card.showTokens ||
                          (card.tokenRoles && card.tokenRoles.length)
                        "
                        class="bind-chip token"
                      >
                        含圆牌
                      </span>
                    </div>
                    <small>{{ plainPreview(card.content) }}</small>
                  </div>
                  <div class="card-btn-actions" @click.stop>
                    <button
                      type="button"
                      class="card-btn-action"
                      title="编辑与绑定角色"
                      @click="openEditModal(card)"
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      class="card-btn-action"
                      :disabled="!canMoveUp(group.cards, card.id)"
                      title="上移"
                      @click="moveCard(group.cards, card.id, -1)"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      class="card-btn-action"
                      :disabled="!canMoveDown(group.cards, card.id)"
                      title="下移"
                      @click="moveCard(group.cards, card.id, 1)"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      class="card-btn-action"
                      title="删除"
                      @click="removeCard(card.id)"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Right Panel -->
      <div class="right-panel">
        <div class="card-display">
          <div
            class="card"
            :class="{ clickable: Boolean(selectedCard) }"
            @click="selectedCard && openEnlargeModal()"
            title="点击全屏放大预览"
          >
            <template v-if="selectedCard">
              <div class="card-title">
                {{ selectedCard.icon }} {{ selectedCard.title }}
              </div>
              <div class="preview-bind-summary">
                <span
                  v-if="
                    !selectedCard.boundRoles || !selectedCard.boundRoles.length
                  "
                  class="bind-chip global"
                >
                  全局通用（魔典亮牌板随时可选）
                </span>
                <template v-else>
                  <span class="bind-prefix">绑定步骤/角色：</span>
                  <button
                    v-for="roleId in selectedCard.boundRoles"
                    :key="roleId"
                    type="button"
                    class="bind-chip bind-chip-link"
                    :title="`跳转到「${getRoleName(roleId)}」说书指引文案`"
                    @click.stop="jumpToCopy(roleId)"
                  >
                    {{ getRoleName(roleId) }} ↗
                  </button>
                </template>
                <span v-if="selectedCard.showTokens" class="bind-chip token">
                  全屏自动附带角色圆牌
                </span>
                <span v-if="selectedTokenRoles.length" class="bind-chip token">
                  固定圆牌：{{
                    selectedTokenRoles.map((role) => role.name).join("、")
                  }}
                </span>
              </div>
              <div
                class="card-content"
                :style="{ fontSize: `${selectedCard.fontSize || 48}px` }"
              >
                <div
                  v-for="(line, lineIdx) in selectedParsedLines"
                  :key="lineIdx"
                  class="content-line"
                >
                  <template v-if="line.length">
                    <span
                      v-for="(seg, segIdx) in line"
                      :key="segIdx"
                      :style="seg.color ? { color: seg.color } : null"
                      >{{ seg.text }}</span
                    >
                  </template>
                  <br v-else />
                </div>
              </div>
              <div v-if="selectedTokenRoles.length" class="preview-tokens-row">
                <div
                  v-for="role in selectedTokenRoles"
                  :key="role.id"
                  class="preview-token-item"
                >
                  <div class="preview-token-circle" :class="[role.team]">
                    <span
                      v-if="getRoleIconUrl(role)"
                      class="preview-token-icon"
                      :style="{
                        backgroundImage: `url(${getRoleIconUrl(role)})`,
                      }"
                    ></span>
                    <svg viewBox="0 0 150 150" class="preview-token-svg">
                      <path
                        d="M 13 75 C 13 160, 138 160, 138 75"
                        :id="`cue-preview-curve-${role.id}`"
                        fill="transparent"
                      />
                      <text
                        width="150"
                        x="66.6%"
                        text-anchor="middle"
                        class="preview-token-label"
                      >
                        <textPath :href="`#cue-preview-curve-${role.id}`">
                          {{ role.name }}
                        </textPath>
                      </text>
                    </svg>
                  </div>
                  <span class="preview-token-name">{{ role.name }}</span>
                </div>
              </div>
            </template>
            <template v-else>
              <div class="card-title">准备就绪</div>
              <div class="card-content">选择左侧卡片查看或编辑</div>
            </template>
          </div>

          <div class="buttons-group">
            <button
              type="button"
              class="p-btn"
              :disabled="!selectedCard"
              @click="selectedCard && openEditModal(selectedCard)"
            >
              ✎ 编辑与绑定角色
            </button>
            <button
              type="button"
              class="p-btn"
              :disabled="!selectedCard"
              @click="openEnlargeModal"
            >
              🔍 放大预览
            </button>
            <button
              type="button"
              class="p-btn secondary"
              :disabled="!selectedCard"
              @click="selectedCardId = ''"
            >
              清除预览
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Fullscreen Enlarge Preview Modal (classic parchment style) -->
    <div
      v-if="showEnlargeModal && selectedCard"
      class="parchment-modal"
      @click.self="showEnlargeModal = false"
    >
      <button
        type="button"
        class="modal-close"
        @click="showEnlargeModal = false"
      >
        ✕
      </button>
      <div class="modal-card">
        <div
          class="modal-card-content"
          :style="{
            fontSize: `${Math.min((selectedCard.fontSize || 48) * 2.4, 132)}px`,
          }"
        >
          <div
            v-for="(line, lineIdx) in selectedParsedLines"
            :key="lineIdx"
            class="content-line"
          >
            <template v-if="line.length">
              <span
                v-for="(seg, segIdx) in line"
                :key="segIdx"
                :style="seg.color ? { color: seg.color } : null"
                >{{ seg.text }}</span
              >
            </template>
            <br v-else />
          </div>
        </div>
        <div
          v-if="selectedTokenRoles.length"
          class="preview-tokens-row modal-tokens-row"
        >
          <div
            v-for="role in selectedTokenRoles"
            :key="role.id"
            class="preview-token-item"
          >
            <div class="preview-token-circle large" :class="[role.team]">
              <span
                v-if="getRoleIconUrl(role)"
                class="preview-token-icon"
                :style="{ backgroundImage: `url(${getRoleIconUrl(role)})` }"
              ></span>
              <svg viewBox="0 0 150 150" class="preview-token-svg">
                <path
                  d="M 13 75 C 13 160, 138 160, 138 75"
                  :id="`cue-modal-curve-${role.id}`"
                  fill="transparent"
                />
                <text
                  width="150"
                  x="66.6%"
                  text-anchor="middle"
                  class="preview-token-label"
                >
                  <textPath :href="`#cue-modal-curve-${role.id}`">
                    {{ role.name }}
                  </textPath>
                </text>
              </svg>
            </div>
            <span class="preview-token-name large">{{ role.name }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Edit & Role-Binding Modal -->
    <div v-if="editingCard" class="parchment-edit-modal">
      <div class="edit-modal-content">
        <h3>
          {{ isCreatingCard ? "新建卡片与角色绑定" : "编辑卡片与角色绑定" }}
        </h3>

        <div class="edit-row-split">
          <div class="edit-form-group grow">
            <label>卡片名称</label>
            <input
              v-model="editForm.title"
              type="text"
              placeholder="输入卡片名称"
            />
          </div>
          <div class="edit-form-group icon-box">
            <label>卡片 Logo</label>
            <input
              v-model="editForm.icon"
              type="text"
              maxlength="4"
              placeholder="😈"
            />
          </div>
        </div>

        <div class="edit-form-group">
          <label>卡片内容字体大小：{{ editForm.fontSize }}px</label>
          <input
            v-model.number="editForm.fontSize"
            type="range"
            min="24"
            max="80"
          />
        </div>

        <div class="edit-form-group">
          <label>卡片内容</label>
          <div class="color-toolbar">
            <span class="toolbar-label">颜色：</span>
            <button
              v-for="color in colorPalette"
              :key="color.id"
              type="button"
              class="color-button"
              :style="{ backgroundColor: color.legacyHex }"
              :title="color.name"
              @click="applyColor(color.id)"
            >
              {{ color.label }}
            </button>
            <button
              type="button"
              class="color-button remove"
              title="移除颜色"
              @click="applyColor('remove')"
            >
              ✕
            </button>
            <button
              type="button"
              class="newline-button"
              title="在光标处添加换行"
              @click="insertNewline"
            >
              ↵ 换行
            </button>
          </div>
          <div class="var-toolbar">
            <span class="toolbar-label">插入魔典变量：</span>
            <button
              v-for="v in dynamicVariables"
              :key="v.token"
              type="button"
              class="var-chip"
              :title="v.desc"
              @click="insertVariable(v.token)"
            >
              + {{ v.label }}
            </button>
          </div>
          <textarea
            ref="editTextarea"
            v-model="editForm.content"
            rows="4"
            placeholder="输入卡片内容（选中文本后点击上方颜色按钮变色）"
          ></textarea>
        </div>

        <div class="edit-form-group">
          <div class="binding-head-row">
            <label>
              绑定角色 / 夜晚步骤（已选
              {{ editForm.boundRoles.length }} 项，不选则为全局通用卡）
            </label>
            <button
              v-if="editForm.boundRoles.length"
              type="button"
              class="clear-bind-btn"
              @click="editForm.boundRoles = []"
            >
              清空绑定
            </button>
          </div>

          <div class="picker-filter-bar">
            <select
              v-model="rolePickerEdition"
              class="picker-edition-select"
              aria-label="按剧本筛选绑定角色"
            >
              <option value="all">全部剧本</option>
              <option value="system">系统夜晚步骤</option>
              <option
                v-for="ed in supportedEditions"
                :key="ed.id"
                :value="ed.id"
              >
                {{ ed.name }}
              </option>
            </select>
            <div class="picker-search-wrap">
              <input
                v-model.trim="rolePickerQuery"
                type="text"
                class="picker-search-input"
                placeholder="筛选角色 / 夜晚步骤…"
              />
              <button
                v-if="rolePickerQuery"
                type="button"
                class="picker-search-clear"
                title="清空筛选"
                @click="rolePickerQuery = ''"
              >
                ×
              </button>
            </div>
          </div>

          <div class="role-binding-picker">
            <div
              v-for="group in filteredBindableRoleGroups"
              :key="group.label"
              class="role-bind-group"
            >
              <span class="group-name">{{ group.label }}</span>
              <div class="group-chips">
                <button
                  v-for="role in group.items"
                  :key="role.id"
                  type="button"
                  class="role-toggle-chip"
                  :class="{
                    selected: editForm.boundRoles.includes(role.id),
                  }"
                  @click="toggleRoleBinding(role.id)"
                >
                  {{ role.name }}
                </button>
              </div>
            </div>
            <div
              v-if="!filteredBindableRoleGroups.length"
              class="picker-empty-hint"
            >
              没有匹配的角色或步骤
            </div>
          </div>

          <label class="token-checkbox-row">
            <input v-model="editForm.showTokens" type="checkbox" />
            <span>
              全屏亮牌时自动附带魔典关联角色圆牌（如恶魔伪装、洗脑/变身角色等）
            </span>
          </label>
        </div>

        <div class="edit-form-group">
          <div class="binding-head-row">
            <label>
              自定义附带角色圆牌（已选
              {{ editForm.tokenRoles.length }} 项，可与上方自动圆牌叠加）
            </label>
            <button
              v-if="editForm.tokenRoles.length"
              type="button"
              class="clear-bind-btn"
              @click="editForm.tokenRoles = []"
            >
              清空圆牌
            </button>
          </div>

          <div class="picker-filter-bar">
            <select
              v-model="tokenPickerEdition"
              class="picker-edition-select"
              aria-label="按剧本筛选附带圆牌角色"
            >
              <option value="all">全部剧本</option>
              <option
                v-for="ed in supportedEditions"
                :key="ed.id"
                :value="ed.id"
              >
                {{ ed.name }}
              </option>
            </select>
            <div class="picker-search-wrap">
              <input
                v-model.trim="tokenPickerQuery"
                type="text"
                class="picker-search-input"
                placeholder="筛选圆牌角色…"
              />
              <button
                v-if="tokenPickerQuery"
                type="button"
                class="picker-search-clear"
                title="清空筛选"
                @click="tokenPickerQuery = ''"
              >
                ×
              </button>
            </div>
          </div>

          <div class="role-binding-picker token-role-picker">
            <div
              v-for="group in filteredTokenRoleGroups"
              :key="group.label"
              class="role-bind-group"
            >
              <span class="group-name">{{ group.label }}</span>
              <div class="group-chips">
                <button
                  v-for="role in group.items"
                  :key="role.id"
                  type="button"
                  class="role-toggle-chip"
                  :class="{
                    selected: editForm.tokenRoles.includes(role.id),
                  }"
                  @click="toggleTokenRole(role.id)"
                >
                  {{ role.name }}
                </button>
              </div>
            </div>
            <div
              v-if="!filteredTokenRoleGroups.length"
              class="picker-empty-hint"
            >
              没有匹配的角色
            </div>
          </div>
        </div>

        <div class="edit-modal-buttons">
          <button type="button" class="p-btn secondary" @click="closeEditModal">
            取消
          </button>
          <button
            type="button"
            class="p-btn"
            :disabled="!editForm.title.trim() || !editForm.content.trim()"
            @click="saveCardEdit"
          >
            {{ isCreatingCard ? "创建卡片" : "保存卡片" }}
          </button>
        </div>
      </div>
    </div>

    <!-- Multi-Select Export Modal -->
    <div
      v-if="showExportModal"
      class="parchment-edit-modal"
      @click.self="showExportModal = false"
    >
      <div class="edit-modal-content export-box">
        <h3>选择要导出的卡片</h3>
        <div class="export-select-all">
          <button type="button" class="p-btn" @click="selectAllExport(true)">
            全选
          </button>
          <button
            type="button"
            class="p-btn secondary"
            @click="selectAllExport(false)"
          >
            取消全选
          </button>
        </div>
        <div class="export-card-list">
          <label v-for="card in cards" :key="card.id" class="export-card-item">
            <input
              v-model="exportSelectedIds"
              type="checkbox"
              :value="card.id"
            />
            <div class="export-card-text">
              <strong>{{ card.icon }} {{ card.title }}</strong>
              <small>{{ plainPreview(card.content) }}</small>
            </div>
          </label>
        </div>
        <div class="edit-modal-buttons">
          <button
            type="button"
            class="p-btn secondary"
            @click="showExportModal = false"
          >
            取消
          </button>
          <button
            type="button"
            class="p-btn"
            :disabled="!exportSelectedIds.length"
            @click="confirmExport"
          >
            导出选中卡片
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import rolesJSON from "@/roles.json";
import { localizeRole } from "@/locales";
import {
  DEFAULT_SYSTEM_STEPS,
  SUPPORTED_EDITIONS,
  SUPPORTED_EDITION_MAP,
  TEAM_LABELS,
  TEAM_ORDER,
} from "../copy/defaults";
import {
  getSupportedEditionsForRole,
  isRoleInSupportedEdition,
} from "../editions";
import {
  CUE_CARDS_STORAGE_KEY,
  CUE_COLOR_PALETTE,
  CUE_DYNAMIC_VARIABLES,
  areCueCardListsEqual,
  buildCueExportPayload,
  cloneDefaultCueCards,
  fetchProjectCueStatus,
  getCuePlainPreview,
  getProjectCueConfig,
  loadCueConfig,
  mergeImportedCueCards,
  normalizeCueCard,
  parseCueImportPayload,
  parseCueRichLines,
  persistCueCardsToProject,
  saveCueCards,
  wrapSelectionWithColor,
} from "../cue/storage";

const buildBindableRoleGroups = () => {
  const groups = [
    {
      label: "系统夜晚步骤",
      edition: "system",
      items: DEFAULT_SYSTEM_STEPS.map((step) => ({
        id: step.id,
        name: step.defaultRoleName,
        edition: "system",
      })),
    },
  ];

  const supportedRoles = rolesJSON
    .filter((role) => isRoleInSupportedEdition(role))
    .map((rawRole) => {
      const localized = localizeRole(rawRole);
      const editions = getSupportedEditionsForRole(rawRole);
      return {
        id: rawRole.id,
        name: localized.name || rawRole.name,
        team: rawRole.team,
        edition: editions[0] || rawRole.edition,
        editions,
        imageAlt: rawRole.imageAlt || "",
      };
    });

  SUPPORTED_EDITIONS.forEach((edition) => {
    const editionRoles = supportedRoles.filter((role) =>
      role.editions.includes(edition.id),
    );
    TEAM_ORDER.forEach((team) => {
      const items = editionRoles.filter((role) => role.team === team);
      if (items.length) {
        groups.push({
          label: `${edition.name} · ${TEAM_LABELS[team] || team}`,
          edition: edition.id,
          items,
        });
      }
    });
  });

  return groups;
};

const buildTokenRoleGroups = (bindableGroups) =>
  bindableGroups.slice(1).map((group) => ({
    label: group.label,
    edition: group.edition,
    items: group.items,
  }));

export default {
  name: "CueCardsAdmin",
  props: {
    targetRoleRequest: {
      type: Object,
      default: null,
    },
  },
  data() {
    const initialConfig = loadCueConfig();
    const projectConfig = getProjectCueConfig();
    const groups = buildBindableRoleGroups();
    return {
      cards: initialConfig.cards,
      projectCards: projectConfig.cards,
      fileSyncAvailable: false,
      projectFilePath: "",
      isSavingToProject: false,
      selectedCardId: initialConfig.cards[0]?.id || "",
      editionFilter: "all",
      teamFilter: "all",
      roleFilter: "all",
      teamFilterOptions: [
        { id: "system", label: "系统夜晚步骤" },
        ...TEAM_ORDER.map((team) => ({
          id: team,
          label: TEAM_LABELS[team] || team,
        })),
      ],
      supportedEditions: SUPPORTED_EDITIONS,
      editionNameMap: SUPPORTED_EDITION_MAP,
      showEnlargeModal: false,
      editingCard: null,
      isCreatingCard: false,
      editForm: {
        title: "",
        icon: "",
        fontSize: 52,
        content: "",
        boundRoles: [],
        showTokens: false,
        tokenRoles: [],
      },
      showExportModal: false,
      exportSelectedIds: [],
      colorPalette: CUE_COLOR_PALETTE,
      dynamicVariables: CUE_DYNAMIC_VARIABLES,
      bindableRoleGroups: groups,
      tokenRoleGroups: buildTokenRoleGroups(groups),
      rolePickerEdition: "all",
      rolePickerQuery: "",
      tokenPickerEdition: "all",
      tokenPickerQuery: "",
      collapsedGroups: {},
    };
  },
  computed: {
    roleEditionMap() {
      const map = {};
      this.bindableRoleGroups.forEach((group) => {
        group.items.forEach((item) => {
          const prev = map[item.id] || [];
          const next = item.editions
            ? item.editions
            : [item.edition || group.edition || ""];
          map[item.id] = Array.from(
            new Set([...prev, ...next].filter(Boolean)),
          );
        });
      });
      return map;
    },
    roleTeamMap() {
      const map = {};
      this.bindableRoleGroups.forEach((group) => {
        group.items.forEach((item) => {
          map[item.id] = group.edition === "system" ? "system" : item.team;
        });
      });
      return map;
    },
    filteredBindableRoleGroups() {
      return this.filterRoleGroups(
        this.bindableRoleGroups,
        this.rolePickerEdition,
        this.rolePickerQuery,
      );
    },
    filteredTokenRoleGroups() {
      return this.filterRoleGroups(
        this.tokenRoleGroups,
        this.tokenPickerEdition,
        this.tokenPickerQuery,
      );
    },
    visibleBindableRoleGroups() {
      return this.filterRoleGroups(
        this.bindableRoleGroups,
        this.editionFilter,
        "",
        { includeSystem: true, team: this.teamFilter },
      );
    },
    cardsForEdition() {
      if (this.editionFilter === "all") return this.cards;
      return this.cards.filter((card) => {
        if (!card.boundRoles || !card.boundRoles.length) return true;
        return card.boundRoles.some((roleId) => {
          const eds = this.roleEditionMap[roleId] || [];
          return (
            !eds.length ||
            eds.includes("system") ||
            eds.includes(this.editionFilter)
          );
        });
      });
    },
    cardsForFilters() {
      const base = this.cardsForEdition;
      if (this.teamFilter === "all") return base;
      return base.filter(
        (card) =>
          Array.isArray(card.boundRoles) &&
          card.boundRoles.some(
            (roleId) => this.roleTeamMap[roleId] === this.teamFilter,
          ),
      );
    },
    filteredByEditionCount() {
      return this.cardsForFilters.length;
    },
    roleNameMap() {
      const map = {};
      this.bindableRoleGroups.forEach((group) => {
        group.items.forEach((item) => {
          map[item.id] = item.name;
        });
      });
      return map;
    },
    tokenRoleMap() {
      const map = {};
      this.tokenRoleGroups.forEach((group) => {
        group.items.forEach((item) => {
          map[item.id] = item;
        });
      });
      return map;
    },
    selectedTokenRoles() {
      if (!this.selectedCard || !Array.isArray(this.selectedCard.tokenRoles)) {
        return [];
      }
      return this.selectedCard.tokenRoles
        .map((roleId) => this.tokenRoleMap[roleId])
        .filter(Boolean);
    },
    filteredCards() {
      const base = this.cardsForFilters;
      if (this.roleFilter === "all") return base;
      if (this.roleFilter === "global") {
        return base.filter(
          (card) => !card.boundRoles || !card.boundRoles.length,
        );
      }
      return base.filter(
        (card) =>
          Array.isArray(card.boundRoles) &&
          card.boundRoles.includes(this.roleFilter),
      );
    },
    displayGroups() {
      if (this.roleFilter !== "all") {
        return this.filteredCards.length
          ? [
              {
                key: "filtered",
                roleId: "",
                label: "",
                groupLabel: "",
                cards: this.filteredCards,
                showHeader: false,
              },
            ]
          : [];
      }

      const groups = [];
      if (this.teamFilter === "all") {
        const globalCards = this.cardsForFilters.filter(
          (card) => !card.boundRoles || !card.boundRoles.length,
        );
        if (globalCards.length) {
          groups.push({
            key: "global",
            roleId: "",
            label: "全局通用卡",
            groupLabel: "",
            cards: globalCards,
            showHeader: true,
          });
        }
      }

      this.visibleBindableRoleGroups.forEach((group) => {
        group.items.forEach((item) => {
          const matched = this.cardsForFilters.filter(
            (card) =>
              Array.isArray(card.boundRoles) &&
              card.boundRoles.includes(item.id),
          );
          if (matched.length) {
            groups.push({
              key: `${group.edition}:role:${item.id}`,
              roleId: item.id,
              label: item.name,
              groupLabel: group.label,
              cards: matched,
              showHeader: true,
            });
          }
        });
      });

      return groups;
    },
    selectedCard() {
      return this.cards.find((card) => card.id === this.selectedCardId) || null;
    },
    selectedParsedLines() {
      if (!this.selectedCard) return [];
      return parseCueRichLines(this.selectedCard.content, "parchment");
    },
    hasUnsavedProjectChanges() {
      return !areCueCardListsEqual(this.cards, this.projectCards);
    },
    projectSaveTooltip() {
      if (!this.fileSyncAvailable) {
        return "当前为静态访问模式，修改保存在浏览器 localStorage，可使用导入/导出同步";
      }
      return this.projectFilePath
        ? `项目配置文件：${this.projectFilePath}`
        : "点击即可写入项目 cue/cards.json 并随 Git 同步";
    },
  },
  watch: {
    editionFilter() {
      if (
        this.roleFilter !== "all" &&
        this.roleFilter !== "global" &&
        this.editionFilter !== "all"
      ) {
        const eds = this.roleEditionMap[this.roleFilter] || [];
        if (
          eds.length &&
          !eds.includes("system") &&
          !eds.includes(this.editionFilter)
        ) {
          this.roleFilter = "all";
        }
      }
    },
    teamFilter() {
      if (this.teamFilter === "all") return;
      if (this.roleFilter === "global") {
        this.roleFilter = "all";
        return;
      }
      if (
        this.roleFilter !== "all" &&
        this.roleTeamMap[this.roleFilter] !== this.teamFilter
      ) {
        this.roleFilter = "all";
      }
    },
    targetRoleRequest: {
      immediate: true,
      handler(req) {
        if (req && req.cardId) {
          this.applyCardSelection(req.cardId);
        } else if (req && req.roleId) {
          this.applyRoleFilter(req.roleId);
        }
      },
    },
  },
  mounted() {
    this.detectProjectFileSync();
    window.addEventListener("storage", this.handleStorageSync);
    window.addEventListener("keydown", this.handleKeydown);
  },
  beforeDestroy() {
    window.removeEventListener("storage", this.handleStorageSync);
    window.removeEventListener("keydown", this.handleKeydown);
  },
  methods: {
    plainPreview(content) {
      return getCuePlainPreview(content);
    },
    getRoleName(roleId) {
      return this.roleNameMap[roleId] || roleId;
    },
    getRoleIconUrl(role) {
      if (!role || !role.id) return "";
      try {
        return require(`@/assets/icons/${role.imageAlt || role.id}.png`);
      } catch (e) {
        return "";
      }
    },
    notify(message, type = "success") {
      this.$emit("toast", { message, type });
    },
    async detectProjectFileSync() {
      const status = await fetchProjectCueStatus();
      this.fileSyncAvailable = status.available;
      this.projectFilePath = status.filePath || "";
      if (status.available && status.config) {
        this.projectCards = status.config.cards;
      }
    },
    commitCards(nextCards) {
      const saved = saveCueCards(nextCards);
      this.cards = saved.cards;
      this.$emit("cards-change", saved.cards);
    },
    applyCardSelection(cardId) {
      const card = this.cards.find((item) => item.id === cardId);
      if (!card) return;
      this.roleFilter = "all";
      if (!this.cardsForEdition.some((item) => item.id === cardId)) {
        this.editionFilter = "all";
      }
      if (!this.cardsForFilters.some((item) => item.id === cardId)) {
        this.teamFilter = "all";
      }
      if (!Array.isArray(card.boundRoles) || !card.boundRoles.length) {
        this.$set(this.collapsedGroups, "global", false);
      } else {
        card.boundRoles.forEach((roleId) => {
          this.$set(this.collapsedGroups, `role:${roleId}`, false);
        });
      }
      this.selectedCardId = card.id;
      this.scrollCardIntoView(card.id);
    },
    applyRoleFilter(roleId) {
      if (
        this.teamFilter !== "all" &&
        this.roleTeamMap[roleId] !== this.teamFilter
      ) {
        this.teamFilter = "all";
      }
      this.roleFilter = roleId;
      const matches = this.cards.filter(
        (card) =>
          Array.isArray(card.boundRoles) && card.boundRoles.includes(roleId),
      );
      this.selectedCardId = matches[0]?.id || "";
      if (this.selectedCardId) {
        this.scrollCardIntoView(this.selectedCardId);
      }
    },
    toggleGroupCollapse(groupKey) {
      this.$set(
        this.collapsedGroups,
        groupKey,
        !this.collapsedGroups[groupKey],
      );
    },
    jumpToCopy(roleId) {
      if (!roleId) return;
      this.$emit("open-copy", roleId);
    },
    handleStorageSync(event) {
      if (event.key && event.key !== CUE_CARDS_STORAGE_KEY) return;
      this.cards = loadCueConfig().cards;
    },
    handleKeydown(event) {
      if (event.key === "Escape") {
        if (this.showEnlargeModal) this.showEnlargeModal = false;
        else if (this.editingCard) this.closeEditModal();
        else if (this.showExportModal) this.showExportModal = false;
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        if (this.fileSyncAvailable) {
          event.preventDefault();
          if (this.hasUnsavedProjectChanges) {
            this.saveToProjectFile();
          } else {
            this.notify("亮牌卡片已与项目文件同步");
          }
        }
      }
    },
    selectCard(cardId) {
      this.selectedCardId = cardId;
    },
    scrollCardIntoView(cardId) {
      this.$nextTick(() => {
        const list = this.$refs.cardList;
        if (!list) return;
        const el = list.querySelector(`[data-card-id="${cardId}"]`);
        if (el && typeof el.scrollIntoView === "function") {
          el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
    },
    openCreateModal() {
      const boundRoles =
        this.roleFilter !== "all" && this.roleFilter !== "global"
          ? [this.roleFilter]
          : [];
      this.isCreatingCard = true;
      this.editingCard = { id: "" };
      this.resetPickerFilters();
      this.editForm = {
        title: "",
        icon: "📋",
        fontSize: 48,
        content: "",
        boundRoles,
        showTokens: false,
        tokenRoles: [],
      };
    },
    canMoveUp(groupCards, cardId) {
      if (!Array.isArray(groupCards)) return false;
      const groupIndex = groupCards.findIndex((c) => c.id === cardId);
      return groupIndex > 0;
    },
    canMoveDown(groupCards, cardId) {
      if (!Array.isArray(groupCards)) return false;
      const groupIndex = groupCards.findIndex((c) => c.id === cardId);
      return groupIndex >= 0 && groupIndex < groupCards.length - 1;
    },
    moveCard(groupCards, cardId, delta) {
      if (!Array.isArray(groupCards)) return;
      const groupIndex = groupCards.findIndex((c) => c.id === cardId);
      const targetGroupIndex = groupIndex + delta;
      if (
        groupIndex < 0 ||
        targetGroupIndex < 0 ||
        targetGroupIndex >= groupCards.length
      ) {
        return;
      }
      const targetCardId = groupCards[targetGroupIndex].id;
      const sourceIndex = this.cards.findIndex((c) => c.id === cardId);
      const targetIndex = this.cards.findIndex((c) => c.id === targetCardId);
      if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
        return;
      }
      const next = [...this.cards];
      [next[sourceIndex], next[targetIndex]] = [
        next[targetIndex],
        next[sourceIndex],
      ];
      this.commitCards(next);
    },
    removeCard(cardId) {
      const next = this.cards.filter((card) => card.id !== cardId);
      this.commitCards(next);
      if (this.selectedCardId === cardId) {
        this.selectedCardId = next[0]?.id || "";
      }
      this.notify("已删除卡片");
    },
    confirmResetDefaults() {
      if (
        !window.confirm(
          "确定恢复内置默认亮牌卡片吗？（保留你新建的自定义卡片）",
        )
      ) {
        return;
      }
      const defaults = cloneDefaultCueCards();
      const customOnly = this.cards.filter((card) => !card.isDefault);
      this.commitCards([...defaults, ...customOnly]);
      this.notify("已恢复内置默认卡片");
    },
    openEnlargeModal() {
      if (!this.selectedCard) return;
      this.showEnlargeModal = true;
    },
    openEditModal(card) {
      this.isCreatingCard = false;
      this.editingCard = card;
      this.resetPickerFilters();
      this.editForm = {
        title: card.title || "",
        icon: card.icon || "📋",
        fontSize: Number(card.fontSize) || 48,
        content: card.content || "",
        boundRoles: [...(card.boundRoles || [])],
        showTokens: Boolean(card.showTokens),
        tokenRoles: [...(card.tokenRoles || [])],
      };
    },
    closeEditModal() {
      this.editingCard = null;
      this.isCreatingCard = false;
    },
    resetPickerFilters() {
      this.rolePickerEdition = "all";
      this.rolePickerQuery = "";
      this.tokenPickerEdition = "all";
      this.tokenPickerQuery = "";
    },
    filterRoleGroups(groups, edition, query, options = {}) {
      const { includeSystem = false, team: teamFilter = "all" } = options;
      const normalizedQuery = String(query || "")
        .trim()
        .toLowerCase();
      const matchesQuery = (role) => {
        if (!normalizedQuery) return true;
        const name = String(role.name || "").toLowerCase();
        const id = String(role.id || "").toLowerCase();
        return name.includes(normalizedQuery) || id.includes(normalizedQuery);
      };

      const result = [];
      const seenIds = new Set();
      const teamBuckets = {};
      TEAM_ORDER.forEach((team) => {
        teamBuckets[team] = [];
      });

      groups.forEach((group) => {
        const isSystemMatch = includeSystem && group.edition === "system";
        if (edition !== "all" && group.edition !== edition && !isSystemMatch) {
          return;
        }

        if (group.edition === "system") {
          if (teamFilter !== "all" && teamFilter !== "system") return;
          const items = group.items.filter(matchesQuery);
          if (items.length) {
            result.push({ label: group.label, items });
          }
          return;
        }

        if (teamFilter === "system") return;

        group.items.forEach((role) => {
          if (teamFilter !== "all" && role.team !== teamFilter) return;
          if (seenIds.has(role.id) || !matchesQuery(role)) return;
          seenIds.add(role.id);
          const team = role.team || "other";
          if (!teamBuckets[team]) teamBuckets[team] = [];
          teamBuckets[team].push(role);
        });
      });

      Object.keys(teamBuckets).forEach((team) => {
        if (teamBuckets[team].length) {
          result.push({
            label: TEAM_LABELS[team] || team,
            items: teamBuckets[team],
          });
        }
      });

      return result;
    },
    toggleRoleBinding(roleId) {
      const idx = this.editForm.boundRoles.indexOf(roleId);
      if (idx >= 0) {
        this.editForm.boundRoles.splice(idx, 1);
      } else {
        this.editForm.boundRoles.push(roleId);
      }
    },
    toggleTokenRole(roleId) {
      const idx = this.editForm.tokenRoles.indexOf(roleId);
      if (idx >= 0) {
        this.editForm.tokenRoles.splice(idx, 1);
      } else {
        this.editForm.tokenRoles.push(roleId);
      }
    },
    applyColor(colorId) {
      const textarea = this.$refs.editTextarea;
      if (!textarea) return;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      if (start === end) {
        this.notify("请先选中要改变颜色的文本", "warning");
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
      this.insertAtCursor("\n");
    },
    insertVariable(token) {
      this.insertAtCursor(token);
    },
    insertAtCursor(snippet) {
      const textarea = this.$refs.editTextarea;
      if (!textarea) {
        this.editForm.content += snippet;
        return;
      }
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      this.editForm.content =
        this.editForm.content.slice(0, start) +
        snippet +
        this.editForm.content.slice(end);
      this.$nextTick(() => {
        textarea.focus();
        const pos = start + snippet.length;
        textarea.setSelectionRange(pos, pos);
      });
    },
    saveCardEdit() {
      if (!this.editingCard) return;
      const title = this.editForm.title.trim();
      const content = this.editForm.content.trim();
      if (!title || !content) return;

      if (this.isCreatingCard) {
        const created = normalizeCueCard({
          id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          icon: this.editForm.icon.trim().slice(0, 4) || "📋",
          fontSize: Number(this.editForm.fontSize) || 48,
          content,
          boundRoles: [...this.editForm.boundRoles],
          showTokens: Boolean(this.editForm.showTokens),
          tokenRoles: [...this.editForm.tokenRoles],
        });
        this.commitCards([...this.cards, created]);
        this.selectedCardId = created.id;
        this.closeEditModal();
        this.scrollCardIntoView(created.id);
        this.notify("已添加新亮牌卡片");
        return;
      }

      const next = this.cards.map((card) =>
        card.id === this.editingCard.id
          ? {
              ...card,
              title,
              icon: this.editForm.icon.trim().slice(0, 4) || "📋",
              fontSize: Number(this.editForm.fontSize) || 48,
              content,
              boundRoles: [...this.editForm.boundRoles],
              showTokens: Boolean(this.editForm.showTokens),
              tokenRoles: [...this.editForm.tokenRoles],
            }
          : card,
      );
      this.commitCards(next);
      this.selectedCardId = this.editingCard.id;
      this.closeEditModal();
      this.notify("卡片与角色绑定已保存");
    },
    async saveToProjectFile() {
      if (!this.fileSyncAvailable || this.isSavingToProject) return;
      this.isSavingToProject = true;
      try {
        const result = await persistCueCardsToProject(this.cards);
        const saved = saveCueCards(result.config.cards, {
          updatedAt: result.config.updatedAt,
        });
        this.cards = saved.cards;
        this.projectCards = result.config.cards;
        this.notify(`已写入项目文件 ${result.filePath || "cue/cards.json"}`);
      } catch (err) {
        this.notify(err.message || "保存项目文件失败", "error");
      } finally {
        this.isSavingToProject = false;
      }
    },
    openExportModal() {
      this.exportSelectedIds = this.cards.map((card) => card.id);
      this.showExportModal = true;
    },
    selectAllExport(checked) {
      this.exportSelectedIds = checked ? this.cards.map((card) => card.id) : [];
    },
    confirmExport() {
      const selected = this.cards.filter((card) =>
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
      this.notify(`已导出 ${selected.length} 张卡片 JSON`);
    },
    triggerImport() {
      if (this.$refs.importFile) this.$refs.importFile.click();
    },
    handleFileImport(event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const imported = parseCueImportPayload(e.target.result);
          const merged = mergeImportedCueCards(this.cards, imported, "merge");
          this.commitCards(merged);
          this.notify(`已成功导入并合并 ${imported.length} 张卡片`);
        } catch (err) {
          this.notify(`导入失败：${err.message}`, "error");
        }
      };
      reader.readAsText(file);
    },
  },
};
</script>

<style scoped lang="scss">
/* Faithfully inspired by blood_on_clocktower_night.html parchment + royal purple aesthetic */
.cue-admin-parchment {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 16px;
  background: linear-gradient(to right, #e8dcc8 0%, #efe6d3 50%, #e8dcc8 100%);
  color: #6b4423;
  font-family: "微软雅黑", "楷体", "PingFang SC", sans-serif;
  position: relative;
  overflow: hidden;

  &::before {
    content: "";
    position: absolute;
    inset: 0;
    background: repeating-linear-gradient(
        90deg,
        transparent,
        transparent 2px,
        rgba(122, 107, 142, 0.035) 2px,
        rgba(122, 107, 142, 0.035) 4px
      ),
      repeating-linear-gradient(
        0deg,
        transparent,
        transparent 2px,
        rgba(122, 107, 142, 0.035) 2px,
        rgba(122, 107, 142, 0.035) 4px
      );
    pointer-events: none;
  }
}

.parchment-header {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding-bottom: 12px;
  margin-bottom: 14px;
  border-bottom: 3px solid #7a6b8e;
  flex-shrink: 0;
}

.parchment-title {
  h2 {
    margin: 0 0 4px;
    font-size: 24px;
    color: #5a4a7a;
    font-family: "楷体", "微软雅黑", serif;
    letter-spacing: 2px;
  }
  p {
    margin: 0;
    font-size: 12px;
    color: #8b7355;
  }
}

.parchment-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.sync-badge {
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  color: #5a4a7a;
  background: rgba(250, 246, 240, 0.85);
  border: 2px solid #7a6b8e;

  &.dirty {
    color: #8c4a12;
    border-color: #d89454;
    background: #fff5e6;
  }
}

.p-btn {
  padding: 8px 16px;
  background: linear-gradient(180deg, #7a6b8e, #6a5b7e);
  border: 2px solid #5a4a7a;
  color: #efe6d3;
  border-radius: 6px;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.25);
  transition:
    transform 0.15s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;

  &:hover:not(:disabled) {
    background: linear-gradient(180deg, #8a7b9e, #7a6b8e);
    box-shadow: 0 4px 12px rgba(90, 74, 122, 0.28);
    transform: translateY(-1px);
  }

  &.highlight {
    background: linear-gradient(180deg, #d89454, #bc7737);
    border-color: #8c531d;
    color: #fffaf0;
  }

  &.secondary {
    background: linear-gradient(135deg, #faf6f0, #f0e6d4);
    color: #6b4423;
    border-color: #7a6b8e;
    text-shadow: none;

    &:hover:not(:disabled) {
      background: linear-gradient(135deg, #f3ebdf, #e9dcc6);
      border-color: #5a4a7a;
    }
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.parchment-main {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 15px;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.left-panel {
  width: 39%;
  min-width: 320px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
  overflow: hidden;
}

.right-panel {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.custom-card-section,
.card-selector {
  padding: 12px;
  background: linear-gradient(
    135deg,
    rgba(232, 220, 200, 0.92),
    rgba(239, 230, 211, 0.94)
  );
  border-radius: 8px;
  border: 3px solid #7a6b8e;
  box-shadow:
    0 4px 12px rgba(0, 0, 0, 0.14),
    inset 0 0 10px rgba(122, 107, 142, 0.1);
}

.custom-card-section {
  flex-shrink: 0;
}

.custom-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;

  h3 {
    margin: 0;
    font-size: 13px;
    color: #5a4a7a;
    letter-spacing: 2px;
    font-weight: 700;
  }
}

.custom-card-buttons {
  display: flex;
  gap: 6px;

  button {
    padding: 5px 11px;
    background: linear-gradient(180deg, #7a6b8e, #6a5b7e);
    border: 2px solid #5a4a7a;
    color: #efe6d3;
    border-radius: 6px;
    cursor: pointer;
    font: inherit;
    font-size: 12px;
    font-weight: 700;

    &:hover {
      background: linear-gradient(180deg, #8a7b9e, #7a6b8e);
    }
  }
}

.hidden-file {
  display: none;
}

.role-filter-row {
  display: flex;
  align-items: center;
  gap: 6px;

  select {
    min-width: 0;
    padding: 6px 8px;
    background: #faf6f0;
    border: 2px solid #7a6b8e;
    border-radius: 6px;
    color: #6b4423;
    font: inherit;
    font-size: 12px;
    font-weight: 600;

    &:focus {
      outline: none;
      border-color: #5a4a7a;
      box-shadow: 0 0 8px rgba(90, 74, 122, 0.22);
    }
  }

  .edition-filter-select {
    flex: 0 0 auto;
    max-width: 112px;
  }

  .team-filter-select {
    flex: 0 0 auto;
    max-width: 112px;
  }

  .role-filter-select {
    flex: 1 1 0;
  }
}

.jump-copy-btn {
  flex-shrink: 0;
  padding: 6px 10px;
  border-radius: 6px;
  border: 2px solid #7a6b8e;
  background: linear-gradient(180deg, #efe6f7, #dfd0ee);
  color: #4f3a6b;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;

  &:hover {
    background: linear-gradient(180deg, #e5d6f2, #d4c0e8);
  }
}

.card-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.card-group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 7px;
  background: rgba(122, 107, 142, 0.14);
  border: 1px solid rgba(122, 107, 142, 0.35);
}

.card-group-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: #4f3a6b;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;

  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.group-caret {
  width: 12px;
  flex-shrink: 0;
  text-align: center;
}

.group-team-tag {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  color: #6b4423;
  background: rgba(139, 115, 85, 0.14);
  flex-shrink: 0;
}

.group-count {
  font-size: 11px;
  font-weight: 700;
  color: #7a6b8e;
  flex-shrink: 0;
}

.group-copy-link {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba(90, 74, 122, 0.45);
  background: #faf6f0;
  color: #5a4a7a;
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;

  &:hover {
    background: #efe6f7;
    border-color: #5a4a7a;
  }
}

.card-group-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.card-selector {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.selector-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
  flex-shrink: 0;

  h3 {
    margin: 0;
    font-size: 13px;
    color: #5a4a7a;
    letter-spacing: 2px;
  }

  small {
    font-size: 11px;
    color: #8b7355;
  }
}

.empty-list-tip {
  padding: 20px 10px;
  text-align: center;
  font-size: 13px;
  color: #8b7355;
}

.card-buttons {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1 1 auto;
  overflow-y: auto;
  padding-right: 6px;
  scrollbar-width: thin;
  scrollbar-color: rgba(122, 107, 142, 0.5) transparent;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-track {
    background: rgba(122, 107, 142, 0.08);
    border-radius: 999px;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(122, 107, 142, 0.45);
    border-radius: 999px;
    transition: background 0.15s ease;

    &:hover {
      background: rgba(90, 74, 122, 0.72);
    }
  }
}

.card-btn {
  padding: 10px;
  background: linear-gradient(135deg, #faf6f0, #f5f0e8);
  border: 2px solid #7a6b8e;
  color: #6b4423;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  transition:
    transform 0.15s ease,
    border-color 0.2s ease,
    background 0.2s ease;

  &:hover {
    background: linear-gradient(135deg, #f2eadf, #ebe2d3);
    border-color: #5a4a7a;
  }

  &.active {
    background: linear-gradient(135deg, #7a6b8e, #6a5b7e);
    border-color: #5a4a7a;
    color: #efe6d3;
    box-shadow: 0 0 12px rgba(90, 74, 122, 0.3);

    small {
      color: rgba(239, 230, 211, 0.84);
    }

    .bind-chip {
      background: rgba(250, 246, 240, 0.22);
      color: #fffaf0;
      border-color: rgba(250, 246, 240, 0.45);
    }
  }
}

.card-btn-left {
  flex: 1 1 auto;
  min-width: 0;

  strong {
    display: block;
    font-size: 13px;
    margin-bottom: 4px;
  }

  small {
    display: block;
    font-size: 11px;
    color: #8b7355;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.binding-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 4px;
}

.bind-chip {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  color: #5a4a7a;
  background: rgba(122, 107, 142, 0.16);
  border: 1px solid rgba(122, 107, 142, 0.45);

  &.global {
    color: #7c6244;
    background: rgba(139, 115, 85, 0.12);
    border-color: rgba(139, 115, 85, 0.35);
  }

  &.token {
    color: #2d6f49;
    background: rgba(90, 157, 111, 0.16);
    border-color: rgba(90, 157, 111, 0.45);
  }
}

button.bind-chip-link {
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;

  &:hover {
    background: rgba(122, 107, 142, 0.3);
    border-color: #5a4a7a;
    color: #3d2a5c;
  }
}

.card-btn-actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}

.card-btn-action {
  background: linear-gradient(180deg, #7a6b8e, #6a5b7e);
  border: 1px solid #5a4a7a;
  color: #efe6d3;
  width: 26px;
  height: 26px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;

  &:hover:not(:disabled) {
    background: linear-gradient(180deg, #8a7b9e, #7a6b8e);
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
}

.card-display {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.card {
  background: linear-gradient(135deg, #efe6d3 0%, #faf6f0 100%);
  border: 4px solid #7a6b8e;
  border-radius: 12px;
  padding: 28px;
  text-align: center;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  box-shadow:
    0 12px 32px rgba(0, 0, 0, 0.18),
    inset 0 0 20px rgba(122, 107, 142, 0.1);
  overflow-y: auto;

  &.clickable {
    cursor: pointer;
    transition:
      transform 0.2s ease,
      box-shadow 0.2s ease;

    &:hover {
      box-shadow:
        0 16px 40px rgba(90, 74, 122, 0.25),
        inset 0 0 20px rgba(122, 107, 142, 0.15);
      transform: scale(1.01);
    }
  }
}

.card-title {
  font-size: 16px;
  color: #5a4a7a;
  margin-bottom: 10px;
  letter-spacing: 2px;
  font-weight: 700;
}

.preview-bind-summary {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 6px;
  margin-bottom: 18px;

  .bind-prefix {
    font-size: 12px;
    color: #8b7355;
    font-weight: 700;
  }
}

.card-content {
  color: #6b4423;
  font-weight: 700;
  line-height: 1.4;
  word-break: break-word;
  text-shadow: 1px 1px 3px rgba(0, 0, 0, 0.08);
  max-width: 100%;

  .content-line {
    min-height: 0.6em;
  }
}

.preview-tokens-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-start;
  gap: 18px;
  margin-top: 22px;
  width: 100%;

  &.modal-tokens-row {
    gap: 32px;
    margin-top: 32px;
  }
}

.preview-token-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.preview-token-circle {
  position: relative;
  width: 88px;
  height: 88px;
  border-radius: 50%;
  background: url("~@/assets/token.png") center center / 100% no-repeat;
  border: 2px solid rgba(77, 52, 27, 0.65);
  box-shadow: 0 4px 14px rgba(56, 38, 18, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;

  &.large {
    width: clamp(112px, 18vmin, 168px);
    height: clamp(112px, 18vmin, 168px);
  }

  &.townsfolk {
    box-shadow: 0 0 18px rgba(31, 101, 255, 0.45);
  }
  &.outsider {
    box-shadow: 0 0 18px rgba(70, 213, 255, 0.45);
  }
  &.minion {
    box-shadow: 0 0 18px rgba(255, 105, 0, 0.48);
  }
  &.demon {
    box-shadow: 0 0 18px rgba(206, 1, 0, 0.52);
  }
}

.preview-token-icon {
  position: absolute;
  inset: 0;
  background-size: 86%;
  background-repeat: no-repeat;
  background-position: center 28%;
}

.preview-token-svg {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.preview-token-label {
  fill: #2a1c10;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 1px;
}

.preview-token-name {
  font-size: 13px;
  font-weight: 700;
  color: #5a4a7a;

  &.large {
    font-size: clamp(18px, 2.8vmin, 28px);
  }
}

.buttons-group {
  display: flex;
  gap: 10px;
  justify-content: center;
  flex-wrap: wrap;
  flex-shrink: 0;
}

/* Classic Enlarge Modal */
.parchment-modal {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(0, 0, 0, 0.65);
  display: flex;
  justify-content: center;
  align-items: center;
}

.modal-card {
  background: linear-gradient(135deg, #efe6d3 0%, #faf6f0 100%);
  border: 5px solid #7a6b8e;
  border-radius: 20px;
  padding: clamp(28px, 6vw, 88px);
  text-align: center;
  width: 94%;
  height: 92%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  overflow-y: auto;
  box-shadow: 0 25px 80px rgba(0, 0, 0, 0.35);
}

.modal-card-content {
  color: #6b4423;
  font-weight: 800;
  line-height: 1.3;
  word-break: break-word;
  text-shadow: 2px 2px 5px rgba(0, 0, 0, 0.15);
}

.modal-close {
  position: fixed;
  top: 24px;
  right: 28px;
  z-index: 2001;
  font-size: 40px;
  cursor: pointer;
  color: #efe6d3;
  background: rgba(90, 74, 122, 0.85);
  border: 2px solid #efe6d3;
  width: 54px;
  height: 54px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Edit & Export Modals */
.parchment-edit-modal {
  position: fixed;
  inset: 0;
  z-index: 1500;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 16px;
}

.edit-modal-content {
  background: linear-gradient(135deg, #efe6d3 0%, #faf6f0 100%);
  border: 4px solid #7a6b8e;
  border-radius: 12px;
  padding: 24px;
  width: min(760px, 100%);
  max-height: 88dvh;
  overflow-y: auto;
  box-shadow: 0 15px 50px rgba(0, 0, 0, 0.3);

  &.export-box {
    width: min(600px, 100%);
  }

  h3 {
    margin: 0 0 16px;
    color: #5a4a7a;
    font-size: 16px;
    letter-spacing: 2px;
  }
}

.edit-row-split {
  display: flex;
  gap: 12px;
}

.edit-form-group {
  margin-bottom: 14px;

  &.grow {
    flex: 1 1 auto;
  }

  &.icon-box {
    width: 110px;
    flex-shrink: 0;
  }

  label {
    display: block;
    color: #5a4a7a;
    margin-bottom: 6px;
    font-size: 13px;
    font-weight: 700;
  }

  input[type="text"],
  textarea {
    width: 100%;
    padding: 10px;
    background: #faf6f0;
    border: 2px solid #7a6b8e;
    color: #6b4423;
    border-radius: 6px;
    font: inherit;
    font-size: 13px;
    box-sizing: border-box;

    &:focus {
      outline: none;
      border-color: #5a4a7a;
      box-shadow: 0 0 10px rgba(90, 74, 122, 0.25);
    }
  }

  input[type="range"] {
    width: 100%;
    accent-color: #7a6b8e;
    cursor: pointer;
  }

  textarea {
    resize: vertical;
    min-height: 86px;
  }
}

.color-toolbar,
.var-toolbar {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.toolbar-label {
  font-size: 12px;
  color: #5a4a7a;
  font-weight: 700;
}

.color-button {
  width: 30px;
  height: 30px;
  border: 2px solid #7a6b8e;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.4);

  &.remove {
    background: #8b7355;
  }
}

.newline-button {
  padding: 5px 11px;
  background: linear-gradient(180deg, #7a6b8e, #6a5b7e);
  border: 2px solid #5a4a7a;
  color: #efe6d3;
  border-radius: 5px;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
}

.var-chip {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid #7a6b8e;
  background: #faf6f0;
  color: #5a4a7a;
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;

  &:hover {
    background: #7a6b8e;
    color: #faf6f0;
  }
}

.binding-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;

  label {
    margin: 0;
  }
}

.clear-bind-btn {
  padding: 2px 9px;
  border-radius: 5px;
  border: 1px solid #7a6b8e;
  background: transparent;
  color: #6b4423;
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;

  &:hover {
    background: rgba(122, 107, 142, 0.14);
  }
}

.picker-filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.picker-edition-select {
  flex: 0 0 auto;
  max-width: 165px;
  padding: 6px 8px;
  background: #faf6f0;
  border: 2px solid #7a6b8e;
  border-radius: 6px;
  color: #6b4423;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  &:focus {
    outline: none;
    border-color: #5a4a7a;
    box-shadow: 0 0 8px rgba(90, 74, 122, 0.22);
  }
}

.picker-search-wrap {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;

  .picker-search-input {
    padding: 6px 26px 6px 10px;
    font-size: 12px;
  }
}

.picker-search-clear {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  width: 18px;
  height: 18px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(122, 107, 142, 0.16);
  color: #5a4a7a;
  font-size: 13px;
  line-height: 18px;
  text-align: center;
  cursor: pointer;

  &:hover {
    background: rgba(122, 107, 142, 0.3);
  }
}

.picker-empty-hint {
  padding: 14px 8px;
  text-align: center;
  font-size: 12px;
  color: #8b7355;
}

.role-binding-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 8px;
  border: 2px solid #7a6b8e;
  background: rgba(250, 246, 240, 0.85);
  max-height: 210px;
  overflow-y: auto;

  &.token-role-picker {
    max-height: 185px;
  }
}

.role-bind-group {
  display: flex;
  flex-direction: column;
  gap: 5px;

  .group-name {
    font-size: 11px;
    font-weight: 700;
    color: #8b7355;
  }
}

.group-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.role-toggle-chip {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1.5px solid #9d8fb0;
  background: #fffdf9;
  color: #6b4423;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: #5a4a7a;
    background: #f0e8f5;
  }

  &.selected {
    background: linear-gradient(180deg, #7a6b8e, #5a4a7a);
    border-color: #5a4a7a;
    color: #fff8eb;
  }
}

.token-checkbox-row {
  display: flex !important;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  cursor: pointer;
  color: #6b4423 !important;
  font-weight: 600 !important;

  input {
    width: 16px;
    height: 16px;
    accent-color: #7a6b8e;
  }
}

.export-select-all {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 2px solid #7a6b8e;
}

.export-card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 320px;
  overflow-y: auto;
  margin-bottom: 16px;
}

.export-card-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  background: #faf6f0;
  border: 2px solid #7a6b8e;
  border-radius: 6px;
  cursor: pointer;

  input[type="checkbox"] {
    width: 18px;
    height: 18px;
    accent-color: #7a6b8e;
  }

  .export-card-text {
    min-width: 0;
    flex: 1;

    strong {
      display: block;
      font-size: 13px;
      color: #6b4423;
    }

    small {
      display: block;
      font-size: 11px;
      color: #8b7355;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
}

.edit-modal-buttons {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 16px;
}

@media (max-width: 860px) {
  .cue-admin-parchment {
    overflow-y: auto;
  }
  .parchment-main {
    flex-direction: column;
    flex: 0 0 auto;
    overflow: visible;
  }
  .left-panel {
    width: 100%;
    min-width: 0;
    flex: 0 0 auto;
    overflow: visible;
  }
  .card-selector {
    max-height: 360px;
  }
  .right-panel {
    flex: 0 0 auto;
    min-height: 320px;
    overflow: visible;
  }
}
</style>
