/**
 * characterVoiceMap 模块单元测试。
 * 测试映射表的 CRUD 和 resolveVoiceId 逻辑。
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { CharacterVoiceMap } from "../src/characterVoiceMap.js";

/** 测试用映射文件路径 */
const TEST_MAP_PATH = path.resolve("outputs", ".test-character-voice-map.json");

describe("CharacterVoiceMap", () => {
  let map: CharacterVoiceMap;

  beforeEach(async () => {
    map = new CharacterVoiceMap(TEST_MAP_PATH);
  });

  afterEach(async () => {
    try {
      await fs.unlink(TEST_MAP_PATH);
    } catch {
      // 文件可能不存在，忽略
    }
  });

  describe("空映射表", () => {
    it("list 应返回空对象", async () => {
      const record = await map.list();
      expect(record).toEqual({});
    });

    it("get 应返回 undefined", async () => {
      const result = await map.get("不存在");
      expect(result).toBeUndefined();
    });

    it("resolveVoiceId 应抛出错误", async () => {
      await expect(map.resolveVoiceId("不存在")).rejects.toThrow(
        /has no voiceId mapping/
      );
    });
  });

  describe("设置与查询", () => {
    it("set 后 get 应返回 voiceId", async () => {
      await map.set("哪吒", "v_nezha");
      const result = await map.get("哪吒");
      expect(result).toBe("v_nezha");
    });

    it("set 应可覆盖已有映射", async () => {
      await map.set("哪吒", "v1");
      await map.set("哪吒", "v2");
      const result = await map.get("哪吒");
      expect(result).toBe("v2");
    });

    it("set 后 list 应包含所有映射", async () => {
      await map.set("哪吒", "v1");
      await map.set("敖丙", "v2");
      const record = await map.list();
      expect(record).toEqual({ 哪吒: "v1", 敖丙: "v2" });
    });

    it("set 后 resolveVoiceId 应返回 voiceId", async () => {
      await map.set("哪吒", "v_nezha");
      const result = await map.resolveVoiceId("哪吒");
      expect(result).toBe("v_nezha");
    });
  });

  describe("删除", () => {
    it("delete 已有映射返回 true", async () => {
      await map.set("哪吒", "v1");
      const deleted = await map.delete("哪吒");
      expect(deleted).toBe(true);
      expect(await map.get("哪吒")).toBeUndefined();
    });

    it("delete 不存在映射返回 false", async () => {
      const deleted = await map.delete("不存在");
      expect(deleted).toBe(false);
    });
  });

  describe("持久化", () => {
    it("映射应在重启后保留", async () => {
      await map.set("哪吒", "v_nezha");

      // 模拟"重启"——创建新实例指向同一文件
      const newMap = new CharacterVoiceMap(TEST_MAP_PATH);
      const result = await newMap.get("哪吒");
      expect(result).toBe("v_nezha");
    });
  });
});
