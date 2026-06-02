/**
 * ElevenLabs Dialogue MCP Server 入口。
 *
 * 提供 20+ MCP Tool，覆盖基础功能：
 * - 账户与模型：用户信息、订阅、模型列表
 * - 音色 CRUD：列表、详情、设置、修改、删除
 * - 音频生成：TTS、对话合成、音色预览、创建音色
 * - 生成历史：列表、详情、下载、批量下载、删除
 * - 共享音色库：列表、添加
 * - 本地文件：列表、删除
 *
 * API Key 通过 MCP 配置的 env 块注入（ELEVENLABS_API_KEY）。
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolRequest,
} from "@modelcontextprotocol/sdk/types.js";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import {
  // 账户与模型
  GetUserSchema, type GetUserParams,
  GetSubscriptionSchema, type GetSubscriptionParams,
  ListModelsSchema, type ListModelsParams,
  // 音色
  ListVoicesSchema, type ListVoicesParams,
  GetVoiceSchema, type GetVoiceParams,
  GetVoiceSettingsSchema, type GetVoiceSettingsParams,
  UpdateVoiceSchema, type UpdateVoiceParams,
  UpdateVoiceSettingsSchema, type UpdateVoiceSettingsParams,
  DeleteVoiceSchema, type DeleteVoiceParams,
  // 生成
  TextToDialogueSchema, type TextToDialogueParams,
  DesignVoicePreviewsSchema, type DesignVoicePreviewsParams,
  CreateVoiceFromPreviewSchema, type CreateVoiceFromPreviewParams,
  // 历史
  ListHistorySchema, type ListHistoryParams,
  GetHistoryItemSchema, type GetHistoryItemParams,
  DownloadHistoryAudioSchema, type DownloadHistoryAudioParams,
  DownloadHistoryItemsSchema, type DownloadHistoryItemsParams,
  DeleteHistoryItemSchema, type DeleteHistoryItemParams,
  // 共享音色
  ListSharedVoicesSchema, type ListSharedVoicesParams,
  AddSharedVoiceSchema, type AddSharedVoiceParams,
  // 本地文件
  ListLocalAudioSchema, type ListLocalAudioParams,
  DeleteLocalAudioSchema, type DeleteLocalAudioParams,
  // 角色映射表
  SetCharacterVoiceSchema, type SetCharacterVoiceParams,
  GetCharacterVoiceSchema, type GetCharacterVoiceParams,
  ListCharacterVoicesSchema, type ListCharacterVoicesParams,
  DeleteCharacterVoiceSchema, type DeleteCharacterVoiceParams,
} from "./toolSchemas.js";
import {
  getUser, getSubscription, listModels,
  listVoices, getVoice, getVoiceSettings,
  updateVoice, updateVoiceSettings, deleteVoice,
  convertDialogue, designVoicePreviews, createVoiceFromPreview,
  listHistory, getHistoryItem, downloadHistoryAudio,
  downloadHistoryItems, deleteHistoryItem,
  listSharedVoices, addSharedVoice,
} from "./elevenlabsClient.js";
import { writeAudioFile } from "./fileWriter.js";
import { characterVoiceMap } from "./characterVoiceMap.js";

/**
 * 清洗文件名中的非法字符，替换为下划线。
 * Windows 禁止的字符：\ / : * ? " < > |
 */
function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "_");
}

// ---- 安全工具 ----

/** 输出目录基础路径 */
const DEFAULT_OUTPUT_DIR = "outputs";

/**
 * 过滤用户信息中的敏感字段（api_key / api_key_preview）。
 */
function sanitizeUserInfo(data: unknown): unknown {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const obj = data as Record<string, unknown>;
    const { xi_api_key, xi_api_key_preview, ...safe } = obj;
    return safe;
  }
  return data;
}

