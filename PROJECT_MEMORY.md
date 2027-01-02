# 说书人助手项目记忆

## 接手摘要

2026-12-30 从 AGY 交接，代码基线为本地 `main` 的 `05ed34f`。交接前工作区干净。后续先查 `git status --short` 和近期提交，按主题查看下文。当前用户要求和 [项目规则](AGENTS.md) 优先，历史方案有冲突时查后续决定、代码与测试。

- 使用场景是线下说书。操作时要看清魔典，给玩家亮牌时要避免泄露其他身份。区分玩家看到的内容和说书人用来判断的信息。
- 最近完成《横行霸道》、剧本正反面、角色图鉴、《小涡牛》、赏金猎人设置、投票指针和小怪宝拖放。最近一轮小怪宝调整已进入基线。文案后台当前实现和验证见「夜间与亮牌」。
- 视觉方向难以用文字决定时，优先在真实界面上给少量可比较的预览。用户常用字母或数字选方案，离开原预览后不要猜选项含义。沿用已有组件和动效，避免顺手换风格。
- 旧对话中的推送、部署、工具分工要求只适用于当时任务。交接没有核验线上版本。后续仅记录影响未来任务的决定和有依据的进度，不留原始对话、个人路径或凭据。

## 功能入口与回归范围

- 麻脸巫婆将最后的恶魔变成镜像双子时，若有可选的对立双子，先完成配对再结算胜负。镜像双子能力有效且双方存活时阻止善良获胜。见 `tests/instant-events.test.mjs` 的双子配对和死亡用例。

下表路径相对 `plugins/storyteller-assistant/`，测试名相对根目录 `tests/`，省略 `.test.mjs`。按改动选定向测试，遵守 AGENTS.md 的验证策略。

| 任务 | 先查 | 对应测试 |
| --- | --- | --- |
| 新剧本、人数、切本 | 根目录 `src/editions.json`、`editions.js`、`copy-admin/EditionsAdmin.vue`、`src/teensyville.js` | switch-edition、teensyville、restart-game、对应剧本 |
| 配板、盲抽、入座 | `components/assistant/SetupPhasePanel.vue`、`store/actions/setupActions.js` | role-composition、auto-setup、blind-draw-bag |
| 夜序、能力、展示 | `store/helpers/nightSteps.js`、`engine/roles/`、`store/actions/nightActions.js`、`store/getters.js`、`cue/` | night-overview、tb-engine、bmr-engine、snakecharmer、对应剧本 |
| 提名、计票、撤销 | `components/assistant/NominationOverlay.vue`、`store/actions/dayActions.js`、`store/helpers/undo.js` | day-nomination、voting-info-roles |
| 即时事件 | `components/assistant/InstantEventsDock.vue`、`InstantEventButtonList.vue`、`InstantEventPanels.vue`、`store/actions/instantEventActions.js` | instant-events、对应剧本 |
| 击杀、假死、复活 | 根目录 `src/` 下的玩家组件、`styles/player-highlights.scss` | demon-kill-animation、fake-death-animation、revival-animation |

交接时内置 15 本。暗流涌动 tb、黯月初升 bmr、梦殒春宵 snv、无上愉悦 ngj、窃窃私语 luf。瓦釜雷鸣 wflm 与夜半狂欢 ybkh 共用 `wflm-ybkh` 测试。风雅集 fyj、将错就错 jcjc、江城★决 jcj、死无定数 swds、初出茅庐 ccml、嚣张跋扈 xzbh、横行霸道 hxbd、小涡牛 xwn 各有同名测试。注意区分 jcj 和 jcjc，后者与 xzbh 限 7–9 人。

## 用户决定与容易回退的细节

以下是历史验收口径，未逐项复测。提交号和测试用于定位。

### 配板与身份

- 剧本含提线木偶且开放邪恶互认时，可在准备阶段或首夜为疯子手选一名邻座作假提线木偶，占一个假爪牙名额。一键配置只补普通假爪牙。假木偶仅影响疯子信息，不添加真实标记。见 `engine/roles/lunatic.js`、`cue/stepPresets.js` 和 `tests/bmr-engine.test.mjs`。

