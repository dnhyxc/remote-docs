# API method reference

> **Current implementation note (2026-12-29 declarative integration refactor)**: This chapter preserves the first-generation `createFederation` / hand-written Router / `globalThis` bus baseline for comparison. The current architecture authority is [17-声明式宿主接入重构](./17-声明式宿主接入重构.md) (`createFederationApp`, `<FederationApp>`, `<PointSlot>`, instance-scoped `FederationInstanceContext` and official presets); full code with line-by-line Chinese comments is in [声明式内核与自定义体系](../../plugins/声明式内核与自定义体系.md), [实例隔离与通信内核](../../plugins/实例隔离与通信内核.md), [声明式React绑定与预设](../../plugins/声明式React绑定与预设.md), [宿主声明式收口](../../plugins/宿主声明式收口.md), and [联邦CLI与最小宿主](../../plugins/联邦CLI与最小宿主.md). Where they conflict with this chapter, chapter 17 and the current source win.
>
> **Migration in this chapter**: `createFederation(options?)` remains the low-level kernel, but hosts call `createFederationApp(options)`; `globalThis.__dnhyxc_ai_federation_default__` is only the default compatibility fallback of `FederationInstanceContext`; `useHostPointPage` → `useExtensionPointPage` / `<PointSlot>`; new APIs include `Customizable<T>`, `defineExtensionPoint`, `createExtensionRegistry`, `installHostChannelBridges`.

This document lists public methods, parameters, and return values in the source. Grouped by package and module. Unexported internal functions are mentioned only when needed to understand the chain.

> **Current implementation note (2026-12-26)**: global communication converges on the `channels` / `topics` facades (internal `messageBus`) and a frozen capability gate; empty `host.channels` denies all channels, and the catalog enforces `integrity` + ECDSA signature. The facade (`channels` / `topics`, internal `messageBus`) / `capabilityGate` / `CapabilitySnapshot` / `FedEnvelope` and the logic-by-logic explanation are in [13](./13-全局通信实现原理与统一门面.md), [14](./14-全局通信逐逻辑拆解.md), [15](./15-全局通信治理与接入落地.md); first-version channel/topic sections remain as historical comparisons.

---

## 1. `@dnhyxc-ai/federation-kit` entry

### 1.1 Create and singleton

#### `createFederation(options?)`

Create a Host federation instance. Default `asDefault: true` writes the global singleton for `<PluginView />`.

| Parameter | Type | Role |
| --- | --- | --- |
| `options.registryUrl` | `string` | Simplest integration: kit fetches this URL itself and writes cache. Mutually exclusive with `fetchRegistry` |
| `options.fetchRegistry` | `(opts?: { force?: boolean }) => Promise<PluginRegistry>` | Custom catalog fetch. This repo passes `fetchPluginRegistry` |
| `options.hostApiVersion` | `string` | Host API version. Default `1.0.0` |
| `options.prod` | `boolean` | Whether production. Affects whether entry may be http. Default looks at `process.env.NODE_ENV` |
| `options.signaturePublicKey` | `string` | Admission contract verification public key (SPKI PEM). Mandatory; missing key rejects everything. This repo passes `PLUGIN_SIGNATURE_PUBLIC_KEY` |
| `options.storagePrefix` | `string` | Local storage prefix. Default `mf.plugin`. This repo uses `dnhyxc.plugin` |
| `options.registryCacheKey` | `string` | Catalog cache key. Default `${storagePrefix}.registry.v1` |
| `options.iframeChannel` | `string` | iframe postMessage channel. Default `mf-iframe`. This repo uses `dnhyxc-mf-iframe` |
| `options.enabledStore` | `EnabledStore` | Listing-prefs store. Default uses localStorage, key `${prefix}.enabled.v1` |
| `options.persistEnabled` | `(id, enabled) => Promise<PluginRegistry>` | Refresh after listing. This repo writes account prefs and does not change the catalog |
| `options.capabilities` | `Partial<HostCapabilities>` | Override default theme / locale / navigation, etc. |
| `options.styleIsolation` | `StyleIsolationConfig` | Theme-variable regex, Host Vite root marker |
| `options.iframeRpcHandlers` | `Record<string, handler>` | Extend iframe RPC |
| `options.translate` | `(key, params?) => string` | kit copy goes through host i18n |
| `options.createRoute` | `(meta) => TRoute` | Turn a plugin descriptor into a host route object |
| `options.HostPage` | `ComponentType<{ pluginId, pageShell? }>` | When `createRoute` is not provided, generate the default route with this page |
| `options.routeInjector` | `RouteInjector<TRoute>` | Reuse an external injector. Default creates a new one |
| `options.asDefault` | `boolean` | Whether to set as the default singleton. Default true |

Returns `FederationHost<TRoute>`:

| Field | Role |
| --- | --- |
| `start()` | Fetch catalog, mount route / sidebar shell. Equivalent to `runtime.init()` |
| `runtime` | Runtime object |
| `manager` | `PluginManager` |
| `routeInjector` | Route injector |
| `sidebarInjector` | Sidebar injector |
| `setNavigate(fn)` | Hand host route navigation to the Bridge. `fn(to)` receives the target path |
| `onRoutesChange(fn)` | Subscribe to route-injection changes; returns an unsubscribe function |
| `getIframeBridgeOptions()` | locale / appearance / extraRpc for the iframe bridge |
| `config` | Final `PluginHostConfig` |

