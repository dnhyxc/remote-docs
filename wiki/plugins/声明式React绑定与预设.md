# 声明式React绑定与预设 — 实现归档

> **状态**：已落地（工作区 `federation-v2`） | **日期**：2026-12-29 初版归档；2027-01-01 对齐现行形态
> **需求摘要**：2026-12-29 曾补齐 `@dnhyxc-ai/federation-kit/react` 与 `/preset` 两个官方子路径，用 `<FederationApp>` / `<ExtensionSlot>` / `<PluginRenderer>` 承接受控 Router、StrictMode 安全生命周期、统一渲染自定义与默认 Web / Tauri / shadcn 预设；2026-12-31 起 kit 收敛为单一根入口 `.`，React 绑定改为 `<FederationAppProvider>` / `<PointSlot>` / `<PluginView>` / `<PluginRenderer>`，`<FederationApp>` / `<ExtensionSlot>` / `defineHostApp` 已删除。
> **姊妹稿**：规划与候选比对见 [微前端声明式接入重构](../ideas/plugins/微前端声明式接入重构.md)（§14.5–§14.6、§15.4–§15.6）、[微前端跨项目接入](../ideas/plugins/微前端跨项目接入.md)；同轮专题 [声明式内核与自定义体系](./声明式内核与自定义体系.md)、[宿主声明式收口](./宿主声明式收口.md)、[联邦CLI与最小宿主](./联邦CLI与最小宿主.md)；中英开发手册 [plugin-app-dev/05-React可信子应用](../plugin-app-dev/05-React可信子应用.md) 与 [en-US/05-React可信子应用](../plugin-app-dev/en-US/05-React可信子应用.md)。
> **源码事实来源**：`packages/federation-kit/src/react/**`、`packages/federation-kit/src/preset/**`、`packages/federation-kit/src/index.ts`。
>
> **现行口径（2027-01-01）**
> - **kit 单入口**：`packages/federation-kit/package.json` 的 `exports` 只保留 `.`；`packages/federation-kit/src/index.ts` 统一白名单导出 core / react / preset / registry / host 能力。`src/core/index.ts`、`src/react/index.ts`、`src/preset/index.ts` 仅作 `export * from '../index'` 兼容别名，`tsup.config.ts` 只构建 `index` 单入口。
> - **React 绑定**：`<FederationAppProvider app baseRoutes loading? routing? layouts? customizations? onReady? onError? children>`（`react/FederationApp.tsx`）、`<PointSlot pointId slot context? renderContribution? slots? className? render?>`（`react/PointSlot.tsx`）、`<PluginView pluginId variant? views? pageShell? ...>`（`react/PluginView.tsx`）与 `<PluginRenderer>`；Hook 为 `usePlugins` / `useFederationApp` / `useFederationRouter` / `useFederationCustomizations`。旧的 `<FederationApp>` / `<ExtensionSlot>` / `defineHostApp` 已删除。
> - **预设**：`presetReact()` / `presetTauri({ channel, windowIdKey, tauriEvent?, adapter?, logTag? })` / `presetShadcn()` 仍从 kit 根入口导出；另导出 `createPresetCapabilities` / `createDownloadBlobCapability` / `createPickLocalFilesCapability` / `createShadcnToastCapability` / `defaultPluginSlots` / `shadcnPluginSlots` / `DefaultPluginErrorBoundary` / `pluginIconUrl` 系列。
> - **同轮新文档**：[扩展点机制下沉](./扩展点机制下沉.md)、[插件清单机制下沉](./插件清单机制下沉.md)、[CLI模板与通信演示](./CLI模板与通信演示.md)。
>
> **历史基线说明**：下文 §1–§6 记录 2026-12-29 多入口与 `<FederationApp>` / `<ExtensionSlot>` / `defineHostApp` 形态，保留作迁移对照；现行实现以顶部「现行口径（2027-01-01）」块与 §7「2026-12-31 现行形态更新」为准。

## 0. 读本文你将得到什么

- `<FederationAppProvider>`（原 `<FederationApp>` 已删除）如何做到「启动完成前不建 Router、启动后仅按路由签名受控重建、卸载只 suspend」。
- `<PointSlot>`（原 `<ExtensionSlot>` 已删除）如何订阅实例注册表、发布 `contextKeys` 白名单上下文、处理 cover/yield 堆叠与自定义渲染。
- `<PluginRenderer>` / `<PluginView>` 如何解析 `Customizable` 配置，并对 `untrusted` 插件守住 iframe 沙箱红线。
- `presetReact` / `presetTauri` / `presetShadcn` 与默认状态皮肤、错误边界、图标 SVG 消毒的完整实现（`defineHostApp` 已删除）。
- 全部上述模块的实现代码与逐行中文注释；§1–§6 为 2026-12-29 历史基线，§7 为 2027-01-01 现行片段。

## 1. 改动前 / 改动后对照（2026-12-29 基线）

> 本表为 2026-12-29 首版对照；其中多入口子路径、`<FederationApp>`、`<ExtensionSlot>`、`defineHostApp` 已被 2026-12-31 起现行形态取代，差异见 §7。

| 能力 | 改动前 | 改动后（2026-12-29） | 源文件 |
|------|--------|--------|--------|
| React 根挂载 | 业务侧 `useState(pluginsReady)` + `createBrowserRouter` + `RouterProvider` 手写 | 2026-12-29：`<FederationApp app baseRoutes loading layouts onReady onError>`；**2027-01-01 现行**：`<FederationAppProvider app baseRoutes layouts loading onReady onError>` | `react/FederationApp.tsx` |
| 路由合并 | `router/buildRoutes.ts` 手写合并 | `mergeFederationRoutes` 三类分流（`bare` / `layout` / `topLevel`），支持宿主替换算法 | `react/FederationApp.tsx` |
| 扩展点渲染 | `HostPoint` + `useHostPointPage` 业务侧自绘 | 2026-12-29：`<ExtensionSlot>` 订阅实例注册表；**2027-01-01 现行**：`<PointSlot pointId slot context renderContribution>` 订阅槽快照、发布白名单上下文并处理 cover/yield | `react/PointSlot.tsx` |
| 插件渲染 | 业务页直接拼 `PluginHostView` props | `<PluginRenderer>` 统一解析 slots / ErrorBoundary / renderPlugin，保留 untrusted 沙箱；`<PluginView>` 为按 pluginId 渲染的快捷封装 | `react/PluginRenderer.tsx`、`react/PluginView.tsx` |
| 默认能力 | 宿主手写 Toast/下载/选文件编排 | `presetReact` / `presetShadcn` / `createPickLocalFilesCapability` / `createDownloadBlobCapability` | `preset/*` |
| 图标处理 | `apps/frontend/src/federation/host/pluginIconUrl.ts` | 下沉至 `preset/pluginIconUrl.ts`，`PluginIcon` 与 `api.ui.readIconSvg` 共用 | `preset/pluginIconUrl.ts` |
| 极简门面 | 无 | 2026-12-29 曾提供 `defineHostApp`；**2027-01-01 现行**：`defineHostApp` 与 `preset/hostApp.ts` 已删除，宿主直接调用 `createFederationApp` 并组合 `presetReact()` / `presetTauri()` | `core/createFederationApp.ts` |

## 2. 架构图

```mermaid
flowchart TB
  subgraph Legend["图例"]
    L1["矩形：React 组件/预设<br/>🆕：本轮新增<br/>箭头：Context 注入或渲染调用"]
  end
  subgraph ReactLayer["react 模块（kit 根入口导出；2027-01-01 现行）"]
    FA["<b>&lt;FederationAppProvider&gt;</b><br/>━━━<br/>• app.start() 幂等<br/>• routeSignature 受控重建 Router<br/>• 卸载只 suspend"]
    Ctx["<b>FederationContext / RouterContext / CustomizationContext</b><br/>━━━<br/>• 实例句柄、受控 Router、自定义配置"]
    Slot["<b>&lt;PointSlot&gt;（旧 &lt;ExtensionSlot&gt; 已删）</b><br/>━━━<br/>• 发布白名单上下文<br/>• 订阅槽快照与 stackPeers"]
    Rend["<b>&lt;PluginRenderer&gt; / &lt;PluginView&gt;</b><br/>━━━<br/>• 解析 Customizable<br/>• untrusted 仅包裹 renderDefault"]
    HostView["<b>PluginHostView（既有）</b><br/>━━━<br/>• 加载 Remote / iframe 沙箱<br/>• 状态皮肤与错误边界"]
  end
  subgraph PresetLayer["preset 模块（kit 根入口导出）"]
    PR["<b>presetReact / presetTauri / presetShadcn</b><br/>━━━<br/>• 默认能力、插件页、状态皮肤<br/>• 跨窗传输与 shadcn token"]
    DHA["<b>defineHostApp()（已删除）</b><br/>━━━<br/>• 2026-12-29 基线<br/>• 现行直接调 createFederationApp"]
    Caps["<b>createPickLocalFiles / createDownloadBlob / createPresetCapabilities</b><br/>━━━<br/>• 产品差异通过依赖注入"]
    Icon["<b>pluginIconUrl / defaultPluginSlots / DefaultPluginErrorBoundary</b><br/>━━━<br/>• SVG 消毒上色与中性状态皮肤"]
  end
  DHA -- "装配必填项" --> PR
  PR -- "注入能力与默认页" --> Caps
  PR -- "提供默认皮肤" --> Icon
  FA -- "提供三层 Context" --> Ctx
  Ctx -- "useFederationApp" --> Slot
  Ctx -- "useFederationCustomizations" --> Rend
  Slot -- "存量插件走 PluginRenderer" --> Rend
  Rend -- "所有安全/桥接仍由宿主视图完成" --> HostView
```

**图内方法说明（本图全部函数 / 方法）**

| 方法 | 做什么 |
| --- | --- |
| `FederationAppProvider()` | React 根组件（原 `<FederationApp>`）：幂等启动、按路由签名受控重建 Router、卸载只 suspend |
| `mergeFederationRoutes()` | 按 bare/layout/topLevel 三类分流合并静态壳与动态插件路由 |
| `resolveFederationRoutes()` | 优先采用宿主自定义 mergeRoutes，否则使用内置三类分流 |
| `createFederationRouter()` | 构建套件托管或宿主自持的受控 Router，并注入 navigate |
| `useFederationApp() / useFederationRouter()` | 从 Context 读取实例句柄与受控 Router，未挂载实例时立即报错 |
| `PointSlot()` | 订阅实例注册表与 stackPeers，发布白名单上下文并渲染贡献或皮肤（旧 `<ExtensionSlot>` 已删除） |
| `PluginRenderer()` / `PluginView()` | 解析 Customizable 渲染配置，对 untrusted 插件降级为 shell 包裹 |
| `useFederationCustomizations()` | 读取 `<FederationAppProvider>` 注入的全局 rendering/extensions 自定义 |
| `presetReact()` | 默认 Web 预设：能力保底、DefaultPluginPage、默认状态皮肤与错误边界 |
| `presetTauri()` | 桌面预设：注入 channel/windowIdKey/tauriEvent/adapter/logTag |
| `presetShadcn()` | shadcn/ui 预设：语义 token 状态皮肤与 sonner Toast 适配 |
| `defineHostApp()` | 已删除（2026-12-29 基线）；现行宿主直接调用 `createFederationApp` |
| `createPresetCapabilities()` | 生成默认浏览器能力集，三个必填项安全降级 |
| `createPickLocalFilesCapability()` | 生成选文件能力：Web blob URL，桌面系统对话框 + asset URL |
| `createDownloadBlobCapability()` | 生成下载能力：字节归一化 + 宿主下载委托 + 失败结果回传 |

**读图要点**：

- React 层只负责 Context 注入、受控生命周期与渲染裁决；远程加载、验签和沙箱仍由 `PluginHostView` / `PluginManager` 完成。
- `EMPTY_LAYOUTS` / `EMPTY_CUSTOMIZATIONS` 使用模块级稳定常量，避免 effect 依赖每次变化触发 `Maximum update depth`。

## 3. 主流程图

```mermaid
flowchart TD
  Start(["开始：渲染 &lt;FederationAppProvider app baseRoutes&gt;"]) --> Boot{"app.start() 成功?"}
  Boot -->|否| Err["<b>onError(error) + 置 started</b><br/>━━━<br/>• 展示降级页<br/>• 不吞掉失败原因"]
  Boot -->|是| Sig["<b>useSyncExternalStore(routeInjector)</b><br/>━━━<br/>• 计算 path/layout/bare 签名<br/>• 签名不变不重建 Router"]
  Sig --> Router["<b>createFederationRouter()</b><br/>━━━<br/>• 宿主自定义或 createBrowserRouter<br/>• app.mf.setNavigate"]
  Router --> Slot["<b>页面渲染 &lt;PointSlot&gt;</b><br/>━━━<br/>• publishContext 白名单裁剪<br/>• 订阅槽快照与 stackPeers"]
  Slot --> Conceal{"槽被 cover/yield 隐藏?"}
  Conceal -->|是| Hide["<b>保持挂载 + visibility:hidden</b><br/>━━━<br/>• 仅视觉隐藏，避免抽屉卸载"]
  Conceal -->|否| Custom{"有自定义渲染器?"}
  Custom -->|是| RenderCustom["<b>contributionRenderer(item, ctx)</b>"]
  Custom -->|否| CheckComp{"贡献声明了 Component?"}
  CheckComp -->|是| RenderComp["<b>渲染 Component(context 白名单)</b>"]
  CheckComp -->|否| Rend["<b>&lt;PluginRenderer&gt; → PluginHostView</b><br/>━━━<br/>• untrusted 强制 pageShell 沙箱"]
  Hide --> End(["结束"])
  RenderCustom --> End
  RenderComp --> End
  Rend --> End
  Err --> End
```

**图内方法说明（本图全部函数 / 方法）**

| 方法 | 做什么 |
| --- | --- |
| `app.start()` | 幂等启动声明式内核，成功触发 onReady，失败触发 onError 并允许降级展示 |
| `getRouteSignature()` | 序列化当前动态路由 path/layout/bare，作为受控重建 Router 的门闩 |
| `createFederationRouter()` | 合并静态与动态路由后创建受控 Router 并注入 navigate |
| `publishContext()` | 按点定义 contextKeys 白名单裁剪并写入本实例槽位会话 |
| `concealOf()` | 判断槽位是否被 cover 规则或 yield 规则隐藏 |

**读图要点**：

- 启动完成前展示 `loading` 占位，避免刷新插件路由先闪 404；`started` 后才创建首个 Router。
- 隐藏态槽位保持挂载，仅设置 `visibility: hidden` 与 `aria-hidden`，抽屉退场不会触发卸载。

## 4. 核心时序图

