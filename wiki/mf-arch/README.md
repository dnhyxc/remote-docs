# 微前端架构实现与维护

> 依据 `packages/federation-kit`、`apps/frontend/src/federation` 以及当前接入的子应用 / 插件源码整理。  
> 日期：2026-12-26；2026-12-28 更新；2026-12-29 补记声明式接入重构；2026-12-31 补记清单驱动通道桥改造；2027-01-01 更新为 API 统一收敛后现行形态，补记 extensions/registry 下沉与 CLI `create` 模板。13→15 说明全局通信的实现原理、逐逻辑拆解与治理落地；16 专题说明准入契约签名（admission-v1）的目的、实际运行过程、工作原理与作用边界；**17 为声明式宿主接入的现行架构权威入口**（`createFederationApp` 17 组分组字段 / `<FederationAppProvider>` / `<PointSlot>` / `<PluginView>` / `channels` / `topics` 门面 / 实例级上下文与预设体系，旧 `instanceScope` / `hostChannel` / `mf.instance` 等 API 已删除；并导航到 [扩展点机制下沉](../plugins/扩展点机制下沉.md)、[插件清单机制下沉](../plugins/插件清单机制下沉.md)、[CLI模板与通信演示](../plugins/CLI模板与通信演示.md)）；**18 为清单驱动通道桥的现行权威入口**（`channels.seeds` + 清单 `host.channelRelays` + `deriveChannelBridgePlan` / `installChannelBridgePlan` + iframe 订阅回放修复），01–16 中与之冲突的历史基线描述以 17 / 18 与当前源码为准。读者目标：看完能在别的项目落地同一套架构，并能按步骤维护本仓库。

## 阅读顺序

先建立全景，再按真实调用链打开每一处实现；需要查表或照抄落地时再翻 03 / 04。

| 文档 | 读完能做什么 |
| --- | --- |
| [01-实现原理](./01-实现原理.md) | 理解 Host、注册表、Module Federation、信任模型、扩展点、样式隔离如何串起来 |
| [02-维护指南](./02-维护指南.md) | 按操作清单维护注册表、上架、发版、排障、新增插件 / 扩展点 / 布局 |
| [03-API方法参考](./03-API方法参考.md) | 查每一个公开方法、参数、返回值、调用方 |
| [04-跨项目落地手册](./04-跨项目落地手册.md) | 按阶段在另一个仓库复刻最小可运行切片 |

### 打开实现（逐步拆解）

| 文档 | 读完能做什么 |
| --- | --- |
| [05-冷启动到路由就绪](./05-冷启动到路由就绪.md) | **历史基线**：从 `createFederation` / `mf.start()` 到侧栏与路由壳进内存；现行启动见 17 与 [宿主声明式收口](../plugins/宿主声明式收口.md) |
| [06-插件上屏完整路径](./06-插件上屏完整路径.md) | 从点开路由到 `ensurePlugin` → `loadRemote` → Remote 画在屏幕上 |
| [07-Bridge与权限如何裁剪](./07-Bridge与权限如何裁剪.md) | `createHostBridge` 如何按 permissions 拼出冻结 `api`，每扇门开什么 |
| [08-样式隔离与Portal如何生效](./08-样式隔离与Portal如何生效.md) | 捕获窗、认领、选择器改写、`insertRule`、body 弹层收编如何配合 |
| [09-扩展点从目录到上屏](./09-扩展点从目录到上屏.md) | **历史基线**：catalog → session → `useHostPointPage` → `HostPoint` → 插件 `modules.point`；现行声明式扩展点见 17 与 [宿主声明式收口](../plugins/宿主声明式收口.md) |
| [10-Vue挂载与iframe握手](./10-Vue挂载与iframe握手.md) | Vue `mount(el, bridge)` 如何包成 React 组件；不可信页如何 ready / init / rpc |
| [11-宿主数据主题如何投递](./11-宿主数据主题如何投递.md) | 成功写入如何按注册表识别、合并、按页面和插件投递；为什么不用 `point.subscribe` 或写死路径 |
| [12-主子全局通道如何投递](./12-主子全局通道如何投递.md) | 首版命名通道如何按注册表门闩投递、保留快照、给 iframe 补推；以及和主题的分工（现行语义以 13→15 为准） |
| [13-全局通信实现原理与统一门面](./13-全局通信实现原理与统一门面.md) | **历史基线**：为什么收敛到统一门面 + 冻结能力门闩；三个抽象、三类原语、一条写通道的完整时序与分层架构（现行 `channels` / `topics` 门面见 17 / 18） |
| [14-全局通信逐逻辑拆解](./14-全局通信逐逻辑拆解.md) | L01–L26 按调用链逐个解释「做什么 / 为什么 / 关键参数 / 边界与错误码」 |
| [15-全局通信治理与接入落地](./15-全局通信治理与接入落地.md) | `host.channels` 默认拒绝、主子接入示例、注入签名与线上密钥、排错表与验收清单 |
| [16-准入契约签名运行过程与工作原理](./16-准入契约签名运行过程与工作原理.md) | `admission-v1` 的目的与硬约束、三条签名入口与启动/发布时序、payload 白名单与稳定序列化、ECDSA 验签与三方一致性门禁、作用与信任边界、重签决策表 |
| **[17-声明式宿主接入重构](./17-声明式宿主接入重构.md)** | **声明式宿主接入现行架构权威入口**：`createFederationApp` 17 组分组字段 / `<FederationAppProvider>` / `<PointSlot>` / `<PluginView>`、`channels` / `topics` 门面、`FederationApp` 句柄、实例级上下文与预设体系、旧→新迁移对照，并导航到五篇含完整代码与逐行中文注释的实现归档；机制下沉另见 [扩展点机制下沉](../plugins/扩展点机制下沉.md)、[插件清单机制下沉](../plugins/插件清单机制下沉.md) |
| **[18-清单驱动通道桥与宿主种子](./18-清单驱动通道桥与宿主种子.md)** | **通道桥现行权威入口**：`channels.seeds` 宿主种子 + 清单 `host.channelRelays` 自描述转发 + 内核 `deriveChannelBridgePlan` / `installChannelBridgePlan` 推导安装与回收、`sortedRelays` 入签四方一致、iframe 初始化读不到 seed 的根因与修复、新增 host 种子/relay 的判据与迁移对照 |
| **[CLI模板与通信演示](../plugins/CLI模板与通信演示.md)** | `federation-cli create` 默认生成 7 工程 workspace（宿主 5173 + 5 可信 Remote + 1 iframe）+ registry 6292 + 现签 `local-registry.json`（6 条描述符），`dev:demo` 起 8 进程与 8 类通信端到端演示 |

