# 页面级扩展点挂载 Hook

> **文档角色**：本轮（2026-12-24）实现主文档。把散落在各业务页的「发布上下文 / 预加载分栏 / 绑定页面命令 / 画触发器与抽屉 / 离开时关槽」抽成通用 `useHostPointPage`，页面只负责放置 hook 返回的四套节点。
>
> **现行实现**：页面继续调用 `useExtensionPointPage`。开槽校验、上下文裁剪和命令活查找在 kit `hostPointSession.ts`。本仓 `extensions/session.ts` 只转发。详见 [扩展点机制下沉](../ideas/plugins/扩展点机制下沉.md)。
> **延伸阅读**：[阅读页挂载迁移.md](../ebook/阅读页挂载迁移.md)（阅读页调用方）、[英语页挂载迁移.md](../english/英语页挂载迁移.md)（英语学习各列表页调用方）、[知识库挂载迁移.md](../knowledge/知识库挂载迁移.md)（知识库调用方）、[生词页插件化.md](../english/生词页插件化.md)（同轮 `findAreaPluginByRoute` 与门面导出）、[分栏笔记让位.md](./分栏笔记让位.md)（hook 吸收的右栏共存逻辑）、[清单缓存去重.md](./清单缓存去重.md)（hook 吸收的 `ensurePlugin` 防环）、[声明式扩展点.md](./声明式扩展点.md)（目录、槽位会话与 `HostPoint` 基线）、`apps/frontend/src/federation/wiki/access.md`（现行扩展点契约）。

## 1. 背景与目标

此前每个带扩展点的页面都要自己拼一套样板：`usePointContext` 发布上下文、`HostPoint` 逐个摆放 `toolbar` / `part="trigger"` / 正文、在 `useEffect` 里 `publishPointContext` + `bindPointCommand` + `subscribePluginEnabled`、卸载时 `closePoint` 若干槽。阅读页还额外承担了「按槽预加载 panel 插件」「`useSyncExternalStore` 订阅 panel 会话」「`useLayoutEffect` 上升沿收起宿主右栏」「`hidden`+`inert` 只藏不卸载」等逻辑，共 187 行删改。

本轮把这些能力集中到一个 hook，并向目录补齐「哪些槽属于页面自挂」的判定，使：

- 页面只需一个 `useHostPointPage({ pointId, context, ... })` 与四个节点 `triggers` / `toolbar` / `panel` / `drawer`；
- 页面闭包命令通过 `commands` 交给 hook，键名变化才重新绑定；
- 分栏插件按目录 `kind: 'panel'` 预加载，已 `activated` 的跳过，断开请求环；
- 离开页面或上下文清空时，只关「页面自挂」的槽，布局代挂的抽屉不受影响；
- 词库列表抽屉从页面手写按钮（`trigger: 'custom'`）改为目录声明 `trigger: 'icons'`，由 `HostPoint` 统一画文字触发器。

## 2. 改动范围

- 新增 `apps/frontend/src/federation/host/useHostPointPage.tsx`
- 新增 `apps/frontend/src/federation/host/hostPointPage.ts`
- 新增 `apps/frontend/src/federation/host/useHostPointPage.smoke.ts`
- `apps/frontend/src/federation/index.ts`（门面导出）
- `apps/frontend/src/federation/points/catalog.ts`（词库列表角色 `trigger`）
- `apps/frontend/src/federation/host/HostPoint.tsx`（`labeled` 时把 `className` 下沉到按钮）
- `apps/frontend/src/federation/host/LayoutPluginPage.tsx`（卸载关带范围的词库抽屉）
- 契约文档：`apps/frontend/src/federation/README.md`、`host/README.md`、`wiki/access.md`、`wiki/guide.md`、`wiki/maintain.md`、`wiki/process.md`，以及 `packages/federation-kit/docs/host-guide/**`、`docs/plugin-guide/**`

## 3. 实现思路

1. **目录是唯一事实来源**：`getHostPoint(pointId)` 决定该点有哪些槽、`kind` 是什么、`layout.page` 是否为真。hook 不再硬编码 `'panel'` / `'drawer'` 槽名之外的内容。
2. **稳定依赖串**：`context` 与 `commands` 每次渲染都是新引用，用 `JSON.stringify(context)` 和排序后的命令键串作 effect 依赖，避免反复解绑重绑；最新值放 `useRef` 供回调读取。
3. **订阅前先跑一次**：`subscribePluginEnabled` 只登记不执行，清单与偏好常比 effect 更早就绪，因此 `preloadPanelPlugins` 必须在订阅前主动执行一次。
4. **防请求环**：`ensurePlugin` 会强制拉清单，清单写入又广播 `notifyPluginEnabled`；对 `status === 'activated'` 的插件直接跳过，把环断在调用侧。
5. **只关页面自挂槽**：`isPageSlot` 判定 `kind === 'panel'` 或「`kind === 'drawer'` 且 `layout.page` 为真」，布局代挂的 `item-drawer` / `import-drawer` 不在其中。
6. **共用一条清空路径**：PDF、无上下文、组件卸载都走 `publishPointContext(pointId, null)` + `closePageSlots(pointId)`，不再各处写 `closePoint(..., 'drawer')` / `closePoint(..., 'panel')`。
7. **右栏共存下沉**：`panelConcealed = panelOpen && nativeOccupied`，`hidden` + `inert` 只隐藏不卸载；上升沿触发 `onPanelReveal`，`onReveal` 可重显。
8. **不依赖 React 的关槽工具单独成文件**：`hostPointPage.ts` 只引目录与会话，便于 `.smoke.ts` 无 React 环境直接跑断言。
9. **触发器样式分流**：`labeled` 时 `className` 从外层 `contents` 容器移到具体 `Button`，让词库列表的青绿文字类生效，同时不破坏非 labeled 图标按钮的布局类。

## 4. 架构与生命周期

```mermaid
flowchart TB
  subgraph Cat["目录层 points/catalog.ts"]
    CD["<b>pointDefs / getHostPoint</b><br/>━━━<br/>• 槽名与 kind<br/>• layout.page 标记<br/>• trigger: icons 🆕"]
  end
  subgraph Kit["工具层 host/hostPointPage.ts 🆕"]
    IPS["<b>isPageSlot</b><br/>━━━<br/>• panel 恒为页面槽<br/>• drawer 且 layout.page"]
    CPS["<b>closePageSlots</b><br/>━━━<br/>• 按目录关页面槽<br/>• 会话已关是空操作"]
    CSD["<b>closeScopedVocabDrawers</b><br/>━━━<br/>• 只关带非空 scope 的两个抽屉"]
  end
  subgraph Hook["Hook 层 host/useHostPointPage.tsx 🆕"]
    PRE["<b>preloadPanelPlugins</b><br/>━━━<br/>• 只预加载 kind=panel<br/>• activated 跳过防环"]
    EFF["<b>useEffect 一生</b><br/>━━━<br/>• 发布/清空上下文<br/>• 绑 commands<br/>• 订阅启用变化"]
    SUB["<b>useSyncExternalStore</b><br/>━━━<br/>• panelOpen 快照"]
    LAY["<b>useLayoutEffect</b><br/>━━━<br/>• 关→开上升沿让位"]
    NODES["<b>四套节点</b><br/>━━━<br/>• triggers / toolbar<br/>• panel / drawer"]
  end
  subgraph Pages["调用方页面"]
    PG["<b>ebook.read / knowledge / english.*</b><br/>━━━<br/>• 传 pointId+context<br/>• 放置返回节点"]
  end
  Cat -- "提供槽定义与页面槽标记 🆕" --> IPS
  Cat -- "提供 panel 槽名" --> SUB
  Kit -- "closePageSlots 供清理调用" --> EFF
  Kit -- "isPageSlot 过滤出页面槽" --> NODES
  Cat -- "getHostPoint 决定预加载范围" --> PRE
  Hook -- "返回节点与会话状态" --> PG
  PG -- "commands / nativeOccupied / onPanelReveal" --> EFF
  EFF -- "订阅前先跑一次 🆕" --> PRE
  SUB -- "panelOpen 驱动上升沿" --> LAY
  LAY -- "调 onPanelReveal 收宿主栏" --> PG
```