/** JSON 响应 */
function jsonResult(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

// ---- Server 初始化 ----

const server = new Server(
  { name: "elevenlabs-dialogue-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// ---- Tool 注册 ----

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    // === 账户与模型 ===
    {
      name: "elevenlabs_get_user",
      description: "获取当前 ElevenLabs 用户信息。",
      inputSchema: { type: "object", properties: {}, required: [] },
    },
    {
      name: "elevenlabs_get_subscription",
      description: "获取用户订阅信息，包括配额、字符数、音色槽位等。",
      inputSchema: { type: "object", properties: {}, required: [] },
    },
    {
      name: "elevenlabs_list_models",
      description: "获取 ElevenLabs 可用模型列表。",
      inputSchema: { type: "object", properties: {}, required: [] },
    },

    // === 音色 Voices ===
    {
      name: "elevenlabs_list_voices",
      description: "查询音色列表，支持搜索、排序、分类筛选、分页。",
      inputSchema: {
        type: "object",
        properties: {
          search: { type: "string", description: "搜索关键词（名称、描述、标签）" },
          pageSize: { type: "number", description: "每页数量 (1-100)，默认 30" },
          sort: { type: "string", enum: ["created_at_unix", "name"], description: "排序字段" },
          sortDirection: { type: "string", enum: ["asc", "desc"], description: "排序方向" },
          voiceType: {
            type: "string",
            enum: ["personal", "community", "default", "workspace", "non-default", "non-community", "saved"],
            description: "音色类型过滤",
          },
          category: {
            type: "string",
            enum: ["premade", "cloned", "generated", "professional"],
            description: "音色分类",
          },
        },
      },
    },
    {
      name: "elevenlabs_get_voice",
      description: "获取指定音色的详细信息。",
      inputSchema: {
        type: "object",
        properties: { voiceId: { type: "string", description: "音色 ID" } },
        required: ["voiceId"],
      },
    },
    {
      name: "elevenlabs_get_voice_settings",
      description: "获取指定音色的设置（stability, similarity_boost 等）。",
      inputSchema: {
        type: "object",
        properties: { voiceId: { type: "string", description: "音色 ID" } },
        required: ["voiceId"],
      },
    },
    {
      name: "elevenlabs_update_voice",
      description: "修改音色的名称、描述和标签。",
      inputSchema: {
        type: "object",
        properties: {
          voiceId: { type: "string", description: "音色 ID" },
          name: { type: "string", description: "新名称" },
          description: { type: "string", description: "新描述（可选）" },
          labels: {
            type: "object",
            description: "标签键值对（可选），如 {accent: British, gender: male}",
          },
        },
        required: ["voiceId", "name"],
      },
    },
    {
      name: "elevenlabs_update_voice_settings",
      description: "修改音色的生成设置（stability, similarity_boost, style, speed 等）。",
      inputSchema: {
        type: "object",
        properties: {
          voiceId: { type: "string", description: "音色 ID" },
          stability: { type: "number", description: "稳定性 (0-1)" },
          similarityBoost: { type: "number", description: "相似度增强 (0-1)" },
          style: { type: "number", description: "风格夸张度 (0-1)" },
          useSpeakerBoost: { type: "boolean", description: "是否启用说话者增强" },
          speed: { type: "number", description: "语速 (0.5-2.0)" },
        },
        required: ["voiceId"],
      },
    },
    {
      name: "elevenlabs_delete_voice",
      description: "删除指定音色。需要 confirm: true 确认。",
      inputSchema: {
        type: "object",
        properties: {
          voiceId: { type: "string", description: "音色 ID" },
          confirm: { type: "boolean", description: "必须为 true 确认删除" },
        },
        required: ["voiceId", "confirm"],
      },
    },

    // === 音频生成 ===
    {
      name: "elevenlabs_text_to_dialogue",
      description: "将多段文本与指定 voice_id 合成对话音频。inputs 为 [{ text, voice_id }] 或 [{ text, characterName }] 数组。characterName 需先通过 set_character_voice 配置映射。",
      inputSchema: {
        type: "object",
        properties: {
          inputs: {
            type: "array",
            description: "对话输入项列表，每项包含 text 和 voice_id（或 characterName）。总字符数建议不超过 2000。",
            items: {
              type: "object",
              properties: {
                text: { type: "string", description: "该说话人的文本，支持音频标签如 [cheerfully]" },
                voice_id: { type: "string", description: "voice_id（与 characterName 二选一）" },
                characterName: { type: "string", description: "角色名（需先通过 set_character_voice 映射）" },
              },
              required: ["text"],
            },
          },
          outputPath: { type: "string", description: "音频输出目录" },
          modelId: { type: "string", description: "模型 ID，仅支持 eleven_v3（默认）。eleven_multilingual_v2 不支持 dialogue。" },
          languageCode: { type: "string", description: "语言代码，默认 cmn（Chinese Mandarin / 普通话）" },
          outputFormat: { type: "string", description: "输出格式，默认 mp3_44100_128" },
          seed: { type: "number", description: "随机种子" },
          applyTextNormalization: { type: "string", enum: ["auto", "on", "off"], description: "文本归一化" },
        },
        required: ["inputs"],
      },
    },
    {
      name: "elevenlabs_design_voice_previews",
      description: "根据音色描述提示词生成音色预览。传入 characterName 时，保存为 {角色名}预览_{序号}.mp3。返回 generatedVoiceId 列表和预览音频路径。",
      inputSchema: {
        type: "object",
        properties: {
          voiceDescription: { type: "string", description: "音色描述，20~1000 字符" },
          text: { type: "string", description: "预览用文本，100~1000 字符" },
          autoGenerateText: { type: "boolean", description: "是否自动生成预览文本，默认 true" },
          characterName: { type: "string", description: "角色名，用于命名预览文件（可选）" },
          modelId: { type: "string", enum: ["eleven_multilingual_ttv_v2", "eleven_ttv_v3"], description: "Voice Design 模型，默认 eleven_ttv_v3" },
          outputDir: { type: "string", description: "预览音频输出目录" },
          outputFormat: { type: "string", description: "音频输出格式" },
          seed: { type: "number", description: "随机种子" },
          guidanceScale: { type: "number", description: "提示词跟随度 (0~100)" },
          loudness: { type: "number", description: "音量 (-1~1)" },
          shouldEnhance: { type: "boolean", description: "是否 AI 增强描述" },
        },
        required: ["voiceDescription"],
      },
    },
    {
      name: "elevenlabs_create_voice_from_preview",
      description: "将选中的 generatedVoiceId 添加到 Voice Library，返回正式 voiceId。",
      inputSchema: {
        type: "object",
        properties: {
          generatedVoiceId: { type: "string", description: "从 design_voice_previews 返回的 generatedVoiceId" },
          voiceName: { type: "string", description: "音色名称" },
          voiceDescription: { type: "string", description: "音色描述（可选）" },
        },
        required: ["generatedVoiceId", "voiceName"],
      },
    },

    // === 生成历史 ===
    {
      name: "elevenlabs_list_history",
      description: "查询 ElevenLabs 生成历史记录列表。支持分页、音色/模型/时间筛选。",
      inputSchema: {
        type: "object",
        properties: {
          pageSize: { type: "number", description: "每页数量 (1-1000)，默认 50" },
          voiceId: { type: "string", description: "按音色过滤" },
          modelId: { type: "string", description: "按模型过滤" },
          search: { type: "string", description: "搜索关键词" },
          sortDirection: { type: "string", enum: ["asc", "desc"], description: "排序方向，默认 desc" },
          dateBeforeUnix: { type: "number", description: "截止时间戳（不含）" },
          dateAfterUnix: { type: "number", description: "起始时间戳（含）" },
        },
        required: [],
      },
    },
    {
      name: "elevenlabs_get_history_item",
      description: "获取单条生成历史记录的详情。",
      inputSchema: {
        type: "object",
        properties: { historyItemId: { type: "string", description: "历史项 ID" } },
        required: ["historyItemId"],
      },
    },
    {
      name: "elevenlabs_download_history_audio",
      description: "下载单条历史记录的音频到本地。",
      inputSchema: {
        type: "object",
        properties: {
          historyItemId: { type: "string", description: "历史项 ID" },
          outputPath: { type: "string", description: "输出目录" },
          outputFormat: { type: "string", description: "输出格式" },
        },
        required: ["historyItemId"],
      },
    },
    {
      name: "elevenlabs_download_history_items",
      description: "批量下载多条历史记录的音频（多个 ID 返回 zip）。",
      inputSchema: {
        type: "object",
        properties: {
          historyItemIds: { type: "array", items: { type: "string" }, description: "历史项 ID 列表 (最多 50)" },
          outputPath: { type: "string", description: "输出目录" },
          outputFormat: { type: "string", description: "输出格式" },
        },
        required: ["historyItemIds"],
      },
    },
    {
      name: "elevenlabs_delete_history_item",
      description: "删除一条生成历史记录。需要 confirm: true 确认。",
      inputSchema: {
        type: "object",
        properties: {
          historyItemId: { type: "string", description: "历史项 ID" },
          confirm: { type: "boolean", description: "必须为 true 确认删除" },
        },
        required: ["historyItemId", "confirm"],
      },
    },

    // === 共享音色库 ===
    {
      name: "elevenlabs_list_shared_voices",
      description: "查询 ElevenLabs 公共共享音色库。支持搜索、分类、语言等筛选。",
      inputSchema: {
        type: "object",
        properties: {
          pageSize: { type: "number", description: "每页数量 (1-100)，默认 30" },
          search: { type: "string", description: "搜索关键词" },
          category: { type: "string", enum: ["professional", "famous", "high_quality"], description: "分类" },
          language: { type: "string", description: "语言" },
          locale: { type: "string", description: "地区" },
          gender: { type: "string", description: "性别" },
          accent: { type: "string", description: "口音" },
          age: { type: "string", description: "年龄段" },
          page: { type: "number", description: "页码" },
        },
        required: [],
      },
    },
    {
      name: "elevenlabs_add_shared_voice",
      description: "将共享音色库中的音色添加到当前账号。",
      inputSchema: {
        type: "object",
        properties: {
          publicUserId: { type: "string", description: "音色所有者的 publicUserId" },
          voiceId: { type: "string", description: "共享音色的 ID" },
          newName: { type: "string", description: "添加到账号后的音色名称" },
        },
        required: ["publicUserId", "voiceId", "newName"],
      },
    },

    // === 本地文件 ===
    {
      name: "elevenlabs_list_local_audio",
      description: "查询本地 outputs 目录下已保存的音频文件。",
      inputSchema: {
        type: "object",
        properties: { outputPath: { type: "string", description: "输出目录，默认为 outputs/" } },
        required: [],
      },
    },
    {
      name: "elevenlabs_delete_local_audio",
      description: "删除本地 outputs 目录下的音频文件。需要 confirm: true。只允许删除 outputs 目录内文件。",
      inputSchema: {
        type: "object",
        properties: {
          filename: { type: "string", description: "要删除的文件名" },
          outputPath: { type: "string", description: "输出目录，默认为 outputs/" },
          confirm: { type: "boolean", description: "必须为 true 确认删除" },
        },
        required: ["filename", "confirm"],
      },
    },

    // === 角色映射表 ===
    {
      name: "elevenlabs_set_character_voice",
      description: "设置角色名到 voiceId 的映射。如果已有则覆盖。",
      inputSchema: {
        type: "object",
        properties: {
          characterName: { type: "string", description: "角色名称" },
          voiceId: { type: "string", description: "音色 ID" },
        },
        required: ["characterName", "voiceId"],
      },
    },
    {
      name: "elevenlabs_get_character_voice",
      description: "根据角色名查询对应的 voiceId。未找到返回 null。",
      inputSchema: {
        type: "object",
        properties: {
          characterName: { type: "string", description: "角色名称" },
        },
        required: ["characterName"],
      },
    },
    {
      name: "elevenlabs_list_character_voices",
      description: "列出所有角色名到 voiceId 的映射。",
      inputSchema: {
        type: "object",
        properties: {},
      },
    },
    {
      name: "elevenlabs_delete_character_voice",
      description: "删除指定角色名的映射。需要 confirm: true 确认。",
      inputSchema: {
        type: "object",
        properties: {
          characterName: { type: "string", description: "角色名称" },
          confirm: { type: "boolean", description: "必须为 true 确认删除" },
        },
        required: ["characterName", "confirm"],
      },
    },
  ],
}));

