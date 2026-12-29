<template>
  <div class="wiki-archive">
    <!-- ==================== GALLERY VIEW ==================== -->
    <div v-if="viewMode === 'gallery'" class="wiki-layout">
      <!-- LEFT SIDEBAR (#sidebar) -->
      <aside class="wiki-sidebar gallery-sidebar">
        <div class="sidebar-mobile-bar">
          <div
            class="sidebar-mobile-tabs"
            role="tablist"
            aria-label="导航模块切换"
          >
            <button
              type="button"
              role="tab"
              :aria-selected="!isEncyclopediaTab"
              class="sidebar-mobile-tab"
              :class="{ active: !isEncyclopediaTab }"
              @click="switchSidebarModule('editions')"
            >
              <span>剧本分类</span>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="isEncyclopediaTab"
              class="sidebar-mobile-tab"
              :class="{ active: isEncyclopediaTab }"
              @click="switchSidebarModule('encyclopedia')"
            >
              <span>角色图鉴</span>
              <em class="sidebar-mobile-meta">
                {{ encyclopediaStats.developed }}/{{ encyclopediaStats.total }}
              </em>
            </button>
          </div>
          <button
            v-if="!isEncyclopediaTab"
            type="button"
            class="sidebar-inline-link"
            @click="openTabsModal"
          >
            管理
          </button>
        </div>

        <div
          class="sidebar-section"
          :class="{ 'mobile-inactive': isEncyclopediaTab }"
        >
          <div class="sidebar-label">
            <span>剧本分类</span>
            <button
              type="button"
              class="sidebar-inline-link"
              @click="openTabsModal"
            >
              管理
            </button>
          </div>
          <ul class="sidebar-nav-list" role="tablist" aria-label="剧本分类筛选">
            <li v-for="tab in tabs" :key="tab.id">
              <button
                type="button"
                role="tab"
                :aria-selected="filterTabId === tab.id"
                class="sidebar-link"
                :class="{
                  active: filterTabId === tab.id,
                  'is-hidden': tab.hidden,
                }"
                @click="selectScriptTab(tab.id)"
              >
                <span class="sidebar-link-text">{{ tab.label }}</span>
                <font-awesome-icon
                  v-if="tab.hidden"
                  icon="eye-slash"
                  class="mini-hidden-icon"
                />
                <em class="sidebar-count">{{ getTabCount(tab.id) }}</em>
              </button>
            </li>
          </ul>
        </div>

        <div
          class="sidebar-section"
          :class="{ 'mobile-inactive': !isEncyclopediaTab }"
        >
          <div class="sidebar-label">
            <span>角色图鉴</span>
            <span class="sidebar-label-meta">
              {{ encyclopediaStats.developed }}/{{ encyclopediaStats.total }}
            </span>
          </div>
          <ul class="sidebar-nav-list" role="tablist" aria-label="角色图鉴合集">
            <li v-for="tab in encyclopediaTabs" :key="tab.id">
              <button
                type="button"
                role="tab"
                :aria-selected="
                  isEncyclopediaTab && encyclopediaTabId === tab.id
                "
                class="sidebar-link"
                :class="{
                  active: isEncyclopediaTab && encyclopediaTabId === tab.id,
                }"
                @click="selectEncyclopediaTab(tab.id)"
              >
                <span class="sidebar-link-text">{{ tab.label }}</span>
                <em class="sidebar-count">
                  {{ encyclopediaTabCounts[tab.id] || 0 }}
                </em>
              </button>
            </li>
          </ul>
        </div>
      </aside>

      <!-- RIGHT MAIN PARCHMENT SHEET (#p-cactions) -->
      <main class="wiki-main">
        <header class="wiki-sheet-header">
          <div class="sheet-title-group">
            <h1>{{ activeTabLabel }}</h1>
            <span v-if="isEncyclopediaTab" class="sheet-meta-count">
              已开发 {{ activeEncyclopediaStats.developed }} /
              {{ activeEncyclopediaStats.total }}
            </span>
          </div>

          <div v-if="isEncyclopediaTab" class="sheet-header-tools">
            <button
              type="button"
              role="switch"
              :aria-checked="encyclopediaOnlyDeveloped"
              class="wiki-edit-switch"
              :class="{ active: encyclopediaOnlyDeveloped }"
              @click="encyclopediaOnlyDeveloped = !encyclopediaOnlyDeveloped"
            >
              <span class="switch-track" aria-hidden="true">
                <span class="switch-thumb"></span>
              </span>
              <span>仅看已开发</span>
            </button>

            <label class="wiki-search-pill">
              <font-awesome-icon icon="search" />
              <input
                v-model.trim="encyclopediaSearchQuery"
                type="search"
                placeholder="搜索角色名、来源"
              />
              <button
                v-if="encyclopediaSearchQuery"
                type="button"
                class="clear-btn"
                aria-label="清空搜索"
                @click="encyclopediaSearchQuery = ''"
              >
                <font-awesome-icon icon="times" />
              </button>
            </label>
          </div>

          <div v-else class="sheet-gallery-controls">
            <label class="wiki-search-pill">
              <font-awesome-icon icon="search" />
              <input
                v-model.trim="searchQuery"
                type="search"
                placeholder="搜索剧本名、ID、作者、版本"
              />
              <button
                v-if="searchQuery"
                type="button"
                class="clear-btn"
                aria-label="清空搜索"
                @click="searchQuery = ''"
              >
                <font-awesome-icon icon="times" />
              </button>
            </label>

            <div class="sheet-header-tools">
              <button
                type="button"
                class="wiki-btn icon-only"
                :class="{ primary: isGalleryEditMode }"
                :aria-pressed="isGalleryEditMode"
                :title="isGalleryEditMode ? '完成排序' : '排序'"
                :aria-label="isGalleryEditMode ? '完成排序' : '排序'"
                @click="toggleGalleryEditMode"
              >
                <font-awesome-icon
                  :icon="isGalleryEditMode ? 'check' : 'sort'"
                />
              </button>

              <button
                type="button"
                class="wiki-btn icon-only primary"
                title="新建剧本"
                aria-label="新建剧本"
                @click="createNewEdition"
              >
                <font-awesome-icon icon="plus" />
              </button>

              <button
                type="button"
                class="wiki-btn icon-only"
                title="导出配置"
                aria-label="导出配置"
                @click="exportConfigJson"
              >
                <font-awesome-icon icon="download" />
              </button>

              <button
                v-if="fileSyncAvailable"
                type="button"
                class="wiki-btn icon-only"
                :class="{ highlight: hasUnsavedProjectChanges }"
                :disabled="isSavingToProject || !hasUnsavedProjectChanges"
                :title="
                  isSavingToProject
                    ? '写入中…'
                    : hasUnsavedProjectChanges
                    ? projectSaveTooltip || '保存到项目'
                    : '已同步项目'
                "
                :aria-label="
                  isSavingToProject
                    ? '写入中…'
                    : hasUnsavedProjectChanges
                    ? '保存到项目'
                    : '已同步项目'
                "
                @click="saveToProjectFile"
              >
                <font-awesome-icon icon="save" />
              </button>
            </div>
          </div>
        </header>

        <div class="wiki-sheet-body">
          <RoleEncyclopedia
            v-if="isEncyclopediaTab"
            :editions="editions"
            :search-query="encyclopediaSearchQuery"
            :only-developed="encyclopediaOnlyDeveloped"
            :active-tab="encyclopediaTabId"
            hide-filter-bar
          />

          <div v-else-if="!filteredEditions.length" class="wiki-empty">
            <p>暂无匹配剧本</p>
            <button
              v-if="searchQuery || filterTabId !== 'all'"
              type="button"
              class="wiki-btn"
              @click="resetGalleryFilters"
            >
              重置筛选
            </button>
          </div>

          <div v-else class="wiki-gallery-grid">
            <article
              v-for="(edition, idx) in filteredEditions"
              :key="edition.id"
              class="wiki-tome-item"
              :class="{
                'is-editing': isGalleryEditMode,
                'is-hidden': edition.hidden,
                'is-dragging': draggingId === edition.id,
                'is-drag-over':
                  dragOverId === edition.id && draggingId !== edition.id,
              }"
              :draggable="canReorder"
              @dragstart="onCardDragStart(edition.id, $event)"
              @dragover="onCardDragOver(edition.id, $event)"
              @dragleave="onCardDragLeave(edition.id)"
              @drop="onCardDrop(edition.id, $event)"
              @dragend="onCardDragEnd"
              @click="openEditionDetail(edition.id)"
            >
              <div class="tome-plate">
                <div
                  class="tome-cover"
                  :style="{ backgroundImage: `url(${getCoverUrl(edition)})` }"
                ></div>
                <span
                  v-if="canReorder"
                  class="tome-drag-grip"
                  title="拖拽排序"
                  @click.stop
                >
                  <font-awesome-icon icon="grip-vertical" />
                </span>
              </div>

              <div class="tome-caption">
                <div class="tome-caption-top">
                  <h3 class="tome-name">{{ edition.name || "未命名剧本" }}</h3>
                  <span v-if="edition.version" class="wiki-version-badge">
                    {{ edition.version }}
                  </span>
                </div>
                <div class="tome-sub">
                  <span>{{ edition.author || "—" }}</span>
                  <span>·</span>
                  <span>{{ edition.playerRange }}</span>
                  <span>·</span>
                  <span>{{ edition.level }}</span>
                </div>
                <div
                  v-if="isGalleryEditMode"
                  class="tome-actions-row"
                  @click.stop
                >
                  <div class="tome-quick-btns">
                    <button
                      type="button"
                      class="wiki-icon-btn"
                      title="前移"
                      :disabled="!canReorder || idx === 0"
                      @click="moveEdition(edition.id, -1)"
                    >
                      <font-awesome-icon icon="arrow-left" />
                    </button>
                    <button
                      type="button"
                      class="wiki-icon-btn"
                      title="后移"
                      :disabled="
                        !canReorder || idx === filteredEditions.length - 1
                      "
                      @click="moveEdition(edition.id, 1)"
                    >
                      <font-awesome-icon icon="arrow-right" />
                    </button>
                    <button
                      type="button"
                      class="wiki-icon-btn"
                      :class="{ active: edition.hidden }"
                      :title="edition.hidden ? '设为显示' : '隐藏'"
                      @click="toggleEditionHidden(edition.id)"
                    >
                      <font-awesome-icon
                        :icon="edition.hidden ? 'eye-slash' : 'eye'"
                      />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </main>
    </div>

    <!-- ==================== DETAIL WORKBENCH VIEW ==================== -->
    <div v-else-if="selectedEdition" class="wiki-layout detail-mode">
      <!-- LEFT SIDEBAR -->
      <aside class="wiki-sidebar detail-sidebar">
        <button
          type="button"
          class="wiki-btn back-link-btn block"
          @click="backToGallery"
        >
          <font-awesome-icon icon="arrow-left" />
          <span>返回剧本目录</span>
        </button>

        <div class="detail-cover-box">
          <div
            class="detail-cover-img"
            :style="{
              backgroundImage: `url(${getCoverUrl(selectedEdition)})`,
            }"
          ></div>
        </div>

        <div class="detail-side-meta">
          <div class="side-meta-name">
            <span>{{ selectedEdition.name || "未命名剧本" }}</span>
            <span v-if="selectedEdition.version" class="wiki-version-badge">
              {{ selectedEdition.version }}
            </span>
          </div>
          <div class="side-meta-sub">
            {{ selectedEdition.author || "—" }} ·
            {{ selectedEdition.playerRange }} · {{ selectedEdition.level }}
          </div>
          <p v-if="selectedEdition.description" class="side-meta-desc">
            {{ selectedEdition.description }}
          </p>
        </div>

        <div class="roster-meter">
          <div
            v-for="team in mainTeamOrder"
            :key="team"
            class="meter-cell"
            :class="'team-' + team"
          >
            <span class="meter-label">{{ teamLabels[team] }}</span>
            <strong class="meter-value">{{
              selectedRoleCounts[team] || 0
            }}</strong>
          </div>
        </div>

        <div class="sidebar-section">
          <div class="sidebar-label"><span>章节目录</span></div>
          <nav
            class="sidebar-nav-list"
            role="tablist"
            aria-label="剧本配置分区"
          >
            <button
              type="button"
              role="tab"
              :aria-selected="detailTab === 'meta'"
              class="sidebar-link"
              :class="{ active: detailTab === 'meta' }"
              @click="detailTab = 'meta'"
            >
              <span class="sidebar-link-text">基础与封面</span>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="detailTab === 'roles'"
              class="sidebar-link"
              :class="{ active: detailTab === 'roles' }"
              @click="detailTab = 'roles'"
            >
              <span class="sidebar-link-text">角色阵容</span>
              <em class="sidebar-count">{{ totalSelectedRoleCount }}</em>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="detailTab === 'extras'"
              class="sidebar-link"
              :class="{ active: detailTab === 'extras' }"
              @click="detailTab = 'extras'"
            >
              <span class="sidebar-link-text">传奇与相克</span>
              <em class="sidebar-count">
                {{ selectedFabledSet.size + selectedJinxes.length }}
              </em>
            </button>
          </nav>
        </div>

        <div class="detail-pager">
          <button
            type="button"
            class="wiki-icon-btn"
            title="上一本"
            :disabled="currentEditionIndex <= 0"
            @click="stepEdition(-1)"
          >
            <font-awesome-icon icon="arrow-left" />
          </button>
          <span class="pager-index">
            {{ currentEditionIndex + 1 }} / {{ editions.length }}
          </span>
          <button
            type="button"
            class="wiki-icon-btn"
            title="下一本"
            :disabled="
              currentEditionIndex < 0 ||
              currentEditionIndex >= editions.length - 1
            "
            @click="stepEdition(1)"
          >
            <font-awesome-icon icon="arrow-right" />
          </button>
        </div>
      </aside>

      <!-- RIGHT MAIN SHEET -->
      <main class="wiki-main">
        <header class="wiki-sheet-header detail-header">
          <div class="sheet-title-group">
            <h1>{{ selectedEdition.name || "未命名剧本" }}</h1>
            <code class="wiki-id-code">{{ selectedEdition.id }}</code>
            <span v-if="selectedEdition.version" class="wiki-version-badge">
              {{ selectedEdition.version }}
            </span>
          </div>

          <div class="detail-header-actions">
            <button
              v-if="!isBuiltinOfficial(selectedEdition.id)"
              type="button"
              class="wiki-btn"
              @click="openImportModal"
            >
              <font-awesome-icon icon="file-import" />
              <span>导入 JSON</span>
            </button>
            <button
              type="button"
              class="wiki-btn"
              @click="duplicateSelectedEdition"
            >
              <font-awesome-icon icon="copy" />
              <span>复制</span>
            </button>
            <button
              type="button"
              class="wiki-btn"
              @click="toggleEditionHidden(selectedEdition.id)"
            >
              <font-awesome-icon
                :icon="selectedEdition.hidden ? 'eye' : 'eye-slash'"
              />
              <span>{{ selectedEdition.hidden ? "显示" : "隐藏" }}</span>
            </button>
            <button
              type="button"
              class="wiki-btn danger"
              :disabled="isBuiltinOfficial(selectedEdition.id)"
              @click="deleteSelectedEdition"
            >
              <font-awesome-icon icon="trash-alt" />
              <span>删除</span>
            </button>
            <button
              v-if="fileSyncAvailable"
              type="button"
              class="wiki-btn"
              :class="{ highlight: hasUnsavedProjectChanges }"
              :disabled="isSavingToProject || !hasUnsavedProjectChanges"
              :title="projectSaveTooltip"
              @click="saveToProjectFile"
            >
              <font-awesome-icon icon="save" />
              <span>{{
                isSavingToProject
                  ? "写入中…"
                  : hasUnsavedProjectChanges
                  ? "保存到项目"
                  : "已同步"
              }}</span>
            </button>
          </div>
        </header>

        <div class="wiki-sheet-body">
          <!-- TAB 1: META & COVER -->
          <div v-if="detailTab === 'meta'" class="wiki-article">
            <section class="wiki-section">
              <h2 class="wiki-h2">基础信息</h2>
              <div class="form-grid">
                <label class="wiki-field">
                  <span>剧本 ID</span>
                  <input
                    type="text"
                    :value="selectedEdition.id"
                    :disabled="isBuiltinOfficial(selectedEdition.id)"
                    placeholder="my_script"
                    @change="onEditionIdChange($event.target.value)"
                  />
                </label>

                <label class="wiki-field">
                  <span>剧本名称</span>
                  <input
                    type="text"
                    :value="selectedEdition.name"
                    placeholder="剧本名称"
                    @input="updateField('name', $event.target.value)"
                  />
                </label>

                <label class="wiki-field">
                  <span>版本</span>
                  <input
                    type="text"
                    :value="selectedEdition.version || ''"
                    placeholder="如 v1.0 / 修订版（可选）"
                    @input="updateField('version', $event.target.value)"
                  />
                </label>

                <label class="wiki-field">
                  <span>作者</span>
                  <input
                    type="text"
                    :value="selectedEdition.author"
                    placeholder="作者"
                    @input="updateField('author', $event.target.value)"
                  />
                </label>

                <label class="wiki-field">
                  <span>难度</span>
                  <input
                    type="text"
                    list="edition-level-presets"
                    :value="selectedEdition.level"
                    placeholder="初学者 / 中等 / 进阶"
                    @input="updateField('level', $event.target.value)"
                  />
                  <datalist id="edition-level-presets">
                    <option value="初学者" />
                    <option value="中等" />
                    <option value="进阶" />
                    <option value="困难" />
                  </datalist>
                </label>

                <label class="wiki-field">
                  <span>人数范围</span>
                  <input
                    type="text"
                    :value="selectedEdition.playerRange"
                    placeholder="支持7 - 15"
                    @input="updateField('playerRange', $event.target.value)"
                  />
                </label>

                <label class="wiki-field">
                  <span>分类备注</span>
                  <input
                    type="text"
                    :value="selectedEdition.category || ''"
                    placeholder="可选"
                    @input="updateField('category', $event.target.value)"
                  />
                </label>

                <label class="wiki-field">
                  <span>最少人数</span>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    :value="selectedEdition.minPlayers || ''"
                    placeholder="5"
                    @input="
                      updateNumberField('minPlayers', $event.target.value)
                    "
                  />
                </label>

                <label class="wiki-field">
                  <span>最多人数</span>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    :value="selectedEdition.maxPlayers || ''"
                    placeholder="15"
                    @input="
                      updateNumberField('maxPlayers', $event.target.value)
                    "
                  />
                </label>
              </div>

              <div class="toggle-row">
                <label class="wiki-check">
                  <input
                    type="checkbox"
                    :checked="Boolean(selectedEdition.isOfficial)"
                    @change="updateField('isOfficial', $event.target.checked)"
                  />
                  <span>官方剧本</span>
                </label>
                <label class="wiki-check">
                  <input
                    type="checkbox"
                    :checked="Boolean(selectedEdition.isTeensyville)"
                    @change="onTeensyvilleToggle($event.target.checked)"
                  />
                  <span>汀西维尔</span>
                </label>
                <label class="wiki-check">
                  <input
                    type="checkbox"
                    :checked="Boolean(selectedEdition.isMedium)"
                    @change="updateField('isMedium', $event.target.checked)"
                  />
                  <span>中型剧本</span>
                </label>
              </div>
            </section>

            <section class="wiki-section">
              <div class="wiki-h2-row">
                <h2 class="wiki-h2">归属分类</h2>
                <button
                  type="button"
                  class="wiki-text-link"
                  @click="openTabsModal"
                >
                  管理分类
                </button>
              </div>
              <div class="module-btn-wrap">
                <button
                  v-for="tab in selectableTabs"
                  :key="tab.id"
                  type="button"
                  class="wiki-module-btn"
                  :class="{ active: selectedEditionTabIds.includes(tab.id) }"
                  @click="toggleEditionTab(tab.id)"
                >
                  <font-awesome-icon
                    :icon="
                      selectedEditionTabIds.includes(tab.id) ? 'check' : 'plus'
                    "
                  />
                  <span>{{ tab.label }}</span>
                </button>
              </div>
            </section>

            <section class="wiki-section">
              <h2 class="wiki-h2">封面与简介</h2>
              <div class="cover-input-row">
                <input
                  ref="coverFileInput"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  class="hidden-input"
                  @change="onCoverFileSelected"
                />
                <button
                  type="button"
                  class="wiki-btn"
                  @click="$refs.coverFileInput.click()"
                >
                  <font-awesome-icon icon="image" />
                  <span>更新封面</span>
                </button>
                <input
                  type="text"
                  class="wiki-input cover-url-field"
                  :value="
                    selectedEdition.coverImage &&
                    !selectedEdition.coverImage.startsWith('data:')
                      ? selectedEdition.coverImage
                      : ''
                  "
                  :placeholder="
                    selectedEdition.coverImage &&
                    selectedEdition.coverImage.startsWith('data:')
                      ? '已选择本地图片'
                      : '封面图 URL（https://...）'
                  "
                  @change="
                    updateField('coverImage', $event.target.value.trim())
                  "
                />
                <button
                  v-if="selectedEdition.coverImage"
                  type="button"
                  class="wiki-btn danger"
                  @click="updateField('coverImage', '')"
                >
                  <font-awesome-icon icon="times" />
                  <span>清除</span>
                </button>
              </div>

              <div class="theme-color-row">
                <span class="theme-color-label">剧本主题色</span>
                <label class="theme-color-picker" title="点击修改剧本主题色">
                  <input
                    type="color"
                    :value="effectiveSelectedThemeColor"
                    @input="onThemeColorPicked($event.target.value)"
                  />
                  <span
                    class="theme-color-swatch"
                    :style="{ backgroundColor: effectiveSelectedThemeColor }"
                  ></span>
                  <span class="theme-color-hex">{{
                    effectiveSelectedThemeColor
                  }}</span>
                </label>
                <span
                  class="theme-color-preview-badge"
                  :style="selectedThemePreviewStyle"
                  title="投票高亮与票数上标预览"
                >
                  1
                </span>
                <span class="theme-color-source">
                  {{
                    selectedEdition.themeColor
                      ? "已手动指定"
                      : "默认从封面自动取色"
                  }}
                </span>
                <button
                  v-if="selectedEdition.themeColor"
                  type="button"
                  class="wiki-btn"
                  @click="updateField('themeColor', '')"
                >
                  <font-awesome-icon icon="undo" />
                  <span>恢复自动取色</span>
                </button>
              </div>

              <label class="wiki-field full-width">
                <span>简介</span>
                <textarea
                  rows="4"
                  :value="selectedEdition.description"
                  placeholder="剧本背景或玩法简介"
                  @input="updateField('description', $event.target.value)"
                ></textarea>
              </label>
            </section>

            <section class="wiki-section">
              <h2 class="wiki-h2">剧本图（点击魔典左上角状态栏查看）</h2>
              <div class="script-images-grid">
                <div
                  v-for="sideItem in [
                    { key: 'back', label: '剧本反面（默认展示）' },
                    { key: 'front', label: '剧本正面（翻转展示）' },
                  ]"
                  :key="sideItem.key"
                  class="script-image-card"
                >
                  <div class="script-image-card-head">
                    <span class="script-image-label">{{ sideItem.label }}</span>
                    <button
                      v-if="getScriptImageValue(sideItem.key)"
                      type="button"
                      class="wiki-btn danger compact"
                      @click="updateScriptImage(sideItem.key, '')"
                    >
                      <font-awesome-icon icon="times" />
                      <span>清除</span>
                    </button>
                  </div>

                  <div class="script-image-preview-box">
                    <img
                      v-if="getScriptImagePreviewUrl(sideItem.key)"
                      :src="getScriptImagePreviewUrl(sideItem.key)"
                      :alt="sideItem.label"
                      class="script-image-thumb"
                    />
                    <span v-else class="script-image-empty">未配置</span>
                  </div>

                  <div class="cover-input-row">
                    <input
                      :ref="`scriptImageInput_${sideItem.key}`"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      class="hidden-input"
                      @change="onScriptImageFileSelected(sideItem.key, $event)"
                    />
                    <button
                      type="button"
                      class="wiki-btn"
                      @click="triggerScriptImageUpload(sideItem.key)"
                    >
                      <font-awesome-icon icon="image" />
                      <span>上传图片</span>
                    </button>
                    <input
                      type="text"
                      class="wiki-input cover-url-field"
                      :value="
                        getScriptImageValue(sideItem.key) &&
                        !getScriptImageValue(sideItem.key).startsWith('data:')
                          ? getScriptImageValue(sideItem.key)
                          : ''
                      "
                      :placeholder="
                        getScriptImageValue(sideItem.key) &&
                        getScriptImageValue(sideItem.key).startsWith('data:')
                          ? '已选择本地图片（保存后落盘）'
                          : '图片路径或 URL（https://...）'
                      "
                      @change="
                        updateScriptImage(
                          sideItem.key,
                          $event.target.value.trim(),
                        )
                      "
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>

          <!-- TAB 2: ROLES ATLAS -->
          <div v-else-if="detailTab === 'roles'" class="wiki-article">
            <div v-if="isAutoRoleEdition" class="wiki-readonly-note">
              <font-awesome-icon icon="book-open" />
              <span>官方大本自动关联 · 只读</span>
            </div>

            <template v-if="isAutoRoleEdition">
              <section
                v-for="team in teamOrder"
                :key="team"
                v-show="autoRolesByTeam[team] && autoRolesByTeam[team].length"
                class="wiki-section"
              >
                <h2 class="wiki-h2" :class="'team-' + team">
                  {{ teamLabels[team] }}
                  <em>（{{ autoRolesByTeam[team].length }}）</em>
                </h2>
                <div class="role-atlas-grid">
                  <div
                    v-for="role in autoRolesByTeam[team]"
                    :key="role.id"
                    class="role-card readonly"
                    :class="'team-' + team"
                  >
                    <span class="role-avatar" :style="getRoleAvatarStyle(role)">
                      <span
                        v-if="!getRoleIconUrl(role)"
                        class="avatar-fallback"
                        >{{ (role.name || role.id).slice(0, 1) }}</span
                      >
                    </span>
                    <div class="role-card-info">
                      <strong>{{ role.name }}</strong>
                      <code>{{ role.id }}</code>
                    </div>
                  </div>
                </div>
              </section>
            </template>

            <template v-else>
              <div v-if="unknownRoleIds.length" class="unknown-box">
                <div class="unknown-box-head">
                  <span>
                    <font-awesome-icon icon="exclamation-triangle" />
                    未收录角色（{{ unknownRoleIds.length }}）
                  </span>
                  <button
                    type="button"
                    class="wiki-text-link danger"
                    @click="removeAllUnknownRoles"
                  >
                    全部移除
                  </button>
                </div>
                <div class="module-btn-wrap">
                  <button
                    v-for="uid in unknownRoleIds"
                    :key="uid"
                    type="button"
                    class="unknown-chip"
                    @click="toggleRole(uid)"
                  >
                    <span>{{ uid }}</span>
                    <font-awesome-icon icon="times" />
                  </button>
                </div>
              </div>

              <div class="atlas-toolbar">
                <label class="wiki-search-pill">
                  <font-awesome-icon icon="search" />
                  <input
                    v-model.trim="roleSearchQuery"
                    type="search"
                    placeholder="搜索角色名、ID"
                  />
                  <button
                    v-if="roleSearchQuery"
                    type="button"
                    class="clear-btn"
                    aria-label="清空"
                    @click="roleSearchQuery = ''"
                  >
                    <font-awesome-icon icon="times" />
                  </button>
                </label>

                <div class="team-filter-pills">
                  <button
                    type="button"
                    class="wiki-module-btn"
                    :class="{ active: roleTeamFilter === 'all' }"
                    @click="roleTeamFilter = 'all'"
                  >
                    全部
                  </button>
                  <button
                    v-for="team in teamOrder"
                    :key="team"
                    type="button"
                    class="wiki-module-btn"
                    :class="[
                      'team-' + team,
                      { active: roleTeamFilter === team },
                    ]"
                    @click="roleTeamFilter = team"
                  >
                    {{ teamLabels[team] }}
                    <em>{{ selectedRoleCounts[team] || 0 }}</em>
                  </button>
                </div>

                <label class="wiki-check">
                  <input v-model="onlySelectedRoles" type="checkbox" />
                  <span>仅已选</span>
                </label>
              </div>

              <section
                v-for="group in filteredRoleGroups"
                :key="group.team"
                class="wiki-section"
              >
                <h2 class="wiki-h2" :class="'team-' + group.team">
                  {{ teamLabels[group.team] }}
                  <em>（{{ group.roles.length }}）</em>
                </h2>

                <div class="role-atlas-grid">
                  <button
                    v-for="role in group.roles"
                    :key="role.id"
                    type="button"
                    class="role-card selectable"
                    :class="[
                      'team-' + group.team,
                      { selected: selectedRoleSet.has(role.id) },
                    ]"
                    @click="toggleRole(role.id)"
                  >
                    <span class="role-avatar" :style="getRoleAvatarStyle(role)">
                      <span
                        v-if="!getRoleIconUrl(role)"
                        class="avatar-fallback"
                        >{{ (role.name || role.id).slice(0, 1) }}</span
                      >
                    </span>
                    <div class="role-card-info">
                      <strong>{{ role.name }}</strong>
                      <code>{{ role.id }}</code>
                    </div>
                    <span
                      v-if="selectedRoleSet.has(role.id)"
                      class="role-check-mark"
                    >
                      <font-awesome-icon icon="check" />
                    </span>
                  </button>
                </div>
              </section>
            </template>
          </div>

          <!-- TAB 3: FABLED & JINXES -->
          <div v-else class="wiki-article">
            <section class="wiki-section">
              <div class="wiki-h2-row">
                <h2 class="wiki-h2">
                  传奇角色 <em>（{{ selectedFabledSet.size }}）</em>
                </h2>
              </div>
              <div class="role-atlas-grid">
                <button
                  v-for="fab in allFabledRoles"
                  :key="fab.id"
                  type="button"
                  class="role-card selectable team-fabled"
                  :class="{ selected: selectedFabledSet.has(fab.id) }"
                  @click="toggleFabled(fab.id)"
                >
                  <span class="role-avatar" :style="getRoleAvatarStyle(fab)">
                    <span v-if="!getRoleIconUrl(fab)" class="avatar-fallback">{{
                      (fab.name || fab.id).slice(0, 1)
                    }}</span>
                  </span>
                  <div class="role-card-info">
                    <strong>{{ fab.name }}</strong>
                    <code>{{ fab.id }}</code>
                  </div>
                  <span
                    v-if="selectedFabledSet.has(fab.id)"
                    class="role-check-mark"
                  >
                    <font-awesome-icon icon="check" />
                  </span>
                </button>
              </div>
            </section>

            <section class="wiki-section">
              <div class="wiki-h2-row">
                <h2 class="wiki-h2">相克规则</h2>
                <button type="button" class="wiki-btn" @click="addJinx">
                  <font-awesome-icon icon="plus" />
                  <span>添加相克</span>
                </button>
              </div>

              <div v-if="selectedJinxes.length" class="jinx-list">
                <div
                  v-for="(jinx, idx) in selectedJinxes"
                  :key="idx"
                  class="jinx-row"
                >
                  <input
                    type="text"
                    class="wiki-input"
                    :value="jinx"
                    placeholder="角色A&角色B：规则说明"
                    @input="updateJinx(idx, $event.target.value)"
                  />
                  <button
                    type="button"
                    class="wiki-icon-btn danger"
                    title="删除"
                    @click="removeJinx(idx)"
                  >
                    <font-awesome-icon icon="trash-alt" />
                  </button>
                </div>
              </div>
              <p v-else class="empty-line">暂无相克规则</p>
            </section>
          </div>
        </div>
      </main>
    </div>

    <!-- ==================== TABS MANAGER MODAL ==================== -->
    <div
      v-if="showTabsModal"
      class="wiki-modal-backdrop"
      @click.self="showTabsModal = false"
    >
      <div class="wiki-modal">
        <header class="wiki-modal-head">
          <h3>分类 Tab 管理</h3>
          <button
            type="button"
            class="wiki-icon-btn"
            @click="showTabsModal = false"
          >
            <font-awesome-icon icon="times" />
          </button>
        </header>

        <div class="wiki-modal-body">
          <ul class="tabs-manage-list">
            <li v-for="(tab, idx) in tabs" :key="tab.id" class="tab-manage-row">
              <code class="tab-id-tag">{{ tab.id }}</code>
              <input
                type="text"
                class="wiki-input tab-label-input"
                :value="tab.label"
                @input="renameTab(tab.id, $event.target.value)"
              />
              <span v-if="tab.isBuiltin" class="wiki-tag official">内置</span>
              <span v-else class="wiki-tag muted">自定义</span>
              <div class="tab-row-actions">
                <button
                  type="button"
                  class="wiki-icon-btn"
                  title="上移"
                  :disabled="tab.id === 'all' || idx <= 1"
                  @click="moveTab(tab.id, -1)"
                >
                  <font-awesome-icon icon="arrow-up" />
                </button>
                <button
                  type="button"
                  class="wiki-icon-btn"
                  title="下移"
                  :disabled="tab.id === 'all' || idx === tabs.length - 1"
                  @click="moveTab(tab.id, 1)"
                >
                  <font-awesome-icon icon="arrow-down" />
                </button>
                <button
                  type="button"
                  class="wiki-icon-btn"
                  :title="tab.hidden ? '显示' : '隐藏'"
                  :disabled="tab.id === 'all'"
                  @click="toggleTabHidden(tab.id)"
                >
                  <font-awesome-icon :icon="tab.hidden ? 'eye-slash' : 'eye'" />
                </button>
                <button
                  type="button"
                  class="wiki-icon-btn danger"
                  title="删除"
                  :disabled="tab.isBuiltin"
                  @click="deleteTab(tab.id)"
                >
                  <font-awesome-icon icon="trash-alt" />
                </button>
              </div>
            </li>
          </ul>

          <div class="add-tab-row">
            <input
              v-model.trim="newTabLabel"
              type="text"
              class="wiki-input"
              placeholder="新分类名称"
              @keyup.enter="addCustomTab"
            />
            <button
              type="button"
              class="wiki-btn primary"
              :disabled="!newTabLabel"
              @click="addCustomTab"
            >
              <font-awesome-icon icon="plus" />
              <span>新增</span>
            </button>
          </div>
        </div>

        <footer class="wiki-modal-foot">
          <button
            type="button"
            class="wiki-btn primary"
            @click="showTabsModal = false"
          >
            完成
          </button>
        </footer>
      </div>
    </div>

    <!-- ==================== IMPORT JSON MODAL ==================== -->
    <div
      v-if="showImportModal"
      class="wiki-modal-backdrop"
      @click.self="closeImportModal"
    >
      <div class="wiki-modal import-modal">
        <header class="wiki-modal-head">
          <h3>导入剧本 JSON</h3>
          <button type="button" class="wiki-icon-btn" @click="closeImportModal">
            <font-awesome-icon icon="times" />
          </button>
        </header>

        <div class="wiki-modal-body">
          <div class="import-upload-row">
            <input
              ref="importFileInput"
              type="file"
              accept="application/json,.json"
              class="hidden-input"
              @change="onImportFileSelected"
            />
            <button
              type="button"
              class="wiki-btn"
              @click="$refs.importFileInput.click()"
            >
              <font-awesome-icon icon="upload" />
              <span>选择 JSON 文件</span>
            </button>
          </div>

          <textarea
            v-model="importRawText"
            rows="8"
            class="wiki-textarea import-textarea"
            placeholder="粘贴剧本 JSON 或完整配置 JSON"
            @input="parseImportPreview"
          ></textarea>

          <div v-if="importError" class="import-error">
            <font-awesome-icon icon="exclamation-triangle" />
            <span>{{ importError }}</span>
          </div>

          <div v-else-if="importPreview" class="import-preview">
            <template v-if="importPreview.kind === 'full-config'">
              <div class="preview-summary">
                完整配置：{{ importPreview.editions.length }} 个剧本 ·
                {{ importPreview.tabs.length }} 个分类
              </div>
            </template>
            <template v-else>
              <div class="preview-summary">
                <strong>{{ importPreview.edition.name }}</strong>
                <code>{{ importPreview.edition.id }}</code>
                <span
                  v-if="importPreview.edition.version"
                  class="wiki-version-badge"
                >
                  {{ importPreview.edition.version }}
                </span>
                · {{ importPreview.matchedRoles.length }} 角色
                <span v-if="importPreview.matchedFabled.length">
                  · {{ importPreview.matchedFabled.length }} 传奇
                </span>
                <span v-if="importPreview.edition.coverImage"> · 含封面 </span>
              </div>

              <div
                v-if="importPreview.unknownIds.length"
                class="unknown-preview"
              >
                <div class="unknown-preview-title">
                  <font-awesome-icon icon="exclamation-triangle" />
                  未收录 ID（{{ importPreview.unknownIds.length }}）
                </div>
                <div class="unknown-id-list">
                  <code v-for="uid in importPreview.unknownIds" :key="uid">{{
                    uid
                  }}</code>
                </div>
                <label class="wiki-check">
                  <input v-model="importKeepUnknown" type="checkbox" />
                  <span>保留未收录 ID</span>
                </label>
              </div>
            </template>
          </div>
        </div>

        <footer class="wiki-modal-foot">
          <button type="button" class="wiki-btn" @click="closeImportModal">
            取消
          </button>
          <button
            type="button"
            class="wiki-btn primary"
            :disabled="!importPreview"
            @click="confirmImport"
          >
            确认导入
          </button>
        </footer>
      </div>
    </div>
  </div>
