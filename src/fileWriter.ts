/**
 * 音频文件写入工具模块。
 * 负责将二进制音频数据写入本地文件系统。
 */
import * as fs from "node:fs/promises";
import * as path from "node:path";

/** 默认输出目录，相对于当前工作目录 */
const DEFAULT_OUTPUT_DIR = "outputs";

/**
 * 确保目标目录存在（递归创建）。
 * @param dirPath 目录绝对路径
 */
async function ensureDir(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}

/**
 * 将音频 Buffer 写入文件。
 * @param audioBuffer 音频二进制数据
 * @param filename 文件名（如 "dialogue_001.mp3"）
 * @param outputDir 目标目录，默认为 cwd 下的 `outputs/`
 * @returns 写入文件的绝对路径与字节数
 */
export async function writeAudioFile(
  audioBuffer: Buffer,
  filename: string,
  outputDir?: string
): Promise<{ audioPath: string; bytesWritten: number }> {
  const targetDir = path.resolve(outputDir ?? DEFAULT_OUTPUT_DIR);
  await ensureDir(targetDir);

  const filePath = path.join(targetDir, filename);
  await fs.writeFile(filePath, audioBuffer);

  const stat = await fs.stat(filePath);
  return { audioPath: filePath, bytesWritten: stat.size };
}
