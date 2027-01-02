# 打开黑盒⑥：Vue 挂载与 iframe 握手

> **现行实现提示（2026-12-29 声明式接入重构）**：本章保留首版 `createFederation` / 手写 Router / `globalThis` 总线基线作对照；现行架构权威入口为 [17-声明式宿主接入重构](./17-声明式宿主接入重构.md)（`createFederationApp` 17 组分组字段、`<FederationAppProvider>`、`<PointSlot>`、实例级 `FederationInstanceContext` 与官方 preset），完整实现代码与逐行中文注释见 [声明式内核与自定义体系](../plugins/声明式内核与自定义体系.md)、[实例隔离与通信内核](../plugins/实例隔离与通信内核.md)、[声明式React绑定与预设](../plugins/声明式React绑定与预设.md)、[宿主声明式收口](../plugins/宿主声明式收口.md)、[联邦CLI与最小宿主](../plugins/联邦CLI与最小宿主.md)。凡与本章冲突，以 17 与当前源码为准。
>
> **本章迁移点**：Vue `mount(el, bridge)` 与不可信 iframe 的 ready / init / rpc 握手不变；iframe RPC 回调由 `bindCallbacksToInstance` 绑定宿主实例。

[06](./06-插件上屏完整路径.md) 写到 `normalizePluginModule` 和不可信分叉就停了。本文把两条旁路拆开：Vue Remote 如何在不给 Host 安装 Vue 的前提下挂进 React 树；不可信页如何用 `postMessage` 复用同一份 Bridge。

相关源码：

- `packages/federation-kit/src/mf/normalizePluginModule.ts`
- `packages/federation-kit/src/bridge/createVueHostBridge.tsx`
- `packages/federation-kit/src/bridge/attachIframeBridge.ts`
- `packages/federation-kit/src/react/PluginView.tsx`、`PluginViewInner.tsx`（`UntrustedIframe`；原 `PluginHostView`）
- `apps/frontend/src/federation/host/PluginHostPage.tsx`（iframe appearance / extraRpc）

---

## 0. 人话版

Host 的挂载层只认一种东西：React 组件，props 是 `{ api, plugin }`。

- **React Remote**：`default` 就是这个组件。
- **Vue Remote**：`default` 必须是 `mount(el, bridge)`。kit 包一层 React 组件，内部建一个 `div`，再调 Remote 的 `mount`。Host 不装 Vue。
- **不可信**：不 `loadRemote`。Host 画 sandbox iframe，对方页面自己跑 JS，通过约定频道要能力。

三条路最后都用 [07](./07-Bridge与权限如何裁剪.md) 造出来的同一份 `bridge`。

---

## 1. `normalizePluginModule` 如何认出 Vue

`loadRemoteApp` 拿到 raw 模块后：

1. 没有 `default` → 抛错，加载失败。
2. `pickPluginLifecycle`：named export 的 `activate`/`deactivate` 优先，否则读 `default.activate`。
3. `isVueRemoteModule(raw, meta)` 为真 → `default` 换成 `createVueHostBridge(raw.default, meta.id)`。
4. 否则 `default` 当作 React 组件。

注册表里 `framework: 'vue'` 是正信号。Remote 若直接 `export default` 一个 SFC，Host 会在 `resolveMount` 抛：

```text
plugin ${pluginId}: framework "vue" 须 default 导出 mount(el, bridge) 或 { mount }
```

`expose` 允许两种形状：

- 函数 `mount(el, bridge)`
- 对象 `{ mount, unmount?, activate?, deactivate? }`

生命周期仍走第 2 步，和 mount 形状无关。

---

## 2. `createVueHostBridge` 逐步

返回的是 React 组件 `VueHostBridge`，`displayName` 固定，方便 DevTools。

### 2.1 可变 bag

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

React 插件靠 `withLiveLocale` 换新对象触发重渲染。Vue 插件的 `mount` 只调用一次，Remote 手里拿的是 `bridgeRef.current` 这同一个对象。Host 把新的 `api`/`plugin` 写回 bag；Remote 侧应对 bridge 做 `reactive`，才能跟上语言和主题。

### 2.2 为什么 mount 放在 `useLayoutEffect`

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

