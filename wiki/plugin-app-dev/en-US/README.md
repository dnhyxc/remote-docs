# Plugin and sub-app guide

This guide is compiled from the host integration code on the main site, the registry runtime, and the real implementations of various Remote / plugin repositories. All examples use fictional names so you can follow the steps and build your own app.

The current host API version on the main site is **`1.0.0`**. `hostApiRange` in the plugin manifest must cover this version; a common value is `"^1.0.0"`.

> **Host-side integration is now a single entry** (updated 2027-01-01): the main-site host uses `createFederationApp` (one function with 17 grouped top-level fields) + `<FederationAppProvider>` + `<PointSlot>` + `<PluginView>`, all imported from the root entry `@dnhyxc-ai/federation-kit` (the `core` / `react` / `preset` subpaths are removed). The legacy `createFederation` / `defineHostApp` / `<FederationApp>` / `<ExtensionSlot>` / `<PluginHostView>` / `hostChannel` / `listenPluginChannels` and subpath entries are deleted and no longer available. **Extension points and manifest storage have moved down into the kit** (`core/extensionPoint.ts`, `core/hostPointSession.ts`, `registry/store.ts`, `registry/clash.ts`, `registry/cache.ts`): the main repo's `extensions/` only keeps declarations (`catalog` / `index` / `command` / `usePointContext`), and `registry/` only injects IO. Host communication is unified behind the `channels` / `topics` facades. Plugin lifecycle is unified as `activate(api)` / `deactivate()` (`setup(api)` is removed). Manifest fields, permissions, topics and channel rules for plugin authors are unchanged; for host-side migration, APIs and full code see [en-US/17-声明式宿主接入重构.md](../../mf-arch/en-US/17-声明式宿主接入重构.md) (Chinese: [17-声明式宿主接入重构.md](../../mf-arch/17-声明式宿主接入重构.md)) and [en-US/18-清单驱动通道桥与宿主种子.md](../../mf-arch/en-US/18-清单驱动通道桥与宿主种子.md).

> **Current implementation has changed.** The authoritative architecture references are [16-全局通信统一门面与主子接入](../16-全局通信统一门面与主子接入.md) and [17-准入契约签名运行过程与工作原理](./17-准入契约签名运行过程与工作原理.md): the `channels` / `topics` host facades + frozen `CapabilitySnapshot` gate + self-described `host.channelRelays` forwarding contracts and host `channels.seeds` snapshots derived and installed automatically by the kernel + `admission-v1` admission-contract signing with save-and-sign, with every config/method/parameter explained and full host + React/Vue/iframe integration examples. Where this guide conflicts with them, chapters 16–17 and the current source win.

Key semantic changes in the current implementation: `host.channels` is now a **required non-empty whitelist** (an empty set denies all channels, it no longer means "any legal name"); restricted channel `getUserInfo` is denied in both short and private-full forms; host startup snapshots come from `createFederationApp({ channels: { seeds } })` and private write-back forwarding is declared in each plugin manifest as `host.channelRelays` (signed with `admission-v1`), with `deriveChannelBridgePlan()` / `installChannelBridgePlan()` deriving and installing the whole bridge table inside `startHostRuntime` / `rebindHostRuntime` instead of hand-written host rules; the host is a standalone instance, so a React effect that listens globally uses `channels.watchPlugins` (the `channels` facade from `@/federation` is already bound to the host instance; a direct kit import must enter the instance context), and extension-point state lives in the instance-level `ExtensionRegistry` instead of a `globalThis` singleton; a trusted React plugin default receives `{ api, plugin }` and writes with `api.channel`; the trust anchor is `admission-v1` **admission-contract signing** (signing 15 authorization fields with ECDSA P-256/SHA-256, no `fetch(entry)` SHA-384 check), written automatically on save. `integrity` is an informational legacy field that takes no part in verification, and re-publishing a sub-app requires no re-signing.

## Reading order

