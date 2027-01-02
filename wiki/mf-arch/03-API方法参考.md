# API 方法参考

> **现行实现提示（2026-12-29 声明式接入重构）**：本章保留首版 `createFederation` / 手写 Router / `globalThis` 总线基线作对照；现行架构权威入口为 [17-声明式宿主接入重构](./17-声明式宿主接入重构.md)（`createFederationApp`、`<FederationApp>`、`<ExtensionSlot>`、实例级 `FederationInstanceContext` 与官方 preset），完整实现代码与逐行中文注释见 [声明式内核与自定义体系](../plugins/声明式内核与自定义体系.md)、[实例隔离与通信内核](../plugins/实例隔离与通信内核.md)、[声明式React绑定与预设](../plugins/声明式React绑定与预设.md)、[宿主声明式收口](../plugins/宿主声明式收口.md)、[联邦CLI与最小宿主](../plugins/联邦CLI与最小宿主.md)。凡与本章冲突，以 17 与当前源码为准。
>
> **本章迁移点**：`createFederation(options?)` 仍为底层内核，但宿主应调用 `createFederationApp(options)`；`globalThis.__dnhyxc_ai_federation_default__` 仅作 `FederationInstanceContext` 默认兼容后门；`useHostPointPage` → `useExtensionPointPage` / `<ExtensionSlot>`；新增 `Customizable<T>`、`defineExtensionPoint`、`createExtensionRegistry`、`installHostChannelBridges`。

本文列出源码里的公开方法、参数和返回值。按包与模块分组。未导出的内部函数只在理解链路必要时点到。

> **现行实现提示（2026-12-26）**：全局通信已收敛到 `channels` / `topics` 统一门面（内部 `messageBus`）与冻结能力门闩，`host.channels` 空集默认拒绝，清单强制 `integrity` + ECDSA 验签。门面 / `capabilityGate` / `CapabilitySnapshot` / `FedEnvelope` 与逐逻辑解释见 [13](./13-全局通信实现原理与统一门面.md)、[14](./14-全局通信逐逻辑拆解.md)、[15](./15-全局通信治理与接入落地.md)；本文与首版通道 / 主题小节保留历史签名对照。

---

## 1. `@dnhyxc-ai/federation-kit` 入口

### 1.1 创建与单例

#### `createFederation(options?)`

创建 Host 联邦实例。默认 `asDefault: true`，写入全局单例，供 `<FederationPlugin />` 使用。

| 参数 | 类型 | 作用 |
| --- | --- | --- |
| `options.registryUrl` | `string` | 最简接入：kit 自己 fetch 该 URL 并写缓存。与 `fetchRegistry` 二选一 |
| `options.fetchRegistry` | `(opts?: { force?: boolean }) => Promise<PluginRegistry>` | 自定义拉清单。本仓传入 `fetchPluginRegistry` |
| `options.hostApiVersion` | `string` | Host API 版本。缺省 `1.0.0` |
| `options.prod` | `boolean` | 是否生产。影响 entry 是否允许 http。缺省看 `process.env.NODE_ENV` |
| `options.signaturePublicKey` | `string` | 准入契约验签公钥（SPKI PEM）。必填，缺失即全部拒载；本仓传 `PLUGIN_SIGNATURE_PUBLIC_KEY` |
| `options.storagePrefix` | `string` | 本地存储前缀。缺省 `mf.plugin`。本仓用 `dnhyxc.plugin` |
| `options.registryCacheKey` | `string` | 清单缓存键。缺省 `${storagePrefix}.registry.v1` |
| `options.iframeChannel` | `string` | iframe postMessage 频道。缺省 `mf-iframe`。本仓用 `dnhyxc-mf-iframe` |
| `options.enabledStore` | `EnabledStore` | 上架偏好存储。缺省用 localStorage，键 `${prefix}.enabled.v1` |
| `options.persistEnabled` | `(id, enabled) => Promise<PluginRegistry>` | 上架后刷新。本仓写入账号偏好，不改清单 |
| `options.capabilities` | `Partial<HostCapabilities>` | 覆盖默认主题 / 语言 / 导航等 |
| `options.styleIsolation` | `StyleIsolationConfig` | 主题变量正则、Host Vite 根标记 |
| `options.iframeRpcHandlers` | `Record<string, handler>` | 扩展 iframe RPC |
| `options.translate` | `(key, params?) => string` | kit 文案走宿主 i18n |
| `options.createRoute` | `(meta) => TRoute` | 把插件描述转成宿主路由对象 |
| `options.HostPage` | `ComponentType<{ pluginId, pageShell? }>` | 未提供 `createRoute` 时，用该页生成默认路由 |
| `options.routeInjector` | `RouteInjector<TRoute>` | 复用外部注入器。缺省新建 |
| `options.asDefault` | `boolean` | 是否设为默认单例。缺省 true |

返回 `FederationHost<TRoute>`：

| 字段 | 作用 |
| --- | --- |
| `start()` | 拉清单、挂路由 / 侧栏壳。等同 `runtime.init()` |
| `runtime` | 运行时对象 |
| `manager` | `PluginManager` |
| `routeInjector` | 路由注入器 |
| `sidebarInjector` | 侧栏注入器 |
| `setNavigate(fn)` | 把宿主路由跳转转给 Bridge。`fn(to)` 接收目标路径 |
| `onRoutesChange(fn)` | 订阅路由注入变化，返回取消函数 |
| `getIframeBridgeOptions()` | 给 iframe 桥的 locale / appearance / extraRpc |
| `config` | 最终 `PluginHostConfig` |

