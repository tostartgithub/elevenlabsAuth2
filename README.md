# ElevenLabs Token Extractor

A Chrome extension that automatically extracts ElevenLabs Bearer tokens from API requests and submits them to a specified backend.

## Features

- 🤖 **全自动令牌管理**: 自动检测、刷新和提交ElevenLabs Bearer令牌
- 🔍 **智能过期检测**: 自动检测令牌过期时间，提前刷新获取新令牌
- 🔄 **自动页面刷新**: 当令牌过期时自动刷新ElevenLabs页面获取新令牌
- 🧠 **智能比对提交**: 只在令牌真正变化时才提交到后端，大幅减少服务器压力
- 📡 **防重复提交**: 避免提交相同令牌，优化网络资源使用
- 🎯 **多端点监控**: 监控多个ElevenLabs API端点以确保令牌捕获
- 📊 **实时状态显示**: 简洁的UI显示令牌状态、智能比对结果和自动化进度

## Installation

### Developer Mode (unpacked extension)

1. Clone or download this repository to your local machine
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right corner
4. Click "Load unpacked" and select the folder containing this extension
5. The extension should now appear in your Chrome toolbar

### Required Files

Before loading the extension, make sure you have:
- Generated icon images (16px, 48px, and 128px) in the `images` directory
- All the necessary files: manifest.json, background.js, popup.html, and popup.js

## Usage

### 🤖 全自动模式 (推荐)

1. **安装插件后自动启动**: 插件安装后会立即启动全自动令牌管理系统
2. **无需手动操作**: 插件会自动访问ElevenLabs网站并获取令牌
3. **智能过期管理**:
   - 每2分钟检查令牌过期状态
   - 令牌过期前30分钟自动刷新
   - 令牌过期后立即刷新获取新令牌
4. **🧠 智能比对提交**:
   - 只在令牌真正变化时才提交到后端
   - 避免重复提交相同令牌
   - 大幅减少服务器压力和网络流量
   - 超过24小时会重新提交以确保连接
5. **状态监控**: 点击插件图标查看实时状态

### 手动操作 (可选)

1. 访问 ElevenLabs 网站 (https://elevenlabs.io/) 并登录
2. 插件会自动检测API调用并提取Bearer令牌
3. 令牌自动提交到: `https://movieflow.api.huiying.video/common/submit-elevenlabs-bearer`
4. 点击插件图标查看令牌状态和最后提交时间
5. 可使用"Force Submit Token Now"按钮手动提交令牌

## Configuration

You can modify the following parameters in `background.js`:

- `CHECK_INTERVAL_MINUTES`: How often to check if we need to submit a token (default: 30 minutes)
- The extension will resubmit tokens once every 24 hours by default

## Troubleshooting

- Make sure you're logged in to ElevenLabs
- Check the extension popup for token status
- For developers: Open Chrome DevTools for the extension background page to see logs

## Privacy Note

This extension only extracts tokens from ElevenLabs API requests and submits them to the specified backend. No other data is collected or transmitted. 