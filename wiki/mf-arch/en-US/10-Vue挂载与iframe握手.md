# Open the black box 6: Vue mount and iframe handshake

> **Current implementation note (2026-12-29 declarative integration refactor)**: This chapter preserves the first-generation `createFederation` / hand-written Router / `globalThis` bus baseline for comparison. The current architecture authority is [17-声明式宿主接入重构](./17-声明式宿主接入重构.md) (`createFederationApp`, `<FederationApp>`, `<PointSlot>`, instance-scoped `FederationInstanceContext` and official presets); full code with line-by-line Chinese comments is in [声明式内核与自定义体系](../../plugins/声明式内核与自定义体系.md), [实例隔离与通信内核](../../plugins/实例隔离与通信内核.md), [声明式React绑定与预设](../../plugins/声明式React绑定与预设.md), [宿主声明式收口](../../plugins/宿主声明式收口.md), and [联邦CLI与最小宿主](../../plugins/联邦CLI与最小宿主.md). Where they conflict with this chapter, chapter 17 and the current source win.
>
> **Migration in this chapter**: Vue `mount(el, bridge)` and the untrusted iframe ready / init / rpc handshake are unchanged; iframe RPC callbacks bind the host instance via `bindCallbacksToInstance`.

[06](./06-插件上屏完整路径.md) stopped at `normalizePluginModule` and the untrusted fork. This article unpacks the two side paths: how a Vue Remote mounts into the React tree without installing Vue on the Host; how an untrusted page reuses the same Bridge through `postMessage`.

Related source:

- `packages/federation-kit/src/mf/normalizePluginModule.ts`
- `packages/federation-kit/src/bridge/createVueHostBridge.tsx`
- `packages/federation-kit/src/bridge/attachIframeBridge.ts`
- `packages/federation-kit/src/react/PluginView.tsx` (`UntrustedIframe`)
- `apps/frontend/src/federation/host/PluginHostPage.tsx` (iframe appearance / extraRpc)

---

## 0. Plain-language version

The Host mount layer recognizes only one thing: a React component whose props are `{ api, plugin }`.

- **React Remote**: `default` is that component.
- **Vue Remote**: `default` must be `mount(el, bridge)`. The kit wraps a React component that creates a `div` internally, then calls the Remote’s `mount`. The Host does not install Vue.
- **Untrusted**: do not `loadRemote`. The Host draws a sandbox iframe; the other page runs JS itself and asks for capabilities on an agreed channel.

All three paths end up using the same `bridge` built in [07](./07-Bridge与权限如何裁剪.md).

---

## 1. How `normalizePluginModule` recognizes Vue

After `loadRemoteApp` gets the raw module:

1. No `default` → throw; load fails.
2. `pickPluginLifecycle`: named-export `activate`/`deactivate` take priority; otherwise read `default.activate`.
3. If `isVueRemoteModule(raw, meta)` is true → replace `default` with `createVueHostBridge(raw.default, meta.id)`.
4. Otherwise treat `default` as a React component.

`framework: 'vue'` in the registry is a positive signal. If the Remote directly `export default`s an SFC, the Host throws in `resolveMount`:

```text
plugin ${pluginId}: framework "vue" 须 default 导出 mount(el, bridge) 或 { mount }
```

`expose` allows two shapes:

- function `mount(el, bridge)`
- object `{ mount, unmount?, activate?, deactivate? }`

Lifecycle still goes through step 2, independent of the mount shape.

---

## 2. `createVueHostBridge` step by step

The return value is a React component `VueHostBridge`; `displayName` is fixed for DevTools.

### 2.1 Mutable bag

```ts
const bridgeRef = useRef<HostBridgeProps>({
	api: props.api,
	plugin: props.plugin,
});

useEffect(() => {
	bridgeRef.current.api = props.api;
	bridgeRef.current.plugin = props.plugin;
}, [props.api, props.plugin]);
```

React plugins rely on `withLiveLocale` swapping in a new object to trigger re-render. A Vue plugin’s `mount` is called only once; what the Remote holds is this same `bridgeRef.current` object. The Host writes the new `api`/`plugin` back into the bag; the Remote side should make the bridge `reactive` so it can follow locale and theme.

### 2.2 Why mount lives in `useLayoutEffect`

