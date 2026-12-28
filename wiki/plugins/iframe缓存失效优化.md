# iframe 插件入口缓存失效优化

> **文档角色**：记录提交 `eb67c701`「优化微前端 iframe 接入时的缓存问题」的实现细节，含改动前/后成对完整符号与逐行中文注释。trusted MF 侧的 `version@manifestHash` 方案见 [插件入口缓存失效.md](./插件入口缓存失效.md)；本轮同批次的主题对比度视觉调整见 [../ui/主题对比度调整.md](../ui/主题对比度调整.md)；现行信任锚见 [准入契约签名.md](./准入契约签名.md)。
>
> **改动前基线**：`HEAD~1`（本次提交前）。本轮 8 个文件里 `latest.json` / `tauri.conf.json` 为版本号配套，`tsconfig.tsbuildinfo` 为构建产物，不展开代码。

---

## 1. 背景与目标

trusted MF 插件已用 `version@manifestHash` 破缓存：Host 拉取 Remote 自有 `mf-manifest.json`，拿正文内容哈希作为 bust，`registerRemote` 直连 `remoteEntry.js?v=`。但 `untrusted` iframe 插件走的是另一条路径——`resolvePluginBust` 直接返回 `pluginBust(meta)`（仅 version），`PluginHostView` 把 `iframeUrl` 原样塞给 `<iframe src>`。

这带来两个问题：

- **发新版不生效**：子应用重新发布后 `index.html` 里 content-hash 资源名变了，但 iframe 的 `src` 是固定地址，浏览器 / WKWebView 对固定 HTML 强缓存，桌面端继续跑旧页面。
- **桥接握手被吞**：即使 bust 变了，React 复用同一个 `<UntrustedIframe>` 节点，`readyAcked` 仍为 true，新的 `ready` 握手被忽略，插件表现为「打开了但没内容」。

本轮把 untrusted 分支也纳入「Remote 自有静态资源内容指纹」体系，并让 bust 变化时整块 iframe 重挂。

## 2. 改动范围

| 路径 | 角色 |
| --- | --- |
| `packages/federation-kit/src/mf/mf.ts` | 🆕 `fetchIframeBuildId`；`resolvePluginBust` 的 untrusted 分支改为 `version@iframeHtmlHash`，跨域失败回退 version-only |
| `packages/federation-kit/src/react/PluginHostView.tsx` | 引入 `withBust`；`UntrustedIframe` 加 `key={pluginId}:{bust}` 与 `src={withBust(src, bust)}` |
| `apps/frontend/latest.json`、`src-tauri/tauri.conf.json` | 桌面端版本 1.0.244 → 1.0.245 / 1.0.246 配套 |

## 3. 实现思路

1. **同一套指纹策略**：`fetchIframeBuildId` 与 `fetchManifestMeta` 一样用 `withBust(url, t${Date.now()})` + `cache: 'no-store'` 击穿 WKWebView 强缓存，再对 HTML 正文做 `hashText`。
2. **优先真实地址**：`untrusted` 用 `iframeUrl?.trim() || entry?.trim()`；`iframeUrl` 才是实际渲染的页面，`entry` 在 dev HTML 场景下只是占位。
3. **失败不致命**：跨域 iframe 可能未开 CORS，拉取失败时 `console.warn` 并回退 `pluginBust(meta)`（version-only），避免联网抖动让整个插件不可用。
4. **key 带 bust 强制重挂**：`key={pluginId}:{bust}` 让 React 在指纹变化时卸载旧节点，触发 cleanup（`about:blank` + detach bridge）并新建 `readyAcked=false` 的桥接。
5. **src 再带 `?v=`**：`withBust(src, bust)` 击穿浏览器 / WKWebView 对固定 HTML 的强缓存，与 key 的重挂形成双保险。
6. **不碰 registry**：两者都从 Remote 自己的静态资源算指纹，发布者只更新自己域名上的文件，Host 无需改清单，`updatedAt` 也不参与。