#### `createFederationFromUrl(registryUrl, opts?)`

只传清单 URL 的便捷函数。`opts` 同 `CreateFederationOptions`，但不能再带 `registryUrl`。

#### `getDefaultFederation()`

读默认单例。先看模块内变量，再看 `globalThis.__dnhyxc_ai_federation_default__`，解决 `.` 与 `./react` 双份打包。

#### `setDefaultFederation(host)`

写入或清空默认单例。`host` 为 `FederationHost | null`。

---

### 1.2 PluginManager

由 `createPluginRuntime` 创建，本仓通过 `mf.manager` / `pluginManager` 使用。

#### `setNavigate(fn)`

| 参数 | 作用 |
| --- | --- |
| `fn` | `(to: string) => void`。之后 Bridge 的 navigate 走这里 |

#### `get(id)`

返回该 id 的 `LoadedPlugin | undefined`。含 `meta`、`bridge`、`mod`、`status`、`error`、`bust`。

#### `list()`

返回当前内存中全部 `LoadedPlugin`。

#### `init()`

启动：`enabledStore.load` → `fetchRegistry({ force: true })` → 对已启用插件 `mountShell` → `preload === 'eager'` 的插件在 microtask 里 `loadPlugin`。

#### `syncEnabledShells()`

重新拉清单，启用的挂壳，未启用的卸载，最后 `notifyPluginEnabled`。

#### `ensurePlugin(id, opts?)`

按需加载并保证 `activated`。

| 参数 | 作用 |
| --- | --- |
| `id` | 插件 id |
| `opts.force` | true 时忽略已激活 / 已失败缓存，强制重载 |

返回 `LoadedPlugin`。清单中无此启用插件、或加载失败时抛错。

#### `loadPlugin(meta, opts?, bustToken?)`

| 参数 | 作用 |
| --- | --- |
| `meta` | `PluginDescriptor` |
| `opts.force` | 强制重载 |
| `bustToken` | 已算好的 bust。缺省内部 `resolvePluginBust` |

已激活且 bust 相同且非 force 则直接返回。bust 变化会先卸载再加载。

#### `unloadPlugin(id)`

调用 `deactivate`，清该插件事件，卸侧栏。`injectRoute === false` 时保留路由。内存状态改为 `unloaded`。

#### `setEnabled(id, enabled)`

| 参数 | 作用 |
| --- | --- |
| `id` | 插件 id |
| `enabled` | true 上架，false 下架 |

先 `persistEnabled`，再挂壳或卸载。

---

### 1.3 校验

#### `satisfiesRange(version, range)`

| 参数 | 作用 |
| --- | --- |
| `version` | 实际版本，可带 `v` 前缀 |
| `range` | `^x.y.z` / `>=x.y.z` / 精确 `x.y.z` |

返回 boolean。无法解析则 false。`^0.y.z` 只允许同一 minor。

#### `entryUrlAllowed(entry, opts?)`

| 参数 | 作用 |
| --- | --- |
| `entry` | 绝对 URL |
| `opts.prod` | 生产时禁止 http |

https 一律通过。非生产允许 `http://localhost` 与 `http://127.0.0.1`。

#### `configureVerifyEnv(env)`

合并校验环境。

| 参数 | 作用 |
| --- | --- |
| `env.hostApiVersion` | Host API 版本 |
| `env.prod` | 是否生产 |
| `env.translate` | 错误文案翻译 |

#### `verifyPlugin(descriptor)`

校验一条插件。失败抛 `PluginVerifyError`，`code` 为 `TRUST` / `ORIGIN` / `HOST_API` / `SIGNATURE` / `IFRAME`（`INTEGRITY` 已随兼容层下线）。

不可信查 `iframeUrl` 与协议后仍验准入契约签名。可信查 entry 协议、hostApiRange、`signatureScheme === 'admission-v1'`，再对 `admissionPayload()` 做本地 ECDSA 验签，不发 `fetch(entry)`；详见 [14](./14-全局通信逐逻辑拆解.md) 的 L02 与 [16](./16-准入契约签名运行过程与工作原理.md)。

---

### 1.4 Module Federation 加载

#### `withBust(url, bust)`

给 URL 写入或覆盖查询参数 `v`。`bust` 为空则原样返回。

#### `pluginBust(meta, buildId?)`

| 参数 | 作用 |
| --- | --- |
| `meta.version` | 插件版本 |
| `buildId` | manifest 内容指纹。不可信插件不传 |

返回 `version` 或 `version@buildId`。

#### `fetchEntryBuildId(entry)`

拉 manifest，返回内容指纹字符串。

#### `resolvePluginBust(meta)`

| 参数 | 作用 |
| --- | --- |
| `meta.version` / `entry` / `trust` | 不可信只返回 version；可信拉 manifest 后拼指纹 |

#### `registerRemote(descriptor, bust?)`

向 MF 实例注册 remote。`name` 取 `remoteName` 或 `id`。`entry` 为已解析的 remoteEntry.js 加 bust。`force: true` 覆盖旧注册。

#### `loadRemoteApp(descriptor)`

`loadRemote(remoteName/expose)`，要求有 `default`，再 `normalizePluginModule`。返回 `PluginModule`。

#### `isVueRemoteModule(raw, meta)`

判断是否 Vue Remote。`meta.framework` 优先，其次模块上的 `framework` / `mfFramework`，最后看 `default.mount`。

#### `pickPluginLifecycle(raw)`

