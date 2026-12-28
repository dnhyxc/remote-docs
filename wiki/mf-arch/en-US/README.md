# Micro-frontend architecture: implementation and maintenance

> Compiled from `packages/federation-kit`, `apps/frontend/src/federation`, and the currently connected sub-app / plugin source.  
> Date: 2026-12-26; updated 2026-12-28. Chapters 13→15 cover the principles, logic-by-logic breakdown and governance of current global communication; chapter 16 covers the purpose, runtime flow, mechanics, and boundaries of admission contract signing (`admission-v1`). Reader goal: after reading, you can land the same architecture in another project, and maintain this repository step by step.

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
| [05 Cold start to routes ready](./05-冷启动到路由就绪.md) | From `createFederation` / `mf.start()` until the sidebar and route shell are in memory; each step explained |
| [06 Full path for a plugin to appear](./06-插件上屏完整路径.md) | From opening a route to `ensurePlugin` → `loadRemote` → the Remote drawn on screen |
| [07 How Bridge and permissions are trimmed](./07-Bridge与权限如何裁剪.md) | How `createHostBridge` assembles a frozen `api` from permissions, and what each gate opens |
| [08 How style isolation and Portal take effect](./08-样式隔离与Portal如何生效.md) | How the capture window, claiming, selector rewriting, `insertRule`, and body overlay adoption work together |
| [09 Extension points from catalog to screen](./09-扩展点从目录到上屏.md) | catalog → session → `useHostPointPage` → `HostPoint` → plugin `modules.point` |
| [10 Vue mount and iframe handshake](./10-Vue挂载与iframe握手.md) | How Vue `mount(el, bridge)` is wrapped as a React component; how an untrusted page does ready / init / rpc |
| [11 How host data topics are delivered](./11-宿主数据主题如何投递.md) | How a successful write is recognized from the registry, coalesced, and delivered by page and plugin; why `point.subscribe` and hardcoded paths are not used |
| [12 How host and sub-app channels are delivered](./12-主子全局通道如何投递.md) | First-version named-channel delivery, snapshot and iframe replay; current semantics are in 13→15 |
| [13 Global communication principles and unified facade](./13-全局通信实现原理与统一门面.md) | Why `FedBus` + a frozen capability gate; three abstractions, three primitives, architecture and write sequence |
| [14 Global communication logic by logic](./14-全局通信逐逻辑拆解.md) | L01–L26 along the call chain: what / why / key parameters / boundaries and error codes |
| [15 Governance and integration](./15-全局通信治理与接入落地.md) | `host.channels` deny-by-default, host/sub-app examples, signature injection, keys, troubleshooting and acceptance |
| [16 Admission contract signing: runtime flow and mechanics](./16-准入契约签名运行过程与工作原理.md) | Purpose and constraints of `admission-v1`, three signing entry points, startup/release sequences, payload whitelist and stable serialization, ECDSA verification and consistency gate, capabilities and trust boundary, re-signing decision table |

Suggestion: skim 01, then read 05→15, where 13→15 are the authoritative description of current global communication; continue with 16 for the full story of the catalog trust anchor; return to 02 for day-to-day maintenance; return to 03 for signatures / parameters.

## In one sentence

The main site is the Host. The plugin catalog is a JSON file. Trusted plugins use Module Federation to mount Remote components into the Host React tree; untrusted plugins use iframe + `postMessage`. The Host trims `api` by permissions, and uses the registry to decide routes, the sidebar, product-area cards, and page extension points; all global communication goes through the `FedBus` facade, whose permission fact is a `CapabilitySnapshot` frozen at bridge creation.

## Source map (implementation only, not docs)

| Layer | Path | Responsibility |
| --- | --- | --- |
| Shared runtime | `packages/federation-kit/src` | Create federation, fetch catalog, verify, load Remote, Bridge, route/sidebar injection, style isolation |
| This repo Host adapter | `apps/frontend/src/federation` | Wire main-site Toast / HTTP / prefs / extension points / popout windows into kit |
| Startup and routing | `apps/frontend/src/router/index.tsx`, `buildRoutes.ts` | Create the Router after `mf.start()` |
| Catalog on disk | `apps/backend/uploads/remotes/plugins-registry.json` | Currently connected catalog |
| Catalog read/write | `apps/backend/src/services/upload/upload-remotes-write.controller.ts` | Super-admin PUT JSON |
| Account listing | `apps/backend/src/services/plugin-prefs` | Per-user `enabledIds` |
| Official plugin repo | `/Users/dnhyxc/Documents/code/micro-apps/dnhyxc-ai-plugins` | Port 9008, multiple exposes |
| Sub-apps / labs | `micro-apps/remote-*` | Independent Remotes on their own ports |
| Preview site | `micro-apps/preview-hub` | Port 9021, reads the registry as a catalog |

Business code imports from `@/federation`; do not write `@dnhyxc-ai/federation-kit` directly.
