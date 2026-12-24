# 英语学习

路径：`apps/frontend/src/views/english-learning/`、`apps/backend/src/services/english-learning/`、`agent/`。

## 本轮挂载与插件化（2026-12-24）

| 文档 | 说明 |
|------|------|
| [英语页挂载迁移.md](./英语页挂载迁移.md) | **主文档**：词库页、经典库页、收藏两页、错题两页、日推列表页统一改用 `useHostPointPage`；`FavoritesPanelFooter` / `MistakesPanelFooter` 的 `pointId` 改为 `toolbar?: ReactNode`；词库列表抽屉改由目录 `trigger: 'icons'` 生成文字触发器 |
| [生词页插件化.md](./生词页插件化.md) | **主文档**：`findAreaPluginByRoute` + `useAreaPlugins` 按 `routePath` 判定生词能力，删除内置 `Words.tsx` 与路由，`bank` 参数分流面包屑父级，侧栏新增 `words` 渐变 |

## 入口与总览

| 文档 | 说明 |
|------|------|
| [学习笔记远程.md](./学习笔记远程.md) | **学习笔记 MF Remote**：`/english-learning/notes`、`remotePlugins/LearningNotes`（:9008）、`injectRoute: false` |
| [学习笔记脏保存.md](./学习笔记脏保存.md) | **学习笔记未保存橙点**：编辑有 diff 时保存图标显示脏标记 |
| [学习笔记富文本编辑.md](../ideas/notes/学习笔记富文本编辑.md) | **学习笔记富文本编辑器**：升级 Tiptap 至 3.28.0、支持格式化文本、高亮、列表等功能 |
| [学习笔记导出性能.md](./学习笔记导出性能.md) | **学习笔记导出 Word 与长文性能优化**：DOCX 导出全链路（后端→HostBridge→插件）、TitleNode 选区修复、RichEditor opt-in 扩展、openPreview 乐观预览、Toolbar ResizeObserver deps 修复 |
| [学习笔记DOCX构建.md](./学习笔记DOCX构建.md) | **DOCX Builder 端到端实现手册**：后端 `learning-note-docx.builder.ts` 全 28 个符号（HTML→DOCX 转换、sharp 懒加载转 JPEG、foreign/webp 兼容、本机 uploads 读盘、ImageBudget 图片预算、表格/列表/代码块转换、`buildLearningNoteDocxBuffer` 主入口） |
| [学习笔记大编辑器.md](./学习笔记大编辑器.md) | **长文笔记编辑器（LargeNoteEditor）**：切块窗口化挂载、`LargeNoteDoc` 模型、`flushWindow` 写回、`originForScroll` 滞回换窗、入场贴底、`NotesListPanel` 列表隔离 |
| [学习笔记窗口化预览.md](./学习笔记窗口化预览.md) | **长文窗口化预览（WindowedPreviewBody）**：`previewHtml.ts` 全正则化 HTML 处理（剥标题/补空段/图片懒加载/切块）、预览窗口化挂载、`NotePreview` 改造 `children` 插槽 |
| [学习笔记图片内联样式.md](./学习笔记图片内联样式.md) | **学习笔记图片内联样式**：`previewHtml.ts` 注入 `<img>` margin/圆角内联样式、首图去顶距、`NotePreview` 去 `contain:style`、`RichEditor/extensions` Image 配置加内联 style、`RichEditor/styles.css` 排除伪图与缩放容器间距；摆脱 MF @scope stylesheet 依赖（含改动前/后对比与逐行注释） |
| [学习笔记编辑器打磨.md](./学习笔记编辑器打磨.md) | **富文本编辑器打磨**：`TitleNode.appendTransaction` GapCursor 二次修正、`EmptyParagraphDelete` 扩展、`NoteTitleField` 抽取、`fileToDataUrl` 非 DOCX 安全 MIME 转 JPEG、GapCursor CSS、`mountEditor` 延迟挂载 |
| [学习笔记富文本编辑器深潜.md](./学习笔记富文本编辑器深潜.md) | **富文本编辑器源码级详解**：13 个模块逐行注释、架构/调用链/设计决策全景 |
| [富文本编辑器核心修复.md](./富文本编辑器核心修复.md) | **富文本编辑器核心优化**：appendTransaction GapCursor 精细化、onCreate 两帧 rAF 选区、shouldShowBubble 提取、工具栏 fits 溢出重算、LinkForm 迁 UI 组件、ScrollArea 接管滚动 |
| [富文本编辑器性能调优.md](./富文本编辑器性能调优.md) | **RichEditor 性能优化**：JSON 懒序列化、回调 ref 化、CharacterCount 按需挂载、toolbarExtra useMemo |
| [富文本编辑器边缘导航.md](./富文本编辑器边缘导航.md) | **Cmd/Ctrl+↑↓ 文档首尾导航**：新增 `DocEdgeNav` 扩展与 `scrollEditorViewport` 辅助函数、`TitleNode.appendTransaction` 选区纠正从 `Selection.atEnd` 改为 `TextSelection.near`（含改动前/后对比与逐行注释） |
| [Tauri剪贴板富文本.md](./Tauri剪贴板富文本.md) | **Tauri 剪贴板支持 TipTap**：桌面端 WebView 系统级 Cmd/Ctrl+C/V/X 快捷键接管 TipTap 富文本正文 |
| [Tauri剪贴板图片文件.md](./Tauri剪贴板图片文件.md) | **Tauri 剪贴板图片与文件列表读取**：Rust `arboard` 位图→PNG→base64、文件列表逐个读图→data URL、`clipboard.ts` 四 flavor 并行读取与降级插入、`getTipTapEditor`/`insertHtmlViaEditor`/`insertClipSegments` 全链路（含改动前/后对比与逐行注释）；与 [../ideas/Tauri剪贴板富文本粘贴.md](../ideas/tauri/Tauri剪贴板富文本粘贴.md) 互为专题/总文档 |
| [学习笔记CRUD.md](./学习笔记CRUD.md) | **学习笔记 CRUD 与 API 集成**：列表左/编辑器右布局重构、`createNotesApi` 工厂、`Confirm` 删除确认、HostBridge 扩展 `put/delete` 全链路 |
| [学习笔记图片上传与回收.md](./学习笔记图片上传与回收.md) | **学习笔记正文图片上传与孤儿回收**：COS `notes/` 前缀 + 附件表（`noteId × cosKey`）+ pending 表（`sessionId × cosKey`，TTL 1h）双表引用计数 + 正文为真相源 diff 附件表 + save/update `settlePendingSession` + 删笔记双源收 key + TTL 兜底 GC + 桌面端粘贴 `data:image/` 转 File 派发 `rich-editor:desktop-paste-images` 走 `onUploadImage` 钩子（含改动前/后对比与逐行注释）；与 [Tauri剪贴板图片文件.md](./Tauri剪贴板图片文件.md) 互为前后端姊妹稿 |
| [学习笔记独立弹窗.md](./学习笔记独立弹窗.md) | **学习笔记独立弹窗与多窗口同步**：Tauri 托管关窗（Rust `prevent_close` → eval → 前端 await 保存 → `destroy`）+ BroadcastChannel 跨窗同步总线（7 种消息类型）+ HostHttpClient 包装自动广播 + StoreSync（MobX `connectStore` binding）+ DomSync（ProseMirror `execCommand` 兜底）+ 关窗保存三重保障（`autoSaveIfDirty` → `await fetch` → `keepalive`）+ 外观跟随（主题/强调色/语言 `BroadcastChannel` 广播）+ `patchLearningNotesPlugin` monkey-patch 注入同步（含改动前/后对比与逐行注释、五层架构图、数据流说明） |
| [学习笔记弹窗Host瘦身.md](./学习笔记弹窗Host瘦身.md) | **学习笔记弹窗 Host 瘦身重构**：删除 StoreSync / DomSync / HttpSync / CloseSave / PatchPlugin / Popout 共 6 个文件（1083 行），Host 不再读插件 MobX store / ProseMirror DOM / 包装 HTTP / monkey-patch 插件入口；改为 Host 只提供通道（`sync.publish*` / `subscribe` / `registerBeforeClose`），插件注册 `beforeClose` 回调自行保存、订阅总线自行分发（`applyRemote` / `refreshList`）；`LearningNotesPluginHost` 从 69 行同步中继简化为 10 行纯挂载（含改动前/后对比与逐行注释、架构对比图、被删文件概览） |
| [移除SyncRelay桥接.md](./移除SyncRelay桥接.md) | **移除 SyncRelay 桥接组件（简化跨窗同步架构）**：删除 `LearningNotesSyncRelay.tsx` 冗余 EventBus 中继；`index.tsx` / `popout.tsx` 两处去挂载；`federation/guide.md` §9 合并步骤（9.3/9.4 → 新 9.3）、移除 Sync Relay 代码示例与 `+ <LearningNotesSyncRelay />` 清单项；`modules/learningNotes/README.md` 去 SyncRelay bullet；同步总线直连 `api.modules.*.sync.subscribe` 不再桥接 `eventBus`（含 5 组改动前/后成对对比、100% 逐行注释、纯删除文件专门处理） |
| [学习笔记同步总线双路径.md](./学习笔记同步总线双路径.md) | **学习笔记同步总线双路径（BC + Tauri emit）**：解决 macOS WKWebView 多 WebView 间 BroadcastChannel 不通问题——`publishLearningNotesSync` 同时发 BC + 本窗 dispatch + Tauri `emit`；`subscribeLearningNotesSync` 订阅 BC + Tauri `listen`（幂等 `ensureTauriListen` 启动一次）；抽取 `dispatchToHandlers` 消除三处 inline 遍历；Host API 新增 `openPopoutWindow`（dynamic import 绕过 TDZ：`@/utils/tauri → @/federation → routeInjector/getStorage` 死循环导致子窗冷启空白）；PopoutShell `data-tauri-drag-region` 移到最外层（`p-7 pt-7.5` 统一 padding）+ 内容区 `bg-theme-secondary rounded-md p-2`；Agent Atom 介绍卡边框色 `border` → `border-theme/5`（与 `bg-theme/5` 和谐）（含改动前/后成对对比与 100% 逐行注释、Web vs 桌面双通道架构图、兼容性与风险矩阵） |
| [学习笔记公开列表.md](./学习笔记公开列表.md) | **学习笔记公开可见与列表卡片重构**：`isPublic` 字段与索引、`PUT /visibility/:id`、`authorMap`/`toListItem`、列表网格与公开徽章、刷新状态机、富文本 hover 描边动画（含改动前/后对比与逐行注释） |
| [学习笔记保存聚焦标题.md](./学习笔记保存聚焦标题.md) | **保存时标题为空自动聚焦标题**：`focusTitle` 回调滚动到顶并聚焦标题输入框、`onSave` 两路径提取 title 变量、保存失败+dirty+空标题时 `focusTitle()`（含改动前/后对比与逐行注释） |
| [学习笔记MobX存储.md](./学习笔记MobX存储.md) | **学习笔记 MobX 状态管理与分页**：useState 重构为 MobX store、列表分页加载、滚动到底部加载更多 |
| [../ideas/第三方联邦插件接入.md](../ideas/plugins/第三方联邦插件接入.md) | **第三方/自建 Remote 接入契约**（registry + 对方 CORS，不改 capabilities） |
| [英语学习实现概述.md](./英语学习实现概述.md) | 产品能力总览 |
| [英语学习后端实现.md](./英语学习后端实现.md) | 后端模块总览 |
| [英语Agent联网次数封顶.md](./英语Agent联网次数封顶.md) | **增量**：右侧 Agent / 词包主检索单轮联网 ≤3，`beforeSearch` 硬顶 + 中间件 + `recursionLimit`，修复无限 search 触发 GRAPH_RECURSION_LIMIT |
| [英语学习主Agent联网搜索转LLM.md](./英语学习主Agent联网搜索转LLM.md) | 主 Agent 与联网 |

