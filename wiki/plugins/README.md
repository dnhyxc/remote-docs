# 插件与微前端文档索引

本域记录 Module Federation 动态插件、Host / Remote 桥接、声明式扩展点、插件注册与发布等实现。业务页面如何挂载扩展点见对应功能域专题；规划态方案仍放在 `ideas/`，不与已落地实现混写。

## 本轮变更索引（2026-12-28 准入契约签名）

一功能一文件，各专题含改动前/后完整符号、100% 逐行中文注释与 Mermaid 图；设计问答实录在主仓 `apps/frontend/src/federation/wiki/admission.md`，架构/开发手册见 [../mf-arch/16-准入契约签名运行过程与工作原理.md](../mf-arch/16-准入契约签名运行过程与工作原理.md)、[../plugin-app-dev/17-准入契约签名运行过程与工作原理.md](../plugin-app-dev/17-准入契约签名运行过程与工作原理.md)，规划落地记录见 [../ideas/plugins/插件准入契约签名.md](../ideas/plugins/插件准入契约签名.md)。

| 专题 | 一句话 |
|------|--------|
| [准入契约签名.md](./准入契约签名.md) | **本轮主文档**：`admission-v1` 契约单点、宿主唯一验签路径、后端签名/副本、离线脚本、三方一致性门禁与 15 条测试；不 `fetch(entry)`、`integrity` 退化为历史字段 |
| [清单保存自动签名.md](./清单保存自动签名.md) | 保存即签、`RegistryAutoSignError` 补签引导、`changedIds` 观测、缓存准入判定与中英文案 |
| [iframe缓存失效优化.md](./iframe缓存失效优化.md) | untrusted iframe 用 HTML 内容指纹做 bust，key 重挂重建桥接，跨域失败回退 version-only |
| [../ui/主题对比度调整.md](../ui/主题对比度调整.md) | 同批次视觉调整：`--theme-default` 改近白、徽标/图标令牌着色、设置菜单层级 |
| [../knowledge/保存中状态指示.md](../knowledge/保存中状态指示.md) | 同批次小功能：知识库保存按钮在 `saveLoading` 时显示 `Spinner` |

> **历史快照提示**：[插件清单验签.md](./插件清单验签.md) 与 [注入签名.md](./注入签名.md) 记录的是 `integrity-v1` 旧方案，正文已标注下线；现行实现以上表三篇与当前源码为准。

## 本轮变更索引（2026-12-26 全局通信统一门面）

一功能一文件，各专题含改动前/后完整符号、逐行注释与流程图；接入手册见 [../plugin-app-dev/16-全局通信统一门面与主子接入.md](../plugin-app-dev/16-全局通信统一门面与主子接入.md)。

| 专题 | 一句话 |
|------|--------|
| [统一通信门面.md](./统一通信门面.md) | **主文档**：`FedBus` 统一裁决事件/状态/RPC，建桥时冻结 `CapabilitySnapshot` 作为唯一权限事实来源 |
| [通道总线治理.md](./通道总线治理.md) | `ChannelBus` 默认拒绝、定向投递、Tombstone、逻辑时钟、跨窗幂等与 RPC 去重 |
| [插件清单验签.md](./插件清单验签.md) | `integrity` + ECDSA 签名信任锚、WebCrypto 验签、先验后建桥与发布期脚本 |
| [注入签名.md](./注入签名.md) | 插件中心「注入签名」按钮、服务端重算签名接口与编辑器刷新闭环 |
| [实验室通道桥接.md](./实验室通道桥接.md) | 配置驱动的 `LAB_CHANNEL_BRIDGES`、echo 回显、relay 中转与 router 安装入口 |
| [桥接安全加固.md](./桥接安全加固.md) | `HTTP_ORIGIN_DENIED` 修复、`scopedHttp`、段边界校验、iframe RPC 权限后置与线上密钥防护 |
| [扩展点状态治理.md](./扩展点状态治理.md) | `PointState` 全局单例、信号归属注入、统一 dispose、主题去重与写入监听集合化 |

## 当前主文档

