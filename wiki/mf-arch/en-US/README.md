# Micro-frontend architecture: implementation and maintenance

> Compiled from `packages/federation-kit`, `apps/frontend/src/federation`, and the currently connected sub-app / plugin source.  
> Date: 2026-12-26; updated 2026-12-28; 2026-12-29 declarative refactor addendum; 2026-12-31 manifest-driven channel-bridge addendum; 2027-01-01 updated to the post-API-unification current form, with addenda for the extensions/registry sinks and CLI `create` templates. Chapters 13→15 cover the principles, logic-by-logic breakdown and governance of global communication; chapter 16 covers the purpose, runtime flow, mechanics, and boundaries of admission contract signing (`admission-v1`); **chapter 17 is the current authority for declarative host integration** (`createFederationApp` with 17 grouped fields / `<FederationAppProvider>` / `<PointSlot>` / `<PluginView>` / `channels` / `topics` facades / instance-scoped context and presets; the legacy `instanceScope` / `hostChannel` / `mf.instance` APIs are removed; it also links to [扩展点机制下沉](../../plugins/扩展点机制下沉.md), [插件清单机制下沉](../../plugins/插件清单机制下沉.md), and [CLI模板与通信演示](../../plugins/CLI模板与通信演示.md)); **chapter 18 is the current authority for manifest-driven channel bridges** (`channels.seeds` + manifest `host.channelRelays` + `deriveChannelBridgePlan` / `installChannelBridgePlan` + iframe replay fix). Where chapters 01–16 conflict with them, chapters 17 / 18 and the current source win. Reader goal: after reading, you can land the same architecture in another project, and maintain this repository step by step.

## Reading order

Build the full picture first, then open each implementation along the real call chain; flip to 03 / 04 when you need a lookup table or a copy-and-land playbook.

| Document | What you can do after reading |
| --- | --- |
| [01 Implementation principles](./01-实现原理.md) | Understand how Host, the registry, Module Federation, the trust model, extension points, and style isolation connect |
| [02 Maintenance guide](./02-维护指南.md) | Follow the operation checklist to maintain the registry, list/unlist, release, troubleshoot, and add plugins / extension points / layouts |
| [03 API method reference](./03-API方法参考.md) | Look up every public method, parameter, return value, and caller |
| [04 Cross-project landing handbook](./04-跨项目落地手册.md) | Replicate a minimal runnable slice in another repository, phase by phase |

### Open the implementation (step-by-step breakdown)

| Document | What you can do after reading |
| --- | --- |
| [05 Cold start to routes ready](./05-冷启动到路由就绪.md) | **Historical baseline**: from `createFederation` / `mf.start()` until the sidebar and route shell are in memory; current startup is in 17 and [宿主声明式收口](../../plugins/宿主声明式收口.md) |
| [06 Full path for a plugin to appear](./06-插件上屏完整路径.md) | From opening a route to `ensurePlugin` → `loadRemote` → the Remote drawn on screen |
| [07 How Bridge and permissions are trimmed](./07-Bridge与权限如何裁剪.md) | How `createHostBridge` assembles a frozen `api` from permissions, and what each gate opens |
| [08 How style isolation and Portal take effect](./08-样式隔离与Portal如何生效.md) | How the capture window, claiming, selector rewriting, `insertRule`, and body overlay adoption work together |
| [09 Extension points from catalog to screen](./09-扩展点从目录到上屏.md) | **Historical baseline**: catalog → session → `useHostPointPage` → `HostPoint` → plugin `modules.point`; current declarative extension points are in 17 and [宿主声明式收口](../../plugins/宿主声明式收口.md) |
| [10 Vue mount and iframe handshake](./10-Vue挂载与iframe握手.md) | How Vue `mount(el, bridge)` is wrapped as a React component; how an untrusted page does ready / init / rpc |
| [11 How host data topics are delivered](./11-宿主数据主题如何投递.md) | How a successful write is recognized from the registry, coalesced, and delivered by page and plugin; why `point.subscribe` and hardcoded paths are not used |
| [12 How host and sub-app channels are delivered](./12-主子全局通道如何投递.md) | First-version named-channel delivery, snapshot and iframe replay; current semantics are in 13→15 |
| [13 Global communication principles and unified facade](./13-全局通信实现原理与统一门面.md) | **Historical baseline**: why a unified facade + frozen capability gate; three abstractions, three primitives, architecture and write sequence (current `channels` / `topics` facades in 17 / 18) |
| [14 Global communication logic by logic](./14-全局通信逐逻辑拆解.md) | L01–L26 along the call chain: what / why / key parameters / boundaries and error codes |
| [15 Governance and integration](./15-全局通信治理与接入落地.md) | `host.channels` deny-by-default, host/sub-app examples, signature injection, keys, troubleshooting and acceptance |
| [16 Admission contract signing: runtime flow and mechanics](./16-准入契约签名运行过程与工作原理.md) | Purpose and constraints of `admission-v1`, three signing entry points, startup/release sequences, payload whitelist and stable serialization, ECDSA verification and consistency gate, capabilities and trust boundary, re-signing decision table |
| **[17 Declarative host integration refactor](./17-声明式宿主接入重构.md)** | **Current authority for declarative host integration**: `createFederationApp` with 17 grouped fields / `<FederationAppProvider>` / `<PointSlot>` / `<PluginView>`, `channels` / `topics` facades, the `FederationApp` handle, instance-scoped context and presets, old → new migration map, and navigation to five implementation archives with full code and line-by-line Chinese comments; for the mechanism sinks see [扩展点机制下沉](../../plugins/扩展点机制下沉.md) and [插件清单机制下沉](../../plugins/插件清单机制下沉.md) |
| **[18 Manifest-driven channel bridges and host seeds](./18-清单驱动通道桥与宿主种子.md)** | **Current authority for channel bridges**: host `channels.seeds` + manifest `host.channelRelays` + kernel `deriveChannelBridgePlan` / `installChannelBridgePlan` derivation, installation and reclamation, `sortedRelays` signing with four-way consistency, root cause and fix of iframe init missing the seed, decision rules for adding seeds/relays and migration map |
| **[CLI templates and communication demos](../../plugins/CLI模板与通信演示.md)** | `federation-cli create` emits a 7-project workspace by default (host 5173 + 5 trusted Remotes + 1 iframe) + registry 6292 + freshly signed `local-registry.json` (6 descriptors); `dev:demo` spawns 8 processes and demonstrates 8 end-to-end communication classes |

