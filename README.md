# 血染钟楼说书人助手（BOTC Storyteller Assistant）

基于开源项目 [`bra1n/townsquare`](https://github.com/bra1n/townsquare) 汉化并扩展的《血染钟楼》电子魔典与插件化线下说书助手应用。

“线下说书助手”以独立插件目录的形式存放在 `plugins/storyteller-assistant/` 中，通过 `src/pluginHost.js` 与 `plugins/index.js` 与宿主魔典解耦，提供夜间流程引导、角色能力与提醒标记管理、夜间步骤事务撤销、魔典座位高亮、全屏防窥亮牌以及说书文案配置后台等功能。

详见插件说明：[plugins/storyteller-assistant/README.md](plugins/storyteller-assistant/README.md)。

---

## 目录结构

```text
.
├── src/                             # 电子魔典宿主 Vue 应用（角色数据、座位、投票、弹窗等）
├── plugins/
│   ├── index.js                     # 插件统一注册入口
│   └── storyteller-assistant/       # 线下说书助手插件（夜间引擎、亮牌、文案配置后台、预览页）
├── public/                          # HTML 入口模板与静态图标资源
├── server/                          # （可选）多人联机 WebSocket 服务端
├── vue.config.js                    # 多页面构建与本地配置写回中间件配置
└── LICENSE                          # GPL-3.0 开源协议
```

---

## 快速开始

### 启动前端开发服务

```bash
npm install
npm run serve
```

启动后默认监听 `0.0.0.0:8080`，包含三个入口页面：

- **主应用（电子魔典 / 线下说书助手）**：`http://localhost:8080/`
  - 首次打开时“线下说书助手”默认关闭，点击右上角齿轮菜单 → 勾选 **“线下说书助手”** 即可开启。
- **说书文案与亮牌配置后台**：`http://localhost:8080/assistant-copy.html`
  - 独立分栏配置后台，支持编辑全部角色夜间唤醒指引、系统夜晚步骤、面板提示语以及夜间亮牌卡片，修改实时同步到魔典，并支持本地开发一键写入 `plugins/storyteller-assistant/copy/overrides.json` 与 `plugins/storyteller-assistant/cue/cards.json`（随 Git 同步到其他设备）、JSON 导入导出与一键恢复默认；也可通过魔典齿轮菜单的 **“说书文案配置”** 或说书助手顶栏齿轮图标一键直达。
- **视觉评审预览页**：`http://localhost:8080/assistant-preview.html`
  - 用于评审线下说书助手不同布局方案与流程状态的独立静态预览页。

### 代码检查与生产构建

```bash
# ESLint 检查
npm run lint-ci

# 生产构建（输出到 dist/）
npm run build
```

### （可选）启动多人联机 WebSocket 服务

```bash
# PowerShell
$env:NODE_ENV="development"; node server/index.js

# Bash / macOS / Linux
NODE_ENV=development node server/index.js
```

---

## 致谢与开源协议

- 本项目基于 Steffen Baumgart 的开源项目 [`bra1n/townsquare`](https://github.com/bra1n/townsquare) 进行汉化与二次开发，遵循 [GPL-3.0](LICENSE) 开源协议。
- 本项目为非官方粉丝工具，与 The Pandemonium Institute 无隶属关系。“Blood on the Clocktower” 是 Steven Medway 与 The Pandemonium Institute 的商标。