## Agent / 领域工具

| 文档 | 说明 |
|------|------|
| [英语Agent测试验收.md](./英语Agent测试验收.md) | **当前 Agent 的功能测试清单与验收清单**：会话、侧栏真数据、确认条直提交、整类收藏、词包与自选阅读、清单卡片、联网与隔离 |
| [英语Agent侧栏融合.md](./英语Agent侧栏融合.md) | **当前路径主文档**：右侧 Agent 与左侧词库 / 收藏 / 复习等如何共用同一 Service；`assistMode` 才注册 `el_*`、信封剥 `userId`、确认条直提交（不另开模型轮）、整类一次提案、`domainMutation` 刷新左侧列表 |
| [英语Agent领域工具.md](./英语Agent领域工具.md) | **工具内部摘录（迁前路径）**：`el_*` 信封、提案、限额与前端足迹。文件已迁到 `tools/english/`，融合总览与当前路径以侧栏融合篇为准 |
| [Agent大结果旁路展示.md](./Agent大结果旁路展示.md) | **大列表外溢旁路卡片（当前生效）**：`el-artifact.store` 30min TTL 缓存 + `el-spill` 常量（30 条/4000 字起溢）与 `spillListResult` 三分支、`slimRow` 瘦索引、SSE 四新事件（`domainMutation`/`elResourceList`/`contentReplace`/`finish`）、消息快照 `el_resources` JSON 列、`ResourceListBlock` 虚拟滚动卡片（过滤/朗读/过期重取）、`cardEdges` 正文交错渲染、`readFinishReason` 触顶继续话术（含改动前/后对比与逐行注释） |
| [资源清单卡笔记源.md](./资源清单卡笔记源.md) | **清单卡接入学习笔记源（当前生效）**：`speakOf`/`rowOf` 加 `source` 参对 notes 短路（不朗读、只亮标题）、`hrefOf` 加 notes 分支、`openItem` 写 `dnhyxc_ln_popout_note_id` 再跳转（插件 `consumeInitialNoteId` 接力打开编辑）、`ListRow` 透传 + `filteredRows` 同口径（含改动前/后对比与逐行注释） |
| [知识库保存剥离锚点.md](./知识库保存剥离锚点.md) | **保存到知识库剥 `[[el:]]` 锚点（当前生效）**：`onSaveToKnowledge` 取正文改「剥锚点 → 压空行 → trim」三步，清单卡记号不再进知识库编辑器（含改动前/后对比与逐行注释） |
| [整库问法稳定出卡.md](./整库问法稳定出卡.md) | **整库问法三板斧（当前生效）**：`listIntent` 识别 + `matchLibraries` 唯一库锁定 + `inventoryCardDecision` 挂卡判定、`shownLibraryIds` 去重防重复出卡、`inventoryFallback` 流末兜底补卡、`missingNoteCard` 笔记卡补挂、`loadCatalog` 目录装载（含改动前/后对比与逐行注释） |
| [收藏取消确认条.md](./收藏取消确认条.md) | **收藏/取消确认条数字同源与粘条清理（当前生效）**：`favoriteReplyText`+`mergeElAssistantText` 正文与确认条同源；已在收藏 `discard`+`dismiss_proposal`；`sendMessage` 清 `pendingProposal`；cancel 时 `categoryAsk=false`；`categoryPresentStamp` 防轮末重分类（含改动前/后对比与逐行注释） |
| [确认条按会话隔离.md](./确认条按会话隔离.md) | **确认条 per-session（当前生效）**：`pendingProposal` / `proposalCommitting` 从 store 全局字段下沉到 `EnglishSessionRuntime` + `blankSessionRuntime()` 工厂，store 改同名 getter 按 `activeSessionId` 代理，`commitProposal` 入口固定发起会话 `st`（回执与失败恢复不串台），SSE `onTool` 提案写会话 runtime，`useEnglishAgentPendingProposal` 返回类型复用导出的 `ElPendingProposal`（含改动前/后对比与逐行注释） |
| [确认条明文挂出.md](./确认条明文挂出.md) | **确认条明文挂出（当前生效）**：`elToolOutputForWire` 把 ToolMessage/`kwargs.content` 收成明文信封；`on_tool_end` 推 wired；自选阅读轮末再挂明文 `confirm_proposal`（不依赖 Redis peek）；前端 `parseElProposalUi` 解 kwargs + `dismiss_proposal`；send 清 pending（含问题→解决、改动前/后对比与逐行注释） |
| [阅读优先词书.md](./阅读优先词书.md) | **阅读优先于词书（当前生效）**：「英文/英语阅读资源…带词汇」不再被 `pack` 抢走；`isPackGenerateAsk` 让位 `isReadingGenerateAsk`，legacy / IntentFrame 均 reading 优先（含问题→解决、改动前/后对比与逐行注释） |
| [自选侧重分维.md](./自选侧重分维.md) | **自选侧重分维（当前生效）**：`vocabWant`/`grammarWant` + `applyFocusDelta`；「加上语法」只开语法维、继承附词汇；`stripFalseGrammarHangClaims` 剥假承诺（含问题→解决、改动前/后对比与逐行注释）；规划见 [ideas/english/自选侧重增量.md](../ideas/english/自选侧重增量.md) |
| [决策改用千问.md](./决策改用千问.md) | **短决策整档切硅基千问**：`decide` 档凭证从智谱 `GLM_*` 换为平台 `SILICONFLOW_*` + 固定 `Qwen/Qwen3.6-35B-A3B`；`DECIDE_MODEL_NAME` 上移 create-llm、`DECIDE_JSON_KWARGS` 关思考 + JSON 外壳、`decideLlmOptions` 支持传入 `maxTokens`；OCR 仍固定智谱视觉，两者都不读设置页、不跟会员对话模型（含改动前/后对比与逐行注释） |
| [筛选卡续答与整类收藏.md](./筛选卡续答与整类收藏.md) | **筛选卡续答与整类收藏（当前生效）**：`brakeAfterModel` 识别 `filter_shown` 回执标记并按场景区分收尾话术（筛选「筛选卡片已经列出。」/ 提案话术不变）、图步上限 ×2→×5；`ElListSurface` 扩 5 字段 + 新增 `PriorLibraryCard` 与 `shouldFilterContinue`（模型停手后服务端续查、沿用上一本）；`ElResourceListPayload` 新增 `filtered`/`categoryLabels`/`fromPrior`、`inventoryFallback` 跳过带入卡；`pickFavoriteCards` 多卡正序收集 + 收尾三级取卡（本轮 → 外溢 → 历史快照 `artifactId` 补拉）；`proposalReceipt` 第 6 参 `contentKind` 中文语句收藏量词「条」；prompt 补两条 classify 工具说明与语句整类规则；前端 `ElResourceBlock.filtered` + SSE 透传 + `isLiveLibrary` 对筛选卡不走整库直连（角标修复）+ 行内音标词性拼接（含改动前/后对比与逐行注释） |
| [语境意图总路由.md](./语境意图总路由.md) | **语境意图总路由（当前生效）**：`resolveEnglishIntent` 固定优先级合成分域谓词；`ElListSurface.intent` + `bindIntent`；筛选续查 / `pickLibraries` 只认 `category_filter`；生成/查询不再误继承旧库（含改动前/后对比与逐行注释） |
| [Agent复合意图通用化.md](./Agent复合意图通用化.md) | **复合意图与通用化方案（当前生效补丁 + IntentFrame 路线）**：错题盘点短语、`wantsLibraryCatalog`/`catalogAsk` 双卡、库名 span 忽略盘点前缀、假 `[[el:]]` 剥离；槽位化 IntentFrame 已于 2026-11-01 落地（见 [英语Agent意图帧.md](./英语Agent意图帧.md)）（含改动前/后对比与逐行注释） |
| [英语Agent意图帧.md](./英语Agent意图帧.md) | **IntentFrame M3（当前生效，`EL_INTENT_FRAME=0` 回退）**：新增 `intent-frame.ts` / `intent-frame.types.ts` / `intent-phrases.ts` 三件套——一轮一次 `resolveIntentFrame` 出 slots+plan、`isFilterFollowUp` 续问无「关于」也认、`buildPriorFrameSummary` 跨轮摘要、`fillLibraryCue` 目录就绪回填 cue、`planHas` 统一挂卡闸；`resolveEnglishIntent` 改名 legacy、`bindEnglishIntentSurface` 收口双写；`FILTER_RE` 补「关于」修「所有关于家庭的单词」误判、`shouldFilterContinue` 加第 6 参 frame、`resolveOneLibrary` 歧义即 `elFail`（含改动前/后对比与逐行注释、架构图与时序图） |
| [关于类收藏筛选卡.md](./关于类收藏筛选卡.md) | **关于类收藏先补卡再选卡（当前生效）**：`needsFilter` 双闸（plan 步 + 类别名直验）、`ensureFavoriteFilterCards` 时序提到 `favoriteSet` 前；`ScopeCard.filtered` 一手标记、`onlyCategoryFilterCards` 只留筛选卡——「收藏所有关于家庭的单词」确认条不再挂整库 107（含改动前/后对比与逐行注释） |
| [复合意图槽位化（规划）](../ideas/english/复合意图槽位化.md) | **IntentFrame 规划主文**：候选比对（旁路堆叠 / 槽位计划 / 多标签 LLM）、选定槽位+plan、架构/流程/时序与 M1–M3 |
| [收藏意图总闸.md](./收藏意图总闸.md) | **收藏意图总闸（当前生效）**：`resolveFavoriteIntent`（取消→查询→软添加）；`favoriteNeedsFilterCards` + `ensureFavoriteFilterCards`；查询不挂确认、省略取消不断窗（含改动前/后对比与逐行注释） |