| 文档 | 说明 |
|------|------|
| [页面挂载Hook.md](./页面挂载Hook.md) | **现行挂载主文档（2026-12-24）**：`useHostPointPage` 把上下文发布、panel 预加载、命令绑定、页面槽关闭与四套节点组装收口到一处；配套 `hostPointPage.ts`、`useHostPointPage.smoke.ts`、`catalog.ts` 的 `trigger: 'icons'`、`HostPoint` labeled 样式分流。各业务页迁移见 [../ebook/阅读页挂载迁移.md](../ebook/阅读页挂载迁移.md)、[../english/英语页挂载迁移.md](../english/英语页挂载迁移.md)、[../knowledge/知识库挂载迁移.md](../knowledge/知识库挂载迁移.md) |
| [../mf-arch/](../mf-arch/README.md) | **按源码复刻与维护**：01–04 全景/维护/API/落地；05–12 按调用链拆开冷启动、上屏、Bridge、样式隔离、扩展点、Vue 与 iframe、主题投递、通道投递 |
| [声明式扩展点.md](./声明式扩展点.md) | **当前扩展点主文档**：四种角色编译成槽、`stacks` 叠放、槽位会话、`HostPoint`、`command.ts` 与页面绑定的命令，以及 `modules:point` |
| [统一point模块桥.md](./统一point模块桥.md) | **Remote 当前桥接契约**：统一 `PointModule` 五方法、页面上下文与槽位载荷、单词及电子书信号和命令，以及 `previewPoint` / `ebookPoint`；破坏性替换旧 `vocabDetail`、`vocabDetailImport`、`ebook` 专属模块。对应 `dnhyxc-ai-plugins` 未提交工作区：`point.ts`、三个单词插件、三个电子书插件、`routes.tsx`、`iframeHostClient.ts` |
| [../ui/下拉菜单键盘高亮.md](../ui/下拉菜单键盘高亮.md) | 插件仓 `DropdownMenuItem`：`data-[highlighted]` → `data-highlighted`，修好键盘高亮 |
| [阅读页分栏槽.md](./阅读页分栏槽.md) | **首版主文档（2026-12-23 第一轮，历史快照）**：`ebook.read` 新增通用 `panel` 槽——目录编译 `kind: 'panel'`、`HostPoint` 直挂右栏、按槽 `ensurePlugin`、`panelOpen` 订阅与右栏互斥、`access.md` 与注册表文案。**互斥逻辑已被 [分栏笔记让位.md](./分栏笔记让位.md) 取代**，本篇保留首版前后对比作对照 |
| [分栏笔记让位.md](./分栏笔记让位.md) | **现行主文档（2026-12-23 第二轮）**：`panel` 会话常驻、`notesConcealed` 只隐藏不卸载；`HostPoint` 增 `concealed`/`onReveal`、`useLayoutEffect` 上升沿收同栏、`revealNotes` 重显、删除 6 处 `closePoint` 与 `sidePanelSlotKey` |
| [清单缓存去重.md](./清单缓存去重.md) | **本轮修复**：`writeRegistryCache` 内容相同即 return（不写不通知）、前端 `writeCache` 委托 kit、`loadPanelPlugins` 跳过 `activated` 并在订阅前首跑，断开 `ensurePlugin` → 拉清单 → 通知的请求环 |
| [../english/生词页插件化.md](../english/生词页插件化.md) | **本轮关联**：生词列表页从宿主内置改为区域插件，按 `routePath` 查找；见 [../app/文档站新址.md](../app/文档站新址.md) 了解同轮文档站入口 |
| [阅读页扩展点.md](./阅读页扩展点.md) | **EPUB 阅读页接入基线**：`ebook.read` 由 `HostPoint` 画顶栏、图标和抽屉；`navigateToCfi`、`openThought` 绑在阅读页，`closeIdeasList` 在启动时绑定。现行 `panel` 槽见 [阅读页分栏槽.md](./阅读页分栏槽.md)，现行右栏共存见 [分栏笔记让位.md](./分栏笔记让位.md) |
| [单词详解插件接入.md](./单词详解插件接入.md) | 单词详解、详解列表、手动导入三个 Remote 的注册、预览、导航与发布；当前宿主 API 以 `api.modules.point` 为准 |
| [电子书宿主表面插件.md](./电子书宿主表面插件.md) | 阅读页早期 Host Surface 快照。现行挂载是 `HostPoint`，以阅读页扩展点为准 |
| [学习页扩展点.md](../english/学习页扩展点.md) | 英语学习各页的角色、上下文和抽屉。叠放在 `stacks`，词库列表由页面上的 `HostPoint` 画 |
| [详解抽屉瞬时让位.md](../english/详解抽屉瞬时让位.md) | 从列表或导入点开单词详解时，下层同一帧隐藏，详解不滑入。现行规则是 `stacks` |

