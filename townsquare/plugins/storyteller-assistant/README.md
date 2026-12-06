# 线下说书助手插件（Storyteller Assistant Plugin）

本目录是 Townsquare 的自包含插件子文件夹，封装了“线下说书助手”的全部 UI、状态管理、规则引擎、持久化、样式与视觉预览页。

## 目录结构

```text
plugins/storyteller-assistant/
├── index.js                     # 插件入口：声明 Vuex 模块、菜单项、浮层组件与宿主钩子
├── components/
│   ├── StorytellerAssistant.vue # 说书助手主面板
│   ├── CharacterChoiceModal.vue # 角色选择弹窗（如哲学家、麻脸巫婆等）
│   ├── CueDockOverlay.vue       # 独立于说书助手窗口外的左上角魔典夜间亮牌入口
│   ├── CueBoardModal.vue        # 夜间亮牌工作台（本步绑定/推荐卡、临时手写、常用卡库）
│   └── CueFullscreen.vue        # 100% 不透明防窥全屏亮牌层（平板 180° 翻转、暗夜/羊皮纸切换、滑动切卡、角色圆牌展示）
├── cue/
│   ├── cards.json               # 随 Git 同步的项目级亮牌卡片与角色绑定配置（可在后台一键写回）
│   ├── storage.js               # 亮牌卡片项目配置合并、本地持久化、安全富文本解析与旧版 JSON 兼容导入导出
│   └── stepPresets.js           # 角色绑定卡片匹配、动态变量解析与魔典夜间步骤预设生成器
├── copy/
│   ├── defaults.js              # 说书助手默认文案注册表（角色唤醒指引/系统步骤/面板提示语）
│   ├── overrides.json           # 随 Git 同步的项目级文案覆盖配置（可在后台一键写回）
│   └── storage.js               # 文案本地持久化、项目配置合并、校验与 JSON 导入导出工具
├── copy-admin/
│   ├── CopyAdminApp.vue         # 独立配置后台入口（支持“说书指引文案”与“夜间亮牌卡片”双工作台切换）
│   ├── CueCardsAdmin.vue        # 羊皮纸风格夜间亮牌卡片配置页（复刻 blood_on_clocktower_night，支持角色绑定与落盘保存）
│   ├── devServerMiddleware.js   # 本地开发模式写回 overrides.json 与 cue/cards.json 的 DevServer 中间件
│   └── main.js                  # 配置后台入口（assistant-copy.html）
├── store/
│   ├── module.js                # 动态注册的 Vuex 模块（命名空间：storyteller）
│   ├── runtime.js               # 监听魔典变更并自动协调状态与胜负判定
│   └── persistence.js           # 插件独立的 localStorage 持久化（key: "storyteller"）
├── engine/
│   ├── grimoire.js              # 魔典状态读取工具
│   ├── roles/                   # 各角色夜间行动与特殊效果定义
│   └── rules/                   # 阵营、信息规则、提醒标记生命周期与胜负引擎
├── styles/
│   └── player-highlights.scss   # 魔典座位高亮、可选目标与夜间呼吸光晕样式
└── preview/
    ├── AssistantPreview.vue     # 独立静态视觉评审页组件
    └── main.js                  # 视觉评审页入口（assistant-preview.html）
```

## 启用 / 停用插件

插件在 `townsquare/plugins/index.js` 中统一注册：

```js
import storytellerAssistantPlugin from "./storyteller-assistant";

export default [storytellerAssistantPlugin];
```

若需停用或移除该插件，只需将其从 `townsquare/plugins/index.js` 的导出数组中移除（或删除整个 `plugins/storyteller-assistant/` 目录），宿主 Townsquare 应用无需修改任何代码即可正常构建与运行。
