<template>
  <div
    class="copy-admin-shell"
    :class="{
      'workspace-cue': activeWorkspace === 'cue',
      'workspace-editions': activeWorkspace === 'editions',
    }"
  >
    <header ref="topbar" class="topbar">
      <div class="topbar-brand">
        <span class="brand-seal" aria-hidden="true">
          <font-awesome-icon icon="book-open" />
        </span>
        <h1>说书人后台</h1>
      </div>

      <div
        ref="wsSwitcher"
        class="workspace-switcher"
        role="tablist"
        aria-label="后台模块切换"
      >
        <span
          class="ws-tab-indicator"
          :class="[activeWorkspace, { ready: tabIndicator.ready }]"
          :style="tabIndicatorStyle"
          aria-hidden="true"
        ></span>
        <button
          ref="wsTab_copy"
          type="button"
          role="tab"
          :aria-selected="activeWorkspace === 'copy'"
          class="ws-tab"
          :class="{ active: activeWorkspace === 'copy' }"
          @click="switchWorkspace('copy')"
        >
          <font-awesome-icon icon="book-open" />
          <span>说书指引文案</span>
        </button>
        <button
          ref="wsTab_cue"
          type="button"
          role="tab"
          :aria-selected="activeWorkspace === 'cue'"
          class="ws-tab cue"
          :class="{ active: activeWorkspace === 'cue' }"
          @click="switchWorkspace('cue')"
        >
          <font-awesome-icon icon="address-card" />
          <span>夜间亮牌卡片</span>
        </button>
        <button
          ref="wsTab_editions"
          type="button"
          role="tab"
          :aria-selected="activeWorkspace === 'editions'"
          class="ws-tab editions"
          :class="{ active: activeWorkspace === 'editions' }"
          @click="switchWorkspace('editions')"
        >
          <font-awesome-icon icon="landmark" />
          <span>剧本博物馆</span>
        </button>
      </div>

      <div class="topbar-actions">
        <a class="btn primary" href="./">
          <font-awesome-icon icon="arrow-left" />
          <span>返回魔典</span>
        </a>
      </div>
    </header>

    <transition :name="workspaceTransitionName" mode="out-in">
      <CueCardsAdmin
        v-if="activeWorkspace === 'cue'"
        key="cue"
        :target-role-request="cueTargetRequest"
        @toast="onCueToast"
        @cards-change="onCueCardsChange"
        @open-copy="openCopyForRole"
      />

      <EditionsAdmin
        v-else-if="activeWorkspace === 'editions'"
        key="editions"
        @toast="onCueToast"
      />

      <div v-else key="copy" class="copy-workspace">
      <div class="copy-toolbar">
        <div class="copy-toolbar-meta">
          <span
            class="sync-pill"
            :class="{ active: overrideStats.total > 0 }"
            :title="lastSavedLabel"
          >
            <font-awesome-icon icon="check-circle" />
            <span>
              {{
                overrideStats.total > 0
                  ? `已自定义 ${overrideStats.total} 项`
                  : "全部为默认文案"
              }}
            </span>
          </span>
        </div>

        <div class="copy-toolbar-actions">
          <button
            v-if="fileSyncAvailable"
            class="btn compact"
            :class="hasUnsavedProjectChanges ? 'save-highlight' : 'secondary'"
            :disabled="isSavingToProject || !hasUnsavedProjectChanges"
            :title="projectSaveTooltip"
            @click="saveToProjectFile"
          >
            <font-awesome-icon icon="save" />
            <span>{{
              isSavingToProject
                ? "正在写入…"
                : hasUnsavedProjectChanges
                ? "保存到项目文件"
                : "已同步项目文件"
            }}</span>
          </button>

          <button class="btn secondary compact" @click="openImportModal">
            <font-awesome-icon icon="upload" />
            <span>导入 JSON</span>
          </button>
          <button class="btn secondary compact" @click="exportJson">
            <font-awesome-icon icon="download" />
            <span>导出 JSON</span>
          </button>
          <button
            class="btn danger-ghost compact"
            :disabled="overrideStats.total === 0"
            @click="confirmResetAll"
          >
            <font-awesome-icon icon="redo-alt" />
            <span>全部恢复默认</span>
          </button>
        </div>
      </div>

      <div class="workbench">
        <!-- LEFT CATALOG SIDEBAR -->
        <aside class="catalog-rail">
          <div class="rail-controls">
            <label class="search-field">
              <font-awesome-icon icon="search" />
              <input
                v-model.trim="searchQuery"
                type="search"
                placeholder="搜索角色、事件、字段或文案…"
              />
              <button
                v-if="searchQuery"
                class="clear-search"
                @click="searchQuery = ''"
                aria-label="清空搜索"
              >
                <font-awesome-icon icon="times" />
              </button>
            </label>

            <div class="category-tabs" role="tablist" aria-label="文案分类">
              <button
                v-for="cat in categories"
                :key="cat.id"
                role="tab"
                :aria-selected="activeCategory === cat.id"
                class="cat-tab"
                :class="{ active: activeCategory === cat.id }"
                @click="activeCategory = cat.id"
              >
                <span>{{ cat.label }}</span>
                <em class="cat-count">
                  {{
                    cat.modified > 0
                      ? `${cat.modified}/${cat.total}`
                      : cat.total
                  }}
                </em>
              </button>
            </div>

            <div class="filter-bar">
              <div
                v-if="['all','roles','events'].includes(activeCategory)"
                class="filter-select-row"
              >
                <label class="filter-select-wrap">
                  <span class="sr-only">按剧本筛选</span>
                  <select
                    v-model="activeEdition"
                    class="filter-select"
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
                </label>

                <label v-if="activeCategory === 'events'" class="filter-select-wrap">
                  <select v-model="eventRole" class="filter-select" aria-label="按角色筛选">
                    <option value="all">全部角色</option>
                    <option v-for="r in eventRoles" :key="r.id" :value="r.id">{{ r.name }}</option>
                  </select>
                </label>
                <label v-else class="filter-select-wrap">
                  <span class="sr-only">按类型筛选</span>
                  <select
                    v-model="activeTeam"
                    class="filter-select"
                    aria-label="按类型筛选"
                  >
                    <option value="all">全类型</option>
                    <option
                      v-for="team in teamList"
                      :key="team"
                      :value="team"
                    >
                      {{ teamLabels[team] }}
                    </option>
                  </select>
                </label>
              </div>

              <div
                v-if="activeCategory === 'ui'"
                class="filter-select-row"
              >
                <label class="filter-select-wrap">
                  <span class="sr-only">按阶段分组筛选</span>
                  <select
                    v-model="activeUiGroup"
                    class="filter-select"
                    aria-label="按阶段分组筛选"
                  >
                    <option value="all">全部分组</option>
                    <option value="system">系统步骤</option>
                    <option
                      v-for="groupKey in uiGroupOrder"
                      :key="groupKey"
                      :value="groupKey"
                    >
                      {{ uiGroupLabels[groupKey] }}
                    </option>
                  </select>
                </label>
              </div>

              <button
                class="chip modified-toggle"
                :class="{ active: onlyModified }"
                @click="onlyModified = !onlyModified"
              >
                <font-awesome-icon icon="filter" />
                <span>仅看已修改 ({{ overrideStats.total }})</span>
              </button>
            </div>
          </div>

          <div class="catalog-list" ref="catalogList">
            <button
              v-for="hit in searchHits"
              :key="hit.uid + ':' + hit.id + ':' + !!hit.inField"
              type="button"
              class="catalog-item search-hit"
              @click="openSearchHit(hit)"
            >
              <span><strong>{{ hit.title }}</strong> · {{ hit.label }}</span>
              <span>{{ hit.before }}<mark>{{ hit.match }}</mark>{{ hit.after }}</span>
            </button>
            <div v-if="searchKeyword ? !searchHits.length : !filteredItems.length" class="empty-catalog">
              <p>没有匹配的文案条目</p>
              <button class="btn secondary compact" @click="resetFilters">
                清空筛选条件
              </button>
            </div>

            <div
              v-for="group in groupedFilteredItems"
              :key="group.key"
              class="catalog-group"
            >
              <button
                type="button"
                class="catalog-group-header"
                @click="toggleGroupCollapse(group.key)"
              >
                <span class="group-caret">{{
                  isGroupCollapsed(group.key) ? "▸" : "▾"
                }}</span>
                <strong>{{ group.label }}</strong>
                <span class="group-count">{{ group.items.length }}</span>
              </button>

              <div
                v-show="!isGroupCollapsed(group.key)"
                class="catalog-group-items"
              >
                <button
                  v-for="item in group.items"
                  :key="item.uid"
                  :data-uid="item.uid"
                  class="catalog-item"
                  :class="{
                    active: selectedUid === item.uid,
                    modified: isItemModified(item),
                  }"
                  @click="selectItem(item.uid)"
                >
                  <span
                    v-if="item.icon"
                    class="item-icon"
                    aria-hidden="true"
                  >
                    <font-awesome-icon :icon="item.icon" />
                  </span>
                  <span
                    v-else
                    class="item-dot"
                    :class="item.team ? `team-${item.team}` : 'team-ui'"
                  ></span>
                  <div class="item-meta">
                    <div class="item-title-row">
                      <strong>{{ item.title }}</strong>
                      <span
                        v-if="isItemCleared(item)"
                        class="modified-pill cleared"
                      >
                        已清空
                      </span>
                      <span v-else-if="isItemModified(item)" class="modified-pill">
                        已改
                      </span>
                    </div>
                    <div
                      v-if="item.kind !== 'role' || item.badges.length"
                      class="item-sub-row"
                    >
                      <span v-if="item.kind !== 'role'">{{ item.subtitle }}</span>
                      <span class="item-badges">
                        <em
                          v-for="badge in item.badges"
                          :key="badge"
                          class="mini-badge"
                        >
                          {{ badge }}
                        </em>
                      </span>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </aside>

        <!-- MAIN EDITOR & LIVE PREVIEW -->
        <main class="editor-stage">
          <div v-if="!selectedItem" class="empty-stage">
            <font-awesome-icon icon="book-open" />
            <h2>选择左侧条目开始编辑文案</h2>
            <p>支持编辑全部角色夜间唤醒指引、系统夜晚步骤与面板提示语。</p>
          </div>

          <div v-else class="stage-grid" :class="{ 'ability-only': !hasPreview, 'snake-stage': flowScreen }">
            <!-- EDITOR COLUMN -->
            <section class="editor-panel">
              <div class="editor-head">
                <div :class="{ 'snake-heading': flowScreen }">
                  <img v-if="selectedItem.kind === 'role'" :src="roleIcon(selectedItem.raw)" alt="" />
                  <div class="head-badges">
                    <span
                      v-if="selectedItem.kind === 'system'"
                      class="kind-pill"
                      :class="
                        selectedItem.team
                          ? `team-${selectedItem.team}`
                          : 'team-ui'
                      "
                    >
                      {{ selectedItem.categoryLabel }}
                    </span>
                    <span
                      v-if="selectedItem.kind === 'system'"
                      class="key-pill"
                    >
                      {{ selectedItem.codeId }}
                    </span>
                    <span
                      v-if="isItemModified(selectedItem)"
                      class="status-pill custom"
                    >
                      已自定义
                    </span>
                    <span v-else class="status-pill default">默认文案</span>
                  </div>
                  <h2>{{ selectedItem.title }}</h2>
                  <p v-if="selectedItem.englishName" class="english-name">
                    {{ selectedItem.englishName }}
                  </p>
                </div>

                <div class="editor-head-actions">
                  <select v-if="selectedItem.kind === 'role' && links.length > 1" class="filter-select"
                    aria-label="即时事件" value="" @change="jump($event.target.value)">
                    <option disabled value="">即时事件</option>
                    <option v-for="link in links" :key="link.uid" :value="link.uid">{{ link.title }}</option>
                  </select>
                  <template v-else>
                    <button v-for="link in links" :key="link.uid" class="btn secondary" @click="jump(link.uid)">{{ link.title }} ↗</button>
                  </template>
                  <button
                    v-if="
                      (selectedItem.kind === 'role' && !flowScreen) ||
                      selectedItem.kind === 'system'
                    "
                    type="button"
                    class="btn cue-link compact"
                    :title="
                      selectedItemCueCount > 0
                        ? `查看或编辑「${selectedItem.title}」的 ${selectedItemCueCount} 张夜间亮牌卡片`
                        : `为「${selectedItem.title}」配置夜间亮牌卡片`
                    "
                    @click="openCueCardsForSelected"
                  >
                    <font-awesome-icon icon="address-card" />
                    <span>
                      {{
                        selectedItemCueCount > 0
                          ? `夜间亮牌卡片 (${selectedItemCueCount})`
                          : "配置亮牌卡片"
                      }}
                    </span>
                  </button>
                  <template v-if="flowScreen">
                    <details ref="flowMenu" class="flow-menu" @keydown.esc="$refs.flowMenu.open = false"
                      @focusout="closeFlowMenu">
                      <summary aria-label="更多操作">⋯</summary>
                      <div>
                        <button v-if="fieldEditor && selectedItem.kind === 'role'" @click="openCueCardsForSelected">配置亮牌卡片</button>
                        <button @click="confirmFlowReset(false)">恢复当前步骤默认</button>
                        <button :disabled="!isItemModified(selectedItem)" @click="confirmFlowReset(true)">{{ selectedItem.kind === "role" ? "恢复整个角色默认" : "恢复本条默认" }}</button>
                      </div>
                    </details>
                  </template>
                  <button
                    v-else
                    class="btn secondary compact"
                    :disabled="!isItemModified(selectedItem)"
                    @click="resetSelectedItem"
                  >
                    <font-awesome-icon icon="undo" />
                    <span>{{ selectedItem.kind === "role" ? "恢复整个角色默认" : "恢复本条默认" }}</span>
                  </button>
                </div>
              </div>

              <div v-if="selectedItem.kind === 'ui'" class="context-card">
                <span class="context-label">展示场景说明</span>
                <p>{{ selectedItem.contextText }}</p>
              </div>

              <!-- ROLE FIELDS -->
              <template v-if="selectedItem.kind === 'role'">
                <div class="role-reference">
                  <details :key="selectedItem.uid" class="ability-card">
                    <summary>
                      <span class="ability-text">{{ roleDraft.ability || "已清空（不显示）" }}</span>
                      <span class="ability-action"></span>
                    </summary>
                    <div class="field-card">
                      <div class="field-head">
                        <label for="editor-role-ability">角色能力描述</label>
                        <div class="field-head-actions">
                          <button
                            v-if="!isRoleFieldCleared(selectedItem.raw.id, 'ability')"
                            type="button"
                            class="link-btn danger"
                            @click="clearRoleField(selectedItem.raw.id, 'ability')"
                          >
                            删除
                          </button>
                          <button
                            v-if="isRoleFieldModified(selectedItem.raw.id, 'ability')"
                            type="button"
                            class="link-btn"
                            @click="resetRoleField(selectedItem.raw.id, 'ability')"
                          >
                            恢复默认
                          </button>
                        </div>
                      </div>
                      <textarea
                        id="editor-role-ability"
                        rows="3"
                        :value="roleDraft.ability"
                        @input="updateRoleField(selectedItem.raw.id, 'ability', $event.target.value)"
                        placeholder="已清空（不显示）"
                      ></textarea>
                      <div class="default-compare">
                        <span>默认描述</span>
                        <p>{{ selectedItem.raw.defaultAbility }}</p>
                      </div>
                    </div>
                  </details>
                </div>
              </template>
              <div v-if="roleModules.length > 1" class="role-modules" :class="{ parallel: fieldEditor && !selectedItem.raw.serial }" role="group" aria-label="文案位置">
                    <button
                      v-for="(tab, index) in roleModules"
                      :key="tab.id"
                      type="button"
                      :aria-pressed="(flowTab ? flowTab.id : roleModule) === tab.id"
                      :title="tab.screen && tab.screen.prefix ? tab.screen.condition + ' · ' + tab.screen.audience : null"
                      @click="selectModule(tab.id)"
                    >
                      <span v-if="selectedItem.raw.serial || !tab.keys" class="step-number">{{ index + 1 }}</span>
                      {{ tab.label }}
                    </button>
                  </div>
                <SnakeFlow v-if="flowScreen" ref="flowEditor" :screen="flowScreen" :scope="flowTab.scope"
                  :editor="fieldEditor" :key="selectedItem.uid + flowTab.id"
                  @field-focus="previewKey = $event"
                  @field-edit="editField" @field-reset="resetField" @field-remove="removeField" @hint-edit="editScreenHint"
                  :step-label="(fieldEditor && fieldEditor.activeStepLabel) || flowTab.label" :brand-title="previewCopy('brandTitle')"
                  @editing="editingNight = $event"
                  :overrides="overrides" :library="cueCards" :target="flowTarget"
                  @change="commitOverrides" />
            </section>
          </div>
        </main>
      </div>
    </div>
    </transition>

    <!-- IMPORT MODAL -->
    <div
      v-if="showImportModal"
      class="modal-backdrop"
      @click.self="closeImportModal"
    >
      <div class="modal-card" role="dialog" aria-modal="true">
        <div class="modal-head">
          <div>
            <h3>导入文案配置 JSON</h3>
            <p>支持导入本后台导出的 JSON 文件，导入后会覆盖当前自定义配置。</p>
          </div>
          <button
            class="icon-close"
            @click="closeImportModal"
            aria-label="关闭弹窗"
          >
            <font-awesome-icon icon="times" />
          </button>
        </div>

        <div class="modal-body">
          <div class="file-upload-row">
            <label class="btn secondary">
              <font-awesome-icon icon="file-import" />
              <span>选择本地 JSON 文件</span>
              <input
                type="file"
                accept=".json,application/json"
                class="sr-only"
                @change="handleImportFile"
              />
            </label>
            <span class="file-hint">或直接在下方粘贴 JSON 文本</span>
          </div>

          <textarea
            v-model="importText"
            rows="10"
            class="json-textarea"
            placeholder='{ "version": 1, "overrides": { "roles": {}, "system": {}, "ui": {} } }'
          ></textarea>

          <p v-if="importError" class="modal-error">
            <font-awesome-icon icon="exclamation-triangle" />
            <span>{{ importError }}</span>
          </p>
        </div>

        <div class="modal-foot">
          <button class="btn secondary" @click="closeImportModal">取消</button>
          <button
            class="btn primary"
            :disabled="!importText.trim()"
            @click="applyImportText"
          >
            <font-awesome-icon icon="check" />
            <span>确认导入并应用</span>
          </button>
        </div>
      </div>
    </div>

    <!-- TOAST -->
    <transition name="toast-fade">
      <div v-if="toastMessage" class="toast" :class="toastType">
        <font-awesome-icon
          :icon="toastType === 'error' ? 'exclamation-triangle' : 'check'"
        />
        <span>{{ toastMessage }}</span>
      </div>
    </transition>
  </div>
