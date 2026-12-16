# Agent原话提示词

> **文档角色（增量专题）**：把 Agent 对话自选生成里「原话题材」从主题芯片改道为**本次提示词**；仅当整句没有题材且写了「主题：」或「主题为」时才改主题。确认后把 `prompt` 交给已落地的 `openManual`。
>
> **延伸阅读**：[自选生成提示词](./自选生成提示词.md)（设置页一次一用与生成内核）、[每日阅读Agent自选生成](./每日阅读Agent自选生成.md)（档位覆盖基线）、[原话作提示词](../ideas/english/原话作提示词.md)（规划稿，已落地结论与本文一致）。
>
> **后继说明（2026-12-10）**：`resolveAgentManualAsk` 已改为兼容包装（标记 deprecated），多轮改稿主入口是 [自选阅读多轮改稿草稿](./自选阅读多轮改稿草稿.md) 里的 `resolveReadingManualDraft`：每轮只抽增量槽位，题材接地校验规则不变（原话连续子串、书名号/引号包裹可认），「主题：/主题为」仍在无题材时改主题并清空提示词。本文正文里的单轮解析代码块视为改动前基线。

## 1. 背景与目标

用户说「关于女娲补天的长篇」时，旧逻辑把「女娲补天」收成主题芯片，模型只看到短 `Theme:`。目标：识别到的题材一律进本次 `prompt`；「主题：/主题为」仅在无题材时改芯片并清空本次提示词；同句冲突题材优先。难度尾巴（如「秋天的C1」）不得并进提示词。

## 2. 改动范围

| 路径 | 作用 |
| --- | --- |
| `apps/backend/src/services/english-learning/daily-reading.rules.ts` | `takeSubjectBrief`、主题分支、`resolveAgentManual` 返回 `prompt` |
| `apps/backend/src/services/agent/tools/english/reading-ask.ts` | flash 槽位改 `prompt`、可信判定 |
| `apps/backend/src/services/agent/tools/english/domain-tools.ts` | 提案 body、回执、`startConfirmedReading` |
| `apps/backend/src/services/agent/agent.prompt.ts` | 工具说明：题材≠主题 |

## 3. 实现思路

- 题材识别与主题标记拆开：先 `takeSubjectBrief`，有结果则只写 `prompt`；否则才认「主题：/主题为」。
- 不读设置页提示词（设置不落库）；空 `prompt` → 按已保存主题抽。
- flash 抽出的连续原文进 `prompt`，永不写入 `themes`。
- 「有关秋天的C1」：`trimThemePiece` 剥掉末尾 CEFR/中文难度。

```mermaid
flowchart TD
  U["<b>用户原话</b><br/>━━━<br/>• 关于/引号/剩余词<br/>• 可带难度篇幅"]
  P["<b>parseReadingOverride</b><br/>━━━<br/>• 档位照旧<br/>• takeSubjectBrief → prompt<br/>• 无题材才主题：/主题为"]
  R["<b>resolveAgentManualAsk</b><br/>━━━<br/>• 规则可信则跳过 flash<br/>• flash 只补 prompt/length"]
  G["<b>generate_manual</b><br/>━━━<br/>• body.prompt<br/>• 回执按提示词或主题候选"]
  S["<b>startConfirmedReading</b><br/>━━━<br/>• openManual 收 prompt"]
  U --> P --> R --> G -->|用户确认| S
```

## 4. 关键代码对比与注释

### 4.1 `resolveAgentManual`（`apps/backend/src/services/english-learning/daily-reading.rules.ts`）

**对比范围**：整函数。

**改动前** · `apps/backend/src/services/english-learning/daily-reading.rules.ts`（基线，约 L429–L444）

```typescript
// Agent 自选：已保存档为底，原话点名键覆盖；旧版不返回提示词
export function resolveAgentManual(
	// 设置页读出的主题与档位
	saved: { themes: string[]; profile: StoredProfile },
	// 本轮用户原话
	userText: string,
	// 旧返回值只有主题与档位，开跑侧无法带简报
): { themes: string[]; profile: StoredProfile } {
	// 解析原话覆盖槽
	const said = parseReadingOverride(userText, saved.themes);
	return {
		// 未点名主题则沿用已保存芯片
		themes: said.themes ?? saved.themes,
		profile: {
			// 各档位：点名则覆盖，否则用已保存
			level: said.level ?? saved.profile.level,
			length: said.length ?? saved.profile.length,
			focus: said.focus ?? saved.profile.focus,
			questions: said.questions ?? saved.profile.questions,
			useWeb: said.useWeb ?? saved.profile.useWeb,
		},
	};
}
```

**改动后** · `apps/backend/src/services/english-learning/daily-reading.rules.ts`（当前，约 L462–L479）

