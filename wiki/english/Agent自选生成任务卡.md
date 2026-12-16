# Agent 自选生成任务卡

> 相关文档：
> - 后端对账与回执：[Agent 自选生成完成回执](./Agent自选生成完成回执.md)
> - 同款兄弟卡片：[词书语句生成任务卡](./词书语句生成任务卡.md)（`pack_generate` 共用底部条，轮询 `stream/busy`，不插会话注记；两张卡可并存，渲染顺序「阅读卡 → 词书卡 → 确认条」）
> - 前置能力：[自选阅读多轮改稿草稿](./自选阅读多轮改稿草稿.md)（确认条）、[每日阅读流式生成](./每日阅读流式生成.md)（SSE 帧与 attach）
> - 页面结构：[英语 Agent 侧栏融合](./英语Agent侧栏融合.md)、[英语 Agent 悬浮按钮对齐](./英语Agent悬浮按钮对齐.md)
>
> **后继更新（2026-12-11）**：[Agent 生成结果持久化](./Agent生成结果持久化.md)——自选阅读完成后，除任务卡转「已完成」外，结果元信息还会写入本会话 `genResults` 账本并落库；任务卡终态约 10 秒后自动收起，点「打开阅读」或发新消息也会收起，但右下角 `GenResultsFab` 角入口保留入口、刷新可恢复。进行中关条只藏条、后台旧轮监视不中止，跑完仍入账。本篇任务卡行为视为改动前基线。
>
> **后继更新（2026-12-11）**：[生成确认去会话注记](./生成确认去会话注记.md)——确认自选生成后不再插「已开始自选生成」助手注记（**完成**注记「自选生成已完成」仍保留），确认接口不再返回 `messageId`/`content`；前端仅在写入类提案返回 `messageId` 时才追加回执气泡。

## 一、功能概述

在英语学习 Agent 里点「确认开始自选生成」后，此前除了配置页，用户没有任何「正在生成 / 已完成」的反馈；生成结束也不会回到会话里说一声。

本轮新增**任务状态卡**：

- 确认成功后立即在输入框上方出现卡片，显示「自选生成进行中 · 检索素材 / 撰写正文 / 补全释义」。
- 卡片每 2.5 秒轮询 `GET daily-readings/manual/run`，拿到 `ready` 后转为「自选生成已完成」，并提供「打开阅读」。
- 完成时弹一次 Toast、刷新日推数据、拉一次会话详情补齐后端写入的完成注记。
- 连续约 90 秒查不到任务时转为「进度连接失败，生成仍在后台」，可手动关闭；卡片只关显示，不停止后台生成。

同时把确认条与任务卡统一为 40px 高、链接式按钮（确认在前、取消在后），让输入区上方的操作条更紧凑。

## 二、实现方案

### 2.1 数据流

```mermaid
graph TD
    subgraph STORE["EnglishAgentStore（按会话隔离）"]
        JOB["<b>EnglishManualJob</b><br/>━━━<br/>• status/runId/readingId<br/>• phase/idleStreak"]
        WATCH["<b>beginWatchManualReading</b><br/>━━━<br/>• 2.5s setTimeout 轮询<br/>• 可被 abortManualWatch 停止"]
        FIN["<b>finishManualJobDone</b><br/>━━━<br/>• 卡片 done + Toast 去重<br/>• noteDomainMutation"]
        PULL["<b>pullManualCompleteNotes</b><br/>━━━<br/>• 拉会话详情<br/>• 按 chatId 合并新消息"]
    end

    subgraph UI["Agent 输入区"]
        CARD["<b>ManualJobCard</b><br/>━━━<br/>• 进行中显示 Spinner + 阶段<br/>• 完成显示「打开阅读」"]
        BAR["<b>确认条</b><br/>━━━<br/>• 40px 高<br/>• 确认 / 取消"]
    end

    SVC["<b>GET manual/run</b><br/>━━━<br/>• running|pending|ready|idle"]

    WATCH -- "runId" --> SVC
    SVC -- "ready" --> FIN
    SVC -- "running/pending" --> WATCH
    JOB -- "status/phase 快照" --> CARD
    FIN -- "done" --> JOB
    FIN -- "拉注记" --> PULL
    BAR -- "commitProposal 返回 runId" --> WATCH

    LG["<b>图例</b><br/>━━━<br/>• 实线 = 调用方向<br/>• 分组 = 所属层"]
```

### 2.2 轮询时序