</template>

<script>
import SnakeFlow from "./SnakeFlow";
import { snakeScreens, copyKey, snakeNightTabs, screenCopy, screenFields, unlinkDeletedCards } from "../copy/nightScreens";
import { focusMatch, searchCopy, matchText } from "./copySearch";
import {
  DEFAULT_ROLE_COPY_MAP,
  DEFAULT_SYSTEM_STEPS,
  DEFAULT_SYSTEM_STEP_MAP,
  DEFAULT_UI_ITEMS,
  DEFAULT_UI_ITEM_MAP,
  HELPER_UI_OWNER_MAP,
  ROLE_HELPER_UI_ITEMS_MAP,
  SUPPORTED_EDITIONS,
  SYSTEM_HELPER_UI_ITEMS_MAP,
  TEAM_LABELS,
  TEAM_ORDER,
  UI_GROUP_LABELS,
} from "../copy/defaults";
import {
  COPY_STORAGE_KEY,
  areCopyOverridesEqual,
  clearCopyOverrides,
  countCopyOverrides,
  fetchProjectCopyStatus,
  formatCopyTemplate,
  getProjectCopyOverrides,
  isSlotRemoved,
  loadCopyOverrides,
  parseCopyImport,
  persistCopyOverridesToProject,
  resolveSystemStepCopy,
  resolveUiCopy,
  saveCopyOverrides,
  serializeCopyExport,
} from "../copy/storage";
import { CUE_CARDS_STORAGE_KEY, loadCueConfig } from "../cue/storage";

import CueCardsAdmin from "./CueCardsAdmin";
import EditionsAdmin from "./EditionsAdmin";

const catalogRoles = Object.values(DEFAULT_ROLE_COPY_MAP);

import { editorViews, moduleForCopy } from "./editorViews";
import { events, eventCards } from "../copy/events";