解析 activate / deactivate。named export 优先，否则读 `default` 上的同名函数。

#### `normalizePluginModule(raw, meta)`

把 loadRemote 原始模块变成 Host 可用的 `PluginModule`。Vue 会换成 React 桥组件。缺 default 抛错。缺生命周期只打 info 日志。

---

### 1.5 注册表缓存

#### `formatRegistryUpdatedAt(d?)`

把日期格式化成 `YYYY/MM/DD HH:mm:ss`。`d` 缺省为现在。

#### `readRegistryCache(cacheKey)`

读 localStorage。没有、解析失败、或 `plugins` 为空数组时返回 `null`。

#### `writeRegistryCache(cacheKey, data)`

写入缓存。内容与现有字符串完全相同则不写、不通知。否则写入并 `notifyPluginEnabled`。

#### `clearRegistryCache(cacheKey)`

删除缓存并通知。

#### `assertRegistryHostApiCompatible(data, hostApiVersion, translate?)`

保存或启动前扫描全部插件的 `hostApiRange`。缺字段或不覆盖则抛错。

---

### 1.6 上架偏好（kit 侧）

#### `configureEnabledGetter(get)`

注入 `(id: string) => boolean`。`createPluginRuntime` 会接到 `enabledStore.get`。

#### `configureEnabledReady(get)`

注入 `() => boolean`。未 configure 前视为未就绪。

#### `isEnabledPrefsReady()`

偏好是否已拉取。

#### `isPluginEnabled(id)`

当前是否上架。

#### `notifyPluginEnabled()`

通知所有订阅者。清单缓存写入、偏好变化、上架操作都会走到这里。

#### `subscribePluginEnabled(fn)`

订阅变化，返回取消函数。

#### `configureHostSurfaceCacheKey(key)`

告诉 `listHostSurfacePlugins` / `readCachedPlugins` 用哪一个 localStorage 键。

#### `readCachedPlugins()`

同步读缓存中的 `plugins` 数组。失败返回 `[]`。

#### `listHostSurfacePlugins(surface)`

已启用且 `host.pointId === pointId` 的插件，按 `host.order` 升序，缺省 100（现行 `usePlugins({ pointId })`）。

#### `listAreaPlugins(area)`

已启用且 `areaMenu.area === area` 的插件，按 `areaMenu.order` 升序。

---

### 1.7 Bridge

#### `createHostBridge(descriptor, capabilities, navigate?)`

| 参数 | 作用 |
| --- | --- |
| `descriptor` | 插件描述，用 `permissions`、`routePath`、`trust`、`host` |
| `capabilities` | Host 能力表 |
| `navigate` | 可选。缺省用 `capabilities.navigate` |

返回冻结的 `HostBridgeProps`。

#### `deepFreeze(value)`

递归 `Object.freeze`。已冻结或非对象则原样返回。

#### `createVueHostBridge(expose, pluginId?)`

| 参数 | 作用 |
| --- | --- |
| `expose` | `mount` 函数或 `{ mount, unmount?, activate?, deactivate? }` |
| `pluginId` | 出错信息用 |

返回 React 组件。内部渲染带 `data-plugin-root`、`data-mf-framework="vue"` 的 div，并在 layoutEffect 里 mount。

#### `attachIframeBridge(iframe, bridge, targetOrigin, opts)`

| 参数 | 作用 |
| --- | --- |
| `iframe` | 目标 iframe 元素 |
| `bridge` | 已按权限裁剪的 Bridge |
| `targetOrigin` | `postMessage` 目标 origin。`*` 表示不校验来源 origin |
| `opts.channel` | 频道名。缺省 `dnhyxc-mf-iframe` |
| `opts.getLocale` | 读当前语言 |
| `opts.onLocaleChange` | 订阅语言变化 |
| `opts.getAppearance` | 读主题快照 |
| `opts.onAppearanceChange` | 订阅外观变化 |
| `opts.extraRpc` | 额外 RPC 方法表 |

返回 cleanup 函数。

常量：`DEFAULT_MF_IFRAME_CHANNEL`、`MF_IFRAME_CHANNEL`（后者已弃用，值相同）。

---

### 1.8 事件与跨窗总线

#### `eventBus.on(pluginId, event, handler)`

按插件隔离订阅。Host 会向插件发 `locale`、`theme`。

#### `eventBus.off(pluginId, event, handler)`

取消订阅。

#### `eventBus.emit(pluginId, event, data?)`

派发。单个 handler 抛错只打日志，不影响其他 handler。

#### `eventBus.clearPlugin(pluginId)`

卸载时清掉该插件全部监听，包括主题监听和主题门闩。

#### `eventBus.onTopic(pluginId, topic, handler)`

按主题名登记。返回取消函数。投递前仍要过该插件的主题门闩。

#### `eventBus.offTopic(pluginId, topic, handler)`

用同一个函数引用取消主题订阅。

#### `eventBus.emitTopic(topic, pending)`

`pending.surface` 必填。`pending.data` 是可选定位提示。通过门闩的插件收到信封 `{ topic, surface, pluginId, data }`。`pluginId` 是接收方。

#### ~~`eventBus.setTopicGate(pluginId, gate)`~~（已移除）

首版由 `createHostBridge` 写入，`gate` 为 `null` 时清门闩。现行改为建桥时 `capabilityGate.set(id, freezeCapabilities(d))`，投递时 `capabilityGate.allowsTopic(pluginId, topic, surface)` 按冻结快照裁决；宿主侧统一走 `topics.publish`（内部 `emitTopic`）。见 [11](./11-宿主数据主题如何投递.md) 与 [14](./14-全局通信逐逻辑拆解.md)。

