# 打开黑盒④：样式隔离与 Portal 如何生效

> **现行实现提示（2026-12-29 声明式接入重构）**：本章保留首版 `createFederation` / 手写 Router / `globalThis` 总线基线作对照；现行架构权威入口为 [17-声明式宿主接入重构](./17-声明式宿主接入重构.md)（`createFederationApp` 17 组分组字段、`<FederationAppProvider>`、`<PointSlot>`、实例级 `FederationInstanceContext` 与官方 preset），完整实现代码与逐行中文注释见 [声明式内核与自定义体系](../plugins/声明式内核与自定义体系.md)、[实例隔离与通信内核](../plugins/实例隔离与通信内核.md)、[声明式React绑定与预设](../plugins/声明式React绑定与预设.md)、[宿主声明式收口](../plugins/宿主声明式收口.md)、[联邦CLI与最小宿主](../plugins/联邦CLI与最小宿主.md)。凡与本章冲突，以 17 与当前源码为准。
>
> **本章迁移点**：捕获窗、认领、选择器改写与 Portal 收编机制不变；新增 `styleIsolation.enabled` / `isStyleIsolationDisabled()` 总开关，关闭时 `attachPluginStyleIsolation` 短路。

插件 CSS 和 Host 共用一个 `document`。若不隔离，Remote 的 `body { height: 100% }` 会压垮主站 Toast；弹层挂到 `document.body` 后也吃不到插件选择器。本文从「一条 CSS 如何被改写」写到「一个弹层节点如何被收进插件容器」。

相关源码：

- `packages/federation-kit/src/style-isolation/`（整包）
- `packages/federation-kit/src/runtime/createPluginRuntime.ts`（`loadRemote` 外包捕获窗）
- `packages/federation-kit/src/react/PluginView.tsx`、`PluginViewInner.tsx`（挂载期长窗 + DOM 打标；原 `PluginHostView`）
- `apps/frontend/src/federation/host/HostPoint.tsx`（抽屉认领 Portal）

---

## 0. 人话版

两件事必须同时做：

1. **CSS 改写**：把插件注入的规则从 `.btn` 变成 `[data-mf-style-realm="…"] .btn`，只命中打了同一 realm 的 DOM。
2. **弹层搬家**：Ant / Vue Teleport / 直接 `body.appendChild` 的节点，改挂到 `body` 上该插件的 `[data-mf-portal-scope]` 容器里，并打上同一 realm，这样改写后的 CSS 才能作用到弹层。

没有第 1 步，Host 被污染；没有第 2 步，抽屉/下拉看起来「没样式」。

---

## 1. realm 是什么，DOM 上打在哪

来源：`style-isolation/protocol/index.ts`

```ts
export function styleRealmKey(
	entry: string,
	remoteName?: string,
	pluginId?: string,
): string {
	try {
		const u = new URL(entry);
		u.search = '';
		u.hash = '';
		let path = u.pathname.replace(
			/\/(?:mf-manifest\.json|remoteEntry\.js)\/?$/i,
			'',
		);
		if (!path.endsWith('/')) path += '/';
		// 同一 Remote 源共用一个域，避免同仓多 expose 各搞一套前缀
		return `entry:${u.origin}${path}`;
	} catch {
		const named = remoteName?.trim();
		if (named && named !== pluginId) return `remote:${named}`;
		return `plugin:${pluginId || 'unknown'}`;
	}
}
```

对应 DOM 属性选择器：

```ts
scopeSelector(realm) → `[data-mf-style-realm="${escaped}"]`
```

`<PluginView>` 给可信插件根节点打三个属性：

```tsx
<div
	data-mf-plugin={pluginId}
	data-mf-style-realm={realm}
	data-plugin-root
>
	<Comp {...liveBridge} />
</div>
```

- `data-mf-plugin`：Portal 认领、调试。
- `data-mf-style-realm`：改写后的 CSS 靠这个属性命中。
- `data-plugin-root`：`html`/`body` 选择器被改写成 `[realm][data-plugin-root]`，只命中插件根，不命中浮层。

portal scope、被收编的弹层节点也会带上 `data-mf-style-realm`。

协议版本标记：`/*mf-iso:3*/`。CSS 文本里已有当前 mark + realm 则跳过重复转译。