```mermaid
sequenceDiagram
  participant H as 宿主
  participant FA as FederationAppProvider
  participant Reg as ExtensionRegistry
  participant Slot as PointSlot
  participant PR as PluginRenderer
  participant HV as PluginHostView

  H->>FA: 渲染 <FederationAppProvider>
  FA->>FA: app.start() 幂等
  Note right of FA: StrictMode 双挂载复用 startPromise<br/>卸载只 suspend
  FA->>FA: routeSignature 变化 → createFederationRouter
  FA->>Slot: Context 提供 app 与 customizations
  Slot->>Reg: publishContext(pointId, context)
  Note right of Reg: 仅 contextKeys 白名单字段进入会话
  Slot->>Reg: subscribeSlot / getSlotSnapshot
  Slot->>Slot: concealOf + stackRule + sort
  Slot->>PR: 存量贡献 → PluginRenderer
  PR->>PR: resolveCustomization(slots/ErrorBoundary/renderPlugin)
  Note right of PR: untrusted 只允许注入 shell 槽<br/>不可绕过 iframe 沙箱
  PR->>HV: createElement(PluginHostView, props)
  HV-->>PR: activated / failed 状态
  PR->>FA: app.reportPluginActivated / reportPluginError
```

**图内方法说明（本图全部函数 / 方法）**

| 方法 | 做什么 |
| --- | --- |
| `publishContext()` | 按点定义白名单裁剪上下文写入实例会话，供插件读取 |
| `subscribeSlot() / getSlotSnapshot()` | useSyncExternalStore 订阅单个槽并返回稳定不可变快照 |
| `concealOf()` | 计算槽位是否被覆盖或让位 |
| `resolveCustomization()` | 按作用域裁决 slots/ErrorBoundary/renderPlugin/className |
| `reportPluginActivated() / reportPluginError()` | 插件加载状态变化时通知宿主生命周期钩子 |

**读图要点**：

- `PluginRenderer` 用 `notifiedRef` 去重激活/失败通知，避免重复渲染造成宿主钩子重入。
- `untrusted` 插件即使宿主提供 `renderPlugin`，也只降级为 `shell` 槽包裹 `PluginHostView` 产出的真实节点，确保 `data-mf-trust` 与 `sandbox` 不被绕过。

## 5. 完整实现代码（逐行中文注释）

### 5.1 react 子路径导出（2026-12-29 基线）

> 历史基线：现行 `src/react/index.ts` 仅剩 `export * from '../index'` 兼容别名，包 `exports` 已不暴露 `./react` 子路径；下方导出清单中的 `ExtensionSlot` / `FederationApp` 已删除，现行从 `@dnhyxc-ai/federation-kit` 根入口导入 `FederationAppProvider` / `PointSlot` / `PluginView`。

源码路径：`packages/federation-kit/src/react/index.ts`

```typescript
// 导出 type：供子路径或宿主按统一契约消费
export type {
// 引入/导出 VuePluginRootProps，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	VuePluginRootProps,
// 引入/导出 VueRemoteExpose，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	VueRemoteExpose,
// 引入/导出 VueRemoteMount，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	VueRemoteMount,
// 在 5.1 react 子路径导出 中执行该语句，保证当前分支/契约行为完整且可维护
} from '../bridge/createVueHostBridge';
// 导出 createVueHostBridge：供子路径或宿主按统一契约消费
export { createVueHostBridge } from '../bridge/createVueHostBridge';
// 在 5.1 react 子路径导出 中执行该语句，保证当前分支/契约行为完整且可维护
export {
// FederationCustomizationContext：承载声明式自定义配置的 Context
	FederationCustomizationContext,
// 引入/导出 FederationCustomizations，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	type FederationCustomizations,
// useFederationCustomizations：读取 <FederationApp> 注入的自定义配置
	useFederationCustomizations,
// 在 5.1 react 子路径导出 中执行该语句，保证当前分支/契约行为完整且可维护
} from './customizationContext';
// 导出 ExtensionSlot：声明式扩展点槽位：订阅注册表、发布白名单上下文并渲染贡献
export { ExtensionSlot, type ExtensionSlotProps } from './ExtensionSlot';
// 在 5.1 react 子路径导出 中执行该语句，保证当前分支/契约行为完整且可维护
export {
// createFederationRouter：创建套件托管或宿主自持的受控 Router 并注入 navigate
	createFederationRouter,
// FederationApp：React 根绑定：受控 start、Router 重建与 StrictMode 安全挂卸
	FederationApp,
// 引入/导出 FederationAppProps，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	type FederationAppProps,
// 引入/导出 FederationContext，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	FederationContext,
// FederationRouterContext：承载受控 Router 的 Context，避免直接依赖内部路由类
	FederationRouterContext,
// mergeFederationRoutes：按 bare/layout/topLevel 三类分流合并静态与动态路由
	mergeFederationRoutes,
// resolveFederationRoutes：优先使用宿主自定义合并算法，否则走三类分流
	resolveFederationRoutes,
// useFederationApp：从 Context 读取当前实例句柄，未挂载时立即报错
	useFederationApp,
// useFederationRouter：读取套件创建的受控 Router，供宿主自持事件监听
	useFederationRouter,
// 在 5.1 react 子路径导出 中执行该语句，保证当前分支/契约行为完整且可维护
} from './FederationApp';
// 在 5.1 react 子路径导出 中执行该语句，保证当前分支/契约行为完整且可维护
export {
// 引入/导出 FederationPlugin，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	FederationPlugin,
// 引入/导出 FederationPluginHost，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	type FederationPluginHost,
// 引入/导出 FederationPluginProps，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	type FederationPluginProps,
// 引入/导出 FederationProvider，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	FederationProvider,
// 引入/导出 Plugin，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	Plugin,
// 引入/导出 useFederation，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	useFederation,
// 引入/导出 useFederationSafe，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	useFederationSafe,
// 在 5.1 react 子路径导出 中执行该语句，保证当前分支/契约行为完整且可维护
} from './FederationPlugin';
// 在 5.1 react 子路径导出 中执行该语句，保证当前分支/契约行为完整且可维护
export {
// 引入/导出 PluginHostManager，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	type PluginHostManager,
// 引入/导出 PluginHostView，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	PluginHostView,
// 引入/导出 PluginHostViewProps，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	type PluginHostViewProps,
// 引入/导出 PluginHostViewSlots，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	type PluginHostViewSlots,
// 引入/导出 PluginHostViewVariant，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	type PluginHostViewVariant,
// 在 5.1 react 子路径导出 中执行该语句，保证当前分支/契约行为完整且可维护
} from './PluginHostView';
// 导出 PluginRenderer：统一插件渲染入口，解析 Customizable 配置后交给 PluginHostView
export { PluginRenderer, type PluginRendererProps } from './PluginRenderer';
// 导出 useAreaPlugins：供子路径或宿主按统一契约消费
export { useAreaPlugins } from './useAreaPlugins';
// 导出 useHostSurfacePlugins：供子路径或宿主按统一契约消费
export { useHostSurfacePlugins } from './useHostSurfacePlugins';
// 在 5.1 react 子路径导出 中执行该语句，保证当前分支/契约行为完整且可维护
export {
// 引入/导出 PluginEnabledState，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	type PluginEnabledState,
// 引入/导出 usePluginEnabled，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	usePluginEnabled,
// 引入/导出 usePluginEnabledState，保持 5.1 react 子路径导出 与内核的类型和调用口径一致
	usePluginEnabledState,
// 在 5.1 react 子路径导出 中执行该语句，保证当前分支/契约行为完整且可维护
} from './usePluginEnabled';
```

### 5.2 自定义配置 Context 🆕

源码路径：`packages/federation-kit/src/react/customizationContext.ts`

```typescript
// 对应 §15.4。由 <FederationApp> 注入的自定义配置上下文，避免每个插件页逐层透传大量 props
import { createContext, useContext } from 'react';
// 引入 type：供本模块复用既有实现，避免重复维护
import type {
// ExtensionRenderingOptions：扩展点贡献渲染、排序与槽位空态皮肤
	ExtensionRenderingOptions,
// PluginRenderingOptions：插件状态皮肤、错误边界与终极渲染覆写口
	PluginRenderingOptions,
// 在 5.2 自定义配置 Context 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from '../core/customize';

// 对应 §15.4。所有声明式自定义项的容器，缺省时全部回退 preset 默认
export type FederationCustomizations = {
	// 插件整页/状态皮肤/终极覆写口
	rendering?: PluginRenderingOptions;
	// 扩展点贡献渲染、排序与槽位空态
	extensions?: ExtensionRenderingOptions;
};

// 对应 §15.4。模块级默认空对象，保证 Context 引用稳定
const EMPTY_CUSTOMIZATIONS: FederationCustomizations = {};

// 对应 §15.4。自定义 Context，与 FederationContext 并列由 <FederationApp> 提供
export const FederationCustomizationContext =
// 在 5.2 自定义配置 Context 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	createContext<FederationCustomizations>(EMPTY_CUSTOMIZATIONS);

// 对应 §15.4。读取当前实例的自定义配置
export function useFederationCustomizations(): FederationCustomizations {
	// 从最近的 <FederationApp> 读取自定义项
	return useContext(FederationCustomizationContext);
}
```

### 5.3 受控 Router 与生命周期绑定 🆕（2026-12-29 基线）

> 历史基线：现行 `react/FederationApp.tsx` 导出的是 `<FederationAppProvider app baseRoutes loading? routing? layouts? customizations? onReady? onError?>` 与 `useFederationApp` / `useFederationRouter` / `useFederationCustomizations` / `usePlugins`，不再导出 `<FederationApp>` 组件；现行片段见 §7.1。

源码路径：`packages/federation-kit/src/react/FederationApp.tsx`

