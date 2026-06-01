/**
 * fileWriter 模块单元测试。
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import * as os from "node:os";
import { writeAudioFile } from "../src/fileWriter.js";

describe("fileWriter", () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = path.join(os.tmpdir(), `mcp-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await fs.mkdir(tmpDir, { recursive: true });
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("应写入音频 Buffer 并返回文件路径与字节数", async () => {
    const audioData = Buffer.from([0x01, 0x02, 0x03, 0x04]);
    const result = await writeAudioFile(audioData, "test.mp3", tmpDir);

    expect(result.audioPath).toBe(path.join(tmpDir, "test.mp3"));
    expect(result.bytesWritten).toBe(4);

    const fileContent = await fs.readFile(result.audioPath);
    expect(fileContent).toEqual(audioData);
  });

  it("应在未指定 outputDir 时使用默认 outputs 目录", async () => {
    const originalCwd = process.cwd();
    process.chdir(tmpDir);
    try {
      const audioData = Buffer.from("hello");
      const result = await writeAudioFile(audioData, "default.mp3");

      expect(result.audioPath).toBe(path.join(tmpDir, "outputs", "default.mp3"));
      expect(result.bytesWritten).toBe(5);

      const fileContent = await fs.readFile(result.audioPath, "utf-8");
      expect(fileContent).toBe("hello");
    } finally {
      process.chdir(originalCwd);
    }
  });

  it("应自动创建不存在的目标目录", async () => {
    const nestedDir = path.join(tmpDir, "deep", "nested");
    const audioData = Buffer.from("nested");

    const result = await writeAudioFile(audioData, "nested.mp3", nestedDir);
    expect(result.audioPath).toBe(path.join(nestedDir, "nested.mp3"));

    const stat = await fs.stat(nestedDir);
    expect(stat.isDirectory()).toBe(true);
  });
});