</template>

<script>
import rolesJSON from "../../../src/roles.json";
import fabledJSON from "../../../src/fabled.json";
import { localizeRole } from "../../../src/locales";
import {
  ENCYCLOPEDIA_TABS,
  getRoleEncyclopediaSections,
} from "../../../src/roleEncyclopedia";
import RoleEncyclopedia from "./RoleEncyclopedia";
import {
  BUILTIN_AUTO_ROLE_EDITION_IDS,
  BUILTIN_OFFICIAL_EDITION_IDS,
  getEditionTabIds,
  hasLocalEditionsOverride,
  loadEditionsConfig,
  matchesEditionTab,
  normalizeEdition,
  normalizeEditionTabs,
  resolveScriptImageUrl,
  saveEditionsConfig,
} from "../../../src/editionsStorage";
import {
  DEFAULT_EDITION_THEME_COLOR,
  buildVoteThemeVars,
  extractThemeColorFromImageUrl,
  normalizeHexColor,
} from "../../../src/editionThemeColor";

const EDITIONS_API_ENDPOINT = "/__storyteller_copy_api/editions";

const TEAM_ORDER = ["townsfolk", "outsider", "minion", "demon", "traveler"];
const MAIN_TEAM_ORDER = ["townsfolk", "outsider", "minion", "demon"];
const TEAM_LABELS = {
  townsfolk: "镇民",
  outsider: "外来者",
  minion: "爪牙",
  demon: "恶魔",
  traveler: "旅行者",
};

