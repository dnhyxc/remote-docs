# 单词详解列表 SQL 重构

> 相关文档：
> - [单词详解列表.md](./单词详解列表.md)：重构前的 Redis Zset 方案（本篇取代其存储层）
> - [英语收集生词.md](./英语收集生词.md)：收集生词接入 `scope=collect`
> - [单词详解缓存与抽屉.md](./单词详解缓存与抽屉.md)：详解缓存结构（`schema_version` 沿用）

## 一、功能概述

单词详解列表此前用 **Redis Zset + Hash** 缓存每个用户的列表页：按词库 / 今日阅读分别建 Zset（按更新时间排序）+ Hash（存释义），用 epoch 控制失效。这个方案有几个问题：

1. **内存扫描**：无 Redis 时回退到「把整库词条扫进内存合并排序」，词库大时很慢。
2. **复杂度**：Zset + Hash + epoch + ready 标记 + 同进程合并冷启动，链路长、状态多。
3. **不支持收集**：新增收集生词后，需要第三个 scope，Redis 方案要再复制一套 key。

本轮重构为 **SQL 物化列表表**：新增 `english_vocab_detail_list` 表，每行是一个「(用户, 范围, 词形) 的最终胜出详解」。读列表直接 `SELECT ... ORDER BY updated_at DESC, lemma DESC LIMIT n`，不再扫内存、不再依赖 Redis。写入侧在「生成 / 重新生成 / 手动导入 / 收集 / 取消」时同步这张表。

## 二、实现方案

### 2.1 重构前后对比

```mermaid
graph LR
    subgraph Before["重构前：Redis Zset 方案"]
        direction TB
        B1["<b>读列表</b><br/>━━━<br/>• 有 Redis：读 Zset 分页<br/>• 无 Redis：全量扫内存合并排序"]
        B2["<b>写入</b><br/>━━━<br/>• 写 Zset（按时间排序）<br/>• 写 Hash（存释义）<br/>• bumpListEpoch 失效"]
        B3["<b>状态</b><br/>━━━<br/>• epoch / ready 标记<br/>• 同进程合并冷启动 Map<br/>• touchListKeys 续期"]
    end

    subgraph After["重构后：SQL 物化列表表"]
        direction TB
        A1["<b>读列表</b><br/>━━━<br/>• SELECT ... ORDER BY updated_at DESC<br/>• 游标分页，不扫内存"]
        A2["<b>写入</b><br/>━━━<br/>• syncUserLemma / syncGlobalLemma<br/>• syncScopeWord（收集/生词）<br/>• INSERT ... ON DUPLICATE KEY UPDATE"]
        A3["<b>状态</b><br/>━━━<br/>• 无额外状态<br/>• user_id=0 是全站生成结果<br/>• 有个人副本时读 user_id=本人"]
    end

    Before -. "重构" .-> After
```

### 2.2 表结构与数据流

```mermaid
graph TD
    subgraph Sources["详解来源（三选一胜出）"]
        REGEN["<b>english_vocab_detail_regen</b><br/>━━━<br/>• 用户重新生成<br/>• 优先级最高（pri=1）"]
        MANUAL["<b>english_vocab_detail_manual</b><br/>━━━<br/>• 用户手动导入<br/>• 优先级次之（pri=2）"]
        CACHE["<b>english_vocab_detail_cache</b><br/>━━━<br/>• 全站生成缓存<br/>• 优先级最低（pri=3）"]
    end

    subgraph List["物化列表表"]
        TABLE["<b>english_vocab_detail_list</b><br/>━━━<br/>• PK: (user_id, scope, lemma)<br/>• source: regen/manual/generated<br/>• gloss_zh: 胜出释义<br/>• scope: lib:xxx / dailyReading / collect"]
    end

    subgraph Scopes["三种范围"]
        LIB["<b>lib:{libraryId}</b><br/>━━━<br/>• 词库列表<br/>• 无个人副本时读 user_id=0"]
        DAILY["<b>dailyReading</b><br/>━━━<br/>• 今日阅读生词<br/>• 永远只读本人"]
        COLLECT["<b>collect</b><br/>━━━<br/>• 收集生词<br/>• 永远只读本人"]
    end

    REGEN -->|"胜出逻辑：UNION ALL + ORDER BY pri"| TABLE
    MANUAL --> TABLE
    CACHE --> TABLE
    TABLE --> LIB
    TABLE --> DAILY
    TABLE --> COLLECT
```

### 2.3 读列表流程

```mermaid
flowchart TD
    A(["pageDetailList(db, userId, scope, cursor)"]) --> B["listOwner：确定读哪个 user_id"]
    B --> C{"scope 是 dailyReading / collect?"}
    C -- 是 --> D["owner = userId（只读本人）"]
    C -- 否 --> E{"有个人副本?"}
    E -- 有 --> D
    E -- 无 --> F["owner = 0（读全站生成结果）"]
    D --> G["构建 WHERE：user_id + scope + 游标条件"]
    F --> G
    G --> H["并行：SELECT 一页 + COUNT 总数"]
    H --> I["ORDER BY updated_at DESC, lemma DESC<br/>LIMIT PAGE_SIZE + 1"]
    I --> J{"多取了 1 条?"}
    J -- 是 --> K["有下一页，生成 nextCursor"]
    J -- 否 --> L["没有下一页，nextCursor = null"]
    K --> M(["返回 {items, total, nextCursor}"])
    L --> M
```

## 三、改动点明细

### 1. `apps/backend/src/services/english-learning/entity/english-vocab-detail-list.entity.ts`（新增）