---

## 2. 捕获窗：谁决定「这段时间插入的 CSS 归谁」

### 2.1 栈，不是单例开关

来源：`sandbox/context.ts`

每次 `beginPluginStyleCapture` 把一份 `CaptureCtx` 压入 `captureStack`。`activeCtx()` 取栈顶。嵌套加载（一个插件 load 期间又挂了另一个）时，只有栈顶 realm 认领新样式。栈挂在 `globalThis`，避免 kit 双入口各有一份。

`CaptureCtx` 四个字段：

| 字段 | 作用 |
| --- | --- |
| `pluginId` | 当前插件 |
| `realm` | 样式域 |
| `entryOrigin` | Remote 源，用来认领同域 `<link>` |
| `claimUnmarked` | 短窗 `true`：无标记新 style 也可认领；长窗 `false`：只认有 Remote 正信号的节点 |

### 2.2 下载 Remote 时（短窗）

`createPluginRuntime` → `runLoad`：

```ts
registerRemote(meta, bust);
const endCapture = beginPluginStyleCapture(
	meta.id,
	meta.entry,
	meta.remoteName,
	// claimUnmarked 默认 true：loadRemote 期间注入的 <link>/<style> 都归这个插件
);
try {
	mod = await loadRemoteApp(meta);
} finally {
	endCapture();
}
```

`beginPluginStyleCapture` 逐步：

1. 算出 realm，压入 `captureStack`。
2. `ensureHeadPatch()`：劫持 `document.head.appendChild` / `insertBefore`，插入后若有 `activeCtx` 就 `processNode`。同时 `ensureCssomPatch()`。
3. `repairHostCriticalStyles()`：把已被误隔离的 Host 样式（sonner、Host Vite id）剥回裸 CSS。
4. `reclaimEntryStyles(ctx)`：扫 head 里已有 style/link，用 `reclaim` 模式收回同 entry 的样式。
5. `MutationObserver` 听 `document.head` 的 `childList`（只听直系子节点；空 style / HMR 由节点级观察者负责）。
6. 返回清理：断观察、出栈、`releaseHeadPatch`（引用计数到 0 才恢复原生方法）。

### 2.3 组件挂着时（长窗）

`<PluginView>` 的 `useLayoutEffect`：

```ts
return attachPluginStyleIsolation(pluginId, entry, loaded?.meta.remoteName);
```

`attachPluginStyleIsolation` = `beginPluginStyleCapture(..., { claimUnmarked: false })` + `attachPortalScopeBridge`。

`claimUnmarked: false`：挂载期 HMR / 延迟 CSS 仍捕获，但不把没有 Remote 正信号的 Host 全局样式认成插件的。

### 2.4 head 劫持为什么必须做

Vite / MF 往 head 插 `<style>` 或 `<link>` 时，走的是 `appendChild`。只靠 MutationObserver 会晚一拍：未隔离的 CSS 已经生效一帧。劫持后，插入完成立刻 `processNode`。

补丁深度记在 `globalThis`。两个插件同时挂载时 `depth` 加一，最后一个卸完才还原。

---

## 3. 一条 style 节点怎么被认领：`looksLikeRemoteStyle`

来源：`sandbox/reclaim.ts`

判定顺序（命中即返回）：

1. 已标 `data-mf-host-style="1"` → 永不认领。
2. 已有 `data-mf-style-origin` → 只认与当前 `entryOrigin` 相同的。
3. `data-mf-style-owner` 已是本 realm 或本 pluginId → 认领。
4. owner 已是其它 `entry:` / `remote:` / `plugin:` 键 → 明确不认领。
5. `<link rel="stylesheet">` → `href` 的 origin 等于 `entryOrigin` 才认领。
6. `<style>` 文本含 `[data-sonner-toaster]` → 标成 Host 关键样式，拒绝。
7. 有 `data-vite-dev-id`：
   - 命中 Host Vite 根（`/apps/frontend`、`/packages/`、无 `apps/` 的 `/src/`）→ 拒绝。
   - vite id 含当前 entry 的 host → 认领。
   - 其它 `apps/<remote>` 路径，且栈顶是本 realm → 认领。
   - 短窗 `claimUnmarked` 且栈顶是本 realm → 认领其余非 Host vite 样式。
