# 插件 Portal 作用域固定

> 相关文档：
> - [详解抽屉瞬时让位.md](./详解抽屉瞬时让位.md)：抽屉让位机制（本篇修复让位时 Portal 被挪走的问题）
> - [单词详解缓存与抽屉.md](./单词详解缓存与抽屉.md)：详解抽屉结构

## 一、功能概述

插件的抽屉（Drawer）通过 Portal 渲染到插件的样式隔离层（scope）。此前 Portal 的目标容器跟着「当前全局认领」走：当详解抽屉让位给另一个抽屉时，全局认领切换，导致**列表抽屉的 Portal 被挪进详解层**，列表整棵卸载，关掉详解后只能从第一页重拉。

本轮修复：抽屉**固定挂在自己的插件 scope 里**，不跟着当前认领走。新增 `ensurePluginPortalScope` 函数返回固定的 Portal 容器，`Drawer` / `Sheet` 组件新增 `container` 属性透传。

## 二、实现方案

### 2.1 问题与修复

```mermaid
graph TD
    subgraph Before["修复前：Portal 跟着认领走"]
        direction TB
        B1["<b>打开列表抽屉</b><br/>━━━<br/>• claimPluginPortalTarget(listPlugin)<br/>• Portal 挂到 listPlugin scope"]
        B2["<b>打开详解抽屉（让位）</b><br/>━━━<br/>• claimPluginPortalTarget(detailPlugin)<br/>• 全局认领切换到 detailPlugin"]
        B3["<b>列表 Portal 被挪走</b><br/>━━━<br/>• createPortal 跟认领走<br/>• 列表被挪进 detailPlugin scope<br/>• 列表整棵卸载，关掉详解后重拉"]
        B1 --> B2 --> B3
    end

    subgraph After["修复后：固定挂自己的 scope"]
        direction TB
        A1["<b>打开列表抽屉</b><br/>━━━<br/>• ensurePluginPortalScope(listPlugin)<br/>• 拿到固定的 Portal 容器"]
        A2["<b>打开详解抽屉（让位）</b><br/>━━━<br/>• 列表不认领（!conceal 时才认领）<br/>• 列表 Portal 不动"]
        A3["<b>列表不卸载</b><br/>━━━<br/>• Drawer container 固定<br/>• 关掉详解后列表原样还在"]
        A1 --> A2 --> A3
    end
```

### 2.2 让位时不认领

```mermaid
flowchart TD
    A["HostPoint 渲染"] --> B{"session.open && plugin?"}
    B -- 否 --> C["不渲染"]
    B -- 是 --> D["ensurePluginPortalScope(plugin.id, realm)<br/>拿到固定容器"]
    D --> E{"conceal（让位中）?"}
    E -- 是 --> F["不认领 Portal<br/>也不 clear（clear 会拆掉列表正文）"]
    E -- 否 --> G["claimPluginPortalTarget(plugin.id, realm)<br/>认领 Portal"]
    F --> H["Drawer container=固定容器<br/>className 加 pointer-events-none"]
    G --> H
```

## 三、改动点明细

### 1. `packages/federation-kit/src/style-isolation/portal/claim.ts`

#### 改动原因

新增 `ensurePluginPortalScope`：只确保 Portal 容器存在并返回，**不做全局认领**。`claimPluginPortalTarget` 改为在它之上加认领逻辑。

#### 改动前

```ts
// 改动前：claimPluginPortalTarget 既建容器又认领
export function claimPluginPortalTarget(pluginId: string, realm: string): void {
	ensureTouchBridge();
	ensureCreatePortalPatch();
	ensureBodyPortalPatch();
	portalRealmByPlugin.set(pluginId, realm);
	portalState.portalClaimOverride = pluginId;
	portalState.lastTouchedPluginId = pluginId;
	ensureBodyPortalScope(pluginId);
}
```

#### 改动后（逐行注释）

```ts
// 确保插件的 Portal 容器存在并返回，不做全局认领
export function ensurePluginPortalScope(
	// 插件 id
	pluginId: string,
	// 样式隔离层标识
	realm: string,
): HTMLElement {
	// 确保触摸桥接已初始化（移动端的 Portal 事件转发）
	ensureTouchBridge();
	// 确保 createPortal 补丁已打（拦截 React 的 createPortal，重定向到插件 scope）
	ensureCreatePortalPatch();
	// 确保 body Portal 补丁已打（拦截直接挂 body 的 Portal）
	ensureBodyPortalPatch();
	// 记录插件的样式隔离层标识
	portalRealmByPlugin.set(pluginId, realm);
	// 返回插件的 Portal 容器（不存在则创建）
	return ensureBodyPortalScope(pluginId);
}

/**
 * Host 打开会 Portal 的外壳（如 Drawer）之前同步认领，
 * 让首帧 createPortal 就进 scope。
 */
export function claimPluginPortalTarget(
	pluginId: string,
	realm: string,
): HTMLElement {
	// 先确保容器存在（复用 ensurePluginPortalScope）
	const el = ensurePluginPortalScope(pluginId, realm);
	// 设置全局认领覆盖：后续的 createPortal 都进这个插件
	portalState.portalClaimOverride = pluginId;
	// 记录最近触摸的插件，用于清理时的判断
	portalState.lastTouchedPluginId = pluginId;
	// 返回容器
	return el;
}
```

#### 改动说明

- 拆分出 `ensurePluginPortalScope`：只建容器、返回容器，不认领。
- `claimPluginPortalTarget` 复用它再加认领，返回值从 `void` 改为 `HTMLElement`。
- HostPoint 在让位时调 `ensurePluginPortalScope` 拿固定容器，不认领，避免列表被挪走。

