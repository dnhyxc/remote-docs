# CLI模板与通信演示 — 实现归档

> **状态**：已落地（工作区 `federation-v2`，`packages/federation-cli/templates/**` 与 `src/commands/{create,templates,demoRegistry}.ts`） | **日期**：2026-12-31（代码事实），2027-01-01（文档归档）
> **需求摘要**：`federation-cli create` 默认一次生成「宿主 + 5 个可信 MF Remote（React/Vue × 单页/多路由 + 类插件）+ 1 个不可信 iframe」共 7 个工程与 workspace 脚本，`dev:demo` 并行起 8 个进程（宿主 / 清单 / 6 子项目），宿主首页与 6 个子项目用各自专属通道把 8 类主子通信端到端演示出来，控制台按 `[mf-demo]` 过滤即可看到双向日志。
> **姊妹稿**：[联邦CLI与最小宿主](./联邦CLI与最小宿主.md)（CLI 命令层：`create` / `init` / `sign` / `types` / `emulator` / `check`）、[清单驱动通道桥与宿主种子](../mf-arch/18-清单驱动通道桥与宿主种子.md)（`channels.seeds` + `host.channelRelays` 内核权威）、[宿主声明式收口](./宿主声明式收口.md)（`apps/frontend` 对照层）、[声明式React绑定与预设](./声明式React绑定与预设.md)（`FederationAppProvider` / `PointSlot` / `PluginView`）；规划与选型见 [示例插件与通信演示](../ideas/plugins/示例插件与通信演示.md)、[微前端易用性优化](../ideas/plugins/微前端易用性优化.md)。
> **源码事实来源**：`packages/federation-cli/templates/{host-app,demo-remote,demo-vue,demo-react-routes,demo-vue-routes,demo-class-plugin,demo-iframe,demo-workspace}/**`、`packages/federation-cli/src/commands/demoRegistry.ts`、`packages/federation-cli/README.md`、`packages/federation-cli/test/cli.test.ts`。
> **注释口径**：本文所有 TS/TSX/JS 代码块每一行非空非纯花括号语句上方均有「做什么 + 为什么」的中文注释，覆盖 import / 类型 / 变量 / 参数 / return / 判断 / 循环 / 调用 / 对象属性；`__PROJECT_NAME__` / `__REMOTE_PORT__` 等 `__VAR__` 占位符为模板原样（由 CLI 的 `renderTemplate` 在生成期替换）；路径统一写项目内相对路径。

## 0. 读本文你将得到什么

- `create` 生成的 `host-app` 宿主模板目录结构与每层职责（`runtime/`、`host/`、`extensions/`、`capabilities/`、`theme/`、`enabled/`、`registry/`、`plugins/`、`sync/`）。
- 6 个示例子项目矩阵：端口、框架、内部路由、挂载契约（React 组件 / Vue `mount` / 类插件 `activate` / iframe `connectIframeHost`）。
- `scripts/dev-demo.mjs` 如何零依赖并行起 8 个进程，以及 `pnpm-workspace.yaml` 的工作区口径。
- 8 类通信的端到端演示：每工程专属通道、`commsProbe` 唯一观测台与日志契约、`userInfo` 宿主种子与只读约束、`hostAppearance` 6 主题 × 8 强调色与 iframe appearance、`channelMirror` 跨窗、`windowSync` 独立窗同步、`writeNotify` 写转主题、`HostPlugin` 类插件、子项目类插件 `FederationPlugin`。
- 两个多路由示例的 URL 子树路由（React `NavigationProvider` / Vue `createHostRouter`）与 iframe `connectIframeHost` 握手协议。
- 模板依赖约束：`@/federation` 门面单向依赖防 TDZ 的成因、约束与测试护栏。

---

## 一、功能概述

### 1.1 生成产物总览（7 工程 + workspace）

```text
<name>/
├── index.html / vite.config.ts / package.json / tsconfig*.json   # 宿主骨架（host-app 模板）
├── local-registry.json          # 6 条现签描述符（admission-v1）
├── .env.local / .federation/    # 开发公钥/清单地址、开发密钥（initDevEnvironment 产出）
├── pnpm-workspace.yaml          # demo-workspace 模板：packages: ['.', 'demo-apps/*']
├── scripts/dev-demo.mjs         # demo-workspace 模板：并行起 8 个进程
├── src/                         # 宿主源码（federation/ 适配层 + views/layout/theme/...）
└── demo-apps/
    ├── remote/                  # demoRemote    React 单页  8001
    ├── vue/                     # demoVue       Vue 单页    8003（createVueHostBridge）
    ├── react-routes/            # demoReactRoutes React 多路由 8005（URL 子树 3 页）
    ├── vue-routes/              # demoVueRoutes Vue 多路由   8007（vue-router 3 页）
    ├── class-plugin/            # demoClassPlugin 类插件    8011（FederationPlugin）
    └── iframe/                  # demoIframe    React 不可信 8009（connectIframeHost）
```

| 工程 | 模板目录 | 目标目录 | 描述符 id | 默认端口 | 框架 / 挂载契约 |
| --- | --- | --- | --- | --- | --- |
| 宿主 | `host-app` | `<name>/` | —（宿主本身） | 5173 | React 19 + Vite + react-router 7 + `createFederationApp` |
| React 单页 | `demo-remote` | `demo-apps/remote` | `demoRemote` | 8001 | `default` React 组件；`expose './DemoApp'` |
| Vue 单页 | `demo-vue` | `demo-apps/vue` | `demoVue` | 8003 | `default { mount }` + `createVueHostBridge`；`expose './VueApp'` |
| React 多路由 | `demo-react-routes` | `demo-apps/react-routes` | `demoReactRoutes` | 8005 | `default` React 组件；内部 state + URL 子树 3 页 |
| Vue 多路由 | `demo-vue-routes` | `demo-apps/vue-routes` | `demoVueRoutes` | 8007 | `default { mount }` + `createHostRouter(base)`；vue-router 3 页 |
| 类插件 | `demo-class-plugin` | `demo-apps/class-plugin` | `demoClassPlugin` | 8011 | `default` React 组件 + `activate/deactivate`（`FederationPlugin`） |
| 不可信 iframe | `demo-iframe` | `demo-apps/iframe` | `demoIframe` | 8009 | `connectIframeHost` + postMessage 桥；`trust: 'untrusted'` |
| workspace 脚本 | `demo-workspace` | `<name>/` 根 | — | — | `pnpm-workspace.yaml` + `scripts/dev-demo.mjs`（8 进程并行） |

> **口径说明**：CLI README 中的「七工程 workspace」= 宿主 + 6 个子项目；`demo-workspace` 只向宿主根写 `pnpm-workspace.yaml` 与 `scripts/dev-demo.mjs`，不额外创建一个工程。`dev:demo` 的 8 个进程 = 宿主 + 6 子项目 + 清单服务（`federation:emulator`）；清单地址 `http://127.0.0.1:6292/local-registry.json`。

### 1.2 本轮落地的模板内容清单

| 模板 | 关键文件 | 职责 |
| --- | --- | --- |
| `host-app` | `src/App.tsx`、`src/router/routes.tsx`、`src/layout/{index,Header}.tsx` | 幂等启动 + 受控 Router；`mergeRoutes` 给动态路由补 `/*`；壳层高度链下传 |
| `host-app` | `src/views/Home.tsx`、`views/{About,NotFound,Setting/Theme}.tsx` | 6 子项目入口 + 6 张通信卡片（下发 / 私有下发 / RPC）+ userInfo 卡片 + 扩展点槽 |
| `host-app` | `src/theme/hostAppearance.ts`、`ThemePanel.tsx`、`useHostAppearanceSelection.ts` | 6 主题 × 8 强调色唯一真源、WCAG 对比前景、持久化、iframe 快照采样 |
| `host-app` | `src/federation/runtime/index.ts`、`layoutRoutes.tsx`、`popoutRoutes.ts` | `createFederationApp` 装配（presets/channels/iframe/httpWrites/lifecycle）与路由工厂 |
| `host-app` | `src/federation/runtime/{channelMirror,writeNotify,windowSync,signingKey}.ts` | 跨窗镜像观测、HTTP 写转主题订阅、独立窗同步总线、签名公钥读取 |
| `host-app` | `src/federation/host/*` | `ExtensionPointSlot` / `useExtensionPointPage` / `hostPointPage` / `PluginHostPage` / `LayoutPluginPage` / `PluginPopoutPage` / `PluginPopoutShell` / `PluginErrorBoundary` / `PluginIcon` / `PluginPageShell` / `findAreaPlugin` |
| `host-app` | `src/federation/capabilities/*` | `toast` / `appFullscreen` / `pluginWindow` / `iframeAppearance` / `pickLocalFiles` / `speech` |
| `host-app` | `src/federation/{index,commsProbe,demoChannels}.ts` | 业务统一门面、唯一观测台、专属通道总表 |
| `host-app` | `src/federation/{enabled/prefs,registry/index,extensions/*,plugins/HostPlugin,sync/hostSyncBus}.ts` | 上架偏好覆盖表、清单读写、扩展点闭集、宿主类插件、跨窗同步总线 |
| `demo-remote` | `vite.config.ts`、`plugins/index.ts`、`src/{index.ts,DemoApp.tsx,demo/comms.ts}` | 可信 React Remote 模板基线（其余 4 个可信工程同构） |
| `demo-vue` / `demo-vue-routes` | `src/index.ts`（`mount`）、`src/bridge.ts`（`InjectionKey`）、`src/router/index.ts` | Vue `mount(el, bridge)` 契约 + `reactive(bridge)` 注入 |
| `demo-react-routes` | `src/router/NavigationContext.tsx`、`AppRouter.tsx` | 内部 state + `api.navigate` 写主站 URL 子树 |
| `demo-class-plugin` | `src/DemoClassPlugin.ts`、`src/index.ts`、`ClassPluginApp.tsx` | `abstract class FederationPlugin` 基类 + 单例 + 生命周期转发 |
| `demo-iframe` | `src/iframeHostClient.ts`、`applyHostAppearance.ts`、`demo/comms.ts` | `connectIframeHost` 握手、`channel/event/ui` RPC、外观快照落盘 |
| `demo-workspace` | `pnpm-workspace.yaml`、`scripts/dev-demo.mjs` | 工作区清单 + 8 进程并行启动 |

### 1.3 本轮解决的三个缺口

| 缺口 | 表现 | 解法 |
| --- | --- | --- |
| 示例之间互相串消息 | 旧版全部工程共用 `demo.ping` / `demo.pong`，一点按钮 6 个工程炸出几十条 | `demoChannels.ts` 每工程一套 `demo.<前缀>.{ping,pong,draft,ask,echo}`，`demoRegistry.ts` 用同构表生成清单白名单 |
| 一次点击日志十几条 | 共享通道 + 跨工程 seed 广播 + relay 广播 + 内核回声 | 私有回写走清单自带的 `draft → echo` relay；探针 `watchPlugins` 一次订阅、`replay:false`；`DEMO_VERBOSE=false` 默认静默内核轨迹 |
| 模板订错了看不清哪端打的日志 | 6 个工程同名 `comms.ts` | 统一 `[mf-demo] #序号 来源 way direction name [触发原因] payload`，`来源` 取 `host` 或清单 id |

---

## 二、实现方案

### 2.1 模板生成与通信演示架构图

```mermaid
flowchart TB
  subgraph Legend["图例"]
    L1["矩形：工程/模块 ✚ 本轮模板新增<br/>圆柱：生成物<br/>虚线：运行时通信"]
  end

  subgraph CLI["federation-cli create（命令层）"]
    Create["<b>runCreate</b><br/>━━━<br/>• 校验项目名/目标目录<br/>• 一份 TemplateVars 下发端口与频道<br/>• 汇总 written/skipped"]
    Tpl["<b>templates.ts</b><br/>━━━<br/>• resolveTemplateRoot 三位置<br/>• listTemplateFiles 枚举排序<br/>• __VAR__ 渲染 + 越界防护"]
    Reg["<b>demoRegistry.ts</b><br/>━━━<br/>• 6 条描述符闭集<br/>• 每工程专属 channels + relay<br/>• 开发私钥 admission-v1 现签"]
    Init["<b>initDevEnvironment</b><br/>━━━<br/>• 开发密钥 reuseKeys<br/>• .env.local / .gitignore<br/>• 空 local-registry.json"]
    Check["<b>runCheck / relayViolationStatic</b><br/>━━━<br/>• 3 条 relay 规则<br/>• 重复 channels / seed 校验"]
  end

  subgraph Gen["生成产物：7 工程 workspace"]
    Host["<b>host-app 宿主</b><br/>━━━<br/>• App.tsx 受控 Router + /* 通配<br/>• runtime/index.ts 装配<br/>• Home.tsx 6 张通信卡片<br/>• theme/hostAppearance 6×8"]
    Trusted["<b>5 个可信 Remote</b><br/>━━━<br/>• remote / vue<br/>• react-routes / vue-routes<br/>• class-plugin（FederationPlugin）"]
    Iframe["<b>不可信 iframe</b><br/>━━━<br/>• connectIframeHost 握手<br/>• postMessage RPC 桥"]
    WS["<b>demo-workspace</b><br/>━━━<br/>• pnpm-workspace.yaml<br/>• scripts/dev-demo.mjs 8 进程"]
    Artifacts[("<b>local-registry.json</b><br/>6 条 admission-v1 现签<br/>.env.local + .federation/*.pem")]
  end

  subgraph Runtime["运行时 8 类通信"]
    Probe["<b>commsProbe.ts</b><br/>━━━<br/>• watchPlugins 一次订阅<br/>• DEMO_VERBOSE 默认 false<br/>• [mf-demo] 统一日志契约"]
    Bus["<b>kit 内核</b><br/>━━━<br/>• channels.seeds + channelRelays<br/>• httpWrites → topics<br/>• attachIframeBridge / BroadcastChannel"]
  end

  Create -- "渲染宿主模板" --> Tpl
  Create -- "渲染 6 子项目 + workspace" --> Tpl
  Tpl -- "写入 7 工程" --> Host
  Tpl -- "写入" --> Trusted
  Tpl -- "写入" --> Iframe
  Tpl -- "写入根级脚本" --> WS
  Create -- "initDevEnvironment 生成密钥/env/空清单" --> Init
  Create -- "demo 且清单缺失时现签" --> Reg
  Reg -- "开发私钥签名写回" --> Artifacts
  Reg -- "runSign --check 自检" --> Check
  Create -- "dev:demo 并行 8 进程" --> WS
  Host -- "channels.set / request / watchPlugins" --> Bus
  Trusted -- "api.channel.set/on/request/handle" --> Bus
  Iframe -- "postMessage RPC（demo.iframe.*）" --> Bus
  Bus -- "订阅回调写日志" --> Probe
  Bus -- "专属通道闭环（虚线）" -.-> Trusted
  Bus -- "appearance 快照（虚线）" -.-> Iframe
```

**图内方法说明（本图出现的函数 / 脚本）**

| 方法 / 脚本 | 做什么 |
| --- | --- |
| `runCreate()` | `create` 入口：解析参数、渲染 7 工程模板、初始化开发环境、现签清单并自检、打印 `next` 指引 |
| `templates.ts` 四函数 | `resolveTemplateRoot` 定位模板根、`listTemplateFiles` 枚举、`targetFileName` 还原 `.gitignore`、`renderTemplate`/`readRenderedTemplate` 替换 `__VAR__` |
| `buildDemoRegistry()` | 按 `TemplateVars` 生成 6 条描述符，用开发私钥逐条 `signDescriptor`，拼出 `local-registry.json` 文本 |
| `initDevEnvironment()` | 生成或复用开发密钥、重写 `.env.local` 两项、把 `.federation/` 加进 `.gitignore`、缺失时写空清单 |
| `runCheck()` / `relayViolationStatic()` | 静态复跑 `relay` 三规则、查重复 channels、无权限却配 relay、seed 是否已声明 |
| `installDemoCommsProbe()` | `lifecycle.afterStart` 安装宿主侧观测订阅，返回单一取消函数 |
| `scripts/dev-demo.mjs` | 零依赖 `spawn` 并行 7 条 pnpm 命令，共 8 个进程，任一异常退出时 `SIGTERM` 全停 |
| `createFederationApp()` | kit 内核装配：presets、channels（seeds / transport）、iframe、httpWrites、capabilities、lifecycle |

**读图要点**：

- 端口与频道名**只有一份来源**：`runCreate` 组装的 `TemplateVars`，同时喂给宿主、6 个子项目（vite 端口 + `iframeHostClient` 频道）与 `buildDemoRegistry` 清单地址，避免「三处口径漂移」。
- 清单不是写死的：`create` 用刚生成的开发私钥现签，再调用 `runSign --check` 自检，失败即抛错终止，不留下半可用清单。
- 通信全部经 kit 内核：宿主模板只做「声明」——`channels.seeds`、`iframe.rpcHandlers`、`httpWrites`、`capabilities`，不手写桥接循环。

### 2.2 8 类通信与模板入口对照

| # | 方式 | 日志 `way` | 宿主模板位置 | 子项目模板位置 |
| --- | --- | --- | --- | --- |
| 1 | 每工程专属通道（下发 / 回写 / 私有草稿 / RPC / 回显） | `channel` / `rpc` | `federation/demoChannels.ts` 总表、`Home.tsx` `channels.set/plugin().set/request`、`runtime/index.ts` `channels.seeds`、`commsProbe.ts` `watchPlugins` + `handle` | 各工程 `src/demo/comms.ts` 的 `CHANNELS` + `api.channel.watch/on/handle/set/request` |
| 2 | 宿主数据主题（HTTP 写 → topic） | `topic` | `runtime/writeNotify.ts`、`runtime/index.ts` `httpWrites` + `hostHttp`、`channels.topics` | `simulateWrite()` → `api.http.post('/demo/records')`；`api.event.onTopic('demo.records')` |
| 3 | 插件内部事件与外观推送 | `event` | `capabilities.getAppearance` / `onAppearanceChange`、`PluginView` | `api.event.on('theme')`；iframe 收 `locale` / `appearance` |
| 4 | 扩展点命令与信号 | `point` | `extensions/catalog.ts`（点/槽/信号/命令）、`extensions/command.ts` | `api.callCommand('demo.read','demo.echo',arg)`；`useHostFeatures()` |
| 5 | iframe postMessage RPC 桥 | `iframe` | `runtime/index.ts` `iframe: { channel, rpcHandlers }` | `demo-iframe/src/iframeHostClient.ts` `connectIframeHost()` |
| 6 | 宿主跨窗镜像（BroadcastChannel） | `sync` | `channels.transport` + `runtime/channelMirror.ts`（`DEMO_VERBOSE` 打开才打印） | 开第二个宿主窗口自动产生，无需子项目代码 |
| 7 | 独立窗插件私有同步 | `window` | `capabilities.window` → `createPluginWindowApi`、`runtime/windowSync.ts` | `api.window?.sync.publish/subscribe` |
| 8 | 宿主能力直调（Toast / 全屏 / 选文件 / 朗读） | `capability` | `capabilities/toast`、`appFullscreen`、`pickLocalFiles`、`speech` | `api.ui.showToast()`；`api.window.sync.publish()` |

**日志契约（宿主 `demoLog` 与 6 个子项目 `log` 逐字同构）**：

```text
[mf-demo] #序号 来源 way direction name [触发原因] payload
```

| 字段 | 取值 | 说明 |
| --- | --- | --- |
| `序号` | 各工程内独立递增 | 同一工程内可对照消息先后，不同工程编号互不干扰 |
| `来源` | `host` 或 6 个清单 id | 控制台一眼看出哪个工程打印 |
| `way` | `channel` / `rpc` / `topic` / `event` / `point` / `iframe` / `sync` / `window` / `capability` | 8 类通信 |
| `direction` | `host→demoRemote`、`remote→host(private)` 等 | 方向 + 具体工程 |
| `触发原因` | `click:<按钮文案>`（1.2s 内）、`auto:kernel`、`auto:kernel-sync` 等 | `setDemoTrigger()` 标注用户动作 |
| `payload` | 原始信封 / hint | 不加工，便于对照 kit 文档 |