```typescript
/** Agent 自选生成：已保存档为底，原话点名的键覆盖。不写回设置。 */
export function resolveAgentManual(
	// 设置页主题与档位；无 prompt 列可兜底
	saved: { themes: string[]; profile: StoredProfile },
	// 本轮原话，只覆盖不入库
	userText: string,
	// 新增 prompt：空串表示本趟按主题抽
): { themes: string[]; profile: StoredProfile; prompt: string } {
	// 同一次扫描填好题材槽与档位
	const said = parseReadingOverride(userText, saved.themes);
	return {
		// 有题材或无主题标记时保持已保存列表
		themes: said.themes ?? saved.themes,
		profile: {
			// 档位合并逻辑与改前相同，避免重写难度题数联网
			level: said.level ?? saved.profile.level,
			length: said.length ?? saved.profile.length,
			focus: said.focus ?? saved.profile.focus,
			questions: said.questions ?? saved.profile.questions,
			useWeb: said.useWeb ?? saved.profile.useWeb,
		},
		// 缺省收成空串，交给 openManual / normalizeAutoPrompt
		prompt: said.prompt ?? '',
	};
}
```

**变更摘要**：返回值增加 `prompt`，设置表无提示词兜底。

### 4.2 `normalizeAutoPrompt` / `resolveSubject`（纯新增）

**改动后** · `apps/backend/src/services/english-learning/daily-reading.rules.ts`（当前，约 L481–L514）

```typescript
/** 空白当成没填。超过上限拒绝，避免后半段要求被截掉。 */
export function normalizeAutoPrompt(raw: unknown): string {
	// 非字符串一律当没填，避免脏 body
	if (typeof raw !== 'string') return '';
	// 去首尾空白后再判空
	const text = raw.trim();
	if (!text) return '';
	// 超 400 拒绝而非截断，防止后半句要求丢失
	if (text.length > AUTO_PROMPT_MAX) {
		throw new BadRequestException('提示词过长');
	}
	return text;
}

export type PassageSubject = {
	// prompt=按简报写；theme=按日/列表抽主题
	mode: 'prompt' | 'theme';
	// 进检索与用户消息的全文或主题字
	brief: string;
	// 篇目 theme 列短标签
	label: string;
};

/** 非空提示词不再抽主题。label 只进篇目 theme 列。 */
export function resolveSubject(
	// 上海日历发布日，供 themeForDate
	publishDate: string,
	// 主题芯片列表
	themes: readonly string[],
	// 本趟提示词，可空
	prompt: string,
): PassageSubject {
	// 再 trim 一次，防调用方漏规范化
	const brief = prompt.trim();
	if (brief) {
		return {
			mode: 'prompt',
			brief,
			// varchar(32) 只存截断标签，全文走 brief
			label: brief.slice(0, AUTO_PROMPT_LABEL_MAX),
		};
	}
	// 空提示词：仍按发布日轮换主题
	const theme = themeForDate(publishDate, themes);
	return { mode: 'theme', brief: theme, label: theme };
}
```

**变更摘要**：生成内核题材决议；Agent 与设置页共用。

### 4.3 `trimThemePiece`（难度尾巴）

**改动前** · 基线约 L221–L230

```typescript
/** 「学习的长篇」只留主题。篇幅词本身不是主题。 */
function trimThemePiece(raw: string): string {
	let t = raw
		.trim()
		.replace(/[「」『』"“”'']/g, '')
		.trim();
	t = t.replace(/^(?:关于|有关)/, '').trim();
	// 旧版只剥篇幅尾巴，C1 会留在题材里
	t = t.replace(/(?:的)?(?:长篇|短篇|中篇|长文|短文)[\s\S]*$/, '').trim();
	t = t.replace(/的$/, '').trim();
	return t;
}
```

**改动后** · 当前约 L232–L255

```typescript
/** 「秋天的C1 / 学习的长篇」只留题材。难度、篇幅词本身不是题材。 */
function trimThemePiece(raw: string): string {
	let t = raw
		.trim()
		.replace(/[「」『』"“”'']/g, '')
		.trim();
	t = t.replace(/^(?:关于|有关)/, '').trim();
	t = t
		.replace(
			// 阅读资料类尾巴与篇幅一并剥掉，避免「自然的阅读资料」脏芯片
			/(?:的)?(?:阅读资料|阅读资源|阅读材料|长篇|短篇|中篇|长文|短文)[\s\S]*$/,
			'',
		)
		.trim();
	// 「有关秋天的C1」里 C1 是难度，不是题材尾巴
	t = t
		.replace(
			/(?:的)?(?:A2|B1|B2|C1|初级|中级|中高级|高级|难度随机)\s*$/i,
			'',
		)
		.trim();
	t = t.replace(/的$/, '').trim();
	return t;
}
```

**变更摘要**：难度与阅读资料尾巴不再污染提示词/芯片。

### 4.4 `readingThemesTrusted` / `resolveAgentManualAsk`（摘录）

**改动前** · `reading-ask.ts`：有 `said.themes` 或剩余无词即可信；flash 的 `themes` 可覆盖芯片。

**改动后** · 当前约 L28–L45、L135–L165

