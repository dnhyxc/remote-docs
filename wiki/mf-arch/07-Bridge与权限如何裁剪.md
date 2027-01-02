# 打开黑盒③：Bridge 与权限如何裁剪

> **现行实现提示（2026-12-29 声明式接入重构）**：本章保留首版 `createFederation` / 手写 Router / `globalThis` 总线基线作对照；现行架构权威入口为 [17-声明式宿主接入重构](./17-声明式宿主接入重构.md)（`createFederationApp` 17 组分组字段、`<FederationAppProvider>`、`<PointSlot>`、实例级 `FederationInstanceContext` 与官方 preset），完整实现代码与逐行中文注释见 [声明式内核与自定义体系](../plugins/声明式内核与自定义体系.md)、[实例隔离与通信内核](../plugins/实例隔离与通信内核.md)、[声明式React绑定与预设](../plugins/声明式React绑定与预设.md)、[宿主声明式收口](../plugins/宿主声明式收口.md)、[联邦CLI与最小宿主](../plugins/联邦CLI与最小宿主.md)。凡与本章冲突，以 17 与当前源码为准。
>
> **本章迁移点**：按 `permissions` 冻结 `api` 的裁剪规则不变；门闩与总线已迁到实例 `FederationInstanceContext`（宿主恒为独立实例，旧 `instanceScope` 选项已删除），异步回调在注册时绑定实例。另：`api.channel` 现含 `get/set/on/watch/off/request/handle` 七个方法，`api.registerExtension` / `api.callCommand` 由宿主能力集恒定提供、不受 permissions 裁剪。

插件拿到的不是整个 Host，而是一份按 `permissions` 裁过、再深度冻结的 `api`。本文从「谁在何时调用 `createHostBridge`」写到「每个权限打开哪一扇门」，以及 iframe / Vue 如何复用同一份对象。

相关源码：

- `packages/federation-kit/src/bridge/createHostBridge.ts`
- `packages/federation-kit/src/host-api/deepFreeze.ts`
- `packages/federation-kit/src/host-api/EventBus.ts`
- `packages/federation-kit/src/react/PluginView.tsx`、`PluginViewInner.tsx`（`withLiveLocale` / `withLiveTheme`；原 `PluginHostView`）
- `packages/federation-kit/src/bridge/createVueHostBridge.tsx`
- `packages/federation-kit/src/bridge/attachIframeBridge.ts`
- `apps/frontend/src/federation/runtime/index.ts`（`capabilities` / `buildModules`）
- `apps/frontend/src/federation/capabilities/pluginWindow.ts`、`popoutSpec.ts`
- `apps/frontend/src/federation/points/api.ts`

---

## 0. 人话版

可以把 Bridge 想成「前台给你的工牌」：

- 清单上的 `permissions` 是你申请的权限。
- Host 的 `capabilities` 是大楼里实际接好的设备。
- 工牌上只印「申请了且大楼有」的那几项。
- 工牌本身被冻住，插件改不了结构。
- 语言和主题可以换：Host 另做一份新工牌，不改冻住的那张。

---

## 1. 这份对象在哪几次被造出来

`createHostBridge` 不是启动时造一次，而是跟插件加载状态走。

`runLoad`（`createPluginRuntime.ts`）里至少两次：

1. **进入 loading**：先造一份 bridge，UI 可以立刻显示「加载中」，此时 Remote 还没下载。
2. **activate 之前**：再造一份，把最新 `capabilities` 和清单里的 `permissions` 写进去，然后 `mod.activate?.(bridge.api)`。
3. **不可信插件**：`verifyPlugin` 通过后直接 `activated`，同样造一份 bridge；对方 JS 不进主站，iframe 通过 RPC 调这份 `api`。

`<PluginView>` 渲染时不再调用 `createHostBridge`，只在已有 bridge 上浅拷贝出 `liveBridge`。

调用方传入的 `navigate` 来自 `PluginManager` 的 `navigateImpl`，缺省才用 `capabilities.navigate`。本仓 `capabilities.navigate` 是 `window.location.assign(to)`，整页跳转，不走 React Router。