8. 生产无 vite id、旧 owner 仍包着该 plugin 的 `@scope` → 可升到 realm。
9. `reclaim` 模式：无标记不碰。
10. 空 `<style>` 不认领（sonner 先插空再填全文；CSS-in-JS 走 `insertRule`）。
11. 短窗 `claimUnmarked` 且栈顶是本 realm → 认领无标记非空 style。

`processNode` 只处理 `HTMLStyleElement` 和 `link[rel=stylesheet]`，其它节点忽略。

---

## 4. 认领之后怎么改写

### 4.1 `<style>`：`scopeStyleElement`

1. 再查一遍 Host 关键 CSS，命中则打 Host 标并返回。
2. 文本为空：挂 MutationObserver，等文本出现后再走 `looksLikeRemoteStyle` + 本函数。
3. 已隔离到本 realm 且无需重写：若缺当前 `mf-iso` 标记则升协议；挂 HMR 观察者。
4. 否则 `el.textContent = wrapWithPrefix(text, sel, realm)`，打 `mfScoped` / `mfStyleOwner=realm` / `mfStyleOrigin`。
5. 仅对带 `data-vite-dev-id` 的 style 监听换文。antd cssinjs 等运行时靠 `insertRule`；对其 `textContent` 再 wrap 会互殴卡死整页。

HMR 观察者发现文本需要重隔离时：先 `disconnect`，再清 `mfScoped`，再调 `scopeStyleElement`，避免 `set textContent` 同步再进回调。

### 4.2 `<link>`：`scopeLinkElement`

1. 若 head 里已有 `style[data-mf-from-link=href]`，复用并禁用原 link。
2. 否则 `fetch(href, { credentials: 'omit', mode: 'cors' })`。
3. 立刻 `el.disabled = true`，缩短未隔离窗口。
4. 新建 `<style>`，写入 `wrapWithPrefix` 后的 CSS，插到 link 后面。
5. CORS / 离线失败：保持原 link，不阻断功能（隔离降级）。

### 4.3 CSSOM：`insertRule`

antd 等库不改 `textContent`，而是 `sheet.insertRule('.foo{}')`。`ensureCssomPatch` 包一层：

1. 从 `sheet.ownerNode` 读 `data-mf-style-owner` 作为 realm。
2. 若还没有 owner，且当前有 `activeCtx`，把 owner 写成栈顶 realm（专收挂载长窗里的 Remote CSS-in-JS；此时 `claimUnmarked=false`，head 观察者不会认领无标记 style）。
3. `transpileStyleRule` 给这一条规则加前缀。
4. 再调原生 `insertRule`。

Host 标了 `mfHostStyle` 的 sheet 不转译。

---

## 5. 选择器怎么被改写：`transpileStyleText`

来源：`css/transpile.ts`

`wrapWithPrefix` 的入口是 `transpileStyleText`：

1. 空文本原样返回。
2. `alreadyScoped`（当前 mark + realm 选择器都在）→ 幂等跳过。
3. `unwrapScope` 剥最外层 `@scope (...) { … }`，再清掉历史 `mf-iso` 标记。
4. 抽出 `@import`、`@font-face`、`@namespace`，后面 hoist 到文件最前（字体必须全局）。
5. 剩余正文交给 `prefixCssRules`。
6. 正文前打上 `/*mf-iso:3*/`。

`prefixCssRules` 是手写扫描器，按注释 / 空白 / at-rule / 普通规则分段：

| 片段 | 处理 |
| --- | --- |
| `/* ... */` | 原样拷贝 |
| `@import` / `@charset` 等无块语句 | 原样 |
| `@keyframes` / `@font-face` / `@property` / `@page` | 整块原样（内部不是选择器） |
| `@media` / `@supports` / `@layer` / `@container` / `@document` | 保留 prelude，内部递归 `prefixCssRules` |
| 未知 at-rule | 保守原样 |
| 普通规则 `selector { decls }` | 选择器加前缀；若选择器全是 `:root`/`:host`，剥掉 Host 主题变量声明 |

`prefixOneSelector`：