```mermaid
sequenceDiagram
  participant P as 页面
  participant H as useHostPointPage
  participant C as 目录/会话
  participant M as pluginManager
  participant HP as HostPoint
  P->>H: useHostPointPage(pointId, context, commands)
  Note right of P: context 为空时走清空分支；commands 键排序成 commandKey
  H->>C: publishPointContext(pointId, 解析后的 context)
  Note right of C: contextKey 为空则发布 null 并 closePageSlots
  H->>M: preloadPanelPlugins 首跑
  Note right of M: 只取 kind=panel 且未 activated 的插件，避免清单写入与通知成环
  H->>C: subscribePluginEnabled(再次预加载)
  H->>C: bindPointCommand 逐条绑定
  Note right of C: 实现从 commandsRef.current 取，键名不变不重绑
  H->>C: useSyncExternalStore(subscribeSlot, readSlot)
  C-->>H: panelOpen
  H->>P: useLayoutEffect 上升沿调 onPanelReveal
  P->>HP: 放置 triggers / toolbar / panel / drawer
  HP->>C: 点击图标 openPoint / closePoint
  P->>H: 卸载或切到 PDF
  H->>C: 解绑命令 + publishPointContext(null) + closePageSlots
  Note right of C: 只关页面自挂槽，布局抽屉保持原状
```

## 5. 关键代码对比与注释

### 5.1 `hostPointPage.ts`（纯新增，完整文件）

**对比范围**：纯新增文件，按 `code-before-after.md` §4 只贴改动后；三个导出函数均为完整符号定义。

**改动后** · `apps/frontend/src/federation/host/hostPointPage.ts`（当前，约 L1–L33，纯新增）

```typescript
// 文件头注释：说明本文件只负责关槽，不依赖 React 与运行时，便于单独跑自检
/**
 * 页面自挂点的关槽。不依赖 React 和运行时，方便单独跑自检。
 */
// 导入扩展点目录查询与点 id 常量，作为「哪些槽要关」的唯一事实来源
import { getHostPoint, POINT } from '../points/catalog';
// 导入关槽与读槽会话函数，前者执行关闭，后者判断带范围的抽屉是否需要关
import { closePoint, readSlot } from '../points/session';

// 判定一个槽是否属于页面自挂：布局代挂的抽屉不在这里关
/** 页面自挂的分栏和抽屉。布局代挂的抽屉不在这里关。 */
// 导出判定函数，入参只需 kind 与 layout.page，避免强依赖完整槽类型
export function isPageSlot(slot: {
	// 槽种类，panel 恒为页面自挂
	kind: string;
	// 可选的布局配置，drawer 只有 layout.page 为真才算页面自挂
	layout?: { page?: boolean };
// 返回布尔值，供 filter 与自检断言使用
}): boolean {
	// 分栏只有页面能挂，一律算页面槽
	if (slot.kind === 'panel') return true;
	// 抽屉必须显式标记 layout.page 才由页面 hook 关，避免误关布局抽屉
	return slot.kind === 'drawer' && Boolean(slot.layout?.page);
// 闭合 isPageSlot
}

// 按目录关掉该点所有页面自挂槽
/** 按目录关页面自挂槽。会话本来就关着时 closePoint 是空操作。 */
// 导出关槽函数，入参为扩展点 id
export function closePageSlots(pointId: string): void {
	// 查目录拿槽定义，点不存在时直接返回
	const spec = getHostPoint(pointId);
	// 未登记的点没有可关的槽，避免后续空指针
	if (!spec) return;
	// 遍历该点全部槽，用统一判定过滤
	for (const slot of spec.slots) {
		// 只对页面自挂槽执行关槽；已关闭时 closePoint 内部是空操作
		if (isPageSlot(slot)) closePoint(pointId, slot.name);
	// 闭合遍历
	}
// 闭合 closePageSlots
}

// 布局整页卸载时只关带非空 scope 的词库列表 / 导入抽屉
/** 布局整页卸载时只关带非空 scope 的词库列表 / 导入抽屉。 */
// 导出专用关槽函数，无入参，固定处理词库点的两个槽
export function closeScopedVocabDrawers(): void {
	// 只遍历词库列表抽屉与导入抽屉，写成只读元组保证槽名精确
	for (const slot of ['drawer', 'import-drawer'] as const) {
		// 读会话载荷里的 scope，判断是否由生词页这类带范围的场景打开
		const scope = readSlot(POINT.vocabLibrary, slot).payload?.scope;
		// 只有非空字符串 scope 才关，避免误关词库页自己打开的列表抽屉
		if (typeof scope === 'string' && scope.trim()) {
			// 关掉对应槽，会话层负责通知订阅方
			closePoint(POINT.vocabLibrary, slot);
		// 闭合条件分支
		}
	// 闭合遍历
	}
// 闭合 closeScopedVocabDrawers
}
```

**变更摘要**：新增三个纯函数，`isPageSlot` 把「页面自挂槽」的判定收口到目录标记，替代各页面硬编码的两个槽名；`closeScopedVocabDrawers` 承接被删 `Words.tsx` 的卸载清理职责。

### 5.2 `useHostPointPage.tsx`（纯新增，完整文件）

**对比范围**：纯新增文件，贴完整 220 行；所有导出类型与 `useHostPointPage` 完整符号均可见。

**改动后** · `apps/frontend/src/federation/host/useHostPointPage.tsx`（当前，约 L1–L220，纯新增）