#### `channelBus.set(name, data, from, opts?)`

校验通道名、门闩与载荷后覆盖该通道快照，并通知主站监听者和已声明插件。`from` 为 `'host'` 或插件 id，插件写入须过 `capabilityGate.allowsChannel`；`opts` 可带 `to` / `fromSync` / `at` / `windowId` / `logicalClock` / `tombstone` / `pluginOwnership`。主站写入统一经 `channels.set`（内部 `messageBus.setState`）。逐逻辑见 [14](./14-全局通信逐逻辑拆解.md) 的 L13。

#### `channelBus.get(name)`

返回该通道快照克隆。从未写过或名字非法时返回 `undefined`。

#### `channelBus.onHost(name, handler)` / `offHost` / `onPlugin` / `offPlugin` / ~~`setGate`（已移除）~~ / `clearPlugin`

主站监听不查名单；插件监听须过 `capabilityGate.allowsChannel`（冻结快照，空名单默认拒绝）。`clearPlugin` 清该插件监听、归属快照、RPC 处理器与冻结快照，保留审计轨迹并广播 `clear-plugin`。首版细节见 [12](./12-主子全局通道如何投递.md)，现行见 [14](./14-全局通信逐逻辑拆解.md)。

#### `createPluginSyncBus(config)`

| 参数 | 作用 |
| --- | --- |
| `config.channel` | BroadcastChannel 名 |
| `config.windowIdKey` | sessionStorage 里存窗口 id 的键 |
| `config.logTag` | 日志前缀 |
| `config.transport.publishGlobal` | 可选。多 WebView 全局投递 |
| `config.transport.subscribeGlobal` | 可选。全局订阅 |

返回：

| 方法 | 作用 |
| --- | --- |
| `getWindowId()` | 当前窗 id，没有则生成并写入 sessionStorage |
| `publish(msg)` | 本窗派发 + BroadcastChannel + 可选全局。`msg` 必须有 `type` |
| `subscribe(handler)` | 订阅，返回取消函数 |

---

### 1.9 路由与侧栏注入

#### `createRouteInjector()` / `new RouteInjector()`

#### `RouteInjector.inject(pluginId, routes)`

| 参数 | 作用 |
| --- | --- |
| `pluginId` | 注入键。独立窗用 `popout:<id>` |
| `routes` | 路由数组。元素至少可有 `path` |

路径相同则保留已有 `Component`，只更新非函数字段，避免重复挂载。路径变化则整表替换并通知。

#### `RouteInjector.remove(pluginId)`

删除该键下全部路由并通知。

#### `RouteInjector.getRoutes()`

扁平返回当前全部动态路由。

#### `RouteInjector.subscribe(fn)`

订阅变化。

#### `sidebarInjector.add(item)`

| 字段 | 作用 |
| --- | --- |
| `item.pluginId` | 插件 id |
| `item.path` | 侧栏跳转路径 |
| `item.nameKey` | 当前实现写入插件 id，侧栏再解析标题 |
| `item.icon` | 图标 URL 或名字 |
| `item.order` | 排序 |
| `item.requiresAuth` | 可选 |

内容完全相同则不通知。按 `order` 排序。

#### `sidebarInjector.remove(pluginId)`

移除该插件菜单。

#### `sidebarInjector.subscribe(fn)`

订阅菜单变化。

#### `sidebarInjector.items`

当前菜单数组。

---

### 1.10 文案

#### `pickPluginLocaleText(value, locale)`

| 参数 | 作用 |
| --- | --- |
| `value` | 字符串或 `{ 'zh-CN'?, 'en-US'? }` |
| `locale` | 当前语言 |

优先当前 locale，再 `zh-CN`，再 `en-US`，否则空串。

---

### 1.11 样式隔离公开 API

#### `configureStyleIsolation(opts?)`

| 参数 | 作用 |
| --- | --- |
| `opts.themePropPattern` | 覆盖要剥离的 Host 主题 CSS 变量正则 |
| `opts.hostViteRootMarker` | Host 源码根标记，缺省 `/apps/frontend` |

#### `styleRealmKey(entry, remoteName?, pluginId?)`

计算样式域键。优先 `entry:<origin><dir/>`。

#### `beginPluginStyleCapture(pluginId, entry, remoteName?, opts?)`

开始捕获。返回结束函数。

| 参数 | 作用 |
| --- | --- |
| `pluginId` | 插件 id |
| `entry` | 用于 origin / realm |
| `remoteName` | 可选 |
| `opts.claimUnmarked` | 是否认领无标记新 style。load 阶段默认 true |

#### `attachPluginStyleIsolation(pluginId, entry, remoteName?)`

挂载期隔离：继续捕获（`claimUnmarked: false`）+ Portal 桥。返回 cleanup。

#### `ensurePluginPortalScope(pluginId, realm)`

只准备该插件的 portal 容器，不改全局认领。返回容器元素。抽屉把它当作 `container`。

#### `claimPluginPortalTarget(pluginId, realm)`

准备容器，并把全局认领指到该插件。打开会 Portal 的外壳之前同步调用。

#### `clearPluginPortalClaim(pluginId?)`

清除认领。若传入 `pluginId` 且当前认领不是它，则不做事。

#### `DEFAULT_HOST_THEME_CUSTOM_PROP`

默认要剥离的主题变量正则。