export default {
  name: "CopyAdminApp",
  components: { SnakeFlow, CueCardsAdmin, EditionsAdmin },
  data() {
    return {
      flowTarget: null,
      editingNight: false,
      activeWorkspace: "copy",
      workspaceTransitionName: "ws-slide-left",
      tabIndicator: { left: 0, width: 0, ready: false },
      overrides: loadCopyOverrides(),
      projectOverrides: getProjectCopyOverrides(),
      fileSyncAvailable: false,
      projectFilePath: "",
      isSavingToProject: false,
      searchQuery: "",
      searchKeyword: "",
      searchTimer: null,
      activeCategory: "all",
      eventRole: "all",
      activeEdition: "all",
      activeTeam: "all",
      activeUiGroup: "all",
      onlyModified: false,
      selectedUid: "",
      collapsedGroups: {},
      undoStack: [],
      redoStack: [],
      lastUndoKey: "",
      lastUndoAt: 0,
      roleModule: "",
      previewKey: "",
      showImportModal: false,
      importText: "",
      importError: "",
      toastMessage: "",
      toastType: "success",
      toastTimer: null,
      supportedEditions: SUPPORTED_EDITIONS,
      teamLabels: TEAM_LABELS,
      teamList: TEAM_ORDER,
      uiGroupLabels: UI_GROUP_LABELS,
      uiGroupOrder: Object.keys(UI_GROUP_LABELS).filter((group) =>
        DEFAULT_UI_ITEMS.some(
          (item) => item.group === group && !HELPER_UI_OWNER_MAP[item.key],
        ),
      ),
      cueCards: loadCueConfig().cards,
      cueTargetRequest: null,
      hasAppliedDeepLink: false,
    };
  },
  computed: {
    tabIndicatorStyle() {
      if (!this.tabIndicator.width) {
        return { opacity: 0 };
      }
      return {
        width: `${this.tabIndicator.width}px`,
        transform: `translate3d(${this.tabIndicator.left}px, 0, 0)`,
      };
    },
    overrideStats() {
      return countCopyOverrides(this.overrides);
    },
    hasUnsavedProjectChanges() {
      return !areCopyOverridesEqual(this.overrides, this.projectOverrides);
    },
    projectSaveTooltip() {
      if (!this.fileSyncAvailable)
        return "仅在 npm run serve 本地开发模式下支持";
      if (!this.hasUnsavedProjectChanges) {
        return `当前配置已与 ${this.projectFilePath} 同步`;
      }
      return `写入 ${this.projectFilePath}，提交 Git 后其他设备 pull 即生效`;
    },
    lastSavedLabel() {
      if (!this.overrides.updatedAt) return "尚未自定义保存";
      try {
        const date = new Date(this.overrides.updatedAt);
        return `最近保存：${date.toLocaleTimeString("zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })}`;
      } catch (e) {
        return "已自动保存";
      }
    },
    eventRoles() {
      return catalogRoles.filter(r => events.some(e => e.roles.includes(r.id)));
    },
    eventItems() {
      return events.map(raw => {
        const roles = raw.roles.map(id => DEFAULT_ROLE_COPY_MAP[id]);
        return {
          uid: "event:" + raw.id, kind: "event", raw, title: raw.label,
          icon: raw.icon,
          subtitle: roles.map(r => r.name).join(" · "), codeId: raw.id,
          editions: roles.flatMap(r => r.editions || [r.edition]),
          categoryLabel: "即时事件", badges: [],
        };
      });
    },
    allItems() {
      const roleItems = catalogRoles.map((role) => {
        return {
          uid: `role:${role.id}`,
          kind: "role",
          edition: role.edition,
          editions: role.editions || [role.edition],
          editionName: role.editionName,
          codeId: role.id,
          team: role.team,
          title: role.name,
          englishName: role.nameEnglish,
          subtitle: TEAM_LABELS[role.team] || role.team,
          categoryLabel: `${role.editionName ? `${role.editionName} · ` : ""}${
            TEAM_LABELS[role.team] || "角色"
          } · ${
            role.hasFirstNight || role.hasOtherNight ? "能力与指引" : "角色能力"
          }`,
          badges: [],
          contextText: role.defaultAbility,
          raw: role,
        };
      });

      const systemItems = DEFAULT_SYSTEM_STEPS.map((step) => {
        const badges = [`顺位 #${step.order}`];
        const helperCount = (SYSTEM_HELPER_UI_ITEMS_MAP[step.id] || []).length;
        if (helperCount > 0) badges.push(`辅助 ${helperCount}`);
        return {
          uid: `system:${step.id}`,
          kind: "system",
          codeId: step.id,
          team: step.team,
          title:
            resolveSystemStepCopy(this.overrides, step.id).roleName ||
            step.defaultRoleName,
          englishName: step.defaultRoleName,
          subtitle: step.phaseLabel,
          categoryLabel: "系统夜晚步骤",
          badges,
          contextText: step.description,
          raw: step,
        };
      });

      const uiItems = DEFAULT_UI_ITEMS.filter(
        (item) => !HELPER_UI_OWNER_MAP[item.key],
      ).map((item) => ({
        uid: `ui:${item.key}`,
        kind: "ui",
        codeId: item.key,
        team: "",
        title: item.label,
        englishName: "",
        subtitle: UI_GROUP_LABELS[item.group] || "面板提示",
        categoryLabel: `面板提示 · ${UI_GROUP_LABELS[item.group] || ""}`,
        badges: [],
        contextText: item.description,
        raw: item,
      }));

      return [...roleItems, ...this.eventItems, ...systemItems, ...uiItems];
    },
    categories() {
      const roleModified = this.allItems.filter(i => i.kind === "role" && this.isItemModified(i)).length;
      const eventModified = this.eventItems.filter(i => this.isItemModified(i)).length;
      const systemModified = DEFAULT_SYSTEM_STEPS.filter(
        (step) =>
          Boolean(this.overrides.screens[step.id + ".firstNight"]) ||
          Boolean(this.overrides.system[step.id]) ||
          (SYSTEM_HELPER_UI_ITEMS_MAP[step.id] || []).some((h) =>
            this.isUiModified(h.key),
          ),
      ).length;
      const standaloneUiItems = DEFAULT_UI_ITEMS.filter(
        (item) => !HELPER_UI_OWNER_MAP[item.key],
      );
      const uiModified = standaloneUiItems.filter((item) =>
        this.isUiModified(item.key),
      ).length;
      return [
        {
          id: "all",
          label: "全部",
          total: this.allItems.length,
          modified: roleModified + eventModified + systemModified + uiModified,
        },
        {
          id: "roles",
          label: "角色",
          total: catalogRoles.length,
          modified: roleModified,
        },
        {
          id: "events", label: "即时事件", total: events.length, modified: eventModified,
        },
        {
          id: "ui",
          label: "通用提示",
          total: DEFAULT_SYSTEM_STEPS.length + standaloneUiItems.length,
          modified: systemModified + uiModified,
        },
      ];
    },
    filteredItems() {
      return this.allItems.filter((item) => {
        if (this.activeCategory === "events") {
          if (item.kind !== "event" || (this.eventRole !== "all" && !item.raw.roles.includes(this.eventRole))) return false;
          if (this.activeEdition !== "all" && !item.editions.includes(this.activeEdition)) return false;
        }
        if (this.activeCategory === "roles" && item.kind !== "role")
          return false;
        if (this.activeCategory === "ui") {
          if (item.kind !== "ui" && item.kind !== "system") return false;
          const group = item.kind === "system" ? "system" : item.raw.group;
          if (this.activeUiGroup !== "all" && group !== this.activeUiGroup)
            return false;
        }
        if (
          (this.activeCategory === "all" || this.activeCategory === "roles") &&
          this.activeEdition !== "all"
        ) {
          const editions = item.editions || [item.edition];
          if (!["role", "event"].includes(item.kind) || !editions.includes(this.activeEdition)) {
            return false;
          }
        }
        if (
          (this.activeCategory === "all" || this.activeCategory === "roles") &&
          this.activeTeam !== "all" &&
          item.kind === "role" &&
          item.team !== this.activeTeam
        ) {
          return false;
        }
        if (
          this.activeCategory === "all" &&
          this.activeTeam !== "all" &&
          item.kind !== "role"
        ) {
          return false;
        }
        if (this.onlyModified && !this.isItemModified(item)) return false;
        return true;
      });
    },
    selectedItem() {
      return (
        this.allItems.find((item) => item.uid === this.selectedUid) ||
        this.filteredItems[0] ||
        null
      );
    },
    searchHits() {
      if (!this.searchKeyword) return [];
      const cards = this.activeCategory === "all" && !this.onlyModified
        ? this.cueCards.filter(card => {
            if (this.activeEdition === "all" && this.activeTeam === "all") return true;
            return this.filteredItems.some(item => (card.boundRoles || []).includes(item.codeId));
          })
        : [];
      const hits = searchCopy(this.filteredItems, cards, this.searchKeyword,
        this.overrides, this.getHelperItemsForItem, this.getUiValue);
      const role = this.filteredItems.find(item => item.raw.id === "snakecharmer");
      if (!role) return hits;
      // Replace legacy helper hits with the text visible in each generated tab.
      const results = hits.filter(hit => hit.uid !== role.uid ||
        !(hit.phase || (hit.helper && moduleForCopy(hit.helper) === "flow")));
      for (const { screen, scope, label } of this.flowTabs) {
        const phase = scope === "common" ? "firstNight" : scope;
        const draft = screenCopy(screen, this.overrides, phase);
        const add = (field, value, card = "") => {
          const body = matchText(value, this.searchKeyword);
          const helper = DEFAULT_UI_ITEM_MAP[copyKey(screen, field)];
          const hit = body || (!card && [helper?.label, helper?.key, helper?.description]
            .map(text => matchText(text, this.searchKeyword)).find(Boolean));
          if (hit) results.push({ uid: role.uid, title: role.title, label,
            id: [screen.id, scope, field, card].join("-"), screen, scope, field, card,
            ...hit, inField: !!body && !card });
        };
        for (const field of ["title", "guide", "hint"]) add(field, draft[field]);
        if (this.activeCategory === "all" && !this.onlyModified) {
          for (const card of screenFields(screen, this.overrides, phase).cards || []) {
            add("title", card.title, card.id);
          }
        }
      }
      return results;
    },
    groupedFilteredItems() {
      if (this.searchKeyword) return [];
      const groups = [];
      const bucketMap = {};
      const pushToGroup = (key, label, item) => {
        if (!bucketMap[key]) {
          bucketMap[key] = { key, label, items: [] };
          groups.push(bucketMap[key]);
        }
        bucketMap[key].items.push(item);
      };

      this.filteredItems.forEach((item) => {
        if (item.kind === "role") {
          const team = item.team || "other";
          pushToGroup(
            `role:${team}`,
            TEAM_LABELS[team] || "角色指引",
            item,
          );
        } else if (item.kind === "system") {
          pushToGroup("system:steps", "系统夜晚步骤", item);
        } else if (item.kind === "event") {
          pushToGroup("events", "即时事件", item);
        } else {
          const groupId = item.raw.group || "other";
          pushToGroup(
            `ui:${groupId}`,
            UI_GROUP_LABELS[groupId] || "面板提示",
            item,
          );
        }
      });

      return groups;
    },
    selectedHelperUiItems() {
      return this.selectedItem
        ? this.getHelperItemsForItem(this.selectedItem)
        : [];
    },
    flowTabs() {
      return snakeNightTabs(this.overrides, { keepSeparate: this.editingNight });
    },
    links() {
      const item = this.selectedItem;
      if (item.kind === "event") return item.raw.roles.map(id => ({ uid: "role:" + id, title: DEFAULT_ROLE_COPY_MAP[id].name }));
      if (item.kind === "role") return this.eventItems.filter(e => e.raw.roles.includes(item.raw.id));
      return [];
    },
    roleModules() {
      const item = this.selectedItem;
      if (!item) return [];
      return editorViews(item, this.selectedHelperUiItems, this.overrides, this.flowTabs);
    },
    flowTab() {
      return this.roleModules.find(v => v.id === this.roleModule) ||
        this.roleModules.find(v => v.screen.id === this.roleModule?.split(":")[0]) || this.roleModules[0];
    },
    flowScreen() { return this.flowTab?.screen; },
    hasPreview() { return !!this.flowScreen; },
    fieldEditor() {
      const view = this.flowTab;
      if (!view?.keys) return null;
      const { raw, kind, title } = this.selectedItem;
      const role = DEFAULT_ROLE_COPY_MAP[view.sampleRole];
      const formatWithSamples = (field) => {
        if (!field) return "";
        const samples = Object.fromEntries((field.variables || []).map(v => [v.key, v.sample]));
        if (view.sampleRole && role) samples.roleName = role.name;
        return formatCopyTemplate(field.value, samples);
      };
      const screenHint = (screenId) =>
        screenId ? (this.overrides.screens?.[screenId]?.common?.hint || "") : "";
      const fields = view.keys
        .filter(key => !isSlotRemoved(this.overrides, this.slotIdForField(key)))
        .map(key => {
        const meta = view.fieldMeta?.[key] || {};
        if (kind === "role" && key in this.roleDraft) {
          const first = key === "firstNightReminder";
          const hintScreen = meta.hintScreen || (raw.id + "." + (first ? "firstNight" : "otherNight"));
          return {
            key,
            label: view.mirror ? "每夜唤醒指引" : first ? "首夜唤醒指引" : "其他夜唤醒指引",
            value: this.roleDraft[key],
            defaultText: first ? raw.defaultFirstNightReminder : raw.defaultOtherNightReminder,
            id: first ? "editor-fn-reminder" : "editor-on-reminder",
            phase: meta.phase || (first ? "firstNight" : "otherNight"),
            stepLabel: meta.stepLabel || (first ? "首夜唤醒" : "其他夜唤醒"),
            cards: meta.cards || (raw.id + "." + (first ? "firstNight" : "otherNight")),
            hintScreen,
            customHint: screenHint(hintScreen),
          };
        }
        if (kind === "system" && key in this.systemDraft) {
          const name = key === "roleName";
          const hintScreen = !name ? (meta.hintScreen || raw.id + ".firstNight") : "";
          return {
            key,
            label: name ? "步骤名称" : "夜间指引",
            value: this.systemDraft[key],
            defaultText: name ? raw.defaultRoleName : raw.defaultReminder,
            id: name ? "editor-system-name" : "editor-system-reminder",
            phase: meta.phase,
            stepLabel: meta.stepLabel,
            cards: meta.cards,
            hintScreen,
            customHint: screenHint(hintScreen),
          };
        }
        const legacy = Boolean(view.legacy?.includes(key));
        const isMetaOnly = view.titleKey === key || Boolean(view.conditions?.[key]);
        const hintScreen = !legacy && !isMetaOnly ? (meta.hintScreen || ("field." + key)) : "";
        return {
          ...DEFAULT_UI_ITEM_MAP[key],
          legacy,
          value: this.getUiValue(key),
          id: kind === "ui" ? "editor-ui-text" : "editor-helper-" + key,
          phase: meta.phase,
          stepLabel: meta.stepLabel,
          cards: meta.cards,
          hintScreen,
          customHint: screenHint(hintScreen),
        };
      });
      const hints = (view.hints || [])
        .filter(key => DEFAULT_UI_ITEM_MAP[key] && !isSlotRemoved(this.overrides, `ui:${key}`))
        .map(key => ({
          ...DEFAULT_UI_ITEM_MAP[key],
          isHint: true,
          value: this.getUiValue(key),
          id: "editor-helper-" + key,
          formatted: formatWithSamples({
            ...DEFAULT_UI_ITEM_MAP[key],
            value: this.getUiValue(key),
          }),
        }));
      const statusBars = (view.statusBars || [])
        .filter(key => DEFAULT_UI_ITEM_MAP[key] && !isSlotRemoved(this.overrides, `ui:${key}`))
        .map(key => ({
          ...DEFAULT_UI_ITEM_MAP[key],
          isStatusBar: true,
          value: this.getUiValue(key),
          id: "editor-helper-" + key,
          formatted: formatWithSamples({
            ...DEFAULT_UI_ITEM_MAP[key],
            value: this.getUiValue(key),
          }),
        }));
      const activeGuide = fields.find(f => f.key === this.previewKey) || fields[0] || null;
      const activeHint = hints.find(h => h.key === this.previewKey) || null;
      const activeStatusBar = statusBars.find(s => s.key === this.previewKey) || null;
      const active = activeStatusBar || activeHint || activeGuide || hints[0] || statusBars[0];
      const actor = kind === "event" ? raw.roles[0] : raw.id;
      const conditions = view.conditions && Object.keys(view.conditions).map(key => ({
        key, label: view.conditions[key], value: this.getUiValue(key),
      }));
      const activePhase = activeGuide?.phase || view.phase || "";
      const activeCards = activeGuide?.cards || view.cards || "";
      const activeStepLabel = activeGuide?.stepLabel || view.label;
      return {
        fields,
        hints,
        statusBars,
        active,
        activeGuide,
        activeHint,
        activeStatusBar,
        activePhase,
        activeCards,
        activeStepLabel,
        role,
        actor,
        view,
        conditions,
        title: view.titleKey ? this.getUiValue(view.titleKey) : kind === "system" ? this.systemDraft.roleName : title,
        guide: activeGuide ? formatWithSamples(activeGuide) : "",
      };
    },
    roleDraft() {
      if (!this.selectedItem || this.selectedItem.kind !== "role") {
        return { ability: "", firstNightReminder: "", otherNightReminder: "" };
      }
      const role = this.selectedItem.raw;
      const custom = this.overrides.roles[role.id] || {};
      return {
        ability:
          typeof custom.ability === "string"
            ? custom.ability
            : role.defaultAbility,
        firstNightReminder:
          typeof custom.firstNightReminder === "string"
            ? custom.firstNightReminder
            : role.defaultFirstNightReminder,
        otherNightReminder:
          typeof custom.otherNightReminder === "string"
            ? custom.otherNightReminder
            : role.defaultOtherNightReminder,
      };
    },
    systemDraft() {
      if (!this.selectedItem || this.selectedItem.kind !== "system") {
        return { roleName: "", reminder: "" };
      }
      const step = this.selectedItem.raw;
      const custom = this.overrides.system[step.id] || {};
      return {
        roleName: isSlotRemoved(this.overrides, `system:${step.id}.roleName`)
          ? ""
          : typeof custom.roleName === "string"
          ? custom.roleName
          : step.defaultRoleName,
        reminder: isSlotRemoved(this.overrides, `system:${step.id}.reminder`)
          ? ""
          : typeof custom.reminder === "string"
          ? custom.reminder
          : step.defaultReminder,
      };
    },
    selectedItemCueCount() {
      if (
        !this.selectedItem ||
        (this.selectedItem.kind !== "role" &&
          this.selectedItem.kind !== "system")
      ) {
        return 0;
      }
      const targetId = this.selectedItem.codeId;
      return this.cueCards.filter(
        (card) =>
          Array.isArray(card.boundRoles) && card.boundRoles.includes(targetId),
      ).length;
    },
  },
  watch: {
    previewKey() {
      if (this.hasAppliedDeepLink && this.selectedItem?.kind === "event") this.syncUrlParams();
    },
    filteredItems(items) {
      if (items.length && !items.some(i => i.uid === this.selectedUid) && !this.onlyModified) {
        this.selectItem(items[0].uid);
      }
    },
    searchQuery(query) {
      clearTimeout(this.searchTimer);
      if (!query) this.searchKeyword = "";
      else this.searchTimer = setTimeout(() => {
        this.searchKeyword = query;
        if (this.$refs.catalogList) this.$refs.catalogList.scrollTop = 0;
      }, 150);
    },
    activeWorkspace(next, prev) {
      const order = { copy: 0, cue: 1, editions: 2 };
      const nextIdx = order[next] ?? 0;
      const prevIdx = order[prev] ?? 0;
      this.workspaceTransitionName =
        nextIdx >= prevIdx ? "ws-slide-left" : "ws-slide-right";
      this.$nextTick(() => this.updateTabIndicator());
    },
    selectedItem: {
      immediate: true,
      handler(item, previous) {
        if (!item || previous?.uid === item.uid) return;
        if (this.selectedUid !== item.uid) {
          this.selectedUid = item.uid;
        }
        this.selectModule(this.roleModules[0]?.id || "");
        if (this.hasAppliedDeepLink && this.activeWorkspace === "copy") {
          this.syncUrlParams();
        }
      },
    },
  },
  mounted() {
    this.topbarObserver = new ResizeObserver(() => {
      cancelAnimationFrame(this.topbarFrame);
      this.topbarFrame = requestAnimationFrame(() => {
        this.$el.style.setProperty("--topbar-height", `${this.$refs.topbar.offsetHeight}px`);
      });
    });
    this.topbarObserver.observe(this.$refs.topbar);
    this.applyDeepLink();
    this.detectProjectFileSync();
    this.$nextTick(() => {
      this.updateTabIndicator();
      window.requestAnimationFrame(() => {
        this.tabIndicator.ready = true;
      });
    });
    window.addEventListener("storage", this.handleStorageSync);
    window.addEventListener("keydown", this.handleCopyKeydown);
    window.addEventListener("resize", this.updateTabIndicator);
  },
  beforeDestroy() {
    clearTimeout(this.searchTimer);
    this.topbarObserver.disconnect();
    cancelAnimationFrame(this.topbarFrame);
    window.removeEventListener("storage", this.handleStorageSync);
    window.removeEventListener("keydown", this.handleCopyKeydown);
    window.removeEventListener("resize", this.updateTabIndicator);
    if (this.toastTimer) clearTimeout(this.toastTimer);
  },
  methods: {
    roleIcon(role) {
      try { return require(`@/assets/icons/${role.imageAlt || role.id}.png`); }
      catch { return ""; }
    },
    updateTabIndicator() {
      const el = this.$refs[`wsTab_${this.activeWorkspace}`];
      if (!el) return;
      this.tabIndicator.left = el.offsetLeft;
      this.tabIndicator.width = el.offsetWidth;
    },
    previewCopy(key) {
      return resolveUiCopy(this.overrides, key);
    },
    getHelperItemsForItem(item) {
      if (!item) return [];
      if (item.kind === "event") return item.raw.keys.map(k => DEFAULT_UI_ITEM_MAP[k]);
      if (item.kind === "role") {
        return ROLE_HELPER_UI_ITEMS_MAP[item.raw.id] || [];
      }
      if (item.kind === "system") {
        return SYSTEM_HELPER_UI_ITEMS_MAP[item.raw.id] || [];
      }
      return [];
    },
    getUiValue(key) {
      if (isSlotRemoved(this.overrides, `ui:${key}`)) return "";
      const custom = this.overrides.ui[key];
      if (typeof custom === "string") return custom;
      return DEFAULT_UI_ITEM_MAP[key]?.defaultText || "";
    },
    toggleGroupCollapse(groupKey) {
      this.$set(this.collapsedGroups, groupKey, !this.collapsedGroups[groupKey]);
    },
    isGroupCollapsed(groupKey) {
      if (this.searchQuery || this.onlyModified) return false;
      return Boolean(this.collapsedGroups[groupKey]);
    },
    showFlowField(hit) {
      const phase = hit.scope || hit.phase;
      const candidates = this.flowTabs.filter(tab => tab.screen.id === hit.screen.id);
      const tab = candidates.find(item => item.scope === phase) || candidates[0];
      if (!tab) return;
      this.selectModule(tab.id);
      this.$nextTick(() => { this.flowTarget = hit; });
    },
    navigateFlow(hit) {
      if (hit.screen || hit.phase) {
        this.showFlowField({ ...hit, screen: hit.screen || snakeScreens[0], field: hit.field || "guide" });
        return;
      }
      for (const screen of snakeScreens) {
        for (const field of ["title", "guide", "hint"]) {
          if (copyKey(screen, field) === hit.helper.key) {
            this.showFlowField({ ...hit, screen, field });
            return;
          }
        }
      }
    },
    async openSearchHit(hit) {
      if (hit.cardId) {
        this.cueTargetRequest = { cardId: hit.cardId, hit };
        this.activeWorkspace = "cue";
        this.syncUrlParams();
        return;
      }
      this.selectItem(hit.uid);
      if (!hit.id) return;
      // The selectedItem watcher initializes the default tab before navigation.
      await this.$nextTick();
      if (this.selectedItem.raw.id === "snakecharmer" && (hit.phase || hit.screen || (hit.helper && moduleForCopy(hit.helper) === "flow"))) {
        this.navigateFlow(hit);
        return;
      }
      const key = hit.helper?.key || (hit.phase && hit.phase + "Reminder") || (hit.id === "editor-system-reminder" && "reminder");
      const view = this.roleModules.find(v =>
        v.keys?.includes(key) ||
        v.hints?.includes(key) ||
        v.statusBars?.includes(key) ||
        (hit.hintScreen && Object.values(v.fieldMeta || {}).some(m => m.hintScreen === hit.hintScreen))
      );
      if (view) {
        this.selectModule(view.id);
        this.previewKey = key || hit.focusKey || "";
      }
      await this.$nextTick();
      focusMatch(document.getElementById(hit.id), hit);
    },
    isRoleFieldModified(roleId, field) {
      const def = DEFAULT_ROLE_COPY_MAP[roleId];
      if (!def) return false;
      const custom = this.overrides.roles[roleId]?.[field];
      if (typeof custom !== "string") return false;
      const defaultValue =
        field === "ability"
          ? def.defaultAbility
          : field === "firstNightReminder"
          ? def.defaultFirstNightReminder
          : def.defaultOtherNightReminder;
      return custom !== defaultValue;
    },
    isRoleFieldCleared(roleId, field) {
      const custom = this.overrides.roles[roleId]?.[field];
      return typeof custom === "string" && custom === "";
    },
    isUiModified(key) {
      const def = DEFAULT_UI_ITEM_MAP[key];
      if (!def) return false;
      const custom = this.overrides.ui[key];
      return typeof custom === "string" && custom !== def.defaultText;
    },
    isUiCleared(key) {
      const custom = this.overrides.ui[key];
      return typeof custom === "string" && custom === "";
    },
    isItemModified(item) {
      const hasFieldHint = (keys) => keys.some(k => Boolean(this.overrides.screens?.["field." + k]?.common?.hint));
      const hasRemovedUi = (keys) => keys.some(k => isSlotRemoved(this.overrides, `ui:${k}`));
      const removedList = Array.isArray(this.overrides.removed) ? this.overrides.removed : [];
      if (item.kind === "event") return item.raw.keys.some(k => this.isUiModified(k)) ||
        hasFieldHint(item.raw.keys) ||
        hasRemovedUi(item.raw.keys) ||
        item.raw.views.some(v => this.overrides.screens[v.cards]);
      if (item.kind === "role") {
        const helpers = this.getHelperItemsForItem(item);
        return (
          Object.keys(this.overrides.screens || {}).some(id => !eventCards.includes(id) && id.startsWith(item.raw.id + ".")) ||
          Boolean(this.overrides.roles[item.raw.id]) ||
          removedList.some(id => id.startsWith(`role:${item.raw.id}.`)) ||
          helpers.some((h) => this.isUiModified(h.key)) ||
          hasFieldHint(helpers.map((h) => h.key)) ||
          hasRemovedUi(helpers.map((h) => h.key))
        );
      }
      if (item.kind === "system") {
        const helpers = this.getHelperItemsForItem(item);
        return (
          Boolean(this.overrides.screens[item.raw.id + ".firstNight"]) ||
          Boolean(this.overrides.system[item.raw.id]) ||
          removedList.some(id => id.startsWith(`system:${item.raw.id}.`)) ||
          helpers.some((h) => this.isUiModified(h.key)) ||
          hasFieldHint(helpers.map((h) => h.key)) ||
          hasRemovedUi(helpers.map((h) => h.key))
        );
      }
      return this.isUiModified(item.raw.key) || hasFieldHint([item.raw.key]) || hasRemovedUi([item.raw.key]);
    },
    isItemCleared(item) {
      if (item.kind === "event") return item.raw.keys.some(k => this.isUiCleared(k));
      if (item.kind === "role") {
        const entry = this.overrides.roles[item.raw.id] || {};
        return (
          Object.values(entry).some((v) => v === "") ||
          this.getHelperItemsForItem(item).some((h) => this.isUiCleared(h.key))
        );
      }
      if (item.kind === "system") {
        const entry = this.overrides.system[item.raw.id] || {};
        return (
          Object.values(entry).some((v) => v === "") ||
          this.getHelperItemsForItem(item).some((h) => this.isUiCleared(h.key))
        );
      }
      return this.isUiCleared(item.raw.key);
    },
    slotIdForField(key, item = this.selectedItem) {
      if (!item || !key) return "";
      const { kind, raw } = item;
      if (kind === "role" && key in this.roleDraft) return `role:${raw.id}.${key}`;
      if (kind === "system" && key in this.systemDraft) return `system:${raw.id}.${key}`;
      return `ui:${key}`;
    },
    editField(key, value) {
      const { kind, raw } = this.selectedItem;
      if (kind === "role" && key in this.roleDraft) this.updateRoleField(raw.id, key, value);
      else if (kind === "system" && key in this.systemDraft) this.updateSystemField(raw.id, key, value);
      else this.updateUiField(key, value);
    },
    removeField(key) {
      if (!this.selectedItem || !key) return;
      const { kind, raw } = this.selectedItem;
      const slotId = this.slotIdForField(key);
      if (!slotId) return;
      const next = JSON.parse(JSON.stringify(this.overrides));
      if (!Array.isArray(next.removed)) next.removed = [];
      if (!next.removed.includes(slotId)) next.removed.push(slotId);
      let label = DEFAULT_UI_ITEM_MAP[key]?.label || key;
      if (kind === "role" && key in this.roleDraft) {
        label = key === "firstNightReminder" ? "首夜唤醒指引" : key === "otherNightReminder" ? "其他夜唤醒指引" : "角色能力";
        if (next.roles[raw.id]) delete next.roles[raw.id][key];
        const phase = key === "firstNightReminder" ? "firstNight" : "otherNight";
        if (next.screens[`${raw.id}.${phase}`]?.common?.hint) {
          delete next.screens[`${raw.id}.${phase}`].common.hint;
        }
        if (key === "firstNightReminder" && this.flowTab?.mirror) {
          const mirrorSlot = `role:${raw.id}.otherNightReminder`;
          if (!next.removed.includes(mirrorSlot)) next.removed.push(mirrorSlot);
          if (next.roles[raw.id]) delete next.roles[raw.id].otherNightReminder;
          if (next.screens[`${raw.id}.otherNight`]?.common?.hint) {
            delete next.screens[`${raw.id}.otherNight`].common.hint;
          }
        }
      } else if (kind === "system" && key in this.systemDraft) {
        label = key === "roleName" ? "步骤名称" : "夜间指引";
        if (next.system[raw.id]) delete next.system[raw.id][key];
        if (key === "reminder" && next.screens[`${raw.id}.firstNight`]?.common?.hint) {
          delete next.screens[`${raw.id}.firstNight`].common.hint;
        }
      } else {
        delete next.ui[key];
        delete next.screens[`field.${key}`];
      }
      if (this.previewKey === key) this.previewKey = "";
      this.commitOverrides(next);
      this.showToast(`已删除「${label}」，可按 Ctrl+Z 撤销或在右上角恢复默认`);
    },
    editScreenHint(screenId, value) {
      if (!screenId) return;
      const next = JSON.parse(JSON.stringify(this.overrides));
      const existing = next.screens[screenId]?.common || {};
      const nextCommon = { ...existing };
      if (typeof value === "string" && value.trim()) nextCommon.hint = value;
      else delete nextCommon.hint;
      if (Object.keys(nextCommon).length) {
        next.screens[screenId] = { ...(next.screens[screenId] || {}), common: nextCommon };
      } else if (next.screens[screenId]) {
        delete next.screens[screenId].common;
        if (!Object.keys(next.screens[screenId]).length) delete next.screens[screenId];
      }
      this.commitOverrides(next, {
        mergeKey: value ? `screen-hint:${screenId}` : "",
      });
    },
    resetField(key) {
      const { kind, raw } = this.selectedItem;
      if (kind === "role" && key in this.roleDraft) this.resetRoleField(raw.id, key);
      else if (kind === "system" && key in this.systemDraft) this.resetSystemField(raw.id, key);
      else this.resetUiField(key);
    },
    jump(uid) {
      this.resetFilters();
      this.activeCategory = uid.startsWith("event:") ? "events" : "roles";
      this.selectItem(uid);
    },
    selectModule(id) {
      this.editingNight = false;
      this.roleModule = id;
      if (this.hasAppliedDeepLink) this.syncUrlParams();
      this.previewKey = "";
    },
    selectItem(uid) {
      this.selectedUid = uid;
      if (this.hasAppliedDeepLink && this.activeWorkspace === "copy") {
        this.syncUrlParams();
      }
    },
    resetFilters() {
      this.searchQuery = "";
      this.activeCategory = "all";
      this.eventRole = "all";
      this.activeEdition = "all";
      this.activeTeam = "all";
      this.activeUiGroup = "all";
      this.onlyModified = false;
    },
    commitOverrides(next, options = {}) {
      const { recordUndo = true, mergeKey = "" } = options;
      if (recordUndo) {
        const prevSnapshot = JSON.stringify(this.overrides);
        const now = Date.now();
        const shouldMerge =
          Boolean(mergeKey) &&
          this.lastUndoKey === mergeKey &&
          now - this.lastUndoAt < 600 &&
          this.undoStack.length > 0;
        if (!shouldMerge) {
          this.undoStack.push(prevSnapshot);
          if (this.undoStack.length > 80) {
            this.undoStack.shift();
          }
        }
        this.redoStack = [];
        this.lastUndoKey = mergeKey;
        this.lastUndoAt = now;
      } else {
        this.lastUndoKey = "";
        this.lastUndoAt = 0;
      }
      this.overrides = saveCopyOverrides(next);
    },
    undoOverrides() {
      if (!this.undoStack.length) return;
      const currentSnapshot = JSON.stringify(this.overrides);
      const prevSnapshot = this.undoStack.pop();
      this.redoStack.push(currentSnapshot);
      this.lastUndoKey = "";
      this.lastUndoAt = 0;
      this.overrides = saveCopyOverrides(JSON.parse(prevSnapshot));
      this.showToast("已撤销上一步操作");
    },
    redoOverrides() {
      if (!this.redoStack.length) return;
      const currentSnapshot = JSON.stringify(this.overrides);
      const nextSnapshot = this.redoStack.pop();
      this.undoStack.push(currentSnapshot);
      this.lastUndoKey = "";
      this.lastUndoAt = 0;
      this.overrides = saveCopyOverrides(JSON.parse(nextSnapshot));
      this.showToast("已重做操作");
    },
    handleCopyKeydown(event) {
      if (this.activeWorkspace !== "copy" || this.showImportModal) return;
      const isModifier = event.ctrlKey || event.metaKey;
      if (!isModifier || event.altKey) return;
      const key = (event.key || "").toLowerCase();
      if (key === "z" && !event.shiftKey) {
        if (this.undoStack.length > 0) {
          event.preventDefault();
          this.undoOverrides();
        }
      } else if (key === "y" || (key === "z" && event.shiftKey)) {
        if (this.redoStack.length > 0) {
          event.preventDefault();
          this.redoOverrides();
        }
      }
    },
    updateRoleField(roleId, field, value, options = {}) {
      const next = JSON.parse(JSON.stringify(this.overrides));
      if (!next.roles[roleId]) next.roles[roleId] = {};
      next.roles[roleId][field] = value;
      if (field === "firstNightReminder" && this.flowTab?.mirror) next.roles[roleId].otherNightReminder = value;
      this.commitOverrides(next, {
        mergeKey: options.discrete ? "" : `role:${roleId}:${field}`,
      });
    },
    clearRoleField(roleId, field) {
      this.updateRoleField(roleId, field, "", { discrete: true });
      this.showToast("已删除该字段文案（魔典中不再显示）");
    },
    resetRoleField(roleId, field) {
      const next = JSON.parse(JSON.stringify(this.overrides));
      if (next.roles[roleId]) {
        delete next.roles[roleId][field];
        if (field === "firstNightReminder" && this.flowTab?.mirror) delete next.roles[roleId].otherNightReminder;
      }
      this.commitOverrides(next);
      this.showToast("已恢复该字段默认文案");
    },
    updateSystemField(stepId, field, value, options = {}) {
      const next = JSON.parse(JSON.stringify(this.overrides));
      if (!next.system[stepId]) next.system[stepId] = {};
      next.system[stepId][field] = value;
      this.commitOverrides(next, {
        mergeKey: options.discrete ? "" : `system:${stepId}:${field}`,
      });
    },
    resetSystemField(stepId, field) {
      const next = JSON.parse(JSON.stringify(this.overrides));
      if (next.system[stepId]) {
        delete next.system[stepId][field];
      }
      this.commitOverrides(next);
      this.showToast("已恢复该字段默认文案");
    },
    updateUiField(key, value, options = {}) {
      const next = JSON.parse(JSON.stringify(this.overrides));
      next.ui[key] = value;
      this.commitOverrides(next, {
        mergeKey: options.discrete ? "" : `ui:${key}`,
      });
    },
    resetUiField(key) {
      const next = JSON.parse(JSON.stringify(this.overrides));
      delete next.ui[key];
      this.commitOverrides(next);
      this.showToast("已恢复该条默认文案");
    },
    closeFlowMenu(event) {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    },
    confirmFlowReset(entireRole) {
      this.$refs.flowMenu.open = false;
      const target = entireRole ? this.selectedItem.title : this.flowTab.label;
      if (!window.confirm("确认恢复「" + target + "」的默认配置？")) return;
      if (entireRole) this.resetSelectedItem();
      else if (this.fieldEditor) {
        const next = JSON.parse(JSON.stringify(this.overrides));
        if (this.flowTab.cards) delete next.screens[this.flowTab.cards];
        if (this.flowTab.mirror) {
          delete next.screens[this.flowTab.mirror];
          delete next.roles[this.selectedItem.raw.id]?.otherNightReminder;
        }
        for (const meta of Object.values(this.flowTab.fieldMeta || {})) {
          if (meta.cards) delete next.screens[meta.cards];
          if (meta.hintScreen) delete next.screens[meta.hintScreen];
        }
        for (const field of this.fieldEditor.fields) {
          if (field.hintScreen) delete next.screens[field.hintScreen];
        }
        const removedSet = new Set(Array.isArray(next.removed) ? next.removed : []);
        if (this.flowTab.mirror) {
          removedSet.delete(`role:${this.selectedItem.raw.id}.otherNightReminder`);
        }
        for (const key of [...this.flowTab.keys, ...(this.flowTab.hints || []), ...(this.flowTab.statusBars || [])]) {
          removedSet.delete(this.slotIdForField(key));
          if (key in this.roleDraft) delete next.roles[this.selectedItem.raw.id]?.[key];
          else if (key in this.systemDraft) delete next.system[this.selectedItem.raw.id]?.[key];
          else delete next.ui[key];
        }
        next.removed = [...removedSet];
        this.commitOverrides(next);
      } else this.$refs.flowEditor.reset();
    },
    resetSelectedItem() {
      if (!this.selectedItem) return;
      const next = JSON.parse(JSON.stringify(this.overrides));
      const removedSet = new Set(Array.isArray(next.removed) ? next.removed : []);
      if (this.selectedItem.kind === "role") {
        delete next.roles[this.selectedItem.raw.id];
        for (const slotId of [...removedSet]) {
          if (slotId.startsWith(`role:${this.selectedItem.raw.id}.`)) removedSet.delete(slotId);
        }
        for (const id of Object.keys(next.screens || {})) {
          if (!eventCards.includes(id) && id.startsWith(this.selectedItem.raw.id + ".")) delete next.screens[id];
        }
        this.getHelperItemsForItem(this.selectedItem).forEach((h) => {
          delete next.ui[h.key];
          delete next.screens["field." + h.key];
          removedSet.delete(`ui:${h.key}`);
        });
      } else if (this.selectedItem.kind === "event") {
        this.selectedItem.raw.views.forEach(v => { delete next.screens[v.cards]; });
        this.selectedItem.raw.keys.forEach(k => {
          delete next.ui[k];
          delete next.screens["field." + k];
          removedSet.delete(`ui:${k}`);
        });
      } else if (this.selectedItem.kind === "system") {
        delete next.screens[this.selectedItem.raw.id + ".firstNight"];
        delete next.system[this.selectedItem.raw.id];
        for (const slotId of [...removedSet]) {
          if (slotId.startsWith(`system:${this.selectedItem.raw.id}.`)) removedSet.delete(slotId);
        }
        this.getHelperItemsForItem(this.selectedItem).forEach((h) => {
          delete next.ui[h.key];
          delete next.screens["field." + h.key];
          removedSet.delete(`ui:${h.key}`);
        });
      } else {
        delete next.ui[this.selectedItem.raw.key];
        delete next.screens["field." + this.selectedItem.raw.key];
        removedSet.delete(`ui:${this.selectedItem.raw.key}`);
      }
      next.removed = [...removedSet];
      this.commitOverrides(next);
      this.showToast(`已恢复“${this.selectedItem.title}”默认文案`);
    },
    confirmResetAll() {
      if (
        !window.confirm(
          `确定要清空全部 ${this.overrideStats.total} 项自定义文案并恢复默认吗？`,
        )
      ) {
        return;
      }
      this.overrides = clearCopyOverrides();
      this.showToast("已恢复全部默认文案");
    },
    exportJson() {
      const content = serializeCopyExport(this.overrides);
      const blob = new Blob([content], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
        2,
        "0",
      )}${String(now.getDate()).padStart(2, "0")}`;
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `storyteller-copy-config-${stamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      this.showToast("已导出文案配置 JSON");
    },
    openImportModal() {
      this.importText = "";
      this.importError = "";
      this.showImportModal = true;
    },
    closeImportModal() {
      this.showImportModal = false;
      this.importError = "";
    },
    handleImportFile(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        this.importText = String(reader.result || "");
        this.importError = "";
      };
      reader.onerror = () => {
        this.importError = "读取文件失败，请重试。";
      };
      reader.readAsText(file, "utf-8");
      event.target.value = "";
    },
    applyImportText() {
      try {
        const { overrides, stats } = parseCopyImport(this.importText);
        this.commitOverrides(overrides);
        this.closeImportModal();
        this.showToast(
          stats.total > 0
            ? `已成功导入 ${stats.total} 项自定义文案并同步至魔典`
            : "导入成功（配置与默认文案一致，未产生覆盖项）",
        );
      } catch (err) {
        this.importError = err.message || "导入失败，请检查 JSON 格式。";
      }
    },
    handleStorageSync(event) {
      if (!event.key || event.key === COPY_STORAGE_KEY) {
        this.overrides = loadCopyOverrides();
      }
      if (!event.key || event.key === CUE_CARDS_STORAGE_KEY) {
        this.cueCards = loadCueConfig().cards;
      }
    },
    async detectProjectFileSync() {
      const status = await fetchProjectCopyStatus();
      this.fileSyncAvailable = Boolean(status.available);
      this.projectFilePath = status.filePath || "";
      this.projectOverrides = status.overrides || getProjectCopyOverrides();
    },
    async saveToProjectFile() {
      if (
        !this.fileSyncAvailable ||
        this.isSavingToProject ||
        !this.hasUnsavedProjectChanges
      ) {
        return;
      }
      this.isSavingToProject = true;
      try {
        const result = await persistCopyOverridesToProject(this.overrides);
        this.overrides = result.overrides;
        this.projectOverrides = result.overrides;
        this.projectFilePath = result.filePath || this.projectFilePath;
        this.showToast("已保存到项目文件 overrides.json，可提交 Git 同步");
      } catch (err) {
        this.showToast(
          err.message || "写入项目文件失败，请检查本地开发服务。",
          "error",
        );
      } finally {
        this.isSavingToProject = false;
      }
    },
    syncUrlParams() {
      if (
        typeof window === "undefined" ||
        !window.history ||
        typeof window.history.replaceState !== "function"
      ) {
        return;
      }
      const url = new URL(window.location.href);
      url.searchParams.delete("tab");
      url.searchParams.delete("card");
      url.searchParams.delete("role");
      url.searchParams.delete("system");
      url.searchParams.delete("ui");
      url.searchParams.delete("phase");
      url.searchParams.delete("event");
      url.searchParams.delete("screen");
      if (this.activeWorkspace === "copy" && this.flowTab && this.roleModules.length > 1) {
        url.searchParams.set("screen", this.flowTab.screen.id);
        if (this.flowTab.scope !== "common") url.searchParams.set("phase", this.flowTab.scope);
      }

      if (this.activeWorkspace === "copy" && this.selectedItem?.kind === "event" && this.flowTab?.keys?.includes(this.previewKey)) {
        url.searchParams.set("ui", this.previewKey);
      }
      if (this.activeWorkspace === "cue") {
        url.searchParams.set("tab", "cue");
      } else if (this.activeWorkspace === "editions") {
        url.searchParams.set("tab", "editions");
      } else if (this.selectedUid) {
        if (this.selectedUid.startsWith("event:")) {
          url.searchParams.set("event", this.selectedUid.slice(6));
        } else if (this.selectedUid.startsWith("role:")) {
          url.searchParams.set("role", this.selectedUid.slice(5));
        } else if (this.selectedUid.startsWith("system:")) {
          url.searchParams.set("system", this.selectedUid.slice(7));
        } else if (this.selectedUid.startsWith("ui:")) {
          url.searchParams.set("ui", this.selectedUid.slice(3));
        }
      }

      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== currentUrl) {
        window.history.replaceState(null, "", nextUrl);
      }
    },
    switchWorkspace(mode) {
      if (mode === "cue") {
        this.cueTargetRequest = null;
        this.activeWorkspace = "cue";
      } else if (mode === "editions") {
        this.activeWorkspace = "editions";
      } else {
        this.cueCards = loadCueConfig().cards;
        this.activeWorkspace = "copy";
      }
      this.syncUrlParams();
    },
    onCueCardsChange(cards) {
      const next = Array.isArray(cards) ? cards : loadCueConfig().cards;
      const remaining = new Set(next.map(card => card.id));
      const deleted = new Set(this.cueCards.map(card => card.id).filter(id => !remaining.has(id)));
      this.cueCards = next;
      if (!deleted.size) return;

      const cleaned = unlinkDeletedCards(this.overrides, deleted);
      if (cleaned !== this.overrides) this.commitOverrides(cleaned, { recordUndo: false });
      // Copy undo cannot restore a deleted library card.
      const cleanSnapshot = snapshot =>
        JSON.stringify(unlinkDeletedCards(JSON.parse(snapshot), deleted));
      this.undoStack = this.undoStack.map(cleanSnapshot);
      this.redoStack = this.redoStack.map(cleanSnapshot);
    },
    openCueCardsForSelected() {
      if (
        !this.selectedItem ||
        (this.selectedItem.kind !== "role" &&
          this.selectedItem.kind !== "system")
      ) {
        return;
      }
      this.cueTargetRequest = {
        roleId: this.selectedItem.codeId,
        nonce: Date.now(),
      };
      this.activeWorkspace = "cue";
      this.syncUrlParams();
    },
    openCopyForRole(roleId) {
      if (!roleId) return;
      let targetUid = "";
      if (DEFAULT_ROLE_COPY_MAP[roleId]) {
        this.activeCategory = "roles";
        this.activeTeam = "all";
        targetUid = `role:${roleId}`;
      } else if (DEFAULT_SYSTEM_STEP_MAP[roleId]) {
        this.activeCategory = "ui";
        this.activeUiGroup = "all";
        this.activeTeam = "all";
        targetUid = `system:${roleId}`;
      }
      if (!targetUid) return;
      this.searchQuery = "";
      this.activeEdition = "all";
      this.onlyModified = false;
      this.cueCards = loadCueConfig().cards;
      this.selectedUid = targetUid;
      this.activeWorkspace = "copy";
      this.syncUrlParams();
      this.$nextTick(() => {
        const list = this.$refs.catalogList;
        const el = list && list.querySelector(`[data-uid="${targetUid}"]`);
        if (el && typeof el.scrollIntoView === "function") {
          el.scrollIntoView({ block: "center" });
        }
      });
    },
    onCueToast({ message, type = "success" }) {
      this.showToast(message, type);
    },
    applyDeepLink() {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "cue") {
        this.activeWorkspace = "cue";
        const cardId = params.get("card");
        if (cardId) {
          this.cueTargetRequest = {
            cardId,
            nonce: Date.now(),
          };
        }
      } else if (params.get("tab") === "editions") {
        this.activeWorkspace = "editions";
      }
      const roleId = params.get("role");
      const systemId = params.get("system");
      const uiKey = params.get("ui");
      let targetUid = "";
      const event = events.find(e => e.id === params.get("event") ||
        (e.roles.includes(roleId) && e.views.some(v => v.id === params.get("screen"))) ||
        e.keys.includes(uiKey));
      if (event) {
        this.activeCategory = "events";
        targetUid = "event:" + event.id;
      } else if (roleId && DEFAULT_ROLE_COPY_MAP[roleId]) {
        this.activeCategory = "roles";
        targetUid = `role:${roleId}`;
      } else if (systemId && DEFAULT_SYSTEM_STEP_MAP[systemId]) {
        this.activeCategory = "ui";
        targetUid = `system:${systemId}`;
      } else if (uiKey && DEFAULT_UI_ITEM_MAP[uiKey]) {
        const owner = HELPER_UI_OWNER_MAP[uiKey];
        this.activeCategory = owner?.kind === "role" ? "roles" : "ui";
        targetUid = owner ? `${owner.kind}:${owner.id}` : `ui:${uiKey}`;
      }
      if (targetUid) {
        this.selectedUid = targetUid;
        this.$nextTick(() => {
          const list = this.$refs.catalogList;
          const el = list && list.querySelector(`[data-uid="${targetUid}"]`);
          if (el && typeof el.scrollIntoView === "function") {
            el.scrollIntoView({ block: "center" });
          }
          const screenParam = params.get("screen");
          const view = this.roleModules.find(v =>
            v.id === screenParam ||
            (v.id === "night" && (screenParam === "firstNight" || screenParam === "otherNight")) ||
            v.keys?.includes(uiKey) ||
            v.hints?.includes(uiKey) ||
            v.statusBars?.includes(uiKey)
          );
          if (view) {
            this.selectModule(view.id);
            if (uiKey) this.previewKey = uiKey;
            else if (screenParam === "firstNight" || screenParam === "otherNight") {
              this.previewKey = screenParam + "Reminder";
            }
          }
          const screen = snakeScreens.find(item => item.id === params.get("screen"));
          if (roleId === "snakecharmer" && screen) {
            const phase = params.get("phase");
            this.navigateFlow({ screen, scope: ["firstNight", "otherNight"].includes(phase) ? phase : "common" });
          }
          if (!roleId && !systemId && HELPER_UI_OWNER_MAP[uiKey]?.kind === "role") {
            if (moduleForCopy(DEFAULT_UI_ITEM_MAP[uiKey]) === "flow") {
              this.navigateFlow({ helper: DEFAULT_UI_ITEM_MAP[uiKey] });
              return;
            }

            this.previewKey = uiKey;
            this.$nextTick(() => {
              document.getElementById(`editor-helper-${uiKey}`)?.scrollIntoView({ block: "nearest" });
            });
          }
        });
      } else if (this.allItems.length) {
        this.selectedUid = this.allItems[0].uid;
      }
      this.hasAppliedDeepLink = true;
    },
    showToast(message, type = "success") {
      this.toastMessage = message;
      this.toastType = type;
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.toastMessage = "";
      }, 2800);
    },
  },
};
</script>