### 2. `packages/federation-kit/src/style-isolation/index.ts` 与 `src/index.ts`

```ts
// 两处导出新增 ensurePluginPortalScope
export {
	claimPluginPortalTarget,
	clearPluginPortalClaim,
	ensurePluginPortalScope,  // 新增导出
} from './portal/claim';
```

### 3. `apps/frontend/src/federation/host/HostPoint.tsx`

#### 改动原因

抽屉固定挂在自己的插件 scope，让位时不认领、不清理。

#### 改动前

```tsx
// 改动前：Portal 跟着认领走
if (session.open && plugin) {
	claimPluginPortalTarget(plugin.id, styleRealmKey(...));
	claimedId.current = plugin.id;
} else if (claimedId.current) {
	clearPluginPortalClaim(claimedId.current);
	claimedId.current = null;
}
// Drawer 没有 container 属性，Portal 跟着全局认领走
```

#### 改动后（逐行注释）

```tsx
// 固定挂在自己的 scope。让位后再画如果跟着当前认领走，会被挪进详解层，列表整棵卸载，关掉详解就从第一页重拉
const portalContainer =
	session.open && plugin
		? ensurePluginPortalScope(
				plugin.id,
				styleRealmKey(plugin.entry, plugin.remoteName, plugin.id),
			)
		: undefined;
if (!mounted) {
	if (claimedId.current) {
		clearPluginPortalClaim(claimedId.current);
		claimedId.current = null;
	}
	return null;
}
// 让位时不认领，避免抢走详解的 Portal。也不要 clear：清掉会拆掉列表正文，关掉详解后只能重新加载
if (session.open && plugin && !conceal) {
	// 非让位时才认领 Portal
	claimPluginPortalTarget(
		plugin.id,
		styleRealmKey(plugin.entry, plugin.remoteName, plugin.id),
	);
	claimedId.current = plugin.id;
} else if (!session.open && claimedId.current) {
	// 只在关闭时清理认领，让位（conceal）时不清理
	clearPluginPortalClaim(claimedId.current);
	claimedId.current = null;
}

// Drawer 传入固定的 Portal 容器
<Drawer
	// ... 其它属性
	container={portalContainer}
	// ... 其它属性
/>
```

#### 改动说明

- 新增 `portalContainer`：调 `ensurePluginPortalScope` 拿到固定容器，传给 Drawer。
- 认领条件加 `!conceal`：让位时不认领，避免抢走详解的 Portal。
- 清理条件改为 `!session.open`：只在关闭时清理，让位时不清理（清理会拆掉列表正文）。

### 4. `apps/frontend/src/components/design/Drawer/index.tsx`

```tsx
// DrawerProps 新增 container 属性
export interface DrawerProps {
	// ... 已有属性
	/** 固定挂到这个节点。避免全局认领一变，抽屉被挪进另一个插件而整棵卸载 */
	container?: HTMLElement | null;
}

// Drawer 组件透传 container 给 SheetContent
export function Drawer({
	// ... 已有属性
	/** 抽屉始终挂在自己的插件层里，不跟着当前全局认领走 */
	container,
}: DrawerProps) {
	return (
		<Sheet ...>
			<SheetContent
				container={container}
				// ... 其它属性
			/>
		</Sheet>
	);
}
```

### 5. `apps/frontend/src/components/ui/sheet.tsx`

```tsx
// SheetContent 新增 container 属性
function SheetContent({
	// ... 已有属性
	/** 固定挂到这个节点。避免全局认领一变，抽屉被挪进另一个插件而整棵卸载 */
	container,
	...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
	// ... 已有属性
	container?: HTMLElement | null;
}) {
	return (
		// SheetPortal 传入 container，Portal 渲染到固定容器而不是 body
		<SheetPortal container={container}>
			{/* ... 遮罩与内容 */}
		</SheetPortal>
	);
}
```

## 四、功能实现逻辑

### 4.1 Portal 认领时序

```mermaid
sequenceDiagram
    participant HP as HostPoint
    participant FK as federation-kit
    participant D as Drawer
    participant R as React Portal

    Note over HP: 打开列表抽屉
    HP->>FK: ensurePluginPortalScope(listPlugin, realm)
    FK-->>HP: 返回固定容器 containerA
    HP->>FK: claimPluginPortalTarget(listPlugin, realm)
    Note right of FK: 全局认领 = listPlugin
    HP->>D: Drawer container=containerA
    D->>R: createPortal(children, containerA)
    Note right of R: 列表渲染到 containerA

    Note over HP: 打开详解抽屉（列表让位 conceal=true）
    HP->>FK: ensurePluginPortalScope(detailPlugin, realm)
    FK-->>HP: 返回固定容器 containerB
    Note right of HP: 列表 conceal=true，不认领、不清理
    HP->>FK: claimPluginPortalTarget(detailPlugin, realm)
    Note right of FK: 全局认领 = detailPlugin
    HP->>D: Drawer container=containerB
    D->>R: createPortal(children, containerB)
    Note right of R: 详解渲染到 containerB<br/>列表仍在 containerA，不受影响
```

## 五、注意事项 / 风险点

- **让位不清理**：`conceal` 为 true 时既不调 `claimPluginPortalTarget` 也不调 `clearPluginPortalClaim`。清理会拆掉列表正文，导致关掉详解后列表要从第一页重拉。
- **container 传递链**：`HostPoint → Drawer → SheetContent → SheetPortal`，每层都要透传 `container`，缺一层就回退到 body。
- **ensurePluginPortalScope 幂等**：多次调用返回同一个容器，不会重复创建。
