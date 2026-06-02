/**
 * MCP Tool 参数校验 Schema。
 * 使用 Zod 定义每个 tool 的入参结构并提供默认值与约束。
 */
import { z } from "zod";

// ---- 通用约束 ----

/** 对话输入项。支持 voice_id 或 characterName 之一 */
const DialogueInputSchema = z.object({
  text: z.string().min(1, "text must not be empty"),
  voice_id: z.string().optional(),
  characterName: z.string().optional(),
});

// ---- 账户与模型 ----

export const GetUserSchema = z.object({});
export type GetUserParams = z.infer<typeof GetUserSchema>;

export const GetSubscriptionSchema = z.object({});
export type GetSubscriptionParams = z.infer<typeof GetSubscriptionSchema>;

export const ListModelsSchema = z.object({});
export type ListModelsParams = z.infer<typeof ListModelsSchema>;

// ---- 音色 Voices ----

export const ListVoicesSchema = z.object({
  search: z.string().optional(),
  pageSize: z.number().int().min(1).max(100).default(30),
  sort: z.enum(["created_at_unix", "name"]).optional(),
  sortDirection: z.enum(["asc", "desc"]).optional(),
  voiceType: z
    .enum([
      "personal",
      "community",
      "default",
      "workspace",
      "non-default",
      "non-community",
      "saved",
    ])
    .optional(),
  category: z.enum(["premade", "cloned", "generated", "professional"]).optional(),
});
export type ListVoicesParams = z.infer<typeof ListVoicesSchema>;

export const GetVoiceSchema = z.object({
  voiceId: z.string().min(1, "voiceId must not be empty"),
});
export type GetVoiceParams = z.infer<typeof GetVoiceSchema>;

export const GetVoiceSettingsSchema = z.object({
  voiceId: z.string().min(1, "voiceId must not be empty"),
});
export type GetVoiceSettingsParams = z.infer<typeof GetVoiceSettingsSchema>;

export const UpdateVoiceSchema = z.object({
  voiceId: z.string().min(1, "voiceId must not be empty"),
  name: z.string().min(1, "name must not be empty"),
  description: z.string().optional(),
  labels: z.record(z.string(), z.string()).optional(),
});
export type UpdateVoiceParams = z.infer<typeof UpdateVoiceSchema>;

export const UpdateVoiceSettingsSchema = z.object({
  voiceId: z.string().min(1, "voiceId must not be empty"),
  stability: z.number().min(0).max(1).optional(),
  similarityBoost: z.number().min(0).max(1).optional(),
  style: z.number().min(0).max(1).optional(),
  useSpeakerBoost: z.boolean().optional(),
  speed: z.number().min(0.5).max(2).optional(),
});
export type UpdateVoiceSettingsParams = z.infer<
  typeof UpdateVoiceSettingsSchema
>;

export const DeleteVoiceSchema = z.object({
  voiceId: z.string().min(1, "voiceId must not be empty"),
  confirm: z.literal(true, {
    errorMap: () => ({ message: "confirm must be true to delete a voice" }),
  }),
});
export type DeleteVoiceParams = z.infer<typeof DeleteVoiceSchema>;

// ---- 音频生成 ----

export const TextToDialogueSchema = z.object({
  inputs: z
    .array(DialogueInputSchema)
    .min(1, "inputs must contain at least one entry")
    .max(10, "maximum 10 dialogue inputs allowed"),
  outputPath: z.string().optional(),
  modelId: z.literal("eleven_v3").default("eleven_v3"),
  languageCode: z.string().default("cmn"),
  outputFormat: z.string().default("mp3_44100_128"),
  seed: z.number().int().min(0).max(4294967295).optional(),
  applyTextNormalization: z.enum(["auto", "on", "off"]).default("auto"),
});
export type TextToDialogueParams = z.infer<typeof TextToDialogueSchema>;

export const DesignVoicePreviewsSchema = z.object({
  voiceDescription: z
    .string()
    .min(20, "voiceDescription must be at least 20 characters")
    .max(1000, "voiceDescription must be at most 1000 characters"),
  text: z
    .string()
    .min(100, "text must be at least 100 characters")
    .max(1000, "text must be at most 1000 characters")
    .optional(),
  autoGenerateText: z.boolean().default(true),
  characterName: z.string().optional(),
  modelId: z
    .enum(["eleven_multilingual_ttv_v2", "eleven_ttv_v3"])
    .default("eleven_ttv_v3"),
  outputDir: z.string().optional(),
  outputFormat: z.string().optional(),
  seed: z.number().int().min(0).max(2147483647).optional(),
  guidanceScale: z.number().min(0).max(100).default(5),
  loudness: z.number().min(-1).max(1).default(0.5),
  shouldEnhance: z.boolean().default(false),
});
export type DesignVoicePreviewsParams = z.infer<
  typeof DesignVoicePreviewsSchema
