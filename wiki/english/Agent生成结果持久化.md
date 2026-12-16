# Agent 会话生成结果持久化（刷新后角入口恢复）

> 相关文档：
> - 前端任务卡基线：[Agent 自选生成任务卡](./Agent自选生成任务卡.md)、[词书语句生成任务卡](./词书语句生成任务卡.md)（本轮在此基础上把「完成态」从「只显示任务卡」升级为「任务卡 + 持久账本」）
> - 完成回执基线：[Agent 自选生成完成回执](./Agent自选生成完成回执.md)（阅读会插会话注记；词书/语句不插，本轮补的是不依赖注记的可恢复入口）
> - 角入口定位：[英语 Agent 悬浮按钮对齐](./英语Agent悬浮按钮对齐.md)（`GenResultsFab` 与 `ScrollFab` 同行右缘对齐）
> - 页面结构：[英语 Agent 侧栏融合](./英语Agent侧栏融合.md)
> - 后端 `commitProposal` 路径：[英语 Agent 领域工具](./英语Agent领域工具.md)
>
> **后继更新（2026-12-11）**：[生成确认去会话注记](./生成确认去会话注记.md)——`commitProposal` 的 pack / reading 分支已**不再** `insertAssistantNote` 插「已开始生成」助手注记，也**不再返回** `messageId` / `content`（改为可选）；前端仅在有 `messageId` 时才追加回执气泡。本篇 §3.5.6 中「`insertAssistantNote` 插助手注记 / 返回 `messageId`」的描述视为改动前基线，`runId` / `streamId` / `subject` 等字段与账本逻辑不变。

## 一、功能概述

此前英语学习 Agent 里完成一次自选阅读 / 单词资料 / 经典语句生成后，底部任务卡会在约 10 秒后自动收起，也可以手动关闭；一旦收起或刷新页面，本次生成的结果就只能去历史列表里翻，会话内没有一个稳定的「这次会话生成过什么」的入口。

本轮把「本会话已完成生成」做成一份**持久账本**：

- 后端新增 `english_agent_sessions.gen_results` JSON 列，存本会话已完成生成的轻量元信息（`id / kind / title / href / finishedAt`），供刷新后恢复。
- 前端把任务卡（`manualJob` / `packJob`，可关闭、可自动收起）与「已完成账本」（`genResults`，持久保留、不随条消失）解耦：任务卡终态后自动收条，但完成项仍写入账本。
- 会话详情接口（`GET /agent/session`）返回 `genResults`，前端 hydrate 时恢复；右下角新增 `GenResultsFab` 角入口，列出本会话全部已完成生成，点击直达对应结果页。
- 旧轮监视不再被新轮 abort：发新消息 / 再开生成时只藏起当前条，后台旧轮跑完仍会入账，避免「发了新消息导致上一条生成结果丢失」。

## 二、数据结构

```mermaid
erDiagram
    english_agent_sessions {
        varchar id PK "会话 id"
        int user_id "归属用户"
        varchar title "会话标题"
        json gen_results "本会话已完成生成收集（可空）"
        timestamp created_at
        timestamp updated_at
    }
```

`gen_results` 的元素形状（前后端一致）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | 唯一键，前端构造：`reading:${runId}` / `vocab:${streamId}` / `classic:${streamId}`；同 id 去重后置顶 |
| `kind` | `'reading' \| 'vocab' \| 'classic'` | 生成类型，受白名单约束 |
| `title` | string | 展示标题：阅读取 `prompt`/`themes`，词句取 `topic`，取不到时用 i18n 兜底名 |
| `href` | string? | 结果页相对路径，必须以 `/` 开头才保留；无 href 的项在角入口里置灰不可点 |
| `finishedAt` | number | 完成时间戳（毫秒），必须 > 0 |

容量上限：单会话最多 40 条（`ENGLISH_GEN_RESULTS_CAP` / `GEN_RESULTS_CAP` 前后端对齐），超出按「最新优先」截断。

## 三、后端实现

### 3.1 模块关系

```mermaid
graph TD
    subgraph BE["后端"]
        CTL["<b>AgentController</b><br/>━━━<br/>• POST session/gen-results<br/>• 未登录返回 success:false"]
        SVC["<b>AgentService</b><br/>━━━<br/>• saveEnglishGenResults<br/>• sanitize 信任边界 + 40 条上限<br/>• getSessionDetail 返回 genResults<br/>• commitProposal 回传 subject 标题"]
        REPO["<b>englishSessionRepo</b><br/>━━━<br/>• english_agent_sessions 表<br/>• gen_results json 列"]
    end

    subgraph DB["数据库"]
        ENT["<b>EnglishAgentSession</b><br/>━━━<br/>• genResults JSON nullable"]
        MIG["<b>migration 1796400000000</b><br/>━━━<br/>• ADD gen_results json NULL"]
    end

    CTL -->|"userId + dto"| SVC
    SVC -->|"findOne / update"| REPO
    REPO --> ENT
    MIG -->|"建列"| ENT
```

### 3.2 完成到入账、再到刷新恢复的时序

```mermaid
sequenceDiagram
    participant U as 用户
    participant FE as 前端 Store
    participant API as Agent API
    participant SVC as AgentService
    participant DB as DB

    Note over U,DB: 生成完成时入账
    FE->>API: POST /agent/session/gen-results {sessionId, items}
    API->>SVC: saveEnglishGenResults(userId, sessionId, items)
    SVC->>SVC: sanitizeEnglishGenResults（白名单 + 40 条）
    SVC->>DB: UPDATE english_agent_sessions SET gen_results=? WHERE id=? AND user_id=?
    DB-->>SVC: ok
    SVC-->>API: {sessionId, items}
    API-->>FE: {success:true, data}

    Note over U,DB: 刷新/重进会话时恢复
    U->>FE: 打开会话
    FE->>API: GET /agent/session/:id
    API->>SVC: getSessionDetail(userId, sessionId)
    SVC->>DB: SELECT …, gen_results
    SVC->>SVC: sanitizeEnglishGenResults(eng.genResults)
    SVC-->>FE: {session:{…, genResults:[…]}, messages}
    FE->>FE: st.genResults = normalizeGenResults(…)
    FE->>U: 右下角 GenResultsFab 展示已完成列表
```

### 3.3 信任边界与容量流程