### 2.3 工程与端口矩阵（`--port` 等参数映射）

| CLI 参数 | 变量 | 默认值 | 落到哪里 |
| --- | --- | --- | --- |
| `--port` | `DEV_PORT` | 5173 | 宿主 `vite.config.ts` 的 `port`、`federation:emulator` 的 `--host-app` |
| `--registry-port` | `REGISTRY_PORT` | 6292 | `.env.local` 的 `VITE_FEDERATION_REGISTRY_URL`、宿主 `federation:emulator --port` |
| `--remote-port` | `REMOTE_PORT` | 8001 | `demo-remote` vite `port` + `base` + 清单 `entry` |
| `--vue-port` | `VUE_PORT` | 8003 | `demo-vue` vite `port` + 清单 `entry` |
| `--react-routes-port` | `REACT_ROUTES_PORT` | 8005 | `demo-react-routes` vite `port` + 清单 `entry` |
| `--vue-routes-port` | `VUE_ROUTES_PORT` | 8007 | `demo-vue-routes` vite `port` + 清单 `entry` |
| `--iframe-port` | `IFRAME_PORT` | 8009 | `demo-iframe` vite `port` + 清单 `entry` / `iframeUrl` |
| `--class-plugin-port` | `CLASS_PLUGIN_PORT` | 8011 | `demo-class-plugin` vite `port` + 清单 `entry` |
| `--iframe-channel` | `IFRAME_CHANNEL` | `dnhyxc-mf-iframe` | 宿主 `runtime/index.ts` 的 `iframe.channel` + `iframeHostClient.ts` 的 `CHANNEL` |
| `--template` | — | `host-app` | `resolveTemplateRoot(template)` |
| `--force` | — | `false` | 允许目标目录非空，仅补缺失文件；已有清单/密钥复用不换 |
| `--no-demo` | — | `false` | 跳过 6 子项目 + workspace + 现签，并删掉 `dev:demo` 脚本 |

---

## 三、改动点明细

按文件列出本轮（2026-12-29 → 2026-12-31）新增 / 修改点。表中「改动前」指 12-29 首版四命令 CLI 与旧 `apps/federation-demo`，『改动后』为当前源码事实。

| 文件 | 改动前 | 改动后 | 说明 |
| --- | --- | --- | --- |
| `packages/federation-cli/src/index.ts` | 只有 `parseArgs`；分发 `init/sign/types/emulator` 四命令 | 新增 `parseCreateArgs`（识别 `--cwd/--template/--port/.../--iframe-channel` 等 11 个有值 flag）+ `case 'create'` 把 `--no-demo`/`--force` 转布尔；`help` 增加 `create` 行与「--no-demo 只出宿主」说明 | 有值 flag 的取值不能被当成项目名，所以 `create` 单独解析位置参数 |
| `packages/federation-cli/src/commands/create.ts` | 仅生成宿主模板 + 固定两个示例 | `CreateOptions` 增加 9 个端口/频道/demo/force 字段；`resolvePackageVersions()` 读 CLI 自身与 kit 真实版本；`assertProjectName`/`assertTargetDir`/`exists`；`renderTemplateSet()`；`runCreate` 渲染宿主 + 6 子项目（`demo-apps/{remote,vue,react-routes,vue-routes,class-plugin,iframe}`）+ `demo-workspace` 到根；调用 `initDevEnvironment({ registryPort, reuseKeys: demo && registryExists })`；`demo && !registryExists` 时 `buildDemoRegistry` 现签 → 写 `local-registry.json` → `runSign --check` 自检，失败抛错；`--no-demo` 删 `dev:demo` | `--force` 语义定为「只补缺失文件、不覆盖已有代码/清单/密钥」；清单已存在时复用旧密钥避免旧签名作废 |
| `packages/federation-cli/src/commands/templates.ts` | 无（逻辑内嵌） | 新增 `TemplateVars`、`resolveTemplateRoot`（`../templates` / `templates` / `../../templates` 三位置）、`listTemplateFiles`（跳过 `.DS_Store` / `node_modules`，`sort()` 稳定顺序）、`targetFileName`（根级 `gitignore` → `.gitignore`）、`renderTemplate`（`__([A-Z0-9_]+)__`，未提供占位原样保留便于测试发现遗漏）、`readRenderedTemplate` | 模板目录与 CLI 代码解耦；未替换占位保留让测试能断言「产物无 `__X__` 残留」 |
| `packages/federation-cli/src/commands/demoRegistry.ts` | 无（描述符写死在测试/文档） | 新增 `DemoDescriptor`、`DEMO_CHANNEL_PREFIX`（6 工程前缀）、`demoChannels(id)`（5 用途 + `userInfo`）、`demoRelays(id)`（`draft → echo`）、`DEMO_PERMISSIONS`（7 项）、`trustedDescriptor(spec)`、`buildDemoRegistry(vars, privatePem)`（5 可信 + iframe，顺序 `demoRemote → demoVue → demoReactRoutes → demoVueRoutes → demoIframe → demoClassPlugin`，逐条 `signDescriptor` 加 `signatureScheme: 'admission-v1'`） | 授权字段与签名同源；改端口后重新 `create` 自动重签；`writes` 只给 `demoRemote`，其余给空数组避免并集重复 |
| `packages/federation-cli/src/commands/init.ts` | `runInit` 内联密钥/环境写入逻辑；`HOST_TEMPLATE` 用旧 `<FederationApp>` + `<ExtensionSlot>` | 抽出 `initDevEnvironment(cwd, { registryPort, reuseKeys })` 供 `create`/`init` 共用；`reuseKeys` 时读旧 pem 只算 `publicBase64` 不重写密钥；`.env.local` 过滤掉旧两项后重写；`.gitignore` 无 `.federation/` 才追加；`local-registry.json` 走 `writeIfMissing`；`HOST_TEMPLATE` 改用 `createFederationApp` + `FederationAppProvider` + `PointSlot` + `PluginRenderer` + `presetReact`；`SHADCN_APP_TEMPLATE` 改用 `presetShadcn({ toast: createShadcnToastCapability(toast) })`；新增 `SHADCN_HOST_TEMPLATE` 与 `SHADCN_VITE_SNIPPET` | 密钥与环境初始化只有一处实现；`init` 每次重生成密钥，`create --force` 复用旧密钥 |
| `packages/federation-cli/src/commands/check.ts` | 无 | 新增 `runCheck({registry, seeds, restricted})`：缺省读 `local-registry.json`、`PARSE_ERROR` 兜底、`declared` = 有 `event:channel` 权限插件的 `host.channels` 并集；`relayViolationStatic` 三规则（`relay-from-not-declared-by-plugin` / `relay-to-restricted` / `relay-to-not-declared`）；`duplicate-channels`；`relay-without-event-channel-permission`（并跳过三规则）；`--seeds` 校验 `host-channel-not-declared` / `host-channel-restricted`；问题打 stderr、`process.exitCode = 1`；全过输出 `check ok: N descriptors aligned` | 把运行期 `relayViolation` 同名规则前移到签名之前，原因字符串是 CLI 与 kit 之间唯一字符串契约 |
| `packages/federation-cli/test/cli.test.ts` | 4 个用例（AC9 / M4.2 / M4.3） | 新增 13 个用例：`create` 宿主骨架、`create` 默认 6 描述符与端口、`Link` 导航与 Tailwind token、主题跟随、`--no-demo`、非法项目名/未知模板、稳定 key、多路由刷新/扩展点态、标签类、shadcn 模板、类插件闭环、旧缓存偏好迁移；并对生成物做 import 图 DFS 环检测 | 断言点即验收清单（见 §5.3） |
| `templates/host-app/src/**` | 无 | React 19 + Vite + react-router 7 声明式宿主：`App.tsx`（`mergeRoutes` 补 `/*`）、`router/routes.tsx`、`layout/*`、`views/*`、`theme/hostAppearance.ts`（6 主题 + 8 强调色 + WCAG 对比 + `restoreHostAppearance`）、`federation/runtime/index.ts`（presetReact + presetShadcn + BroadcastChannel + seeds + iframe + httpWrites + lifecycle）、`federation/host/*`（5 种挂载形态容器）、`federation/capabilities/*`（toast/全屏/独立窗/选文件/朗读/iframeAppearance）、`federation/commsProbe.ts`、`demoChannels.ts`、`enabled/prefs.ts`、`registry/index.ts`、`extensions/*`、`plugins/HostPlugin.ts`、`sync/hostSyncBus.ts`、`federation/index.ts` 门面 | 与 `apps/frontend/src/federation` 分层同构但 Web-only（无 Tauri）；详情见 §4.4 |
| `templates/demo-remote|demo-vue|demo-react-routes|demo-vue-routes|demo-class-plugin/**` | 无 | 5 个可信子项目：各自 `vite.config.ts`（`manifest: true`、`base` 指向自身端口、React 单例、`dev.remoteHmr`）、`plugins/index.ts`（清 `.vite` 缓存 + 删 `min-maps`）、`src/index.ts`（`default` + `activate/deactivate`）、`src/demo/comms.ts`（同构日志与 7 类动作） | 只有 `PLUGIN_ID`、`CHANNELS`、框架胶水不同，便于横向对比 |
| `templates/demo-iframe/**` | 无 | 不可信 iframe：`vite.config.ts`（无 MF，`port = __IFRAME_PORT__`）、`src/iframeHostClient.ts`（`ready → init` 握手 + RPC 客户端）、`src/applyHostAppearance.ts`（`--demo-*` 白名单 + 指纹去重）、`src/demo/comms.ts`、`src/App.tsx` | 独立文档，靠 postMessage 与宿主通信；无 MF 构建 |
| `templates/demo-workspace/**` | 无 | `pnpm-workspace.yaml`（`packages: ['.', 'demo-apps/*']`）、`scripts/dev-demo.mjs`（7 条命令 8 进程并行） | 零新增依赖，只用 `node:child_process` |
| `templates/host-app/src/components/**`、`src/index.css`、`components.json` | 无 | shadcn 风格 `Button/Card/Badge/Toaster` + `Drawer/Tooltip`；`index.css` 是 `--demo-*` 唯一值源，Tailwind v4 `@theme inline` 映射语义类 | 7 个工程共用 `demo-hero/demo-panel/demo-stat/demo-btn/demo-badge/demo-hint` 六个 `@utility` |

---

## 四、功能实现逻辑

### 4.1 时序图：`create` 生成 7 工程与现签清单

```mermaid
sequenceDiagram
  participant Dev as 开发者
  participant CLI as index.ts
  participant Create as create.ts
  participant Tpl as templates.ts
  participant Init as init.ts
  participant Reg as demoRegistry.ts
  participant Check as check.ts

  Dev->>CLI: federation-cli create demo-host --port 5300
  CLI->>Create: parseCreateArgs() → runCreate(name, opts)
  Create->>Create: assertProjectName(NAME_RE)<br/>assertTargetDir(force)
  Note right of Create: 目标目录越界、非空且未 --force 直接拒绝
  Create->>Tpl: renderTemplateSet('host-app', <name>, vars)
  Note right of Tpl: resolveTemplateRoot 三位置兜底<br/>listTemplateFiles 排序，__VAR__ 渲染
  Create->>Tpl: renderTemplateSet('demo-remote', demo-apps/remote, vars)
  Create->>Tpl: 5 个可信 Remote + demo-iframe（同一份 vars）
  Create->>Tpl: renderTemplateSet('demo-workspace', <name>, vars)
  Note right of Create: 写 pnpm-workspace.yaml 与 scripts/dev-demo.mjs
  Create->>Init: initDevEnvironment(targetDir, { registryPort, reuseKeys })
  Init-->>Create: { publicBase64, registryUrl, privatePem, wroteRegistry }
  Note right of Init: reuseKeys=--force 且清单已存在，复用旧 pem<br/>否则生成新密钥，写 .env.local 两项
  alt demo 且清单原本不存在
    Create->>Reg: buildDemoRegistry(vars, privatePem)
    Reg-->>Create: local-registry.json 文本（6 条 admission-v1）
    Create->>Create: writeFile(local-registry.json)
    Create->>Check: runSign({ registry, publicKey: dev-public, check: true })
    Note right of Check: 验签失败 → 抛出终止异常，不留下半可用清单
  else 清单已存在（--force）
    Create-->>Create: 跳过现签，打印「已跳过清单」
  end
  Create-->>Dev: create ok: 生成 N 个文件 + next 指引（pnpm install / pnpm dev:demo）
```

**图内方法说明**

| 方法 | 做什么 |
| --- | --- |
| `parseCreateArgs()` | 跳过有值 flag 的取值，取第一个非 `--` token 作为项目名 |
| `assertProjectName()` | 只允许字母/数字开头，含 `._-`，拒绝 `..` 开头结尾的点号 |
| `assertTargetDir()` | 目标目录非空且未 `--force` 时抛错；`--force` 只补缺失文件 |
| `renderTemplateSet()` | 定位模板根 → 枚举排序 → 渲染 → 越界校验 → `writeIfMissing`，返回 `written/skipped` |
| `initDevEnvironment()` | 密钥、`.env.local`、`.gitignore`、空清单四项初始化 |
| `buildDemoRegistry()` | 6 条描述符 + 开发私钥现签 |
| `runSign({ check: true })` | 复用 `sign --check` 验签，失败转终止异常 |

### 4.2 时序图：`pnpm dev:demo` 8 进程与一次「私有下发」的端到端日志

```mermaid
sequenceDiagram
  participant Dev as 开发者
  participant Demo as dev-demo.mjs
  participant Host as 宿主 :5173
  participant Emu as 清单服务 :6292
  participant MT as demoRemote :8001
  participant Probe as commsProbe
  participant Kit as kit 内核

  Dev->>Demo: pnpm dev:demo
  Demo->>Host: spawn pnpm dev
  Demo->>MT: spawn pnpm --dir demo-apps/remote dev
  Demo->>Emu: spawn pnpm federation:emulator
  Note right of Demo: commands 数组 8 条 = 8 个进程<br/>任一子进程异常退出 → SIGTERM 全停
  Host->>Kit: createFederationApp(...).start()
  Kit->>Emu: fetch local-registry.json（校验 admission-v1）
  Kit->>MT: 拉 mf-manifest.json 并注册 remote
  MT->>Kit: activate(api) → setupDemoComms(api)
  Kit->>Probe: lifecycle.afterStart → installDemoCommsProbe()
  Note right of Probe: watchPlugins({ scope:'all', fromPlugin:true, replay:false })

  Dev->>Host: 点「私有下发」（demoRemote 卡片）
  Host->>Kit: channels.plugin('demoRemote').set('demo.remote.draft', data)
  Kit->>MT: 定向投递私有全名 demoRemote.demo.remote.draft
  MT-->>MT: log channel host→demoRemote(private)
  Kit->>Kit: 清单 channelRelays：draft → echo（宿主身份写）
  Kit->>MT: 专属 echo 通道推送
  MT-->>MT: log channel host→demoRemote(echo)
  Kit->>Probe: watchPlugins 回调 → demoLog channel remote→host(private)
  Probe-->>Dev: [mf-demo] #n host channel remote→host(private) ... [click:demoRemote · 私有下发]
```

**图内方法说明**

| 方法 | 做什么 |
| --- | --- |
| `dev-demo.mjs` | `spawn` 7 条 pnpm 命令并行启动，`SIGINT/SIGTERM` 时统一 `SIGTERM` 子进程 |
| `installDemoCommsProbe()` | 订阅全部专属通道 + 6 个 `ask` RPC handler + 独立窗同步 + 可选跨窗镜像 |
| `channels.plugin(id).set()` | 宿主以插件私有全名定向下发，不广播给其它工程 |
| `channelRelays` | 清单自描述转发契约，内核 `deriveChannelBridgePlan` 自动安装，模板零手写桥 |
| `setDemoTrigger()` / `triggerLabel()` | 1.2s 内的用户点击标成 `click:<文案>`，内核自动行为标 `auto:kernel` |

### 4.3 时序图：iframe 握手、外观快照与 `userInfo` 只读

```mermaid
sequenceDiagram
  participant Host as 宿主 :5173
  participant Kit as attachIframeBridge
  participant Ifr as demo-iframe :8009
  participant UIB as userInfo 通道

  Host->>Kit: 路由 /demo-iframe → PluginView 渲染沙箱
  Kit->>Ifr: iframe load
  Ifr->>Host: postMessage { type:'ready', pluginId:'demoIframe' }
  Kit-->>Ifr: { type:'init', plugin, theme, locale, appearance }
  Note right of Kit: appearance = getAppearance() 采样<br/>theme / darkClass / cssVars（已解析、无 var(）
  Ifr->>Ifr: applyHostAppearance(appearance) 写 :root 与 .dark
  Ifr->>Kit: rpc channel.on / handle / channel.request
  Host->>Kit: 切主题（Header 或 /setting/theme）
  Kit-->>Ifr: { type:'appearance', appearance }
  Ifr->>Ifr: 指纹去重后仅变化时落盘并打日志
  Host->>UIB: channels.seeds.userInfo() 写入快照（去掉 access_token）
  UIB-->>Ifr: 订阅即回放当前快照（只读）
  Ifr->>UIB: channel.set('userInfo', data)
  UIB-->>Ifr: CHANNEL_DENIED（宿主持有所有权）
```

**图内方法说明**

| 方法 | 做什么 |
| --- | --- |
| `connectIframeHost()` | 400ms 间隔发 `ready` 直到收到 `init`（25 次超时），构建 `api.channel/event/ui` RPC 客户端 |
| `readHostAppearance()` | 从 `:root` 计算样式采样白名单变量，过滤空值与 `var(` 断链，生成 `HostIframeAppearance` |
| `applyHostAppearance()`（iframe 侧） | 只接受 `--demo-*` 白名单，指纹去重，写 `:root`/`body` 与 `.dark` |
| `channels.seeds.userInfo` | 宿主私有数据生产者，启动时写入；子项目 `watch` 立即回放，写入被 `CHANNEL_DENIED` 拒绝 |

### 4.4 宿主模板完整实现代码（逐行中文注释）

#### 4.4.1 `templates/host-app/src/federation/demoChannels.ts` — 专属通道总表（模板侧唯一事实来源）