#### `createFederationFromUrl(registryUrl, opts?)`

Convenience function that only takes a catalog URL. `opts` is the same as `CreateFederationOptions`, but must not include `registryUrl` again.

#### `getDefaultFederation()`

Read the default singleton. Look at the module-local variable first, then `globalThis.__dnhyxc_ai_federation_default__`, to handle dual packaging of `.` and `./react`.

#### `setDefaultFederation(host)`

Write or clear the default singleton. `host` is `FederationHost | null`.

---

### 1.2 PluginManager

Created by `createPluginRuntime`; this repo uses it via `mf.manager` / `pluginManager`.

#### `setNavigate(fn)`

| Parameter | Role |
| --- | --- |
| `fn` | `(to: string) => void`. After this, Bridge navigate goes here |

#### `get(id)`

Returns `LoadedPlugin | undefined` for that id. Includes `meta`, `bridge`, `mod`, `status`, `error`, `bust`.

#### `list()`

Returns all `LoadedPlugin` currently in memory.

#### `init()`

Startup: `enabledStore.load` → `fetchRegistry({ force: true })` → `mountShell` for enabled plugins → plugins with `preload === 'eager'` call `loadPlugin` in a microtask.

#### `syncEnabledShells()`

Fetch the catalog again, mount shells for enabled plugins, unload disabled ones, then `notifyPluginEnabled`.

#### `ensurePlugin(id, opts?)`

Load on demand and guarantee `activated`.

| Parameter | Role |
| --- | --- |
| `id` | Plugin id |
| `opts.force` | When true, ignore already-activated / already-failed cache and force reload |

Returns `LoadedPlugin`. Throws if the catalog has no such enabled plugin, or load fails.

#### `loadPlugin(meta, opts?, bustToken?)`

| Parameter | Role |
| --- | --- |
| `meta` | `PluginDescriptor` |
| `opts.force` | Force reload |
| `bustToken` | Already computed bust. Default internally `resolvePluginBust` |

If already activated and bust is the same and not force, return immediately. A bust change unloads first, then loads.

#### `unloadPlugin(id)`

Call `deactivate`, clear that plugin’s events, unmount the sidebar. When `injectRoute === false`, keep the route. In-memory status becomes `unloaded`.

#### `setEnabled(id, enabled)`

| Parameter | Role |
| --- | --- |
| `id` | Plugin id |
| `enabled` | true to list, false to unlist |

`persistEnabled` first, then mount the shell or unload.

---

### 1.3 Verification

#### `satisfiesRange(version, range)`

| Parameter | Role |
| --- | --- |
| `version` | Actual version; may have a `v` prefix |
| `range` | `^x.y.z` / `>=x.y.z` / exact `x.y.z` |

Returns boolean. Unparseable yields false. `^0.y.z` only allows the same minor.

#### `entryUrlAllowed(entry, opts?)`

| Parameter | Role |
| --- | --- |
| `entry` | Absolute URL |
| `opts.prod` | Forbid http in production |

https always passes. Non-production allows `http://localhost` and `http://127.0.0.1`.

#### `configureVerifyEnv(env)`

Merge verification environment.

| Parameter | Role |
| --- | --- |
| `env.hostApiVersion` | Host API version |
| `env.prod` | Whether production |
| `env.translate` | Error-copy translation |

#### `verifyPlugin(descriptor)`

Verify one plugin. Failure throws `PluginVerifyError`; `code` is `TRUST` / `ORIGIN` / `HOST_API` / `SIGNATURE` / `IFRAME` (`INTEGRITY` was removed with the compatibility layer).

Untrusted checks `iframeUrl` and protocol, then still verifies the admission contract signature. Trusted checks entry protocol, hostApiRange, `signatureScheme === 'admission-v1'`, and then performs a purely local ECDSA verification of `admissionPayload()` with no `fetch(entry)`; see L02 of [14](./14-全局通信逐逻辑拆解.md) and [16](./16-准入契约签名运行过程与工作原理.md).

---

### 1.4 Module Federation loading

#### `withBust(url, bust)`

Write or overwrite query parameter `v` on the URL. If `bust` is empty, return as-is.

#### `pluginBust(meta, buildId?)`

| Parameter | Role |
| --- | --- |
| `meta.version` | Plugin version |
| `buildId` | Manifest content fingerprint. Not passed for untrusted plugins |

Returns `version` or `version@buildId`.

#### `fetchEntryBuildId(entry)`

Fetch the manifest and return the content fingerprint string.

#### `resolvePluginBust(meta)`

| Parameter | Role |
| --- | --- |
| `meta.version` / `entry` / `trust` | Untrusted returns version only; trusted fetches the manifest then appends the fingerprint |

#### `registerRemote(descriptor, bust?)`

Register a remote with the MF instance. `name` is `remoteName` or `id`. `entry` is the resolved remoteEntry.js plus bust. `force: true` overwrites the old registration.

#### `loadRemoteApp(descriptor)`

`loadRemote(remoteName/expose)`, requires `default`, then `normalizePluginModule`. Returns `PluginModule`.

#### `isVueRemoteModule(raw, meta)`

Decide whether this is a Vue Remote. `meta.framework` first, then `framework` / `mfFramework` on the module, finally look at `default.mount`.

#### `pickPluginLifecycle(raw)`