```mermaid
flowchart TD
    A["rawItems（前端传入，不可信）"] --> B{是数组?}
    B -- 否 --> Z["返回 []"]
    B -- 是 --> C["遍历每一行"]
    C --> D{是对象且非数组?}
    D -- 否 --> C
    D -- 是 --> E["取 id / kind / title / finishedAt / href"]
    E --> F{"id 非空 且 title 非空<br/>且 kind ∈ {reading,vocab,classic}<br/>且 finishedAt > 0?"}
    F -- 否 --> C
    F -- 是 --> G{"href 以 '/' 开头?"}
    G -- 是 --> H["保留 href（截 500）"]
    G -- 否 --> I["href 置 undefined"]
    H --> J["push（字段截断：id/title ≤120）"]
    I --> J
    J --> K{已 ≥ 40 条?}
    K -- 是 --> L["break，停止入账"]
    K -- 否 --> C
    L --> M["返回清洗后的 items"]
```

### 3.4 改动前 / 后对比

| 维度 | 改动前 | 改动后 |
|------|--------|--------|
| 会话表 | 无 `gen_results` 列 | 新增 `gen_results json NULL`（migration 可回滚） |
| 完成态 | 只更新内存任务卡（`manualJob`/`packJob`），条收起即丢 | 同时 upsert 到 `genResults` 账本并覆盖写库 |
| 会话详情 | `select` 不含 `genResults`，返回体无该字段 | `select` 加 `genResults`，返回时再次 sanitize |
| 入账标题 | 无 | 阅读取 `prompt`/`themes`，词句取 `topic`，随 `commitProposal` 响应回传前端 |
| 登录态 | — | 新接口未登录返回 `{success:false}`（不抛 401，避免静默弹登录） |
| 容量 | 无 | 单会话 40 条硬顶，前后端对齐 |

### 3.5 逐文件带注释源码

#### 3.5.1 实体：新增 `genResults` 列

文件：`apps/backend/src/services/english-learning/entity/english-agent-session.entity.ts`

```ts
/** 本会话已完成生成收集（词书 / 语句 / 自选阅读），供刷新后角入口恢复 */
@Column({ type: 'json', name: 'gen_results', nullable: true })
genResults: Array<{
	id: string;
	kind: 'reading' | 'vocab' | 'classic';
	title: string;
	href?: string;
	finishedAt: number;
}> | null;
```

- `type: 'json'` + `name: 'gen_results'`：映射到表列 `gen_results`，MySQL 原生 JSON 类型。
- `nullable: true`：历史会话无值时为 `null`，不破坏既有行。
- 元素类型与前端 `EnglishGenResult` / `AgentSessionGenResult` 保持同构，避免来回转换丢字段。

#### 3.5.2 迁移：建列 / 删列

文件：`apps/backend/src/migrations/1796400000000-english_agent_session_gen_results.ts`（新增）

```ts
import type { MigrationInterface, QueryRunner } from 'typeorm';

/** 英语 Agent 会话：本会话已完成生成收集（刷新可恢复） */
export class EnglishAgentSessionGenResults1796400000000
	implements MigrationInterface
{
	// 类名 = 迁移名，TypeORM 用它在 migrations 表里判重，必须唯一
	name = 'EnglishAgentSessionGenResults1796400000000';

	public async up(queryRunner: QueryRunner): Promise<void> {
		// 加列：json 类型、可空；已有行自动为 NULL，不回填
		await queryRunner.query(
			`ALTER TABLE \`english_agent_sessions\` ADD \`gen_results\` json NULL`,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		// 回滚：直接删列（丢失数据，仅开发回滚用）
		await queryRunner.query(
			`ALTER TABLE \`english_agent_sessions\` DROP COLUMN \`gen_results\``,
		);
	}
}
```

#### 3.5.3 DTO：覆盖写入参数

文件：`apps/backend/src/services/agent/dto/save-english-gen-results.dto.ts`（新增）

```ts
import { IsArray, IsUUID } from 'class-validator';

/** 英语会话：覆盖写入本会话已完成生成收集 */
export class SaveEnglishGenResultsDto {
	// 会话 id 必须是 UUID 形态，非法直接 400
	@IsUUID()
	sessionId!: string;

	// items 只校验「是数组」，元素形状由 service 内 sanitize 兜底
	// （class-validator 不适合表达「任一字段缺失就丢弃该项」的语义）
	@IsArray()
	items!: unknown[];
}
```

#### 3.5.4 Service：常量、类型与清洗函数

文件：`apps/backend/src/services/agent/agent.service.ts`（新增于类外）

```ts
// 允许入账的生成类型白名单，前端传其它 kind 一律丢弃
const ENGLISH_GEN_RESULT_KINDS = new Set(['reading', 'vocab', 'classic']);
// 单会话最多保留 40 条，与前端 GEN_RESULTS_CAP 对齐，防止 JSON 列无限膨胀
const ENGLISH_GEN_RESULTS_CAP = 40;

// 入账行的内部类型（清洗后的纯净形状）
type EnglishGenResultRow = {
	id: string;
	kind: 'reading' | 'vocab' | 'classic';
	title: string;
	href?: string;
	finishedAt: number;
};

/** 入账标题用：阅读取 prompt / themes */
function subjectFromReadingBody(body: Record<string, unknown>): string | undefined {
	// 优先用整段 prompt（截 80 字），没有再拼 themes
	const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
	if (prompt) return prompt.slice(0, 80);
	const themes = body.themes;
	if (!Array.isArray(themes)) return undefined;
	// 只收非空字符串主题，用 · 连接后截 80 字
	const parts = themes
		.filter((t): t is string => typeof t === 'string' && Boolean(t.trim()))
		.map((t) => t.trim());
	return parts.length ? parts.join('·').slice(0, 80) : undefined;
}

function topicFromPackSide(side: unknown): string | undefined {
	// 词书/语句各有 side（vocab / classic），取其 topic 作为入账标题
	if (!side || typeof side !== 'object') return undefined;
	const topic = (side as { topic?: unknown }).topic;
	return typeof topic === 'string' && topic.trim()
		? topic.trim().slice(0, 80)
		: undefined;
}