## 词包 / 流式 / 会话

| 文档 | 说明 |
|------|------|
| [英语学习计数可选.md](./英语学习计数可选.md) | **留空默认 100（当前生效）**：`ENGLISH_PACK_GENERATION_DEFAULT` / `PACK_COUNT_DEFAULT`；前端留空显式传 `count: 100`；i18n 与后端 resolve 对齐（含改动前/后对比与逐行注释） |
| [英语词包SSE.md](./英语词包SSE.md) | 词包 SSE |
| [英语词包流式存储.md](./英语词包流式存储.md) | 流式状态跨路由 |
| [英语词包会话存储.md](./英语词包会话存储.md) | Session/Item 存储模型 |
| [英语词包会话项.md](./英语词包会话项.md) | 结果页分页 |
| [英语词包历史UX.md](./英语词包历史UX.md) | 历史 UX（含菜单打开时操作区保持可见） |

## 收藏 / 资源库 / 导入

| 文档 | 说明 |
|------|------|
| [英语学习文库导入.md](./英语学习文库导入.md) | 资源库导入 |
| [英语学习JSON导入.md](./英语学习JSON导入.md) | JSON 导入 |
| [经典语句库导入.md](./经典语句库导入.md) | 经典句库 |
| [文库公开编辑.md](./文库公开编辑.md) | **资源库编辑**：重命名、Enter 保存、**仅所有者可改标题与是否公开**（超管不再能改他人库）、列表编辑入口与权限 |
| [资源库词条续读.md](./资源库词条续读.md) | **资源库词条续读**：跨会话进度持久化（`english_library_items_resume` 表 + keepalive flush）、双向分页、prepend 钉视口、收藏增量识别 prepend、卡片 `h-full` |
| [固定列表统一虚拟滚动.md](./固定列表统一虚拟滚动.md) | **固定列表统一虚拟滚动与续读**：删除 `useVocabularyFavoritesList` 等 5 个重复 Hook，统一复用 `useEnglishLearningList`（新增 `resolveInitialResume` / `refetchOnEnter` / `reloadFromStart`），复用 `english_library_items_resume` 表（占位 libraryId）做 5 个固定列表的续读 |
| [英语学习列表模块收口.md](./英语学习列表模块收口.md) | **列表模块路径与命名收口**：`useLibraryWordsList` → `useEnglishLearningList`（类型 `ElListPageResult` / `UseEnglishLearningListOptions`）、`library/utils/*` → `utils/*`、`englishLibraryItemsResume.ts` + scope helper → `englishLearningResume.ts`、服务层 `patchElListResume` 统一路由、后端占位 id 常量独立 |
| [资源库虚拟网格.md](./资源库虚拟网格.md) | **资源库虚拟网格**：react-virtuoso 行级虚拟化 + CSS Grid 自适应列数，卡片可变高度，与续读 item index 对齐 |
| [资源库列表单向虚拟滚动.md](./资源库列表单向虚拟滚动.md) | **资源库单向滚动 Hook**：移除双向分页，并发预取 [0, resumeOffset+pageSize) 完整窗口 + `restoreFromCache` 缓存短路 + Virtuoso 锚点 |
| [列表悬浮角标.md](./列表悬浮角标.md) | **虚拟列表悬浮角标（FAB）**：`useListScrollCornerFab` 模式判定 + 锚点停靠（停在加载区上方避免误触发 endReached）+ `composeViewportScroll` 滚动事件组合 + ResizeObserver 自适应；收藏/错题/每日记词等虚拟滚动列表右下角置顶/置底按钮 |
| [续读模块开关.md](./续读模块开关.md) | **续读模块开关与一键清除**：服务端持久化 5 个侧栏模块（单词库/语句库/收藏/错题/每日记词记录）的续读开关（仅存关闭状态）+ 会话级本地缓存（默认全开）+ 侧栏标题齿轮菜单（清除/开关）；`elResumeModule.ts` hydrate/订阅 revision，`englishLearningResume.ts` 三段短路，`useEnglishLearningList` 订阅 revision 自动重载，`EnglishSidebarCard` 统一卡片容器（删 `SidebarPanel`），`EnglishSidebarResumeMenu` 齿轮菜单 |
| [资源库词条预取并发.md](./资源库词条预取并发.md) | **续读窗口并发预取**：`buildLibraryPrefetchChunks` 按 1000 切片 + `mapWithConcurrency` 限 3 并发池，结果序与输入一致 |
| [资源库收藏状态分页查询.md](./资源库收藏状态分页查询.md) | **收藏状态按 offset 分页**：后端 GET `.../:libraryId/favorites-status?limit&offset` 接口 + Hook libraryId 模式 + 会话级缓存避免重复查 |
| [单词收藏状态查询.md](./单词收藏状态查询.md) | 收藏状态查询（旧版：按词 POST 批量；资源库新场景请优先看上面的「分页查询」） |
| [收藏状态会话级缓存.md](./收藏状态会话级缓存.md) | **收藏状态会话级缓存与跨页同步**：两个增量收藏 Hook 新增会话级 `sessionFavoriteIdByWordKey` / `sessionQueriedWordKeys` + revision 事件（`bumpXxxFavoriteSession`）；后端在词包历史 / 错题 / 每日记词 / 复习队列 / 随机抽词返回体回填 `favoriteId`；列表快照 `patchVocabFavoriteInListCaches` / `patchClassicFavoriteInListCaches` 同步；消费方迁移到 `isXxxFavorited` / `resolveXxxFavoriteId` 新 API |
| [收藏按钮统一组件.md](./收藏按钮统一组件.md) | **统一收藏按钮组件**：新建 `FavoriteToggleButton`（单词 / 经典句二选一）+ 合并 `DailyCorrectFeedback` / `DailyWrongFeedback` 为 `DailyFeedback`（`variant` 切换）+ `DailyPlayIconButton` 改 Button+Tooltip + 练习答题页顶栏嵌入收藏钮 + `practiceFavoriteToggleProps` 分发 helper + `button.tsx` hover teal-500→teal-400 |
| [英语收藏抽屉.md](./英语收藏抽屉.md) | 收藏抽屉 |
| [学习页扩展点.md](./学习页扩展点.md) | **学习页插件挂载当前主文档**：词卡 / 语句卡操作、资源库顶栏与库卡操作、收藏 / 错题 / 复习工具栏、每日阅读篇目操作统一接入 `HostPoint`；页面上下文白名单、抽屉覆盖与让位、冷启动载荷保留及每日阅读交互元素拆分 |
| [单词详解缓存与抽屉.md](./单词详解缓存与抽屉.md) | **单词详解（当前生效）**：三级优先级（重新生成 > 手动导入 > 全站缓存）+ `peek=1` 只读 + 重新生成写 regen 表 + 停止生成（`createVocabRuns` + `AbortController` 断开上游 HTTP + Redis 停止标记）+ inflight / Redis NX 锁只生成一次；当前前端由通用 `HostPoint`、`points/session.ts` 与 `modules:point` 承接卡片入口、抽屉会话和插件桥，历史专属会话实现见文内迁移说明 |
| [详解抽屉瞬时让位.md](./详解抽屉瞬时让位.md) | **列表 / 导入点开详解不闪**：下层面板同一帧透明并停掉动画，详解不滑入、遮罩不从 0 淡入；关掉详解后列表和导入停在原位 |
| [插件Portal作用域固定.md](./插件Portal作用域固定.md) | **抽屉 Portal 固定挂自己的 scope（2026-12-14）**：`ensurePluginPortalScope` 拆分出「只建容器不认领」；让位时不认领不清理，避免列表被挪进详解层整棵卸载；`Drawer`/`Sheet` 新增 `container` 透传（含改动前/后对比与逐行注释） |
| [单词详解列表.md](./单词详解列表.md) | **详解词列表（当前生效）**：词库绑定（`libraryId` 必填）+ 三源合并 + Redis 有序集合 + 哈希缓存（epoch 失效）+ 游标分页（`updatedAt\|lemma`，每页 50）+ lemma 列与回填迁移；资源库顶栏入口、列表与详解抽屉覆盖 / 揭开、`publishSignal('stats')` 顶栏统计 |
| [手动导入单词详解.md](./手动导入单词详解.md) | **手动导入详解（当前生效）**：词库卡片 `library-card-action` 入口 + 词库 `import-drawer` 扩展点 + `GET/POST/DELETE vocab-detail/import` + 手动详解表（`UNIQUE(user_id, lemma)`）+ 白名单校验 + `parseVocabDetail` 严格校验 + 幂等 upsert |
| [单词详解插件面板.md](./单词详解插件面板.md) | **单词详解远程插件（面板侧，当前生效）**：`VocabDetail` expose、`api.modules.point` 裁剪桥、扩展点快照订阅、版本优先级切换（导入 / 原生成 / 新生成）、peek 后生成、同词在途复用、停止生成与重新生成、逐段朗读竞态、列表来源整页 Loading（含全量源码与逐行注释） |
| [单词详解列表插件.md](./单词详解列表插件.md) | **单词详解列表远程插件（当前生效）**：`VocabDetailList` expose、词库绑定与切库重置、游标分页 + 代际防串页、IntersectionObserver 触底、`publishSignal('stats')` 统计回报、点词经 `openCard` 命令打开详解与 Toast 兜底（含全量源码与逐行注释） |
| [单词详解导入插件.md](./单词详解导入插件.md) | **手动导入详解远程插件（当前生效）**：`VocabDetailImport` expose、提示词复制、宿主 `pickJsonFile` 命令优先（返回 `null` 即取消，不再回退隐藏 input；仅缺少 point 命令时才兜底）、2000 条上限、导入结果分组统计、已导入词分页列表、清空导入（含全量源码与逐行注释） |
| [单词详解列表SQL重构.md](./单词详解列表SQL重构.md) | **详解列表 SQL 物化表重构（2026-12-14）**：Redis Zset+Hash 改为 `english_vocab_detail_list` 表（PK=user_id+scope+lemma）；`pageDetailList` 原生 SQL 游标分页、`winnerOf` 三源胜出（regen>manual>generated）、`syncUserLemma`/`syncGlobalLemma`/`syncScopeWord` 写入同步；`scope=collect` 新增；`vocab-detail.service.ts` 删 534 行（含改动前/后对比与逐行注释） |
| [插件单词库命令通用化.md](./插件单词库命令通用化.md) | **单词库命令按点编译（2026-12-14）**：`openDetailList`/`openDetailImport` 从每日阅读文章点独有改为所有英语学习点（`pointNeedsWordBank`）；`bankScope` 校验 scope、`libraryPlugin` 按槽找插件、`openWordBank` 通用打开；`exportWords` 删除、导出下沉到插件（含改动前/后对比与逐行注释） |
| [英语收藏DOCX导出.md](./英语收藏DOCX导出.md) | 导出 DOCX |
| [单词库导出.md](./单词库导出.md) | **单词库 JSON 导出**：`Export.tsx` 导出按钮 + `exportVocabulary.ts` 分页拉取（库 1000/页、历史 200/页、最多 40 页）+ `saveFileWithPicker` JSON |
| [词库整库DOCX导出.md](./词库整库DOCX导出.md) | **词库 / 语句库整库 DOCX 导出**：后端分页装载 + 复用收藏 Builder（单词硬顶 12000 / 语句 6000）；前端 Export 按钮升级为下拉菜单（JSON / Word），大库超时 3 分钟 |
| [DOCX异步导出Job.md](./DOCX异步导出Job.md) | **大集合 DOCX 异步导出 Job**：收藏 / 错题 / 复习 >1 万条时改为后台生成 + 临时文件 + 轮询下载（`EnglishDocxExportJobService`，进程内 Map + OS tmpdir + 30min TTL sweep）；前端 `exportEnglishDocxSmart` 分流（≤1 万同步 / >1 万 Confirm 异步） |