```typescript
// 文件头注释：点明 hook 负责页面自挂点的一生，HostPoint 仍只管单个槽怎么画
/**
 * 页面自挂点的一生：发布上下文、预加载分栏、绑命令、藏起分栏、离开时关槽。
 * HostPoint 仍只负责某一个槽怎么画。
 */
// 从 federation-kit 导入按点查已启用插件与启用变化订阅，供预加载使用
import {
	// 列出某扩展点上当前已启用且匹配的插件
	listHostSurfacePlugins,
	// 订阅插件启用偏好/清单变化，回调只登记不立即执行
	subscribePluginEnabled,
// 闭合 kit 导入
} from '@dnhyxc-ai/federation-kit';
// 从 React 导入类型与 Hook，覆盖样式、节点、回调、副作用与快照订阅
import {
	// 抽屉样式类型，透传给 HostPoint
	type CSSProperties,
	// 返回的四套节点与自定义标题的类型
	type ReactNode,
	// 缓存事件回调，保持依赖稳定
	useCallback,
	// 上下文发布、命令绑定与订阅的主副作用
	useEffect,
	// 分栏上升沿让位，需在绘制前执行
	useLayoutEffect,
	// 保存跨渲染的最新 refs 与上一帧会话状态
	useRef,
	// 订阅槽位会话外部存储
	useSyncExternalStore,
// 闭合 React 导入
} from 'react';
// 导入扩展点目录查询，决定槽名、kind 与 layout.page
import { getHostPoint } from '../points/catalog';
// 导入会话层：命令绑定、上下文发布、读槽、订阅槽
import {
	// 把页面闭包命令实现注册到点上，返回解绑函数
	bindPointCommand,
	// 发布/清空该点的上下文
	publishPointContext,
	// 读取槽位会话快照
	readSlot,
	// 订阅槽位会话变化
	subscribeSlot,
// 闭合会话导入
} from '../points/session';
// 导入插件管理器，预加载时判断 activated 并 ensurePlugin
import { pluginManager } from '../runtime';
// 导入挂载组件，hook 返回的节点全部由它渲染
import { HostPoint } from './HostPoint';
// 导入不依赖 React 的页面槽判定与关槽工具
import { closePageSlots, isPageSlot } from './hostPointPage';

// 只预加载 panel 种类；已激活再 ensurePlugin 会强制拉清单，和订阅通知形成回路
/** 只预加载 panel 种类。已激活再 ensurePlugin 会强制拉清单，和订阅通知形成回路。 */
// 定义预加载函数，入参为扩展点 id，无返回值
function preloadPanelPlugins(pointId: string): void {
	// 查目录拿槽定义，准备按 kind 过滤
	const spec = getHostPoint(pointId);
	// 点未登记时无需预加载
	if (!spec) return;
	// 遍历该点上已启用的插件
	for (const plugin of listHostSurfacePlugins(pointId)) {
		// 按插件声明的 host.slot 找到目录里对应的槽定义
		const slot = spec.slots.find((item) => item.name === plugin.host?.slot);
		// 只预加载分栏槽，其余槽在点击时按需加载
		if (slot?.kind !== 'panel') continue;
		// 已 activated 的插件跳过，避免 ensurePlugin 拉清单后广播形成请求环
		if (pluginManager.get(plugin.id)?.status === 'activated') continue;
		// 触发插件 activate，内部可按当前 bookId 预拉数据；不等待 Promise
		void pluginManager.ensurePlugin(plugin.id);
	// 闭合遍历
	}
// 闭合 preloadPanelPlugins
}

// hook 入参类型：页面必须给 pointId 与 context，其余按场景可选
export type HostPointPageInput = {
	// 扩展点 id，决定目录里的槽与命令白名单
	pointId: string;
	// 页面上下文，null 表示当前无有效数据（如 PDF、未选中文档）
	context: Record<string, unknown> | null;
	// 页面闭包命令实现；没有页面命令的点可以不传
	/** 页面闭包命令。没有页面命令的点可以不传 */
	commands?: Record<string, (arg: unknown) => unknown>;
	// 宿主自己也占右栏时为 true，用于把分栏只藏不卸载
	/** 只有存在分栏且宿主自己也占右栏时才需要 */
	nativeOccupied?: boolean;
	// 分栏露出时让页面收起宿主栏，没有分栏的页面可以不传
	/** 分栏露出时让页面收起宿主栏。没有分栏的页面可以不传 */
	onPanelReveal?: () => void;
	// 抽屉外观样式，透传给 HostPoint 的 drawer 部分
	drawerStyle?: CSSProperties;
	// 触发器是否显示文字，知识库与词库需要
	/** 知识库、词库触发器要显示文字 */
	labeled?: boolean;
	// 盖过插件标题的自定义节点，知识库继续显示「留言」
	/** 盖过插件标题。知识库继续显示「留言」 */
	triggerTitle?: ReactNode;
	// 触发器按钮的额外类名，词库列表继续用青绿文字
	/** 词库列表触发器继续用青绿文字 */
	triggerClassName?: string;
	// 盖过抽屉标题，词库列表抽屉要放统计
	/** 盖过插件标题。词库列表抽屉要放统计 */
	drawerTitle?: ReactNode;
// 闭合入参类型
};

// hook 返回类型：四套节点 + 分栏会话状态 + 重显回调
export type HostPointPage = {
	// 页面自挂槽的图标/文字触发器集合
	triggers: ReactNode;
	// 顶栏节点集合
	toolbar: ReactNode;
	// 分栏正文节点，会话未开或点无 panel 槽时为 null
	panel: ReactNode;
	// 页面抽屉节点集合
	drawer: ReactNode;
	// 分栏会话是否打开
	panelOpen: boolean;
	// 分栏是否被宿主右栏盖住
	panelConcealed: boolean;
	// 让分栏重新露出的回调
	revealPanel: () => void;
// 闭合返回类型
};

// 页面级扩展点挂载 hook：把上下文、命令、预加载、关槽与节点组装集中到一处
export function useHostPointPage({
	// 扩展点 id
	pointId,
	// 页面上下文对象或 null
	context,
	// 页面命令集合，默认空对象
	commands = {},
	// 宿主右栏占用标记，默认 false
	nativeOccupied = false,
	// 分栏露出时收宿主栏的回调
	onPanelReveal,
	// 抽屉样式
	drawerStyle,
	// 是否显示文字标签
	labeled,
	// 自定义触发器标题
	triggerTitle,
	// 自定义触发器类名
	triggerClassName,
	// 自定义抽屉标题
	drawerTitle,
// 闭合解构与入参类型标注
}: HostPointPageInput): HostPointPage {
	// 查目录，作为槽名与 kind 的唯一来源
	const spec = getHostPoint(pointId);
	// 找第一个分栏槽，没有分栏的点后续全部走空分支
	const panelSlot = spec?.slots.find((slot) => slot.kind === 'panel');
	// 保存分栏槽名，供订阅与读快照使用
	const panelSlotName = panelSlot?.name;
	// 对象和函数每次渲染都是新引用，用稳定串和最新 ref，避免反复解绑
	// 把上下文序列化成稳定字符串作为 effect 依赖，内容不变不重新绑定
	const contextKey = context ? JSON.stringify(context) : '';
	// 把命令键排序拼成稳定串，命令实现变化不触发重绑
	const commandKey = Object.keys(commands).sort().join('\0');
	// 用 ref 保存最新命令实现，绑定回调始终读它
	const commandsRef = useRef(commands);
	// 每次渲染同步最新命令实现到 ref
	commandsRef.current = commands;
	// 用 ref 保存最新重显回调，避免 effect 依赖函数引用
	const revealRef = useRef(onPanelReveal);
	// 每次渲染同步最新回调到 ref
	revealRef.current = onPanelReveal;

	// 主副作用：发布上下文、预加载、绑命令，卸载时统一清理
	useEffect(() => {
		// 没有上下文就走清空，PDF 与离开共用这一条
		if (!contextKey) {
			// 清空上下文，插件不再读到上一本书/上一篇文档的数据
			publishPointContext(pointId, null);
			// 按目录关掉页面自挂的分栏与抽屉
			closePageSlots(pointId);
			// 返回清理函数，卸载时再执行一次同样的清空
			return () => {
				// 卸载时清空上下文
				publishPointContext(pointId, null);
				// 卸载时关页面槽
				closePageSlots(pointId);
			};
		}
		// 上下文有效时反序列化并发布，插件 activate 里即可读到
		publishPointContext(
			// 目标扩展点 id
			pointId,
			// 从稳定串还原上下文对象，断言为 Record 供会话层使用
			JSON.parse(contextKey) as Record<string, unknown>,
		);
		// subscribePluginEnabled 只登记不执行，所以先跑一次预加载
		preloadPanelPlugins(pointId);
		// 清单或偏好稍晚就绪时，通知回调再跑一次预加载
		const stop = subscribePluginEnabled(() => preloadPanelPlugins(pointId));
		// 有命令键时逐个绑定，否则用空数组统一处理清理
		const offs = commandKey
			// 还原命令名列表
			? commandKey
					// 按分隔字符拆回命令名
					.split('\0')
					// 每个命令名注册一个读 ref 的实现
					.map((name) =>
						// 绑定到该点，返回解绑函数
						bindPointCommand(pointId, name, (arg) =>
							// 从最新 ref 取实现并调用，键名不变无需重绑
							commandsRef.current[name]?.(arg),
						),
					)
			// 无命令时不绑定
			: [];
		// 返回清理函数
		return () => {
			// 解除插件启用变化订阅
			stop();
			// 逐条解绑命令
			for (const off of offs) off();
			// 清空上下文
			publishPointContext(pointId, null);
			// 关掉页面自挂槽
			closePageSlots(pointId);
		};
	// 只依赖点 id 与两个稳定串，避免对象引用变化导致反复解绑
	}, [pointId, contextKey, commandKey]);

	// 订阅函数按 panel 槽名缓存，无分栏时返回空订阅
	const subscribePanel = useCallback(
		// 接受外部存储的 listener
		(listener: () => void) =>
			// 有分栏槽时订阅该槽会话
			panelSlotName
				// 有分栏槽时订阅该槽会话，把 listener 交给外部存储
				? subscribeSlot(pointId, panelSlotName, listener)
				// 无分栏槽时返回空解绑函数
				: () => {},
		// 依赖点 id 与分栏槽名
		[pointId, panelSlotName],
	);
	// 用外部存储订阅分栏会话开关
	const panelOpen = useSyncExternalStore(
		// 订阅函数
		subscribePanel,
		// 客户端读快照：无分栏槽时恒为 false
		() => (panelSlotName ? readSlot(pointId, panelSlotName).open : false),
		// 服务端快照恒为 false，避免 SSR 水合不一致
		() => false,
	);
	// 分栏打开且宿主右栏也占用时，分栏只隐藏不卸载
	const panelConcealed = panelOpen && nativeOccupied;
	// 保存上一帧分栏开关，用于识别关→开上升沿
	const panelWasOpenRef = useRef(false);

	// 在绘制前处理上升沿，避免先画出双栏再收起造成闪动
	useLayoutEffect(() => {
		// 读取上一帧开关
		const wasOpen = panelWasOpenRef.current;
		// 写入当前帧开关
		panelWasOpenRef.current = panelOpen;
		// 只在分栏从关到开时让位。已经被宿主栏盖住时 panelOpen 不变
		if (!panelOpen || wasOpen) return;
		// 调页面提供的收宿主栏回调
		revealRef.current?.();
	// 仅依赖分栏开关
	}, [panelOpen]);

	// 供 HostPoint 的 onReveal 使用：被盖住时点图标只把分栏露出来
	const revealPanel = useCallback(() => {
		// 调最新重显回调
		revealRef.current?.();
	// 无依赖，引用稳定
	}, []);

	// 过滤出页面自挂槽，用于画触发器与抽屉
	const pageSlots = spec?.slots.filter(isPageSlot) ?? [];
	// 组装触发器节点：每个页面槽画一个 part="trigger" 的 HostPoint
	const triggers = (
		// 用 Fragment 包住多个平级触发器，不额外产生布局盒子
		<>
			// 遍历页面自挂槽
			{pageSlots.map((slot) => (
				// 单个槽的触发器组件
				<HostPoint
					// 以槽名作 key，保证列表稳定
					key={slot.name}
					// 扩展点 id
					pointId={pointId}
					// 槽名
					slot={slot.name}
					// 只画触发器，不画正文
					part="trigger"
					// 是否显示文字标签
					labeled={labeled}
					// 自定义触发器标题
					title={triggerTitle}
					// 自定义触发器类名
					className={triggerClassName}
					// 分栏槽才传被盖住标记
					concealed={slot.kind === 'panel' ? panelConcealed : undefined}
					// 分栏槽才传重显回调
					onReveal={slot.kind === 'panel' ? revealPanel : undefined}
				// 自闭合组件标签结束，该组件不包裹额外子节点
				/>
			))}
		// 闭合 Fragment
		</>
	);
	// 组装顶栏节点：toolbar 槽不参与会话，直接画
	const toolbar = (
		// 用 Fragment 包住多个平级顶栏节点
		<>
			// 从目录槽里筛出 toolbar 种类
			{spec?.slots
				// 只保留顶栏槽
				.filter((slot) => slot.kind === 'toolbar')
				// 逐个渲染
				.map((slot) => (
					// 顶栏只需要 pointId 与 slot
					<HostPoint key={slot.name} pointId={pointId} slot={slot.name} />
				))}
		// 闭合 Fragment
		</>
	);
	// 只有会话打开才挂正文；关掉才卸载，藏起时继续挂着
	// 分栏节点：会话打开时才渲染，且按 concealed 决定隐藏方式
	const panel =
		// 有分栏槽且会话打开
		panelSlot && panelOpen ? (
			// 外层容器承载隐藏/展示与 flex 布局
			<div
				// 被盖住时用原生 hidden 属性移出可访问树
				hidden={panelConcealed}
				// 被盖住时用 inert 禁止交互与聚焦
				inert={panelConcealed}
				// 被盖住时只留 hidden 类，否则铺满右栏并允许纵向 flex
				className={
					// 根据是否被盖住二选一
					panelConcealed
						// 隐藏态不参与布局
						? 'hidden'
						// 显示态铺满右栏且可收缩
						: 'flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden'
				}
			// 闭合开始标签并进入子节点区，子节点承担该组件的可见内容
			>
				// 分栏正文交给 HostPoint 渲染插件页面
				<HostPoint pointId={pointId} slot={panelSlot.name} />
			// 闭合容器
			</div>
		// 会话未开或点无分栏槽时不占位
		) : null;
	// 抽屉节点：只有上下文有效时才挂，避免无数据时插件读到脏上下文
	const drawer = contextKey
		// 有上下文时渲染页面自挂的抽屉槽
		? pageSlots
				// 只保留 drawer 种类
				.filter((slot) => slot.kind === 'drawer')
				// 逐个渲染
				.map((slot) => (
					// 抽屉正文组件
					<HostPoint
						// 以槽名作 key
						key={slot.name}
						// 扩展点 id
						pointId={pointId}
						// 槽名
						slot={slot.name}
						// 透传抽屉样式
						drawerStyle={drawerStyle}
						// 透传自定义抽屉标题
						title={drawerTitle}
					// 自闭合组件标签结束，该组件不包裹额外子节点
					/>
				))
		// 无上下文时不渲染抽屉
		: null;

	// 返回四套节点与会话状态，页面只负责放置
	return {
		// 页面自挂槽触发器集合
		triggers,
		// 顶栏节点
		toolbar,
		// 分栏正文节点
		panel,
		// 页面抽屉节点
		drawer,
		// 分栏会话开关
		panelOpen,
		// 分栏是否被宿主栏盖住
		panelConcealed,
		// 重显分栏回调
		revealPanel,
	// 闭合返回对象
	};
// 闭合 useHostPointPage
}
```

