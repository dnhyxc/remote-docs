# Agent 自选生成完成回执与状态对账

> 相关文档：
> - 前置能力：[自选阅读多轮改稿草稿](./自选阅读多轮改稿草稿.md)（`generate_manual` / 确认条 / 草稿）、[每日阅读流式生成](./每日阅读流式生成.md)（`ManualRun` 生产者、attach 续订、`pauseManual`）
> - 配套前端：[Agent 自选生成任务卡](./Agent自选生成任务卡.md)
> - 词书/语句对照：[词书语句生成任务卡](./词书语句生成任务卡.md)（`pack_generate` 预分配 `vocabStreamId`/`classicStreamId`，完成态只走任务卡，**不插会话注记**）
> - 通知落点：[英语 Agent 侧栏融合](./英语Agent侧栏融合.md)（会话消息与持久注记）、[英语 Agent 领域工具](./英语Agent领域工具.md)（`confirm_proposal` 提交路径）
>
> **后继更新（2026-12-11）**：[Agent 生成结果持久化](./Agent生成结果持久化.md)——在「会话完成注记」之外，自选阅读 / 词书 / 语句的完成态还会把轻量元信息写入 `english_agent_sessions.gen_results`，前端 hydrate 恢复后由右下角 `GenResultsFab` 角入口展示；任务卡收起或刷新后入口不丢，与本篇的会话注记互为补充（注记依赖会话消息、角入口依赖会话账本）。
>
> **后继更新（2026-12-11）**：[生成确认去会话注记](./生成确认去会话注记.md)——自选阅读的「**完成**注记」仍按本篇写入；去掉的是确认时的「**已开始**自选生成」开始注记。二者不同：本篇的完成回执链不变，确认阶段不再产生「已开始」气泡，`commitProposal` 不再返回 `messageId`/`content`。

## 一、功能概述

上一版对话里确认自选生成后，服务端只回一句「已开始自选生成」，正文在后台写完，用户离开 Agent 页就看不到结果，也没有可回看的状态。前端若想跟踪，只能挂生成 SSE，但 Tauri/热更环境下 attach 容易空转。

本轮补上**完成回执 + 状态对账**：

- 确认开写时把 Agent 会话 id 绑到这次 `ManualRun` 上；写完（`reading.complete`）时由 `AgentService` 往该会话插一条助手注记「自选生成已完成，可以[打开阅读](…)。」，注记带篇目内链，人不在页面也能回看并直接点开。
- `startConfirmedReading` 改为返回真实 `runId`（启动失败返回 `null`），`commitProposal` 把 `runId` 回给前端，并新增 `GET daily-readings/manual/run` 供前端轮询对账。
- 前端不再挂生成 SSE，改用 2.5 秒一次的状态轮询驱动任务卡（详见配套前端专题）。
- 顺带修正 `pauseManual` 对「库里有行但进程无生产者」的处理：`ready` 直接补 `reading.complete`，`pending` 发新的 `reading.waiting` 帧让客户端继续对账，只有真正无法判断时才发 `reading.paused`。

## 二、实现方案

### 2.1 模块关系

```mermaid
graph TD
    subgraph AG["Agent 侧"]
        AS["<b>AgentService</b><br/>━━━<br/>• onModuleInit 注册回调<br/>• onAgentReadingComplete 插注记<br/>• commitProposal 回传 runId"]
        DT["<b>domain-tools</b><br/>━━━<br/>• startConfirmedReading<br/>• 返回真实 runId / null"]
    end

    subgraph DR["每日阅读侧"]
        SVC["<b>EnglishDailyReadingService</b><br/>━━━<br/>• ManualRun.agentSessionId<br/>• setAgentReadingCompleteHandler<br/>• manualRunStatus 对账<br/>• pauseManual: ready/pending/idle"]
        RUN["<b>ManualRun 生产者</b><br/>━━━<br/>• executeManual 持续推帧<br/>• complete 触发回调"]
    end

    subgraph FE["前端"]
        CARD["<b>任务卡</b><br/>━━━<br/>• 2.5s 轮询 manual/run<br/>• running/done/error"]
        API["<b>GET manual/run</b><br/>━━━<br/>• running|pending|ready|idle"]
    end

    DT -- "openManual(agentSessionId)" --> SVC
    SVC -- "创建/复用 ManualRun" --> RUN
    RUN -- "reading.complete" --> SVC
    SVC -- "agentReadingComplete(sessionId, readingId)" --> AS
    AS -- "insertAssistantNote 持久注记" --> AS
    CARD -- "轮询 runId" --> API
    API -- "内存生产者优先，其次库内 pending|ready" --> SVC
    DT -- "返回 runId" --> AS
    AS -- "commitProposal 响应带 runId" --> CARD

    LG["<b>图例</b><br/>━━━<br/>• 实线 = 调用/数据流<br/>• 分组 = 所属模块"]
```