```tsx
// 对应 §14.5 / §15.6。React 绑定：受控 Router 重建、StrictMode 安全生命周期与全维度自定义注入
import {
// 引入/导出 createContext，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	createContext,
// 引入/导出 createElement，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	createElement,
// 引入/导出 ReactNode，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	type ReactNode,
// 引入/导出 useContext，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	useContext,
// 引入/导出 useEffect，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	useEffect,
// 引入/导出 useState，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	useState,
// 引入/导出 useSyncExternalStore，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	useSyncExternalStore,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from 'react';
// 引入 React Router v7 公开 API，不触碰内部 router.routes
import {
// 引入/导出 createBrowserRouter，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	createBrowserRouter,
// 引入/导出 RouteObject，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	type RouteObject,
// 引入/导出 RouterProvider，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	RouterProvider,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from 'react-router';
// 引入 FederationAppHandle：宿主句柄类型，向 React 层暴露 start/switchAccount/dispose 等幂等生命周期
import type { FederationAppHandle } from '../core/createFederationApp';
// 引入 FederationRoutingOptions：路由合并与 Router 实例自定义选项
import type { FederationRoutingOptions } from '../core/options';
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
import {
// FederationCustomizationContext：承载声明式自定义配置的 Context
	FederationCustomizationContext,
// 引入/导出 FederationCustomizations，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	type FederationCustomizations,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from './customizationContext';
// 引入 FederationContext：供本模块复用既有实现，避免重复维护
import { FederationContext as PluginFederationContext } from './FederationPlugin';

// 对应 §14.5。Context 承载实例，替代全局 defaultFederation 隐式查找
export const FederationContext = createContext<FederationAppHandle<{
// path 字段：声明本模块的稳定契约字段，便于调用方按名读写
	path?: string;
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
}> | null>(null);

// 缺省 layouts/customizations 必须引用稳定，否则 effect 依赖每次都变，触发 Maximum update depth
const EMPTY_LAYOUTS: Record<string, string> = {};
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
const EMPTY_CUSTOMIZATIONS: FederationCustomizations = {};

// 对应 §15.6。宿主自持 Router 时通过本 Context 读取套件创建的 router
export const FederationRouterContext = createContext<unknown>(null);

// 对应 §14.5。宿主 store 通过 Hook 拿到实例，登出时显式调用 app.dispose()
export function useFederationApp(): FederationAppHandle<{ path?: string }> {
	// 从最近的 <FederationApp> 读取实例
	const app = useContext(FederationContext);
	// 未挂载时立即报错，避免静默回退全局单例
	if (!app) throw new Error('[federation] 请先渲染 <FederationApp>');
	// 返回实例级句柄，宿主调用 switchAccount / dispose
	return app;
}

// 对应 §15.6。宿主自持 Router 时读取 router，由宿主传给自己的 <RouterProvider>
export function useFederationRouter<T = unknown>(): T {
	// 从最近的 <FederationApp> 读取 router，调用方按所用路由库声明泛型
	return useContext(FederationRouterContext) as T;
}

// 对应 §14.5。与 buildRoutes.ts 同构的合并策略：bare / layout / topLevel 三类分流
export function mergeFederationRoutes<TRoute extends { path?: string }>(
// base 字段：声明本模块的稳定契约字段，便于调用方按名读写
	base: RouteObject[],
// dynamic 字段：声明本模块的稳定契约字段，便于调用方按名读写
	dynamic: TRoute[],
// layouts 字段：声明本模块的稳定契约字段，便于调用方按名读写
	layouts: Record<string, string>,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): RouteObject[] {
	// 剥离内部标记，避免 React Router 收到未知字段
	const stripInternal = (route: TRoute): RouteObject => {
		// 解构去掉 layout 与 bare 两个内部字段
		const {
// layout 字段：声明本模块的稳定契约字段，便于调用方按名读写
			layout: _layout,
// bare 字段：声明本模块的稳定契约字段，便于调用方按名读写
			bare: _bare,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			...rest
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		} = route as RouteObject & {
			// 布局标记
			layout?: string;
			// 裸路由标记
			bare?: boolean;
		};
		// 返回 React Router 可消费的路由对象
		return rest;
	};
	// 裸路由直接追加到顶层数组末尾
	const bare = dynamic.filter((r) => (r as TRoute & { bare?: boolean }).bare);
	// 无 layout 且无 bare 的顶层动态路由，挂到首个带 children 的壳下
	const topLevel = dynamic.filter((r) => {
		// 取内部标记
		const d = r as TRoute & { layout?: string; bare?: boolean };
		// 既不是布局子路由也不是裸路由
		return !d.layout && !d.bare;
	});
	// 带 layout 标记的路由，挂到对应布局路由的 children 下
	const nested = dynamic.filter(
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		(r) => (r as TRoute & { layout?: string }).layout,
	);
	// 没有任何动态路由时直接返回静态壳，保持零改动
	if (bare.length === 0 && topLevel.length === 0 && nested.length === 0)
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return base;
	// 最小宿主可能只写 { path:'/', element }；没有 children 时把顶层插件路由提升到顶层，避免 /plugin 404
	if (topLevel.length > 0 && !base.some((route) => route.children)) {
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return base
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			.concat(topLevel.map(stripInternal))
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			.concat(bare.map(stripInternal));
	}
	// 按 buildRoutes.ts 的既有规则合并到首个带 children 的静态路由
	const mapped: RouteObject[] = base.map((route, index): RouteObject => {
		// 只有首个带 children 的路由承载嵌套动态路由
		if (index !== 0 || !route.children) return route;
		// 逐个子路由匹配布局闭集
		const children: RouteObject[] = route.children.map((child): RouteObject => {
			// 找出挂在当前布局路径下的动态路由
			const extra = nested.filter((item) => {
				// 取目标布局名
				const layout = (item as TRoute & { layout?: string }).layout;
				// 用 layouts 映射成布局路径并与子路由比对
				return layout && layouts[layout] === child.path;
			});
			// 无匹配则原样返回
			if (extra.length === 0) return child;
			// 把匹配到的路由剥离内部字段后追加到子路由下；child 必然来自已有 children 的分支
			return {
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				...child,
// children 字段：声明本模块的稳定契约字段，便于调用方按名读写
				children: [...(child.children ?? []), ...extra.map(stripInternal)],
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			} as RouteObject;
		});
		// 把顶层动态路由追加到壳路由的 children 末尾
		return { ...route, children: children.concat(topLevel.map(stripInternal)) };
	});
	// 裸路由追加到路由数组最外层
	return mapped.concat(bare.map(stripInternal));
}

// 对应 §15.6。RouteObject[] 合并纯函数：支持宿主替换合并算法，缺省用 §14.5 三类分流
export function resolveFederationRoutes<TRoute extends { path?: string }>(
// baseRoutes 字段：声明本模块的稳定契约字段，便于调用方按名读写
	baseRoutes: RouteObject[],
// dynamic 字段：声明本模块的稳定契约字段，便于调用方按名读写
	dynamic: TRoute[],
// layouts 字段：声明本模块的稳定契约字段，便于调用方按名读写
	layouts: Record<string, string>,
// mergeRoutes 字段：声明本模块的稳定契约字段，便于调用方按名读写
	mergeRoutes?: FederationRoutingOptions<TRoute>['mergeRoutes'],
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): RouteObject[] {
	// 有自定义算法则完全交由宿主
	if (mergeRoutes) return mergeRoutes({ base: baseRoutes, dynamic, layouts });
	// 缺省复用已验证的 bare/layout/topLevel 三类分流
	return mergeFederationRoutes(baseRoutes, dynamic, layouts);
}

// 对应 §15.6。受控 Router 构建：同时适配套件托管与宿主自持两种模式
export function createFederationRouter<
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	TRoute extends { path?: string },
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
>(input: {
// app 字段：声明本模块的稳定契约字段，便于调用方按名读写
	app: FederationAppHandle<TRoute>;
// baseRoutes 字段：声明本模块的稳定契约字段，便于调用方按名读写
	baseRoutes: RouteObject[];
// layouts 字段：声明本模块的稳定契约字段，便于调用方按名读写
	layouts: Record<string, string>;
// routing 字段：声明本模块的稳定契约字段，便于调用方按名读写
	routing?: FederationRoutingOptions<TRoute>;
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
}) {
	// 解构输入
	const { app, baseRoutes, layouts, routing } = input;
	// 合并静态壳与当前动态路由
	const routes = resolveFederationRoutes(
// 引入/导出 baseRoutes，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
		baseRoutes,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		app.mf.routeInjector.getRoutes(),
// 引入/导出 layouts，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
		layouts,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		routing?.mergeRoutes,
	);
	// 宿主自带 Router 工厂时优先使用
	if (routing?.createRouter) {
		// 交由宿主创建任意 Router（Hash / Memory / 第三方）
		const built = routing.createRouter(routes);
		// 注入 navigate，供插件 api.navigate 使用
		app.mf.setNavigate((to) => {
			// 复用宿主 Router 的跳转能力
			void built.navigate(to);
		});
		// 返回宿主创建的 router，供 useFederationRouter 读取
		return built.router;
	}
	// 缺省创建 React Router v7 数据路由实例
	const next = createBrowserRouter(routes);
	// 注入 navigate，供插件 api.navigate 使用
	app.mf.setNavigate((to) => {
		// 复用当前 Router 的历史栈跳转
		void next.navigate(to);
	});
	// 返回受控 Router 实例
	return next;
}

// 对应 §15.6。<FederationApp> 增补 props：自定义注入、可替换路由与就绪/失败通知
export type FederationAppProps<TRoute extends { path?: string }> = {
	// 由宿主在组件外创建并稳定持有的实例
	app: FederationAppHandle<TRoute>;
	// 宿主静态路由表，等价于 router/routes.ts
	baseRoutes: RouteObject[];
	// 宿主壳层节点（如 Toaster），在 Context 内但不受 Router 就绪影响
	children?: ReactNode;
	// 启动完成前的占位节点（如全局 Loading），就绪后自动替换为 children 与 RouterProvider
	loading?: ReactNode;
	// 布局闭集，等价于 LAYOUTS
	layouts?: Record<string, string>;
	// 声明式自定义配置（§15.4 的 rendering 与 extensions）
	customizations?: FederationCustomizations;
	// 通用路由选项；提供 createRouter 时由宿主自行渲染 RouterProvider
	routing?: FederationRoutingOptions<TRoute>;
	// 就绪回调，供宿主埋点或关闭全局 loading
	onReady?: () => void;
	// 启动失败回调，供宿主展示降级页（不吞掉失败）
	onError?: (error: unknown) => void;
};

// 对应 §14.5 / §15.6。宿主根挂载一次：受控 start + Router 重建，卸载只 suspend
export function FederationApp<TRoute extends { path?: string }>({
// 引入/导出 app，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	app,
// 引入/导出 baseRoutes，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	baseRoutes,
// 引入/导出 children，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	children,
// 引入/导出 loading，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	loading,
// layouts 字段：声明本模块的稳定契约字段，便于调用方按名读写
	layouts = EMPTY_LAYOUTS,
// customizations 字段：声明本模块的稳定契约字段，便于调用方按名读写
	customizations = EMPTY_CUSTOMIZATIONS,
// 引入/导出 routing，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	routing,
// 引入/导出 onReady，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	onReady,
// 引入/导出 onError，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
	onError,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
}: FederationAppProps<TRoute>): ReactNode {
	// 受控 Router：仅在 start 完成且动态路由变化时重建
	const [router, setRouter] = useState<unknown>(null);
	// 路由签名读取器：宿主自定义优先，缺省序列化 path/layout/bare
	const getRouteSignature = (): string => {
		// 取当前内核注入的全部动态路由
		const dynamic = app.mf.routeInjector.getRoutes();
		// 有自定义签名函数则交由宿主计算
		if (routing?.routeSignature) return routing.routeSignature(dynamic);
		// 缺省序列化三类路由标记，作为受控重建门闩
		return JSON.stringify(
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			dynamic.map((r) => [
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				r.path,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				(r as TRoute & { layout?: string }).layout,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				(r as TRoute & { bare?: boolean }).bare,
			]),
		);
	};
	// 用 useSyncExternalStore 订阅 routeInjector；签名不变则不重建 Router
	const routeSignature = useSyncExternalStore(
		// 订阅内核路由变化
		(fn) => app.mf.routeInjector.subscribe(fn),
		// 读取当前路由签名
		getRouteSignature,
		// SSR 快照与客户端空签名一致
		() => '[]',
	);
	// 就绪标志：start 完成后才允许创建首个 Router，消除启动期多次重建
	const [started, setStarted] = useState(false);
	// 唯一一次幂等启动；StrictMode 双挂载复用同一个 startPromise
	useEffect(() => {
		// 卸载后置位，避免异步回调回写已卸载组件
		let cancelled = false;
		// 用 startPromise 幂等启动，失败时通知宿主但不中断 finally
		void app.start().then(
			// 启动成功：置位就绪并通知
			() => {
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
				if (!cancelled) {
// 调用 setStarted()：执行对应的内核或工具能力，完成本步骤职责
					setStarted(true);
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
					onReady?.();
				}
			},
			// 启动失败：通知宿主并仍置位就绪，便于展示降级页
			(error) => {
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
				if (!cancelled) {
// 调用 setStarted()：执行对应的内核或工具能力，完成本步骤职责
					setStarted(true);
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
					onError?.(error);
				}
			},
		);
		// 返回清理函数：只 suspend，不 dispose
		return () => {
			// 标记已卸载
			cancelled = true;
			// 断开 navigate 回调，保留内核与扩展点状态
			app.suspend();
		};
		// 仅随实例与稳定回调变化重启
	}, [app, onReady, onError]);
	// 启动完成后建立 Router，后续仅在路由签名变化时受控重建
	useEffect(() => {
		// 未就绪不建 Router，避免刷新子项目路径先闪 404
		if (!started) return;
		// 统一构建：套件托管或宿主自持
		const next = createFederationRouter({ app, baseRoutes, layouts, routing });
		// 更新 Router 状态，供 Context 与 RouterProvider 使用
		setRouter(next);
		// 清理函数：切到新 Router 前先复位 navigate
		return () => {
			// 断开 navigate 回调
			app.suspend();
		};
		// 路由签名或路由选项变化时受控重建
	}, [app, started, baseRoutes, layouts, routeSignature, routing]);
	// 启动完成前显示宿主传入的 loading 占位，避免刷新子项目路径先闪 404
	if (!started && loading != null)
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return createElement(
// FederationCustomizationContext：承载声明式自定义配置的 Context
			FederationCustomizationContext.Provider,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			{ value: customizations },
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
			createElement(
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				FederationContext.Provider,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				{ value: app as FederationAppHandle<{ path?: string }> },
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
				createElement(
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
					PluginFederationContext.Provider,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
					{ value: app.mf },
// 引入/导出 loading，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
					loading,
				),
			),
		);
	// 套件托管模式下渲染 RouterProvider；宿主自持模式留给宿主自行渲染
	let routerNode: ReactNode = null;
	// 仅有 Router 且未由宿主自持时才输出 RouterProvider
	if (router && !routing?.createRouter)
// routerNode 字段：声明本模块的稳定契约字段，便于调用方按名读写
		routerNode = createElement(RouterProvider, {
// router 字段：声明本模块的稳定契约字段，便于调用方按名读写
			router: router as Parameters<typeof RouterProvider>[0]['router'],
		});
	// 提供 Router Context、实例 Context 与自定义 Context
	const routerTree = createElement(
// FederationRouterContext：承载受控 Router 的 Context，避免直接依赖内部路由类
		FederationRouterContext.Provider,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		{ value: router },
// 引入/导出 children，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
		children,
// 引入/导出 routerNode，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
		routerNode,
	);
	// 外层为自定义 Context，内层为实例 Context
	return createElement(
// FederationCustomizationContext：承载声明式自定义配置的 Context
		FederationCustomizationContext.Provider,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		{ value: customizations },
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
		createElement(
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			FederationContext.Provider,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			{ value: app as FederationAppHandle<{ path?: string }> },
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
			createElement(
				// 兼容旧 <FederationPlugin> / useFederation() 读取内核实例
				PluginFederationContext.Provider,
// 在 5.3 受控 Router 与生命周期绑定 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				{ value: app.mf },
// 引入/导出 routerTree，保持 5.3 受控 Router 与生命周期绑定 🆕 与内核的类型和调用口径一致
				routerTree,
			),
		),
	);
}
```

### 5.4 声明式扩展点槽位 🆕（2026-12-29 基线）

> 历史基线：`react/ExtensionSlot.tsx` 已删除，现行对应组件是 `react/PointSlot.tsx` 的 `<PointSlot pointId slot context? renderContribution? slots? className? render?>`；现行片段见 §7.2。

源码路径：`packages/federation-kit/src/react/ExtensionSlot.tsx`

