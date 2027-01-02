# 微前端API统一收敛 — 实现思路

> **状态**：规划（未实现；内核运行时全部复用，仅重写对外壳层）
> **日期**：2026-12-31
> **需求摘要**：宿主与插件开发者在 `@dnhyxc-ai/federation-kit` 现有 API 上要分辨 4 个创建入口、5 套通信对象、3 种 slot 含义、175 个导出符号；要求**不保留旧 API 兼容**，一次性统一为一套语义明确的新 API，且不改变任何运行时行为。
> **一句话方案（预告）**：在保留内核运行时（ChannelBus / EventBus / 验签 / 样式隔离 / 扩展点会话 / 跨窗镜像）不变的前提下，一次性删掉旧壳——以 `createFederationApp` 为唯一入口、把 25 个平铺选项收进按语义分组的选项对象、把 6 套通信对象收成 `channels` / `topics` 两个门面、把 2 个挂载组件合并为 `PluginView`、把 175 个导出收到白名单约 35 个，并以 `admission-v2` 同步把描述符 `host.surface` 改名为 `host.pointId`。

## 延伸阅读

- 上一轮「纯增量易用层」方案：[微前端易用性优化](./微前端易用性优化.md)（本文是它的**破坏性替代**，旧别名不再保留）
- 通道桥清单驱动改造底稿：[插件通道桥清单驱动改造](./插件通道桥清单驱动改造.md)、[主子通道用法简化](./主子通道用法简化.md)
- 声明式接入总体架构：[17-声明式宿主接入重构](../../mf-arch/17-声明式宿主接入重构.md)
- 清单驱动通道桥与宿主种子：[18-清单驱动通道桥与宿主种子](../../mf-arch/18-清单驱动通道桥与宿主种子.md)
- 准入契约签名原理：[16-准入契约签名运行过程与工作原理](../../mf-arch/16-准入契约签名运行过程与工作原理.md)

---

## 0. 读本文你将得到什么

- 现状缺口：**入口多、对象多、同名多、导出多**，且实例隔离与模块级全局状态自相矛盾；问题在「壳」不在「芯」。
- 比对后选定：**一次性换壳**（删旧符号、不设兼容层），而非增量别名，也不是另起 v2 包并存。
- 主要改动集中在 `packages/federation-kit/src/{index.ts, core/, host/channels.ts, react/}`，下游是 `apps/frontend/src/federation/**` 23 个源文件与 `packages/federation-cli` 模板约 25 个文件。
- 分 5 个阶段落地：M1 内核换壳 → M2 通道门面 → M3 React 与宿主迁移 → M4 描述符与 `admission-v2` → M5 文档收敛与守卫。
- 最大风险：`host.surface` → `host.pointId` 是硬切换，必须与清单重签同批发布；其次是全仓 big-bang 改名，用 tsc 报错清单兜底。

---

## 1. 需求与边界

### 1.1 用户故事

| 角色 | 场景 | 行为 | 期望结果 |
|------|------|------|----------|
| 宿主接入开发者 | 新建一个宿主应用接入插件体系 | 看 README 示例写 `createFederationApp({...})` | 只记一个函数、一份选项；不用分辨 `createFederation` / `defineHostApp` / `createFederationApp` |
| 宿主业务开发者 | 在 React 页面读写主子通道、渲染插件 | `channels.watch()` / `channels.set()` / `<PluginView />` | 一个通道对象、一个挂载组件；不用在 `hostChannel` / `fedBus` / `channelBus` 之间挑 |
| 插件开发者 | 订阅宿主快照、回写私有数据 | `api.channel.watch(name, handler)` | 订阅即回放，语义一眼可读；不再传第三个布尔参数 |
| CLI 脚手架使用者 | `federation-cli init` 生成宿主工程 | 生成代码只用新 API | 生成出来即可编译，与文档一致 |
| 内核维护者 | 新增一个公共能力 | 改 `src/index.ts` 白名单 | CI 卡住未登记的导出，导出面不再失控 |

### 1.2 范围

| 在范围内 | 不在范围内（非目标） |
|----------|----------------------|
| 统一创建入口、选项对象、句柄形状、通道门面、React 组件名、导出白名单 | 不改 `ChannelBus` / `FedBus` / `EventBus` / `pluginSyncBus` 的裁决逻辑 |
| 删除 4 个子路径入口（`./core` `./react` `./preset` `./style-isolation`）与全部旧符号 | 不改验签流程、样式隔离实现、扩展点堆叠算法、路由合并算法、跨窗镜像协议 |
| 实例级状态迁入 `FederationInstanceContext`，删除 `instanceScope: 'default'` | 不新增插件能力（不加权限、不加字段、不改 UI 交互） |
| 描述符 `host.surface` → `host.pointId`，准入升 `admission-v2`，同步后端契约与签名脚本 | 不做 v1/v2 双读兼容期 |
| 宿主适配层、CLI 模板、kit 测试、文档同批迁移 | 不动线上插件业务代码（插件只改桥接字段名） |

### 1.3 约束与依赖

- **无兼容层**：不保留 `@deprecated` 别名、不写转发函数、不写选项兼容折叠层，旧名字直接从导出与类型里删除。
- **行为等价**：`pnpm test:federation`（`check:admission` + kit 9 个测试文件 + cli 测试）必须全绿；前端 `build` 类型检查通过。
- **唯一协议变更**：`host.surface` → `host.pointId` 参与 `admission-v1` 签名，改名必须同时升 `ADMISSION_SCHEME` 并重签清单；后端镜像契约 `apps/backend/src/services/upload/admission-contract.ts` 与 `scripts/check-admission-consistency.mjs` 必须同批改。
- **须复用的现有能力**：`getInstanceScoped` / `bindToInstance` 实例上下文、`createFederationApp` 的 presets 合并与启动编排、`createFederation` 内核门面、`channelBridges` 的 seed/watch/relay 规则表。
- **平台**：Web 与 Tauri 共用同一套 API；桌面差异只在 `presetTauri` 传输配置里。

---

## 2. 背景

- **谁、在什么场景、卡在哪**：宿主接入者、插件开发者与内核维护者三方，在 `packages/federation-kit` 上各自都要先做一轮「选哪个」的判断——创建用哪个函数、通道用哪个对象、订阅用哪个方法、组件用哪一个、导出里哪个是稳定 API。文档有 40 篇，包 README 教 `createFederationApp`，`docs/host-guide/README.md` 的 30 秒速览却教 `createFederation`，同一件事两种写法。
- **现状缺口（事实见 §3）**：
  1. **4 个创建入口**：`createFederation`、`createFederationFromUrl`、`createFederationApp`、`defineHostApp`，默认值与校验各不相同（`signaturePublicKey` 时可选时必填，`defineHostApp` 才校验 registry 来源并默认垫 `presetReact`）。
  2. **通信对象 6 个**：`hostChannel`、`channelBus`、`fedBus`、`eventBus`、`pluginSyncBus`、`channels` 之外的监听函数还有 `listenDeclaredChannels` / `listenPluginChannels`；`hostChannel.publish` 实际是登记种子、`set` 才是写数据。
  3. **`slot` 一词三义**：描述符挂载槽位、`PluginHostViewSlots`（loading/error 皮肤）、`Customization.bySlot`；`host.surface` 与 `pointId` 指同一个东西。
  4. **句柄泄漏 `app.mf`**：业务代码写 `app.mf.manager.get(id)`、`app.mf.routeInjector.getRoutes()`、`mf.instance`；公共句柄还暴露了本应内部的 `reportPluginActivated` / `reportPluginError`。
  5. **选项 25 个平铺字段**：`registryUrl` 与 `registry.url` 并存、`onDisposePlugin` 顶层与 `lifecycle.onDisposePlugin` 并存、`styleIsolation: false` 要内核转对象、`capabilities` 三层函数式叠加。
  6. **导出面 175 个符号**：`__styleIsolationTest`、`deepFreeze`、`stableStringify`、`createFedEnvelope`、`bindCallbacksToInstance` 等内部实现与稳定 API 混在一起，使用者无法分辨。
  7. **实例隔离自相矛盾**：`instanceScope: 'isolated'` 声称状态归实例，但 `enabledOverrides` 用 `globalThis[ENABLED_KEY]`、`hostSurface` 用 `globalThis[SURFACE_KEY]`、`installChannelSync` 用模块级 `installed/bus`、`createPluginRuntime` 构造时写 `configureEnabledGetter` / `configureVerifyEnv` / `configureStyleIsolation` 全局配置——后创建的 app 会覆盖前一个的偏好读取。
- **不解决会怎样**：每加一个能力就多一个导出和一层别名，文档与源码持续漂移；多实例场景（同页两个宿主、单测并行）会静默串状态，排查成本远高于改名成本。
- **硬约束**：内核运行时一行不改（行为等价）；不保留兼容；参与签名的描述符字段若改名，必须与清单重签同批发布，不能有「新旧宿主共存」的中间态。

---

## 3. 现状与复用

| 能力 | 仓库中已有 | 本需求中的用法 |
|------|------------|----------------|
| 声明式宿主入口 | `packages/federation-kit/src/core/createFederationApp.ts`（`createFederationApp`、`FederationAppHandle`、`mergeOptions`、`withPreloadHook`） | **扩展**：吸收 `defineHostApp` 的校验与默认值，成为唯一入口；句柄改成语义门面 |
| 极简门面 | `packages/federation-kit/src/preset/hostApp.ts`（`defineHostApp`，校验公钥、校验 registry、垫 `presetReact`） | **删除**：校验逻辑与默认 `presetReact` 并入 `createFederationApp` |
| 主流式入口 | `packages/federation-kit/src/createFederation.ts`（`createFederation`、`createFederationFromUrl`、`FederationHost`、默认单例） | **保留为内部函数**，不再从入口导出；`asDefault` 单例机制随 `instanceScope` 一起删除 |
| 选项装配 | `packages/federation-kit/src/core/options.ts`（`FederationAppOptions` 25 个平铺字段、`assembleKernelOptions`、`PresetComposer`） | **扩展**：类型改分组；`assembleKernelOptions` 直接读新字段，不再做兼容折叠 |
| 通道总线 | `packages/federation-kit/src/host-api/ChannelBus.ts`、`FedBus.ts`、`EventBus.ts`、`pluginSyncBus.ts` | **直接复用**：`channels` / `topics` 门面只做薄封装，裁决、跨窗、轨迹逻辑不动 |
| 通道桥规则 | `packages/federation-kit/src/host/channelBridges.ts`、`channelBridgePlan.ts`（seed / watch / relay；工作区已加 `channelSeeds`、`channelRelays` 推导） | **直接复用**：删除 `hostChannel.publish` / `forward` 两个 deprecated 入口，种子只走选项、转发只走清单 |
| 宿主通道门面 | `packages/federation-kit/src/host/channels.ts`（`hostChannel`、`listenDeclaredChannels`、`listenPluginChannels`、`installChannelSync`） | **重写**：合并为 `channels` 对象；`listenDeclaredChannels` 并入 `channels.watchPlugins({ scope: 'public' })` |
| 实例上下文 | `packages/federation-kit/src/host-api/instanceContext.ts`（`FederationInstanceContext`、`getInstanceScoped`、`bindToInstance`、`runInInstance`） | **扩展**：启用偏好、清单缓存键、跨窗同步标记迁入实例作用域 |
| 启用偏好 / 清单缓存 | `packages/federation-kit/src/enabled/enabledOverrides.ts`（`globalThis[ENABLED_KEY]`）、`src/enabled/hostSurface.ts`（`globalThis[SURFACE_KEY]`、模块级 `memoKey/memoList`） | **改动**：改读实例作用域；`memo` 缓存随实例 key 走 |
| 扩展点注册表 | `packages/federation-kit/src/core/extensionPoint.ts`（`createExtensionRegistry`、`descriptorToContribution` 读 `host.surface`）、`core/customize.ts` | **直接复用**；`descriptorToContribution` 改读 `host.pointId` |
| React 绑定 | `packages/federation-kit/src/react/FederationApp.tsx`（组件 `FederationApp` + `FederationContext` + `useFederationApp`）、`FederationPlugin.tsx`（`useFederation`、`FederationProvider`、`Plugin`、第二个 `FederationContext`）、`PluginHostView.tsx`、`ExtensionSlot.tsx` | **改名 / 合并**：组件改名 `FederationAppProvider`；挂载组件合并为 `PluginView`；扩展点槽改名 `PointSlot`；两个 Context 合一 |
| 列表 Hook | `packages/federation-kit/src/react/useAreaPlugins.ts`、`useHostSurfacePlugins.ts`、`src/enabled/areaMenu.ts`（`listAreaPlugins`）、`src/enabled/hostSurface.ts`（`listHostSurfacePlugins`） | **合并**：`usePlugins({ area?, pointId? })` 与 `listPlugins(...)` |
| 准入签名 | `packages/federation-kit/src/runtime/admission.ts`（`ADMISSION_PREFIX`、`ADMISSION_SCHEME`、`pickAdmission`）、`src/runtime/PluginVerifier.ts`、`apps/backend/src/services/upload/admission-contract.ts`、`scripts/sign-plugin-registry.mjs`、`scripts/check-admission-consistency.mjs`、`packages/federation-kit/test/admission.test.ts` | **改动**：升 `admission-v2`，`host.surface` → `host.pointId`，前后端与脚本同批改 |
| 构建入口 | `packages/federation-kit/tsup.config.ts`（5 个 entry）、`package.json` 的 `exports`（5 个子路径） | **改动**：只留 `index` 一个 entry；`exports` 只留 `.` |
| 宿主适配层 | `apps/frontend/src/federation/runtime/index.ts`（唯一 `createFederationApp` 调用点，约 380 行选项）、`src/federation/index.ts`（业务侧唯一入口 + `hostChannel` 实例包装）、`src/federation/host/PluginHostPage.tsx`、`src/federation/extensions/session.ts`、`src/federation/extensions/command.ts` | **改动**：按新 API 改写；`hostChannel` 的 `inHost` 包装迁到 `channels` |
| 脚手架 | `packages/federation-cli/src/commands/init.ts`、`src/admission.ts`、`templates/host-app/**`、`templates/demo-*/**` | **改动**：生成代码与模板同步；`test/cli.test.ts`、`test/bare-project.test.ts` 跟着改 |
| 文档 | `packages/federation-kit/docs/{host-guide,plugin-guide,implements-guide}`（37 篇）、`packages/federation-kit/README.md`、`packages/federation-cli/README.md`、`apps/frontend/src/federation/wiki/**` | **收敛**：4 篇 + 归档 |
| 测试 | `packages/federation-kit/test/*.test.ts`（9 个：`declarative`、`hostApp`、`hostRuntime`、`channels`、`channelBridges`、`admission`、`PluginVerifier`、`iframeBridge`、`pointsSession`） | **扩展**：改名断言 + 新增多实例隔离测试 |

