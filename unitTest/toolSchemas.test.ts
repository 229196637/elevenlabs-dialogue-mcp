/**
 * toolSchemas 模块单元测试（扩展版）。
 * 验证新增 Zod Schema 的校验规则与默认值。
 */
import { describe, it, expect } from "vitest";
import {
  // 账户与模型
  GetUserSchema,
  GetSubscriptionSchema,
  ListModelsSchema,
  // 音色
  ListVoicesSchema,
  GetVoiceSchema,
  GetVoiceSettingsSchema,
  UpdateVoiceSchema,
  UpdateVoiceSettingsSchema,
  DeleteVoiceSchema,
  // 生成
  TextToDialogueSchema,
  DesignVoicePreviewsSchema,
  CreateVoiceFromPreviewSchema,
  // 历史
  ListHistorySchema,
  GetHistoryItemSchema,
  DownloadHistoryAudioSchema,
  DownloadHistoryItemsSchema,
  DeleteHistoryItemSchema,
  // 共享音色
  ListSharedVoicesSchema,
  AddSharedVoiceSchema,
  // 本地文件
  ListLocalAudioSchema,
  DeleteLocalAudioSchema,
  // 角色映射表
  SetCharacterVoiceSchema,
  GetCharacterVoiceSchema,
  ListCharacterVoicesSchema,
  DeleteCharacterVoiceSchema,
} from "../src/toolSchemas.js";

// ---- 账户与模型 ----

describe("GetUserSchema", () => {
  it("应接受空对象", () => {
    expect(() => GetUserSchema.parse({})).not.toThrow();
  });
});

describe("GetSubscriptionSchema", () => {
  it("应接受空对象", () => {
    expect(() => GetSubscriptionSchema.parse({})).not.toThrow();
  });
});

describe("ListModelsSchema", () => {
  it("应接受空对象", () => {
    expect(() => ListModelsSchema.parse({})).not.toThrow();
  });
});

// ---- 音色 Voices ----

describe("ListVoicesSchema", () => {
  it("应通过合法参数的校验并使用默认值", () => {
    const result = ListVoicesSchema.parse({});
    expect(result.pageSize).toBe(30);
  });

  it("应接受可选筛选参数", () => {
    const result = ListVoicesSchema.parse({
      search: "test",
      pageSize: 10,
      sort: "name",
      sortDirection: "asc",
      voiceType: "personal",
      category: "cloned",
    });
    expect(result.search).toBe("test");
    expect(result.pageSize).toBe(10);
    expect(result.sortDirection).toBe("asc");
    expect(result.category).toBe("cloned");
  });
});

describe("GetVoiceSchema", () => {
  it("应通过合法参数的校验", () => {
    const result = GetVoiceSchema.parse({ voiceId: "v123" });
    expect(result.voiceId).toBe("v123");
  });

  it("应在缺少 voiceId 时抛出错误", () => {
    expect(() => GetVoiceSchema.parse({})).toThrow();
  });
});

describe("UpdateVoiceSchema", () => {
  it("应通过合法参数的校验", () => {
    const result = UpdateVoiceSchema.parse({
      voiceId: "v1",
      name: "New Name",
      description: "A test voice",
    });
    expect(result.name).toBe("New Name");
    expect(result.description).toBe("A test voice");
  });

  it("应接受 labels", () => {
    const result = UpdateVoiceSchema.parse({
      voiceId: "v1",
      name: "Voice",
      labels: { accent: "British", gender: "male" },
    });
    expect(result.labels).toEqual({ accent: "British", gender: "male" });
  });
});

describe("UpdateVoiceSettingsSchema", () => {
  it("应通过合法参数的校验", () => {
    const result = UpdateVoiceSettingsSchema.parse({
      voiceId: "v1",
      stability: 0.7,
      similarityBoost: 0.8,
      speed: 1.2,
    });
    expect(result.stability).toBe(0.7);
    expect(result.similarityBoost).toBe(0.8);
    expect(result.speed).toBe(1.2);
  });

  it("应在 stability 超出范围时抛出错误", () => {
    expect(() =>
      UpdateVoiceSettingsSchema.parse({ voiceId: "v1", stability: 1.5 })
    ).toThrow();
  });
});