```tsx
// 对应 §15.4-C3。声明式扩展点槽位：订阅实例注册表、发布白名单上下文、渲染自定义贡献
import {
// 引入/导出 createElement，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
	createElement,
// 引入/导出 ReactNode，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
	type ReactNode,
// 引入/导出 useEffect，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
	useEffect,
// 引入/导出 useSyncExternalStore，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
	useSyncExternalStore,
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from 'react';
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
import {
// Customizable：裸值与带作用域 Customization 的联合类型
	type Customizable,
// CustomizationContext：一次渲染或槽位决策的最小只读上下文
	type CustomizationContext,
// 引入/导出 ExtensionContributionRenderer，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
	type ExtensionContributionRenderer,
// resolveCustomization：按优先级逐级裁决覆盖值，未命中回退默认
	resolveCustomization,
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from '../core/customize';
// 引入 type：供本模块复用既有实现，避免重复维护
import type {
// ExtensionContribution：插件对扩展点的贡献形状，用于渲染与卸载回收
	ExtensionContribution,
// ExtensionSession：槽位会话形状，保留打开态、冷启动载荷与覆盖态
	ExtensionSession,
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from '../core/extensionPoint';
// 引入 useFederationCustomizations：读取 <FederationApp> 注入的自定义配置
import { useFederationCustomizations } from './customizationContext';
// 引入 useFederationApp：从 Context 读取当前实例句柄，未挂载时立即报错
import { useFederationApp } from './FederationApp';
// 引入 PluginRenderer：统一插件渲染入口，解析 Customizable 配置后交给 PluginHostView
import { PluginRenderer } from './PluginRenderer';

// 对应 §15.4-C3。模块级稳定空快照，保证 SSR 与首帧 getSnapshot 引用一致
const EMPTY_SNAPSHOT = {
	// 缺省无贡献
	contributions: [] as ExtensionContribution[],
	// 缺省空会话
	session: {
		// 未打开
		open: false,
		// 无居顶插件
		pluginId: null,
		// 无冷启动载荷
		payload: null,
		// 无上下文
		context: null,
		// 未被覆盖
		covered: false,
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	} satisfies ExtensionSession,
};

// 对应 §15.4-C3。槽位属性：点 id + 槽名 + 可选上下文与局部自定义
export type ExtensionSlotProps = {
	// 扩展点点 id，须在 extensions.definitions 闭集中
	pointId: string;
	// 槽名，须在点定义的 slots 闭集中
	slot: string;
	// 宿主发布的上下文，按点定义 contextKeys 白名单裁剪后下发插件
	context?: Record<string, unknown>;
	// 局部贡献渲染器，优先级高于全局 extensions.renderContribution
	renderContribution?: Customizable<ExtensionContributionRenderer>;
	// 局部槽位空态皮肤
	slots?: {
		// 无贡献时渲染
		empty?: (ctx: CustomizationContext) => ReactNode;
	};
	// 槽根容器 className
	className?: string;
	// 产品皮肤：有则只订阅注册表并渲染皮肤，上下文仍由页面发布
	skin?: ReactNode;
};

// 对应 §15.4-C3。渲染一个扩展点槽位
export function ExtensionSlot({
// 引入/导出 pointId，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
	pointId,
// 引入/导出 slot，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
	slot,
// 引入/导出 context，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
	context,
// renderContribution 字段：声明本模块的稳定契约字段，便于调用方按名读写
	renderContribution: localContribution,
// slots 字段：声明本模块的稳定契约字段，便于调用方按名读写
	slots: localSlots,
// 引入/导出 className，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
	className,
// 引入/导出 skin，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
	skin,
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
}: ExtensionSlotProps): ReactNode {
	// 取当前实例句柄
	const app = useFederationApp();
	// 取全局扩展点自定义配置
	const custom = useFederationCustomizations().extensions;
	// 皮肤节点每次渲染都是新引用，只用有无皮肤决定是否发布上下文
	const skinned = skin != null;
	// 发布上下文：皮肤路径由页面自己发布，避免把槽载荷误写成点上下文
	useEffect(() => {
		// 产品皮肤不在槽位上发布上下文
		if (skinned) return;
		// 按点定义的 contextKeys 白名单裁剪并写入本实例会话
		app.extensions.publishContext(pointId, context ?? null);
		// 点/上下文/是否皮肤变化时重新发布；宿主应 useMemo 稳定 context 引用
	}, [app, pointId, context, skinned]);
	// 订阅单个槽位的稳定快照；签名与 §14.4 getSlotSnapshot 完全对齐
	const snapshot = useSyncExternalStore(
		// 订阅函数：只接收当前槽的变化通知
		(fn) => app.extensions.subscribeSlot(pointId, slot, fn),
		// 读取函数：返回带缓存的稳定快照
		() => app.extensions.getSlotSnapshot(pointId, slot),
		// SSR 快照：返回模块级常量，避免每次渲染生成新引用
		() => EMPTY_SNAPSHOT,
	);
	// M2.2：订阅让位/覆盖依赖的槽，堆叠变化时本槽同步重绘
	useSyncExternalStore(
		// 监听所有 stackPeers 的槽位变化
		(fn) => {
			// 逐个订阅，返回统一退订
			const offs = app.extensions
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				.stackPeers(pointId, slot)
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				.map((peer) => app.extensions.subscribeSlot(peer.point, peer.slot, fn));
			// 卸载时全部退订
			return () => {
				// 逐个释放订阅
				for (const off of offs) off();
			};
		},
		// 快照：每个 peer 的可见性拼成字符串，无变化时不重渲染
		() =>
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			app.extensions
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				.stackPeers(pointId, slot)
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				.map((peer) => {
					// 读 peer 会话，open 且未覆盖视为可见
					const row = app.extensions.getSlotSnapshot(
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
						peer.point,
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
						peer.slot,
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
					).session;
					// 用 1/0 表示可见性
					return row.open && !row.covered ? '1' : '0';
				})
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				.join(''),
		// SSR 快照恒为空串
		() => '',
	);
	// 产品皮肤在 Hook 之后渲染，状态仍读本实例注册表
	if (skin) return skin;
	// 计算本槽是否被覆盖或让位
	const concealed = app.extensions.concealOf(pointId, slot);
	// 组装裁决上下文：带上点 id、槽名与当前居顶插件
	const ctx: CustomizationContext = {
		// 当前居顶插件 id，可用于按插件裁决皮肤
		pluginId: snapshot.session.pluginId ?? undefined,
		// 当前扩展点点 id
		pointId,
		// 当前槽名
		slot,
		// 是否被覆盖/让位
		concealed,
		// 渲染形态为扩展点
		variant: 'extension',
	};
	// 排序规则：自定义优先，其次 K2 注册表绑定的规则，缺省保持注册顺序
	const stackRule = resolveCustomization(
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		custom?.stackRules,
// 引入/导出 ctx，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
		ctx,
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		app.extensions.getStackRule(),
	);
	// 应用排序规则，缺省返回原列表
	const ordered = stackRule
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		? stackRule(snapshot.contributions, ctx)
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		: snapshot.contributions;
	// 贡献渲染器：局部优先，其次全局自定义，缺省直接渲染贡献组件
	const contributionRenderer = resolveCustomization(
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		localContribution ?? custom?.renderContribution,
// 引入/导出 ctx，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
		ctx,
// 引入/导出 undefined，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
		undefined,
	);
	// 无贡献时渲染空态，可由局部或全局 slots.empty 覆盖
	if (ordered.length === 0) {
		// 取空态渲染函数，局部优先
		const renderEmpty = localSlots?.empty ?? custom?.slots?.empty;
		// 有空态函数则渲染，否则返回 null
		return renderEmpty ? renderEmpty(ctx) : null;
	}
	// 渲染排序后的全部贡献
	return createElement(
		// 使用无额外语义的 div 承载槽内容，宿主可通过 className 定制布局
		'div',
		// 容器属性：样式类与点/槽标记，concealed 时保持挂载但不可见
		{
// 引入/导出 className，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
			className,
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'data-mf-point': pointId,
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'data-mf-slot': slot,
// 在 5.4 声明式扩展点槽位 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'data-mf-concealed': concealed ? 'true' : undefined,
			// 让位/被盖时仍保持挂载，仅视觉隐藏，避免抽屉退场卸载
			style: concealed ? { visibility: 'hidden' as const } : undefined,
			// 隐藏态对读屏也屏蔽
			'aria-hidden': concealed ? true : undefined,
		},
		// 逐项渲染贡献
		ordered.map((item) => {
			// 单项裁决上下文带上贡献所属插件与业务面
			const itemCtx: CustomizationContext = {
				// 贡献所属插件 id
				pluginId: item.pluginId,
				// 贡献所属插件的描述符（若已加载）
				descriptor: app.mf.manager.get(item.pluginId)?.meta,
				// 当前扩展点点 id
				pointId,
				// 当前槽名
				slot,
				// 是否被覆盖/让位
				concealed,
				// 渲染形态为扩展点
				variant: 'extension',
			};
			// 有自定义渲染器则交给宿主
			if (contributionRenderer) return contributionRenderer(item, itemCtx);
			// 贡献声明了组件则直接渲染，只传点定义白名单内的上下文数据
			if (item.Component) {
// 返回结果给调用方，保证上层能据此继续编排或渲染
				return createElement(item.Component, {
// context 字段：声明本模块的稳定契约字段，便于调用方按名读写
					context: snapshot.session.context ?? {},
				});
			}
			// 存量插件没有 Component：走 PluginRenderer，由 PluginHostView 加载远程模块
			return createElement(PluginRenderer, {
// 引入/导出 app，保持 5.4 声明式扩展点槽位 🆕 与内核的类型和调用口径一致
				app,
// pluginId 字段：声明本模块的稳定契约字段，便于调用方按名读写
				pluginId: item.pluginId,
// variant 字段：声明本模块的稳定契约字段，便于调用方按名读写
				variant: slot === 'toolbar' ? 'toolbar' : 'default',
			});
		}),
	);
}
```

### 5.5 统一插件渲染入口 🆕

> 现行补充：除本文件外，`react/PluginView.tsx` 提供按 `pluginId` 直接渲染的 `<PluginView pluginId variant? views? pageShell? ...>`，内部复用 `PluginRenderer`；两者均从 kit 根入口导出。

源码路径：`packages/federation-kit/src/react/PluginRenderer.tsx`

```tsx
// 对应 §15.4-C1/C2。统一插件渲染入口：把 Customizable 解析结果喂给现成 PluginHostView
import { createElement, type ReactNode, useEffect, useRef } from 'react';
// 引入 FederationAppHandle：宿主句柄类型，向 React 层暴露 start/switchAccount/dispose 等幂等生命周期
import type { FederationAppHandle } from '../core/createFederationApp';
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
import {
// CustomizationContext：一次渲染或槽位决策的最小只读上下文
	type CustomizationContext,
// PluginRenderFn：终极渲染覆写口签名，可调用 renderDefault 保留沙箱
	type PluginRenderFn,
// PluginRenderingOptions：插件状态皮肤、错误边界与终极渲染覆写口
	type PluginRenderingOptions,
// resolveCustomization：按优先级逐级裁决覆盖值，未命中回退默认
	resolveCustomization,
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from '../core/customize';
// 引入 useFederationCustomizations：读取 <FederationApp> 注入的自定义配置
import { useFederationCustomizations } from './customizationContext';
// 引入 PluginHostView：供本模块复用既有实现，避免重复维护
import { PluginHostView } from './PluginHostView';

// 对应 §15.4。单个插件的渲染属性，供路由工厂、布局页与扩展点复用
export type PluginRendererProps = {
	// 应用实例句柄，由 <FederationApp> Context 提供
	app: FederationAppHandle<{ path?: string }>;
	// 要渲染的插件 id
	pluginId: string;
	// 渲染形态，映射到 PluginHostView.variant 与 CustomizationContext.variant
	variant?: 'default' | 'toolbar';
	// 调用方附加的 className，与 rendering.className 叠加
	className?: string;
	// 调用方局部覆盖，优先级高于 <FederationApp> 全局配置
	rendering?: PluginRenderingOptions;
};

// 对应 §15.4。输出最终插件节点；不提供自定义时与现网 PluginHostView 逐行等价
export function PluginRenderer({
// 引入/导出 app，保持 5.5 统一插件渲染入口 🆕 与内核的类型和调用口径一致
	app,
// 引入/导出 pluginId，保持 5.5 统一插件渲染入口 🆕 与内核的类型和调用口径一致
	pluginId,
// variant 字段：声明本模块的稳定契约字段，便于调用方按名读写
	variant = 'default',
// 引入/导出 className，保持 5.5 统一插件渲染入口 🆕 与内核的类型和调用口径一致
	className,
// rendering 字段：声明本模块的稳定契约字段，便于调用方按名读写
	rendering: local,
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
}: PluginRendererProps): ReactNode {
	// 读取当前实例的自定义配置
	const global = useFederationCustomizations().rendering;
	// 局部覆盖与全局配置浅合并，局部字段优先；两者都缺省时保持内核默认
	const rendering = local ? { ...global, ...local } : global;
	// 从内核 manager 取当前插件元数据，供作用域裁决
	const descriptor = app.mf.manager.get(pluginId)?.meta;
	// 组装统一裁决上下文；default 形态映射为 page，供按形态裁决皮肤
	const ctx: CustomizationContext & { pluginId: string } = {
		// 当前插件 id
		pluginId,
		// 当前插件描述符
		descriptor,
		// 信任级别，用于沙箱红线判定
		trust: descriptor?.trust,
		// 宿主业务面
		surface: descriptor?.host?.surface,
		// 渲染形态
		variant: variant === 'toolbar' ? 'toolbar' : 'page',
	};
	// 合并基础 slots 与按作用域覆盖的 slots；后者非 undefined 时整体替换
	const slots = {
		// 全局 slots，缺省空对象
		...(rendering?.slots ?? {}),
		// 按作用域裁决出的 slots，缺省空对象
		...resolveCustomization(rendering?.slotsBy, ctx, {}),
	};
	// 解析错误边界组件，允许按插件或业务面替换
	const ErrorBoundary = resolveCustomization(
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		rendering?.ErrorBoundary,
// 引入/导出 ctx，保持 5.5 统一插件渲染入口 🆕 与内核的类型和调用口径一致
		ctx,
// 引入/导出 undefined，保持 5.5 统一插件渲染入口 🆕 与内核的类型和调用口径一致
		undefined,
	);
	// 解析根样式类，与调用方 className 叠加以免互相覆盖
	const classNameValue = [
// 调用 resolveCustomization()：按优先级逐级裁决覆盖值，未命中回退默认
		resolveCustomization(rendering?.className, ctx, ''),
// 引入/导出 className，保持 5.5 统一插件渲染入口 🆕 与内核的类型和调用口径一致
		className,
	]
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.filter(Boolean)
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.join(' ');
	// 解析终极渲染覆写口
	const renderPlugin = resolveCustomization(
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		rendering?.renderPlugin,
// 引入/导出 ctx，保持 5.5 统一插件渲染入口 🆕 与内核的类型和调用口径一致
		ctx,
// 引入/导出 undefined，保持 5.5 统一插件渲染入口 🆕 与内核的类型和调用口径一致
		undefined,
	);
	// 用 ref 记录已通知状态，避免重复触发宿主激活/失败钩子
	const notifiedRef = useRef<{ status?: string; error?: string }>({});
	// 插件加载状态变化时通知宿主生命周期钩子
	useEffect(() => {
		// 取当前加载状态
		const loaded = app.mf.manager.get(pluginId);
		// 无状态记录则跳过
		if (!loaded) return;
		// 已成功激活且本次未通知过
		if (
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			loaded.status === 'activated' &&
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			notifiedRef.current.status !== 'activated'
		) {
			// 标记已通知激活
			notifiedRef.current = { status: 'activated' };
			// 通知宿主并补录扩展点贡献
			app.reportPluginActivated(pluginId);
// 引入/导出 return，保持 5.5 统一插件渲染入口 🆕 与内核的类型和调用口径一致
			return;
		}
		// 加载失败且错误内容变化时通知
		if (
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			loaded.status === 'failed' &&
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			notifiedRef.current.error !== loaded.error
		) {
			// 标记已通知错误
			notifiedRef.current = { status: 'failed', error: loaded.error };
			// 通知宿主失败钩子
			app.reportPluginError(pluginId, loaded.error);
		}
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	}, [app, pluginId]);
	// 默认渲染器：所有安全与桥接逻辑仍由 PluginHostView 统一完成
	const renderDefault = (
// overrideSlots 字段：声明本模块的稳定契约字段，便于调用方按名读写
		overrideSlots?: typeof slots,
// forcePageShell 字段：声明本模块的稳定契约字段，便于调用方按名读写
		forcePageShell = false,
// 在 5.5 统一插件渲染入口 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	): ReactNode =>
		// 创建现成 PluginHostView，参数与现网宿主逐项对齐
		createElement(PluginHostView, {
			// 插件 id
			pluginId,
			// 内核 manager，提供 ensurePlugin 与状态查询
			manager: app.mf.manager,
			// 宿主当前语言，由合并能力集读取并热推
			locale: app.capabilities.getLocale(),
			// 可选主题热推，与语言对称
			theme: rendering?.theme,
			// iframe 桥接选项，直接复用内核 getIframeBridgeOptions
			iframeBridge: app.mf.getIframeBridgeOptions(),
			// 是否启用 pageShell 包裹；untrusted 包裹模式强制开启
			pageShell: forcePageShell || rendering?.pageShell,
			// 常规页或紧凑工具栏形态
			variant,
			// 叠加后的 className
			className: classNameValue || undefined,
			// 解析后的状态皮肤；untrusted 包裹模式可替换为注入 shell 的版本
			slots: overrideSlots ?? slots,
			// 解析后的错误边界
			ErrorBoundary,
		});
	// 未提供覆写口时直接走默认渲染
	if (!renderPlugin) return renderDefault();
	// untrusted 插件只允许通过 shell 包裹默认渲染，iframe 沙箱始终由 PluginHostView 创建
	if (descriptor?.trust === 'untrusted') {
		// 将覆写口降级为 shell 槽，宿主可绘制自己的外框但不能替换沙箱 iframe
		const wrapShell = renderPlugin as PluginRenderFn;
		// 注入 shell 后重新走 PluginHostView，保证 data-mf-trust 与 sandbox 不被绕过
		return renderDefault(
			{
				// 合并原有 slots 并用覆写口包裹默认节点
				...slots,
				// shell 函数接收 PluginHostView 产出的真实节点
				shell: (node) => wrapShell({ ...ctx, pluginId }, () => node),
			},
// 引入/导出 true，保持 5.5 统一插件渲染入口 🆕 与内核的类型和调用口径一致
			true,
		);
	}
	// first-party / partner 插件允许完全接管渲染
	return renderPlugin({ ...ctx, pluginId }, renderDefault);
}
```

### 5.6 preset 子路径与官方预设 🆕（2026-12-29 基线）

> 历史基线：现行 `preset` 不再作为子路径导出，`src/preset/index.ts` 仅 `export * from '../index'` 兼容别名；导出项中 `defineHostApp` 已删除，`presetReact` / `presetTauri` / `presetShadcn` 及 `createPresetCapabilities` / `createDownloadBlobCapability` / `createPickLocalFilesCapability` / `createShadcnToastCapability` / `defaultPluginSlots` / `shadcnPluginSlots` / `DefaultPluginErrorBoundary` / `pluginIconUrl` 系列统一从 kit 根入口导出。现行组合见 §7.4。