```mermaid
sequenceDiagram
    participant U as 用户
    participant C as 确认条
    participant S as Store
    participant API as manual/run
    participant D as 会话详情

    U->>C: 点确认
    C->>S: commitProposal
    Note right of S: 响应 data.runId<br/>立即挂 manualJob
    S->>API: tick（立即一次）
    API-->>S: running(phase)
    Note right of S: 更新 phase，2.5s 后继续
    loop 直到 ready 或超时
        S->>API: tick
        API-->>S: running / pending / idle
    end
    API-->>S: ready
    S->>S: finishManualJobDone
    Note right of S: Toast 按 runId 去重<br/>noteDomainMutation
    S->>D: getAgentSessionDetail
    D-->>S: 消息列表
    Note right of S: 按 chatId 合并<br/>补齐「自选生成已完成」
```

## 三、改动点明细

### 3.1 `apps/frontend/src/service/api.ts`

#### 改动后

```ts
// 手动生成状态接口路径：只返回状态，不返回正文
export const ENGLISH_LEARNING_DAILY_READING_MANUAL_RUN =
	'/english-learning/daily-readings/manual/run';
```

### 3.2 `apps/frontend/src/service/index.ts`

#### 改动原因

轮询必须静默：失败不能让全局错误提示反复弹窗。

#### 改动后

```ts
// 确认条提交结果里新增 runId
export type CommitElProposalResult = {
	// ……原有字段
	// 自选阅读成功时返回，供 Agent 轮询监视
	runId?: string;
};
```

```ts
/** Agent 监视对账：running|pending|ready|idle */
// runId 可空：空表示让服务端按内存生产者判断
export const getEnglishDailyReadingManualRun = async (runId?: string) => {
	// GET 请求，四态联合类型
	return await http.get<
		// 内存生产者存在
		| { status: 'running'; runId: string; phase: string }
		// 库内还在写
		| { status: 'pending'; runId: string }
		// 已写完
		| { status: 'ready'; runId: string }
		// 没有任务
		| { status: 'idle' }
	>(ENGLISH_LEARNING_DAILY_READING_MANUAL_RUN, {
		// 有 runId 才带查询参数
		querys: runId ? { runId } : undefined,
		// 静默：轮询失败不弹全局错误
		silent: true,
	});
};
```

**追加修正（2026-12-11）**：返回联合类型补 `{ status: 'failed'; runId: string }`，与后端 `manualRunStatus` 的失败态对齐。

```ts
// GET 请求，五态联合类型
return await http.get<
	// 内存生产者存在
	| { status: 'running'; runId: string; phase: string }
	// 库内还在写
	| { status: 'pending'; runId: string }
	// 已写完
	| { status: 'ready'; runId: string }
	// 生成失败：前端要停轮询并转失败卡片
	| { status: 'failed'; runId: string }
	// 没有任务
	| { status: 'idle' }
>(ENGLISH_LEARNING_DAILY_READING_MANUAL_RUN, {
	// 有 runId 才带查询参数
	querys: runId ? { runId } : undefined,
	// 静默：轮询失败不弹全局错误
	silent: true,
});
```

### 3.3 `apps/frontend/src/utils/dailyReadingSse.ts`

#### 改动原因

`reading.waiting` 是后端新增的「等待对账」帧；同时 `complete` 现在带篇目 id 与 runId，需要在帧类型里显式声明，避免被当成未知帧丢掉。

#### 改动前

```ts
export type ReadingFrame = {
	type: string;
	text?: string;
	reset?: boolean;
	seq?: number;
	tokens?: number;
};

const TERMINAL = new Set([
	'reading.complete',
	'reading.error',
	'reading.stopped',
	'reading.paused',
]);
```

#### 改动后

```ts
export type ReadingFrame = {
	// 帧类型
	type: string;
	// 正文增量/快照
	text?: string;
	// 是否重置
	reset?: boolean;
	// 重放游标
	seq?: number;
	// token 用量
	tokens?: number;
	/** reading.complete 时的篇目 id */
	// 完成帧带的篇目 id
	id?: string;
	// 当前阶段
	phase?: string;
	// 运行句柄
	runId?: string;
};

const TERMINAL = new Set([
	// 完成
	'reading.complete',
	// 失败
	'reading.error',
	// 停止
	'reading.stopped',
	// 暂停（兜底）
	'reading.paused',
	// 等待对账：本进程没有生产者但行还在写
	'reading.waiting',
]);
```