// ---- Tool 调用分发 ----

server.setRequestHandler(
  CallToolRequestSchema,
  async (request: CallToolRequest) => {
    const { name, arguments: args } = request.params;

    switch (name) {
      // 账户与模型
      case "elevenlabs_get_user":
        return handleGetUser(args as GetUserParams);
      case "elevenlabs_get_subscription":
        return handleGetSubscription(args as GetSubscriptionParams);
      case "elevenlabs_list_models":
        return handleListModels(args as ListModelsParams);

      // 音色
      case "elevenlabs_list_voices":
        return handleListVoices(args as ListVoicesParams);
      case "elevenlabs_get_voice":
        return handleGetVoice(args as GetVoiceParams);
      case "elevenlabs_get_voice_settings":
        return handleGetVoiceSettings(args as GetVoiceSettingsParams);
      case "elevenlabs_update_voice":
        return handleUpdateVoice(args as UpdateVoiceParams);
      case "elevenlabs_update_voice_settings":
        return handleUpdateVoiceSettings(args as UpdateVoiceSettingsParams);
      case "elevenlabs_delete_voice":
        return handleDeleteVoice(args as DeleteVoiceParams);

      // 生成
      case "elevenlabs_text_to_dialogue":
        return handleTextToDialogue(args as TextToDialogueParams);
      case "elevenlabs_design_voice_previews":
        return handleDesignVoicePreviews(args as DesignVoicePreviewsParams);
      case "elevenlabs_create_voice_from_preview":
        return handleCreateVoiceFromPreview(args as CreateVoiceFromPreviewParams);

      // 历史
      case "elevenlabs_list_history":
        return handleListHistory(args as ListHistoryParams);
      case "elevenlabs_get_history_item":
        return handleGetHistoryItem(args as GetHistoryItemParams);
      case "elevenlabs_download_history_audio":
        return handleDownloadHistoryAudio(args as DownloadHistoryAudioParams);
      case "elevenlabs_download_history_items":
        return handleDownloadHistoryItems(args as DownloadHistoryItemsParams);
      case "elevenlabs_delete_history_item":
        return handleDeleteHistoryItem(args as DeleteHistoryItemParams);

      // 共享音色
      case "elevenlabs_list_shared_voices":
        return handleListSharedVoices(args as ListSharedVoicesParams);
      case "elevenlabs_add_shared_voice":
        return handleAddSharedVoice(args as AddSharedVoiceParams);

      // 本地文件
      case "elevenlabs_list_local_audio":
        return handleListLocalAudio(args as ListLocalAudioParams);
      case "elevenlabs_delete_local_audio":
        return handleDeleteLocalAudio(args as DeleteLocalAudioParams);

      // 角色映射表
      case "elevenlabs_set_character_voice":
        return handleSetCharacterVoice(args as SetCharacterVoiceParams);
      case "elevenlabs_get_character_voice":
        return handleGetCharacterVoice(args as GetCharacterVoiceParams);
      case "elevenlabs_list_character_voices":
        return handleListCharacterVoices(args as ListCharacterVoicesParams);
      case "elevenlabs_delete_character_voice":
        return handleDeleteCharacterVoice(args as DeleteCharacterVoiceParams);

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }
);

// ---- 处理器：账户与模型 ----

async function handleGetUser(_params: GetUserParams) {
  const data = await getUser();
  return jsonResult(sanitizeUserInfo(data));
}

async function handleGetSubscription(_params: GetSubscriptionParams) {
  const data = await getSubscription();
  return jsonResult(data);
}

async function handleListModels(_params: ListModelsParams) {
  const data = await listModels();
  return jsonResult(data);
}

// ---- 处理器：音色 ----

async function handleListVoices(params: ListVoicesParams) {
  const validated = ListVoicesSchema.parse(params);
  const query: Record<string, string> = {};
  if (validated.search) query.search = validated.search;
  if (validated.pageSize) query.page_size = String(validated.pageSize);
  if (validated.sort) query.sort = validated.sort;
  if (validated.sortDirection) query.sort_direction = validated.sortDirection;
  if (validated.voiceType) query.voice_type = validated.voiceType;
  if (validated.category) query.category = validated.category;
  const data = await listVoices(query);
  return jsonResult(data);
}

async function handleGetVoice(params: GetVoiceParams) {
  const validated = GetVoiceSchema.parse(params);
  const data = await getVoice(validated.voiceId);
  return jsonResult(data);
}

async function handleGetVoiceSettings(params: GetVoiceSettingsParams) {
  const validated = GetVoiceSettingsSchema.parse(params);
  const data = await getVoiceSettings(validated.voiceId);
  return jsonResult(data);
}

async function handleUpdateVoice(params: UpdateVoiceParams) {
  const validated = UpdateVoiceSchema.parse(params);
  const data = await updateVoice(validated.voiceId, {
    name: validated.name,
    description: validated.description,
    labels: validated.labels,
  });
  return jsonResult(data);
}

async function handleUpdateVoiceSettings(params: UpdateVoiceSettingsParams) {
  const validated = UpdateVoiceSettingsSchema.parse(params);
  const data = await updateVoiceSettings(validated.voiceId, {
    stability: validated.stability,
    similarity_boost: validated.similarityBoost,
    style: validated.style,
    use_speaker_boost: validated.useSpeakerBoost,
    speed: validated.speed,
  });
  return jsonResult(data);
}

async function handleDeleteVoice(params: DeleteVoiceParams) {
  const validated = DeleteVoiceSchema.parse(params);
  const data = await deleteVoice(validated.voiceId);
  return jsonResult(data);
}

// ---- 处理器：生成 ----

async function handleTextToDialogue(params: TextToDialogueParams) {
  const validated = TextToDialogueSchema.parse(params);

  // 对每个输入项，解析 voice_id（优先直接传入，其次通过 characterName 查找）
  const resolvedInputs = await Promise.all(
    validated.inputs.map(async (item) => {
      const voiceId = item.voice_id
        ?? (item.characterName
          ? await characterVoiceMap.resolveVoiceId(item.characterName)
          : undefined);

      if (!voiceId) {
        const label = item.characterName ?? "(unnamed)";
        throw new Error(
          `Input for "${label}" must have voice_id or characterName. characterName requires a pre-configured mapping via elevenlabs_set_character_voice.`
        );
      }

      return { text: item.text, voice_id: voiceId };
    })
  );

  const totalChars = resolvedInputs.reduce(
    (sum, item) => sum + item.text.length,
    0
  );
  if (totalChars > 2000) {
    throw new Error(
      `Total text length across inputs is ${totalChars} characters. For reliable generation, keep it at or below 2,000 characters.`
    );
  }

  const audioBuffer = await convertDialogue({
    inputs: resolvedInputs,
    model_id: validated.modelId,
    language_code: validated.languageCode,
    output_format: validated.outputFormat,
    seed: validated.seed,
    apply_text_normalization: validated.applyTextNormalization,
  });

  const timestamp = Date.now();
  const ext = validated.outputFormat.startsWith("mp3") ? "mp3" : "wav";
  const filename = `dialogue_${timestamp}.${ext}`;

  const { audioPath, bytesWritten } = await writeAudioFile(
    audioBuffer,
    filename,
    validated.outputPath
  );

  return jsonResult({
    audioPath,
    bytesWritten,
    filename,
    audioType: "dialogue_audio",
    modelId: validated.modelId,
    outputFormat: validated.outputFormat,
  });
}

async function handleDesignVoicePreviews(params: DesignVoicePreviewsParams) {
  const validated = DesignVoicePreviewsSchema.parse(params);

  const response = await designVoicePreviews({
    voice_description: validated.voiceDescription,
    text: validated.text,
    auto_generate_text: validated.autoGenerateText,
    model_id: validated.modelId,
    seed: validated.seed,
    guidance_scale: validated.guidanceScale,
    loudness: validated.loudness,
    should_enhance: validated.shouldEnhance,
  });

  const previews = await Promise.all(
    response.previews.map(async (preview, index) => {
      const audioBuffer = Buffer.from(preview.audio_base_64, "base64");
      // 有 characterName 时使用 "{角色名}预览_{序号}"，否则沿用旧规则
      const filename = validated.characterName
        ? `${sanitizeFilename(validated.characterName)}预览_${index + 1}.mp3`
        : `voice_preview_${preview.generated_voice_id}.mp3`;
      const { audioPath } = await writeAudioFile(
        audioBuffer,
        filename,
        validated.outputDir
      );
      return {
        generatedVoiceId: preview.generated_voice_id,
        audioPath,
        filename,
        audioType: "voice_preview",
      };
    })
  );

  return jsonResult({ previewText: response.text, previews });
}

async function handleCreateVoiceFromPreview(
  params: CreateVoiceFromPreviewParams
) {
  const validated = CreateVoiceFromPreviewSchema.parse(params);

  const response = await createVoiceFromPreview({
    voice_name: validated.voiceName,
    voice_description: validated.voiceDescription,
    generated_voice_id: validated.generatedVoiceId,
  });

  return jsonResult({ voiceId: response.voice_id, voiceName: validated.voiceName });
}

// ---- 处理器：历史 ----

async function handleListHistory(params: ListHistoryParams) {
  const validated = ListHistorySchema.parse(params);
  const query: Record<string, string> = {};
  if (validated.pageSize) query.page_size = String(validated.pageSize);
  if (validated.voiceId) query.voice_id = validated.voiceId;
  if (validated.modelId) query.model_id = validated.modelId;
  if (validated.search) query.search = validated.search;
  if (validated.sortDirection) query.sort_direction = validated.sortDirection;
  if (validated.dateBeforeUnix) query.date_before_unix = String(validated.dateBeforeUnix);
  if (validated.dateAfterUnix) query.date_after_unix = String(validated.dateAfterUnix);
  const data = await listHistory(query);
  return jsonResult(data);
}

async function handleGetHistoryItem(params: GetHistoryItemParams) {
  const validated = GetHistoryItemSchema.parse(params);
  const data = await getHistoryItem(validated.historyItemId);
  return jsonResult(data);
}

async function handleDownloadHistoryAudio(params: DownloadHistoryAudioParams) {
  const validated = DownloadHistoryAudioSchema.parse(params);
  const audioBuffer = await downloadHistoryAudio(validated.historyItemId);

  const ext = validated.outputFormat === "wav" ? "wav" : "mp3";
  const filename = `history_${validated.historyItemId}.${ext}`;

  const { audioPath, bytesWritten } = await writeAudioFile(
    audioBuffer,
    filename,
    validated.outputPath
  );
  return jsonResult({ audioPath, bytesWritten, historyItemId: validated.historyItemId });
}

async function handleDownloadHistoryItems(params: DownloadHistoryItemsParams) {
  const validated = DownloadHistoryItemsSchema.parse(params);
  const audioBuffer = await downloadHistoryItems(
    validated.historyItemIds,
    validated.outputFormat
  );

  const isZip = validated.historyItemIds.length > 1;
  const ext = isZip ? "zip" : validated.outputFormat === "wav" ? "wav" : "mp3";
  const timestamp = Date.now();
  const filename = `history_batch_${timestamp}.${ext}`;

  const { audioPath, bytesWritten } = await writeAudioFile(
    audioBuffer,
    filename,
    validated.outputPath
  );
  return jsonResult({ audioPath, bytesWritten, count: validated.historyItemIds.length });
}

async function handleDeleteHistoryItem(params: DeleteHistoryItemParams) {
  const validated = DeleteHistoryItemSchema.parse(params);
  const data = await deleteHistoryItem(validated.historyItemId);
  return jsonResult(data);
}

// ---- 处理器：共享音色 ----

async function handleListSharedVoices(params: ListSharedVoicesParams) {
  const validated = ListSharedVoicesSchema.parse(params);
  const query: Record<string, string> = {};
  if (validated.pageSize) query.page_size = String(validated.pageSize);
  if (validated.search) query.search = validated.search;
  if (validated.category) query.category = validated.category;
  if (validated.language) query.language = validated.language;
  if (validated.locale) query.locale = validated.locale;
  if (validated.gender) query.gender = validated.gender;
  if (validated.accent) query.accent = validated.accent;
  if (validated.age) query.age = validated.age;
  if (validated.page !== undefined) query.page = String(validated.page);
  if (validated.sort) query.sort = validated.sort;
  const data = await listSharedVoices(query);
  return jsonResult(data);
}

async function handleAddSharedVoice(params: AddSharedVoiceParams) {
  const validated = AddSharedVoiceSchema.parse(params);
  const data = await addSharedVoice(
    validated.publicUserId,
    validated.voiceId,
    validated.newName
  );
  return jsonResult(data);
}

// ---- 处理器：本地文件 ----

async function handleListLocalAudio(params: ListLocalAudioParams) {
  try {
    const targetDir = path.resolve(params.outputPath ?? DEFAULT_OUTPUT_DIR);
    const entries = await fs.readdir(targetDir, { withFileTypes: true });
    const files = entries
      .filter((e) => e.isFile() && /\.(mp3|wav|zip)$/i.test(e.name))
      .map((e) => ({
        filename: e.name,
        path: path.join(targetDir, e.name),
      }));
    return jsonResult({ directory: targetDir, files, count: files.length });
  } catch {
    return jsonResult({ directory: DEFAULT_OUTPUT_DIR, files: [], count: 0 });
  }
}

async function handleDeleteLocalAudio(params: DeleteLocalAudioParams) {
  const validated = DeleteLocalAudioSchema.parse(params);
  const targetDir = path.resolve(validated.outputPath ?? DEFAULT_OUTPUT_DIR);
  const filePath = path.join(targetDir, validated.filename);

  // 安全检查：确保文件路径在目标目录内
  const resolvedPath = path.resolve(filePath);
  if (!resolvedPath.startsWith(targetDir)) {
    throw new Error(`File path escapes output directory: ${validated.filename}`);
  }

  await fs.unlink(resolvedPath);
  return jsonResult({ deleted: resolvedPath });
}

// ---- 处理器：角色映射表 ----

async function handleSetCharacterVoice(params: SetCharacterVoiceParams) {
  const validated = SetCharacterVoiceSchema.parse(params);
  await characterVoiceMap.set(validated.characterName, validated.voiceId);
  return jsonResult({
    characterName: validated.characterName,
    voiceId: validated.voiceId,
  });
}

async function handleGetCharacterVoice(params: GetCharacterVoiceParams) {
  const validated = GetCharacterVoiceSchema.parse(params);
  const voiceId = await characterVoiceMap.get(validated.characterName);
  return jsonResult({
    characterName: validated.characterName,
    voiceId: voiceId ?? null,
  });
}

async function handleListCharacterVoices(_params: ListCharacterVoicesParams) {
  const record = await characterVoiceMap.list();
  return jsonResult({ mappings: record, count: Object.keys(record).length });
}

async function handleDeleteCharacterVoice(params: DeleteCharacterVoiceParams) {
  const validated = DeleteCharacterVoiceSchema.parse(params);
  const deleted = await characterVoiceMap.delete(validated.characterName);
  if (!deleted) {
    throw new Error(
      `Character "${validated.characterName}" not found in voice mapping.`
    );
  }
  return jsonResult({ deleted: validated.characterName });
}

// ---- 启动 ----

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error("MCP Server startup failed:", message);
  process.exit(1);
});