/** 信任边界：只留形状合法项，最多 40 条 */
function sanitizeEnglishGenResults(raw: unknown): EnglishGenResultRow[] {
	// 非数组直接当空（前端异常 / 历史脏数据都不会让接口崩）
	if (!Array.isArray(raw)) return [];
	const out: EnglishGenResultRow[] = [];
	for (const row of raw) {
		// 必须是纯对象，排除 null / 数组 / 原始值
		if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
		const o = row as Record<string, unknown>;
		// 逐项收窄：非法值回退到「空 / 0」，交由下面的必填校验丢弃
		const id = typeof o.id === 'string' ? o.id.trim() : '';
		const kind = typeof o.kind === 'string' ? o.kind.trim() : '';
		const title = typeof o.title === 'string' ? o.title.trim() : '';
		const finishedAt =
			typeof o.finishedAt === 'number' && Number.isFinite(o.finishedAt)
				? Math.floor(o.finishedAt)
				: 0;
		// 必填校验：id / title 非空、kind 在白名单、时间戳为正
		if (!id || !title || !ENGLISH_GEN_RESULT_KINDS.has(kind) || finishedAt < 1) {
			continue;
		}
		// href 只接受站内相对路径（必须 / 开头），防注入外链；截 500 防超长
		const href =
			typeof o.href === 'string' && o.href.trim().startsWith('/')
				? o.href.trim().slice(0, 500)
				: undefined;
		out.push({
			id: id.slice(0, 120), // 字段长度兜底，防恶意超长撑爆 JSON
			kind: kind as EnglishGenResultRow['kind'],
			title: title.slice(0, 120),
			...(href ? { href } : {}), // 无 href 时不写该字段（保持可选语义）
			finishedAt,
		});
		// 达到容量即停：最新的在前（前端 upsert 已置顶），这里截断尾部落库
		if (out.length >= ENGLISH_GEN_RESULTS_CAP) break;
	}
	return out;
}
```

#### 3.5.5 Service：写入 + 读取

文件：`apps/backend/src/services/agent/agent.service.ts`

```ts
/** 英语会话：覆盖写入本会话已完成生成收集 */
async saveEnglishGenResults(
	userId: number,
	sessionId: string,
	rawItems: unknown,
) {
	const sid = (sessionId ?? '').trim();
	if (!sid) {
		// 空会话 id 直接 404，避免无目标 update
		throw new NotFoundException('会话不存在');
	}
	// 先按 userId 查会话存在性：越权（别人的会话）查不到，同样 404，不泄露存在性
	const eng = await this.englishSessionRepo.findOne({
		where: { id: sid, userId },
		select: ['id'],
	});
	if (!eng) {
		throw new NotFoundException('会话不存在');
	}
	// 清洗后整体覆盖：前端是「全量账本」语义，每次把当前内存里的完整列表覆盖写库
	const items = sanitizeEnglishGenResults(rawItems);
	await this.englishSessionRepo.update(
		{ id: sid, userId }, // 双条件防越权
		{ genResults: items, updatedAt: new Date() },
	);
	// 回写清洗后的 items，前端可据此对齐本地账本
	return { sessionId: sid, items };
}
```

`getSessionDetail` 同步把 `genResults` 带出（改动点）：

```ts
const eng = await this.englishSessionRepo.findOne({
	where: { id: sessionId, userId },
	// 改动：select 增加 genResults，否则 JSON 列不会被查出
	select: ['id', 'title', 'createdAt', 'updatedAt', 'genResults'],
});
if (eng) {
	const messages = await this.englishTableMemory.listMessagesAsc(sessionId);
	return {
		session: {
			sessionId: eng.id,
			title: eng.title,
			createdAt: eng.createdAt,
			updatedAt: eng.updatedAt,
			// 出库再 sanitize 一次：历史脏数据 / 手动改库都不会让前端崩
			genResults: sanitizeEnglishGenResults(eng.genResults),
		},
		messages: messages.map((m) => ({ /* …消息映射… */ })),
	};
}
```

#### 3.5.6 Service：`commitProposal` 回传入账标题

文件：`apps/backend/src/services/agent/agent.service.ts`（`applyElProposal` 段内新增）

确认开写时，把本次生成的「展示标题」随响应一起回给前端，前端挂任务卡时存下，完成入账时直接用，无需再反查：

```ts
let subject: string | undefined;        // 阅读的入账标题
let vocabSubject: string | undefined;   // 词书的入账标题
let classicSubject: string | undefined; // 语句的入账标题
if (payload.kind === 'pack_generate') {
	const started = startConfirmedPack(/* … */);
	vocabStreamId = started.vocabStreamId;
	classicStreamId = started.classicStreamId;
	// 词书/语句分别从各自 side 取 topic
	vocabSubject = topicFromPackSide(payload.body.vocab);
	classicSubject = topicFromPackSide(payload.body.classic);
} else {
	const started = startConfirmedReading(/* … */);
	/* …失败返回 null 的处理… */
	runId = started;
	// 阅读从 body 取 prompt / themes
	subject = subjectFromReadingBody(payload.body);
}
// 注：pack/reading 分支不再 insertAssistantNote 插「已开始生成」注记，也不返回 messageId/content
// （见《生成确认去会话注记》）；此处仅回传任务卡与账本所需字段
// 确认响应里把标题带回去（前端任务卡与入账都用它）
return {
	/* …runId / vocabStreamId / classicStreamId… */
	...(subject ? { subject } : {}),
	...(vocabSubject ? { vocabSubject } : {}),
	...(classicSubject ? { classicSubject } : {}),
};
```

#### 3.5.7 Controller：新增写入接口

文件：`apps/backend/src/services/agent/agent.controller.ts`

```ts
import { SaveEnglishGenResultsDto } from './dto/save-english-gen-results.dto';

/* … */

/** 英语会话：保存本会话已完成生成收集（刷新后角入口可恢复） */
@Post('session/gen-results')
async saveEnglishGenResults(
	@Req() req: AuthedRequest,
	@Body() dto: SaveEnglishGenResultsDto,
) {
	const userId = req.user?.userId;
	// 未登录不抛 401（全局 401 会触发前端清会话弹登录），
	// 而是返回 success:false，让前端静默忽略——本地角入口仍可用，只是不持久
	if (userId == null) {
		return { success: false, message: '未登录' };
	}
	const data = await this.agentService.saveEnglishGenResults(
		userId,
		dto.sessionId,
		dto.items,
	);
	return { success: true, data };
}
```

## 四、前端实现

### 4.1 模块关系

```mermaid
graph TD
    subgraph FE["前端"]
        API["<b>service/index.ts</b><br/>━━━<br/>• AgentSessionGenResult 类型<br/>• saveAgentSessionGenResults<br/>• CommitElProposalResult 带 subject"]
        STORE["<b>store/englishAgent.ts</b><br/>━━━<br/>• genResults 账本（per-session）<br/>• upsert / persist / normalize<br/>• job 终态自动收条（10s）<br/>• 旧轮监视不 abort"]
        SIG["<b>useEnglishAgentSignals</b><br/>━━━<br/>• useEnglishAgentGenResults"]
        FAB["<b>GenResultsFab.tsx</b><br/>━━━<br/>• 角入口 Popover<br/>• 列表点击 navigate(href)"]
        VIEW["<b>agent/index.tsx</b><br/>━━━<br/>• floatAbove 挂 GenResultsFab<br/>• 打开结果时清对应 job"]
    end

    API -->|"saveAgentSessionGenResults"| STORE
    STORE -->|"genResults getter"| SIG
    SIG -->|"订阅"| VIEW
    VIEW -->|"items"| FAB
    FAB -->|"navigate(href)"| VIEW
