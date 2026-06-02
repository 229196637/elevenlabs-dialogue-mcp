/**
 * 音色预览选择缓存模块。
 * 在生成音色预览后，将预览详情缓存到本地 JSON，供后续选择工具使用。
 * 采用组合模式：PreviewStore 负责文件读写，VoicePreviewSelection 封装业务逻辑。
 */
import * as fs from "node:fs/promises";
import * as path from "node:path";
import * as crypto from "node:crypto";
import { fileURLToPath } from "node:url";

/** 模块所在目录的绝对路径（不受 cwd 影响） */
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** 单个预览缓存条目 */
export interface PreviewEntry {
  previewIndex: number;
  generatedVoiceId: string;
  audioPath: string;
  filename: string;
}

/** 一次预览会话 */
export interface PreviewSession {
  previewSessionId: string;
  characterName?: string;
  voiceDescription: string;
  previews: PreviewEntry[];
}

/** 缓存文件整体结构 */
type CacheData = Record<string, PreviewSession>;

/** 默认缓存文件路径（基于项目根目录 outputs/，不依赖 cwd） */
const DEFAULT_CACHE_PATH = path.resolve(__dirname, "..", "outputs", "voice-preview-cache.json");

/** JSON 文件读写存储 */
class PreviewStore {
  constructor(private readonly filePath: string) {}

  async read(): Promise<CacheData> {
    try {
      const raw = await fs.readFile(this.filePath, "utf-8");
      return JSON.parse(raw) as CacheData;
    } catch (err: unknown) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as NodeJS.ErrnoException).code === "ENOENT"
      ) {
        return {};
      }
      throw err;
    }
  }

  async write(data: CacheData): Promise<void> {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    const tmp = this.filePath + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf-8");
    await fs.rename(tmp, this.filePath);
  }
}

/** 预览选择业务封装 */
export class VoicePreviewSelection {
  private store: PreviewStore;

  constructor(filePath?: string) {
    this.store = new PreviewStore(filePath ?? DEFAULT_CACHE_PATH);
  }

  /** 生成唯一 sessionId */
  generateSessionId(): string {
    return crypto.randomUUID().slice(0, 8);
  }

  /** 将一次预览会话存入缓存 */
  async saveSession(session: PreviewSession): Promise<void> {
    const data = await this.store.read();
    data[session.previewSessionId] = session;
    await this.store.write(data);
  }

  /** 按 sessionId 查找会话 */
  async getSession(sessionId: string): Promise<PreviewSession | undefined> {
    const data = await this.store.read();
    return data[sessionId];
  }

  /** 按 sessionId + previewIndex 查找条目，找不到抛出错误 */
  async resolvePreview(
    sessionId: string,
    previewIndex: number
  ): Promise<PreviewEntry> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error(
        `Preview session "${sessionId}" not found. Generate previews first via elevenlabs_design_voice_previews.`
      );
    }
    const entry = session.previews.find(
      (p) => p.previewIndex === previewIndex
    );
    if (!entry) {
      const available = session.previews.map((p) => p.previewIndex).join(", ");
      throw new Error(
        `Preview index ${previewIndex} not found in session "${sessionId}". Available: ${available}.`
      );
    }
    return entry;
  }
}

/** 全局单例 */
export const voicePreviewSelection = new VoicePreviewSelection();