**变更摘要**：纯新增。把原先散落在 `read.tsx` 的上下文发布、panel 预加载、会话订阅、上升沿让位、只藏不卸载，以及各页面 `usePointContext` + 手工 `HostPoint` 的样板，全部收口为一个可复用 hook。

### 5.3 `useHostPointPage.smoke.ts`（纯新增，完整文件）

**对比范围**：纯新增文件，贴完整 68 行；顶层断言脚本无函数边界遗漏。

**改动后** · `apps/frontend/src/federation/host/useHostPointPage.smoke.ts`（当前，约 L1–L68，纯新增）

```typescript
// 导入目录查询，验证三个点在 pointDefs 中登记齐全
import { getHostPoint } from '../points/catalog';
// 导入读槽快照，验证关槽结果
import { readSlot } from '../points/session';
// 导入本轮新增的关槽工具与页面槽判定
import {
	// 按目录关页面自挂槽
	closePageSlots,
	// 只关带范围的词库抽屉
	closeScopedVocabDrawers,
	// 判定槽是否页面自挂
	isPageSlot,
// 闭合导入
} from './hostPointPage';

// 极简断言函数，失败即抛错，便于无测试框架环境下直接跑
function assert(cond: unknown, msg: string): asserts cond {
	// 条件为假时抛带说明的错误
	if (!cond) throw new Error(msg);
// 闭合 assert
}

// 取阅读页目录定义
const spec = getHostPoint('ebook.read');
// 阅读页必须已登记
assert(spec, 'ebook.read 必须在目录里');
// 槽种类和顺序不能变，防止目录调整破坏 hook 的节点组装
assert(
	// 把槽 kind 拼成串比较
	spec.slots.map((slot) => slot.kind).join() === 'toolbar,panel,drawer',
	// 失败说明
	'阅读页槽种类和顺序不能变',
);
// 离开阅读页时只关页面自挂的分栏和抽屉
assert(
	// 过滤页面槽后取槽名
	spec.slots
		// 用统一判定过滤
		.filter(isPageSlot)
		// 取槽名
		.map((slot) => slot.name)
		// 拼串比较
		.join() === 'panel,drawer',
	// 失败说明
	'离开时只关页面自挂的分栏和抽屉',
);

// 执行一次关槽，验证不抛错且确实关闭
closePageSlots('ebook.read');
// 不存在的点应静默返回，验证 getHostPoint 的空值分支
closePageSlots('missing.point');
// 关槽后分栏必须关闭
assert(!readSlot('ebook.read', 'panel').open, '关槽后分栏必须关闭');
// 关槽后抽屉必须关闭
assert(!readSlot('ebook.read', 'drawer').open, '关槽后抽屉必须关闭');

// 取词库页目录定义
const vocab = getHostPoint('english.vocab.library');
// 词库页必须已登记
assert(vocab, 'english.vocab.library 必须在目录里');
// 词库页只把列表抽屉当页面槽
assert(
	// 过滤页面槽后取槽名
	vocab.slots
		// 用统一判定过滤
		.filter(isPageSlot)
		// 取槽名
		.map((slot) => slot.name)
		// 拼串比较
		.join() === 'drawer',
	// 失败说明
	'词库页只把列表抽屉当页面槽',
);
// 行详解抽屉仍由布局挂，页面 hook 不能关
assert(
	// 找到 item-drawer 槽并断言它不是页面槽
	!isPageSlot(vocab.slots.find((slot) => slot.name === 'item-drawer')!),
	// 失败说明
	'行详解抽屉仍由布局挂，页面 hook 不能关',
);
// 取词库列表抽屉定义
const vocabDrawer = vocab.slots.find((slot) => slot.name === 'drawer');
// 列表抽屉必须标记 layout.page 才由页面自挂
assert(vocabDrawer?.layout?.page, '词库列表抽屉必须是页面自挂');

// 取知识库文章点定义
const knowledge = getHostPoint('knowledge.article');
// 知识库点必须已登记
assert(knowledge, 'knowledge.article 必须在目录里');
// 知识库离开时只关页面抽屉
assert(
	// 过滤页面槽后取槽名
	knowledge.slots
		// 用统一判定过滤
		.filter(isPageSlot)
		// 取槽名
		.map((slot) => slot.name)
		// 拼串比较
		.join() === 'drawer',
	// 失败说明
	'知识库离开时只关页面抽屉',
);

// 执行带范围抽屉的清理
closeScopedVocabDrawers();
// 没有范围载荷时列表抽屉保持原样
assert(
	// 读列表抽屉快照
	!readSlot('english.vocab.library', 'drawer').open,
	// 失败说明
	'没有范围载荷时列表抽屉保持原样',
);
// 没有范围载荷时导入抽屉保持原样
assert(
	// 读导入抽屉快照
	!readSlot('english.vocab.library', 'import-drawer').open,
	// 失败说明
	'没有范围载荷时导入抽屉保持原样',
);

// 全部断言通过时打印成功标记
console.log('useHostPointPage.smoke ok');
```