```

### 4.2 确认 → 挂卡 → 完成入账 → 自动收条 时序

```mermaid
sequenceDiagram
    participant U as 用户
    participant V as agent/index.tsx
    participant S as Store
    participant B as 后端

    U->>V: 点确认生成
    V->>B: commitProposal（带 body）
    B-->>V: {runId, subject} 或 {vocabStreamId, classicStreamId, vocabSubject, classicSubject}
    V->>S: SSE 帧 reading_generate / pack_generate
    S->>S: 清 auto timer（不 abort 旧监视）→ 挂新 manualJob / packJob → beginWatch
    loop 每 2.5s 轮询
        S->>B: GET manual/run 或 stream/busy
        B-->>S: running / pending / ready / idle
    end
    alt ready（完成）
        S->>S: finishManualJobDone / settle：upsertGenResult → persistGenResults（覆盖写库）
        S->>B: POST session/gen-results（静默）
        alt 条仍在（showBar）
            S->>S: job.status=done → scheduleAutoClear（10s 后收条）
        else 条已藏（发新消息/手动关）
            S->>S: 只入账，不碰 job
        end
        S-->>U: Toast 完成
    else failed / watch_failed
        S->>S: 只更新当前条 → scheduleAutoClear
    end
```

### 4.3 任务卡与账本的状态关系

```mermaid
stateDiagram-v2
    [*] --> Running: 确认开写（挂 job + 账本无该项）
    Running --> Done: 轮询 ready
    Running --> Error: 轮询 failed / 90s idle
    Running --> Hidden: 发新消息 / 手动关条（只藏 job，监视继续）
    Hidden --> Done: 后台旧轮跑完 ready（只入账，条不复活）
    Done --> Cleared: 10s 自动收条 / 手动关
    Error --> Cleared: 10s 自动收条 / 手动关
    Cleared --> [*]: job 消失，但 genResults 账本保留

    note right of Done
        进入 Done / Error 时：
        必走 upsertGenResult + persistGenResults
        （除非是已藏条的旧轮，仍入账）
    end note
```

### 4.4 改动前 / 后对比

| 维度 | 改动前 | 改动后 |
|------|--------|--------|
| 完成态存储 | 仅内存 `manualJob`/`packJob`，关条即丢 | `genResults` 账本（per-session）独立保留 + 覆盖写库 |
| 收条行为 | 关条 = `abortWatch + job=null`，后台若再完成无入口 | 关条分两种：进行中只藏条（监视继续）、终态关监视；完成项已入账不丢 |
| 自动收条 | 无 | 终态 10s 后自动清条（`JOB_AUTO_CLEAR_MS`），账本不受影响 |
| 新消息影响 | `abortManualWatch` 中止旧轮 | 只藏条不清监视，旧轮跑完仍入账 |
| 刷新恢复 | 无 | hydrate 从 `session.genResults` 恢复账本，角入口展示 |
| 打开结果 | `navigate(path)` | 打开后额外 `clearManualJob` / `clearPackJob`，收掉已看完的条 |
| 入账标题 | 无 | 从 `commitProposal` 响应的 `subject` / `vocabSubject` / `classicSubject` 取 |

### 4.5 逐文件带注释源码

#### 4.5.1 API 常量与类型

文件：`apps/frontend/src/service/api.ts`

```ts
export const AGENT_SESSION_GEN_RESULTS = '/agent/session/gen-results';
```

文件：`apps/frontend/src/service/index.ts`

```ts
import {
	AGENT_SESSION_GEN_RESULTS, // 新增：写入接口路径常量
	/* … */
} from './api';

/** 单条已完成生成的轻量元信息（与后端 EnglishGenResultRow 同构） */
export type AgentSessionGenResult = {
	id: string;
	kind: 'reading' | 'vocab' | 'classic';
	title: string;
	href?: string;
	finishedAt: number;
};

export type AgentSessionDetailPayload = {
	session: {
		sessionId: string;
		title: string | null;
		createdAt: string;
		updatedAt: string;
		/** 英语会话：本会话已完成生成收集（历史会话可能缺失） */
		genResults?: AgentSessionGenResult[];
	} | null;
	messages: Array</* … */>;
};

/** 英语会话：覆盖保存本会话已完成生成收集 */
export const saveAgentSessionGenResults = async (
	sessionId: string,
	items: AgentSessionGenResult[],
) => {
	// silent:true：入账失败不弹错误提示，仅本地账本仍可用；下次 hydrate 可能缺该项
	return await http.post<{
		sessionId: string;
		items: AgentSessionGenResult[];
	}>(
		AGENT_SESSION_GEN_RESULTS,
		{ sessionId, items },
		{ silent: true },
	);
};

/** 确认提案返回体：新增入账标题字段 */
export type CommitElProposalResult = {
	/* …runId / vocabStreamId / classicStreamId… */
	/** 入账标题：阅读 prompt/themes；词句各用 topic */
	subject?: string;
	vocabSubject?: string;
	classicSubject?: string;
};
```

#### 4.5.2 Store：常量、类型与归一化

文件：`apps/frontend/src/store/englishAgent.ts`

```ts
import {
	/* … */
	saveAgentSessionGenResults, // 新增：写库方法
} from '@/service';

/** 终态底部条自动收起；收集入口仍保留账本项 */
const JOB_AUTO_CLEAR_MS = 10_000;
/** 与后端 ENGLISH_GEN_RESULTS_CAP 对齐 */
const GEN_RESULTS_CAP = 40;
```

`EnglishManualJob` 与 `EnglishPackJob` 增加入账标题字段：

```ts
export type EnglishManualJob = {
	/* …既有字段… */
	notedReadingId?: string | null;
	idleStreak?: number;
	/** 入账标题用（prompt/themes），完成时写入 genResults */
	subject?: string | null;
};