#### 改动原因

定义物化列表表：每行是一个「(用户, 范围, 词形) 的最终胜出详解」，读列表直接查这张表。

#### 改动后（逐行注释）

```ts
// 从 TypeORM 导入列、实体、索引、主键装饰器
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * 单词详解列表的最终胜出行。
 * 读列表只按 (user_id, scope, updated_at, lemma) 取一页，不再把整库词条扫进内存。
 * user_id=0 是词库的全站生成结果；某个用户在该库有重新生成或手动导入时，才有一份完整个人副本。
 */
// 实体映射到 english_vocab_detail_list 表
@Entity('english_vocab_detail_list')
// 复合索引：按 (用户, 范围, 更新时间, 词形) 分页查询
@Index('IDX_evdl_page', ['userId', 'scope', 'updatedAt', 'lemma'])
export class EnglishVocabDetailList {
	// 主键之一：用户 id。0 表示全站生成结果，其它为个人副本
	@PrimaryColumn({ name: 'user_id', type: 'int' })
	userId!: number;

	/** lib:{libraryId}、dailyReading、collect */
	// 主键之一：范围标识。lib:xxx 是词库，dailyReading 是今日阅读，collect 是收集
	@PrimaryColumn({ type: 'varchar', length: 48 })
	scope!: string;

	// 主键之一：归一化词形（word_key）
	@PrimaryColumn({ type: 'varchar', length: 120 })
	lemma!: string;

	// 胜出来源：regen=重新生成，manual=手动导入，generated=全站缓存
	@Column({ type: 'varchar', length: 16 })
	source!: 'regen' | 'manual' | 'generated';

	// 胜出释义：取 detail.senses[0].glossZh，截断到 1000 字符
	@Column({ name: 'gloss_zh', type: 'varchar', length: 1000, default: '' })
	glossZh!: string;

	// 胜出行的更新时间，作为列表排序依据
	@Column({ name: 'updated_at', type: 'datetime', precision: 6 })
	updatedAt!: Date;
}
```

### 2. `apps/backend/src/services/english-learning/vocab-detail-list.cursor.ts`（新增）

#### 改动原因

详解列表的游标解析。支持毫秒游标（旧接口 `toISOString` 截断）和微秒游标（新接口 6 位小数），毫秒游标需要「桶右边界」避免同一毫秒内的重复。

#### 改动后（逐行注释）

```ts
/** 详解列表游标分隔符。和导入列表一样是「时间|词形」。 */
export const DETAIL_LIST_CURSOR_SEP = '|';

// 游标解析结果
export type DetailListCursor = {
	/** MySQL 可直接比较的 UTC 时间，小数固定 6 位 */
	at: string;
	/** 毫秒游标的桶右边界；微秒游标没有桶 */
	end: string | null;
	lemma: string;
	/** 小数超过 3 位时按这一行精确比较。3 位是旧接口 toISOString 截出来的 */
	exact: boolean;
};

/**
 * 旧游标只有毫秒。同一毫秒里若还有别的词，词形更小且实际更晚的行可能再出现一次。
 * ponytail: 新接口回传 6 位小数，原样带回 nextCursor 就没有这个问题。客户端若仍自己截成毫秒，上限是同一毫秒内的重复，而不是漏页。
 */
export function parseDetailListCursor(cursor: string): DetailListCursor {
	// 找分隔符位置，没有或开头就是分隔符则抛错
	const sep = cursor.indexOf(DETAIL_LIST_CURSOR_SEP);
	if (sep <= 0) throw new Error('cursor');
	// 词形部分：分隔符之后
	const lemma = cursor.slice(sep + 1);
	if (!lemma) throw new Error('cursor');
	// 时间部分：分隔符之前，用正则解析 ISO 格式
	const matched = cursor
		.slice(0, sep)
		.trim()
		.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?Z?$/);
	if (!matched) throw new Error('cursor');
	// 小数部分：可能有 0-6 位
	const frac = matched[3] ?? '';
	// 补齐到 6 位小数，格式化为 MySQL 可比较的字符串
	const at = `${matched[1]} ${matched[2]}.${(frac + '000000').slice(0, 6)}`;
	// 小数位数为 0 或超过 3 位 → 精确比较（微秒游标或无小数）
	// 小数 1-3 位 → 毫秒游标，需要桶右边界
	const exact = frac.length === 0 || frac.length > 3;
	if (exact) return { at, end: null, lemma, exact: true };
	// 毫秒游标：计算桶右边界（+1ms），用于覆盖同一毫秒内的所有行
	return { at, end: addMillis(at), lemma, exact: false };
}

// 把 MySQL 的 datetime 字符串转为 ISO 格式（空格 → T，末尾加 Z）
export function detailListIso(sqlAt: string): string {
	const [date, time] = sqlAt.split(' ');
	return `${date}T${time}Z`;
}

// 毫秒游标的桶右边界：at + 1ms
function addMillis(at: string): string {
	const matched = at.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})\.(\d{6})$/);
	if (!matched) throw new Error('cursor');
	// 截断到毫秒，加 1ms，再格式化回 6 位小数
	const base = Date.parse(
		`${matched[1]}T${matched[2]}.${matched[3].slice(0, 3)}Z`,
	);
	if (Number.isNaN(base)) throw new Error('cursor');
	const iso = new Date(base + 1).toISOString();
	const next = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})\.(\d{3})Z$/);
	if (!next) throw new Error('cursor');
	return `${next[1]} ${next[2]}.${next[3]}000`;
}

/** 毫秒游标、微秒游标、进位、坏游标。任一失败就抛。 */
// 自检函数：验证游标解析的正确性
export function assertDetailListCursor(): void {
	// 毫秒游标：480ms → at=480000, end=481000, exact=false
	const ms = parseDetailListCursor('2026-11-13T17:12:21.480Z|sulfur');
	if (
		ms.exact ||
		ms.at !== '2026-11-13 17:12:21.480000' ||
		ms.end !== '2026-11-13 17:12:21.481000' ||
		ms.lemma !== 'sulfur'
	) {
		throw new Error(`ms cursor ${JSON.stringify(ms)}`);
	}
	// 微秒游标：480809us → at=480809, end=null, exact=true
	const us = parseDetailListCursor('2026-11-13T17:12:21.480809Z|sulfur');
	if (
		!us.exact ||
		us.at !== '2026-11-13 17:12:21.480809' ||
		us.end !== null ||
		us.lemma !== 'sulfur'
	) {
		throw new Error(`us cursor ${JSON.stringify(us)}`);
	}
	// 进位：999ms + 1ms = 下一秒 000000
	const roll = parseDetailListCursor('2026-11-13T17:12:21.999Z|a');
	if (roll.end !== '2026-11-13 17:12:22.000000') {
		throw new Error(`roll ${roll.end}`);
	}
	// 坏游标：必须抛错
	let threw = false;
	try {
		parseDetailListCursor('nope');
	} catch {
		threw = true;
	}
	if (!threw) throw new Error('bad cursor accepted');
}
```