**变更摘要**：纯新增无 React 自检脚本，覆盖三个点的页面槽判定、关槽幂等、不存在点的空值分支，以及带范围抽屉的清理边界。

### 5.4 `federation/index.ts` 门面导出

**对比范围**：`export` 列表中的两段相邻导出块（摘录，范围对称）。

**改动前** · `apps/frontend/src/federation/index.ts`（基线，约 L59–L82）

```typescript
// 门面导出：启用偏好的预取与写入
export {
	// 预取当前账号的插件启用偏好
	prefetchPluginEnabledPrefs,
	// 写入某个插件的启用偏好
	setPluginEnabledPref,
// 闭合偏好导出
} from './enabled/prefs';
// 门面导出：宿主挂载组件与其 props 类型（基线尚无 hook 导出）
export {
	// 扩展点挂载组件
	HostPoint,
	// 组件 props 类型
	type HostPointProps,
// 闭合 HostPoint 导出
} from './host/HostPoint';
// 门面导出：插件图标主题相关类型（基线）
export {
	// 图标种类
	type PluginIconKind,
	// 图标主题
	type PluginIconTheme,
// 闭合图标类型导出
} from './host/pluginIconUrl';
// 门面导出：扩展点 id 常量与布局抽屉槽
export { layoutDrawerSlots, POINT } from './points/catalog';
// 门面导出：会话层命令绑定等函数（其后内容未改动）
export {
	// 绑定页面级命令
	bindPointCommand,
```