`__styleIsolationTest` 仅供 smoke，业务不要用。

---

## 2. `@dnhyxc-ai/federation-kit/react`

#### `FederationProvider({ host, children })`

把 `FederationHost` 放进 Context。

#### `useFederation()`

读 Context 或默认单例。都没有则抛错。

#### `useFederationSafe()`

没有则返回 `null`。

#### `FederationPlugin(props)` / 别名 `Plugin`

声明式挂载。

| 参数 | 作用 |
| --- | --- |
| `name` / `pluginId` | 插件 id，二者有一即可 |
| `className` | 根节点 class |
| `pageShell` | 是否走 pageShell 槽 |
| `variant` | `default` / `toolbar` |
| `part` | 兼容旧值 `toolbar` / `drawer-triggers` / `drawer` |
| `slots` | loading / error / missingIframeUrl / shell / rootClassName |
| `locale` | 覆盖语言。缺省跟 capabilities |
| `theme` | 覆盖主题。缺省跟 capabilities + appearance |
| `ErrorBoundary` | 错误边界组件 |
| `host` | 覆盖默认 host。跨入口双份打包时建议显式传入 |

#### `PluginView(props)`（原 `PluginHostView`）

无 design 依赖的挂载视图。

| 参数 | 作用 |
| --- | --- |
| `pluginId` | 插件 id |
| `manager` | 至少有 `get` / `ensurePlugin` |
| `locale` | 当前语言，热推到 bridge |
| `theme` | 可选。传入后热推 theme |
| `iframeBridge` | iframe 桥选项 |
| `pageShell` | 是否包 shell 槽 |
| `variant` | 影响 loading / error 槽 |
| `className` | 根 class |
| `slots` | UI 槽 |
| `ErrorBoundary` | 错误边界 |

#### `usePluginEnabled(pluginId)`

返回 boolean。

#### `usePluginEnabledState(pluginId)`

返回 `{ enabled, ready }`。`ready === false` 时不要展示「已下架」。

#### `useHostSurfacePlugins(surface)`

订阅某 surface 上已启用插件。

#### `useAreaPlugins(area)`

订阅某产品区已启用插件。

---

## 3. 本仓 `@/federation` 适配层

业务只从这里导入。

### 3.1 运行时

#### `mf`

`createFederation<RouteConfig>` 的本仓实例。配置见 `runtime/index.ts`。

#### `pluginManager` / `routeInjector` / `sidebarInjector` / `appRuntime`

分别指向 `mf.manager`、`mf.routeInjector`、`mf.sidebarInjector`、`mf.runtime`。

#### `HOST_API_VERSION`

当前 Host API 版本字符串。

#### `startFederation()`

已弃用，等同 `mf.start()`。

#### `getAppIframeBridgeOptions()`

等同 `mf.getIframeBridgeOptions()`。

#### `registerPluginHostPage(page)`

把 `PluginHostPage` 登记给 `createPluginRoute`。`PluginHostPage.tsx` 模块加载时会调用。

### 3.2 清单

#### `fetchPluginRegistry(opts?)`

| 参数 | 作用 |
| --- | --- |
| `opts.force` | true 时 URL 加 `t=timestamp`，并带 `Cache-Control: no-cache` |

失败回退缓存，再失败返回空清单。

#### `fetchPluginRegistryRawText()`

强制拉原文。能 parse 则 pretty-print，给编辑页用。

#### `savePluginRegistry(data)`

先 `assertRegistryUnique`、`assertRegistryHostApiCompatible`，刷新 `updatedAt`，`PUT` 到 remotes，再写缓存。返回保存后的对象。

#### `clearPluginRegistryCache()`

清本仓缓存键并通知。

#### `overlayUserEnabled(data)`

返回新对象，每条 `enabled` 换成当前账号偏好。不写回服务端。

#### `persistPluginEnabled(id, enabled)`

确认插件在清单中，写账号偏好，返回 overlay 后的清单。

#### `assertRegistryHostApiCompatible(data)`

本仓包装，使用 `HOST_API_VERSION` 与 `translateSync`。

#### `findRegistryClash(plugins)` / `assertRegistryUnique(plugins)`

冲突检测。前者返回 `{ key, params } | null`，后者有冲突则抛错。

#### `readPluginIcon(id)`

从缓存读 `menu.icon ?? host.icon`。

#### `formatRegistryUpdatedAt(d?)`

与 kit 同格式。

常量：`PLUGIN_REGISTRY_CACHE_KEY`、`PLUGIN_REGISTRY_FILENAME`（`plugins-registry.json`）、`PLUGIN_REGISTRY_STATIC_PATH`（`/remotes/plugins-registry.json`）。

### 3.3 账号偏好

#### `arePluginEnabledPrefsReady()`

内存偏好是否就绪。

#### `getPluginEnabledPref(id)`

同步读。未加载视为未启用。

#### `ensurePluginEnabledPrefsLoaded(userId?)`

拉 `GET /settings/plugin-enabled`。`userId` 缺省取当前登录用户。未登录则清空并标就绪。

#### `prefetchPluginEnabledPrefs(userId?)`

不 await 的预拉。

#### `setPluginEnabledPref(id, enabled)`

更新单个插件。未登录只改内存。

#### `clearPluginEnabledPrefsCache()`

清空内存并标未就绪。

### 3.4 布局与独立窗路由

#### `installLayoutRoutes(injector)`

保存注入器，立刻 `syncLayoutRoutes`，并订阅偏好变化。