<style lang="scss">
@import "@/vars.scss";

$gold: #d8b26e;
$gold-bright: #f3dca8;
$ink: #efe4cc;
$ink-muted: rgba(239, 228, 204, 0.68);
$ink-soft: rgba(239, 228, 204, 0.48);
$bg-base: #0b0a0e;
$bg-surface: #141219;
$bg-elevated: #1b1821;
$border-subtle: rgba($gold, 0.18);
$border-strong: rgba($gold, 0.42);

* {
  box-sizing: border-box;
}

@mixin copy-admin-scrollbar {
  scrollbar-width: thin;
  scrollbar-color: rgba($gold, 0.32) transparent;

  &::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
    margin: 4px 0;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba($gold, 0.28);
    border-radius: 999px;

    &:hover {
      background: rgba($gold-bright, 0.5);
    }
  }

  &::-webkit-scrollbar-corner {
    background: transparent;
  }
}

html,
body {
  margin: 0;
  padding: 0;
  background: $bg-base;
  color: $ink;
  color-scheme: dark;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
    "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  -webkit-font-smoothing: antialiased;
  @include copy-admin-scrollbar;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

.copy-admin-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  overflow-x: clip;
  background-color: $bg-base;
  background-image: radial-gradient(
      90% 45% at 15% 0%,
      rgba($gold, 0.08),
      rgba(11, 10, 14, 0) 60%
    ),
    radial-gradient(
      70% 40% at 85% 0%,
      rgba($townsfolk, 0.08),
      rgba(11, 10, 14, 0) 60%
    );
  transition: background-color 300ms cubic-bezier(0.22, 1, 0.36, 1);

  &.workspace-cue,
  &.workspace-editions {
    height: 100dvh;
    overflow: hidden;
  }

  &.workspace-cue {
    background-color: #efe6d3;
    background-image: linear-gradient(
      to right,
      rgba(232, 220, 200, 0.9) 0%,
      rgba(239, 230, 211, 0) 50%,
      rgba(232, 220, 200, 0.9) 100%
    );

    .topbar {
      background-color: rgba(239, 230, 211, 0.94);
      border-bottom-color: #7a6b8e;
      backdrop-filter: blur(8px);

      .topbar-brand h1 {
        color: #5a4a7a;
        font-family: "楷体", "微软雅黑", serif;
        letter-spacing: 0.06em;
      }

      .brand-seal {
        color: #5a4a7a;
        background-color: rgba(250, 246, 240, 0.85);
        border-color: #7a6b8e;
      }

      .workspace-switcher {
        background-color: rgba(122, 107, 142, 0.12);
        border-color: rgba(122, 107, 142, 0.45);
      }

      .ws-tab {
        color: #6b4423;

        &:hover {
          color: #5a4a7a;
        }
      }

      .topbar-actions .btn.primary {
        background-color: #726386;
        border-color: #5a4a7a;
        color: #efe6d3;

        &:hover {
          background-color: #827396;
          color: #fffaf0;
          box-shadow: 0 4px 12px rgba(90, 74, 122, 0.28);
        }
      }
    }
  }

  &.workspace-editions {
    background-color: #efe9dc;
    background-image: none;

    .topbar {
      background-color: rgba(242, 236, 224, 0.94);
      border-bottom-color: #bba98c;
      backdrop-filter: blur(8px);

      .topbar-brand h1 {
        color: #4e3c0f;
        font-family: "Merriweather", "Noto Serif SC", "Songti SC", Georgia,
          serif;
      }

      .brand-seal {
        color: #4e3c0f;
        background-color: rgba(225, 214, 195, 0.85);
        border-color: #bba98c;
      }

      .workspace-switcher {
        background-color: rgba(225, 214, 195, 0.6);
        border-color: #bba98c;
      }

      .ws-tab {
        color: #5c4b24;

        &:hover {
          color: #4e3c0f;
        }
      }

      .topbar-actions .btn.primary {
        background-color: #795d18;
        border-color: #5e4711;
        color: #fbf7ef;

        &:hover {
          background-color: #5e4711;
          color: #ffffff;
        }
      }
    }
  }
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px 20px;
  padding: 14px 22px;
  background-color: rgba(13, 11, 16, 0.92);
  border-bottom: 1px solid $border-subtle;
  backdrop-filter: blur(12px);
  transition:
    background-color 280ms cubic-bezier(0.22, 1, 0.36, 1),
    border-color 280ms cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 280ms ease;
}