```ts
// 把原始 SSE 帧转成强类型对象
function asFrame(raw: Record<string, unknown>): ReadingFrame {
	// ……原有字段
	return {
		// ……原有字段
		// 只有字符串才认作篇目 id
		id: typeof raw.id === 'string' ? raw.id : undefined,
		// 只有字符串才认作阶段
		phase: typeof raw.phase === 'string' ? raw.phase : undefined,
		// 只有字符串才认作 runId
		runId: typeof raw.runId === 'string' ? raw.runId : undefined,
	};
}
```

### 3.4 `apps/frontend/src/store/englishAgent.ts`：类型与常量

#### 改动后

```ts
// 引入状态接口
import { getEnglishDailyReadingManualRun } from '@/service';

/** 同 runId 完成 Toast 只弹一次（Agent 与设置页双开时） */
// 模块级集合：跨会话、跨组件共享
const toastedManualRuns = new Set<string>();
/** Agent 任务卡轮询间隔；完成靠 M2 注记 + ready 状态，不挂生成 SSE */
// 2.5 秒轮询一次，成本低且够及时
const MANUAL_WATCH_MS = 2500;
```

```ts
/** Agent 侧自选生成任务卡（轮询 manual/run，不灌正文、不挂生成 SSE） */
export type EnglishManualJob = {
	// 任务状态：进行中 / 完成 / 失败 / 已停止
	status: 'running' | 'done' | 'error' | 'stopped';
	// 本次运行句柄
	runId?: string | null;
	// 完成后的篇目 id（进行中为 null）
	readingId: string | null;
	// 当前阶段：starting/search/draft/gloss/done/watch_failed
	phase?: string | null;
	// 任务开始时间戳
	startedAt: number;
	/** 已同步过该 readingId 的完成注记 */
	// 预留：记录已拉过注记的篇目，避免重复合并
	notedReadingId?: string | null;
	/** 连续 idle 次数；仍在写时清零 */
	// 用于判断「任务彻底查不到」还是「生成尚未插行」
	idleStreak?: number;
};
```

```ts
/** 单会话运行态（消息、发送、流式句柄、已调用的 Skill / 工具、确认条） */
export type EnglishSessionRuntime = {
	// ……原有字段
	/** 本会话自选生成监视任务；切会话不串台 */
	// 任务卡数据，按会话隔离
	manualJob: EnglishManualJob | null;
	/** 停止本会话的自选进度轮询（不停止生产者） */
	// 停止函数；用户关闭卡片或重置会话时调用
	abortManualWatch: ((fromUser?: boolean) => void) | null;
};
```

```ts
// 新建会话时的空运行态
function blankSessionRuntime(): EnglishSessionRuntime {
	return {
		// ……原有字段
		// 初始没有任务卡
		manualJob: null,
		// 初始没有轮询
		abortManualWatch: null,
	};
}
```

```ts
/** 当前展示会话的自选生成任务卡 */
// getter：切会话自动跟着 activeSessionId 走
get manualJob(): EnglishManualJob | null {
	// 没有激活会话时没有任务
	const sid = this.activeSessionId;
	if (!sid) return null;
	// 从该会话运行态里取
	return this.stateBySession[sid]?.manualJob ?? null;
}
```

### 3.5 `englishAgent.ts`：关闭卡片

#### 改动后

```ts
/** 关掉任务卡（不停止后台生成） */
clearManualJob(): void {
	// 取当前会话
	const sid = this.activeSessionId;
	// 没有会话直接返回
	if (!sid) return;
	// 取该会话运行态
	const st = this.stateBySession[sid];
	// 运行态不存在直接返回
	if (!st) return;
	// 先停轮询，标记为用户主动关闭
	st.abortManualWatch?.(true);
	// 清空停止函数
	st.abortManualWatch = null;
	// 清空任务卡
	st.manualJob = null;
}
```

### 3.6 `englishAgent.ts`：轮询与完成收尾

#### 改动前

无任务卡状态；确认后只追加一条助手回执，没有任何进度跟踪。

#### 改动后

