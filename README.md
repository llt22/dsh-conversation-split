# dsh-conversation-split

把一个混合了多个工作的长期 DSH 会话，一次整理成多个可以独立继续的子会话。

## 功能

- 一次模型调用识别 2–5 个独立主题，使用当前会话配置的模型。
- 左侧浏览主题，右侧预览并按需编辑标题和 checkpoint。
- 从原会话最后一个完整轮次批量 fork，并为每个子会话写入专属上下文。
- 原会话保持不变；创建部分失败时逐项显示结果。

## 工作方式

1. 点击最后一条助手回复下方、分叉图标右侧的“整理为多个对话”图标，也可以执行 `/split-conversation`。
2. 弹窗立即显示模型整理进度；插件使用当前会话的模型调用一次，生成 2–5 个主题草稿。
3. 在弹窗左侧切换主题，在右侧检查预览；需要时可以编辑标题或 checkpoint，也可以删除不需要的主题。
4. 点击“创建 N 个对话”。插件从同一个完整轮次 fork，每个子会话的模型上下文会替换为对应主题的 checkpoint。

原会话及其历史日志不会被修改。批量创建发生部分失败时，卡片会保留每一项的结果；已经创建的子会话不会被自动删除。

## 安装

克隆并构建插件：

```bash
git clone https://github.com/llt22/dsh-conversation-split.git
cd dsh-conversation-split
npm install
npm run build
```

在 `~/.dsh/profiles/web/package.json` 的 `dependencies` 中加入插件的绝对路径：

```json
"dsh-conversation-split": "file:/你的绝对路径/dsh-conversation-split"
```

同时在同一文件的 `dsh.profile.bundles` 中加入：

```json
"dsh-conversation-split"
```

在 Web profile 目录重新安装依赖，然后重启 DSH：

```bash
cd ~/.dsh/profiles/web
npm install
```

## 本地开发

```bash
npm install
npm run build
npm test
npm pack --dry-run
```