源码路径：`packages/federation-kit/src/preset/index.ts`

```typescript
// 对应 §14.1 / §15.5-C13。官方预设：默认 Web 能力与渲染页、桌面 Tauri 跨窗传输
import { createElement } from 'react';
// 引入 HostCapabilities：供本模块复用既有实现，避免重复维护
import type { HostCapabilities } from '../config/types';
// 引入 PresetComposer：preset 组合器签名，按顺序叠加能力、皮肤与渲染配置
import type { PresetComposer } from '../core/options';
// 引入 ChannelSyncMsg：供本模块复用既有实现，避免重复维护
import type { ChannelSyncMsg } from '../host-api/ChannelBus';
// 引入 PluginSyncBusTransport：供本模块复用既有实现，避免重复维护
import type { PluginSyncBusTransport } from '../host-api/pluginSyncBus';
// 引入 useFederationApp：从 Context 读取当前实例句柄，未挂载时立即报错
import { useFederationApp } from '../react/FederationApp';
// 引入 PluginRenderer：统一插件渲染入口，解析 Customizable 配置后交给 PluginHostView
import { PluginRenderer } from '../react/PluginRenderer';
// 引入 createPresetCapabilities：生成默认浏览器能力集并保证三个必填项存在
import { createPresetCapabilities } from './capabilities';
// 引入 DefaultPluginErrorBoundary：默认错误边界，切换插件时自动复位错误态
import { DefaultPluginErrorBoundary, defaultPluginSlots } from './slots';

// 对应 §15.4。默认插件整页：从 Context 取实例，经 PluginRenderer 走统一渲染自定义
function DefaultPluginPage({
// 引入/导出 pluginId，保持 5.6 preset 子路径与官方预设 🆕 与内核的类型和调用口径一致
	pluginId,
// 引入/导出 pageShell，保持 5.6 preset 子路径与官方预设 🆕 与内核的类型和调用口径一致
	pageShell,
// 在 5.6 preset 子路径与官方预设 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
}: {
// pluginId 字段：声明本模块的稳定契约字段，便于调用方按名读写
	pluginId: string;
// pageShell 字段：声明本模块的稳定契约字段，便于调用方按名读写
	pageShell?: boolean;
// 在 5.6 preset 子路径与官方预设 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
}) {
	// 从最近的 <FederationApp> 读取实例句柄
	const app = useFederationApp();
	// 复用解析 slots/ErrorBoundary/renderPlugin 的渲染器
	return createElement(PluginRenderer, {
		// 实例句柄
		app,
		// 插件 id
		pluginId,
		// 整页形态
		variant: 'default',
		// 由内核 HostPage 工厂透传的 pageShell 标记
		rendering: pageShell ? { pageShell: true } : undefined,
	});
}

// 对应 §14.6。presetReact 选项：可覆盖默认能力与默认插件页
export type PresetReactConfig = {
	// 覆盖默认能力集，例如宿主 toast、HTTP 客户端、外观快照
	capabilities?: Partial<HostCapabilities>;
};

// 对应 §14.6。默认 Web 预设：补齐三个必填能力并提供基于 PluginRenderer 的默认插件页
export function presetReact(config: PresetReactConfig = {}): PresetComposer {
	// 返回组合器，供 createFederationApp 的 preset 字段使用
	return () => ({
		// core 默认能力在前，宿主传入覆盖在后
		capabilities: createPresetCapabilities(config.capabilities),
		// 内核 HostPage  factory：无 skin.createRoute 时自动包装插件整页路由
		hostPage: DefaultPluginPage,
		// M3.2：默认状态皮肤与错误边界，宿主可通过 rendering 覆盖
		rendering: {
			// loading/error/shell/missingIframeUrl 默认槽位
			slots: defaultPluginSlots,
			// 默认渲染错误边界
			ErrorBoundary: DefaultPluginErrorBoundary,
		},
	});
}

// 对应 §14.6。presetTauri 选项：频道名、windowIdKey 与多 WebView 全局投递适配器
export type PresetTauriConfig = {
	// 跨窗频道名，须与桌面端主窗一致
	channel: string;
	// windowId 存储键
	windowIdKey: string;
	// Tauri 事件名
	tauriEvent?: string;
	// 多 WebView 全局投递适配器；缺省仅用 BroadcastChannel
	adapter?: PluginSyncBusTransport<ChannelSyncMsg>;
	// 跨窗排错日志标签
	logTag?: string;
};

// 对应 §14.6。桌面预设：只提供传输能力，能力与皮肤仍由 presetReact 与宿主决定
export function presetTauri(config: PresetTauriConfig): PresetComposer {
	// 返回组合器，供 createFederationApp 的 preset 数组追加
	return () => ({
		// 跨窗镜像参数，由 assembleKernelOptions 还原成 HostChannelSyncOptions
		transport: {
			// 频道名
			channel: config.channel,
			// windowId 存储键
			windowIdKey: config.windowIdKey,
			// Tauri 事件名
			tauriEvent: config.tauriEvent,
			// 全局投递适配器
			adapter: config.adapter,
			// 日志标签
			logTag: config.logTag,
		},
	});
}

// 导出 defaultCapabilities：core 自带最小默认能力，保证三个必填项安全降级
export { defaultCapabilities } from '../core/defaultCapabilities';
// 在 5.6 preset 子路径与官方预设 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
export {
// createDownloadBlobCapability：生成下载能力：字节归一化 + 宿主下载委托 + 结果回传
	createDownloadBlobCapability,
// createPickLocalFilesCapability：生成选文件能力：Web 用 blob URL，桌面用系统对话框
	createPickLocalFilesCapability,
// createPresetCapabilities：生成默认浏览器能力集并保证三个必填项存在
	createPresetCapabilities,
// 引入/导出 DownloadBlobDeps，保持 5.6 preset 子路径与官方预设 🆕 与内核的类型和调用口径一致
	type DownloadBlobDeps,
// 引入/导出 PickLocalFilesDeps，保持 5.6 preset 子路径与官方预设 🆕 与内核的类型和调用口径一致
	type PickLocalFilesDeps,
// 引入/导出 PresetCapabilitiesDeps，保持 5.6 preset 子路径与官方预设 🆕 与内核的类型和调用口径一致
	type PresetCapabilitiesDeps,
// 在 5.6 preset 子路径与官方预设 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from './capabilities';
// 导出 type：供子路径或宿主按统一契约消费
export { type DefineHostAppOptions, defineHostApp } from './hostApp';
// 在 5.6 preset 子路径与官方预设 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
export {
// applyPluginIconUrl：应用插件图标 URL 与主题色处理
	applyPluginIconUrl,
// detectPluginIconKind：识别图标 URL 类型以选择加载策略
	detectPluginIconKind,
// 引入/导出 HostSvgParts，保持 5.6 preset 子路径与官方预设 🆕 与内核的类型和调用口径一致
	type HostSvgParts,
// isPluginIconUrl：判断字符串是否为可加载的插件图标 URL
	isPluginIconUrl,
// isThemeablePaint：判断 SVG 填充/描边是否可按宿主主题着色
	isThemeablePaint,
// normalizeSvgForHostIcon：规范化 SVG 以便宿主安全内联与上色
	normalizeSvgForHostIcon,
// 引入/导出 PluginIconKind，保持 5.6 preset 子路径与官方预设 🆕 与内核的类型和调用口径一致
	type PluginIconKind,
// 引入/导出 PluginIconTheme，保持 5.6 preset 子路径与官方预设 🆕 与内核的类型和调用口径一致
	type PluginIconTheme,
// 在 5.6 preset 子路径与官方预设 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from './pluginIconUrl';
// 在 5.6 preset 子路径与官方预设 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
export {
// createShadcnToastCapability：把 sonner toast 签名适配成 HostCapabilities.toast
	createShadcnToastCapability,
// 引入/导出 PresetShadcnConfig，保持 5.6 preset 子路径与官方预设 🆕 与内核的类型和调用口径一致
	type PresetShadcnConfig,
// presetShadcn：shadcn/ui + Tailwind 预设：状态皮肤与 Toast 适配
	presetShadcn,
// 引入/导出 SonnerToastLike，保持 5.6 preset 子路径与官方预设 🆕 与内核的类型和调用口径一致
	type SonnerToastLike,
// shadcnPluginSlots：基于 shadcn token 的语义化状态皮肤
	shadcnPluginSlots,
// 在 5.6 preset 子路径与官方预设 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from './shadcn';
// 在 5.6 preset 子路径与官方预设 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
export {
// DefaultPluginErrorBoundary：默认错误边界，切换插件时自动复位错误态
	DefaultPluginErrorBoundary,
// defaultPluginSlots：默认插件状态皮肤：loading/error/missingIframeUrl/shell
	defaultPluginSlots,
// 在 5.6 preset 子路径与官方预设 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from './slots';
```

### 5.7 默认能力、选文件与下载编排 🆕

源码路径：`packages/federation-kit/src/preset/capabilities.ts`

```typescript
// 对应 §15.5-C4 / M3.1。preset 默认浏览器能力装配：所有产品差异通过依赖注入传入，preset 不依赖任何宿主源码
import type { HostCapabilities } from '../config/types';
// 引入 defaultCapabilities：core 自带最小默认能力，保证三个必填项安全降级
import { defaultCapabilities } from '../core/defaultCapabilities';

// 宿主可注入的能力依赖；未注入的字段保持安全默认
export type PresetCapabilitiesDeps = Partial<HostCapabilities> & {
	// 当前语言读取器；缺省返回 zh-CN
	getLocale?: () => HostCapabilities['getLocale'] extends () => infer R
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		? R
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		: string;
	// 主题读取器；缺省按 html.dark 判断
	getTheme?: () => HostCapabilities['getTheme'] extends () => infer R
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		? R
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		: 'light';
};

/**
 * 生成默认浏览器能力集：
 * - 三个必填项永远有安全降级（getTheme / getLocale / navigate）；
 * - 其余可选能力仅在宿主注入时才出现，避免下发空函数被插件误判为已支持；
 * - 宿主注入的字段整体覆盖默认值。
 */
export function createPresetCapabilities(
// deps 字段：声明本模块的稳定契约字段，便于调用方按名读写
	deps: PresetCapabilitiesDeps = {},
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): HostCapabilities {
	// 基础三项来自 core 默认实现，宿主可逐项覆盖
	const base = defaultCapabilities();
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return {
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		...base,
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		...deps,
		// 必填项再次兜底，防止宿主显式传 undefined 破坏契约
		getTheme: deps.getTheme ?? base.getTheme,
// getLocale 字段：声明本模块的稳定契约字段，便于调用方按名读写
		getLocale: deps.getLocale ?? base.getLocale,
// navigate 字段：声明本模块的稳定契约字段，便于调用方按名读写
		navigate: deps.navigate ?? base.navigate,
	};
}

// 选文件能力的注入依赖，解耦宿主 utils/tauri 具体实现
export type PickLocalFilesDeps = {
	// 是否处于 Tauri 运行时
	isTauriRuntime: () => boolean;
	// Web 浏览器选文件
	pickBrowserFiles: (opts: {
// accept 字段：声明本模块的稳定契约字段，便于调用方按名读写
		accept?: string;
// multiple 字段：声明本模块的稳定契约字段，便于调用方按名读写
		multiple?: boolean;
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	}) => Promise<File[] | null | undefined>;
	// Tauri 单选系统对话框
	selectFile: (opts: {
// accept 字段：声明本模块的稳定契约字段，便于调用方按名读写
		accept?: string;
// title 字段：声明本模块的稳定契约字段，便于调用方按名读写
		title?: string;
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	}) => Promise<string | null>;
	// Tauri 多选系统对话框
	selectFiles: (opts: {
// accept 字段：声明本模块的稳定契约字段，便于调用方按名读写
		accept?: string;
// title 字段：声明本模块的稳定契约字段，便于调用方按名读写
		title?: string;
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	}) => Promise<string[] | null>;
	// 从路径取文件名
	fileNameFromPath: (path: string) => string;
	// Tauri 路径转可播放资源地址；允许异步以支持延迟加载 convertFileSrc
	toAssetUrl: (path: string) => string | Promise<string>;
};

/** 生成 capacities.pickLocalFiles：Web 用 blob URL，桌面用系统对话框 + asset 地址 */
export function createPickLocalFilesCapability(
// deps 字段：声明本模块的稳定契约字段，便于调用方按名读写
	deps: PickLocalFilesDeps,
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): NonNullable<HostCapabilities['pickLocalFiles']> {
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return async (options) => {
		// Web 分支：隐藏 input 选文件后生成 blob URL
		if (!deps.isTauriRuntime()) {
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			const files = await deps.pickBrowserFiles({
// accept 字段：声明本模块的稳定契约字段，便于调用方按名读写
				accept: options?.accept,
// multiple 字段：声明本模块的稳定契约字段，便于调用方按名读写
				multiple: options?.multiple,
			});
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
			if (!files?.length) return null;
// 返回结果给调用方，保证上层能据此继续编排或渲染
			return files.map((file) => ({
// path 字段：声明本模块的稳定契约字段，便于调用方按名读写
				path: file.name,
// name 字段：声明本模块的稳定契约字段，便于调用方按名读写
				name: file.name,
// src 字段：声明本模块的稳定契约字段，便于调用方按名读写
				src: URL.createObjectURL(file),
			}));
		}
		// 桌面分支：单选或多选系统对话框
		let list: string[] | null;
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (options?.multiple) {
// list 字段：声明本模块的稳定契约字段，便于调用方按名读写
			list = await deps.selectFiles({
// accept 字段：声明本模块的稳定契约字段，便于调用方按名读写
				accept: options?.accept,
// title 字段：声明本模块的稳定契约字段，便于调用方按名读写
				title: options?.title,
			});
// 条件不满足时走兜底分支，保证所有输入都有确定行为
		} else {
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			const one = await deps.selectFile({
// accept 字段：声明本模块的稳定契约字段，便于调用方按名读写
				accept: options?.accept,
// title 字段：声明本模块的稳定契约字段，便于调用方按名读写
				title: options?.title,
			});
// list 字段：声明本模块的稳定契约字段，便于调用方按名读写
			list = one ? [one] : null;
		}
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (!list?.length) return null;
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return Promise.all(
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			list.map(async (path) => ({
// 引入/导出 path，保持 5.7 默认能力、选文件与下载编排 🆕 与内核的类型和调用口径一致
				path,
// name 字段：声明本模块的稳定契约字段，便于调用方按名读写
				name: deps.fileNameFromPath(path),
// src 字段：声明本模块的稳定契约字段，便于调用方按名读写
				src: await deps.toAssetUrl(path),
			})),
		);
	};
}

// 下载能力的注入依赖
export type DownloadBlobDeps = {
	// 宿主下载实现，返回 { success, message }
	download: (
// task 字段：声明本模块的稳定契约字段，便于调用方按名读写
		task: { file_name: string; id: string; overwrite: boolean },
// blob 字段：声明本模块的稳定契约字段，便于调用方按名读写
		blob: Blob,
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	) => Promise<{ success?: string; message?: string }>;
	// 是否 Tauri 运行时；桌面端下载层会自行 toast
	isTauriRuntime?: () => boolean;
	// 缺省 MIME，缺省按 docx
	defaultMimeType?: string;
};

/** 生成 capacities.downloadBlob：字节归一化 + 宿主下载委托 + 失败结果回传 */
export function createDownloadBlobCapability(
// deps 字段：声明本模块的稳定契约字段，便于调用方按名读写
	deps: DownloadBlobDeps,
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): NonNullable<HostCapabilities['downloadBlob']> {
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return async (options) => {
		// 缺省按 docx 处理，与笔记导出的默认格式一致
		const mime =
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			options.mimeType?.trim() ||
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			deps.defaultMimeType ||
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'application/octet-stream';
		// ArrayBuffer 与视图都归一化成独立 Uint8Array，避免共享偏移
		const bytes =
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			options.data instanceof ArrayBuffer
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				? new Uint8Array(options.data)
// 在 5.7 默认能力、选文件与下载编排 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				: new Uint8Array(options.data);
		// 包成浏览器可下载的 Blob
		const blob = new Blob([bytes], { type: mime });
		// 委托宿主下载实现
		const result = await deps.download(
			{
// file_name 字段：声明本模块的稳定契约字段，便于调用方按名读写
				file_name: options.fileName || 'download',
// id 字段：声明本模块的稳定契约字段，便于调用方按名读写
				id: `plugin-${options.pluginId}-${Date.now()}`,
// overwrite 字段：声明本模块的稳定契约字段，便于调用方按名读写
				overwrite: true,
			},
// 引入/导出 blob，保持 5.7 默认能力、选文件与下载编排 🆕 与内核的类型和调用口径一致
			blob,
		);
		// 桌面端下载层自己提示结果，调用方不再重复 toast
		const hostToasted = deps.isTauriRuntime?.() ?? false;
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (result.success !== 'success') {
// 返回结果给调用方，保证上层能据此继续编排或渲染
			return {
// ok 字段：声明本模块的稳定契约字段，便于调用方按名读写
				ok: false as const,
// 引入/导出 hostToasted，保持 5.7 默认能力、选文件与下载编排 🆕 与内核的类型和调用口径一致
				hostToasted,
// message 字段：声明本模块的稳定契约字段，便于调用方按名读写
				message: result.message || '下载失败',
			};
		}
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return { ok: true as const, hostToasted };
	};
}
```