.topbar-brand {
  display: flex;
  align-items: center;
  gap: 14px;

  h1 {
    margin: 0;
    font-size: 19px;
    font-weight: 700;
    letter-spacing: 0.02em;
    color: $gold-bright;
    transition:
      color 260ms cubic-bezier(0.22, 1, 0.36, 1),
      letter-spacing 260ms cubic-bezier(0.22, 1, 0.36, 1);
  }
}

.brand-seal {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
  color: $gold-bright;
  background-color: rgba($gold, 0.14);
  background-image: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.12),
    rgba(0, 0, 0, 0.06)
  );
  border: 1px solid rgba($gold, 0.45);
  transition:
    color 260ms ease,
    background-color 260ms ease,
    border-color 260ms ease;
}

.workspace-switcher {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  background-color: rgba(255, 244, 218, 0.05);
  border: 1px solid rgba($gold, 0.28);
  transition:
    background-color 260ms ease,
    border-color 260ms ease;
}

.ws-tab-indicator {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 0;
  z-index: 0;
  border-radius: 9px;
  border: 1px solid rgba($gold-bright, 0.55);
  background-color: rgba($gold, 0.22);
  background-image: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.14),
    rgba(0, 0, 0, 0.06)
  );
  box-shadow: inset 0 1px 0 rgba(255, 245, 220, 0.14);
  pointer-events: none;
  will-change: transform, width;

  &.ready {
    transition:
      transform 280ms cubic-bezier(0.22, 1, 0.36, 1),
      width 280ms cubic-bezier(0.22, 1, 0.36, 1),
      background-color 260ms ease,
      border-color 260ms ease,
      box-shadow 260ms ease;
  }

  &.cue {
    background-color: #e8dcc5;
    border-color: #7a6b8e;
    box-shadow:
      inset 0 1px 0 rgba(255, 250, 240, 0.7),
      0 1px 4px rgba(90, 74, 122, 0.14);
  }

  &.editions {
    background-color: #e2d4bc;
    border-color: #8f7127;
    box-shadow:
      inset 0 -2px 0 #8f7127,
      0 1px 4px rgba(78, 60, 15, 0.12);
  }
}