```ts
// 每个示例工程一套专属通道：主项目与某个子项目的通信只在两者之间闭环，
// 不会像旧版共用 demo.ping / demo.pong 那样一点按钮就牵连全部工程。
// 这张表是模板侧唯一事实来源，Home.tsx / commsProbe.ts 都从这里取名字；
// CLI 的 src/commands/demoRegistry.ts 用同构表生成 local-registry.json 的
// host.channels 与 host.channelRelays（私有 draft → 公开 echo），运行时由 kit 自动推导安装。
export type DemoChannelSet = {
	// 清单 id，同时是私有通道全名前缀
	id: string;
	// 首页通信卡片标题
	label: string;
	// 卡片右上角的框架徽章
	badge: string;
	// 清单 routePath，首页导航卡片与通信卡片共用
	route: string;
	// 导航卡片的一行挂载方式说明
	desc: string;
	// 主项目 → 子项目：公开下发（子项目 channel.on 订阅）
	ping: string;
	// 子项目 → 主项目：公开回写（宿主 channels.watchPlugins 订阅）
	pong: string;
	// 私有草稿：scope:'plugin' 时宿主拼成 <id>.<draft>
	draft: string;
	// RPC：主项目与子项目各注册同名 handler，靠 to 定向区分响应方
	ask: string;
	// 宿主 watch 回显：由 channels.set 写入（from='host'），只有本工程订阅
	echo: string;
};

/** 通道名固定为 demo.<前缀>.<用途>，与清单白名单、桥规则逐字对齐 */
const set = (
	// 清单 id
	id: string,
	// 卡片标题
	label: string,
	// 框架徽章
	badge: string,
	// 通道前缀，展开成 5 个通道名
	prefix: string,
	// 清单 routePath
	route: string,
	// 导航说明
	desc: string,
): DemoChannelSet => ({
	// 清单 id
	id,
	// 卡片标题
	label,
	// 框架徽章
	badge,
	// 清单 routePath
	route,
	// 导航说明
	desc,
	// 公开下发通道：主 → 子
	ping: `demo.${prefix}.ping`,
	// 公开回写通道：子 → 主
	pong: `demo.${prefix}.pong`,
	// 私有草稿通道：子 → 主，宿主 relay 成 echo
	draft: `demo.${prefix}.draft`,
	// RPC 通道：双向问答
	ask: `demo.${prefix}.ask`,
	// 回显通道：宿主写入，只有本工程订阅
	echo: `demo.${prefix}.echo`,
});

/** 6 个示例工程各占一组，通道名两两不交 */
export const DEMO_CHANNEL_SETS: readonly DemoChannelSet[] = [
	set(
		// React 单页：清单 id
		'demoRemote',
		// 卡片标题
		'React 单页',
		// 徽章
		'React · MF',
		// 通道前缀
		'remote',
		// 路由
		'/demo-remote',
		// 挂载说明
		'可信 Remote 单页挂载',
	),
	set('demoVue', 'Vue 单页', 'Vue · MF', 'vue', '/demo-vue', 'createVueHostBridge 挂载'),
	set(
		// React 多路由：清单 id
		'demoReactRoutes',
		// 卡片标题
		'React 多路由',
		// 徽章
		'React · 子树路由',
		// 通道前缀
		'reactRoutes',
		// 路由
		'/demo-react-routes',
		// 挂载说明
		'内部 3 页写在主站 URL，刷新可保持',
	),
	set(
		// Vue 多路由：清单 id
		'demoVueRoutes',
		// 卡片标题
		'Vue 多路由',
		// 徽章
		'Vue · 子树路由',
		// 通道前缀
		'vueRoutes',
		// 路由
		'/demo-vue-routes',
		// 挂载说明
		'vue-router 内部 3 页',
	),
	set(
		// 不可信 iframe：清单 id
		'demoIframe',
		// 卡片标题
		'不可信 iframe',
		// 徽章
		'postMessage',
		// 通道前缀
		'iframe',
		// 路由
		'/demo-iframe',
		// 挂载说明
		'独立文档 + RPC 桥',
	),
	set(
		// 类插件：清单 id
		'demoClassPlugin',
		// 卡片标题
		'类插件',
		// 徽章
		'Class · MF',
		// 通道前缀
		'classPlugin',
		// 路由
		'/demo-class-plugin',
		// 挂载说明
		'FederationPlugin 类生命周期',
	),
];

/** 宿主主动下发、子项目只读的共享快照；对齐 apps/frontend 的 userInfo 通道 */
export const USER_INFO_CHANNEL = 'userInfo';

/** 全部专属通道 + 共享只读 userInfo，供探针订阅与测试护栏核对 */
export const DEMO_CHANNEL_NAMES: readonly string[] = [
	// 展开 6 工程 × 5 用途 = 30 个专属通道
	...DEMO_CHANNEL_SETS.flatMap((s) => [s.ping, s.pong, s.draft, s.ask, s.echo]),
	// 追加共享只读通道
	USER_INFO_CHANNEL,
];

/** 按清单 id 取该工程的整套通道；未知 id 直接报错，避免模板里写错前缀 */
export function channelsOf(id: string): DemoChannelSet {
	// 在总表里按 id 查
	const found = DEMO_CHANNEL_SETS.find((s) => s.id === id);
	// 未知 id 立即抛错，模板写错前缀时在开发期暴露
	if (!found) throw new Error(`UNKNOWN_DEMO_ID: ${id}`);
	// 返回该工程的整套通道
	return found;
}

/** 私有全名 <id>.demo.<前缀>.draft 与公开短名一样以 .draft 结尾 */
export function isPrivateDraft(name: string): boolean {
	// 用后缀判断，避免探针再维护一份 id 列表
	return name.endsWith('.draft');
}
```

#### 4.4.2 `templates/host-app/src/federation/commsProbe.ts` — 唯一观测台

```ts
// 对应 §4.4 步骤 5 / 决策 D1-B。把 8 类通信的宿主侧订阅收进一个可卸载探针
// 约束：本模块在 createFederationApp 装配期被 runtime/index.ts 导入，绝不能反向
// 依赖 @/federation 统一门面，否则形成
// runtime → commsProbe → federation/index → runtime 的 ESM 环，
// 使 index.ts 顶层读取 federationApp 时命中 TDZ，宿主白屏。
// 因此这里直接用 kit 模块级 channels / topics；它们自动进入当前宿主。
import { channels } from '@dnhyxc-ai/federation-kit';
import { DEMO_CHANNEL_SETS, isPrivateDraft } from '@/federation/demoChannels';
import { subscribeHostChannelMirror } from '@/federation/runtime/channelMirror';
import { subscribeWindowMessages } from '@/federation/runtime/windowSync';

// 日志契约：与 6 个子项目的 log 出口逐字同构，仅 SOURCE 不同
// [mf-demo] #序号 来源 way direction name [触发原因] payload
// 这样控制台既能按 [mf-demo] 过滤，又能一眼看出「哪个工程打印 / 什么动作触发」
const SOURCE = 'host';
// 宿主内独立递增的日志序号
let seq = 0;
// 最近一次用户点击，用于把同批日志标成 click:xxx
let trigger: { label: string; at: number } | undefined;

// 默认精简：只打印「发送端 + 接收端」的业务日志，不打印内核内部轨迹
// （BroadcastChannel 跨窗镜像、能力门闩 trace）。要看内核细节时改成 true。
export const DEMO_VERBOSE = false;

/** 视图按钮在发起通信前调用，同批内核回声日志都会带上这个用户动作 */
export function setDemoTrigger(label: string): void {
	// 记录按钮文案与时间戳
	trigger = { label, at: Date.now() };
}

// 显式触发原因（内核自动行为）的类型
export type DemoLogMeta = { trigger?: string };

function triggerLabel(meta?: DemoLogMeta): string {
	// 显式标注（内核自动行为）优先
	if (meta?.trigger) return meta.trigger;
	// 1.2s 内的最近一次点击视为本批日志的触发源
	if (trigger && Date.now() - trigger.at < 1200) return `click:${trigger.label}`;
	// 没有用户动作则是内核自动推送（订阅快照、桥接回声等）
	return 'auto:kernel';
}

// 对应 §4.4 步骤 5。统一日志出口，控制台可按 [mf-demo] 过滤，方式与方向一眼可辨
export function demoLog(
	// 8 类之一：channel / topic / event / point / iframe / sync / window / capability
	way: string,
	// host→remote 或 remote→host，私有回写追加 (private) 后缀
	direction: string,
	// 专属通道名、RPC 名或主题名
	name: string,
	// 原始信封或 hint，不做加工以便对照 kit 文档
	payload: unknown,
	// 可选：显式标注触发原因，覆盖「最近点击」推断
	meta?: DemoLogMeta,
	// 无返回值，只写控制台
): void {
	// 只用一个 console.log，后续接面板或采样时只改这里
	console.log(
		// 固定前缀 + 递增序号 + 来源工程
		`[mf-demo] #${++seq} ${SOURCE}`,
		// 通信方式
		way,
		// 方向
		direction,
		// 通道 / 主题名
		name,
		// 方括号里的触发原因
		`[${triggerLabel(meta)}]`,
		// 原始载荷
		payload,
	);
}

// 5 个可信 Remote 的清单 id；测试与宿主首页共用这份闭集
export const TRUSTED_DEMO_IDS = [
	// React 单页
	'demoRemote',
	// Vue 单页
	'demoVue',
	// React 多路由
	'demoReactRoutes',
	// Vue 多路由
	'demoVueRoutes',
	// 类插件
	'demoClassPlugin',
] as const;

// 探针的单一取消函数，供 disposeAllPlugins / onDisposeHost 释放
let disposeProbe: (() => void) | undefined;

// 对应 §4.4 步骤 5。安装宿主侧全部观测订阅，返回单一取消函数供 afterStart/onDisposeHost 共用
export function installDemoCommsProbe(): () => void {
	// 重复安装先释放，StrictMode 或 rebind 不会叠加订阅
	disposeProbe?.();
	// ① 一次订阅全部工程的专属通道（公开短名 + 私有全名）。
	// watchPlugins 直接按每个描述符的 host.channels 求并集，
	// 不需要像旧版那样逐 id 手拼 demo.draft，也不会漏掉某个工程。
	// fromPlugin 丢掉宿主自己写下的快照与 echo；replay:false 避免启动回放刷屏。
	const offChannels = channels.watchPlugins(
		// 收到任意专属通道的插件消息时统一打日志
		(envelope) => {
			// 私有全名 <id>.demo.<前缀>.draft 与公开短名一样以 .draft 结尾
			const direction = isPrivateDraft(envelope.channel)
				? 'remote→host(private)'
				: 'remote→host';
			// 记录一条 channel 日志
			demoLog('channel', direction, envelope.channel, envelope);
		},
		// 只要插件发的消息、不回放、覆盖全部 id
		{ fromPlugin: true, replay: false, scope: 'all' },
	);
	// ② RPC：每个工程都有一套专属 ask，主项目与子项目各注册同名 handler，
	// 靠 to 定向区分响应方。这里只回答「子项目 → 主项目」的请求。
	const offHandles = DEMO_CHANNEL_SETS.map((s) =>
		// 为每个工程注册 ask 的宿主侧 handler
		channels.handle(s.ask, (envelope) => {
			// handle 的返回值由通道 RPC 回传给发起方
			demoLog('rpc', 'remote→host', s.ask, envelope.data);
			// 避免结构化克隆失败，只回基础类型组成的对象
			return { ok: true, at: Date.now() };
		}),
	);
	// ③ 主题与写入通知由内核按 httpWrites 自动装配，探针不重复订阅
	// ④ 独立窗私有同步：api.window.sync.publish 的消息在宿主侧回显
	const offWindow = subscribeWindowMessages((msg) => {
		// 记录一条 window 日志
		demoLog('window', 'remote→host(sync)', String(msg.type), msg);
	});
	// ⑤ 跨窗镜像与能力门闩轨迹属于内核内部细节，默认静默；
	// 打开 DEMO_VERBOSE 才逐条打印，避免一次点击被 BroadcastChannel 回声淹没。
	const offMirror = DEMO_VERBOSE
		? // 打开时订阅 BroadcastChannel 镜像并标成内核自动同步
			subscribeHostChannelMirror((msg) => {
				demoLog('sync', 'host↔window', 'channelSync', msg, {
					trigger: 'auto:kernel-sync',
				});
			})
		: undefined;
	// 打开 verbose 时额外打印一次能力门闩 trace 快照
	if (DEMO_VERBOSE) {
		demoLog('capability', 'host', 'trace', channels.trace());
	}
	// 把所有取消函数收成数组，卸载时一次释放，防止 StrictMode 重复挂载叠加监听
	const offs = [offChannels, ...offHandles, offWindow, offMirror].filter(
		// 过滤掉未安装的可选项（offMirror 为 undefined）
		(off): off is () => void => typeof off === 'function',
	);
	// 返回单一取消函数，供 lifecycle.onDisposeHost 与 React effect 共用
	const dispose = () => {
		// 句柄返回的退订已绑在本实例上
		for (const off of offs) off();
		// 只清理指向自己的全局引用，避免误清新实例
		if (disposeProbe === dispose) disposeProbe = undefined;
	};
	// 记录当前实例的取消函数
	disposeProbe = dispose;
	// 交给 lifecycle.onDisposeHost 保存
	return dispose;
}

/** 登出或全局回收时由 disposeAllPlugins 调用 */
export function disposeDemoCommsProbe(): void {
	// 释放当前探针
	disposeProbe?.();
	// 清空引用
	disposeProbe = undefined;
}
```

#### 4.4.3 `templates/host-app/src/federation/runtime/index.ts` — 宿主声明式装配（核心）

```ts
// 与 apps/frontend/src/federation/runtime/index.ts 同构的 Web-only 装配：
// createFederationApp 声明式收口 presetReact、channels、routes、capabilities、lifecycle。
import {
	// 宿主侧通道门面（set / watch / watchPlugins / seeds / restricted）
	channels,
	// 声明式宿主唯一入口
	createFederationApp,
	// kit 默认 Host 主题变量正则，用于派生 styleIsolation 保护规则
	DEFAULT_HOST_THEME_CUSTOM_PROP,
	// React 预设：默认 capabilities / 路由 / 桥接
	presetReact,
	// shadcn 预设：替换 Toast 能力为宿主自己的 sonner
	presetShadcn,
	// HTTP 能力类型
	type HostHttpClient,
	// 语言类型
	type HostLocale,
	// 插件描述符类型
	type PluginDescriptor,
	// 朗读能力类型
	type PluginSpeechApi,
	// 独立窗能力类型
	type PluginWindowApi,
	// 扩展点状态回收
	disposePointState,
} from '@dnhyxc-ai/federation-kit';
import {
	// 统一日志出口
	demoLog,
	// 探针卸载
	disposeDemoCommsProbe,
	// 探针安装
	installDemoCommsProbe,
} from '@/federation/commsProbe';
import { hostToast } from '@/federation/capabilities/toast';
import {
	// 读取 kit 原生外观快照
	readHostIframeAppearance,
	// 读取宿主当前明暗（供 capabilities.getTheme）
	readHostChromeTheme,
} from '@/federation/capabilities/iframeAppearance';
// 宿主选本地文件能力
import { pickLocalFilesForPlugins } from '@/federation/capabilities/pickLocalFiles';
import {
	// 独立窗能力工厂
	createPluginWindowApi,
	// 独立窗回收
	disposePluginWindow,
} from '@/federation/capabilities/pluginWindow';
import { createSpeechApi } from '@/federation/capabilities/speech';
import {
	// 偏好是否加载完成
	arePluginEnabledPrefsReady,
	// 拉取偏好
	ensurePluginEnabledPrefsLoaded,
	// 读单个插件启用态
	getPluginEnabledPref,
	// 写单个插件启用态
	setPluginEnabledPref,
} from '@/federation/enabled/prefs';
import { DEMO_CHANNEL_SETS, USER_INFO_CHANNEL } from '@/federation/demoChannels';
import { installPointCommands } from '@/federation/extensions/command';
import { extensionDefinitions, extensionStacks } from '@/federation/extensions';
import { disposeHostPlugins, installHostPlugins } from '@/federation/plugins/HostPlugin';
import { PLUGIN_REGISTRY_CACHE_KEY } from '@/federation/registry/cacheKey';
import { findRegistryClash } from '@/federation/registry';
import {
	// 布局闭集
	LAYOUTS,
	// 布局路由工厂
	createLayoutRoute,
	// 布局页组件
	layoutPage,
} from '@/federation/runtime/layoutRoutes';
import { createPopoutRoute, popoutPage } from '@/federation/runtime/popoutRoutes';
import {
	// HTTP 写通知
	notifyHttpMutation,
	// 订阅回填
	setHttpMutationListener,
} from '@/federation/runtime/writeNotify';
import {
	// 独立窗同步发布
	publishWindowMessage,
	// 独立窗同步订阅
	subscribeWindowMessages,
} from '@/federation/runtime/windowSync';
import {
	// 采样宿主外观快照
	readHostAppearance,
	// 外观变化订阅
	subscribeHostAppearance,
} from '@/theme/hostAppearance';

/** 单插件卸载：清门闩、事件、主题、通道监听与 RPC 处理器 */
function disposePlugin(pluginId: string): void {
	// 释放通道监听与私有全名所有权
	channels.releasePlugin(pluginId);
	// 回收扩展点状态
	disposePointState(pluginId);
	// 回收独立窗
	disposePluginWindow(pluginId);
}

/** 登出宿主级回收：扩展点状态、类插件、观测台；桥订阅由 kit 统一回收 */
function disposeAllPlugins(): void {
	// '*' 表示回收全部插件的扩展点状态
	disposePointState('*');
	// 逆序回收宿主类插件
	disposeHostPlugins();
	// 卸载观测台
	disposeDemoCommsProbe();
}

/** 读宿主主题，供 capabilities.getTheme 使用 */
function readTheme(): 'light' | 'dark' {
	// 以 html.dark 类为唯一事实来源
	return readHostChromeTheme();
}

/** demo 级 HTTP 能力：成功写交给 writeNotify 转主题，不依赖真实后端 */
const hostHttp: HostHttpClient = {
	// GET 直接回显，不触发写通知
	get: async <T = unknown>(url: string): Promise<T> =>
		({ ok: true, url }) as unknown as T,
	post: async <T = unknown>(url: string, body?: unknown): Promise<T> => {
		// 伪响应体
		const data = { ok: true, url, body };
		// 命中清单 host.writes 后由内核 publishHostTopic 叫醒子项目
		notifyHttpMutation({ method: 'POST', path: url, body, data });
		// 记一条 topic 日志，方向是「远端写 → 宿主」
		demoLog('topic', 'remote→host(write)', url, data);
		// 把伪响应返回给插件
		return data as unknown as T;
	},
	put: async <T = unknown>(url: string, body?: unknown): Promise<T> => {
		// 伪响应体
		const data = { ok: true, url, body };
		// PUT 同样触发写通知
		notifyHttpMutation({ method: 'PUT', path: url, body, data });
		// 返回伪响应
		return data as unknown as T;
	},
	delete: async <T = unknown>(url: string): Promise<T> => {
		// 伪响应体
		const data = { ok: true, url };
		// DELETE 同样触发写通知
		notifyHttpMutation({ method: 'DELETE', path: url, data });
		// 返回伪响应
		return data as unknown as T;
	},
};

/** 与 apps/frontend 的 kit 文案表同构的最小翻译 */
const KIT_MESSAGES: Record<string, string> = {
	// 插件下架提示
	'plugins.host.delisted': '该插件已下架',
	// 加载失败提示
	'plugins.host.loadFailed': '插件加载失败：{id}',
	// 加载中提示
	'plugins.host.loading': '加载中…',
};