const ALL_ROLES = rolesJSON.map((role) => localizeRole(role));
const ROLE_MAP = new Map(ALL_ROLES.map((role) => [role.id, role]));
const ALL_FABLED = fabledJSON.map((role) => localizeRole(role));

const ROLE_ICON_CACHE = new Map();
const resolveRoleIconUrl = (role) => {
  const key = (role && (role.imageAlt || role.id)) || "";
  if (!key) return "";
  if (ROLE_ICON_CACHE.has(key)) return ROLE_ICON_CACHE.get(key);
  let url = "";
  try {
    url = require("../../../src/assets/icons/" + key + ".png");
  } catch (e) {
    url = "";
  }
  ROLE_ICON_CACHE.set(key, url);
  return url;
};

const normalizeRoleId = (rawId) =>
  String(rawId || "")
    .trim()
    .toLowerCase()
    .replace(/[_-\s]+/g, "");

const ROLE_NORMALIZED_MAP = new Map();
ALL_ROLES.forEach((role) => {
  ROLE_NORMALIZED_MAP.set(role.id.toLowerCase(), role.id);
  ROLE_NORMALIZED_MAP.set(normalizeRoleId(role.id), role.id);
});

const FABLED_NORMALIZED_MAP = new Map();
ALL_FABLED.forEach((role) => {
  FABLED_NORMALIZED_MAP.set(role.id.toLowerCase(), role.id);
  FABLED_NORMALIZED_MAP.set(normalizeRoleId(role.id), role.id);
});