```ts
/**
 * 确认后慢轮询 manual/run：更新任务卡 phase；ready 时完成。
 * 不挂生成 SSE（Tauri/热更下 attach 易空转）；完成注记仍由后端 M2 写入。
 */
beginWatchManualReading(
	// 所属会话运行态
	st: EnglishSessionRuntime,
	// 本次运行句柄
	runId: string,
	// 会话 id，用于完成时拉消息
	sessionId: string,
): void {
	// 先停掉上一次轮询，避免同会话两条定时器
	st.abortManualWatch?.(true);
	// 清空旧停止函数
	st.abortManualWatch = null;
	// 定时器句柄
	let timer = 0;
	// 停止标志：闭包内共享，异步返回后据此丢弃结果
	let stopped = false;
	// 停止函数：置标志并清定时器
	const stop = () => {
		// 标记已停止
		stopped = true;
		// 清掉待执行的 tick
		window.clearTimeout(timer);
	};
	// 暴露给外部（关闭卡片 / 重置会话）
	st.abortManualWatch = () => stop();

	// 单次轮询
	const tick = async () => {
		// 已停止、卡片被清、或状态不再是 running 时结束
		if (stopped || !st.manualJob || st.manualJob.status !== 'running') return;
		// runId 已被替换（用户又确认了一次）时不处理旧结果
		if (st.manualJob.runId !== runId) return;
		// 默认按 idle 处理，请求异常也落到这里
		let next: 'running' | 'pending' | 'ready' | 'failed' | 'idle' = 'idle';
		// 进行中时带上阶段
		let phase: string | undefined;
		try {
			// 请求状态接口
			const res = await getEnglishDailyReadingManualRun(runId);
			// 成功且有数据时取状态
			if (res.success && res.data) {
				// 记录四态
				next = res.data.status;
				// running 才有 phase
				if (res.data.status === 'running') phase = res.data.phase;
			}
		} catch {
			// 网络失败按 idle 处理，交给 idleStreak 容错
			next = 'idle';
		}
		// 请求返回后再检查一次，避免组件已卸载/卡片已关闭还写状态
		if (stopped || !st.manualJob || st.manualJob.status !== 'running') return;
		// runId 变了说明是新任务，旧结果丢弃
		if (st.manualJob.runId !== runId) return;

		// 已完成：收尾
		if (next === 'ready') {
			// 卡片 done + Toast + 拉注记
			this.finishManualJobDone(st, runId, sessionId);
			// 结束轮询
			return;
		}
		// 已失败（追加修正 2026-12-11）：库内行是 failed，不能继续等
		if (next === 'failed') {
			// 停掉定时器
			stop();
			// 清空停止函数
			st.abortManualWatch = null;
			// 卡片转失败态；phase 记 reading.error 便于排查，卡片不展示阶段
			st.manualJob = {
				// 失败
				status: 'error',
				// 保留 runId
				runId,
				// 没有篇目
				readingId: null,
				// 失败标记
				phase: 'reading.error',
				// 保留开始时间
				startedAt: st.manualJob.startedAt,
				// idle 计数清空
				idleStreak: 0,
			};
			// 失败只提示一次
			Toast({
				// 警告样式
				type: 'warning',
				// 复用失败文案
				title: translateSync('englishLearning.manualJob.failed'),
			});
			// 结束轮询
			return;
		}
		// 还在跑或行还在写：更新阶段，继续轮询
		if (next === 'running' || next === 'pending') {
			// 保留原对象其余字段，只改阶段并清零 idle
			st.manualJob = {
				// 展开旧值
				...st.manualJob,
				// 没有新阶段时沿用旧阶段，再兜底 search
				phase: phase || st.manualJob.phase || 'search',
				// 有进展就清零连续 idle
				idleStreak: 0,
			};
			// 2.5 秒后再查
			timer = window.setTimeout(() => void tick(), MANUAL_WATCH_MS);
			// 结束本次 tick
			return;
		}
		// idle：累计次数
		const idleStreak = (st.manualJob.idleStreak ?? 0) + 1;
		// ~2.5s × 36 ≈ 90s 仍 idle 才认监视失败（生成可能尚未插行）
		if (idleStreak > 36) {
			// 停止轮询
			stop();
			// 清空停止函数
			st.abortManualWatch = null;
			// 卡片转失败态，phase 用 watch_failed 便于文案展示
			st.manualJob = {
				// 状态
				status: 'error',
				// 保留 runId 便于排查
				runId,
				// 没有篇目
				readingId: null,
				// 失败原因
				phase: 'watch_failed',
				// 保留开始时间
				startedAt: st.manualJob.startedAt,
				// 记录 idle 次数
				idleStreak,
			};
			// 提示「生成仍在后台」
			Toast({
				// 警告样式
				type: 'warning',
				// 文案
				title: translateSync('englishLearning.manualJob.phase.watch_failed'),
			});
			// 结束
			return;
		}
		// 未超时：保留卡片，阶段兜底 starting
		st.manualJob = {
			// 展开旧值
			...st.manualJob,
			// 没有阶段时显示准备中
			phase: st.manualJob.phase || 'starting',
			// 记录累计 idle
			idleStreak,
		};
		// 继续轮询
		timer = window.setTimeout(() => void tick(), MANUAL_WATCH_MS);
	};

	// 立即查一次，不必等第一个 2.5 秒
	void tick();
}
```

