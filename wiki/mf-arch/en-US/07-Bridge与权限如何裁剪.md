# Open the black box 3: how Bridge and permissions are trimmed

> **Current implementation note (2026-12-29 declarative integration refactor)**: This chapter preserves the first-generation `createFederation` / hand-written Router / `globalThis` bus baseline for comparison. The current architecture authority is [17-声明式宿主接入重构](./17-声明式宿主接入重构.md) (`createFederationApp`, `<FederationApp>`, `<PointSlot>`, instance-scoped `FederationInstanceContext` and official presets); full code with line-by-line Chinese comments is in [声明式内核与自定义体系](../../plugins/声明式内核与自定义体系.md), [实例隔离与通信内核](../../plugins/实例隔离与通信内核.md), [声明式React绑定与预设](../../plugins/声明式React绑定与预设.md), [宿主声明式收口](../../plugins/宿主声明式收口.md), and [联邦CLI与最小宿主](../../plugins/联邦CLI与最小宿主.md). Where they conflict with this chapter, chapter 17 and the current source win.
>
> **Migration in this chapter**: trimming and freezing `api` by `permissions` is unchanged; gates and buses now live in the instance `FederationInstanceContext` (the host is always an isolated instance; the legacy `instanceScope` option is gone) and async callbacks bind their instance at registration. Also: `api.channel` now exposes `get/set/on/watch/off/request/handle`, and `api.registerExtension` / `api.callCommand` are provided by the host capability set and never trimmed by permissions.

What a plugin receives is not the whole Host, but an `api` that has been trimmed by `permissions` and then deep-frozen. This chapter writes from “who calls `createHostBridge`, and when” through “which door each permission opens”, and how iframe / Vue reuse the same object.

Related source:

- `packages/federation-kit/src/bridge/createHostBridge.ts`
- `packages/federation-kit/src/host-api/deepFreeze.ts`
- `packages/federation-kit/src/host-api/EventBus.ts`
- `packages/federation-kit/src/react/PluginView.tsx` (`withLiveLocale` / `withLiveTheme`)
- `packages/federation-kit/src/bridge/createVueHostBridge.tsx`
- `packages/federation-kit/src/bridge/attachIframeBridge.ts`
- `apps/frontend/src/federation/runtime/index.ts` (`capabilities` / `buildModules`)
- `apps/frontend/src/federation/capabilities/pluginWindow.ts`, `popoutSpec.ts`
- `apps/frontend/src/federation/points/api.ts`

---

## 0. In plain language

You can think of the Bridge as “the badge the front desk gives you”:

- `permissions` on the manifest are the permissions you applied for.
- The Host’s `capabilities` are the devices actually wired in the building.
- The badge only prints the items that were “applied for and the building has”.
- The badge itself is frozen; the plugin cannot change its structure.
- Language and theme can change: the Host makes a new badge and does not alter the frozen one.

---

## 1. How many times this object is created

`createHostBridge` is not created once at startup; it follows plugin load state.

In `runLoad` (`createPluginRuntime.ts`) it happens at least twice:

1. **Entering loading**: create a bridge first, so the UI can immediately show “loading”; the Remote has not been downloaded yet.
2. **Before activate**: create another one, write in the latest `capabilities` and the manifest `permissions`, then `mod.activate?.(bridge.api)`.
3. **Untrusted plugin**: after `verifyPlugin` passes, go straight to `activated`, and also create a bridge; the other party’s JS does not enter the main site, and the iframe calls this `api` through RPC.

`PluginView` does not call `createHostBridge` at render time; it only shallow-copies a `liveBridge` from the existing bridge.

The `navigate` passed by the caller comes from `PluginManager`’s `navigateImpl`; only the default uses `capabilities.navigate`. This repository’s `capabilities.navigate` is `window.location.assign(to)`, a full-page jump that does not go through React Router.

---

## 2. The Host wires the devices first: this repository’s `capabilities`

Source: `apps/frontend/src/federation/runtime/index.ts`

`createFederation({ capabilities })` registers main-site capabilities into the kit at module load time. At this point they are **not yet** trimmed per plugin. Trimming happens in `createHostBridge`.