const serializeComparable = (editions, tabs) =>
  JSON.stringify({
    editions: editions || [],
    tabs: tabs || [],
  });

export default {
  name: "EditionsAdmin",
  components: {
    RoleEncyclopedia,
  },
  data() {
    const initial = loadEditionsConfig();
    return {
      viewMode: "gallery",
      detailTab: "meta",
      editions: initial.editions,
      tabs: initial.tabs,
      selectedId: initial.editions[0] ? initial.editions[0].id : "",
      hasLocalChanges: hasLocalEditionsOverride(),
      searchQuery: "",
      filterTabId: "all",
      lastScriptTabId: "all",
      encyclopediaTabs: ENCYCLOPEDIA_TABS,
      encyclopediaTabId: "all",
      encyclopediaSearchQuery: "",
      encyclopediaOnlyDeveloped: false,
      roleSearchQuery: "",
      roleTeamFilter: "all",
      onlySelectedRoles: false,
      teamOrder: TEAM_ORDER,
      mainTeamOrder: MAIN_TEAM_ORDER,
      teamLabels: TEAM_LABELS,
      allFabledRoles: ALL_FABLED,
      fileSyncAvailable: false,
      projectFilePath: "src/editions.json",
      projectSnapshot: "",
      isSavingToProject: false,
      showTabsModal: false,
      newTabLabel: "",
      showImportModal: false,
      importRawText: "",
      importError: "",
      importPreview: null,
      importKeepUnknown: false,
      draggingId: "",
      dragOverId: "",
      isGalleryEditMode: false,
      autoThemeColor: DEFAULT_EDITION_THEME_COLOR,
      autoThemeReqId: 0,
    };
  },
  computed: {
    isEncyclopediaTab() {
      return this.filterTabId === "encyclopedia";
    },
    encyclopediaSections() {
      return getRoleEncyclopediaSections(this.editions);
    },
    encyclopediaStats() {
      let total = 0;
      let developed = 0;
      this.encyclopediaSections.forEach((section) => {
        section.groups.forEach((group) => {
          group.roles.forEach((entry) => {
            total += 1;
            if (entry.isDeveloped) developed += 1;
          });
        });
      });
      return { total, developed };
    },
    activeEncyclopediaStats() {
      if (this.encyclopediaTabId === "all") return this.encyclopediaStats;
      let total = 0;
      let developed = 0;
      this.encyclopediaSections
        .filter((section) => section.id === this.encyclopediaTabId)
        .forEach((section) => {
          section.groups.forEach((group) => {
            group.roles.forEach((entry) => {
              total += 1;
              if (entry.isDeveloped) developed += 1;
            });
          });
        });
      return { total, developed };
    },
    encyclopediaTabCounts() {
      const counts = { all: 0 };
      this.encyclopediaSections.forEach((section) => {
        let count = 0;
        section.groups.forEach((group) => {
          group.roles.forEach((entry) => {
            if (!this.encyclopediaOnlyDeveloped || entry.isDeveloped) {
              count += 1;
            }
          });
        });
        counts[section.id] = count;
        counts.all += count;
      });
      return counts;
    },
    visibleTabsCount() {
      return this.tabs.filter((tab) => !tab.hidden).length;
    },
    activeTabLabel() {
      if (this.isEncyclopediaTab) {
        if (this.encyclopediaTabId === "all") return "角色图鉴";
        const sub = this.encyclopediaTabs.find(
          (tab) => tab.id === this.encyclopediaTabId,
        );
        return sub ? `角色图鉴 · ${sub.label}` : "角色图鉴";
      }
      const hit = this.tabs.find((tab) => tab.id === this.filterTabId);
      if (!hit || hit.id === "all") return "全部剧本";
      return hit.label;
    },
    selectableTabs() {
      return this.tabs.filter((tab) => tab.id !== "all");
    },
    canReorder() {
      return (
        this.isGalleryEditMode &&
        this.filterTabId === "all" &&
        this.searchQuery === ""
      );
    },
    filteredEditions() {
      const q = this.searchQuery.toLowerCase();
      return this.editions.filter((edition) => {
        if (!matchesEditionTab(edition, this.filterTabId)) return false;
        if (!q) return true;
        return (
          String(edition.name || "")
            .toLowerCase()
            .includes(q) ||
          String(edition.id || "")
            .toLowerCase()
            .includes(q) ||
          String(edition.author || "")
            .toLowerCase()
            .includes(q) ||
          String(edition.version || "")
            .toLowerCase()
            .includes(q)
        );
      });
    },
    selectedEdition() {
      return (
        this.editions.find((edition) => edition.id === this.selectedId) || null
      );
    },
    currentEditionIndex() {
      return this.editions.findIndex((e) => e.id === this.selectedId);
    },
    selectedEditionTabIds() {
      return this.selectedEdition ? getEditionTabIds(this.selectedEdition) : [];
    },
    isAutoRoleEdition() {
      return Boolean(
        this.selectedEdition &&
          BUILTIN_AUTO_ROLE_EDITION_IDS.includes(this.selectedEdition.id) &&
          (!this.selectedEdition.roles || !this.selectedEdition.roles.length),
      );
    },
    autoRolesByTeam() {
      const grouped = {};
      TEAM_ORDER.forEach((team) => {
        grouped[team] = [];
      });
      if (!this.selectedEdition) return grouped;
      ALL_ROLES.filter(
        (role) => role.edition === this.selectedEdition.id,
      ).forEach((role) => {
        if (grouped[role.team]) {
          grouped[role.team].push(role);
        }
      });
      return grouped;
    },
    selectedRoleSet() {
      return new Set(
        (this.selectedEdition && this.selectedEdition.roles) || [],
      );
    },
    selectedFabledSet() {
      return new Set(
        (this.selectedEdition && this.selectedEdition.fabled) || [],
      );
    },
    selectedJinxes() {
      return (this.selectedEdition && this.selectedEdition.jinxes) || [];
    },
    unknownRoleIds() {
      if (!this.selectedEdition || this.isAutoRoleEdition) return [];
      return (this.selectedEdition.roles || []).filter(
        (id) => !ROLE_MAP.has(id),
      );
    },
    selectedRoleCounts() {
      const counts = {};
      TEAM_ORDER.forEach((team) => {
        counts[team] = 0;
      });
      if (!this.selectedEdition) return counts;
      if (this.isAutoRoleEdition) {
        TEAM_ORDER.forEach((team) => {
          counts[team] = (this.autoRolesByTeam[team] || []).length;
        });
        return counts;
      }
      (this.selectedEdition.roles || []).forEach((roleId) => {
        const role = ROLE_MAP.get(roleId);
        if (role && counts[role.team] !== undefined) {
          counts[role.team] += 1;
        }
      });
      return counts;
    },
    totalSelectedRoleCount() {
      if (!this.selectedEdition) return 0;
      return this.getEditionRoleCount(this.selectedEdition);
    },
    filteredRoleGroups() {
      const q = this.roleSearchQuery.toLowerCase();
      return TEAM_ORDER.filter(
        (team) => this.roleTeamFilter === "all" || this.roleTeamFilter === team,
      )
        .map((team) => {
          const roles = ALL_ROLES.filter((role) => {
            if (role.team !== team) return false;
            if (this.onlySelectedRoles && !this.selectedRoleSet.has(role.id)) {
              return false;
            }
            if (!q) return true;
            return (
              String(role.name || "")
                .toLowerCase()
                .includes(q) ||
              String(role.id || "")
                .toLowerCase()
                .includes(q)
            );
          });
          return { team, roles };
        })
        .filter((group) => group.roles.length > 0);
    },
    hasUnsavedProjectChanges() {
      if (!this.fileSyncAvailable) return false;
      return (
        serializeComparable(this.editions, this.tabs) !== this.projectSnapshot
      );
    },
    projectSaveTooltip() {
      return this.hasUnsavedProjectChanges
        ? `写回 ${this.projectFilePath}`
        : `已与 ${this.projectFilePath} 同步`;
    },
    selectedThemeSourceKey() {
      const ed = this.selectedEdition;
      if (!ed) return "";
      return `${ed.id || ""}|${ed.coverImage || ""}|${ed.themeColor || ""}`;
    },
    effectiveSelectedThemeColor() {
      return (
        normalizeHexColor(this.selectedEdition?.themeColor) ||
        this.autoThemeColor ||
        DEFAULT_EDITION_THEME_COLOR
      );
    },
    selectedThemePreviewStyle() {
      const vars = buildVoteThemeVars(this.effectiveSelectedThemeColor);
      return {
        background: vars["--vote-theme-badge-bg"],
        borderColor: vars["--vote-theme-badge-border"],
        color: vars["--vote-theme-badge-ink"],
        textShadow: vars["--vote-theme-badge-ink-shadow"],
        boxShadow: `0 0 10px ${vars["--vote-theme-glow"]}, 0 0 0 2px ${vars["--vote-theme-outline"]}`,
      };
    },
  },
  watch: {
    selectedThemeSourceKey: {
      immediate: true,
      handler() {
        this.refreshSelectedAutoThemeColor();
      },
    },
  },
  created() {
    this.probeProjectFileApi();
  },
  methods: {
    getRoleIconUrl(role) {
      return resolveRoleIconUrl(role);
    },
    getRoleAvatarStyle(role) {
      const url = resolveRoleIconUrl(role);
      return url ? { backgroundImage: `url(${url})` } : {};
    },
    getTabCount(tabId) {
      return this.editions.filter((ed) => matchesEditionTab(ed, tabId)).length;
    },
    getEditionRoleCount(edition) {
      if (!edition) return 0;
      if (
        BUILTIN_AUTO_ROLE_EDITION_IDS.includes(edition.id) &&
        (!edition.roles || !edition.roles.length)
      ) {
        return ALL_ROLES.filter((r) => r.edition === edition.id).length;
      }
      return Array.isArray(edition.roles) ? edition.roles.length : 0;
    },
    openEditionDetail(editionId, tab = "meta") {
      this.selectedId = editionId;
      this.detailTab = tab;
      this.roleSearchQuery = "";
      this.roleTeamFilter = "all";
      this.onlySelectedRoles = false;
      this.viewMode = "detail";
    },
    backToGallery() {
      this.viewMode = "gallery";
    },
    stepEdition(delta) {
      const nextIdx = this.currentEditionIndex + delta;
      if (nextIdx < 0 || nextIdx >= this.editions.length) return;
      this.selectedId = this.editions[nextIdx].id;
    },
    selectScriptTab(tabId) {
      this.filterTabId = tabId;
      this.lastScriptTabId = tabId;
    },
    selectEncyclopediaTab(tabId) {
      this.filterTabId = "encyclopedia";
      this.encyclopediaTabId = tabId;
    },
    switchSidebarModule(moduleName) {
      if (moduleName === "encyclopedia") {
        this.filterTabId = "encyclopedia";
        return;
      }
      const fallback = this.tabs.some((tab) => tab.id === this.lastScriptTabId)
        ? this.lastScriptTabId
        : "all";
      this.filterTabId = fallback;
    },
    resetGalleryFilters() {
      this.searchQuery = "";
      this.filterTabId = "all";
    },
    toggleGalleryEditMode() {
      this.isGalleryEditMode = !this.isGalleryEditMode;
      if (!this.isGalleryEditMode) {
        this.draggingId = "";
        this.dragOverId = "";
      }
    },
    onCardDragStart(editionId, event) {
      if (!this.canReorder) return;
      this.draggingId = editionId;
      this.dragOverId = "";
      if (event && event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        try {
          event.dataTransfer.setData("text/plain", editionId);
        } catch (e) {
          // ignore
        }
      }
    },
    onCardDragOver(editionId, event) {
      if (!this.canReorder || !this.draggingId) return;
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "move";
      }
      if (this.dragOverId !== editionId) {
        this.dragOverId = editionId;
      }
    },
    onCardDragLeave(editionId) {
      if (this.dragOverId === editionId) {
        this.dragOverId = "";
      }
    },
    onCardDrop(targetId, event) {
      if (!this.canReorder || !this.draggingId) return;
      event.preventDefault();
      const sourceId = this.draggingId;
      this.draggingId = "";
      this.dragOverId = "";
      if (!sourceId || sourceId === targetId) return;

      const fromIdx = this.editions.findIndex((e) => e.id === sourceId);
      const toIdx = this.editions.findIndex((e) => e.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return;

      const next = this.editions.slice();
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      this.editions = next;
      this.persistChanges();
    },
    onCardDragEnd() {
      this.draggingId = "";
      this.dragOverId = "";
    },
    isBuiltinOfficial(editionId) {
      return BUILTIN_OFFICIAL_EDITION_IDS.includes(editionId);
    },
    getCoverUrl(edition) {
      if (edition && edition.coverImage) {
        return edition.coverImage;
      }
      if (edition && edition.id) {
        try {
          return require("../../../src/assets/editions/" + edition.id + ".png");
        } catch (e) {
          // fallback below
        }
      }
      return require("../../../src/assets/editions/custom.png");
    },
    refreshSelectedAutoThemeColor() {
      if (!this.selectedEdition) {
        this.autoThemeColor = DEFAULT_EDITION_THEME_COLOR;
        return;
      }
      const coverUrl = this.getCoverUrl(this.selectedEdition);
      if (!coverUrl) {
        this.autoThemeColor = DEFAULT_EDITION_THEME_COLOR;
        return;
      }
      const reqId = ++this.autoThemeReqId;
      extractThemeColorFromImageUrl(coverUrl).then((hex) => {
        if (reqId === this.autoThemeReqId) {
          this.autoThemeColor = hex || DEFAULT_EDITION_THEME_COLOR;
        }
      });
    },
    onThemeColorPicked(rawValue) {
      const normalized = normalizeHexColor(rawValue);
      if (normalized) {
        this.updateField("themeColor", normalized);
      }
    },
    persistChanges() {
      const saved = saveEditionsConfig({
        editions: this.editions,
        tabs: this.tabs,
      });
      this.editions = saved.editions;
      this.tabs = saved.tabs;
      this.hasLocalChanges = true;
    },
    async probeProjectFileApi() {
      try {
        const res = await fetch(EDITIONS_API_ENDPOINT, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.available && data.config) {
          this.fileSyncAvailable = true;
          this.projectFilePath = data.filePath || "src/editions.json";
          this.projectSnapshot = serializeComparable(
            data.config.editions,
            data.config.tabs,
          );
        }
      } catch (e) {
        this.fileSyncAvailable = false;
      }
    },
    async saveToProjectFile() {
      if (!this.fileSyncAvailable || this.isSavingToProject) return;
      this.isSavingToProject = true;
      try {
        const res = await fetch(EDITIONS_API_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            config: {
              editions: this.editions,
              tabs: this.tabs,
            },
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "写入失败");
        }
        const saved = saveEditionsConfig(data.config);
        this.editions = saved.editions;
        this.tabs = saved.tabs;
        this.projectSnapshot = serializeComparable(saved.editions, saved.tabs);
        const coverMsg =
          data.savedCovers && data.savedCovers.length
            ? `，落盘 ${data.savedCovers.length} 张封面`
            : "";
        const failMsg =
          data.failedCovers && data.failedCovers.length
            ? `（${data.failedCovers.length} 张外链封面下载失败）`
            : "";
        this.$emit("toast", {
          message: `已写入 ${data.filePath}${coverMsg}${failMsg}`,
          type: "success",
        });
      } catch (err) {
        this.$emit("toast", {
          message: `保存失败：${err.message}`,
          type: "error",
        });
      } finally {
        this.isSavingToProject = false;
      }
    },
    mutateSelectedEdition(mutator) {
      const idx = this.editions.findIndex((e) => e.id === this.selectedId);
      if (idx === -1) return;
      const copy = JSON.parse(JSON.stringify(this.editions[idx]));
      mutator(copy);
      const next = this.editions.slice();
      next.splice(idx, 1, copy);
      this.editions = next;
      this.persistChanges();
    },
    updateField(key, value) {
      this.mutateSelectedEdition((ed) => {
        if (value === "" || value === null || value === undefined) {
          delete ed[key];
        } else {
          ed[key] = value;
        }
      });
    },
    updateNumberField(key, rawValue) {
      const num = Number(rawValue);
      this.mutateSelectedEdition((ed) => {
        if (!rawValue || !Number.isFinite(num) || num <= 0) {
          delete ed[key];
        } else {
          ed[key] = Math.round(num);
        }
      });
    },
    onTeensyvilleToggle(checked) {
      this.mutateSelectedEdition((ed) => {
        ed.isTeensyville = Boolean(checked);
        if (checked) {
          ed.maxPlayers = 6;
          if (!ed.playerRange || ed.playerRange === "支持7 - 15") {
            ed.playerRange = "支持5 - 6";
          }
        }
      });
    },
    onEditionIdChange(rawValue) {
      const nextId = String(rawValue || "")
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, "");
      if (!nextId || !this.selectedEdition) return;
      if (nextId === this.selectedEdition.id) return;
      if (this.editions.some((e) => e.id === nextId)) {
        this.$emit("toast", {
          message: `剧本 ID "${nextId}" 已存在`,
          type: "error",
        });
        return;
      }
      this.mutateSelectedEdition((ed) => {
        ed.id = nextId;
      });
      this.selectedId = nextId;
    },
    toggleEditionTab(tabId) {
      this.mutateSelectedEdition((ed) => {
        const current = getEditionTabIds(ed);
        const set = new Set(current);
        if (set.has(tabId)) {
          set.delete(tabId);
        } else {
          set.add(tabId);
        }
        ed.tabs = Array.from(set);
      });
    },
    onCoverFileSelected(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (file.size > 4 * 1024 * 1024) {
        this.$emit("toast", {
          message: "图片不能超过 4MB",
          type: "error",
        });
        event.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        this.updateField("coverImage", reader.result);
        this.$emit("toast", {
          message: "封面已更新",
          type: "success",
        });
        event.target.value = "";
      };
      reader.readAsDataURL(file);
    },
    getScriptImageValue(side) {
      if (
        !this.selectedEdition ||
        !this.selectedEdition.scriptImages ||
        typeof this.selectedEdition.scriptImages[side] !== "string"
      ) {
        return "";
      }
      return this.selectedEdition.scriptImages[side].trim();
    },
    getScriptImagePreviewUrl(side) {
      return resolveScriptImageUrl(this.getScriptImageValue(side));
    },
    triggerScriptImageUpload(side) {
      const refTarget = this.$refs[`scriptImageInput_${side}`];
      const inputEl = Array.isArray(refTarget) ? refTarget[0] : refTarget;
      if (inputEl && typeof inputEl.click === "function") {
        inputEl.click();
      }
    },
    updateScriptImage(side, value) {
      const trimmed = typeof value === "string" ? value.trim() : "";
      this.mutateSelectedEdition((ed) => {
        const nextImages = {
          ...(ed.scriptImages && typeof ed.scriptImages === "object"
            ? ed.scriptImages
            : {}),
        };
        if (trimmed) {
          nextImages[side] = trimmed;
        } else {
          delete nextImages[side];
        }
        if (nextImages.back || nextImages.front) {
          ed.scriptImages = nextImages;
        } else {
          delete ed.scriptImages;
        }
      });
    },
    onScriptImageFileSelected(side, event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        this.$emit("toast", {
          message: "剧本图不能超过 10MB",
          type: "error",
        });
        event.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        this.updateScriptImage(side, reader.result);
        this.$emit("toast", {
          message: side === "back" ? "剧本反面图已更新" : "剧本正面图已更新",
          type: "success",
        });
        event.target.value = "";
      };
      reader.readAsDataURL(file);
    },
    toggleRole(roleId) {
      this.mutateSelectedEdition((ed) => {
        const list = Array.isArray(ed.roles) ? ed.roles.slice() : [];
        const idx = list.indexOf(roleId);
        if (idx > -1) {
          list.splice(idx, 1);
        } else {
          list.push(roleId);
        }
        ed.roles = list;
      });
    },
    removeAllUnknownRoles() {
      this.mutateSelectedEdition((ed) => {
        ed.roles = (ed.roles || []).filter((id) => ROLE_MAP.has(id));
      });
      this.$emit("toast", { message: "已移除未收录角色 ID", type: "success" });
    },
    toggleFabled(fabledId) {
      this.mutateSelectedEdition((ed) => {
        const list = Array.isArray(ed.fabled) ? ed.fabled.slice() : [];
        const idx = list.indexOf(fabledId);
        if (idx > -1) {
          list.splice(idx, 1);
        } else {
          list.push(fabledId);
        }
        ed.fabled = list;
      });
    },
    addJinx() {
      this.mutateSelectedEdition((ed) => {
        const list = Array.isArray(ed.jinxes) ? ed.jinxes.slice() : [];
        list.push("");
        ed.jinxes = list;
      });
    },
    updateJinx(index, value) {
      this.mutateSelectedEdition((ed) => {
        const list = Array.isArray(ed.jinxes) ? ed.jinxes.slice() : [];
        list[index] = value;
        ed.jinxes = list;
      });
    },
    removeJinx(index) {
      this.mutateSelectedEdition((ed) => {
        const list = Array.isArray(ed.jinxes) ? ed.jinxes.slice() : [];
        list.splice(index, 1);
        ed.jinxes = list;
      });
    },
    moveEdition(editionId, delta) {
      const idx = this.editions.findIndex((e) => e.id === editionId);
      const targetIdx = idx + delta;
      if (idx === -1 || targetIdx < 0 || targetIdx >= this.editions.length) {
        return;
      }
      const next = this.editions.slice();
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      this.editions = next;
      this.persistChanges();
    },
    toggleEditionHidden(editionId) {
      const idx = this.editions.findIndex((e) => e.id === editionId);
      if (idx === -1) return;
      const next = this.editions.slice();
      const copy = { ...next[idx], hidden: !next[idx].hidden };
      if (!copy.hidden) delete copy.hidden;
      next.splice(idx, 1, copy);
      this.editions = next;
      this.persistChanges();
    },
    generateUniqueId(base = "custom_script", excludeId = "") {
      const cleanBase =
        String(base || "custom_script")
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "") || "custom_script";
      let candidate = cleanBase;
      let counter = 2;
      while (
        this.editions.some((e) => e.id !== excludeId && e.id === candidate)
      ) {
        candidate = `${cleanBase}_${counter}`;
        counter += 1;
      }
      return candidate;
    },
    createNewEdition() {
      const id = this.generateUniqueId("script");
      const created = normalizeEdition({
        id,
        name: "新剧本",
        author: "",
        description: "",
        playerRange: "支持7 - 15",
        level: "进阶",
        roles: [],
        isOfficial: false,
        tabs: ["featured"],
      });
      this.editions = [...this.editions, created];
      this.filterTabId = "all";
      this.searchQuery = "";
      this.persistChanges();
      this.openEditionDetail(created.id, "meta");
      this.$emit("toast", { message: "已创建空白剧本", type: "success" });
    },
    duplicateSelectedEdition() {
      if (!this.selectedEdition) return;
      const id = this.generateUniqueId(`${this.selectedEdition.id}_copy`);
      const copy = JSON.parse(JSON.stringify(this.selectedEdition));
      copy.id = id;
      copy.name = `${copy.name}（副本）`;
      copy.isOfficial = false;
      if (this.isAutoRoleEdition) {
        copy.roles = ALL_ROLES.filter(
          (r) => r.edition === this.selectedEdition.id,
        ).map((r) => r.id);
      }
      this.editions = [...this.editions, copy];
      this.selectedId = copy.id;
      this.persistChanges();
      this.$emit("toast", { message: "已复制剧本副本", type: "success" });
    },
    deleteSelectedEdition() {
      if (
        !this.selectedEdition ||
        this.isBuiltinOfficial(this.selectedEdition.id)
      ) {
        return;
      }
      if (!window.confirm(`确定删除剧本「${this.selectedEdition.name}」吗？`)) {
        return;
      }
      const next = this.editions.filter((e) => e.id !== this.selectedId);
      this.editions = next;
      this.selectedId = next[0] ? next[0].id : "";
      this.viewMode = "gallery";
      this.persistChanges();
      this.$emit("toast", { message: "已删除剧本", type: "success" });
    },
    openTabsModal() {
      this.newTabLabel = "";
      this.showTabsModal = true;
    },
    renameTab(tabId, label) {
      const next = this.tabs.map((tab) =>
        tab.id === tabId ? { ...tab, label } : tab,
      );
      this.tabs = normalizeEditionTabs(next);
      this.persistChanges();
    },
    moveTab(tabId, delta) {
      const idx = this.tabs.findIndex((t) => t.id === tabId);
      const targetIdx = idx + delta;
      if (idx <= 0 || targetIdx <= 0 || targetIdx >= this.tabs.length) return;
      const next = this.tabs.slice();
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      this.tabs = next;
      this.persistChanges();
    },
    toggleTabHidden(tabId) {
      if (tabId === "all") return;
      this.tabs = this.tabs.map((tab) =>
        tab.id === tabId ? { ...tab, hidden: !tab.hidden } : tab,
      );
      this.persistChanges();
    },
    deleteTab(tabId) {
      const target = this.tabs.find((t) => t.id === tabId);
      if (!target || target.isBuiltin) return;
      this.tabs = this.tabs.filter((t) => t.id !== tabId);
      this.editions = this.editions.map((ed) => {
        if (!Array.isArray(ed.tabs)) return ed;
        return {
          ...ed,
          tabs: ed.tabs.filter((id) => id !== tabId),
        };
      });
      if (this.filterTabId === tabId) {
        this.filterTabId = "all";
      }
      this.persistChanges();
    },
    addCustomTab() {
      const label = this.newTabLabel.trim();
      if (!label) return;
      const id = `tab_${Date.now().toString(36)}`;
      this.tabs = [
        ...this.tabs,
        {
          id,
          label,
          isBuiltin: false,
        },
      ];
      this.newTabLabel = "";
      this.persistChanges();
      this.$emit("toast", {
        message: `已新增分类「${label}」`,
        type: "success",
      });
    },
    openImportModal() {
      this.importRawText = "";
      this.importError = "";
      this.importPreview = null;
      this.importKeepUnknown = false;
      this.showImportModal = true;
    },
    closeImportModal() {
      this.showImportModal = false;
    },
    onImportFileSelected(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        this.importRawText = String(reader.result || "");
        this.parseImportPreview();
        event.target.value = "";
      };
      reader.readAsText(file);
    },
    parseImportPreview() {
      this.importError = "";
      this.importPreview = null;
      const raw = this.importRawText.trim();
      if (!raw) return;

      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (e) {
        this.importError = `JSON 解析失败：${e.message}`;
        return;
      }

      if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.editions)) {
        this.importPreview = {
          kind: "full-config",
          editions: parsed.editions,
          tabs: Array.isArray(parsed.tabs) ? parsed.tabs : this.tabs,
        };
        return;
      }

      if (Array.isArray(parsed)) {
        let meta = {};
        const matchedRoles = [];
        const matchedFabled = [];
        const unknownIds = [];
        const seenRoles = new Set();
        const seenFabled = new Set();
        const seenUnknown = new Set();

        parsed.forEach((entry) => {
          if (typeof entry === "string") {
            const resolvedRole =
              ROLE_NORMALIZED_MAP.get(entry.toLowerCase()) ||
              ROLE_NORMALIZED_MAP.get(normalizeRoleId(entry));
            const resolvedFabled =
              FABLED_NORMALIZED_MAP.get(entry.toLowerCase()) ||
              FABLED_NORMALIZED_MAP.get(normalizeRoleId(entry));
            if (resolvedRole) {
              if (!seenRoles.has(resolvedRole)) {
                seenRoles.add(resolvedRole);
                matchedRoles.push(resolvedRole);
              }
            } else if (resolvedFabled) {
              if (!seenFabled.has(resolvedFabled)) {
                seenFabled.add(resolvedFabled);
                matchedFabled.push(resolvedFabled);
              }
            } else if (entry.trim() && !seenUnknown.has(entry.trim())) {
              seenUnknown.add(entry.trim());
              unknownIds.push(entry.trim());
            }
          } else if (entry && typeof entry === "object") {
            if (entry.id === "_meta") {
              meta = entry;
            } else if (entry.id) {
              const rawId = String(entry.id);
              const resolvedRole =
                ROLE_NORMALIZED_MAP.get(rawId.toLowerCase()) ||
                ROLE_NORMALIZED_MAP.get(normalizeRoleId(rawId));
              const resolvedFabled =
                FABLED_NORMALIZED_MAP.get(rawId.toLowerCase()) ||
                FABLED_NORMALIZED_MAP.get(normalizeRoleId(rawId));
              if (resolvedRole) {
                if (!seenRoles.has(resolvedRole)) {
                  seenRoles.add(resolvedRole);
                  matchedRoles.push(resolvedRole);
                }
              } else if (resolvedFabled) {
                if (!seenFabled.has(resolvedFabled)) {
                  seenFabled.add(resolvedFabled);
                  matchedFabled.push(resolvedFabled);
                }
              } else if (!seenUnknown.has(rawId)) {
                seenUnknown.add(rawId);
                unknownIds.push(rawId);
              }
            }
          }
        });

        const targetEdition =
          this.viewMode === "detail" &&
          this.selectedEdition &&
          !this.isBuiltinOfficial(this.selectedEdition.id)
            ? this.selectedEdition
            : null;
        const rawMetaId =
          meta.id && meta.id !== "_meta" ? String(meta.id).trim() : "";
        const nextId = rawMetaId
          ? this.generateUniqueId(
              rawMetaId,
              targetEdition ? targetEdition.id : "",
            )
          : targetEdition
          ? targetEdition.id
          : this.generateUniqueId("imported");
        const edition = normalizeEdition({
          ...(targetEdition || {}),
          id: nextId,
          name:
            meta.name || (targetEdition && targetEdition.name) || "导入剧本",
          author:
            meta.author !== undefined
              ? meta.author
              : targetEdition
              ? targetEdition.author
              : "",
          version:
            meta.version !== undefined && meta.version !== null
              ? String(meta.version).trim()
              : targetEdition
              ? targetEdition.version || ""
              : "",
          description:
            meta.description !== undefined
              ? meta.description
              : targetEdition
              ? targetEdition.description
              : "",
          playerRange:
            (targetEdition && targetEdition.playerRange) || "支持7 - 15",
          level: (targetEdition && targetEdition.level) || "进阶",
          roles: matchedRoles,
          fabled: matchedFabled,
          coverImage:
            meta.logo || (targetEdition && targetEdition.coverImage) || "",
          isOfficial: false,
          tabs:
            targetEdition &&
            Array.isArray(targetEdition.tabs) &&
            targetEdition.tabs.length
              ? targetEdition.tabs
              : ["featured"],
        });

        this.importPreview = {
          kind: "script",
          edition,
          matchedRoles,
          matchedFabled,
          unknownIds,
        };
        return;
      }

      this.importError = "不支持的 JSON 结构";
    },
    confirmImport() {
      if (!this.importPreview) return;
      if (this.importPreview.kind === "full-config") {
        const saved = saveEditionsConfig({
          editions: this.importPreview.editions,
          tabs: this.importPreview.tabs,
        });
        this.editions = saved.editions;
        this.tabs = saved.tabs;
        this.hasLocalChanges = true;
        this.selectedId = saved.editions[0] ? saved.editions[0].id : "";
        this.viewMode = "gallery";
        this.closeImportModal();
        this.$emit("toast", {
          message: `已导入 ${saved.editions.length} 个剧本`,
          type: "success",
        });
        return;
      }

      const nextEdition = JSON.parse(
        JSON.stringify(this.importPreview.edition),
      );
      if (this.importKeepUnknown && this.importPreview.unknownIds.length) {
        nextEdition.roles = [
          ...nextEdition.roles,
          ...this.importPreview.unknownIds,
        ];
      }
      const targetIdx =
        this.viewMode === "detail" &&
        this.selectedEdition &&
        !this.isBuiltinOfficial(this.selectedEdition.id)
          ? this.editions.findIndex((e) => e.id === this.selectedEdition.id)
          : -1;
      if (targetIdx !== -1) {
        const next = this.editions.slice();
        next.splice(targetIdx, 1, nextEdition);
        this.editions = next;
      } else {
        this.editions = [...this.editions, nextEdition];
      }
      this.filterTabId = "all";
      this.searchQuery = "";
      this.persistChanges();
      this.closeImportModal();
      this.openEditionDetail(nextEdition.id, "meta");
      this.$emit("toast", {
        message: `已导入「${nextEdition.name}」`,
        type: "success",
      });
    },
    exportConfigJson() {
      const payload = {
        version: 1,
        updatedAt: new Date().toISOString(),
        editions: this.editions,
        tabs: this.tabs,
      };
      const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "botc-editions-config.json";
      a.click();
      URL.revokeObjectURL(url);
    },
  },
};
</script>