---

## 2. Host 先把设备接好：本仓 `capabilities`

来源：`apps/frontend/src/federation/runtime/index.ts`

`createFederation({ capabilities })` 在模块加载时把主站能力登记进 kit。此时**还没有**按插件裁剪。裁剪发生在 `createHostBridge`。

| 字段 | 本仓实现 | 作用 |
| --- | --- | --- |
| `getTheme` | `readHostChromeTheme()` | 读当前浅色/深色快照 |
| `getLocale` | `getActiveLocale()`，非 `en-US` 归 `zh-CN` | 读当前语言快照 |
| `navigate` | `window.location.assign` | 整页跳转 |
| `toast` | 主站 `Toast({ type, title })` | 插件 `ui.showToast` 的落地 |
| `http` | 主站 `http.get/post/put/delete` | 带登录态请求 |
| `speech` | `createSpeechApi` | 朗读 |
| `window` | `createPluginWindowApi` | 独立窗，内部再调 `acceptPopout` |
| `downloadBlob` | 包 Blob 后走 `downloadBlob` | 任务 id 带 `pluginId` |
| `pickLocalFiles` | `pickLocalFilesForPlugins` | Web / Tauri 选文件 |
| `readIconSvg` | `loadPluginIconMarkup` | 读图标 SVG |
| `setAppFullscreen` | 应用全屏 | 影院模式 |
| `buildModules` | 见第 5 节 | 按权限组装 `api.modules` |
| `onLocaleChange` | 订主站 `locale` 事件 | 插件卸载时解绑 |

kit 默认只补 `getTheme` / `getLocale` / `navigate`。`toast`、`http` 等缺省为 `undefined`，对应权限即使声明了也不会挂到 `api` 上。

---

## 3. `createHostBridge` 逐段

来源：`createHostBridge.ts`

```mermaid
flowchart TB
  Desc["已验证描述符 permissions / host"] --> Freeze["freezeCapabilities<br/>写入 CapabilitySnapshot"]
  Desc --> Allow["allow = new Set(permissions)"]
  Caps["宿主 capabilities<br/>toast / http / speech / window ..."] --> Merge{"allow.has(权限)<br/>且 capabilities 有实现?"}
  Allow --> Merge
  Merge -->|是| Field["挂对应 api 字段<br/>ui / http / channel / modules ..."]
  Merge -->|否| Skip["不挂该字段"]
  Base["基础字段<br/>theme / locale / event"] --> Api["api 对象"]
  Field --> Api
  Skip --> Api
  Api --> FreezeApi["deepFreeze(api)"]
  Freeze --> Guard["运行期门闩兜底<br/>allowsChannel / allowsTopic"]
  FreezeApi --> Out["HostBridgeProps<br/>{ api, plugin }"]
  Guard -. "越权写入拒绝" .-> Out
```