| Field | Implementation in this repository | Role |
| --- | --- | --- |
| `getTheme` | `readHostChromeTheme()` | Read the current light/dark snapshot |
| `getLocale` | `getActiveLocale()`, anything other than `en-US` maps to `zh-CN` | Read the current language snapshot |
| `navigate` | `window.location.assign` | Full-page jump |
| `toast` | Main-site `Toast({ type, title })` | Landing of plugin `ui.showToast` |
| `http` | Main-site `http.get/post/put/delete` | Requests with login state |
| `speech` | `createSpeechApi` | Speech |
| `window` | `createPluginWindowApi` | Standalone window; internally calls `acceptPopout` again |
| `downloadBlob` | Wrap Blob then go through `downloadBlob` | Task id includes `pluginId` |
| `pickLocalFiles` | `pickLocalFilesForPlugins` | Web / Tauri file picker |
| `readIconSvg` | `loadPluginIconMarkup` | Read icon SVG |
| `setAppFullscreen` | App fullscreen | Cinema mode |
| `buildModules` | See section 5 | Assemble `api.modules` by permission |
| `onLocaleChange` | Subscribe to the main-site `locale` event | Unbind when the plugin unloads |

The kit defaults only fill in `getTheme` / `getLocale` / `navigate`. `toast`, `http`, and similar default to `undefined`; even if the corresponding permission is declared, they will not be hung on `api`.

---

## 3. `createHostBridge` section by section

Source: `createHostBridge.ts`

```mermaid
flowchart TB
  Desc["Verified descriptor permissions / host"] --> Freeze["freezeCapabilities<br/>writes CapabilitySnapshot"]
  Desc --> Allow["allow = new Set(permissions)"]
  Caps["Host capabilities<br/>toast / http / speech / window ..."] --> Merge{"allow.has(permission)<br/>and capabilities provides it?"}
  Allow --> Merge
  Merge -->|Yes| Field["Attach api field<br/>ui / http / channel / modules ..."]
  Merge -->|No| Skip["Do not attach"]
  Base["Base fields<br/>theme / locale / event"] --> Api["api object"]
  Field --> Api
  Skip --> Api
  Api --> FreezeApi["deepFreeze(api)"]
  Freeze --> Guard["Runtime gate fallback<br/>allowsChannel / allowsTopic"]
  FreezeApi --> Out["HostBridgeProps<br/>{ api, plugin }"]
  Guard -. "reject over-privileged writes" .-> Out
```