<style scoped lang="scss">
/* Inspired by clocktower-wiki.gstonegames.com (Gstone BotC Wiki Parchment Theme) */
$paper-bg: #f1ebe0;
$panel-bg: rgba(225, 214, 195, 0.72);
$panel-solid: #e4dac8;
$panel-active: #e2d4bc;
$input-bg: #f5efe3;
$pre-bg: #ecdfcb;

$brown-dark: #4e3c0f;
$brown-accent: #795d18;
$gold-rule: #8f7127;
$sepia-rule: #bba98c;
$sepia-soft: #d2c5ae;

$ink: #222222;
$ink-sub: #555555;
$ink-muted: #766a54;

$crimson: #9b2c2c;
$crimson-bg: rgba(155, 44, 44, 0.1);
$sage: #2d6646;

$serif: "Merriweather", "Noto Serif SC", "Songti SC", "STSong", Georgia, serif;

$team-townsfolk: #235fa8;
$team-outsider: #197687;
$team-minion: #b8521e;
$team-demon: #a92834;
$team-traveler: #653fa8;
$team-fabled: #8f6415;

@mixin wiki-scrollbar {
  scrollbar-width: thin;
  scrollbar-color: rgba($brown-accent, 0.35) transparent;

  &::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba($brown-accent, 0.3);
    border-radius: 3px;

    &:hover {
      background: rgba($brown-dark, 0.52);
    }
  }
}