.ws-tab {
  position: relative;
  z-index: 1;
  min-height: 34px;
  padding: 6px 14px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: $ink-muted;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  transition:
    color 200ms ease,
    transform 140ms ease;

  &:hover {
    color: #fff;
  }

  &:active {
    transform: scale(0.98);
  }

  &.active {
    color: $gold-bright;
  }

  &.cue.active {
    color: #5a4a7a;
  }

  &.editions.active {
    color: #4e3c0f;
  }
}

.ws-slide-left-enter-active,
.ws-slide-right-enter-active {
  transition:
    opacity 220ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
  will-change: opacity, transform;
}

.ws-slide-left-leave-active,
.ws-slide-right-leave-active {
  transition:
    opacity 130ms cubic-bezier(0.4, 0, 1, 1),
    transform 130ms cubic-bezier(0.4, 0, 1, 1);
  will-change: opacity, transform;
}

.ws-slide-left-enter {
  opacity: 0;
  transform: translate3d(14px, 0, 0);
}

.ws-slide-left-leave-to {
  opacity: 0;
  transform: translate3d(-10px, 0, 0);
}

.ws-slide-right-enter {
  opacity: 0;
  transform: translate3d(-14px, 0, 0);
}

.ws-slide-right-leave-to {
  opacity: 0;
  transform: translate3d(10px, 0, 0);
}

@media (prefers-reduced-motion: reduce) {
  .copy-admin-shell,
  .topbar,
  .topbar-brand h1,
  .brand-seal,
  .workspace-switcher,
  .ws-tab-indicator.ready,
  .ws-tab,
  .ws-slide-left-enter-active,
  .ws-slide-right-enter-active,
  .ws-slide-left-leave-active,
  .ws-slide-right-leave-active {
    transition-duration: 0.01ms !important;
  }
}

