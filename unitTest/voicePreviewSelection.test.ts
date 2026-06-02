/**
 * voicePreviewSelection 模块单元测试。
 * 测试预览缓存的存储、读取、解析选择逻辑。
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { VoicePreviewSelection } from "../src/voicePreviewSelection.js";

/** 测试用缓存文件路径 */
const TEST_CACHE_PATH = path.resolve(
  "outputs",
  ".test-voice-preview-cache.json"
);

describe("VoicePreviewSelection", () => {
  let selection: VoicePreviewSelection;

  beforeEach(async () => {
    selection = new VoicePreviewSelection(TEST_CACHE_PATH);
  });

  afterEach(async () => {
    try {
      await fs.unlink(TEST_CACHE_PATH);
    } catch {
      // 文件可能不存在，忽略
    }
  });

  describe("保存与查询", () => {
    it("saveSession 后 getSession 应返回完整会话", async () => {
      const sessionId = "test001";
      await selection.saveSession({
        previewSessionId: sessionId,
        voiceDescription: "测试音色",
        previews: [
          {
            previewIndex: 1,
            generatedVoiceId: "g1",
            audioPath: "/outputs/test_预览_1.mp3",
            filename: "test_预览_1.mp3",
          },
        ],
      });

      const session = await selection.getSession(sessionId);
      expect(session).toBeDefined();
      expect(session!.previews).toHaveLength(1);
      expect(session!.previews[0].generatedVoiceId).toBe("g1");
    });

    it("getSession 不存在的 sessionId 应返回 undefined", async () => {
      const result = await selection.getSession("noexist");
      expect(result).toBeUndefined();
    });
  });

  describe("resolvePreview", () => {
    it("应按 sessionId + previewIndex 正确解析", async () => {
      const sessionId = "res001";
      await selection.saveSession({
        previewSessionId: sessionId,
        voiceDescription: "测试",
        previews: [
          {
            previewIndex: 1,
            generatedVoiceId: "g1",
            audioPath: "/a.mp3",
            filename: "a.mp3",
          },
          {
            previewIndex: 2,
            generatedVoiceId: "g2",
            audioPath: "/b.mp3",
            filename: "b.mp3",
          },
        ],
      });

      const entry = await selection.resolvePreview(sessionId, 2);
      expect(entry.generatedVoiceId).toBe("g2");
    });

    it("resolvePreview 不存在的 sessionId 应抛出错误", async () => {
      await expect(
        selection.resolvePreview("noexist", 1)
      ).rejects.toThrow(/not found/);
    });

    it("resolvePreview 不存在的 previewIndex 应抛出错误", async () => {
      const sessionId = "res002";
      await selection.saveSession({
        previewSessionId: sessionId,
        voiceDescription: "测试",
        previews: [
          {
            previewIndex: 1,
            generatedVoiceId: "g1",
            audioPath: "/a.mp3",
            filename: "a.mp3",
          },
        ],
      });

      await expect(
        selection.resolvePreview(sessionId, 3)
      ).rejects.toThrow(/not found/);
    });
  });
});