### 2.2 确认到完成的时序

```mermaid
sequenceDiagram
    participant U as 用户
    participant API as commit 接口
    participant AS as AgentService
    participant SVC as 日推 Service
    participant RUN as ManualRun
    participant DB as english_daily_readings
    participant FE as 前端任务卡

    U->>API: 点确认
    API->>SVC: openManual(runId, agentSessionId)
    Note right of SVC: 已有 run 则只补绑 sessionId<br/>否则新建 ManualRun
    SVC->>RUN: 异步 executeManual
    SVC-->>API: peekManualRun().runId
    API->>AS: commitProposal 组装 stats
    Note right of AS: 启动失败返回 failed<br/>成功 stats 带 runId
    AS-->>FE: messageId + runId
    FE->>FE: 挂任务卡，开始 2.5s 轮询
    loop 每 2.5 秒
        FE->>SVC: GET manual/run?runId=…
        SVC-->>FE: running(phase) / pending / ready / idle
    end
    RUN->>DB: 落库
    RUN->>SVC: reading.complete
    SVC->>AS: agentReadingComplete
    AS->>AS: insertAssistantNote(会话, 「自选生成已完成…」)
    FE->>SVC: 下一次轮询
    SVC-->>FE: ready
    FE->>FE: 卡片 done + Toast + 拉会话补齐注记
```

### 2.3 对账状态机

```mermaid
stateDiagram-v2
    [*] --> running: 内存里有该用户的生产者
    running --> ready: 落库完成（reading.complete）
    running --> running: 继续轮询 phase
    [*] --> pending: 进程无生产者，但库内行 pending（热更/多实例）
    pending --> ready: 下一轮查到 ready
    [*] --> idle: 没有内存生产者且库内无该行
    idle --> idle: 未超时继续等（生成可能尚未插行）
    idle --> 失败: 连续 36 次 idle（约 90 秒）
    ready --> [*]
    失败 --> [*]
```

## 三、改动点明细

### 3.1 `english-daily-reading.service.ts`：`ManualRun` 绑定会话 + 回调钩子

#### 改动原因

日推模块不能反向依赖 Agent 的记忆表（会形成循环依赖），因此用一个可注册的回调把「写完」事件抛给 `AgentService`，由它决定怎么落注记。

#### 改动后

```ts
// 手动生成的生产者记录
type ManualRun = {
	// 本次 run 的唯一 id
	id: string;
	// 当前用户
	userId: number;
	// 当前阶段：search/draft/gloss 等
	phase: string;
	// 已推送的事件日志，供断线重放
	log: Array<Record<string, unknown> & { seq: number }>;
	// 当前还连着的页面；断开只删 emit，不结束模型调用
	subscribers: Set<ManualEmit>;
	/** Agent 确认开写时绑定的会话；complete 时补持久回执 */
	// 只有从 Agent 确认条发起的生成才有值
	agentSessionId?: string;
};

/** Agent 自选生成完成时补会话注记（由 AgentService 注册，避免日推模块硬依赖记忆表） */
// 回调入参：用户、绑定会话、完成的篇目 id
export type AgentReadingCompleteHandler = (input: {
	// 用户 id
	userId: number;
	// Agent 会话 id
	sessionId: string;
	// 写完的篇目 id
	readingId: string;
}) => void | Promise<void>;
```

```ts
export class EnglishDailyReadingService implements OnApplicationBootstrap {
	// 模型冷却表（与本功能无关，保留原样）
	private readonly modelCoolUntil = new Map<string, number>();
	/** Agent 完成回执钩子；未注册时 complete 只推 SSE */
	// 默认空，Nest 启动后由 AgentService 注入
	private agentReadingComplete: AgentReadingCompleteHandler | null = null;

	/** AgentModule 启动时注册，complete 时向绑定会话插助手注记 */
	// 传 null 表示卸载回调（模块销毁时清理）
	setAgentReadingCompleteHandler(handler: AgentReadingCompleteHandler | null) {
		// 直接替换引用，注册是幂等的
		this.agentReadingComplete = handler;
	}
```