Parse activate / deactivate. Named exports take priority; otherwise read same-named functions on `default`.

#### `normalizePluginModule(raw, meta)`

Turn the raw loadRemote module into a Host-usable `PluginModule`. Vue is replaced with a React bridge component. Missing default throws. Missing lifecycle only logs info.

---

### 1.5 Registry cache

#### `formatRegistryUpdatedAt(d?)`

Format a date as `YYYY/MM/DD HH:mm:ss`. `d` defaults to now.

#### `readRegistryCache(cacheKey)`

Read localStorage. Returns `null` when missing, parse fails, or `plugins` is an empty array.

#### `writeRegistryCache(cacheKey, data)`

Write cache. If content is identical to the existing string, do not write and do not notify. Otherwise write and `notifyPluginEnabled`.

#### `clearRegistryCache(cacheKey)`

Delete cache and notify.

#### `assertRegistryHostApiCompatible(data, hostApiVersion, translate?)`

Scan every plugin’s `hostApiRange` before save or startup. Throw if a field is missing or does not cover.

---

### 1.6 Listing prefs (kit side)

#### `configureEnabledGetter(get)`

Inject `(id: string) => boolean`. `createPluginRuntime` wires this to `enabledStore.get`.

#### `configureEnabledReady(get)`

Inject `() => boolean`. Treated as not ready until configured.

#### `isEnabledPrefsReady()`

Whether prefs have been fetched.

#### `isPluginEnabled(id)`

Whether currently listed.

#### `notifyPluginEnabled()`

Notify all subscribers. Catalog cache writes, prefs changes, and listing operations all reach here.

#### `subscribePluginEnabled(fn)`

Subscribe to changes; returns an unsubscribe function.

#### `configureHostSurfaceCacheKey(key)`

Tell `listHostSurfacePlugins` / `readCachedPlugins` which localStorage key to use.

#### `readCachedPlugins()`

Synchronously read the cached `plugins` array. Failure returns `[]`.

#### `listHostSurfacePlugins(surface)`

Enabled plugins with `host.pointId === surface`, sorted by `host.order` ascending, default 100.

#### `listAreaPlugins(area)`

Enabled plugins with `areaMenu.area === area`, sorted by `areaMenu.order` ascending.

---

### 1.7 Bridge

#### `createHostBridge(descriptor, capabilities, navigate?)`

| Parameter | Role |
| --- | --- |
| `descriptor` | Plugin descriptor; uses `permissions`, `routePath`, `trust`, `host` |
| `capabilities` | Host capability table |
| `navigate` | Optional. Default uses `capabilities.navigate` |

Returns a frozen `HostBridgeProps`.

#### `deepFreeze(value)`

Recursive `Object.freeze`. Already frozen or non-object values are returned as-is.

#### `createVueHostBridge(expose, pluginId?)`

| Parameter | Role |
| --- | --- |
| `expose` | `mount` function or `{ mount, unmount?, activate?, deactivate? }` |
| `pluginId` | Used in error messages |

Returns a React component. Internally renders a div with `data-plugin-root`, `data-mf-framework="vue"`, and mounts in layoutEffect.

#### `attachIframeBridge(iframe, bridge, targetOrigin, opts)`

| Parameter | Role |
| --- | --- |
| `iframe` | Target iframe element |
| `bridge` | Bridge already trimmed by permissions |
| `targetOrigin` | `postMessage` target origin. `*` means do not validate source origin |
| `opts.channel` | Channel name. Default `dnhyxc-mf-iframe` |
| `opts.getLocale` | Read current locale |
| `opts.onLocaleChange` | Subscribe to locale changes |
| `opts.getAppearance` | Read theme snapshot |
| `opts.onAppearanceChange` | Subscribe to appearance changes |
| `opts.extraRpc` | Extra RPC method table |

Returns a cleanup function.

Constants: `DEFAULT_MF_IFRAME_CHANNEL`, `MF_IFRAME_CHANNEL` (the latter is deprecated; same value).

---

### 1.8 Events and cross-window bus

#### `eventBus.on(pluginId, event, handler)`

Subscribe isolated by plugin. Host sends `locale`, `theme` to plugins.

#### `eventBus.off(pluginId, event, handler)`

Unsubscribe.

#### `eventBus.emit(pluginId, event, data?)`

Dispatch. A single handler throwing only logs and does not affect other handlers.

#### `eventBus.clearPlugin(pluginId)`

On unload, clear all listeners for that plugin, including topic listeners and the topic gate.

#### `eventBus.onTopic(pluginId, topic, handler)`

Register by topic name. Returns an unsubscribe function. Delivery still goes through that plugin’s topic gate.

#### `eventBus.offTopic(pluginId, topic, handler)`

Unsubscribe from a topic with the same function reference.

#### `eventBus.emitTopic(topic, pending)`

`pending.surface` is required. `pending.data` is an optional locator hint. Plugins that pass the gate receive `{ topic, surface, pluginId, data }`. `pluginId` is the receiver.

#### ~~`eventBus.setTopicGate(pluginId, gate)`~~ (removed)

First version: written by `createHostBridge`, with `null` clearing the gate. Current: `capabilityGate.set(id, freezeCapabilities(d))` at bridge creation and `capabilityGate.allowsTopic(pluginId, topic, surface)` on delivery; the host entry goes through `topics.publish` (internal `emitTopic`). See [11](./11-宿主数据主题如何投递.md) and [14](./14-全局通信逐逻辑拆解.md).