export type EnglishPackJob = {
	/* …既有字段… */
	vocabStreamId?: string | null;
	classicStreamId?: string | null;
	startedAt: number;
	/** 入账标题：词书 topic */
	vocabSubject?: string | null;
	/** 入账标题：语句 topic */
	classicSubject?: string | null;
};
```

账本项类型 + 入库归一化（与后端 `sanitizeEnglishGenResults` 同口径，但前端只做轻量校验，最终信任边界在后端）：

```ts
/** 本会话已完成生成的轻量项（关条后仍可从角入口打开） */
export type EnglishGenResult = {
	id: string;
	kind: 'reading' | 'vocab' | 'classic';
	title: string;
	href?: string;
	finishedAt: number;
};

function normalizeGenResults(raw: unknown): EnglishGenResult[] {
	if (!Array.isArray(raw)) return [];
	const out: EnglishGenResult[] = [];
	for (const row of raw) {
		if (!row || typeof row !== 'object') continue;
		const o = row as Record<string, unknown>;
		const id = typeof o.id === 'string' ? o.id.trim() : '';
		const kind = o.kind;
		const title = typeof o.title === 'string' ? o.title.trim() : '';
		const finishedAt =
			typeof o.finishedAt === 'number' && Number.isFinite(o.finishedAt)
				? Math.floor(o.finishedAt)
				: 0;
		// 必填校验：与后端一致（id/title 非空、kind 合法、时间戳正）
		if (
			!id ||
			!title ||
			finishedAt < 1 ||
			(kind !== 'reading' && kind !== 'vocab' && kind !== 'classic')
		) {
			continue;
		}
		// href 只保留站内相对路径
		const href =
			typeof o.href === 'string' && o.href.startsWith('/')
				? o.href
				: undefined;
		out.push({ id, kind, title, href, finishedAt });
		if (out.length >= GEN_RESULTS_CAP) break;
	}
	return out;
}
```

`EnglishSessionRuntime` 增加账本与自动收条定时器：

```ts
export type EnglishSessionRuntime = {
	/* …既有：messages / isSending / … / manualJob / abortManualWatch… */
	manualJob: EnglishManualJob | null;
	abortManualWatch: ((fromUser?: boolean) => void) | null;
	/** 终态后自动清阅读条的 timer */
	manualClearTimer: number | null;
	packJob: EnglishPackJob | null;
	abortPackWatch: ((fromUser?: boolean) => void) | null;
	/** 终态后自动清词书条的 timer */
	packClearTimer: number | null;
	/** 本会话已完成生成收集（与 job 分离，关条不丢） */
	genResults: EnglishGenResult[];
};

function blankSessionRuntime(): EnglishSessionRuntime {
	return {
		/* …既有初始值… */
		manualJob: null,
		abortManualWatch: null,
		manualClearTimer: null, // 新增
		packJob: null,
		abortPackWatch: null,
		packClearTimer: null, // 新增
		genResults: [], // 新增：新会话账本为空
	};
}
```

账本 getter（按当前激活会话代理）：

```ts
/** 当前展示会话已完成生成收集 */
get genResults(): EnglishGenResult[] {
	const sid = this.activeSessionId;
	if (!sid) return [];
	return this.stateBySession[sid]?.genResults ?? [];
}
```

#### 4.5.3 Store：hydrate 恢复账本

会话详情拉取成功 / 切换会话时，把后端返回的 `genResults` 归一化进 runtime：

```ts
// loadSession 成功分支
this.sessionTitle = sess.title;
const st = this.ensureSessionState(sid);
st.messages = mapApiMessagesToUi(payload.messages ?? []);
st.genResults = normalizeGenResults(sess.genResults); // 新增：恢复账本

// 切换会话 / 会话不存在分支
runInAction(() => {
	if (!sess) {
		st.messages = [];
		st.genResults = []; // 新增：无会话则清空账本
	} else {
		this.sessionTitle = sess.title;
		st.messages = mapApiMessagesToUi(payload.messages ?? []);
		st.genResults = normalizeGenResults(sess.genResults); // 新增
	}
});
```

#### 4.5.4 Store：关条语义升级（进行中只藏、终态才停监视）

```ts
/** 关掉任务卡；进行中只藏条、监视继续，完成后仍入账 */
clearManualJob(): void {
	const sid = this.activeSessionId;
	if (!sid) return;
	const st = this.stateBySession[sid];
	if (!st) return;
	this.clearManualAutoTimer(st); // 先清掉待触发的自动收条
	if (st.manualJob?.status === 'running') {
		// 进行中：只把条藏起来，后台轮询继续；跑完仍会 upsert 到账本
		st.manualJob = null;
		return;
	}
	// 终态（done/error）：停监视 + 清条
	st.abortManualWatch?.(true);
	st.abortManualWatch = null;
	st.manualJob = null;
}

/** 关掉词书/语句任务卡；进行中只藏条、监视继续，完成后仍入账 */
clearPackJob(): void {
	const sid = this.activeSessionId;
	if (!sid) return;
	const st = this.stateBySession[sid];
	if (!st) return;
	this.clearPackAutoTimer(st);
	if (st.packJob?.status === 'running') {
		st.packJob = null; // 只藏条
		return;
	}
	st.abortPackWatch?.(true);
	st.abortPackWatch = null;
	st.packJob = null;
}

private clearManualAutoTimer(st: EnglishSessionRuntime): void {
	if (st.manualClearTimer != null) {
		window.clearTimeout(st.manualClearTimer);
		st.manualClearTimer = null;
	}
}

private clearPackAutoTimer(st: EnglishSessionRuntime): void {
	if (st.packClearTimer != null) {
		window.clearTimeout(st.packClearTimer);
		st.packClearTimer = null;
	}
}
```

#### 4.5.5 Store：入账、写库、自动收条

```ts
/** 同 id 去重后置顶（不落库；批量入账后调 persistGenResults） */
private upsertGenResult(
	st: EnglishSessionRuntime,
	item: EnglishGenResult,
): void {
	// 新项放最前；同 id 的旧项去掉（去重）；整体截断到容量上限
	st.genResults = [
		item,
		...st.genResults.filter((row) => row.id !== item.id),
	].slice(0, GEN_RESULTS_CAP);
}

/** 静默覆盖写库；失败不挡本地角入口 */
private persistGenResults(
	sessionId: string,
	st: EnglishSessionRuntime,
): void {
	// 把当前完整账本覆盖写库；失败仅吞掉，下次 hydrate 可能缺该项（可接受降级）
	void saveAgentSessionGenResults(sessionId, st.genResults).catch(() => {
		/* 下次 hydrate 可能仍缺 */
	});
}