```ts
/** ready：更新卡、Toast、拉 M2 完成注记（按 messageId 去重） */
private finishManualJobDone(
	// 会话运行态
	st: EnglishSessionRuntime,
	// 本次 runId
	runId: string,
	// 会话 id
	sessionId: string,
): void {
	// 停掉轮询
	st.abortManualWatch?.();
	// 清空停止函数
	st.abortManualWatch = null;
	// 卡片转 done
	st.manualJob = {
		// 状态
		status: 'done',
		// runId
		runId,
		// 篇目 id 与 runId 同值（服务端以 runId 作为篇目 id 落库）
		readingId: runId,
		// 阶段
		phase: 'done',
		// 保留开始时间
		startedAt: st.manualJob?.startedAt ?? Date.now(),
		// 标记已同步该篇目的注记
		notedReadingId: runId,
	};
	// 同一 runId 只弹一次完成 Toast（Agent 与设置页同时开着时）
	if (!toastedManualRuns.has(runId)) {
		// 记录已弹
		toastedManualRuns.add(runId);
		// 成功提示
		Toast({
			// 成功样式
			type: 'success',
			// 文案
			title: translateSync('englishLearning.manualJob.done'),
		});
	}
	// 通知其它日推视图刷新列表
	this.noteDomainMutation('daily_reading');
	// 异步补齐后端写入的完成注记
	void this.pullManualCompleteNotes(st, sessionId);
}
```

```ts
/** 合并会话里尚未本地展示的助手句（含 M2 完成回执） */
private async pullManualCompleteNotes(
	// 会话运行态
	st: EnglishSessionRuntime,
	// 会话 id
	sessionId: string,
): Promise<void> {
	try {
		// 拉服务端消息（包含刚刚写入的完成注记）
		const res = await getAgentSessionDetail(sessionId);
		// 转成 UI 消息结构
		const remote = mapApiMessagesToUi(res.data?.messages ?? []);
		// 本地已有的消息 id 集合
		const known = new Set(st.messages.map((m) => m.chatId));
		// 只保留本地没有的
		const fresh = remote.filter((m) => !known.has(m.chatId));
		// 没有新消息就不写，避免无意义重渲
		if (!fresh.length) return;
		// 在 action 内合并
		runInAction(() => {
			// 追加到消息列尾部
			st.messages.push(...fresh);
		});
	} catch {
		/* 卡已 done；注记下次 hydrate 仍可见 */
	}
}
```

### 3.7 `englishAgent.ts`：`commitProposal` 挂任务卡

#### 改动后

```ts
// 追加助手回执并刷新业务数据
runInAction(() => {
	// 回执消息
	st.messages.push({
		// 服务端消息 id
		chatId: data.messageId,
		// 角色
		role: 'assistant',
		// 文案
		content,
		// 时间
		timestamp: new Date(),
	});
	// 通知日推数据已变更
	this.noteDomainMutation(data.domain);
	// 自选阅读：挂任务卡 + 慢轮询（开写已由服务端完成）
	if (data.kind === 'reading_generate' && data.runId) {
		// 先停掉同会话旧轮询
		st.abortManualWatch?.();
		// 初始化任务卡
		st.manualJob = {
			// 进行中
			status: 'running',
			// 运行句柄
			runId: data.runId,
			// 还没有篇目 id
			readingId: null,
			// 初始阶段
			phase: 'starting',
			// 开始时间
			startedAt: Date.now(),
			// idle 计数归零
			idleStreak: 0,
		};
		// 启动轮询
		this.beginWatchManualReading(st, data.runId, sid);
	}
});
```

### 3.8 `useEnglishAgentSignals.ts`

#### 改动原因

任务卡只关心 `status/phase/readingId` 等少数字段，直接订阅整个 store 会因流式正文变化频繁重渲；这里返回字段快照，交给 `useEnglishAgentFlag` 做浅比较。

