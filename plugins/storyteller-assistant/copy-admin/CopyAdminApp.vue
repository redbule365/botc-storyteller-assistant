<template>
  <div
    class="copy-admin-shell"
    :class="{ 'workspace-cue': activeWorkspace === 'cue' }"
  >
    <header class="topbar">
      <div class="topbar-brand">
        <span class="brand-seal" aria-hidden="true">
          <font-awesome-icon icon="book-open" />
        </span>
        <div>
          <div class="brand-row">
            <h1>说书文案配置后台</h1>
            <span class="edition-tag">
              暗流涌动 · 梦殒春宵 · 无上愉悦 · 窃窃私语 · 线下说书助手
            </span>
          </div>
          <p class="brand-sub">
            修改即刻自动写入浏览器本地存储，并实时同步到已打开的魔典页面。
          </p>
        </div>
      </div>

      <div class="workspace-switcher" role="tablist" aria-label="后台模块切换">
        <button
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
      </div>

      <div class="topbar-actions">
        <a class="btn primary" href="./">
          <font-awesome-icon icon="arrow-left" />
          <span>返回魔典</span>
        </a>
      </div>
    </header>

    <CueCardsAdmin
      v-if="activeWorkspace === 'cue'"
      :target-role-request="cueTargetRequest"
      @toast="onCueToast"
      @cards-change="onCueCardsChange"
      @open-copy="openCopyForRole"
    />

    <div v-else class="copy-workspace">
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
                placeholder="搜索角色名、英文名、Key 或文案内容…"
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
                v-if="activeCategory === 'all' || activeCategory === 'roles'"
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

                <label class="filter-select-wrap">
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
            <div v-if="!filteredItems.length" class="empty-catalog">
              <p>没有匹配的文案条目</p>
              <button class="btn secondary compact" @click="resetFilters">
                清空筛选条件
              </button>
            </div>

            <button
              v-for="item in filteredItems"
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
                class="item-dot"
                :class="item.team ? `team-${item.team}` : 'team-ui'"
              ></span>
              <div class="item-meta">
                <div class="item-title-row">
                  <strong>{{ item.title }}</strong>
                  <span v-if="isItemModified(item)" class="modified-pill">
                    已改
                  </span>
                </div>
                <div class="item-sub-row">
                  <span>{{ item.subtitle }}</span>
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
        </aside>

        <!-- MAIN EDITOR & LIVE PREVIEW -->
        <main class="editor-stage">
          <div v-if="!selectedItem" class="empty-stage">
            <font-awesome-icon icon="book-open" />
            <h2>选择左侧条目开始编辑文案</h2>
            <p>支持编辑全部角色夜间唤醒指引、系统夜晚步骤与面板提示语。</p>
          </div>

          <div v-else class="stage-grid">
            <!-- EDITOR COLUMN -->
            <section class="editor-panel">
              <div class="editor-head">
                <div>
                  <div class="head-badges">
                    <span
                      class="kind-pill"
                      :class="
                        selectedItem.team
                          ? `team-${selectedItem.team}`
                          : 'team-ui'
                      "
                    >
                      {{ selectedItem.categoryLabel }}
                    </span>
                    <span class="key-pill">{{ selectedItem.codeId }}</span>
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
                  <button
                    v-if="
                      selectedItem.kind === 'role' ||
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
                  <button
                    class="btn secondary compact"
                    :disabled="!isItemModified(selectedItem)"
                    @click="resetSelectedItem"
                  >
                    <font-awesome-icon icon="undo" />
                    <span>恢复本条默认</span>
                  </button>
                </div>
              </div>

              <div v-if="selectedItem.kind !== 'role'" class="context-card">
                <span class="context-label">展示场景说明</span>
                <p>{{ selectedItem.contextText }}</p>
              </div>

              <!-- ROLE FIELDS -->
              <template v-if="selectedItem.kind === 'role'">
                <div
                  class="field-card"
                  :class="{
                    modified: isRoleFieldModified(
                      selectedItem.raw.id,
                      'ability',
                    ),
                  }"
                >
                  <div class="field-head">
                    <div>
                      <label for="editor-role-ability">角色能力描述</label>
                      <small>
                        同步显示在圆桌角色牌、悬停提示、角色表与盲抽袋
                        <template v-if="selectedItem.raw.hasFirstNight">
                          · 首夜 #{{ selectedItem.raw.firstNight }}
                        </template>
                        <template v-if="selectedItem.raw.hasOtherNight">
                          · 他夜 #{{ selectedItem.raw.otherNight }}
                        </template>
                      </small>
                    </div>
                    <div class="field-head-actions">
                      <span class="char-count">
                        {{ roleDraft.ability.length }} 字
                      </span>
                      <button
                        v-if="
                          isRoleFieldModified(selectedItem.raw.id, 'ability')
                        "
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
                    @input="
                      updateRoleField(
                        selectedItem.raw.id,
                        'ability',
                        $event.target.value,
                      )
                    "
                    placeholder="输入角色能力描述…"
                  ></textarea>
                  <div class="default-compare">
                    <span>默认描述</span>
                    <p>{{ selectedItem.raw.defaultAbility }}</p>
                  </div>
                </div>
                <div
                  v-if="selectedItem.raw.hasFirstNight"
                  class="field-card"
                  :class="{
                    modified: isRoleFieldModified(
                      selectedItem.raw.id,
                      'firstNightReminder',
                    ),
                  }"
                >
                  <div class="field-head">
                    <div>
                      <label for="editor-fn-reminder">首夜唤醒指引</label>
                      <small>首夜轮到该角色行动时显示在手札羊皮纸区域</small>
                    </div>
                    <div class="field-head-actions">
                      <span class="char-count">
                        {{ roleDraft.firstNightReminder.length }} 字
                      </span>
                      <button
                        v-if="
                          isRoleFieldModified(
                            selectedItem.raw.id,
                            'firstNightReminder',
                          )
                        "
                        class="link-btn"
                        @click="
                          resetRoleField(
                            selectedItem.raw.id,
                            'firstNightReminder',
                          )
                        "
                      >
                        恢复默认
                      </button>
                    </div>
                  </div>
                  <textarea
                    id="editor-fn-reminder"
                    rows="4"
                    :value="roleDraft.firstNightReminder"
                    @input="
                      updateRoleField(
                        selectedItem.raw.id,
                        'firstNightReminder',
                        $event.target.value,
                      )
                    "
                    placeholder="输入首夜唤醒指引文案…"
                  ></textarea>
                  <div class="default-compare">
                    <span>默认文案</span>
                    <p>{{ selectedItem.raw.defaultFirstNightReminder }}</p>
                  </div>
                </div>

                <div
                  v-if="selectedItem.raw.hasOtherNight"
                  class="field-card"
                  :class="{
                    modified: isRoleFieldModified(
                      selectedItem.raw.id,
                      'otherNightReminder',
                    ),
                  }"
                >
                  <div class="field-head">
                    <div>
                      <label for="editor-on-reminder">其他夜晚唤醒指引</label>
                      <small>第二夜及以后轮到该角色行动时显示的提示文案</small>
                    </div>
                    <div class="field-head-actions">
                      <span class="char-count">
                        {{ roleDraft.otherNightReminder.length }} 字
                      </span>
                      <button
                        v-if="
                          isRoleFieldModified(
                            selectedItem.raw.id,
                            'otherNightReminder',
                          )
                        "
                        class="link-btn"
                        @click="
                          resetRoleField(
                            selectedItem.raw.id,
                            'otherNightReminder',
                          )
                        "
                      >
                        恢复默认
                      </button>
                    </div>
                  </div>
                  <textarea
                    id="editor-on-reminder"
                    rows="4"
                    :value="roleDraft.otherNightReminder"
                    @input="
                      updateRoleField(
                        selectedItem.raw.id,
                        'otherNightReminder',
                        $event.target.value,
                      )
                    "
                    placeholder="输入其他夜晚唤醒指引文案…"
                  ></textarea>
                  <div class="default-compare">
                    <span>默认文案</span>
                    <p>{{ selectedItem.raw.defaultOtherNightReminder }}</p>
                  </div>
                </div>
              </template>

              <!-- SYSTEM STEP FIELDS -->
              <template v-else-if="selectedItem.kind === 'system'">
                <div
                  class="field-card"
                  :class="{
                    modified: isSystemFieldModified(
                      selectedItem.raw.id,
                      'roleName',
                    ),
                  }"
                >
                  <div class="field-head">
                    <div>
                      <label for="editor-system-name">步骤标题</label>
                      <small>显示在手札顶部大标题位置</small>
                    </div>
                    <div class="field-head-actions">
                      <button
                        v-if="
                          isSystemFieldModified(selectedItem.raw.id, 'roleName')
                        "
                        class="link-btn"
                        @click="
                          resetSystemField(selectedItem.raw.id, 'roleName')
                        "
                      >
                        恢复默认
                      </button>
                    </div>
                  </div>
                  <input
                    id="editor-system-name"
                    type="text"
                    :value="systemDraft.roleName"
                    @input="
                      updateSystemField(
                        selectedItem.raw.id,
                        'roleName',
                        $event.target.value,
                      )
                    "
                    placeholder="输入系统步骤标题…"
                  />
                  <div class="default-compare">
                    <span>默认标题</span>
                    <p>{{ selectedItem.raw.defaultRoleName }}</p>
                  </div>
                </div>

                <div
                  class="field-card"
                  :class="{
                    modified: isSystemFieldModified(
                      selectedItem.raw.id,
                      'reminder',
                    ),
                  }"
                >
                  <div class="field-head">
                    <div>
                      <label for="editor-system-reminder">唤醒指引文案</label>
                      <small>首夜执行该系统步骤时的说书人口播与操作提示</small>
                    </div>
                    <div class="field-head-actions">
                      <span class="char-count">
                        {{ systemDraft.reminder.length }} 字
                      </span>
                      <button
                        v-if="
                          isSystemFieldModified(selectedItem.raw.id, 'reminder')
                        "
                        class="link-btn"
                        @click="
                          resetSystemField(selectedItem.raw.id, 'reminder')
                        "
                      >
                        恢复默认
                      </button>
                    </div>
                  </div>
                  <textarea
                    id="editor-system-reminder"
                    rows="5"
                    :value="systemDraft.reminder"
                    @input="
                      updateSystemField(
                        selectedItem.raw.id,
                        'reminder',
                        $event.target.value,
                      )
                    "
                    placeholder="输入唤醒指引文案…"
                  ></textarea>
                  <div class="default-compare">
                    <span>默认文案</span>
                    <p>{{ selectedItem.raw.defaultReminder }}</p>
                  </div>
                </div>
              </template>

              <!-- UI COPY FIELD -->
              <template v-else>
                <div
                  class="field-card"
                  :class="{ modified: isUiModified(selectedItem.raw.key) }"
                >
                  <div class="field-head">
                    <div>
                      <label for="editor-ui-text">面板提示文案</label>
                      <small>{{ selectedItem.raw.description }}</small>
                    </div>
                    <div class="field-head-actions">
                      <span class="char-count">{{ uiDraft.length }} 字</span>
                      <button
                        v-if="isUiModified(selectedItem.raw.key)"
                        class="link-btn"
                        @click="resetUiField(selectedItem.raw.key)"
                      >
                        恢复默认
                      </button>
                    </div>
                  </div>
                  <textarea
                    id="editor-ui-text"
                    rows="4"
                    :value="uiDraft"
                    @input="
                      updateUiField(selectedItem.raw.key, $event.target.value)
                    "
                    placeholder="输入提示文案…"
                  ></textarea>
                  <div class="default-compare">
                    <span>默认文案</span>
                    <p>{{ selectedItem.raw.defaultText }}</p>
                  </div>
                </div>
              </template>
            </section>

            <!-- LIVE PREVIEW COLUMN -->
            <aside class="preview-column">
              <div class="preview-head">
                <div>
                  <span class="preview-eyebrow">
                    <font-awesome-icon icon="eye" />
                    实时手札效果预览
                  </span>
                  <small>与魔典右下角“说书人手札”样式一致</small>
                </div>
                <div
                  v-if="
                    selectedItem.kind === 'role' &&
                    selectedItem.raw.hasFirstNight &&
                    selectedItem.raw.hasOtherNight
                  "
                  class="phase-switch"
                >
                  <button
                    :class="{ active: previewPhase === 'firstNight' }"
                    @click="previewPhase = 'firstNight'"
                  >
                    首夜
                  </button>
                  <button
                    :class="{ active: previewPhase === 'otherNight' }"
                    @click="previewPhase = 'otherNight'"
                  >
                    其他夜晚
                  </button>
                </div>
              </div>

              <div class="mock-ledger" :class="previewPhaseClass">
                <div class="mock-header">
                  <div class="mock-brand">
                    <span class="mock-emblem">
                      <font-awesome-icon :icon="previewHeaderIcon" />
                    </span>
                    <div>
                      <small>{{ previewCopy("brandTitle") }}</small>
                      <strong>{{ previewHeaderTitle }}</strong>
                    </div>
                  </div>
                  <span class="mock-badge">实时</span>
                </div>

                <div class="mock-body">
                  <!-- ROLE OR SYSTEM STEP PREVIEW -->
                  <template
                    v-if="
                      selectedItem.kind === 'role' ||
                      selectedItem.kind === 'system'
                    "
                  >
                    <div class="mock-hero">
                      <div
                        class="mock-medallion"
                        :class="`team-${selectedItem.team}`"
                      >
                        <font-awesome-icon
                          :icon="
                            selectedItem.team === 'demon'
                              ? 'skull'
                              : selectedItem.codeId === 'teensyville-info'
                              ? 'book-open'
                              : selectedItem.kind === 'system'
                              ? 'user-friends'
                              : 'theater-masks'
                          "
                        />
                      </div>
                      <div>
                        <span
                          class="mock-team-pill"
                          :class="`team-${selectedItem.team}`"
                        >
                          {{ teamLabels[selectedItem.team] || "系统" }}
                        </span>
                        <h3>{{ previewStepTitle }}</h3>
                      </div>
                    </div>

                    <div class="mock-parchment">
                      <span class="mock-guide-label">
                        {{
                          selectedItem.kind === "role" &&
                          !selectedItem.raw.hasFirstNight &&
                          !selectedItem.raw.hasOtherNight
                            ? "能力"
                            : previewCopy("guideLabel")
                        }}
                      </span>
                      <p>{{ previewStepReminder }}</p>
                    </div>
                  </template>

                  <!-- UI PROMPT PREVIEW -->
                  <template v-else>
                    <div
                      v-if="isAlertUiKey(selectedItem.raw.key)"
                      class="mock-alert"
                      :class="
                        isDangerUiKey(selectedItem.raw.key)
                          ? 'danger'
                          : 'warning'
                      "
                    >
                      <font-awesome-icon icon="exclamation-triangle" />
                      <div>
                        <strong
                          v-if="
                            selectedItem.raw.key ===
                              'unsupportedEditionTitle' ||
                            selectedItem.raw.key === 'unsupportedEditionDesc'
                          "
                        >
                          {{ previewCopy("unsupportedEditionTitle") }}
                        </strong>
                        <strong
                          v-else-if="
                            isArbitraryBannerUiKey(selectedItem.raw.key)
                          "
                        >
                          {{ previewCopy("arbitraryDeathsTitle") }}
                        </strong>
                        <p>{{ previewUiBody }}</p>
                      </div>
                    </div>

                    <div
                      v-else-if="
                        selectedItem.raw.key === 'nightCompleteTitle' ||
                        selectedItem.raw.key === 'nightCompleteDesc'
                      "
                      class="mock-complete"
                    >
                      <span class="mock-sun">
                        <font-awesome-icon icon="sun" />
                      </span>
                      <h3>{{ previewCopy("nightCompleteTitle") }}</h3>
                      <p>{{ previewCopy("nightCompleteDesc") }}</p>
                    </div>

                    <div
                      v-else-if="selectedItem.raw.key === 'brandCollapsedHint'"
                      class="mock-collapsed-pill"
                    >
                      <span class="mock-emblem small">
                        <font-awesome-icon icon="cloud-moon" />
                      </span>
                      <div>
                        <small>{{ previewCopy("brandCollapsedHint") }}</small>
                        <strong>首夜 · 3/9 筑梦师</strong>
                      </div>
                    </div>

                    <div v-else class="mock-parchment">
                      <span class="mock-guide-label">
                        {{ selectedItem.title }}
                      </span>
                      <p>{{ uiDraft || selectedItem.raw.defaultText }}</p>
                    </div>
                  </template>
                </div>
              </div>

              <div class="sync-tip-card">
                <div class="sync-tip-head">
                  <strong>如何跨设备 / Git 同步？</strong>
                  <span class="saved-stamp">{{ lastSavedLabel }}</span>
                </div>
                <p v-if="fileSyncAvailable">
                  当前运行在本地开发服务下，支持一键写入
                  <code>{{ projectFilePath || "copy/overrides.json" }}</code
                  >。
                  <strong
                    v-if="hasUnsavedProjectChanges"
                    class="unsaved-callout"
                  >
                    当前有尚未写入项目文件的本地修改，点击顶部“保存到项目文件”落盘后提交 Git，其他设备 pull 即可生效。
                  </strong>
                  <span v-else class="synced-callout">
                    当前内容已与项目文件一致，可直接提交 Git 或继续编辑。
                  </span>
                </p>
                <p v-else>
                  当前为静态预览/生产模式，修改实时保存在当前浏览器本地。如需写入项目文件并提交
                  Git，请使用本地
                  <code>npm run serve</code> 打开后台，或点击顶部“导出 JSON”覆盖
                  <code>copy/overrides.json</code>。
                </p>
              </div>
            </aside>
          </div>
        </main>
      </div>
    </div>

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
import {
  DEFAULT_ROLE_COPY_ITEMS,
  DEFAULT_ROLE_COPY_MAP,
  DEFAULT_SYSTEM_STEPS,
  DEFAULT_SYSTEM_STEP_MAP,
  DEFAULT_UI_ITEMS,
  DEFAULT_UI_ITEM_MAP,
  SUPPORTED_EDITIONS,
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
  getProjectCopyOverrides,
  loadCopyOverrides,
  parseCopyImport,
  persistCopyOverridesToProject,
  resolveRoleReminder,
  resolveSystemStepCopy,
  resolveUiCopy,
  saveCopyOverrides,
  serializeCopyExport,
} from "../copy/storage";
import { CUE_CARDS_STORAGE_KEY, loadCueConfig } from "../cue/storage";