/** 全局唯一宿主句柄：公钥与清单地址由 federation-cli create/init 写入 .env.local */
export const federationApp = createFederationApp({
	// 插件 hostApiRange 必须覆盖此版本
	hostApiVersion: import.meta.env.VITE_HOST_API_VERSION?.trim() || '1.0.0',
	// 透传 Vite 生产标记
	prod: import.meta.env.PROD,
	// 验签公钥缺失时插件会被全部拒载，admission-v1 始终强制开启
	signaturePublicKey: import.meta.env.VITE_FEDERATION_SIGNATURE_PUBLIC_KEY,
	// 本地开发清单由 federation-cli emulator 托管在 __REGISTRY_PORT__ 端口
	registry: {
		// 清单地址来自 .env.local
		url: import.meta.env.VITE_FEDERATION_REGISTRY_URL,
		// 内存 / localStorage 缓存键，按宿主名隔离
		cacheKey: PLUGIN_REGISTRY_CACHE_KEY,
	},
	// Web-only 预设：默认能力与状态皮肤；不接入任何桌面端预设
	presets: [
		// React 运行时与默认能力
		presetReact(),
		// shadcn 皮肤并把 Toast 换成宿主 sonner 实现
		presetShadcn({ toast: hostToast }),
	],
	// 生成的宿主可能落在任意目录（非 /apps/frontend），显式给样式隔离指明宿主源码根，
	// 避免宿主 index.css 的 :root token 被 Remote 挂载期误认领到 [data-mf-style-realm]；
	// 同时在 kit 默认 Host 主题变量基础上保护 --demo-*
	styleIsolation: {
		// 宿主 Vite 根标记，按项目名区分
		hostViteRootMarker: '/__PROJECT_NAME__/src',
		// 主题变量保护正则：kit 默认变量 + 全部 --demo-* 变量
		themePropPattern: new RegExp(
			`${DEFAULT_HOST_THEME_CUSTOM_PROP.source}|--demo-[a-z0-9-]+`,
			'i',
		),
	},
	extensionPoints: {
		// 扩展点闭集来自 extensions/catalog.ts
		definitions: extensionDefinitions,
		// 槽位叠放规则
		stacks: extensionStacks,
	},
	// 账号级上架偏好：模板默认用 localStorage，接后端时只改 enabled/prefs.ts
	enabledStore: {
		// 同步读启用态
		get: getPluginEnabledPref,
		// 写启用态
		set: setPluginEnabledPref,
		// 异步拉取偏好
		load: ensurePluginEnabledPrefsLoaded,
		// 偏好是否就绪
		isReady: arePluginEnabledPrefsReady,
	},
	// 宿主皮肤：布局闭集、布局页、独立窗页与路由工厂（对齐 frontend/runtime）
	routes: {
		// 布局闭集，只有写在这里的 layout 会被注入
		layouts: LAYOUTS,
		// 布局整页组件
		layoutPage,
		// 布局路由工厂
		createLayoutRoute,
		// 独立窗页组件
		popoutPage,
		// 独立窗路由工厂
		createPopoutRoute,
	},
	// 第 2 类通信：成功写 → 主题提示
	httpWrites: { subscribe: setHttpMutationListener },
	// 通道一组：受限名单与宿主私有数据生产者；transport 仅用 BroadcastChannel（Web）
	channels: {
		// 受限通道名单：命中者一律拒绝读写。getUserInfo 是硬禁止示例；
		// 不要把 userInfo 放进来，否则子项目即使声明并订阅也收不到宿主下发。
		restricted: ['getUserInfo'],
		// Web 跨窗镜像：BroadcastChannel 频道，不接入桌面端事件适配器
		transport: {
			// 跨窗镜像频道名，与 channelMirror.ts 逐字一致
			channel: '__PROJECT_NAME__-host-channel-v1',
			// 窗口 id 的 localStorage 键
			windowIdKey: '__PROJECT_NAME__.host_channel_window_id',
			// 内核 trace 日志标签
			logTag: 'channelSync',
		},
		/**
		 * 宿主私有数据生产者：主项目在子项目加载时主动下发的启动快照。
		 * key 必须是已签名清单 host.channels 里声明过的公开短名，且不要给 userInfo
		 * 配 host.channelRelays——转发以内核 host 身份写公开通道，会覆盖宿主快照。
		 */
		seeds: {
			// userInfo：宿主启动即写入的只读快照
			[USER_INFO_CHANNEL]: () => {
				// 优先读真实登录缓存
				const userInfo = localStorage.getItem('userInfo');
				// 有缓存则裁剪敏感字段后下发
				if (userInfo) {
					// 解析失败时回落空对象
					const data = JSON.parse(userInfo) || {};
					// 去掉 access_token，避免令牌进入子项目可读通道
					delete data.access_token;
					// 返回裁剪后的用户信息
					return data;
				}
				// 生成宿主默认没有登录态，给一份演示快照，子项目挂载即可读到
				return { id: 1, username: 'demo-host' };
			},
			// 每工程专属 ping 也给一份启动种子，子项目 watch 挂载即可读到
			...Object.fromEntries(
				// 按工程通道总表逐条生成 seed 生产者
				DEMO_CHANNEL_SETS.map((set) => [
					// seed key 取公开短名 ping
					set.ping,
					// 返回一份带来源标记的演示数据
					() => ({ at: Date.now(), source: 'host-seed', list: [1, 2, 3] }),
				]),
			),
		},
	},
	// 第 5 类通信：与子项目 connectIframeHost 的频道名逐字一致
	iframe: {
		// postMessage 频道名由 --iframe-channel 下发
		channel: '__IFRAME_CHANNEL__',
		rpcHandlers: {
			// 演示 iframe 主动调用宿主 RPC
			'demo.echo': (bridge, args) => {
				// 记录 iframe→host 的 RPC 日志
				demoLog('iframe', 'iframe→host(rpc)', 'demo.echo', args);
				// 回传调用方 pluginId 与原始参数
				return { ok: true, pluginId: bridge.plugin.id, args };
			},
		},
	},
	// kit 自身文案走宿主字典
	i18n: {
		translate: (key, params) =>
			// 查字典，未命中时原样返回 key
			(KIT_MESSAGES[key] ?? key).replace(/\{(\w+)\}/g, (_, name: string) =>
				// 用 params 替换 {占位}
				String(params?.[name] ?? ''),
			),
	},
	capabilities: {
		// 宿主当前明暗
		getTheme: readTheme,
		// 生成宿主固定 zh-CN，接产品时替换为 i18n 实例
		getLocale: (): HostLocale => 'zh-CN',
		// kit 原生外观快照：iframe 握手 init 时下发 theme/darkClass/cssVars
		getAppearance: () => readHostAppearance(),
		// 主题色 / 强调色变化时推送新快照，同时驱动 PluginView 的 theme 热推
		onAppearanceChange: subscribeHostAppearance,
		// <FederationAppProvider> 创建受控 Router 后会覆盖这里
		navigate: (to) => window.location.assign(to),
		// Toast 能力
		toast: hostToast,
		// HTTP 能力
		http: hostHttp,
		// 按插件 entry 声明生成受限 origin 白名单
		httpAllowedOrigins: (plugin) => {
			// 始终放行相对路径
			const allowed = ['/'];
			try {
				// 追加插件自身 entry 的 origin
				allowed.push(new URL(plugin.entry).origin);
			} catch {
				// 非法 entry 由 verifyPlugin 拒绝，这里不额外放行
			}
			// 返回白名单
			return allowed;
		},
		// 第 7 类通信：ui:window 权限通过时挂到 api.window（Web window.open）
		window: (plugin: PluginDescriptor): PluginWindowApi =>
			createPluginWindowApi(plugin),
		// 选本地文件能力
		pickLocalFiles: pickLocalFilesForPlugins,
		// 朗读能力
		speech: createSpeechApi as () => PluginSpeechApi,
	},
	lifecycle: {
		beforeStart: [
			() => {
				// 安装扩展点命令（demo.read 的 demo.echo / demo.toggle）
				installPointCommands();
				// 安装宿主侧类插件
				installHostPlugins();
			},
		],
		rebind: [
			() => {
				// 切号 / 重绑时重新安装命令与类插件
				installPointCommands();
				// 重新挂宿主类插件
				installHostPlugins();
			},
		],
		// 单插件卸载回收
		onDisposePlugin: disposePlugin,
		// 启动后、syncLayoutRoutes 前安装观测台；桥表由内核在 afterStart 前安装
		afterStart: [
			() => {
				// 安装全部观测订阅
				installDemoCommsProbe();
			},
		],
		// 登出时宿主级回收
		onDisposeHost: disposeAllPlugins,
	},
});

// 供已接入代码按旧名读取插件管理器
export const pluginManager = federationApp.plugins;
// 模板内部常用的少量再导出，避免业务页直接 import kit
export { findRegistryClash, readHostIframeAppearance, publishWindowMessage, subscribeWindowMessages };
```

#### 4.4.4 通信旁路三小件：`channelMirror.ts` / `writeNotify.ts` / `windowSync.ts`

```ts
// runtime/channelMirror.ts —— 第 6 类通信的观测旁路：订阅 channels.transport → installChannelSync 使用的 BroadcastChannel（Web-only）
// 同一 origin 下另一个 BroadcastChannel 实例能收到内核 sync bus 的镜像消息
const CHANNEL = '__PROJECT_NAME__-host-channel-v1';

/** 宿主观测台用：打印跨窗镜像的 set / dir / topic 等 ChannelSyncMsg */
export function subscribeHostChannelMirror(
	// 镜像消息回调，由 commsProbe 决定是否打印
	listener: (msg: unknown) => void,
	// 返回退订函数
): () => void {
	// 新建独立 BroadcastChannel 实例旁听
	const bus = new BroadcastChannel(CHANNEL);
	// 转发 message 事件的 data
	const onMessage = (event: MessageEvent) => listener(event.data);
	// 注册监听
	bus.addEventListener('message', onMessage);
	// 返回退订：移除监听并关闭频道，避免泄漏
	return () => {
		// 移除消息监听
		bus.removeEventListener('message', onMessage);
		// 关闭频道句柄
		bus.close();
	};
}
```

```ts
// runtime/writeNotify.ts —— httpWrites.subscribe 的订阅源：把成功的 HTTP 写交给内核转主题
import type { HostWriteMutation } from '@dnhyxc-ai/federation-kit';

// 内核回填的写通知监听器，null 表示未安装
type MutationListener = ((mutation: HostWriteMutation) => void) | null;
// 当前监听器
let listener: MutationListener = null;

/** 内核在 startHostRuntime 里调用；传 null 即卸载 */
export function setHttpMutationListener(next: MutationListener): void {
	// 保存 / 清空监听器
	listener = next;
}

/** 宿主 http 能力在成功写后调用；命中清单 host.writes 即 topics.publish */
export function notifyHttpMutation(mutation: HostWriteMutation): void {
	// 有监听器才转发，未启动时静默
	listener?.(mutation);
}
```

```ts
// runtime/windowSync.ts —— 第 7 类通信的 demo 级独立窗私有同步总线
// 生产实现由 capabilities.window 提供；这里用 BroadcastChannel 演示 publish/subscribe
export type DemoWindowMessage = { type: string } & Record<string, unknown>;

// 本地订阅者集合
const listeners = new Set<(msg: DemoWindowMessage) => void>();
// 跨窗广播频道，按项目名隔离
const bus = new BroadcastChannel('__PROJECT_NAME__-window-sync');

// 其它窗口发来的消息转给本地订阅者
bus.onmessage = (event: MessageEvent<DemoWindowMessage>) => {
	// 逐个通知本地订阅者
	for (const listener of listeners) listener(event.data);
};

/** api.window.sync.publish：本地订阅者与其它窗口都能收到 */
export function publishWindowMessage(msg: DemoWindowMessage): void {
	// 先通知本窗口订阅者
	for (const listener of listeners) listener(msg);
	// 再广播给其它窗口
	bus.postMessage(msg);
}

/** 宿主观测台用：打印独立窗私有同步的数据 */
export function subscribeWindowMessages(
	// 消息回调
	listener: (msg: DemoWindowMessage) => void,
	// 返回退订函数
): () => void {
	// 加入集合
	listeners.add(listener);
	// 退订时移出集合
	return () => listeners.delete(listener);
}
```

#### 4.4.5 `templates/host-app/src/theme/hostAppearance.ts` — 6 主题 × 8 强调色唯一真源（核心函数）

```ts
// 宿主唯一外观真源：主题色 / 字体色 / 强调色状态、持久化与 iframe 外观快照
// 只依赖 kit 的类型与浏览器 DOM，不 import @/federation，避免 ESM 环导致 TDZ
import type { HostIframeAppearance } from '@dnhyxc-ai/federation-kit';

/** 单套主题：dark 同时驱动 html.dark 与 iframe 的 darkClass */
export type DemoTheme = {
	// 稳定 id，供 localStorage 持久化与色板选中态使用
	id: string;
	// 中文显示名，供 ThemePanel 色块 title 使用
	label: string;
	// 色块预览色，与 apps/frontend THEMES.value 口径一致
	swatch: string;
	// 是否深底：驱动 html.dark 与 iframe darkClass
	dark: boolean;
	// 该主题的全部语义变量值
	tokens: Record<string, string>;
};

/** 强调色与主题色正交，默认取 apps/frontend 的 teal */
export type DemoAccent = { id: string; label: string; hex: string };

/** 精选主题色板（6 套）：white / green / beige / deep-navy / star-gray-green / black */
// 完整常量见 templates/host-app/src/theme/hostAppearance.ts 第 23–192 行，这里列出首套作为结构样例
export const DEMO_THEMES: DemoTheme[] = [
	{
		// 稳定标识 white
		id: 'white',
		// 中文名
		label: '白色',
		// 色块预览
		swatch: '#ffffff',
		// 浅底主题
		dark: false,
		// 表面色与字体色集合
		tokens: {
			// 页面底色
			'--demo-background': 'oklch(0.985 0.004 255)',
			// 主标题前景色
			'--demo-foreground': 'oklch(0.22 0.02 262)',
			// 正文与卡片字体色
			'--demo-textcolor': 'oklch(0.22 0.02 262)',
			// 卡片表面色
			'--demo-card': 'oklch(1 0 0)',
			// 次级表面色
			'--demo-muted': 'oklch(0.955 0.006 258)',
			// 次级说明文字色
			'--demo-muted-foreground': 'oklch(0.52 0.02 260)',
			// 统一描边色
			'--demo-border': 'oklch(0.89 0.01 258)',
		},
	},
	// 其余 5 套：green / beige（浅底）+ deep-navy / star-gray-green / black（深底），字段完全同构
];

/** 精选强调色（8 个），id 与 hex 均取自 apps/frontend ACCENT_COLORS */
export const DEMO_ACCENTS: DemoAccent[] = [
	// 默认青绿
	{ id: 'teal', label: '默认', hex: '#14B8A6' },
	// 青柠
	{ id: 'yuebai', label: '青柠', hex: '#B9D731' },
	// 桃红
	{ id: 'zhizi', label: '桃红', hex: '#EB507E' },
	// 靛青
	{ id: 'xueqing', label: '靛青', hex: '#1361AB' },
	// 赭石
	{ id: 'canglang', label: '赭石', hex: '#B95036' },
	// 缃黄
	{ id: 'wuxin', label: '缃黄', hex: '#F2CE2B' },
	// 杏橙
	{ id: 'yushi', label: '杏橙', hex: '#F09C5A' },
	// 墨紫
	{ id: 'qiansui', label: '墨紫', hex: '#4A214D' },
];

/** 宿主名前缀：与 runtime 的频道 / windowId 命名保持同源 */
const HOST_PREFIX = '__PROJECT_NAME__';

/** 持久化键：刷新后由 main.tsx 在首帧前读回，避免闪默认色 */
const STORAGE_KEY = `${HOST_PREFIX}_host_appearance_v1`;

/** 需要随外观下发给 iframe 的全部变量（含字体族、圆角） */
const SYNC_VARS = [
	// 页面底色
	'--demo-background',
	// 主标题前景色
	'--demo-foreground',
	// 正文与卡片字体色
	'--demo-textcolor',
	// 卡片表面色
	'--demo-card',
	// 次级表面色
	'--demo-muted',
	// 次级说明文字色
	'--demo-muted-foreground',
	// 统一描边色
	'--demo-border',
	// 主强调色
	'--demo-accent',
	// 强调色浅底派生
	'--demo-accent-soft',
	// 强调色深底派生
	'--demo-accent-dark',
	// 强调色上的对比前景
	'--demo-accent-foreground',
	// 字体族
	'--demo-font-family',
	// 卡片圆角
	'--demo-radius-card',
] as const;

/** 订阅集合：runtime 的 onAppearanceChange 与 ThemePanel 共用同一通知源 */
const listeners = new Set<(appearance: HostIframeAppearance) => void>();

/** React 侧选中态契约：Header 快捷入口与设置页色板读同一份 id */
export type HostAppearanceSelection = { themeId: string; accentId: string };

/** 选中态订阅集合，供 useHostAppearanceSelection 跨组件同步 */
const selectionListeners = new Set<() => void>();

/** 稳定引用快照：useSyncExternalStore 要求 getSnapshot 不返回新对象 */
let selectionSnapshot: HostAppearanceSelection = {
	// 默认主题 id
	themeId: DEMO_THEMES[0].id,
	// 默认强调色 id
	accentId: DEMO_ACCENTS[0].id,
};

/** 当前选中的主题，供 readHostAppearance 与订阅通知使用 */
let currentTheme = DEMO_THEMES[0];
/** 当前选中的强调色，与主题色正交 */
let currentAccent = DEMO_ACCENTS[0];

/** 按 WCAG 相对亮度择优对比前景，保证青绿 / 缃黄 / 墨紫等任意强调色可读 */
function accentForeground(hex: string): string {
	// 解析 6 位 hex 的 RGB 通道
	const h = hex.replace('#', '');
	// 单通道线性化，供相对亮度公式使用
	const linear = (value: number): number => {
		// 归一到 0~1
		const c = value / 255;
		// sRGB 分段线性化
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	};
	// 取 R/G/B 三个通道
	const [r, g, b] = [0, 2, 4].map((i) =>
		// 逐通道解析十六进制
		Number.parseInt(h.slice(i, i + 2), 16),
	);
	// 按 WCAG 权重算强调色底的相对亮度
	const backgroundLum =
		// 红通道
		0.2126 * linear(r) +
		// 绿通道
		0.7152 * linear(g) +
		// 蓝通道
		0.0722 * linear(b);
	// 深前景 #1a1a1a 的相对亮度为常量
	const darkLum = linear(26);
	// 白字与深字在强调色底上的对比度，取更大者而非拍脑袋阈值
	const whiteContrast = 1.05 / (backgroundLum + 0.05);
	// 深字对比度
	const darkContrast = (backgroundLum + 0.05) / (darkLum + 0.05);
	// 例：teal 用深字 6.99:1 优于白字 2.49:1；墨紫用白字 13:1
	return whiteContrast >= darkContrast ? '#ffffff' : '#1a1a1a';
}

/** 写入宿主外观：唯一修改 :root 变量与 html.dark 的入口 */
export function applyHostAppearance(themeId: string, accentId: string): void {
	// 未知 id 回退默认，避免坏 localStorage 造成白屏
	currentTheme = DEMO_THEMES.find((t) => t.id === themeId) ?? DEMO_THEMES[0];
	// 强调色同样回退默认 teal
	currentAccent = DEMO_ACCENTS.find((a) => a.id === accentId) ?? DEMO_ACCENTS[0];
	// 读取宿主文档根作为变量写入目标，可信 Remote 由此沿 DOM 继承
	const root = document.documentElement;
	// 先写主题色板中的表面与字体色
	for (const [name, value] of Object.entries(currentTheme.tokens)) {
		// 直接写内联自定义属性，@theme inline 的工具类即刻重算
		root.style.setProperty(name, value);
	}
	// 强调色用解析后的 hex 派生 color-mix，避免写 var() 到 iframe 后断链
	root.style.setProperty('--demo-accent', currentAccent.hex);
	// 浅底派生供 accent 工具类与选中态使用；hex 已解析，值内无 var(
	root.style.setProperty(
		// 浅底派生变量名
		'--demo-accent-soft',
		// 95% 强调色混白，适合作为选中态底色
		`color-mix(in oklch, ${currentAccent.hex} 95%, white)`,
	);
	// 深底派生供 hover / 描边使用
	root.style.setProperty(
		// 深底派生变量名
		'--demo-accent-dark',
		// 80% 强调色混黑，适合深色 hover
		`color-mix(in oklch, ${currentAccent.hex} 80%, black)`,
	);
	// 对比前景保证强调色上的文字可读
	root.style.setProperty(
		// 对比前景变量名
		'--demo-accent-foreground',
		// 由亮度阈值算出白字或深字
		accentForeground(currentAccent.hex),
	);
	// html.dark 与主题深底一致，宿主与 Remote 的 dark: 工具类同步生效
	root.classList.toggle('dark', currentTheme.dark);
	// 原生控件与滚动条跟随浅/深模式
	root.style.colorScheme = currentTheme.dark ? 'dark' : 'light';
	// 持久化供刷新恢复
	try {
		// 私密模式可能禁写，失败不影响本次渲染；只存 id 不存色值
		localStorage.setItem(
			// 宿主唯一的持久化键
			STORAGE_KEY,
			// 序列化当前主题与强调色 id
			JSON.stringify({ theme: currentTheme.id, accent: currentAccent.id }),
		);
	} catch {
		// 忽略存储异常，保持内存态外观
	}
	// 写入完成后刷新稳定选中态快照，供多个 React 入口同步高亮
	selectionSnapshot = {
		// 当前主题 id
		themeId: currentTheme.id,
		// 当前强调色 id
		accentId: currentAccent.id,
	};
	// 通知 React 侧订阅者（Header 快捷入口与设置页色板）
	for (const listener of selectionListeners) listener();
	// 通知所有订阅者（含 kit appearance 桥），快照在写入完成后采样
	for (const listener of listeners) listener(readHostAppearance());
}