### 3. `apps/backend/src/services/english-learning/vocab-detail-list.ts`（新增，核心模块）

#### 改动原因

详解列表的核心查询与同步逻辑。全部用原生 SQL，不依赖 TypeORM Repository，直接操作 `english_vocab_detail_list` 表。

#### 改动后（核心逻辑逐行注释）

```ts
// 缓存版本号：schema_version 变化时旧缓存失效
import { VOCAB_DETAIL_CACHE_VERSION } from './vocab-detail.parse';
// 列表页大小与来源类型
import { LIST_PAGE_SIZE, type VocabOpenSource } from './vocab-detail-run';
// 游标解析与格式化
import {
	DETAIL_LIST_CURSOR_SEP,
	detailListIso,
	parseDetailListCursor,
} from './vocab-detail-list.cursor';

// 今日阅读 scope 标识
export const DETAIL_LIST_DAILY = 'dailyReading';
// 收集 scope 标识
export const DETAIL_LIST_COLLECT = 'collect';

// 表名常量
const LIST_TABLE = 'english_vocab_detail_list';
// 缓存版本号
const VERSION = VOCAB_DETAIL_CACHE_VERSION;

// 数据库查询接口：只依赖 query 方法，方便传入 TypeORM 的 EntityManager 或 QueryRunner
type Sql = {
	query: (sql: string, params?: unknown[]) => Promise<unknown>;
};

// 胜出行结构：来源 + 释义 + 时间
type Winner = { source: VocabOpenSource; gloss: string; at: string };

// 列表页返回结构
export type DetailListPage = {
	items: Array<{
		lemma: string;
		glossZh: string;
		updatedAt: string;
		source: VocabOpenSource;
	}>;
	nextCursor: string | null;
	total: number;
};

// 从 detail JSON 里取第一个 sense 的中文释义，截断到 1000 字符
const glossOf = (alias: string) =>
	`IFNULL(LEFT(JSON_UNQUOTE(JSON_EXTRACT(${alias}.detail, '$.senses[0].glossZh')), 1000), '')`;

// 胜出逻辑：regen 优先 > manual 次之 > generated 兜底
const WIN_SOURCE = `CASE WHEN r.lemma IS NOT NULL THEN 'regen' WHEN m.lemma IS NOT NULL THEN 'manual' ELSE 'generated' END`;
const WIN_GLOSS = `CASE WHEN r.lemma IS NOT NULL THEN ${glossOf('r')} WHEN m.lemma IS NOT NULL THEN ${glossOf('m')} ELSE ${glossOf('c')} END`;
const WIN_AT = `CASE WHEN r.lemma IS NOT NULL THEN r.updated_at WHEN m.lemma IS NOT NULL THEN m.updated_at ELSE c.updated_at END`;

// 词库 scope 格式化：lib:{libraryId}
export function libraryDetailScope(libraryId: string): string {
	return `lib:${libraryId}`;
}

// 建表 DDL
export const DETAIL_LIST_DDL = `CREATE TABLE IF NOT EXISTS \`english_vocab_detail_list\` (
  \`user_id\` int NOT NULL,
  \`scope\` varchar(48) NOT NULL,
  \`lemma\` varchar(120) NOT NULL,
  \`source\` varchar(16) NOT NULL,
  \`gloss_zh\` varchar(1000) NOT NULL DEFAULT '',
  \`updated_at\` datetime(6) NOT NULL,
  PRIMARY KEY (\`user_id\`, \`scope\`, \`lemma\`),
  KEY \`IDX_evdl_page\` (\`user_id\`, \`scope\`, \`updated_at\`, \`lemma\`)
) ENGINE=InnoDB`;

// 全量回填：迁移时执行，把现有数据写入列表表
export function detailListBackfill(): Array<{ sql: string; params: unknown[] }> {
	return [
		// 全站生成结果（user_id=0）
		globalInsert(null),
		// 个人副本（有重新生成或手动导入的用户）
		personalInsert(null, null),
		// 今日阅读生词
		tagInsert('english_daily_reading_words', DETAIL_LIST_DAILY),
		// 收集生词
		tagInsert('english_collect_words', DETAIL_LIST_COLLECT),
	];
}

