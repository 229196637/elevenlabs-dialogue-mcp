/**
 * ElevenLabs REST API 客户端封装。
 * 封装通用请求方法、认证处理和所有 ElevenLabs API 端点调用。
 */
import * as path from "node:path";

/** ElevenLabs API Base URL */
const BASE_URL = "https://api.elevenlabs.io";

/** 从 MCP 配置注入的环境变量中读取 API Key */
function getApiKey(): string {
  const key = process.env["ELEVENLABS_API_KEY"];
  if (!key || key.trim().length === 0) {
    throw new Error(
      "ELEVENLABS_API_KEY is required. Configure it via MCP server env block."
    );
  }
  return key;
}

/** 构建带认证的请求头 */
function buildHeaders(): Record<string, string> {
  return {
    "xi-api-key": getApiKey(),
    "Content-Type": "application/json",
  };
}

/** 通用请求错误处理 */
async function checkResponse(
  response: Response,
  apiName: string
): Promise<void> {
  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      `ElevenLabs ${apiName} API error (${response.status}): ${response.statusText}. ${errorBody}`
    );
  }
}

// ---- 通用 HTTP 方法 ----

/** GET 请求，返回 JSON */
export async function apiGet<T>(url: string, apiName: string): Promise<T> {
  const response = await fetch(url, { method: "GET", headers: buildHeaders() });
  await checkResponse(response, apiName);
  return response.json() as Promise<T>;
}

/** GET 请求，返回二进制 Buffer */
export async function apiGetBinary(
  url: string,
  apiName: string
): Promise<Buffer> {
  const response = await fetch(url, { method: "GET", headers: buildHeaders() });
  await checkResponse(response, apiName);
  const ab = await response.arrayBuffer();
  return Buffer.from(ab);
}

/** POST 请求，返回 JSON */
export async function apiPost<T>(
  url: string,
  body: unknown,
  apiName: string
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify(body),
  });
  await checkResponse(response, apiName);
  return response.json() as Promise<T>;
}

/** POST 请求，返回二进制 Buffer */
export async function apiPostBinary(
  url: string,
  body: unknown,
  apiName: string
): Promise<Buffer> {
  const response = await fetch(url, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify(body),
  });
  await checkResponse(response, apiName);
  const ab = await response.arrayBuffer();
  return Buffer.from(ab);
}

/** PATCH 请求，返回 JSON */
export async function apiPatch<T>(
  url: string,
  body: unknown,
  apiName: string
): Promise<T> {
  const response = await fetch(url, {
    method: "PATCH",
    headers: buildHeaders(),
    body: JSON.stringify(body),
  });
  await checkResponse(response, apiName);
  return response.json() as Promise<T>;
}

/** DELETE 请求，返回 JSON */
export async function apiDelete<T>(
  url: string,
  apiName: string
): Promise<T> {
  const response = await fetch(url, {
    method: "DELETE",
    headers: buildHeaders(),
  });
  await checkResponse(response, apiName);
  return response.json() as Promise<T>;
}

// ---- 类型定义 ----

/** 对话输入项 */
export interface DialogueInput {
  text: string;
  voice_id: string;
}

/** 音色预览 */
interface VoicePreview {
  generated_voice_id: string;
  audio_base_64: string;
}

/** 音色预览 API 响应 */
interface DesignVoiceResponse {
  previews: VoicePreview[];
  text: string;
}

// ---- 账户与模型 ----

/** 获取当前用户信息 */
export async function getUser(): Promise<unknown> {
  return apiGet(`${BASE_URL}/v1/user`, "Get User");
}

/** 获取用户订阅信息 */
export async function getSubscription(): Promise<unknown> {
  return apiGet(`${BASE_URL}/v1/user/subscription`, "Get Subscription");
}

/** 获取可用模型列表 */
export async function listModels(): Promise<unknown> {
  return apiGet(`${BASE_URL}/v1/models`, "List Models");
}

// ---- 音色 Voices ----

/** 查询音色列表 */
export async function listVoices(params?: Record<string, string>): Promise<unknown> {
  const qs = params ? "?" + new URLSearchParams(params).toString() : "";
  return apiGet(`${BASE_URL}/v1/voices${qs}`, "List Voices");
}

/** 获取单个音色详情 */
export async function getVoice(voiceId: string): Promise<unknown> {
  return apiGet(`${BASE_URL}/v1/voices/${voiceId}`, "Get Voice");
}

/** 获取音色设置 */
export async function getVoiceSettings(voiceId: string): Promise<unknown> {
  return apiGet(
    `${BASE_URL}/v1/voices/${voiceId}/settings`,
    "Get Voice Settings"
  );
}

/** 修改音色元信息 */
export async function updateVoice(
  voiceId: string,
  data: { name: string; description?: string; labels?: Record<string, string> }
): Promise<unknown> {
  return apiPatch(
    `${BASE_URL}/v1/voices/${voiceId}`,
    data,
    "Update Voice"
  );
}