**调研结论**：内核（总线、验签、样式隔离、扩展点会话、跨窗镜像）实现完整且与壳层解耦，**不需要重写**；缺口集中在 `src/index.ts` 导出面、`src/core/options.ts` 选项形状、`src/host/channels.ts` 门面、`src/react/*` 命名、以及 8 处模块级 / `globalThis` 全局状态。工作区未提交改动已经为 `channelSeeds` / `channelRelays` / `api.channel.watch` 铺好路，本方案直接在其上定稿并删掉被标 deprecated 的 `publish` / `forward`。

---

## 4. 方案比对与最终方案

### 4.1 候选方案

#### 方案 A：增量兼容（别名 + 转发 + `@deprecated`）

- **做法**：保留全部现有符号与子路径入口；在 `src/index.ts` 增加新名字（`seed` / `relay` / `usePlugins` / `app.plugins`），旧名字转发到新实现；`defineHostApp` 的默认值下沉到 `createFederationApp` 但保留 `defineHostApp` 作为别名；选项层新增 `normalizeHostOptions` 把旧字段折叠成新字段；旧符号标 `@deprecated` 但继续导出；文档改教新写法。
- **能工作的原因**：运行时链路完全不动，新旧名字共用同一实现，现有宿主与已发布插件无需改动即可继续运行；测试只需补 deprecation 转发用例。
- **主要代价**：导出面从 175 变成「175 + 新名字」，`index.ts` 同时存在两套语义；`normalizeHostOptions` 要长期维护字段折叠规则；新读者仍要分辨新旧，文档要同时写两套示例。

#### 方案 B：一次性换壳（删旧符号，不设兼容层）

- **做法**：`src/index.ts` 重写为白名单导出（约 35 个符号）；`tsup.config.ts` 只留 `index` 入口，`package.json` 只留 `.`；`FederationAppOptions` 直接改成 17 个分组字段，`assembleKernelOptions` 只读新字段；`hostChannel` 重写为 `channels` + `topics`；`PluginHostView` + `FederationPlugin` 合并为 `PluginView`；`ExtensionSlot` 改名 `PointSlot`；句柄去掉 `mf`，换成 `plugins` / `routes` / `sidebar` / `instance` / `navigate`；`instanceScope` 删除，恒 isolated；描述符 `host.surface` → `host.pointId` 并升 `admission-v2`；前端 23 个文件、CLI 模板约 25 个文件、kit 9 个测试同批改名。
- **能工作的原因**：所有新名字都落在现有实现上——`channels.*` 只是 `ChannelBus` / `FedBus` 的薄封装，`PluginView` 内部仍用 `PluginHostView`，`app.plugins` 就是 `mf.manager` 的裁剪门面，`assembleKernelOptions` 的输出与现在逐字段一致；行为等价由现有测试与前端构建兜底。
- **主要代价**：一次 big-bang 改名，中间态全仓类型报错；`admission-v2` 让旧清单立即失效，必须与重签同批发布，没有灰度共存期。

#### 方案 C：另起 `@dnhyxc-ai/federation-kit-v2` 包并存，宿主迁完后删旧包

- **做法**：新建一个包目录，复制 `src/` 后按新 API 重写壳层，`package.json` 用新包名与版本号；`apps/frontend` 先同时依赖两个包，逐文件从旧包迁到新包；CLI 模板加开关决定生成哪套；全部迁完后删旧包。
- **能工作的原因**：两包互不影响，可逐个页面迁移、随时回滚到旧包；新包可以独立发版，不阻塞其他功能。
- **主要代价**：两包共享同一份内核逻辑，修 bug 要改两处，且 `tsup` 的 dts 共享 chunk 问题（`runtime/index.ts` 已为此显式标注类型）会在双包下翻倍；发布链路、类型版本矩阵、CI 都要多维护一套；迁移期业务代码同时存在两种写法。

### 4.2 比对

| 维度 | 方案 A（增量兼容） | 方案 B（一次性换壳） | 方案 C（新包并存） |
|------|--------------------|----------------------|--------------------|
| 正确性（失败路径、边界、数据是否会错） | 新逻辑只写一份，但折叠层 `normalizeHostOptions` 自身是新失败点：旧字段与新字段同时出现时优先级要再定义 | 单套语义，无折叠层；行为等价由现有 9 个测试文件 + 前端 build 兜底；`admission-v2` 硬切，旧清单明确拒载而非静默通过 | 两包各自验签与建桥，短期正确；但内核修 bug 要双改，漂移后行为分叉 |
| 复用 / 与现状契合 | 最高：所有路径原样保留，只加不改 | 高：内核 100% 复用，只重写 `index.ts` / `options.ts` / `channels.ts` / `react/*` 四处壳层 | 中：复制而非复用，内核逻辑与现有实现分叉 |
| 改动面（要动哪些路径） | 小：kit 壳层 + 文档；前端与模板几乎不动 | 大：kit 壳层 + 前端 23 文件 + CLI 模板约 25 文件 + 测试 9 文件 + 后端契约 1 文件 | 最大：新增整包 + 前端两阶段迁移 + 发布链路 + 双份 CI |
| 复杂度（新概念、新状态、新依赖） | 高：长期维护两套名字、一套折叠规则、两套文档示例 | 中：概念数从「4 入口 / 6 通信对象 / 3 种 slot」降到「1 入口 / 2 门面 / 1 挂载组件」，一次性改完 | 最高：两个包、两套版本、迁移开关 |
| 体验（延迟、步骤数、失败时用户看到什么） | 开发者仍要分辨新旧；IDE 补全会同时出现两套名字 | 只有一套名字，自动补全无歧义；旧写法在编译期直接报错，失败信息明确 | 开发者要先确认该装哪个包；文档要标注适用版本 |
| 风险（迁移、互斥、并发、回滚） | 低：可随时回滚单个改动；但技术债长期存在 | 中高：big-bang 改名 + `admission-v2` 硬切换，需要低峰窗口与回滚 tag | 高：双包长期漂移、发布耦合、回滚要跨包 |
| 可维护性（以后改一处还是改多处） | 差：别名永久存在，每加一个能力都要同步两套 | 好：新增能力只改一处并过白名单守卫 | 中：两包需同步，最终仍要删旧包 |

### 4.3 综合考量

本需求已明确「不用兼容旧 API」，因此**可维护性与复杂度**权重最高，**改动面**被主动接受为代价。方案 A 的唯一优势是低风险与不动下游，但它把「入口多、对象多、导出多」这三个根因原样保留，只是给每个旧名字配一个新名字——导出面反而更大，与需求目标相反。方案 C 能分步迁移、可回滚，但代价是复制内核、长期双包漂移，且项目里已经出现过「多入口各自打包导致 dts 共享 chunk 不可命名」的问题（`apps/frontend/src/federation/runtime/index.ts` 末尾为此显式标注了导出类型），双包只会放大它。方案 B 在单套语义、概念数量、可维护性三项上同时最优，并且所有新 API 都是现有实现的薄封装，行为等价可以验证。**明确放弃**：方案 A 的「随时可回滚、下游零改动」，以及方案 C 的「分步迁移、可灰度」；换取的是导出面一次收紧、概念一次归并、后续不再维护兼容层。

### 4.4 最终方案

#### 背景

`packages/federation-kit` 的内核能力已经完整：验签准入、实例隔离、样式隔离、跨窗镜像、扩展点会话都在跑，问题全部在对外壳层——4 个创建入口默认值不一、6 套通信对象并存、`slot` 一词三义、句柄把 `mf` 内部结构整体暴露、25 个平铺选项字段互相重复、175 个导出里稳定 API 与内部实现混排、8 处模块级 / `globalThis` 全局状态让「isolated 实例」名不副实。需求要求**不保留旧 API**，所以不能走「加别名 + 转发」的兼容路线；同时要求**不影响功能逻辑**，所以也不能趁机重写总线与验签。可用的做法只有一种：把「壳」整体换掉，内核原样保留。

#### 具体思路

1. **模块怎么切**：把 kit 源码按「壳 / 芯」两层看。芯是 `host-api/*`（ChannelBus、FedBus、EventBus、CapabilityGate、instanceContext、pluginSyncBus）、`runtime/*`（PluginVerifier、admission、createPluginRuntime）、`style-isolation/*`、`core/extensionPoint.ts`——全部不动逻辑。壳是 `index.ts`（导出面）、`core/options.ts`（选项契约）、`core/createFederationApp.ts`（入口与句柄）、`host/channels.ts`（通道门面）、`react/*`（React 绑定）、`enabled/*`（列表与偏好）——按新命名重写。
2. **数据从哪来、到哪去**：宿主只通过 `createFederationApp(options)` 传入一份分组配置；入口校验后合并 presets，再由 `assembleKernelOptions` 展开成内核原本那套平铺参数（输出形状不变）；通道数据仍由 `channels` 门面读写 `ChannelBus` / `FedBus`；插件侧仍通过桥拿到 `api.channel`，只是方法名收敛为 `watch` / `on` / `set` / `request` / `handle`。
3. **状态放哪**：门闩、总线、桥表、启用偏好、清单缓存、跨窗同步标记全部放进 `FederationInstanceContext`（复用 `getInstanceScoped` / `bindToInstance`），删除 `instanceScope: 'default'`，每个 app 恒为独立实例；`<FederationAppProvider>` 只持有 Router 与启动状态，不放业务数据。
4. **关键边界怎么处理**：① 缺 `signaturePublicKey` 或 registry 来源时在创建期同步抛错，不留到启动后表现为「全部插件拒载」；② `start()` 仍幂等且失败清空 `startPromise` 允许重试；③ 插件加载失败由 `PluginView` 的 `views.error` 接管并给重试入口；④ 清单是 `admission-v1` 时验签阶段直接拒载，不做双读；⑤ 多实例下偏好读写、桥表安装、跨窗镜像各归各的实例，互不覆盖。

#### 实现方案

**一句话**：在保留内核运行时不变的前提下，一次性删掉旧壳——以 `createFederationApp` 为唯一入口、把 25 个平铺选项收进按语义分组的选项对象、把 6 套通信对象收成 `channels` / `topics` 两个门面、把 2 个挂载组件合并为 `PluginView`、把 175 个导出收到白名单约 35 个，并以 `admission-v2` 同步把描述符 `host.surface` 改名为 `host.pointId`。

| 步骤 | 谁 | 做什么 | 输入 → 输出 |
|------|----|--------|-------------|
| 1 | `core/options.ts`（改）+ `preset/hostApp.ts`（删） | 定义分组选项 `FederationAppOptions`（17 个顶层字段）与 `FederationChannelsOptions` / `FederationRoutesOptions` / `FederationIframeOptions`；`defineHostApp` 的校验与默认 `presetReact` 并入入口 | 旧 25 字段选项 → 新分组选项类型 |
| 2 | `core/createFederationApp.ts`（改） | 唯一入口：校验三件套（公钥、registry 来源、`hostApiVersion` 默认 `1.0.0`）→ 合并 presets → 组装 kernelOptions → 返回句柄 `FederationApp`（`plugins` / `routes` / `sidebar` / `instance` / `navigate` / `extensions` / `capabilities` / `start` / `switchAccount` / `suspend` / `dispose` / `reset`） | 分组选项 → `FederationApp` 句柄 |
| 3 | `core/createFederationApp.ts` + `createFederation.ts`（改） | `reportPluginActivated` / `reportPluginError` 移出公共类型，改为内部函数；`createFederation` 增加 `navigate()`（Provider 注入后转发），不再导出 | 句柄 → 内部通知函数 / 内核 `navigate()` |
| 4 | `host/channels.ts`（重写） | `channels` 门面：`get` / `envelope` / `set` / `watch` / `unwatch` / `handle` / `request` / `plugin(id)` / `watchPlugins` / `releasePlugin` / `clear` / `trace` / `audit` / `declared`；`topics.publish`；删 `publish` / `forward` / `onPlugin` / `getPlugin` / `setPlugin` / `listenDeclaredChannels` | 宿主调用 → ChannelBus / FedBus 原方法 |
| 5 | `react/*`（改） | `FederationAppProvider`（原组件 `FederationApp`）+ `useFederationApp`；`PluginView`（合并 `PluginHostView` + `FederationPlugin`）；`PointSlot`（原 `ExtensionSlot`，去 `skin` 分支）；`usePlugins` / `listPlugins`；删 `useFederation` / `FederationProvider` / `Plugin` / 第二个 `FederationContext` | 组件 props → 渲染树 + Context |
| 6 | `enabled/*` + `host/channels.ts` + `runtime/createPluginRuntime.ts`（改） | 全局状态迁入实例上下文：`enabledOverrides`、`hostSurface` 缓存键与 memo、`installChannelSync` 的 `installed/bus`、`createPluginRuntime` 的全局配置写入 | `globalThis` / 模块级 → `getInstanceScoped` |
| 7 | `types/index.ts` + `runtime/admission.ts` + 后端契约 + 签名脚本（改） | `host.surface` → `host.pointId`；`ADMISSION_PREFIX` / `ADMISSION_SCHEME` 升 `admission-v2`；`descriptorToContribution` 改读 `pointId`；同步 `apps/backend/src/services/upload/admission-contract.ts`、`scripts/sign-plugin-registry.mjs`、`scripts/check-admission-consistency.mjs`、向量测试；重签并上传清单 | 描述符 → v2 签名清单 |
| 8 | `index.ts` + `tsup.config.ts` + `package.json` + `scripts/check-public-api.mjs`（新增） | 白名单导出约 35 个符号；删 4 个子路径入口；新增导出守卫脚本并挂进 `check:admission` 同级 CI | 源码导出 → 白名单校验 |
| 9 | `apps/frontend/src/federation/**`、`packages/federation-cli/**`、`docs/**`（改） | 宿主适配层 23 个源文件、CLI `init.ts` 与模板约 25 个文件、kit 9 个测试文件按对照表改名；文档 37 篇收敛为 4 篇 | 旧 API 调用 → 新 API 调用 |