#### `channelBus.set(name, data, from, opts?)`

After validating name, gate and payload, overwrite that channel’s snapshot and notify host listeners and declared plugins. `from` is `'host'` or a plugin id; plugin writes must pass `capabilityGate.allowsChannel`. `opts` may carry `to` / `fromSync` / `at` / `windowId` / `logicalClock` / `tombstone` / `pluginOwnership`. Host writes go through `channels.set` (internal `messageBus.setState`). See L13 of [14](./14-全局通信逐逻辑拆解.md).

#### `channelBus.get(name)`

Return a clone of that channel’s snapshot. Never written, or an illegal name, returns `undefined`.

#### `channelBus.onHost(name, handler)` / `offHost` / `onPlugin` / `offPlugin` / ~~`setGate` (removed)~~ / `clearPlugin`

Host listeners do not check lists; plugin listeners must pass `capabilityGate.allowsChannel` (frozen snapshot, empty list denies by default). `clearPlugin` clears listeners, owned snapshots, RPC handlers and the frozen snapshot, keeps the audit trail and broadcasts `clear-plugin`. First version in [12](./12-主子全局通道如何投递.md), current in [14](./14-全局通信逐逻辑拆解.md).

#### `createPluginSyncBus(config)`

| Parameter | Role |
| --- | --- |
| `config.channel` | BroadcastChannel name |
| `config.windowIdKey` | sessionStorage key that stores the window id |
| `config.logTag` | Log prefix |
| `config.transport.publishGlobal` | Optional. Global delivery across multiple WebViews |
| `config.transport.subscribeGlobal` | Optional. Global subscribe |

Returns:

| Method | Role |
| --- | --- |
| `getWindowId()` | Current window id; generate and write sessionStorage if missing |
| `publish(msg)` | Dispatch in this window + BroadcastChannel + optional global. `msg` must have `type` |
| `subscribe(handler)` | Subscribe; returns an unsubscribe function |

---

### 1.9 Route and sidebar injection

#### `createRouteInjector()` / `new RouteInjector()`

#### `RouteInjector.inject(pluginId, routes)`

| Parameter | Role |
| --- | --- |
| `pluginId` | Injection key. Popout uses `popout:<id>` |
| `routes` | Route array. Elements may at least have `path` |

If the path is the same, keep the existing `Component` and only update non-function fields, to avoid remounting. If the path changes, replace the whole table and notify.

#### `RouteInjector.remove(pluginId)`

Delete all routes under that key and notify.

#### `RouteInjector.getRoutes()`

Return all current dynamic routes flattened.

#### `RouteInjector.subscribe(fn)`

Subscribe to changes.

#### `sidebarInjector.add(item)`

| Field | Role |
| --- | --- |
| `item.pluginId` | Plugin id |
| `item.path` | Sidebar navigation path |
| `item.nameKey` | Current implementation writes the plugin id; the sidebar then resolves the title |
| `item.icon` | Icon URL or name |
| `item.order` | Sort |
| `item.requiresAuth` | Optional |

If content is identical, do not notify. Sort by `order`.

#### `sidebarInjector.remove(pluginId)`

Remove that plugin’s menu.

#### `sidebarInjector.subscribe(fn)`

Subscribe to menu changes.

#### `sidebarInjector.items`

Current menu array.

---

### 1.10 Copy

#### `pickPluginLocaleText(value, locale)`

| Parameter | Role |
| --- | --- |
| `value` | String or `{ 'zh-CN'?, 'en-US'? }` |
| `locale` | Current locale |

Prefer current locale, then `zh-CN`, then `en-US`, otherwise empty string.

---

### 1.11 Style-isolation public API

#### `configureStyleIsolation(opts?)`

| Parameter | Role |
| --- | --- |
| `opts.themePropPattern` | Override the regex of Host theme CSS variables to strip |
| `opts.hostViteRootMarker` | Host source root marker, default `/apps/frontend` |

#### `styleRealmKey(entry, remoteName?, pluginId?)`

Compute the style-realm key. Prefer `entry:<origin><dir/>`.

#### `beginPluginStyleCapture(pluginId, entry, remoteName?, opts?)`

Start capture. Returns an end function.

| Parameter | Role |
| --- | --- |
| `pluginId` | Plugin id |
| `entry` | Used for origin / realm |
| `remoteName` | Optional |
| `opts.claimUnmarked` | Whether to claim unmarked new styles. Load phase defaults to true |

#### `attachPluginStyleIsolation(pluginId, entry, remoteName?)`

Mount-phase isolation: keep capturing (`claimUnmarked: false`) + Portal bridge. Returns cleanup.

#### `ensurePluginPortalScope(pluginId, realm)`

Only prepare that plugin’s portal container; do not change global claim. Returns the container element. Drawers use it as `container`.

#### `claimPluginPortalTarget(pluginId, realm)`

Prepare the container and point global claim at that plugin. Call synchronously before opening a shell that will Portal.

#### `clearPluginPortalClaim(pluginId?)`

Clear the claim. If `pluginId` is passed and the current claim is not it, do nothing.

#### `DEFAULT_HOST_THEME_CUSTOM_PROP`

Default regex of theme variables to strip.

`__styleIsolationTest` is for smoke only; business code should not use it.