private scheduleManualAutoClear(st: EnglishSessionRuntime): void {
	this.clearManualAutoTimer(st); // 先清旧 timer，避免重复收条
	st.manualClearTimer = window.setTimeout(() => {
		st.manualClearTimer = null;
		// 10s 后：停监视 + 清条；账本已在 finishManualJobDone 里写入，不受影响
		st.abortManualWatch?.(true);
		st.abortManualWatch = null;
		st.manualJob = null;
	}, JOB_AUTO_CLEAR_MS);
}

private schedulePackAutoClear(st: EnglishSessionRuntime): void {
	this.clearPackAutoTimer(st);
	st.packClearTimer = window.setTimeout(() => {
		st.packClearTimer = null;
		st.abortPackWatch?.(true);
		st.abortPackWatch = null;
		st.packJob = null;
	}, JOB_AUTO_CLEAR_MS);
}
```

#### 4.5.6 Store：自选阅读轮询（不中止旧轮 + 完成入账）

```ts
/**
 * 确认后慢轮询 manual/run：更新任务卡 phase；ready 时完成。
 * 不中止上一轮监视（发新消息/再开生成时旧轮仍入账）。
 */
beginWatchManualReading(
	st: EnglishSessionRuntime,
	runId: string,
	sessionId: string,
	subject?: string | null, // 新增：入账标题
): void {
	const titleHint = subject?.trim() || '';
	let timer = 0;
	let stopped = false;
	let idleStreak = 0; // 改为闭包变量：条被藏后仍能持续计数
	const stop = () => {
		stopped = true;
		window.clearTimeout(timer);
	};
	const abort = () => stop();
	st.abortManualWatch = abort;

	// 只清「属于自己」的 abort 引用，避免误清新轮的引用
	const releaseAbort = () => {
		if (st.abortManualWatch === abort) st.abortManualWatch = null;
	};

	const tick = async () => {
		if (stopped) return; // 改动：不再因 job 消失就 return，让后台旧轮能跑完入账
		let next: 'running' | 'pending' | 'ready' | 'failed' | 'idle' = 'idle';
		let phase: string | undefined;
		try {
			const res = await getEnglishDailyReadingManualRun(runId);
			next = res.status;
			phase = res.phase;
		} catch {
			next = 'idle';
		}
		if (stopped) return;

		if (next === 'ready') {
			stop();
			releaseAbort();
			this.finishManualJobDone(st, runId, sessionId, titleHint); // 入账
			return;
		}
		if (next === 'failed') {
			stop();
			releaseAbort();
			// 只有「条还在且是本轮」才更新条；条已藏则静默（不打扰）
			if (st.manualJob?.runId === runId) {
				st.manualJob = {
					status: 'error',
					runId,
					readingId: null,
					phase: 'reading.error',
					startedAt: st.manualJob.startedAt,
					idleStreak: 0,
				};
				this.scheduleManualAutoClear(st); // 失败条也 10s 后自动收
			}
			Toast({ /* …失败提示… */ });
			return;
		}
		if (next === 'running' || next === 'pending') {
			idleStreak = 0;
			// 条还在且是本轮才更新 phase，避免覆盖新轮
			if (st.manualJob?.runId === runId && st.manualJob.status === 'running') {
				st.manualJob = {
					...st.manualJob,
					phase: phase || st.manualJob.phase || 'search',
					idleStreak: 0,
				};
			}
			timer = window.setTimeout(() => void tick(), MANUAL_WATCH_MS);
			return;
		}
		idleStreak += 1;
		// ~2.5s × 36 ≈ 90s 仍 idle 才认监视失败
		if (idleStreak > 36) {
			stop();
			releaseAbort();
			if (st.manualJob?.runId === runId) {
				st.manualJob = {
					status: 'error',
					runId,
					readingId: null,
					phase: 'watch_failed',
					startedAt: st.manualJob.startedAt,
					idleStreak,
				};
				this.scheduleManualAutoClear(st);
			}
			Toast({ /* …watch_failed 提示… */ });
			return;
		}
		if (st.manualJob?.runId === runId && st.manualJob.status === 'running') {
			st.manualJob = {
				...st.manualJob,
				phase: st.manualJob.phase || 'starting',
				idleStreak,
			};
		}
		timer = window.setTimeout(() => void tick(), MANUAL_WATCH_MS);
	};

	void tick();
}
```

完成分支：入账 + 条件更新条

```ts
/** ready：入账；若条仍在则更新卡并自动清；条已藏则只收集 */
private finishManualJobDone(
	st: EnglishSessionRuntime,
	runId: string,
	sessionId: string,
	subject?: string, // 新增：入账标题
): void {
	const showBar = st.manualJob?.runId === runId; // 条还在且是本轮才更新卡
	// 1) 无论条在不在，都先入账（核心：不丢入口）
	this.upsertGenResult(st, {
		id: `reading:${runId}`,
		kind: 'reading',
		title:
			subject?.trim() ||
			translateSync('englishLearning.genResults.reading'), // 无标题用 i18n 兜底
		href: `/english-learning/daily-reading/${runId}`,
		finishedAt: Date.now(),
	});
	this.persistGenResults(sessionId, st); // 2) 覆盖写库
	if (showBar) {
		// 3) 条还在：更新为 done 并安排 10s 自动收
		st.manualJob = {
			status: 'done',
			runId,
			readingId: runId,
			phase: 'done',
			startedAt: st.manualJob?.startedAt ?? Date.now(),
			notedReadingId: runId,
			subject: subject || st.manualJob?.subject || null,
		};
		this.scheduleManualAutoClear(st);
	}
	// Toast 去重（同 runId 只弹一次）
	if (!toastedManualRuns.has(runId)) {
		toastedManualRuns.add(runId);
		Toast({ /* …完成提示… */ });
	}
}
```

#### 4.5.7 Store：词书/语句轮询（完成时对 vocab/classic 分别入账）

```ts
/**
 * 词书/语句确认后：慢轮询 stream/busy；更新任务卡 + Toast。
 * 不中止上一轮监视（发新消息/再开生成时旧轮仍入账）。
 */