### 3.2 `openManual`：解析并绑定 `agentSessionId`

#### 改动原因

确认条提交时前端不传生成参数细节，只带提案 id；会话 id 由 `commitProposal` 注入 `openManual`。绑定后即使进程内已有同一用户的 run（用户连点），也能补上会话，保证完成时能找到回执落点。

#### 改动前

```ts
openManual(
	userId: number,
	input: {
		themes?: unknown;
		profile?: unknown;
		prompt?: unknown;
		runId?: unknown;
	},
	emit: ManualEmit,
): void {
	// ……校验与已有 run 判断，均不涉及会话
}
```

#### 改动后

```ts
// 开启一次手动生成（从设置页或 Agent 确认条发起）
openManual(
	// 当前用户
	userId: number,
	// 生成参数
	input: {
		// 主题候选
		themes?: unknown;
		// 档位
		profile?: unknown;
		// 提示词
		prompt?: unknown;
		// 指定 runId（Agent 侧提前生成）
		runId?: unknown;
		// Agent 会话 id：确认条发起时绑定
		agentSessionId?: unknown;
	},
	// 订阅回调，用于把帧推给当前页面
	emit: ManualEmit,
): void {
	// ……原有 themes/profile/prompt 校验
	// 规范化会话 id：非字符串或空白一律视为未绑定
	const agentSessionId =
		// 必须是字符串
		typeof input.agentSessionId === 'string' && input.agentSessionId.trim()
			? // 去掉首尾空白后使用
				input.agentSessionId.trim()
			: // 其它情况不绑定
				undefined;
	// 同用户已有生成在跑时，只订阅旧 run，避免重复插篇
	const existing = this.findManual(userId);
	if (existing) {
		// 旧 run 还没绑定会话时补绑，保证完成回执能落对会话
		if (agentSessionId && !existing.agentSessionId) {
			// 写入会话 id
			existing.agentSessionId = agentSessionId;
		}
		// 从第 0 帧开始重放给新订阅者
		this.subscribe(existing, emit, 0);
		// 直接返回，不再新建生产者
		return;
	}
	// ……原有创建 run 的逻辑
	const run: ManualRun = {
		// ……原有字段
		// 订阅者集合
		subscribers: new Set(),
		// 绑定 Agent 会话（可能为空）
		agentSessionId,
	};
	// 注册到内存表
	this.manualRuns.set(this.runKey(userId), run);
	// 立刻订阅
	this.subscribe(run, emit, 0);
}
```

### 3.3 `executeManual`：完成时触发 Agent 注记

#### 改动原因

`reading.complete` 是流式终态，只推给当时在线的订阅者；用户离开页面后无法回看。完成时补一条持久注记，回到会话即可看到。

#### 改动后

```ts
// 落库并广播完成
await this.rememberGen(run, 'done');
// 向所有在线订阅者推终态
this.publish(run, { type: 'reading.complete', id });
// Agent 确认开写时绑定了会话：补一条完成注记（人不在页也能回看）
if (run.agentSessionId && this.agentReadingComplete) {
	// 回调可能是异步的；不 await，避免拖慢终态收尾
	void Promise.resolve(
		this.agentReadingComplete({
			// 用户 id
			userId,
			// 绑定的 Agent 会话
			sessionId: run.agentSessionId,
			// 刚写完的篇目 id
			readingId: id,
		}),
	).catch((err: unknown) => {
		// 注记失败只记日志，不影响生成结果
		this.logger.warn(
			`[EnglishDailyReading] Agent 完成注记失败: ${
				// 统一错误文案
				err instanceof Error ? err.message : err
			}`,
		);
	});
}
```

### 3.4 `manualRunStatus`：新增状态对账

#### 改动原因

前端要判断「还在跑 / 已落库 / 已结束」，不能复用 `get(id)`：详情接口只认 `ready`，生成中会 404，会把正常的进行中误判为失败。

#### 改动后