#### 改动后

```ts
// 导入任务卡类型
import englishAgentStore, { type EnglishManualJob } from '@/store/englishAgent';

/** 订 status/phase/readingId，避免只改字段时 UI 不刷新 */
// 快照函数：每次返回新对象，字段不变时由上层比较跳过重渲
const readManualJob = (): EnglishManualJob | null => {
	// 取当前会话任务
	const j = englishAgentStore.manualJob;
	// 没有任务返回 null
	if (!j) return null;
	// 只挑展示需要的字段
	return {
		// 状态
		status: j.status,
		// runId
		runId: j.runId,
		// 篇目 id
		readingId: j.readingId,
		// 阶段
		phase: j.phase,
		// 开始时间
		startedAt: j.startedAt,
		// 已同步注记
		notedReadingId: j.notedReadingId,
		// idle 次数
		idleStreak: j.idleStreak,
	};
};

// 对外 hook
export function useEnglishAgentManualJob(): EnglishManualJob | null {
	// 复用统一的状态订阅封装
	return useEnglishAgentFlag(readManualJob);
}
```

### 3.9 `agent/index.tsx`：任务卡组件

#### 改动后

```tsx
// 新增 Spinner 图标，用于「进行中」
import { Button, Spinner, Toast } from '@ui/index';
// 引入任务卡类型
import englishAgentStore, { type EnglishManualJob } from '@/store/englishAgent';
// 引入任务卡订阅 hook
import { useEnglishAgentManualJob } from './useEnglishAgentSignals';

// 允许展示的阶段 key，避免后端新增阶段时页面出现英文原值
const MANUAL_PHASE_KEYS = new Set([
	// 准备中
	'starting',
	// 检索素材
	'search',
	// 撰写正文
	'draft',
	// 补全释义
	'gloss',
	// 已完成
	'done',
	// 监视失败
	'watch_failed',
]);

// 任务标题：按状态取文案
function manualJobTitle(job: EnglishManualJob, t: (key: string) => string): string {
	// 完成
	if (job.status === 'done') return t('englishLearning.manualJob.done');
	// 失败
	if (job.status === 'error') return t('englishLearning.manualJob.failed');
	// 已停止
	if (job.status === 'stopped') return t('englishLearning.manualJob.stopped');
	// 默认：进行中
	return t('englishLearning.manualJob.running');
}

// 阶段标签：未知阶段返回 null，不展示
function manualJobPhaseLabel(
	phase: string | null | undefined,
	t: (key: string) => string,
): string | null {
	// 空值或不在白名单里就不展示
	if (!phase || !MANUAL_PHASE_KEYS.has(phase)) return null;
	// 映射到 i18n 文案
	return t(`englishLearning.manualJob.phase.${phase}`);
}

/** 自选生成任务状态卡：进行中 / 完成可打开 / 失败停止可关 */
function ManualJobCard({
	// 任务数据
	job,
	// 打开阅读
	onOpen,
	// 关闭卡片
	onDismiss,
}: {
	// 任务数据
	job: EnglishManualJob;
	// 打开阅读：传篇目 id
	onOpen: (readingId: string) => void;
	// 关闭：只关显示
	onDismiss: () => void;
}) {
	// i18n
	const { t } = useI18n();
	// 阶段文案
	const phase = manualJobPhaseLabel(job.phase, t);
	// 渲染卡片
	return (
		<div
			// 40px 高，与确认条一致
			className={cn(
				'h-10 mx-auto flex w-full items-center justify-between gap-3 rounded-md',
				// 青色系浅底，和确认条同一视觉语言
				'border border-teal-500/20 bg-teal-500/5 px-3 pb-1 pt-0.5',
				// 与消息列同宽
				AGENT_MAX_WIDTH,
			)}
		>
			<div className="text-textcolor/80 flex min-w-0 items-center gap-2 text-sm">
				{/* 进行中才转圈 */}
				{job.status === 'running' ? (
					<Spinner className="size-4 shrink-0 text-textcolor/80" />
				) : null}
				<span className="min-w-0 truncate">
					{/* 标题 */}
					{manualJobTitle(job, t)}
					{/* 进行中才展示阶段 */}
					{phase && job.status === 'running' ? (
						<span className="text-textcolor/50"> · {phase}</span>
					) : null}
				</span>
			</div>
			<div className="flex shrink-0 items-center gap-4">
				{/* 完成且有篇目才能打开 */}
				{job.status === 'done' && job.readingId ? (
					<Button
						type="button"
						variant="link"
						size="sm"
						className="h-8 px-0! text-teal-500 hover:text-teal-500/90"
						onClick={() => onOpen(job.readingId!)}
					>
						{t('englishLearning.manualJob.open')}
					</Button>
				) : null}
				{/* 非进行中才允许关闭 */}
				{job.status !== 'running' ? (
					<Button
						type="button"
						variant="link"
						size="sm"
						className="h-8 px-0! text-teal-500 hover:text-teal-500/90"
						onClick={onDismiss}
					>
						{t('englishLearning.manualJob.dismiss')}
					</Button>
				) : null}
			</div>
		</div>
	);
}
```