父级 `<PluginView>` 也在 `useLayoutEffect` 里 `attachPluginStyleIsolation`。React 保证子 layout effect 在父之后跑。若 Vue 在 `onBeforeMount` 里建 Element Plus popper 容器，此时 Portal 桥已经就绪，游离容器能被收进 scope。见 [08](./08-样式隔离与Portal如何生效.md)。

空依赖：mount 一次。SFC HMR 由 Remote 自有 Vue runtime 处理。

### 2.3 根节点

```ts
createElement('div', {
	ref: elRef,
	className: 'h-full w-full min-h-0',
	'data-plugin-root': true,
	'data-mf-framework': 'vue',
});
```

外层 `<PluginView>` 还会再包一层带 `data-mf-style-realm` 的根。Vue 自己的 `data-plugin-root` 让 `html`/`body` 改写后的选择器也能命中 Vue 根。

卸载：优先用 `mount` 返回的 disposer；没有则调 expose 上的 `unmount`。

---

## 3. 不可信路径：Host 画什么

`runLoad` 在 `trust === 'untrusted'` 时不 `registerRemote`、不 `loadRemote`。`mod.default` 仍是空组件。`<PluginView>` 看到 untrusted 后渲染 `UntrustedIframe`：

```tsx
<iframe
	title={pluginId}
	src={src}  // 清单 iframeUrl
	sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
	data-mf-plugin={pluginId}
	data-mf-trust="untrusted"
/>
```

底层铺 Host 主题色，iframe 背景透明。握手前不会闪默认白屏。

`src` 来自清单 `iframeUrl`，`verifyPlugin` 已检查非空且 origin 允许。生产只认 https。

清理：`<PluginView>` 的 effect 在 detach 前把 `src` 设为 `about:blank`，再拆监听，避免跨域硬拆卡死 WebView。

`bridge` / `iframeBridge` 用 ref 持有最新值，避免 identity 抖动反复 detach/attach 打满 `postMessage`。effect 依赖只有 `src`。

---

## 4. `attachIframeBridge` 握手

频道默认 `dnhyxc-mf-iframe`。`targetOrigin` 由 iframe URL 算出，回消息时带上，避免广播到别的源。

```mermaid
sequenceDiagram
  autonumber
  participant Iframe as iframe 客户端
  participant Bridge as attachIframeBridge
  participant Api as bridge.api
  participant Host as 宿主隔离实例

  Iframe->>Bridge: postMessage type=ready pluginId
  Bridge->>Bridge: 校验 source / origin / channel，readyAcked 只应答一次
  Bridge->>Iframe: type=init theme / locale / plugin / appearance
  Bridge->>Iframe: 120ms 后补推 appearance
  Iframe->>Bridge: rpc channel.on('demo.ping', opts)
  Bridge->>Api: channel.on(name, cb, true, opts)
  Host-->>Bridge: ChannelBus replay 生成信封
  Bridge->>Iframe: type=channel name=demo.ping data=envelope
  Iframe->>Bridge: rpc channel.set('demo.pong', data, scope=plugin)
  Bridge->>Api: set 过门闩拼私有全名
  Api->>Host: 写私有通道 → 已签名 relay 转发公开通道
  Host-->>Iframe: type=channel name=demo.ping 更新快照
  Iframe->>Bridge: rpc event.onTopic / nav:subtree / ui:showToast
  Bridge-->>Iframe: rpc-result ok / error
```

### 4.1 谁先说话

iframe 侧循环 `postMessage({ channel, type: 'ready', pluginId })`。

Host `onMessage`：

1. `ev.source` 必须是这个 iframe 的 `contentWindow`。
2. `targetOrigin !== '*'` 时，`ev.origin` 必须相等。
3. `data.channel` 必须匹配。
4. `type === 'ready'`：`pluginId` 若带了且不等于当前插件则忽略；`readyAcked` 已为 true 则忽略（只应答一次，防止 Strict Mode / 泄漏 interval 打爆主线程）；然后 `sendInit()`。

`sendInit` 发出：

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

`appearance` 含 theme、darkClass、cssVars，由本仓 `readHostIframeAppearance` 提供。iframe 用这些变量对齐主站主题。

另外两条也会 `sendInit`，且**不**占 `readyAcked`：

- iframe `load` 事件（可能早于对方 JS）
- attach 时若同域且 `readyState === 'complete'`