---

## 2. `@dnhyxc-ai/federation-kit/react`

#### `FederationProvider({ host, children })`

Put `FederationHost` into Context.

#### `useFederation()`

Read Context or the default singleton. Throw if neither exists.

#### `useFederationSafe()`

Return `null` if missing.

#### `PluginView(props)` / alias `Plugin`

Declarative mount.

| Parameter | Role |
| --- | --- |
| `name` / `pluginId` | Plugin id; either one is enough |
| `className` | Root node class |
| `pageShell` | Whether to use the pageShell slot |
| `variant` | `default` / `toolbar` |
| `part` | Compatible old values `toolbar` / `drawer-triggers` / `drawer` |
| `slots` | loading / error / missingIframeUrl / shell / rootClassName |
| `locale` | Override locale. Default follows capabilities |
| `theme` | Override theme. Default follows capabilities + appearance |
| `ErrorBoundary` | Error-boundary component |
| `host` | Override default host. Recommended to pass explicitly when dual-entry packaging happens |

#### `PluginView(props)`

Mount view with no design dependency.

| Parameter | Role |
| --- | --- |
| `pluginId` | Plugin id |
| `manager` | At least has `get` / `ensurePlugin` |
| `locale` | Current locale, hot-pushed to the bridge |
| `theme` | Optional. After passing, hot-push theme |
| `iframeBridge` | iframe bridge options |
| `pageShell` | Whether to wrap the shell slot |
| `variant` | Affects loading / error slots |
| `className` | Root class |
| `slots` | UI slots |
| `ErrorBoundary` | Error boundary |

#### `usePluginEnabled(pluginId)`

Returns boolean.

#### `usePluginEnabledState(pluginId)`

Returns `{ enabled, ready }`. When `ready === false`, do not show “unlisted”.

#### `useHostSurfacePlugins(surface)`

Subscribe to enabled plugins on a surface.

#### `useAreaPlugins(area)`

Subscribe to enabled plugins in a product area.

---

## 3. This repo `@/federation` adapter

Business code only imports from here.

### 3.1 Runtime

#### `mf`

This repo’s instance of `createFederation<RouteConfig>`. Config is in `runtime/index.ts`.

#### `pluginManager` / `routeInjector` / `sidebarInjector` / `appRuntime`

Point to `mf.manager`, `mf.routeInjector`, `mf.sidebarInjector`, `mf.runtime` respectively.

#### `HOST_API_VERSION`

Current Host API version string.

#### `startFederation()`

Deprecated; equivalent to `mf.start()`.

#### `getAppIframeBridgeOptions()`

Equivalent to `mf.getIframeBridgeOptions()`.

#### `registerPluginHostPage(page)`

Register `PluginHostPage` for `createPluginRoute`. `PluginHostPage.tsx` calls this when the module loads.

### 3.2 Catalog

#### `fetchPluginRegistry(opts?)`

| Parameter | Role |
| --- | --- |
| `opts.force` | When true, add `t=timestamp` to the URL and send `Cache-Control: no-cache` |

Failure falls back to cache; further failure returns an empty catalog.

#### `fetchPluginRegistryRawText()`

Force-fetch the raw text. If parseable, pretty-print for the editor page.

#### `savePluginRegistry(data)`

First `assertRegistryUnique`, `assertRegistryHostApiCompatible`, refresh `updatedAt`, `PUT` to remotes, then write cache. Returns the saved object.

#### `clearPluginRegistryCache()`

Clear this repo’s cache key and notify.

#### `overlayUserEnabled(data)`

Return a new object with each `enabled` replaced by current account prefs. Does not write back to the server.

#### `persistPluginEnabled(id, enabled)`

Confirm the plugin is in the catalog, write account prefs, return the overlaid catalog.

#### `assertRegistryHostApiCompatible(data)`

This repo wrapper; uses `HOST_API_VERSION` and `translateSync`.

#### `findRegistryClash(plugins)` / `assertRegistryUnique(plugins)`

Conflict detection. The former returns `{ key, params } | null`; the latter throws if there is a conflict.

#### `readPluginIcon(id)`

Read `menu.icon ?? host.icon` from cache.

#### `formatRegistryUpdatedAt(d?)`

Same format as kit.

Constants: `PLUGIN_REGISTRY_CACHE_KEY`, `PLUGIN_REGISTRY_FILENAME` (`plugins-registry.json`), `PLUGIN_REGISTRY_STATIC_PATH` (`/remotes/plugins-registry.json`).

### 3.3 Account prefs

#### `arePluginEnabledPrefsReady()`

Whether in-memory prefs are ready.

#### `getPluginEnabledPref(id)`

Synchronous read. Treated as not enabled if not loaded.

#### `ensurePluginEnabledPrefsLoaded(userId?)`

Fetch `GET /settings/plugin-enabled`. `userId` defaults to the currently logged-in user. If not logged in, clear and mark ready.

#### `prefetchPluginEnabledPrefs(userId?)`

Prefetch without await.

#### `setPluginEnabledPref(id, enabled)`

Update a single plugin. When not logged in, only change memory.

#### `clearPluginEnabledPrefsCache()`

Clear memory and mark not ready.

### 3.4 Layout and popout routes

#### `installLayoutRoutes(injector)`

Save the injector, immediately `syncLayoutRoutes`, and subscribe to prefs changes.

#### `syncLayoutRoutes()`