```tsx
// 打开篇目详情
const openManualReading = useCallback(
	(readingId: string) => {
		// 跳到每日阅读详情页
		navigate(`/english-learning/daily-reading/${readingId}`);
	},
	// 依赖路由
	[navigate],
);

// 输入区上方：任务卡优先于确认条
return (
	<div className="flex w-full flex-col gap-2">
		{/* 任务卡 */}
		{manualJob ? (
			<ManualJobCard
				job={manualJob}
				onOpen={openManualReading}
				onDismiss={() => englishAgentStore.clearManualJob()}
			/>
		) : null}
		{/* 确认条 */}
		{pendingProposal ? (
			<div className={cn(/* …… */)}>
				{/* …… */}
			</div>
		) : null}
		{/* ……输入框 */}
	</div>
);
```

### 3.10 `agent/index.tsx`：确认条样式与按钮顺序

#### 改动原因

确认条和任务卡需要在输入框上方占同一视觉高度；同时「确认」是主操作，放在左侧更符合阅读顺序，且两者都用链接样式，避免两个实心按钮抢焦点。

#### 改动前

```tsx
<div
	className={cn(
		'mx-auto flex w-full items-center justify-between gap-3 rounded-md',
		'border border-teal-500/20 bg-teal-500/5 px-3 py-2',
		AGENT_MAX_WIDTH,
	)}
>
	<span className="text-textcolor/80 min-w-0 truncate text-sm">
		{pendingProposal.label}
	</span>
	<div className="flex shrink-0 items-center gap-2">
		{/* 取消（ghost，左） */}
		<Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => englishAgentStore.clearPendingProposal()}>
			取消
		</Button>
		{/* 确认（default，右） */}
		<Button type="button" variant="default" size="sm" className="h-8" onClick={() => void confirmPendingProposal()}>
			确认
		</Button>
	</div>
</div>
```

#### 改动后

```tsx
<div
	className={cn(
		// 固定 40px 高，和任务卡一致
		'h-10 mx-auto flex w-full items-center justify-between gap-3 rounded-md',
		// 收紧纵向内边距，让文字垂直居中
		'border border-teal-500/20 bg-teal-500/5 px-3 pb-1 pt-0.5',
		// 与消息列同宽
		AGENT_MAX_WIDTH,
	)}
>
	<span className="text-textcolor/80 min-w-0 truncate text-sm">
		{/* 提案文案 */}
		{pendingProposal.label}
	</span>
	<div className="flex shrink-0 items-center gap-4">
		{/* 确认（主操作，左） */}
		<Button
			variant="link"
			size="sm"
			className="h-8 px-0! text-teal-500 hover:text-teal-500/90"
			disabled={isSending || proposalCommitting}
			onClick={() => void confirmPendingProposal()}
		>
			确认
		</Button>
		{/* 取消（次操作，右） */}
		<Button
			variant="link"
			size="sm"
			className="h-8 px-0! text-teal-500 hover:text-teal-500/90"
			disabled={isSending || proposalCommitting}
			onClick={() => englishAgentStore.clearPendingProposal()}
		>
			取消
		</Button>
	</div>
</div>
```

### 3.11 国际化文案

#### 改动后

```ts
// zh-CN
'englishLearning.manualJob.running': '自选生成进行中',
'englishLearning.manualJob.done': '自选生成已完成',
'englishLearning.manualJob.failed': '自选生成失败',
'englishLearning.manualJob.stopped': '已停止生成',
'englishLearning.manualJob.open': '打开阅读',
'englishLearning.manualJob.dismiss': '关闭',
'englishLearning.manualJob.phase.starting': '准备中',
'englishLearning.manualJob.phase.search': '检索素材',
'englishLearning.manualJob.phase.draft': '撰写正文',
'englishLearning.manualJob.phase.gloss': '补全释义',
'englishLearning.manualJob.phase.done': '已完成',
'englishLearning.manualJob.phase.watch_failed': '进度连接失败，生成仍在后台',
```

