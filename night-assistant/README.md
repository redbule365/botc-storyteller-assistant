# Night Assistant（纯静态说书人夜间助手）

零依赖、零构建的《血染钟楼》说书人夜间流程助手（当前内置《梦殒春宵》角色与夜间顺序数据）。

## 文件说明

- `blood_on_clocktower_mobile.html`：移动端版本（依赖同目录 `night_flow_data.js` 与背景图 `454fed49b64655e0ff37d0e45f29446c.jpg`）
- `blood_on_clocktower_night.html`：桌面端单文件版本
- `night_flow_data.js`：角色配置与首夜/其他夜晚流程生成逻辑
- `tests/night_flow_data.test.js`：使用 Node 内置 `node:test` 编写的单元测试

## 使用方式

直接用浏览器打开对应的 `.html` 文件，或在当前目录启动任意静态文件服务器（如 `npx serve .`）。

## 运行测试

```bash
node tests/night_flow_data.test.js
```