Write known layout plugins from the cached catalog into the injector. Unlisted plugins still keep their routes.

#### `childPath(routePath, parentPath)`

The parent path must be a strict prefix. Return the relative segment, otherwise `null`.

#### `underRoute(routePath, to)`

Whether `to` equals `routePath`, or starts with `routePath/`, `routePath?`, or `routePath#`.

#### `installPopoutRoutes(injector)` / `syncPopoutRoutes()`

Inject valid popouts with `path !== routePath` as `bare` routes, keyed `popout:<id>`.

#### `LAYOUTS`

Layout closed set. Currently `{ 'english-learning': '/english-learning' }`.

### 3.5 Mount components

#### `PluginHostPage(props)`

| Parameter | Role |
| --- | --- |
| `pluginId` | Plugin id |
| `className` | Root class |
| `part` | `toolbar` / `drawer-triggers` / `drawer` |
| `pageShell` | Whether to wrap `PluginPageShell` |
| `slots` | Override default loading / error slots |

#### `LayoutPluginPage({ pluginId })`

Layout plugin page. Wait first if prefs are not ready; show unlisted copy if unlisted; otherwise mount `PluginHostPage`. On unmount, `closeScopedVocabDrawers`.

#### `PluginPopoutPage({ pluginId })`

Popout page. Redirect to login if there is no token. Wrapped in `PluginPopoutShell`.

#### `PluginPageShell({ children, className? })`

Top-level plugin page shell. Remove margins in cinema fullscreen.

#### `PluginPopoutShell({ children, className? })`

Popout shell; the top bar is draggable.

#### `PluginErrorBoundary`

Catch plugin render errors and display them.

#### `PluginIcon({ name?, className? })`

Render a registry icon. If URL, fetch SVG and inline-color it; otherwise fall back to Puzzle.

#### `loadPluginIconMarkup(name)`

For `api.ui.readIconSvg`. Returns an SVG string or `null`.

#### `isPluginIconUrl(value)` / `applyPluginIconUrl(data, pluginId, url)` / `normalizeSvgForHostIcon(text)`

Decide whether a value is a URL, write the upload address back onto existing icon fields, and normalize SVG text into host-usable parts.

#### `findAreaPluginByRoute(plugins, routePath)`

Find one record in area plugins by `routePath`.

### 3.6 Extension-point page API

#### `useHostPointPage(input)`

| Parameter | Role |
| --- | --- |
| `pointId` | Extension-point id |
| `context` | Page context. `null` means clear |
| `commands` | Page closure command table |
| `nativeOccupied` | true when the host itself occupies the right column; the split pane is hidden |
| `onPanelReveal` | When the split pane goes from closed to open, let the page collapse the host column |
| `drawerStyle` | Drawer style |
| `labeled` | Triggers show text |
| `triggerTitle` | Override plugin title |
| `triggerClassName` | Trigger class |
| `drawerTitle` | Override drawer title |

Returns `{ triggers, toolbar, panel, drawer, panelOpen, panelConcealed, revealPanel }`.

#### `HostPoint(props)`

| Parameter | Role |
| --- | --- |
| `pointId` / `slot` | Point and slot |
| `payload` | Payload written to the open slot when an action slot is clicked |
| `part` | `trigger` draws only the button; `body` draws the content |
| `labeled` | Text button |
| `title` | Override plugin title |
| `className` / `drawerClassName` / `drawerStyle` | Styles |
| `concealed` | When the split pane is covered, the button does not count as pressed |
| `onReveal` | Click again while covered; only reveal the split pane |

#### `usePointContext(pointId, data)`

The page hands context to the extension point; cleared on leave.

#### `getHostPoint(id)`

Read the compiled point spec; `null` if missing.

#### `POINT`

Point id constants: `vocabCard`, `vocabLibrary`, `classicCard`, `classicLibrary`, `mistakes`, `review`, `favorites`, `dailyReading`, `dailyReadingArticle`, `ebookRead`, `knowledgeArticle`.

#### `layoutDrawerSlots`

Drawer list the layout should mount, already sorted by order.

#### `openPoint(pointId, pluginId, slot, payload)`

Open a slot. Success is true. Returns false if the point / slot does not exist, or the plugin is not enabled, or the slot does not match.

#### `closePoint(pointId, slot)`

Close a slot. If it covers someone else, only uncover the covered layer.

#### `readSlot(pointId, slot)`

Read session `{ pluginId, open, payload, covered }`.

#### `subscribeSlot(pointId, slot, listener)` / `subscribeSignals(listener)`

Subscribe to a slot or signals.

#### `publishPointContext(pointId, data)`

Write context; keep only keys declared in the catalog.

#### `bindPointCommand(pointId, name, fn)`

Bind a command; return an unbind function. Later registration overwrites earlier.

#### `readStats(pointId)` / `readSignalRev()` / `isPointPending(pointId, pluginId, word)`

Read stats, signal generation, and whether a word is in progress.

#### `concealOf` / `stackPeers` / `coversOpenTarget`

Stack queries, used by `HostPoint`.

#### `closePageSlots(pointId)` / `isPageSlot(slot)` / `closeScopedVocabDrawers()`

Close page-mounted slots; decide whether a slot is a page slot; close scoped word-library drawers when a layout full page unmounts.

### 3.7 Capability implementations

#### `createSpeechApi()`