#### 选定原因

1. **可维护性**：只有一套名字，新增能力只改一处并过白名单守卫；保留兼容会让导出面从 175 继续膨胀。牺牲：没有过渡期，下游必须同批改。
2. **复杂度**：入口 4 → 1、通信对象 6 → 2、挂载组件 2 → 1、选项 25 → 17 个字段（含 6 个新分组），概念数量减半；不再需要 `normalizeHostOptions` 这类折叠层。牺牲：一次性 big-bang，中间态全仓类型报错。
3. **正确性**：行为等价可直接用现有 9 个测试文件与前端 build 验证；`channels.*` 都是原方法薄封装，不引入新裁决分支；`admission-v2` 让旧清单在验签阶段明确拒载，不会出现「半兼容」的静默错误。牺牲：`admission-v2` 是硬切换，新旧宿主与清单不能共存，需要一次低峰窗口发布。
4. **与现状契合 / 复用**：内核、通道桥、扩展点、样式隔离、跨窗镜像 100% 复用；新增代码集中在 4 个壳层文件。牺牲：`tsup` 配置要重写，子路径导入全部失效（业务侧本就只从 `@/federation` 导入，影响可控）。
5. **改动面**：前端 23 个文件、CLI 模板约 25 个文件、kit 9 个测试文件，全部是机械改名，由 tsc 报错清单驱动。牺牲：短周期内需要冻结其他 federation 相关合入，避免冲突。
6. **体验**：自动补全只有一套名字；`channels.watch` 默认回放、`channels.plugin(id)` 替代三个方法、`<PluginView>` 替代两个组件，读代码不需要先查「该用哪个」。牺牲：外部已有文档链接与示例需要同步更新。
7. **风险**：删掉 `instanceScope: 'default'` 与全局状态后，单测里依赖默认上下文的用例要显式建实例，属于一次性修复。牺牲：短期测试改造成本。

#### 优势

- 相对方案 A（增量兼容）：导出面从「175 + 新名字」收到约 35 个；不存在新旧两套语义与折叠层，`channels.watch` / `PluginView` / `usePlugins` 是唯一入口；CI 白名单守卫能卡住后续继续膨胀。
- 相对方案 C（新包并存）：内核只有一份，不存在双包漂移与双份 dts；发布链路、CI、类型版本矩阵都只有一套；不出现「先确认装哪个包」的额外步骤。

#### 怎么实现

1. （步骤 1）先改 `core/options.ts`：按 §9.2.1 定义分组选项与子类型；`assembleKernelOptions` 直接读 `options.routes` / `options.channels` / `options.iframe` / `options.i18n` / `options.httpWrites` / `options.extensionPoints`，输出形状与现在逐字段一致（对照 §9.3 映射表）。
2. （步骤 2、3）改 `core/createFederationApp.ts`：并入 `defineHostApp` 校验与 `presetReact` 默认值；`mergeOptions` 只合并分组字段；句柄改成 §9.2.2 的门面形状，`reportPlugin*` 移到 `core/internal.ts`。
3. （步骤 4）重写 `host/channels.ts`：按 §9.2.3 实现 `channels` / `topics`，内部调用现有 `channelBus` / `fedBus` / `declareHostChannels` 方法；`installChannelSync` 改为实例作用域。
4. （步骤 5）改 `react/*`：按 §9.2.4 实现 `FederationAppProvider` / `PluginView` / `usePlugins`；删除 `FederationPlugin.tsx` 里的第二个 `FederationContext` 与 `FederationProvider` / `Plugin` 别名；`PointSlot` 去掉 `skin` 分支，始终发布 context。
5. （步骤 6）迁状态：按 §9.2.5 把 `enabledOverrides`、`hostSurface`、`installChannelSync`、`createPluginRuntime` 的全局写入改成 `getInstanceScoped`；删除 `instanceScope` 相关分支与 `asDefault` 单例。
6. （步骤 7）升准入：按 §9.2.6 改 `pickAdmission` / `ADMISSION_PREFIX` / `ADMISSION_SCHEME` / `descriptorToContribution`，同步后端契约、签名脚本与向量测试，重签 `plugins-registry.json`。
7. （步骤 8）收导出：按 §9.2.7 重写 `src/index.ts`，`tsup.config.ts` 只留 `index`，`package.json` 的 `exports` 只留 `.`，新增 `scripts/check-public-api.mjs` 并挂进 `pnpm test:federation` 之前。
8. （步骤 9）迁下游：按 §4.2 对照关系改 `apps/frontend/src/federation/**`、CLI `init.ts` 与模板、kit 9 个测试；最后用 `grep` 旧符号零命中与前端 build 收尾。

### 4.5 其他关键决策

#### 决策 1：选项对象的形状

**候选**

- **A. 保留平铺结构，只删重复字段**：`FederationAppOptions` 仍是 20 来个平铺字段，仅删 `registryUrl`、顶层 `onDisposePlugin`、`instanceScope`、`capabilities` 函数式写法；`skin` / `routing` / `hostPage` 原样保留。
- **B. 按语义分组**：新增 6 个分组（`routes` / `channels` / `extensionPoints` / `iframe` / `i18n` / `httpWrites`），其余保持顶层（`registry` / `presets` / `capabilities` / `rendering` / `styleIsolation` / `lifecycle` 等）；`skin` + `routing` + `hostPage` 合并为 `routes`，`transport` + `channelSeeds` + `restrictedChannels` 合并为 `channels`。
- **C. 拆成多个工厂组合**：`createHost({ registry })` 返回 builder，链式 `.withRoutes(...)`、`.withChannels(...)`、`.withExtensions(...)` 再 `.build()`。

**比对**

| 维度 | A 平铺 | B 分组 | C 链式 builder |
|------|--------|--------|----------------|
| 正确性 | 字段重复已删，但 `skin.createRoute` 与 `hostPage` 的二选一规则仍散落 | 同一组内的二选一（`routes.pluginRoute` vs `hostPage`）集中在 `routes` 校验里 | builder 各步独立校验，组合错误要到 `build()` 才暴露 |
| 复用 / 与现状契合 | 最高：`assembleKernelOptions` 几乎不改 | 高：`assembleKernelOptions` 改读取路径，内核入参不变 | 低：要新写一套 builder 状态与 `PresetComposer` 对接 |
| 改动面 | 最小 | 中：`runtime/index.ts` 380 行选项要按组重排 | 大：所有宿主写法都要变 |
| 复杂度 | 低，但读者仍要在 20+ 个平铺字段里找归属 | 中：多一层嵌套，换来「按组找字段」 | 高：新增 builder 类、类型推导链、预设合并规则 |
| 体验 | 自动补全里 `createRoute` / `hostPage` / `layouts` / `mergeRoutes` 混在一起 | 输入 `routes.` 即得该组全部字段 | 写法优雅但断点与报错位置变远 |
| 风险 | 低 | 低：纯类型与装配改动 | 中：builder 与 preset 的合并顺序需重新定义 |
| 可维护性 | 中：新字段继续平铺膨胀 | 好：新字段归组 | 中：builder 方法要逐个维护 |

**综合考量**：权重在「改动面可控 + 语义归组」。C 的链式写法最优雅，但要新写一套 builder 并与现有 `PresetComposer` 的「返回选项片段」模型对齐，复杂度不划算；A 改动最小，但 `routes` 相关 10 个字段仍散落在平铺结构里，解决不了「找字段」的问题。选 B。

**六块**

- **背景**：25 个平铺字段中，路由相关 10 个（`skin` 6 个 + `routing` 4 个 + `hostPage`）、通道相关 3 个（`channelSeeds` / `restrictedChannels` / `transport`）、iframe 2 个、i18n 1 个、写入监听 1 个，彼此无归属标记，只能靠注释区分。
- **具体思路**：按「字段属于哪条链路」归组：路由一组、通道一组、扩展点一组、iframe 一组、i18n 一组、写入监听一组；`skin` / `routing` / `hostPage` 三处路由字段合并进 `routes`；`preset` 改复数 `presets`；`registry` 由可选改必填（地址与拉取器二选一，创建期校验）。
- **实现方案**：`FederationAppOptions` 顶层 17 个字段；子类型 `FederationRoutesOptions<TRoute>`（`pluginRoute` / `layouts` / `layoutPage` / `popoutPage` / `createLayoutRoute` / `createPopoutRoute` / `mergeRoutes` / `createRouter` / `routeSignature` / `injector`）、`FederationChannelsOptions`（`seeds` / `restricted` / `transport`）、`FederationIframeOptions`（`channel` / `rpcHandlers`）；`PresetComposer` 的返回键同步改成分组名。
- **选定原因**：改动面与复杂度均衡；`assembleKernelOptions` 的入参输出不变，内核零改动。牺牲：多一层嵌套，`runtime/index.ts` 需要重排一次。
- **优势**：相对 A，`routes` 组内二选一规则可在一处校验，新字段有明确归属；相对 C，不需要新增 builder 状态与类型推导链，`PresetComposer` 原样可用。
- **怎么实现**：见 §9.2.1 与 §9.3 字段映射表。

#### 决策 2：宿主通信门面的形态

**候选**

- **A. 沿用 `hostChannel` 名字，只删方法**：删 `publish` / `forward` / `onPlugin` / `getPlugin` / `setPlugin`，`on` 的第三参数 `fireImmediately` 改为 `watch`；`listenDeclaredChannels` 与 `listenPluginChannels` 合成 `listen`；`fedBus.clearPlugin` 换成 `hostChannel.releasePlugin`。
- **B. 新建 `channels` + `topics` 两个门面**：`channels` 统一快照、RPC、插件私有视图与批量订阅；`topics.publish` 承接 `publishHostTopic`；`eventBus` / `fedBus` / `channelBus` / `pluginSyncBus` 不再导出。
- **C. 只挂在句柄上**：不导出独立单例，业务代码写 `app.channels.watch(...)`，由 `useFederationApp()` 取 `app`。

**比对**

| 维度 | A 保留 `hostChannel` 改名 | B `channels` + `topics` 门面 | C 挂在句柄上 |
|------|---------------------------|------------------------------|--------------|
| 正确性 | 方法逐个改，`on(..., fireImmediately)` 到 `watch` 的映射直接 | 同 A，且 `plugin(id)` 把三个私有方法收成一个对象，所有权标记不会漏传 | 需要所有调用点都在 Provider 内；`apps/frontend/src/federation/index.ts` 现有 `inHost` 包装与模块级调用会失效 |
| 复用 / 与现状契合 | 高 | 高：全部薄封装现有 `ChannelBus` / `FedBus` | 中：要改所有业务调用点为从 Context 取 |
| 改动面 | 中 | 中：`hostChannel` 87 处引用全改，但调用形式不变 | 大：业务页 23 个文件里所有通道调用都要拿 `app` |
| 复杂度 | 低 | 低：无新状态 | 中：Context 依赖扩散到纯工具函数 |
| 体验 | 名字仍是「宿主通道」，看不出还包含 RPC 与插件私有视图 | `channels.plugin(id).watch` 读起来就是「听某插件的私有通道」 | 组件外（如 layout effect 之前）拿不到 `app` |
| 风险 | 低 | 低 | 中：Provider 外的调用点（登录态初始化、事件回调）拿不到实例 |
| 可维护性 | 中：名字与职责不完全对应 | 好：`channels` 管数据、`topics` 管推送，边界清晰 | 中：句柄继续膨胀 |

**综合考量**：权重在「命名与职责对齐 + 不扩散 Context 依赖」。C 最「对象化」，但业务代码里 `hostChannel` 常在 Provider 之外或模块级工具函数里被调用，强行改成 `app.channels` 会把 Context 依赖扩散到非组件代码；A 的改动更小，但 `hostChannel` 这个名字继续暗示「只是宿主通道」，与它实际承担的 RPC、插件私有视图不符。选 B，并把 `topics` 单独拆出承接 `publishHostTopic`。

**六块**