跨域读 `contentDocument` 可能抛错，包在 try 里，避免 attach 半途失败导致监听泄漏。

attach 后 120ms 再 `pushAppearance` 一次，补 iframe JS 略晚于 load 的窗口。

### 4.2 之后的推送

- 语言变化 → `{ type: 'locale', locale }`
- 外观变化 → `{ type: 'appearance', appearance }`，指纹相同则不重复推

### 4.3 RPC

iframe 发 `{ type: 'rpc', id, method, args }`。Host：

1. `dispatchRpc(bridge, method, args, extraRpc)`
2. 成功 → `{ type: 'rpc-result', id, ok: true, value }`
3. 失败 → `{ type: 'rpc-result', id, ok: false, error }`

`dispatchRpc` 先查 `extraRpc[method]`，再走内置表。内置表直接调 `bridge.api`，没挂对应字段就抛 `HTTP_DENIED` / `UI_DENIED`。详见 [07 第 8 节](./07-Bridge与权限如何裁剪.md)。

`event.onTopic` / `event.offTopic` 不走这张内置表。Host 在进入 `dispatchRpc` 之前单独处理：桥上有 `onTopic` 才登记转发，之后用 `{ type: 'topic', topic, data: envelope }` 推回 iframe。`event.on` / `off` / `emit` 在当前 iframe 客户端仍是空操作。细节见 [11](./11-宿主数据主题如何投递.md)。

`channel.on` / `channel.off` 同样在 `dispatchRpc` 之前单独处理：宿主调用 `bridge.api.channel.on(name, handler, true, scopeOpts)`，由 `ChannelBus` replay 在当前实例绑定回调里回放快照，并以 `{ type: 'channel', name, data: envelope }` 推回 iframe。`channel.set` / `channel.get` 走内置表，直接调 `bridge.api.channel`；私有回写由清单 `host.channelRelays` 转发到公开通道。细节见 [12](./12-主子全局通道如何投递.md) 与 [18](./18-清单驱动通道桥与宿主种子.md)。

本仓 `PluginHostPage` 把 ebook 等额外方法放进 `iframeBridge.extraRpc`。这些方法内部再读 `bridge.api.modules.point`。

---

## 5. 三条路径对照

| | React 可信 | Vue 可信 | 不可信 iframe |
| --- | --- | --- | --- |
| 是否 loadRemote | 是 | 是 | 否 |
| Host 拿到的 default | React 组件 | `createVueHostBridge` 包出来的 React 组件 | 空组件，View 改画 iframe |
| 样式隔离 | 选择器前缀 + Portal | 同左；Vue 根另打 `data-plugin-root` | 不需要（对方独立 document） |
| 能力怎么到插件 | props `api` | `mount(el, bridge)` 的 bridge.api | postMessage RPC |
| 语言热更新 | 新 props + eventBus | 写回 bag + Remote reactive | `locale` 消息 |
| 权限 | createHostBridge | 同左 | 同左，RPC 再查一遍字段是否存在 |

---

## 6. 完整调用链

### Vue

```text
loadRemote → raw.default = { mount } 或 mount 函数
  → normalizePluginModule
  → createVueHostBridge
  → PluginView 渲染 VueHostBridge
      → 父 layout：attachPluginStyleIsolation
      → 子 layout：mount(div, bridgeRef.current)
      → Remote createApp + reactive(bridge)
  → 卸载：dispose 或 expose.unmount
```

### iframe

```text
verifyPlugin(iframeUrl)
  → status=activated，不下载 Remote JS
  → UntrustedIframe src=iframeUrl
  → attachIframeBridge
      → iframe ready → Host init(theme, locale, plugin, appearance)
      → iframe rpc → dispatchRpc(bridge.api) → rpc-result
  → 卸载：src=about:blank → 拆 message/load 监听
```

---

## 7. 读完自检

1. Host 为什么不能直接渲染 Vue SFC？
2. Vue 的 locale 热更新为什么不能只靠换 React props？
3. `readyAcked` 挡住的是什么？
4. iframe `load` 时已经 `sendInit`，为什么还要等 `ready`？
5. extraRpc 和内置 RPC 谁先执行？没 `modules:point` 时 ebook RPC 会怎样？
