# ElevenLabs Dialogue MCP Server

基于 [Model Context Protocol (MCP)](https://modelcontextprotocol.org/) 的 ElevenLabs API 封装服务器，为 [Factory Droid](https://docs.factory.ai) 等 MCP 客户端提供 20+ 语音合成与音色管理工具。

## 功能概览

| 分类 | 工具 | 说明 |
|------|------|------|
| 账户与模型 | `elevenlabs_get_user` | 获取用户信息 |
| | `elevenlabs_get_subscription` | 获取订阅配额与用量 |
| | `elevenlabs_list_models` | 列出可用模型 |
| 音色 CRUD | `elevenlabs_list_voices` | 搜索/筛选音色列表 |
| | `elevenlabs_get_voice` | 获取音色详情 |
| | `elevenlabs_get_voice_settings` | 获取音色设置 |
| | `elevenlabs_update_voice` | 修改音色名称/描述/标签 |
| | `elevenlabs_update_voice_settings` | 调整 stability/similarity/speed 等 |
| | `elevenlabs_delete_voice` | 删除音色（需确认） |
| 音频生成 | `elevenlabs_text_to_dialogue` | 多人对话音频合成 |
| | `elevenlabs_design_voice_previews` | 根据文本描述生成音色预览 |
| | `elevenlabs_create_voice_from_preview` | 将预览音色保存到音色库 |
| 生成历史 | `elevenlabs_list_history` | 查询历史记录 |
| | `elevenlabs_get_history_item` | 获取历史详情 |
| | `elevenlabs_download_history_audio` | 下载单条历史音频 |
| | `elevenlabs_download_history_items` | 批量下载（zip） |
| | `elevenlabs_delete_history_item` | 删除历史记录（需确认） |
| 共享音色库 | `elevenlabs_list_shared_voices` | 浏览公共音色库 |
| | `elevenlabs_add_shared_voice` | 添加共享音色到账号 |
| 本地文件 | `elevenlabs_list_local_audio` | 列出本地 outputs 目录音频 |
| | `elevenlabs_delete_local_audio` | 删除本地音频文件（需确认） |
| 角色映射表 | `elevenlabs_set_character_voice` | 设置角色名 → voiceId 映射 |
| | `elevenlabs_get_character_voice` | 根据角色名查询 voiceId |
| | `elevenlabs_list_character_voices` | 列出全部角色映射 |
| | `elevenlabs_delete_character_voice` | 删除角色映射（需确认） |

## 项目结构

```
DialogueMCP/
├── src/
│   ├── index.ts              # MCP Server 入口，Tool 注册与分发
│   ├── toolSchemas.ts         # Zod 参数校验 Schema
│   ├── elevenlabsClient.ts    # ElevenLabs REST API 客户端
│   ├── characterVoiceMap.ts   # 角色名 → voiceId 持久化映射表
│   └── fileWriter.ts          # 音频文件写入工具
├── unitTest/
│   ├── toolSchemas.test.ts
│   ├── elevenlabsClient.test.ts
│   ├── characterVoiceMap.test.ts
│   └── fileWriter.test.ts
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

## 安装

```bash
git clone https://github.com/229196637/elevenlabs-dialogue-mcp.git
cd elevenlabs-dialogue-mcp
npm install
```

## 构建

```bash
npm run build
```

编译后的 JS 文件输出到 `dist/` 目录。

## 测试

```bash
npm test
```

使用 [Vitest](https://vitest.dev/) 运行单元测试。

## 类型检查

```bash
npm run typecheck
```

## 作为 MCP Server 运行

```bash
npm start
# 或直接运行编译后的入口
node dist/index.js
```

## 配置 Factory Droid

在 `~/.factory/mcp.json`（用户级）或项目 `.factory/mcp.json`（项目级）中添加：

```json
{
  "mcpServers": {
    "elevenlabs-dialogue": {
      "type": "stdio",
      "command": "node",
      "args": ["E:/Project/DialogueMCP/dist/index.js"],
      "env": {
        "ELEVENLABS_API_KEY": "your_api_key_here"
      },
      "disabled": false
    }
  }
}
```

> **重要**：请将 `ELEVENLABS_API_KEY` 替换为你的真实 API Key（从 [ElevenLabs Dashboard](https://elevenlabs.io/app/settings/api-keys) 获取），并将 `args` 中的路径改为你本机的实际路径。

配置完成后重启 Droid 会话，即可使用 `elevenlabs_*` 系列工具。

## 安全说明

- **API Key 绝不硬编码在代码中**：通过 MCP 配置的 `env` 块注入，运行时从 `process.env.ELEVENLABS_API_KEY` 读取。
- **用户信息过滤**：`get_user` 工具在返回结果前自动移除 `xi_api_key` 和 `xi_api_key_preview` 敏感字段。
- **删除操作保护**：所有删除类工具（音色、历史、本地文件）要求 `confirm: true` 参数确认。
- **本地文件安全**：`delete_local_audio` 进行路径穿越检查，只能删除 `outputs/` 目录内的文件。

## 输出文件

生成的音频文件默认写入项目根目录下的 `outputs/` 文件夹。

| 生成类型 | 文件名格式 | 返回 `audioType` |
|----------|-----------|-----------------|
| Dialogue 对话 | `dialogue_{timestamp}.mp3` | `dialogue_audio` |
| 音色预览（无角色名） | `voice_preview_{generatedVoiceId}.mp3` | `voice_preview` |
| 音色预览（有角色名） | `{角色名}预览_{序号}.mp3` | `voice_preview` |

> `elevenlabs_text_to_dialogue` 支持两种传参方式：
> - 直接传 `voiceId` / `voice_id`
> - 通过 `characterName` 从角色映射表自动查找 voiceId（需先调用 `elevenlabs_set_character_voice` 建立映射）

## 模型默认值

| 工具 | 默认模型 | 默认语言 |
|------|---------|---------|
| `elevenlabs_text_to_dialogue` | `eleven_v3` | `cmn`（普通话） |
| `elevenlabs_design_voice_previews` | `eleven_ttv_v3` | — |

> v3 模型支持在中文台词中插入英文情感标签，例如 `[sad]`、`[laughing]`、`[angry]`。

## 技术栈

- [@modelcontextprotocol/sdk](https://www.npmjs.com/package/@modelcontextprotocol/sdk) - MCP 协议实现
- [Zod](https://zod.dev/) - 参数校验
- [TypeScript](https://www.typescriptlang.org/)
- [Vitest](https://vitest.dev/) - 单元测试

## 授权

MIT