**改动后** · `apps/frontend/src/federation/index.ts`（当前，约 L59–L87）

```typescript
// 门面导出：启用偏好的预取与写入
export {
	// 预取当前账号的插件启用偏好
	prefetchPluginEnabledPrefs,
	// 写入某个插件的启用偏好
	setPluginEnabledPref,
// 闭合偏好导出
} from './enabled/prefs';
// 新增导出：按布局路由地址在区域已启用插件里找一条
export { findAreaPluginByRoute } from './host/findAreaPlugin';
// 门面导出：宿主挂载组件与其 props 类型
export {
	// 扩展点挂载组件
	HostPoint,
	// 组件 props 类型
	type HostPointProps,
// 闭合 HostPoint 导出
} from './host/HostPoint';
// 门面导出：插件图标主题相关类型
export {
	// 图标种类
	type PluginIconKind,
	// 图标主题
	type PluginIconTheme,
// 闭合图标类型导出
} from './host/pluginIconUrl';
// 新增导出：页面级挂载 hook 与其入参/返回类型
export {
	// hook 返回结构类型
	type HostPointPage,
	// hook 入参类型
	type HostPointPageInput,
	// 页面级扩展点挂载 hook
	useHostPointPage,
// 闭合 hook 导出
} from './host/useHostPointPage';
// 门面导出：扩展点 id 常量与布局抽屉槽
export { layoutDrawerSlots, POINT } from './points/catalog';
// 门面导出：会话层命令绑定等函数（其后内容未改动）
export {
	// 绑定页面级命令
	bindPointCommand,
```

**变更摘要**：新增 `findAreaPluginByRoute` 与 `useHostPointPage` 及其两个类型导出，业务页仍只从 `@/federation` 门面取 API。

### 5.5 `pointDefs` 中 `POINT.vocabLibrary` 条目

**对比范围**：`pointDefs` 数组里 `id: POINT.vocabLibrary` 的完整对象（摘录，前后对称）。

**改动前** · `apps/frontend/src/federation/points/catalog.ts`（基线，约 L222–L248）

```typescript
// 词库点定义：声明顶栏、行按钮、页面列表抽屉与导入按钮四种角色
{
	// 点 id，注册表 host.surface 必须写 english.vocab.library
	id: POINT.vocabLibrary,
	// 角色列表，compilePoint 会把它们编译成槽
	roles: [
		// 顶栏角色，不打开抽屉
		{ kind: 'toolbar' },
		// 行按钮角色，点击把行载荷写入 item-drawer
		{
			// 角色种类为可切换按钮
			kind: 'toggle',
			// 槽名
			slot: 'item-action',
			// 点击后打开的抽屉槽
			opens: 'item-drawer',
			// 载荷形态为整条记录
			payload: 'record',
		},
		// 页面自挂的列表抽屉角色
		{
			// 角色种类为页面级
			kind: 'page',
			// 槽名
			slot: 'drawer',
			// 载荷形态为整条记录
			payload: 'record',
			// 基线：触发器由页面自己画，目录不生成图标触发器
			trigger: 'custom',
			// 列表不跟详解抢焦点锁，滚动锁由 HostPoint 在 modal:false 时加上
			// 抽屉归页面所有且非模态
			drawer: { owner: 'page', modal: false },
		},
		// 词库卡片上的导入按钮角色
		{
			// 角色种类为可切换按钮
			kind: 'toggle',
			// 槽名
			slot: 'library-card-action',
			// 点击后打开的抽屉槽
			opens: 'import-drawer',
			// 载荷形态为整条记录
			payload: 'record',
			// 导入抽屉常驻、非模态且先挂
			drawer: { persist: true, modal: false, order: 0 },
		},
	// 闭合角色列表
	],
	// 上下文白名单只有词库 id
	contextKeys: ['libraryId'],
	// 只允许回写统计信号
	signals: ['stats'],
	// 两个不依赖页面闭包的命令，实现在 points/command.ts
	commands: ['pickJsonFile', 'openCard'],
// 闭合点定义
},
```

**改动后** · `apps/frontend/src/federation/points/catalog.ts`（当前，约 L222–L248）

```typescript
// 词库点定义：声明顶栏、行按钮、页面列表抽屉与导入按钮四种角色
{
	// 点 id，注册表 host.surface 必须写 english.vocab.library
	id: POINT.vocabLibrary,
	// 角色列表，compilePoint 会把它们编译成槽
	roles: [
		// 顶栏角色，不打开抽屉
		{ kind: 'toolbar' },
		// 行按钮角色，点击把行载荷写入 item-drawer
		{
			// 角色种类为可切换按钮
			kind: 'toggle',
			// 槽名
			slot: 'item-action',
			// 点击后打开的抽屉槽
			opens: 'item-drawer',
			// 载荷形态为整条记录
			payload: 'record',
		},
		// 页面自挂的列表抽屉角色
		{
			// 角色种类为页面级
			kind: 'page',
			// 槽名
			slot: 'drawer',
			// 载荷形态为整条记录
			payload: 'record',
			// 现行：目录声明图标/文字触发器，由 HostPoint 统一画，页面不再手写按钮
			trigger: 'icons',
			// 列表不跟详解抢焦点锁，滚动锁由 HostPoint 在 modal:false 时加上
			// 抽屉归页面所有且非模态
			drawer: { owner: 'page', modal: false },
		},
		// 词库卡片上的导入按钮角色
		{
			// 角色种类为可切换按钮
			kind: 'toggle',
			// 槽名
			slot: 'library-card-action',
			// 点击后打开的抽屉槽
			opens: 'import-drawer',
			// 载荷形态为整条记录
			payload: 'record',
			// 导入抽屉常驻、非模态且先挂
			drawer: { persist: true, modal: false, order: 0 },
		},
	// 闭合角色列表
	],
	// 上下文白名单只有词库 id
	contextKeys: ['libraryId'],
	// 只允许回写统计信号
	signals: ['stats'],
	// 两个不依赖页面闭包的命令，实现在 points/command.ts
	commands: ['pickJsonFile', 'openCard'],
// 闭合点定义
},
```

**变更摘要**：`trigger` 从 `custom` 改为 `icons`，列表抽屉触发器改由 `HostPoint` 生成，页面可删除 `openPoint` / `closePoint` 与自定义按钮。

### 5.6 `HostPoint` 的 trigger 分支（摘录，前后对称的完整分支）

**对比范围**：`HostPoint` 组件内 `part === 'trigger' && (drawer|panel)` 分支，从 `return (` 到 `labeled` 按钮闭合；前后切口一致。

**改动前** · `apps/frontend/src/federation/host/HostPoint.tsx`（基线，约 L200–L245）