### 3.1 主流程图：untrusted 插件发布后的 bust 计算

```mermaid
flowchart TD
  Start(["进入 untrusted 插件"]) --> Pick{"有 iframeUrl?"}
  Pick -->|是| Src["src = iframeUrl.trim()"]
  Pick -->|否| Alt["src = entry.trim()"]
  Alt --> Empty{"src 为空?"}
  Empty -->|是| VerOnly(["回退 version-only"])
  Src --> Fetch["fetchIframeBuildId(src) 🆕"]
  Alt --> Fetch
  Fetch --> BustUrl["withBust + no-store 击穿强缓存"]
  BustUrl --> Ok{"拉取成功?"}
  Ok -->|是| Hash["hashText(HTML 正文)"]
  Ok -->|否| Warn["console.warn + 回退 version-only"]
  Hash --> Bust["pluginBust(meta, buildId) 🆕"]
  Bust --> Key["key = pluginId:bust 🆕"]
  Key --> Render["src = withBust(src, bust) 🆕"]
  Render --> End(["重挂 iframe 并重建桥接"])
  Warn --> VerOnly
```

**读图要点**：指纹完全来自 Remote 的 HTML 正文，失败路径保守回退而不是让插件不可用；bust 同时驱动 React key 与 src 查询参数，前者解决握手状态残留，后者解决静态资源强缓存。

### 3.2 时序图：发布新产物到 iframe 重挂

```mermaid
sequenceDiagram
  participant Pub as 子应用发布
  participant Host as resolvePluginBust
  participant View as PluginHostView
  participant If as UntrustedIframe
  Pub->>Pub: 覆盖同路径 index.html
  Note right of Pub: content-hash 资源名变化<br/>registry 不需要改
  Host->>Host: fetchIframeBuildId(src)
  Note right of Host: 时间戳 + no-store<br/>hashText(HTML) 得到新 buildId
  Host-->>View: loaded.bust = version@iframeHtmlHash
  View->>If: key 变化 → 卸载旧节点
  Note right of If: cleanup: about:blank<br/>detach bridge, readyAcked=false
  View->>If: 以 withBust(src, bust) 新建节点
  If-->>View: ready 握手重新生效
```

**读图要点**：`readyAcked` 是旧节点上的桥接状态，只有 key 变化触发整块重挂才能清空；单纯改 src 不足以让握手重新生效。

## 4. 关键代码对比与注释

### 4.1 `resolvePluginBust` 与新增 `fetchIframeBuildId`（`packages/federation-kit/src/mf/mf.ts`）

**对比范围**：`fetchEntryBuildId` 之后的 `resolvePluginBust` 全函数；改动后额外包含新增的 `fetchIframeBuildId` 全函数（基线中不存在）。
**改动前** · `packages/federation-kit/src/mf/mf.ts`（基线 HEAD~1，约 L148–L161）

```typescript
	// 计算并保存 该值，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
	const { buildId } = await fetchManifestMeta(entry);
	// 返回 buildId，把当前计算结果交给调用方，作为后续验签或写回的输入
	return buildId;
}

// 源码自带注释：说明「trusted MF：version@manifestHash；untrusted：仅 ve」
/** trusted MF：version@manifestHash；untrusted：仅 version（iframe 不走 MF entry） */
// 导出该符号，供宿主、后端或脚本复用同一份契约规则，避免各处复制实现；声明为 export async function resolvePluginBust(
export async function resolvePluginBust(
	// 写入 meta 字段，作为 本轮签名与验签链路 的输入或输出，保证对象结构与对端口径一致
	meta: Pick<PluginDescriptor, 'version' | 'entry' | 'trust'>,
// 开启 ): Promise<string> { 这一层结构，为后续字段/语句提供明确作用域
): Promise<string> {
	// 判定 (meta.trust === 'untrusted')，据此决定是否继续当前分支，避免异常或越权状态被放行
	if (meta.trust === 'untrusted') {
		// 返回 pluginBust(meta)，把当前计算结果交给调用方，作为后续验签或写回的输入
		return pluginBust(meta);
	}
	// 计算并保存 该值，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
	const { buildId } = await fetchManifestMeta(meta.entry);
	// 返回 pluginBust(meta, buildId)，把当前计算结果交给调用方，作为后续验签或写回的输入
	return pluginBust(meta, buildId);
}
```
**改动后** · `packages/federation-kit/src/mf/mf.ts`（当前源码，约 L148–L193）

