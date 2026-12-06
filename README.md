# 血染钟楼说书人助手（BOTC Storyteller Assistant）

本仓库包含两个相互独立的《血染钟楼》说书人辅助项目，分别放置在各自子目录中：

```text
.
├── night-assistant/   # 独立项目 1：轻量级纯静态说书人夜间助手（零构建，直接用浏览器打开）
└── townsquare/        # 独立项目 2：基于 bra1n/townsquare 汉化并扩展“线下说书助手”的 Vue 应用
```

---

## 项目一览

### 1. `night-assistant/`（纯静态夜间助手）

无需安装任何依赖或构建工具，直接用浏览器打开即可使用，适合轻量记录夜间行动流程（《梦殒春宵》）：

- `night-assistant/blood_on_clocktower_mobile.html`：移动端界面
- `night-assistant/blood_on_clocktower_night.html`：桌面端界面
- `night-assistant/night_flow_data.js`：角色与夜间顺序数据
- `night-assistant/tests/night_flow_data.test.js`：Node 原生单元测试

运行测试：

```bash
node night-assistant/tests/night_flow_data.test.js
```

详见 [night-assistant/README.md](night-assistant/README.md)。

---

### 2. `townsquare/`（Vue 电子魔典 + 插件化线下说书助手）

基于开源项目 `bra1n/townsquare` 汉化，并将“线下说书助手”以独立插件子文件夹的形式存放在 `townsquare/plugins/storyteller-assistant/` 中（通过 `townsquare/src/pluginHost.js` 与 `townsquare/plugins/index.js` 与宿主解耦，包含角色能力确认、夜间步骤事务撤销、魔典高亮提示与视觉评审页）。

详见插件说明：[townsquare/plugins/storyteller-assistant/README.md](townsquare/plugins/storyteller-assistant/README.md)。

启动前端开发服务：

```bash
cd townsquare
npm install
npm run serve
```

启动后默认监听 `0.0.0.0:8080`，包含三个入口页面：

- **主应用（电子魔典 / 城镇广场）**：`http://localhost:8080/`
  - 首次打开时“线下说书助手”默认关闭，点击右上角齿轮菜单 → 勾选 **“线下说书助手”** 即可开启。
- **说书文案配置后台**：`http://localhost:8080/assistant-copy.html`
  - 独立分栏配置后台，支持编辑全部角色夜间唤醒指引、系统夜晚步骤与面板提示语，修改实时同步到魔典，并支持本地开发一键写入 `townsquare/plugins/storyteller-assistant/copy/overrides.json`（随 Git 同步到其他设备）、JSON 导入导出与一键恢复默认；也可通过魔典齿轮菜单的 **“说书文案配置”** 或说书助手顶栏齿轮图标一键直达。
- **视觉评审预览页**：`http://localhost:8080/assistant-preview.html`
  - 用于评审线下说书助手不同布局方案与流程状态的独立静态预览页。

（可选）如需在本地调试多人联机 WebSocket 服务：

```bash
cd townsquare
# PowerShell
$env:NODE_ENV="development"; node server/index.js
# Bash / macOS / Linux
# NODE_ENV=development node server/index.js
```

生产构建：

```bash
cd townsquare
npm run build
```

详见 [townsquare/README.md](townsquare/README.md)。