>;

export const CreateVoiceFromPreviewSchema = z.object({
  generatedVoiceId: z.string().min(1, "generatedVoiceId must not be empty"),
  voiceName: z.string().min(1, "voiceName must not be empty"),
  voiceDescription: z.string().optional(),
});
export type CreateVoiceFromPreviewParams = z.infer<
  typeof CreateVoiceFromPreviewSchema
>;

// ---- 生成历史 ----

export const ListHistorySchema = z.object({
  pageSize: z.number().int().min(1).max(1000).default(50),
  voiceId: z.string().optional(),
  modelId: z.string().optional(),
  search: z.string().optional(),
  sortDirection: z.enum(["asc", "desc"]).default("desc"),
  dateBeforeUnix: z.number().int().optional(),
  dateAfterUnix: z.number().int().optional(),
});
export type ListHistoryParams = z.infer<typeof ListHistorySchema>;

export const GetHistoryItemSchema = z.object({
  historyItemId: z.string().min(1, "historyItemId must not be empty"),
});
export type GetHistoryItemParams = z.infer<typeof GetHistoryItemSchema>;

export const DownloadHistoryAudioSchema = z.object({
  historyItemId: z.string().min(1, "historyItemId must not be empty"),
  outputPath: z.string().optional(),
  outputFormat: z.string().optional(),
});
export type DownloadHistoryAudioParams = z.infer<
  typeof DownloadHistoryAudioSchema
>;

export const DownloadHistoryItemsSchema = z.object({
  historyItemIds: z
    .array(z.string().min(1))
    .min(1, "at least one historyItemId required")
    .max(50, "maximum 50 history items"),
  outputPath: z.string().optional(),
  outputFormat: z.string().optional(),
});
export type DownloadHistoryItemsParams = z.infer<
  typeof DownloadHistoryItemsSchema
>;

export const DeleteHistoryItemSchema = z.object({
  historyItemId: z.string().min(1, "historyItemId must not be empty"),
  confirm: z.literal(true, {
    errorMap: () => ({
      message: "confirm must be true to delete a history item",
    }),
  }),
});
export type DeleteHistoryItemParams = z.infer<typeof DeleteHistoryItemSchema>;

// ---- 共享音色库 ----

export const ListSharedVoicesSchema = z.object({
  pageSize: z.number().int().min(1).max(100).default(30),
  search: z.string().optional(),
  category: z.enum(["professional", "famous", "high_quality"]).optional(),
  language: z.string().optional(),
  locale: z.string().optional(),
  gender: z.string().optional(),
  accent: z.string().optional(),
  age: z.string().optional(),
  page: z.number().int().min(0).default(0),
  sort: z.string().optional(),
});
export type ListSharedVoicesParams = z.infer<typeof ListSharedVoicesSchema>;

export const AddSharedVoiceSchema = z.object({
  publicUserId: z.string().min(1, "publicUserId must not be empty"),
  voiceId: z.string().min(1, "voiceId must not be empty"),
  newName: z.string().min(1, "newName must not be empty"),
});
export type AddSharedVoiceParams = z.infer<typeof AddSharedVoiceSchema>;

// ---- 本地文件管理 ----

export const ListLocalAudioSchema = z.object({
  outputPath: z.string().optional(),
});
export type ListLocalAudioParams = z.infer<typeof ListLocalAudioSchema>;

export const DeleteLocalAudioSchema = z.object({
  filename: z.string().min(1, "filename must not be empty"),
  outputPath: z.string().optional(),
  confirm: z.literal(true, {
    errorMap: () => ({
      message: "confirm must be true to delete a local file",
    }),
  }),
});
export type DeleteLocalAudioParams = z.infer<typeof DeleteLocalAudioSchema>;

// ---- 角色映射表 ----

export const SetCharacterVoiceSchema = z.object({
  characterName: z.string().min(1, "characterName must not be empty"),
  voiceId: z.string().min(1, "voiceId must not be empty"),
});
export type SetCharacterVoiceParams = z.infer<typeof SetCharacterVoiceSchema>;

export const GetCharacterVoiceSchema = z.object({
  characterName: z.string().min(1, "characterName must not be empty"),
});
export type GetCharacterVoiceParams = z.infer<typeof GetCharacterVoiceSchema>;

export const ListCharacterVoicesSchema = z.object({});
export type ListCharacterVoicesParams = z.infer<typeof ListCharacterVoicesSchema>;

export const DeleteCharacterVoiceSchema = z.object({
  characterName: z.string().min(1, "characterName must not be empty"),
  confirm: z.literal(true, {
    errorMap: () => ({
      message: "confirm must be true to delete a character voice mapping",
    }),
  }),
});
export type DeleteCharacterVoiceParams = z.infer<typeof DeleteCharacterVoiceSchema>;
