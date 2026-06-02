/**
 * 角色名 → voiceId 映射表模块。
 * 使用本地 JSON 文件持久化，重启 MCP 后映射仍保留。
 * 采用组合模式：MapStore 负责文件读写，CharacterVoiceMap 封装业务逻辑。
 */
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

/** 模块所在目录的绝对路径（不受 cwd 影响） */
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** 映射数据形状 */
export type CharacterVoiceRecord = Record<string, string>;

/** 默认持久化文件路径（基于项目根目录 outputs/，不依赖 cwd） */
const DEFAULT_MAP_PATH = path.resolve(__dirname, "..", "outputs", "character-voice-map.json");

/** JSON 文件读写存储 */
class MapStore {
  constructor(private readonly filePath: string) {}

  /** 读取全部映射，文件不存在时返回 {} */
  async read(): Promise<CharacterVoiceRecord> {
    try {
      const raw = await fs.readFile(this.filePath, "utf-8");
      return JSON.parse(raw) as CharacterVoiceRecord;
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

  /** 写入全部映射（原子写入：先写临时文件再替换） */
  async write(record: CharacterVoiceRecord): Promise<void> {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    const tmp = this.filePath + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(record, null, 2), "utf-8");
    await fs.rename(tmp, this.filePath);
  }
}

/** 角色映射业务封装 */
export class CharacterVoiceMap {
  private store: MapStore;

  constructor(filePath?: string) {
    this.store = new MapStore(filePath ?? DEFAULT_MAP_PATH);
  }

  /** 列出全部映射 */
  async list(): Promise<CharacterVoiceRecord> {
    return this.store.read();
  }

  /** 查询单个角色的 voiceId，未找到返回 undefined */
  async get(characterName: string): Promise<string | undefined> {
    const record = await this.store.read();
    return record[characterName];
  }

  /** 设置角色映射（新增或覆盖） */
  async set(characterName: string, voiceId: string): Promise<void> {
    const record = await this.store.read();
    record[characterName] = voiceId;
    await this.store.write(record);
  }

  /** 删除角色映射 */
  async delete(characterName: string): Promise<boolean> {
    const record = await this.store.read();
    if (!(characterName in record)) return false;
    delete record[characterName];
    await this.store.write(record);
    return true;
  }

  /** 根据角色名解析 voiceId，找不到抛出明确错误 */
  async resolveVoiceId(characterName: string): Promise<string> {
    const voiceId = await this.get(characterName);
    if (!voiceId) {
      throw new Error(
        `Character "${characterName}" has no voiceId mapping. Set it first via elevenlabs_set_character_voice.`
      );
    }
    return voiceId;
  }
}

/** 全局单例（默认路径） */
export const characterVoiceMap = new CharacterVoiceMap();