/** 修改音色设置 */
export async function updateVoiceSettings(
  voiceId: string,
  settings: {
    stability?: number;
    similarity_boost?: number;
    style?: number;
    use_speaker_boost?: boolean;
    speed?: number;
  }
): Promise<unknown> {
  return apiPatch(
    `${BASE_URL}/v1/voices/${voiceId}/settings`,
    settings,
    "Update Voice Settings"
  );
}

/** 删除音色 */
export async function deleteVoice(voiceId: string): Promise<unknown> {
  return apiDelete(
    `${BASE_URL}/v1/voices/${voiceId}`,
    "Delete Voice"
  );
}

// ---- 音频生成 ----

/** Text to Speech：单人文本转语音 */
export async function textToSpeech(params: {
  voiceId: string;
  text: string;
  modelId?: string;
  languageCode?: string;
  outputFormat?: string;
  seed?: number;
  applyTextNormalization?: "auto" | "on" | "off";
}): Promise<Buffer> {
  const qs = new URLSearchParams();
  if (params.outputFormat) qs.set("output_format", params.outputFormat);
  const qsStr = qs.toString();
  const url = `${BASE_URL}/v1/text-to-speech/${params.voiceId}${
    qsStr ? "?" + qsStr : ""
  }`;
  return apiPostBinary(
    url,
    {
      text: params.text,
      model_id: params.modelId ?? "eleven_multilingual_v2",
      language_code: params.languageCode,
      seed: params.seed,
      apply_text_normalization: params.applyTextNormalization ?? "auto",
    },
    "Text to Speech"
  );
}

/** Text to Dialogue：多人对话音频 */
export async function convertDialogue(params: {
  inputs: DialogueInput[];
  model_id?: string;
  language_code?: string;
  output_format?: string;
  seed?: number;
  apply_text_normalization?: "auto" | "on" | "off";
}): Promise<Buffer> {
  return apiPostBinary(
    `${BASE_URL}/v1/text-to-dialogue/convert`,
    params,
    "Text to Dialogue"
  );
}

/** Voice Design：生成音色预览 */
export async function designVoicePreviews(params: {
  voice_description: string;
  text?: string;
  auto_generate_text?: boolean;
  model_id?: "eleven_multilingual_ttv_v2" | "eleven_ttv_v3";
  seed?: number;
  guidance_scale?: number;
  loudness?: number;
  should_enhance?: boolean;
}): Promise<DesignVoiceResponse> {
  return apiPost(
    `${BASE_URL}/v1/text-to-voice/design`,
    params,
    "Voice Design"
  );
}

/** Create Voice from Preview */
export async function createVoiceFromPreview(params: {
  voice_name: string;
  voice_description?: string;
  generated_voice_id: string;
}): Promise<{ voice_id: string }> {
  return apiPost(
    `${BASE_URL}/v1/text-to-voice/create`,
    params,
    "Create Voice"
  );
}

// ---- 生成历史 ----

/** 查询生成历史列表 */
export async function listHistory(params?: Record<string, string>): Promise<unknown> {
  const qs = params ? "?" + new URLSearchParams(params).toString() : "";
  return apiGet(`${BASE_URL}/v1/history${qs}`, "List History");
}

/** 获取单条历史详情 */
export async function getHistoryItem(historyItemId: string): Promise<unknown> {
  return apiGet(
    `${BASE_URL}/v1/history/${historyItemId}`,
    "Get History Item"
  );
}

/** 下载单条历史音频 */
export async function downloadHistoryAudio(
  historyItemId: string
): Promise<Buffer> {
  return apiGetBinary(
    `${BASE_URL}/v1/history/${historyItemId}/audio`,
    "Download History Audio"
  );
}

/** 批量下载历史音频（zip） */
export async function downloadHistoryItems(
  historyItemIds: string[],
  outputFormat?: string
): Promise<Buffer> {
  return apiPostBinary(
    `${BASE_URL}/v1/history/download`,
    {
      history_item_ids: historyItemIds,
      output_format: outputFormat,
    },
    "Download History Items"
  );
}

/** 删除历史项 */
export async function deleteHistoryItem(
  historyItemId: string
): Promise<unknown> {
  return apiDelete(
    `${BASE_URL}/v1/history/${historyItemId}`,
    "Delete History Item"
  );
}

// ---- 共享音色库 ----

/** 查询共享音色列表 */
export async function listSharedVoices(params?: Record<string, string>): Promise<unknown> {
  const qs = params ? "?" + new URLSearchParams(params).toString() : "";
  return apiGet(
    `${BASE_URL}/v1/shared-voices${qs}`,
    "List Shared Voices"
  );
}

/** 添加共享音色到账号 */
export async function addSharedVoice(
  publicUserId: string,
  voiceId: string,
  newName: string
): Promise<unknown> {
  return apiPost(
    `${BASE_URL}/v1/voices/add/${publicUserId}/${voiceId}`,
    { new_name: newName },
    "Add Shared Voice"
  );
}