// 执行回填
export async function backfillDetailList(db: Sql): Promise<void> {
	for (const step of detailListBackfill()) {
		await db.query(step.sql, step.params);
	}
}

/** 一页 50。词库没有个人副本时读 user_id=0。生词和收集永远只读本人。 */
export async function pageDetailList(
	db: Sql,
	userId: number,
	scope: string,
	cursor?: string,
): Promise<DetailListPage> {
	// 解析游标
	const parsed = cursor ? parseDetailListCursor(cursor) : null;
	// 确定读哪个 user_id：词库可能读全站（0）或个人副本
	const owner = await listOwner(db, userId, scope);
	// 基础 WHERE 条件
	const where = ['user_id = ?', 'scope = ?'];
	const params: unknown[] = [owner, scope];
	// 游标条件：精确游标（微秒）直接比较
	if (parsed?.exact) {
		where.push('(updated_at < ? OR (updated_at = ? AND lemma < ?))');
		params.push(parsed.at, parsed.at, parsed.lemma);
	} else if (parsed?.end) {
		// 毫秒游标：用桶右边界覆盖同一毫秒内的所有行
		where.push(
			'(updated_at < ? OR (updated_at >= ? AND updated_at < ? AND lemma < ?))',
		);
		params.push(parsed.at, parsed.at, parsed.end, parsed.lemma);
	}
	// 并行查询：一页数据 + 总数
	const [rawRows, counted] = await Promise.all([
		db.query(
			`SELECT lemma, gloss_zh AS glossZh, source, DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s.%f') AS at
       FROM ${LIST_TABLE}
       WHERE ${where.join(' AND ')}
       ORDER BY updated_at DESC, lemma DESC
       LIMIT ${LIST_PAGE_SIZE + 1}`,
			params,
		),
		db.query(
			`SELECT COUNT(*) AS total FROM ${LIST_TABLE} WHERE user_id = ? AND scope = ?`,
			[owner, scope],
		),
	]);
	const rows = asRows(rawRows);
	// 多取 1 条判断是否还有下一页
	const hasMore = rows.length > LIST_PAGE_SIZE;
	const page = hasMore ? rows.slice(0, LIST_PAGE_SIZE) : rows;
	const last = page.at(-1);
	const lastAt = last ? text(last.at) : '';
	return {
		items: page.map((row) => ({
			lemma: text(row.lemma),
			glossZh: text(row.glossZh),
			updatedAt: detailListIso(text(row.at)),
			source: asSource(row.source),
		})),
		// 有下一页时生成游标
		nextCursor:
			hasMore && last && lastAt
				? `${detailListIso(lastAt)}${DETAIL_LIST_CURSOR_SEP}${text(last.lemma)}`
				: null,
		total: Number(asRows(counted)[0]?.total) || 0,
	};
}

/** 这个用户的重新生成或手动导入变了。词库、生词、收集里的这一词一起改。 */
export async function syncUserLemma(
	db: Sql,
	userId: number,
	lemma: string,
): Promise<void> {
	if (!lemma) return;
	// 查这一词的胜出行（regen > manual > generated）
	const winner = await winnerOf(db, userId, lemma);
	// 查这一词在哪些词库里
	const libraries = asRows(
		await db.query(
			`SELECT DISTINCT library_id AS libraryId
       FROM english_vocabulary_library_item
       WHERE lemma = ? AND lemma <> ''`,
			[lemma],
		),
	);
	// 逐个词库同步
	for (const row of libraries) {
		const libraryId = text(row.libraryId || row.library_id);
		if (!libraryId) continue;
		const scope = libraryDetailScope(libraryId);
		// 没有个人副本：只在有非 generated 胜出时才创建
		if (!(await hasPersonal(db, userId, scope))) {
			if (winner && winner.source !== 'generated') {
				await run(db, personalInsert(libraryId, userId));
			}
			continue;
		}
		// 有个人副本但没有任何覆盖（regen/manual 都删了）→ 删掉个人副本
		if (!(await hasOverride(db, userId, libraryId))) {
			await db.query(`DELETE FROM ${LIST_TABLE} WHERE user_id = ? AND scope = ?`, [
				userId,
				scope,
			]);
			continue;
		}
		// 有胜出 → upsert；无胜出 → 删除这一行
		if (winner) await upsertRow(db, userId, scope, lemma, winner);
		else await deleteRow(db, userId, scope, lemma);
	}
	// 同步今日阅读和收集的标签行
	await syncTagIfPresent(db, userId, DETAIL_LIST_DAILY, 'english_daily_reading_words', lemma, winner);
	await syncTagIfPresent(db, userId, DETAIL_LIST_COLLECT, 'english_collect_words', lemma, winner);
}