建议：**先读 17 建立声明式架构口径、再读 18 建立通道桥与宿主种子的现行口径**；13→15 说明全局通信原理与治理，16 说明清单信任锚的完整运行过程与作用；维护日常操作回 02，签名/参数回 03；05 / 09 等按调用链拆解的章节保留首版基线对照，与 17 / 18 冲突处按迁移表换算。

## 一句话

主站是 Host。插件清单是一份 JSON。可信插件用 Module Federation 把 Remote 组件挂进 Host 的 React 树；不可信插件用 iframe + `postMessage`。Host 经 `createFederationApp` 声明式装配，按权限裁剪 `api`，按注册表决定路由、侧栏、产品区卡片和页面扩展点；状态按 `FederationInstanceContext` 实例隔离（宿主恒为独立实例），全局通信统一走 `channels` / `topics` 门面，权限事实来自建桥时冻结的 `CapabilitySnapshot`。

## 源码地图（只列实现，不列文档）

| 层 | 路径 | 职责 |
| --- | --- | --- |
| 通用运行时 | `packages/federation-kit/src` | `core`（`createFederationApp`、`extensionPoint.ts`、`hostPointSession.ts`）、`registry`（`store.ts` / `clash.ts` / `cache.ts`）、`host`（`channels.ts` / `channelBridgePlan.ts`）、`react` 绑定、`preset` 官方预设；单入口 `index.ts` 统一白名单导出，拉清单、校验、加载 Remote、Bridge、路由/侧栏注入、样式隔离与实例级状态 |
| 本仓 Host 适配 | `apps/frontend/src/federation` | `runtime/` 以 `createFederationApp` 装配并声明 `channels.seeds`；`extensions/` 只剩 `catalog.ts` / `index.ts` / `command.ts` / `usePointContext.ts`（声明扩展点，通道转发契约由清单 `host.channelRelays` 自描述，会话下沉 kit `hostPointSession`）；`registry/index.ts` 只注入 IO 并再导出 kit `registry/store.ts`；`host/` 产品皮肤；`index.ts` 从 kit 根入口再导出 `channels` / `topics` 门面 |
| 启动与路由 | `apps/frontend/src/router/index.tsx` | `<FederationAppProvider app baseRoutes layouts loading onReady onError>` 挂载即 `app.start()`，就绪后受控创建 Router 并注入 navigate（旧 `buildRoutes.ts` 已收口） |
| 本地工具与最小宿主 | `packages/federation-cli` | `create` / `init` / `sign` / `types` / `emulator` / `check`；`create` 默认生成 7 工程 workspace + registry 6292 + 现签清单（6 条）+ `dev:demo` 8 进程，模板细节见 [CLI模板与通信演示](../plugins/CLI模板与通信演示.md) |
| 清单落盘 | `apps/backend/uploads/remotes/plugins-registry.json` | 当前接入清单 |
| 清单读写 | `apps/backend/src/services/upload/upload-remotes-write.controller.ts` | 超管 PUT JSON |
| 账号上架 | `apps/backend/src/services/plugin-prefs` | 每用户 `enabledIds` |
| 官方插件仓 | `/Users/dnhyxc/Documents/code/micro-apps/dnhyxc-ai-plugins` | 端口 9008，多 expose |
| 子应用 / 实验室 | `micro-apps/remote-*` | 各端口独立 Remote |
| 预览站 | `micro-apps/preview-hub` | 端口 9021，读注册表做目录 |

业务代码从 `@/federation` 导入，不要直接写 `@dnhyxc-ai/federation-kit`。