## 练习

| 文档 | 说明 |
|------|------|
| [每日记词实现.md](./每日记词实现.md) | **今日记词**：词汇库随机抽词、认读/四选一、记词记录与 SRS（前后端详解） |
| [每日测验干扰项UI.md](./每日测验干扰项UI.md) | **今日记词 UX**：四选一干扰项迷惑度/去重、底栏按钮间距 |
| [练习复习SRS.md](./练习复习SRS.md) | **今日复习（SRS）**、侧栏整合、复习设置页入口、随机分页补足 |
| [练习报告.md](./练习报告.md) | **练习报告持久化**：结算页保存报告（手动/自动、幂等 reportId）、报告列表（vocab/classic Tab、分页）、报告详情（复用结算组件回放、items 快照） |
| [练习报告删除.md](./练习报告删除.md) | **练习报告删除**：批量删除（多选 + 二次确认）、列表页单条删除、详情页删除入口；后端单端点 `POST /practice/reports/remove-batch` + `(userId, In(ids))` 越权防护 |
| [练习报告多轮续练.md](./练习报告多轮续练.md) | **练习报告多轮与续练**：`rounds`/`sourceMeta` 字段、`resumeFromReport` 三态（continue/retryWrong/setup）、`serializeSessionRounds`、覆盖写入刷新 createdAt |
| [今日记词认读模式.md](./今日记词认读模式.md) | **今日记词认读四选一 + 多轮续练**：`buildQuizOptions` 干扰项评分、`DailyCardSession` 按 mode 切换 quiz、多轮状态机、报告 `source=dailyMemorize` |
| [错题来源标记.md](./错题来源标记.md) | **错题来源标记**：`english_vocabulary_mistake.source` 字段、`batchAddVocabularyMistakes` 仅新建行写 source、`resetDailyMemorizeLibraryProgress` 按 `source=dailyMemorize` 删错题 |
| [练习总结UI.md](./练习总结UI.md) | 听写/拼写练习与结算页 UI、作答明细、统计条 |
| [练习会话提示.md](./练习会话提示.md) | 单题练习「提示」：听写释义/音标、拼写音标、固定高度无滚动 |
| [练习会话控件.md](./练习会话控件.md) | 两档答错、再试连播、软揭示布局、音波动画、播放钮 |
| [practice-wrong-panel-快捷键.md](./练习错题面板快捷键.md) | **答错/揭示面板 UI**、播放单次/三连播策略、顶栏快捷键 ? 菜单 |
| [练习揭示播放连续性.md](./练习揭示播放连续性.md) | 软揭示 → 完整揭示**播放不中断**（共用 Session `playing` / `playWord`） |
| [练习键盘上一个.md](./练习键盘上一个.md) | **Shift+空格** 播放、**上一题** 与方向键 **↑←→↓** 重映射 |
| [练习IME键盘防护.md](./练习IME键盘防护.md) | **练习 IME 键盘防护**：`compositionend` 后延一拍守卫标志吞掉 IME 确认补发的 Enter，词槽 `onCompositionEnd` 延清 `composingRef` + `keyCode 229` 兜底，防止组字上屏误触「下一题」 |
| [练习入口导航.md](./练习入口导航.md) | 多入口（资源库列表/历史抽屉）、设置页词数、返回导航 |
| [资源库面包屑回跳.md](./资源库面包屑回跳.md) | **从资源库进入练习的面包屑回跳**：`source === 'library'` 时在「英语学习」与「听写与拼写」之间插入「资源库」层级，携带 `kind` / `library` 参数一键回原库（含改动前/后对比与逐行注释） |
| [会话草稿续练.md](./会话草稿续练.md) | **练习与今日记词会话草稿续练**：sessionStorage 整队快照 + URL sid 续档；phase 由 pathname 决定（`/session`/`/summary`/`/done`）；刷新不丢进度、随机题序可续；**活跃槽键升级为 `kind:source[:id]`（多库 / 词包分槽，互不覆盖）+ 旧指针双迁移**；设置/介绍页「继续上次/放弃续练」横幅；登出按用户清空草稿（含改动前/后对比与逐行注释） |
| [单词错题与共享UI.md](./单词错题与共享UI.md) | **单词**错题集、练习入口组件 `EnglishPracticeEntry`、单词卡片统一 |
| [经典练习与错题.md](./经典练习与错题.md) | **经典句**练习、`contentKind=classic`、语句错题集、判分与 batch 更新错拼 |