beginWatchPackComplete(st: EnglishSessionRuntime, sessionId: string): void {
	// 闭包快照本轮的 streamId 与标题，防止后续 st.packJob 被新轮覆盖后串台
	const vocabStreamId = st.packJob?.vocabStreamId ?? null;
	const classicStreamId = st.packJob?.classicStreamId ?? null;
	const vocabSubject = st.packJob?.vocabSubject?.trim() || '';
	const classicSubject = st.packJob?.classicSubject?.trim() || '';
	const startedAt = st.packJob?.startedAt ?? Date.now();
	let timer = 0;
	let stopped = false;
	let sawBusy = false;
	let idleStreak = 0;
	const stop = () => {
		stopped = true;
		window.clearTimeout(timer);
	};
	const abort = () => stop();
	st.abortPackWatch = abort;

	const settle = () => {
		stop();
		if (st.abortPackWatch === abort) st.abortPackWatch = null;
		// 条还在且属于本轮（任一 streamId 匹配）才更新卡
		const showBar =
			st.packJob != null &&
			((vocabStreamId && st.packJob.vocabStreamId === vocabStreamId) ||
				(classicStreamId &&
					st.packJob.classicStreamId === classicStreamId));
		const finishedAt = Date.now();
		// 词书有 streamId → 入账一条
		if (vocabStreamId) {
			this.upsertGenResult(st, {
				id: `vocab:${vocabStreamId}`,
				kind: 'vocab',
				title:
					vocabSubject ||
					translateSync('englishLearning.genResults.vocab'),
				href: `/english-learning/stream?kind=vocab&streamId=${encodeURIComponent(vocabStreamId)}`,
				finishedAt,
			});
		}
		// 语句有 streamId → 再入账一条（同一轮 pack 可能同时产出两项）
		if (classicStreamId) {
			this.upsertGenResult(st, {
				id: `classic:${classicStreamId}`,
				kind: 'classic',
				title:
					classicSubject ||
					translateSync('englishLearning.genResults.classic'),
				href: `/english-learning/stream?kind=classic&streamId=${encodeURIComponent(classicStreamId)}`,
				finishedAt,
			});
		}
		this.persistGenResults(sessionId, st); // 覆盖写库
		if (showBar) {
			st.packJob = {
				status: 'done',
				vocabStreamId,
				classicStreamId,
				startedAt,
				vocabSubject: vocabSubject || null,
				classicSubject: classicSubject || null,
			};
			this.schedulePackAutoClear(st);
		}
		Toast({ /* …packJob.done… */ });
	};

	const tick = async () => {
		if (stopped) return; // 不再因 job 消失 return，旧轮跑完仍入账
		let busy = false;
		try {
			const res = await getEnglishLearningStreamBusy();
			busy = !!res.busy;
		} catch {
			busy = false;
		}
		if (stopped) return;
		if (busy) {
			sawBusy = true;
			idleStreak = 0;
			/* …更新条 phase（仅 showBar 时）… */
			timer = window.setTimeout(() => void tick(), MANUAL_WATCH_MS);
			return;
		}
		/* …idle 计数 / sawBusy 后 settle 逻辑… */
	};

	void tick();
}
```

#### 4.5.8 Store：SSE 帧挂卡（不 abort 旧监视）与发新消息（只藏条）

```ts
// SSE onTool 段：自选阅读帧
if (data.kind === 'reading_generate' && data.runId) {
	this.clearManualAutoTimer(st); // 清掉可能待触发的自动收条
	const subject = data.subject?.trim() || null;
	st.manualJob = {
		status: 'running',
		runId: data.runId,
		readingId: null,
		phase: 'starting',
		startedAt: Date.now(),
		idleStreak: 0,
		subject, // 存下入账标题
	};
	// 改动：不再 st.abortManualWatch?.() —— 旧轮继续，完成后仍入账
	this.beginWatchManualReading(st, data.runId, sid, subject);
}
// 词书/语句帧
if (
	data.kind === 'pack_generate' &&
	(data.vocabStreamId || data.classicStreamId)
) {
	this.clearPackAutoTimer(st);
	st.packJob = {
		status: 'running',
		vocabStreamId: data.vocabStreamId ?? null,
		classicStreamId: data.classicStreamId ?? null,
		startedAt: Date.now(),
		vocabSubject: data.vocabSubject?.trim() || null, // 存下入账标题
		classicSubject: data.classicSubject?.trim() || null,
	};
	// 改动：不再 st.abortPackWatch?.()
	this.beginWatchPackComplete(st, sid);
}
```

发新消息时：只藏状态条，监视继续（旧轮完成仍入账）：

```ts
// sendMessage 入口的 runInAction
st.toolTrail = [];
st.pendingProposal = null; // 清掉上一轮未点的确认条
// 新增：发新消息只藏状态条，不清监视——后台旧轮跑完仍会写入「本会话已完成」
this.clearManualAutoTimer(st);
st.manualJob = null;
this.clearPackAutoTimer(st);
st.packJob = null;
```

#### 4.5.9 Signals：订阅账本

文件：`apps/frontend/src/views/englishLearning/agent/useEnglishAgentSignals.ts`

```ts
import englishAgentStore, {
	/* … */
	type EnglishGenResult, // 新增：账本项类型
} from '@/store/englishAgent';

// 从 store 读当前会话账本，返回浅拷贝（触发组件重渲染）
const readGenResults = (): EnglishGenResult[] =>
	englishAgentStore.genResults.map((row) => ({
		id: row.id,
		kind: row.kind,
		title: row.title,
		href: row.href,
		finishedAt: row.finishedAt,
	}));

/* …既有 signals… */

export function useEnglishAgentGenResults(): EnglishGenResult[] {
	return useEnglishAgentFlag(readGenResults);
}
```

#### 4.5.10 角入口组件 `GenResultsFab`（新增）

文件：`apps/frontend/src/views/englishLearning/agent/GenResultsFab.tsx`

```tsx
/**
 * Agent Footer 角：本会话已完成生成收集入口（与 ScrollFab 解耦显示）。
 */
import { Popover, PopoverContent, PopoverTrigger } from '@ui/index';
import { Layers2 } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useI18n } from '@/hooks';
import { cn } from '@/lib/utils';
import type { EnglishGenResult } from '@/store/englishAgent';

// kind → 角标 i18n key 的映射（只读常量）
const KIND_BADGE = {
	reading: 'englishLearning.genResults.badge.reading',
	vocab: 'englishLearning.genResults.badge.vocab',
	classic: 'englishLearning.genResults.badge.classic',
} as const;