| 原文 | 改写结果 |
| --- | --- |
| `.x` | `[realm] .x,[realm].x`（后代 + 同元素，覆盖弹层根自身） |
| `:root` 打头 | 换成 realm（变量可打在浮层根） |
| `html` / `body` 打头 | 换成 `[realm][data-plugin-root]`，避免 Toast 吃到 `height:100%` |
| `:is(html, body)` 内 | 令牌同样映射，否则双前缀后永远匹配不到 |
| 已含当前 realm 选择器 | 原样，避免重复前缀 |

`stripHostThemeDecls`：`:root`/`:host` 上匹配 `themePropPattern` 的自定义属性（默认 `--theme-*`、`--background`、`--primary` 等）被剥掉，嵌入后继承主站。`--color-*` / `--el-*` 不在默认名单里，会保留。Host 可用 `configureStyleIsolation({ themePropPattern })` 覆盖。

`findMatchingBrace` 会跳过注释、字符串、转义引号。选择器里常见 `\"`（如 Tailwind 的 `.after\:content-\[\"\"\]`）；若把转义引号当成字符串起点，`@layer utilities` 配对失败，后续 `html/body/#root` 会整段泄漏到 Host。

---

## 6. Portal：弹层为什么要搬家

### 6.1 容器长什么样

来源：`portal/scopeDom.ts`

`ensureBodyPortalScope(pluginId)` 在 `body` 上建或复用：

```html
<div
  data-mf-plugin="vocabDetail"
  data-mf-style-realm="entry:http://localhost:9008/..."
  data-mf-portal-scope="vocabDetail"
  data-mf-portal-stamp="1"
  style="position:fixed;inset:0;width:100%;height:100%;...;pointer-events:none;z-index:1000;"
></div>
```

- 全屏 `fixed`，自身 `pointer-events:none`，点击穿透到主界面。
- 另插一条 Host 样式：`[data-mf-portal-scope]>*{pointer-events:auto;}`，子树恢复点击。
- `z-index: 1000` 低于 Host Toaster，避免挡住 Toast 悬停。
- 创建时 `bodyPatchBusy = true`，避免自己的 `appendChild` 被 Portal 补丁再次收编。

### 6.2 谁在何时建容器

| 入口 | 做什么 |
| --- | --- |
| `attachPortalScopeBridge` | 插件挂载：登记 `portalPlugins`、建 scope、收回 Element Plus 游离的 `#*-popper-container-*` |
| `ensurePluginPortalScope` | 只准备容器，不改全局认领。抽屉把返回值当 `container` |
| `claimPluginPortalTarget` | 打开会 Portal 的外壳之前同步认领，首帧 `createPortal` 就进 scope |

卸载：`attachPortalScopeBridge` 的清理函数先从 `portalPlugins` 删掉自己，再 `queueMicrotask` 拆 scope。父级 `useLayoutEffect` 清理早于子树 portal 的 `removeChild`；若同步拆掉 scope 并还原原生 `removeChild`，React 再对 body 调用会 `NotFoundError`。

### 6.3 认领优先级

`resolveClaimPluginId()`：

1. **override**：`claimPluginPortalTarget` 显式写的。
2. **lastTouched**：`pointerover` / `focusin` 桥记下的插件。
3. **activeElement** 落在某个插件树上。
4. **sticky hover**：某个 scope 内有 `:hover`。

`claimIdFromElement`：先看是否在某个 `data-mf-portal-scope` 内；否则看最近的 `[data-mf-plugin]`（排除 stamp 和 scope 自身）。

没有认领时，`retargetPortalContainer` 原样返回 body，弹层仍挂在 body → 改写后的插件 CSS 命不中。

### 6.4 `createPortal` 补丁

```ts
ReactDOM.createPortal = (children, container, key) => {
	if (isHostProtectedPortalChildren(children)) {
		return nativeCreatePortal(children, container, key);
	}
	const next =
		portalPlugins.size > 0 || portalState.portalClaimOverride
			? retargetPortalContainer(container)
			: container;
	return nativeCreatePortal(children, next, key);
};
```

Host 自己的 toaster（`data-sonner-toaster` / `data-mf-host-portal` / class 含 `toaster`）不改挂。只有目标是 `document.body` 或 `document.documentElement` 才改挂。

### 6.5 `body.appendChild` 补丁

有的库不走 `createPortal`，直接 `document.body.appendChild(node)`。补丁逻辑：