| 说明 | 路径 |
|------|------|
| 听写 / 拼写 | `/english-learning/practice`；`contentKind=vocab`（默认）或 `classic`；设置页总量显示「词」/「句」 |
| 错题集（单词/语句） | `/english-learning/mistakes?kind=vocab\|classic`；顶栏 Tab + 底栏练习；`/mistakes/classic` 会 replace |

## 每日阅读

| 文档 | 说明 |
|------|------|
| [生词接入解析.md](./生词接入解析.md) | **生词页打开单词解析（当前生效）**：篇目点增加详情 / 列表 / 导入命令；列表与导入用 `scope=dailyReading`，允许集是当前用户生词 `word_key`，Redis 与词库列表分开 |
| [生词按条件导出.md](./生词按条件导出.md) | **按当前篇目和搜索导出（当前生效）**：JSON 与 Word 共用列表筛选并一次取出全部命中；空结果只提示；文件名用选中篇目的中文标题；**2026-12-14 起导出下沉到插件**（`daily-reading-words/export.ts` 直连后端 + Host `downloadBlob`，不再走 `exportWords` 命令） |
| [生词解析叠层.md](./生词解析叠层.md) | **从列表或导入进详情时下层只隐藏（当前生效）**：事件当刻读词卡槽，拒绝关闭；离开英语学习时忽略已解绑的停止朗读 |
| [自选生成提示词.md](./自选生成提示词.md) | **自选一次性提示词（当前生效）**：设置页本地 `prompt` 不落库、点生成清空；`ChatTextArea`（无底栏、换行滚底、`tabIndent`）；`openManual`→`resolveSubject`/`askModel(brief)`；定时档无 `auto_prompt` |
| [Agent原话提示词.md](./Agent原话提示词.md) | **Agent 原话题材作提示词（当前生效）**：`takeSubjectBrief`；仅无题材时「主题：/主题为」；同句题材优先；提案/`startConfirmedReading` 传 `prompt`；难度尾巴不进简报 |
| [每日阅读Agent自选生成.md](./每日阅读Agent自选生成.md) | **Agent 对话自选生成（基线）**：`parseReadingOverride` 原话解析（位置感知 + 否定排除 + 后说为准，点名的键才覆盖）、`resolveAgentManual` 以已保存档为底不写回设置、`peekManualRun` 只读防重、`el_daily_reading` 新增 `generate_manual`/`gen_status`、`manualReceipt` 回执告知本次实际档位（含改动前/后对比与逐行注释）；多轮改稿以 [自选阅读多轮改稿草稿.md](./自选阅读多轮改稿草稿.md) 为准 |
| [自选阅读多轮改稿草稿.md](./自选阅读多轮改稿草稿.md) | **自选阅读多轮改稿草稿 DST（当前生效）**：`ReadingManualDraft` 槽位草稿 + `ReadingSlotDelta` 增量、`anchorReadingDelta` 规则锚定 + `decide` 多轮补全、`applyDelta`/`mergeDeltas` 合并、`formatManualReceipt` 逐字段来源回执、`ReadingManualDraftStore` 30 分钟缓存、`ElProposalStore.discard` 换新提案、取消语义、`isReadingManualPatch` 意图锁定与篇幅词路由调整（含完整带逐行注释代码、架构/时序/状态图） |
| [Agent自选生成完成回执.md](./Agent自选生成完成回执.md) | **Agent 自选生成完成回执与状态对账（后端，当前生效）**：`ManualRun.agentSessionId` 绑定、`setAgentReadingCompleteHandler` 解耦回调、`onAgentReadingComplete` 写会话注记、`startConfirmedReading` 返回真实 `runId`/`null`、`manualRunStatus` 五态对账、`GET daily-readings/manual/run`、`pauseManual` 的 ready/pending/其余分流与 `reading.waiting` 帧、完成注记带篇目内链、`failed` 终态（含改动前/后对比与逐行注释） |
| [Agent自选生成任务卡.md](./Agent自选生成任务卡.md) | **Agent 自选生成任务卡（前端，当前生效）**：`EnglishManualJob` 按会话隔离、2.5s 轮询 `manual/run`、`idleStreak` 36 次容错、完成 Toast 按 runId 去重、`pullManualCompleteNotes` 合并后端注记、`ManualJobCard` 阶段展示与「打开阅读」、失败态即时转 error（不再是无限转圈）、确认条 40px 链接式按钮与确认/取消换位、中英文案（含完整带逐行注释代码与轮询时序/容错图） |
| [词书语句生成任务卡.md](./词书语句生成任务卡.md) | **词书/语句生成任务卡（当前生效）**：`startConfirmedPack` 预分配 `vocabStreamId`/`classicStreamId` 并先 register、`commitProposal` 随确认响应下发两个 id、`GET english-learning/stream/busy` 布尔对账、`EnglishPackJob` 按会话隔离、`beginWatchPackComplete` 的 sawBusy/idleStreak 完成判定、完成后「打开结果」跳流式结果页、与阅读卡并存（含改动前/后对比与逐行注释、时序/判定图） |
| [Agent生成结果持久化.md](./Agent生成结果持久化.md) | **Agent 会话生成结果持久化（当前生效）**：`english_agent_sessions.gen_results` JSON 列存本会话已完成生成（`id/kind/title/href/finishedAt`，40 条上限）、`POST session/gen-results` 覆盖写库（未登录静默 `success:false`）、`getSessionDetail` 返回并 `sanitize`、`commitProposal` 回传 `subject/vocabSubject/classicSubject` 入账标题；前端 `genResults` 账本与任务卡解耦（终态约 10s 自动收条、关条/发新消息不丢入口）、`normalizeGenResults` hydrate 恢复、`GenResultsFab` 右下角角入口、旧轮监视不 abort 跑完仍入账（含完整带逐行注释代码、架构/时序/流程/状态图与改动前/后对比） |
| [生成确认去会话注记.md](./生成确认去会话注记.md) | **生成确认去会话注记（当前生效）**：`domain-tools` 与 `commitProposal` 的 pack/reading 分支去掉「已开始生成 / 已开始自选生成」助手注记（不再 `insertAssistantNote`、不再返回 `messageId`/`content`，二者改可选）；前端成功判定放宽为「有 data」、`proposalReceiptText` 删生成类兜底文案、仅 `if(messageId)` 才追加回执气泡；收藏/错题等写入类回执不变（含改动前/后对比、逐行注释、分流时序图） |
| [语句主题与数量解析.md](./语句主题与数量解析.md) | **语句主题与数量解析（当前生效）**：`CLASSIC_TOPIC` 增补「关于「主题」相关的 N 个语句」「关于主题的 N 个经典语句」「主题 N 个语句」等句式、`countNear` 优先识别「N 个/条 + 语句」、`askTrusted` 双重校验、新增 `pack-ask.selfcheck.ts` 样例自检（含改动前/后对比与逐行注释） |
| [自选侧重分维.md](./自选侧重分维.md) | **自选侧重词汇/语法分维（当前生效）**：补丁句「加上语法」只开 `grammarWant`，`applyFocusDelta` 相对草稿 `resolveFocus`；`mergeDeltas` 次要带分维丢掉主侧弱终态；`stripFalseGrammarHangClaims` + `readingFocus` 剥「语法在正文」假承诺（含改动前/后对比与逐行注释） |
| [点词弹层复制按钮.md](./点词弹层复制按钮.md) | **点词弹层复制按钮（当前生效）**：`WordLine` 新增可选 `copy` 属性（默认关闭，文末单词列表不受影响）、复制后对勾反馈 1 秒自动复原、卸载清理定时器、复用既有 `copyToClipboard` 与 `common.copy/copied` 词条（含改动前/后对比与逐行注释） |
| [点词悬浮指针化.md](./点词悬浮指针化.md) | **点词悬浮指针化（当前生效）**：`GlossSentence` 新增 `hoverKey` 状态，词按钮 `onPointerEnter/Leave`（函数式更新只清自己）+ 整句 `onPointerLeave` 兜底，高亮由 `hoverKey === key` 计算并保留 `open` 优先级，替代 ScrollArea / 两端对齐正文里易粘住的 CSS `:hover`（含改动前/后对比与逐行注释） |
| [学习助手首屏文案精简.md](./学习助手首屏文案精简.md) | **助手首屏文案精简（当前生效）**：`englishLearning.intro` 中英同步压缩（中文 96→57 字、英文 60→30 词），删去左侧七类内容罗列，保留「能问什么 / 能帮什么 / 收藏与错题先确认 / 快捷意图随下次发送」四个信息点；仅改值不改键（含改动前/后对比与逐行注释） |
| [日推耗尽告警.md](./日推耗尽告警.md) | **日推耗尽自动告警（本轮增量）**：`giveUp()` 达 5 次与 `reconcileDue()` 巡检补发两条触发点、`NotifyService.notifyDailyReadingExhausted()` 幂等发信、SMTP 故障只记日志不外抛（含改动前/后对比、逐行注释与 Mermaid 架构/时序图） |
| [每日阅读日推失败上限.md](./每日阅读日推失败上限.md) | **系统日推失败上限与尝试账本（当前生效）** |：`MAX_ATTEMPTS=5` 与 BullMQ `attempts` 同值、`attempt_count`/`last_error` 主表列、`english_daily_reading_attempts` 逐次尝试账本（入队/开始/结束/耗时/Token/结果/原因 + `(publish_date, attempt_no)` 唯一）、耗尽即停并报 `exhausted`、每 15 分钟 `reconcile-due` 巡检只补今天/明天、内部补生成接口 `POST /internal/daily-reading/backfill`（`x-internal-token` + `timingSafeEqual` + `resetAttempts` + `BACKFILL_PRIORITY=10`）、`list` 只读且三态收敛、前端去重试按钮并改为最长 10 分钟自动轮询（含改动前/后对比与逐行注释） |
| [每日阅读随机档位.md](./每日阅读随机档位.md) | **随机档位（当前生效）**：`StoredProfile` 四字段保留 `'random'`、`normalizeProfile` 不把随机收成默认、`resolveProfile` 生成时逐字段均匀抽档；实体与设置读写类型随改成 `StoredProfile`；前端 `Exclude<..., 'random'>` 收敛显示类型、`startRun` 遇随机置空、`ProfileFields`/`OptionRow` 随机选项、i18n `random` 键（含改动前/后对比与逐行注释） |
| [每日阅读自定义入队时间.md](./每日阅读自定义入队时间.md) | **自定义入队整点（当前生效）**：`autoHour` 迁移与实体列、`hourInShanghai`/`duePublishDate` 计算应补日期、`registerScheduler` 同一 scheduler id 换 cron、保存后重注册并在已过整点时补队、`parseAutoHour` 校验、`HourPicker` 0–23 整点下拉、设置页 `autoHour/savedAutoHour` 脏检查与恢复默认（含改动前/后对比与逐行注释） |
| [每日阅读篇目删除.md](./每日阅读篇目删除.md) | **手动篇删除（当前生效）**：后端 `remove` 只删本人且 `slot != day` 的行并同删生成历史、`DELETE daily-readings/:id`、前端 `removeEnglishDailyReading`、阅读列表悬浮删除按钮 + `Confirm` 二次确认 + 删当前篇自动切下一篇/空列表回列表页（含改动前/后对比与逐行注释） |
| [每日阅读语法说明结构化.md](./每日阅读语法说明结构化.md) | **语法说明结构化（当前生效）**：`GrammarNote` 对象（point/excerpt/explain）取代纯中文句子、`GRAMMAR_CUE` 与 `excerptInBody` 校验摘录必出自正文、提示词同步改造、前端 `articleEnglish` 混排渲染与历史 string 数据兼容回显（含改动前/后对比与逐行注释） |
| [每日阅读题目凑满.md](./每日阅读题目凑满.md) | **理解题按设定凑满（当前生效）**：`questionAnswer` 字符串容错、`fillQuestions` 按题干去重补齐、`mergeExtras` 带 profile 凑满 cap、`emptyExtraKeys` 题数不足再要一次、`extras.questionCount` 落库与历史回传 focus/questionCount（含改动前/后对比与逐行注释） |
| [每日阅读生成元信息.md](./每日阅读生成元信息.md) | **生成元信息扩展（当前生效）**：store 记录 focus/questions（random 置空）、`focusLabel`/`questionsLabel` 标签函数、`StreamMeta` 元信息行扩展 + 已完成历史「前往阅读」直达按钮、`StreamPane` live/历史双数据源（含改动前/后对比与逐行注释） |
| [每日阅读生成加固.md](./每日阅读生成加固.md) | **生成加固（限流段已被下条取代，其余生效）**：词级缺词补释义协议（`missingWordSlots` 逐词清点 + `glossGapText` 只发缺词 + `placeGapGloss` 槽位对位 + leftover 顺补）、释义批级容错（GLOSS_BATCH=4、批级 429 continue、`closedGlossObjects` 打捞兜底）、`mergeSentenceWords` 首轮合格优先、生成档位随 pending 行落库（`extras.level/length/focus`）与历史回显（`listGens` IN 查询并回）、Token 分路计数（`trackUsage` lane 记账）（含改动前/后对比与逐行注释） |
| [每日阅读限流降级.md](./每日阅读限流降级.md) | **429 分级退避与模型降级（当前生效）**：新模块 `reading-llm-limit.ts`——`classifyProviderLimit` 按智谱业务码分 1302 账户 / 1305 过载 / 1113·1308·1310 额度四类、`withRateRetry` Retry-After 优先 + full jitter（过载 4 次否则 3 次）、`resolveReadingFallback` 仅智谱 GLM 链降 `glm-4-flash`（`GLM_FALLBACK_MODEL_NAME` 可覆盖、硅基不降）、`withModelFallback` 进程内冷却 Map 15s 后降级备用模型；service 删内置 `isRateLimit`/`wait`/私有 `withRateRetry`，新增 `modelCoolUntil` 与 `callReadingStream` 统一收口三处出站（`maxRetries:0` 关 LangChain 内重试），`askModel` 模型名改从编排层返回值落库（含改动前/后对比与逐行注释） |
| [每日阅读界面重构.md](./每日阅读界面重构.md) | **界面重构（当前生效）**：设置页 1130→344 行拆出 `GenerateBar`/`ProfileFields`/`SettingActions`/`OptionRow`/`classes.ts`、详情页拆出 `Quiz`/`GlossSentence`/`ReadingList`、纯函数下沉 `utils/`（body/format/origin/profile/recordTitle）、store `onFrame` 拆 `takeText` 批量冲刷节流渲染、详情页双栏（正文 + 可切篇阅读列表）、生成档位与历史记录回显、i18n 新增 4 键（含改动前/后对比与逐行注释） |
| [每日阅读流式生成.md](./每日阅读流式生成.md) | **手动生成流式化（当前生效）**：`@Sse()` + `ManualRun` 单进程生产者模型、seq 游标重放断线续订、停止双通道 + 半成品落库（stopped/paused/error 三分支）、Token 精确计数、附件与释义独立请求（`completeExtras`/`completeWordGloss` + 截断打捞）、`english_daily_reading_gens` 生成历史表、前端 fetch 版 SSE 读取器 + MobX store（gen 代数防竞态）+ 流式预览/历史 Popover、nginx 去掉 180s 长超时（含改动前/后对比与逐行注释） |
| [每日阅读生成调度.md](./每日阅读生成调度.md) | **后端主稿**：`english_daily_readings` 三表与 7 个迁移、BullMQ 队列 + 23:00 定时调度、`claim` 抢占防重、废稿二次生成与防抄袭校验、flash 模型词释补全、双档位（用户手动档 / 超管定时档）、手动生成与停止（runId + AbortController）、8 个新端点（含改动前/后对比与逐行注释）；手动生成链路已于 2026-10-19 流式化，见上条 |
| [每日阅读前端.md](./每日阅读前端.md) | **前端主稿**：列表（系统日推 / 手动双 origin + 生成轮询 + 触底加载）、详情（逐词释义 Popover + 整篇朗读 + 理解题）、生成资源页（双档位设置 + 手动生成 / 停止）、侧栏入口、面包屑、PracticePageShell footer 插槽（含改动前/后对比与逐行注释）；生成控制已于 2026-10-19 流式化，见首条 |
| [整篇朗读分段重试.md](./整篇朗读分段重试.md) | **整篇朗读分段与容错**：首句领读 + 按空行段落合成（`leadThenParagraphs`）、单段 400ms 重试一次、`CloudTtsSegmentError` 断点本机续播、`daily_reading_<id>` 缓存域（含改动前/后对比与逐行注释） |
| [每日阅读逐句播放.md](./每日阅读逐句播放.md) | **逐句播放（当前生效，取代上一条的朗读策略）**：后端 `pickSentenceZh` 中英句数全等才产出 `extras.sentenceZh`、`withSentenceZh` 两处落库挂句译；前端 `playSentences.ts` 句模型与 TTS cadence 同源切句、`playSentenceCount`/`alignBodyZhHeuristic` 条数校验兜底；详情页 `PlayStatus` 三态 + 播放世代、`startArticlePlay`/`togglePlay`、`data-si` 跟随滚动、`PlaySentenceRun` 当前句译文；`cloudSingleUtterance` 换取句级进度；`pausePlaybackSoft`/`resumePlaybackSoft` 软暂停续播与 MediaSession 锁修复；顶栏「逐句中文」开关与 `DailyPlayIconButton` 四态图标（含改动前/后对比与逐行注释） |
| [每日阅读句译补齐.md](./每日阅读句译补齐.md) | **句译补齐（播放句界对齐 + 存量按需 LLM 补齐，2026-12-12）**：后端新增 `reading-play-sentences.ts`（搬前端 `stripMarkdownForTts`/`buildSentenceOffsetSpans` 同规则），`pickSentenceZh` 改用 `playAlignedSentences` 切句；`withSentenceZh` 两阶段（bodyZh 对齐 → `fillSentenceZh` LLM 等长 JSON，`parseSentenceZhList` 严格校验）；`ensureSentenceZh` 存量篇打开详情补齐写回 + `sentenceZhInflight` 单进程去重；前端 `Detail.tsx` 静默触发、采纳前二次校验长度（含改动前/后对比与逐行注释） |
| [逐词释义对齐补齐.md](./逐词释义对齐补齐.md) | **逐词释义对齐与存量补齐（2026-12-23 当前生效，取代上一条及《每日阅读生成加固》中的旧词级协议）**：词表由服务端 `playAlignedSentences` + `passageWords` 给出，模型只回 `{"g":[{"i":1,"zh":[]}]}` 等长中文数组（`temperature: 0.2`）；`zipWordGloss` 长度验收、`CLOSED_ZH`/`fillClosedGloss` 虚词只填空位、`gapRowWords` 兼容旧 `words` 协议、空批 `continue`；`ensureWordGloss` + `wordGlossInflight` 存量按需补齐写回，前端 `glossIncomplete` + `glossTried` 每篇只试一次；随桌面端 `1.0.240` 发布（含改动前/后对比、逐行注释与 Mermaid 架构/时序图） |
| [每日阅读选区朗读与全文播放统一.md](./每日阅读选区朗读与全文播放统一.md) | **选区朗读与全文播放统一（当前生效）**：详情页全文朗读从 `playPreferred` 暂停/继续迁移到共用选区朗读条（`useAssistantSelectionSpeak` + `speakSource`，只开/停），句高亮由 `onSentenceIndex` 回调驱动；正文挂 `useSelectionContextMenu` 选区右键菜单（朗读/复制），`PositionedQuickMenu` 改 `modal={false}` + Range 写回保住选区高亮；`GlossSentence` 改 `PopoverAnchor` 支持跨词拖选；`ArticleHeader` 去 `paused`、`DailyPlayIconButton` 停止图标改 `SquareStop`（含改动前/后对比与逐行注释） |