```ts
/**
 * Agent 监视对账：内存生产者 / 库内 pending|ready。
 * get(id) 只认 ready，生成中会 404，不能拿来判断「还在跑」。
 */
// 返回四态：进行中、待生成完成落库、已完成、无任务
async manualRunStatus(
	// 当前用户
	userId: number,
	// 前端持有的 runId（可能为空）
	runIdRaw?: unknown,
): Promise<
	// 内存里有生产者：附带当前 phase
	| { status: 'running'; runId: string; phase: string }
	// 库内有行但还在写
	| { status: 'pending'; runId: string }
	// 库内已写完成
	| { status: 'ready'; runId: string }
	// 库内生成失败：任务卡要转失败态，不能一直等
	| { status: 'failed'; runId: string }
	// 没有任务
	| { status: 'idle' }
> {
	// 先看进程内生产者
	const peek = this.peekManualRun(userId);
	// 解析前端传来的 runId；没有就用内存里的
	const runId = this.parseRunId(runIdRaw) ?? peek?.runId ?? null;
	// 内存生产者存在且（未指定 runId 或就是同一个）→ 进行中
	if (peek && (!runId || peek.runId === runId)) {
		// 返回进行中与当前阶段
		return { status: 'running', runId: peek.runId, phase: peek.phase };
	}
	// 既没有内存生产者也没有 runId → 无事可做
	if (!runId) return { status: 'idle' };
	// 查库内该用户的这一行，只取状态字段
	const row = await this.repo.findOne({
		// id + userId 双条件，防越权
		where: { id: runId, userId },
		// 只查必要字段
		select: ['id', 'status'],
	});
	// 查不到说明不是本用户的篇目或已被删除
	if (!row) return { status: 'idle' };
	// 已完成落库：前端可以收尾
	if (row.status === 'ready') return { status: 'ready', runId };
	// 还在写但进程里没有生产者（热更/多实例）：让前端继续等
	if (row.status === 'pending') return { status: 'pending', runId };
	// 已失败：明确回 failed，前端停止轮询并转失败卡片（追加修正 2026-12-11）
	if (row.status === 'failed') return { status: 'failed', runId };
	// 其它状态（stopped 等）统一视为结束
	return { status: 'idle' };
}
```

### 3.5 `pauseManual`：ready / pending / idle 分流

#### 改动原因

`attachManual` 在进程里找不到生产者时会走 `pauseManual`。旧逻辑只查 `status='pending'` 的行，然后一律发 `reading.paused` 并附带 `bodyEn`。问题有三：

1. 生成其实已经完成（`ready`）时被当成暂停，前端停在半截；
2. 热更后行还在写（`pending`）时被当成暂停，用户以为失败；
3. 兜底帧把可能过期的 `bodyEn` 塞回客户端，容易与本地已渲染正文重复。

#### 改动前

```ts
// 只找 pending 行
const row = hinted
	? await this.repo.findOne({ where: { id: hinted, userId, status: 'pending' } })
	: null;
// ……内存里有 run 则 attach
// 其余情况一律 paused，并附 bodyEn
emit({ type: 'reading.paused', phase: 'draft', text: row?.bodyEn || '', runId: hinted });
```

#### 改动后

```ts
// 注释：进程里没有生产者时，按库内状态分流
/** 进程里没有生产者。ready 补 complete；pending 发 waiting 让客户端重订；否则 paused。 */
private async pauseManual(
	// 当前用户
	userId: number,
	// 前端带来的 runId 提示
	hinted: string | null,
	// 订阅回调
	emit: ManualEmit,
): Promise<void> {
	// ……原有无 hinted 时的处理
	// 查这一行，不再限定 status，便于识别 ready
	const row = hinted
		? await this.repo.findOne({
				// 只按 id + 用户查
				where: { id: hinted, userId },
			})
		: null;
	// 查的过程中可能已有新生产者，优先 attach
	if (this.findManual(userId)) {
		// 重新挂到内存生产者
		this.attachManual(userId, hinted, 0, emit);
		// 结束
		return;
	}
	// 已经写完：直接补终态，前端可以展示完成
	if (row?.status === 'ready') {
		// 推完成帧，带上篇目 id 与 runId
		emit({ type: 'reading.complete', id: row.id, runId: hinted });
		// 结束
		return;
	}
	// 还在写但本进程没有生产者：不要误报暂停，让前端继续对账
	if (row?.status === 'pending') {
		// Map 丢了（热更）但行还在写：勿 paused，前端继续 attach/对账
		emit({ type: 'reading.waiting', phase: 'search', runId: hinted });
		// 结束
		return;
	}
	// 其它情况才发兜底暂停帧
	emit({
		// 终态。客户端停转并留下这段正文，不会自动再点生成
		type: 'reading.paused',
		// 停在草稿阶段
		phase: 'draft',
		// 不再回传可能过期的半成品正文，避免前端重复拼接
		text: '',
		// 带上 runId 便于排查
		runId: hinted,
	});
}
```