1. [Overview and selection](./01-总览与选型.md): first decide which kind of sub-app or plugin you are building.
2. [Where the main site can host a plugin, and what you can get](./02-主站接入点与宿主能力.md): every real main-site page, every opening on that page, which kind of plugin belongs there, and which data and commands it can read.
3. [Registry fields](./03-注册表字段全解.md): the meaning, default, and conflict rules of every manifest field.
4. [HostBridge and permissions](./04-HostBridge与权限.md): every `api` method and parameter a plugin can receive.
5. [Host data topics](./14-宿主数据主题.md): how an already open plugin refetches its own list after a successful host write. The manifest, methods, and envelope are in this chapter.
6. [Host and sub-app channels](./15-主子全局通道.md): how the main site and declared plugins exchange payloads by channel name and read the last snapshot. A global host listener uses `channels.watchPlugins`; the `channels` facade from `@/federation` is already bound to the host instance, while a direct kit import must enter the instance context.
7. [Unified global-communication facade and host/sub-app integration](./16-全局通信统一门面与主子接入.md): current architecture authority and full integration examples (Chinese sister: [../16-全局通信统一门面与主子接入.md](../16-全局通信统一门面与主子接入.md)). Section 0.4 summarizes all 8 host/sub-app communication mechanisms by direction (host sends / sub-app sends / public-vs-private channel send-and-listen quick reference in §0.4.4 / listeners / required configuration); §14 covers `federation-cli create`, the 7-project / 6-sub-project port matrix, the 8 communication demos and `demoChannels` / `commsProbe` code.
8. [Admission contract signing: runtime, principles and purpose](./17-准入契约签名运行过程与工作原理.md): what the `admission-v1` scheme signs, how save-and-sign works, why re-publishing needs no re-signing, and what it does and does not protect.
9. Follow the form that matches yours:
   - [Trusted React sub-app](./05-React可信子应用.md)
   - [Trusted Vue sub-app](./06-Vue可信子应用.md)
   - [Multi-page and route-only sub-apps](./07-多页与仅路由子应用.md)
   - [Untrusted iframe sub-app](./08-不可信iframe子应用.md)
   - [Layout pages and product-area plugins](./09-布局页与产品区插件.md)
   - [Extension-point plugins](./10-扩展点插件.md)
   - [Standalone-window plugins](./11-独立窗插件.md)
   - [Multi-expose plugin repository](./12-多expose插件仓.md)
10. [Publish, list, and accept](./13-发布上架与验收.md): CLI commands `create/init/sign/types/emulator/check`, the 7 projects (`create` host + 6 sub-projects) port matrix, parallel `pnpm dev:demo`, and the `admission-v1` handshake self-check.

> **One-command local setup**: `federation-cli create <name>` generates a Web-only host (5173) + 5 trusted MF Remotes (React single page 8001, Vue single page 8003, React multi-route 8005, Vue multi-route 8007, class plugin 8011) + 1 untrusted iframe (8009) + a manifest emulator (6292) + a freshly signed `admission-v1` manifest with 6 descriptors. `pnpm dev:demo` starts all 8 processes in parallel; `federation-cli check --registry local-registry.json` statically validates channel whitelists, relays and seeds before signing.

## Fictional projects in this guide

| Fictional name | Form | Suggested port |
| --- | --- | --- |
| `atelier-react` | React Module Federation full-page sub-app | 9100 |
| `atelier-vue` | Vue Module Federation full-page sub-app | 9101 |
| `atelier-pages` | React multi-page in-memory routing sub-app | 9110 |
| `atelier-route` | Injects a route only; does not appear in the global sidebar | 9111 |
| `atelier-sandbox` | Untrusted iframe sub-app | 9112 |
| `atelier-handbook` | Same Remote, multiple manifests, opens different pages by `routePath` | 9113 |
| `atelier-plugins` | Official plugin repository: one Remote, multiple exposes | 9108 |

These names appear only in this guide. When you integrate, replace them with your own package name, plugin `id`, `remoteName`, route, and port.

## Names the host has already fixed; plugins cannot invent them

The following are closed sets in the main-site source. Plugins may only choose from them; they cannot invent new values:

- Layout `layout`: currently only `english-learning`, matching the path prefix `/english-learning`.
- Product area `areaMenu.area`: currently the host sidebar renders only `english-learning`.
- Extension point `host.pointId`: must be a point already registered in the host catalog. Which main-site page and which place can host it is in chapter 2, section 1.
- Slot `host.slot`: must be a real slot name of that point. What the user sees in each slot, and which payload the plugin should read, is in chapter 2.

A plugin’s own `id`, title, `routePath`, `remoteName`, and `expose` may be chosen freely, but they must be unique across the whole manifest, and a layout plugin’s `routePath` must be a child path under the layout prefix.