```ts
export function createHostBridge(
	d: PluginDescriptor,
	capabilities: HostCapabilities,
	navigate: (to: string) => void = capabilities.navigate,
): HostBridgeProps {
	// Permission set: later judged with allow.has(...)
	const allow = new Set(d.permissions);
	// First hang the base fields everyone has
	const api: Record<string, unknown> = {
		// Theme snapshot at creation; PluginView can later shallow-copy and hot-overwrite
		theme: capabilities.getTheme(),
		locale: capabilities.getLocale(),
		// Events are isolated by pluginId; a plugin will not hear another plugin’s emit
		event: {
			on: (event: string, handler: (data?: unknown) => void) =>
				eventBus.on(d.id, event, handler),
			off: (event: string, handler: (data?: unknown) => void) =>
				eventBus.off(d.id, event, handler),
			emit: (event: string, data?: unknown) => eventBus.emit(d.id, event, data),
			// onTopic / offTopic are spread in only when permissions contain event:topic and host.topics is non-empty
		},
	};

	// —— ui:toast: open the UI capability door ——
	if (allow.has('ui:toast') && capabilities.toast) {
		const ui: Record<string, unknown> = {
			showToast: capabilities.toast,
		};
		// The following all hang under ui, reusing the same permission latch
		if (capabilities.setAppFullscreen) {
			ui.setAppFullscreen = capabilities.setAppFullscreen;
		}
		if (capabilities.downloadBlob) {
			// Inject pluginId, so Host download tasks can distinguish by plugin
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

	// —— nav:subtree: can only jump under its own routePath ——
	if (allow.has('nav:subtree')) {
		api.navigate = (to: string) => {
			if (!to.startsWith(d.routePath)) {
				throw new Error(`NAV_OUT_OF_SCOPE: ${to}`);
			}
			navigate(to);
		};
	}

	// —— http:plugin-api: main-site http with login state ——
	if (allow.has('http:plugin-api') && capabilities.http) {
		api.http = Object.freeze({ ...capabilities.http });
	}

	// —— ui:speech ——
	if (allow.has('ui:speech') && capabilities.speech) {
		api.speech = Object.freeze(capabilities.speech());
	}

	// —— ui:window: official + valid spec only ——
	if (
		allow.has('ui:window') &&
		d.trust === 'first-party' &&
		capabilities.window
	) {
		const windowApi = capabilities.window(d);
		if (windowApi) api.window = windowApi;
	}

	// —— modules: prefer buildModules, otherwise match by modules:xxx keys ——
	if (capabilities.buildModules) {
		const built = capabilities.buildModules(allow, d);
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

	// Freeze the whole tree; a plugin assigning api.http = ... fails (throws in strict mode)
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

Every door is **permission string ∩ whether the Host provided the corresponding capability**. If only one side is satisfied, the field does not appear. A plugin accessing `api.http` gets `undefined`, and a call fails immediately.

### 3.1 Why `nav:subtree` uses `startsWith`

`d.routePath` comes from the registry, for example `/video-player`. The plugin can only jump to paths that start with that prefix. Jumping to `/chat` throws `NAV_OUT_OF_SCOPE`. This is a string prefix, not route-tree matching; `routePath` in the registry must be written correctly.

### 3.2 Why `ui:toast` also hangs download, file picker, and fullscreen

Product choice: if you can Toast, you can use these shell capabilities. They still require the Host to have provided the corresponding functions. `downloadBlob` writes the current plugin `id` when wrapping; the main-site download task id looks like `plugin-${pluginId}-${Date.now()}`.

### 3.3 What `deepFreeze` does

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

Prevents a plugin from doing `api.http = hacked` or changing `plugin.id`. Function references themselves can still be called. `api.ui` is already `Object.freeze`d before it is hung, then walked again by `deepFreeze`.

---

## 4. After freeze, how language and theme hot-update

`theme` / `locale` in `createHostBridge` are a **creation snapshot**. When the user switches theme, the frozen object cannot be mutated.

Before `PluginView` renders:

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

This is a **new object**: both the outer `bridge` and the inner `api` are shallow-copied, and only the two fields `locale` / `theme` are replaced. The frozen original object still lives at `manager.get(id).bridge`.

At the same time the Host will `eventBus.emit(pluginId, 'locale', locale)` / `emit(..., 'theme', theme)`. If the plugin subscribed to `api.event`, it can also receive them.

The Vue bridge has another set: `bridgeRef.current` is a mutable bag, and `useEffect` writes the latest `props.api` back onto the same object. The Remote uses `reactive(bridge)` to follow the fields. Details in [10](./10-Vue挂载与iframe握手.md).

---

## 5. This repository’s `buildModules`: how extension points are hung on

Source: `runtime/index.ts`

```ts
buildModules: (allow, plugin) => {
	const modules: Record<string, unknown> = {};
	// Chat: only open opening a conversation; do not expose the whole chat module
	if (allow.has('modules:chat')) {
		modules.openThread = (id: unknown) => {
			if (typeof id !== 'string') throw new Error('INVALID_THREAD_ID');
			window.location.assign(`/chat/c/${id}`);
		};
	}
	// Extension point: the plugin declared host.pointId, and the surface is in the Host catalog
	if (allow.has('modules:point')) {
		const pointId = plugin.host?.surface;
		const spec = pointId ? getHostPoint(pointId) : null;
		if (spec) modules.point = createPointApi(spec);
	}
	return Object.keys(modules).length > 0 ? modules : undefined;
},
```

`createPointApi`:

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

Key points:

- A plugin only gets the one point that matches **its own surface**. `spec.id` in the `createPointApi` closure comes from the registry `host.pointId`; the plugin cannot change this id at runtime.
- The second argument of `command` is required (pass `undefined` when there is no arg), to avoid a missing argument.
- `runCommand` first checks whether the catalog declared that command name, then checks whether an implementation is already bound.
- When the object is empty, `buildModules` returns `undefined`, and `api.modules` does not appear.

Extension-point sessions and slots are in [09](./09-扩展点从目录到上屏.md).

---

## 6. Permission mapping (apply → actually hung → when denied)

| Permission string | What the Host must have | Hung where | When not declared |
| --- | --- | --- | --- |
| (none) | — | `theme` `locale` `event` `plugin` | — |
| `ui:toast` | `capabilities.toast` | `api.ui.*` | `api.ui` does not exist |
| `nav:subtree` | — | `api.navigate` | Cannot SPA / full-page jump |
| `http:plugin-api` | `capabilities.http` | `api.http` | No http |
| `ui:speech` | `capabilities.speech` | `api.speech` | No speech |
| `ui:window` | `capabilities.window` + first-party + valid popout | `api.window` | No standalone window |
| `modules:point` | Catalog has `host.pointId` | `api.modules.point` | No extension-point API |
| `modules:chat` | — | `api.modules.openThread` | None |

Examples from the current manifest:

| Plugin | permissions | Result |
| --- | --- | --- |
| `videoPlayer` | toast + nav | Can Toast, can jump under `/video-player` |
| `vocabDetail` | toast + http + point | Can request the backend, read vocab-card context, call play |
| `learningNotes` | toast + nav + http + window | Can also open a standalone window |
| `untrustedDemo` | toast only | iframe can only RPC Toast |
| `ebookTestBookInfo` | toast + point | Toolbar reads bookId, no http |

---

## 7. How EventBus isolates by plugin

Source: `EventBus.ts`

```ts
on(pluginId, event, handler) {
	const key = `${pluginId}:${event}`;
	// Register the handler; also record which event names this plugin subscribed to
}
emit(pluginId, event, data?) {
	const set = this.listeners.get(`${pluginId}:${event}`);
	// Only call handlers for this pair; if a single handler throws, only log, do not interrupt the other handlers
}
clearPlugin(pluginId) {
	// On unload, use the event names recorded in byPlugin and delete every key for this plugin
}
```

Host pushes language:

```ts
eventBus.emit(pluginId, 'locale', locale);
```

Plugin side:

```ts
api.event.on('locale', (next) => { /* switch copy */ });
```

The bus hangs on `globalThis`; the kit’s `.` and `./react` two bundle entries share one copy. `unloadPlugin` will `eventBus.clearPlugin(id)`, so handlers are not still alive after unload.

`on` / `off` / `emit` are always attached; the key is `pluginId:event`. Host data topics use another table: `onTopic` / `emitTopic`. The bridge attaches those two methods only when the manifest declares both `event:topic` and a non-empty `host.topics`. Why list refresh does not use `point.subscribe`, and does not `emit` inside save functions, is in [11](./11-宿主数据主题如何投递.md).

Named channels use `api.channel`. When `event:channel` is declared the bridge attaches `get` / `set` / `on` / `off` / `request` / `handle`, each starting with `capabilityGate.allowsChannel`. `host.channels` is the only allow-list; an empty set denies all channels, and restricted names are rejected in both short and private full-name forms. First-version comparison in [12](./12-主子全局通道如何投递.md); current principles and logic breakdown in [13](./13-全局通信实现原理与统一门面.md) and [14](./14-全局通信逐逻辑拆解.md).

---

## 8. How iframe RPC reuses the same permission set

An untrusted plugin does not receive the `api` object. In `attachIframeBridge`, the Host uses `dispatchRpc` to **directly call** methods that already exist on `bridge.api`:

| RPC method name | Actual call | When the corresponding field is not hung |
| --- | --- | --- |
| `http.get/post/put/delete` | `api.http.*` | `HTTP_DENIED` |
| `ui.showToast` | `api.ui.showToast` | `UI_DENIED` |
| `ui.downloadBlob` | `api.ui.downloadBlob` | `UI_DENIED` |
| `ui.pickLocalFiles` | `api.ui.pickLocalFiles` | `UI_DENIED` |
| `event.onTopic` / `event.offTopic` | `api.event.onTopic` on the bridge; on success the Host pushes the envelope back to the iframe as `type: "topic"` | `EVENT_TOPIC_DENIED` if the bridge has no `onTopic`; `INVALID_TOPIC` if the topic name is empty |
| `channel.on` / `channel.off` | `api.channel.on(..., true, opts)` on the bridge; `ChannelBus` replay pushes the snapshot from the instance-bound callback as `type: "channel"` | `CHANNEL_DENIED` if the bridge has no `channel`; `INVALID_CHANNEL` if the channel name is empty |
| `channel.set` / `channel.get` | `api.channel.set` / `get` | `CHANNEL_DENIED` if the bridge has no `channel` |
| Other | Check `extraRpc` first | Otherwise `UNKNOWN_RPC` |

Therefore even if an untrusted plugin forges an RPC method name, it cannot call unauthorized capabilities. Extra RPCs in this repository (ebook.*) read `bridge.api.modules.point`; when the other party does not have `modules:point`, point is null, and the call returns safely.

Handshake sequence is in [10](./10-Vue挂载与iframe握手.md).

---

## 9. Why the standalone-window API can still block one more layer

Even if `createHostBridge` sees `ui:window` and `trust === 'first-party'`, it still calls `capabilities.window(d)`. This repository’s implementation first runs `acceptPopout`:

Source: `popoutSpec.ts`

1. `trust` must be `first-party`.
2. `permissions` must include `ui:window`.
3. `id` matches `^[A-Za-z0-9_-]{1,64}$`.
4. `popout.label` matches `^[a-z0-9-]{1,64}$`.
5. `popout.path` must start with `/`, and cannot contain `//`, `..`, `?`, `#`.
6. Width and height must be finite numbers, then clamped to 480–1600 / 360–1200.