- 赏金猎人先调整设置再入场，一键配置不能将自己变为邪恶镇民。酒鬼认知为赏金猎人时可以配得知信息，但不能真的转化镇民。见 `af3f961` 和 `tests/xwn.test.mjs`。
- 一键配置避免恶魔伪装与提线木偶认知、疯子伪装重复。候选不足时要查实际兜底逻辑。祖母自动选孙子避开酒鬼、疯子，事务官自动配置避开疯子。自动筛选条件不要直接套在手动选择上。
- 分清底牌、认知覆盖、获得能力和阵营。拖出认知徽章时立即预览原认知角色（`662f1e2`）。食人族获得舞蛇人能力后换角，第二屏按实际换到的角色与阵营亮牌。改玩家名字不纳入游戏撤销。

### 夜间与亮牌

- 亮牌后台删卡时，`CopyAdminApp.vue` 按卡片 ID 清理文案场景和撤销、重做记录。最后一张解除后保留 `cards: []`，避免回退到默认关联。卡库本地缓存用 `removedDefaults` 区分主动删除和旧版缺卡。见 `tests/cue-cards.test.mjs` 和 `tests/snake-screens.test.mjs`。

- 亮牌后台按卡片 ID 定位。双子重新互认两屏、对立双子换角各有独立模板，舞蛇人换角两屏沿用原卡 ID，阵营和角色随实际结果变化。驱魔人按阶段分卡，侍女选满两人后优先展示唤醒人数，利维坦使用 `{{dayNumber}}`。项目卡库中标记 `isDefault: true` 的系统卡会并入 `DEFAULT_CUE_CARDS` 并补入旧缓存。见 `tests/cue-cards.test.mjs`、`tests/snakecharmer.test.mjs` 和 `tests/bmr-engine.test.mjs`。

- 文案后台按角色归组，能力固定在编辑区顶部，点击编辑，不参与预览。指引、提示和即时事件按需显示，预览跟随当前条目。新增角色专属文案时在 `copy/defaults.js` 的 `HELPER_UI_OWNER_MAP` 登记归属，模块见 `copy-admin/CopyAdminApp.vue` 的 `moduleForCopy`。系统步骤归入“通用提示”，可按分组筛选，见 `copy-admin/CopyAdminApp.vue` 的 `filteredItems`。玩家亮牌保留独立入口。
- 文案后台按当前生效的模板搜索，每个字段展示首个匹配片段。“全部”包含亮牌名称和正文，“仅看已改”不含亮牌。跨颜色标签时编辑框只选中首段文字，避免替换时破坏标签。见 `copy-admin/copySearch.js` 和 `tests/copy-search.test.mjs`。

