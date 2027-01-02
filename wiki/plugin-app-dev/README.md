# 插件与子应用开发指南

本指南根据主站宿主接入代码、注册表运行时，以及各类 Remote / 插件仓的真实实现整理。示例全部使用虚拟名称，便于你对照步骤做成自己的应用。

主站当前宿主 API 版本为 **`1.0.0`**。插件清单里的 `hostApiRange` 必须覆盖这个版本，常用写法是 `"^1.0.0"`。

> **宿主侧接入已收口到单一入口**：主站宿主统一使用 `createFederationApp`（单函数、按 17 组顶层字段装配）+ `<FederationAppProvider>` + `<PointSlot>` + `<PluginView>`，全部从根入口 `@dnhyxc-ai/federation-kit` 导入（`core`/`react`/`preset` 子路径已删除）。旧的 `createFederation` / `defineHostApp` / `<FederationApp>` / `<ExtensionSlot>` / `<PluginHostView>`、`hostChannel` / `listenPluginChannels` 与子路径入口均已删除，不可再用。**扩展点机制与清单存储已下沉到 kit**（`core/extensionPoint.ts`、`core/hostPointSession.ts`、`registry/store.ts`、`registry/clash.ts`、`registry/cache.ts`）：主仓 `extensions/` 只保留 `catalog` / `index` / `command` / `usePointContext` 声明，`registry/` 只注入 IO；宿主通信统一为 `channels` / `topics` 门面。插件生命周期统一 `activate(api)` / `deactivate()`（`setup(api)` 已删除）；插件作者视角的清单字段、权限、主题与通道规则不变。旧 API → 新 API 的完整迁移对照见仓库内 `packages/federation-kit/docs/迁移对照.md`。

## 阅读顺序

1. [总览与选型](./01-总览与选型.md)：先判断你要做的是哪一种子应用或插件。
2. [主站能接入插件的地方，以及能拿到什么](./02-主站接入点与宿主能力.md)：按主站真实页面列出每一处口子、能挂哪一种插件、能读到哪些数据和命令。
3. [注册表字段全解](./03-注册表字段全解.md)：每一条清单字段的含义、默认值和冲突规则。
4. [HostBridge 与权限](./04-HostBridge与权限.md)：插件能拿到的每一个 `api` 方法和参数。
5. [宿主数据主题](./14-宿主数据主题.md)：已打开的插件如何在宿主写入成功后重拉自己的列表。配置、方法和信封都在这一章。
6. [主子全局通道](./15-主子全局通道.md)：主站和已声明插件如何按通道名交换载荷，并读取最后一次快照。宿主全局收发统一走 `channels` / `topics` 门面（监听插件侧消息用 `channels.watchPlugins`）；从 `@/federation` 调用已绑定主站实例，直接 import kit 才需自行持有 `app`。
7. [全局通信统一门面与主子接入](./16-全局通信统一门面与主子接入.md)：**现行架构权威说明**。第 0.4 节按「主站主动发 / 子项目主动发 / 公开与私有通道主子收发对照 / 两端监听 / 两端配置」汇总全部 8 类主子通信方式（§0.4.4 可直接照抄公开、私有通道的发送与监听代码）；其余章节逐个配置、方法、参数讲清 `channels` / `topics` 门面、`CapabilitySnapshot` 冻结门闩、清单 `host.channelRelays` 自描述转发 + 宿主 `channels.seeds` 快照（内核自动推导安装）、验签与自动注入，并给出主站 + React / Vue / iframe 子应用的完整接入示例。新接入或排查建议先读这一章。
8. [准入契约签名运行过程与工作原理](./17-准入契约签名运行过程与工作原理.md)：**`admission-v1` 信任锚权威说明**。从发布上架视角讲清这套方案的目的、实际运行过程、被签字段白名单与稳定序列化、ECDSA 验签与保存即签、作用与信任边界、改动后是否需要重签的决策表。发布与改清单前建议先读这一章。
9. 按形态跟着做：
   - [React 可信子应用](./05-React可信子应用.md)
   - [Vue 可信子应用](./06-Vue可信子应用.md)
   - [多页与仅路由子应用](./07-多页与仅路由子应用.md)
   - [不可信 iframe 子应用](./08-不可信iframe子应用.md)
   - [布局页与产品区插件](./09-布局页与产品区插件.md)
   - [扩展点插件](./10-扩展点插件.md)
   - [独立窗插件](./11-独立窗插件.md)
   - [多 expose 插件仓](./12-多expose插件仓.md)
10. [发布、上架与验收](./13-发布上架与验收.md)：补齐 `federation-cli create/init/sign/types/emulator/check` 命令口径、`create` 生成的 7 工程（宿主 + 6 个子项目）端口矩阵、`pnpm dev:demo` 并行启动与 `admission-v1` 握手自检。

> **一键起本地联调环境**：`federation-cli create <name>` 默认生成 Web-only 宿主（5173）+ 5 个可信 MF Remote（React 单页 8001、Vue 单页 8003、React 多路由 8005、Vue 多路由 8007、类插件 8011）+ 1 个不可信 iframe（8009）+ 清单 emulator（6292）+ 现签 `admission-v1` 清单 6 条描述符，`pnpm dev:demo` 一次并行起 8 个进程；`federation-cli check --registry local-registry.json` 在签名前静态校验通道白名单、relay 与 seeds 对齐。生成产物与通信演示逐行注释见 [16-全局通信统一门面与主子接入](./16-全局通信统一门面与主子接入.md) 第 14 节。

## 本指南里的虚拟项目

| 虚拟名称 | 形态 | 建议端口 |
| --- | --- | --- |
| `atelier-react` | React Module Federation 整页子应用 | 9100 |
| `atelier-vue` | Vue Module Federation 整页子应用 | 9101 |
| `atelier-pages` | React 多页内存路由子应用 | 9110 |
| `atelier-route` | 只注入路由、不进全局侧栏 | 9111 |
| `atelier-sandbox` | 不可信 iframe 子应用 | 9112 |
| `atelier-handbook` | 同一 Remote、多条清单、按 `routePath` 打开不同页 | 9113 |
| `atelier-plugins` | 一个 Remote、多个 expose 的官方插件仓 | 9108 |

这些名字只出现在本指南。接入时请换成你自己的包名、插件 `id`、`remoteName`、路由和端口。

## 宿主已经固定、插件不能自造的名字

下面这些是主站源码里的闭集。插件只能选用，不能发明新值：

- 布局 `layout`：目前只有 `english-learning`，对应路径前缀 `/english-learning`。
- 产品区 `areaMenu.area`：目前宿主侧栏只渲染 `english-learning`。
- 扩展点 `host.pointId`：必须是宿主目录里已登记的点。主站哪一页、哪个位置能挂，见第 2 章第 1 节。
- 槽位 `host.slot`：必须是该点真实存在的槽名。每个槽用户看见什么、插件该读哪一份载荷，见第 2 章。

插件自己的 `id`、标题、`routePath`、`remoteName`、`expose` 可以自定，但必须在整份清单里唯一，且布局插件的 `routePath` 必须是布局前缀下的子路径。