/** 仅切换主题色，强调色沿用控制器当前状态，避免 React 批处理下的闭包旧值覆盖 */
export function setHostTheme(themeId: string): void {
	// 从唯一状态源取当前强调色，再统一写入
	applyHostAppearance(themeId, currentAccent.id);
}

/** 仅切换强调色，主题色沿用控制器当前状态，与主题正交 */
export function setHostAccent(accentId: string): void {
	// 从唯一状态源取当前主题，再统一写入
	applyHostAppearance(currentTheme.id, accentId);
}

/** 供 React 读取稳定选中态：main.tsx 首帧前 restoreHostAppearance 已就位 */
export function getHostAppearanceSelection(): HostAppearanceSelection {
	// 返回稳定引用，满足 useSyncExternalStore 的 getSnapshot 约束
	return selectionSnapshot;
}

/** 供 useHostAppearanceSelection 订阅选中态变化，返回退订函数 */
export function subscribeHostSelection(listener: () => void): () => void {
	// 复用 Set 去重，支持 Header 与设置页同时订阅
	selectionListeners.add(listener);
	// 退订时从集合移除，避免组件卸载后残留
	return () => selectionListeners.delete(listener);
}

/** 采样宿主当前外观，生成 kit 要求的 HostIframeAppearance 快照 */
export function readHostAppearance(): HostIframeAppearance {
	// 从 :root 的计算样式读取已解析值，而不是读取内联字符串
	const style = getComputedStyle(document.documentElement);
	// 收集白名单变量，过滤空值与未解析 var( 避免 iframe 断链
	const cssVars: Record<string, string> = {};
	// 逐项拷贝需要同步给 iframe 的 token
	for (const name of SYNC_VARS) {
		// 读取计算后的变量值
		const value = style.getPropertyValue(name).trim();
		// 仅接收已解析且非空的值
		if (value && !value.includes('var(')) cssVars[name] = value;
	}
	// theme / darkClass 必须与宿主 html.dark 一致，禁止凭 dark 强推 .dark
	return {
		// 深底主题报 dark，供 bridge.api.theme 使用
		theme: currentTheme.dark ? 'dark' : 'light',
		// darkClass 只认宿主真实 .dark 类
		darkClass: document.documentElement.classList.contains('dark'),
		// 已解析白名单变量集合
		cssVars,
	};
}

/** 供 runtime.capabilities.onAppearanceChange 订阅外观变化 */
export function subscribeHostAppearance(
	// kit 的外观变化回调
	handler: (appearance: HostIframeAppearance) => void,
	// 返回退订函数，满足 kit 的订阅契约
): () => void {
	// 复用 Set 去重并支持多次订阅
	listeners.add(handler);
	// 返回退订函数，供宿主 dispose 时清理
	return () => listeners.delete(handler);
}

/** 启动前同步恢复持久化外观，避免首帧闪默认色 */
export function restoreHostAppearance(): void {
	// 默认选中第一套主题与强调色
	let themeId = DEMO_THEMES[0].id;
	// 强调色同样默认 teal
	let accentId = DEMO_ACCENTS[0].id;
	// 解析本地持久化值，损坏时静默回退默认
	try {
		// 读取 JSON 并做最小结构校验
		const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as {
			// 持久化的主题 id
			theme?: string;
			// 持久化的强调色 id
			accent?: string;
		};
		// 仅在命中已知 id 时覆盖默认（未知 id 在 applyHostAppearance 里回退）
		themeId = raw.theme ?? themeId;
		// 强调色同理
		accentId = raw.accent ?? accentId;
	} catch {
		// 忽略解析异常，沿用默认主题
	}
	// 同步写入 :root 与 html.dark
	applyHostAppearance(themeId, accentId);
}
```

#### 4.4.6 `templates/host-app/src/federation/plugins/HostPlugin.ts` — 宿主侧类插件基类

```ts
// 类插件（Class-based Plugin）宿主侧基类：把命令/能力/清理封装成可复用类。
// 与 apps/frontend 的 extensions/command.ts 同一职责，但以 OOP 形态组织，
// 便于多个类插件各自管理 activate / dispose 生命周期。
import { bindPointCommand, publishSignal } from '@dnhyxc-ai/federation-kit';

export type HostPluginContext = {
	/** 插件向宿主点发布信号，ownerPluginId 由宿主注入 */
	publishSignal: (
		// 扩展点 id
		pointId: string,
		// 信号名，如 stats
		name: string,
		// 信号值，null 表示清空
		value: unknown,
		// 归属插件 id，参与信号归属校验
		ownerPluginId: string,
	) => void;
};

export abstract class HostPlugin {
	// 子类必须给出稳定 id，同时作为安装表键
	abstract readonly id: string;
	protected readonly context: HostPluginContext = { publishSignal };

	/** 安装插件能力，返回卸载函数；由宿主 lifecycle 在启动前统一调用 */
	abstract activate(): () => void;
}

/** 示例类插件：为 demo.read 注册 demo.echo 命令并广播 stats 信号 */
export class DemoReadPlugin extends HostPlugin {
	readonly id = 'demo.read';

	activate(): () => void {
		// 把 demo.echo 命令绑到 demo.read 点
		const off = bindPointCommand(this.id, 'demo.echo', (arg) => {
			// 命令触发时同时广播 stats 信号，驱动扩展点状态
			this.context.publishSignal(this.id, 'stats', { total: 1, loaded: 1 }, this.id);
			// 返回回显结果给调用方
			return { ok: true, echo: arg, at: Date.now() };
		});
		// 返回卸载函数：解绑命令并清空 stats 信号
		return () => {
			// 解绑命令
			off();
			// 清空信号，避免卸载后残留
			this.context.publishSignal(this.id, 'stats', null, this.id);
		};
	}
}

// 已安装类插件表：id → 卸载函数
const registry = new Map<string, () => void>();

/** 宿主启动前批量安装类插件 */
export function installHostPlugins(): void {
	// 当前只装一个示例；新增类插件只需追加到数组
	const plugins: HostPlugin[] = [new DemoReadPlugin()];
	// 逐个安装，重复启动时跳过已装
	for (const plugin of plugins) {
		// 已装过则不重复 install，防止 beforeStart / rebind 双挂
		if (registry.has(plugin.id)) continue;
		// 记录卸载函数
		registry.set(plugin.id, plugin.activate());
	}
}

/** 宿主销毁时按逆序回收类插件 */
export function disposeHostPlugins(): void {
	// 逆序回收，保证后装先卸
	for (const [id, dispose] of [...registry.entries()].reverse()) {
		// 执行卸载
		dispose();
		// 从安装表移除
		registry.delete(id);
	}
}
```

#### 4.4.7 `templates/host-app/src/federation/extensions/catalog.ts` — 扩展点闭集（第 4 类通信）

```ts
// 宿主扩展点目录：只声明点、槽、上下文、信号和命令。开槽校验与命令查找由 kit 提供。
import {
	// 声明式扩展点定义工厂
	defineExtensionPoint,
	// 定义类型
	type ExtensionPointDefinition,
	// 槽位叠放规则类型
	type ExtensionStackRuleDef,
} from '@dnhyxc-ai/federation-kit';

export type HostPointSlot = {
	// 槽位短名
	name: string;
	// 槽位形态
	kind: 'action' | 'drawer' | 'toolbar' | 'panel';
	// action 槽点开后进入哪个槽
	opens?: string;
	// drawer 槽布局约束
	layout?: {
		// 是否为整页
		page?: boolean;
		// 是否持久
		persist?: boolean;
		// 是否模态
		modal?: boolean;
		// 排序权重
		order?: number;
	};
};

export type HostPointSpec = {
	// 业务面 id
	id: string;
	// 槽位闭集
	slots: readonly HostPointSlot[];
	// 页面上下文键闭集
	contextKeys: readonly string[];
	// 信号名闭集
	signals: readonly ('pending' | 'stats')[];
	// 命令名闭集
	commands: readonly string[];
};

// 业务面常量：与清单 host.pointId 逐字对齐
export const POINT = {
	// 示例阅读面：清单 demo.read
	demoRead: 'demo.read',
	// 示例集合面
	demoCollection: 'demo.collection',
} as const;

// drawer 槽统一布局：非整页、非持久、模态、排第 2
const DRAWER_LAYOUT = {
	// 非整页
	page: false,
	// 不持久
	persist: false,
	// 模态
	modal: true,
	// 排序权重
	order: 2,
} as const;

// 全部业务面规格表
export const hostPoints: Record<string, HostPointSpec> = {
	[POINT.demoRead]: {
		// 业务面 id
		id: POINT.demoRead,
		// 三个槽：toolbar / panel / drawer
		slots: [
			{ name: 'toolbar', kind: 'toolbar' },
			{ name: 'panel', kind: 'panel' },
			{ name: 'drawer', kind: 'drawer', layout: DRAWER_LAYOUT },
		],
		// 页面上下文键
		contextKeys: ['bookId', 'itemId', 'origin'],
		// 信号闭集
		signals: ['pending', 'stats'],
		// 命令闭集：demo.echo 由 catalog/command 绑定，demo.toggle 由宿主页面使用
		commands: ['demo.echo', 'demo.toggle'],
	},
	[POINT.demoCollection]: {
		// 业务面 id
		id: POINT.demoCollection,
		// 三个槽：toolbar / item-action / drawer
		slots: [
			{ name: 'toolbar', kind: 'toolbar' },
			{ name: 'item-action', kind: 'action', opens: 'drawer' },
			{ name: 'drawer', kind: 'drawer', layout: DRAWER_LAYOUT },
		],
		// 页面上下文键
		contextKeys: ['origin'],
		// 信号闭集
		signals: ['stats'],
		// 命令闭集
		commands: ['demo.echo'],
	},
};

// 槽位叠放规则：demo.read 抽屉打开时覆盖 demo.collection 抽屉
export const stacks: readonly ExtensionStackRuleDef[] = [
	{
		// cover 表示前者盖住后者
		op: 'cover',
		// 触发源：demo.read 的 drawer
		whenOpen: { point: POINT.demoRead, slot: 'drawer' },
		// 被覆盖目标：demo.collection 的 drawer
		target: { point: POINT.demoCollection, slot: 'drawer' },
	},
];

export function getHostPoint(id: string): HostPointSpec | null {
	// 未登记的 id 返回 null，交给调用方兜底
	return hostPoints[id] ?? null;
}

// 布局层抽屉槽列表：按 order 升序，供 Shell 决定叠放顺序
export const layoutDrawerSlots = Object.values(hostPoints)
	// 摊平全部业务面
	.flatMap((spec) =>
		// 只取 drawer 槽
		spec.slots
			.filter((slot) => slot.kind === 'drawer')
			.map((slot) => ({ pointId: spec.id, slot })),
	)
	// 按 order 升序（缺省 2）
	.sort((a, b) => (a.slot.layout?.order ?? 2) - (b.slot.layout?.order ?? 2));

// 交给 createFederationApp 的定义闭集：由规格表编译而成
export const extensionDefinitions: readonly ExtensionPointDefinition[] =
	Object.values(hostPoints).map((spec) =>
		// 把规格对象折成 kit 的扩展点定义
		defineExtensionPoint({
			// 业务面 id
			id: spec.id,
			// 槽位列表（只要 name / kind / opens 三字段）
			slots: spec.slots.map((slot) => ({
				name: slot.name,
				kind: slot.kind,
				opens: slot.opens,
			})),
			// 上下文键闭集
			contextKeys: [...spec.contextKeys],
			// 信号闭集
			signals: [...spec.signals],
			// 命令闭集
			commands: [...spec.commands],
		}),
	);

// 叠放规则原样透传
export const extensionStacks: readonly ExtensionStackRuleDef[] = stacks;

// 首页与模板默认引用的示例点：取第一个定义 demo.read
export const demoPoint: ExtensionPointDefinition = extensionDefinitions[0];
```

### 4.5 子项目模板完整实现代码（逐行中文注释）

#### 4.5.1 `templates/demo-remote/vite.config.ts` — 可信 Remote 构建基线（5 个可信工程同构）

```ts
import tailwindcss from '@tailwindcss/vite';
import { federation } from '@module-federation/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import {
	// 清 .vite 预打包缓存，避免 MF owner 序号漂移
	clearMfViteDepCachePlugin,
	// 删构建产物多余 min-maps 目录
	removeDistMinMapsPlugin,
} from './plugins';

// 统一绑定回环地址，宿主只从 127.0.0.1 拉清单
const host = '127.0.0.1';
// 端口由 CLI 变量 __REMOTE_PORT__ 替换（默认 8001）
const port = __REMOTE_PORT__;
// base 与 origin 同源，remoteEntry 的绝对地址才不会指向宿主
const origin = `http://${host}:${port}`;

// 可信 Remote：manifest: true 产出 mf-manifest.json，宿主按清单的 entry 动态注册
export default defineConfig({
	// 给所有静态资源加绝对基址
	base: `${origin}/`,
	plugins: [
		clearMfViteDepCachePlugin(),
		react(),
		tailwindcss(),
		removeDistMinMapsPlugin(),
		federation({
			// 与 local-registry.json 的 remoteName 逐字一致
			name: 'demoRemote',
			// 远程入口文件名
			filename: 'remoteEntry.js',
			// 产出 mf-manifest.json，宿主按清单拉取
			manifest: true,
			// 与清单 expose 逐字一致
			exposes: { './DemoApp': './src/index.ts' },
			shared: {
				// React 单例，避免双 React 导致 hooks 报错
				react: { singleton: true, requiredVersion: '^19.1.0' },
				// ReactDOM 单例
				'react-dom': { singleton: true, requiredVersion: '^19.1.0' },
			},
			// 把 host 初始化注入到 entry，避免运行时晚到
			hostInitInjectLocation: 'entry',
			// 不需要类型产物
			dts: false,
			// 开发态开启 Remote HMR
			dev: { remoteHmr: true },
		}),
	],
	resolve: {
		alias: {
			// 源码根别名
			'@': '/src',
			// UI 组件别名，与宿主保持一致
			'@ui': '/src/components/ui',
			// 设计组件别名
			'@design': '/src/components/design',
		},
		// 去重 React，保证只加载一份
		dedupe: ['react', 'react-dom'],
	},
	optimizeDeps: {
		exclude: [
			// 预打包会破坏 MF 共享单例，全部排除
			'react',
			// JSX 运行时
			'react/jsx-runtime',
			// 开发态 JSX 运行时
			'react/jsx-dev-runtime',
			// React DOM
			'react-dom',
			// React DOM client
			'react-dom/client',
		],
	},
	server: {
		// 仅监听回环
		host,
		// 固定端口
		port,
		// 端口被占直接失败，避免宿主清单漂移
		strictPort: true,
		// 告诉 Vite 自身对外 origin
		origin,
		// 允许宿主跨域拉取
		cors: true,
		// 放开 CORS 头，便于宿主 fetch
		headers: { 'Access-Control-Allow-Origin': '*' },
	},
	// 预览与开发同端口
	preview: { host, port, strictPort: true, cors: true },
	// 构建目标与产物策略（不压缩方便调试）
	build: { target: 'esnext', modulePreload: false, minify: false },
});
```

#### 4.5.2 `templates/demo-remote/plugins/index.ts` — 两个 Vite 插件（6 个子工程共用同构实现）

```ts
// Web-only Vite 插件集，与宿主 apps/frontend/plugins/index.ts 的 web 部分对齐。
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

/** @module-federation/vite 配置重载时清理 .vite 预打包缓存，避免 virtual:mf owner 序号漂移 */
export function clearMfViteDepCachePlugin(): Plugin {
	return {
		// 插件名，便于 --debug 过滤
		name: 'clear-mf-vite-dep-cache',
		// 提前执行，赶在依赖优化之前
		enforce: 'pre',
		config(config, { command }) {
			// 只有 dev serve 才需要清缓存
			if (command !== 'serve') return;
			// 取项目根，未配置时退回 cwd
			const root = config.root ? path.resolve(config.root) : process.cwd();
			// 递归删除 .vite 缓存目录，不存在也不报错
			fs.rmSync(path.join(root, 'node_modules/.vite'), {
				// 递归删除
				recursive: true,
				// 不存在时忽略
				force: true,
			});
		},
	};
}

/** 删除构建产物里多余的空 min-maps 目录 */
export function removeDistMinMapsPlugin(): Plugin {
	// 记录解析后的产物目录
	let resolvedOutDir = '';
	return {
		// 插件名
		name: 'remove-dist-min-maps',
		// 只在 build 生效
		apply: 'build',
		configResolved(config: ResolvedConfig) {
			// 解析 outDir 绝对路径
			resolvedOutDir = path.resolve(config.root, config.build.outDir ?? 'dist');
		},
		closeBundle() {
			// 未解析到目录时直接跳过
			if (!resolvedOutDir) return;
			// 目标空目录路径
			const dir = path.join(resolvedOutDir, 'min-maps');
			try {
				// 存在才删除
				if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
			} catch {
				// 删除失败不应阻塞构建
			}
		},
	};
}
```

#### 4.5.3 `templates/demo-remote/src/demo/comms.ts` — 子项目观测台与 7 类动作（5 个可信工程逐行同构，仅 `PLUGIN_ID` / `CHANNELS` 不同）

```ts
// 子项目侧统一观测台：与宿主 demoLog 使用完全相同的 [mf-demo] 标签形状
// 只依赖 kit 的类型，子项目不 import 宿主代码
import type { HostBridgeProps } from '@dnhyxc-ai/federation-kit';

// 描述符 id，同时是私有通道前缀；各示例工程只有这两行不同
export const PLUGIN_ID = 'demoRemote';

// 本工程专属通道，与宿主 federation/demoChannels.ts 的 remote 一套逐字一致。
// 每一条通信都只发生在「主项目 ↔ demoRemote」之间，不会波及其它示例工程。
export const CHANNELS = {
	// 主项目 → 本工程：公开下发
	ping: 'demo.remote.ping',
	// 本工程 → 主项目：公开回写
	pong: 'demo.remote.pong',
	// 私有草稿：scope:'plugin' 时宿主拼成 demoRemote.demo.remote.draft
	draft: 'demo.remote.draft',
	// RPC：主项目与本工程各注册同名 handler，靠 to 定向区分响应方
	ask: 'demo.remote.ask',
	// 宿主 watch 回显：由 channels.set 写入，只有本工程订阅
	echo: 'demo.remote.echo',
	// 宿主主动下发的共享快照：只读，不配 channelRelays
	userInfo: 'userInfo',
} as const;

// 日志契约：[mf-demo] #序号 来源 way direction name [触发原因] payload
// 来源用 PLUGIN_ID，避免 5 个工程都叫 comms.ts 时控制台分不清谁打印的
let seq = 0;
let trigger: { label: string; at: number } | undefined;

/** 视图按钮在发起通信前调用，同批回声日志都会带上这个用户动作 */
export function setDemoTrigger(label: string): void {
	// 记录按钮文案与时间戳
	trigger = { label, at: Date.now() };
}