## 经典句看中写与标注

| 文档 | 说明 |
|------|------|
| [句内词标注缓存与批量标注.md](./句内词标注缓存与批量标注.md) | **句内词标注全局缓存**：`cache_key=sha256(version+规范化句+分词序列)`、`isUsableSentenceWordAnnotations` 严格验收、单句/批量/自适应多轮续标、手动导入 |
| [整集标注任务持久化与续跑.md](./整集标注任务持久化与续跑.md) | **整集标注任务**：DB 任务表 + SSE 进度 + 暂停/续跑 + `StreamAbortRegistry` 中断 + 续跑以缓存表为准幂等 |
| [标注进度页UI重构.md](./标注进度页UI重构.md) | **增量（本轮）**：标注进度页对齐练习报告卡片网格 + `PracticePageShell`，`TONE` 配色 + `StatCell` 统计格，自绘进度条；部分失败去掉冗余 `errorMessage`；i18n `{{var}}`→`{var}` 插值修正 |
| [经典句看中写词槽练习.md](./经典句看中写词槽练习.md) | **逐词词槽练习**：`SentenceWordSlots` + `ClassicSpellingBoard` + `usePracticeSessionKeyboard` + `usePracticePlayback`，词性/IPA/释义提示，Enter/Backspace 跳转 |
| [今日复习列表与导出.md](./今日复习列表与导出.md) | **今日复习列表页 + DOCX 导出**：`listPracticeReviewDuePage` 分页、`exportPracticeReviewDueDocxBuffer` 导出 |
| [收藏错题DOCX导出.md](./收藏错题DOCX导出.md) | **四类 DOCX 导出**：单词/经典句 × 收藏/错题，`english-favorites-docx.builder.ts` 构建 |
| [经典句导出与标注导入.md](./经典句导出与标注导入.md) | **原句 JSON 导出 + 标注 JSON 手动导入**：`exportClassicQuotesJson`、`parseAnnotationImportJson`、`saveFileWithPicker` JSON MIME |
| [每日运行态与练习UI重构.md](./每日运行态与练习UI重构.md) | **每日记词 `?run=1` 运行态标记 + 会话顶栏统一**：`englishDaily` store、`SessionHeader` 三槽布局（返回/内容/操作） |
| [主题徽章与路由i18n.md](./主题徽章与路由i18n.md) | **强调色徽章统一 + 路由/i18n**：`accentBadgeStyle`、`posToneStyle` 跟随主题、review/annotate 路由与词条 |
| [卡片单条重标.md](./卡片单条重标.md) | **卡片单条重标**：单词卡 / 语句卡右上角标注按钮，强制重跑，脱离 HTTP 断连，刷新靠服务端在途名单恢复图标，完成自动清缓存 |
| [句子成分标识.md](./句子成分标识.md) | **句子成分标识**：句内词标注新增可选 `roleZh`，后端闭集归一，前端词槽按连续同值画成分色块与标签 |
| [标注导入提示词弹窗.md](./标注导入提示词弹窗.md) | **标注导入提示词弹窗**：手动导入的 Model 弹窗，可复制含 `roleZh` 规则的生成提示词 + 拖拽上传 JSON |