### 5.8 极简宿主门面 defineHostApp 🆕（已删除）

> 历史基线：`preset/hostApp.ts` 与 `defineHostApp` 已删除；宿主必填校验（`signaturePublicKey` / `registryUrl`）现由 `createFederationApp` 自身承担，最小宿主直接调用 `createFederationApp` 并组合预设。

源码路径：`packages/federation-kit/src/preset/hostApp.ts`

```typescript
// 极简宿主接入门面：把 createFederationApp 的必填项与默认装配收口为一份配置

// 引入 FederationAppHandle：宿主句柄类型，向 React 层暴露 start/switchAccount/dispose 等幂等生命周期
import type { FederationAppHandle } from '../core/createFederationApp';
// 引入 createFederationApp：声明式宿主唯一内核入口，统一装配 preset、能力集与扩展点注册表
import { createFederationApp } from '../core/createFederationApp';
// 引入 FederationAppOptions：声明式接入选项全集，集中所有透传规则与硬必填项
import type { FederationAppOptions, PresetComposer } from '../core/options';
// 引入 DEFAULT_HOST_THEME_CUSTOM_PROP：供本模块复用既有实现，避免重复维护
import { DEFAULT_HOST_THEME_CUSTOM_PROP } from '../style-isolation/css/themeStrip';
// 引入 presetReact：默认 Web 预设：补齐必填能力、插件页与状态皮肤
import { presetReact } from './index';

// 极简门面配置：hostApiVersion 给默认值，其余字段与 createFederationApp 完全一致
export type DefineHostAppOptions<
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	TRoute extends { path?: string } = { path?: string },
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
> = Omit<FederationAppOptions<TRoute>, 'hostApiVersion'> & {
	// 宿主 API 契约版本，缺省 1.0.0
	hostApiVersion?: string;
};

// 把必填项与通用默认装配好，返回与 createFederationApp 同型的句柄
export function defineHostApp<
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	TRoute extends { path?: string } = { path?: string },
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
>(options: DefineHostAppOptions<TRoute>): FederationAppHandle<TRoute> {
	// 验签公钥强制要求：缺失时直接报错，避免插件被静默全部拒载
	const signaturePublicKey = options.signaturePublicKey?.trim();
	// 公钥为空时给出可执行的修复提示
	if (!signaturePublicKey) {
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		throw new Error(
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'[federation] defineHostApp 需要 signaturePublicKey；请先运行 federation-cli init 生成开发公钥并写入 .env.local',
		);
	}
	// 清单地址或自定义拉取器至少提供一个，否则宿主无法发现任何插件
	const hasRegistry = Boolean(
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		options.registryUrl?.trim() ||
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			options.registry?.url?.trim() ||
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			options.registry?.fetchRegistry,
	);
	// 无清单来源时立即失败，避免启动后得到空插件表
	if (!hasRegistry) {
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		throw new Error(
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'[federation] defineHostApp 需要 registryUrl 或 registry.fetchRegistry',
		);
	}
	// 归一化额外 preset：函数视为单个，数组原样保留，未传则空数组
	const extraPresets: readonly PresetComposer[] =
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		typeof options.preset === 'function'
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			? [options.preset]
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			: (options.preset ?? []);
	// 默认先装 presetReact（默认插件页 / 状态皮肤 / 错误边界），再由宿主 preset 叠加
	const presets: readonly PresetComposer[] = [presetReact(), ...extraPresets];
	// 样式隔离默认剔除宿主主题变量；宿主显式传 false 时保持关闭
	const styleIsolation =
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		options.styleIsolation === undefined
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			? { themePropPattern: DEFAULT_HOST_THEME_CUSTOM_PROP }
// 在 5.8 极简宿主门面 defineHostApp 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			: options.styleIsolation;
	// 委托声明式内核完成全部装配，返回同型句柄供 <FederationApp> 消费
	return createFederationApp<TRoute>({
		// 展开宿主传入的全部配置
		...options,
		// 校验后的非空公钥
		signaturePublicKey,
		// 宿主 API 版本缺省 1.0.0，与 registry 的 hostApiRange 对齐
		hostApiVersion: options.hostApiVersion?.trim() || '1.0.0',
		// 默认统一 presetReact，外加宿主传入的 preset（后者覆盖前者）
		preset: presets,
		// 默认样式隔离规则，尊重显式关闭或自定义
		styleIsolation,
		// 默认非生产环境，仅影响远程包 http 准入；验签始终强制开启
		prod: options.prod ?? false,
		// 默认实例级隔离，门闩/总线/扩展点状态归本实例
		instanceScope: options.instanceScope ?? 'isolated',
	});
}
```

### 5.9 shadcn/ui 预设与 Toast 适配 🆕

源码路径：`packages/federation-kit/src/preset/shadcn.ts`

```typescript
// React + shadcn/ui + Tailwind 项目的官方预设：状态皮肤与 Toast 适配
import { createElement } from 'react';
// 引入 HostCapabilities：供本模块复用既有实现，避免重复维护
import type { HostCapabilities } from '../config/types';
// 引入 PresetComposer：preset 组合器签名，按顺序叠加能力、皮肤与渲染配置
import type { PresetComposer } from '../core/options';
// 引入 PluginHostViewSlots：供本模块复用既有实现，避免重复维护
import type { PluginHostViewSlots } from '../react/PluginHostView';

// shadcn/ui 语义 token 状态皮肤；宿主装了 Tailwind 即自动生效，未装也可读
export const shadcnPluginSlots: PluginHostViewSlots = {
	// 加载态：居中、次要文字色
	loading: ({ pluginId, variant }) =>
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
		createElement(
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'div',
			{
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'data-mf-slot': 'loading',
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'data-mf-variant': variant,
// className 字段：声明本模块的稳定契约字段，便于调用方按名读写
				className:
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
					'flex items-center justify-center p-4 text-sm text-muted-foreground',
			},
// variant 字段：声明本模块的稳定契约字段，便于调用方按名读写
			variant === 'toolbar' ? 'loading...' : `加载中：${pluginId}`,
		),
	// 失败态：危险色文案 + shadcn 按钮样式重试
	error: ({ pluginId, error, retry, busy }) =>
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
		createElement(
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'div',
			{
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'data-mf-slot': 'error',
// role 字段：声明本模块的稳定契约字段，便于调用方按名读写
				role: 'alert',
// className 字段：声明本模块的稳定契约字段，便于调用方按名读写
				className: 'flex flex-col gap-2 p-4 text-sm text-destructive',
			},
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
			createElement('div', null, `插件不可用：${pluginId}`),
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			error ? createElement('div', { className: 'opacity-80' }, error) : null,
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
			createElement(
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'button',
				{
// type 字段：声明本模块的稳定契约字段，便于调用方按名读写
					type: 'button',
// disabled 字段：声明本模块的稳定契约字段，便于调用方按名读写
					disabled: busy,
// onClick 字段：声明本模块的稳定契约字段，便于调用方按名读写
					onClick: retry,
// className 字段：声明本模块的稳定契约字段，便于调用方按名读写
					className:
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
						'inline-flex w-fit items-center rounded-md border px-3 py-1.5 text-xs font-medium',
				},
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				busy ? '重试中…' : '重试',
			),
		),
	// untrusted 插件缺少 iframeUrl 时的提示
	missingIframeUrl: ({ pluginId }) =>
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
		createElement(
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'div',
			{
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'data-mf-slot': 'missing-iframe',
// className 字段：声明本模块的稳定契约字段，便于调用方按名读写
				className: 'p-4 text-sm text-muted-foreground',
			},
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			`缺少 iframe 地址：${pluginId}`,
		),
};

// presetShadcn 配置：能力注入与皮肤开关均可选
export type PresetShadcnConfig = {
	// 与 HostCapabilities.toast 同签名；可直接写 (o) => toast(o.message)
	toast?: NonNullable<HostCapabilities['toast']>;
	// 是否启用 shadcn token 状态皮肤；默认 true，显式 false 保留中性默认皮肤
	slots?: boolean;
};

/** shadcn/ui + Tailwind 项目预设：叠加默认 Toast 能力与语义化状态皮肤 */
export function presetShadcn(config: PresetShadcnConfig = {}): PresetComposer {
	// 返回组合器，由 createFederationApp / defineHostApp 按顺序叠加
	return () => ({
		// 注入宿主 Toast；未传时沿用默认能力集，不产生空函数
		capabilities: config.toast ? { toast: config.toast } : undefined,
		// 启用 shadcn token 皮肤；显式关闭时不覆盖默认 slots
		rendering:
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			config.slots === false ? undefined : { slots: shadcnPluginSlots },
	});
}

// sonner toast 的最小结构，避免 kit 直接依赖 sonner 包
export type SonnerToastLike = {
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	(message: string, options?: { description?: string }): unknown;
// success 字段：声明本模块的稳定契约字段，便于调用方按名读写
	success?: (message: string) => unknown;
// error 字段：声明本模块的稳定契约字段，便于调用方按名读写
	error?: (message: string) => unknown;
};

/** 把 sonner 的 toast 签名适配成 HostCapabilities['toast'] */
export function createShadcnToastCapability(
// sonnerToast 字段：声明本模块的稳定契约字段，便于调用方按名读写
	sonnerToast: SonnerToastLike,
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): NonNullable<HostCapabilities['toast']> {
	// 返回统一能力函数，按 type 分派到 sonner 的语义方法
	return (options) => {
		// 成功态优先调用 sonner.success
		if (options.type === 'success' && sonnerToast.success) {
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			sonnerToast.success(options.message);
// 引入/导出 return，保持 5.9 shadcn/ui 预设与 Toast 适配 🆕 与内核的类型和调用口径一致
			return;
		}
		// 失败态优先调用 sonner.error
		if (options.type === 'error' && sonnerToast.error) {
// 在 5.9 shadcn/ui 预设与 Toast 适配 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			sonnerToast.error(options.message);
// 引入/导出 return，保持 5.9 shadcn/ui 预设与 Toast 适配 🆕 与内核的类型和调用口径一致
			return;
		}
		// info 或未提供语义方法时回退通用 toast
		sonnerToast(options.message);
	};
}
```

### 5.10 默认状态皮肤与错误边界 🆕

源码路径：`packages/federation-kit/src/preset/slots.tsx`