If any rule fails → `acceptPopout` returns `null` → `capabilities.window(d)` returns `null` → the Bridge **does not hang** `api.window`.

The spec only trusts the registry. When the plugin calls `api.window.open` at runtime, the Host still opens the window from `popout` in the cache/manifest; the plugin cannot change width and height.

---

## 10. Full call chain (trusted React plugin first activate)

```text
ensurePlugin
  → runLoad
      → createHostBridge (loading placeholder, writes first snapshot)
      → verifyPlugin (before loadRemote; failure → the bus recycles the placeholder gate)
      → createHostBridge (formal bridge, overwrites snapshot)
          → capabilityGate.set(id, freezeCapabilities(d))
          → allow = Set(permissions)
          → hang theme/locale/event
          → if event:topic and host.topics is non-empty, also hang onTopic / offTopic
          → if event:channel, also hang api.channel (six methods gated by allowsChannel)
          → hang ui / navigate / http / speech / window by permission
          → buildModules(allow, descriptor, navigate)
          → deepFreeze({ api, plugin })
      → registerRemote + loadRemoteApp (after bridge)
      → mod.activate(bridge.api)
PluginView render
  → withLiveLocale / withLiveTheme shallow copy
  → <RemoteComp api={liveBridge.api} plugin={...} />
```

---

## 11. Self-check after reading

1. A plugin declared `http:plugin-api` but the Host did not pass `capabilities.http`; what is the result?
2. Why does `downloadBlob` need the Host to inject `pluginId`?
3. Where does the surface for `modules:point` come from? Can a plugin specify someone else’s surface?
4. After the Bridge is frozen, how does `PluginView` update locale?
5. How many times is `createHostBridge` called in one successful load? In which states does each call happen?
6. When an iframe calls `http.get`, does the permission check happen at the RPC layer, or by whether `api.http` exists?
7. If the manifest has no `event:topic`, what is `api.event.onTopic`? Topic delivery is in [11](./11-宿主数据主题如何投递.md).
8. If the manifest has no `event:channel`, what is `api.channel`? And if `event:channel` is declared but `host.channels` is empty? Current answers are in [15](./15-全局通信治理与接入落地.md); first-version comparison in [12](./12-主子全局通道如何投递.md).
