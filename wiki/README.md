# 开发文档索引

本目录按**功能域**组织实现说明与排查文档。面向最终用户的产品说明见 [`项目指南.md`](./项目指南.md)、[`项目更新信息.md`](./项目更新信息.md)。

**约定**：以仓库**当前源码**为准。换 COS 桶时同步前后端 `.env`、Tauri allowlist 与 Nginx（见 [cos/COS对象存储.md](./cos/COS对象存储.md) §5、[cos/COS开发HTTP代理.md](./cos/COS开发HTTP代理.md)）。

---

## 功能域目录（简短命名）

| 目录                         | 说明                                    | 入口                                                                                                                                     |
| ---------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [`chat/`](./chat/)           | 主站对话、分享、联网、附件              | [chat/README.md](./chat/README.md)                                                                                                       |
| [`knowledge/`](./knowledge/) | 知识库、RAG、文档助手                   | [knowledge/README.md](./knowledge/README.md)、[knowledge/知识库挂载迁移.md](./knowledge/知识库挂载迁移.md) |
| [`english/`](./english/)     | 英语学习（词包、收藏、TTS、Agent）      | [english/README.md](./english/README.md)、[english/英语页挂载迁移.md](./english/英语页挂载迁移.md)、[english/生词页插件化.md](./english/生词页插件化.md) |
| [`cos/`](./cos/)             | 腾讯云 COS 上传与 `/ext-cos/` 展示      | [cos/README.md](./cos/README.md)                                                                                                         |
| [`llm/`](./llm/)             | 大模型接入（硅基、`createLlm`、设置页） | [llm/README.md](./llm/README.md)、[llm/关闭思考参数适配.md](./llm/关闭思考参数适配.md)                                                                                                         |
| [`ops/`](./ops/)             | 部署、Nginx、本地上传目录               | [ops/README.md](./ops/README.md)                                                                                                         |
| [`app/`](./app/)             | 前端壳层（构建、网络、文件选择）        | [app/README.md](./app/README.md)、[app/文档站新址.md](./app/文档站新址.md)、[app/插件卡片图标放大.md](./app/插件卡片图标放大.md) |
| [`admin/`](./admin/)         | 运营后台（`dnhyxc-ai-admin`：分享管理、笔记预览、PM2 服务日志、后台布局） | [admin/README.md](./admin/README.md)                                                                                  |
| [`plugins/`](./plugins/)    | 插件/微前端系统（MF、声明式接入、声明式扩展点、插件开发、全局通信门面、准入契约签名、CLI 脚手架与模板通信演示） | [plugins/README.md](./plugins/README.md)（含 [本轮变更索引：CLI 一键生成与示例通信演示](./plugins/README.md#本轮变更索引2026-12-31-cli-一键生成与示例通信演示)、[声明式接入重构](./plugins/README.md#本轮变更索引2026-12-29-声明式接入重构)、[准入契约签名](./plugins/README.md#本轮变更索引2026-12-28-准入契约签名) 与 [全局通信统一门面](./plugins/README.md#本轮变更索引2026-12-26-全局通信统一门面)）、[plugins/声明式内核与自定义体系.md](./plugins/声明式内核与自定义体系.md)、[plugins/实例隔离与通信内核.md](./plugins/实例隔离与通信内核.md)、[plugins/声明式React绑定与预设.md](./plugins/声明式React绑定与预设.md)、[plugins/宿主声明式收口.md](./plugins/宿主声明式收口.md)、[plugins/联邦CLI与最小宿主.md](./plugins/联邦CLI与最小宿主.md)、[plugins/准入契约签名.md](./plugins/准入契约签名.md)、[plugins/统一通信门面.md](./plugins/统一通信门面.md)、[plugins/CLI模板与通信演示.md](./plugins/CLI模板与通信演示.md)（CLI 一键生成 7 工程 / 6 子项目 + 8 类通信演示）、[plugins/扩展点机制下沉.md](./plugins/扩展点机制下沉.md)、[plugins/插件清单机制下沉.md](./plugins/插件清单机制下沉.md) |
| [`mf-arch/`](./mf-arch/)    | 微前端架构实现与维护（原理、维护、API、落地与调用链，含现行声明式架构权威章 17 与主题/通道投递） | [mf-arch/README.md](./mf-arch/README.md)、[mf-arch/17-声明式宿主接入重构.md](./mf-arch/17-声明式宿主接入重构.md)、[mf-arch/en-US/17-声明式宿主接入重构.md](./mf-arch/en-US/17-声明式宿主接入重构.md) |
| [`tauri/`](./tauri/)         | Tauri 桌面特性（窗口、菜单、全屏）      | [tauri/Tauri窗口缩放揭示.md](./tauri/Tauri窗口缩放揭示.md)                                                                 |
| [`auth/`](./auth/)           | 认证登录（路由守卫、单端互踢、SecretInput）      | [auth/README.md](./auth/README.md)、[auth/JWT策略单例.md](./auth/JWT策略单例.md)、[auth/路由认证.md](./auth/路由认证.md)、[auth/登录单端互踢.md](./auth/登录单端互踢.md)  |
| [`style/`](./style/)         | 样式隔离（@scope、Portal、qiankun）    | [style/样式隔离实现.md](./style/样式隔离实现.md)                                                     |
| [`video/`](./video/)         | 视频播放器（组件化、影院态、画中画）    | [video/视频播放器插件.md](./video/视频播放器插件.md)                                                                           |
| [`i18n/`](./i18n/)           | 国际化（中英文界面）                    | [i18n/中英双语实现指南.md](./i18n/中英双语实现指南.md)                                                       |
| [`ui/`](./ui/)               | 通用 UI/UX（组件、交互、编辑器）        | [ui/README.md](./ui/README.md)                                                                                           |
| [`monaco/`](./monaco/)       | Monaco / Markdown 编辑器                | [monaco/README.md](./monaco/README.md)、[monaco/编辑器离线加载.md](./monaco/编辑器离线加载.md)、[monaco/代码高亮内联.md](./monaco/代码高亮内联.md) |
| [`mermaid/`](./mermaid/)     | Mermaid 围栏与预览                      | [mermaid/Markdown缩放与预览.md](./mermaid/Markdown缩放与预览.md)                                                           |
| [`tools/`](./tools/)         | `@dnhyxc-ai/markdown-kit` / `richtext-kit` | [tools/索引.md](./tools/索引.md)                                                                                                    |
| [`react/`](./react/)         | React Hooks 专题                        | 按文件名检索                                                                                                                             |
| [`setting/`](./setting/)     | 设置页（系统快捷键、主题色、消息推送等） | [setting/README.md](./setting/README.md)、[setting/消息推送.md](./setting/消息推送.md)                                                      |
| [`meta/`](./meta/)           | 发布与更新同步                          | [meta/README.md](./meta/README.md)、[meta/更新信息只看最新.md](./meta/更新信息只看最新.md)                                                                     |
| [`pay/`](./pay/)             | Stripe 会员充值、开通与到期             | [pay/Stripe会员计费.md](./pay/Stripe会员计费.md)、[pay/会员激活钩子.md](./pay/会员激活钩子.md) |
| [`ebook/`](./ebook/)         | 电子书书架、EPUB/PDF 阅读与进度         | [ebook/README.md](./ebook/README.md)、[ebook/书籍违规下架.md](./ebook/书籍违规下架.md)、[ebook/前台删除标记.md](./ebook/前台删除标记.md)、[ebook/读书笔记接口.md](./ebook/读书笔记接口.md)、[ebook/阅读页提示朝上.md](./ebook/阅读页提示朝上.md)、[ebook/阅读页挂载迁移.md](./ebook/阅读页挂载迁移.md) |
| [`ideas/`](./ideas/)         | **规划态**功能实现思路（架构/流程图）   | [ideas/README.md](./ideas/README.md)                                                                                                     |
| [`agent/`](./agent/)         | Agent 通用调用与业务消息分表            | [agent/README.md](./agent/README.md)                                                                                                     |
| [`impact/`](./impact/)       | 跨功能改动影响面分析                    | [impact/README.md](./impact/README.md)                                                                                                   |
| [`guide/`](../guide/)         | **开发者上手手册**（按功能域端到端教程） | [guide/README.md](../guide/README.md)                                                                                                     |

---

## 常见排查

| 现象                                                              | 优先阅读                                                                                                                                                 |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 更新说明打开后只有最近一天                                        | [meta/更新信息只看最新.md](./meta/更新信息只看最新.md)                                                                                                   |
| COS 上传 AccessDenied                                             | [cos/COS对象存储.md](./cos/COS对象存储.md) §3.4、§6                                                                                        |
| COS 能传不能显（403 / ATS）                                       | [cos/COS对象存储.md](./cos/COS对象存储.md) §3.3 + [cos/COS开发HTTP代理.md](./cos/COS开发HTTP代理.md)                                 |
| COS 能预览但下载失败                                              | [cos/COS对象存储.md](./cos/COS对象存储.md) §3.7                                                                                            |
| 分享页无用户附件                                                  | [chat/分享.md](./chat/分享.md) §五 + [cos/COS对象存储.md](./cos/COS对象存储.md) §3.9                                                     |
| 知识分享「更新时间」差 8h（如凌晨变 18 点）                       | [chat/分享知识时区.md](./chat/分享知识时区.md)                                                                                   |
| 分享链接想改有效期 / 设了 30 天却提前失效 / 顶栏失效时刻不显示    | [chat/分享链接过期时间.md](./chat/分享链接过期时间.md)                                                                               |
| 分享链接在 Redis 重启后全部失效 / 原对话删了分享页空白 / 分享被打开几次 | [chat/分享落库与快照回退.md](./chat/分享落库与快照回退.md)（`shares` 表权威 + 快照回退 + `view_count`）                          |
| Web HTTPS mixed content                                           | 同上 + [auth/路由认证.md](./auth/路由认证.md) §12 + [ops/Nginx配置.md](./ops/Nginx配置.md)                                                                     |
| Tauri macOS ATS                                                   | [tauri/Tauri macOS ATS 通信.md](./tauri/Tauri macOS ATS 通信.md)                                                                                             |
| 知识库助手 Mermaid 流式                                           | [knowledge/知识库助手Mermaid流式.md](./knowledge/知识库助手Mermaid流式.md)                                               |
| 问答命中碎片 / 只召回标题没内容 / BGE 档答不准                    | [knowledge/知识章节切分与按节召回.md](./knowledge/知识章节切分与按节召回.md)                                             |
| 设置页页脚模型与实际写入不符 / 换模型后旧文档搜不到               | [knowledge/知识向量生效档.md](./knowledge/知识向量生效档.md)                                                             |
| 换模型后旧文档何时重建 / 队列不消费 / 启动补扫没跑                | [knowledge/知识重嵌任务.md](./knowledge/知识重嵌任务.md)                                                                 |
| 重嵌还没结束又改了向量模型 / 保存文档时换档后新库点被清掉         | [knowledge/重嵌中再换档.md](./knowledge/重嵌中再换档.md)                                                                 |
| 后台看不到某次重嵌哪些文档完成或失败 / 进行中列表不刷新           | [knowledge/重嵌日志管理.md](./knowledge/重嵌日志管理.md)                                                                 |
| 知识库助手总览                                                    | [knowledge/知识库助手完成.md](./knowledge/知识库助手完成.md)                                                                 |
| 对话硅基接入                                                      | [llm/硅基对话统一.md](./llm/硅基对话统一.md)                                                                             |
| 聊天附件预览失败                                                  | [chat/对话上传预览.md](./chat/对话上传预览.md)                                                                                             |
| 助手消息选区朗读 / 右键菜单无反应 / 与听书同时出声                | [chat/助手选区朗读指南.md](./chat/助手选区朗读指南.md) |
| Skill 页开合库打断朗读 / 试跑与生成消息串台 / 切会话不停播        | [knowledge/Skill侧栏朗读与会话切换.md](./knowledge/Skill侧栏朗读与会话切换.md) |
| 助手拖选移出窗口后整页上移 / 底边黑缝 / 上下留白不一致              | [ui/选区拖拽壳层滚动指南.md](./ui/选区拖拽壳层滚动指南.md)                                                                     |
| 选区朗读控制条无法拖动缩放 / 高亮漂移 / 中英混排朗读不准          | [chat/助手选区朗读指南.md](./chat/助手选区朗读指南.md) · [chat/选区朗读通用.md](./chat/选区朗读通用.md)（历史对照） · [ebook/TTS音频进度同步.md](./ebook/TTS音频进度同步.md)         |
| 流式对话中选区文字丢失 / 拖选后选区自动消失 | [chat/流式选区保持.md](./chat/流式选区保持.md) |
| 选区朗读无法用系统媒体键（Touch Bar/控制中心）控制 | [chat/选区朗读媒体会话.md](./chat/选区朗读媒体会话.md) |
| 听书/朗读 loading 时 Touch Bar 仍可点 / 连点导致条状态错乱 | [ebook/EPUB听书触控栏加载.md](./ebook/EPUB听书触控栏加载.md) |
| 每日阅读朗读不从暂停处继续 / 正文不跟读高亮 / 当前句没有中文 | [english/每日阅读逐句播放.md](./english/每日阅读逐句播放.md) |
| 存量每日阅读篇没有逐句中文 / 句译条数对不上不显示          | [english/每日阅读句译补齐.md](./english/每日阅读句译补齐.md)                                                                |
| 每日阅读点词没有中文 / 后半句或虚词缺释义 / 旧篇句界对不齐 | [english/逐词释义对齐补齐.md](./english/逐词释义对齐补齐.md)（服务端词表 + 等长中文数组 + 虚词兜底 + 存量打开补齐） |
| 电子书听书与选区朗读同时出声 / 互斥异常                           | [ebook/听书互斥控制.md](./ebook/听书互斥控制.md)                                                                             |
| 删除的书又出现在书架 / 直链提示「书籍已删除」 / 分类角标不下降    | [ebook/前台删除标记.md](./ebook/前台删除标记.md) §11 排查速查 + [ebook/书籍违规下架.md](./ebook/书籍违规下架.md)             |
| 打开已删除/下架的书仍渲染正文 / 想法划线连弹错误                  | [ebook/阅读页不可读拦截.md](./ebook/阅读页不可读拦截.md)                                                                       |
| EPUB 想法按钮改为链接样式 / 普通操作与删除颜色如何拆分             | [ebook/EPUB想法操作按钮.md](./ebook/EPUB想法操作按钮.md)                                                                       |
| 生产 `/images/` 400                                               | [chat/对话上传生产访问.md](./chat/对话上传生产访问.md) + [ops/Nginx配置.md](./ops/Nginx配置.md)                                                    |
| 本地上传落盘 / UPLOAD_ROOT                                        | [ops/上传存储路径.md](./ops/上传存储路径.md)                                                                                             |
| 插件加载全报 `HTTP_ORIGIN_DENIED` / `api.http` 全被拒 / `//evil.com` 绕过 | [plugins/桥接安全加固.md](./plugins/桥接安全加固.md)（`scopedHttp` 白名单保留 `'/'` 相对路径特例 + `isRouteInSubtree` 段边界） |
| 插件清单缺 `integrity` / `signature` 拒载 / 旧缓存绕过验签 / 入口包被替换 | [plugins/插件清单验签.md](./plugins/插件清单验签.md)（`integrity-v1` 历史方案：`sha384-` 摘要 + ECDSA P-256 验签 + 先验后建桥 + 缓存防线；现行方案见下一行） |
| 缺 `signatureScheme` / 改 `permissions` 或 `host.channels` 后全量 `SIGNATURE` 拒载 / 发布产物后要重签吗 | [plugins/准入契约签名.md](./plugins/准入契约签名.md)（`admission-v1` 契约白名单 + `stableStringify` + 纯本地验签 + 三方一致性门禁；发布产物无需重签，改授权字段必须重签） |
| 保存清单后提示自动签名失败 / 「签准入契约」按钮去哪了 / 想看本次重签了哪些插件 | [plugins/清单保存自动签名.md](./plugins/清单保存自动签名.md)（保存即签 + `RegistryAutoSignError` 补签引导 + `changedIds` Toast + 缓存只认准入契约格式） |
| untrusted iframe 发布新版后仍是旧页面 / 打开插件没内容 / 桌面端 HTML 强缓存 | [plugins/iframe缓存失效优化.md](./plugins/iframe缓存失效优化.md)（`version@iframeHtmlHash` + key 重挂重建桥接 + `withBust` 击穿缓存 + 跨域回退） |
| 改完 `entry` 忘记重签 / 想一键注入 `integrity` 和 `signature` / 注入后每次全量重写 | [plugins/注入签名.md](./plugins/注入签名.md)（`integrity-v1` 历史按钮行为：编辑器文本优先、最小 diff、ECDSA nonce 稳定性与 untrusted 例外；现行按钮见 [plugins/清单保存自动签名.md](./plugins/清单保存自动签名.md)） |
| 线上私钥放哪 / `PLUGIN_REGISTRY_PRIVATE_KEY_PATH` 怎么配 / `.signing` 会被静态服务读到 | [plugins/桥接安全加固.md](./plugins/桥接安全加固.md)（密钥移出静态根 + `dotfiles: 'deny'` + 中间件拒绝点开头文件名） |
| 三个实验室子应用通信失效 / 点「回写主站」没反应 / 想新增实验室通道 | [plugins/实验室通道桥接.md](./plugins/实验室通道桥接.md)（`LAB_CHANNEL_BRIDGES` 三类规则 + `watch.echo` 回显 + router 安装入口） |
| 插件越权读写通道 / `host.channels` 空集被全放开 / 权限事实来源分散 / 受限名被私有全名绕过 | [plugins/统一通信门面.md](./plugins/统一通信门面.md)（`FedBus` + 冻结 `CapabilitySnapshot` + `expandRestricted` 归一化） |
| 跨窗通道不同步 / 清空快照不传播 / RPC 重复执行 / `to` 定向被误过滤 | [plugins/通道总线治理.md](./plugins/通道总线治理.md)（Tombstone + 逻辑时钟 + `targetWindowId` + `rpcInFlight` 去重） |
| 扩展点信号归属错乱 / 换入口后状态分裂 / 插件卸载或登出后状态残留 | [plugins/扩展点状态治理.md](./plugins/扩展点状态治理.md)（`globalThis` 单例 + 归属注入 + `disposePlugin` / `disposeAllPlugins`） |
| 想一键起宿主 + 子项目 + 清单联调 / 8 类通信演示怎么跑 / 端口矩阵 | [plugins/CLI模板与通信演示.md](./plugins/CLI模板与通信演示.md)（`federation-cli create` 7 工程 + 6 子项目 + `dev:demo` + `check` + `[mf-demo]` 观测台） |
| 扩展点机制为什么不在主站 `extensions/` / 宿主页面该用哪个槽组件 | [plugins/扩展点机制下沉.md](./plugins/扩展点机制下沉.md)（kit `core/extensionPoint.ts` + `core/hostPointSession.ts` + `PointSlot` / `ExtensionPointSlot`） |
| 清单存储 / 冲突裁决 / 缓存逻辑在哪儿 / 主仓 `registry/` 只剩 IO | [plugins/插件清单机制下沉.md](./plugins/插件清单机制下沉.md)（kit `registry/store.ts` + `registry/clash.ts` + `registry/cache.ts`） |
| 插件 registry 跨域 / Vite proxy 不生效 / `/remotes` 404             | [ops/远程注册静态.md](./ops/远程注册静态.md)                                                                                       |
| Remote `mf-manifest.json` CORS（9002 / `tauri://localhost`）        | [ops/远程注册静态.md](./ops/远程注册静态.md) §7 + [ideas/第三方联邦插件接入.md](./ideas/plugins/第三方联邦插件接入.md) |
| 第三方任意域名插件怎么接 / 加插件不发桌面版                         | [ideas/第三方联邦插件接入.md](./ideas/plugins/第三方联邦插件接入.md)（§14 接入者 / §15 基座）                                          |
| 桌面插件 RUNTIME-003 / Origin tauri://localhost                     | 对方 CORS 漏配；见上 + [apps/remote-plugins/README.md](./plugins/插件开发指南.md)                                                   |
| 插件样式污染主站 / 子应用 Button 无样式                             | [style/样式隔离实现.md](./style/样式隔离实现.md)（实现手册）、[style/样式隔离模块化.md](./style/样式隔离模块化.md)（模块化与 PluginHostPage 接入）、[ideas/模块联邦CSS隔离.md](./ideas/plugins/模块联邦CSS隔离.md)（思路）                                                                                                 |
| 同一 Remote 多插件切换后样式丢失 / Drawer Portal 组件无样式 / sonner Toaster 顶开布局 | [style/样式隔离领域门户.md](./style/样式隔离领域门户.md)（Realm 键 + createPortal 收编 + sonner 保护 + HMR 重包） |
| Vue Teleport / CSS-in-JS 样式泄漏 / `@font-face` 失效 / keyframes 撞名 | [style/样式隔离乾坤加固.md](./style/样式隔离乾坤加固.md)（transpile / CSSOM / body Portal / captureStack） |
| 样式隔离源码是怎么分 `protocol / css / sandbox / portal` 四层的 / Host 主题 token 剥离 | [style/样式隔离分层重构.md](./style/样式隔离分层重构.md)（巨石拆分 + `themeStrip` 新增职责 + barrel / smoke 迁位） |
| 插件 Core 模块怎么分层 / runtime / bridge / types / mf 各自职责 | [plugins/插件核心重构.md](./plugins/插件核心重构.md)（扁平单文件 → 分层目录 + barrel 对外接口稳定） |
| Vue Remote 加载报错 / React 插件中混跑 Vue 组件 / framework 识别失败 | [plugins/插件Vue桥接.md](./plugins/插件Vue桥接.md)（createVueHostBridge / normalizePluginModule / registry framework） |
| 动态插件加载失败闪烁 / virtual:mf 解析失败                          | [plugins/模块联邦插件宿主.md](./plugins/模块联邦插件宿主.md)                                                                                                         |
| 桌面发新版插件仍是旧版 / remoteEntry 被缓存                         | [plugins/插件入口缓存失效.md](./plugins/插件入口缓存失效.md)（`version@manifestHash`）+ [ops/远程无存储缓存.md](./ops/远程无存储缓存.md) |
| 线上 `/plugins` `useLocation` 无 Router context                     | [plugins/模块联邦共享React路由.md](./plugins/模块联邦共享React路由.md)                                                                                          |
| 保存 registry 报 hostApi 不兼容 / 误改 hostApiRange                   | [plugins/插件注册宿主API.md](./plugins/插件注册宿主API.md)                                                                                        |
| 插件 id 重复 / 路由路径撞车 / popout 标签串窗 / remoteName 冲突       | [plugins/插件注册表冲突检测.md](./plugins/插件注册表冲突检测.md)（保存前校验 + 编辑器实时检测 + 字段帮助唯一标记）                                        |
| 改 remote-plugins 内容页面刷两次 / Importing a module script failed | [plugins/远程插件HMR.md](./plugins/远程插件HMR.md)                                                                                                    |
| 插件生命周期钩子同文件挂载 + Fast Refresh 兼容（App.activate / default 静态属性） | [app/插件生命周期共置.md](./plugins/插件生命周期共置.md)                                                                               |
| MF 插件语言同步（Host → Remote locale 推送 / i18n 完整接入）         | [plugins/模块联邦插件语言同步.md](./plugins/模块联邦插件语言同步.md)                                                                                            |
| MF 插件主题热推送（Host → Remote theme light/dark 推送，与 locale 对称） | [plugins/插件主题热推送.md](./plugins/插件主题热推送.md)（withLiveTheme + eventBus.emit("theme")） |
| MF 动态插件系统完整实现（Vite / PluginManager / 路由注入）          | [plugins/动态插件系统.md](./plugins/动态插件系统.md)（含改动前/后对比与逐行注释）                                                              |
| 插件开发手册（环境 / 组件 / 样式 / HostBridge / 发布）              | [plugins/插件开发指南.md](./plugins/插件开发指南.md)                                                                                      |
| 扩展点不占位 / `modules:point` 权限 / 抽屉覆盖与让位 / 首次点击载荷丢失 | [plugins/声明式扩展点.md](./plugins/声明式扩展点.md)（目录 + kit `PointSlot` / `ExtensionPointSlot` + 会话 + 信号 + 命令桥）· [plugins/扩展点机制下沉.md](./plugins/扩展点机制下沉.md) |
| 旧 `vocabDetail` / `vocabDetailImport` / `ebook` 模块失效 / Remote 如何读取上下文、载荷并调用命令 | [plugins/统一point模块桥.md](./plugins/统一point模块桥.md)（`PointModule` 五方法 + 单词与电子书 Remote + 预览桥；Host 与 Remote 须同步发布） |
| EPUB 阅读页插件上下文或命令失效 / 不可信 iframe `ebook.*` RPC 兼容 | [plugins/阅读页扩展点.md](./plugins/阅读页扩展点.md)（`ebook.read` 当前实现）· [ebook/电子书插件想法列表.md](./ebook/电子书插件想法列表.md)（历史业务实现） |
| 英语学习页插件入口 / 收藏错题复习工具栏 / 每日阅读篇目操作槽 | [english/学习页扩展点.md](./english/学习页扩展点.md)（词卡、语句卡、资源库与固定学习页统一挂载） |
| 单词详解 / 详解列表 / 手动导入三个远程插件怎么注册与预览            | [plugins/单词详解插件接入.md](./plugins/单词详解插件接入.md)（exposes / routes / 导航 / 首页卡 / i18n / plugin-info） |
| 下拉菜单内容不能滚动 / 滚轮滚动穿透到页面                           | [ui/下拉菜单滚动区.md](./ui/下拉菜单滚动区.md)（DropdownMenuContent 默认 ScrollArea + onWheel 阻断） |
| 主项目接入插件方式（自动路由 / 手动挂载 / iframe 隔离）             | [plugins/宿主插件集成指南.md](./plugins/宿主插件集成指南.md)                                                                            |
| 英语学习整页插件不改宿主（layout / areaMenu / ui:speech / 下架留地址） | [plugins/布局整页插件.md](./plugins/布局整页插件.md)（语句收集已迁到注册表与 Remote） |
| 插件图标 SVG URL 动态加载与内联（侧栏 / Host Surface）              | [plugins/插件宿主图标.md](./plugins/插件宿主图标.md)                                                                                                    |
| 插件上架/下架（setEnabled / 持久化 / Switch / Registry 编辑页）     | [plugins/插件书架切换.md](./plugins/插件书架切换.md)                                                                                                |
| 插件开关偏好换号不同步 / Web 与桌面不一致 / 默认全关 / 偏好写回 catalog 污染全局 | [plugins/插件启用偏好持久化.md](./plugins/插件启用偏好持久化.md)                                                                       |
| 同页多个 Switch 点 Label 文字总是只切第一个 / 多插件卡片 htmlFor 关联错误 | [plugins/动态切换ID修复.md](./plugins/动态切换ID修复.md)                                                                                            |
| 插件中心卡片白边 / 远程插件污染 border-border                       | [plugins/插件卡片边框主题.md](./plugins/插件卡片边框主题.md)                                                                                      |
| untrusted iframe 主题/强调色不同步 / outline 按钮边框消失 / Strict Mode 握手重复 / 路由切换白屏 / Tab 序被夺 | [plugins/插件iframe主题下发.md](./plugins/插件iframe主题下发.md)（HostIframeAppearance 快照 + 指纹去重 + about:blank 卸载 + 焦点陷阱兼容） |
| 插件中心不分插件/应用 / 卡片无图标无入口 / 信任级别硬编码             | [plugins/插件中心卡片重构.md](./plugins/插件中心卡片重构.md)（catalogKind 推断 + Tab 计数 + 图标兜底 + CardFooter 进入按钮）                |
| 视频播放器插件 / 影院态全屏（藏侧栏 + Tauri 窗口/Web document 全屏） | [video/视频播放器插件.md](./video/视频播放器插件.md)、[plugins/插件影院全屏.md](./plugins/插件影院全屏.md)                                                                                   |
| 视频播放器想在其它业务复用 / 上传 / 播放 / tooltip 全部解耦      | [video/视频播放器组件重构.md](./video/视频播放器组件重构.md)（组件化拆分 + `TooltipProvider` + 主题色 token）                                                                 |
| 视频播放器进度条 hover 无缩略图 / 画中画 Safari 不可用 / 长视频刻度卡 | [video/视频播放器功能增强.md](./video/视频播放器功能增强.md)（缩略图预览 + 多平台画中画 + 刻度上限）                                                                 |
| 视频播放器拖拽松手右抖 / 循环单条不重播 / 控制条毛玻璃慢一拍 / xgplayer 背景不跟随主题 | [video/视频播放器拖拽进度.md](./video/视频播放器拖拽进度.md)（拖拽重写 + scrubHoldUntil 抑制 + 画布固定 160×90 + visible 显隐） |
| 微前端插件目录 `plugins/` 被整包抽走、业务 import 全失效           | [plugins/联邦工具迁移.md](./plugins/联邦工具迁移.md)（`@dnhyxc-ai/federation-kit` + `src/federation` 薄适配 + `HostPoint` 挂扩展点 + `mf.start()` 迁移） |
| sonner Toast 点击失效 / 关闭按钮按不动                             | [style/Sonner指针事件修复.md](./style/Sonner指针事件修复.md)（Toast 根 + `<Sonner>` className + style 三处 `pointer-events: auto` 加固） |
| 富文本编辑器标题与正文分离 / Tab 缩进失效 / Cmd+↑↓ 无响应 / 空段落删不掉 | [ui/富文本编辑器特性.md](./ui/富文本编辑器特性.md)（TitleNode + TabIndent + DocEdgeNav + EmptyParagraphDelete 自定义扩展） |
| 学习笔记列表不分页 / 无法导出 DOCX / 公开状态切换失败 / 保存无 Toast | [app/学习笔记实现.md](./app/学习笔记实现.md)（MobX Store + HostHttp 注入 + 累积分页 + 双端 downloadBlob） |
| `/account`、`/pay` 迁移到 `/profile/*` 路由壳 / 旧路径重定向       | [app/个人主页路由重构.md](./app/个人主页路由重构.md)（`ProfileLayout` + `Outlet` + `Navigate` 重定向） |
| 更新信息 / 产品指南 / 插件开发手册打开为独立站（非 SPA 内页）           | [app/独立文档站迁移.md](./app/独立文档站迁移.md)（`remote-docs-url.ts` + `openExternalUrl`，三路由移出主站） |
| 视频播放器影院态全屏下控制条看不见（黑底白字）                     | [video/视频播放器Chrome影院主题.md](./video/视频播放器Chrome影院主题.md)（`chromeFg` / `chromeFgMuted` 派生语义色） |
| 刷新插件路由（如 /video-player）先闪 404 再出插件页                  | [plugins/插件影院全屏.md](./plugins/插件影院全屏.md)（`pluginsReady` + `PluginRoutesPending` 占位）                                         |
| 插件全屏后 Host 侧栏仍在 / Esc 后壳卡住                              | [plugins/插件影院全屏.md](./plugins/插件影院全屏.md)（`api.ui.setAppFullscreen` + Layout `fullscreenchange` 兜底）                           |
| macOS 绿钮/菜单退出全屏时侧栏晚一步消失 / 缩窗动画与影院态不同步     | [tauri/Tauri全屏同步.md](./tauri/Tauri全屏同步.md)（`fullscreen_watch.rs` + `NSWindowWillExitFullScreenNotification` + `host://will-exit-fullscreen` + `flushSync` + `ignoreNativeUntil` 防抖） |
| 桌面端 WebView 右键仍弹系统菜单 / 想禁用右键菜单                    | [app/Tauri WebView右键菜单禁用.md](./tauri/Tauri WebView右键菜单禁用.md)                                                                  |
| macOS 双击标题栏放大窗口露白 / 壳先大页后跟 / 缩放不同步           | [tauri/Tauri窗口缩放揭示.md](./tauri/Tauri窗口缩放揭示.md)（实现：swizzle zoom: + 目标尺寸预布局 + 揭开动画）· [ideas/Tauri窗口缩放揭示.md](./ideas/tauri/Tauri窗口缩放揭示.md)（规划思路） |
| 系统菜单加速键改键后不更新 / 全局热键抢占系统 / 页面快捷键冲突     | [tauri/Tauri系统菜单快捷键.md](./tauri/Tauri系统菜单快捷键.md)（实现：store 单一真相源 + IconMenuItem set_accelerator + 失焦反注册 + 写法归一化冲突检测）· [ideas/Tauri系统菜单快捷键.md](./ideas/tauri/Tauri系统菜单快捷键.md)（规划思路） |
| 关于子窗加载慢 / 关于窗口主题与主窗不一致                          | [tauri/关于窗口轻量化.md](./tauri/关于窗口轻量化.md)（main.tsx 按 pathname 分流 + about.tsx 极简入口 + readWindowChromeThemeSync 同步读主题） |
| 菜单/侧边栏登出不一致 / 多窗口主题不同步 / 401 后状态残留          | [auth/登出统一主题同步.md](./auth/登出统一主题同步.md)（performLogout 集中清态 + 动态 import 规避循环依赖 + setThemeToAllWindows 广播） |
| 电子书阅读页插件化接入（`ebook.read` / 兼容 `ebook.*` RPC）         | [plugins/阅读页扩展点.md](./plugins/阅读页扩展点.md)（当前宿主桥）· [ebook/电子书插件想法列表.md](./ebook/电子书插件想法列表.md)（想法与划线业务实现） |
| 后端 Remote 静态资源服务（serveRemote / uploads/remotes）           | [ops/远程静态资源.md](./ops/远程静态资源.md)                                                                                        |
| remotes registry 仍被缓存 / 桌面吃旧清单                            | [ops/远程无存储缓存.md](./ops/远程无存储缓存.md)                                                                                           |
| 资源库词条刷新 / 重开应用后回到首屏（续读丢失）                      | [english/资源库词条续读.md](./english/资源库词条续读.md)（跨会话持久化 + 双向分页 + keepalive flush）· [english/文库单词列表缓存.md](./english/文库单词列表缓存.md)（会话内缓存，姊妹稿） |
| 想关闭 / 一键清除某个侧栏模块的续读（收藏/错题/记词记录/单词库/语句库） | [english/续读模块开关.md](./english/续读模块开关.md)（服务端持久化模块开关 + 侧栏齿轮菜单 + 列表 Hook 订阅 revision 自动重载） |
| 英语侧栏卡片想换顺序 / 拖拽跑出边界 / 刷新或换号后顺序异常 | [english/侧栏卡片拖拽排序.md](./english/侧栏卡片拖拽排序.md)（双列交换与碰撞检测 + 滚动/瀑布流约束 + 按账号持久化与失败回滚） |
| 英语收集怎么用 / 侧栏没有收集卡 / 保存后逐句中文串位 | [english/英语收集.md](./english/英语收集.md)（宿主侧栏双卡 + 壳页 + 服务端重切对齐与单句折叠 + 语句写拒绝 + collect 点 TTS）· [english/英语收集插件.md](./english/英语收集插件.md)（插件编辑/列表状态机 + 全量组件与接口源码 + 播放控制 + 注册） |
| 英语学习「学习笔记」空白或 CORS                                     | [english/学习笔记远程.md](./english/学习笔记远程.md)                                                                                    |
| 学习笔记富文本编辑器（Tiptap 升级 / HTML 存储）                     | [english/学习笔记富文本编辑.md](./english/学习笔记富文本编辑.md)                                                                          |
| 学习笔记未保存橙点 / 保存图标脏标记                                 | [english/学习笔记脏保存.md](./english/学习笔记脏保存.md)                                                                            |
| 单词卡没有详解图标 / 点了不出内容 / 同一个词重复生成                 | [english/单词详解缓存与抽屉.md](./english/单词详解缓存与抽屉.md)（缓存与生成主文档）+ [english/学习页扩展点.md](./english/学习页扩展点.md)（当前卡片槽位与通用抽屉会话） |
| 单词详解列表为空 / 翻页重复或漏行 / 两个抽屉叠在一起                 | [english/单词详解列表.md](./english/单词详解列表.md)（词库绑定 + 三源合并 + Redis 缓存 + 游标分页 + 抽屉覆盖 / 揭开）· [english/详解抽屉瞬时让位.md](./english/详解抽屉瞬时让位.md)（点词时下层同一帧隐藏，详解不滑入） |
| 详解列表慢 / 大词库卡 / 关掉详解后列表从第一页重拉                   | [english/单词详解列表SQL重构.md](./english/单词详解列表SQL重构.md)（SQL 物化表替代 Redis Zset）· [english/插件Portal作用域固定.md](./english/插件Portal作用域固定.md)（抽屉固定挂自己的 scope） |
| 收集短文里想收生词 / 收集生词列表 / 收集生词导出                     | [english/英语收集生词.md](./english/英语收集生词.md)（宿主表与接口 + toggle + 游标分页 + 编辑释义 + 详解 collect scope）· [english/英文收集生词前端.md](./english/英文收集生词前端.md)（气泡书签 + 选区收集 + 状态回填）· [english/收集生词页.md](./english/收集生词页.md)（kind=collect 复用 + 无篇目筛选 + 独立插件入口） |
| 收集页打不开生词列表 / 导入 / 生词导出命令找不到                     | [english/插件单词库命令通用化.md](./english/插件单词库命令通用化.md)（命令按点编译 + scope 参数化 + 按槽找插件 + 导出下沉） |
| 生词页打不开解析 / 导出总是整表 / 从列表进详情后列表没了             | [english/生词接入解析.md](./english/生词接入解析.md) · [english/生词按条件导出.md](./english/生词按条件导出.md)（§8 插件侧直连导出） · [english/生词解析叠层.md](./english/生词解析叠层.md) · [english/生词可展开搜索.md](./english/生词可展开搜索.md) |
| 手动导入详解失败 / 不在本库的词被跳过 / 导入后不显示                 | [english/手动导入单词详解.md](./english/手动导入单词详解.md)（白名单校验 + parseVocabDetail 严格校验 + 幂等 upsert + 词库 `library-card-action` 入口） |
| 学习笔记导出 Word / 长文性能优化（TitleNode / opt-in 扩展 / 乐观预览） | [english/学习笔记导出性能.md](./english/学习笔记导出性能.md)                                                                          |
| 学习笔记编辑/预览卡顿（长文窗口化 / 列表隔离）                       | [ideas/学习笔记编辑器预览卡顿.md](./ideas/notes/学习笔记编辑器预览卡顿.md)                                                              |
| 学习笔记 DOCX 插图导出 + 长文编辑打磨（sharp / 落点 / 空段）         | [ideas/学习笔记导出与编辑打磨.md](./ideas/notes/学习笔记导出与编辑打磨.md)                                                    |
| 学习笔记 Cmd+↑ 跳到文末 / 缺少首尾导航快捷键                        | [english/富文本编辑器边缘导航.md](./english/富文本编辑器边缘导航.md)                                                                              |
| 学习笔记保存失败后光标不在标题 / 标题为空保存无引导                 | [english/学习笔记保存聚焦标题.md](./english/学习笔记保存聚焦标题.md)                                                                |
| Tauri 桌面端 TipTap 复制粘贴失效                                    | [english/Tauri剪贴板富文本.md](./english/Tauri剪贴板富文本.md)（早期纯文本版）· [ideas/Tauri剪贴板富文本粘贴.md](./ideas/tauri/Tauri剪贴板富文本粘贴.md)（完整图文方案：HTML/截图/多图）· [english/Tauri剪贴板图片文件.md](./english/Tauri剪贴板图片文件.md)（位图/文件列表多图读取专题） |
| 学习笔记列表分页 / 滚动加载更多                                     | [english/学习笔记MobX存储.md](./english/学习笔记MobX存储.md)                                                                            |
| 学习笔记列表看不到他人公开笔记 / 想切换公开状态 / 列表网格徽章与刷新按钮 | [english/学习笔记公开列表.md](./english/学习笔记公开列表.md)                                                                        |
| `createLlm` / 400                                                 | [llm/创建LLM.md](./llm/创建LLM.md)                                                                                                                 |
| 图片 OCR / 附件识图                                               | [llm/OCR创建LLM GLM.md](./llm/OCR创建LLM GLM.md)                                                                                                 |
| Agent 一句里既要库清单又要「关于…」筛选 / 错题「有哪些资源」不出卡 | [english/Agent复合意图通用化.md](./english/Agent复合意图通用化.md)（复合意图补丁 + IntentFrame 路线）· [english/语境意图总路由.md](./english/语境意图总路由.md)（单 kind 总路由） |
| Agent 续问「那本库再筛…」接不上 /「所有关于…的单词」被当整库 / 想回退意图帧 | [english/英语Agent意图帧.md](./english/英语Agent意图帧.md)（IntentFrame M3：slots+plan 一次解析、`EL_INTENT_FRAME=0` 回退 legacy） |
| 确认条数字和气泡对不上 / 取消条粘住 / 已在收藏仍显示旧条 / 发新消息旧条不消 | [english/收藏取消确认条.md](./english/收藏取消确认条.md)（正文与确认条同源 + dismiss + send 清 pending + cancel 跳过 classify） |
|「收藏所有关于…的单词」确认条挂整库 107 条 | [english/关于类收藏筛选卡.md](./english/关于类收藏筛选卡.md)（先补筛选卡再选卡、`filtered` 一手标记） |
| Agent 笔记清单卡点击不跳 / 行上显示正文碎片 / 保存知识库带 `[[el:]]` 记号 | [english/资源清单卡笔记源.md](./english/资源清单卡笔记源.md)（notes 源三短路 + 跳转接力）· [english/知识库保存剥离锚点.md](./english/知识库保存剥离锚点.md)（剥锚点压空行） |
| 短决策 / 整类筛选走哪个模型与 Key（decide 档出口、关思考）            | [english/决策改用千问.md](./english/决策改用千问.md)（decide 档整档切硅基 `Qwen/Qwen3.6-35B-A3B`，OCR 仍固定智谱视觉）                                                          |
| 知识库向量 404 / 400 入库失败                                     | [knowledge/硅基向量完整URL.md](./knowledge/硅基向量完整URL.md)                                                                   |
| 知识库向量 Key/模型                                               | [knowledge/知识向量创建LLM.md](./knowledge/知识向量创建LLM.md)                                                                   |
| 会员知识库向量双库                                                | [knowledge/知识会员向量分层.md](./knowledge/知识会员向量分层.md)                                                                 |
| 用户自定义向量与多库 RAG                                          | [knowledge/用户向量RAG配置.md](./knowledge/用户向量RAG配置.md)                                                                             |
| 全站 BGE / 入库 Bad Request                                       | [knowledge/向量BGE全局轮次.md](./knowledge/向量BGE全局轮次.md)                                                                           |
| 向量分片 ole.log / 代码截断                                       | [knowledge/知识分块边界.md](./knowledge/知识分块边界.md)                                                                     |
| 保存知识库后 `Invalid array length` / Node OOM                    | [knowledge/知识分块死循环内存溢出.md](./knowledge/知识分块死循环内存溢出.md)                                                       |
| 云端保存知识库报「请求体过大」/ PayloadTooLarge                   | [knowledge/知识保存正文限制.md](./knowledge/知识保存正文限制.md)                                                                       |
| 知识库长文编辑卡顿（标题/正文/助手输入）                          | [knowledge/知识编辑器长文本性能.md](./knowledge/知识编辑器长文本性能.md)                                                             |
| 预览+助手同开卡顿（流式输入/滚动/打字机）                         | [knowledge/知识预览助手性能.md](./knowledge/知识预览助手性能.md) · [knowledge/知识预览滚动卡顿.md](./knowledge/知识预览滚动卡顿.md) |
| 长预览滚动卡顿 / 预览+助手双侧滚动卡顿                            | [knowledge/知识预览滚动卡顿.md](./knowledge/知识预览滚动卡顿.md) · [ideas/知识库滚动卡顿修复.md](./ideas/knowledge/知识库滚动卡顿修复.md) |
| 知识库 Skill（AI→Agent，须兼容现网能力）（规划） | [ideas/知识库Skill编辑与Agent接入.md](./ideas/knowledge/知识库Skill编辑与Agent接入.md) |
| Skill 生成按编辑器锚定（规划→实现中） | [ideas/knowledge/Skill生成工件锚定.md](./ideas/knowledge/Skill生成工件锚定.md) |
| Skill 侧栏朗读与会话切换（mode 分桶 / remount 不停播） | [knowledge/Skill侧栏朗读与会话切换.md](./knowledge/Skill侧栏朗读与会话切换.md) |
| 知识库 Skill 对话接入（`/` 选择、Agent SSE、memorySource） | [knowledge/知识库Skill对话.md](./knowledge/知识库Skill对话.md) |
| 已应用 Skill 落库（刷新后 tip 仍在） | [knowledge/已应用Skill落库.md](./knowledge/已应用Skill落库.md) |
| Skill 编辑与试跑（独立 `/skills` 页、`memorySource=skill_try`） | [knowledge/Skill编辑试跑.md](./knowledge/Skill编辑试跑.md) |
| Agent 通用调用 + 业务消息分表（M0–M4 已落地） | [agent/Agent记忆分表.md](./agent/Agent记忆分表.md) · [agent/Agent业务消息分表落地.md](./agent/Agent业务消息分表落地.md) · [agent/业务记忆文件归位.md](./agent/业务记忆文件归位.md) · [ideas/agent/Agent业务消息分表.md](./ideas/agent/Agent业务消息分表.md) |
| 长文多代码块预览持续滚动卡顿（吸顶栏热路径）                      | [knowledge/知识预览代码工具条滚动.md](./knowledge/知识预览代码工具条滚动.md) · [impact/知识预览代码工具条滚动.md](./impact/知识预览代码工具条滚动.md) |
| 本地知识库文件夹目录树浏览（可展开层级/键盘可达）                 | [knowledge/知识库文件夹树.md](./knowledge/知识库文件夹树.md)                                                                               |
| 知识库列表与回收站：按文档标题搜索（Enter 提交、不区分大小写）    | [knowledge/知识库列表搜索标题.md](./knowledge/知识库列表搜索标题.md)                                                                     |
| 知识库自定义分类（新建/重命名/删除/排序/归档/Tab 筛选/默认分类播种） | [knowledge/知识库分类管理.md](./knowledge/知识库分类管理.md)                                                                                     |
| 知识库/电子书列表公开优先排序 + 电子书非本人书不可改分类           | [knowledge/公开优先排序.md](./knowledge/公开优先排序.md)                                                                                       |
| 知识库文档留言（顶栏入口、条数、分页、公开不自动放出）             | [knowledge/文档留言.md](./knowledge/文档留言.md)                                                                                               |
| 知识库删除后想继续编辑 / 恢复原 id 与留言 / 批量恢复 / 彻底删除     | [knowledge/知识库回收站编辑恢复.md](./knowledge/知识库回收站编辑恢复.md)（原行 `trashed_at`、保存不新建、向量与分享隔离、旧快照迁入；含完整改动对比与逐行注释）· [ideas/knowledge/回收站编辑恢复.md](./ideas/knowledge/回收站编辑恢复.md)（方案比对底稿） |
| 知识文档被管理员下架 / 作者打不开 / 旧分享失效 / 问答召回不到        | [knowledge/知识文档下架.md](./knowledge/知识文档下架.md)（`hidden_at` + `hidden_reason`、前台全读路径与作者写路径排除、分享在快照回退之外判下架、问答 rerank 前过滤、Toast 带后台链接） |
| 回收站文档恢复很慢 / 反复重建向量 / 回收站内容仍被问答引用          | [knowledge/知识回收站向量打标.md](./knowledge/知识回收站向量打标.md)（删除改打 `payload.trashed`、检索 `must_not` 排除、`embedding_content_hash` 判定清标或重建、payload 索引、问答 MySQL 兜底）· [ideas/knowledge/回收站向量打标.md](./ideas/knowledge/回收站向量打标.md)（方案比对底稿） |
| 留言出现星号打码 / 敏感词与手机号微信被过滤                        | [knowledge/留言敏感词过滤.md](./knowledge/留言敏感词过滤.md)                                                                                   |
| 对话运行久后 Node OOM / 附件重复解析                              | [chat/对话内存溢出.md](./chat/对话内存溢出.md)                                                                                                     |
| 流式输出时代码块无法横向滚动                                      | [chat/流式代码块滚动.md](./chat/流式代码块滚动.md)                                                                             |
| 对话/知识库发送钮重复实现 / 语音菜单状态机散落 ChatEntry           | [chat/消息发送按钮封装.md](./chat/消息发送按钮封装.md)（`MessageSendButton` 视觉底座 + `MessageSendControl` 三态状态机抽取） |
| 超管要看 PM2 完整历史与实时输出 / 普通账号看到服务日志入口          | [admin/服务日志.md](./admin/服务日志.md)（Local/SSH Reader + 历史分窗 + SSE + 侧栏过滤与 API 超管守卫；规划底稿见 [ideas/服务器服务日志.md](./ideas/服务器服务日志.md)） |
| 生产 rate-limit `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR`              | [ops/代理信任与限流.md](./ops/代理信任与限流.md)                                                                                         |
| 插件 registry 保存接口 403「需要超级管理员权限」/ 非管理员能改插件清单 | [ops/注册表写入超级管理员鉴权.md](./ops/注册表写入超级管理员鉴权.md)（后端三层鉴权 + 前端编辑按钮显隐） |
| 浅色主题下 Sheet 抽屉无边界 / 卡片弹窗描边全透明 / 正文白字白底不可读 | [ui/Sheet描边与主题墨色修正.md](./ui/Sheet描边与主题墨色修正.md)（浅色 `--theme-color` 墨色基线纠正 + Sheet 四方向 `border-theme/10`） |
| 独立页 / 外链打开时强调色不跟随主站 | [ui/强调色外链同步.md](./ui/强调色外链同步.md)（URL `?accent=` 解析 + `appendShareAccentQuery` 分享链接 + 首屏内联脚本优先） |
| Markdown 外链在当前页打开顶掉应用 / 桌面要进系统浏览器 | [tools/外链新标签打开.md](./tools/外链新标签打开.md)（kit 补 `target="_blank"` + Host/remote-docs 点击拦截分工，见 §5） |
| 代码块与 Mermaid 围栏视觉不统一 / hljs 实色底覆盖外壳 | [mermaid/围栏视觉统一.md](./mermaid/围栏视觉统一.md)（`bg-theme/8` 统一 + hljs 透明 + `.chat-md-mermaid-block` 外壳） |
| 非可显示 SecretInput 密码框明文泄露 | [ui/SecretInput显示修正.md](./ui/SecretInput显示修正.md)（`inputType` 三元逻辑反转，`revealable=false` 时默认 `password`） |
| 桌面下载页硬编码 teal 光晕 / Hero 标题不跟随强调色 | [ui/桌面下载页视觉重构.md](./ui/桌面下载页视觉重构.md)（`color-mix(in oklch, var(--brand-accent))` 光晕 + 渐变标题 + 单卡片布局） |
| 复制到助手后输入框不聚焦                                          | [knowledge/助手插入焦点.md](./knowledge/助手插入焦点.md)                                                                             |
| 设置页大模型 Key                                                  | [llm/LLM运行时设置.md](./llm/LLM运行时设置.md)                                                                                             |
| 按用户 / 会员默认模型                                             | [llm/会员单用户LLM.md](./llm/会员单用户LLM.md)                                                                                       |
| 设置页预设 / Combobox                                             | [llm/LLM设置UI预设.md](./llm/LLM设置UI预设.md)                                                                                         |
| 英语学习 Agent + LLM                                              | [llm/Agent创建LLM统一.md](./llm/Agent创建LLM统一.md)                                                                                         |
| 今日记词无词可抽 / 时间不对                                       | [english/每日记词实现.md](./english/每日记词实现.md) §9                                                                |
| 每日阅读没有当天篇目 / 手动生成如何停止 / 定时档位在哪配 | [english/每日阅读生成调度.md](./english/每日阅读生成调度.md)（队列调度与双档位）· [english/每日阅读前端.md](./english/每日阅读前端.md)（轮询与停止交互）· [english/每日阅读流式生成.md](./english/每日阅读流式生成.md)（SSE 流式生成、断线续订与生成历史，2026-10-19 起生效）· [english/每日阅读生成加固.md](./english/每日阅读生成加固.md)（429 重试与词级补释义）· [english/每日阅读界面重构.md](./english/每日阅读界面重构.md)（设置页/详情页组件化） |
| 每日阅读手动生成转圈太久 / 断网后进度丢失 / 想查看生成历史 | [english/每日阅读流式生成.md](./english/每日阅读流式生成.md)（ManualRun 生产者 + seq 重放 + 半成品落库 + 历史表） |
| 每日阅读生成撞 429 直接失败 / 补释义挂错句 / 历史看不到档位 | [english/每日阅读生成加固.md](./english/每日阅读生成加固.md)（词级缺词槽位对位 + 档位随 pending 落库）· [english/每日阅读限流降级.md](./english/每日阅读限流降级.md)（429 按智谱业务码分级 + Retry-After/full jitter 退避 + 1305 冷却降级备用模型，2026-11-03 起生效）· [english/逐词释义对齐补齐.md](./english/逐词释义对齐补齐.md)（2026-12-23 起释义改为服务端词表 + 等长中文数组 + 存量补齐） |
| 每日阅读设置页/详情页文件过大 / 流式渲染卡顿 / 详情页想换篇 | [english/每日阅读界面重构.md](./english/每日阅读界面重构.md)（GenerateBar 等组件化拆分 + store 批量冲刷节流 + 详情页双栏阅读列表 + ArticleHeader 头栏常驻） |
| 每日阅读档位想每次都不同 / 保存随机后又变回固定档 | [english/每日阅读随机档位.md](./english/每日阅读随机档位.md)（StoredProfile 保留 random + 生成时 resolveProfile 抽档 + 抽到值写入 extras） |
| 每日阅读自动生成时间想改 / 改了整点不生效 / 启动补错日期 | [english/每日阅读自定义入队时间.md](./english/每日阅读自定义入队时间.md)（autoHour 列 + hourInShanghai/duePublishDate + registerScheduler 换 cron + 改点补队） |
| 想删掉自己生成的手动篇 / 删除后历史还在 | [english/每日阅读篇目删除.md](./english/每日阅读篇目删除.md)（只删本人非 day 行 + 同删生成历史 + 列表悬浮删除与自动切篇） |
| 每日阅读一打开列表就触发生成 / 状态一直转圈 | [english/每日阅读生成调度.md](./english/每日阅读生成调度.md) §4.12.1（列表不再补明天；2026-10-25 起连惰性补队也已移除，见下行） |
| 今天短文一直转圈 / 显示「今天的短文暂时没有」/ 想补历史某天 | [english/每日阅读日推失败上限.md](./english/每日阅读日推失败上限.md)（MAX_ATTEMPTS=5 上限 + 尝试账本 + 15 分钟 reconcile-due 巡检 + 内部 backfill 接口 + exhausted 终态） |
| 语法说明讲到了别的文章 / 只有中文没有原文对照 | [english/每日阅读语法说明结构化.md](./english/每日阅读语法说明结构化.md)（GrammarNote 三字段 + excerptInBody 正文校验 + articleEnglish 混排） |
| 设定 3 题只出 1 题 / 答案写成字符串被丢 | [english/每日阅读题目凑满.md](./english/每日阅读题目凑满.md)（fillQuestions 去重补齐 + emptyExtraKeys 按缺口再要 + questionAnswer 容错） |
| 生成面板看不到侧重与题数 / 生成完想直接读 | [english/每日阅读生成元信息.md](./english/每日阅读生成元信息.md)（StreamMeta 扩展 + focusLabel/questionsLabel + done 历史「前往阅读」） |
| 整篇朗读中途失败重读 / 首声慢 | [english/整篇朗读分段重试.md](./english/整篇朗读分段重试.md)（首句领读 + 段重试 + 断点本机续播） |
| 每日阅读全文朗读想暂停 / 正文选中句子想右键朗读 / 拖选被点词抢焦 | [english/每日阅读选区朗读与全文播放统一.md](./english/每日阅读选区朗读与全文播放统一.md)（全文朗读走选区条只开/停 + `onSentenceIndex` 句高亮 + 选区右键菜单 + `PopoverAnchor` 跨词拖选） |
| 云端朗读卡顿 / Redis 连接打满 / TTS 落盘过期不删 | [english/TTS缓存复用全局Cache.md](./english/TTS缓存复用全局Cache.md)（定稿：全局 Cache + mtime GC）· 历史 [english/TTS文件缓存L2持久化.md](./english/TTS文件缓存L2持久化.md) |
| 资源库列表 Redis 慢导致接口卡死 | [english/词库Cache超时旁路.md](./english/词库Cache超时旁路.md) |
| 练习切题旧请求覆盖新题 / 收藏 status 刷屏 | [english/练习请求作用域与预热.md](./english/练习请求作用域与预热.md) |
| 句内词标注切题后后端仍调 LLM | [english/句内词标注断连取消.md](./english/句内词标注断连取消.md) |
| 讯飞云端 WebSocket is not defined / File is not defined（Node 18） | [english/讯飞云TTS.md](./english/讯飞云TTS.md) §3.3、§5                                                                                    |
| 设置页云端朗读参数不生效 / 改音色仍播旧音                         | [english/云端TTS设置.md](./english/云端TTS设置.md) §5–§6                                                                                   |
| 语言增强中文但音色列表仍是英文                                    | [english/MiniMax中文语音.md](./english/MiniMax中文语音.md)                                                                                 |
| 换设备后云端朗读参数丢失 / 需账号同步                             | [english/云端TTS偏好数据库.md](./english/云端TTS偏好数据库.md)                                                                                         |
| 长文云端朗读首声慢 / 播放中无声卡住                         | [english/云端TTS分段管线.md](./english/云端TTS分段管线.md) §3、§6；分段预取细节 [云端TTS节奏预取.md](./english/云端TTS节奏预取.md) |
| Tauri 桌面云端「播放中无声、暂停再播恢复」                    | [english/TTS桌面端云端播放影响.md](./english/TTS桌面端云端播放影响.md)                                                                             |
| Edge 云端不可用 / 非会员选路 / 分模式语速被覆盖               | [english/云端TTS边缘语音.md](./english/云端TTS边缘语音.md) §5                                                                                  |
| TTS 从点喇叭到出声（前后端全链路）                                | [english/TTS端到端指南.md](./english/TTS端到端指南.md)                                                                                     |
| 支付成功但资料页仍非会员 / 到期仍显示会员                         | [pay/Stripe会员计费.md](./pay/Stripe会员计费.md) §6–§7                                                                             |
| 支付页在 ProfileLayout 下溢出 / header 冗余 / 文案臃肿            | [pay/支付页布局重构.md](./pay/支付页布局重构.md)（ScrollArea 包裹 + 移除 header + 文案精简 + 测试账号拦截） |
| 换号后仍看到上一账号的草稿或助手对话                              | [auth/用户切换状态重置.md](./auth/用户切换状态重置.md)                                                                                       |
| 演示账号预填 + 测试账号保护（禁止改资料 / 购会员 / 忘记密码）   | [auth/测试账号预填与保护.md](./auth/测试账号预填与保护.md)（掩码密码 + `superRefine` 条件校验 + `sessionStorage` 跨页保持 + 6 页拦截） |
| 登录成功瞬间又回到登录页 / cloud-tts 401                          | [auth/登录云端TTS预取401.md](./auth/登录云端TTS预取401.md)                                                                             |
| 提示「账号已在别处登录」/ 被踢下线 / 退出后旧 token 仍能用        | [auth/登录单端互踢.md](./auth/登录单端互踢.md)（sid/cli 会话槽 + `/auth/logout` 清槽）                                                    |
| 401 后叠弹多条 Toast / 多标签页互踢误删新 token                    | [auth/401清退链路与多Tab保护.md](./auth/401清退链路与多Tab保护.md)（统一清退入口 + kicked 标记 + Toast 静默窗）                            |
| 已登录后书架/设置等接口 500，`Unknown authentication strategy "jwt"` | [auth/JWT策略单例.md](./auth/JWT策略单例.md)（策略保持单例；`version=v1` 仍切 `DB_DB1_PORT`） |
| Tauri 桌面频繁 Toast「网络异常，请检查网络后重试」                | [tauri/Tauri HTTP全方法重试.md](./tauri/Tauri HTTP全方法重试.md)                                                                              |
| 小程序 EPUB 章节 409 / Processor 无日志 / **已解析换章仍 ~1s** | [ebook/小程序EPUB服务端解析.md](./ebook/小程序EPUB服务端解析.md) §3.1、§4.7、[ideas/小程序EPUB解析逻辑.md](./ideas/miniprogram/小程序EPUB解析逻辑.md) |
| 强制刷新后 EPUB/PDF 续读位置丢失 / 听书时 progress 请求过频          | [ebook/电子书进度远程防抖影响.md](./ebook/电子书进度远程防抖影响.md)                                                                     |
| 阅读页顶栏显示「智能对话」而非书架                                | [ebook/电子书阅读书架.md](./ebook/电子书阅读书架.md) §3.4、[auth/路由认证.md](./auth/路由认证.md)                                              |
| PDF 目录跳转报 canvas 并发渲染错误                                | [ebook/书架阅读打磨.md](./ebook/书架阅读打磨.md) §3.6                                                                                      |
| EPUB 连续滚动无法自动进入下一章                                   | [ebook/EPUB阅读器设置滚动.md](./ebook/EPUB阅读器设置滚动.md) §3.2                                                                      |
| 桌面大文件上传中无法阅读 / 超 120MB 打不开                        | [ebook/电子书COS本地书架.md](./ebook/电子书COS本地书架.md) §3.1–§3.2                                                                             |
| 非会员 Web 无法导入 / 会员才云端备份                              | [ebook/电子书会员上传.md](./ebook/电子书会员上传.md)                                                                                   |
| 重复选同一路径仍上传                                              | [ebook/电子书本地路径去重.md](./ebook/电子书本地路径去重.md)                                                                                     |
| 刷新报 `getStorage` 未初始化                                      | [auth/会员存储循环依赖.md](./auth/会员存储循环依赖.md)                                                                         |
| 换号后书架仍是上一账号                                            | [auth/用户切换状态重置.md](./auth/用户切换状态重置.md)                                                                                       |
| 阅读背景色不生效                                                  | [ebook/电子书COS本地书架.md](./ebook/电子书COS本地书架.md) §3.4                                                                                  |
| PDF 页面太小 / 猛滚连跳多页                                       | [ebook/PDF阅读器适配滚动.md](./ebook/PDF阅读器适配滚动.md) §3.1–§3.3                                                                             |
| EPUB 右键无菜单 / 助手与知识库样式不一致                          | [ebook/EPUB助手右键菜单.md](./ebook/EPUB助手右键菜单.md)、[ebook/电子书Mock助手.md](./ebook/电子书Mock助手.md)         |
| 目录打开但看不出当前读到哪一章                                    | [ebook/电子书目录激活高亮.md](./ebook/电子书目录激活高亮.md)                                                                             |
| 长目录 / 分句列表如何快速滚到底、顶、当前                         | [ebook/电子书列表滚动循环.md](./ebook/电子书列表滚动循环.md)                                                                                   |
| 同 HTML 多 `#filepos` 点目录滚到错节/章末                           | [ebook/EPUB目录CFI导航.md](./ebook/EPUB目录CFI导航.md)                                                                                       |
| 同 HTML 多目录锚点高亮总落在最后一项                              | [ebook/EPUB目录激活CFI.md](./ebook/EPUB目录激活CFI.md)                                                                                           |
| PDF 无 MOKE 助手 / PDF 右键菜单                                   | [ebook/电子书Mock助手.md](./ebook/电子书Mock助手.md)                                                                                         |
| 保存读书想法后阅读页白屏 / 下划线异常                             | [ebook/EPUB想法下划线同步.md](./ebook/EPUB想法下划线同步.md)                                                                         |
| EPUB 用户划线如何实现（**唯一主文档**）                           | [ebook/developer/EPUB用户划线开发.md](./ebook/developer/EPUB用户划线开发.md)（**从 §0 读起**） |
| EPUB 想法添加与虚线如何实现（**唯一主文档**）                     | [ebook/developer/EPUB想法添加下划线开发.md](./ebook/developer/EPUB想法添加下划线开发.md)（**从 §0 读起**） |
| EPUB 划线同名句子误删 / PopBar 划线与删除状态不对                 | [ebook/EPUB划线DOM匹配.md](./ebook/EPUB划线DOM匹配.md)                                                                                 |
| EPUB PopBar 闪烁 / 划线卡顿 / 工具条空档                          | [ebook/EPUB PopBar性能体验.md](./ebook/EPUB PopBar性能体验.md)                                                                                           |
| 划线/写想法后数秒才出现线、同步时页面卡死；反向选到空行后应用卡死 | [ebook/EPUB注释同步性能.md](./ebook/EPUB注释同步性能.md)                                                                               |
| 两次想法选区相交时虚线叠成双线                                    | [ebook/EPUB想法部分重叠.md](./ebook/EPUB想法部分重叠.md)                                                                         |
| 段落内写想法无虚线 / 用户下划线误扣相邻想法虚线                   | [ebook/EPUB想法用户划线重叠.md](./ebook/EPUB想法用户划线重叠.md)                                                           |
| 点击想法列表引用合并/拆分不对（A、B、标点、换行桥接）             | [ebook/EPUB想法聚类桥接.md](./ebook/EPUB想法聚类桥接.md)                                                                       |
| 想法侧栏引用区划线/删除划线状态不对（部分已划仍显示删除）         | [ebook/EPUB想法引用划线切换.md](./ebook/EPUB想法引用划线切换.md)                                                           |
| 拖拽分栏 EPUB 白屏 / 拖拽时彩色划线消失                           | [ebook/EPUB分屏软调整.md](./ebook/EPUB分屏软调整.md)                                                                                     |
| 想法列表单击应进详情 / 分组摘录展开                               | [ebook/EPUB想法列表UI.md](./ebook/EPUB想法列表UI.md)                                                                                         |
| 跨段落写想法时空行也出现虚线                                      | [ebook/EPUB想法下划线空白间隙.md](./ebook/EPUB想法下划线空白间隙.md)                                                                 |
| 删想法列表最后一条后侧栏空白不收起 / 详情正文比列表下垂             | [ebook/EPUB想法列表删除关闭.md](./ebook/EPUB想法列表删除关闭.md)                                                                     |
| 书摘分享图片 / 复制到微信                                         | [ebook/EPUB引用分享.md](./ebook/EPUB引用分享.md)                                                                                                 |
| EPUB「听当前」无声 / 中文书摘本机不读                             | [ebook/EPUB引用听书.md](./ebook/EPUB引用听书.md)                                                                                               |
| EPUB「听当前」播完即停 / 起播偏下一句                             | [ebook/EPUB听书引用继续.md](./ebook/EPUB听书引用继续.md)                                                                             |
| EPUB 听当前后 PopBar/选区未收起                                   | [ebook/EPUB听书PopBar关闭.md](./ebook/EPUB听书PopBar关闭.md)                                                                             |
| EPUB 听书划选时仍自动滚回播放句                                   | [ebook/EPUB听书选择暂停跟随.md](./ebook/EPUB听书选择暂停跟随.md)                                                                   |
| EPUB 滚动后选区高亮残留                                           | [ebook/EPUB选区滚动清除.md](./ebook/EPUB选区滚动清除.md)                                                                           |
| EPUB 听书朗读整行星号分隔线                                       | [ebook/EPUB TTS分隔符过滤.md](./ebook/EPUB TTS分隔符过滤.md)                                                                               |
| EPUB 边听边读 / 顶栏听书 / 播放条 / 分句跳转 / 倍速                 | [ebook/EPUB章节听书.md](./ebook/EPUB章节听书.md) · [ebook/EPUB听书播放器栏.md](./ebook/EPUB听书播放器栏.md) · [ebook/EPUB滚动听书章节前进影响.md](./ebook/EPUB滚动听书章节前进影响.md) |
| EPUB 听读分句段首省略号/破折号/开引号错位或空句                     | [ebook/EPUB听书句首标点影响.md](./ebook/EPUB听书句首标点影响.md) · [impact/EPUB听书句首标点影响.md](./impact/EPUB听书句首标点影响.md) |
| EPUB 听书/听当前云端连播句间停顿过长                               | [ebook/EPUB听书云端预取影响.md](./ebook/EPUB听书云端预取影响.md) · [impact/EPUB听书云端预取影响.md](./impact/EPUB听书云端预取影响.md) |
| EPUB 听书/听当前按段合成仍逐句高亮 / 首句慢                       | [ebook/EPUB听书段落朗读.md](./ebook/EPUB听书段落朗读.md) · [ideas/EPUB听书段落朗读.md](./ideas/epub/EPUB听书段落朗读.md) |
| EPUB 听书中点目录切章不自动续听 / go trim 抛错                     | [ebook/EPUB听书目录章节重启.md](./ebook/EPUB听书目录章节重启.md)                                                               |
| 听书目录切章起播落在上一节末句或文件第 0 句                        | [ebook/EPUB听书目录锚点启动.md](./ebook/EPUB听书目录锚点启动.md)                                                                     |
| EPUB 听书首句出声慢 / 首包与预取抢带宽                             | [ebook/EPUB听书启动后预取.md](./ebook/EPUB听书启动后预取.md)                                                                 |
| EPUB 连续滚动听书远章后 FAB「回到播放位置」无效                    | [ebook/EPUB听书跟随CFI重挂载.md](./ebook/EPUB听书跟随CFI重挂载.md) · [ebook/EPUB听书自动跟随浮动按钮.md](./ebook/EPUB听书自动跟随浮动按钮.md) |
| EPUB 听书倍速 2× 但听感仍 1×（云端 MP3）                           | [ebook/EPUB听书源后速率.md](./ebook/EPUB听书源后速率.md)                                                                           |
| EPUB 听书倍速落库 /「设置为本书籍」仍影响其它书                     | [ebook/EPUB听书速率持久化.md](./ebook/EPUB听书速率持久化.md)                                                                               |
| EPUB 听书 loading 时倍速 pop 被关掉 / 右侧按钮灰掉                 | [ebook/EPUB听书栏加载控件.md](./ebook/EPUB听书栏加载控件.md)                                                               |
| EPUB 听书云端已停但播放条仍「播放中」                              | [ebook/EPUB听书音频结束UI.md](./ebook/EPUB听书音频结束UI.md)                                                                               |
| EPUB 听书播放本轮修复总览（含切章 / 软暂停 / loading / 选中色）    | [ebook/EPUB听书播放修复2026-07.md](./ebook/EPUB听书播放修复2026-07.md) · [ideas/EPUB听书播放优化.md](./ideas/epub/EPUB听书播放优化.md) |
| EPUB 听书连播时播放钮 loading 只在首启出现                          | [ebook/EPUB听书等待加载.md](./ebook/EPUB听书等待加载.md) · [ebook/EPUB听书播放加载.md](./ebook/EPUB听书播放加载.md) |
| 书架已读进度出现很长小数                                          | [ebook/电子书书架进度百分比.md](./ebook/电子书书架进度百分比.md)                                                                               |
| 电子书书架按书名搜索（Enter 提交、不区分大小写、关闭恢复完整列表） | [ebook/书架标题搜索.md](./ebook/书架标题搜索.md)                                                                                             |
| 电子书书架「全部」标签分页不准 / 追加加载后顺序错乱            | [ebook/书架全部标签统一分页.md](./ebook/书架全部标签统一分页.md)                                                                             |
| 电子书违规下架后仍公开可见 / 副本或旧地址仍能读 / 删书文件如何清理 | [ebook/书籍违规下架.md](./ebook/书籍违规下架.md)（可见性与读取拦截） · [ebook/删书文件清理.md](./ebook/删书文件清理.md)（内部清理接口） |
| EPUB 听书底栏切章 / 暂停续播与系统媒体同步                        | [ebook/EPUB听书栏章节导航.md](./ebook/EPUB听书栏章节导航.md) · [ebook/EPUB听书栏播放头目录.md](./ebook/EPUB听书栏播放头目录.md) · [ebook/EPUB听书软暂停.md](./ebook/EPUB听书软暂停.md) |
| 听书底栏上下章切到错误邻节（同 spine 多节）                        | [ebook/EPUB听书栏播放头目录.md](./ebook/EPUB听书栏播放头目录.md)                                                                     |
| 本机听书/听当前第一句无声、第二句正常                               | [english/TTS本地取消结算影响.md](./english/TTS本地取消结算影响.md) · [impact/TTS本地取消结算影响.md](./impact/TTS本地取消结算影响.md) |
| EPUB 听读播放背景在分栏/侧栏 resize 后错位或消失                    | [ebook/EPUB听书背景重布局.md](./ebook/EPUB听书背景重布局.md) · [impact/EPUB听书尺寸重布局影响.md](./impact/EPUB听书尺寸重布局影响.md) |
| 听当前无逐句淡黄底 / Safari 无背景                                | [ebook/EPUB听书句背景.md](./ebook/EPUB听书句背景.md)                                                                                   |
| 听当前跨段多句同时高亮 / 换句背景不消                               | [ebook/EPUB听书宿主覆盖层.md](./ebook/EPUB听书宿主覆盖层.md)                                                                                 |
| 听当前后划线重复 / 无法取消划线                                   | [ebook/EPUB听书用户划线对账.md](./ebook/EPUB听书用户划线对账.md)                                                         |
| MK 问书关闭后右侧空白 / 想法列表关后留白 / 开 MK 闪烁 / 删最后一条后未全宽 | [ebook/EPUB阅读分屏.md](./ebook/EPUB阅读分屏.md)                                                                                       |
| 右键菜单 PopBar 闪烁 / 无选区右键自动点词                         | [ebook/EPUB右键菜单PopBar.md](./ebook/EPUB右键菜单PopBar.md)                                                                                 |
| 开/关想法侧栏后左侧引用段滚出屏幕                                 | [ebook/EPUB想法引用视口.md](./ebook/EPUB想法引用视口.md) · 通用阅读位 [ebook/EPUB视口定位.md](./ebook/EPUB视口定位.md)   |
| 开侧栏 / 拖分栏后正文阅读位置跳动                                 | [ebook/EPUB视口定位.md](./ebook/EPUB视口定位.md)                                                                                               |
| PopBar 写想法/问书输入框闪焦后丢失                                | [ebook/EPUB侧面板输入焦点.md](./ebook/EPUB侧面板输入焦点.md)                                                                           |
| EPUB 阅读背景与顶栏/侧栏色差                                      | [ebook/EPUB阅读器表面背景.md](./ebook/EPUB阅读器表面背景.md)                                                                                     |
| EPUB 粉/米背景下按钮、边框或听书菜单看不清                        | [ebook/EPUB阅读器Chrome对比度.md](./ebook/EPUB阅读器Chrome对比度.md) · [ebook/EPUB Chrome列表激活主题.md](./ebook/EPUB Chrome列表激活主题.md) |
| EPUB 放大/全屏后正文贴左、需刷新才居中                            | [ebook/EPUB窗口尺寸重布局影响.md](./ebook/EPUB窗口尺寸重布局影响.md)                                                                           |
| EPUB 选区 PopBar 字色/投影不对或顶栏样式条不该出现                | [ebook/EPUB选区PopBar Chrome.md](./ebook/EPUB选区PopBar Chrome.md)                                                                         |
| 书摘分享弹窗按钮看不清 / 预览区与图片底色不一致                   | [ebook/EPUB引用分享对话框Chrome.md](./ebook/EPUB引用分享对话框Chrome.md)                                                                     |
| EPUB 阅读设置无法点击正文关闭                                     | [ebook/EPUB阅读器设置关闭.md](./ebook/EPUB阅读器设置关闭.md)                                                                         |
| 复制到助手后输入中文乱码                                          | [knowledge/助手插入焦点.md](./knowledge/助手插入焦点.md) §5.1                                                                        |
| 知识库纯预览右侧空「预览内容为空」/ 双预览占位                    | [monaco/Markdown视图面板滚动.md](./monaco/Markdown视图面板滚动.md)                                                                           |
| 预览 ↔ 编辑切换滚动错位 / 开助手后左侧总是编辑器                  | [monaco/Markdown预览编辑滚动恢复.md](./monaco/Markdown预览编辑滚动恢复.md) · [monaco/Markdown视图面板滚动.md](./monaco/Markdown视图面板滚动.md) |
| 预览切编辑丢位置 / 助手开时编辑切预览总在文首                     | [monaco/Markdown预览编辑滚动恢复.md](./monaco/Markdown预览编辑滚动恢复.md)                                                       |
| 主题色（强调色）怎么换 / 全站 hover/选中色不跟随 / 首帧闪回 teal  | [setting/强调色设置.md](./setting/强调色设置.md)（10 色预设 + CSS 变量覆盖 + 首屏防闪 + 原版 teal 豁免）                            |
| 插件图标 SVG 渲染 / stroke/fill 动画不触发 / 主题色不跟随         | [app/插件图标系统.md](./plugins/插件图标系统.md)（PluginIcon + normalizeSvgForHostIcon + pathLength=1 动画） · [plugins/插件宿主图标.md](./plugins/插件宿主图标.md) |
| Registry 上传 SVG 图标失败 / 菜单选择后无反应 / 文件选择框闪退   | [app/注册图标上传.md](./plugins/注册图标上传.md)（Upload button 模式 + openRef + DropdownMenu scrollable） |
| 桌面端选文件 / 新增导入类型需写 Rust 命令 / accept 过滤器不灵活   | [app/统一文件选择.md](./app/统一文件选择.md)（通用 `select_files` 替代 3 个专用命令 + `select-files.ts` 模块） |
| 插件选本地文件 / iframe untrusted 无法选文件 / `convertFileSrc` 配置 | [app/插件选择本地文件.md](./plugins/插件选择本地文件.md)（bridge `api.ui.pickLocalFiles` + Host 适配层 + `assetProtocol` 配置） |
| Web/Tauri 选文件双路径重复 / `pickFileObject` 跨端 / Rust 读文件命令删除 | [app/选择文件对象.md](./app/选择文件对象.md)（跨端 `pickFileObject` + `pickBrowserFiles` + `convertFileSrc` + `fetch` + 错误码统一） |
| macOS 拖文件闪退 / 对话框打开时拖入 SIGABRT / wry nil pasteboard panic | [app/macOS拖拽选择器崩溃.md](./tauri/macOS拖拽选择器崩溃.md)（`AsyncFileDialog` + wry vendor 补丁 #1723 + `pickerOpenRef` 前端守卫） |
| 拖文件顶掉 SPA / WKWebView 导航到 file:// / dragDropEnabled false 副作用 | [app/文件拖放导航屏蔽.md](./app/文件拖放导航屏蔽.md)（Rust `on_navigation` 拦截 `file://` + 前端 window 级 `preventDefault`） |
| 主包体积大 / 首屏慢 / React.lazy / mermaid 动态加载（含形态修复见 §4.6.1）/ Monaco·Prettier 懒加载 / barrel 瘦身 | [app/构建优化.md](./app/构建优化.md) |
| 英语 Agent 选中文本右键朗读 / 复制 / 选区菜单复用 | [english/选中文本朗读菜单.md](./english/选中文本朗读菜单.md)（`useSelectionContextMenu` + `PositionedQuickMenu` + 按段云端 TTS + 悬浮条） |
| 英语学习 Agent 流式输出输入框卡顿 / 视觉抖动 | [english/英语Agent流式性能隔离.md](./english/英语Agent流式性能隔离.md) |
| 英语学习 Agent 打字时消息列/左侧栏跟着刷新（输入卡顿） | [english/英语Agent输入草稿隔离.md](./english/英语Agent输入草稿隔离.md)（isolateDraft 草稿本地持有 + Composer 内收）· [english/英语Agent消息列稳定渲染.md](./english/英语Agent消息列稳定渲染.md)（chatIds 订阅 + 稳定引用） |
| 插件输入框光标被滚动区遮住 / 想复用字数与操作底栏 / 留言输入框迁移 | [ui/通用Composer.md](./ui/通用Composer.md)（受控输入契约 + 双 ref + caretLine/placeCaret + WeakMap ticket + 双 rAF + 知识留言迁移前后对比） |
| 单词包 / 经典句数量留空默认生成多少 | [english/英语学习计数可选.md](./english/英语学习计数可选.md)（留空默认 100：ENGLISH_PACK_GENERATION_DEFAULT / PACK_COUNT_DEFAULT） |
| 英语 Agent / 词包生成反复联网后「生成失败」/ GRAPH_RECURSION_LIMIT | [english/英语Agent联网次数封顶.md](./english/英语Agent联网次数封顶.md)（联网硬顶 3 + 中间件 + recursionLimit） |
| Agent 回答侧栏数据靠猜 / 想让它直接列词库、收藏、日推 | [english/英语Agent侧栏融合.md](./english/英语Agent侧栏融合.md)（同一 Service 两扇门 + 信封剥 userId + 确认条直提交 + 整类一次提案 + domainMutation 刷新左侧）。工具摘录见 [english/英语Agent领域工具.md](./english/英语Agent领域工具.md) |
| 自选阅读工具已成功但底栏无确认条 / ToolMessage 丢 ui | [english/确认条明文挂出.md](./english/确认条明文挂出.md)（`elToolOutputForWire` + 轮末明文挂条 + `parseElProposalUi`） |
| 「阅读资源…带词汇」被当成词书、无自选确认条 | [english/阅读优先词书.md](./english/阅读优先词书.md)（reading 优先于 pack） |
| 「加上语法」仍停在附词汇 / 假承诺语法在正文 | [english/自选侧重分维.md](./english/自选侧重分维.md)（分维 + `stripFalseGrammarHangClaims`） |
| 取消确认条数字与气泡对不上 / 旧条粘住 | [english/收藏取消确认条.md](./english/收藏取消确认条.md)（同源摘要 + dismiss + send 清条） |
| 英语学习 Agent 怎么测、怎样算通过 | [english/英语Agent测试验收.md](./english/英语Agent测试验收.md)（功能测试清单 + 必须通过 / 应当通过） |
| Agent 说「已生成单词卡」但界面没卡 / 整库问法不出卡或重复出卡 | [english/整库问法稳定出卡.md](./english/整库问法稳定出卡.md)（listIntent + matchLibraries + inventoryCardDecision + inventoryFallback 兜底） |
| Agent 大列表刷屏 / 清单卡片过期想重取 / 触顶被截断想继续 | [english/Agent大结果旁路展示.md](./english/Agent大结果旁路展示.md)（spill 旁路卡片 + elResourceList SSE + el_resources 快照 + finish 事件触顶继续） |
| Agent 按类别列词/列句不生效 / 同类别再问重复判定 / 分类卡挂出后不再补充 | [ideas/english/语句库分类列出.md](./ideas/english/语句库分类列出.md)（规划：el_vocab_classify / el_classic_classify + 分类缓存键 + 前端工具标签） |
| 分类卡挂出后 Agent 停下不再续答 / 整类收藏一次只收了一张卡 / 语句收藏量词写「个」 | [english/筛选卡续答与整类收藏.md](./english/筛选卡续答与整类收藏.md)（FILTER_SHOWN_MARK + filtered 角标 + pickFavoriteCards 多卡 + proposalReceipt contentKind） |
| 切走对话仍看到旧确认条 / 回执落到错的会话 / 提交中状态跨会话串台 | [english/确认条按会话隔离.md](./english/确认条按会话隔离.md)（EnglishSessionRuntime 下沉 pendingProposal + store getter 按 activeSessionId 代理） |
| 对话里让 Agent 生成每日阅读没反应 / 用的档位不对 | [english/每日阅读Agent自选生成.md](./english/每日阅读Agent自选生成.md)（parseReadingOverride 原话解析 + resolveAgentManual 以已保存档为底 + generate_manual/gen_status） |
| 对话里改口「改成三题 / 不要语法」不生效 / 旧确认条还能点 / 取消后草稿残留 | [english/自选阅读多轮改稿草稿.md](./english/自选阅读多轮改稿草稿.md)（ReadingManualDraft 槽位草稿 + anchorReadingDelta 规则锚定 + discard 旧提案 + 取消清空 + 意图锁定） |
| 英语 Agent 滚动悬浮按钮与输入框右缘不对齐 / 宽屏下错位 | [english/英语Agent悬浮按钮对齐.md](./english/英语Agent悬浮按钮对齐.md)（ScrollFab className 逃生口 + 边距提到 max-w 外侧 + right-0） |
| Agent 确认自选生成后没有任何进度 / 离开页面看不到完成 / 任务卡一直准备中 | [english/Agent自选生成完成回执.md](./english/Agent自选生成完成回执.md)（startConfirmedReading 返回真实 runId + agentSessionId 绑定 + 完成注记带篇目内链 + manualRunStatus 五态对账含 failed）、[english/Agent自选生成任务卡.md](./english/Agent自选生成任务卡.md)（2.5s 轮询任务卡 + idleStreak 容错 + 完成 Toast 去重） |
| Agent 确认生成词书/语句后没有进度 / 找不到刚生成的结果 | [english/词书语句生成任务卡.md](./english/词书语句生成任务卡.md)（预分配 streamId + stream/busy 对账 + 完成「打开结果」） |
| Agent 生成完成后任务卡收起 / 刷新页面，找不到本次生成的结果入口 | [english/Agent生成结果持久化.md](./english/Agent生成结果持久化.md)（`gen_results` 账本持久化 + `GenResultsFab` 角入口恢复 + 关条/发新消息不丢旧轮入账） |
| Agent 确认生成后冒出「已开始生成」多余气泡 / 生成类回执行为异常 | [english/生成确认去会话注记.md](./english/生成确认去会话注记.md)（pack/reading 不再插开始注记、messageId/content 改可选 + 仅 if(messageId) 加气泡） |
| 「关于商务英语的 20 个经典语句」抽不出主题 / 条数回退 100 | [english/语句主题与数量解析.md](./english/语句主题与数量解析.md)（CLASSIC_TOPIC 句式增补 + countNear 识别「N 个语句」） |
| 听书切句落后听感 / 首句尾音到下句高亮滞后 / rAF 进度轮询 | [ebook/EPUB听书节奏引导影响.md](./ebook/EPUB听书节奏引导影响.md)（`CLOUD_CADENCE_LEAD_SEC=0.35` + `requestAnimationFrame` + `onPlaybackProgress` + kick ≥0.8 提前切句） |
| 插件加载失败只能重试 / 想离开当前页或查接入文档 | [app/插件宿主错误处理.md](./plugins/插件宿主错误处理.md)（错误卡片新增「返回首页」「插件开发指南」按钮） |
| 首页色块/按钮饱和度过高 / 滚动 FAB 圆形过大 / 下拉菜单内边距 | [ui/UI色调打磨.md](./ui/UI色调打磨.md)（`HUE_STYLES` 透明度 + `Button` variant + `ScrollFab` 尺寸 + `DropdownMenuContent` 内边距） |
| EPUB 设置滑条 macOS 失焦后变灰 / accent-color 不恢复 | [ebook/EPUB设置范围重绘.md](./ebook/EPUB设置范围重绘.md)（`SettingsRange` + `rangeRepaintKey` + `focus`/`visibilitychange` remount） |
| EPUB 阅读区选区被问书侧栏滚动误清 | [ebook/EPUB选区滚动目标过滤.md](./ebook/EPUB选区滚动目标过滤.md) |
| 电子书助手流式输出卡顿 | [ebook/电子书助手流式补丁调度.md](./ebook/电子书助手流式补丁调度.md) |
| Tooltip 无法程序化控制展开 / 无法设置对齐 | [app/提示受控对齐.md](./ui/提示受控对齐.md)（`align` + `open` + `onOpenChange` 透传 Radix） |
| Tooltip 阴影偏色 / 默认无阴影 / 箭头遮内容 / 工具栏与底部栏 Tooltip 朝下遮挡 / 分类菜单与 Tooltip 抢焦点 | [app/Tooltip方向与阴影修复.md](./app/Tooltip方向与阴影修复.md)（`shadow` 默认 `true` + 投影改 teal-500 + drop-shadow 改 theme-background + Arrow `z-50→z-30` + 工具栏/底部栏 `side="top"` + 分类菜单 `disableHoverableContent`/`disabled` + `onCloseAutoFocus` 阻止回跳） |
| Portal（Dialog/Drawer/Popover）内字体不是应用字体 / Markdown 预览用系统字体 | [app/Portal与Markdown字体继承.md](./app/Portal与Markdown字体继承.md)（`font-family` 从 `#root` 移至 `body` + `.markdown-body` 显式覆盖第三方 CSS） |
| 书架与知识库图标按钮无悬停动画 / 导入按钮加载中可误触 / 分类标签样式不一致 | [app/书架知识库视觉微调.md](./app/书架知识库视觉微调.md)（`lucide-stroke-draw-hover` + Tooltip `side="top"` + `disabled={uploading \|\| showInitialLoading}` + Tab `variant="link"` + 图标 `size-4`） |
| Monaco 编辑器加载时无加载指示 / Suspense 占位无背景 | [app/Monaco加载恢复.md](./ui/Monaco加载恢复.md)（`loading` prop 恢复 + `bg-theme/5` fallback 背景） |
| 运营后台分享列表删不掉 / 提示「分享不存在」 | [admin/分享记录删除.md](./admin/分享记录删除.md)（`resolveScope` + `createdBy` 作用域 + 先查后删） |
| 运营后台笔记详情排版与前台不一致 / 超长笔记打开卡顿 | [admin/笔记详情富文本预览.md](./admin/笔记详情富文本预览.md)（`NotePreview` + `WindowedNotePreview` + 80 块阈值） |
| 运营后台长表格/长代码把页面撑出横向滚动条 | [admin/长内容横向溢出修复.md](./admin/长内容横向溢出修复.md)（`min-w-0` + ScrollArea 内容层 `display:block` + 表格就地横滚） |
| 怎么改告警收件邮箱 / 下架申诉邮箱 / 测发通知 / 查发送记录 | [setting/消息推送.md](./setting/消息推送.md)（`site_notify_setting` 单行配置 + 超管设置页 `/setting/notify` + `GET /settings/notify/contact` 公开只读 + 书架/阅读页/知识库下架 Toast 动态邮箱） |
| 日推连续失败没收到告警 / 告警发给了谁 / 会不会重复发 | [english/日推耗尽告警.md](./english/日推耗尽告警.md)（`giveUp()` 达 5 次与 `reconcileDue()` 巡检补发 + `NotifyService.notifyDailyReadingExhausted()` 幂等 + SMTP 异常吞掉） |
| 管理后台地址怎么改 / 开发环境点首页管理端跳到线上 | [app/管理端地址统一.md](./app/管理端地址统一.md)（`getAdminOrigin()` 统一 dev/prod 后台 origin，4 处入口共用） |
| 朗读设置加载中文案跟随语言 / 加载态排版 | [setting/朗读设置加载态.md](./setting/朗读设置加载态.md)（`t('common.loading')` 替代硬编码 `Loading`） |
| 阅读页插件正文想进右栏而不是抽屉 / 新增同类插件还要改主项目 | [plugins/阅读页分栏槽.md](./plugins/阅读页分栏槽.md)（`ebook.read` 的 `panel` 槽、`HostPoint` 直挂 `PluginHostPage`、按槽 `ensurePlugin` 与右栏互斥） |
| 按书读书笔记怎么存 / 换书或换账号会串吗 / HTML 为什么用 longtext | [ebook/读书笔记接口.md](./ebook/读书笔记接口.md)（`ebook_reading_note` 唯一索引 + 两步迁移 + `GET/PUT reading-notes/:bookId` + 书所有权校验） |
| 切换硅基/智谱/DeepSeek 后思考参数失效或反而打开思考 | [llm/关闭思考参数适配.md](./llm/关闭思考参数适配.md)（`thinkingOffKwargs` 按厂商改写、`omitThinkingKwargs` 清旧字段、OCR 例外） |
| 切去问书再回笔记内容丢失 / 笔记按钮被盖住却显示按下 / 右栏反复抢栏 | [plugins/分栏笔记让位.md](./plugins/分栏笔记让位.md)（`concealed`/`onReveal` + `useLayoutEffect` 上升沿 + `hidden`/`inert` 常驻容器，删除 6 处 `closePoint`） |
| 打开阅读页后插件清单请求不停 / 插件反复 activate | [plugins/清单缓存去重.md](./plugins/清单缓存去重.md)（`writeRegistryCache` 内容相同即 return、`writeCache` 委托 kit、`activated` 跳过与订阅前首跑） |
| 阅读页顶栏提示被正文遮挡 / 阅读设置按钮没有文字提示 / 插件图标提示方向不一致 | [ebook/阅读页提示朝上.md](./ebook/阅读页提示朝上.md)（11 处 `side` 与 `tooltipSide` 改 `top`、设置按钮外包 `Tooltip` 且 `disabled={open}`、`HostPoint` 同步） |
| 页面要接新扩展点 / 页面侧到底留哪几套入口 / 离开页面该关哪些槽 | [plugins/页面挂载Hook.md](./plugins/页面挂载Hook.md)（`useHostPointPage` 四套节点、`isPageSlot`/`closePageSlots`、订阅前首跑与 `activated` 跳过、`.smoke.ts` 自检） |
| 阅读页/知识库/英语各页怎么迁到统一挂载 / 词库列表抽屉按钮为什么改了 | [ebook/阅读页挂载迁移.md](./ebook/阅读页挂载迁移.md)、[knowledge/知识库挂载迁移.md](./knowledge/知识库挂载迁移.md)、[english/英语页挂载迁移.md](./english/英语页挂载迁移.md)（各页 `usePointContext` + 手工 `HostPoint` 收敛为 `useHostPointPage`，底栏 props 由 `pointId` 改 `toolbar`） |
| 生词页变插件后面包屑父级不对 / 插件下架后生词入口还在 / 侧栏卡片配色 | [english/生词页插件化.md](./english/生词页插件化.md)（`findAreaPluginByRoute` + `useAreaPlugins`、内置 `Words.tsx` 删除、`bank` 面包屑分流、`words` 渐变） |
| 插件开发文档与架构文档入口在哪 / 未登录能不能看 / 首页开发指南跳到哪 | [app/文档站新址.md](./app/文档站新址.md)（`/plugin-app-dev`、`/mf-arch` 白名单与 `getPluginAppDevAbsoluteUrl`，首页与错误页引导切换） |
| 插件中心卡片怎么知道插件用在哪一页 / 想加新页面的位置文案 | [plugins/插件中心应用位置.md](./plugins/插件中心应用位置.md)（`pluginPlaces` 从 `host.surface/slot`、`layout`、`areaMenu`、`menu/injectRoute` 推导标签 + 27 条中英 `plugins.place.*`，规划底稿见 [ideas/plugins/插件中心应用位置.md](./ideas/plugins/插件中心应用位置.md)） |
| 阅读页新增/删除划线后插件列表不刷新 / 宿主怎么给插件发业务数据 / 新插件怎么不改动主项目就收到写入通知 | [plugins/宿主数据主题通知.md](./plugins/宿主数据主题通知.md)（共享 `HttpClient` `notifyMutation` + 注册表 `host.writes`/`host.topics` 并集 + 50ms 合并 + `EventBus.emitTopic` 门闩 + `event.onTopic` iframe RPC；实现已由 `federation/host/` 迁至 `federation/topics/`；含全部改动前/后代码与逐行注释，历史单点通知见 [plugins/划线变更插件通知.md](./plugins/划线变更插件通知.md)） |
| 主站与插件怎么按通道名双向交换当场载荷 / 通道门闩与快照怎么看 / 为什么只有 `host.topics` 的独立路由插件被误分到插件 Tab | [plugins/主子全局通道.md](./plugins/主子全局通道.md)（`ChannelBus` 快照与门闩、`event:channel` / `host.channels`、`hostChannel` / `listenDeclaredChannels`、`api.channel` 与 iframe RPC；含全部改动前/后代码与逐行注释） · [plugins/能力声明插件分类修正.md](./plugins/能力声明插件分类修正.md)（`catalogKind` / `pluginPlaces` 按挂载槽判定） |
| 编辑器打开一直转圈 / 离线或桌面端加载不出来 / 想看加载失败原因 | [monaco/编辑器离线加载.md](./monaco/编辑器离线加载.md)（`setup.ts` 同源 Worker + `loader.config({ monaco })`、`MonacoErrorBoundary` 与「重新加载」、Tauri 白名单收窄） |
| 断网后代码块全白没高亮 / 主题切换后高亮样式不更新 / 还看到 jsdelivr 请求 | [monaco/代码高亮内联.md](./monaco/代码高亮内联.md)（`getChatMarkdownHighlightCss` 的 `?raw` 内联 + 五个 `MarkdownParser` 调用点接入 `highlightThemeCss`） |

---

## 文档类型

- **实现 / 修复**：各域下 `*-implementation*`、`*-complete*` 或专题名 md。
- **规划 / 实现思路**：[`ideas/`](./ideas/) — 需求阶段的架构图、流程图与分阶段步骤（Skill：`feature-implementation-idea`）。
- **运维**：`ops/部署.md`、`ops/Nginx配置.md`、`ops/服务器部署.md`。
- **用户向**：根目录 `项目指南.md`、`项目更新信息.md`（正文不出现仓库路径）。

新增专题时请在对应域 `README.md` 登记一行，并视需要更新本表「常见排查」。