- **背景**：宿主侧同时导出 `hostChannel`、`channelBus`、`fedBus`、`eventBus`、`pluginSyncBus` 五个对象，加上 `listenDeclaredChannels` / `listenPluginChannels` 两个函数，业务方要判断「读快照用哪个、听回写用哪个、清插件用哪个」；`fedBus` 的 `clearPlugin` 与 `audit` 被业务代码直接调用（`runtime/index.ts` 的 `disposePlugin`、`extensions/command.ts` 三处审计）。
- **具体思路**：按「数据往哪流」拆两个门面：`channels` 管通道（快照 / RPC / 私有视图 / 批量订阅 / 清理 / 轨迹 / 审计 / 已声明名单），`topics` 管宿主到插件的主题推送。两者都只是现有方法的组合，不引入新状态。
- **实现方案**：`channels` 的 14 个方法逐一映射到 `channelBus.*` / `fedBus.*` / `scopedChannelName` / `declaredHostChannels`；`channels.plugin(id)` 返回 `{ get, set, watch }`；`channels.watchPlugins(handler, { scope, pluginId, fromPlugin, replay })` 合并原两个监听函数；`topics.publish` 转 `eventBus` 的主题发布路径。
- **选定原因**：复用与现状契合；改动面与 A 相同（都是调用点改名），但命名与职责一致。牺牲：`channels` 与 `topics` 两个对象要各写一份 JSDoc。
- **优势**：相对 A，`channels.plugin(id)` 把「读 / 写 / 听某插件私有通道」收成一个对象，`pluginOwnership` 不会漏传；相对 C，业务代码在 Provider 外也能直接用，不需要把 Context 依赖扩散到工具函数。
- **怎么实现**：见 §9.2.3。

#### 决策 3：描述符业务面字段（`host.surface`）

**候选**

- **A. 字段名不动，TS 层加读取别名**：清单仍写 `host.surface`，类型上新增 `pointId?: string` 作为读取别名，`descriptorToContribution` 同时读两个字段。
- **B. 改名 `host.pointId` + 升 `admission-v2` + 重签**：`pickAdmission` 改读 `pointId`，`ADMISSION_PREFIX` 换 `v2`、`ADMISSION_SCHEME` 换 `admission-v2`；同步后端契约、签名脚本与向量测试；重签并上传清单。
- **C. 改名但 v1/v2 双读**：宿主同时接受 `admission-v1`（读 `surface`）与 `admission-v2`（读 `pointId`），给旧清单一个迁移窗口。

**比对**

| 维度 | A 只加 TS 别名 | B 改名 + v2 硬切 | C v1/v2 双读 |
|------|----------------|------------------|--------------|
| 正确性 | 运行时字段名仍叫 `surface`，与类型里的 `pointId` 不一致，调试与清单编辑仍两套词 | 全链路一个词；旧清单在 `isAdmissionContract` 处直接判否并拒载，失败信息明确 | 双读分支是新的验签面：两种 scheme 各一套字段名，测试与审计都要覆盖两遍 |
| 复用 / 与现状契合 | 最高：签名不动、清单不动 | 高：签名逻辑不变，只换字段名与前缀 | 中：要改 `isAdmissionContract` 为多 scheme 判断 |
| 改动面 | 小：只动 TS 类型 | 中：kit + 后端契约 + 签名脚本 + 向量测试 + 重签清单 | 大：同 B 再加双读分支与两套测试 |
| 复杂度 | 低，但留下永久不一致 | 低 | 高：兼容期本身就是复杂度 |
| 体验 | 写清单时 `surface` 与读代码时 `pointId` 要脑内翻译 | 清单、类型、文档、报错信息同一个词 | 取决于清单版本，报错信息要说明当前认哪种 |
| 风险 | 低 | 中高：硬切换，必须与重签同批发布，无灰度共存 | 中：兼容期结束时仍要再做一次 B |
| 可维护性 | 差：别名永久存在 | 好 | 差：兼容分支要专门排期删除 |

**综合考量**：需求明确「不保留旧 API」，C 本质是兼容层，与约束冲突且兼容期结束仍要走一遍 B；A 把不一致永久留在协议层，与「语义明确」目标相反。选 B，把运维成本（重签 + 重新上传清单）作为一次性发布步骤写进计划，而不是用代码兼容去摊薄。

**六块**

- **背景**：`host.surface` 与 `host.pointId` 指同一个东西（`descriptorToContribution` 里就是 `pointId: descriptor.host.surface`）；它参与 `admission-v1` 签名，改字段名等于所有带该字段的清单验签失败，因此必须在协议层一起处理。
- **具体思路**：协议字段改名与前缀版本号绑定——`ADMISSION_PREFIX` 带 `v2`、`ADMISSION_SCHEME` 为 `admission-v2`，旧清单在 `isAdmissionContract` 处直接不匹配；三处镜像（kit、后端契约、签名脚本）同批改，由 `scripts/check-admission-consistency.mjs` 与 `test/admission.test.ts` 的向量约束。
- **实现方案**：`pickAdmission` 的 `hostPart` 改读 `host.pointId`；`PluginDescriptor.host.surface` → `pointId`；`descriptorToContribution` 改读 `pointId`；后端 `admission-contract.ts` 同步；`scripts/sign-plugin-registry.mjs` 重签；`plugins-registry.json` 重新上传。
- **选定原因**：正确性与可维护性最好，改动面集中在 4 个文件 + 一次重签。牺牲：发布需要低峰窗口，旧宿主无法加载新清单、新宿主无法加载旧清单。
- **优势**：相对 A，协议、类型、文档、报错同一个词；相对 C，没有双读分支与兼容期排期，验签面只有一套。
- **怎么实现**：见 §9.2.6 与 M4 阶段任务。

#### 决策 4：实例级状态的归属

**候选**

- **A. 保持现状**：`enabledOverrides` / `hostSurface` 继续用 `globalThis`，`installChannelSync` 继续用模块级 `installed/bus`，`createPluginRuntime` 继续在构造期写全局配置；文档声明「单实例使用」。
- **B. 全部迁入 `FederationInstanceContext`**：`getInstanceScoped` 管状态袋，`bindToInstance` 管回调绑定；删除 `instanceScope`，恒 isolated；`createPluginRuntime` 写入改为写本实例的配置对象。
- **C. 每个 app 一个闭包状态对象**：`createFederationApp` 内部 `new` 一个 state 对象，把偏好、桥表、缓存键、同步标记都作为参数传进各模块。

**比对**

| 维度 | A 现状 | B 迁入实例上下文 | C 闭包状态传参 |
|------|--------|------------------|----------------|
| 正确性 | 多实例下后创建的 app 覆盖前一个的偏好读取与缓存键；同页两个宿主必串 | 每个实例各有一份袋，`run/bind` 已有重入栈与异步绑定；单实例行为不变（未进入实例时落默认上下文） | 正确性最好，但需要把 state 透传到每个工具函数 |
| 复用 / 与现状契合 | 最高 | 高：`getInstanceScoped` / `bindToInstance` / `runInInstance` 已存在并被总线、桥表使用 | 低：要改大量函数签名 |
| 改动面 | 零 | 小：4 个文件（`enabledOverrides`、`hostSurface`、`host/channels.ts`、`createPluginRuntime`） | 大：`channelBus`、`fedBus`、`eventBus` 等都要接参数 |
| 复杂度 | 低，但语义与 `instanceScope: 'isolated'` 矛盾 | 低：复用现有机制 | 高：新增大量参数传递 |
| 体验 | 单实例无感，多实例难排查 | 单实例无感，多实例互不干扰 | 单实例无感 |
| 风险 | 中：隐藏的状态串扰，问题出现时难定位 | 低：有默认上下文兜底，未进入实例的旧调用不崩 | 中：漏传参数会静默落空 |
| 可维护性 | 差：每加一个全局状态就多一处串扰 | 好：新状态统一走 `getInstanceScoped` | 中：每个函数都要维护参数表 |

**综合考量**：权重在「正确性 + 复用现有机制」。C 最彻底，但要把实例参数穿进总线与桥表所有函数，改动面远超「换壳」范围；A 的隐藏串扰正是 `instanceScope: 'isolated'` 声称解决却没解决的问题。B 复用已经存在的 `getInstanceScoped`（桥表 `channelBridges.ts` 已在用），4 个文件就能补齐，且未进入实例的调用仍落默认上下文，单测与单实例不受影响。

**六块**

- **背景**：`instanceScope: 'isolated'` 的承诺是「门闩 / 总线 / 扩展点归实例」，但偏好、清单缓存键、跨窗同步标记仍是全局或模块级；`createPluginRuntime` 构造期写 `configureEnabledGetter` / `configureVerifyEnv` / `configureStyleIsolation` 会覆盖前一个 app 的配置。
- **具体思路**：凡是「每个 app 一份」的状态，统一用 `getInstanceScoped(Symbol.for(...), factory)` 存；凡是写入配置的函数（`configureEnabledStore`、`configureVerifyEnv`、`configureStyleIsolation`、`configureHostSurfaceCacheKey`），写进当前激活实例的袋；跨窗同步的 `installed` / `bus` 也进袋，登出时按实例 `detach`。
- **实现方案**：见 §9.2.5；删除 `instanceScope` 字段与 `getDefaultInstanceContext` 的对外暴露（保留为兜底）；`asDefault` 与 `getDefaultFederation` / `setDefaultFederation` 一并删除。
- **选定原因**：正确性与复用；改动面 4 个文件。牺牲：`configure*` 系列函数不再是「全局设置」，必须在实例上下文内调用（`createPluginRuntime` 构造时天然在实例内）。
- **优势**：相对 A，同页两个 `createFederationApp` 的偏好读写、桥表安装、跨窗镜像互不覆盖；相对 C，不需要改总线与桥表的函数签名，沿用现成的 `run/bind` 机制。
- **怎么实现**：见 §9.2.5。

---

## 5. 架构图

```mermaid
flowchart TB
  subgraph Legend["图例"]
    L["矩形：模块 / 调用入口<br/>🆕：本方案新增或改名<br/>━━━ 下方为职责要点"]
  end
  subgraph Product["宿主产品层（apps/frontend）"]
    RT["<b>federation/runtime/index.ts</b><br/>━━━<br/>• 唯一 createFederationApp 调用点<br/>• 传 registry / presets / routes / channels"]
    HP["<b>host/PluginHostPage</b><br/>━━━<br/>• 用 PluginView 渲染插件整页<br/>• 传 views 状态视图"]
    BIZ["<b>业务页面</b><br/>━━━<br/>• usePlugins 列表<br/>• PointSlot 扩展点槽<br/>• channels.watch / set"]
  end
  subgraph API["公共 API 层：唯一入口 @dnhyxc-ai/federation-kit 🆕"]
    IDX["<b>src/index.ts 白名单入口 🆕</b><br/>━━━<br/>• 175 → 约 35 个导出<br/>• 删 ./core ./react ./preset 子路径"]
    CFA["<b>createFederationApp</b><br/>━━━<br/>• 校验公钥与 registry<br/>• 合并 presets 后装配内核"]
    CH["<b>channels / topics 门面 🆕</b><br/>━━━<br/>• watch / plugin / watchPlugins<br/>• releasePlugin / trace / audit"]
    RCT["<b>FederationAppProvider 🆕</b><br/>━━━<br/>• 托管 start 与 Router<br/>• 只暴露实例 Context"]
    PV["<b>PluginView / PointSlot 🆕</b><br/>━━━<br/>• 唯一插件挂载组件<br/>• 唯一扩展点槽组件"]
    HK["<b>usePlugins / useFederationApp 🆕</b><br/>━━━<br/>• 订阅启用偏好<br/>• 读实例句柄"]
  end
  subgraph Kernel["内核运行时：行为不变，只改内部名字"]
    MF["<b>createFederation / PluginManager</b><br/>━━━<br/>• 拉清单、挂路由壳<br/>• start / rebind / dispose"]
    BUS["<b>ChannelBus / FedBus / EventBus</b><br/>━━━<br/>• 快照、RPC、轨迹<br/>• 跨窗镜像"]
    VER["<b>verifyPlugin + admission-v2</b><br/>━━━<br/>• 只认 admission-v2<br/>• v1 清单一律拒载"]
    ISO["<b>style-isolation / 扩展点注册表</b><br/>━━━<br/>• 主题变量隔离<br/>• 贡献与会话"]
  end
  subgraph State["实例状态层 🆕"]
    CTX["<b>FederationInstanceContext</b><br/>━━━<br/>• 门闩 / 总线 / 桥表<br/>• 偏好与跨窗标记迁入"]
  end
  subgraph Ext["外部依赖"]
    REG["<b>plugins-registry.json</b><br/>━━━<br/>• admission-v2 签名清单"]
    PLG["<b>远程插件</b><br/>━━━<br/>• Module Federation / iframe<br/>• api.channel.watch"]
  end
  RT -- "传入分组选项" --> CFA
  HP -- "传 pluginId 与 views" --> PV
  BIZ -- "读列表 / 订阅通道" --> HK
  BIZ -- "写快照 / 听回写" --> CH
  IDX -- "导出唯一创建口" --> CFA
  IDX -- "导出门面与组件" --> CH
  IDX -- "导出 React 绑定" --> RCT
  CFA -- "assembleKernelOptions + createFederation" --> MF
  RCT -- "app.start()" --> MF
  PV -- "app.plugins.ensure" --> MF
  CH -- "读写 / 订阅，不改裁决" --> BUS
  MF -- "拉取并验签" --> REG
  MF -- "调用验签" --> VER
  MF -- "挂载与桥接" --> PLG
  PLG -- "api.channel 调用" --> CH
  MF -- "状态读写" --> CTX
  BUS -- "快照与订阅归实例" --> CTX
```

**图内方法说明**：