```ts
useLayoutEffect(() => {
	const el = elRef.current;
	if (!el) return;
	const dispose = mount(el, bridgeRef.current);
	const explicitUnmount =
		typeof expose === 'object' && expose && 'unmount' in expose
			? expose.unmount
			: undefined;
	return () => {
		if (typeof dispose === 'function') dispose();
		else explicitUnmount?.();
	};
}, []);
```

Parent `PluginView` also calls `attachPluginStyleIsolation` in `useLayoutEffect`. React guarantees child layout effects run after the parent. If Vue creates an Element Plus popper container in `onBeforeMount`, the Portal bridge is already ready, and the stray container can be collected into the scope. See [08](./08-样式隔离与Portal如何生效.md).

Empty deps: mount once. SFC HMR is handled by the Remote’s own Vue runtime.

### 2.3 Root node

```ts
createElement('div', {
	ref: elRef,
	className: 'h-full w-full min-h-0',
	'data-plugin-root': true,
	'data-mf-framework': 'vue',
});
```

The outer `PluginView` wraps another root that carries `data-mf-style-realm`. Vue’s own `data-plugin-root` lets selectors rewritten from `html`/`body` also hit the Vue root.

Unmount: prefer the disposer returned by `mount`; if none, call `unmount` on the expose.

---

## 3. Untrusted path: what the Host draws

When `trust === 'untrusted'`, `runLoad` does not `registerRemote` and does not `loadRemote`. `mod.default` is still an empty component. After `PluginView` sees untrusted, it renders `UntrustedIframe`:

```tsx
<iframe
	title={pluginId}
	src={src}  // manifest iframeUrl
	sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
	data-mf-plugin={pluginId}
	data-mf-trust="untrusted"
/>
```

The Host theme color is laid underneath; the iframe background is transparent. Before the handshake there is no flash of the default white screen.

`src` comes from the manifest `iframeUrl`; `verifyPlugin` has already checked it is non-empty and the origin is allowed. Production accepts https only.

Cleanup: the `PluginView` effect sets `src` to `about:blank` before detach, then tears down listeners, so a hard cross-origin teardown does not freeze the WebView.

`bridge` / `iframeBridge` hold the latest values in refs, so identity jitter does not repeatedly detach/attach and flood `postMessage`. The effect dependency is only `src`.

---

## 4. `attachIframeBridge` handshake

The channel defaults to `dnhyxc-mf-iframe`. `targetOrigin` is computed from the iframe URL and sent with replies, so messages are not broadcast to other origins.

```mermaid
sequenceDiagram
  autonumber
  participant Iframe as iframe client
  participant Bridge as attachIframeBridge
  participant Api as bridge.api
  participant Host as Host isolated instance

  Iframe->>Bridge: postMessage type=ready pluginId
  Bridge->>Bridge: validate source / origin / channel, readyAcked answers once
  Bridge->>Iframe: type=init theme / locale / plugin / appearance
  Bridge->>Iframe: push appearance again after 120ms
  Iframe->>Bridge: rpc channel.on('demo.ping', opts)
  Bridge->>Api: channel.on(name, cb, true, opts)
  Host-->>Bridge: ChannelBus replay builds envelope
  Bridge->>Iframe: type=channel name=demo.ping data=envelope
  Iframe->>Bridge: rpc channel.set('demo.pong', data, scope=plugin)
  Bridge->>Api: set passes gate and builds private full name
  Api->>Host: write private channel -> signed relay forwards public channel
  Host-->>Iframe: type=channel name=demo.ping refreshes snapshot
  Iframe->>Bridge: rpc event.onTopic / nav:subtree / ui:showToast
  Bridge-->>Iframe: rpc-result ok / error
```

### 4.1 Who speaks first

The iframe side loops `postMessage({ channel, type: 'ready', pluginId })`.

Host `onMessage`:

1. `ev.source` must be this iframe’s `contentWindow`.
2. When `targetOrigin !== '*'`, `ev.origin` must be equal.
3. `data.channel` must match.
4. `type === 'ready'`: if `pluginId` is present and not equal to the current plugin, ignore; if `readyAcked` is already true, ignore (answer only once, so Strict Mode / leaked intervals do not flood the main thread); then `sendInit()`.

`sendInit` sends:

```ts
{
	channel,
	type: 'init',
	theme: appearance?.theme ?? bridge.api.theme,
	locale: opts.getLocale(),
	plugin: bridge.plugin,
	...(appearance ? { appearance } : {}),
}
```

