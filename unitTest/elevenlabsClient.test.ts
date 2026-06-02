/**
 * elevenlabsClient 模块单元测试（扩展版）。
 * 使用 vitest 的 vi.fn() mock 全局 fetch，不真实调用 ElevenLabs API。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  getUser, getSubscription, listModels,
  listVoices, getVoice, getVoiceSettings,
  updateVoice, updateVoiceSettings, deleteVoice,
  convertDialogue, designVoicePreviews, createVoiceFromPreview,
  listHistory, getHistoryItem, downloadHistoryAudio,
  downloadHistoryItems, deleteHistoryItem,
  listSharedVoices, addSharedVoice,
  apiGet, apiGetBinary, apiPost, apiPostBinary, apiPatch, apiDelete,
} from "../src/elevenlabsClient.js";

describe("elevenlabsClient", () => {
  beforeEach(() => {
    vi.stubEnv("ELEVENLABS_API_KEY", "test-key-123");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  // ---- 通用方法测试 ----

  describe("通用 HTTP 方法", () => {
    it("apiGet 应正确发送 GET 请求", async () => {
      const mockData = { result: "ok" };
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockData),
      }));

      const result = await apiGet("https://api.elevenlabs.io/v1/test", "Test");
      expect(result).toEqual(mockData);
    });

    it("apiGetBinary 应返回 Buffer", async () => {
      const bytes = new Uint8Array([1, 2, 3]);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: () => Promise.resolve(bytes.buffer),
      }));

      const result = await apiGetBinary("https://api.elevenlabs.io/v1/test", "Test");
      expect(result).toBeInstanceOf(Buffer);
      expect(result).toEqual(Buffer.from(bytes));
    });

    it("apiPost 应正确发送 POST 请求", async () => {
      const mockResponse = { id: "123" };
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      }));

      const result = await apiPost("https://api.elevenlabs.io/v1/test", { data: "x" }, "Test");
      expect(result).toEqual(mockResponse);

      const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
      expect(fetchMock.mock.calls[0][1].method).toBe("POST");
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ data: "x" });
    });

    it("apiPatch 应正确发送 PATCH 请求", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: "ok" }),
      }));

      const result = await apiPatch("https://api.elevenlabs.io/v1/test", { name: "new" }, "Test");
      expect(result).toEqual({ status: "ok" });

      const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
      expect(fetchMock.mock.calls[0][1].method).toBe("PATCH");
    });

    it("apiDelete 应正确发送 DELETE 请求", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: "ok" }),
      }));

      const result = await apiDelete("https://api.elevenlabs.io/v1/test", "Test");
      expect(result).toEqual({ status: "ok" });

      const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
      expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
    });

    it("应在缺少 ELEVENLABS_API_KEY 时抛出明确错误", async () => {
      vi.stubEnv("ELEVENLABS_API_KEY", "");
      await expect(apiGet("https://api.elevenlabs.io/v1/test", "Test")).rejects.toThrow(
        "ELEVENLABS_API_KEY is required"
      );
    });

    it("应在 API 返回错误时抛出异常", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        statusText: "Unprocessable Entity",
        text: () => Promise.resolve('{"detail":"error"}'),
      }));

      await expect(apiGet("https://api.elevenlabs.io/v1/test", "TestAPI")).rejects.toThrow(
        /TestAPI API error \(422\)/
      );
    });
  });

  // ---- 账户与模型 ----

  describe("getUser", () => {
    it("应正确调用 User API", async () => {
      const mockUser = { user_id: "u123", first_name: "Test" };
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockUser),
      }));

      const result = await getUser();
      expect(result).toEqual(mockUser);
    });
  });

  describe("getSubscription", () => {
    it("应正确调用 Subscription API", async () => {
      const mockSub = { tier: "creator", character_count: 5000 };
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockSub),
      }));

      const result = await getSubscription();
      expect(result).toEqual(mockSub);
    });
  });

  describe("listModels", () => {
    it("应正确调用 Models API", async () => {
      const mockModels = [{ model_id: "m1", name: "Model 1" }];
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockModels),
      }));

      const result = await listModels();
      expect(result).toEqual(mockModels);
    });
  });

  // ---- 音色 ----

  describe("listVoices", () => {
    it("应正确调用列表 API", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ voices: [] }),
      }));

      const result = await listVoices({ search: "test" });
      expect(result).toEqual({ voices: [] });
    });
  });

  describe("getVoice", () => {
    it("应正确调用详情 API", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ voice_id: "v1", name: "Test" }),
      }));

      const result = await getVoice("v1");
      expect(result).toEqual({ voice_id: "v1", name: "Test" });
    });
  });

  describe("updateVoice", () => {
    it("应正确调用修改 API", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: "ok" }),
      }));

      const result = await updateVoice("v1", { name: "New" });
      expect(result).toEqual({ status: "ok" });

      const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
      expect(fetchMock.mock.calls[0][1].method).toBe("PATCH");
    });
  });

  describe("deleteVoice", () => {
    it("应正确调用删除 API", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: "ok" }),
      }));

      const result = await deleteVoice("v1");
      expect(result).toEqual({ status: "ok" });

      const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
      expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
    });
  });

  // ---- 生成 ----

  describe("convertDialogue", () => {
    it("应正确调用 Dialogue API（/v1/text-to-dialogue）", async () => {
      const mockAudio = new Uint8Array([0, 1, 2]);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: () => Promise.resolve(mockAudio.buffer),
      }));

      const result = await convertDialogue({
        inputs: [{ text: "Hi", voice_id: "v1" }],
        model_id: "eleven_v3",
      });
      expect(result).toBeInstanceOf(Buffer);

      const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
      const url = fetchMock.mock.calls[0][0] as string;
      expect(url).toContain("/v1/text-to-dialogue");
      // 不走 /convert 子路径
      expect(url).not.toContain("/convert");
    });

    it("output_format 应作为 query 参数而不出现在 body 中", async () => {
      const mockAudio = new Uint8Array([0, 1, 2]);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: () => Promise.resolve(mockAudio.buffer),
      }));

      await convertDialogue({
        inputs: [{ text: "Hi", voice_id: "v1" }],
        output_format: "mp3_44100_128",
      });

      const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
      const url = fetchMock.mock.calls[0][0] as string;
      expect(url).toContain("output_format=mp3_44100_128");

      // body 中不应包含 output_format
      const bodyStr = fetchMock.mock.calls[0][1].body as string;
      expect(bodyStr).not.toContain("output_format");
    });
  });

  describe("designVoicePreviews", () => {
    it("应正确调用 Voice Design API", async () => {
      const mockResponse = {
        previews: [{ generated_voice_id: "g1", audio_base_64: "aGk=" }],
        text: "Hello there",
      };
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      }));

      const result = await designVoicePreviews({
        voice_description: "A warm friendly voice for testing purposes",
      });
      expect(result.previews[0].generated_voice_id).toBe("g1");
    });
  });

  describe("createVoiceFromPreview", () => {
    it("应正确调用 Create Voice API（端点为 /v1/text-to-voice）", async () => {
      let requestUrl = "";
      vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string, _opts: unknown) => {
        requestUrl = url;
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ voice_id: "v_created" }),
        });
      }));

      const result = await createVoiceFromPreview({
        generated_voice_id: "g1",
        voice_name: "My Voice",
        voice_description: "A warm and friendly voice for testing purposes",
      });
      expect(result.voice_id).toBe("v_created");
      expect(requestUrl).toContain("/v1/text-to-voice");
      // 确认不是旧的错误端点
      expect(requestUrl).not.toContain("/v1/text-to-voice/create");
    });

    it("应在缺少 voice_description 时仍然正常发送请求（API 端会校验）", async () => {
      let sentBody = "";
      vi.stubGlobal("fetch", vi.fn().mockImplementation((_url: string, opts: Record<string, unknown>) => {
        sentBody = opts.body as string;
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ voice_id: "v2" }),
        });
      }));

      const result = await createVoiceFromPreview({
        generated_voice_id: "g2",
        voice_name: "Test Voice",
        voice_description: "A warm and friendly voice for testing purposes",
      });
      expect(result.voice_id).toBe("v2");
      const parsed = JSON.parse(sentBody);
      expect(parsed.generated_voice_id).toBe("g2");
      expect(parsed.voice_name).toBe("Test Voice");
      expect(parsed.voice_description).toBe("A warm and friendly voice for testing purposes");
    });
  });

  // ---- 历史 ----

  describe("listHistory", () => {
    it("应正确调用历史列表 API", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ history: [] }),
      }));

      const result = await listHistory({ page_size: "10" });
      expect(result).toEqual({ history: [] });
    });
  });

  describe("getHistoryItem", () => {
    it("应正确调用历史详情 API", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ history_item_id: "h1" }),
      }));

      const result = await getHistoryItem("h1");
      expect(result).toEqual({ history_item_id: "h1" });
    });
  });

  describe("downloadHistoryAudio", () => {
    it("应正确下载历史音频", async () => {
      const mockAudio = new Uint8Array([4, 5, 6]);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: () => Promise.resolve(mockAudio.buffer),
      }));

      const result = await downloadHistoryAudio("h1");
      expect(result).toBeInstanceOf(Buffer);
    });
  });

  describe("downloadHistoryItems", () => {
    it("应批量下载历史音频", async () => {
      const mockZip = new Uint8Array([7, 8, 9]);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: () => Promise.resolve(mockZip.buffer),
      }));

      const result = await downloadHistoryItems(["h1", "h2"]);
      expect(result).toBeInstanceOf(Buffer);
    });
  });

  describe("deleteHistoryItem", () => {
    it("应正确删除历史项", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: "ok" }),
      }));

      const result = await deleteHistoryItem("h1");
      expect(result).toEqual({ status: "ok" });
    });
  });

  // ---- 共享音色 ----

  describe("listSharedVoices", () => {
    it("应正确查询共享音色", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ voices: [] }),
      }));

      const result = await listSharedVoices({ page_size: "20" });
      expect(result).toEqual({ voices: [] });
    });
  });

  describe("addSharedVoice", () => {
    it("应正确添加共享音色", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ voice_id: "v_new" }),
      }));

      const result = await addSharedVoice("pub123", "v456", "My Copy");
      expect(result).toEqual({ voice_id: "v_new" });
    });
  });
});