Returns `PluginSpeechApi`: `speak` / `stop` / `pause` / `resume`. Plugins cannot specify a cache directory; it is fixed as `plugin_speech`. `mode: 'article'` uses sentence-by-sentence reading.

#### `createPluginWindowApi(plugin)`

Invalid spec returns `null`. Valid spec returns `PluginWindowApi`.

#### `acceptPopout(plugin)`

Validate popout spec. On pass, return the clamped spec; otherwise `null`.

#### `openPluginPopout(pluginId, options?)`

| Parameter | Role |
| --- | --- |
| `pluginId` | Plugin id |
| `options.handoff` | Optional. Written to URL query `handoff` |

Return immediately if there is no valid spec or no title.

#### `stashPluginHandoff(pluginId, handoff)`

Write handoff to sessionStorage, for consumption after same-window navigation.

#### `bootPluginPopoutClose()`

After startup, register popout labels and bind save-on-close for the current window.

#### `runPluginWindowBeforeClose(pluginId)`

Run that plugin’s registered beforeClose callbacks in order.

#### `pickLocalFilesForPlugins(options?)`

| Parameter | Role |
| --- | --- |
| `options.accept` | e.g. `.mp4,.webm` |
| `options.multiple` | Whether multi-select; default false |
| `options.title` | Dialog title |

Cancel returns `null`. Success returns `{ path, name, src }[]`.

#### `readHostChromeTheme()` / `readHostIframeAppearance(theme?)`

Read main-site light/dark, and the appearance snapshot for iframe.

#### `setAppFullscreen(next)` / `getAppFullscreen()` / `subscribeAppFullscreen(fn)` / `installAppFullscreenExitSync()`

App-level fullscreen. Plugins go through `api.ui.setAppFullscreen`. Layout mounts exit sync once.

#### `createHostPluginSyncBus(config)`

| Parameter | Role |
| --- | --- |
| `config.channel` | BroadcastChannel name |
| `config.windowIdKey` | Window id key |
| `config.tauriEvent` | Tauri event name; default equals channel |
| `config.logTag` | Log prefix |

### 3.8 Host data topics

These functions are not re-exported from `@/federation`. Business pages should not call them directly; write notices are triggered by the shared HTTP client. The principles are in [11](./11-宿主数据主题如何投递.md).

#### `installHostWriteNotify()`

Attach the write listener to the shared `HttpClient`. `runtime/index.ts` calls it through `queueMicrotask`.

#### `declaredHostWrites()`

Return every valid `host.writes` entry in the registry. Listing is ignored.

#### `matchHostWrite(mutation)`

| Parameter | Role |
| --- | --- |
| `mutation.method` | `GET` / `HEAD` return an empty array |
| `mutation.path` | Path used for recognition |
| `mutation.body` | Request body, used to read `hint` |
| `mutation.data` | Successful response data, used to read `hint` |

Returns an array of hits. Each item has `topic`, `surface`, and optional `data`.

#### `declaredHostTopics()`

Union of `host.topics` on enabled plugins that declared `event:topic`.

#### `declaredHostChannels()`

Union of written `host.channels` on enabled plugins that declared `event:channel`. Plugins that omitted the list add no names; currently an empty `CapabilitySnapshot.channels` denies all channels for that plugin.

#### `channels` facade (legacy `hostChannel`, removed): get/envelope/set/watch/on/off/request/handle/plugin(id)/watchPlugins

Host-side channel facade in `packages/federation-kit/src/host/channels.ts`, re-wrapped with instance context by `@/federation`. `set` fixes `from` to `host`; `watch` is the semantic alias of `on(name, handler, true)` (subscribe and replay); private reads/writes go through the `channels.plugin(id)` view; batch subscription uses `channels.watchPlugins(handler, { fromPlugin: true, replay: true })`; diagnostics via `channels.trace()` / `channels.audit()` / `channels.declared()`.

#### `topics.publish(topic, data, options?)` (former `publishHostTopic`)

| Parameter | Role |
| --- | --- |
| `topic` | Topic name |
| `data` | Locator hint or `undefined` |
| `options.surface` | Page |

Returns if nobody subscribed. The same topic delivers only the last write in about 50ms.

#### `setHttpMutationListener(listener)`

Exported from `fetch.ts`. `listener` receives `HttpMutation`: `method`, `path`, `body`, `data`. Pass `null` to detach.

---

## 4. Bridge that plugins should consume

Plugins do not call kit directly. Component props:

### `api.theme`

`'light' | 'dark'`.

### `api.locale`

`'zh-CN' | 'en-US'`.

### `api.navigate(to)`

Requires `nav:subtree`. `to` must fall under its own `routePath`.

### `api.event.on(event, handler)` / `off` / `emit`

Subscribe to Host hot-pushed `locale`, `theme`, or the plugin’s own events. This is an in-plugin channel. A highlight save on the main site does not travel here.

### `api.event.onTopic(topic, handler)` / `offTopic(topic, handler)`

Requires both `event:topic` and a non-empty `host.topics`; otherwise these methods are absent. `topic` must also be in `host.topics`. `onTopic` returns an unsubscribe function. The callback argument is the envelope, not the list. Fields and delivery rules are in [11](./11-宿主数据主题如何投递.md).

### `api.channel.get/set/on/off`