```ts
export function createHostBridge(
	d: PluginDescriptor,
	capabilities: HostCapabilities,
	navigate: (to: string) => void = capabilities.navigate,
): HostBridgeProps {
	// 权限集合：后面用 allow.has(...) 判断
	const allow = new Set(d.permissions);
	// 先挂人人都有的基础字段
	const api: Record<string, unknown> = {
		// 创建时主题快照；PluginView 可再浅拷贝热覆写
		theme: capabilities.getTheme(),
		locale: capabilities.getLocale(),
		// 事件按 pluginId 隔离，不会听到别的插件的 emit
		event: {
			on: (event: string, handler: (data?: unknown) => void) =>
				eventBus.on(d.id, event, handler),
			off: (event: string, handler: (data?: unknown) => void) =>
				eventBus.off(d.id, event, handler),
			emit: (event: string, data?: unknown) => eventBus.emit(d.id, event, data),
			// 仅当 permissions 含 event:topic 且 host.topics 非空时才展开 onTopic / offTopic
		},
		// 仅当 permissions 含 event:channel 时才挂 api.channel；host.channels 白名单由冻结快照裁决
	};

	// —— ui:toast：打开 UI 能力门 ——
	if (allow.has('ui:toast') && capabilities.toast) {
		const ui: Record<string, unknown> = {
			showToast: capabilities.toast,
		};
		// 以下都挂在 ui 下，复用同一权限门闩
		if (capabilities.setAppFullscreen) {
			ui.setAppFullscreen = capabilities.setAppFullscreen;
		}
		if (capabilities.downloadBlob) {
			// 注入 pluginId，Host 下载任务能按插件区分
			ui.downloadBlob = (options: {
				fileName: string;
				data: ArrayBuffer | Uint8Array;
				mimeType?: string;
			}) =>
				capabilities.downloadBlob!({
					...options,
					pluginId: d.id,
				});
		}
		if (capabilities.pickLocalFiles) {
			ui.pickLocalFiles = capabilities.pickLocalFiles;
		}
		if (capabilities.readIconSvg) {
			ui.readIconSvg = capabilities.readIconSvg;
		}
		api.ui = Object.freeze(ui);
	}

	// —— nav:subtree：只能在自己的 routePath 下跳 ——
	if (allow.has('nav:subtree')) {
		api.navigate = (to: string) => {
			if (!to.startsWith(d.routePath)) {
				throw new Error(`NAV_OUT_OF_SCOPE: ${to}`);
			}
			navigate(to);
		};
	}

	// —— http:plugin-api：带登录态的主站 http ——
	if (allow.has('http:plugin-api') && capabilities.http) {
		api.http = Object.freeze({ ...capabilities.http });
	}

	// —— ui:speech ——
	if (allow.has('ui:speech') && capabilities.speech) {
		api.speech = Object.freeze(capabilities.speech());
	}

	// —— ui:window：仅官方 + 规格合法 ——
	if (
		allow.has('ui:window') &&
		d.trust === 'first-party' &&
		capabilities.window
	) {
		const windowApi = capabilities.window(d);
		if (windowApi) api.window = windowApi;
	}

	// —— modules：优先 buildModules，否则按 modules:xxx 键匹配 ——
	if (capabilities.buildModules) {
		const built = capabilities.buildModules(allow, d, navigate);
		if (built && Object.keys(built).length > 0) {
			api.modules = Object.freeze(built);
		}
	} else {
		const modules: Record<string, unknown> = {};
		const hostMods = capabilities.modules ?? {};
		for (const [key, value] of Object.entries(hostMods)) {
			if (allow.has(`modules:${key}`)) {
				modules[key] = value;
			}
		}
		if (Object.keys(modules).length > 0) {
			api.modules = Object.freeze(modules);
		}
	}

	// 整棵树冻结，插件改 api.http = ... 会失败（严格模式抛错）
	return deepFreeze({
		api,
		plugin: {
			id: d.id,
			version: d.version,
			routePath: d.routePath,
		},
	}) as HostBridgeProps;
}
```

每一扇门都是 **权限字符串 ∩ Host 是否提供了对应 capability**。只满足一边，字段就不出现。插件访问 `api.http` 得到 `undefined`，调用会直接失败。

### 3.1 `nav:subtree` 为什么用 `startsWith`

`d.routePath` 来自注册表，例如 `/video-player`。插件只能跳到以该前缀开头的路径。跳 `/chat` 会抛 `NAV_OUT_OF_SCOPE`。这是字符串前缀，不是路由树匹配；注册表里的 `routePath` 必须写对。

### 3.2 `ui:toast` 为什么顺带挂下载、选文件、全屏

产品选择：能 Toast 就能用这些壳能力。它们仍要求 Host 提供了对应函数。`downloadBlob` 在包装时写入当前插件 `id`，主站下载任务 id 形如 `plugin-${pluginId}-${Date.now()}`。

### 3.3 `deepFreeze` 做什么

```ts
export function deepFreeze<T>(value: T): T {
	if (value === null || typeof value !== 'object' || Object.isFrozen(value)) {
		return value;
	}
	for (const key of Reflect.ownKeys(value as object)) {
		const child = (value as Record<PropertyKey, unknown>)[key];
		if (child && typeof child === 'object') {
			deepFreeze(child);
		}
	}
	return Object.freeze(value);
}
```