export type DemoLogMeta = { trigger?: string };

function triggerLabel(meta?: DemoLogMeta): string {
	// 显式标注（内核自动行为）优先
	if (meta?.trigger) return meta.trigger;
	// 1.2s 内的最近一次点击视为本批日志的触发源
	if (trigger && Date.now() - trigger.at < 1200) return `click:${trigger.label}`;
	// 没有用户动作则是内核自动推送
	return 'auto:kernel';
}

// 与宿主保持相同字段顺序，便于肉眼对齐一条消息的收发两端
export const log = (
	// 通信方式
	way: string,
	// 方向
	direction: string,
	// 通道 / 主题名
	name: string,
	// 原始载荷
	payload: unknown,
	// 可选触发原因
	meta?: DemoLogMeta,
): void => {
	console.log(
		// 固定前缀 + 本工程序号 + 来源工程
		`[mf-demo] #${++seq} ${PLUGIN_ID}`,
		// 通信方式
		way,
		// 方向
		direction,
		// 通道名
		name,
		// 触发原因
		`[${triggerLabel(meta)}]`,
		// 原始载荷
		payload,
	);
};

// 页面读取的最新宿主快照；watch 回放与后续更新都写这里
let userInfoSnapshot: unknown = null;
// React 侧订阅者集合
const userInfoListeners = new Set<() => void>();

/** 供视图订阅：宿主再次下发 userInfo 时刷新页面 */
export function subscribeUserInfo(listener: () => void): () => void {
	// 加入集合
	userInfoListeners.add(listener);
	// 返回退订函数
	return () => {
		// 移出集合
		userInfoListeners.delete(listener);
	};
}

/** useSyncExternalStore 读取当前快照 */
export function getUserInfoSnapshot(): unknown {
	// 直接返回缓存值，引用稳定
	return userInfoSnapshot;
}

function rememberUserInfo(data: unknown): void {
	// 更新缓存
	userInfoSnapshot = data;
	// 通知页面重渲染
	for (const listener of userInfoListeners) listener();
}

/** 安装本子项目的全部演示订阅，返回单一取消函数 */
export function setupDemoComms(api: HostBridgeProps['api']): () => void {
	// 没有 event:channel 时整个对象为 undefined，直接返回空取消函数避免报错
	const channel = api.channel;
	// 收集订阅取消函数，卸载时统一释放
	const offs: Array<() => void> = [];
	// 有通道能力才订阅，验证门闩裁剪的真实行为
	if (channel) {
		// ① 主项目下发：只有本工程订阅这条专属 ping；
		// watch 名字即语义「订阅并回放当前快照」，挂载时就能收到宿主 channels.seeds
		// 启动种子，无需宿主先点「下发」，也不用再记第三个布尔参数
		offs.push(
			// 订阅专属 ping，回包打日志
			channel.watch(CHANNELS.ping, (envelope) =>
				log('channel', `host→${PLUGIN_ID}`, envelope.channel, envelope.data),
			),
		);
		// 宿主 seeds 下发的 userInfo：watch 回放当前快照，子项目只读并交给页面显示
		offs.push(
			// 订阅只读 userInfo，写入快照并通知视图
			channel.watch(CHANNELS.userInfo, (envelope) => {
				// 记住快照供页面读取
				rememberUserInfo(envelope.data);
				// 打一条 host→plugin 日志
				log('channel', `host→${PLUGIN_ID}`, envelope.channel, envelope.data);
			}),
		);
		// ② 宿主 watch 回显：私有草稿提交后由 host 写到本工程专属 echo
		offs.push(
			// 关闭回放，只收后续 echo
			channel.on(
				// 本工程专属 echo
				CHANNELS.echo,
				// 收到 echo 打日志
				(envelope) =>
					log('channel', `host→${PLUGIN_ID}(echo)`, envelope.channel, envelope.data),
				// 不回放历史
				false,
			),
		);
		// ③ 私有全名：scope:'plugin' 时听到的是 <id>.<draft>
		offs.push(
			// 订阅自己私有全名
			channel.on(
				// 私有草稿短名
				CHANNELS.draft,
				// 收到私有下发打日志
				(envelope) =>
					log('channel', `host→${PLUGIN_ID}(private)`, envelope.channel, envelope.data),
				// 不回放
				false,
				// 私有范围：宿主拼成 <id>.<draft>
				{ scope: 'plugin' },
			),
		);
		// ④ 回答主项目 request：被动响应，宿主侧已有接收日志，这里不打以控制日志条数
		offs.push(
			// 注册 ask 的 handler
			channel.handle(CHANNELS.ask, () => ({ ok: true, from: PLUGIN_ID })),
		);
	}
	// ⑤ 主题订阅：event:topic + 非空 host.topics 才挂载 onTopic。
	// 主题是全局能力且只带 hint，收到后应触发 HTTP 重拉，不额外打印避免刷屏。
	const offTopic = api.event.onTopic?.('demo.records', () => undefined);
	// 有订阅能力才收进列表
	if (offTopic) offs.push(offTopic);
	// ⑥ 插件内部事件：theme/locale 由 <PluginView> 推送，主站听不到
	const onTheme = (value?: unknown) => {
		// 记录主题热推，验证第 3 类通信
		log('event', `host→${PLUGIN_ID}(internal)`, 'theme', value);
	};
	// 订阅 theme 事件
	api.event.on('theme', onTheme);
	// 卸载时退订
	offs.push(() => api.event.off('theme', onTheme));
	// ⑦ 独立窗私有同步：ui:window + capabilities.window 才有 api.window
	const offWindowSync = api.window?.sync.subscribe((msg) => {
		// 记录独立窗同步消息
		log('window', 'remote→host(sync)', String(msg.type), msg);
	});
	// 有订阅能力才收进列表
	if (offWindowSync) offs.push(offWindowSync);
	// 返回单一取消函数，组件卸载或 deactivate 时调用
	return () => {
		// 逐个退订
		for (const off of offs) off();
		// 卸载后清掉快照，避免下次挂载前页面闪出旧数据
		rememberUserInfo(null);
	};
}

/** 尝试改写宿主权威快照：seeds 已把 userInfo 记为 host 所有，这里应被 CHANNEL_DENIED */
export function tryWriteUserInfo(api: HostBridgeProps['api']): void {
	// 构造一份伪造数据
	const data = { at: Date.now(), from: PLUGIN_ID };
	try {
		// 直接写 userInfo 短名
		api.channel?.set(CHANNELS.userInfo, data);
		// 写了才打日志（实际应抛错）
		log('channel', `${PLUGIN_ID}→host`, CHANNELS.userInfo, data);
	} catch (error) {
		// 被门闩拒绝时打 denied 日志，证明只读约束生效
		log('channel', `${PLUGIN_ID}→host(denied)`, CHANNELS.userInfo, {
			...data,
			reason: error instanceof Error ? error.message : String(error),
		});
	}
}

/** 本工程 → 主站：公开回写（只走自己的 pong） */
export function sendPublic(api: HostBridgeProps['api']): void {
	// 构造消息体
	const data = { at: Date.now(), from: PLUGIN_ID };
	try {
		// 插件侧写短名，capabilityGate 按 host.channels 白名单裁决
		api.channel?.set(CHANNELS.pong, data);
		// 成功写打日志
		log('channel', `${PLUGIN_ID}→host`, CHANNELS.pong, data);
	} catch (error) {
		// 门闩或能力裁决拒绝时只留一条统一标签日志，不向用户抛未捕获异常
		log('channel', `${PLUGIN_ID}→host(denied)`, CHANNELS.pong, {
			...data,
			reason: error instanceof Error ? error.message : String(error),
		});
	}
}

/** 本工程 → 主站：私有草稿（只写一次，宿主 watch 会回声到本工程 echo） */
export function sendPrivate(api: HostBridgeProps['api']): void {
	// 构造草稿数据
	const data = { at: Date.now(), text: '未提交草稿', from: PLUGIN_ID };
	// scope:'plugin' 由宿主改写成 <id>.<draft>
	api.channel?.set(CHANNELS.draft, data, { scope: 'plugin' });
	// 记录私有写日志
	log('channel', `${PLUGIN_ID}→host(private)`, CHANNELS.draft, data);
}

/** 本工程 → 主站：RPC 问答，命中宿主 channels.handle(ask) */
export async function askHost(api: HostBridgeProps['api']): Promise<void> {
	// 构造 RPC 参数
	const data = { at: Date.now(), ask: 'ping', from: PLUGIN_ID };
	// 宿主登记同名 handler 才会返回，默认 5000ms 超时
	const reply = await api.channel?.request(CHANNELS.ask, data, { to: 'host' });
	// 记录请求日志
	log('rpc', `${PLUGIN_ID}→host`, CHANNELS.ask, data);
	// 记录宿主回执日志
	log('rpc', `host→${PLUGIN_ID}(reply)`, CHANNELS.ask, reply);
}

/** 本工程 → 主站：扩展点命令 / Toast / 独立窗同步，合并成一条能力日志 */
export function useHostFeatures(api: HostBridgeProps['api']): void {
	// 统一入参
	const arg = { at: Date.now(), from: PLUGIN_ID };
	// commandBindings 里登记的命令，未绑定时静默返回 undefined
	const result = api.callCommand?.('demo.read', 'demo.echo', arg);
	// ui:toast 权限允许时由宿主 capabilities.toast 执行
	api.ui?.showToast({ message: `[mf-demo] 来自 ${PLUGIN_ID} 的 Toast` });
	// 独立窗私有同步：只在 ui:window 能力存在时发布
	api.window?.sync.publish({ type: 'demo.window.ping', ...arg });
	// 合并成一条 capability 日志
	log('capability', `${PLUGIN_ID}→host`, 'command/toast/window', { arg, result });
}

/** 本工程 → 主站：模拟一次 HTTP 成功写，触发宿主 installHostWriteNotify → 主题 */
export function simulateWrite(api: HostBridgeProps['api']): void {
	// 写入体
	const body = { at: Date.now(), from: PLUGIN_ID };
	// 宿主 http 能力由 capabilities.http 提供；声明的 path 命中 host.writes
	void api.http
		// 成功写会触发宿主 writeNotify → publishHostTopic
		?.post('/demo/records', body)
		// 成功打 topic 日志
		.then((data) =>
			log('topic', `${PLUGIN_ID}→host(write)`, '/demo/records', data),
		)
		// 失败也打日志，避免未捕获异常
		.catch((error) =>
			log('topic', `${PLUGIN_ID}→host(write)`, '/demo/records', error),
		);
}
```

#### 4.5.4 `templates/demo-remote/src/index.ts` — MF 暴露入口与生命周期

```ts
// MF Remote 暴露模块：宿主按清单 expose './DemoApp' 动态加载本文件
import type { HostBridgeProps } from '@dnhyxc-ai/federation-kit';
import DemoApp from './DemoApp';
import { setupDemoComms } from './demo/comms';
import './styles.css';

// 模块级保存取消函数，deactivate 时一次释放全部订阅
let disposeComms: (() => void) | undefined;

// default 导出 React 组件，kit 默认组件桥直接渲染
export default DemoApp;

// 内核建桥后调用；通信订阅只装一次
export function activate(api: HostBridgeProps['api']): void {
	// 重复 activate（热更新 / 重挂）先释放旧订阅
	disposeComms?.();
	// 安装全部演示订阅
	disposeComms = setupDemoComms(api);
}

// 卸载时释放，避免 StrictMode 或重新挂载叠加监听
export function deactivate(): void {
	// 释放订阅
	disposeComms?.();
	// 清空引用
	disposeComms = undefined;
}
```

#### 4.5.5 `templates/demo-vue/src/{index.ts,bridge.ts}` — Vue `mount(el, bridge)` 契约

```ts
// bridge.ts —— Vue 侧注入键：mount 用 app.provide 挂 reactive(bridge)，SFC 用 inject 取 api
import type { InjectionKey } from 'vue';
import type { HostBridgeProps } from '@dnhyxc-ai/federation-kit';

// 全局唯一注入键，SFC 用它 inject 到宿主桥
export const bridgeKey: InjectionKey<HostBridgeProps> = Symbol('demoBridge');
```

```ts
// index.ts —— MF expose 入口：Host 不装 Vue，须导出 mount(el, bridge)
// 清单 framework: 'vue' 让内核 normalizePluginModule 走 createVueHostBridge
import { createApp, reactive } from 'vue';
import type { HostBridgeProps } from '@dnhyxc-ai/federation-kit';
import App from './App.vue';
import { bridgeKey } from './bridge';
import { setupDemoComms } from './demo/comms';
import './styles.css';

// 模块级保存取消函数，deactivate 时一次释放全部订阅
let disposeComms: (() => void) | undefined;

/** 内核建桥后调用 activate(api)；通信订阅只装一次 */
export function activate(api: HostBridgeProps['api']): void {
	// 重复 activate 先释放旧订阅
	disposeComms?.();
	// 安装本工程演示订阅
	disposeComms = setupDemoComms(api);
}

/** 卸载时释放，避免重新挂载叠加监听 */
export function deactivate(): void {
	// 释放订阅
	disposeComms?.();
	// 清空引用
	disposeComms = undefined;
}

/** Vue Remote 挂载契约：自己 createApp，不改写主站 DOM 之外的内容 */
export function mount(el: HTMLElement, bridge: HostBridgeProps): () => void {
	// 每次挂载创建独立 Vue 实例
	const app = createApp(App);
	// reactive 让 api/locale 热更新可以被 SFC 观察到
	app.provide(bridgeKey, reactive(bridge));
	// 挂到宿主提供的容器
	app.mount(el);
	// 返回卸载函数，宿主切路由时回收
	return () => app.unmount();
}

// default 必须是 mount(el, bridge) 或 { mount }；生命周期同时挂一份兼容旧 Host
export default { mount, activate, deactivate };
```

#### 4.5.6 `templates/demo-vue-routes/src/router/index.ts` — 多路由的「整页态 / 扩展点态」分流

```ts
// Vue 多路由：同一份路由表，独立预览用 web history，嵌入宿主按「整页态 / 扩展点态」选 history。
// 整页态把内部页写进主站 URL（宿主已给插件动态路由补 /* 通配，见 host-app/src/App.tsx），
// 因此刷新、分享链接、浏览器前进后退都会停在当前页，不需要内存状态记住当前页。
// 扩展点态（清单把本插件也注册成 demo.read/toolbar 贡献）必须退回 memory history：
// createWebHistory(base) 会在初始化或 popstate 时 replaceState 补 base，抢占主站地址栏。
import {
	// 扩展点态用内存历史
	createMemoryHistory,
	// 路由工厂
	createRouter,
	// 整页态用 web history
	createWebHistory,
	// 路由类型
	type Router,
	// 历史类型
	type RouterHistory,
} from 'vue-router';
import Comms from '../views/Comms.vue';
import Detail from '../views/Detail.vue';
import Home from '../views/Home.vue';

// 内部 3 页闭集
const routes = [
	// 首页
	{ path: '/', name: 'home', component: Home },
	// 通信演示页
	{ path: '/comms', name: 'comms', component: Comms },
	// 详情页
	{ path: '/detail', name: 'detail', component: Detail },
];

export function createAppRouter(
	// 历史实现由调用方决定
	history: RouterHistory = createWebHistory(),
): Router {
	// 用给定 history 建路由
	return createRouter({ history, routes });
}

/** 独立预览 */
export const router = createAppRouter(createWebHistory());

/** 当前主站 URL 是否落在本插件 routePath 子树内（段边界校验，避免 /plugin-evil 误判） */
export function isHostRouteActive(basePath: string): boolean {
	// 取当前 pathname
	const { pathname } = window.location;
	// 精确相等或以 basePath/ 开头才算子树内
	return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

/** Host 嵌入：整页态用带 routePath 前缀的 web history，扩展点态只在插件内部切页 */
export function createHostRouter(basePath: string): Router {
	// 是整页态用带前缀的 web history，否则用内存历史不碰地址栏
	return createAppRouter(
		isHostRouteActive(basePath)
			? createWebHistory(basePath)
			: createMemoryHistory(),
	);
}
```

#### 4.5.7 `templates/demo-react-routes/src/router/NavigationContext.tsx` — React URL 子树路由（核心函数）

```ts
// 宿主子树路由：内部页写在主站 URL 的 routePath 之后，刷新 / 分享 / 前进后退都能停在当前页。
// 宿主已给插件动态路由补 /* 通配（见 host-app/src/App.tsx），子路径不会落到 NotFound；
// 这里不自建 BrowserRouter，避免与宿主 Router 抢地址与历史栈。
import type { HostBridgeProps } from '@dnhyxc-ai/federation-kit';
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
	type ReactNode,
} from 'react';
import { log } from '../demo/comms';

// 上下文值：当前内部页、换页函数、是否整页态
type Nav = { path: string; push: (to: string) => void; active: boolean };

// 导航上下文
const Ctx = createContext<Nav | null>(null);

// 内部 3 页闭集，未知后缀一律回首页
export const INTERNAL_PATHS = ['/home', '/comms', '/detail'] as const;

/** 主站 pathname 折成内部页；basePath 为空串表示独立预览（Vite 根路径） */
export function readInternalPath(basePath: string): string {
	// 去掉 basePath 前缀，空则回落到根
	const rel = window.location.pathname.slice(basePath.length) || '/';
	// 根路径折成 /home，其余去掉尾斜杠
	const normalized = rel === '/' ? '/home' : rel.replace(/\/+$/, '');
	// 只接受闭集内路径，未知一律回首页
	return (INTERNAL_PATHS as readonly string[]).includes(normalized)
		? normalized
		: '/home';
}

/** 内部页折回主站 URL；首页收敛到插件 routePath 本身 */
export function toHref(basePath: string, path: string): string {
	// 首页不带后缀，其余拼成 basePath + 内部路径
	return path === '/home' ? basePath || '/' : `${basePath}${path}`;
}

/**
 * 只有当前主站 URL 落在本插件 routePath 子树内才是「整页态」。
 * 清单把整页插件也注册成 demo.read/toolbar 的扩展点贡献：在首页里它会以「扩展点态」
 * 再挂一份，此时若也去写主站 URL，就会抢占地址栏、与宿主 Router 及别的插件互相污染。
 */