## 接入与开发

| 文档 | 说明 |
|------|------|
| [插件开发指南.md](./插件开发指南.md) | Remote 环境、组件、样式、HostBridge、构建与发布。页面内嵌插件的现行接口是 `api.modules.point` |
| [宿主插件集成指南.md](./宿主插件集成指南.md) | 主站自动路由、手动挂载、Host Surface 与不可信 iframe 的接入方式 |
| [布局整页插件.md](./布局整页插件.md) | **英语学习壳内整页插件**：`layout` 子路由、`areaMenu` 侧栏卡片、`ui:speech`；语句收集已迁出宿主专用页 |
| [模块联邦实现指南.md](./模块联邦实现指南.md) | Module Federation 清单、运行时加载、共享依赖与插件描述符的整体实现 |
| [插件注册宿主API.md](./插件注册宿主API.md) | Registry 的 `hostApi` / `hostApiRange` 校验与兼容规则 |
| [插件注册表冲突检测.md](./插件注册表冲突检测.md) | **注册表冲突检测（2026-12-15）**：`findRegistryClash` 检测 id 重复/路由路径重复/popout.label 重复/remoteName 对应不同 entry；编辑器实时检测+底部提示+禁用保存/上传；`acceptPopout` 拆出为 `popoutSpec.ts`；字段帮助面板大扩充+唯一标记（含全部实现代码逐行注释） |
| [动态插件系统.md](./动态插件系统.md) | 动态插件系统早期完整实现与演进基线 |
| [插件核心重构.md](./插件核心重构.md) | runtime、bridge、types、mf 等核心模块的分层职责 |
| [联邦工具迁移.md](./联邦工具迁移.md) | `@dnhyxc-ai/federation-kit` 与主站薄适配层的职责边界 |

## 运行时与跨框架

| 文档 | 说明 |
|------|------|
| [模块联邦插件宿主.md](./模块联邦插件宿主.md) | Remote 加载、错误边界与虚拟模块排查 |
| [模块联邦共享React路由.md](./模块联邦共享React路由.md) | React Router 共享约束与双 Router 问题 |
| [插件Vue桥接.md](./插件Vue桥接.md) | Vue Remote 的桥接、模块归一化与框架识别 |
| [远程插件HMR.md](./远程插件HMR.md) | Remote 开发态刷新与模块脚本加载问题 |
| [插件生命周期共置.md](./插件生命周期共置.md) | 生命周期钩子与 Fast Refresh 兼容 |
| [插件入口缓存失效.md](./插件入口缓存失效.md) | `version@manifestHash` 入口缓存破坏与桌面端更新 |
| [模块联邦清单去重.md](./模块联邦清单去重.md) | manifest 去重与 remoteEntry 直连优化（Remote 入口层；注册表 `localStorage` 写入去重见 [清单缓存去重.md](./清单缓存去重.md)） |

## 界面、主题与偏好