| 方法 / 模块入口 | 功能 |
|-----------------|------|
| `createFederationApp(options)` | 唯一创建入口：校验公钥与 registry、合并 presets、装配内核并返回 `FederationApp` 句柄；宿主只调它一次 |
| `assembleKernelOptions(merged, deps)` | 把分组选项展开成 `createFederation` 原本的平铺入参（输出形状不变），由 `createFederationApp` 调用 |
| `createFederation(kernelOptions)` | 内核门面：建 `PluginManager` / 注入器 / 实例上下文，返回 `FederationHost`；不再对外导出 |
| `PluginManager`（`start` / `ensurePlugin` / `disposePlugin`） | 拉清单、验签、挂路由壳、按 id 加载与卸载插件；`app.plugins` 是它的裁剪门面 |
| `channels.watch(name, handler, { replay })` | 订阅公开通道，`replay` 默认 `true` 即订阅时回放当前快照；内部调 `channelBus.onHost` |
| `channels.set(name, data, { to })` | 宿主以 `host` 身份写公开快照；所有权裁决仍由 `fedBus.setState` 负责 |
| `channels.plugin(id)` | 返回某插件私有通道的 `{ get, set, watch }` 视图，替代原 `getPlugin` / `setPlugin` / `onPlugin` |
| `channels.watchPlugins(handler, opts)` | 批量订阅已声明通道，`scope` 选 `public` / `plugin` / `all`；合并原两个监听函数 |
| `FederationAppProvider` | React 根组件：托管 `app.start()`、按路由签名建 Router，并向子树提供实例 Context |
| `PluginView` | 唯一公共挂载组件：从 Context 取实例，用 `app.plugins` 加载插件并委托内部渲染器完成桥接与样式隔离 |
| `PointSlot` | 扩展点槽组件：按 `pointId` + `slot` 渲染已注册贡献并发布上下文；原 `ExtensionSlot` |
| `usePlugins({ area?, pointId? })` | 订阅启用偏好变化并返回匹配的已上架插件列表；原 `useAreaPlugins` / `useHostSurfacePlugins` |
| `useFederationApp()` | 从 Context 取 `FederationApp` 句柄；未挂 Provider 立即抛错 |
| `verifyPlugin(...)` | 验签入口：只接受 `admission-v2`，通过后才允许挂载；失败触发 `lifecycle.onPluginError` |
| `createExtensionRegistry(defs)` | 实例级扩展点注册表：登记贡献、绑定命令、维护槽位会话；状态随 app 回收 |
| `FederationInstanceContext`（`getInstanceScoped` / `run` / `bind`） | 每个 app 一份状态袋：门闩、总线、桥表、偏好、跨窗同步标记都按它隔离 |

**读图要点**：

- 分层关系：产品层只依赖「公共 API 层」；公共 API 层全部是薄封装，向下调用内核既有方法，内核与实例状态层之间没有反向依赖。
- 新增模块（标注 🆕）：白名单入口、`channels` / `topics` 门面、`FederationAppProvider`、`PluginView` / `PointSlot`、`usePlugins`；实例状态层是既有 `FederationInstanceContext` 的扩展，不是新类。
- 与现有模块边界：`ChannelBus` / `FedBus` / `EventBus`、`verifyPlugin`、`style-isolation`、扩展点注册表保持原样；变化只发生在「谁以什么名字调用它们」。

---

## 6. 主流程图

```mermaid
flowchart TD
  Start(["开始：宿主模块加载"]) --> Create["<b>createFederationApp(options)</b><br/>━━━<br/>• 校验公钥与 registry<br/>• 合并 presets，装配内核"]
  Create --> Valid{"公钥与清单来源齐全?"}
  Valid -->|否| Throw["<b>立即抛错</b><br/>━━━<br/>• 指明缺哪个字段<br/>• 提示 federation-cli init"]
  Throw --> FailEnd(["结束：宿主启动失败"])
  Valid -->|是| Merge["<b>mergePresetOptions</b><br/>━━━<br/>• presetReact 垫底<br/>• 宿主 presets 覆盖"]
  Merge --> Kernel["<b>assembleKernelOptions</b><br/>━━━<br/>• 分组选项展开为内核入参<br/>• 恒 isolated 实例"]
  Kernel --> Handle["<b>返回 FederationApp 句柄</b><br/>━━━<br/>• plugins / routes / navigate<br/>• extensions / start / dispose"]
  Handle --> Mount["<b>渲染 FederationAppProvider</b><br/>━━━<br/>• 托管 app.start()<br/>• 就绪后建 Router"]
  Mount --> Verify{"<b>verifyPlugin</b><br/>清单验签通过?"}
  Verify -->|否| Reject["<b>拒载该插件</b><br/>━━━<br/>• 触发 onPluginError<br/>• 渲染 error 视图 + 重试"]
  Reject --> End2(["结束：插件不加载"])
  Verify -->|是| Bridge["<b>installChannelBridgePlan</b><br/>━━━<br/>• 装种子 / 回写 / 转发桥<br/>• 装跨窗镜像与路由壳"]
  Bridge --> View["<b>渲染 PluginView</b><br/>━━━<br/>• plugins.ensure 幂等加载<br/>• views 接管 loading / error"]
  View --> Ok{"插件加载成功?"}
  Ok -->|否| Reject
  Ok -->|是| Watch["<b>插件 api.channel.watch</b><br/>━━━<br/>• 经 channels.watch 订阅<br/>• 默认回放当前快照"]
  Watch --> Done(["结束：插件可用，通道双向"])
```

**图内方法说明**：

| 方法 | 功能 |
|------|------|
| `createFederationApp(options)` | 入口：校验必填三件套、合并 presets、装配内核、返回句柄；缺公钥或 registry 时同步抛错 |
| `mergePresetOptions(options, presets)` | 先执行 `presetReact()` 再执行宿主 presets，按分组字段浅合并，后者覆盖前者 |
| `assembleKernelOptions(merged, deps)` | 把分组选项展开成 `createFederation` 的平铺入参；同时注入扩展点注册表与卸载回调 |
| `start()` | 句柄上的幂等启动：依次跑 `beforeStart` 钩子再调内核 `start()`；失败清空缓存允许重试 |
| `verifyPlugin(descriptor, ...)` | 验签清单：只认 `admission-v2`，通过后放行挂载，失败交给 `lifecycle.onPluginError` |
| `installChannelBridgePlan(plan)` | 按种子 / 回写 / 转发规则表安装通道桥，并按实例原子替换；由 `startHostRuntime` 调用 |
| `PluginView` | 唯一挂载组件：用 `app.plugins` 取插件状态，加载中 / 失败分别渲染 `views.loading` / `views.error` |
| `plugins.ensure(pluginId)` | 幂等加载指定插件：已加载直接返回，未加载走远程入口拉取并激活；由 `PluginView` 触发 |
| `channels.watch(name, handler, opts)` | 订阅公开通道并默认回放快照；插件侧 `api.channel.watch` 最终落到这里 |

**读图要点**：

- 入口：宿主模块加载即调用 `createFederationApp`，校验失败在创建期同步抛出，不会出现「启动后才发现配置缺失」。
- 关键分支：验签失败与插件加载失败共用同一个 `error` 视图出口，都带重试入口；成功路径在装桥之后才渲染插件，保证插件订阅时快照已就绪。
- 终止条件：宿主启动失败（同步抛错）、插件被拒载（验签失败）、插件可用（挂载成功且通道双向）。

---

## 7. 核心时序图

```mermaid
sequenceDiagram
  participant H as 宿主
  participant A as createFederationApp
  participant P as FederationAppProvider
  participant V as PluginView
  participant M as PluginManager
  participant B as channels 门面
  participant PL as 远程插件

  H->>A: createFederationApp()
  Note right of A: 校验公钥与 registry<br/>合并 presets<br/>返回 FederationApp 句柄
  A-->>H: app
  H->>P: 渲染 FederationAppProvider
  P->>A: start()
  A->>M: mf.start()
  M->>M: verifyPlugin()
  Note right of M: 只认 admission-v2<br/>失败触发 onPluginError
  M->>B: installChannelBridgePlan()
  Note right of B: 种子 / 回写 / 转发<br/>桥表按实例原子替换
  P->>V: 渲染插件
  V->>M: plugins.ensure()
  M->>PL: activate(api)
  PL->>B: api.channel.watch()
  Note right of B: 默认回放快照<br/>订阅绑定当前实例
  H->>B: channels.set()
  B-->>PL: 订阅回调 envelope
  H->>B: channels.watchPlugins()
  B-->>H: 私有回写 / 公开通道
```

**图内方法说明**：

| 方法 | 功能 |
|------|------|
| `createFederationApp()` | 创建句柄：校验、合并 presets、装配内核；返回 `FederationApp`（`plugins` / `routes` / `navigate` / `start` 等） |
| `FederationAppProvider`（组件） | 宿主根组件：挂载时调 `app.start()`，就绪后建 Router 并向下提供实例 Context；本图里由宿主渲染一次 |
| `PluginView`（组件） | 唯一挂载组件：从 Context 取 `app`，用 `app.plugins` 取加载态并渲染插件根节点；本图里由宿主页面渲染 |
| `start()` | 句柄启动：跑 `beforeStart` 后调 `mf.start()`；`startPromise` 幂等，失败清空缓存 |
| `mf.start()` | 内核启动：读偏好 → 拉清单 → 验签 → 挂路由壳 → `startHostRuntime` 装桥与跨窗镜像 |
| `verifyPlugin()` | 对每个清单条目验签；`admission-v1` 清单直接判否，不进入挂载 |
| `installChannelBridgePlan()` | 按 seed / watch / relay 规则表安装通道桥，订阅数随重绑不增长 |
| `plugins.ensure(pluginId)` | 幂等加载插件：已加载直接返回，否则拉远程入口、建桥并 `activate(api)` |
| `activate(api)` | 插件生命周期入口：把桥接 API（含 `api.channel` / `api.event`）交给插件 |
| `api.channel.watch(name, handler)` | 插件侧订阅通道：默认回放当前快照，回调绑定到当前实例上下文 |
| `channels.set(name, data)` | 宿主写公开快照：`fedBus.setState(..., 'host')` 裁决所有权后广播给订阅者 |
| `channels.watchPlugins(handler, opts)` | 宿主批量订阅已声明通道：`scope` 区分公开名与插件私有回写 |

**读图要点**：

- 谁发起、谁响应：宿主只调 `createFederationApp` 与 `start`；`PluginView` 触发 `ensure`，插件被 `activate` 后反向通过 `api.channel` 走 `channels` 门面。
- 异步：`mf.start()` 内包含清单拉取（网络）与验签，`Provider` 在它 resolve 后才建 Router 并渲染子节点；`channels.set` 的订阅回调是同步广播。
- 实例绑定：`installChannelBridgePlan` 与 `api.channel.watch` 都在当前实例上下文内执行，跨窗镜像与偏好读写因此不串实例。

---

## 8. 句柄生命周期状态机

```mermaid
stateDiagram-v2
  [*] --> Created: createFederationApp
  Created --> Starting: start()
  Starting --> Ready: 验签与建桥完成
  Starting --> Failed: 启动抛错
  Failed --> Starting: 重试 start()
  Ready --> Suspended: suspend()
  Suspended --> Ready: 重新挂载
  Ready --> Switching: switchAccount()
  Switching --> Ready: 偏好重载完成
  Ready --> Disposed: dispose()
  Suspended --> Disposed: dispose()
  Disposed --> Created: reset()
  Disposed --> [*]
```

**图内方法说明**：

| 方法 | 功能 |
|------|------|
| `start()` | 幂等启动；`disposed` 后拒绝并抛错；失败清空 `startPromise` 允许重试 |
| `suspend()` | 组件卸载时只断开 `navigate` 回调，不销毁内核与扩展点状态，StrictMode 安全 |
| `switchAccount()` | 账号切换：`syncEnabledShells` 重载偏好、`rebindHost` 重绑监听与跨窗镜像、刷新扩展点贡献 |
| `dispose()` | 登出回收：`allSettled` 逐插件回收、清空扩展点、`disposeHost` 释放桥与跨窗镜像；幂等 |
| `reset()` | 同页重新登录：清空扩展点会话、复位 `disposed` 与 `startPromise`，复用同一内核 |

**读图要点**：`Failed` 只在「启动抛错且调用方尚未重试」时存在；`Suspended` 只由 `Provider` 卸载触发，不经过 `dispose`。`dispose` 之后必须 `reset` 才能再 `start`，防止门闩与扩展点状态错乱。

---

## 9. 具体实现（主链路代码）

### 9.1 模块一览

| 模块 | 职责 | 新增/改动 | 预估路径 |
|------|------|-----------|----------|
| 导出白名单入口 | 只导出公共 API，约 35 个符号 | 改动 | `packages/federation-kit/src/index.ts` |
| 选项契约 | 分组选项类型与子类型 | 改动 | `packages/federation-kit/src/core/options.ts` |
| 唯一创建入口与句柄 | 校验、presets 合并、句柄门面 | 改动 | `packages/federation-kit/src/core/createFederationApp.ts` |
| 内部通知 | `reportPluginActivated` / `reportPluginError` 内部化 | 新增 | `packages/federation-kit/src/core/internal.ts` |
| 极简门面 | `defineHostApp` | 删除 | `packages/federation-kit/src/preset/hostApp.ts` |
| 通道门面 | `channels` / `topics` | 重写 | `packages/federation-kit/src/host/channels.ts` |
| 实例状态 | 偏好、缓存键、跨窗标记迁入实例 | 改动 | `packages/federation-kit/src/enabled/enabledOverrides.ts`、`src/enabled/hostSurface.ts`、`src/runtime/createPluginRuntime.ts` |
| React 绑定 | Provider、PluginView、PointSlot、usePlugins | 改动 | `packages/federation-kit/src/react/*` |
| 准入契约 | `admission-v2` + `pointId` | 改动 | `packages/federation-kit/src/runtime/admission.ts`、`src/types/index.ts`、`src/core/extensionPoint.ts`、`apps/backend/src/services/upload/admission-contract.ts`、`scripts/sign-plugin-registry.mjs` |
| 构建与守卫 | 单入口构建、导出守卫脚本 | 改动 + 新增 | `packages/federation-kit/tsup.config.ts`、`packages/federation-kit/package.json`、`scripts/check-public-api.mjs` |
| 宿主适配 | 选项重排、通道门面接入、组件改名 | 改动 | `apps/frontend/src/federation/**` |
| 脚手架 | `init.ts` 与模板生成新 API | 改动 | `packages/federation-cli/src/commands/init.ts`、`packages/federation-cli/templates/**` |
| 文档 | 37 篇收敛为 4 篇 | 改动 + 归档 | `packages/federation-kit/docs/**`、`packages/federation-kit/README.md` |