import CueCardsAdmin from "./CueCardsAdmin";

export default {
  name: "CopyAdminApp",
  components: { CueCardsAdmin },
  data() {
    return {
      activeWorkspace: "copy",
      overrides: loadCopyOverrides(),
      projectOverrides: getProjectCopyOverrides(),
      fileSyncAvailable: false,
      projectFilePath: "",
      isSavingToProject: false,
      searchQuery: "",
      activeCategory: "all",
      activeEdition: "all",
      activeTeam: "all",
      onlyModified: false,
      selectedUid: "",
      emptyDrafts: {},
      previewPhase: "firstNight",
      showImportModal: false,
      importText: "",
      importError: "",
      toastMessage: "",
      toastType: "success",
      toastTimer: null,
      supportedEditions: SUPPORTED_EDITIONS,
      teamLabels: TEAM_LABELS,
      teamList: TEAM_ORDER,
      cueCards: loadCueConfig().cards,
      cueTargetRequest: null,
      hasAppliedDeepLink: false,
    };
  },
  computed: {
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
    allItems() {
      const roleItems = DEFAULT_ROLE_COPY_ITEMS.map((role) => {
        const badges = [];
        if (role.hasFirstNight) badges.push(`首夜 #${role.firstNight}`);
        if (role.hasOtherNight) badges.push(`他夜 #${role.otherNight}`);
        if (!role.hasFirstNight && !role.hasOtherNight) badges.push("无夜间");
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
          subtitle: `${role.editionName ? `${role.editionName} · ` : ""}${
            TEAM_LABELS[role.team] || role.team
          }`,
          categoryLabel: `${role.editionName ? `${role.editionName} · ` : ""}${
            TEAM_LABELS[role.team] || "角色"
          } · ${
            role.hasFirstNight || role.hasOtherNight ? "能力与指引" : "角色能力"
          }`,
          badges,
          contextText: role.defaultAbility,
          raw: role,
        };
      });

      const systemItems = DEFAULT_SYSTEM_STEPS.map((step) => ({
        uid: `system:${step.id}`,
        kind: "system",
        codeId: step.id,
        team: step.team,
        title: resolveSystemStepCopy(this.overrides, step.id).roleName,
        englishName: step.defaultRoleName,
        subtitle: step.phaseLabel,
        categoryLabel: "系统夜晚步骤",
        badges: [`顺位 #${step.order}`],
        contextText: step.description,
        raw: step,
      }));

      const uiItems = DEFAULT_UI_ITEMS.map((item) => ({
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

      return [...roleItems, ...systemItems, ...uiItems];
    },
    categories() {
      const roleModified = DEFAULT_ROLE_COPY_ITEMS.filter((role) =>
        Boolean(this.overrides.roles[role.id]),
      ).length;
      const systemModified = DEFAULT_SYSTEM_STEPS.filter((step) =>
        Boolean(this.overrides.system[step.id]),
      ).length;
      const uiModified = DEFAULT_UI_ITEMS.filter((item) =>
        Boolean(this.overrides.ui[item.key]),
      ).length;
      return [
        {
          id: "all",
          label: "全部",
          total: this.allItems.length,
          modified: roleModified + systemModified + uiModified,
        },
        {
          id: "roles",
          label: "角色指引",
          total: DEFAULT_ROLE_COPY_ITEMS.length,
          modified: roleModified,
        },
        {
          id: "system",
          label: "系统步骤",
          total: DEFAULT_SYSTEM_STEPS.length,
          modified: systemModified,
        },
        {
          id: "ui",
          label: "面板提示",
          total: DEFAULT_UI_ITEMS.length,
          modified: uiModified,
        },
      ];
    },
    filteredItems() {
      const keyword = this.searchQuery.toLowerCase();
      return this.allItems.filter((item) => {
        if (this.activeCategory === "roles" && item.kind !== "role")
          return false;
        if (this.activeCategory === "system" && item.kind !== "system")
          return false;
        if (this.activeCategory === "ui" && item.kind !== "ui") return false;
        if (
          (this.activeCategory === "all" || this.activeCategory === "roles") &&
          this.activeEdition !== "all"
        ) {
          const editions = item.editions || [item.edition];
          if (item.kind !== "role" || !editions.includes(this.activeEdition)) {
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
        if (!keyword) return true;
        const haystack = this.getItemSearchText(item).toLowerCase();
        return haystack.includes(keyword);
      });
    },
    selectedItem() {
      return (
        this.allItems.find((item) => item.uid === this.selectedUid) ||
        this.filteredItems[0] ||
        null
      );
    },
    roleDraft() {
      if (!this.selectedItem || this.selectedItem.kind !== "role") {
        return { ability: "", firstNightReminder: "", otherNightReminder: "" };
      }
      const role = this.selectedItem.raw;
      const custom = this.overrides.roles[role.id] || {};
      const abilityKey = `role:${role.id}:ability`;
      const fnKey = `role:${role.id}:firstNightReminder`;
      const onKey = `role:${role.id}:otherNightReminder`;
      return {
        ability: Object.prototype.hasOwnProperty.call(
          this.emptyDrafts,
          abilityKey,
        )
          ? this.emptyDrafts[abilityKey]
          : custom.ability !== undefined
          ? custom.ability
          : role.defaultAbility,
        firstNightReminder: Object.prototype.hasOwnProperty.call(
          this.emptyDrafts,
          fnKey,
        )
          ? this.emptyDrafts[fnKey]
          : custom.firstNightReminder !== undefined
          ? custom.firstNightReminder
          : role.defaultFirstNightReminder,
        otherNightReminder: Object.prototype.hasOwnProperty.call(
          this.emptyDrafts,
          onKey,
        )
          ? this.emptyDrafts[onKey]
          : custom.otherNightReminder !== undefined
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
      const nameKey = `system:${step.id}:roleName`;
      const reminderKey = `system:${step.id}:reminder`;
      return {
        roleName: Object.prototype.hasOwnProperty.call(
          this.emptyDrafts,
          nameKey,
        )
          ? this.emptyDrafts[nameKey]
          : custom.roleName !== undefined
          ? custom.roleName
          : step.defaultRoleName,
        reminder: Object.prototype.hasOwnProperty.call(
          this.emptyDrafts,
          reminderKey,
        )
          ? this.emptyDrafts[reminderKey]
          : custom.reminder !== undefined
          ? custom.reminder
          : step.defaultReminder,
      };
    },
    uiDraft() {
      if (!this.selectedItem || this.selectedItem.kind !== "ui") return "";
      const item = this.selectedItem.raw;
      const key = `ui:${item.key}`;
      if (Object.prototype.hasOwnProperty.call(this.emptyDrafts, key)) {
        return this.emptyDrafts[key];
      }
      return this.overrides.ui[item.key] !== undefined
        ? this.overrides.ui[item.key]
        : item.defaultText;
    },
    previewPhaseClass() {
      if (!this.selectedItem) return "phase-firstNight";
      if (this.selectedItem.kind === "ui") {
        if (this.selectedItem.raw.group === "setup") return "phase-setup";
        if (this.selectedItem.raw.group === "day") return "phase-day";
        return "phase-otherNight";
      }
      if (this.selectedItem.kind === "system") return "phase-firstNight";
      return this.previewPhase === "otherNight"
        ? "phase-otherNight"
        : "phase-firstNight";
    },
    previewHeaderIcon() {
      if (this.previewPhaseClass === "phase-setup") return "book-open";
      if (this.previewPhaseClass === "phase-day") return "sun";
      return "cloud-moon";
    },
    previewHeaderTitle() {
      if (this.previewPhaseClass === "phase-setup") return "对局准备";
      if (this.previewPhaseClass === "phase-day") return "第 1 天 · 白天";
      if (this.previewPhaseClass === "phase-otherNight") return "第 2 夜";
      return "首夜";
    },
    previewStepTitle() {
      if (!this.selectedItem) return "";
      if (this.selectedItem.kind === "system") {
        return (
          this.systemDraft.roleName || this.selectedItem.raw.defaultRoleName
        );
      }
      return this.selectedItem.title;
    },
    previewStepReminder() {
      if (!this.selectedItem) return "";
      if (this.selectedItem.kind === "system") {
        return (
          this.systemDraft.reminder || this.selectedItem.raw.defaultReminder
        );
      }
      const role = this.selectedItem.raw;
      if (!role.hasFirstNight && !role.hasOtherNight) {
        return this.roleDraft.ability || role.defaultAbility;
      }
      const phase =
        this.previewPhase === "otherNight" && role.hasOtherNight
          ? "otherNight"
          : role.hasFirstNight
          ? "firstNight"
          : "otherNight";
      return resolveRoleReminder(this.overrides, role.id, phase);
    },
    previewUiBody() {
      if (!this.selectedItem || this.selectedItem.kind !== "ui") return "";
      const key = this.selectedItem.raw.key;
      if (
        key === "unsupportedEditionTitle" ||
        key === "unsupportedEditionDesc"
      ) {
        return this.previewCopy("unsupportedEditionDesc");
      }
      if (this.isArbitraryBannerUiKey(key)) {
        const recKey = [
          "arbitraryDeathsRecDemonChanged",
          "arbitraryDeathsRecEvilDemon",
          "arbitraryDeathsRecGoodDemon",
        ].includes(key)
          ? key
          : "arbitraryDeathsRecEvilDemon";
        return this.previewCopy(recKey);
      }
      return this.uiDraft || this.selectedItem.raw.defaultText;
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
    selectedItem: {
      immediate: true,
      handler(item) {
        if (!item) return;
        if (this.selectedUid !== item.uid) {
          this.selectedUid = item.uid;
          this.emptyDrafts = {};
        }
        if (item.kind === "role") {
          this.previewPhase = item.raw.hasFirstNight
            ? "firstNight"
            : "otherNight";
        }
        if (this.hasAppliedDeepLink && this.activeWorkspace === "copy") {
          this.syncUrlParams();
        }
      },
    },
  },
  mounted() {
    this.applyDeepLink();
    this.detectProjectFileSync();
    window.addEventListener("storage", this.handleStorageSync);
  },
  beforeDestroy() {
    window.removeEventListener("storage", this.handleStorageSync);
    if (this.toastTimer) clearTimeout(this.toastTimer);
  },
  methods: {
    previewCopy(key) {
      return resolveUiCopy(this.overrides, key);
    },
    isArbitraryBannerUiKey(key) {
      return [
        "arbitraryDeathsTitle",
        "arbitraryDeathsRecDemonChanged",
        "arbitraryDeathsRecEvilDemon",
        "arbitraryDeathsRecGoodDemon",
      ].includes(key);
    },
    isAlertUiKey(key) {
      return [
        "unsupportedEditionTitle",
        "unsupportedEditionDesc",
        "vortoxAlert",
        "drunkPoisonAlert",
        "inactiveAbilityAlert",
        "arbitraryDeathsTitle",
        "arbitraryDeathsRecDemonChanged",
        "arbitraryDeathsRecEvilDemon",
        "arbitraryDeathsRecGoodDemon",
        "potentialEndDemonDeadTwin",
        "potentialEndDemonDead",
        "potentialEndTwoAlive",
      ].includes(key);
    },
    isDangerUiKey(key) {
      return [
        "vortoxAlert",
        "arbitraryDeathsTitle",
        "arbitraryDeathsRecDemonChanged",
        "arbitraryDeathsRecEvilDemon",
        "arbitraryDeathsRecGoodDemon",
      ].includes(key);
    },
    getItemSearchText(item) {
      if (item.kind === "role") {
        const custom = this.overrides.roles[item.raw.id] || {};
        return [
          item.title,
          item.englishName,
          item.codeId,
          item.raw.defaultAbility,
          custom.ability || "",
          item.raw.defaultFirstNightReminder,
          item.raw.defaultOtherNightReminder,
          custom.firstNightReminder || "",
          custom.otherNightReminder || "",
        ].join(" ");
      }
      if (item.kind === "system") {
        const custom = this.overrides.system[item.raw.id] || {};
        return [
          item.title,
          item.raw.defaultRoleName,
          item.codeId,
          item.raw.defaultReminder,
          custom.reminder || "",
        ].join(" ");
      }
      return [
        item.title,
        item.codeId,
        item.raw.description,
        item.raw.defaultText,
        this.overrides.ui[item.raw.key] || "",
      ].join(" ");
    },
    isRoleFieldModified(roleId, field) {
      const def = DEFAULT_ROLE_COPY_MAP[roleId];
      if (!def) return false;
      const custom = this.overrides.roles[roleId]?.[field];
      const defaultValue =
        field === "ability"
          ? def.defaultAbility
          : field === "firstNightReminder"
          ? def.defaultFirstNightReminder
          : def.defaultOtherNightReminder;
      return Boolean(custom && custom !== defaultValue);
    },
    isSystemFieldModified(stepId, field) {
      const def = DEFAULT_SYSTEM_STEP_MAP[stepId];
      if (!def) return false;
      const custom = this.overrides.system[stepId]?.[field];
      const defaultValue =
        field === "roleName" ? def.defaultRoleName : def.defaultReminder;
      return Boolean(custom && custom !== defaultValue);
    },
    isUiModified(key) {
      const def = DEFAULT_UI_ITEM_MAP[key];
      if (!def) return false;
      const custom = this.overrides.ui[key];
      return Boolean(custom && custom !== def.defaultText);
    },
    isItemModified(item) {
      if (item.kind === "role") {
        return Boolean(this.overrides.roles[item.raw.id]);
      }
      if (item.kind === "system") {
        return Boolean(this.overrides.system[item.raw.id]);
      }
      return Boolean(this.overrides.ui[item.raw.key]);
    },
    selectItem(uid) {
      if (this.selectedUid !== uid) {
        this.emptyDrafts = {};
      }
      this.selectedUid = uid;
      if (this.hasAppliedDeepLink && this.activeWorkspace === "copy") {
        this.syncUrlParams();
      }
    },
    resetFilters() {
      this.searchQuery = "";
      this.activeCategory = "all";
      this.activeEdition = "all";
      this.activeTeam = "all";
      this.onlyModified = false;
    },
    commitOverrides(next) {
      this.overrides = saveCopyOverrides(next);
    },
    setEmptyDraft(draftKey, value) {
      if (typeof value === "string" && !value.trim()) {
        this.$set(this.emptyDrafts, draftKey, value);
      } else if (
        Object.prototype.hasOwnProperty.call(this.emptyDrafts, draftKey)
      ) {
        this.$delete(this.emptyDrafts, draftKey);
      }
    },
    updateRoleField(roleId, field, value) {
      this.setEmptyDraft(`role:${roleId}:${field}`, value);
      const next = JSON.parse(JSON.stringify(this.overrides));
      if (!next.roles[roleId]) next.roles[roleId] = {};
      next.roles[roleId][field] = value;
      this.commitOverrides(next);
    },
    resetRoleField(roleId, field) {
      this.$delete(this.emptyDrafts, `role:${roleId}:${field}`);
      const next = JSON.parse(JSON.stringify(this.overrides));
      if (next.roles[roleId]) {
        delete next.roles[roleId][field];
      }
      this.commitOverrides(next);
      this.showToast("已恢复该字段默认文案");
    },
    updateSystemField(stepId, field, value) {
      this.setEmptyDraft(`system:${stepId}:${field}`, value);
      const next = JSON.parse(JSON.stringify(this.overrides));
      if (!next.system[stepId]) next.system[stepId] = {};
      next.system[stepId][field] = value;
      this.commitOverrides(next);
    },
    resetSystemField(stepId, field) {
      this.$delete(this.emptyDrafts, `system:${stepId}:${field}`);
      const next = JSON.parse(JSON.stringify(this.overrides));
      if (next.system[stepId]) {
        delete next.system[stepId][field];
      }
      this.commitOverrides(next);
      this.showToast("已恢复该字段默认文案");
    },
    updateUiField(key, value) {
      this.setEmptyDraft(`ui:${key}`, value);
      const next = JSON.parse(JSON.stringify(this.overrides));
      next.ui[key] = value;
      this.commitOverrides(next);
    },
    resetUiField(key) {
      this.$delete(this.emptyDrafts, `ui:${key}`);
      const next = JSON.parse(JSON.stringify(this.overrides));
      delete next.ui[key];
      this.commitOverrides(next);
      this.showToast("已恢复该条默认文案");
    },
    resetSelectedItem() {
      if (!this.selectedItem) return;
      this.emptyDrafts = {};
      const next = JSON.parse(JSON.stringify(this.overrides));
      if (this.selectedItem.kind === "role") {
        delete next.roles[this.selectedItem.raw.id];
      } else if (this.selectedItem.kind === "system") {
        delete next.system[this.selectedItem.raw.id];
      } else {
        delete next.ui[this.selectedItem.raw.key];
      }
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
      this.emptyDrafts = {};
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
        this.emptyDrafts = {};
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

      if (this.activeWorkspace === "cue") {
        url.searchParams.set("tab", "cue");
      } else if (this.selectedUid) {
        if (this.selectedUid.startsWith("role:")) {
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
      } else {
        this.cueCards = loadCueConfig().cards;
        this.activeWorkspace = "copy";
      }
      this.syncUrlParams();
    },
    onCueCardsChange(cards) {
      this.cueCards = Array.isArray(cards) ? cards : loadCueConfig().cards;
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
        this.activeCategory = "system";
        this.activeTeam = "all";
        targetUid = `system:${roleId}`;
      }
      if (!targetUid) return;
      this.searchQuery = "";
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
      }
      const roleId = params.get("role");
      const systemId = params.get("system");
      const uiKey = params.get("ui");
      let targetUid = "";
      if (roleId && DEFAULT_ROLE_COPY_MAP[roleId]) {
        this.activeCategory = "roles";
        targetUid = `role:${roleId}`;
      } else if (systemId && DEFAULT_SYSTEM_STEP_MAP[systemId]) {
        this.activeCategory = "system";
        targetUid = `system:${systemId}`;
      } else if (uiKey && DEFAULT_UI_ITEM_MAP[uiKey]) {
        this.activeCategory = "ui";
        targetUid = `ui:${uiKey}`;
      }
      if (targetUid) {
        this.selectedUid = targetUid;
        this.$nextTick(() => {
          const list = this.$refs.catalogList;
          const el = list && list.querySelector(`[data-uid="${targetUid}"]`);
          if (el && typeof el.scrollIntoView === "function") {
            el.scrollIntoView({ block: "center" });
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
  background: radial-gradient(
      90% 45% at 15% 0%,
      rgba($gold, 0.08),
      rgba(11, 10, 14, 0) 60%
    ),
    radial-gradient(
      70% 40% at 85% 0%,
      rgba($townsfolk, 0.08),
      rgba(11, 10, 14, 0) 60%
    ),
    $bg-base;

  &.workspace-cue {
    height: 100dvh;
    overflow: hidden;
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
  background: rgba(13, 11, 16, 0.92);
  border-bottom: 1px solid $border-subtle;
  backdrop-filter: blur(12px);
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
  background: linear-gradient(180deg, rgba($gold, 0.22), rgba($gold, 0.06));
  border: 1px solid rgba($gold, 0.45);
}

.brand-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.edition-tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  color: $gold-bright;
  background: rgba($gold, 0.12);
  border: 1px solid rgba($gold, 0.28);
}

.brand-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: $ink-muted;
}

.workspace-switcher {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  background: rgba(255, 244, 218, 0.05);
  border: 1px solid rgba($gold, 0.28);
}

.ws-tab {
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
  transition: all 150ms ease;

  &:hover {
    color: #fff;
  }

  &.active {
    background: linear-gradient(180deg, rgba($gold, 0.28), rgba($gold, 0.14));
    border-color: rgba($gold-bright, 0.55);
    color: $gold-bright;
  }

  &.cue.active {
    background: linear-gradient(180deg, #efe6d3, #e2d3b8);
    border-color: #7a6b8e;
    color: #5a4a7a;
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
    background: linear-gradient(180deg, $gold-bright, $gold);
    border-color: rgba($gold-bright, 0.8);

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
  padding: 6px 4px;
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

.field-card {
  padding: 16px;
  border-radius: 12px;
  background: $bg-surface;
  border: 1px solid $border-subtle;
  display: flex;
  flex-direction: column;
  gap: 10px;

  &.modified {
    border-color: rgba($gold, 0.52);
    box-shadow: inset 0 0 0 1px rgba($gold, 0.14);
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
  top: 95px;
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

  p {
    margin: 6px 0 0;
    font-size: 13.5px;
    line-height: 1.65;
    color: $ink;
    white-space: pre-wrap;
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

.sync-tip-card {
  padding: 13px 14px;
  border-radius: 12px;
  background: $bg-surface;
  border: 1px solid $border-subtle;

  p {
    margin: 7px 0 0;
    font-size: 12px;
    line-height: 1.6;
    color: $ink-muted;
  }

  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px;
    padding: 1px 5px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.06);
    color: $gold-bright;
  }
}

.unsaved-callout {
  display: block;
  margin-top: 6px;
  color: #8ee8b5;
  font-weight: 600;
}

.synced-callout {
  display: block;
  margin-top: 6px;
  color: $gold-bright;
}

.sync-tip-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  strong {
    font-size: 12.5px;
    color: $gold-bright;
  }
}

.saved-stamp {
  font-size: 11px;
  color: $ink-soft;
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