```typescript
	// 计算并保存 该值，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
	const { buildId } = await fetchManifestMeta(entry);
	// 返回 buildId，把当前计算结果交给调用方，作为后续验签或写回的输入
	return buildId;
}

// 源码自带注释：说明「」
/**
 // 源码自带注释：说明「拉取不可信 iframe 的入口 HTML，用内容指纹做 bust。」
 * 拉取不可信 iframe 的入口 HTML，用内容指纹做 bust。
 // 源码自带注释：说明「与 fetchManifestMeta 同一套策略：时间戳 + no-store 击穿 WK」
 * 与 fetchManifestMeta 同一套策略：时间戳 + no-store 击穿 WKWebView / 浏览器强缓存。
 // 源码自带注释：说明「子应用重新发布后 index.html 里引用的 content-hash 资源名会变化，指」
 * 子应用重新发布后 index.html 里引用的 content-hash 资源名会变化，指纹随之变化，
 // 源码自带注释：说明「Host 无需改 registry 即可感知新版本。」
 * Host 无需改 registry 即可感知新版本。
 // 源码自带注释：说明「」
 */
// 开启 async function fetchIframeBuildId(url: s 这一层结构，为后续字段/语句提供明确作用域
async function fetchIframeBuildId(url: string): Promise<string> {
	// 计算并保存 res，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
	const res = await fetch(withBust(url, `t${Date.now()}`), {
		// 写入 cache 字段，作为 本轮签名与验签链路 的输入或输出，保证对象结构与对端口径一致
		cache: 'no-store',
	});
	// 旧版拉取失败也归入完整性错误
	if (!res.ok) {
		// 抛出异常并说明 new Error(`iframe buildId ${res.stat，让失败在调用链上显式暴露而不是留下不可信的清单
		throw new Error(`iframe buildId ${res.status}: ${url}`);
	}
	// 返回 hashText(await res.text())，把当前计算结果交给调用方，作为后续验签或写回的输入
	return hashText(await res.text());
}

// 源码自带注释：说明「」
/**
 // 源码自带注释：说明「trusted MF：version@manifestHash；untrusted：vers」
 * trusted MF：version@manifestHash；untrusted：version@iframeHtmlHash。
 // 源码自带注释：说明「两者都从 Remote 自己的静态资源算指纹，不走 registry.updatedAt。」
 * 两者都从 Remote 自己的静态资源算指纹，不走 registry.updatedAt。
 // 源码自带注释：说明「」
 */