### 9.2 主链路实现

#### 9.2.1 分组选项契约（步骤 1）

```typescript
// 对应 §4.4 步骤 1。宿主接入的唯一选项形状：平铺字段按语义归组，旧字段名不再保留
export type FederationAppOptions<TRoute extends { path?: string } = { path?: string }> = {
	// 宿主 API 版本：清单 hostApiRange 必须覆盖它，否则验签后拒载
	hostApiVersion: string;
	// 准入契约验签公钥：始终强制验签，不提供跳过开关
	signaturePublicKey: string;
	// 清单来源与缓存：原来顶层的 registryUrl 合并进来，只保留这一处
	registry: RegistryOptions;
	// 官方 preset 组合器：入口固定先垫 presetReact，宿主传入的按顺序覆盖
	presets?: readonly PresetComposer[];
	// 插件可见能力：只收对象，需要基于默认能力增强时改用 preset 组合器
	capabilities?: Partial<HostCapabilities>;
	// 路由一组：插件整页、布局、独立窗、合并算法与注入器全部集中在这里
	routes?: FederationRoutesOptions<TRoute>;
	// 插件渲染自定义：状态视图、错误边界与终极接管口
	rendering?: PluginRenderingOptions;
	// 扩展点一组：闭集定义、命令绑定与堆叠规则
	extensionPoints?: FederationExtensionOptions;
	// 通道一组：宿主种子、受限名单与跨窗传输
	channels?: FederationChannelsOptions;
	// 样式隔离：关闭写 enabled:false，不再接受 false 简写
	styleIsolation?: StyleIsolationOptions;
	// iframe 桥一组：频道名与扩展 RPC
	iframe?: FederationIframeOptions;
	// kit 自身文案的翻译函数，走宿主 i18n
	i18n?: { translate?: PluginHostConfig['translate'] };
	// HTTP 写入监听：宿主写入成功后据此通知插件主题
	httpWrites?: HostRuntimeOptions<TRoute>['writeNotify'];
	// 账号级上架偏好：叠在清单 enabled 之上
	enabledStore?: EnabledStore;
	// localStorage 键前缀，避免和主站其它键撞名
	storagePrefix?: string;
	// 生产环境标记：只影响远程包 http 准入，不影响验签
	prod?: boolean;
	// 生命周期与单插件事件：onDisposePlugin 只在这里，不再有顶层同名字段
	lifecycle?: FederationLifecycle<TRoute>;
};

// 对应 §4.4 步骤 1。通道组的三个字段各自只做一件事，不再散落在选项顶层
export type FederationChannelsOptions = {
	// 宿主私有数据生产者：键是公开短名，只投给签名声明过该短名的插件
	seeds?: Readonly<Record<string, () => unknown>>;
	// 受限通道名单：建桥冻结前登记，命中者一律拒绝读写
	restricted?: readonly string[];
	// 跨窗传输：频道名与桌面端投递适配器
	transport?: HostTransport;
};
```

#### 9.2.2 唯一入口与句柄门面（步骤 2、3）

```typescript
// 对应 §4.4 步骤 2。唯一创建入口：原 defineHostApp 的校验与默认值直接收进来
export function createFederationApp<TRoute extends { path?: string } = { path?: string }>(
	// 宿主按分组形状传入的唯一配置
	options: FederationAppOptions<TRoute>,
	// 返回句柄：React 层与宿主 store 都只认这个类型
): FederationApp<TRoute> {
	// 公钥缺失时直接抛错，避免启动后才表现为「全部插件拒载」
	const publicKey = options.signaturePublicKey?.trim();
	// 空公钥给可执行提示，指明去 federation-cli init 生成
	if (!publicKey) throw new Error('[federation] 缺少 signaturePublicKey');
	// 清单地址与自定义拉取器至少有一个，否则宿主发现不了任何插件
	if (!options.registry.url?.trim() && !options.registry.fetchRegistry) {
		// 无清单来源立即失败，避免启动后得到空插件表
		throw new Error('[federation] registry 需要 url 或 fetchRegistry');
	}
	// 版本缺省 1.0.0，与清单 hostApiRange 的常见写法对齐
	const hostApiVersion = options.hostApiVersion.trim() || '1.0.0';
	// 默认先垫 presetReact，再叠加宿主 presets，后者覆盖前者
	const presets = [presetReact(), ...(options.presets ?? [])];
	// 合并 preset 与宿主选项；只处理新字段，不再有兼容折叠分支
	const merged = mergePresetOptions({ ...options, hostApiVersion }, presets);
	// 扩展点注册表归属本 app，不写 globalThis
	const extensions = createExtensionRegistry(
		// 点定义闭集由宿主在 extensionPoints 里声明
		merged.extensionPoints?.definitions ?? [],
	);
	// 装配内核参数：分组选项在这里一次性展开成内核平铺入参
	const kernel = assembleKernelOptions(merged, { extensions });
	// 复用内核门面；恒为 isolated，不再有 default 单例模式
	const mf = createFederation<TRoute>(kernel);
	// 幂等启动：与现有实现一致，失败清空缓存允许重试
	let startPromise: Promise<void> | null = null;
	// 登出标记：dispose 后拒绝再 start
	let disposed = false;
	// 启动编排：beforeStart 必须在插件激活之前跑完
	const start = (): Promise<void> => {
		// 已回收实例拒绝重启，防止门闩与扩展点状态错乱
		if (disposed) return Promise.reject(new Error('[federation] app 已 dispose'));
		// 首次启动才建 Promise，StrictMode 双挂载复用同一个
		if (!startPromise) {
			// 异步编排：先钩子后内核
			startPromise = (async () => {
				// 依次执行启动前钩子，命令绑定等必须早于插件激活
				for (const hook of merged.lifecycle?.beforeStart ?? []) await hook();
				// 启动内核：偏好 → 清单 → 验签 → 建桥 → 路由壳
				await mf.start();
			})();
			// 失败路径：清空缓存，让上层可以重试而不是永久拿到失败 Promise
			startPromise = startPromise.catch((error) => {
				// 释放启动缓存
				startPromise = null;
				// 原样抛出，交给 Provider 的 onError
				throw error;
			});
		}
		// 返回同一个 Promise
		return startPromise;
	};
	// 句柄只暴露语义门面，内部 mf 不再对外
	return {
		// 插件管理门面：原 app.mf.manager，只暴露 get / ensure / list / dispose
		plugins: createPluginFacade(mf.manager),
		// 路由门面：原 app.mf.routeInjector
		routes: mf.routeInjector,
		// 侧栏门面：原 app.mf.sidebarInjector
		sidebar: mf.sidebarInjector,
		// 实例上下文：业务层在 React effect 里进入本实例读写通道
		instance: mf.instance,
		// 插件内跳转统一走宿主 Router，不再整页刷新
		navigate: (to: string) => mf.navigate(to),
		// 扩展点注册表
		extensions,
		// 最终能力集：preset 与宿主覆盖后的结果
		capabilities: kernel.capabilities,
		// 幂等启动
		start,
		// 账号切换：重载偏好、重绑监听、刷新贡献
		switchAccount,
		// 组件卸载只断开 navigate，不销毁状态
		suspend,
		// 登出统一回收
		dispose,
		// 同页重新登录复位
		reset,
	};
}
```

#### 9.2.3 channels 门面（步骤 4）

```typescript
// 对应 §4.4 步骤 4。宿主通道唯一门面：只做方法改名与组合，不碰 ChannelBus 的裁决逻辑
export const channels = {
	// 读公开通道当前快照；没写过返回 undefined
	get: (name: string) => channelBus.get(name),
	// 读完整信封（含 from 与时间戳），需要判断数据来源时用
	envelope: (name: string) => channelBus.getFrom(name),
	// 宿主以 host 身份写公开快照；所有权裁决仍由 FedBus 负责
	set: (name: string, data: unknown, opts?: { to?: 'host' | string }) => fedBus.setState(name, data, 'host', opts),
	// 订阅公开通道；replay 默认 true，订阅即回放当前快照
	watch: (name: string, handler: ChannelHandler, opts: WatchOpts = {}) => channelBus.onHost(name, handler, opts.replay ?? true),
	// 退订：必须传 watch 时的同一个 handler 引用
	unwatch: (name: string, handler: ChannelHandler) => channelBus.offHost(name, handler),
	// 注册 RPC 处理器；插件通过 api.channel.request 调用
	handle: (name: string, handler: ChannelRpcHandler) => fedBus.handle(name, 'host', handler),
	// 发起 RPC 调用；to 指定插件 id 或 host
	request: (name: string, data: unknown, opts: { to: string; timeoutMs?: number }) => fedBus.request(name, data, 'host', opts),
	// 某插件的私有视图：替代原 getPlugin / setPlugin / onPlugin 三个方法
	plugin: (pluginId: string) => ({
		// 读该插件私有通道快照
		get: (name: string) => channelBus.get(scopedChannelName(pluginId, name)),
		// 以宿主身份写该插件私有通道，所有权记在插件名下
		set: (name: string, data: unknown) => fedBus.setState(scopedChannelName(pluginId, name), data, 'host', {
			// 标记所有权归属，避免与公开通道抢写
			pluginOwnership: pluginId,
		}),
		// 订阅该插件私有通道；默认回放
		watch: (name: string, handler: ChannelHandler, opts: WatchOpts = {}) => channelBus.onHost(scopedChannelName(pluginId, name), handler, opts.replay ?? true),
	}),
	// 批量订阅已声明通道：原 listenDeclaredChannels + listenPluginChannels 合成一个
	watchPlugins: (handler: ChannelHandler, options: WatchPluginsOptions = {}) => watchPluginChannels(handler, options),
	// 卸载或登出时清掉某插件的快照与 RPC，替代原 fedBus.clearPlugin
	releasePlugin: (pluginId: string) => fedBus.clearPlugin(pluginId),
	// 清空本实例全部通道快照
	clear: () => channelBus.clearAll(),
	// 读取通道轨迹，排查谁写了哪条通道
	trace: () => fedBus.trace(),
	// 记一条宿主审计，保持原 fedBus.audit 行为
	audit: (row: AuditRow) => fedBus.audit(row),
	// 当前已上架且声明了 event:channel 的公开短名并集
	declared: () => declaredHostChannels(),
};
```

#### 9.2.4 FederationAppProvider 与 PluginView（步骤 5）