export function isSubtreeActive(basePath: string): boolean {
	// 独立预览（basePath 为空）恒为 true
	if (!basePath) return true;
	// 取当前 pathname
	const { pathname } = window.location;
	// 段边界校验
	return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

// 内部状态：内部页与是否整页态
type NavState = { path: string; active: boolean };

export function NavigationProvider({
	// 插件 routePath；独立预览传空串
	basePath = '',
	// 宿主桥 api，用于写 URL
	api,
	// 子节点
	children,
}: {
	// 基路径
	basePath?: string;
	// 宿主桥 api
	api?: HostBridgeProps['api'];
	// 子节点类型
	children: ReactNode;
}) {
	// 渲染源是内部 state：宿主 Router 的 navigate 是异步的，不能等 pushState 后的
	// window.location 更新，更不能广播全局 popstate（会惊动宿主 Router 与 vue-router）。
	const [state, setState] = useState<NavState>(() => ({
		// 首次进入按 URL 解析内部页
		path: readInternalPath(basePath),
		// 首次进入判断是否整页态
		active: isSubtreeActive(basePath),
	}));

	// 浏览器前进/后退、宿主 popstate 导航：URL 才是事实来源，回灌内部 state
	useEffect(() => {
		// URL 变化后重算内部页与整页态
		const sync = () =>
			setState({
				// 解析当前内部页
				path: readInternalPath(basePath),
				// 重新判断整页态
				active: isSubtreeActive(basePath),
			});
		// 只在 popstate 时回灌，避免与自身 push 冲突
		window.addEventListener('popstate', sync);
		// 卸载时移除监听
		return () => window.removeEventListener('popstate', sync);
	}, [basePath]);

	// 换页：先同步更新渲染，再（整页态时）写主站 URL
	const push = useCallback(
		(to: string) => {
			// 记一条内部换页日志
			log('event', 'remote(internal)→page', 'route', { from: state.path, to });
			// 按钮激活态与正文立刻跟上，不等宿主 Router 的异步 navigate
			setState((prev) => ({ ...prev, path: to }));
			// 扩展点态只在插件内部换页，绝不改写主站地址栏
			if (!state.active) return;
			// 折成主站 URL
			const href = toHref(basePath, to);
			// 优先走宿主注入的 navigate，缺省退回 pushState
			if (api?.navigate) api.navigate(href);
			// 独立预览或宿主未注入 navigate 时直接写历史
			else window.history.pushState(null, '', href);
		},
		[api, basePath, state.active, state.path],
	);
	// 稳定上下文值，避免每次渲染新建对象
	const value = useMemo(
		() => ({ path: state.path, active: state.active, push }),
		[state.path, state.active, push],
	);
	// 向下提供导航上下文
	return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNav(): Nav {
	// 未包 Provider 直接抛错，避免静默错用
	const nav = useContext(Ctx);
	// 缺上下文属于接入错误
	if (!nav) throw new Error('NAV_MISSING');
	// 返回导航上下文
	return nav;
}
```

宿主侧对应地把动态路由补 `/*` 通配（`templates/host-app/src/App.tsx`）：

```ts
// 模块级常量：FederationAppProvider 的 useEffect 依赖 routing，内联对象会反复重建 Router
const routing = {
	// 内核注入的插件路由只覆盖 routePath 精确路径，插件换页时子路径会落到宿主 NotFound。
	// 这里给每条动态路由补 /* 通配，让插件在自己的 routePath 子树内用真路由：
	// 刷新 /demo-react-routes/comms 仍能命中插件整页，地址栏也可直接分享。
	// 与内核 underRoute / isRouteInSubtree 允许 `${routePath}/...` 的口径一致。
	mergeRoutes: ({
		// 宿主静态路由
		base,
		// 内核注入的动态路由
		dynamic,
		// 布局闭集
		layouts,
	}: {
		// 静态路由表
		base: RouteObject[];
		// 动态路由表
		dynamic: { path?: string }[];
		// layout id → 路径前缀
		layouts: Record<string, string>;
	}): RouteObject[] =>
		// 统一交给 kit 合并，并给每条动态路由补通配
		mergeFederationRoutes(
			// 静态路由原样传入
			base,
			// 每条动态路由补 /* 通配
			dynamic.map((route) => ({ ...route, path: `${route.path ?? ''}/*` })),
			// 布局闭集透传
			layouts,
		),
};
```

#### 4.5.8 `templates/demo-class-plugin/src/DemoClassPlugin.ts` — 子项目类插件 `FederationPlugin`

```ts
// 类插件（Class-based Plugin）核心：把 activate / deactivate 生命周期、订阅与能力调用
// 封装成可继承的 OOP 基类，而不是散落在模块工厂函数里。
// 与宿主侧 src/federation/plugins/HostPlugin.ts 形成「宿主类插件 ↔ 子项目类插件」闭环。
import type { HostBridgeProps } from '@dnhyxc-ai/federation-kit';
import {
	// 本工程专属通道表
	CHANNELS,
	// 本工程清单 id
	PLUGIN_ID,
	// 下列动作全部复用统一观测台实现
	askHost,
	sendPrivate,
	sendPublic,
	setDemoTrigger,
	setupDemoComms,
	simulateWrite,
	tryWriteUserInfo,
	useHostFeatures,
} from './demo/comms';

// 类插件三态：未激活 / 已激活 / 已释放
export type PluginPhase = 'idle' | 'active' | 'disposed';

// 一条生命周期动作记录
export type PluginEvent = {
	// 发生时间戳
	at: number;
	// 动作名
	action: string;
	// 细节说明
	detail: string;
};

// 对外不可变快照，供 React useSyncExternalStore 读取
export type PluginSnapshot = {
	// 当前阶段
	phase: PluginPhase;
	// 最近 12 条动作
	events: readonly PluginEvent[];
	// 最近一次收到的 ping 载荷
	lastPing: unknown;
	// 收到 ping 的计数
	pingCount: number;
};

// 宿主桥 api 类型别名
type Api = HostBridgeProps['api'];

/** 所有类插件共享的生命周期与订阅回收基类 */
export abstract class FederationPlugin {
	// 子类必须给出稳定 id
	abstract readonly id: string;

	// 宿主桥，未激活时为 null
	#api: Api | null = null;
	// 已登记的退订函数
	#offs: Array<() => void> = [];
	// 初始快照
	#snapshot: PluginSnapshot = {
		phase: 'idle',
		events: [],
		lastPing: null,
		pingCount: 0,
	};
	// React 订阅者集合
	#listeners = new Set<() => void>();

	/** 子类通过它读取宿主注入的桥；未激活时为 null */
	protected get api(): Api | null {
		// 返回内部宿主桥
		return this.#api;
	}

	/** 登记退订函数，deactivate 时按逆序统一回收 */
	protected track(off: () => void): void {
		// 收集退订函数
		this.#offs.push(off);
	}

	/** 更新不可变快照并通知 React 视图 */
	protected setSnapshot(next: PluginSnapshot): void {
		// 替换快照引用
		this.#snapshot = next;
		// 通知所有订阅者重渲染
		for (const listener of this.#listeners) listener();
	}

	/** 记录一次动作并刷新快照，便于页面展示类插件状态机 */
	protected record(action: string, detail = ''): void {
		// 构造动作记录
		const event: PluginEvent = { at: Date.now(), action, detail };
		// 新记录置顶并只保留最近 12 条
		this.setSnapshot({
			...this.#snapshot,
			events: [event, ...this.#snapshot.events].slice(0, 12),
		});
	}

	/** 供 useSyncExternalStore 订阅 */
	subscribe = (listener: () => void): (() => void) => {
		// 加入订阅集合
		this.#listeners.add(listener);
		// 返回退订函数
		return () => {
			// 移出订阅集合
			this.#listeners.delete(listener);
		};
	};

	/** 供 useSyncExternalStore 读取稳定快照 */
	getSnapshot = (): PluginSnapshot => this.#snapshot;

	/** 内核建桥后调用；重复 activate 先回收旧订阅 */
	activate(api: Api): void {
		// 已激活过则先释放，避免订阅叠加
		if (this.#api) this.deactivate();
		// 保存宿主桥
		this.#api = api;
		// 执行子类激活钩子
		this.onActivate();
	}

	/** 卸载时先执行子类清理，再逆序释放全部登记订阅 */
	deactivate(): void {
		// 未激活时直接返回，保证幂等
		if (!this.#api) return;
		// 执行子类释放钩子
		this.onDeactivate();
		// 逆序释放全部登记订阅
		for (const off of this.#offs.splice(0).reverse()) off();
		// 清空宿主桥
		this.#api = null;
		// 快照标记为已释放
		this.setSnapshot({ ...this.#snapshot, phase: 'disposed' });
	}

	// 子类必须实现激活逻辑
	protected abstract onActivate(): void;
	// 子类必须实现释放逻辑
	protected abstract onDeactivate(): void;
}

/** 示例类插件：演示完整生命周期、专属通道与宿主能力调用 */
export class DemoClassPlugin extends FederationPlugin {
	readonly id = PLUGIN_ID;

	protected onActivate(): void {
		// 取宿主桥
		const api = this.api;
		// 无桥时直接返回
		if (!api) return;
		// ① 复用统一观测台，装好本工程的 8 类通信订阅
		this.track(setupDemoComms(api));
		// ② 类插件自身再订阅宿主下发，把最新值维护在实例状态里
		const offPing = api.channel?.watch(CHANNELS.ping, (envelope) => {
			// 更新快照：记录最近 ping 并累加计数
			this.setSnapshot({
				...this.getSnapshot(),
				lastPing: envelope.data,
				pingCount: this.getSnapshot().pingCount + 1,
			});
		});
		// 有订阅句柄才登记
		if (offPing) this.track(offPing);
		// 初始化快照为 active
		this.setSnapshot({
			phase: 'active',
			events: [],
			lastPing: null,
			pingCount: 0,
		});
		// 记录一条 activate 事件
		this.record('activate', `已挂载 ${this.id}`);
	}

	protected onDeactivate(): void {
		// 记录一条 deactivate 事件后由基类释放订阅
		this.record('deactivate', `已释放 ${this.id} 的全部订阅`);
	}

	/** 公开回写本工程专属 pong */
	pingHost(): void {
		// 取宿主桥
		const api = this.api;
		// 未激活时忽略
		if (!api) return;
		// 标注触发源
		setDemoTrigger('类插件 · 公开回写');
		// 走统一出口写 pong
		sendPublic(api);
		// 记录动作
		this.record('pingHost', CHANNELS.pong);
	}

	/** 私有草稿：由宿主 watch 回声到本工程 echo */
	sendDraft(): void {
		// 取宿主桥
		const api = this.api;
		// 未激活时忽略
		if (!api) return;
		// 标注触发源
		setDemoTrigger('类插件 · 私有草稿');
		// 走统一出口写私有 draft
		sendPrivate(api);
		// 记录动作
		this.record('sendDraft', CHANNELS.draft);
	}

	/** 向宿主发起专属 RPC 问答 */
	callRpc(): void {
		// 取宿主桥
		const api = this.api;
		// 未激活时忽略
		if (!api) return;
		// 标注触发源
		setDemoTrigger('类插件 · RPC');
		// 发起 ask RPC
		void askHost(api);
		// 记录动作
		this.record('callRpc', CHANNELS.ask);
	}

	/** 命令 / Toast / 独立窗同步 */
	invokeCapabilities(): void {
		// 取宿主桥
		const api = this.api;
		// 未激活时忽略
		if (!api) return;
		// 标注触发源
		setDemoTrigger('类插件 · 宿主能力');
		// 调宿主能力三件套
		useHostFeatures(api);
		// 记录动作
		this.record('invokeCapabilities', 'command / toast / window');
	}

	/** 模拟 HTTP 写入，触发宿主主题通知 */
	simulateHttpWrite(): void {
		// 取宿主桥
		const api = this.api;
		// 未激活时忽略
		if (!api) return;
		// 标注触发源
		setDemoTrigger('类插件 · 模拟写入');
		// 调统一出口模拟写
		simulateWrite(api);
		// 记录动作
		this.record('simulateHttpWrite', '/demo/records');
	}

	/** 尝试改写宿主只读快照，演示 CHANNEL_DENIED */
	tryOverrideUserInfo(): void {
		// 取宿主桥
		const api = this.api;
		// 未激活时忽略
		if (!api) return;
		// 标注触发源
		setDemoTrigger('类插件 · 尝试改写 userInfo');
		// 尝试写只读通道
		tryWriteUserInfo(api);
		// 记录动作
		this.record('tryOverrideUserInfo', 'userInfo (read-only)');
	}
}

/** 暴露给内核的单例：activate / deactivate 由 src/index.ts 转发 */
export const classPlugin = new DemoClassPlugin();
```

```ts
// demo-class-plugin/src/index.ts —— 把生命周期委托给类插件单例
// MF Remote 暴露模块：宿主按清单 expose './ClassPluginApp' 动态加载
import type { HostBridgeProps } from '@dnhyxc-ai/federation-kit';
import ClassPluginApp from './ClassPluginApp';
import { classPlugin } from './DemoClassPlugin';
import './styles.css';

// default 导出 React 视图
export default ClassPluginApp;

// pickPluginLifecycle 优先读 named export；把生命周期委托给类插件单例
export function activate(api: HostBridgeProps['api']): void {
	// 激活单例
	classPlugin.activate(api);
}

export function deactivate(): void {
	// 释放单例
	classPlugin.deactivate();
}
```

#### 4.5.9 `templates/demo-iframe/src/{applyHostAppearance.ts,iframeHostClient.ts}` — 不可信 iframe 与握手协议

```ts
/** iframe 侧宿主外观落盘：与 federation-kit HostIframeAppearance 协议同构，零依赖 */

/** 宿主随 init / appearance 下发的只读外观快照 */
export type HostIframeAppearance = {
	/** 浅 / 深档 */
	theme: 'light' | 'dark';
	/** 宿主真实 html.dark 状态，须优先于 theme 决定是否给 iframe 加 .dark */
	darkClass?: boolean;
	/** 宿主下发的已解析 CSS 变量 */
	cssVars: Record<string, string>;
};

/** 仅接受 --demo-* 白名单，防止宿主误下发无关变量覆盖 iframe 私有样式 */
const HOST_SYNC_VAR_RE = /^--demo-[a-z0-9-]+$/;

/** 指纹去重：同一外观连续推送时不重复写 DOM */
let lastAppliedFp = '';

/** 将 HostIframeAppearance 写入 iframe 文档根，返回本次是否实际产生变化 */
export function applyHostAppearance(appearance: HostIframeAppearance): boolean {
	// 优先遵守宿主的 darkClass，缺省才退回 theme==='dark'
	const darkClass = appearance.darkClass ?? appearance.theme === 'dark';
	// 组合指纹用于去重
	const fp = `${appearance.theme}|${darkClass}|${JSON.stringify(appearance.cssVars)}`;
	// 相同外观直接跳过，避免重复布局
	if (fp === lastAppliedFp) return false;
	// 记录本次指纹
	lastAppliedFp = fp;
	// 获取 iframe 文档根供 Tailwind 工具类解析变量
	const root = document.documentElement;
	// 获取 body 以覆盖只针对 body 编写的规则
	const body = document.body;
	// 逐项写入宿主下发的已解析变量
	for (const [name, value] of Object.entries(appearance.cssVars)) {
		// 仅接受白名单、非空且不含未解析 var( 的值
		if (!value || !HOST_SYNC_VAR_RE.test(name) || value.includes('var(')) continue;
		// 写到根元素供全部 Tailwind 工具类解析
		root.style.setProperty(name, value);
		// body 同步写一份，覆盖任何只针对 body 的样式
		body.style.setProperty(name, value);
	}
	// 与宿主 .dark 对齐，保证 dark: 工具类与宿主一致
	root.classList.toggle('dark', darkClass);
	// body 同步，兼容按 body.dark 编写的规则
	body.classList.toggle('dark', darkClass);
	// 原生控件与滚动条跟随
	root.style.colorScheme = appearance.theme;
	// 通知调用方本次确实产生了变化
	return true;
}
```

```ts
// iframeHostClient.ts —— 与 federation-kit/attachIframeBridge 对齐的最小 postMessage 客户端
// 文件头部另含与宿主逐字一致的频道常量与同构日志出口：
//   const CHANNEL = '__IFRAME_CHANNEL__';   // 默认 dnhyxc-mf-iframe，与宿主 iframe.channel 同源
//   export const PLUGIN_ID = 'demoIframe';
//   export function setDemoTrigger(label) / export function log(way, direction, name, payload, meta)
// 放在本文件而不是 demo/comms.ts，让握手期的 locale / appearance 推送也走同一出口与序号，
// 避免 iframe 文档里出现两套编号。下面完整列出握手函数 connectIframeHost 与 buildBridge。
import { applyHostAppearance, type HostIframeAppearance } from './applyHostAppearance';

// 待回执的 RPC 调用表：rpc id → resolve/reject
const pending = new Map<
	string,
	{ resolve: (value: unknown) => void; reject: (error: Error) => void }
>();
// 通道订阅表：channelKey → handler 集合
const channelHandlers = new Map<string, Set<(envelope: ChannelEnvelope) => void>>();
// ask 处理器表：channelKey → handler（宿主经 channel-ask 发起）
const channelAskHandlers = new Map<
	string,
	(envelope: ChannelEnvelope) => unknown | Promise<unknown>
>();
// 通道快照表：channelKey → 最近一次数据
const channelSnapshots = new Map<string, unknown>();
// 主题订阅表：topic → handler 集合
const topicHandlers = new Map<string, Set<(data?: unknown) => void>>();

// scope:'plugin' 与公开短名分开存，避免同名覆盖
function channelKey(name: string, opts?: ChannelOpts): string {
	// 私有范围加 plugin: 前缀隔离
	return opts?.scope === 'plugin' ? `plugin:${name}` : name;
}

function post(msg: unknown): void {
	// 统一发往父窗口；宿主侧 attachIframeBridge 按 origin 校验
	window.parent.postMessage(msg, '*');
}

function rpc<T = unknown>(method: string, ...args: unknown[]): Promise<T> {
	// 生成唯一 rpc id
	const id = `rpc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
	// 返回 Promise，回执由 onMessage 的 rpc-result 分支兑现
	return new Promise<T>((resolve, reject) => {
		// 登记待回执
		pending.set(id, { resolve: (v) => resolve(v as T), reject });
		// 发出 rpc 信封
		post({ channel: CHANNEL, type: 'rpc', id, method, args });
	});
}

/** 握手 Host：ready → init；之后 api.channel / event.onTopic / ui.showToast 全部走 RPC */
export function connectIframeHost(pluginId = PLUGIN_ID): Promise<ConnectedBridge> {
	// 返回握手 Promise，成功时给出 ConnectedBridge
	return new Promise((resolve, reject) => {
		// 是否已结束握手（成功或失败）
		let settled = false;
		// ready 轮询定时器句柄
		let timer = 0;
		// 清理：停轮询、移除消息监听
		const disconnect = () => {
			// 停止 ready 轮询
			window.clearInterval(timer);
			// 移除消息监听
			window.removeEventListener('message', onMessage);
		};
		// 失败收口：只结算一次并清理
		const fail = (error: Error) => {
			// 已结算则忽略
			if (settled) return;
			// 标记已结算
			settled = true;
			// 清理定时器与监听
			disconnect();
			// 以错误拒绝 Promise
			reject(error);
		};
		// 消息处理器：处理 init / locale / appearance / topic / channel / channel-ask / rpc-result
		const onMessage = (ev: MessageEvent) => {
			// 取消息体
			const data = ev.data as Record<string, unknown>;
			// 非本频道消息一律忽略
			if (!data || data.channel !== CHANNEL) return;

			// 握手完成：停 ready 轮询，但保留 listener 收后续消息
			if (data.type === 'init') {
				// 握手成功：停掉 ready 轮询
				window.clearInterval(timer);
				// 读取宿主随 init 下发的 appearance 快照
				const appearance = data.appearance as HostIframeAppearance | undefined;
				// 有快照则立刻落盘；没有则保持 preview-theme.css 默认外观
				if (appearance) applyHostAppearance(appearance);
				// 重复 init 不重建 bridge
				if (settled) return;
				// 标记已结算
				settled = true;
				// 用 init 数据构建 bridge 并兑现 Promise
				resolve(buildBridge(data));
				return;
			}
			// 宿主语言推送（第 3 类通信的 iframe 侧表现）
			if (data.type === 'locale') {
				// 记录语言推送，触发原因标成内核自动
				log('event', 'host→iframe', 'locale', data, {
					trigger: 'auto:kernel-locale',
				});
				return;
			}
			// 宿主外观热推：写入 iframe 自身 :root / .dark，并按既有观测台口径打印
			if (data.type === 'appearance') {
				// 读取宿主下发的外观快照
				const appearance = data.appearance as HostIframeAppearance | undefined;
				// 仅在实际变化时落盘与打印，避免重复布局与日志刷屏
				if (appearance && applyHostAppearance(appearance)) {
					// 记录外观变化
					log('event', 'host→iframe', 'appearance', appearance, {
						trigger: 'auto:kernel-appearance',
					});
				}
				return;
			}
			// 宿主主题推送
			if (data.type === 'topic' && typeof data.topic === 'string') {
				// 分发给所有订阅该主题的处理器
				for (const handler of topicHandlers.get(data.topic) ?? [])
					handler(data.data);
				return;
			}
			// 通道信封：订阅时宿主会立刻补推一次快照
			if (data.type === 'channel' && typeof data.name === 'string') {
				// 计算通道键（区分私有范围）
				const key = channelKey(data.name, { scope: data.scope as 'plugin' | undefined });
				// 取出信封
				const envelope = (data.data ?? {}) as ChannelEnvelope;
				// 缓存快照，供 api.channel.get 同步读
				channelSnapshots.set(key, envelope.data);
				// 分发给订阅者
				for (const handler of channelHandlers.get(key) ?? []) handler(envelope);
				return;
			}
			// 宿主经 channel.handle 发起的问答，回复走 channel.reply
			if (data.type === 'channel-ask' && typeof data.name === 'string') {
				// 计算通道键
				const key = channelKey(data.name, { scope: data.scope as 'plugin' | undefined });
				// 取本地 handler
				const handler = channelAskHandlers.get(key);
				// 回执 id
				const askId = typeof data.id === 'string' ? data.id : '';
				// 执行 handler 并回执，异常也转成失败回执
				void Promise.resolve()
					.then(() => handler?.((data.data ?? {}) as ChannelEnvelope))
					.then((value) => rpc('channel.reply', askId, true, value))
					.catch((e) =>
						rpc('channel.reply', askId, false, e instanceof Error ? e.message : String(e)),
					);
				return;
			}
			// RPC 回执
			if (data.type === 'rpc-result') {
				// 取待回执项
				const p = pending.get(String(data.id ?? ''));
				// 无对应项直接忽略
				if (!p) return;
				// 移除待回执
				pending.delete(String(data.id ?? ''));
				// 成功 resolve，失败 reject
				if (data.ok) p.resolve(data.value);
				else p.reject(new Error(String(data.error ?? 'RPC_FAILED')));
			}
		};

		function buildBridge(init: Record<string, unknown>): ConnectedBridge {
			// 插件信息缺省回落到清单约定值
			const plugin = (init.plugin as ConnectedBridge['plugin']) ?? {
				id: PLUGIN_ID,
				version: '1.0.0',
				routePath: '/demo-iframe',
			};
			// 组装与可信 Remote 同形的 api 表面
			return {
				api: {
					// 当前主题：来自 init 快照
					theme: (init.theme as string) ?? 'light',
					// 当前语言：来自 init 快照
					locale: (init.locale as string) ?? 'zh-CN',
					event: {
						onTopic: (topic, handler) => {
							// 取或建订阅集合
							let set = topicHandlers.get(topic);
							// 首次订阅才向宿主要 topic
							if (!set) {
								set = new Set();
								topicHandlers.set(topic, set);
								void rpc('event.onTopic', topic);
							}
							// 加入处理器
							set.add(handler);
							// 返回退订
							return () => {
								// 移除处理器
								set?.delete(handler);
								// 还有订阅者就保留
								if (set?.size) return;
								// 无订阅者则清理并通知宿主
								topicHandlers.delete(topic);
								void rpc('event.offTopic', topic);
							};
						},
						offTopic: (topic, handler) => {
							// 取订阅集合
							const set = topicHandlers.get(topic);
							// 移除处理器
							set?.delete(handler);
							// 还有订阅者就保留
							if (set?.size) return;
							// 清理并通知宿主
							topicHandlers.delete(topic);
							void rpc('event.offTopic', topic);
						},
					},
					channel: {
						get: (name, opts) => channelSnapshots.get(channelKey(name, opts)),
						set: (name, data, opts) => rpc('channel.set', name, data, opts),
						on: (name, handler, opts) => {
							// 计算通道键
							const key = channelKey(name, opts);
							// 取或建订阅集合
							let set = channelHandlers.get(key);
							// 首次订阅才向宿主登记
							if (!set) {
								set = new Set();
								channelHandlers.set(key, set);
								void rpc('channel.on', name, opts);
							}
							// 加入处理器
							set.add(handler);
							// 返回退订
							return () => {
								// 移除处理器
								set?.delete(handler);
								// 还有订阅者就保留
								if (set?.size) return;
								// 清理并通知宿主退订
								channelHandlers.delete(key);
								void rpc('channel.off', name, opts);
							};
						},
						off: (name, handler) => {
							// 公开短名键
							const key = channelKey(name);
							// 取订阅集合
							const set = channelHandlers.get(key);
							// 移除处理器
							set?.delete(handler);
							// 还有订阅者就保留
							if (set?.size) return;
							// 清理并通知宿主
							channelHandlers.delete(key);
							void rpc('channel.off', name);
						},
						request: (name, data, opts) =>
							rpc('channel.request', name, data, opts),
						handle: (name, handler, opts) => {
							// 计算通道键
							const key = channelKey(name, opts);
							// 登记被问答的处理器
							channelAskHandlers.set(key, handler);
							// 通知宿主已登记
							void rpc('channel.handle', name, opts);
							// 返回注销
							return () => {
								// 移除处理器
								channelAskHandlers.delete(key);
								// 通知宿主注销
								void rpc('channel.unhandle', name, opts);
							};
						},
					},
					ui: { showToast: (options) => void rpc('ui.showToast', options) },
				},
				plugin,
				disconnect,
			};
		}

		// 先挂消息监听，避免错过极快的 init
		window.addEventListener('message', onMessage);
		// 已发送 ready 计数
		let attempts = 0;
		// 每 400ms 发一次 ready 直到收到 init
		timer = window.setInterval(() => {
			// 已结算则停表
			if (settled) {
				window.clearInterval(timer);
				return;
			}
			// 累加尝试次数
			attempts += 1;
			// 发送 ready 握手包
			post({ channel: CHANNEL, type: 'ready', pluginId });
			// 超过 25 次（约 10s）判定握手超时
			if (attempts > 25) fail(new Error('iframe host handshake timeout'));
		}, 400);
		// 立即先发一次，缩短首屏等待
		post({ channel: CHANNEL, type: 'ready', pluginId });
	});
}
```

### 4.6 `templates/demo-workspace`：工作区清单与 8 进程并行脚本

```yaml
# pnpm-workspace.yaml —— 宿主根 + 6 个示例子项目同属一个 workspace，pnpm install 一次装齐
packages:
  # 宿主自身
  - '.'
  # 6 个示例子项目目录
  - 'demo-apps/*'
```

```js
// 对应 §4.4 步骤 4。零依赖并行启动：宿主、6 个示例子项目与清单服务
import { spawn } from 'node:child_process';

// commands 数组 8 条 = 8 个进程（宿主 + 6 子项目 + 清单服务），与 CLI README 的「8 个进程」一致
const commands = [
	// 宿主 Vite（默认 5173）
	['宿主 Vite', 'pnpm', ['dev']],
	// React 单页 Remote（8001）
	['React 单页 Remote', 'pnpm', ['--dir', 'demo-apps/remote', 'dev']],
	// Vue 单页 Remote（8003）
	['Vue 单页 Remote', 'pnpm', ['--dir', 'demo-apps/vue', 'dev']],
	// React 多路由 Remote（8005）
	['React 多路由 Remote', 'pnpm', ['--dir', 'demo-apps/react-routes', 'dev']],
	// Vue 多路由 Remote（8007）
	['Vue 多路由 Remote', 'pnpm', ['--dir', 'demo-apps/vue-routes', 'dev']],
	// 类插件 Remote（8011）
	['类插件 Remote', 'pnpm', ['--dir', 'demo-apps/class-plugin', 'dev']],
	// 不可信 iframe（8009）
	['不可信 iframe', 'pnpm', ['--dir', 'demo-apps/iframe', 'dev']],
	// 清单服务（6292，托管 local-registry.json 并提供宿主壳页）
	['清单服务', 'pnpm', ['federation:emulator']],
];

// 已启动的子进程句柄集合，用于统一回收
const children = [];
// 是否正在停止，避免重复触发 stop 递归
let stopping = false;

function stop() {
	// 已进入停止流程则直接返回
	if (stopping) return;
	// 标记停止中
	stopping = true;
	// 逐个发送 SIGTERM，让 Vite / emulator 自行收尾
	for (const child of children) child.kill('SIGTERM');
}

// 逐条命令启动
for (const [label, command, args] of commands) {
	// 继承 stdio 让各工程日志直接进同一终端；Windows 下需要 shell
	const child = spawn(command, args, { stdio: 'inherit', shell: process.platform === 'win32' });
	// 记录句柄
	children.push(child);
	// 监听子进程退出
	child.on('exit', (code) => {
		// 非零退出且不是主动停止时才判定异常
		if (code && !stopping) {
			// 打印是哪个工程挂了
			console.error(`[dev:demo] ${label} 退出（code=${code}）`);
			// 停掉其余进程，避免半启动状态
			stop();
			// 把退出码透传给父进程
			process.exitCode = code;
		}
	});
	// 打印已启动信息，便于确认 8 个进程都起来了
	console.log(`[dev:demo] ${label} 已启动：${command} ${args.join(' ')}`);
}

// Ctrl+C 时统一回收
process.on('SIGINT', stop);
// kill 信号同样统一回收
process.on('SIGTERM', stop);
// 提示宿主地址与控制台过滤关键字（端口由 __DEV_PORT__ 替换）
console.log('[dev:demo] 打开 http://127.0.0.1:__DEV_PORT__/ 并按 [mf-demo] 过滤控制台');
```

### 4.7 模板依赖约束：`@/federation` 门面单向依赖防 TDZ

| 约束 | 具体规则 | 违反后果 | 测试护栏（`test/cli.test.ts`） |
| --- | --- | --- | --- |
| 门面不得被装配期模块反向导入 | `runtime/index.ts` 及其装配期依赖（`commsProbe.ts`、`demoChannels.ts`、`channelMirror.ts`、`windowSync.ts`、`writeNotify.ts`、`theme/hostAppearance.ts`）只能 import `@dnhyxc-ai/federation-kit` 的模块级 API 与本地叶子模块，**不得** `from '@/federation'` | 形成 `runtime → commsProbe → federation/index → runtime` 环，`federation/index.ts` 求值期读 `federationApp` 命中 TDZ，浏览器直接白屏（`Cannot access 'federationApp' before initialization`） | 断言 `commsProbe.ts` 不含 `from '@/federation'`；对 `src/**` 建 import 图做 DFS 环检测，任何回边失败 |
| 门面不得在模块求值期读句柄 | `federation/index.ts` 只做 re-export，不写 `export const mf = federationApp` 之类的顶层求值 | 同上，门面一旦提前求值就把环变成硬错误 | 断言门面不含 `export const mf =` |
| 业务页只看门面 | `views/**`、`layout/**` 统一 `import { channels } from '@/federation'`，不直接写 kit | 绕过门面后无法享受实例上下文自动进入，且容易再引环 | 断言门面含 `from '@dnhyxc-ai/federation-kit'` 与 `channels,` |
| 子项目不 import 宿主代码 | 6 个子项目只依赖 `@dnhyxc-ai/federation-kit` 类型与自身 `src/demo/comms.ts` | 会跨工程耦合、构建失败 | 各子项目 `comms.ts` 只 import `HostBridgeProps` 类型 |
| 探针实例由 runtime 注入 | 探针安装在 `lifecycle.afterStart`，释放挂在 `onDisposeHost` | 若在模块顶层安装，StrictMode 重复挂载会叠加订阅 | 断言 `runtime/index.ts` 含 `installDemoCommsProbe()` |

**为什么是「单向依赖」而非双向**：ESM 的模块求值是深度优先、先父后子；`federation/index.ts` 顶层 `export { federationApp } from './runtime'` 只要被任何装配期模块引用，就会在 `runtime/index.ts` 执行到一半时被拉起来，拿到尚未初始化的 `const federationApp`（TDZ）。因此模板把「业务统一入口」与「装配期依赖」严格分层：**装配期只能向下（kit / 叶子模块），业务页才能向上（门面）**。

---

## 五、注意事项 / 风险点与验收清单

### 5.1 注意事项与风险点

| # | 风险 / 注意点 | 说明 | 规避方式 |
| --- | --- | --- | --- |
| R1 | 端口三处漂移 | 宿主清单地址、子项目 `vite.config.ts` 的 `port`/`base`、`iframeHostClient` 频道，任何一处手改都会导致验签失败或握手超时 | 统一走 `TemplateVars`；改端口用 `create --port` 等参数重新生成，或改完跑 `federation-cli sign` 重签 |
| R2 | 清单顺序被误当成「可信在前」 | `buildDemoRegistry` 顺序为 `demoRemote → demoVue → demoReactRoutes → demoVueRoutes → demoIframe → demoClassPlugin`（类插件排在 iframe 之后），测试按此顺序断言 | 新增示例只能追加到数组尾部，不要插队 |
| R3 | 给 `userInfo` 配 `channelRelays` | 转发以内核 `host` 身份写公开通道，会覆盖宿主 `channels.seeds` 快照，子项目永远读到旧值 | 清单里 `userInfo` 只声明、不配 relay；测试断言 `channelRelays` 前后端都不含 `userInfo` |
| R4 | 把 `userInfo` 放进 `restricted` | `restricted` 是硬禁止（读写都不行），放进去会导致子项目即使声明并订阅也收不到 | `restricted: ['getUserInfo']` 只放硬禁止示例；`userInfo` 靠 seed 所有权实现只读 |
| R5 | 子项目写共享通道被 `CHANNEL_DENIED` | `ChannelBus.set` 用 `fromByChannel` 记所有权；宿主 `channels.set('echo')` 后该通道归 host | `pong` 与 `echo` 拆成两个名字物理隔离；`sendPublic` 仍包 `try/catch` 把拒绝转成 `→host(denied)` 日志 |
| R6 | 一次点击日志刷屏 | 旧版共享通道 + 跨工程 relay 广播 + 内核回声 | 每工程专属通道；探针 `watchPlugins({ fromPlugin: true, replay: false, scope: 'all' })`；`DEMO_VERBOSE = false` 默认静默 `sync` / `capability trace` |
| R7 | iframe 被压成 150px | 祖先高度链条断裂导致 `h-full` 解析不到确定高度 | `index.css` 给 `html,body,#root { height: 100% }`、`App.tsx` 根 `h-full w-full`、`Layout` `h-full flex-col` + `min-h-0 flex-1`、`LayoutPluginPage` `pageShell` + `className="h-full min-h-0"`、`PluginPageShell` 内层 `overflow-auto` |
| R8 | StrictMode 下 iframe 桥停在 `about:blank` | 双次 effect 让 cleanup 后的 iframe 不再重挂 | `main.tsx` 不包 `<StrictMode>`（与 `apps/frontend` 一致） |
| R9 | `--force` 把旧签名弄坏 | 重新生成密钥会让旧清单验签全失败 | `initDevEnvironment({ reuseKeys: demo && registryExists })`；`--force` 跳过清单覆盖；测试断言 `--force` 前后清单与公钥字节一致 |
| R10 | `__VAR__` 残留 | 新增模板变量忘了写进 `vars` 时，`renderTemplate` 会原样保留未提供占位 | 测试遍历生成物断言不残留 `/__[A-Z0-9_]+__/`（`.pem` / `.svg` 除外） |
| R11 | `gitignore` 被打包丢弃 | npm 打包会忽略名为 `.gitignore` 的文件 | 模板里命名为 `gitignore`，由 `targetFileName` 还原 |
| R12 | 模板目录夹带本机文件 | 模板目录可能残留 `node_modules` / `.DS_Store` | `listTemplateFiles` 显式跳过这两类并 `sort()` 保证生成顺序稳定 |
| R13 | 路由子路径刷新 404 | 内核动态路由只覆盖精确 `routePath` | 宿主 `mergeRoutes` 给每条动态路由补 `/*`；子项目整页态用真路由、扩展点态退回内存 / 内部 state |
| R14 | 扩展点态抢占地址栏 | 清单把整页插件也注册成 `demo.read/toolbar` 贡献，会在首页再挂一份 | `isSubtreeActive` / `isHostRouteActive` 段边界判断，整页态才写 URL |
| R15 | 直接跑 `create --no-demo` | 宿主 `package.json` 会残留指向不存在脚本的 `dev:demo` | `runCreate` 在 `--no-demo` 分支删除 `scripts['dev:demo']` |

### 5.2 验收清单（手动 + 自动化）

| # | 用例 | 步骤 | 期望 |
| --- | --- | --- | --- |
| AC1 | 一键生成 | `federation-cli create demo-host --cwd /tmp` | 生成宿主 + 6 个子工程 + `pnpm-workspace.yaml` + `scripts/dev-demo.mjs`，输出 `create ok: ... 生成 N 个文件` |
| AC2 | 现签清单 | 查看 `local-registry.json` | 6 条描述符，`signatureScheme` 全为 `admission-v1`，`sign --check` 通过并打印 `OK  6 plugins` |
| AC3 | 端口不漂移 | `create --port 5300 --remote-port 8101` 后查各文件 | 宿主 vite `port: 5300`、子项目 `port = 8101`、清单 `entry` 同步为 `8101` |
| AC4 | 默认子项目数 | 数 `demo-apps/` 目录 | 恰好 6 个：`remote / vue / react-routes / vue-routes / class-plugin / iframe` |
| AC5 | 8 进程启动 | `pnpm install && pnpm dev:demo` | 终端打印 8 条 `[dev:demo] ... 已启动`；5173 / 6292 / 8001 / 8003 / 8005 / 8007 / 8009 / 8011 均可访问 |
| AC6 | 6 插件自动加载 | 打开 `http://127.0.0.1:5173/` | 首页 6 张通信卡片与 6 个子项目导航卡全部可用，`enabled/prefs.ts` 默认启用 6 个 id |
| AC7 | 8 类通信日志 | 控制台按 `[mf-demo]` 过滤，逐类点按钮 | `channel` / `rpc` / `topic` / `event` / `point` / `iframe` / `sync`（`DEMO_VERBOSE=true`）/ `window` / `capability` 均有双向日志 |
| AC8 | 专属通道闭环 | 点某工程卡片「私有下发」 | 只出现该工程 `demo.<前缀>.draft → echo` 的 2~4 条日志，其它工程无输出 |
| AC9 | userInfo 只读 | 首页点「更新 userInfo」；子项目点「尝试改写 userInfo」 | 子项目页面显示最新快照；改写被拒并打印 `→host(denied)` |
| AC10 | 主题跟随 | Header 或 `/setting/theme` 切 6 主题 × 8 强调色 | 5 个可信 Remote 即时跟随（CSS 变量继承），iframe 收 `appearance` 快照后同帧变化并打一条 `event host→iframe appearance` |
| AC11 | 多路由刷新保持 | 打开 `/demo-react-routes/comms` 与 `/demo-vue-routes/detail` 后刷新 | 停在当前子页；前进 / 后退同步；首页扩展点内切页不改地址栏 |
| AC12 | `--force` 幂等 | 再次 `create demo-host --force` | 打印「跳过 N 个已存在文件」与「已跳过清单」；清单与 `.federation/dev-public.pem` 字节不变 |
| AC13 | `--no-demo` 回退 | `create bare-host --no-demo` | 只出宿主，清单为空、无 `demo-apps/`、`package.json` 无 `dev:demo` |
| AC14 | 非法输入拒绝 | `create ../x`、`create demo-host`（目录非空且无 `--force`）、`create a --template nope` | 分别报「非法项目名」「目录已存在且非空」「找不到模板」 |
| AC15 | 模块环护栏 | `pnpm --filter @dnhyxc-ai/federation-cli test` | import 图 DFS 环检测为空；`commsProbe` 不含 `from '@/federation'`；产物无 `__VAR__` 残留 |
| AC16 | 静态契约校验 | 把某条 relay 的 `to` 改成未声明通道后跑 `federation-cli check --registry local-registry.json` | 输出 `[check] <id> relay-to-not-declared: ...`，退出码 1 |