- 先确定改的是角色能力描述、说书人的唤醒指引、自动计算的辅助提示、玩家看的亮牌文案，还是座位旁的提醒标记。选择目标或角色时检查玩家是否有对应提示卡。多卡支持左右滑动。新增卡片要覆盖后台和旧缓存，详见 AGENTS.md。
- 文案后台已从双子样板改为共用编辑器。即时事件注册表在 `copy/events.js`，按 19 个普通入口、炸弹人和小精灵死亡任务、双子两项任务及占卜师重选干扰项共 24 项。事件键由 eventOwners 合入 HELPER_UI_OWNER_MAP，自动从角色和通用列表移出。沿用原 ui 键（含落难少女实局使用的 instantAlsaahirSubMeta）。角色和事件双向跳转，疯狂处决为洗脑师和畸形秀演员共享。双子角色只保留指定、首夜、胜负预警，重新配对和换角通知单独配置，旧角色链接可跳转。生死无常三处并列，横幅与裁定面板共用三种状态建议。
- `copy-admin/editorViews.js` 生成页签，`SnakeFlow.vue` 共用手札、编辑及亮牌轮播，`previewCards.js` 用样例玩家调用实局预设。普通角色首夜和其他夜统一合并为「夜间唤醒」页签，左侧按需展示「首夜唤醒指引」「其他夜唤醒指引」模块，点击/聚焦对应模块时右侧面板预览与玩家亮牌实时切换至该夜；不再生成独立的「专属提醒」顶栏页签，角色/系统内置专属提醒整合至对应指引模块下方，且所有指引文案均支持通过「＋ 添加专属提醒」编辑自定义专属提醒（存 `overrides.screens[<screenId>].common.hint`，支持搜索、撤销与重置），右侧预览与实局 `NightPhasePanel.vue` 同步展示。双子、舞蛇人原有屏键不变。入口示例 `assistant-copy.html?event=twinRepair&screen=introduce`、`?event=arbitraryDeath&screen=deaths`。
- 定向验证见 `tests/copy-events.test.mjs`、copy-search、cue-cards、instant-events、snake-screens、snakecharmer、tb-engine，共 62 项通过。隔离浏览器遍历 15 剧本目录下 137 角色、24 事件、3 系统步骤、43 通用提示，检查双子旧链接、昼夜亮牌、关联解除、全屏、共享跳转、搜索、撤销、刷新和窄屏。未写入项目配置，未逐角色模拟完整实局。
- 舞蛇人夜间样板见 `copy/nightScreens.js` 和 `copy-admin/SnakeFlow.vue`。后台「角色 → 舞蛇人」按实际流程及生效配置自动生成标签。两夜一致时显示「选择目标」「告知新恶魔」「唤醒原恶魔」，编辑同时生效；流程或旧分夜配置有差异时按首夜、其他夜分别列屏，即时事件按需显示。按步骤导航，宽屏左右等宽，左侧编辑说书人文案，右侧吸顶，上方实时预览说书人面板，下方显示玩家亮牌缩略图。窄屏按编辑、面板、亮牌顺序排列。内嵌与全屏预览共用状态和原版「说书人手札」样式（mock-ledger），换角以小恶魔为示例。角色右上角菜单分别确认恢复步骤或整个角色。点击缩略图按卡片 ID 在新标签页打开亮牌后台，制卡仍在独立卡库。按 `snakecharmer.choose / newDemon / oldDemon` 分屏。共用文案沿用角色指引和 UI 键，`overrides.screens` 存屏内卡片、状态提醒关联及分夜覆盖。新关联按 ID 引用卡库，保留旧屏内卡片数据。分夜文案按字段覆盖，分夜调整关联或顺序时独立保存该夜列表。状态提醒默认收起，显示关联数量，展开后逐项配置。第一屏默认无卡，从「＋」搜索已有卡片，拖动手柄或用方向键排序。后两屏由换角成功后的 followUpNotify 驱动，不新增夜序。见 `tests/snake-screens.test.mjs` 和 `tests/snakecharmer.test.mjs`。
- 同一步里切换唤醒对象时，第二屏不增加夜序步数，清掉上一屏选中态。参考驱魔人、舞蛇人、守夜人（`50c451a`）。寡妇自毒时跳过通知善良玩家的第二屏。
- 夜间醉酒、中毒及二者并存共用后台「状态异常」文案（`abnormalStatusAlert`），单独醉酒用琥珀色，含中毒用红色。见 `copy/nightScreens.js` 和 `components/assistant/NightPhasePanel.vue`。祖母首夜醉毒可得错误信息，真实孙子标记保留。孙子被恶魔杀死时还要检查祖母能力是否有效。气球驾驶员比较上夜得知时的角色类型，不用今天的身份反推。
- 方古转化次数按整局共享，换人后不刷新。僧侣保护覆盖涡流强制错误信息（`78ec736`）。疯子选择人数跟随认知恶魔，珀空刀也要在真恶魔阶段告知没有选择目标。
- 小怪宝首夜仅保留专属步骤，无常规爪牙信息、恶魔信息和伪装。照看标记唯一，可拖动转交。保留原图立体感与短触须，静止无底部椭圆阴影，落位避免尺寸跳变和重坠感（`05ed34f`）。
- 小怪宝与罂粟种植者的互动沿用罂粟屏蔽互认判定。每晚按座号单独询问存活爪牙，排除提线木偶，有人同意即止。全员拒绝时说书人指定存活玩家，不再亮牌。单人卡为 `lilmonsta_offer`。见 `store/helpers/xwn.js` 与 `tests/xwn.test.mjs`，已验证夜醒记录、撤销、次夜重置和恢复集体投票。

### 白天与界面

