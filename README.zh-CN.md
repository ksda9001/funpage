# TapBloom

[English](README.md) · 简体中文

原创浏览器节奏玩具：点击、拖动、触屏或按字母键会触发浏览器合成的 Web Audio 音符和 Canvas 动态视觉效果。未使用借来的音频采样或外部美术素材。

## 60 秒玩法：从无声页面到循环节奏

打开本地 Vite 地址后：

1. 点击 **Start audio**，使浏览器允许本页启动音频。按 Q、W、E 等字母键（键面覆盖 QWERTYUIOP / ASDFGHJKL / ZXCVBNM），或轻点画布；预期听到由程序合成的独立音符，并看到相应动效。
2. Scale 可选择 Pentatonic、Lydian、Minor、Chromatic；Tempo 滑块为 72–156 BPM。试着改变它们，观察界面与节奏反馈。
3. 点击 Record pattern，输入几次自己的音符，再停止录制。点击 Play recording 循环本次模式；Clear 清空画面与录制。
4. 无声时检查是否先点击 Start audio、当前标签是否静音以及设备媒体音量；触屏用户先主动点一下页面。刷新后模式可能丢失，因为作品并未保存成音频文件。

测试自己的短节奏即可，不需要导入外部歌曲或音频。

## 玩法

- 首次点击 **Start audio** 启用浏览器 AudioContext，再操作画布或音符键条。
- 四种音阶、节奏速度调节、环境音及自动音符支持开关。
- 可录制操作音符模式并循环回放；Clear 清空画面和记录。模式仅保留在本次页面会话，不是音频文件录制器或专业音乐制作软件。
- 支持桌面及触摸设备的响应式 Canvas 渲染，需要现代浏览器的 Web Audio 与 Canvas 支持。移动浏览器可能需要先进行一次手动交互才能播放声音。

## 本地开发

安装依赖并启动 Vite：

```bash
npm install
npm run dev
npm run build
npm run preview
```

构建输出为 `dist/`；请使用与项目 Vite 版本相容的 Node.js。项目无需后端服务。

## Cloudflare Pages

- 框架预设：Vite
- 构建命令：`npm run build`
- 输出目录：`dist`
- 项目根目录：仓库根目录

[wrangler.toml](wrangler.toml) 已声明 Pages 构建输出目录。

## 文件结构

- [index.html](index.html)：画布、音频工具和音符键条。
- [src/app.js](src/app.js)：音频图、交互、模式回放、动态画面。
- [src/styles.css](src/styles.css)：布局和响应式控制区。

## 许可

未发现独立 LICENSE；再分发前请确认授权。Vite、Lucide 等依赖仍遵循其各自许可证。