.wiki-archive {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: $ink;
  color-scheme: light;
  position: relative;
  /* Warm mottled antique paper canvas */
  background-color: $paper-bg;
  background-image: radial-gradient(
      ellipse at 18% 12%,
      rgba(196, 179, 148, 0.24) 0%,
      transparent 52%
    ),
    radial-gradient(
      ellipse at 82% 24%,
      rgba(187, 169, 140, 0.2) 0%,
      transparent 48%
    ),
    radial-gradient(
      ellipse at 45% 88%,
      rgba(196, 179, 148, 0.22) 0%,
      transparent 55%
    ),
    repeating-linear-gradient(
      0deg,
      rgba(121, 93, 24, 0.015) 0px,
      rgba(121, 93, 24, 0.015) 1px,
      transparent 1px,
      transparent 4px
    );
}

/* Classic Wiki 2-column parchment sheets with clear gutter */
.wiki-layout {
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  max-width: 1460px;
  margin: 0 auto;
  padding: 18px 26px 20px;
  display: grid;
  grid-template-columns: 224px minmax(0, 1fr);
  gap: 22px;

  &.detail-mode {
    grid-template-columns: 268px minmax(0, 1fr);
  }
}

/* ==================== LEFT SIDEBAR (#sidebar) ==================== */
.wiki-sidebar {
  position: relative;
  min-height: 0;
  overflow-y: auto;
  background-color: $panel-bg;
  background-image: url("./assets/wiki-flower-bl.png");
  background-repeat: no-repeat;
  background-position: left bottom;
  background-size: 132px auto;
  border-left: 1px solid $sepia-soft;
  border-right: 1px solid $sepia-soft;
  border-top: 1px solid rgba($sepia-rule, 0.55);
  border-bottom: 1px solid rgba($sepia-rule, 0.55);
  padding: 16px 14px 56px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  @include wiki-scrollbar;
}

.sidebar-mobile-bar {
  display: none;
}

.sidebar-section {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sidebar-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 6px 5px;
  border-bottom: 1px solid $sepia-rule;
  font-size: 13px;
  font-weight: 700;
  color: $brown-dark;
  letter-spacing: 0.03em;
}