## UI / 目录约定

| 文档 | 说明 |
|------|------|
| [侧栏卡片拖拽排序.md](./侧栏卡片拖拽排序.md) | **侧栏卡片拖拽排序（当前生效）**：12 张卡片经标题手柄按账号交换排序；自定义双列碰撞与交换策略、X/Y 边界与滚动锁、乐观保存/失败回滚、登录水合/切号清空、每用户一行 JSON 与服务端归一化；含全部实质改动前后对比与逐行中文注释 |
| [英语收集.md](./英语收集.md) | **自建英文收集（语句与短文合成一篇）**：侧栏「收集 / 已收集」双卡 + `PluginHostPage` 壳页；服务端重切分句、句文本对齐（精确 + 词位重归属 + 句干模糊）、单句折叠；语句写接口拒绝；collect 点接入 TTS 播放；侧栏配色同步刷新；含全部实质改动前后对比与逐行中文注释 |
| [英语收集插件.md](./英语收集插件.md) | **英语收集远程插件（当前实现姊妹稿）**：12 个插件源码文件全量收录；编辑/列表双视图、URL 同步与未保存确认、服务端预览对齐、逐句逐词释义、点词气泡、游标分页、Host TTS 与本机语音兜底、播放四态、Remote/路由/首页/i18n 注册 |
| [英语收集生词.md](./英语收集生词.md) | **收集生词（2026-12-14）**：收集短文里选中/点词收进生词本；`english_collect_words` 表（同用户同词一行，sources JSON 存多篇来源）；toggle 幂等（有则取消无则收集）、游标分页、编辑释义、删除、JSON/Word 导出；`syncScopeMembership` 同步详解列表 collect scope（含全部实现代码逐行注释） |
| [英文收集生词前端.md](./英文收集生词前端.md) | **英文收集生词前端（2026-12-14，当前生效）**：气泡书签 + 选区「收集单词」；`wordKey` 本地预检（1 词或 ≤4 词短语）、`collect-words/api` 的 status/toggle/list、`collectedMap` 按短文缓存、`inflightRef` 并发锁、响应 `sources` 回填实心；`href` 固定宿主路径 + `navigate` 让 Header 感知 `?view=words`（含全部实现代码逐行注释） |
| [收集生词页.md](./收集生词页.md) | **收集生词页（2026-12-14，当前生效）**：`DailyReadingWords` 按 `kind` 复用（collect 不拉 sources、不渲染篇目下拉）、`toolbarHost` + `createPortal` 把搜索/导出/解析挂到收集 Header、`asReadingWord` 字段适配、来源点击跳回英文收集、独立 `CollectWords` 插件与路由/首页/i18n 注册（含全部实现代码逐行注释） |
| [生词可展开搜索.md](./生词可展开搜索.md) | **生词可展开搜索（2026-12-14，当前生效）**：`ExpandSearch` 组件（grid 0fr→1fr 展开、200ms 后聚焦、Esc/关闭清空、受控/非受控、disabled）；英文收集「已收集」列表从常驻搜索框迁到顶栏按钮，i18n 拆 `search/searchClose/searchPlaceholder`（含全部实现代码逐行注释） |
| [侧边栏UI统一.md](./侧边栏UI统一.md) | **首页侧栏 UI 统一**：卡片/按钮 token、`Header`/`Actions`、导入示例折叠、chip 网格；拖拽手柄的后续接入见上条 |
| [英语模块文件夹布局.md](./英语模块文件夹布局.md) | **模块目录**：`components/`、`reference/`、`favorites`/`pack`/`library`/`sections` 分域；顶栏单行截断 |
| [下拉菜单项对齐.md](./下拉菜单项对齐.md) | **下拉菜单项居中与宽度统一**：导出菜单与标注来源菜单的菜单项统一为「撑满 + 居中」，标注来源菜单 `min-w-34` → `min-w-28`（纯样式） |
| [英语Agent悬浮按钮对齐.md](./英语Agent悬浮按钮对齐.md) | **英语 Agent 悬浮按钮对齐（当前生效）**：`ScrollFabProps` 新增 `className` 逃生口、`ScrollFab` 把覆盖类接到 `cn` 末尾、`index.tsx` 把 `px-4.5` 提到 `max-w` 外侧（内层 `px-0`）并用 `right-0` 与输入/消息列右缘齐平（含改动前/后对比与逐行注释） |

## TTS / UI / 其它专题