- 杂耍艺人和博学者共用白天即时事件面板 `DayInfoPanel.vue`。杂耍艺人在自己的首个白天记录最多五组猜测，按当时身份计数，当夜通过 `juggler_num` 的 `{{answer}}` 亮牌，特殊判定由说书人编辑。博学者按天保存一真一假，事件日志不写信息正文。见 `tests/instant-events.test.mjs` 的计数、转角夜序与跨日撤销用例。
- 普通 reminder 支持鼠标/触屏拖至其他角色转移，完整保留标记数据；轻点仍删除，空白处松手或取消拖动保留原位。小怪宝仍用专属拖拽。目标高亮贴合圆形 `.token`，使用柔和暖金光晕；用户反馈外层 `.player` 的椭圆硬边框不好看，已移除。实现见 `src/components/Player.vue`，`tests/reminder-drag.test.mjs` 5 项通过；组件模板编译通过，实际触屏与视觉待本地预览验收。
- 夜间标题的长角色名按可用宽度自适应缩小，最低为原字号的 80%；阵营标签保持同一行且不缩小，极窄时标题允许换行。窗口变宽后恢复字号。实现见 `NightPhasePanel.vue` 的局部指令与样式；`tb-engine` 16 项通过，实际显示由本地预览验收。
- **女巫或魔像导致提名双方有人死亡，仍继续计票。** 这条后续决定覆盖《夜半狂欢》早期计划中的结束提名方案。见 `tests/day-nomination.test.mjs` 的同名用例。
- 从提名者下一位开始标票序。提名时短针指提名者，长针顺时针拨到被提名者，位于封面下方，保留到完成或撤销。计票时收起提醒标记，结束恢复。未达票数时星芒暗且静止，达标后恢复亮度闪烁，不切绿灯（`1f86249`）。
- 切本收起助手，在魔典中央展示新封面，结束后不自动展开。点击空白收起助手时关闭即时事件，再展开回主面板。隐藏菜单时一起隐藏即时事件入口。
- 生死无常夜采用用户选定的 A「命运逆转」。`ArbitraryDeathAnimation.vue` 仅在 `setArbitraryDeathsTonight` 首次生效时播放 3.2 秒全屏逆转钟盘，点击跳过，恢复存档和重开裁定面板不重播。
- 夜间总览从「第 X 夜」标题翻面，沿用白天记录交互，不恢复额外数字胶囊。避免恢复已删除的全局快捷键、重复标签、正文里的装饰图标。动效检查角色中心、遮挡层级、横竖屏和低动态偏好。

## 交接时仍需核实的线索

历史审查没有形成新的开发指令。下列问题只做了静态排查，需复现后才能判定。处理相关模块时优先核对。

| 场景 | 检查方法与当前证据 |
| --- | --- |
| 方古选已死亡外来者 | 首次转化尚未使用时选择尸体，检查是否误跳转或自杀。`engine/roles/fanggu.js` 的转化条件未显式判断死亡，还要查上游选人和结算。 |
| 疯狂处决专用撤销 | 从即时事件面板点击撤销。子组件发出 `undo-last-day-execution`，父组件绑定 `undoLastDayExecution`，检索仅见模板引用和 Store action，需确认实例有可调用方法。 |
| 哈迪寂亚改选 | 三人录完生死后替换第一人，确认旧答案不会错绑。查 `store/mutations.js` 中按位置保存的 `alhadikhiaChoices`。 |
| 精神病患者 | 同一天提名前连续尝试两次，再测试选人未确认就切夜。分别检查每日次数与次日面板残留。已有清理字段，需确认切夜路径执行。 |
| 利维坦 | 处决善良玩家后再做其他可撤销操作，单独撤销处决，核对 `leviathanGoodExecuted` 标记、计数和胜负。 |
| 罂粟种植者 | 首夜遮蔽已有 `isPoppyGrowerMasked` 分支，覆盖亮牌与高亮。另测 5–6 人局死亡后是否仍补发互认，遵守小局限制。 |

### 讨论过的扩展

后台已有剧本版本字段和相克编辑入口（`copy-admin/EditionsAdmin.vue`）。同一剧本多版本切换及独立规则仍需另行确认。共享 SCSS 去重、图片加载优化也只是建议，先测量再决定。

## 资料范围

AGY 本地索引按工作区路径匹配到 139 条会话记录，124 条含用户消息正文索引，其中 2 条同时关联另一个目录，只取本项目相关内容。其余 15 条无用户正文索引，未据此推断需求。参考了《瓦釜雷鸣》《夜半狂欢》开发计划、图标与亮牌两份学习提案、Git 历史和当前源码。本文是可持续维护的摘要，不包含聊天全文或附件。