Requires `event:channel`; otherwise the whole object is absent. `host.channels` is the only allow-list: an empty set denies all channels, adjudicated by the frozen `CapabilitySnapshot`; restricted names and `pluginId.shortName` forms are rejected. The callback argument is the envelope `{ channel, data, from, pluginId?, to? }`. Current fields and delivery rules are in [14](./14-全局通信逐逻辑拆解.md) and [15](./15-全局通信治理与接入落地.md); first-version comparison in [12](./12-主子全局通道如何投递.md).

### `api.http.get/post/put/delete`

Requires `http:plugin-api`. Uses main-site login state.

### `api.ui.showToast({ message, type? })`

Requires `ui:toast`. `type` is `success` / `error` / `info`.

### `api.ui.setAppFullscreen(full)`

Requires `ui:toast` and Host providing that capability.

### `api.ui.downloadBlob({ fileName, data, mimeType? })`

Returns `{ ok, hostToasted, message? }`.

### `api.ui.pickLocalFiles(options?)`

Cancel is `null`.

### `api.ui.readIconSvg(url)`

Turn an icon URL into already-colored SVG markup.

### `api.speech.speak(input)`

| Parameter | Role |
| --- | --- |
| `input.text` | Text |
| `input.mode` | `utterance` or `article` |
| `input.onSentence` | Current sentence in article mode |
| `input.onAwaiting` | Whether waiting for TTS |
| `input.isActive` | Whether playback should continue |

Also `stop` / `pause` / `resume`. Requires `ui:speech`.

### `api.window`

Requires `ui:window` and an official plugin.

| Method | Parameters | Role |
| --- | --- | --- |
| `isPopout()` | None | Whether currently on a popout path |
| `getWindowId()` | None | Current window id |
| `open(options?)` | `options.handoff` | Open or focus the popout |
| `consumeHandoff()` | None | Take and clear handoff |
| `registerBeforeClose(fn)` | Callback before close | Returns an unsubscribe function |
| `sync.publish(msg)` | Must have `type` | Cross-window publish |
| `sync.subscribe(handler)` | Receives `PluginWindowMessage` | Returns an unsubscribe function |

### `api.modules.point`

Requires `modules:point`, and `host.pointId` must match the catalog.

| Method | Parameters | Role |
| --- | --- | --- |
| `getContext()` | None | Page context or `null` |
| `getPayload(slot)` | Slot name | That slot’s payload or `null` |
| `subscribe(listener)` | Callback | Context or any slot change |
| `publishSignal(name, value)` | Signal name and value | `pending`: `{ pluginId, key, on }`; `stats`: `{ total, loaded }` or `null` |
| `command(name, arg)` | Command name and argument | Call a host command. Pass `undefined` even when there is no argument |

### `api.modules.openThread(id)`

Requires `modules:chat`. `id` must be a string, otherwise throw `INVALID_THREAD_ID`. Enter `/chat/c/${id}` as a full page.

### `plugin`

`{ id, version, routePath }`. `remote-docs` uses `routePath` to decide which article to open.

---

## 5. Backend APIs

### `GET /settings/plugin-enabled`

Login required. Returns `{ enabledIds: string[] }`.

### `PUT /settings/plugin-enabled`

Login required. body `{ enabledIds: string[] }`, each item at most 64 chars. Full overwrite for the current user.

### `PUT /api/upload/remotes/:filename`

Login and super admin required. `filename` may only be a `.json` without a path. body `{ content: string }`. `plugins-registry.json` must parse and contain a `plugins` array. Written to `uploads/remotes/`.

### `GET /remotes/plugins-registry.json`

Static read of the catalog. Fallback: `GET /api/upload/remotes/plugins-registry.json`.

---

## 6. Type cheat sheet

### `EnabledStore`

| Field | Role |
| --- | --- |
| `get(pluginId)` | Whether enabled |
| `set(pluginId, enabled)` | Optional. Write |
| `subscribe(fn)` | Optional |
| `load()` | Optional. Fetch at startup |
| `isReady()` | Optional. Default treated as true |

### `HostCapabilities`

| Field | Role |
| --- | --- |
| `getTheme` / `getLocale` / `navigate` | Required semantically; kit has default implementations |
| `toast` / `http` / `downloadBlob` / `setAppFullscreen` / `pickLocalFiles` / `readIconSvg` | Optional UI / network |
| `speech` | Factory; returns the speech API |
| `window` | Factory; returns popout API per plugin or null |
| `modules` | Simple assembly by `modules:<key>` |
| `buildModules(permissions, plugin)` | Custom assembly; takes priority over `modules` |
| `onLocaleChange` | Locale subscription |
| `getAppearance` / `onAppearanceChange` | iframe appearance |

### `PluginHostConfig`

Final runtime config. Fields see `config/types.ts`: `hostApiVersion`, `prod`, `signaturePublicKey`, `storagePrefix`, `registryCacheKey`, `fetchRegistry`, `persistEnabled`, `enabledStore`, `capabilities`, `styleIsolation`, `iframeChannel`, `createRouteElement`, `iframeRpcHandlers`, `translate`.

### `LoadedPlugin.status`

`registered` / `loading` / `activated` / `failed` / `unloaded`.

### `HostIframeAppearance`

| Field | Role |
| --- | --- |
| `theme` | light / dark |
| `cssVars` | Computed CSS variables |
| `darkClass` | Whether to add `.dark` on the iframe; must match Host |