.topbar-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.sync-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border-radius: 999px;
  font-size: 12px;
  color: $ink-muted;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.09);

  &.active {
    color: $gold-bright;
    background: rgba($gold, 0.13);
    border-color: rgba($gold, 0.38);
  }
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 36px;
  padding: 0 13px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
  transition:
    background 140ms ease,
    border-color 140ms ease,
    color 140ms ease,
    transform 120ms ease;

  &:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  &.compact {
    height: 32px;
    padding: 0 11px;
    font-size: 12px;
  }

  &.primary {
    color: #1a1309;
    background-color: $gold;
    background-image: linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.24),
      rgba(0, 0, 0, 0.08)
    );
    border-color: rgba($gold-bright, 0.8);
    transition:
      background-color 260ms ease,
      border-color 260ms ease,
      color 260ms ease,
      box-shadow 260ms ease,
      filter 160ms ease,
      transform 120ms ease;

    &:hover:not(:disabled) {
      filter: brightness(1.06);
    }
  }

  &.secondary {
    color: $ink;
    background: rgba(255, 245, 224, 0.06);
    border-color: $border-subtle;

    &:hover:not(:disabled) {
      background: rgba(255, 245, 224, 0.12);
      border-color: $border-strong;
    }
  }

  &.danger-ghost {
    color: #f3a19c;
    background: rgba($demon, 0.12);
    border-color: rgba($demon, 0.34);

    &:hover:not(:disabled) {
      background: rgba($demon, 0.22);
      border-color: rgba($demon, 0.6);
    }
  }

  &.save-highlight {
    color: #0e1a12;
    background: linear-gradient(180deg, #8ee8b5, #49b87a);
    border-color: rgba(#9ff0c2, 0.85);
    box-shadow: 0 0 18px rgba(#49b87a, 0.28);

    &:hover:not(:disabled) {
      filter: brightness(1.06);
    }
  }
}

.copy-workspace {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.copy-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  padding: 10px 22px;
  background: rgba(16, 14, 21, 0.72);
  border-bottom: 1px solid $border-subtle;
}

.copy-toolbar-meta,
.copy-toolbar-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.workbench {
  flex: 1;
  display: grid;
  grid-template-columns: 336px minmax(0, 1fr);
  min-height: calc(100vh - 126px);
}

.catalog-rail {
  display: flex;
  flex-direction: column;
  background: rgba(16, 14, 21, 0.86);
  border-right: 1px solid $border-subtle;
  min-height: 0;
  max-height: calc(100vh - 73px);
  position: sticky;
  top: 73px;
}

.rail-controls {
  padding: 14px 14px 12px;
  border-bottom: 1px solid $border-subtle;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.search-field {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  height: 36px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.38);
  border: 1px solid $border-subtle;
  color: $ink-soft;

  &:focus-within {
    border-color: $border-strong;
    color: $gold-bright;
  }

  input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    outline: none;
    color: $ink;
    font-size: 13px;

    &::placeholder {
      color: $ink-soft;
    }
  }
}

.clear-search {
  background: transparent;
  border: none;
  color: $ink-muted;
  cursor: pointer;
  padding: 2px 4px;

  &:hover {
    color: $ink;
  }
}

.category-tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
  padding: 3px;
  border-radius: 9px;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.cat-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 1px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: $ink-muted;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  .cat-count {
    font-style: normal;
    font-size: 10px;
    color: $ink-soft;
  }

  &.active {
    background: rgba($gold, 0.18);
    color: $gold-bright;

    .cat-count {
      color: $gold-bright;
    }
  }
}

.filter-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-select-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}

.filter-select-wrap {
  position: relative;
  display: flex;
  min-width: 0;

  &::after {
    content: "";
    position: absolute;
    right: 10px;
    top: 50%;
    width: 6px;
    height: 6px;
    border-right: 1.5px solid rgba($gold-bright, 0.72);
    border-bottom: 1.5px solid rgba($gold-bright, 0.72);
    transform: translateY(-65%) rotate(45deg);
    pointer-events: none;
    transition: border-color 120ms ease;
  }

  &:hover::after,
  &:focus-within::after {
    border-color: $gold-bright;
  }
}

.filter-select {
  width: 100%;
  min-width: 0;
  height: 32px;
  padding: 0 26px 0 10px;
  border-radius: 8px;
  border: 1px solid $border-subtle;
  background: rgba(0, 0, 0, 0.38);
  color: $ink;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  color-scheme: dark;
  transition:
    border-color 120ms ease,
    background 120ms ease;

  &:hover {
    border-color: rgba($gold, 0.38);
    background: rgba(255, 245, 224, 0.05);
  }

  &:focus {
    outline: none;
    border-color: $border-strong;
    background: rgba($gold, 0.1);
    color: $gold-bright;
  }

  option {
    background: $bg-elevated;
    color: $ink;
  }
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
  color: $ink-muted;
  font-size: 11px;
  cursor: pointer;

  &:hover {
    border-color: rgba($gold, 0.35);
    color: $ink;
  }

  &.active {
    background: rgba($gold, 0.18);
    border-color: rgba($gold, 0.55);
    color: $gold-bright;
  }

  &.modified-toggle {
    align-self: flex-start;
  }
}

.catalog-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  @include copy-admin-scrollbar;
}

.empty-catalog {
  padding: 36px 16px;
  text-align: center;
  color: $ink-muted;

  p {
    margin: 0 0 12px;
    font-size: 13px;
  }
}

.catalog-group {
  display: flex;
  flex-direction: column;
  gap: 3px;

  & + & {
    margin-top: 6px;
  }
}

.catalog-group-header {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 7px;
  border: 1px solid rgba($gold, 0.16);
  background: rgba($gold, 0.06);
  color: $gold-bright;
  font-size: 12px;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
  transition: background 120ms ease;

  &:hover {
    background: rgba($gold, 0.12);
  }

  .group-caret {
    font-size: 11px;
    color: $gold;
    width: 10px;
    text-align: center;
  }

  strong {
    flex: 1;
    min-width: 0;
  }

  .group-count {
    font-size: 11px;
    font-weight: 600;
    color: $ink-soft;
    padding: 0 5px;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.28);
  }
}

.catalog-group-items {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.catalog-item {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 9px 10px;
  text-align: left;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: $ink;
  cursor: pointer;
  transition:
    background 120ms ease,
    border-color 120ms ease;

  &:hover {
    background: rgba(255, 245, 224, 0.045);
  }

  &.active {
    background: rgba($gold, 0.14);
    border-color: rgba($gold, 0.45);
  }
}

.catalog-item.search-hit {
  flex-shrink: 0;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
  span { max-width: 100%; }
  strong { color: $gold; }
  mark {
    color: #ffe2a0;
    background: rgba($gold, 0.22);
  }
}

.editor-stage textarea::selection,
.editor-stage input::selection {
  color: #ffe2a0;
  background: #704c21;
}

.item-icon {
  width: 16px;
  height: 18px;
  margin-top: 2px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: rgba($gold, 0.85);
  transition: color 120ms ease;

  .catalog-item:hover &,
  .catalog-item.active & {
    color: $gold;
  }
}

.item-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  margin-top: 6px;
  flex-shrink: 0;
  background: $gold;

  &.team-townsfolk {
    background: lighten($townsfolk, 16%);
  }
  &.team-outsider {
    background: $outsider;
  }
  &.team-minion {
    background: $minion;
  }
  &.team-demon {
    background: lighten($demon, 10%);
  }
  &.team-traveler {
    background: lighten($traveler, 14%);
  }
  &.team-ui {
    background: $gold;
  }
}

.item-meta {
  flex: 1;
  min-width: 0;
}

.item-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;

  strong {
    font-size: 13.5px;
    font-weight: 600;
    color: $ink;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.modified-pill {
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  color: #1c1408;
  background: $gold;

  &.cleared {
    color: #ffd7d7;
    background: rgba(168, 48, 48, 0.65);
    border: 1px solid rgba(255, 130, 130, 0.45);
  }
}

.item-sub-row {
  margin-top: 3px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  color: $ink-soft;
}

.item-badges {
  display: inline-flex;
  gap: 4px;
  flex-shrink: 0;
}

.mini-badge {
  font-style: normal;
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.06);
  color: $ink-muted;
}

.editor-stage {
  padding: 22px 24px 36px;
  min-width: 0;
}

.empty-stage {
  min-height: 60vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: $ink-muted;
  gap: 10px;

  svg {
    font-size: 36px;
    color: $gold;
  }
}

.stage-grid {
  max-width: 1160px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(300px, 0.85fr);
  gap: 22px;
  align-items: start;
}

.editor-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.editor-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;

  h2 {
    margin: 8px 0 0;
    font-size: 24px;
    line-height: 1.2;
    color: $gold-bright;
  }
}

.editor-head-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  flex-shrink: 0;
}

.btn.cue-link {
  background: rgba(122, 107, 142, 0.24);
  border-color: rgba(190, 168, 224, 0.45);
  color: #efe2ff;

  &:hover:not(:disabled) {
    background: rgba(122, 107, 142, 0.38);
    border-color: rgba(215, 195, 245, 0.72);
  }
}

.english-name {
  margin: 4px 0 0;
  font-size: 13px;
  color: $ink-soft;
}

.head-badges {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}

.kind-pill,
.key-pill,
.status-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
}

.kind-pill {
  background: rgba($gold, 0.14);
  color: $gold-bright;
  border: 1px solid rgba($gold, 0.34);

  &.team-townsfolk {
    background: rgba($townsfolk, 0.2);
    border-color: rgba($townsfolk, 0.45);
    color: #9ec0ff;
  }
  &.team-outsider {
    background: rgba($outsider, 0.16);
    border-color: rgba($outsider, 0.45);
    color: #9de8ff;
  }
  &.team-minion {
    background: rgba($minion, 0.2);
    border-color: rgba($minion, 0.48);
    color: #ffbd87;
  }
  &.team-demon {
    background: rgba($demon, 0.24);
    border-color: rgba($demon, 0.54);
    color: #ff9c9b;
  }
  &.team-traveler {
    background: rgba($traveler, 0.2);
    border-color: rgba($traveler, 0.45);
    color: #e6a3ff;
  }
}

.key-pill {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: $ink-muted;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.09);
}

.status-pill {
  &.custom {
    color: #1a1207;
    background: $gold;
  }
  &.default {
    color: $ink-soft;
    background: rgba(255, 255, 255, 0.04);
  }
}

.context-card {
  padding: 14px 16px;
  border-radius: 12px;
  background: $bg-surface;
  border: 1px solid $border-subtle;

  p {
    margin: 6px 0 0;
    font-size: 13.5px;
    line-height: 1.65;
    color: $ink;
  }
}

.context-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: $gold;
}

.order-summary {
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: $ink-muted;

  span {
    padding: 3px 9px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.07);
  }
}

.stage-grid.ability-only {
  grid-template-columns: minmax(0, 1fr);
}

.role-reference {
  position: sticky;
  top: var(--topbar-height, 73px);
  z-index: 5;
  display: grid;
  gap: 10px;
  padding: 8px 0;
  background: $bg-base;
}