describe("DeleteVoiceSchema", () => {
  it("应在 confirm=true 时通过", () => {
    const result = DeleteVoiceSchema.parse({ voiceId: "v1", confirm: true });
    expect(result.confirm).toBe(true);
  });

  it("应在 confirm=false 时抛出错误", () => {
    expect(() =>
      DeleteVoiceSchema.parse({ voiceId: "v1", confirm: false as unknown as true })
    ).toThrow();
  });

  it("应在缺少 confirm 时抛出错误", () => {
    expect(() =>
      DeleteVoiceSchema.parse({ voiceId: "v1" })
    ).toThrow();
  });
});

// ---- 生成 ----

describe("TextToDialogueSchema", () => {
  it("应通过合法参数的校验（voice_id）", () => {
    const result = TextToDialogueSchema.parse({
      inputs: [{ text: "Hello", voice_id: "voice123" }],
    });
    expect(result.inputs).toHaveLength(1);
    expect(result.modelId).toBe("eleven_v3");
    expect(result.languageCode).toBe("cmn");
  });

  it("应通过合法参数的校验（characterName）", () => {
    const result = TextToDialogueSchema.parse({
      inputs: [{ text: "你好", characterName: "哪吒" }],
    });
    expect(result.inputs).toHaveLength(1);
    expect(result.inputs[0].characterName).toBe("哪吒");
  });

  it("应在 inputs 为空时抛出错误", () => {
    expect(() => TextToDialogueSchema.parse({ inputs: [] })).toThrow();
  });

  it("应在 inputs 超过 10 项时抛出错误", () => {
    const tooMany = Array.from({ length: 11 }, (_, i) => ({
      text: `Line ${i}`,
      voice_id: `voice_${i}`,
    }));
    expect(() => TextToDialogueSchema.parse({ inputs: tooMany })).toThrow();
  });

  it("应在 modelId 不为 eleven_v3 时抛出错误", () => {
    expect(() =>
      TextToDialogueSchema.parse({
        inputs: [{ text: "Hi" }],
        modelId: "eleven_multilingual_v2",
      })
    ).toThrow();
  });
});

describe("DesignVoicePreviewsSchema", () => {
  it("应通过合法参数的校验", () => {
    const result = DesignVoicePreviewsSchema.parse({
      voiceDescription: "A warm and friendly female voice for narration",
    });
    expect(result.autoGenerateText).toBe(true);
    expect(result.modelId).toBe("eleven_ttv_v3");
  });

  it("应接受 characterName 参数", () => {
    const result = DesignVoicePreviewsSchema.parse({
      voiceDescription: "A warm and friendly female voice for narration",
      characterName: "哪吒",
    });
    expect(result.characterName).toBe("哪吒");
  });

  it("应在 description 少于 20 字符时抛出错误", () => {
    expect(() =>
      DesignVoicePreviewsSchema.parse({ voiceDescription: "Short" })
    ).toThrow();
  });
});

describe("CreateVoiceFromPreviewSchema", () => {
  it("应通过合法参数的校验", () => {
    const result = CreateVoiceFromPreviewSchema.parse({
      generatedVoiceId: "gen_abc123",
      voiceName: "My Custom Voice",
    });
    expect(result.generatedVoiceId).toBe("gen_abc123");
    expect(result.voiceName).toBe("My Custom Voice");
  });
});

// ---- 生成历史 ----

describe("ListHistorySchema", () => {
  it("应通过合法参数的校验并使用默认值", () => {
    const result = ListHistorySchema.parse({});
    expect(result.pageSize).toBe(50);
    expect(result.sortDirection).toBe("desc");
  });

  it("应接受筛选参数", () => {
    const result = ListHistorySchema.parse({
      voiceId: "v1",
      modelId: "eleven_v3",
      sortDirection: "asc",
      dateAfterUnix: 1700000000,
    });
    expect(result.voiceId).toBe("v1");
    expect(result.sortDirection).toBe("asc");
  });
});

describe("GetHistoryItemSchema", () => {
  it("应在缺少 historyItemId 时抛出错误", () => {
    expect(() => GetHistoryItemSchema.parse({})).toThrow();
  });
});

describe("DownloadHistoryAudioSchema", () => {
  it("应通过合法参数的校验", () => {
    const result = DownloadHistoryAudioSchema.parse({
      historyItemId: "h123",
    });
    expect(result.historyItemId).toBe("h123");
  });
});