Suggestion: **read 17 first for the declarative architecture, then 18 for the current channel-bridge and host-seed model**; 13→15 cover global communication principles and governance, and 16 covers the catalog trust anchor; return to 02 for day-to-day maintenance and 03 for signatures / parameters; step-by-step chapters such as 05 and 09 remain first-generation baselines — where they conflict with 17 / 18, follow the migration map.

## In one sentence

The main site is the Host. The plugin catalog is a JSON file. Trusted plugins use Module Federation to mount Remote components into the Host React tree; untrusted plugins use iframe + `postMessage`. The Host is assembled declaratively with `createFederationApp`, trims `api` by permissions, and uses the registry to decide routes, the sidebar, product-area cards, and page extension points; state is isolated per host via `FederationInstanceContext` (the host is always an isolated instance), and all global communication goes through the `channels` / `topics` facades, whose permission fact is a `CapabilitySnapshot` frozen at bridge creation.

## Source map (implementation only, not docs)

| Layer | Path | Responsibility |
| --- | --- | --- |
| Shared runtime | `packages/federation-kit/src` | `core` (`createFederationApp`, `extensionPoint.ts`, `hostPointSession.ts`), `registry` (`store.ts` / `clash.ts` / `cache.ts`), `host` (`channels.ts` / `channelBridgePlan.ts`), `react` bindings, `preset` official presets; single root `index.ts` whitelist export; fetch catalog, verify, load Remote, Bridge, route/sidebar injection, style isolation, instance-scoped state |
| This repo Host adapter | `apps/frontend/src/federation` | `runtime/` assembles via `createFederationApp` and declares `channels.seeds`; `extensions/` keeps only `catalog.ts` / `index.ts` / `command.ts` / `usePointContext.ts` (extension-point declarations; relay contracts are self-described by manifest `host.channelRelays`; session sinks to kit `hostPointSession`); `registry/index.ts` only injects IO and re-exports kit `registry/store.ts`; `host/` product skin; `index.ts` re-exports `channels` / `topics` facades from the kit root entry |
| Startup and routing | `apps/frontend/src/router/index.tsx` | `<FederationAppProvider app baseRoutes layouts loading onReady onError>` calls `app.start()` on mount and builds a controlled Router after readiness, injecting navigate (legacy `buildRoutes.ts` consolidated) |
| Local tooling and minimal host | `packages/federation-cli` | `create` / `init` / `sign` / `types` / `emulator` / `check`; `create` emits a 7-project workspace + registry 6292 + freshly signed manifest (6 descriptors) + `dev:demo` 8 processes by default; see [CLI模板与通信演示](../../plugins/CLI模板与通信演示.md) |
| Catalog on disk | `apps/backend/uploads/remotes/plugins-registry.json` | Currently connected catalog |
| Catalog read/write | `apps/backend/src/services/upload/upload-remotes-write.controller.ts` | Super-admin PUT JSON |
| Account listing | `apps/backend/src/services/plugin-prefs` | Per-user `enabledIds` |
| Official plugin repo | `/Users/dnhyxc/Documents/code/micro-apps/dnhyxc-ai-plugins` | Port 9008, multiple exposes |
| Sub-apps / labs | `micro-apps/remote-*` | Independent Remotes on their own ports |
| Preview site | `micro-apps/preview-hub` | Port 9021, reads the registry as a catalog |

Business code imports from `@/federation`; do not write `@dnhyxc-ai/federation-kit` directly.