/** 全站缓存这一词变了。只改 source=generated 的行，再补上还没有这一行的范围。 */
export async function syncGlobalLemma(db: Sql, lemma: string): Promise<void> {
	if (!lemma) return;
	const generated = await generatedOf(db, lemma);
	// 全站缓存删了 → 删掉所有 generated 行
	if (!generated) {
		await db.query(`DELETE FROM ${LIST_TABLE} WHERE lemma = ? AND source = 'generated'`, [lemma]);
		return;
	}
	// 更新已有 generated 行
	await db.query(
		`UPDATE ${LIST_TABLE} SET gloss_zh = ?, updated_at = ? WHERE lemma = ? AND source = 'generated'`,
		[generated.gloss, generated.at, lemma],
	);
	// 补上还没有这一行的全站词库
	await run(db, globalInsertForLemma(lemma, generated));
	// 补上个人副本里的 generated 行（没有 regen/manual 覆盖的）
	await db.query(
		`INSERT IGNORE INTO ${LIST_TABLE} (user_id, scope, lemma, source, gloss_zh, updated_at)
     SELECT l.user_id, l.scope, ?, 'generated', ?, ?
     FROM ${LIST_TABLE} l
     JOIN english_vocabulary_library_item i ON l.scope = CONCAT('lib:', i.library_id) AND i.lemma = ?
     LEFT JOIN english_vocab_detail_regen r ON r.user_id = l.user_id AND r.lemma = ? AND r.schema_version = ?
     LEFT JOIN english_vocab_detail_manual m ON m.user_id = l.user_id AND m.lemma = ? AND m.schema_version = ?
     WHERE l.user_id <> 0 AND r.lemma IS NULL AND m.lemma IS NULL
     GROUP BY l.user_id, l.scope`,
		[lemma, generated.gloss, generated.at, lemma, lemma, VERSION, lemma, VERSION],
	);
	// 补上今日阅读和收集的 generated 行
	await insertGeneratedTag(db, 'english_daily_reading_words', DETAIL_LIST_DAILY, lemma, generated);
	await insertGeneratedTag(db, 'english_collect_words', DETAIL_LIST_COLLECT, lemma, generated);
}

/** 生词或收集里加上、去掉这个词。来源没变、行还在时不用叫。 */
export async function syncScopeWord(
	db: Sql,
	userId: number,
	scope: typeof DETAIL_LIST_DAILY | typeof DETAIL_LIST_COLLECT,
	lemma: string,
	present: boolean,
): Promise<void> {
	if (!lemma) return;
	// 去掉 → 直接删行
	if (!present) {
		await deleteRow(db, userId, scope, lemma);
		return;
	}
	// 加上 → 查胜出行并 upsert
	const winner = await winnerOf(db, userId, lemma);
	if (!winner) {
		await deleteRow(db, userId, scope, lemma);
		return;
	}
	await upsertRow(db, userId, scope, lemma, winner);
}

// 重建词库列表：全站 + 个人副本
export async function rebuildLibraryList(db: Sql, libraryId: string): Promise<void> {
	await run(db, globalInsert(libraryId));
	await run(db, personalInsert(libraryId, null));
}

// 删掉词库的所有列表行
export async function dropLibraryDetailList(db: Sql, libraryId: string): Promise<void> {
	await db.query(`DELETE FROM ${LIST_TABLE} WHERE scope = ?`, [libraryDetailScope(libraryId)]);
}

/** 旧版本缓存被清掉之后，生成来源的列表行一并去掉。 */
export async function dropGeneratedWithoutCache(db: Sql): Promise<void> {
	await db.query(
		`DELETE l FROM ${LIST_TABLE} l
     LEFT JOIN english_vocab_detail_cache c ON c.lemma = l.lemma AND c.schema_version = ?
     WHERE l.source = 'generated' AND c.lemma IS NULL`,
		[VERSION],
	);
}

// 确定读哪个 user_id
async function listOwner(db: Sql, userId: number, scope: string): Promise<number> {
	// 生词和收集永远只读本人
	if (scope === DETAIL_LIST_DAILY || scope === DETAIL_LIST_COLLECT) return userId;
	// 词库：有个人副本读本人，没有读全站
	return (await hasPersonal(db, userId, scope)) ? userId : 0;
}

// 是否有个人副本
async function hasPersonal(db: Sql, userId: number, scope: string): Promise<boolean> {
	const rows = asRows(
		await db.query(`SELECT 1 AS ok FROM ${LIST_TABLE} WHERE user_id = ? AND scope = ? LIMIT 1`, [userId, scope]),
	);
	return rows.length > 0;
}

// 是否有任何覆盖（regen 或 manual）
async function hasOverride(db: Sql, userId: number, libraryId: string): Promise<boolean> {
	const rows = asRows(
		await db.query(
			`SELECT 1 AS ok FROM (
         SELECT m.lemma FROM english_vocab_detail_manual m
         JOIN english_vocabulary_library_item i ON i.lemma = m.lemma AND i.library_id = ?
         WHERE m.user_id = ? AND m.schema_version = ?
         UNION ALL
         SELECT r.lemma FROM english_vocab_detail_regen r
         JOIN english_vocabulary_library_item i ON i.lemma = r.lemma AND i.library_id = ?
         WHERE r.user_id = ? AND r.schema_version = ?
       ) o LIMIT 1`,
			[libraryId, userId, VERSION, libraryId, userId, VERSION],
		),
	);
	return rows.length > 0;
}

