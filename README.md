# 掠潮 · Tideglide

从灯塔湾的港口出发，穿过赤礁峡和霜牙冰窟，在溪桥小镇赶上末班渡轮。驾驶 6 辆水陆两栖赛车，挑战 11 条赛道和 8 种赛制。比赛结束后，可以在「录像」里换个视角看自己的走线。

## 开一局

下载 [Tideglide-Final.html](./Tideglide-Final.html)，用浏览器打开即可离线游玩。文件已包含游戏逻辑、地图、画面与音乐。在 GitHub 文件页使用 **Download raw file** 下载。

选择赛车和赛道，按 **Enter** 发车。用 **WASD** 或方向键驾驶，按住 **Shift** 漂移，松开触发小喷，按空格使用氮气加速。游戏也支持手柄和触屏。

## 赛道音乐

「点歌」在「录像」左侧。选择「跟随赛道」时，赤礁峡响起弗拉门戈吉他，雾港船坞用铆钉声打拍，溪桥小镇换成手风琴。也可以指定一首循环播放，单独调整音乐音量。

![点歌界面，正在播放溪桥小镇的《末班渡轮》](./Jukebox.png)

[试听 11 首配乐串烧](./Tideglide-Final.mp3) · [曲目与时间轴](./Themes.txt)

## 运行源码

在包含 `client/` 和 `server/` 的源码根目录运行以下命令。若下载的是 `Tideglide-Source.zip`，请先解压。游戏服务使用 Node.js 内置模块，无需安装 npm 依赖。

```sh
node server/main.cjs
```

Windows 也可双击 `start-tideglide.cmd`。启动后访问 <http://127.0.0.1:4197/>。

| 目录 | 内容 |
| --- | --- |
| `client/` | 交互、界面、录像、点歌和实时合成器 |
| `src/` | 模拟、场景、赛道与渲染 |
| `data/` | 赛道、车辆、车手与比赛规则 |
| `server/` | 本地服务、比赛模拟与离线版打包 |
| `music-preview/` | 试听页、分轨 MIDI、音频渲染和导入导出 |
| `tests/` | 比赛物理、对手策略、录像与音乐等回归测试 |

## 重建与验证

修改赛道或资源清单后，刷新多文件入口并生成独立版。

```sh
node tools/build.cjs
node tools/build.cjs --check
node -e "require('node:fs').writeFileSync('Tideglide-Final.html',require('./server/assets.cjs').offlinePage())"
node --test tests/*.cjs
```

修改 `songs.cjs` 中的曲谱后，依次运行以下命令，同步游戏与试听页的曲目，重新导出 MIDI 并检查往返一致性。导出会覆盖现有 MIDI，手工改编前请另存副本。

```sh
node songs.cjs
node music-preview/export-midi.cjs
node music-preview/import-midi.cjs --verify
```

如需导出音频，先运行 `node music-preview/render-wav.cjs`，再用装有 FFmpeg 的环境运行 `node package-final.cjs`。更新游戏音乐后请重新生成独立版。