| 文档 | 说明 |
|------|------|
| [MiniMax云端TTS.md](./MiniMax云端TTS.md) | **MiniMax 流式 TTS** 完整实现（§11 逐函数注释代码 + 排查） |
| [云端TTS设置.md](./云端TTS设置.md) | **设置页云端朗读**：UI、请求合并、ScrollArea |
| [云端TTS MiniMax模型设置影响.md](./云端TTS MiniMax模型设置影响.md) | **增量**：MiniMax model 默认 turbo、白名单 2.8、Combobox、后端 `@IsIn` |
| [MiniMax中文语音.md](./MiniMax中文语音.md) | **增量**：云端 MiniMax 中文系统音色（64 项）与语言增强联动 |
| [云端TTS分段管线.md](./云端TTS分段管线.md) | **增量**：云端长文分段流水线（预取下一段、放弃 MSE） |
| [云端TTS节奏预取.md](./云端TTS节奏预取.md) | **深度**：句读分段 + 播段预取实现（`pendingReady` 时序与完整源码） |
| [语音设置页.md](./语音设置页.md) | **语音设置页**：本机 + 云端分区、菜单与文案 |
| [英语TTS本地语音.md](./英语TTS本地语音.md) | **本机 Web Speech 音色**、按账号分键 |
| [云端TTS偏好数据库.md](./云端TTS偏好数据库.md) | **偏好入库**：`minimax_tts_user_config`、API、跨设备同步 |
| [../auth/登录云端TTS预取401.md](../auth/登录云端TTS预取401.md) | **登录 401 误登出**（预拉取与 token 时序） |
| [TTS端到端指南.md](./TTS端到端指南.md) | **TTS 端到端全景**：非技术可读 + 前后端逐行注释代码 |
| [TTS会员路由.md](./TTS会员路由.md) | **按会员选路**：单词/语句/练习统一云端或本机 |
| [TTS播放源.md](./TTS播放源.md) | **会员本机/MiniMax/讯飞** 三选一与 `playbackSource` 入库 |
| [云端TTS边缘语音.md](./云端TTS边缘语音.md) | **Edge 云端朗读**、分模式 prosody、非会员本机+Edge 选路（前后端实现） |
| [TTS桌面端云端播放影响.md](./TTS桌面端云端播放影响.md) | **Tauri 云端 MP3 播放修复**：Audio prime、`canplay` 后 play、Edge 非流式 endpoint（**endpoint 分流已被 [EdgeTTS统一流式.md](./EdgeTTS统一流式.md) 取代**） |
| [EdgeTTS统一流式.md](./EdgeTTS统一流式.md) | **增量（本轮）**：Edge TTS 统一 `SPEECH_EDGE_TTS_STREAM`，取消 Tauri/Web endpoint 分流 |
| [EdgeTTS依赖迁移.md](./EdgeTTS依赖迁移.md) | **增量（本轮）**：Edge TTS 依赖迁移 `edge-tts-universal`→`@andresaya/edge-tts`（上游 `api.msedgeservices.com`），`synthesize()` 改 `generate()` 并加 20s 超时、空音频防御 |
| [讯飞云TTS.md](../ideas/tts/讯飞云TTS.md) | **讯飞在线云端朗读**：WS 合成、设置页音量/音高、Node 18 `ws` |
| [云端TTS用户凭据.md](./云端TTS用户凭据.md) | **用户凭证与失败降级**：MiniMax/讯飞 Key 入库、Toast、xfyunVoiceId 独立 |
| [英语TTS播放.md](./英语TTS播放.md) | 播放世代、异步丢弃 |
| [英语TTS停止清理.md](./英语TTS停止清理.md) | **增量**：`stopAllPlayback` 彻底释放音频元素与 MediaSession（修复 Touch Bar/控制中心残留进度条）、路由壳子页切换自动停播、经典句朗读统一 `cloudSingleUtterance` |
| [TTS本地取消结算影响.md](./TTS本地取消结算影响.md) | **增量**：本机 `cancel()` 后 50ms settle，修复首句无声（听当前/听书本机路径） |
| [英语TTS缓存一致性.md](./英语TTS缓存一致性.md) | 云端同句 MP3 LRU |
| [TTS缓存复用全局Cache.md](./TTS缓存复用全局Cache.md) | **定稿**：L2 盘存 MP3；路径索引+配额走全局 `CACHE_MANAGER`（去专用 Redis/ZSET）；mtime 游标 GC；**默认 TTL 30 天**；`cacheOp` 1.5s；四厂商 L1→L2→厂商；batch `req.aborted`；前端 TTS `signal` |
| [词库Cache超时旁路.md](./词库Cache超时旁路.md) | **定稿**：词库 `getSafe`/`setSafe` 1.5s race；导出 `CACHE_COMMAND_TIMEOUT_MS`；Bull 显式 `maxRetriesPerRequest: null`；**不改** Keyv/Bull 连接语义 |
| [TTS文件缓存L2持久化.md](./TTS文件缓存L2持久化.md) | **主稿（tts-file-cache.service.ts）**：L2 落盘**目录化**（`uploads/tts/<folder>/` + `_meta.json`）+ 调用方 **opt-in 落盘**（`persistDisk:false` 完全跳过 L1/L2）+ **TTL 180 天**；首版 ZSET/专用 Redis 描述已过时，连接与 GC 见 [TTS缓存复用全局Cache.md](./TTS缓存复用全局Cache.md) |
| [练习TTS批量预取管道.md](./练习TTS批量预取管道.md) | **增量（本轮）**：练习云端 TTS 滑动窗口批量预取——后端 3 厂商 `.../speech/batch` 端点（texts[] 一次 HTTP）、前端 `prefetchCloudTtsBatch` + 练习会话 LRU 扩容至 100、`practiceTtsPrefetchPipe.ts` 出声后 kick 预取后续 5 题、`usePracticePlayback` `onPlaybackStart` 接入 |
| [练习请求作用域与预热.md](./练习请求作用域与预热.md) | **增量（本轮）**：练习请求作用域（`practiceRequestScope`：generation+AbortController，切题 / 换队列 abort 旧世代标注 / TTS / 收藏请求）+ 收藏预热（`warmPracticeFavoriteStatus`：整队一次写入会话缓存，`Toggle` 挂载零请求；内嵌 `favoriteId` 走零 HTTP 路径）+ `fetchWords` 分页算法重构（库内按 `row.id` 作 key 避免同 contentKey 多行合并丢题、随机页优先抽一未用页、末页不足仍返回、`poolSize` 从 API `library.wordCount` / `quoteCount` 回填）+ 续练 `excludeKeys` 汇合 `practicedKeys` + `sessionRounds`、空队收齐 `poolTotal` 消除 49/51 假剩余、resume 从 URL 补 `libraryId` / `streamId` / `poolTotal` |
| [句内词标注断连取消.md](./句内词标注断连取消.md) | **增量（本轮）**：后端 `clientDisconnectSignal(req)` 监听 `close` / `aborted`，客户端断开即 abort；`signal` 透传到 `annotateSentenceWords` / `Batch` / `MultiViaLlmAndCache` / `ViaLlmAndCache`，chunk 间检查 abort `break`、catch 区分 `aborted mid-llm` 与 `failed`；前端 `useSentenceWordAnnotations` 从父级 `signal` 派生本地 `AbortController`、`isPracticeAbortError` 静默、`ensureSentenceWordAnnotation` 用 `Promise.race` + `abortReject` 让 inflight 共享也能 abort、abort 不写缓存 |
| [选中文本朗读菜单.md](./选中文本朗读菜单.md) | **增量（本轮）**：英语 Agent 消息正文「选中文本 → 右键 → 朗读/复制」；抽取通用 `useSelectionContextMenu` hook + `PositionedQuickMenu` 组件（供 `ChatAssistantMessage` / `Markdown` 预览 / EPUB 右键复用）；朗读复用听书同款按段云端 TTS，悬浮条支持拖动/倍速/软暂停（含改动前/后对比与逐行注释） |
| [TTS回调优化.md](./TTS回调优化.md) | **增量**：`onAwaitingPlayback` 语义修正——仅「尚未出声且在等当前段就绪」点亮，本机分段停顿/预取不点亮；`clearAwaitingAndNotifyStart` 重构消除时序错位；修复本机 Web Speech 多段朗读 loading 卡死（含改动前/后对比与逐行注释） |
| [英语Agent流式性能隔离.md](./英语Agent流式性能隔离.md) | **增量**：英语学习 Agent 流式渲染隔离——`useEnglishAgentSignals` 精细化订阅、`EnglishAgentMessageList` 独立 observer、`EnglishAgentScrollShell` 组件拆分 + Store 层 rAF Patch 调度 |
| [英语Agent输入草稿隔离.md](./英语Agent输入草稿隔离.md) | **增量（本轮）**：输入打字不卡——`ChatEntry isolateDraft` / `ChatTextArea ownedDraft` 草稿本地持有（仅空↔非空上浮）、`ChatEntryDraftHandle` 命令式读写、固定高度 `field-sizing-fixed` 替代 ScrollArea、`EnglishAgentComposer` 内收发送与快捷意图、页面壳瘦身（含改动前/后对比与逐行注释） |
| [英语Agent消息列稳定渲染.md](./英语Agent消息列稳定渲染.md) | **增量（本轮）**：消息列只订 `chatId` 序列（正文就地 patch 不再整列重挂）+ `useShareSelection` 返回值 useMemo 稳定引用 + `useAssistantShare` `listMessages`/`pairResolver` useCallback 化，memo 不再被分享态击穿（含改动前/后对比与逐行注释） |
- 列表/UI：[英语学习列表网络重试.md](./英语学习列表网络重试.md)、[英语学习单词UI重构.md](./英语学习单词UI重构.md)
- 完整列表：`ls docs/english/*.md`

LLM 工厂与设置见 [../llm/README.md](../llm/README.md)。

上级：[../README.md](../README.md)