```tsx
// 对应 §4.4 步骤 5。Provider 只做一件事：把句柄放进 Context 并托管启动与 Router
export function FederationAppProvider<TRoute extends { path?: string }>({
	// 宿主在组件外创建并稳定持有的实例
	app,
	// 宿主静态路由表
	baseRoutes,
	// 启动完成前的占位节点
	loading,
	// 路由合并与自定义 Router 选项
	routing,
	// 就绪回调，供宿主关闭全局 loading
	onReady,
	// 启动失败回调，供宿主展示降级页
	onError,
	// 宿主壳层节点
	children,
	// 解构结束，进入组件体：只托管启动与 Router，不持有业务数据
}: FederationAppProviderProps<TRoute>) {
	// 启动就绪标志：未就绪不建 Router，避免刷新子路由先闪 404
	const [started, setStarted] = useState(false);
	// 受控 Router：仅在路由签名变化时重建
	const [router, setRouter] = useState<unknown>(null);
	// 唯一一次幂等启动；StrictMode 双挂载复用同一个 Promise
	useEffect(() => {
		// 卸载后置位，避免异步回调回写已卸载组件
		let cancelled = false;
		// 启动失败也要置位就绪，让宿主展示降级页而不是永远 loading
		void app.start().then(
			// 成功：标记就绪并通知宿主
			() => !cancelled && (setStarted(true), onReady?.()),
			// 失败：同样置位，把错误交给宿主
			(error) => !cancelled && (setStarted(true), onError?.(error)),
		);
		// 卸载只 suspend，不 dispose，保住内核与扩展点状态
		return () => {
			// 标记已卸载，丢弃迟到的回调
			cancelled = true;
			// 断开 navigate 回调，防止持有旧 Router
			app.suspend();
		};
		// 依赖只有实例与稳定回调，避免每次渲染重复启动
	}, [app, onReady, onError]);
	// 就绪后按当前路由签名建 Router
	useEffect(() => {
		// 未就绪直接返回，避免首屏建一个空路由表
		if (!started) return;
		// 合并静态壳与动态路由，并把 navigate 注入内核
		setRouter(createFederationRouter({ app, baseRoutes, routing }));
		// 清理时断开 navigate，防止旧 Router 被持有
		return () => app.suspend();
		// 路由签名、路由表或选项变化时受控重建
	}, [app, started, baseRoutes, routing]);
	// 宿主自持 Router 时不再包 RouterProvider，由宿主自己渲染
	const routerNode = useMemo(
		// 仅当 Router 已建且非宿主自持时，才输出套件托管的 RouterProvider
		() => (router && !routing?.createRouter ? createElement(RouterProvider, { router: router as never }) : null),
		// 依赖 Router 实例与是否自持
		[router, routing?.createRouter],
	);
	// 启动中显示宿主占位，同时已提供 Context，子节点可读 app
	if (!started && loading != null) {
		// 只包实例 Context，不渲染 RouterProvider
		return createElement(FederationAppContext.Provider, { value: app as FederationApp }, loading);
	}
	// 子树：路由 Context 包住 children 与套件托管的 RouterProvider
	const tree = createElement(
		// 路由 Context：useFederationRouter 从这里读 Router
		FederationRouterContext.Provider,
		// 当前 Router 实例
		{ value: router },
		// 宿主壳层节点
		children,
		// 套件托管的 RouterProvider；宿主自持时为 null
		routerNode,
	);
	// 外层提供实例 Context：PluginView / usePlugins / PointSlot 都从这里取 app
	return createElement(
		// 实例 Context，泛型句柄收窄为默认路由类型，避免 Context 泛型协变报错
		FederationAppContext.Provider,
		// 当前实例句柄
		{ value: app as FederationApp },
		// 路由子树
		tree,
	);
}

// 对应 §4.4 步骤 5。唯一公共挂载组件：原 PluginHostView + FederationPlugin 合并，只从 Context 取实例
export function PluginView({
	// 插件 id，与清单一致
	pluginId,
	// 整页或工具条形态，决定状态视图取哪套
	variant = 'default',
	// 宿主自定义状态视图；缺省用 preset 提供的默认视图
	views,
	// 页面壳标记：整页挂载时给插件加内边距
	pageShell,
	// 额外根 className
	className,
	// 解构结束，进入组件体：按加载态分派 loading 或插件根节点
}: PluginViewProps) {
	// 从 Context 取实例句柄；不再接受 host 注入，避免跨入口双份打包实例不一致
	const app = useFederationApp();
	// 用实例门面取插件加载态；get 只读不触发加载
	const loaded = app.plugins.get(pluginId);
	// 未加载时触发一次 ensure，并渲染 loading 视图
	if (!loaded) {
		// ensure 幂等：并发渲染只发起一次加载，失败由内部记录
		void app.plugins.ensure(pluginId);
		// 渲染宿主自定义或 preset 默认的 loading 视图
		return views.loading({ pluginId, variant });
	}
	// 已加载：委托内部渲染器完成桥接、样式隔离与错误边界
	return createElement(PluginHostView, {
		// 插件 id
		pluginId,
		// 实例门面暴露的 manager 子集，与内部渲染器签名对齐
		manager: app.plugins,
		// 当前语言，主题与语言变化由内部桥热推
		locale: app.capabilities.getLocale(),
		// 当前主题
		theme: app.capabilities.getTheme(),
		// iframe 桥参数由内部辅助从内核取，不对外导出
		iframeBridge: getIframeBridgeOptions(app),
		// 整页标记
		pageShell,
		// 形态
		variant,
		// 状态视图，沿用内部渲染器的 slots 参数名
		slots: views,
		// 额外根 className
		className,
	});
}
```

#### 9.2.5 实例状态迁移（步骤 6）

```typescript
// 对应 §4.4 步骤 6。启用偏好从 globalThis 收进实例上下文：两个宿主并存时各自读自己的 store
const ENABLED_STORE_KEY = Symbol.for('dnhyxc.federation.enabledStore');

// 取当前实例的偏好袋；未进入任何实例时落回默认上下文，单测行为不变
function enabledBag(): EnabledBag {
	// getInstanceScoped 按「当前激活实例」隔离，实例销毁即随袋回收
	return getInstanceScoped(ENABLED_STORE_KEY, () => ({
		// 默认全部未启用，等宿主注入真实实现
		getPref: () => false,
		// 未注入前视为未就绪，避免刷新把 false 闪成「已下架」
		isReady: () => false,
		// 订阅集合归本实例，通知不会串到另一个 app
		listeners: new Set<() => void>(),
	}));
}

// 由 createPluginRuntime 在构造期调用；写的是当前实例的袋，不污染其它 app
export function configureEnabledStore(store: {
	// 读某插件是否启用
	get: (id: string) => boolean;
	// 偏好是否已从服务端拉回
	isReady?: () => boolean;
}) {
	// 把宿主实现写进本实例袋
	enabledBag().getPref = store.get;
	// 未提供 isReady 时视为同步就绪
	enabledBag().isReady = store.isReady ?? (() => true);
}

// 跨窗镜像的安装标记也按实例存：原来模块级 installed/bus 会让第二个 app 直接跳过安装
const SYNC_STATE_KEY = Symbol.for('dnhyxc.federation.channelSync');

// 安装跨窗镜像；同一实例重复调用只生效一次，不同实例各装各的
export function installChannelSync(options: HostChannelSyncOptions) {
	// 取本实例的同步状态袋
	const state = getInstanceScoped(SYNC_STATE_KEY, () => ({
		// 是否已安装
		installed: false,
		// 跨窗总线实例，卸载时置空
		bus: null as PluginSyncBus<ChannelSyncMsg> | null,
	}));
	// 已安装则直接返回，保持幂等
	if (state.installed) return;
	// 先置位，避免重入时建两条总线
	state.installed = true;
	// 建跨窗总线，频道名与 windowId 由宿主传入
	state.bus = createPluginSyncBus<ChannelSyncMsg>({
		// 跨窗频道名
		channel: options.channel,
		// windowId 存储键
		windowIdKey: options.windowIdKey,
		// 排错日志标签
		logTag: options.logTag ?? 'hostChannelSync',
		// 桌面端全局投递适配器
		transport: options.transport,
	});
	// 把总线接到 ChannelBus 的同步适配器
	channelBus.attachSync({
		// 当前窗口 id，用于跨窗去重
		windowId: state.bus.getWindowId(),
		// 发送时补上来源窗口 id，接收端据此去重
		publish: (msg) => state.bus?.publish({ ...msg, windowId: state.bus.getWindowId() }),
		// 接收时按 msgId 幂等
		subscribe: (handler) => state.bus?.subscribe(handler) ?? (() => undefined),
	});
}
```

#### 9.2.6 准入 v2 与 pointId（步骤 7）

```typescript
// 对应 §4.4 步骤 7。准入契约升到 v2：业务面字段改名 pointId，前缀同步换版本
export const ADMISSION_PREFIX = 'dnhyxc-ai/plugin-admission/v2\n';

// 清单必须显式写入的新方案标识；v1 清单在这里直接判不匹配并拒载
export const ADMISSION_SCHEME = 'admission-v2';

// 只挑授权字段重建对象，键序固定，保证前后端签出逐字相同
export function pickAdmission(d: Record<string, unknown>): AdmissionFields {
	// 取 host 子对象，未声明时整个 host 不进契约
	const host = d.host as Record<string, unknown> | undefined;
	// host 子对象同样按固定键序重建
	const hostPart = host
		// 有 host 时逐字段挑出授权字段，未列出的展示字段不会入签
		? {
				// 业务面即扩展点点 id；由 surface 改名，改的是契约字段不是展示字段
				pointId: host.pointId,
				// 挂载槽位，闭集由宿主维护
				slot: host.slot,
				// 允许接收的数据主题，排序保证稳定
				topics: sorted(host.topics as string[] | undefined),
				// 通道白名单，提权敏感字段必须入签
				channels: sorted(host.channels as string[] | undefined),
				// 私有回写转发契约，排序后入签
				channelRelays: sortedRelays(host.channelRelays as Relay[] | undefined),
				// 关心的成功写入，宿主取并集识别路径
				writes: host.writes,
			}
		// 无 host 时保持 undefined，stableStringify 会跳过该字段
		: undefined;
	// 顶层字段逐项列出，undefined 会被 stableStringify 跳过，保证缺省字段前后端一致
	return {
		// 插件 id
		id: d.id as string,
		// 远程入口，改地址必须重签
		entry: d.entry as string,
		// 信任级
		trust: d.trust as string | undefined,
		// Host API 兼容范围
		hostApiRange: d.hostApiRange as string | undefined,
		// 权限数组，排序后入签
		permissions: sorted(d.permissions as string[] | undefined),
		// 路由路径
		routePath: d.routePath as string | undefined,
		// 是否注入顶层路由
		injectRoute: d.injectRoute as boolean | undefined,
		// 布局闭集名
		layout: d.layout as string | undefined,
		// 联邦容器名
		remoteName: d.remoteName as string | undefined,
		// 暴露模块路径
		expose: d.expose as string | undefined,
		// 框架类型
		framework: d.framework as string | undefined,
		// 独立窗规格
		popout: d.popout,
		// iframe 真实地址
		iframeUrl: d.iframeUrl as string | undefined,
		// 宿主能力面，含改名后的 pointId
		host: hostPart,
	};
}

// 清单描述符推导扩展点贡献时读新字段；空 pointId 不推导，避免注册空槽
export function descriptorToContribution(descriptor: {
	// 插件 id
	id: string;
	// 宿主能力面，业务面字段已改名 pointId
	host?: { pointId?: string; slot?: string };
	// 参数解构结束，返回该插件的贡献列表：一个插件对应一个点的一个槽
}): ExtensionContribution[] {
	// 未声明业务面时无需推导贡献
	if (!descriptor.host?.pointId) return [];
	// 一个插件只贡献一个点的一个槽
	return [
		{
			// 插件 id，用于权限裁决与卸载回收
			pluginId: descriptor.id,
			// 业务面即扩展点点 id
			pointId: descriptor.host.pointId,
			// 槽名缺省 drawer，与旧目录默认槽一致
			slot: descriptor.host.slot ?? 'drawer',
		},
	];
}
```

#### 9.2.7 导出白名单守卫（步骤 8）

```javascript
// 对应 §4.4 步骤 8。导出白名单守卫：主入口多导出一个内部符号就让 CI 失败
import { readFileSync } from 'node:fs';

// 允许出现在主入口的符号白名单；新增公共 API 必须先改这里再改 index.ts
const ALLOW = new Set([
	// 创建入口与句柄类型
	'createFederationApp',
	// React 根组件
	'FederationAppProvider',
	// 唯一插件挂载组件
	'PluginView',
	// 唯一扩展点槽组件
	'PointSlot',
	// 读句柄的 Hook
	'useFederationApp',
	// 读 Router 的 Hook
	'useFederationRouter',
	// 列表 Hook
	'usePlugins',
	// 启用状态 Hook
	'usePluginEnabled',
	// 通道门面
	'channels',
	// 主题推送门面
	'topics',
	// 官方预设
	'presetReact',
	// 官方预设
	'presetTauri',
	// 官方预设
	'presetShadcn',
]);

// 读主入口源码：只解析静态 export，不执行模块，避免拉起 React 依赖
const source = readFileSync(
	// 相对脚本自身定位，保证从仓库根或子目录执行都成立
	new URL('../packages/federation-kit/src/index.ts', import.meta.url),
	// 按 UTF-8 读取源码文本
	'utf8',
);

// 收集到的导出名集合
const exported = new Set();
// 匹配具名导出列表，去掉 type 修饰与 as 别名
for (const m of source.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g)) {
	// 逗号分隔逐个取名字
	for (const raw of m[1].split(',')) {
		// 去掉 type 前缀与 as 后的别名，取对外名
		const name = raw.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop();
		// 空片段跳过
		if (name) exported.add(name);
	}
}
// 匹配直接声明的导出
for (const m of source.matchAll(/export\s+(?:type\s+)?(?:function|const|class)\s+(\w+)/g)) {
	// 记录声明名
	exported.add(m[1]);
}
// 不在白名单里的导出全部算越界
const illegal = [...exported].filter((name) => !ALLOW.has(name));
// 有越界就打印清单并退出非零，卡住 CI
if (illegal.length > 0) {
	// 明确列出越界符号，方便定位是谁顺手导出了内部实现
	console.error('[public-api] 未在白名单内的导出:', illegal.join(', '));
	// 退出码 1 让 pnpm check:public-api 失败
	process.exit(1);
}
```

### 9.3 数据模型

| 字段 / 实体 | 来源 | 存储 | 说明 |
|-------------|------|------|------|
| `FederationAppOptions`（17 个顶层字段） | 宿主 `runtime/index.ts` | 内存 | 原 25 个平铺字段归组：`skin` + `routing` + `hostPage` → `routes`；`transport` + `channelSeeds` + `restrictedChannels` → `channels`；`iframeChannel` + `iframeRpcHandlers` → `iframe`；`translate` → `i18n`；`writeNotify` → `httpWrites`；`preset` → `presets`；删 `registryUrl` / 顶层 `onDisposePlugin` / `instanceScope` |
| `FederationApp` 句柄 | `createFederationApp` | 内存 | `plugins` / `routes` / `sidebar` / `instance` / `navigate` / `extensions` / `capabilities` / `start` / `switchAccount` / `suspend` / `dispose` / `reset`；`reportPlugin*` 不再出现在公共类型 |
| `PluginDescriptor.host` | 清单 `plugins-registry.json` | localStorage 缓存 + 远程清单 | `surface` → `pointId`；`slot` / `channels` / `channelRelays` / `topics` / `writes` 不变；参与 `admission-v2` 签名 |
| `ChannelEnvelope` | `channelBus` | 内存 | `channel` / `data` / `from` / `pluginId` / `to`；`channels.watch` / `watchPlugins` 的回调入参 |
| `EnabledBag` | `enabledOverrides` | 实例上下文袋 | `getPref` / `isReady` / `listeners`，原 `globalThis[ENABLED_KEY]` |
| 清单缓存键与 memo | `hostSurface` | 实例上下文袋 | 原 `globalThis[SURFACE_KEY]` + 模块级 `memoKey/memoRaw/memoList` |
| 跨窗同步状态 | `host/channels.ts` | 实例上下文袋 | `{ installed, bus }`，原模块级 `installed/bus` |
| 准入签名 | `admission.ts` / 后端契约 / 签名脚本 | 清单字段 `signature` + `signatureScheme` | `admission-v2`；`ADMISSION_PREFIX = 'dnhyxc-ai/plugin-admission/v2\n'` |