#### `syncLayoutRoutes()`

按缓存清单把已知 layout 插件写入注入器。下架插件仍保留路由。

#### `childPath(routePath, parentPath)`

父路径必须是严格前缀。返回相对段，否则 `null`。

#### `underRoute(routePath, to)`

`to` 是否等于 `routePath`，或以 `routePath/`、`routePath?`、`routePath#` 开头。

#### `installPopoutRoutes(injector)` / `syncPopoutRoutes()`

把合法且 `path !== routePath` 的独立窗注成 `bare` 路由，键为 `popout:<id>`。

#### `LAYOUTS`

布局闭集。当前 `{ 'english-learning': '/english-learning' }`。

### 3.5 挂载组件

#### `PluginHostPage(props)`

| 参数 | 作用 |
| --- | --- |
| `pluginId` | 插件 id |
| `className` | 根 class |
| `part` | `toolbar` / `drawer-triggers` / `drawer` |
| `pageShell` | 是否包 `PluginPageShell` |
| `slots` | 覆盖默认 loading / error 槽 |

#### `LayoutPluginPage({ pluginId })`

布局插件页。偏好未就绪先等；已下架显示文案；否则挂 `PluginHostPage`。卸载时 `closeScopedVocabDrawers`。

#### `PluginPopoutPage({ pluginId })`

独立窗页。无 token 跳登录。外包 `PluginPopoutShell`。

#### `PluginPageShell({ children, className? })`

顶层插件页外壳。影院全屏时去掉边距。

#### `PluginPopoutShell({ children, className? })`

独立窗壳，顶栏可拖动。

#### `PluginErrorBoundary`

捕获插件渲染错误并展示。

#### `PluginIcon({ name?, className? })`

渲染注册表图标。URL 则拉 SVG 内联上色；否则兜底 Puzzle。

#### `loadPluginIconMarkup(name)`

给 `api.ui.readIconSvg` 用。返回 SVG 字符串或 `null`。

#### `isPluginIconUrl(value)` / `applyPluginIconUrl(data, pluginId, url)` / `normalizeSvgForHostIcon(text)`

判断是否 URL、把上传地址写回已有 icon 字段、把 SVG 文本规范成宿主可用部件。

#### `findAreaPluginByRoute(plugins, routePath)`

在区域插件里按 `routePath` 找一条。

### 3.6 扩展点页面 API

#### `useHostPointPage(input)`

| 参数 | 作用 |
| --- | --- |
| `pointId` | 扩展点 id |
| `context` | 页面上下文。`null` 表示清空 |
| `commands` | 页面闭包命令表 |
| `nativeOccupied` | 宿主自己占着右栏时为 true，分栏被藏起 |
| `onPanelReveal` | 分栏从关到开时让页面收起宿主栏 |
| `drawerStyle` | 抽屉样式 |
| `labeled` | 触发器显示文字 |
| `triggerTitle` | 盖过插件标题 |
| `triggerClassName` | 触发器 class |
| `drawerTitle` | 盖过抽屉标题 |

返回 `{ triggers, toolbar, panel, drawer, panelOpen, panelConcealed, revealPanel }`。

#### `HostPoint(props)`

| 参数 | 作用 |
| --- | --- |
| `pointId` / `slot` | 点与槽 |
| `payload` | action 槽点击时写入打开槽的载荷 |
| `part` | `trigger` 只画按钮，`body` 画正文 |
| `labeled` | 文字按钮 |
| `title` | 盖过插件标题 |
| `className` / `drawerClassName` / `drawerStyle` | 样式 |
| `concealed` | 分栏被盖住时按钮不算按下 |
| `onReveal` | 被盖住时再点，只露出分栏 |

#### `usePointContext(pointId, data)`

页面把上下文交给扩展点，离开时清空。

#### `getHostPoint(id)`

读编译后的点规格，没有则 `null`。

#### `POINT`

点 id 常量：`vocabCard`、`vocabLibrary`、`classicCard`、`classicLibrary`、`mistakes`、`review`、`favorites`、`dailyReading`、`dailyReadingArticle`、`ebookRead`、`knowledgeArticle`。

#### `layoutDrawerSlots`

布局要挂的抽屉列表，已按 order 排序。

#### `openPoint(pointId, pluginId, slot, payload)`

打开槽。成功 true。点 / 槽不存在，或插件未启用、槽位对不上，返回 false。

#### `closePoint(pointId, slot)`

关槽。若它盖着别人，只揭开被盖层。

#### `readSlot(pointId, slot)`

读会话 `{ pluginId, open, payload, covered }`。

#### `subscribeSlot(pointId, slot, listener)` / `subscribeSignals(listener)`

订阅槽或信号。

#### `publishPointContext(pointId, data)`

写入上下文，只保留目录声明的键。

#### `bindPointCommand(pointId, name, fn)`

绑定命令，返回解绑函数。后注册覆盖先注册。

#### `readStats(pointId)` / `readSignalRev()` / `isPointPending(pointId, pluginId, word)`

读统计、信号代数、某词是否进行中。

#### `concealOf` / `stackPeers` / `coversOpenTarget`

叠层查询，供 `HostPoint` 使用。

#### `closePageSlots(pointId)` / `isPageSlot(slot)` / `closeScopedVocabDrawers()`

关页面自挂槽；判断是否页面槽；布局整页卸载时关带 scope 的词库抽屉。

### 3.7 能力实现

#### `createSpeechApi()`