防止插件：`api.http = hacked` 或改 `plugin.id`。函数引用本身仍可调用。`api.ui` 在挂上之前已经 `Object.freeze`，再被 `deepFreeze` 走一遍。

---

## 4. 冻结之后，语言和主题怎么热更新

`createHostBridge` 里的 `theme` / `locale` 是**创建快照**。用户切主题时，不能改冻结对象。

`<PluginView>` 渲染前：

```ts
function withLiveLocale(
	bridge: HostBridgeProps,
	locale: HostLocale,
): HostBridgeProps {
	return {
		...bridge,
		api: {
			...bridge.api,
			locale,
		},
	};
}

function withLiveTheme(
	bridge: HostBridgeProps,
	theme: HostTheme,
): HostBridgeProps {
	return {
		...bridge,
		api: {
			...bridge.api,
			theme,
		},
	};
}
```

这是**新对象**：外层 `bridge` 和内层 `api` 都浅拷贝，只换 `locale` / `theme` 两个字段。冻结的原对象仍留在 `manager.get(id).bridge`。

同时 Host 会 `eventBus.emit(pluginId, 'locale', locale)` / `emit(..., 'theme', theme)`。插件若订阅了 `api.event`，也能收到。

Vue 桥另有一套：`bridgeRef.current` 是可变 bag，`useEffect` 里把最新 `props.api` 写回同一对象。Remote 用 `reactive(bridge)` 跟字段。详见 [10](./10-Vue挂载与iframe握手.md)。

---

## 5. 本仓 `buildModules`：扩展点怎么挂上去

来源：`runtime/index.ts`

```ts
buildModules: (allow, plugin, navigate) => {
	const modules: Record<string, unknown> = {};
	// 聊天：只开放打开会话，不整包暴露聊天模块
	if (allow.has('modules:chat')) {
		modules.openThread = (id: unknown) => {
			if (typeof id !== 'string') throw new Error('INVALID_THREAD_ID');
			// 走宿主路由守卫（createFederationRouter 受控注入 navigate），不再整页 location.assign
			navigate(`/chat/c/${id}`);
		};
	}
	// 扩展点：插件声明了 host.pointId，且 pointId 在 Host 目录里
	if (allow.has('modules:point')) {
		const pointId = plugin.host?.surface;
		const spec = pointId ? getHostPoint(pointId) : null;
		if (spec) modules.point = createPointApi(spec);
	}
	return Object.keys(modules).length > 0 ? modules : undefined;
},
```

`createPointApi`：

```ts
export function createPointApi(spec: HostPointSpec) {
	return Object.freeze({
		getContext: () => readContext(spec.id),
		getPayload: (slot: string) => readPayload(spec.id, slot),
		subscribe: (listener: () => void) => subscribePoint(spec.id, listener),
		publishSignal: (name: string, value: unknown) =>
			publishSignal(spec.id, name, value),
		command: (name: string, arg: unknown) => runCommand(spec.id, name, arg),
	});
}
```

要点：

- 一个插件只拿到**自己 pointId** 对应的那一个点。`createPointApi` 闭包里的 `spec.id` 来自注册表 `host.pointId`，插件运行时改不了这个 id。
- `command` 第二个参数必传（无参传 `undefined`），避免漏参。
- `runCommand` 先查目录是否声明该命令名，再查是否已 bind 实现。
- 空对象时 `buildModules` 返回 `undefined`，`api.modules` 不出现。

扩展点会话与槽位见 [09](./09-扩展点从目录到上屏.md)。

---

## 6. 权限对照表（申请 → 实际挂载 → 拒绝时）