1. 调用方不是 body/html，或当前没有插件、也没有 override → 走原生。
2. 节点是 script/style/link、已是 portal scope、已 stamp、sonner、`data-mf-host-portal` → 不收编。
3. 否则 `retargetBodyMount` 把 parent 换成该插件的 scope，原生 append 到 scope 上，再 `stampRealmOnPortalNode`。

`removeChild` / `replaceChild`：调用方仍对 body 操作，但 child 的实际父节点已是 scope。`resolveRetargetedChildParent` 改从实际父节点操作，避免 `NotFoundError`。

最后一个插件卸完后 `maybeReleaseBodyPortalPatch`，恢复原生方法。

### 6.6 Host 抽屉怎么用

`HostPoint` 画 drawer 时：

```ts
const portalContainer =
	session.open && plugin
		? ensurePluginPortalScope(plugin.id, styleRealmKey(...))
		: undefined;

// 打开前（trigger 点击 / 正文挂载且未让位）
claimPluginPortalTarget(plugin.id, styleRealmKey(...));

<Drawer container={portalContainer} ...>
	<PluginHostPage part="drawer" />
</Drawer>
```

关闭或卸载时 `clearPluginPortalClaim`。让位（conceal）时不清列表层认领，避免正文被挪进详解层后整棵卸载。`ensurePluginPortalScope` 固定返回该插件自己的 scope，让位后再画仍挂在原处。

### 6.7 哪些节点不收编

- 已在某个 `data-mf-portal-scope` 内
- Host 自己的 `data-mf-host-portal` / sonner toaster
- `data-mf-portal-stamp` 节点
- script / style / link / meta / noscript / template / base

---

## 7. 两层合在一起的时序

```mermaid
sequenceDiagram
  autonumber
  participant Ensure as ensurePlugin / loadRemote
  participant Capture as 样式捕获短窗
  participant Head as document.head 劫持
  participant View as PluginView 挂载
  participant Portal as portal 收编

  Ensure->>Capture: beginPluginStyleCapture(claimUnmarked=true)
  Capture->>Head: head.appendChild 被劫持
  Head->>Head: 新 style/link → looksLikeRemoteStyle → transpile<br/>加 mf-iso 标记与 realm 前缀
  Ensure->>Capture: endCapture()
  Ensure->>View: 渲染 Remote
  View->>View: 根节点打 data-mf-plugin / data-mf-style-realm
  View->>Portal: attachPluginStyleIsolation(长窗 claimUnmarked=false)
  View->>Portal: Remote createPortal(body) → 改挂 portal-scope 并打 realm
  Note over View,Portal: 宿主抽屉打开时 claimPluginPortalTarget 认领浮层容器
```

```text
ensurePlugin → loadRemote
  ├─ beginPluginStyleCapture（短窗，claimUnmarked=true）
  │    head.appendChild 被劫持
  │    新 <style>/<link> → looksLikeRemoteStyle → transpile → /*mf-iso:3*/ + realm 前缀
  │    insertRule → transpileStyleRule
  └─ endCapture

PluginView 挂载
  ├─ 根节点 data-mf-plugin / data-mf-style-realm / data-plugin-root
  ├─ attachPluginStyleIsolation（长窗 claimUnmarked=false + portal bridge）
  └─ Remote 渲染；若 createPortal(body) → 被改挂到 portal-scope，并打 realm

HostPoint 开抽屉
  ├─ claimPluginPortalTarget
  ├─ Drawer container = portal-scope
  └─ 插件弹层 CSS 命中 [realm] 下的浮层节点
```

---

## 8. 读完自检

1. 为什么同 Remote 多 expose 共用一个 `entry:…` realm，而不是每个 pluginId 一个？
2. 挂载期为什么 `claimUnmarked: false`？
3. 抽屉若不 `claimPluginPortalTarget`，首帧弹层可能挂到哪里？
4. `html, body { height: 100% }` 被改写成什么后，为什么不会压垮 Host Toast？
5. 空 `<style>` 为什么不能在插入当下就认领？
6. `insertRule` 补丁在挂载长窗里如何给无标记 style 补上 owner？
7. 插件卸载时为什么要 `queueMicrotask` 再拆 portal scope？