返回 `PluginSpeechApi`：`speak` / `stop` / `pause` / `resume`。插件不能指定缓存目录，固定 `plugin_speech`。`mode: 'article'` 走按句朗读。

#### `createPluginWindowApi(plugin)`

规格不合法返回 `null`。合法则返回 `PluginWindowApi`。

#### `acceptPopout(plugin)`

校验独立窗规格。通过则返回夹紧后的规格，否则 `null`。

#### `openPluginPopout(pluginId, options?)`

| 参数 | 作用 |
| --- | --- |
| `pluginId` | 插件 id |
| `options.handoff` | 可选。写入 URL query `handoff` |

无合法规格或无 title 则直接返回。

#### `stashPluginHandoff(pluginId, handoff)`

把 handoff 写入 sessionStorage，供同窗跳转后消费。

#### `bootPluginPopoutClose()`

启动后登记独立窗 label，并给当前窗绑关窗保存。

#### `runPluginWindowBeforeClose(pluginId)`

依次执行该插件登记的 beforeClose。

#### `pickLocalFilesForPlugins(options?)`

| 参数 | 作用 |
| --- | --- |
| `options.accept` | 如 `.mp4,.webm` |
| `options.multiple` | 是否多选，默认 false |
| `options.title` | 对话框标题 |

取消返回 `null`。成功返回 `{ path, name, src }[]`。

#### `readHostChromeTheme()` / `readHostIframeAppearance(theme?)`

读主站亮暗，以及给 iframe 的外观快照。

#### `setAppFullscreen(next)` / `getAppFullscreen()` / `subscribeAppFullscreen(fn)` / `installAppFullscreenExitSync()`

应用级全屏。插件走 `api.ui.setAppFullscreen`。Layout 挂一次退出同步。

#### `createHostPluginSyncBus(config)`

| 参数 | 作用 |
| --- | --- |
| `config.channel` | BroadcastChannel 名 |
| `config.windowIdKey` | 窗口 id 键 |
| `config.tauriEvent` | Tauri 事件名，缺省等于 channel |
| `config.logTag` | 日志前缀 |

### 3.8 宿主数据主题

这些函数不从 `@/federation` 再导出。业务页不要直接调用；写入通知由共享 HTTP 客户端触发。原理见 [11](./11-宿主数据主题如何投递.md)。

#### `installHostWriteNotify()`

把写入监听挂到共享 `HttpClient`。`runtime/index.ts` 用 `queueMicrotask` 调用。

#### `declaredHostWrites()`

返回注册表里全部合法 `host.writes`。不看是否上架。

#### `matchHostWrite(mutation)`

| 参数 | 作用 |
| --- | --- |
| `mutation.method` | `GET` / `HEAD` 返回空数组 |
| `mutation.path` | 识别路径 |
| `mutation.body` | 请求体，供 `hint` 取值 |
| `mutation.data` | 成功响应 data，供 `hint` 取值 |

返回命中数组。每项含 `topic`、`surface`、可选 `data`。

#### `declaredHostTopics()`

已上架且声明了 `event:topic` 的插件 `host.topics` 并集。

#### `declaredHostChannels()`

已上架且声明了 `event:channel` 的插件里，写出的 `host.channels` 并集。没写名单的插件不加名字；现行 `CapabilitySnapshot.channels` 空集即拒绝该插件的所有通道。

#### `channels` 门面（原 `hostChannel`，已删除）：get/envelope/set/watch/on/off/request/handle/plugin(id)/watchPlugins

宿主侧通道门面（`packages/federation-kit/src/host/channels.ts`），经 `@/federation` 再包装实例上下文。`set` 的 `from` 固定为 `host`；`watch` 是 `on(name, handler, true)` 的语义化别名（订阅即回放）；私有读写走 `channels.plugin(id)` 视图；批量订阅用 `channels.watchPlugins(handler, { fromPlugin: true, replay: true })`；诊断用 `channels.trace()` / `channels.audit()` / `channels.declared()`。

#### `topics.publish(topic, data, options?)`（原 `publishHostTopic`）

| 参数 | 作用 |
| --- | --- |
| `topic` | 主题名 |
| `data` | 定位提示或 `undefined` |
| `options.surface` | 页面 |

无人订阅则返回。同主题约 50ms 只投递最后一次。

#### `setHttpMutationListener(listener)`

`fetch.ts` 导出。`listener` 收到 `HttpMutation`：`method`、`path`、`body`、`data`。传 `null` 可卸掉。

---

## 4. 插件侧应消费的 Bridge

插件不直接调 kit。组件 props：

### `api.theme`

`'light' | 'dark'`。

### `api.locale`

`'zh-CN' | 'en-US'`。

### `api.navigate(to)`

需 `nav:subtree`。`to` 必须落在自己的 `routePath` 下。

### `api.event.on(event, handler)` / `off` / `emit`

订阅 Host 热推的 `locale`、`theme`，或插件自己的事件。这是本插件内部通道，主站保存划线不会走这里。

### `api.event.onTopic(topic, handler)` / `offTopic(topic, handler)`

须同时声明 `event:topic` 和非空 `host.topics`，否则这两个方法不存在。`topic` 还必须在 `host.topics` 里。`onTopic` 返回取消函数。回调参数是信封，不是列表。字段和投递规则见 [11](./11-宿主数据主题如何投递.md)。

### `api.channel.get/set/on/off`