// 查胜出行：regen(pri=1) > manual(pri=2) > generated(pri=3)
async function winnerOf(db: Sql, userId: number, lemma: string): Promise<Winner | null> {
	const rows = asRows(
		await db.query(
			`SELECT source, gloss, ts FROM (
         SELECT 'regen' AS source, ${glossOf('r')} AS gloss, DATE_FORMAT(r.updated_at, '%Y-%m-%d %H:%i:%s.%f') AS ts, 1 AS pri
         FROM english_vocab_detail_regen r WHERE r.user_id = ? AND r.lemma = ? AND r.schema_version = ?
         UNION ALL
         SELECT 'manual', ${glossOf('m')}, DATE_FORMAT(m.updated_at, '%Y-%m-%d %H:%i:%s.%f'), 2
         FROM english_vocab_detail_manual m WHERE m.user_id = ? AND m.lemma = ? AND m.schema_version = ?
         UNION ALL
         SELECT 'generated', ${glossOf('c')}, DATE_FORMAT(c.updated_at, '%Y-%m-%d %H:%i:%s.%f'), 3
         FROM english_vocab_detail_cache c WHERE c.lemma = ? AND c.schema_version = ?
       ) w ORDER BY pri LIMIT 1`,
			[userId, lemma, VERSION, userId, lemma, VERSION, lemma, VERSION],
		),
	);
	const row = rows[0];
	if (!row) return null;
	const at = text(row.ts);
	if (!at) return null;
	return { source: asSource(row.source), gloss: text(row.gloss), at };
}

// 查全站缓存行
async function generatedOf(db: Sql, lemma: string): Promise<Winner | null> {
	const rows = asRows(
		await db.query(
			`SELECT ${glossOf('c')} AS gloss, DATE_FORMAT(c.updated_at, '%Y-%m-%d %H:%i:%s.%f') AS ts
       FROM english_vocab_detail_cache c WHERE c.lemma = ? AND c.schema_version = ? LIMIT 1`,
			[lemma, VERSION],
		),
	);
	const row = rows[0];
	const at = text(row?.ts);
	if (!row || !at) return null;
	return { source: 'generated', gloss: text(row.gloss), at };
}

// 同步标签行（今日阅读 / 收集）：词在标签表里且有胜出则 upsert，否则删除
async function syncTagIfPresent(
	db: Sql, userId: number, scope: string,
	table: 'english_daily_reading_words' | 'english_collect_words',
	lemma: string, winner: Winner | null,
): Promise<void> {
	const rows = asRows(
		await db.query(`SELECT 1 AS ok FROM ${table} WHERE user_id = ? AND word_key = ? LIMIT 1`, [userId, lemma]),
	);
	if (!rows.length || !winner) {
		await deleteRow(db, userId, scope, lemma);
		return;
	}
	await upsertRow(db, userId, scope, lemma, winner);
}

// 补上标签表里的 generated 行（没有 regen/manual 覆盖的）
async function insertGeneratedTag(
	db: Sql, table: 'english_daily_reading_words' | 'english_collect_words',
	scope: string, lemma: string, generated: Winner,
): Promise<void> {
	await db.query(
		`INSERT IGNORE INTO ${LIST_TABLE} (user_id, scope, lemma, source, gloss_zh, updated_at)
     SELECT w.user_id, ?, ?, 'generated', ?, ?
     FROM ${table} w
     LEFT JOIN english_vocab_detail_regen r ON r.user_id = w.user_id AND r.lemma = w.word_key AND r.schema_version = ?
     LEFT JOIN english_vocab_detail_manual m ON m.user_id = w.user_id AND m.lemma = w.word_key AND m.schema_version = ?
     WHERE w.word_key = ? AND r.lemma IS NULL AND m.lemma IS NULL`,
		[scope, lemma, generated.gloss, generated.at, VERSION, VERSION, lemma],
	);
}

// upsert 一行：INSERT ... ON DUPLICATE KEY UPDATE
async function upsertRow(db: Sql, userId: number, scope: string, lemma: string, winner: Winner): Promise<void> {
	await db.query(
		`INSERT INTO ${LIST_TABLE} (user_id, scope, lemma, source, gloss_zh, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE source = ?, gloss_zh = ?, updated_at = ?`,
		[userId, scope, lemma, winner.source, winner.gloss, winner.at, winner.source, winner.gloss, winner.at],
	);
}

// 删除一行
async function deleteRow(db: Sql, userId: number, scope: string, lemma: string): Promise<void> {
	await db.query(`DELETE FROM ${LIST_TABLE} WHERE user_id = ? AND scope = ? AND lemma = ?`, [userId, scope, lemma]);
}

// 全站生成结果插入（user_id=0）
function globalInsert(libraryId: string | null): { sql: string; params: unknown[] } {
	const params: unknown[] = [VERSION];
	if (libraryId) params.push(libraryId);
	return {
		sql: `INSERT IGNORE INTO ${LIST_TABLE} (user_id, scope, lemma, source, gloss_zh, updated_at)
      SELECT 0, CONCAT('lib:', i.library_id), c.lemma, 'generated', ANY_VALUE(${glossOf('c')}), ANY_VALUE(c.updated_at)
      FROM english_vocab_detail_cache c
      JOIN english_vocabulary_library_item i ON i.lemma = c.lemma AND i.lemma <> ''
      WHERE c.schema_version = ?${libraryId ? ' AND i.library_id = ?' : ''}
      GROUP BY i.library_id, c.lemma`,
		params,
	};
}

// 单词的全站生成结果插入
function globalInsertForLemma(lemma: string, generated: Winner): { sql: string; params: unknown[] } {
	return {
		sql: `INSERT IGNORE INTO ${LIST_TABLE} (user_id, scope, lemma, source, gloss_zh, updated_at)
      SELECT 0, CONCAT('lib:', i.library_id), ?, 'generated', ?, ?
      FROM english_vocabulary_library_item i WHERE i.lemma = ? AND i.lemma <> ''
      GROUP BY i.library_id`,
		params: [lemma, generated.gloss, generated.at, lemma],
	};
}