---

## 10. 分阶段实现步骤

| 阶段 | 目标 | 交付物 | 依赖 |
|------|------|--------|------|
| M1 | 内核换壳：入口、选项、句柄、导出白名单 | `options.ts` 分组类型、`createFederationApp` 唯一入口、`index.ts` 白名单、`tsup` 单入口、`check-public-api.mjs` | — |
| M2 | 通道门面与实例状态 | `channels` / `topics` 门面、实例作用域偏好与跨窗标记、删除 `instanceScope` | M1 |
| M3 | React 层与下游迁移 | `FederationAppProvider` / `PluginView` / `PointSlot` / `usePlugins`；前端 23 文件、CLI 模板约 25 文件、kit 9 测试 | M1、M2 |
| M4 | 描述符与准入 v2 | `host.pointId`、`admission-v2`、后端契约与签名脚本、重签清单 | M3 |
| M5 | 文档收敛与 CI 守卫 | 4 篇文档 + 归档、docs 示例编译、`check:public-api` 入 CI | M1–M4 |

**M1 内核换壳**

- [ ] `core/options.ts` 改成 17 个顶层字段的分组类型，补 `FederationRoutesOptions` / `FederationChannelsOptions` / `FederationIframeOptions`
- [ ] `core/createFederationApp.ts` 吸收 `defineHostApp` 的校验与 `presetReact` 默认值，句柄改成 `plugins` / `routes` / `sidebar` / `instance` / `navigate` 门面
- [ ] 删除 `preset/hostApp.ts` 与 `createFederationFromUrl` 导出；`createFederation` 降为内部函数
- [ ] `src/index.ts` 重写为白名单导出；`tsup.config.ts` 只留 `index`；`package.json` 的 `exports` 只留 `.`
- [ ] 新增 `scripts/check-public-api.mjs` 并接入根 `package.json` 的 `check:public-api`

**M2 通道门面与实例状态**

- [ ] `host/channels.ts` 重写为 `channels` 对象（14 个方法），`topics.publish` 承接 `publishHostTopic`；删 `publish` / `forward` / `onPlugin` / `getPlugin` / `setPlugin` / `listenDeclaredChannels`
- [ ] `enabledOverrides` / `hostSurface` 改 `getInstanceScoped`；`installChannelSync` 的 `installed/bus` 进实例袋
- [ ] `createPluginRuntime` 的 `configure*` 写入改为写本实例配置；删 `instanceScope` 与 `asDefault` / `getDefaultFederation` / `setDefaultFederation`
- [ ] 新增多实例测试：同进程两个 `createFederationApp`，偏好读写、桥表、跨窗标记互不覆盖

**M3 React 层与下游迁移**

- [ ] `react/FederationApp.tsx` 组件改名 `FederationAppProvider`；`FederationPlugin.tsx` 删除，合并为 `PluginView`；`ExtensionSlot` → `PointSlot` 并去掉 `skin` 分支
- [ ] `useAreaPlugins` + `useHostSurfacePlugins` → `usePlugins`；`listAreaPlugins` + `listHostSurfacePlugins` → `listPlugins`
- [ ] `apps/frontend/src/federation/**` 23 个文件按对照表改名（`runtime/index.ts` 选项分组、`index.ts` 的 `channels` 包装、`host/PluginHostPage.tsx` 用 `PluginView`、`extensions/command.ts` 的 `fedBus.audit` → `channels.audit`、`extensions/session.ts` 的 `mf.instance` → `app.instance`）
- [ ] `packages/federation-cli/src/commands/init.ts` 与 `templates/**` 同步；`cli.test.ts`、`bare-project.test.ts` 通过
- [ ] kit 9 个测试文件按新名字改写，补 `PluginView` / `channels.watch` 回放语义用例

**M4 描述符与准入 v2**

- [ ] `types/index.ts` 的 `PluginDescriptor.host.surface` → `pointId`；`core/extensionPoint.ts` 的 `descriptorToContribution` 改读 `pointId`
- [ ] `runtime/admission.ts` 升 `admission-v2`；`apps/backend/src/services/upload/admission-contract.ts`、`scripts/sign-plugin-registry.mjs`、`scripts/check-admission-consistency.mjs` 同批改
- [ ] `test/admission.test.ts` 向量更新，新增「`admission-v1` 清单一律拒载」用例
- [ ] 重签并上传 `plugins-registry.json`；确认旧签名清单被明确拒载

**M5 文档收敛与 CI 守卫**

- [ ] `docs/host-guide` + `docs/plugin-guide` + `docs/implements-guide` 37 篇收敛为 4 篇：快速开始 / 概念与术语 / API 参考 / 迁移对照；其余移入 `docs/archive/`
- [ ] `packages/federation-kit/README.md`、`packages/federation-cli/README.md`、`apps/frontend/src/federation/wiki/**` 示例统一为 `createFederationApp`
- [ ] 文档代码块纳入类型检查（`docs-check` 脚本）；`pnpm test:federation` 前置 `check:public-api`

---

## 11. 风险、边界与待确认

| 项 | 等级 | 说明 | 缓解 |
|----|------|------|------|
| `admission-v2` 硬切换 | 高 | 新宿主拒载 v1 清单、旧宿主拒载 v2 清单，没有共存期 | 宿主与重签清单同批发布，选低峰窗口；发版前留回滚 tag；先在测试环境验证「旧清单被明确拒载」而不是静默通过 |
| big-bang 改名全仓类型报错 | 高 | M1 完成后前端与模板全部编译失败，直到 M3 才恢复 | 按 M1→M2→M3 顺序推进，用 `tsc` 报错清单逐项处理；期间冻结其他 federation 相关合入，避免冲突 |
| 删 `instanceScope: 'default'` 与单例 | 中 | 依赖默认上下文的单测与 `useFederation()` 调用点会失败 | M2 保留 `getDefaultInstanceContext` 作为兜底；测试改为显式建实例；`useFederation` 的 3 处引用已确认都在 kit 内部 |
| 实例状态迁移遗漏 | 中 | 仍有模块级 `let` 未迁（`style-isolation` 的 `themePropPattern` / `hostViteRootMarker`） | M2 结束时用 `grep -n "^let \|globalThis\[" src` 清点剩余全局状态，逐条确认是否需迁 |
| 导出白名单过严挡住合理新增 | 低 | 新公共 API 忘记登记会被 CI 拒绝 | 报错信息直接给出白名单文件位置；白名单分组注释说明每组用途 |
| 文档 37 篇归档后链接失效 | 低 | 外部引用旧文档路径 | 归档文件保留原文并在顶部加归档横幅，不删除；README 索引标注替代文档 |

**待确认**：

- [ ] 线上 `plugins-registry.json` 的重签与上传由谁执行、是否有自动化脚本入口（验证方式：查看 `scripts/sign-plugin-registry.mjs` 与发布流水线；若需手动，在 M4 写清操作步骤）
- [ ] `packages/federation-kit` 发布版本号策略：破坏性变更是否直接 `0.2.0`（验证方式：看 `CHANGELOG.md` 与 tag 约定 `@dnhyxc-ai/federation-kit@0.1.6`）
- [ ] `channels` 门面中 `topics.publish` 与 `eventBus` 主题发布的具体方法签名（验证方式：读 `src/host/topics.ts` 的 `publishHostTopic` 实现）

---

## 12. 验收清单

| # | 用例 | 步骤 | 期望 |
|---|------|------|------|
| AC1 | 唯一入口创建 | 宿主只 `import { createFederationApp } from '@dnhyxc-ai/federation-kit'` 并调用 | 句柄含 `plugins` / `routes` / `navigate` / `extensions` / `start`；不再出现 `mf` 字段 |
| AC2 | 缺失必填项 | 不传 `signaturePublicKey` 或 `registry` 只有空对象 | 创建期同步抛错，错误信息指明缺哪个字段 |
| AC3 | 通道回放语义 | 宿主先 `channels.set('demo.ping', data)`，再 `channels.watch('demo.ping', handler)` | 订阅时立即回放一次快照；`replay: false` 时不回放 |
| AC4 | 插件私有视图 | 宿主 `channels.plugin('demo').set('pong', x)`，再用 `channels.plugin('demo').watch('pong', h)` 订阅 | 写入落在 `demo.pong` 私有通道，所有权记在插件名下，订阅收到信封 |
| AC5 | 挂载组件合并 | 页面渲染 `<PluginView pluginId views={...} />`，分别模拟加载中 / 成功 / 失败 | 分别渲染 `views.loading` / 插件根节点 / `views.error`（带 retry） |
| AC6 | 列表合并 | 调用 `usePlugins({ area: 'english' })` 与 `usePlugins({ pointId: 'ebook.read' })` | 返回与旧 `useAreaPlugins` / `useHostSurfacePlugins` 相同的集合与排序 |
| AC7 | 多实例隔离 | 同进程创建两个 `createFederationApp`，分别注入不同 `enabledStore`，各自 `channels.set` 同名通道 | 两个实例的偏好读写、通道快照、桥表安装互不影响 |
| AC8 | 准入 v2 | 用 `admission-v1` 清单启动宿主；再用重签后的 `admission-v2` 清单启动 | v1 清单条目被拒载并触发 `onPluginError`；v2 清单正常加载 |
| AC9 | 导出白名单 | 在 `src/index.ts` 临时多导出一个内部符号，执行 `pnpm check:public-api` | 脚本以非零退出并列出越界符号 |
| AC10 | 全仓旧符号清零 | `grep -rn "hostChannel\|createFederation(\|defineHostApp\|useFederation(\|listenDeclaredChannels\|PluginHostView\|channelSeeds\|channelBus\|fedBus\|eventBus" apps packages --include=*.ts --include=*.tsx` | 除归档文档与 `docs/archive/` 外零命中 |
| AC11 | 回归 | 执行 `pnpm test:federation` 与前端 `build` | 全部通过：`check:admission`、kit 9 个测试文件、cli 测试、前端类型检查 |
| AC12 | CLI 生成工程可用 | `federation-cli init` 生成宿主工程并构建 | 生成代码只用新 API，构建通过 |

---

## 13. 预估改动面（实现阶段参考）

| 类型 | 路径（预估） |
|------|--------------|
| 前端（宿主适配） | `apps/frontend/src/federation/runtime/index.ts`、`src/federation/index.ts`、`src/federation/host/PluginHostPage.tsx`、`src/federation/host/ExtensionPointSlot.tsx`、`src/federation/host/useExtensionPointPage.tsx`、`src/federation/extensions/{session,command,index}.ts`、`src/federation/capabilities/*.ts`、`src/federation/enabled/prefs.ts`、`src/federation/registry/*.ts`、`src/federation/sync/hostSyncBus.ts`、`src/router/index.tsx`、`src/views/plugins/*.tsx` 等 23 个源文件 |
| 前端（业务页） | `apps/frontend/src/views/englishLearning/sidebar/components/PluginAreaCard.tsx`、`library/components/LibraryListPanel.tsx`、`dailyReading/Detail.tsx`、`dailyReading/components/ArticleHeader.tsx`、`src/layout/index.tsx`（`useAreaPlugins` / `routeInjector` / `sidebarInjector` 改名） |
| 内核包 | `packages/federation-kit/src/{index.ts, createFederation.ts, core/options.ts, core/createFederationApp.ts, core/extensionPoint.ts, core/internal.ts, host/channels.ts, host/channelBridges.ts, host/topics.ts, host/runtime.ts, enabled/enabledOverrides.ts, enabled/hostSurface.ts, enabled/areaMenu.ts, runtime/createPluginRuntime.ts, runtime/admission.ts, types/index.ts, react/*, preset/index.ts, preset/hostApp.ts(删), tsup.config.ts, package.json}` |
| 内核测试 | `packages/federation-kit/test/{declarative, hostApp, hostRuntime, channels, channelBridges, admission, PluginVerifier, iframeBridge, pointsSession}.test.ts` + 新增多实例隔离测试 |
| CLI | `packages/federation-cli/src/commands/init.ts`、`src/admission.ts`、`templates/host-app/**`、`templates/demo-*/**`、`test/{cli, bare-project}.test.ts` |
| 后端 | `apps/backend/src/services/upload/admission-contract.ts`（与 kit `admission.ts` 镜像） |
| 脚本 | `scripts/sign-plugin-registry.mjs`、`scripts/check-admission-consistency.mjs`、新增 `scripts/check-public-api.mjs`、根 `package.json` 的 `check:public-api` / `test:federation` |
| 文档（实现后） | `packages/federation-kit/README.md`、`packages/federation-kit/docs/{快速开始,概念与术语,API参考,迁移对照}.md`、`docs/archive/**`、`packages/federation-cli/README.md`、`apps/frontend/src/federation/wiki/**` |
| 文档（归档） | 实现完成后按 `implementation-doc-from-diff` 归档到 `<WIKI_ROOT>/plugins/`，并更新本目录索引 |

---

（本文档为规划态实现思路；落地后以源码与 remote-docs wiki 专题为准）