### 3.6 `domain-tools.ts`：`startConfirmedReading` 返回真实 runId

#### 改动原因

`openManual` 的参数校验失败时不会进入内存 Map。旧实现总是返回 `void`，`commitProposal` 无从判断是否真的开跑，前端会拿到一个空 `runId` 去轮询，表现为「任务卡永远准备中」。

#### 改动前

```ts
/** 用户点确认后才插入自选阅读并开始写。 */
export function startConfirmedReading(
	dailyReading: EnglishDailyReadingService,
	userId: number,
	body: Record<string, unknown>,
	readingDrafts?: ReadingManualDraftStore,
): void {
	// 生成 runId
	const runId = randomUUID();
	// 清空草稿
	void readingDrafts?.clear(userId);
	// 开写
	dailyReading.openManual(
		userId,
		{ themes: body.themes, profile: body.profile, prompt: body.prompt, runId },
		() => undefined,
	);
}
```

#### 改动后

```ts
/** 用户点确认后才插入自选阅读并开始写。返回实际 runId；启动失败返回 null。 */
export function startConfirmedReading(
	// 每日阅读服务
	dailyReading: EnglishDailyReadingService,
	// 当前用户
	userId: number,
	// 提案里的生成参数
	body: Record<string, unknown>,
	// 可选草稿 Store：开跑即清空
	readingDrafts?: ReadingManualDraftStore,
	// 可选：绑定 Agent 会话，用于完成回执
	opts?: { agentSessionId?: string },
): string | null {
	// 先分配 runId：openManual 用它做幂等键
	const runId = randomUUID();
	// 草稿已兑现，异步清空
	void readingDrafts?.clear(userId);
	// 交给生成管线
	dailyReading.openManual(
		// 当前用户
		userId,
		{
			// 主题候选
			themes: body.themes,
			// 档位
			profile: body.profile,
			// 提示词
			prompt: body.prompt,
			// 本次运行句柄
			runId,
			// 绑定 Agent 会话（可能为空）
			agentSessionId: opts?.agentSessionId,
		},
		// Agent 侧不订阅生成流
		() => undefined,
	);
	// openManual 校验失败时不会进 Map；勿把空 runId 交给前端假监视
	return dailyReading.peekManualRun(userId)?.runId ?? null;
}
```

### 3.7 `domain-tools.ts`：`confirm_proposal` 工具分支兜底

#### 改动后

```ts
// 确认自选生成
const started = startConfirmedReading(
	// 日推服务
	deps.dailyReading,
	// 当前用户
	deps.userId,
	// 提案参数
	payload.body,
	// 草稿 Store
	deps.readingDrafts,
);
// 启动失败时明确报错，避免前端拿到 started 却没有任何生成
if (!started) {
	// 返回不可用错误
	return elFail('unavailable', '无法启动自选生成');
}
// 通知前端刷新日推数据
deps.onMutation?.('daily_reading');
// 返回已开始
return elOk({ status: 'started' }, { message: '已开始自选生成。' });
```

### 3.8 `agent.service.ts`：生命周期注册与持久回执

#### 改动原因

`AgentService` 持有 `englishTableMemory`（会话消息写入）与 `englishSessionRepo`（校验会话归属），由它注册回调最合适；用 `OnModuleInit` 注册、`OnModuleDestroy` 卸载，避免热更或测试环境残留旧闭包。

#### 改动后