```ts
// en-US
'englishLearning.manualJob.running': 'Custom reading in progress',
'englishLearning.manualJob.done': 'Custom reading is ready',
'englishLearning.manualJob.failed': 'Custom reading failed',
'englishLearning.manualJob.stopped': 'Generation stopped',
'englishLearning.manualJob.open': 'Open reading',
'englishLearning.manualJob.dismiss': 'Dismiss',
'englishLearning.manualJob.phase.starting': 'Starting',
'englishLearning.manualJob.phase.search': 'Searching',
'englishLearning.manualJob.phase.draft': 'Writing',
'englishLearning.manualJob.phase.gloss': 'Glossary',
'englishLearning.manualJob.phase.done': 'Done',
'englishLearning.manualJob.phase.watch_failed':
	'Progress feed failed; generation continues',
```

## 四、功能实现逻辑

### 4.1 idle 容错

```mermaid
flowchart TD
    A(["tick 请求状态"]) --> B{"响应状态"}
    B -- "running" --> C["更新 phase，idleStreak=0"]
    B -- "pending" --> C
    B -- "ready" --> D["finishManualJobDone"]
    B -- "failed" --> I["卡片 error + 失败 Toast<br/>停止轮询"]
    B -- "idle / 请求失败" --> E["idleStreak + 1"]
    E --> F{"idleStreak > 36？"}
    F -- "否" --> G["保留卡片，2.5s 后再查"]
    F -- "是" --> H["卡片 error(watch_failed) + 警告 Toast"]
    C --> G

    LG["<b>图例</b><br/>━━━<br/>• 菱形 = 判断<br/>• 矩形 = 状态更新<br/>• 36 次 ≈ 90 秒"]
```

选择 36 次而不是 3 次，是因为服务端可能在模型排队阶段还没插入 `pending` 行，过早判失败会误伤正常生成。

### 4.2 Toast 去重

`toastedManualRuns` 是模块级 `Set`，以 `runId` 为键。用户同时开着 Agent 侧栏和每日阅读设置页时，两条轮询都会拿到 `ready`，但只有先到的那条会弹 Toast；后来的仍会更新各自卡片。集合不清理，单次会话内 runId 唯一，内存占用可忽略。

### 4.3 关闭卡片不等于停止生成

`clearManualJob` 只调用 `abortManualWatch`（清定时器）并置空 `manualJob`，不调用任何停止接口。后台 `ManualRun` 继续跑，完成后仍会写入会话注记；用户重新进入会话能看到「自选生成已完成」。

## 五、注意事项 / 风险点

1. **`readingId` 取的是 `runId`**：服务端落库时篇目 id 与 runId 同值。若后续改为独立 id，需要后端在 `manualRunStatus` 的 `ready` 分支返回 `id`，前端同步。
2. **切会话时轮询不迁移**：`manualJob` 与 `abortManualWatch` 按会话存放，切到别的会话不会看到旧会话的任务卡；回到原会话仍在轮询（定时器属于 store 闭包，不随组件卸载停止）。仅在会话删除/重置时随运行态一起丢弃。
3. **页面刷新后任务卡丢失**：任务卡只存在内存 store，刷新后不会自动恢复；完成注记会出现在会话历史里，作为兜底。
4. **轮询失败静默**：`silent: true` 避免弱网下反复弹全局错误；连续失败会累计 idle，最终转 `watch_failed` 提示一次。
5. **确认条按钮改为 `variant="link"`**：禁用手感与实心按钮不同，`proposalCommitting` 期间仍会阻止连点；视觉上两个按钮同色，主次靠位置区分。
6. **`MANUAL_PHASE_KEYS` 是白名单**：后端新增阶段（如 `judge`）未加入时，卡片只显示标题不显示阶段，不会出现裸 key。失败态写入的 `phase: 'reading.error'` 同样不在白名单，卡片只显示「自选生成失败」。
7. **失败不自动重试**：收到 `failed` 后卡片停在失败态，点「关闭」即清空；需要重新生成时回到 Agent 或每日阅读列表重新发起。