```tsx
// 对应 §15.5-C13 / M3.2。preset 默认插件槽位：loading / error / missingIframeUrl / shell 与默认错误边界
import {
// 引入/导出 Component，保持 5.10 默认状态皮肤与错误边界 🆕 与内核的类型和调用口径一致
	Component,
// 引入/导出 createElement，保持 5.10 默认状态皮肤与错误边界 🆕 与内核的类型和调用口径一致
	createElement,
// 引入/导出 ErrorInfo，保持 5.10 默认状态皮肤与错误边界 🆕 与内核的类型和调用口径一致
	type ErrorInfo,
// 引入/导出 ReactNode，保持 5.10 默认状态皮肤与错误边界 🆕 与内核的类型和调用口径一致
	type ReactNode,
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from 'react';
// 引入 PluginHostViewSlots：供本模块复用既有实现，避免重复维护
import type { PluginHostViewSlots } from '../react/PluginHostView';

// 默认容器样式保持中性，不依赖宿主 Tailwind/主题变量，便于任意项目直接使用
const boxStyle = {
// padding 字段：声明本模块的稳定契约字段，便于调用方按名读写
	padding: 16,
// fontSize 字段：声明本模块的稳定契约字段，便于调用方按名读写
	fontSize: 13,
// color 字段：声明本模块的稳定契约字段，便于调用方按名读写
	color: '#64748b',
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} as const;

// 默认外壳保持原节点，不额外包裹
const identityShell = (node: ReactNode) => node;

/** 默认插件状态皮肤：宿主未提供 rendering.slots 时使用 */
export const defaultPluginSlots: PluginHostViewSlots = {
	// 加载态：区分整页与紧凑工具栏
	loading: ({ pluginId, variant }) =>
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
		createElement(
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'div',
			{
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'data-mf-slot': 'loading',
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'data-mf-variant': variant,
// style 字段：声明本模块的稳定契约字段，便于调用方按名读写
				style: boxStyle,
			},
// variant 字段：声明本模块的稳定契约字段，便于调用方按名读写
			variant === 'toolbar' ? 'loading...' : `加载中：${pluginId}`,
		),
	// 失败态：展示错误信息与重试按钮
	error: ({ pluginId, error, retry, busy }) =>
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
		createElement(
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'div',
			{
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'data-mf-slot': 'error',
// role 字段：声明本模块的稳定契约字段，便于调用方按名读写
				role: 'alert',
// style 字段：声明本模块的稳定契约字段，便于调用方按名读写
				style: boxStyle,
			},
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
			createElement('div', null, `插件不可用：${pluginId}`),
// 引入/导出 error，保持 5.10 默认状态皮肤与错误边界 🆕 与内核的类型和调用口径一致
			error
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				? createElement(
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
						'div',
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
						{ style: { color: '#e11d48', marginTop: 4 } },
// 引入/导出 error，保持 5.10 默认状态皮肤与错误边界 🆕 与内核的类型和调用口径一致
						error,
					)
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				: null,
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
			createElement(
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'button',
				{
// type 字段：声明本模块的稳定契约字段，便于调用方按名读写
					type: 'button',
// disabled 字段：声明本模块的稳定契约字段，便于调用方按名读写
					disabled: busy,
// onClick 字段：声明本模块的稳定契约字段，便于调用方按名读写
					onClick: retry,
// style 字段：声明本模块的稳定契约字段，便于调用方按名读写
					style: { marginTop: 8 },
				},
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				busy ? '重试中…' : '重试',
			),
		),
	// untrusted 插件缺少 iframeUrl 时的提示
	missingIframeUrl: ({ pluginId }) =>
// 调用 createElement()：执行对应的内核或工具能力，完成本步骤职责
		createElement(
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'div',
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			{ 'data-mf-slot': 'missing-iframe', style: boxStyle },
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			`缺少 iframe 地址：${pluginId}`,
		),
	// 默认不改变外壳结构
	shell: identityShell,
};

// 默认错误边界状态
type BoundaryState = { error: Error | null };

/** 默认错误边界：捕获 Remote 渲染异常并在插件变化时自动复位 */
export class DefaultPluginErrorBoundary extends Component<
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	{ pluginId: string; children: ReactNode },
// 引入/导出 BoundaryState，保持 5.10 默认状态皮肤与错误边界 🆕 与内核的类型和调用口径一致
	BoundaryState
> {
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	override state: BoundaryState = { error: null };

// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	static getDerivedStateFromError(error: Error): BoundaryState {
		// 记录错误，渲染降级 UI
		return { error };
	}

// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	override componentDidCatch(error: Error, info: ErrorInfo) {
		// 控制台留痕，便于宿主排查
		console.error(
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'[federation] plugin render error',
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			this.props.pluginId,
// 引入/导出 error，保持 5.10 默认状态皮肤与错误边界 🆕 与内核的类型和调用口径一致
			error,
// 引入/导出 info，保持 5.10 默认状态皮肤与错误边界 🆕 与内核的类型和调用口径一致
			info,
		);
	}

// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	override componentDidUpdate(prev: { pluginId: string }) {
		// 切到另一个插件时清除上一次错误
		if (prev.pluginId !== this.props.pluginId && this.state.error) {
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			this.setState({ error: null });
		}
	}

// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	override render() {
		// 有错误时渲染降级提示
		if (this.state.error) {
// 返回结果给调用方，保证上层能据此继续编排或渲染
			return createElement(
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'div',
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				{ role: 'alert', 'data-mf-slot': 'render-error', style: boxStyle },
// 在 5.10 默认状态皮肤与错误边界 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				`插件渲染异常：${this.props.pluginId}（${this.state.error.message}）`,
			);
		}
		// 正常渲染子节点
		return this.props.children;
	}
}
```

### 5.11 图标 SVG 消毒与上色 🆕

源码路径：`packages/federation-kit/src/preset/pluginIconUrl.ts`

```typescript
// 对应 §3 / M3。图标 SVG 处理下沉 preset，宿主按钮与插件共用同一份消毒/上色逻辑
import type { SVGProps } from 'react';
// 引入 PluginRegistry：供本模块复用既有实现，避免重复维护
import type { PluginRegistry } from '../types';

/** registry `icon` 是否按 SVG URL 拉取并内联 */
export function isPluginIconUrl(value?: string | null): boolean {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const v = value?.trim();
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (!v) return false;
// 调用 return()：执行对应的内核或工具能力，完成本步骤职责
	return (
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		/^https?:\/\//i.test(v) ||
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		v.startsWith('/ext-cos/') ||
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		v.startsWith('/remotes/')
	);
}

/**
 * 把上传得到的 URL 写入已有的 menu.icon / host.icon / areaMenu.icon。
 * 不补建 menu 或 host，避免布局插件被当成顶层菜单。三者皆无则 wrote: []。
 */
export function applyPluginIconUrl(
// data 字段：声明本模块的稳定契约字段，便于调用方按名读写
	data: PluginRegistry,
// pluginId 字段：声明本模块的稳定契约字段，便于调用方按名读写
	pluginId: string,
// url 字段：声明本模块的稳定契约字段，便于调用方按名读写
	url: string,
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): { next: PluginRegistry; wrote: Array<'menu' | 'host' | 'areaMenu'> } {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const wrote: Array<'menu' | 'host' | 'areaMenu'> = [];
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const plugins = data.plugins.map((p) => {
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (p.id !== pluginId) return p;
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		let next = p;
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (p.menu) {
// next 字段：声明本模块的稳定契约字段，便于调用方按名读写
			next = { ...next, menu: { ...p.menu, icon: url } };
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			wrote.push('menu');
		}
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (p.host) {
// next 字段：声明本模块的稳定契约字段，便于调用方按名读写
			next = { ...next, host: { ...p.host, icon: url } };
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			wrote.push('host');
		}
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (p.areaMenu) {
// next 字段：声明本模块的稳定契约字段，便于调用方按名读写
			next = { ...next, areaMenu: { ...p.areaMenu, icon: url } };
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			wrote.push('areaMenu');
		}
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return next;
	});
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return { next: { ...data, plugins }, wrote };
}

/**
 * stroke：Lucide 描边稿 → pathLength dash
 * fill：iconfont 填充稿 → clip 显现（不加描边）
 */
export type PluginIconKind = 'stroke' | 'fill';

/** current：跟侧栏选中色；original：多色/品牌色保留上传色 */
export type PluginIconTheme = 'current' | 'original';

// 导出 HostSvgParts：供子路径或宿主按统一契约消费
export type HostSvgParts = {
// viewBox 字段：声明本模块的稳定契约字段，便于调用方按名读写
	viewBox: string;
// kind 字段：声明本模块的稳定契约字段，便于调用方按名读写
	kind: PluginIconKind;
// theme 字段：声明本模块的稳定契约字段，便于调用方按名读写
	theme: PluginIconTheme;
// rootProps 字段：声明本模块的稳定契约字段，便于调用方按名读写
	rootProps: SVGProps<SVGSVGElement>;
// innerHTML 字段：声明本模块的稳定契约字段，便于调用方按名读写
	innerHTML: string;
};

// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
const SHAPE_SEL = 'path,line,circle,polyline,rect,ellipse,polygon';

// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
const ROOT_PRESENTATION = [
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'fill',
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'stroke',
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'stroke-width',
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'stroke-linecap',
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'stroke-linejoin',
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'stroke-opacity',
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'fill-opacity',
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'opacity',
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
] as const;

// readPaint()：封装本模块的一段单一职责逻辑，供上层编排调用
function readPaint(el: Element, attr: 'fill' | 'stroke'): string | null {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const direct = el.getAttribute(attr);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (direct) return direct.trim();
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const style = el.getAttribute('style') || '';
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const m = style.match(new RegExp(`${attr}\\s*:\\s*([^;]+)`, 'i'));
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return m?.[1]?.trim() || null;
}

// hasFillPaint()：封装本模块的一段单一职责逻辑，供上层编排调用
function hasFillPaint(el: Element): boolean {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const fill = readPaint(el, 'fill');
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return !!(fill && fill !== 'none');
}

// parseRgb()：封装本模块的一段单一职责逻辑，供上层编排调用
function parseRgb(value: string): [number, number, number] | null {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const v = value.trim().toLowerCase();
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (v === 'black') return [0, 0, 0];
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (v === 'white') return [255, 255, 255];
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const short = v.match(/^#([0-9a-f]{3})$/i);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (short) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const [r, g, b] = short[1].split('').map((c) => parseInt(c + c, 16));
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return [r, g, b];
	}
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const hex = v.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (hex) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const n = hex[1];
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return [
// 调用 parseInt()：执行对应的内核或工具能力，完成本步骤职责
			parseInt(n.slice(0, 2), 16),
// 调用 parseInt()：执行对应的内核或工具能力，完成本步骤职责
			parseInt(n.slice(2, 4), 16),
// 调用 parseInt()：执行对应的内核或工具能力，完成本步骤职责
			parseInt(n.slice(4, 6), 16),
		];
	}
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const rgb = v.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (rgb) {
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
	}
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return null;
}

/** 相对亮度 0–1（sRGB） */
function luminance(r: number, g: number, b: number): number {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const lin = [r, g, b].map((c) => {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const s = c / 255;
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

/**
 * iconfont 常用 #2c2c2c / #333 等近黑灰，白名单会漏；
 * 低彩度 +（够暗或够亮）视为可跟侧栏色。
 */
export function isThemeablePaint(value: string): boolean {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const v = value.trim().toLowerCase();
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (!v || v === 'none' || v === 'transparent') return false;
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (v === 'currentcolor' || v === 'inherit') return true;
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (/^url\(/i.test(v)) return false;
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const rgb = parseRgb(v);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (!rgb) return false;
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const [r, g, b] = rgb;
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const chroma = Math.max(r, g, b) - Math.min(r, g, b);
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const L = luminance(r, g, b);
	// 近似灰，且偏黑或偏白（含 #2c2c2c）
	if (chroma <= 24 && (L <= 0.28 || L >= 0.82)) return true;
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return false;
}

// toThemePaint()：封装本模块的一段单一职责逻辑，供上层编排调用
function toThemePaint(value: string): string {
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return isThemeablePaint(value) ? 'currentColor' : value.trim();
}

// collectPaintKeys()：封装本模块的一段单一职责逻辑，供上层编排调用
function collectPaintKeys(svg: Element): string[] {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const colors = new Set<string>();
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const consider = (raw: string | null) => {
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (!raw || raw === 'none' || raw === 'transparent') return;
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (/^url\(/i.test(raw.trim())) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			colors.add(`url:${raw.trim().toLowerCase()}`);
// 引入/导出 return，保持 5.11 图标 SVG 消毒与上色 🆕 与内核的类型和调用口径一致
			return;
		}
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		colors.add(toThemePaint(raw).toLowerCase());
	};
// 调用 consider()：执行对应的内核或工具能力，完成本步骤职责
	consider(svg.getAttribute('fill'));
// 调用 consider()：执行对应的内核或工具能力，完成本步骤职责
	consider(svg.getAttribute('stroke'));
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const el of svg.querySelectorAll(`${SHAPE_SEL},g`)) {
// 调用 consider()：执行对应的内核或工具能力，完成本步骤职责
		consider(readPaint(el, 'fill'));
// 调用 consider()：执行对应的内核或工具能力，完成本步骤职责
		consider(readPaint(el, 'stroke'));
	}
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const styleEl of svg.querySelectorAll('style')) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const css = styleEl.textContent ?? '';
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
		for (const m of css.matchAll(
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			/(?:^|[;{\s])(?:fill|stroke)\s*:\s*([^;!}]+)/gi,
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		)) {
// 调用 consider()：执行对应的内核或工具能力，完成本步骤职责
			consider(m[1]);
		}
	}
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return [...colors];
}

// rewriteStylePaint()：封装本模块的一段单一职责逻辑，供上层编排调用
function rewriteStylePaint(style: string, attr: 'fill' | 'stroke'): string {
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return style.replace(
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		new RegExp(`(${attr}\\s*:\\s*)([^;]+)`, 'ig'),
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		(_, prefix: string, val: string) => {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			const t = val.trim();
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
			if (t === 'none' || t === 'transparent' || /^url\(/i.test(t)) {
// 返回结果给调用方，保证上层能据此继续编排或渲染
				return `${prefix}${val}`;
			}
// 返回结果给调用方，保证上层能据此继续编排或渲染
			return `${prefix}${toThemePaint(t)}`;
		},
	);
}

// rewriteCssText()：封装本模块的一段单一职责逻辑，供上层编排调用
function rewriteCssText(css: string): string {
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return css.replace(/(fill|stroke)\s*:\s*([^;!}]+)/gi, (full, prop, val) => {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const t = String(val).trim();
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (t === 'none' || t === 'transparent' || /^url\(/i.test(t)) return full;
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (!isThemeablePaint(t)) return full;
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return `${prop}:currentColor`;
	});
}

// stripColorLock()：封装本模块的一段单一职责逻辑，供上层编排调用
function stripColorLock(el: Element) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	el.removeAttribute('color');
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const style = el.getAttribute('style');
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (!style) return;
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const next = style
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.replace(/(?:^|;)\s*color\s*:\s*[^;]+/gi, '')
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.replace(/^;+|;+$/g, '')
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.trim();
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (next) el.setAttribute('style', next);
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	else el.removeAttribute('style');
}

/**
 * 无色 / 仅近黑灰白 → currentColor（跟侧栏选中色）；
 * 多色或品牌色 → original。
 */
function applyThemeCurrentColor(svg: Element): PluginIconTheme {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const paints = collectPaintKeys(svg);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (paints.some((p) => p.startsWith('url:'))) return 'original';
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (paints.length > 1) return 'original';
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (paints.length === 1 && paints[0] !== 'currentcolor') return 'original';

// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const rewriteEl = (el: Element) => {
// 调用 stripColorLock()：执行对应的内核或工具能力，完成本步骤职责
		stripColorLock(el);
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
		for (const attr of ['fill', 'stroke'] as const) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			const val = el.getAttribute(attr);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
			if (
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				val &&
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				val !== 'none' &&
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				val !== 'transparent' &&
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				!/^url\(/i.test(val)
			) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				el.setAttribute(attr, toThemePaint(val));
			}
		}
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const style = el.getAttribute('style');
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (style) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			el.setAttribute(
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'style',
// 调用 rewriteStylePaint()：执行对应的内核或工具能力，完成本步骤职责
				rewriteStylePaint(rewriteStylePaint(style, 'fill'), 'stroke'),
			);
		}
	};

// 调用 rewriteEl()：执行对应的内核或工具能力，完成本步骤职责
	rewriteEl(svg);
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const el of svg.querySelectorAll(`${SHAPE_SEL},g`)) {
// 调用 rewriteEl()：执行对应的内核或工具能力，完成本步骤职责
		rewriteEl(el);
	}
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const styleEl of svg.querySelectorAll('style')) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const css = styleEl.textContent ?? '';
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const next = rewriteCssText(css);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (next !== css) styleEl.textContent = next;
	}
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return 'current';
}

/** Lucide 根 fill="none"；iconfont 常不写或写深灰 fill → fill */
export function detectPluginIconKind(svg: Element): PluginIconKind {
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const el of svg.querySelectorAll(SHAPE_SEL)) {
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (hasFillPaint(el)) return 'fill';
	}
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const rootFill = svg.getAttribute('fill');
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (rootFill === 'none') return 'stroke';
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return 'fill';
}

// prepareStrokeDraw()：封装本模块的一段单一职责逻辑，供上层编排调用
function prepareStrokeDraw(svg: Element) {
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const el of svg.querySelectorAll(SHAPE_SEL)) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		el.setAttribute('pathLength', '1');
	}
}

/**
 * 消毒；近黑灰单色 → currentColor（选中跟静态菜单）；
 * 描边稿 pathLength；填充稿不加描边；品牌色保留。
 */
export function normalizeSvgForHostIcon(svgText: string): HostSvgParts | null {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const raw = svgText.trim();
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (!raw || !/<svg[\s>]/i.test(raw)) return null;

// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (doc.querySelector('parsererror')) return null;

// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const svg = doc.documentElement;
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (!svg || svg.tagName.toLowerCase() !== 'svg') return null;

// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const el of [
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		...svg.querySelectorAll('script, foreignObject, iframe, object, embed'),
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	]) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		el.remove();
	}

// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const el of [svg, ...svg.querySelectorAll('*')]) {
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
		for (const attr of [...el.attributes]) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			const name = attr.name;
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			const val = attr.value.trim();
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
			if (/^on/i.test(name)) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				el.removeAttribute(name);
// 引入/导出 continue，保持 5.11 图标 SVG 消毒与上色 🆕 与内核的类型和调用口径一致
				continue;
			}
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
			if (
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				(name === 'href' || name === 'xlink:href') &&
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				/^javascript:/i.test(val)
			) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				el.removeAttribute(name);
			}
		}
	}

// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const theme = applyThemeCurrentColor(svg);
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const kind = detectPluginIconKind(svg);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (kind === 'stroke') {
// 调用 prepareStrokeDraw()：执行对应的内核或工具能力，完成本步骤职责
		prepareStrokeDraw(svg);
	}

// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const viewBox = svg.getAttribute('viewBox') || '0 0 24 24';
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const rootProps: SVGProps<SVGSVGElement> = {};
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const name of ROOT_PRESENTATION) {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const val = svg.getAttribute(name);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (!val) continue;
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (name === 'stroke-width') rootProps.strokeWidth = val;
// 按条件分流，避免把不同形态的逻辑混在一条路径上
		else if (name === 'stroke-linecap')
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			rootProps.strokeLinecap = val as 'round';
// 按条件分流，避免把不同形态的逻辑混在一条路径上
		else if (name === 'stroke-linejoin')
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			rootProps.strokeLinejoin = val as 'round';
// 按条件分流，避免把不同形态的逻辑混在一条路径上
		else if (name === 'stroke-opacity') rootProps.strokeOpacity = val;
// 按条件分流，避免把不同形态的逻辑混在一条路径上
		else if (name === 'fill-opacity') rootProps.fillOpacity = val;
// 按条件分流，避免把不同形态的逻辑混在一条路径上
		else if (name === 'fill') rootProps.fill = val;
// 按条件分流，避免把不同形态的逻辑混在一条路径上
		else if (name === 'stroke') rootProps.stroke = val;
// 按条件分流，避免把不同形态的逻辑混在一条路径上
		else if (name === 'opacity') rootProps.opacity = Number(val) || val;
	}

// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (theme === 'current') {
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (kind === 'fill') {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			rootProps.fill = 'currentColor';
// 条件不满足时走兜底分支，保证所有输入都有确定行为
		} else {
// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			rootProps.stroke = 'currentColor';
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
			if (!rootProps.fill) rootProps.fill = 'none';
		}
	}

// 在 5.11 图标 SVG 消毒与上色 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const innerHTML = svg.innerHTML.trim();
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (!innerHTML) return null;

// 返回结果给调用方，保证上层能据此继续编排或渲染
	return { viewBox, kind, theme, rootProps, innerHTML };
}
```