`appearance` contains theme, darkClass, cssVars, provided by this repo’s `readHostIframeAppearance`. The iframe uses these variables to align with the host-site theme.

Two other paths also `sendInit`, and they do **not** consume `readyAcked`:

- iframe `load` event (may be earlier than the other side’s JS)
- on attach, if same-origin and `readyState === 'complete'`

Reading `contentDocument` across origins may throw; wrap it in try so a half-failed attach does not leak listeners.

120ms after attach, `pushAppearance` once more, to cover the window where iframe JS is slightly later than load.

### 4.2 Later pushes

- locale change → `{ type: 'locale', locale }`
- appearance change → `{ type: 'appearance', appearance }`; if the fingerprint is the same, do not push again

### 4.3 RPC

The iframe sends `{ type: 'rpc', id, method, args }`. Host:

1. `dispatchRpc(bridge, method, args, extraRpc)`
2. success → `{ type: 'rpc-result', id, ok: true, value }`
3. failure → `{ type: 'rpc-result', id, ok: false, error }`

`dispatchRpc` first looks up `extraRpc[method]`, then the built-in table. The built-in table calls `bridge.api` directly; if the matching field is not present, throw `HTTP_DENIED` / `UI_DENIED`. Details in [07 section 8](./07-Bridge与权限如何裁剪.md).

`event.onTopic` / `event.offTopic` do not go through that built-in table. The Host handles them before `dispatchRpc`: it registers a forwarder only when the bridge has `onTopic`, then pushes `{ type: 'topic', topic, data: envelope }` back to the iframe. `event.on` / `off` / `emit` are still no-ops in the current iframe client. Details are in [11](./11-宿主数据主题如何投递.md).

`channel.on` / `channel.off` are also handled before `dispatchRpc`: the Host calls `bridge.api.channel.on(name, handler, true, scopeOpts)`, so `ChannelBus` replay replays the snapshot inside the instance-bound callback and pushes `{ type: 'channel', name, data: envelope }` back to the iframe. `channel.set` / `channel.get` go through the built-in table and call `bridge.api.channel` directly; private write-back is relayed to the public channel by manifest `host.channelRelays`. Details are in [12](./12-主子全局通道如何投递.md) and [18](./18-清单驱动通道桥与宿主种子.md).

This repo’s `PluginHostPage` puts ebook and other extra methods into `iframeBridge.extraRpc`. Those methods then read `bridge.api.modules.point`.

---

## 5. Three-path comparison

| | React trusted | Vue trusted | Untrusted iframe |
| --- | --- | --- | --- |
| loadRemote? | yes | yes | no |
| default the Host receives | React component | React component wrapped by `createVueHostBridge` | empty component; View draws iframe instead |
| Style isolation | selector prefix + Portal | same; Vue root also tagged `data-plugin-root` | not needed (the other side has an independent document) |
| How capability reaches the plugin | props `api` | `bridge.api` from `mount(el, bridge)` | postMessage RPC |
| Locale hot update | new props + eventBus | write back into the bag + Remote reactive | `locale` message |
| Permissions | createHostBridge | same | same; RPC checks again whether the field exists |

---

## 6. Full call chain

### Vue

```text
loadRemote → raw.default = { mount } or mount function
  → normalizePluginModule
  → createVueHostBridge
  → PluginView renders VueHostBridge
      → parent layout: attachPluginStyleIsolation
      → child layout: mount(div, bridgeRef.current)
      → Remote createApp + reactive(bridge)
  → unmount: dispose or expose.unmount
```

### iframe

```text
verifyPlugin(iframeUrl)
  → status=activated, do not download Remote JS
  → UntrustedIframe src=iframeUrl
  → attachIframeBridge
      → iframe ready → Host init(theme, locale, plugin, appearance)
      → iframe rpc → dispatchRpc(bridge.api) → rpc-result
  → unmount: src=about:blank → tear down message/load listeners
```

---

## 7. Self-check after reading

1. Why can the Host not render a Vue SFC directly?
2. Why can Vue locale hot update not rely only on swapping React props?
3. What does `readyAcked` block?
4. If iframe `load` already `sendInit`, why still wait for `ready`?
5. Which runs first, extraRpc or built-in RPC? What happens to ebook RPC when there is no `modules:point`?