// 个人副本插入：有 regen 或 manual 的用户，把整库词条写入个人副本
function personalInsert(libraryId: string | null, userId: number | null): { sql: string; params: unknown[] } {
	const lib = libraryId ? ' AND i.library_id = ?' : '';
	const params: unknown[] = [VERSION];
	if (libraryId) params.push(libraryId);
	if (userId != null) params.push(userId);
	params.push(VERSION);
	if (libraryId) params.push(libraryId);
	if (userId != null) params.push(userId);
	params.push(VERSION, VERSION, VERSION);
	const manualUser = userId != null ? ' AND m.user_id = ?' : '';
	const regenUser = userId != null ? ' AND r.user_id = ?' : '';
	return {
		sql: `INSERT IGNORE INTO ${LIST_TABLE} (user_id, scope, lemma, source, gloss_zh, updated_at)
      SELECT user_id, scope, lemma, ANY_VALUE(source), ANY_VALUE(gloss_zh), ANY_VALUE(updated_at)
      FROM (
        SELECT su.user_id AS user_id, CONCAT('lib:', su.library_id) AS scope, i.lemma AS lemma,
          ${WIN_SOURCE} AS source, ${WIN_GLOSS} AS gloss_zh, ${WIN_AT} AS updated_at
        FROM (
          SELECT m.user_id, i.library_id FROM english_vocab_detail_manual m
          JOIN english_vocabulary_library_item i ON i.lemma = m.lemma AND i.lemma <> ''
          WHERE m.schema_version = ?${lib}${manualUser}
          UNION
          SELECT r.user_id, i.library_id FROM english_vocab_detail_regen r
          JOIN english_vocabulary_library_item i ON i.lemma = r.lemma AND i.lemma <> ''
          WHERE r.schema_version = ?${lib}${regenUser}
        ) su
        JOIN english_vocabulary_library_item i ON i.library_id = su.library_id AND i.lemma <> ''
        LEFT JOIN english_vocab_detail_regen r ON r.user_id = su.user_id AND r.lemma = i.lemma AND r.schema_version = ?
        LEFT JOIN english_vocab_detail_manual m ON m.user_id = su.user_id AND m.lemma = i.lemma AND m.schema_version = ?
        LEFT JOIN english_vocab_detail_cache c ON c.lemma = i.lemma AND c.schema_version = ?
        WHERE r.lemma IS NOT NULL OR m.lemma IS NOT NULL OR c.lemma IS NOT NULL
      ) resolved
      GROUP BY user_id, scope, lemma`,
		params,
	};
}

// 标签插入：今日阅读 / 收集的列表行
function tagInsert(
	table: 'english_daily_reading_words' | 'english_collect_words',
	scope: string,
): { sql: string; params: unknown[] } {
	return {
		sql: `INSERT IGNORE INTO ${LIST_TABLE} (user_id, scope, lemma, source, gloss_zh, updated_at)
      SELECT user_id, ?, lemma, ANY_VALUE(source), ANY_VALUE(gloss_zh), ANY_VALUE(updated_at)
      FROM (
        SELECT w.user_id AS user_id, w.word_key AS lemma,
          ${WIN_SOURCE} AS source, ${WIN_GLOSS} AS gloss_zh, ${WIN_AT} AS updated_at
        FROM ${table} w
        LEFT JOIN english_vocab_detail_regen r ON r.user_id = w.user_id AND r.lemma = w.word_key AND r.schema_version = ?
        LEFT JOIN english_vocab_detail_manual m ON m.user_id = w.user_id AND m.lemma = w.word_key AND m.schema_version = ?
        LEFT JOIN english_vocab_detail_cache c ON c.lemma = w.word_key AND c.schema_version = ?
        WHERE w.word_key <> '' AND (r.lemma IS NOT NULL OR m.lemma IS NOT NULL OR c.lemma IS NOT NULL)
      ) resolved
      GROUP BY user_id, lemma`,
		params: [scope, VERSION, VERSION, VERSION],
	};
}

// 执行单条 SQL
async function run(db: Sql, step: { sql: string; params: unknown[] }): Promise<void> {
	await db.query(step.sql, step.params);
}

// 安全转为行数组
function asRows(value: unknown): Array<Record<string, unknown>> {
	return Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
}

// 安全转为字符串
function text(value: unknown): string {
	if (value == null) return '';
	return typeof value === 'string' ? value : String(value);
}

// 安全转为来源类型
function asSource(value: unknown): VocabOpenSource {
	if (value === 'regen' || value === 'manual' || value === 'generated') return value;
	return 'generated';
}
```

### 4. 迁移 `1797264000000-english_vocab_detail_list.ts`

```ts
// 建表 + 回填迁移
import { MigrationInterface, QueryRunner } from 'typeorm';
import { backfillDetailList, DETAIL_LIST_DDL } from '../services/english-learning/vocab-detail-list';

export class EnglishVocabDetailList1797264000000 implements MigrationInterface {
	name = 'EnglishVocabDetailList1797264000000';

