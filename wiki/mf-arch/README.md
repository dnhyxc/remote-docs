# 微前端架构实现与维护

> 依据 `packages/federation-kit`、`apps/frontend/src/federation` 以及当前接入的子应用 / 插件源码整理。  
> 日期：2026-12-26；2026-12-28 更新。13→15 说明当前全局通信的实现原理、逐逻辑拆解与治理落地；16 专题说明准入契约签名（admission-v1）的目的、实际运行过程、工作原理与作用边界。读者目标：看完能在别的项目落地同一套架构，并能按步骤维护本仓库。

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
| [05-冷启动到路由就绪](./05-冷启动到路由就绪.md) | 从 `createFederation` / `mf.start()` 到侧栏与路由壳进内存，逐步说清每一步 |
| [06-插件上屏完整路径](./06-插件上屏完整路径.md) | 从点开路由到 `ensurePlugin` → `loadRemote` → Remote 画在屏幕上 |
| [07-Bridge与权限如何裁剪](./07-Bridge与权限如何裁剪.md) | `createHostBridge` 如何按 permissions 拼出冻结 `api`，每扇门开什么 |
| [08-样式隔离与Portal如何生效](./08-样式隔离与Portal如何生效.md) | 捕获窗、认领、选择器改写、`insertRule`、body 弹层收编如何配合 |
| [09-扩展点从目录到上屏](./09-扩展点从目录到上屏.md) | catalog → session → `useHostPointPage` → `HostPoint` → 插件 `modules.point` |
| [10-Vue挂载与iframe握手](./10-Vue挂载与iframe握手.md) | Vue `mount(el, bridge)` 如何包成 React 组件；不可信页如何 ready / init / rpc |
| [11-宿主数据主题如何投递](./11-宿主数据主题如何投递.md) | 成功写入如何按注册表识别、合并、按页面和插件投递；为什么不用 `point.subscribe` 或写死路径 |
| [12-主子全局通道如何投递](./12-主子全局通道如何投递.md) | 首版命名通道如何按注册表门闩投递、保留快照、给 iframe 补推；以及和主题的分工（现行语义以 13→15 为准） |
| [13-全局通信实现原理与统一门面](./13-全局通信实现原理与统一门面.md) | 为什么收敛到 `FedBus` + 冻结能力门闩；三个抽象、三类原语、一条写通道的完整时序与分层架构 |
| [14-全局通信逐逻辑拆解](./14-全局通信逐逻辑拆解.md) | L01–L26 按调用链逐个解释「做什么 / 为什么 / 关键参数 / 边界与错误码」 |
| [15-全局通信治理与接入落地](./15-全局通信治理与接入落地.md) | `host.channels` 默认拒绝、主子接入示例、注入签名与线上密钥、排错表与验收清单 |
| [16-准入契约签名运行过程与工作原理](./16-准入契约签名运行过程与工作原理.md) | `admission-v1` 的目的与硬约束、三条签名入口与启动/发布时序、payload 白名单与稳定序列化、ECDSA 验签与三方一致性门禁、作用与信任边界、重签决策表 |

建议：01 扫一眼后直接读 05→15，其中 13→15 是当前全局通信的权威说明；再读 16 理解清单信任锚的完整运行过程与作用；维护日常操作回 02；签名/参数回 03。

## 一句话

主站是 Host。插件清单是一份 JSON。可信插件用 Module Federation 把 Remote 组件挂进 Host 的 React 树；不可信插件用 iframe + `postMessage`。Host 按权限裁剪 `api`，按注册表决定路由、侧栏、产品区卡片和页面扩展点；全局通信统一走 `FedBus` 门面，权限事实来自建桥时冻结的 `CapabilitySnapshot`。

## 源码地图（只列实现，不列文档）

| 层 | 路径 | 职责 |
| --- | --- | --- |
| 通用运行时 | `packages/federation-kit/src` | 创建联邦、拉清单、校验、加载 Remote、Bridge、路由/侧栏注入、样式隔离 |
| 本仓 Host 适配 | `apps/frontend/src/federation` | 把主站 Toast / HTTP / 偏好 / 扩展点 / 独立窗接到 kit |
| 启动与路由 | `apps/frontend/src/router/index.tsx`、`buildRoutes.ts` | `mf.start()` 后再建 Router |
| 清单落盘 | `apps/backend/uploads/remotes/plugins-registry.json` | 当前接入清单 |
| 清单读写 | `apps/backend/src/services/upload/upload-remotes-write.controller.ts` | 超管 PUT JSON |
| 账号上架 | `apps/backend/src/services/plugin-prefs` | 每用户 `enabledIds` |
| 官方插件仓 | `/Users/dnhyxc/Documents/code/micro-apps/dnhyxc-ai-plugins` | 端口 9008，多 expose |
| 子应用 / 实验室 | `micro-apps/remote-*` | 各端口独立 Remote |
| 预览站 | `micro-apps/preview-hub` | 端口 9021，读注册表做目录 |

业务代码从 `@/federation` 导入，不要直接写 `@dnhyxc-ai/federation-kit`。