```ts
// 实现 Nest 生命周期接口：启动时注册、销毁时卸载回调
export class AgentService implements OnModuleInit, OnModuleDestroy {
	// 模块初始化：把「日推完成」回调挂到日推服务
	onModuleInit() {
		// 日推 complete → 英语会话注记；解耦依赖，避免日推模块 import Agent
		this.englishDailyReadingService.setAgentReadingCompleteHandler(
			// 用箭头函数固定 this，回调由日推服务异步触发
			(input) => this.onAgentReadingComplete(input),
		);
	}

	// 模块销毁：卸载回调，避免热更后重复写入
	onModuleDestroy() {
		// 传 null 清空引用
		this.englishDailyReadingService.setAgentReadingCompleteHandler(null);
	}

	/** M2：自选生成完成后的持久回执（人不在 Agent 页也能回看） */
	private async onAgentReadingComplete(input: {
		// 用户 id
		userId: number;
		// 绑定的 Agent 会话
		sessionId: string;
		// 完成的篇目 id
		readingId: string;
	}) {
		// 先校验会话确实属于该用户，防止越权写消息
		const session = await this.englishSessionRepo.findOne({
			// id + userId 双条件
			where: { id: input.sessionId, userId: input.userId },
		});
		// 会话不存在（已删除/不属于用户）时静默返回
		if (!session) return;
		// 往会话追加一条助手注记，刷新历史即可看到
		await this.englishTableMemory.insertAssistantNote(
			// 目标会话
			input.sessionId,
			// 注记文案：markdown 内链，历史消息里可直接点开篇目
			`自选生成已完成，可以[打开阅读](${href})。`,
		);
	}
```

**追加修正（2026-12-11）**：注记文案从纯文本改为 markdown 内链，会话消息渲染后可直接点击；页内即时跳转仍由前端任务卡的「打开阅读」负责。

```ts
	// 先校验会话确实属于该用户，防止越权写消息
	const session = await this.englishSessionRepo.findOne({
		// id + userId 双条件
		where: { id: input.sessionId, userId: input.userId },
	});
	// 会话不存在（已删除/不属于用户）时静默返回
	if (!session) return;
	// 拼篇目详情内链：readingId 即 runId，与任务卡跳转保持同一路由
	const href = `/english-learning/daily-reading/${input.readingId}`;
	// 往会话追加一条助手注记，刷新历史即可看到
	await this.englishTableMemory.insertAssistantNote(
		// 目标会话
		input.sessionId,
		// 注记文案：带篇目链接，历史消息里可直接点开
		`自选生成已完成，可以[打开阅读](${href})。`,
	);
```

### 3.9 `agent.service.ts`：`commitProposal` 回传 runId

#### 改动前

```ts
// 只提示已开始
const content = payload.kind === 'pack_generate' ? '已开始生成。' : '已开始自选生成。';
// 直接开跑，不拿 runId
startConfirmedReading(this.englishDailyReadingService, userId, payload.body, this.readingManualDraftStore);
// 组装 stats，不含 runId
```

#### 改动后

```ts
// 先给用户一句即时反馈
const content =
	payload.kind === 'pack_generate' ? '已开始生成。' : '已开始自选生成。';
// 声明 runId，只有自选阅读分支才会赋值
let runId: string | undefined;
// 词包生成走原路径
if (payload.kind === 'pack_generate') {
	// 启动词包生成
	startConfirmedPack(
		// 英语学习服务
		this.englishLearningService,
		// 当前用户
		userId,
		// 提案参数
		payload.body,
	);
} else {
	// 自选阅读：绑定会话并拿到真实 runId
	const started = startConfirmedReading(
		// 日推服务
		this.englishDailyReadingService,
		// 当前用户
		userId,
		// 提案参数
		payload.body,
		// 草稿 Store
		this.readingManualDraftStore,
		// 把当前 Agent 会话传给日推，完成时据此写回执
		{ agentSessionId: dto.sessionId },
	);
	// 启动失败：不写「已开始」的假消息
	if (!started) {
		// 返回失败，前端不挂任务卡
		return {
			// 成功标记
			ok: false as const,
			// 错误码
			code: 'failed' as const,
			// 错误文案
			message: '无法启动自选生成',
		};
	}
	// 记录 runId，随响应回给前端
	runId = started;
}
// 写「已开始自选生成」助手消息，拿到 messageId
const messageId = await this.englishTableMemory.insertAssistantNote(
	// 目标会话
	dto.sessionId,
	// 文案
	content,
);
// ……组装提交结果
return {
	// ……原有字段
	// runId 只在自选阅读时存在；用展开避免 undefined 字段
	...(runId ? { runId } : {}),
};
```

### 3.10 `english-learning.controller.ts`：状态接口与 `waiting` 终态

#### 改动原因

前端轮询需要一个轻量接口：不返回正文、不触发模型，只回答「跑到哪一步」。同时 `reading.waiting` 是新的「等待对账」帧，SSE 连接需要在收到它时正常关闭，否则会一直空转。

#### 改动后