// 导出该符号，供宿主、后端或脚本复用同一份契约规则，避免各处复制实现；声明为 export async function resolvePluginBust(
export async function resolvePluginBust(
	// 写入 meta 字段，作为 本轮签名与验签链路 的输入或输出，保证对象结构与对端口径一致
	meta: Pick<PluginDescriptor, 'version' | 'entry' | 'trust' | 'iframeUrl'>,
// 开启 ): Promise<string> { 这一层结构，为后续字段/语句提供明确作用域
): Promise<string> {
	// 判定 (meta.trust === 'untrusted')，据此决定是否继续当前分支，避免异常或越权状态被放行
	if (meta.trust === 'untrusted') {
		// 计算并保存 src，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
		const src = meta.iframeUrl?.trim() || meta.entry?.trim();
		// 判定 (!src) return pluginBust(meta);，据此决定是否继续当前分支，避免异常或越权状态被放行
		if (!src) return pluginBust(meta);
		// 把可能失败的计算包进 try，统一转成可诊断的失败结果，避免中断整批插件加载
		try {
			// 源码自带注释：说明「跨域 iframe 可能未开 CORS（如第三方页面），拉不到时退回 version-onl」
			// 跨域 iframe 可能未开 CORS（如第三方页面），拉不到时退回 version-only，
			// 源码自带注释：说明「避免联网抖动直接让整个插件不可用；有 CORS 时则每次进插件都校验一次 HTML。」
			// 避免联网抖动直接让整个插件不可用；有 CORS 时则每次进插件都校验一次 HTML。
			// 计算并保存 buildId，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
			const buildId = await fetchIframeBuildId(src);
			// 返回 pluginBust(meta, buildId)，把当前计算结果交给调用方，作为后续验签或写回的输入
			return pluginBust(meta, buildId);
		// 把可能失败的计算包进异常边界，保证失败可转成确定结果而不是让整批插件加载中断
		} catch (e) {
			// 执行 console.warn(，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
			console.warn(
				// 传入字面量常量 `[federation-kit] iframe buildId f，作为上一行调用/赋值的输入，保证签名与验签使用的参数口径一致
				`[federation-kit] iframe buildId failed, fallback to version: ${src}`,
				// 执行 e,，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
				e,
			);
			// 返回 pluginBust(meta)，把当前计算结果交给调用方，作为后续验签或写回的输入
			return pluginBust(meta);
		}
	}
	// 计算并保存 该值，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
	const { buildId } = await fetchManifestMeta(meta.entry);
	// 返回 pluginBust(meta, buildId)，把当前计算结果交给调用方，作为后续验签或写回的输入
	return pluginBust(meta, buildId);
}
```
**变更摘要**：基线 untrusted 分支直接 `return pluginBust(meta)`；改动后先取 `iframeUrl` / `entry`，用 `fetchIframeBuildId` 算 HTML 指纹再做 `pluginBust(meta, buildId)`，异常时告警并回退 version-only。`Pick` 类型新增 `iframeUrl`。
### 4.2 `PluginHostView` 的 untrusted 分支（`packages/federation-kit/src/react/PluginHostView.tsx`）

**对比范围**：import 区与 `loaded.status === 'activated'` 下 untrusted 分支的完整片段（摘录，前后切口对称）。
**改动前** · `packages/federation-kit/src/react/PluginHostView.tsx`（基线 HEAD~1，约 L13–L19）

```typescript
// 引入 } from '../bridge/attachIframeBridge';，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
} from '../bridge/attachIframeBridge';
// 引入 import type { HostTheme } from '../config/ty，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
import type { HostTheme } from '../config/types';
// 引入 import { eventBus } from '../host-api/EventB，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
import { eventBus } from '../host-api/EventBus';
// 引入 import type { PluginManager } from '../runti，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
import type { PluginManager } from '../runtime/createPluginRuntime';
// 引入 import { attachPluginStyleIsolation, styleRe，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
import { attachPluginStyleIsolation, styleRealmKey } from '../style-isolation';
// 引入 import type { HostBridgeProps, HostLocale, L，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
import type { HostBridgeProps, HostLocale, LoadedPlugin } from '../types';