## 6. 验收清单

| # | 用例 | 步骤 | 期望 |
|---|------|------|------|
| AC1 | 启动期无 404 | 直接刷新一个插件路由 | `loading` 占位直到 start 完成，再建 Router |
| AC2 | StrictMode 安全 | 开发环境双挂载 | 只启动一次；卸载只 `suspend`，不丢扩展点状态 |
| AC3 | 路由受控重建 | 启用/停用带路由插件 | `routeSignature` 变化才重建 Router，其它渲染不重建 |
| AC4 | 上下文裁剪 | 页面传全量业务对象 | 插件只收到点定义 `contextKeys` 中的字段 |
| AC5 | 让位不卸载 | 打开同栏另一抽屉 | 下层槽 `visibility:hidden` 且保持挂载，载荷不丢 |
| AC6 | untrusted 沙箱红线 | 给 untrusted 插件传 `renderPlugin` | 降级为 `shell` 槽包裹，iframe `sandbox` 与 `data-mf-trust` 仍在 |
| AC7 | 宿主必填校验（原 defineHostApp） | 调用 `createFederationApp` 时省略 `signaturePublicKey` 或清单地址 | 立即抛含修复指引的错误，不静默空插件表；`defineHostApp` 已删除 |
| AC8 | 图标共享 | 宿主 `PluginIcon` 与插件 `api.ui.readIconSvg` 读同一 SVG | 主题着色与消毒结果一致 |

## 7. 2026-12-31 现行形态更新（2027-01-01 口径）

> 本节按 2027-01-01 仓库源码重写，替代 §5 中 2026-12-29 的多入口与旧组件描述。所有 API 统一从 `@dnhyxc-ai/federation-kit` 根入口导入。

### 7.1 `<FederationAppProvider>`（`react/FederationApp.tsx`）

现行入口不再是 `<FederationApp>`，而是 `FederationAppProvider`：props 为 `app`、`baseRoutes`、`loading?`、`routing?`、`layouts?`、`customizations?`、`onReady?`、`onError?`、`children?`。启动逻辑与旧版一致：`useEffect` 内调用幂等 `app.start()`，成功 `onReady`、失败 `onError` 且同样置 `started` 以展示降级页；卸载只 `app.suspend()`；`useSyncExternalStore` 订阅 `app.routes` 计算路由签名，签名变化才重建 Router；宿主自持 Router（传入 `routing.createRouter`）时不包 `RouterProvider`。

```tsx
// 宿主根挂载：从 kit 根入口导入 Provider、Hook 与预设工厂
import {
// FederationAppProvider：托管启动与受控 Router 的 React 根组件
	FederationAppProvider,
// useFederationRouter：读取套件托管的受控 Router，供宿主做事件监听
	useFederationRouter,
// usePlugins：按清单条件订阅插件列表
	usePlugins,
// PluginView：按 pluginId 渲染插件整页或工具条
	PluginView,
// presetReact：Web 默认预设（能力保底、默认插件页、状态皮肤、错误边界）
	presetReact,
// createFederationApp：声明式宿主内核入口
	createFederationApp,
// 类型：宿主自定义配置
	type FederationCustomizations,
} from '@dnhyxc-ai/federation-kit';
// 类型：React Router 路由对象，供 baseRoutes 使用
import type { RouteObject } from 'react-router';
// 宿主静态路由表，由业务路由模块提供
const baseRoutes: RouteObject[] = [];
// 布局闭集：键为 layout id，值为布局路径
const LAYOUTS: Record<string, string> = {};
// 宿主级自定义：覆盖插件渲染与状态皮肤
const customizations: FederationCustomizations = {};
// 宿主在组件外创建并稳定持有的实例句柄
const app = createFederationApp({
// 契约版本号，由宿主声明并与清单校验
	hostApiVersion: '1.0.0',
// 预设数组：presetReact 提供 Web 默认能力，presetTauri 追加跨窗传输
	presets: [presetReact()],
// 生产模式开关：true 时启用严格校验
	prod: false,
// 验签公钥：缺失时内核启动阶段直接报错
	signaturePublicKey: import.meta.env.VITE_FEDERATION_PUBLIC_KEY,
// 清单配置：地址或取数函数二选一
	registry: {
// 清单地址
		url: '/plugin-registry.json',
	},
});
// 启动完成前的占位节点
const loadingNode = <div>加载中…</div>;
// 宿主自定义配置读取器：在 Provider 子树内使用 Hook 必须包成组件
function HostBridge() {
// 读取套件托管的 Router；宿主可在此挂全局事件监听
	const router = useFederationRouter();
// 读取已启用的插件描述符列表
	const plugins = usePlugins({});
// 不渲染任何 UI，仅演示 Hook 可用
	return null;
}
// 宿主根节点：包一层 Provider 即可替代旧版手写 loading 与 Router
export function HostRoot() {
// 渲染声明式根组件，路由与启动由内核托管
	return (
// Provider：承载实例 Context、路由 Context 与自定义 Context
		<FederationAppProvider
// 宿主实例句柄
			app={app}
// 宿主静态路由表
			baseRoutes={baseRoutes}
// 布局闭集，供插件路由按 layout 分流
			layouts={LAYOUTS}
// 启动完成前的占位节点，避免刷新插件路由先闪 404
			loading={loadingNode}
// 宿主自定义配置，优先于句柄内合并结果
			customizations={customizations}
// 启动成功回调：关闭全局 loading 等
			onReady={() => undefined}
// 启动失败回调：展示降级页
			onError={(error) => console.error('[host] start failed', error)}
// Provider 子节点
		>
// 宿主壳层：演示 Hook 与插件整页渲染
			<HostBridge />
// 按 pluginId 渲染插件整页形态
			<PluginView pluginId="demo-plugin" variant="default" pageShell />
// 结束 Provider
		</FederationAppProvider>
// 结束返回
	);
// 结束组件
}
```

### 7.2 `<PointSlot>`（`react/PointSlot.tsx`）

替代旧 `<ExtensionSlot>`。props：`pointId`、`slot`、`context?`（省略时不改会话、`null` 清空）、`renderContribution?`（局部贡献渲染器，优先于全局）、`slots?.empty?`（局部空态）、`className?`、`render?`（只订阅并交渲染权给调用方）。实现要点：`useEffect` 按 `context` 发布白名单上下文；`useSyncExternalStore` 订阅单槽稳定快照；再订阅 `stackPeers` 的可见性；`concealOf` 判定隐藏后保持挂载仅 `visibility: hidden` 与 `aria-hidden`。

```tsx
// 从 kit 根入口导入扩展点槽组件与类型
import { PointSlot } from '@dnhyxc-ai/federation-kit';
// 业务页示例：把页面上下文发布到 action 槽
export function PageActions() {
// 用 useMemo 稳定上下文引用，避免每次渲染重复 publishContext
	const context = { bookId: 'b-1', title: '示例书' };
// 渲染槽位：pointId 与 slot 必须在 extensionPoints.definitions 闭集内
	return (
// PointSlot：发布白名单上下文、订阅槽快照并渲染贡献
		<PointSlot
// 扩展点 id：须在宿主点定义闭集中
			pointId="ebook.reader"
// 槽名：须在该点定义的 slots 闭集中
			slot="action"
// 页面上下文：仅 contextKeys 白名单字段会下发给插件
			context={context}
// 局部空态：无贡献时渲染
			slots={{ empty: () => null }}
// 根容器样式类
			className="actions"
// 渲染器覆盖：不传则走全局或默认渲染
			renderContribution={undefined}
// 结束组件
		/>
// 结束返回
	);
// 结束组件
}
```

### 7.3 `<PluginView>` 与 `<PluginRenderer>`（`react/PluginView.tsx`、`react/PluginRenderer.tsx`）

`<PluginView pluginId variant? views? pageShell? className? locale? theme? ErrorBoundary? host?>` 是唯一公共挂载组件：从 Context 取实例句柄与渲染自定义，`app.plugins.get(pluginId)` 只读不触发加载；首次挂载 `loaded` 为 `undefined` 时调用幂等 `app.plugins.ensure(pluginId)` 并在结束后触发重渲染；加载状态变化通知宿主 `reportPluginActivated` / `reportPluginError` 钩子（`notifiedRef` 去重）。`<PluginRenderer>` 仍保留为底层渲染入口，解析 `Customizable`、`untrusted` 插件强制走 `shell` 槽沙箱且不可被 `renderPlugin` 绕过。

```tsx
// 从 kit 根入口导入插件渲染组件与自定义状态视图类型
import { PluginView, type PluginViews } from '@dnhyxc-ai/federation-kit';
// 定制状态视图：可覆盖 loading/error/shell 等
const views: PluginViews = {};
// 渲染器示例
export function PluginPage() {
// 渲染插件整页：pageShell 给整页挂载加内边距
	return (
// PluginView：内部按加载态分派 loading 或插件根节点
		<PluginView
// 插件 id：与清单一致
			pluginId="demo-plugin"
// 形态：default 为整页，toolbar 为工具条
			variant="default"
// 可选状态视图覆盖
			views={views}
// 整页形态加内边距
			pageShell
// 额外根样式类
			className="plugin-page"
// 结束组件
		/>
// 结束返回
	);
// 结束组件
}
```

### 7.4 预设组合（`presetReact` / `presetTauri` / `presetShadcn`）

- `presetReact(config?: { capabilities?: Partial<HostCapabilities> })`：注入 `createPresetCapabilities` 补齐默认能力、`routes.hostPage = DefaultPluginPage`、`rendering.views = defaultPluginSlots` 与 `DefaultPluginErrorBoundary`。
- `presetTauri({ channel, windowIdKey, tauriEvent?, adapter?, logTag? })`：只追加 `channels.transport` 跨窗镜像参数，能力与皮肤仍由 `presetReact` 与宿主决定。
- `presetShadcn(config?)`：语义 token 状态皮肤与 `createShadcnToastCapability`。
- 统一导出 `createPresetCapabilities` / `createDownloadBlobCapability` / `createPickLocalFilesCapability` / `createShadcnToastCapability` / `defaultPluginSlots` / `shadcnPluginSlots` / `DefaultPluginErrorBoundary` / `pluginIconUrl` 系列；`defineHostApp` 已删除。

```ts
// 从 kit 根入口导入预设工厂与宿主内核入口
import {
// createFederationApp：声明式宿主内核
	createFederationApp,
// presetReact：Web 默认预设
	presetReact,
// presetTauri：桌面跨窗传输预设
	presetTauri,
// presetShadcn：shadcn/ui 状态皮肤与 Toast 预设
	presetShadcn,
// 类型：Tauri 多 WebView 投递适配器
	type PluginSyncBusTransport,
// 类型：通道同步消息
	type ChannelSyncMsg,
} from '@dnhyxc-ai/federation-kit';
// 多 WebView 全局投递适配器（桌面端注入；浏览器端可省略）
const adapter: PluginSyncBusTransport<ChannelSyncMsg> | undefined = undefined;
// 桌面端宿主：presetReact 保底能力，presetTauri 追加跨窗镜像，presetShadcn 覆盖皮肤
export const desktopApp = createFederationApp({
// 契约版本
	hostApiVersion: '1.0.0',
// 预设按数组顺序叠加：后者可覆盖前者同名字段
	presets: [
// Web 默认能力与默认插件页
		presetReact(),
// 桌面跨窗传输
		presetTauri({
// 跨窗频道名，须与桌面主窗一致
			channel: 'dnhyxc-mf-iframe',
// windowId 存储键
			windowIdKey: 'dnhyxc.mf.windowId',
// Tauri 事件名（可选）
			tauriEvent: 'mf-channel-sync',
// 多 WebView 投递适配器（可选）
			adapter,
// 跨窗排错日志标签
			logTag: 'hostChannelSync',
// 结束 presetTauri
		}),
// shadcn 皮肤预设（按需启用）
		presetShadcn(),
// 结束 presets
	],
// 生产模式开关
	prod: false,
// 验签公钥
	signaturePublicKey: import.meta.env.VITE_FEDERATION_PUBLIC_KEY,
// 清单地址
	registry: { url: '/plugin-registry.json' },
// 结束配置
});
```