| 权限字符串 | 需要 Host 有什么 | 挂到哪里 | 没声明时 |
| --- | --- | --- | --- |
| （无） | — | `theme` `locale` `event` `plugin` | — |
| `ui:toast` | `capabilities.toast` | `api.ui.*` | `api.ui` 不存在 |
| `nav:subtree` | — | `api.navigate` | 不能 SPA/整页跳 |
| `http:plugin-api` | `capabilities.http` | `api.http` | 无 http |
| `ui:speech` | `capabilities.speech` | `api.speech` | 无朗读 |
| `ui:window` | `capabilities.window` + first-party + 合法 popout | `api.window` | 无独立窗 |
| `modules:point` | 目录有 `host.pointId` | `api.modules.point` | 无扩展点 API |
| `modules:chat` | — | `api.modules.openThread` | 无 |

当前清单举例：

| 插件 | permissions | 结果 |
| --- | --- | --- |
| `videoPlayer` | toast + nav | 能 Toast、在 `/video-player` 下跳 |
| `vocabDetail` | toast + http + point | 能请求后端、读词卡上下文、调 play |
| `learningNotes` | toast + nav + http + window | 还能开独立窗 |
| `untrustedDemo` | 仅 toast | iframe 只能 RPC Toast |
| `ebookTestBookInfo` | toast + point | 顶栏读 bookId，无 http |

---

## 7. EventBus 如何按插件隔离

来源：`EventBus.ts`

```ts
on(pluginId, event, handler) {
	const key = `${pluginId}:${event}`;
	// 登记 handler；同时记下该插件订过哪些 event 名
}
emit(pluginId, event, data?) {
	const set = this.listeners.get(`${pluginId}:${event}`);
	// 只调这一对的 handlers；单个 handler 抛错只打日志，不中断其它 handler
}
clearPlugin(pluginId) {
	// unload 时按 byPlugin 记下的 event 名，删掉该插件全部 key
}
```

Host 推语言：

```ts
eventBus.emit(pluginId, 'locale', locale);
```

插件侧：

```ts
api.event.on('locale', (next) => { /* 换文案 */ });
```

总线挂在 `globalThis`，kit 的 `.` 与 `./react` 两个打包入口共用一份。`unloadPlugin` 会 `eventBus.clearPlugin(id)`，避免卸载后 handler 还活着。

`on` / `off` / `emit` 始终挂上，键是 `pluginId:event`。宿主数据主题走另一张表：`onTopic` / `emitTopic`。只有清单同时声明 `event:topic` 和非空 `host.topics` 时，桥才挂这两个方法。为什么列表刷新不走 `point.subscribe`、也不在保存函数里 `emit`，见 [11](./11-宿主数据主题如何投递.md)。

命名通道走 `api.channel`。清单声明 `event:channel` 时，桥挂 `get` / `set` / `on` / `off` / `request` / `handle`；每个方法先过 `capabilityGate.allowsChannel`。`host.channels` 是唯一白名单，空集即拒绝所有通道；受限名会展开成「短名 + `pluginId.短名`」一起拒绝。首版对照见 [12](./12-主子全局通道如何投递.md)，现行原理与逐逻辑拆解见 [13](./13-全局通信实现原理与统一门面.md)、[14](./14-全局通信逐逻辑拆解.md)。

---

## 8. iframe RPC 如何复用同一套权限

不可信插件不拿 `api` 对象。Host 在 `attachIframeBridge` 里用 `dispatchRpc` **直接调** `bridge.api` 上已有的方法：

| RPC 方法名 | 实际调用 | 没挂对应字段时 |
| --- | --- | --- |
| `http.get/post/put/delete` | `api.http.*` | `HTTP_DENIED` |
| `ui.showToast` | `api.ui.showToast` | `UI_DENIED` |
| `ui.downloadBlob` | `api.ui.downloadBlob` | `UI_DENIED` |
| `ui.pickLocalFiles` | `api.ui.pickLocalFiles` | `UI_DENIED` |
| `event.onTopic` / `event.offTopic` | 桥上的 `api.event.onTopic`；成功后宿主用 `type: "topic"` 把信封推回 iframe | 桥上没有 `onTopic` 时 `EVENT_TOPIC_DENIED`；主题名为空时 `INVALID_TOPIC` |
| `channel.on` / `channel.off` | 桥上的 `api.channel.on(..., true, opts)`；由 `ChannelBus` replay 在实例绑定回调里回放快照并用 `type: "channel"` 推回 iframe | 桥上没有 `channel` 时 `CHANNEL_DENIED`；通道名为空时 `INVALID_CHANNEL` |
| `channel.set` / `channel.get` | `api.channel.set` / `get` | 桥上没有 `channel` 时 `CHANNEL_DENIED` |
| 其它 | 先查 `extraRpc` | 否则 `UNKNOWN_RPC` |