```
**改动后** · `packages/federation-kit/src/react/PluginHostView.tsx`（当前源码，约 L13–L20）

```typescript
// 引入 } from '../bridge/attachIframeBridge';，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
} from '../bridge/attachIframeBridge';
// 引入 import type { HostTheme } from '../config/ty，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
import type { HostTheme } from '../config/types';
// 引入 import { eventBus } from '../host-api/EventB，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
import { eventBus } from '../host-api/EventBus';
// 引入 import { withBust } from '../mf/mf';，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
import { withBust } from '../mf/mf';
// 引入 import type { PluginManager } from '../runti，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
import type { PluginManager } from '../runtime/createPluginRuntime';
// 引入 import { attachPluginStyleIsolation, styleRe，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
import { attachPluginStyleIsolation, styleRealmKey } from '../style-isolation';
// 引入 import type { HostBridgeProps, HostLocale, L，把所需能力接入本模块，保持签名侧与验签侧引用同一份实现
import type { HostBridgeProps, HostLocale, LoadedPlugin } from '../types';

```
**改动前** · `packages/federation-kit/src/react/PluginHostView.tsx`（基线 HEAD~1，约 L253–L272）

```typescript
	// 判定 (loaded?.status === 'activated')，据此决定是否继续当前分支，避免异常或越权状态被放行
	if (loaded?.status === 'activated') {
		// 判定 (loaded.meta.trust === 'untrusted')，据此决定是否继续当前分支，避免异常或越权状态被放行
		if (loaded.meta.trust === 'untrusted') {
			// 计算并保存 src，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
			const src = loaded.meta.iframeUrl?.trim();
			// 缺少 iframeUrl 时无法建立隔离 iframe，直接拒绝
			if (!src) {
				// 返回 wrap(，把当前计算结果交给调用方，作为后续验签或写回的输入
				return wrap(
					// 执行 slots?.missingIframeUrl?.({ pluginId }) ?? (，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
					slots?.missingIframeUrl?.({ pluginId }) ?? (
						// 执行 <div>missing iframeUrl: {pluginId}</div>，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
						<div>missing iframeUrl: {pluginId}</div>
					),
				);
			}
			// 计算并保存 body，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
			const body = (
				// 执行 <UntrustedIframe，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
				<UntrustedIframe
					// 执行 pluginId={pluginId}，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
					pluginId={pluginId}
					// 执行 src={src}，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
					src={src}
					// 执行 bridge={loaded.bridge}，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
					bridge={loaded.bridge}
					// 执行 iframeBridge={iframeBridge}，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
					iframeBridge={iframeBridge}
				// 执行 />，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
				/>
			);
			// 返回 wrap(Bound ? <Bound pluginId={pluginId}>{bod，把当前计算结果交给调用方，作为后续验签或写回的输入
			return wrap(Bound ? <Bound pluginId={pluginId}>{body}</Bound> : body);
		}
```
**改动后** · `packages/federation-kit/src/react/PluginHostView.tsx`（当前源码，约 L254–L278）

```typescript
	// 判定 (loaded?.status === 'activated')，据此决定是否继续当前分支，避免异常或越权状态被放行
	if (loaded?.status === 'activated') {
		// 判定 (loaded.meta.trust === 'untrusted')，据此决定是否继续当前分支，避免异常或越权状态被放行
		if (loaded.meta.trust === 'untrusted') {
			// 计算并保存 src，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
			const src = loaded.meta.iframeUrl?.trim();
			// 缺少 iframeUrl 时无法建立隔离 iframe，直接拒绝
			if (!src) {
				// 返回 wrap(，把当前计算结果交给调用方，作为后续验签或写回的输入
				return wrap(
					// 执行 slots?.missingIframeUrl?.({ pluginId }) ?? (，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
					slots?.missingIframeUrl?.({ pluginId }) ?? (
						// 执行 <div>missing iframeUrl: {pluginId}</div>，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
						<div>missing iframeUrl: {pluginId}</div>
					),
				);
			}
			// 计算并保存 bust，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
			const bust = loaded.bust ?? '';
			// 计算并保存 body，作为 本轮签名与验签链路 的中间结果，避免重复取值或重复计算
			const body = (
				// 源码自带注释：说明「key 带 bust：子应用重新发布后整块 UntrustedIframe 重挂，」
				// key 带 bust：子应用重新发布后整块 UntrustedIframe 重挂，
				// 源码自带注释：说明「触发 cleanup（about:blank + detach bridge）并新建 rea」
				// 触发 cleanup（about:blank + detach bridge）并新建 readyAcked=false 的桥接，
				// 源码自带注释：说明「避免复用旧 iframe 时 ready 握手被 readyAcked 吞掉；」
				// 避免复用旧 iframe 时 ready 握手被 readyAcked 吞掉；
				// 源码自带注释：说明「src 再带 ?v= 击穿浏览器 / WKWebView 对固定 HTML 的强缓存。」
				// src 再带 ?v= 击穿浏览器 / WKWebView 对固定 HTML 的强缓存。
				// 执行 <UntrustedIframe，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
				<UntrustedIframe
					// 执行 key={`${pluginId}:${bust}`}，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
					key={`${pluginId}:${bust}`}
					// 执行 pluginId={pluginId}，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
					pluginId={pluginId}
					// 执行 src={withBust(src, bust)}，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
					src={withBust(src, bust)}
					// 执行 bridge={loaded.bridge}，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
					bridge={loaded.bridge}
					// 执行 iframeBridge={iframeBridge}，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
					iframeBridge={iframeBridge}
				// 执行 />，构成 本轮签名与验签链路 的一步，保证前后端口径逐字一致
				/>
			);
			// 返回 wrap(Bound ? <Bound pluginId={pluginId}>{bod，把当前计算结果交给调用方，作为后续验签或写回的输入
			return wrap(Bound ? <Bound pluginId={pluginId}>{body}</Bound> : body);
```
**变更摘要**：新增 `withBust` 导入；untrusted 分支读 `loaded.bust`，给 `UntrustedIframe` 加 `key={pluginId}:{bust}` 并把 `src` 换成 `withBust(src, bust)`，同时补上解释重挂与握手关系的源码注释。
## 5. 兼容性与影响

- **行为变化**：untrusted iframe 每次进入插件会多一次 HTML GET（带时间戳 + `no-store`）；有 CORS 时能感知子应用新版本，无 CORS 或网络异常时静默回退到旧的 version-only 行为，不影响可用性。
- **清单零改动**：bust 不由 `registry.updatedAt` 推导，发布者只覆盖自己域名上的静态资源，Host 不上架、不改清单。
- **桥接状态**：bust 变化会卸载并重建 iframe，`about:blank` cleanup 与 `detach bridge` 照常执行，避免 `readyAcked` 吞掉新握手；同一次会话内 bust 不变则节点稳定，不会反复重挂。
- **与准入契约的关系**：签名只覆盖授权字段，不覆盖产物 HTML 内容；本轮指纹变化不需要重签，二者互不干扰。

## 6. 回归建议

| 场景 | 期望 |
| --- | --- |
| 子应用覆盖同一 `iframeUrl` 发布新产物 | 指纹变化，插件打开即为新版本，桌面端不残留旧页面 |
| 第三方 iframe 未开 CORS | `console.warn` 后回退 version-only，插件仍可用 |
| 连续两次进入同一版本插件 | bust 不变，iframe 不重挂，握手状态不丢 |
| `iframeUrl` 缺省但 `entry` 存在 | 以 `entry` 作为指纹来源，不抛错 |
| 发布前后清单与签名 | 无需改动，`sign:plugins:check` 仍全绿 |

## 7. 相关源码路径

| 说明 | 路径 |
| --- | --- |
| 指纹与 bust 计算 | `packages/federation-kit/src/mf/mf.ts` |
| iframe 渲染与 key | `packages/federation-kit/src/react/PluginHostView.tsx` |
| trusted MF 既有方案 | [插件入口缓存失效.md](./插件入口缓存失效.md) |
| 桌面版本配套 | `apps/frontend/latest.json`、`apps/frontend/src-tauri/tauri.conf.json` |

---

（若与仓库最新源码不一致，以源码为准）