describe("DownloadHistoryItemsSchema", () => {
  it("应通过合法参数的校验", () => {
    const result = DownloadHistoryItemsSchema.parse({
      historyItemIds: ["h1", "h2"],
    });
    expect(result.historyItemIds).toEqual(["h1", "h2"]);
  });

  it("应在空数组时抛出错误", () => {
    expect(() =>
      DownloadHistoryItemsSchema.parse({ historyItemIds: [] })
    ).toThrow();
  });

  it("应在超过 50 项时抛出错误", () => {
    const tooMany = Array.from({ length: 51 }, (_, i) => `h${i}`);
    expect(() =>
      DownloadHistoryItemsSchema.parse({ historyItemIds: tooMany })
    ).toThrow();
  });
});

describe("DeleteHistoryItemSchema", () => {
  it("应在 confirm=true 时通过", () => {
    const result = DeleteHistoryItemSchema.parse({
      historyItemId: "h1",
      confirm: true,
    });
    expect(result.confirm).toBe(true);
  });

  it("应在 confirm=false 时抛出错误", () => {
    expect(() =>
      DeleteHistoryItemSchema.parse({
        historyItemId: "h1",
        confirm: false as unknown as true,
      })
    ).toThrow();
  });
});

// ---- 共享音色 ----

describe("ListSharedVoicesSchema", () => {
  it("应通过合法参数的校验", () => {
    const result = ListSharedVoicesSchema.parse({});
    expect(result.pageSize).toBe(30);
    expect(result.page).toBe(0);
  });

  it("应接受筛选参数", () => {
    const result = ListSharedVoicesSchema.parse({
      search: "announcer",
      category: "professional",
      language: "en",
    });
    expect(result.search).toBe("announcer");
    expect(result.category).toBe("professional");
  });
});

describe("AddSharedVoiceSchema", () => {
  it("应通过合法参数的校验", () => {
    const result = AddSharedVoiceSchema.parse({
      publicUserId: "user123",
      voiceId: "v456",
      newName: "My Copy",
    });
    expect(result.newName).toBe("My Copy");
  });

  it("应在缺少字段时抛出错误", () => {
    expect(() =>
      AddSharedVoiceSchema.parse({ publicUserId: "u", voiceId: "v" })
    ).toThrow();
  });
});

// ---- 本地文件 ----

describe("ListLocalAudioSchema", () => {
  it("应通过合法参数的校验", () => {
    expect(() => ListLocalAudioSchema.parse({})).not.toThrow();
  });
});

describe("DeleteLocalAudioSchema", () => {
  it("应在 confirm=true 时通过", () => {
    const result = DeleteLocalAudioSchema.parse({
      filename: "test.mp3",
      confirm: true,
    });
    expect(result.filename).toBe("test.mp3");
  });

  it("应在 confirm=false 时抛出错误", () => {
    expect(() =>
      DeleteLocalAudioSchema.parse({
        filename: "test.mp3",
        confirm: false as unknown as true,
      })
    ).toThrow();
  });
});

// ---- 角色映射表 ----

describe("SetCharacterVoiceSchema", () => {
  it("应通过合法参数的校验", () => {
    const result = SetCharacterVoiceSchema.parse({
      characterName: "哪吒",
      voiceId: "v_nezha",
    });
    expect(result.characterName).toBe("哪吒");
    expect(result.voiceId).toBe("v_nezha");
  });

  it("应在缺少字段时抛出错误", () => {
    expect(() =>
      SetCharacterVoiceSchema.parse({ characterName: "哪吒" })
    ).toThrow();
    expect(() =>
      SetCharacterVoiceSchema.parse({ voiceId: "v1" })
    ).toThrow();
  });
});

describe("GetCharacterVoiceSchema", () => {
  it("应通过合法参数的校验", () => {
    const result = GetCharacterVoiceSchema.parse({ characterName: "哪吒" });
    expect(result.characterName).toBe("哪吒");
  });

  it("应在缺少 characterName 时抛出错误", () => {
    expect(() => GetCharacterVoiceSchema.parse({})).toThrow();
  });
});

describe("ListCharacterVoicesSchema", () => {
  it("应接受空对象", () => {
    expect(() => ListCharacterVoicesSchema.parse({})).not.toThrow();
  });
});

describe("DeleteCharacterVoiceSchema", () => {
  it("应在 confirm=true 时通过", () => {
    const result = DeleteCharacterVoiceSchema.parse({
      characterName: "哪吒",
      confirm: true,
    });
    expect(result.characterName).toBe("哪吒");
  });

  it("应在 confirm=false 时抛出错误", () => {
    expect(() =>
      DeleteCharacterVoiceSchema.parse({
        characterName: "哪吒",
        confirm: false as unknown as true,
      })
    ).toThrow();
  });
});
