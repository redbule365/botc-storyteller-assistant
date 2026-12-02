# 线下说书助手插件（Storyteller Assistant Plugin）

本目录是 Townsquare 的自包含插件子文件夹，封装了“线下说书助手”的全部 UI、状态管理、规则引擎、持久化、样式与视觉预览页。

## 目录结构

```text
plugins/storyteller-assistant/
├── index.js                     # 插件入口：声明 Vuex 模块、菜单项、浮层组件与宿主钩子
├── components/
│   ├── StorytellerAssistant.vue # 说书助手主面板
│   └── CharacterChoiceModal.vue # 角色选择弹窗（如哲学家、麻脸巫婆等）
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