| 文档 | 说明 |
|------|------|
| [插件中心卡片重构.md](./插件中心卡片重构.md) | 插件中心分类、图标、信任级别与进入操作（底栏为历史快照） |
| [插件中心应用位置.md](./插件中心应用位置.md) | **现行卡片底栏（2026-12-24）**：`pluginPlaces` 从挂载字段推导适用位置标签替换「有/无侧栏」；含完整对比与逐行注释，规划底稿见 [../ideas/plugins/插件中心应用位置.md](../ideas/plugins/插件中心应用位置.md)；`host.topics`/`host.channels` 分类修正见 [能力声明插件分类修正.md](./能力声明插件分类修正.md) |
| [能力声明插件分类修正.md](./能力声明插件分类修正.md) | **现行分类与位置判据（2026-12-26）**：`catalogKind` 与 `pluginPlaces` 改按 `host.surface`/`host.slot` 判定挂载槽，仅声明能力而不挂载的插件不再被误归为「插件」Tab 或漏标独立路由 |
| [宿主数据主题通知.md](./宿主数据主题通知.md) | **现行主文档（2026-12-25）**：共享 `HttpClient` 成功写入 → 注册表 `host.writes` / `host.topics` 并集 → 50ms 合并 → `EventBus.emitTopic` 门闩投递 → `event.onTopic` iframe RPC；含全部改动前/后完整符号与逐行注释，规划底稿见 [../ideas/plugins/插件写入识别.md](../ideas/plugins/插件写入识别.md) |
| [主子全局通道.md](./主子全局通道.md) | **通道实现归档（2026-12-26 首版）**：`ChannelBus` 快照与门闩 → 注册表 `event:channel` + `host.channels` → 主站 `channels/` 与插件 `api.channel` → iframe RPC 与补推；含全部改动前/后完整符号与逐行注释、架构与时序图。**统一门面改造后的权限裁决、总线重写与信任锚以 [统一通信门面.md](./统一通信门面.md)、[通道总线治理.md](./通道总线治理.md)、[插件清单验签.md](./插件清单验签.md) 为准**，本篇保留首版落地对照。接入手册见 [../plugin-app-dev/15-主子全局通道.md](../plugin-app-dev/15-主子全局通道.md) 与 [../plugin-app-dev/16-全局通信统一门面与主子接入.md](../plugin-app-dev/16-全局通信统一门面与主子接入.md)。规划底稿见 [../ideas/plugins/主子全局通信.md](../ideas/plugins/主子全局通信.md) |
| [划线变更插件通知.md](./划线变更插件通知.md) | **历史快照（2026-12-24）**：阅读页 4 条划线成功分支经 `eventBus.emit('ebookHighlights','changed')` 通知全书划线插件；已被 [宿主数据主题通知.md](./宿主数据主题通知.md) 取代 |
| [插件书架切换.md](./插件书架切换.md) | 插件启用、停用与持久化 |
| [插件启用偏好持久化.md](./插件启用偏好持久化.md) | 按账号同步启用偏好，避免 Web 与桌面端状态不一致 |
| [插件图标系统.md](./插件图标系统.md) | SVG 内联；插件页面用 `api.ui.readIconSvg` 读取插件中心图标（第 0 节可照抄） |
| [插件宿主图标.md](./插件宿主图标.md) | Host 侧 SVG URL 加载与内联；插件消费见插件图标系统第 0 节 |
| [注册图标上传.md](./注册图标上传.md) | Registry 图标上传与写入 |
| [插件注册国际化.md](./插件注册国际化.md) | Registry 自带多语言文案 |
| [模块联邦插件语言同步.md](./模块联邦插件语言同步.md) | Host 向 Remote 推送界面语言 |
| [插件主题热推送.md](./插件主题热推送.md) | Host 向 Remote 推送明暗主题 |
| [插件iframe主题下发.md](./插件iframe主题下发.md) | 不可信 iframe 的主题、强调色、握手与焦点兼容 |
| [插件卡片边框主题.md](./插件卡片边框主题.md) | 插件中心卡片边框的主题隔离 |
| [插件影院全屏.md](./插件影院全屏.md) | 插件影院态全屏、侧栏让位与路由加载占位 |
| [插件宿主错误处理.md](./插件宿主错误处理.md) | 插件加载失败后的返回与开发指南入口 |

## 其他专项

| 文档 | 说明 |
|------|------|
| [插件选择本地文件.md](./插件选择本地文件.md) | 通过 federation-kit 桥接选择本地文件 |
| [动态切换ID修复.md](./动态切换ID修复.md) | 多实例 Switch 的 `htmlFor` / `id` 冲突修复 |
| [插件文档更新.md](./插件文档更新.md) | 插件开发文档的同步维护记录 |
| [微前端5分钟分享.md](./微前端5分钟分享.md) | 面向分享的微前端与可插拔架构概览 |

样式污染、Portal 认领和 Shadow DOM 等跨域问题同时参见 [style/样式隔离实现.md](../style/样式隔离实现.md) 与 [style/样式隔离领域门户.md](../style/样式隔离领域门户.md)；远程静态资源、跨域和缓存见 [ops/远程注册静态.md](../ops/远程注册静态.md) 与 [ops/远程无存储缓存.md](../ops/远程无存储缓存.md)。