	// up：建表 + 全量回填现有数据
	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(DETAIL_LIST_DDL);
		await backfillDetailList(queryRunner);
	}

	// down：删表
	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query('DROP TABLE `english_vocab_detail_list`');
	}
}
```

### 5. `vocab-detail.service.ts` 精简（核心对比）

#### 改动前（Redis Zset 方案，已删除）

```ts
// 改动前：读列表走 Redis Zset，无 Redis 时全量扫内存
async listForLibrary(userId, libraryId, cursor) {
	const parsed = readListCursor(cursor);
	const client = await this.lockClient();
	if (!client) {
		// 无 Redis：全量扫内存合并排序
		return pageMergedDetails(await this.buildLibraryDetailRows(userId, libraryId), parsed);
	}
	const epoch = String((await client.get(LIST_EPOCH_KEY)) ?? '0');
	const ready = await client.get(listReadyKey(userId, libraryId));
	if (ready === epoch) {
		// epoch 匹配：读 Zset 分页
		return await this.pageListZset(client, listZsetKey(userId, libraryId), listHashKey(userId, libraryId), parsed);
	}
	// epoch 不匹配：重建列表
	const rows = await this.buildListOnce(userId, libraryId);
	await this.writeListZset(client, userId, libraryId, rows, epoch);
	return this.pageListZset(client, ...);
}
```

#### 改动后（SQL 表方案）

```ts
// 改动后：直接查 SQL 表，一行搞定
async listForLibrary(userId, libraryId, cursor) {
	await this.assertLibraryReadable(userId, libraryId);
	// 调 detailPage 统一入口，词库 scope 为 lib:{libraryId}
	return this.detailPage(userId, libraryDetailScope(libraryId), cursor);
}

// 今日阅读：scope = dailyReading
async listForDailyReading(userId, cursor) {
	return this.detailPage(userId, DETAIL_LIST_DAILY, cursor);
}

// 收集：scope = collect（新增）
async listForCollect(userId, cursor) {
	return this.detailPage(userId, DETAIL_LIST_COLLECT, cursor);
}

// 统一入口：调 vocab-detail-list 的 pageDetailList
private detailPage(userId, scope, cursor) {
	return pageDetailList(this.repo.manager, userId, scope, cursor);
}
```

#### 改动说明

- **删除**：Redis Zset/Hash 读写、epoch 失效、ready 标记、同进程合并冷启动 Map、`buildLibraryDetailRows` / `buildDailyReadingDetailRows` 全量扫内存、`pageMergedDetails` 内存分页、`touchListKeys` 续期、`patchLemmaForViewers`、`dropDailyReadingList`。
- **替换为**：`pageDetailList` 直接查 SQL 表；`syncUserLemma` / `syncGlobalLemma` / `syncScopeWord` 在写入时同步表。
- **新增**：`listForCollect` 支持收集生词的详解列表。

### 6. `english-daily-reading-word.service.ts` 集成

```ts
// 改动点：upsert 新建词时同步详解列表，removeSource 来源清空时同步，remove 删除时同步
// 新增注入
import { VocabDetailService } from './vocab-detail.service';
constructor(
	// ... 已有注入
	private readonly vocabDetail: VocabDetailService,
) {}

// upsert 里：新建行时同步
if (created) {
	await this.vocabDetail.syncScopeMembership(userId, 'dailyReading', key, true);
}

// removeSource 里：来源清空时同步
if (!next.length) {
	await this.words.remove(row);
	await this.vocabDetail.syncScopeMembership(userId, 'dailyReading', key, false);
}

// remove 里：删除时同步
async remove(userId, id) {
	const row = await this.words.findOne({ where: { id, userId } });
	if (!row) throw new NotFoundException('生词不存在');
	const key = row.wordKey;
	await this.words.remove(row);
	await this.vocabDetail.syncScopeMembership(userId, 'dailyReading', key, false);
	return { removed: true };
}
```

### 7. `english-learning.service.ts` 集成

```ts
// 改动点：创建词库后同步详解列表
// 在 createLibrary 事务成功后：
await this.vocabDetail.onLibraryCreated(result.id);
```

## 四、功能实现逻辑

### 4.1 胜出逻辑（三来源优先级）

```mermaid
flowchart TD
    A["需要某词的详解"] --> B["winnerOf(userId, lemma)"]
    B --> C{"regen 表有?"}
    C -- 有 --> D["胜出：regen（用户重新生成）"]
    C -- 无 --> E{"manual 表有?"}
    E -- 有 --> F["胜出：manual（用户手动导入）"]
    E -- 无 --> G{"cache 表有?"}
    G -- 有 --> H["胜出：generated（全站缓存）"]
    G -- 无 --> I["无详解"]
```

### 4.2 词库的个人副本策略

```mermaid
flowchart TD
    A["读词库列表"] --> B{"该用户在此库有 regen 或 manual?"}
    B -- 无 --> C["读 user_id=0（全站生成结果）"]
    B -- 有 --> D["读 user_id=本人（个人副本）"]
    D --> E["个人副本包含整库词条<br/>regen/manual 覆盖 generated"]
    F["regen/manual 全删了"] --> G["删掉个人副本<br/>回退到读全站"]
```

## 五、注意事项 / 风险点

- **回填依赖**：迁移时执行全量回填（`backfillDetailList`），把现有 cache/regen/manual 数据写入列表表。回填失败会导致列表为空，需重跑迁移。
- **个人副本膨胀**：每个有 regen/manual 的用户在每个相关词库都有一份完整个人副本（整库词条）。词库很大时个人副本也很大，但读列表只取一页，不受影响。
- **游标兼容性**：旧客户端可能把 `nextCursor` 截断成毫秒（`toISOString`）。毫秒游标用「桶右边界」覆盖同一毫秒内的行，上限是同一毫秒内的重复，不会漏页。
- **schema_version**：`VOCAB_DETAIL_CACHE_VERSION` 变化时，旧缓存被清掉，`dropGeneratedWithoutCache` 同步清理列表表里的 generated 行。
- **原生 SQL**：`vocab-detail-list.ts` 全部用原生 SQL，不走 TypeORM Repository。注意 SQL 注入防护（全部参数化查询）。