```tsx
// 无匹配插件时不占位
if (matched.length === 0) return null;
// 返回触发器容器
return (
	// contents 容器不产生布局盒子，基线把 className 放在这一层
	<div className={cn('contents', className)}>
		// 为当前槽每个已启用插件画一个触发按钮
		{matched.map((plugin) => {
			// 优先外部字符串标题，其次插件多语言标题，最后回退插件 id
			const label =
				// 优先使用外部传入的字符串标题，满足自定义标题场景
				(typeof titleProp === 'string' ? titleProp : '') ||
				// 其次按当前界面语言取插件多语言标题，保证国际化一致
				pickPluginLocaleText(plugin.title, locale) ||
				// 标题都缺失时回退插件 id，确保按钮始终有无障碍标签
				plugin.id;
			// 会话打开且属于该插件
			const open = session.open && session.pluginId === plugin.id;
			// 被盖住时会话还在，按钮按未按下处理，再点只露出来
			const shown = open && !concealed;
			// 点击切换：被盖住时重显，已开时关闭，未开时打开
			const toggle = () => {
				// 被盖住的已开会话只重显，不关会话
				if (open && concealed) {
					// 调页面/ hook 提供的重显回调
					onReveal?.();
					// 提前返回
					return;
				}
				// 已打开且未盖住时关闭
				if (open) {
					// 分栏正文不走抽屉 Portal，关闭时也不清认领
					if (slotSpec.kind === 'drawer') clearPluginPortalClaim(plugin.id);
					// 关掉该槽会话
					closePoint(pointId, slot);
					// 提前返回
					return;
				}
				// 只有抽屉需要先认领 Portal，分栏由右栏直接挂 PluginHostPage
				if (slotSpec.kind === 'drawer') {
					// 打开前认领目标 Portal，避免渲染时把 Portal 挪进插件 scope
					claimPluginPortalTarget(
						// 插件 id
						plugin.id,
						// 由入口/远端名/插件 id 计算的样式领域键
						styleRealmKey(plugin.entry, plugin.remoteName, plugin.id),
					);
				}
				// 打开槽会话，载荷为空对象
				const opened = openPoint(pointId, plugin.id, slot, {});
				// 打开失败时撤销 Portal 认领，避免残留
				if (!opened && slotSpec.kind === 'drawer') {
					// 清除认领
					clearPluginPortalClaim(plugin.id);
				}
			// 闭合 toggle
			};
			// 文字标签分支：画图标加标题的链接式按钮
			if (labeled) {
				// 返回按钮节点
				return (
					// 链接式按钮，与顶栏文字按钮同一套
					<Button
						// 列表 key
						key={plugin.id}
						// 声明为普通按钮，避免提交表单
						type="button"
						// 链接样式变体
						variant="link"
						// 基线：固定类名，外部 className 无法作用到按钮本体
						className="lucide-stroke-draw-hover flex items-center gap-1 px-0! text-textcolor transition-none hover:text-teal-500 has-[>svg]:px-0!"
						// 无障碍按下态
						aria-pressed={shown}
						// 无障碍标签
						aria-label={label}
						// 点击切换
						onClick={toggle}
					// 闭合开始标签并进入子节点区，子节点承担该组件的可见内容
					>
						// 图标容器，固定尺寸并裁剪溢出
						<span className="relative inline-flex size-4 shrink-0 items-center justify-center overflow-hidden [&_svg]:size-4">
							// 插件图标
							<PluginIcon name={plugin.host?.icon} />
						// 闭合图标容器
						</span>
						// 文字标签
						<span>{label}</span>
					// 闭合按钮
					</Button>
				// 闭合返回
				);
			// 闭合 labeled 分支
			}
```

**改动后** · `apps/frontend/src/federation/host/HostPoint.tsx`（当前，约 L200–L250）

```tsx
// 无匹配插件时不占位
if (matched.length === 0) return null;
// 返回触发器容器
return (
	// labeled 时 className 下沉到按钮本体，外层只保留 contents
	<div className={cn('contents', labeled ? undefined : className)}>
		// 为当前槽每个已启用插件画一个触发按钮
		{matched.map((plugin) => {
			// 优先外部字符串标题，其次插件多语言标题，最后回退插件 id
			const label =
				// 优先使用外部传入的字符串标题，满足自定义标题场景
				(typeof titleProp === 'string' ? titleProp : '') ||
				// 其次按当前界面语言取插件多语言标题，保证国际化一致
				pickPluginLocaleText(plugin.title, locale) ||
				// 标题都缺失时回退插件 id，确保按钮始终有无障碍标签
				plugin.id;
			// 会话打开且属于该插件
			const open = session.open && session.pluginId === plugin.id;
			// 被盖住时会话还在，按钮按未按下处理，再点只露出来
			const shown = open && !concealed;
			// 点击切换：被盖住时重显，已开时关闭，未开时打开
			const toggle = () => {
				// 被盖住的已开会话只重显，不关会话
				if (open && concealed) {
					// 调页面/ hook 提供的重显回调
					onReveal?.();
					// 提前返回
					return;
				}
				// 已打开且未盖住时关闭
				if (open) {
					// 分栏正文不走抽屉 Portal，关闭时也不清认领
					if (slotSpec.kind === 'drawer') clearPluginPortalClaim(plugin.id);
					// 关掉该槽会话
					closePoint(pointId, slot);
					// 提前返回
					return;
				}
				// 只有抽屉需要先认领 Portal，分栏由右栏直接挂 PluginHostPage
				if (slotSpec.kind === 'drawer') {
					// 打开前认领目标 Portal，避免渲染时把 Portal 挪进插件 scope
					claimPluginPortalTarget(
						// 插件 id
						plugin.id,
						// 由入口/远端名/插件 id 计算的样式领域键
						styleRealmKey(plugin.entry, plugin.remoteName, plugin.id),
					);
				}
				// 打开槽会话，载荷为空对象
				const opened = openPoint(pointId, plugin.id, slot, {});
				// 打开失败时撤销 Portal 认领，避免残留
				if (!opened && slotSpec.kind === 'drawer') {
					// 清除认领
					clearPluginPortalClaim(plugin.id);
				}
			// 闭合 toggle
			};
			// 文字标签分支：画图标加标题的链接式按钮
			if (labeled) {
				// 返回按钮节点
				return (
					// 链接式按钮，与顶栏文字按钮同一套
					<Button
						// 列表 key
						key={plugin.id}
						// 声明为普通按钮，避免提交表单
						type="button"
						// 链接样式变体
						variant="link"
						// 现行：固定类名叠加外部 className，词库青绿文字类得以生效
						className={cn(
							// 基础链接式按钮样式
							'lucide-stroke-draw-hover flex items-center gap-1 px-0! text-textcolor transition-none hover:text-teal-500 has-[>svg]:px-0!',
							// 外部传入的额外类名
							className,
						)}
						// 无障碍按下态
						aria-pressed={shown}
						// 无障碍标签
						aria-label={label}
						// 点击切换
						onClick={toggle}
					// 闭合开始标签并进入子节点区，子节点承担该组件的可见内容
					>
						// 图标容器，固定尺寸并裁剪溢出
						<span className="relative inline-flex size-4 shrink-0 items-center justify-center overflow-hidden [&_svg]:size-4">
							// 插件图标
							<PluginIcon name={plugin.host?.icon} />
						// 闭合图标容器
						</span>
						// 文字标签
						<span>{label}</span>
					// 闭合按钮
					</Button>
				// 闭合返回
				);
			// 闭合 labeled 分支
			}
```

