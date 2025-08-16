# 绚丽多彩的Chrome扩展图标

这个目录包含为Chrome扩展创建的绚丽多彩彩虹图标。这些图标使用了丰富的渐变色彩和精美的视觉效果，让您的扩展看起来更加现代和吸引人。

## 图标预览

您可以通过打开 `preview_all_icons.html` 文件在浏览器中预览这些图标。

## 如何生成图标

我们提供了两种方式生成图标：

### 方法1：使用Shell脚本（推荐）

1. 确保您已安装以下工具之一：
   - ImageMagick: `brew install imagemagick`
   - librsvg: `brew install librsvg`

2. 运行脚本生成图标：
   ```bash
   chmod +x create_vibrant_icons.sh
   ./create_vibrant_icons.sh
   ```

3. 图标将自动保存到 `images` 目录中

### 方法2：使用Node.js

1. 安装必要的依赖：
   ```bash
   npm install canvas
   ```

2. 运行脚本生成图标：
   ```bash
   node create_vibrant_icons.js
   ```

## 图标文件

生成的彩虹图标包括：

- SVG格式：
  - `images/icon16_vibrant.svg`
  - `images/icon48_vibrant.svg`
  - `images/icon128_vibrant.svg`

- PNG格式：
  - `images/icon16_vibrant.png`
  - `images/icon48_vibrant.png`
  - `images/icon128_vibrant.png`

- Base64编码：
  - `images/icon16_vibrant.base64`
  - `images/icon48_vibrant.base64`
  - `images/icon128_vibrant.base64`

## 图标特点

- 使用彩虹渐变色彩（红、橙、黄、绿、蓝、紫）
- 添加了光泽效果和高光点
- 包含外部光晕效果
- 圆形设计，符合现代UI趋势
- 多种尺寸，适合不同场景使用

## 在Chrome扩展中使用

这些图标已经在manifest.json文件中配置好，扩展将使用这些绚丽多彩的图标。 