```ts
/** Agent 监视对账：running|pending|ready|idle（勿用 get，pending 会 404） */
@Get('daily-readings/manual/run')
async getManualRunStatus(
	// 当前登录用户
	@Req() req: AuthedRequest,
	// 前端持有的 runId
	@Query('runId') runId?: string,
) {
	// 未登录直接 401
	if (req.user?.userId == null) {
		// 抛未授权
		throw new UnauthorizedException('未授权');
	}
	// 交给 service 对账
	const data = await this.dailyReadingService.manualRunStatus(
		// 用户 id
		req.user.userId,
		// runId 原样透传，service 内部做类型校验
		runId,
	);
	// 包一层统一响应结构
	return { success: true, data };
}
```

```ts
// SSE 终态集合：收到这些帧就关闭连接
if (
	// 完成
	type === 'reading.complete' ||
	// 失败
	type === 'reading.error' ||
	// 停止
	type === 'reading.stopped' ||
	// 进程无生产者但可续订
	type === 'reading.paused' ||
	// 热更/多实例下继续等待，客户端改为轮询对账
	type === 'reading.waiting'
) {
	// 标记连接已结束
	closed = true;
	// 清掉保活定时器
	if (timer) clearInterval(timer);
}
```

## 四、功能实现逻辑

### 4.1 状态对账表

| 内存生产者 | 库内行 | 返回 | 前端行为 |
| --- | --- | --- | --- |
| 存在且 runId 匹配 | 任意 | `running` + `phase` | 卡片显示阶段，继续轮询 |
| 不存在 | `pending` | `pending` | 卡片显示进行中，继续轮询 |
| 不存在 | `ready` | `ready` | 卡片 done，Toast，拉会话补齐注记 |
| 不存在 | `failed` | `failed` | 卡片 error，警告 Toast，停止轮询 |
| 不存在 | 无行 / 其它状态 | `idle` | 累计 idle，超过 36 次判监视失败 |

### 4.2 完成回执的两种途径

```mermaid
flowchart TD
    A(["生成完成"]) --> B["publish reading.complete"]
    A --> C{"run.agentSessionId 存在？"}
    C -- "否（设置页发起）" --> D["仅在线订阅者收到终态"]
    C -- "是（Agent 确认发起）" --> E["AgentService.onAgentReadingComplete"]
    E --> F{"会话属于该用户？"}
    F -- "否" --> G["静默丢弃"]
    F -- "是" --> H["insertAssistantNote 持久注记"]
    B --> I["前端任务卡下次轮询拿到 ready"]
    H --> I

    LG["<b>图例</b><br/>━━━<br/>• 圆角 = 起止<br/>• 菱形 = 判断<br/>• 两条路径最终都能让用户看到结果"]
```

### 4.3 为什么前端不挂生成 SSE

- `attachManual` 依赖内存 `ManualRun.log` 重放；Tauri/热更或前后端不同实例时容易空转。
- 任务卡只需要「阶段 + 是否完成」，2.5 秒轮询成本远低于维持一条 SSE。
- 完成注记由后端写入会话，前端只需在 `ready` 后拉一次会话详情，补齐其它端产生的消息。

## 五、注意事项 / 风险点

1. **`startConfirmedReading` 返回的是「当前内存里该用户的最新 runId」**：正常路径只有本次 run；若并发极端情况下已有别的 run，会返回旧 id。`generate_manual` 的 `already_running` 防重已覆盖绝大部分场景。
2. **回调是异步的且不阻塞终态**：注记失败只写 warn 日志，用户仍能通过任务卡看到完成；下次会话 hydrate 也不会有这条注记，需要重试机制时再补。
3. **`pauseManual` 不再回传 `bodyEn`**：兜底 `paused` 的 `text` 恒为空串。若历史前端依赖这段正文做「半成品展示」，需要改为读详情页或本地已渲染内容。
4. **`pending` 会一直 pending**：多实例下生产者不在本进程时，前端轮询会持续 `pending` 直到超时判失败；这是「不误报暂停」的取舍，后续若上 Redis 共享 `ManualRun` 可解决。
5. **`reading.waiting` 会关闭 SSE**：客户端必须自己改走轮询/attach，否则会停在等待态。当前由前端任务卡承担。
6. **会话归属校验在写入前**：`onAgentReadingComplete` 查不到会话（例如用户在生成期间删了会话）时静默丢弃，不会产生孤儿消息。
7. **`failed` 是终态**：对账接口只回 `failed`，不附带失败原因，也不会自动重试；用户需回每日阅读列表重新发起。前端收到后立即停轮询并转失败卡片。
