# Project Rules (BOTC Storyteller Assistant)

## 1. 协作与省额度约定
- **项目交接**：新会话先读 [项目记忆](PROJECT_MEMORY.md) 的「接手摘要」，再按任务查相关小节。重要决策改变或遗留项有验证结论时，更新对应条目和依据。历史讨论不等于当前授权。
- **单轮打包确认**：中小型需求若有歧义，先定位代码，**一次性**列出所有待确认项（每项附默认推荐），等用户确认后再改；除非用户显式调用 `/grill-me`，禁止逐题多轮追问。
- **最小改动**：严禁顺手重构无关代码或修改需求外文件。
- **按需读大文件**：遇到超大文件先按关键词/区块定位，**禁止整文件通读**。

## 2. 目录与大文件坐标
- `src/`：魔典主应用（`TownSquare.vue`、`Player.vue`、`components/modals/`、`store/`、`teensyville.js`）
- `plugins/storyteller-assistant/`：说书人助手插件（`components/`、`components/assistant/{SetupPhasePanel,NightPhasePanel,DayPhasePanel,InstantEventsDock,InstantEventPanels,NominationOverlay}.vue`、`store/`、`engine/roles/`、`engine/rules/`、`copy/`、`cue/`、`styles/assistant-shared.scss`、`styles/player-highlights.scss`）
- **超大文件分段（改前先定位）**：
  - `plugins/storyteller-assistant/components/StorytellerAssistant.vue`：交接时模板 L1–396、脚本 L398–3168、样式 L3169 起。修改前按标签和方法名重新定位。
  - `plugins/storyteller-assistant/store/`：已拆分为 `module.js`（入口）、`getters.js`、`mutations.js`、`actions/`（`setupActions` / `nightActions` / `dayActions` / `instantEventActions`）与 `helpers/`（含 `undo.js`）

## 3. UI 与文案基线
- **视觉**：哥特暗黑基调 + 鎏金/暖金高亮；已选/hover 优先金色层次，普通 hover 不用红字；未选项保持清晰可读不过暗。
- **文案**：极简直接，禁止堆砌说明性文本；按钮与标签去冗余词（如直接显示角色名，不加“选伪装”“（更换）”等后缀）。
- **布局**：控件与按钮归位自然、居中对齐，不丢角落；兼顾横竖屏及魔典中心热区防误触；弹窗/遮罩内容能按窗口尺寸自适应缩放一屏展示就不要出现滚动条（禁止依赖默认滚动条，仅在确实无法一屏容纳的长文本/长列表场景才允许滚动并匹配暗色细滚动条）。

## 4. 血染钟楼业务不变量
- **新剧本、新角色同步配置后台**：开发新剧本或新角色时，所有新增卡片、指引文案、提醒文案和即时事件文案都必须同步录入后台，禁止只在前端或引擎中硬编码。角色专属文案须在 `plugins/storyteller-assistant/copy/defaults.js` 的 `HELPER_UI_OWNER_MAP` 中登记归属，并核对 `copy-admin/CopyAdminApp.vue` 的 `moduleForCopy` 分类。交付前逐项确认后台能找到并编辑，保存后对应界面能显示修改后的内容。
- **汀西维尔（Teensyville）与 `<=6` 人局**：人数上限 `<=6`（从大剧本切回时须正确收敛）；无恶魔伪装；无恶魔爪牙互认。
- **状态与动效**：避免多个焦点动效同时叠加干扰阅读；切本/重开时同步清理残留提醒标记与夜间状态。
- **剧本与角色图标以用户 JSON 为准**：接入或更新用户提供的剧本 JSON 时，必须优先下载并使用其中的 `_meta.logo`（保存至 `src/assets/editions/<id>.png`）及各角色/传奇角色的 `image` URL（覆盖至 `src/assets/icons/<roleId>.png`，因 `Token.vue` 默认读取本地图标），禁止跳过 JSON 图标而直接沿用仓库旧图；仅当外链无法下载并明确告知用户后，方可采用替代图。
- **所有亮牌支持后台配置**：新增或修改任何角色的夜间亮牌卡片时，禁止只在 `plugins/storyteller-assistant/cue/stepPresets.js` 中硬编码兜底；必须同步录入 `plugins/storyteller-assistant/cue/cards.json` 与 `cue/storage.js`（`DEFAULT_CUE_CARDS`，标记 `isDefault: true` 以自动合入旧缓存），若引入新动态占位符（`{{...}}`）须同步注册到 `CUE_DYNAMIC_VARIABLES`，并在 `stepPresets.js` 的绑定卡片路径中处理动态角色徽章与展示时机。
- **新剧本即时事件主动评估**：开发新剧本时，主动评估新增角色是否适合做成即时事件（如白天主动技能、公开声明、随时触发类角色，例如精神病患者、哥布林、落难少女、渔夫等）；若适合且尚未接入，应同步开发对应的即时事件入口与面板（`InstantEventsDock.vue`、`InstantEventPanels.vue`、`instantEventActions.js`）。

## 5. 验证策略（省命令步数）
- **纯 CSS / 纯文案微调**：**不跑** `npm run build`，由用户本地预览验收。
- **逻辑 / Store / 引擎改动**：只跑对应定向单测 `node --import ./tests/register.mjs --test tests/<file>.test.mjs`：
  - `tb-engine` | `teensyville` | `switch-edition` | `day-nomination` | `instant-events` | `demon-kill-animation`
- 仅在跨模块大改、打包配置变更或用户要求时，跑全量 `npm test` / `npm run build`。