**变更摘要**：`className` 的作用目标按 `labeled` 分流——文字触发器把类叠加到 `Button`，图标触发器的布局类仍留在 `contents` 外层，使 `triggerClassName` 生效且不改变既有图标布局。

### 5.7 `LayoutPluginPage` 卸载关槽

**对比范围**：`LayoutPluginPage` 完整组件函数（摘录，前后对称）。

**改动前** · `apps/frontend/src/federation/host/LayoutPluginPage.tsx`（基线，约 L1–L30）

```tsx
// 导入启用偏好 Hook
import { usePluginEnabled } from '@dnhyxc-ai/federation-kit/react';
// 导入 React 副作用与状态 Hook
import { useEffect, useState } from 'react';
// 导入国际化 Hook
import { useI18n } from '@/hooks';
// 导入启用偏好预加载
import { ensurePluginEnabledPrefsLoaded } from '../enabled/prefs';
// 导入插件页面宿主组件
import { PluginHostPage } from './PluginHostPage';

// 布局插件共用页：下架仍留在原地址，启用后才加载 Remote
/** 布局插件共用页：下架仍留在原地址，启用后才加载 Remote。 */
// 导出组件，入参为插件 id
export function LayoutPluginPage({ pluginId }: { pluginId: string }) {
	// 基线无卸载关槽副作用
	// 以下省略组件内部未改动的状态声明与偏好预加载 effect，前后两块切口一致
	// ...（未改动）
	if (prefsReady && !enabled) {
		// 下架时显示说明文案
		return (
			// 提示段落
			<p className="text-textcolor/55 p-4.5">{t('plugins.host.delisted')}</p>
		);
	}
```

**改动后** · `apps/frontend/src/federation/host/LayoutPluginPage.tsx`（当前，约 L1–L36）

```tsx
// 导入启用偏好 Hook
import { usePluginEnabled } from '@dnhyxc-ai/federation-kit/react';
// 导入 React 副作用与状态 Hook
import { useEffect, useState } from 'react';
// 导入国际化 Hook
import { useI18n } from '@/hooks';
// 导入启用偏好预加载
import { ensurePluginEnabledPrefsLoaded } from '../enabled/prefs';
// 新增导入：布局整页卸载时关掉带范围的词库抽屉
import { closeScopedVocabDrawers } from './hostPointPage';
// 导入插件页面宿主组件
import { PluginHostPage } from './PluginHostPage';

// 布局插件共用页：下架仍留在原地址，启用后才加载 Remote
/** 布局插件共用页：下架仍留在原地址，启用后才加载 Remote。 */
// 导出组件，入参为插件 id
export function LayoutPluginPage({ pluginId }: { pluginId: string }) {
	// 以下省略组件内部未改动的状态声明与偏好预加载 effect，与改动前同一范围
	// ...（未改动）
	// 离开布局整页时关掉带范围的词库抽屉。挂载当次不关
	useEffect(() => {
		// 只在卸载清理时执行，避免刚进入插件页就关掉词库抽屉
		return () => closeScopedVocabDrawers();
	// 空依赖表示只注册一次
	}, []);

	// 偏好就绪且插件已下架时显示下架说明，不加载 Remote
	if (prefsReady && !enabled) {
		// 下架时显示说明文案
		return (
			// 提示段落
			<p className="text-textcolor/55 p-4.5">{t('plugins.host.delisted')}</p>
		);
	}
```

**变更摘要**：承接被删 `Words.tsx` 的卸载清理；`// ...` 省略范围在前后两块对称（组件内部未改动的状态与预加载 effect）。

## 6. 契约文档同步

本轮同时更新仓库内开发文档，使「页面侧只保留四套入口」成为书面契约（这些是文档文件，不含可执行实现代码）：

| 文件 | 同步要点 |
| ---- | ---- |
| `apps/frontend/src/federation/README.md` | 「统一挂载模版」改为四套入口表：`useHostPointPage`、带 `payload` 的 `HostPoint`、`Layout.tsx` 扫描 `layoutDrawerSlots`、`LayoutPluginPage`/`createPluginRoute`/`PluginPopoutPage` |
| `apps/frontend/src/federation/host/README.md` | 文件表新增 `useHostPointPage.tsx`、`findAreaPlugin.ts`；挂载对照改为按入口划分；常用示例改为 `host.triggers/toolbar/panel/drawer` |
| `apps/frontend/src/federation/wiki/access.md` | 点的槽归属表把 `usePointContext` + 手工 `HostPoint` 全部改写为 `useHostPointPage`；词库 `drawer` 补 `trigger: 'icons'`；§2.6 阅读页示例改为传 `commands` / `nativeOccupied` / `onPanelReveal` / `drawerStyle`；§4.2、§4.3、§4.5 的上下文与命令说明同步 |
| `apps/frontend/src/federation/wiki/guide.md`、`maintain.md`、`process.md` | 从零接入示例、维护清单与排查流程改用 hook 写法 |
| `packages/federation-kit/docs/host-guide/**`、`docs/plugin-guide/**` | 挂载模式、核心概念、接口形态与发布验收文档同步新入口划分 |

## 7. 兼容性与影响

- **调用方**：`usePointContext`、`bindPointCommand` 等 API 仍保留在门面，旧页面未迁移前可共存；本轮已把阅读页、知识库与英语学习各列表页全部迁移。
- **插件契约**：`host.surface` / `host.slot` / `modules:point` 不变；词库列表插件的触发器从页面自定义按钮变为目录 `trigger: 'icons'` 生成的文字按钮，视觉与开关语义保持一致。
- **破坏性**：页面不再自行 `closePoint` 抽屉与分栏，改由 hook 按目录判定；若新点未标 `layout.page`，其抽屉不会被 hook 关掉，需在目录补齐标记。
- **回归建议**：EPUB 与 PDF 互切、词库列表抽屉与词卡详解叠放、离开阅读页再进入、插件启用偏好晚到、被盖住的分栏重显、布局整页卸载时词库抽屉清理；`.smoke.ts` 可直接跑目录与关槽断言。

## 8. 相关源码路径

| 说明 | 路径 |
| ---- | ---- |
| 页面挂载 hook | `apps/frontend/src/federation/host/useHostPointPage.tsx` |
| 关槽工具 | `apps/frontend/src/federation/host/hostPointPage.ts` |
| 无 React 自检 | `apps/frontend/src/federation/host/useHostPointPage.smoke.ts` |
| 门面导出 | `apps/frontend/src/federation/index.ts` |
| 目录定义 | `apps/frontend/src/federation/points/catalog.ts` |
| 槽挂载组件 | `apps/frontend/src/federation/host/HostPoint.tsx` |
| 布局整页壳 | `apps/frontend/src/federation/host/LayoutPluginPage.tsx` |
| 契约文档 | `apps/frontend/src/federation/wiki/access.md` |

---

（若与仓库最新源码不一致，以源码为准）
