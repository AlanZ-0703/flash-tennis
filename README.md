# 闪拍网球 · Flash Tennis

一款原创街机网球原型。浏览器可离线试玩，也可启动本地 WebSocket 服务，组队测试真人单打和双打。项目在 Codex 协作下开发，核心规则同时用于浏览器和微信小游戏入口。

## 试玩

下载源码后，用 Edge 或 Chrome 打开 `preview.html`。在电脑上按 `1`、`2` 或 `3` 选场，按回车开始。方向键或 `WASD` 移动，空格平击或发球，`K` 切削，`L` 挑高，`I` 截击。手机支持触屏操作。

需要两人或四人联机时，安装 Node.js 后在项目根目录运行：

```sh
npm ci
npm start
```

然后让测试玩家打开 `http://127.0.0.1:8765/`。在同一台电脑可用两个浏览器窗口验证匹配。手机跨设备测试需要改用局域网地址。微信入口可从项目根目录导入微信开发者工具，线上 WSS 和真机体验仍待验证。

## 实现

| 模块 | 内容 |
| --- | --- |
| [`minigame/match-rules.js`](minigame/match-rules.js) | 执行发球轮次、二发、平分占先、抢七和双打接发顺序 |
| [`minigame/tennis.js`](minigame/tennis.js) | 用固定时间步推进回合，按预期落点和飞行时长生成球路，计算硬地、红土和草地的落地反馈 |
| [`minigame/app.js`](minigame/app.js) | 协调大厅、输入、比赛和结算，浏览器与微信入口复用逻辑 |
| [`server.js`](server.js) | 管理匹配与好友房，在服务端统一计算比赛状态，支持短暂断线后的座位恢复 |

正式比赛采用三盘两胜，支持 6∶6 抢七。每日挑战和生涯巡回采用简化的五分制。球路采用街机式物理，身体接触和时间违规等裁判条款尚未实现。

## 测试

```sh
npm test
```

自动化测试覆盖计分、发球、双打接发、球场弹跳、击球、真人匹配、断线恢复，以及使用模拟 `wx` 接口启动小游戏。

## 开发与素材

项目通过 Codex 辅助实现和维护。游戏场景和角色插画使用生成式图像工具制作。正式比赛规则参考 [ITF 2026 网球规则](https://www.itftennis.com/media/7221/2026-rules-of-tennis-english.pdf)。开发时参考了 [CS50 Pong](https://cs50.harvard.edu/games/notes/0/)、[Robo Open 开发复盘](https://github.com/az9713/gpt-6-astra-tennis-game/blob/main/DEVELOPMENT-JOURNEY.md) 和 [lumixed/tennis 的规则设计](https://github.com/lumixed/tennis/blob/main/DESIGN.md)。