因此不可信插件即使伪造 RPC 方法名，也调不到未授权能力。本仓额外 RPC（ebook.*）读的是 `bridge.api.modules.point`；对方没有 `modules:point` 时 point 为 null，调用安全返回。

握手时序见 [10](./10-Vue挂载与iframe握手.md)。

---

## 9. 独立窗 API 为什么还能再挡一层

即使 `createHostBridge` 看到 `ui:window` 且 `trust === 'first-party'`，仍会调用 `capabilities.window(d)`。本仓实现先跑 `acceptPopout`：

来源：`popoutSpec.ts`

1. `trust` 必须 `first-party`。
2. `permissions` 必须含 `ui:window`。
3. `id` 匹配 `^[A-Za-z0-9_-]{1,64}$`。
4. `popout.label` 匹配 `^[a-z0-9-]{1,64}$`。
5. `popout.path` 必须以 `/` 开头，不能 `//`、`..`、`?`、`#`。
6. 宽高必须是有限数字，再夹到 480–1600 / 360–1200。

任一条失败 → `acceptPopout` 返回 `null` → `capabilities.window(d)` 返回 `null` → Bridge **不挂** `api.window`。

规格只认注册表。插件运行时调用 `api.window.open` 时，Host 仍按缓存/清单里的 `popout` 开窗，插件改不了宽高。

---

## 10. 完整调用链（可信 React 插件第一次 activate）

```text
ensurePlugin
  → runLoad
      → createHostBridge（loading 占位）
      → createHostBridge（loading placeholder，先写一份快照）
      → verifyPlugin（在 loadRemoteApp 之前；失败即总线回收占位门闩）
      → createHostBridge（正式桥，覆盖快照）
          → capabilityGate.set(id, freezeCapabilities(d))
          → allow = Set(permissions)
          → 挂 theme/locale/event
          → 有 event:topic 且 host.topics 非空时再挂 onTopic / offTopic
          → 有 event:channel 时再挂 api.channel（六个方法均先过 allowsChannel）
          → 按权限挂 ui / navigate / http / speech / window
          → buildModules(allow, descriptor, navigate)
          → deepFreeze({ api, plugin })
      → registerRemote + loadRemoteApp（建桥之后）
      → mod.activate(bridge.api)
PluginView 渲染
  → withLiveLocale / withLiveTheme 浅拷贝
  → <RemoteComp api={liveBridge.api} plugin={...} />
```

---

## 11. 读完自检

1. 插件声明了 `http:plugin-api` 但 Host 没传 `capabilities.http`，结果是什么？
2. 为什么 `downloadBlob` 要 Host 注入 `pluginId`？
3. `modules:point` 的 surface 从哪来？插件能指定别人的 surface 吗？
4. Bridge 冻结后，`<PluginView>` 如何更新 locale？
5. `createHostBridge` 在一次成功加载里会被调用几次？各发生在什么状态？
6. iframe 调 `http.get` 时，权限检查发生在 RPC 层还是 `api.http` 是否存在？
7. 清单没有 `event:topic` 时，`api.event.onTopic` 是什么？主题投递见 [11](./11-宿主数据主题如何投递.md)。
8. 清单没有 `event:channel` 时，`api.channel` 是什么？声明了 `event:channel` 但 `host.channels` 为空时又如何？现行答案见 [15](./15-全局通信治理与接入落地.md)，首版对照见 [12](./12-主子全局通道如何投递.md)。