.sidebar-inline-link {
  border: none;
  background: transparent;
  color: $brown-accent;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  padding: 0;

  &:hover {
    color: $brown-dark;
    text-decoration: underline;
  }
}

.sidebar-label-meta {
  font-size: 11.5px;
  font-weight: 500;
  color: $ink-muted;
  font-variant-numeric: tabular-nums;
}

.sidebar-nav-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sidebar-link {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 8px;
  border: none;
  border-left: 3px solid transparent;
  background: transparent;
  color: $ink-sub;
  font: inherit;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
  transition:
    background 0.14s ease,
    color 0.14s ease;

  &:hover {
    background: rgba(255, 252, 245, 0.45);
    color: $brown-dark;
  }

  &.active {
    background: $panel-active;
    border-left-color: $gold-rule;
    color: $brown-dark;
    font-weight: 700;

    .sidebar-count {
      color: $brown-dark;
      font-weight: 700;
    }
  }

  &.is-hidden {
    opacity: 0.58;
  }
}

.sidebar-link-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-hidden-icon {
  font-size: 10.5px;
  color: $ink-muted;
}

.sidebar-count {
  font-style: normal;
  font-size: 11.5px;
  color: $ink-muted;
  font-variant-numeric: tabular-nums;
}

.sidebar-actions {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-top: 2px;
}

/* ==================== BUTTONS & INPUTS ==================== */
.wiki-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 31px;
  padding: 4px 12px;
  border-radius: 4px;
  border: 1px solid $sepia-rule;
  background: rgba(255, 250, 240, 0.42);
  color: $brown-accent;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.14s ease;

  &.block {
    width: 100%;
    justify-content: flex-start;
    padding: 6px 11px;
  }

  &.icon-only {
    width: 28px;
    height: 28px;
    min-height: 28px;
    padding: 0;
    font-size: 13px;
  }

  &:hover:not(:disabled) {
    background: $panel-active;
    border-color: $gold-rule;
    color: $brown-dark;
  }

  &:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  &.primary {
    background: $brown-accent;
    border-color: $brown-dark;
    color: #fbf7ef;
    font-weight: 600;

    &:hover:not(:disabled) {
      background: $brown-dark;
      color: #ffffff;
    }
  }

  &.highlight {
    background: $gold-rule;
    border-color: $brown-dark;
    color: #fffdf7;
    font-weight: 600;

    &:hover:not(:disabled) {
      background: $brown-dark;
    }
  }

  &.danger {
    color: $crimson;
    border-color: rgba($crimson, 0.38);

    &:hover:not(:disabled) {
      background: $crimson-bg;
      border-color: $crimson;
      color: $crimson;
    }
  }
}

.wiki-module-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 30px;
  padding: 3px 11px;
  border-radius: 4px;
  border: 1px solid $sepia-rule;
  background: transparent;
  color: $brown-accent;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.14s ease;

  em {
    font-style: normal;
    font-size: 11px;
    opacity: 0.78;
  }

  &:hover {
    background: rgba(226, 212, 188, 0.55);
    border-color: $gold-rule;
    color: $brown-dark;
  }

  &.active {
    background: $panel-active;
    border-color: $gold-rule;
    color: $brown-dark;
    font-weight: 700;
  }
}

.wiki-icon-btn {
  width: 26px;
  height: 26px;
  border-radius: 3px;
  border: 1px solid transparent;
  background: transparent;
  color: $brown-accent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11.5px;
  cursor: pointer;
  transition: all 0.14s ease;

  &:hover:not(:disabled) {
    background: $panel-active;
    border-color: $sepia-rule;
    color: $brown-dark;
  }

  &.active {
    background: $panel-active;
    border-color: $gold-rule;
    color: $brown-dark;
  }

  &.danger:hover:not(:disabled) {
    background: $crimson-bg;
    border-color: rgba($crimson, 0.45);
    color: $crimson;
  }

  &:disabled {
    opacity: 0.28;
    cursor: not-allowed;
  }
}

.wiki-text-link {
  border: none;
  background: transparent;
  color: $brown-accent;
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 4px;

  &:hover {
    color: $brown-dark;
    text-decoration: underline;
  }

  &.danger {
    color: $crimson;
  }
}

.sheet-gallery-controls {
  flex: 1 1 280px;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.sheet-header-tools {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.wiki-edit-switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 28px;
  padding: 0 11px 0 7px;
  border-radius: 14px;
  border: 1px solid $sepia-rule;
  background: rgba(255, 250, 240, 0.35);
  color: $brown-accent;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;

  &:hover {
    background: $panel-active;
    border-color: $gold-rule;
    color: $brown-dark;
  }

  .switch-track {
    position: relative;
    width: 30px;
    height: 16px;
    border-radius: 999px;
    background: rgba($sepia-rule, 0.72);
    transition: background 0.18s ease;
    flex-shrink: 0;
  }

  .switch-thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #fbf7ef;
    box-shadow: 0 1px 2px rgba(45, 32, 10, 0.25);
    transition: transform 0.18s ease;
  }

  &.active {
    background: $panel-active;
    border-color: $gold-rule;
    color: $brown-dark;

    .switch-track {
      background: $brown-accent;
    }

    .switch-thumb {
      transform: translateX(14px);
    }
  }
}

/* Signature Gstone Wiki pill search input */
.wiki-search-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 28px;
  padding: 0 11px;
  border-radius: 14px;
  border: 1px solid $brown-accent;
  background: rgba(255, 250, 240, 0.25);
  color: $brown-accent;
  min-width: 210px;

  &:focus-within {
    background: rgba(255, 252, 246, 0.72);
    border-color: $brown-dark;
  }

  input {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    color: $brown-dark;
    font: inherit;
    font-size: 12.5px;
    outline: none;

    &::placeholder {
      color: rgba($brown-accent, 0.72);
    }
  }

  .clear-btn {
    border: none;
    background: transparent;
    color: $brown-accent;
    cursor: pointer;
    padding: 0;

    &:hover {
      color: $brown-dark;
    }
  }
}

.wiki-tag {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 2px;
  font-size: 10.5px;
  font-weight: 700;

  &.official {
    background: rgba(244, 236, 220, 0.92);
    border: 1px solid $gold-rule;
    color: $brown-dark;
  }

  &.teensy {
    background: rgba(235, 244, 238, 0.94);
    border: 1px solid $sage;
    color: $sage;
  }

  &.hidden,
  &.muted {
    background: rgba(58, 49, 34, 0.82);
    border: 1px solid rgba(255, 255, 255, 0.22);
    color: #f3ede1;
  }
}

/* ==================== MAIN PARCHMENT SHEET (#p-cactions) ==================== */
.wiki-main {
  position: relative;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background-color: $panel-bg;
  background-image: url("./assets/wiki-flower-tr.png"),
    url("./assets/wiki-flower-br.png");
  background-repeat: no-repeat, no-repeat;
  background-position:
    right top,
    right bottom;
  background-size:
    185px auto,
    195px auto;
  border-left: 1px solid $sepia-soft;
  border-right: 1px solid $sepia-soft;
  border-top: 1px solid rgba($sepia-rule, 0.55);
  border-bottom: 1px solid rgba($sepia-rule, 0.55);
  overflow: hidden;
}

.wiki-sheet-header {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 18px 26px 12px;
  border-bottom: 1px solid $sepia-rule;
  flex-shrink: 0;
}

.sheet-title-group {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;

  h1 {
    margin: 0;
    font-family: $serif;
    font-size: 28px;
    font-weight: 600;
    color: $brown-dark;
    line-height: 1.2;
  }
}

.sheet-meta-count {
  font-size: 12.5px;
  color: $ink-muted;

  &.dirty {
    color: $gold-rule;
    font-weight: 600;
  }
}

.wiki-id-code {
  font-size: 12px;
  padding: 2px 7px;
  border-radius: 3px;
  background: $pre-bg;
  border: 1px solid $sepia-rule;
  color: $brown-accent;
}

.wiki-version-badge {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.3;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(180, 134, 44, 0.14);
  border: 1px solid rgba(180, 134, 44, 0.45);
  color: $gold-rule;
  white-space: nowrap;
}

.detail-header-actions {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.wiki-sheet-body {
  position: relative;
  z-index: 1;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 26px 32px;
  @include wiki-scrollbar;
}

.wiki-empty {
  min-height: 240px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: $ink-muted;
}

/* ==================== WIKI GALLERY GRID ==================== */
.wiki-gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 20px 18px;
}

.wiki-tome-item {
  display: flex;
  flex-direction: column;
  padding: 8px;
  border: none;
  background: transparent;
  cursor: pointer;
  transition: background 0.16s ease;

  &.is-editing {
    .tome-drag-grip {
      opacity: 0.92;
    }
  }

  &:hover {
    background: rgba(246, 239, 226, 0.45);

    .tome-name {
      color: $brown-dark;
    }

    .tome-drag-grip {
      opacity: 1;
    }
  }

  &.is-hidden {
    opacity: 0.55;
  }

  &.is-dragging {
    opacity: 0.4;
  }

  &.is-drag-over {
    background: $panel-active;
    outline: 1px dashed $gold-rule;
  }
}

.tome-plate {
  position: relative;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  border: none;
  background: transparent;
}

.tome-cover {
  position: absolute;
  inset: 4px 6px;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
  transition: transform 0.28s ease;

  .wiki-tome-item:hover & {
    transform: scale(1.03);
  }
}

.tome-plate-badges {
  position: absolute;
  top: 6px;
  left: 6px;
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  z-index: 2;
}

.tome-drag-grip {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 24px;
  height: 24px;
  border-radius: 3px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(241, 235, 224, 0.9);
  border: 1px solid $sepia-rule;
  color: $brown-dark;
  font-size: 11px;
  cursor: grab;
  opacity: 0;
  transition: opacity 0.15s ease;
  z-index: 2;
}