export function GenResultsFab({
	items,
	className,
}: {
	items: EnglishGenResult[];
	className?: string;
}) {
	const { t } = useI18n();
	const navigate = useNavigate();
	// 账本为空时不渲染（避免空角标）
	if (!items.length) return null;

	return (
		<Popover>
			<PopoverTrigger asChild>
				<button
					type="button"
					className={cn(
						// 基础样式：小尺寸胶囊按钮，与 ScrollFab 同行
						'z-10 flex h-5 min-w-8 w-auto cursor-pointer items-center justify-center gap-0.5 rounded-sm border border-theme/10 bg-theme/5 px-1.5 text-textcolor/70 backdrop-blur-sm hover:bg-theme/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme/40',
						// 定位：与 panel ScrollFab 同行，右缘 = w-8 + gap-3
						'absolute right-11 bottom-[calc(100%+0.62rem)]',
						className, // scrollFabMode==='hidden' 时传 right-0，贴右缘
					)}
					aria-label={t('englishLearning.genResults.open')}
				>
					<Layers2 className="size-3.5 shrink-0" aria-hidden />
					{/* 已完成条数，tabular-nums 防跳动 */}
					<span className="text-xs leading-none tabular-nums -mb-0.5">
						{items.length}
					</span>
				</button>
			</PopoverTrigger>
			<PopoverContent
				align="end"
				side="top"
				sideOffset={8}
				className="w-56 p-2"
			>
				{/* 标题：「本会话已完成」 */}
				<div className="text-textcolor/50 px-2 pb-1.5 text-xs">
					{t('englishLearning.genResults.title')}
				</div>
				{/* 列表：最大高 56，超出滚动 */}
				<div className="max-h-56 overflow-y-auto">
					{items.map((row) => (
						<div key={row.id}>
							<button
								type="button"
								disabled={!row.href} // 无 href（理论上不会有）则置灰不可点
								className={cn(
									'cursor-pointer text-textcolor/80 hover:bg-theme/10 flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm',
									!row.href && 'cursor-default opacity-50 hover:bg-transparent',
								)}
								onClick={() => {
									if (!row.href) return;
									navigate(row.href); // 点击直达结果页
								}}
							>
								{/* 左：类型角标（阅读/单词/语句），右：标题截断 */}
								<span className="shrink-0">{t(KIND_BADGE[row.kind])}·</span>
								<span className="min-w-0 truncate">{row.title}</span>
							</button>
						</div>
					))}
				</div>
			</PopoverContent>
		</Popover>
	);
}
```

#### 4.5.11 视图挂载：挂在 ScrollFab 的 `floatAbove`

文件：`apps/frontend/src/views/englishLearning/agent/index.tsx`

```tsx
import { GenResultsFab } from './GenResultsFab'; // 新增
import {
	useEnglishAgentGenResults, // 新增：账本 signal
	useEnglishAgentIsHydrating,
	/* … */
} from './useEnglishAgentSignals';

// EnglishAgentScrollShell 内
const genResults = useEnglishAgentGenResults(); // 订阅账本

/* …ScrollFab 渲染处… */
floatAbove={
	<>
		{/* 仅当对话列激活时展示角入口，避免在非对话态叠显 */}
		{conversationColumnActive ? (
			<GenResultsFab
				items={genResults}
				// ScrollFab 隐藏模式时角入口贴右缘，否则跟 ScrollFab 对齐
				className={scrollFabMode === 'hidden' ? 'right-0' : undefined}
			/>
		) : null}
		{floatAbove}
	</>
}
```

打开结果时收掉对应任务卡（已看完无需再占位）：

```tsx
const openManualReading = useCallback(
	(readingId: string) => {
		navigate(`/english-learning/daily-reading/${readingId}`);
		englishAgentStore.clearManualJob(); // 新增：打开阅读后收起阅读任务卡
	},
	[navigate],
);

const openPackResult = useCallback(
	(path: string) => {
		navigate(path);
		englishAgentStore.clearPackJob(); // 新增：打开结果后收起词书/语句任务卡
	},
	[navigate],
);
```

#### 4.5.12 i18n 文案

`apps/frontend/src/i18n/locales/zh-CN/englishLearning.ts` 与 `en-US/englishLearning.ts` 同步新增 8 个 key：

| key | 中文 | English |
|-----|------|---------|
| `genResults.title` | 本会话已完成 | Finished this session |
| `genResults.open` | 打开生成结果列表 | Open finished generations |
| `genResults.reading` | 自选阅读 | Custom reading |
| `genResults.vocab` | 单词资料 | Vocabulary pack |
| `genResults.classic` | 经典语句 | Classic quotes |
| `genResults.badge.reading` | 阅读 | Reading |
| `genResults.badge.vocab` | 单词 | Vocab |
| `genResults.badge.classic` | 语句 | Quotes |

> `*.badge.*` 用于角入口列表每行左侧的类型角标；`genResults.reading/vocab/classic` 是取不到入账标题时的兜底展示名。

#### 4.5.13 顺带修复：词包历史「没有更多」行去掉内边距

文件：`apps/frontend/src/views/englishLearning/pack/{classic,vocabulary}/index.tsx`

`ListNoMoreRow` 默认带 padding，在已限定容器内会撑出多余空白；传入 `className="p-0"` 让它与列表行齐平：

```tsx
<ListNoMoreRow className="p-0" />
```

两处（classic、vocabulary）同步修改。

## 五、版本与发布

- 桌面端版本号 `1.0.226` → `1.0.227`：`apps/frontend/latest.json`（`pub_date` 同步更新为 `2026-12-11T16:07:24.991Z`，重新签名）与 `apps/frontend/src-tauri/tauri.conf.json` 同步抬升。

## 六、验收清单

- [ ] 确认自选阅读 → 完成后任务卡转 done，10s 后自动收起；右下角出现角入口（条数 +1），点开能看到该篇并跳转。
- [ ] 确认词书 / 语句 → 完成后角入口各入账一条（同轮 pack 可同时入 vocab + classic 两项）。
- [ ] 生成进行中手动关条 → 条消失但后台继续；完成后角入口仍能看到该项（不丢）。
- [ ] 生成中发新消息 → 旧条隐藏，旧轮完成后仍入账。
- [ ] 刷新页面 / 重进同一会话 → 角入口从 `gen_results` 恢复，列表与刷新前一致。
- [ ] 同一生成完成多次 → 角入口同 id 去重，只显示一条且置顶。
- [ ] 未登录调用写入接口 → 返回 `{success:false}`，不触发清会话弹登录；本地角入口仍可用。
- [ ] 单会话入账超过 40 条 → 仅保留最新 40 条（前后端均截断）。
- [ ] 角入口列表中无 href 的项置灰不可点击（防御性）。