```typescript
/** 已抽出提示词或主题标记，或原话里没有剩余题材词，就不必再问模型。 */
export function readingThemesTrusted(
	userText: string,
	said: ReadingOverride,
): boolean {
	// prompt 已定（含显式 ''）则规则够用，避免 flash 改写
	if (said.prompt !== undefined) return true;
	if (said.themes?.length)
		return said.themes.every((theme) => userText.includes(theme));
	const text = userText.trim();
	const rest = text
		// 主题标记段不参与「还有没有题材词」判断
		.replace(/主题\s*(?:[:：]|为)\s*[^，。；\n]{1,80}/g, '')
		.replace(/主题\s*(?:是|用|改成|设为)\s*/g, '')
		.replace(
			/请|帮我|给我|帮忙|生成|自选|写|来|一篇|一份|一个|长篇|短篇|中篇|长文|短文|长文章|文章|阅读资料|阅读资源|阅读材料|阅读|资料|资源|主题|关于|有关|相关|围绕|的|吧|了|啊/g,
			'',
		)
		.replace(/A2|B1|B2|C1|初级|中级|中高级|高级/gi, '')
		.replace(/[，。！？、\s「」『』"“”']/g, '');
	// 仍有 ≥2 字词面才需要 flash
	return !/[\u4e00-\u9fa5A-Za-z]{2,}/.test(rest);
}

export async function resolveAgentManualAsk(
	config: ConfigService,
	saved: { themes: string[]; profile: StoredProfile },
	userText: string,
	complete?: DecideInput<ReadingSlots>['complete'],
): Promise<{ themes: string[]; profile: StoredProfile; prompt: string }> {
	const said = parseReadingOverride(userText, saved.themes);
	const ruled = resolveAgentManual(saved, userText);
	if (readingThemesTrusted(userText, said)) return ruled;
	const flashed = await decide(config, {
		task: READING_TASK,
		input: userText,
		parse: (raw) =>
			raw && typeof raw === 'object' && !Array.isArray(raw)
				? (raw as ReadingSlots)
				: null,
		accept: (_value, input) => acceptReadingSlots(input, _value),
		complete,
	});
	if (!flashed) return ruled;
	return {
		// flash 永不改 themes，题材只进 prompt
		themes: ruled.themes,
		prompt:
			said.prompt !== undefined
				? ruled.prompt
				: (flashed.prompt ?? ruled.prompt),
		profile: {
			...ruled.profile,
			length: said.length
				? ruled.profile.length
				: (flashed.length ?? ruled.profile.length),
		},
	};
}
```

**变更摘要**：flash 只补 `prompt`/`length`；已有题材槽不再问模型。

### 4.5 `startConfirmedReading` / `manualReceipt`

**改动前** · `openManual` 不传 `prompt`；回执固定「主题候选 …」。

**改动后** · 当前约 L197–L243、L498–L514

```typescript
function manualReceipt(manual: {
	themes: string[];
	// 新增：非空则回执写提示词而非主题候选
	prompt: string;
	profile: {
		level: string;
		length: string;
		focus: string;
		questions: number | string;
		useWeb: boolean;
	};
}): string {
	const p = manual.profile;
	// ...（未改动：length/focus/questions/level/web 标签映射）
	const subject = manual.prompt.trim()
		? `按提示词「${manual.prompt.trim()}」生成`
		: `主题候选 ${manual.themes.join('、')}`;
	return (
		`自选生成已开始。${subject}；难度 ${level}；篇幅 ${length}；` +
		`侧重 ${focus}；理解题 ${questions}；联网 ${web}。` +
		'未在原话里点名的字段来自已保存的自选生成配置。不要改成别的档，也不要说成系统日推。'
	);
}

export function startConfirmedReading(
	dailyReading: EnglishDailyReadingService,
	userId: number,
	body: Record<string, unknown>,
): void {
	const runId = randomUUID();
	dailyReading.openManual(
		userId,
		{
			themes: body.themes,
			profile: body.profile,
			// 提案里的本次提示词，确认前后一致
			prompt: body.prompt,
			runId,
		},
		() => undefined,
	);
}
```

**变更摘要**：确认开跑与回执均感知 `prompt`。

## 5. 兼容性与影响

- 旧提案无 `prompt`：`openManual` 收成空串，行为与改前一致。
- 「主题是/改成」不再改芯片；可能被 leftover 收成提示词。
- 系统日推仍不读提示词。

## 6. 相关源码路径

| 说明 | 路径 |
| ---- | ---- |
| 原话解析 | `apps/backend/src/services/english-learning/daily-reading.rules.ts` |
| flash | `apps/backend/src/services/agent/tools/english/reading-ask.ts` |
| 提案开跑 | `apps/backend/src/services/agent/tools/english/domain-tools.ts` |
| 系统提示 | `apps/backend/src/services/agent/agent.prompt.ts` |

---

（若与仓库最新源码不一致，以源码为准）