.tome-caption {
  padding-top: 9px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.tome-caption-top {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
}

.tome-name {
  margin: 0;
  font-family: $serif;
  font-size: 15.5px;
  font-weight: 700;
  color: $brown-dark;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tome-role-num {
  grid-column: 3;
  justify-self: end;
  font-size: 11.5px;
  color: $brown-accent;
  white-space: nowrap;
}

.tome-sub {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 2px 5px;
  font-size: 12px;
  color: $ink-sub;
  text-align: center;
}

.tome-actions-row {
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px solid rgba($sepia-rule, 0.55);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.tome-id {
  font-size: 11px;
  color: $ink-muted;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tome-quick-btns {
  display: flex;
  align-items: center;
  gap: 2px;
}

/* ==================== DETAIL SIDEBAR ==================== */
.detail-sidebar {
  gap: 14px;
}

.back-link-btn {
  justify-content: center !important;
  font-weight: 600;
}

.detail-cover-box {
  position: relative;
  aspect-ratio: 16 / 10;
  border: none;
  background: transparent;
  overflow: hidden;
  flex-shrink: 0;
}

.detail-cover-img {
  position: absolute;
  inset: 4px 6px;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
}

.detail-side-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.side-meta-name {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-family: $serif;
  font-size: 16px;
  font-weight: 700;
  color: $brown-dark;
}

.side-meta-sub {
  font-size: 12px;
  color: $ink-sub;
}

.side-meta-desc {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.55;
  color: $ink-muted;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.roster-meter {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 5px;
}

.meter-cell {
  padding: 6px 2px;
  border: 1px solid $sepia-rule;
  background: rgba(246, 239, 226, 0.65);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;

  .meter-label {
    font-size: 10.5px;
    color: $ink-sub;
  }

  .meter-value {
    font-size: 14.5px;
    font-variant-numeric: tabular-nums;
  }

  &.team-townsfolk {
    border-top: 2px solid $team-townsfolk;
    .meter-value {
      color: $team-townsfolk;
    }
  }
  &.team-outsider {
    border-top: 2px solid $team-outsider;
    .meter-value {
      color: $team-outsider;
    }
  }
  &.team-minion {
    border-top: 2px solid $team-minion;
    .meter-value {
      color: $team-minion;
    }
  }
  &.team-demon {
    border-top: 2px solid $team-demon;
    .meter-value {
      color: $team-demon;
    }
  }
}

.detail-pager {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid $sepia-rule;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pager-index {
  font-size: 12px;
  color: $ink-muted;
  font-variant-numeric: tabular-nums;
}

/* ==================== WIKI ARTICLE FORM & SECTIONS ==================== */
.wiki-article {
  display: flex;
  flex-direction: column;
  gap: 24px;
  max-width: 1060px;
}

.wiki-section {
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.wiki-h2-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  border-bottom: 1px solid $sepia-rule;
  padding-bottom: 5px;

  .wiki-h2 {
    border-bottom: none;
    padding-bottom: 0;
  }
}

.wiki-h2 {
  margin: 0;
  padding-bottom: 5px;
  border-bottom: 1px solid $sepia-rule;
  font-family: $serif;
  font-size: 18px;
  font-weight: 500;
  color: $brown-dark;

  em {
    font-style: normal;
    font-size: 13px;
    color: $ink-muted;
  }

  &.team-townsfolk {
    border-bottom-color: rgba($team-townsfolk, 0.45);
  }
  &.team-outsider {
    border-bottom-color: rgba($team-outsider, 0.45);
  }
  &.team-minion {
    border-bottom-color: rgba($team-minion, 0.45);
  }
  &.team-demon {
    border-bottom-color: rgba($team-demon, 0.45);
  }
  &.team-traveler {
    border-bottom-color: rgba($team-traveler, 0.45);
  }
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px 14px;
}

.wiki-field {
  display: flex;
  flex-direction: column;
  gap: 5px;

  &.full-width {
    width: 100%;
  }

  span {
    font-size: 12.5px;
    font-weight: 600;
    color: $brown-dark;
  }

  input,
  textarea {
    width: 100%;
    padding: 7px 10px;
    border-radius: 3px;
    border: 1px solid $sepia-rule;
    background: $input-bg;
    color: $ink;
    font: inherit;
    font-size: 13.5px;
    outline: none;

    &:focus {
      border-color: $gold-rule;
      background: #fbf8f1;
    }

    &:disabled {
      opacity: 0.6;
      background: rgba(226, 212, 188, 0.5);
      cursor: not-allowed;
    }
  }

  textarea {
    resize: vertical;
    line-height: 1.6;
  }
}

.wiki-input,
.wiki-textarea {
  padding: 7px 10px;
  border-radius: 3px;
  border: 1px solid $sepia-rule;
  background: $input-bg;
  color: $ink;
  font: inherit;
  font-size: 13px;
  outline: none;

  &:focus {
    border-color: $gold-rule;
    background: #fbf8f1;
  }
}

.toggle-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  padding-top: 2px;
}

.wiki-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: $ink;
  cursor: pointer;
  user-select: none;

  input {
    accent-color: $brown-accent;
  }
}

.module-btn-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cover-input-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.theme-color-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin: 12px 0;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid rgba(214, 179, 114, 0.22);
  background: rgba(18, 16, 22, 0.5);
}

.theme-color-label {
  font-size: 13px;
  font-weight: 600;
  color: #ead7b0;
}

.theme-color-picker {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px 5px 7px;
  border-radius: 6px;
  border: 1px solid rgba(214, 179, 114, 0.35);
  background: rgba(12, 11, 16, 0.78);
  cursor: pointer;
  transition: border-color 150ms ease;

  &:hover {
    border-color: rgba(235, 200, 130, 0.72);
  }

  input[type="color"] {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }
}

.theme-color-swatch {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.65);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
}

.theme-color-hex {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  color: #f3e8d2;
  text-transform: uppercase;
}

.theme-color-preview-badge {
  width: 24px;
  height: 24px;
  border-radius: 999px;
  border: 1.5px solid;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 800;
  line-height: 1;
}

.theme-color-source {
  font-size: 12px;
  color: rgba(232, 220, 198, 0.72);
}

.script-images-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.script-image-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid rgba(214, 179, 114, 0.24);
  background: rgba(18, 16, 22, 0.56);
}

.script-image-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.script-image-label {
  font-size: 13px;
  font-weight: 600;
  color: #ead7b0;
}

.script-image-preview-box {
  width: 100%;
  height: 180px;
  border-radius: 8px;
  border: 1px dashed rgba(214, 179, 114, 0.28);
  background: rgba(8, 10, 15, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.script-image-thumb {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.script-image-empty {
  font-size: 12px;
  color: rgba(234, 215, 176, 0.45);
}

@media (max-width: 760px) {
  .script-images-grid {
    grid-template-columns: 1fr;
  }
}

.hidden-input {
  display: none;
}

.cover-url-field {
  flex: 1 1 260px;
  min-width: 0;
}

/* ==================== ROLES ATLAS ==================== */
.wiki-readonly-note {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  align-self: flex-start;
  padding: 5px 12px;
  border: 1px solid $sepia-rule;
  background: $pre-bg;
  color: $brown-dark;
  font-size: 12.5px;
}

.unknown-box {
  padding: 11px 14px;
  border: 1px solid rgba($crimson, 0.45);
  background: $crimson-bg;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.unknown-box-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  color: $crimson;
  font-weight: 600;
}

.unknown-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 3px;
  border: 1px solid rgba($crimson, 0.45);
  background: #fbf5f2;
  color: $crimson;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.atlas-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding-bottom: 12px;
  border-bottom: 1px solid $sepia-rule;
}

.team-filter-pills {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  flex: 1 1 auto;
}

.role-atlas-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 8px;
}

.role-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 9px;
  border-radius: 3px;
  border: 1px solid rgba($sepia-rule, 0.8);
  border-left: 3px solid $sepia-rule;
  background: rgba(246, 239, 226, 0.55);
  color: $ink;
  font: inherit;
  text-align: left;
  transition: all 0.14s ease;

  &.selectable {
    cursor: pointer;

    &:hover {
      background: rgba(249, 244, 234, 0.9);
      border-color: $gold-rule;
    }
  }

  &.selected {
    background: $panel-active;
    border-color: $gold-rule;
  }

  &.team-townsfolk {
    border-left-color: $team-townsfolk;
    &.selected {
      background: rgba($team-townsfolk, 0.13);
      border-color: rgba($team-townsfolk, 0.65);
      .role-check-mark {
        background: $team-townsfolk;
      }
    }
  }
  &.team-outsider {
    border-left-color: $team-outsider;
    &.selected {
      background: rgba($team-outsider, 0.13);
      border-color: rgba($team-outsider, 0.65);
      .role-check-mark {
        background: $team-outsider;
      }
    }
  }
  &.team-minion {
    border-left-color: $team-minion;
    &.selected {
      background: rgba($team-minion, 0.13);
      border-color: rgba($team-minion, 0.65);
      .role-check-mark {
        background: $team-minion;
      }
    }
  }
  &.team-demon {
    border-left-color: $team-demon;
    &.selected {
      background: rgba($team-demon, 0.13);
      border-color: rgba($team-demon, 0.65);
      .role-check-mark {
        background: $team-demon;
      }
    }
  }
  &.team-traveler {
    border-left-color: $team-traveler;
    &.selected {
      background: rgba($team-traveler, 0.13);
      border-color: rgba($team-traveler, 0.65);
      .role-check-mark {
        background: $team-traveler;
      }
    }
  }
  &.team-fabled {
    border-left-color: $team-fabled;
    &.selected {
      background: rgba($team-fabled, 0.16);
      border-color: rgba($team-fabled, 0.72);
      .role-check-mark {
        background: $team-fabled;
      }
    }
  }
}

.role-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  flex-shrink: 0;
  background-color: #f4eee2;
  background-size: 86%;
  background-position: center;
  background-repeat: no-repeat;
  border: 1px solid $sepia-rule;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.avatar-fallback {
  font-size: 12.5px;
  font-weight: 700;
  color: $brown-dark;
}

.role-card-info {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;

  strong {
    font-size: 13px;
    font-weight: 600;
    color: $ink;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  code {
    font-size: 10.5px;
    color: $ink-muted;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.role-check-mark {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: $brown-accent;
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
}

/* ==================== JINXES ==================== */
.jinx-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.jinx-row {
  display: flex;
  align-items: center;
  gap: 8px;

  .wiki-input {
    flex: 1;
    min-width: 0;
  }
}

.empty-line {
  margin: 0;
  font-size: 13px;
  color: $ink-muted;
}

/* ==================== MODALS ==================== */
.wiki-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(45, 36, 18, 0.48);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
}

.wiki-modal {
  width: min(560px, 100%);
  max-height: 86vh;
  display: flex;
  flex-direction: column;
  background: $paper-bg;
  border: 1px solid $gold-rule;
  box-shadow: 0 18px 46px rgba(34, 26, 12, 0.28);
  overflow: hidden;

  &.import-modal {
    width: min(640px, 100%);
  }
}

.wiki-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 18px;
  background: $panel-solid;
  border-bottom: 1px solid $sepia-rule;

  h3 {
    margin: 0;
    font-family: $serif;
    font-size: 17px;
    font-weight: 600;
    color: $brown-dark;
  }
}

.wiki-modal-body {
  padding: 16px 18px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  @include wiki-scrollbar;
}

.wiki-modal-foot {
  padding: 11px 18px;
  background: $panel-solid;
  border-top: 1px solid $sepia-rule;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.tabs-manage-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.tab-manage-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 9px;
  background: rgba(225, 214, 195, 0.55);
  border: 1px solid $sepia-soft;
}

.tab-id-tag {
  font-size: 11px;
  color: $ink-muted;
  min-width: 72px;
}

.tab-label-input {
  flex: 1;
  min-width: 0;
  padding: 4px 8px;
}

.tab-row-actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

.add-tab-row {
  display: flex;
  gap: 8px;

  .wiki-input {
    flex: 1;
    min-width: 0;
  }
}

.import-upload-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.import-textarea {
  width: 100%;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
  resize: vertical;
  background: $pre-bg;
}

.import-error {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid rgba($crimson, 0.45);
  background: $crimson-bg;
  color: $crimson;
  font-size: 12.5px;
}

.import-preview {
  padding: 11px 14px;
  border: 1px solid $sepia-rule;
  background: $pre-bg;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.preview-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13px;
  color: $brown-dark;

  code {
    padding: 1px 6px;
    background: $input-bg;
    border: 1px solid $sepia-rule;
    color: $brown-accent;
    font-size: 11.5px;
  }
}

.unknown-preview {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid $sepia-rule;
}

.unknown-preview-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: $crimson;
  font-weight: 600;
}

.unknown-id-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;

  code {
    padding: 2px 7px;
    background: $crimson-bg;
    border: 1px solid rgba($crimson, 0.4);
    color: $crimson;
    font-size: 11.5px;
  }
}

/* ==================== RESPONSIVE ==================== */
@media (max-width: 1080px) {
  .wiki-layout {
    padding: 14px 16px 16px;
    gap: 16px;
    grid-template-columns: 200px minmax(0, 1fr);

    &.detail-mode {
      grid-template-columns: 232px minmax(0, 1fr);
    }
  }

  .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 840px) {
  .wiki-layout,
  .wiki-layout.detail-mode {
    display: flex;
    flex-direction: column;
    padding: 12px;
    gap: 12px;
    overflow-y: auto;
    @include wiki-scrollbar;
  }

  .wiki-sidebar {
    flex: 0 0 auto;
    min-height: auto;
    overflow: visible;
    padding: 12px 14px;
    gap: 10px;
    background-size: 96px auto;
  }

  .gallery-sidebar {
    .sidebar-mobile-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 6px;
      border-bottom: 1px solid $sepia-rule;
    }

    .sidebar-mobile-tabs {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .sidebar-mobile-tab {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 2px 2px 4px;
      border: none;
      border-bottom: 2px solid transparent;
      margin-bottom: -7px;
      background: transparent;
      color: $ink-muted;
      font: inherit;
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
      transition: color 0.14s ease, border-color 0.14s ease;

      &:hover {
        color: $brown-dark;
      }

      &.active {
        color: $brown-dark;
        border-bottom-color: $gold-rule;

        .sidebar-mobile-meta {
          color: $brown-accent;
        }
      }
    }

    .sidebar-mobile-meta {
      font-style: normal;
      font-size: 11.5px;
      font-weight: 500;
      color: $ink-muted;
      font-variant-numeric: tabular-nums;
    }

    .sidebar-label {
      display: none;
    }

    .sidebar-section.mobile-inactive {
      display: none;
    }
  }

  .detail-cover-box {
    max-width: 240px;
    width: 100%;
    margin: 0 auto;
  }

  .sidebar-nav-list {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .sidebar-link {
    width: auto;
    padding: 5px 10px;
    border: 1px solid $sepia-soft;
    border-radius: 4px;
    background: rgba(255, 250, 240, 0.35);

    &.active {
      border-color: $gold-rule;
    }
  }

  .sidebar-actions {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 8px;

    .wiki-btn.block {
      width: auto;
      flex: 1 1 auto;
      justify-content: center;
    }
  }

  .wiki-main {
    flex: 0 0 auto;
    min-height: auto;
    overflow: visible;
  }

  .wiki-sheet-body {
    flex: 0 0 auto;
    min-height: auto;
    overflow-y: visible;
    padding: 16px;
  }

  .wiki-sheet-header {
    padding: 14px 16px 10px;
    gap: 10px;
  }

  .sheet-gallery-controls {
    width: 100%;
    flex: 1 1 100%;
    flex-wrap: nowrap;
    gap: 8px;

    .sheet-header-tools {
      width: auto;
      flex-shrink: 0;
    }
  }

  .wiki-sheet-header > .sheet-header-tools {
    width: 100%;
    flex: 1 1 100%;
    flex-wrap: nowrap;
  }

  .wiki-search-pill {
    min-width: 0;
    max-width: 100%;
    flex: 1 1 0;
  }

  .wiki-gallery-grid {
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 12px;
  }

  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
