# 应用图标源文件

`icon.svg` 是图标的唯一源文件，`src-tauri/icons/` 下所有 PNG/ICNS/ICO 以及
`public/favicon.svg` 都由它生成。改图标只改这个文件，然后重新生成。

## 重新生成

macOS 没有自带 SVG 光栅化工具，用 headless Chrome 渲染：

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --default-background-color=00000000 \
  --window-size=1024,1024 \
  --screenshot=src-tauri/icons/source/icon-1024.png \
  "file://$PWD/src-tauri/icons/source/icon.svg"

pnpm tauri icon src-tauri/icons/source/icon-1024.png
```

`tauri icon` 会顺带生成 `icons/android/` 和 `icons/ios/`。本项目目前只发布桌面端，
这两个目录直接删掉即可；将来接入移动端时再保留。

`public/favicon.svg` 是同一份图形，只把 `viewBox` 裁到底板范围
（`100 100 824 824`）——浏览器标签页不需要 macOS dock 那圈留白。

## 设计说明

- 底板圆角方形按 Apple macOS 图标网格（1024 画布里 824 见方、圆角 185），Dock 里与其他应用等大
- 配色跟随应用主题的墨绿主色 `#0F766E`，底板做成 `#14897E → #0B5650` 的竖向渐变
- 图形：外圈 3/4 弧 = 项目进度；内部三根递增的柱子 = 收入逐步沉淀为利润
  - 最高那根用琥珀 `#F2B84B`，是全图唯一的暖色，对应"利润"这个结果
  - 其余为白 `#F4FBF9` 与薄荷 `#A7E3D8`，弧的底轨是 22% 透明度的白
- 只用圆弧和圆角矩形，16px 下仍能分辨；不放 `¥` 等字符