.ability-card {
  min-width: 0;
  background: $bg-surface;

  summary {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    padding: 12px 15px;
    cursor: pointer;
    list-style: none;

    &::-webkit-details-marker {
      display: none;
    }
  }

  .ability-action {
    flex-shrink: 0;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.6;
  }

  &[open] summary {
    justify-content: flex-end;
  }

  .ability-action::after {
    content: "编辑";
    color: $gold;
  }

  .ability-text {
    display: block;
    font-size: 14px;
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  &[open] .ability-action::after {
    content: "收起";
  }

  &[open] .ability-text {
    display: none;
  }

  .field-card {
    max-height: 42vh;
    overflow-y: auto;
    @include copy-admin-scrollbar;
  }
}

.role-modules {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  column-gap: clamp(16px, 3vw, 36px);
  border-bottom: 1px solid $border-subtle;

  button {
    padding: 10px 4px;
    margin-bottom: -1px;
    background: transparent;
    border: 0;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    color: $ink;
    font-weight: 600;
    cursor: pointer;

    &:hover,
    &[aria-pressed="true"] {
      color: $gold-bright;
    }

    &[aria-pressed="true"] {
      border-bottom-color: $gold;
    }
  }
}

.stage-grid.snake-stage {
  grid-template-columns: minmax(0, 1fr);
  max-width: 1060px;
  container-type: inline-size;

  .role-modules.parallel button {
    flex: 0 1 auto;
    padding: 7px 16px;
    &[aria-pressed="true"] { background: #382e20; border-radius: 6px; }
    &::before, &::after { display: none; }
  }
  .parallel { justify-content: center; }
  .flow-menu {
    position: relative;
    z-index: 8;
    summary {
      list-style: none;
      cursor: pointer;
      color: #dbcbb8;
      font: bold 22px/34px Georgia, serif;
      text-align: center;
      width: 36px;
      border-radius: 7px;
    }
    summary:hover, &[open] summary, button:enabled:hover { background: #332b23; color: $gold-bright; }
    div {
      position: absolute;
      right: 0;
      top: 110%;
      width: max-content;
      display: grid;
      padding: 5px;
      background: #201d23;
      border: 1px solid $border-subtle;
      border-radius: 9px;
      box-shadow: 0 12px 32px #0009;
    }
    button {
      cursor: pointer;
      background: transparent;
      color: #e9dfd0;
      border: none;
      padding: 10px 14px;
      border-radius: 5px;
      &:disabled { opacity: .5; cursor: default; }
    }
  }
  .editor-panel {
    min-width: 0;
    gap: 8px;
  }

  .editor-head {
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .editor-head-actions select { width: auto; color: $gold-bright; }
  .snake-heading:not(:has(img)) { display: flex; flex-wrap: wrap; align-items: center; }
  .snake-heading:not(:has(img)) .head-badges { order: 2; }
  .snake-heading {
    display: grid;
    grid-template-columns: 74px auto auto;
    align-items: center;
    column-gap: 8px;

    img {
      width: 80px;
      grid-area: 1 / 1 / 3 / 2;
      filter: drop-shadow(0 1px 6px rgba($townsfolk, 0.4));
    }

    h2 {
      grid-area: 1 / 2;
      align-self: end;
      margin: 0;
      font: bold 28px "楷体", "Kaiti SC", serif;
    }

    .head-badges {
      grid-area: 1 / 3;
      align-self: end;
      padding-bottom: 5px;
    }

    .status-pill {
      background: transparent;
      color: #b5a798;
      font-weight: 400;
      padding: 0;
    }

    .english-name {
      grid-area: 2 / 2 / 3 / 4;
      align-self: start;
      font: italic 15px Georgia, serif;
    }
  }

  .role-reference {
    position: static;
    gap: 12px;
    padding: 0 0 8px;
  }

  .ability-card {
    background: transparent;

    summary {
      align-items: center;
      padding: 4px 0;
      gap: 12px;
    }


    .ability-text {
      flex: 1;
      color: #ded4c4;
    }

    .ability-action {
      font-size: 12px;
    }
  }

  .role-modules {
    gap: 8px 0;
    align-items: center;
    border: 0;
    padding: 8px 0;
    button {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      flex: 1 0 auto;
      padding: 5px 0;
      margin: 0;
      border: none;
      font-size: 15px;
      color: #c4b9af;
      font-weight: 500;
      &::before, &::after {
        content: "";
        height: 1px;
        background: #423932;
        flex: 1;
      }
      &:first-child::before, &:last-child::after { background: transparent; }
      &:hover, &[aria-pressed="true"] { color: $gold-bright; }
      &[aria-pressed="true"] .step-number {
        color: #241910;
        background: $gold;
        border-color: $gold;
        box-shadow: 0 0 0 3px $bg-base, 0 0 0 4px rgba($gold, .35);
      }
    }
    .step-number {
      width: 25px;
      height: 25px;
      font: 16px/23px Georgia, serif;
      border-radius: 50%;
      border: 1px solid #716153;
    }
  }
  @container (max-width: 540px) {
    .role-modules button {
      font-size: 13px;
      flex-direction: column;
      gap: 5px;
      &::before, &::after { display: none; }
    }
    .editor-head-actions { margin-left: auto; }
    .snake-heading {
      grid-template-columns: 50px auto auto;
      column-gap: 5px;
      img { width: 54px; }
      h2 { font-size: 24px; }
      .english-name { font-size: 13px; }
    }
  }
  @container (max-width: 292px) {
    .snake-heading .head-badges { display: none; }
  }

}

.field-card {
  padding: 16px;
  border-radius: 12px;
  background: $bg-surface;
  border: 1px solid $border-subtle;
  display: flex;
  flex-direction: column;
  gap: 10px;

  &.previewing {
    outline: 1px solid $gold;
    outline-offset: 2px;
  }

  &.modified {
    border-color: rgba($gold, 0.52);
    box-shadow: inset 0 0 0 1px rgba($gold, 0.14);
  }

  &.cleared {
    border-color: rgba(214, 92, 92, 0.55);
    box-shadow: inset 0 0 0 1px rgba(214, 92, 92, 0.16);
  }

  textarea,
  input[type="text"] {
    width: 100%;
    border-radius: 9px;
    border: 1px solid rgba($gold, 0.25);
    background: rgba(8, 7, 11, 0.78);
    color: $ink;
    padding: 11px 12px;
    font-size: 14px;
    line-height: 1.65;
    font-family: inherit;
    resize: vertical;
    outline: none;

    &:focus {
      border-color: $gold;
      box-shadow: 0 0 0 3px rgba($gold, 0.14);
    }
  }
}

.field-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;

  label {
    display: block;
    font-size: 14px;
    font-weight: 700;
    color: $gold-bright;
  }

  small {
    display: block;
    margin-top: 2px;
    font-size: 12px;
    color: $ink-soft;
  }
}

.field-head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.char-count {
  font-size: 11px;
  color: $ink-soft;
}

.link-btn {
  background: transparent;
  border: none;
  padding: 0;
  font-size: 12px;
  font-weight: 600;
  color: $gold;
  cursor: pointer;

  &:hover {
    color: $gold-bright;
    text-decoration: underline;
  }

  &.danger {
    color: #e28b8b;

    &:hover {
      color: #ffb1b1;
    }
  }
}

.merged-helper-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 6px;
  border-top: 1px dashed rgba($gold, 0.22);
}

.merged-helper-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;

  h3 {
    margin: 0;
    font-size: 13.5px;
    font-weight: 700;
    color: $gold-bright;
  }

  small {
    font-size: 11.5px;
    color: $ink-soft;
  }
}

.default-compare {
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px dashed rgba($gold, 0.2);

  span {
    font-size: 11px;
    font-weight: 700;
    color: $ink-soft;
  }

  p {
    margin: 4px 0 0;
    font-size: 12.5px;
    line-height: 1.55;
    color: $ink-muted;
  }
}

/* LIVE PREVIEW COLUMN */
.preview-column {
  position: sticky;
  top: calc(var(--topbar-height, 73px) + 22px);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;

  small {
    display: block;
    margin-top: 2px;
    font-size: 11.5px;
    color: $ink-soft;
  }
}

.preview-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 700;
  color: $gold-bright;
}

.phase-switch {
  display: inline-flex;
  padding: 3px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid $border-subtle;

  button {
    border: none;
    background: transparent;
    color: $ink-muted;
    padding: 4px 9px;
    border-radius: 6px;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;

    &.active {
      background: rgba($gold, 0.22);
      color: $gold-bright;
    }
  }
}

.mock-ledger {
  border-radius: 14px;
  border: 2px solid rgba(0, 0, 0, 0.92);
  overflow: hidden;
  background: radial-gradient(
      115% 55% at 50% 0%,
      rgba($gold, 0.14),
      rgba(14, 11, 14, 0) 64%
    ),
    rgba(14, 11, 14, 0.94);
  box-shadow:
    inset 0 0 0 1px rgba($gold, 0.3),
    inset 0 1px 0 rgba($gold-bright, 0.22),
    0 18px 42px rgba(0, 0, 0, 0.65);

  &.phase-firstNight {
    background: radial-gradient(
        115% 55% at 50% 0%,
        rgba($townsfolk, 0.22),
        rgba(14, 11, 14, 0) 62%
      ),
      rgba(14, 11, 14, 0.94);
  }
  &.phase-otherNight {
    background: radial-gradient(
        115% 55% at 50% 0%,
        rgba($demon, 0.22),
        rgba(14, 11, 14, 0) 62%
      ),
      rgba(14, 11, 14, 0.94);
  }
  &.phase-day {
    background: radial-gradient(
        115% 55% at 50% 0%,
        rgba(#d99b43, 0.18),
        rgba(14, 11, 14, 0) 62%
      ),
      rgba(14, 11, 14, 0.94);
  }
}

.mock-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid rgba($gold, 0.22);
  background: linear-gradient(180deg, rgba($gold, 0.1), rgba(0, 0, 0, 0.18));
}

.mock-brand {
  display: flex;
  align-items: center;
  gap: 10px;

  small {
    display: block;
    font-size: 11px;
    color: $ink-muted;
  }

  strong {
    display: block;
    font-size: 14px;
    color: $gold-bright;
  }
}

.mock-emblem {
  width: 30px;
  height: 30px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: $gold-bright;
  background: rgba($gold, 0.14);
  border: 1px solid rgba($gold, 0.36);

  &.small {
    width: 26px;
    height: 26px;
    font-size: 12px;
  }
}

.mock-badge {
  font-size: 10px;
  padding: 2px 7px;
  border-radius: 999px;
  color: $gold-bright;
  background: rgba($gold, 0.14);
  border: 1px solid rgba($gold, 0.3);
}

.mock-body {
  padding: 16px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mock-hero {
  display: flex;
  align-items: center;
  gap: 12px;

  h3 {
    margin: 4px 0 0;
    font-size: 18px;
    color: $ink;
  }
}

.mock-medallion {
  width: 46px;
  height: 46px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  color: $gold-bright;
  background: rgba($gold, 0.14);
  border: 1px solid rgba($gold, 0.4);

  &.team-townsfolk {
    background: rgba($townsfolk, 0.24);
    border-color: rgba($townsfolk, 0.55);
  }
  &.team-outsider {
    background: rgba($outsider, 0.2);
    border-color: rgba($outsider, 0.5);
  }
  &.team-minion {
    background: rgba($minion, 0.22);
    border-color: rgba($minion, 0.55);
  }
  &.team-demon {
    background: rgba($demon, 0.26);
    border-color: rgba($demon, 0.6);
  }
}

.mock-team-pill {
  display: inline-block;
  font-size: 10.5px;
  font-weight: 700;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba($gold, 0.16);
  color: $gold-bright;
}

.mock-parchment {
  padding: 12px 13px;
  border-radius: 10px;
  background: linear-gradient(
    180deg,
    rgba(243, 220, 168, 0.11),
    rgba(243, 220, 168, 0.04)
  );
  border: 1px solid rgba($gold, 0.28);

  &.preview-hint {
    background: rgba($gold, 0.08);
    border-left: 3px solid $gold;
  }

  &.preview-instant {
    text-align: center;
    border-color: rgba($gold, 0.5);
    background: rgba(8, 7, 11, 0.65);

    .mock-guide-label {
      font-size: 13px;
    }
  }
}

.mock-parchment {
  p {
    overflow-wrap: anywhere;
    margin: 0;
    font-size: 13.5px;
    line-height: 1.65;
    color: $ink;
    white-space: pre-wrap;
  }

  .mock-guide-label + p,
  p + p {
    margin-top: 6px;
  }
}

.mock-guide-label {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: $gold;
}

.mock-alert {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.55;

  &.warning {
    background: rgba(#e3a038, 0.16);
    border: 1px solid rgba(#e3a038, 0.45);
    color: #f9d89c;
  }

  &.danger {
    background: rgba($demon, 0.2);
    border: 1px solid rgba($demon, 0.55);
    color: #ffb8b5;
  }

  strong {
    display: block;
    margin-bottom: 3px;
  }

  p {
    margin: 0;
  }
}

.mock-complete {
  text-align: center;
  padding: 14px 8px;

  h3 {
    margin: 10px 0 6px;
    font-size: 16px;
    color: $gold-bright;
  }

  p {
    margin: 0;
    font-size: 13px;
    line-height: 1.55;
    color: $ink-muted;
  }
}

.mock-sun {
  width: 42px;
  height: 42px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  color: $gold-bright;
  background: rgba($gold, 0.16);
  border: 1px solid rgba($gold, 0.36);
}

.mock-collapsed-pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid rgba($gold, 0.35);
  background: rgba(255, 240, 212, 0.06);

  small {
    display: block;
    font-size: 10.5px;
    color: $ink-muted;
  }

  strong {
    display: block;
    font-size: 12.5px;
    color: $gold-bright;
  }
}

/* MODAL */
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(4, 3, 7, 0.76);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.modal-card {
  width: min(620px, 100%);
  border-radius: 14px;
  background: $bg-elevated;
  border: 1px solid rgba($gold, 0.4);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.72);
  overflow: hidden;
}

.modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-bottom: 1px solid $border-subtle;

  h3 {
    margin: 0;
    font-size: 16px;
    color: $gold-bright;
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    color: $ink-muted;
  }
}

.icon-close {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid $border-subtle;
  background: transparent;
  color: $ink-muted;
  cursor: pointer;

  &:hover {
    color: $ink;
    border-color: $border-strong;
  }
}

.modal-body {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.file-upload-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.file-hint {
  font-size: 12px;
  color: $ink-soft;
}

.json-textarea {
  width: 100%;
  border-radius: 10px;
  border: 1px solid rgba($gold, 0.28);
  background: rgba(8, 7, 11, 0.85);
  color: $ink;
  padding: 12px;
  font-size: 12.5px;
  line-height: 1.55;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  outline: none;

  &:focus {
    border-color: $gold;
  }
}

.modal-error {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 9px 11px;
  border-radius: 8px;
  background: rgba($demon, 0.2);
  border: 1px solid rgba($demon, 0.5);
  color: #ffb4b0;
  font-size: 12.5px;
}

.modal-foot {
  padding: 12px 18px 16px;
  border-top: 1px solid $border-subtle;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

/* TOAST */
.toast {
  position: fixed;
  right: 22px;
  bottom: 22px;
  z-index: 100;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 15px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  color: #191208;
  background: linear-gradient(180deg, $gold-bright, $gold);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);

  &.error {
    color: #fff;
    background: #b52b27;
  }
}

.toast-fade-enter-active,
.toast-fade-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.toast-fade-enter,
.toast-fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

.var-chips-bar {
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px dashed rgba(212, 169, 92, 0.28);
  background: rgba(212, 169, 92, 0.05);
}

.var-chips-label {
  display: block;
  margin-bottom: 6px;
  font-size: 11px;
  color: rgba(243, 226, 193, 0.72);
  letter-spacing: 0.02em;
}

.var-chips-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.var-chip-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid rgba(212, 169, 92, 0.32);
  background: rgba(26, 20, 14, 0.85);
  color: #f3e2c1;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease;

  code {
    color: #f2cf88;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
  }

  span {
    color: rgba(235, 224, 206, 0.82);
    font-size: 11px;
  }

  &:hover {
    border-color: rgba(242, 207, 136, 0.72);
    background: rgba(212, 169, 92, 0.16);
  }
}

.preview-sample-tag {
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 4px;
  font-style: normal;
  font-size: 10px;
  color: #f2cf88;
  background: rgba(212, 169, 92, 0.16);
  border: 1px solid rgba(212, 169, 92, 0.3);
}

@media (max-width: 1120px) {
  .stage-grid {
    grid-template-columns: 1fr;
  }

  .preview-column {
    position: static;
  }
}

@media (max-width: 820px) {
  .workbench {
    grid-template-columns: 1fr;
  }

  .catalog-rail {
    position: static;
    max-height: 44vh;
    border-right: none;
    border-bottom: 1px solid $border-subtle;
  }
}
</style>