须声明 `event:channel`，否则整个对象不存在。`host.channels` 是唯一白名单，空集即拒绝所有通道，权限由冻结的 `CapabilitySnapshot` 裁决；受限名与 `pluginId.短名` 一并拒绝。回调参数是信封 `{ channel, data, from, pluginId?, to? }`。现行字段与投递规则见 [14](./14-全局通信逐逻辑拆解.md)、[15](./15-全局通信治理与接入落地.md)，首版对照见 [12](./12-主子全局通道如何投递.md)。

### `api.http.get/post/put/delete`

需 `http:plugin-api`。走主站登录态。

### `api.ui.showToast({ message, type? })`

需 `ui:toast`。`type` 为 `success` / `error` / `info`。

### `api.ui.setAppFullscreen(full)`

需 `ui:toast` 且 Host 提供了该能力。

### `api.ui.downloadBlob({ fileName, data, mimeType? })`

返回 `{ ok, hostToasted, message? }`。

### `api.ui.pickLocalFiles(options?)`

取消 `null`。

### `api.ui.readIconSvg(url)`

把图标 URL 换成已上色 SVG 标记。

### `api.speech.speak(input)`

| 参数 | 作用 |
| --- | --- |
| `input.text` | 文本 |
| `input.mode` | `utterance` 或 `article` |
| `input.onSentence` | 文章模式当前句 |
| `input.onAwaiting` | 是否在等 TTS |
| `input.isActive` | 是否仍应继续播 |

另有 `stop` / `pause` / `resume`。需 `ui:speech`。

### `api.window`

需 `ui:window` 且官方插件。

| 方法 | 参数 | 作用 |
| --- | --- | --- |
| `isPopout()` | 无 | 当前是否在独立窗路径 |
| `getWindowId()` | 无 | 当前窗 id |
| `open(options?)` | `options.handoff` | 打开或聚焦独立窗 |
| `consumeHandoff()` | 无 | 取并清除 handoff |
| `registerBeforeClose(fn)` | 关窗前回调 | 返回取消函数 |
| `sync.publish(msg)` | 必须有 `type` | 跨窗发布 |
| `sync.subscribe(handler)` | 收 `PluginWindowMessage` | 返回取消函数 |

### `api.modules.point`

需 `modules:point`，且 `host.pointId` 能对上目录。

| 方法 | 参数 | 作用 |
| --- | --- | --- |
| `getContext()` | 无 | 页面上下文或 `null` |
| `getPayload(slot)` | 槽名 | 该槽载荷或 `null` |
| `subscribe(listener)` | 回调 | 上下文或任意槽变化 |
| `publishSignal(name, value)` | 信号名与值 | `pending`：`{ pluginId, key, on }`；`stats`：`{ total, loaded }` 或 `null` |
| `command(name, arg)` | 命令名与参数 | 调宿主命令。无参也要传 `undefined` |

### `api.modules.openThread(id)`

需 `modules:chat`。`id` 必须是字符串，否则抛 `INVALID_THREAD_ID`。整页进入 `/chat/c/${id}`。

### `plugin`

`{ id, version, routePath }`。`remote-docs` 用 `routePath` 决定打开哪一篇。

---

## 5. 后端接口

### `GET /settings/plugin-enabled`

需登录。返回 `{ enabledIds: string[] }`。

### `PUT /settings/plugin-enabled`

需登录。body `{ enabledIds: string[] }`，每项最长 64。全量覆盖当前用户。

### `PUT /api/upload/remotes/:filename`

需登录且超管。`filename` 只能是不含路径的 `.json`。body `{ content: string }`。`plugins-registry.json` 必须能 parse 且含 `plugins` 数组。写入 `uploads/remotes/`。

### `GET /remotes/plugins-registry.json`

静态读取清单。备用：`GET /api/upload/remotes/plugins-registry.json`。

---

## 6. 类型速查

### `EnabledStore`

| 字段 | 作用 |
| --- | --- |
| `get(pluginId)` | 是否启用 |
| `set(pluginId, enabled)` | 可选。写入 |
| `subscribe(fn)` | 可选 |
| `load()` | 可选。启动时拉取 |
| `isReady()` | 可选。缺省视为 true |

### `HostCapabilities`

| 字段 | 作用 |
| --- | --- |
| `getTheme` / `getLocale` / `navigate` | 必填语义，kit 有默认实现 |
| `toast` / `http` / `downloadBlob` / `setAppFullscreen` / `pickLocalFiles` / `readIconSvg` | 可选 UI / 网络 |
| `speech` | 工厂，返回朗读 API |
| `window` | 工厂，按插件返回独立窗 API 或 null |
| `modules` | 简单按 `modules:<key>` 装配 |
| `buildModules(permissions, plugin)` | 自定义装配，优先于 `modules` |
| `onLocaleChange` | 语言订阅 |
| `getAppearance` / `onAppearanceChange` | iframe 外观 |

### `PluginHostConfig`

运行时最终配置。字段见 `config/types.ts`：`hostApiVersion`、`prod`、`signaturePublicKey`、`storagePrefix`、`registryCacheKey`、`fetchRegistry`、`persistEnabled`、`enabledStore`、`capabilities`、`styleIsolation`、`iframeChannel`、`createRouteElement`、`iframeRpcHandlers`、`translate`。

### `LoadedPlugin.status`

`registered` / `loading` / `activated` / `failed` / `unloaded`。

### `HostIframeAppearance`

| 字段 | 作用 |
| --- | --- |
| `theme` | light / dark |
| `cssVars` | 计算后的 CSS 变量 |
| `darkClass` | 是否给 iframe 加 `.dark`，必须与 Host 一致 |
