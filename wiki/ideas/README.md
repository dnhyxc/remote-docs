# 规划态实现思路（ideas）

本目录收录 **尚未写进 `docs/<功能域>/` 正式专题**、或 **面向从零复刻 / onboarding** 的架构与流程设计文档。正文以 Mermaid 图 + 分阶段步骤为主，**默认描述仓库已有实现** 时会在文首标明「核心能力已上线」。

| 文档                                                                         | 范围                                                                                                                                                            |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [服务器服务日志.md](./服务器服务日志.md) | **后台查看 PM2 服务日志**（已落地 2026-12-22，本文保留方案比对）：超管按进程读取 out/error 历史并通过 SSE 实时跟随；本机直读或密码 SSH；支持归档下载、断线重连与滚动锚定。真实源码与逐行注释见 [admin/服务日志.md](../admin/服务日志.md) |
| [更新信息只看最新.md](./更新信息只看最新.md) | **更新信息默认只看最新一天**（规划）：按最大 `dateLabel` 裁剪 `/update-info`；`?scope=all` 展开现有分域全文；旧锚点自动展开。不改 Wiki 同步和桌面安装包更新 |
| [setting/消息推送设置.md](./setting/消息推送设置.md) | **全站消息推送设置**（规划）：仅超管能看到和设置通知邮箱；发送记录放到管理后台；书架申诉和知识库下架 Toast 读同一邮箱；系统日推第 5 次失败后发信说明原因 |
| [knowledge/文档留言插件.md](./knowledge/文档留言插件.md) | **知识库文档留言**（已落地，比对仍留在文内）：扩展点抽屉挂在当前云端文档上；私有期留言默认不随公开释放。实现归档见 [knowledge/文档留言.md](../knowledge/文档留言.md) |
| [knowledge/回收站编辑恢复.md](./knowledge/回收站编辑恢复.md) | **知识库回收站可编辑可恢复**（已落地 2026-12-18，本文保留方案比对）：删除只写 `trashed_at`，留言和点赞留在原行；回收站保存不新建列表项；单条/批量恢复清标记并重新向量化；彻底删除才删留言。当前代码见 [实现归档](../knowledge/知识库回收站编辑恢复.md) |
| [knowledge/回收站保留向量.md](./knowledge/回收站保留向量.md) | **回收站保留向量**（方案已被下一篇取代）：本文选「召回后按 MySQL 过滤」且恢复仍重建；实际落地改为 Qdrant 打标 + 指纹复用，见 [实现归档](../knowledge/知识回收站向量打标.md) |
| [knowledge/回收站向量打标.md](./knowledge/回收站向量打标.md) | **回收站向量打标**（已落地 2026-12-20）：进回收站给向量点写 `trashed=true`，Qdrant 召回时排除；未改标题和正文的恢复只清标记，不重新 embedding；改稿恢复才重建。实现归档见 [../knowledge/知识回收站向量打标.md](../knowledge/知识回收站向量打标.md) |
| [knowledge/后台回收站恢复.md](./knowledge/后台回收站恢复.md) | **后台回收站恢复**（规划）：管理端用已接入的 Qdrant 本地恢复；未改稿且点还在则清标并清 `trashed_at`；改稿或缺点则拒绝并提示到前台恢复；不走内部密钥 |
| [knowledge/知识向量选型优化.md](./knowledge/知识向量选型优化.md) | **知识向量选型优化**（规划）：生效档统一默认 BGE；换档后旧库按原模型可查，候选去重后 rerank；保存配置后 BullMQ 按作者重嵌，concurrency=1 |
| [knowledge/重嵌中再换档.md](./knowledge/重嵌中再换档.md) | **重嵌或文档入库未完成时再换向量模型**（规划）：同一作者仍只跑一轮重嵌；任务钉住启动档和 generation；过期文档入库不删新档点并打 dirty；任务结束后按最后一次生效档补跑 |
| [knowledge/重嵌日志管理.md](./knowledge/重嵌日志管理.md) | **后台按用户查看每一次重嵌**（已落地 2026-12-22，本文保留方案比对）：主项目把运行、过程事件和逐篇清单写入 AI 业务库；管理端直连查询完成/失败/未处理文档；本期只读，不做重新入队。实现归档见 [../knowledge/重嵌日志管理.md](../knowledge/重嵌日志管理.md) |
| [knowledge/代码块检索补全.md](./knowledge/代码块检索补全.md) | **代码块检索补全**（规划）：围栏在上限内整段保留，每片带标题路径；召回后按标题边界把相邻 `chunkIndex` 拼回一节再 rerank。解决「命中 ```bash 标题片、命令在下一片」 |
| [knowledge/层级章节检索.md](./knowledge/层级章节检索.md) | **层级章节检索**（规划）：按标题层级收束父节，纯标题不单独成片；召回后把 `###` 子节拼回 `##` 父节再 rerank。解决「命中章节标题片、命令在下级小节」 |
| [knowledge/后台接入向量库.md](./knowledge/后台接入向量库.md) | **后台接入同一套向量库**（规划）：管理端用与前台相同的 Qdrant 地址和集合名，彻底删除时按 `knowledgeId` 删点，并清留言、点赞和会话 |
| [knowledge/留言后台管理.md](./knowledge/留言后台管理.md) | **后台留言管理**（规划）：超管在管理端上下架与物理删除全部文档留言；下架用新列，不复用前台 `deleted_at`；普通后台用户看不到入口 |
| [knowledge/知识文档上下架.md](./knowledge/知识文档上下架.md) | **知识文档上下架**（已落地）：超管对知识库文档上架/下架；下架必填原因，`hidden_at` 与 `hidden_reason` 不改 `is_public`；前台列表、详情、分享和问答排除已下架行；后台列表仍显示并标「已下架」。实现归档见 [../knowledge/知识文档下架.md](../knowledge/知识文档下架.md) |
| [ebook/书籍违规下架.md](./ebook/书籍违规下架.md) | **书籍违规下架**（规划）：超管上下架不删行、删除才物理删除；下架用新列，不改书主 `is_public`；我的书架和已加入的读书记录盖违规遮罩，公开大厅不再列出 |
| [ebook/前台删除标记.md](./ebook/前台删除标记.md) | **前台删除标记**（M1/M2 已落地，M3 管理端恢复未做）：书主删除只写新列 `removed_at`，不删行、不碰违规下架；书架和公开大厅都不再列出；实现归档见 [前台删除标记](../ebook/前台删除标记.md) |
| [ebook/读书笔记插件.md](./ebook/读书笔记插件.md) | **EPUB 按书读书笔记**（已落地需求/方案）：阅读页通用 `panel` 槽，图标在全书想法左侧，正文进与 MOKE 相同的右栏。笔记用无标题 `RichEditor` 和 `NotePreview`；已保存默认预览，未保存默认编辑。已落地实现见 [../plugins/阅读页分栏槽.md](../plugins/阅读页分栏槽.md) 与 [../ebook/读书笔记接口.md](../ebook/读书笔记接口.md) |
| [MySQL按域拆库.md](./MySQL按域拆库.md) | **单库按域拆开**（规划）：同一 MySQL 实例四个 schema；默认库留账号、支付、配置、分享和知识库，英语、电子书、对话各一个进程级 DataSource；`RENAME` 搬表，按英语→电子书→对话三次上线 |
| [plugins/插件中心应用位置.md](./plugins/插件中心应用位置.md) | **插件中心卡片标明应用位置**（规划底稿，已落地）：从 `host.surface` / `slot`、`layout`、`areaMenu`、`menu` 推导「电子书阅读页 · 右侧分栏」这类标签；不改注册表、不加 `appliesTo` 字段；实现主文档见 [../plugins/插件中心应用位置.md](../plugins/插件中心应用位置.md) |
| [plugins/预览统一入口.md](./plugins/预览统一入口.md) | **micro-apps 预览统一入口**（M1–M3 已落地）：`preview-hub`（8999）静态清单聚合插件仓 / 文档仓 / 演示 Remote；点卡片新标签打开，离线不可点 |
| [plugins/预览目录自动收集.md](./plugins/预览目录自动收集.md) | **预览目录自动收集**（规划）：本地请求 `localhost:9002`、线上请求 `dnhyxc.cn:9002` 的 `/remotes/plugins-registry.json`；分组沿用宿主 `catalogKind`，文档按 `remoteDocs` 识别；预览打开条目 `entry` 源站加 `routePath` |
| [plugins/抽屉插件预览.md](./plugins/抽屉插件预览.md) | **抽屉插件本地预览**（规划）：只改 `9008` 的预览摆放。抽屉路由写 `handle.shell=drawer`，`Layout` 套一层与 `pointDrawerWidth` 同宽的抽屉；`views/**`、mock 和主项目不改 |
| [plugins/阅读页插件接线.md](./plugins/阅读页插件接线.md) | **阅读页插件接线收口**（工作区已落地）：`read.tsx` 不再手写预加载、关槽、藏起和多处 `HostPoint`；federation 新增 `useHostPointPage`，按目录槽位接管页面自挂点生命周期。同类插件只改注册表和插件仓 |
| [plugins/插件数据主题.md](./plugins/插件数据主题.md) | **宿主到插件的数据主题**（已落地，规划底稿）：主题名以注册表 `host.topics` 并集为准，不再写死 `hostTopics.ts`。现行实现与全代码对照见 [../plugins/宿主数据主题通知.md](../plugins/宿主数据主题通知.md) |
| [plugins/插件写入识别.md](./plugins/插件写入识别.md) | **宿主写入路径改由注册表声明**（已落地，规划底稿）：插件用 `host.writes` 登记自己关心的接口，宿主收成并集后再按主题投递。现行实现见 [../plugins/宿主数据主题通知.md](../plugins/宿主数据主题通知.md) |
| [plugins/主子全局通信.md](./plugins/主子全局通信.md) | **主站与子应用双向通道**（已落地，规划底稿）：按注册表声明的命名通道交换载荷，每条通道保留内存快照。决策 6 写明接入点是通道名，新插件不改 `PluginHostPage`。现行实现见 [../plugins/主子全局通道.md](../plugins/主子全局通道.md) |
| [plugins/主站通道入口.md](./plugins/主站通道入口.md) | **主站通道收发入口**（方案比对）：插件中心 `/plugins/channels` 通道台设想；当前工作区仅保留一个跳转该路由的按钮（文案键与页面尚未补齐），见 [../plugins/主子全局通道.md](../plugins/主子全局通道.md) §5 |
| [plugins/主站通道导入.md](./plugins/主站通道导入.md) | **主站导入通道收发**（现行入口的规划底稿）：主站模块从 `@/federation` 导入 `hostChannel` / `listenDeclaredChannels` 听全部已声明通道并按名发送；文中 `installHostChannels()` 为方案设想，当前工作区无该安装文件，总线挂在 `globalThis` 无需启动安装 |
| [plugins/主子通道用法对齐.md](./plugins/主子通道用法对齐.md) | **主子通道用法对齐**（已落地）：保留按名通道、快照和门闩。补订阅立即回放、快照写入方和 iframe 补推真实 `from`。打开插件期间要一直听，监听挂在 Layout |
| [plugins/全局通信收口.md](./plugins/全局通信收口.md) | **全局通信收口**（规划）：保持 `event:channel` 即可用新通道名，`host.channels` 仍可选收紧。宿主通道只许宿主写；敏感快照走受限名；卸载和登出清快照；插件订阅默认回放；主题按 topic+hint 合并。同一条 ChannelBus 上补定向 `to`、`request`/`handle`、宿主级跨窗镜像和不含载荷的轨迹。独立窗私有协议仍走 `api.window.sync` |
| [plugins/微前端通信统一门面.md](./plugins/微前端通信统一门面.md) | **微前端通信统一门面**（规划，只按源码逻辑设计）：三候选比对后选「`FedBus` 门面 + `CapabilitySnapshot` 冻结门闩 + 兼容代理」，复用 `EventBus`/`ChannelBus`/`createPluginSyncBus`，统一跨窗 `msgId` 幂等、逻辑时钟与 `disposePlugin` 生命周期；iframe sandbox 不在范围内 |
| [plugins/插件私有通道前缀.md](./plugins/插件私有通道前缀.md) | **插件私有回写自动加插件 id 前缀**（已落地）：共享通道保持公开名。私有回写传 `{ scope: 'plugin' }`，桥接层改写成 `{pluginId}.{name}`。主站用 `hostChannel.onPlugin` 读取。不传 scope 的旧回写保持原样 |
| [plugins/主子通道用法简化.md](./plugins/主子通道用法简化.md) | **主子通道用法简化**（规划）：默认通信只约定短名并写入 `host.channels`；宿主代写快照或代转发私有回写时调用 `hostChannel.publish` / `forward`，内部仍编译成现有 seed / watch / relay。空名单继续拒绝。不改 ChannelBus 所有权和三个实验室插件源码 |
| [plugins/全站插件接入.md](./plugins/全站插件接入.md) | **全站插件接入收口**（规划）：按挂载面只保留四套公共入口。并补上词库文字触发器、生词按 `routePath` 查找、布局整页卸载时关闭带 `scope` 的词库抽屉 |
| [plugins/插件接入点统一.md](./plugins/插件接入点统一.md) | **插件接入点统一**（规划）：扩展点只由 toolbar / toggle / page / command 四种角色、一份叠放表和一份命令闭集组成；开关只留槽位会话。新插件填同一张清单，不再为每个点手写槽位参数 |
| [plugins/插件预留扩展点.md](./plugins/插件预留扩展点.md) | **插件预留扩展点**（规划）：单词库、语句库、错题集、今日复习、我的收藏、每日阅读各登记一个扩展点，槽位同一套，挂在共用卡片和顶栏上。之后往其中一处加插件只改注册表和子项目 |
| [plugins/插件免改主项目.md](./plugins/插件免改主项目.md) | **产品壳整页插件免改宿主**（已落地，实现见 [布局整页插件](../plugins/布局整页插件.md)）：布局路由、英语学习侧栏和 `api.speech` 已进宿主；语句收集已迁出。本文只留方案比对 |
| [plugins/通用独立窗口.md](./plugins/通用独立窗口.md) | **通用独立窗口**（已按本文落地）：官方插件用 `ui:window` 与注册表 `popout` 打开独立窗、关窗前保存、跨窗同步。学习笔记改走 `api.window`，侧栏笔记卡片保持原样 |
| [english/单词详解插件.md](./english/单词详解插件.md) | **单词详解插件**（规划）：启用后单词卡在收藏星后多一枚图标；布局层唯一抽屉加载插件；详解 JSON 按词全局缓存，未命中用英语学习模型生成词根、记忆、释义和例句 |
| [english/手动导入单词详解.md](./english/手动导入单词详解.md) | **手动导入单词详解**（规划）：词库所有者启用后即可看见。把词库导出 JSON 整份交给外部 agent 生成详解，再从词库卡片编辑按钮右侧导入。全站已有模型详解不跳过也不覆盖；该用户已有手动详解则覆盖。再点详解直接返回导入内容，不打大模型 |
| [english/详解导入面板.md](./english/详解导入面板.md) | **详解导入面板**（规划）：同一抽屉里展示整库提示词和本库已导入的词；复制贴在提示词标题上，底栏只留选择文件和清除 |
| [english/已导入词游标分页.md](./english/已导入词游标分页.md) | **已导入词游标分页**（规划）：导入列表不再整包返回；`GET vocab-detail/import` 按 `updatedAt\|lemma` 每页 50 条，词条 `lemma` 列 JOIN 手动表，不加第二套 Redis |
| [english/导入列表留在原位.md](./english/导入列表留在原位.md) | **导入列表留在原位**（规划）：点已导入词打开详解再回来时，列表仍停在点下去的那一行。收起导入抽屉时不卸载面板；真正关掉才从第一页重拉 |
| [english/重新生成单词详解.md](./english/重新生成单词详解.md) | **重新生成单词详解**（规划）：右下角再打一次模型，并可在三份之间切换。新结果只写入每人每词一行的新表，再次生成只替换这一行。打开顺序是重新生成、手动导入、全站缓存，三份都没有才生成进缓存 |
| [english/详解词列表.md](./english/详解词列表.md) | **详解词列表**（规划）：词汇库单词列表顶栏「收藏」右侧插件；按游标每页 50 条列出已生成详解的词；点一项复用详解抽屉，命中缓存不再打模型 |
| [english/解析列表绑定词库.md](./english/解析列表绑定词库.md) | **解析列表绑定词库**（规划）：列表必带当前单词库；库内词面与全站缓存、当前用户的重新生成、手动导入求交集，一词一行。有序集合翻页只取 50 条，新增解析只改这一个词。翻页存储改由 [详解列表投影表](./english/详解列表投影表.md) 取代 |
| [english/详解列表投影表.md](./english/详解列表投影表.md) | **详解列表投影表**（规划，工作区已按本文落地）：胜出行写入 `english_vocab_detail_list`，按更新时间和词形键集每页 50 条。没有个人覆盖的词库读者读 `user_id = 0`；有覆盖才保存完整个人副本。取代解析列表里的 Redis 有序集合 |
| [english/真文点词.md](./english/真文点词.md) | **真文点词**（规划）：贴入自己的英文，点词看释义并收入今日复习；复用分词和句词标注，挖词不进错题本、不改已有间隔。视频字幕和四选一不作为这个插件 |
| [english/语句短文收集.md](./english/语句短文收集.md) | **语句短文收集**（原规划，入口拆分不再采用）：侧栏挂远程插件的方式仍以本文为准。语句 / 短文两个入口改由 [收集合成一篇](./english/收集合成一篇.md) 取代 |
| [english/收集合成一篇.md](./english/收集合成一篇.md) | **收集合成一篇**（已落地）：不再区分语句和短文。短语、一句、多句、多段都进短文编辑器和 `english_collect_passage`；一句时整段中文即句义，两句起才出逐句框。实现见 [英语收集](../english/英语收集.md) 与插件姊妹稿 [英语收集插件](../english/英语收集插件.md) |
| [english/句子成分标识.md](./english/句子成分标识.md) | **句子成分标识**（规划）：语句拼写结果和词性提示上，有成分才给连续词加色块和「状语 / 主语和谓语 / 其他成分」等名称；字段挂在现有句标注上，不升缓存版本、不回填旧句 |
| [english/卡片单条标注.md](./english/卡片单条标注.md) | **卡片单条标注**（规划）：单词卡和语句卡右上角单条重标；成功后才覆盖；停止断开上游模型；切页和刷新继续在服务端跑 |
| [english/每日阅读生词.md](./english/每日阅读生词.md) | **每日阅读生词**（规划）：详情页右键、点词气泡和文末词汇卡收集单词；「继续生成」右侧进入独立生词页。滚动每次 100 条，可按篇目标题选定一篇，并搜索单词或中文释义。新表按用户一词一行 |
| [english/英文收集接入生词.md](./english/英文收集接入生词.md) | **英文收集接入生词**（已落地 2026-12-14）：平行每日阅读生词——独立表与 `/collect-words`；插件内气泡/选区收集；生词页 `kind=collect` 隐藏篇目下拉，与阅读生词类别隔离；不写入今日复习。落地差异见文末 §11（`?view=words` 嵌入 + 独立 `CollectWords` 插件、`toolbarHost` portal、插件侧导出） |
| [english/生词接入单词解析.md](./english/生词接入单词解析.md) | **生词接入单词解析**（已落地，本文保留方案比对）：实现见 [生词接入解析](../english/生词接入解析.md)、[生词按条件导出](../english/生词按条件导出.md)、[生词解析叠层](../english/生词解析叠层.md)。导出改为当前篇目和已提交搜索，不再每次整表 |
| [english/语境选择速练.md](./english/语境选择速练.md) | **语境四选一**（不采纳）：只点选已到期的词，不增加新输入。快速学习见 [真文点词](./english/真文点词.md) |
| [english/短文批改插件.md](./english/短文批改插件.md) | **短文批改**（不采纳）：一篇作文的输出纠错。快速学习见 [真文点词](./english/真文点词.md) |
| [auth/登录互斥踢下线.md](./auth/登录互斥踢下线.md) | **登录互斥踢下线**（规划）：JWT `sid`+`cli`，Redis 按 `web`/`mini` 分槽；Web/桌面同槽互踢，小程序与 Web/桌面互不踢；401 + `notifyUnauthorized`；无多设备白名单 / 推送踢人 |
| [auth/用户账号启停删除.md](./auth/用户账号启停删除.md) | **前台用户启停与删除**（规划）：用户管理列表对产品账号启用、禁用、软删除和恢复；`user` 加 `isActive` 与 `deletedAt`；签发和 JWT 都读这两列；不物理删除、不改用户名 |
| [english/英语Agent记忆.md](./english/英语Agent记忆.md) | **英语 Agent 记忆**（规划）：置顶学习者快照（阅读档是否保存、到期数、最近错题、用户可改偏好）+ 按 token 裁剪的会话工作记忆；折叠改到回合结束后并用消息 id 做水印；不引入向量事实库 |
| [english/原话作提示词.md](./english/原话作提示词.md) | **Agent 自选原话作提示词**（已落地）：识别题材 → 本次 `prompt`；仅无题材时「主题：/主题为」改芯片；确认后 `openManual(prompt)`。设置页见 [自选生成提示词](../english/自选生成提示词.md) |
| [english/自选生成完成通知.md](./english/自选生成完成通知.md) | **Agent 自选生成完成通知**（规划）：确认后 Agent 挂接现有每日阅读 SSE，任务状态卡 running→done + Toast/打开阅读；M2 后端 complete 补持久回执。对齐 Slack 状态消息与 Linear Toast 深链 |
| [english/生成结果收集入口.md](./english/生成结果收集入口.md) | **生成结果收集入口**（规划）：Footer 角 FAB + Popover 收集本会话已完成的词书/语句/自选阅读；底部状态条 10s 自动关、打开即关；会话内存账本，不恢复完成气泡 |
| [english/阅读模型过载降级.md](./english/阅读模型过载降级.md) | **阅读模型过载降级**（M1 已落地）：每日阅读默认 `glm-4.7-flash` 遇智谱 1305「访问量过大」时，分码退避 + 模型冷却，降级到同 Key `glm-4-flash`；互补已落地的 [阅读限流重试](./english/阅读限流重试.md)；M2 SSE 提示 / M3 硅基三级未做 |
| [english/主模型后再分类.md](./english/主模型后再分类.md) | **主模型后再分类**（规划）：`allVocabCategoryText` 收成工具 `el_vocab_classify`，主模型调用后才分类；分类 `maxTokens` 改为该模型最大输出 65536，不再用 1500 |
| [english/点名库先定位.md](./english/点名库先定位.md) | **点名库先定位**（规划）：点名一本词汇库时先抽槽再按目录消歧，只滤那一本；没有库名才扫全部库，对不上则交给 `el_libraries`，不按库数创建分类模型。进模型前就分类的做法由 [主模型后再分类](./english/主模型后再分类.md) 取代 |
| [english/分类截断续批.md](./english/分类截断续批.md) | **分类截断续批**（规划）：80 行硬切改为输入字数预算；模型写得完就自报游标，输出被 1500 token 掐断时下一批从最后一个完整词面开始，同一起点不能前进两次 |
| [english/所有词库一次分类.md](./english/所有词库一次分类.md) | **所有词库一次分类**（规划）：从全部词汇库列出某一类的日常说法，词表未中则用一次 `decide()`，线索必须是原话子串；认定后进模型前逐库分类，正文固定一句 |
| [english/同库分类只扫一次.md](./english/同库分类只扫一次.md) | **同库分类只扫一次**（规划）：同一轮并行的关于类取词在出卡前会各扫整库；进行中的分类记在本轮 `elSurface`，同库只分类一次，不同库仍各扫一次 |
| [english/关于类一次出卡.md](./english/关于类一次出卡.md) | **关于类一次出卡**（规划）：语句库「关于某一类」被字面 search 拆成多次工具调用后触发 `GRAPH_RECURSION_LIMIT`；第一次带库 id 的取词改为整库分类并只挂一张卡，下一轮工具在执行前结束图 |
| [english/语句库分类列出.md](./english/语句库分类列出.md) | **语句库分类列出**（规划）：单独增加 `el_classic_classify`，只读语句库目录并复用现有整库分类；不并进 `el_vocab_classify` |
| [english/库内筛选不中断.md](./english/库内筛选不中断.md) | **库内筛选不中断**（规划）：glm-4.7-flash 只调一次 `el_libraries` 就停；流结束后若未出卡且库名唯一命中，服务端取词并复用整类分类器挂卡 |
| [english/资源卡上下间距.md](./english/资源卡上下间距.md) | **资源卡上下间距**（工作区已落地）：清单卡仅在上方有正文或另一张卡时加 `mt-4`，下方有内容时才加 `mb-4`；空行与未渲染锚点不算内容 |
| [english/英语学习侧栏卡片拖拽排序.md](./english/英语学习侧栏卡片拖拽排序.md) | **英语学习侧栏卡片拖拽排序**（已落地）：首页左侧 12 张卡片通过手柄交换位置并按账号保存；实际采用自定义双列碰撞/交换策略、滚动约束、乐观保存与失败回滚；完整实现见 [english/侧栏卡片拖拽排序.md](../english/侧栏卡片拖拽排序.md) |
| [english/侧栏拖拽约束修正.md](./english/侧栏拖拽约束修正.md) | **侧栏拖拽约束修正**（工作区已落地）：多列不再整段左移，最左最右按列交换，贴底锁住滚动条；保存请求进行时禁用手柄并提示「正在保存排序」。对照见 [侧栏卡片拖拽排序](../english/侧栏卡片拖拽排序.md) |
| [english/系统日推稳定生成.md](./english/系统日推稳定生成.md) | **系统日推稳定生成**（规划）：前台无重试；今天/明天自动重试。后台列出全部历史缺口，详情展示每次失败原因、入队时间、耗时和 token；补生成走无延迟入队，工人空闲即生成 |
| [english/今日短文停轮询.md](./english/今日短文停轮询.md) | **今日短文停轮询**（规划）：今天没写成且模型已停时，列表不再把状态默认成正在准备；页面只在任务真的在跑时每 5 秒拉一次，退避则到点再问一次 |
| [english/自动生成提示词.md](./english/自动生成提示词.md) | **自动生成提示词**（不采纳）：原规划定时档 `auto_prompt` 未落地；自选一次性提示词见 [自选生成提示词](../english/自选生成提示词.md) |
| [english/英语Agent关联侧栏.md](./english/英语Agent关联侧栏.md) | **英语 Agent 关联侧栏**（规划）：右侧 Agent 用 7 个 `el_*` 领域工具读写词汇库/语料库/日推/收藏/复习/记词；M1 只读→M2 写入→M3 触发自选生成→M4 上下文；系统日推补生成与 SRS 代评分默认不开 |
| [english/收藏提案直确认.md](./english/收藏提案直确认.md) | **收藏提案直确认**（规划）：一批词一次 `propose_add.items`；点确认走 HTTP `commit`，只追加助手回执，不再插入「请对提案调用 commit」用户句；同轮第二次提案刹车，避免 `GRAPH_RECURSION_LIMIT` |
| [english/整类词一次收藏.md](./english/整类词一次收藏.md) | **整类词一次收藏**（规划）：超过 40 的一类词不靠再问一句补齐；只传本轮清单 `artifactId`，服务端分批对照用户原话挑词，一次确认写入全部命中。点名截断见 [大批收藏稳落库](./english/大批收藏稳落库.md) |
| [english/清单按库取全.md](./english/清单按库取全.md) | **清单按库取全**（规划）：Agent 全量清单不再停在 2000（目录 500、日推 200）并说「未穷尽」；`fetchAllPages` 翻到数据库没有下一行，全量只进 artifact，模型仍看瘦索引 |
| [english/大批收藏稳落库.md](./english/大批收藏稳落库.md) | **大批收藏稳落库**（规划）：不恢复 400/2000 条数顶。整类用本轮词库 artifact 判定并忽略模型附带的 `items`；失败批重试一次；确认后按错题批量的形状一次写入收藏 |
| [english/语句收藏确认.md](./english/语句收藏确认.md) | **语句收藏确认**（规划）：原话里的「进行收藏」由服务端认定；凡是 Agent 会改业务表的操作都先挂现有确认条。收藏直写、单词/语句生成、自选阅读生成在点确认前不落库 |
| [english/语句整类一次收藏.md](./english/语句整类一次收藏.md) | **语句整类一次收藏**（规划）：「将这些进行收藏」时，本轮和上一轮的语句卡合并成一张确认；点确认后不再开一轮去补日常交流库 |
| [english/词句一起收藏.md](./english/词句一起收藏.md) | **词句一起收藏**（规划，工作区已落地，触发仍失败）：工具里当场组两边。语句先占位时轮末合并不会跑。触发改由 [词句分表收藏](./english/词句分表收藏.md) 取代 |
| [english/词句分表收藏.md](./english/词句分表收藏.md) | **词句分表收藏**（规划，工作区已落地）：同时点名单词和语句时，工具中途不挂确认；轮末用原卡片合成一条，点一次后单词、语句各写各的表 |
| [english/取消沿用上次收藏.md](./english/取消沿用上次收藏.md) | **取消沿用上次收藏**（规划，工作区已落地）：没点名英文的取消只撤上一次收藏那一轮的行；「有关…语句…收藏」不再连带更早的单词卡，第二次取消也不再扫进整本语句收藏 |
| [english/按类取消选卡.md](./english/按类取消选卡.md) | **按类取消选卡**（规划）：「取消关于问候的语句」意图已进闸却报没有可取消、同时口述已挂 6 条；有标签走筛选卡池∩收藏表，失败整段替换，deferred 禁止承诺已挂条 |
| [english/轮末保留教学正文.md](./english/轮末保留教学正文.md) | **轮末保留教学正文**（规划）：流式阶段的 IPA/讲解在回复结束后被 `favoriteReplyText`/`categoryReply` 整段 `contentReplace` 盖掉；改为 `stripDumpedList` + 注入同源摘要行，确认条数字不变 |
| [english/收藏确认跟卡片.md](./english/收藏确认跟卡片.md) | **收藏确认跟卡片**（规划，工作区已落地）：确认条和正文共用 `favoriteSet`。窗口跨过「还是取消吧」，集合只取最满的筛选卡；「都收藏」不再退成「确认收藏 1 条语句」，模型列举用 `contentReplace` 换成同一组数字 |
| [english/收藏意图总控.md](./english/收藏意图总控.md) | **收藏意图总控**（规划，工作区已落地）：「我需要收藏之前的单词和语句」旧 `SAVE_RE` 认不出导致整条服务端挂条跳过、确认条只剩 2 句；统一 `resolveFavoriteIntent`，命中后 propose 只延期，轮末按卡片挂一条 |
| [english/收藏只收库卡.md](./english/收藏只收库卡.md) | **收藏只收库卡**（规划，M1 已落地）：先看复习 71 再收藏「家庭」时确认条变成 71+2；添加选卡只收 `source=library`，本轮∪历史再 richest；名单永不信模型散文 |
| [english/取消正文跟确认条.md](./english/取消正文跟确认条.md) | **取消正文跟确认条**（规划，M1 已落地）：确认条 14+3 正确但气泡写整夹 68+38；取消也写 `favoriteReplyText`，与挂条 id 计数同源后 contentReplace |
| [english/再收藏不断窗.md](./english/再收藏不断窗.md) | **再收藏不断窗**（规划，M1 已落地）：分类 14+3 → 都收藏 →「那帮我取消」→ 再都收藏变成词条 107+51；省略取消进闸不断窗，有筛选则丢整库卡 |
| [english/查询收藏不挂确认.md](./english/查询收藏不挂确认.md) | **查询收藏不挂确认**（规划，M1 已落地）：「当前收藏了哪些」误判 add，弹出确认收藏 14+2 并 replace 正文；查询优先、收紧无动词 add |
| [english/收藏先出筛选卡.md](./english/收藏先出筛选卡.md) | **收藏先出筛选卡**（规划，M1–M3 已落地）：长对话「需要收藏…关于家庭…」变成「上面没有单词卡」+ grade3 空 list；复合句先分类出卡再挂条 |
| [english/生成不跑库筛选.md](./english/生成不跑库筛选.md) | **生成不跑库筛选**（规划，M1 已落地）：「生成关于努力的语句」确认条对，正文被三年级空卡盖住；生成问法禁止继承旧库做关于类续查 |
| [english/语境意图总路由.md](./english/语境意图总路由.md) | **语境意图总路由**（规划）：盘点散落闸；单一 `resolveEnglishIntent` 按固定优先级合成分域谓词 + ctx；收尾/挂条只认枚举；禁止每轮 LLM 意图主闸；decide 仅补歧义槽 |
| [english/复合意图槽位化.md](./english/复合意图槽位化.md) | **复合意图槽位化**（规划）：在单 kind 之上引入 IntentFrame + 有序 plan；副作用（挂库卡/presented）由步骤声明；短语表分域；放弃多标签 LLM 主闸；M1 适配→M2 计划器→M3 跨轮槽位 |
| [english/英语推理闭环.md](./english/英语推理闭环.md) | **英语推理闭环**（规划）：英语学习一轮改为目标 → Thought → Action → 观察 → 修正 → 终稿；`decide()` 规划，现有 `el_*` 执行，主模型只写终稿；IntentFrame 降为锁定与退路 |
| [english/续问沿用原库.md](./english/续问沿用原库.md) | **续问沿用原库**（规划）：「我还需要关于问候的」沿用上一句点名的那一本库；单词与语句同一套。没写「所有库」时不再扫全部库 |
| [english/分类命中前后一致.md](./english/分类命中前后一致.md) | **分类命中前后一致**（规划）：同一库同一类别只判一次并记在卡片上；「家庭和问候」拆开再合并。确认条和卡片用同一份句子，主模型另写的清单不进入收藏 |
| [english/语句分类稳定出卡.md](./english/语句分类稳定出卡.md) | **语句分类稳定出卡**（规划）：同一句关于类不再时而 3 条、时而 4 条；筛选卡禁止按 libraryId 重拉整库。命中按库版本记住，正文固定为「库名：共 n 条。」 |
| [english/阅读生成不误分类.md](./english/阅读生成不误分类.md) | **阅读生成不误分类**（规划，工作区已落地）：「生成关于…的阅读资料」不再沿用上一本语句库挂空筛选卡，也不再把已写好的自选说明换成「没有可展示的行。」；语句分类、收藏合并、自选确认条保持原样 |
| [english/英语工具防空转.md](./english/英语工具防空转.md) | **英语工具防空转**（核心已落地）：同一会话不设工具次数配额。空转只认三道：相同参数连调、同一句第 25 次来回、联网第 4 次。下一句从 0 再计 |
| [english/Agent自选认配置.md](./english/Agent自选认配置.md) | **Agent 自选认配置**（规划）：只走自选生成 `generate_manual`，不触发系统日推。没点名档位就用已保存的自选生成配置；原话点到的字段只覆盖对应项；模型自填的 themes/profile 不采用 |
| [english/自选阅读语义识别.md](./english/自选阅读语义识别.md) | **自选阅读语义识别**（主链路已落地）：DST 草稿 + `ReadingSlotDelta`（`decide` 与规则锚定）+ 回执单一事实源；修「只要单词」、多轮补丁丢题材、确认文案与 body 脱节。对照 `apps/backend/src/services/agent/spec.md` |
| [english/自选侧重增量.md](./english/自选侧重增量.md) | **自选侧重增量**（规划）：确认前「在附词汇基础上加上语法」仍停在 `vocab`、成文无语法；相对草稿做分维 `resolveFocus` 合并，终态留给「只要」；回执锁死假承诺。姊妹篇 [自选阅读语义识别](./english/自选阅读语义识别.md) |
| [english/理解题原话漏识别.md](./english/理解题原话漏识别.md) | **理解题原话漏识别**（规划）：「要出题 / 加上理解题 / 以及题目」仍回执不出题（原话）；扩 `anchorReadingDelta` 肯定词表 + `acceptDelta` 题量接地，堵住 decide 抄草稿 0 |
| [english/自选沿用上一篇.md](./english/自选沿用上一篇.md) | **自选沿用上一篇**（规划）：「同样再来一篇，主题改成…」沿用本会话上一篇已生效档，只覆盖本句点名的字段；冷启动和「按设置」仍用已保存配置。不把档位交回模型 |
| [english/Agent词句生成.md](./english/Agent词句生成.md) | **Agent 词句生成**（规划）：走已落地的 `wrap` / `listIntent` / `fetchAllPages` / 整表卡。生成主题从原话提炼，词数和条数没写则 100，且必须显式传入，避免落到 12000 / 6000 |
| [通用决策封装.md](./通用决策封装.md) | **通用 Flash 决策**（规划）：`decide()` 固定 `glm-4.7-flash`、关思考、无会话。调用方只传任务、原文和验收；会员档不把这次决策换成硅基。词句抽槽是第一个调用方 |
| [english/决策改用千问.md](./english/决策改用千问.md) | **决策改用千问**（规划）：`decide` 档整档改打硅基 `Qwen/Qwen3.6-35B-A3B` 并关思考；分类与抽槽共用 `decideLlmOptions`。不跟对话模型，不改分批和验收 |
| [english/Agent词句认意图.md](./english/Agent词句认意图.md) | **Agent 词句认意图**（规划）：正则仍是快路径；只有主题或条数对不上原话时，才经通用 `decide()` 用 `glm-4.7-flash` 抽槽位，并通过子串校验后才生成 |
| [english/Agent笔记检索.md](./english/Agent笔记检索.md) | **Agent 笔记检索**（规划）：标题用 `fetchAllPages` 拉全后按意图出卡或瘦索引；只有点名的一篇才读正文，正文在卡片里，模型只看瘦字段 |
| [english/Agent大结果旁路展示.md](./english/Agent大结果旁路展示.md) | **Agent 大结果旁路展示**（规划）：全量 list 已拉齐仍被 `maxTokens≈4096` 截断；最优解为 artifact spill + SSE 清单 UI，模型只写导语；对照 Trigger/Codex/LangChain；含边界与 M0–M3 |
| [english/问答清单按需出卡.md](./english/问答清单按需出卡.md) | **问答清单按需出卡**（规划）：筛选题不再挂整库卡片；旁路仍给模型瘦字段，用户卡片只来自 `el_present` 或「要整份清单」的收尾兜底 |
| [english/清单索引可筛选.md](./english/清单索引可筛选.md) | **清单索引可筛选**（规划）：日推/词库/语句库/收藏/错题/复习/记词的大 list 不再只给 5 条 preview；模型看完整瘦索引后再 `el_present` |
| [english/意图决定出卡.md](./english/意图决定出卡.md) | **意图决定出卡**（规划）：讲解不出卡；成组顿号词表改为组标题下的 `el_present` 卡片；仅「列出/导出」且模型忘了调用时兜底 |
| [english/整库全量出卡.md](./english/整库全量出卡.md) | **整库全量出卡**（规划）：「给出所有…单词」隔开也认成整库；卡片按 libraryId 分页滚完总数，模型只看条数，不再把全表截在 2000 |
| [english/整库稳定出卡.md](./english/整库稳定出卡.md) | **整库稳定出卡**（规划）：整库卡由服务端按库名挂上，同一句每次同一张卡；对不上库名时禁止声称卡片已生成 |
| [分享链接过期时间.md](./分享链接过期时间.md) | **分享弹窗自定义过期时间**（规划，上限已定为 30 天）：六个链接分享入口共用一个控件；不改则仍是 7 天；Redis TTL 与 `expiresAt` 同时长；创建弹窗和分享页顶栏都显示失效时刻；书摘图片不在范围 |
| [分享链接持久化.md](./分享链接持久化.md) | **分享持久化 + Admin 台账**（规划）：AI 库 `shares`=权威元数据+创建时正文快照+`view_count`；Redis 旁路；公开活读可回退快照；**dnhyxc-ai-admin** 直读同库做列表/Modal（仿学习笔记），M3 点进资源详情；放弃 Redis SCAN / Admin 复刻分表 resolve |
| [EPUB标注分层.md](./epub/EPUB标注分层.md)                                 | EPUB **用户划线 / 想法虚线 / 播放背景** 三层架构、sync 编排、分阶段验收                                                                                         |
| [EPUB标注epubjs基础.md](./epub/EPUB标注epubjs基础.md)           | 同上三层的 **epub.js 原语详解**：选区、文本提取、CFI、annotations、marks-pane                                                                                   |
| [讯飞云TTS.md](./tts/讯飞云TTS.md)                                   | **讯飞在线云端 TTS**（已上线）：三选一选路、Nest `ws` 代理、前后端架构/时序/分阶段                                                                              |
| [TTS合成结果缓存.md](./tts/TTS合成结果缓存.md) | **TTS 音频 Redis bytes 缓存**（前一版）：固定 TTL；云 Redis 大 value 延迟差 → **推荐改看** [TTS本地文件缓存.md](./tts/TTS本地文件缓存.md) |
| [TTS本地文件缓存.md](./tts/TTS本地文件缓存.md) | **TTS 落盘 uploads/tts + Cache 路径索引**（M0–M2 已落地）：**默认 TTL 30 天**；mtime 到期才删盘；预算/磁盘不够则跳过落盘并记 `logs`；禁止磁盘满删最早 |
| [EdgeTTS端点迁移.md](./tts/EdgeTTS端点迁移.md) | **Edge TTS 换包修挂死**（核心已落地）：旧 `edge-tts-universal`→bing 401；换 `@andresaya/edge-tts` + `generate()`；Controller/FE/L1·L2 缓存不动；M2 超时·429、M3 GPL/子进程备选 |
| [Edge机房握手.md](./tts/Edge机房握手.md) | **Edge 机房握手**（工作区已落地，待部署）：`api.msedgeservices.com` 回 HTTP 200；改走 bing + Sec-MS-GEC v2，失败再退回旧主机；不换 Azure，前端与缓存不动 |
| [TTS仅英语学习落盘.md](./tts/TTS仅英语学习落盘.md) | **TTS L2 仅英语学习**（核心已落地）：请求 `persistDisk` 默认 false；听书/朗读不写 Redis·uploads/tts；默认 TTL **30 天→6 个月（180d）**；英语 practice/词库等 opt-in |
| [TTS按资源库分目录.md](./tts/TTS按资源库分目录.md) | **TTS 按库隔离落盘**（§13 M4 已落地）：`vocab_<libraryId>/` + `_meta.json`；`cacheFolder`=稳定 scope，`cacheTitle` 旁路；旧标题目录 TTL GC |
| [EPUB滚动多iframe听书.md](./epub/EPUB滚动多iframe听书.md)   | **EPUB 连续滚动多 iframe 听书续播**（已上线）：问题根因、逐点改动清单、架构/时序/复现步骤、类似问题通用套路                                                     |
| [电子书阅读进度保存.md](./ebook/电子书阅读进度保存.md)           | **阅读进度保存**（已上线）：EPUB CFI / PDF 页码、三层防抖、keepalive flush、端到端架构与时序                                                                   |
| [知识预览助手性能.md](./knowledge/知识预览助手性能.md) | **知识库预览+助手同开卡顿**（已上线）：规划态思路；**归档见** [knowledge/知识预览助手性能.md](../knowledge/知识预览助手性能.md) |
| [知识库滚动卡顿修复.md](./knowledge/知识库滚动卡顿修复.md) | **知识库预览/助手滚动卡顿详细解决步骤**（已上线）：S0–S7 逐步问题→代码→意图→为何有效；**归档见** [knowledge/知识预览滚动卡顿.md](../knowledge/知识预览滚动卡顿.md)、[knowledge/知识预览代码工具条滚动.md](../knowledge/知识预览代码工具条滚动.md) |
| [知识库Skill编辑与Agent接入.md](./knowledge/知识库Skill编辑与Agent接入.md) | **Skill 页 + 知识库 AI→Agent SSE + `/` 选 Skill**（规划）；**硬约束不破坏知识库既有能力**；强制加载与 `apply_skill` 预置 |
| [Skill生成工件锚定.md](./knowledge/Skill生成工件锚定.md) | **Skill 生成按编辑器锚定**（核心已落地）：会话按 `mode:skillId`/`__draft__` 隔离、条件 `intentPrefix` 控 token、保存回填；**朗读/切会话修复归档** [Skill侧栏朗读与会话切换.md](../knowledge/Skill侧栏朗读与会话切换.md) |
| [Agent业务消息分表.md](./agent/Agent业务消息分表.md) | **Agent 通用调用 + 业务分表**：M0–M4 已落地 → [归档](../agent/Agent业务消息分表落地.md) |
| [EPUB公开想法下划线修复.md](./epub/EPUB公开想法下划线修复.md) | **公开书多人想法虚线叠层 bug**（已落地）：断续/双线根因、CFI 投影扣减、rank 叠层、排查手册 |
| [EPUB滚动卡顿性能.md](./epub/EPUB滚动卡顿性能.md) | **EPUB 连续滚动卡顿**（已上线）：双轨 patch 调度、rect 快路径、relocated 80ms 合并、叠层投影缓存、复杂度对比与调试手册 |
| [电子书公开想法实时同步.md](./ebook/电子书公开想法实时同步.md) | **公开书想法实时同步**（核心已上线）：/sync 增量、双轨触发、点击列表聚类 → **归档** [EPUB公开想法实时同步影响.md](../ebook/EPUB公开想法实时同步影响.md) |
| [电子书想法同步性能优化.md](./ebook/电子书想法同步性能优化.md) | **Sync 性能优化**（已上线）：P0 私有 gate、M8 SQL 增量、M6 deletedIds 软删、改前改后对照 |
| [电子书多用户想法视口性能.md](./ebook/电子书多用户想法视口性能.md) | **多人想法划线 + 视口性能**（已上线）→ **归档** [EPUB想法视口性能.md](../ebook/EPUB想法视口性能.md) |
| [EPUB目录章节顶部对齐.md](./epub/EPUB目录章节顶部对齐.md) | **EPUB 点击目录章首对齐**（规划）：连续滚动升级为 ResizeObserver 稳定性循环、分页新增章首 CFI 重排 + `break-before:column` 注入 |
| [微信小程序EPUB阅读器.md](./miniprogram/微信小程序EPUB阅读器.md) | **微信小程序 EPUB 电子书阅读器**（规划）：书架/EPUB 阅读/听书/想法/划线五大模块、web-view+epub.js 渲染方案、M1–M6 分阶段落地、与 Web 端数据互通 |
| [小程序EPUB解析逻辑.md](./miniprogram/小程序EPUB解析逻辑.md) | **小程序 EPUB 解析逻辑**（部分已落地）：后端 `parseEpubBuffer` 懒解析、COS 键兼容、章节 API、`mp-html` 消费与 409 轮询；M1–M2 已上线 → **归档** [小程序EPUB服务端解析.md](../ebook/小程序EPUB服务端解析.md) |
| [EPUB听书段落朗读.md](./epub/EPUB听书段落朗读.md) | **Web/桌面听书·听当前按段 TTS + 逐句高亮**（核心已落地）：规划脉络 → **归档** [ebook/EPUB听书段落朗读.md](../ebook/EPUB听书段落朗读.md) |
| [EPUB听书核心逻辑.md](./epub/EPUB听书核心逻辑.md) | **EPUB 听书核心实现逻辑梳理**（已上线）：架构/流程/时序/状态机 + **§14 相关实现完整源码**（PlayUnits/Paragraphs/Chapter/Hook/底栏/Overlay 等全文 + `speech.ts` 听书节选） |
| [EPUB听书播放优化.md](./epub/EPUB听书播放优化.md) | **听书播放优化**（主项已落地）：loading / 分句选中色 / 进度取整见 ebook 专题；总索引 [ebook/EPUB听书播放修复2026-07.md](../ebook/EPUB听书播放修复2026-07.md) |
| [富文本Kit抽包.md](./notes/富文本Kit抽包.md) | **富文本编辑+预览 npm 抽包**（规划）：新建 `@dnhyxc-ai/richtext-kit`（对齐 markdown-kit 子路径/Changesets）；迁 RichEditor/NotePreview/长文窗口；默认薄 UI + slots 解耦 shadcn/i18n；学习笔记改 import，Store/API 不进包 |
| [学习笔记富文本编辑.md](./notes/学习笔记富文本编辑.md) | **学习笔记富文本编辑器**（核心已上线）：Tiptap 3.x 封装、自定义 Title 节点、工具栏+气泡菜单、左右分栏布局、M1–M5 分阶段落地 → **归档** [english/学习笔记富文本编辑.md](../english/学习笔记富文本编辑.md) |
| [学习笔记编辑器预览卡顿.md](./notes/学习笔记编辑器预览卡顿.md) | **学习笔记编辑/预览卡顿**（已上线）：根因拆解、S1–S8（卸 TipTap、列表隔离、长文窗口化编辑/预览、延迟挂载等）、否决虚拟列表/iframe、带注释代码与原理 |
| [学习笔记独立弹窗.md](./notes/学习笔记独立弹窗.md) | **学习笔记独立弹窗与多窗口同步**（核心已上线）：Tauri 托管关窗（Rust `prevent_close` → `eval`/`emit` → 前端 await 保存 → `destroy`）、BroadcastChannel 跨窗同步总线（七类消息 + `windowId` 回声抑制 + `revision` LWW）、三层保存兜底（store autoSave → DOM await → keepalive）、HTTP 包装自动广播、DOM ponyfill 同步、外观跟随双通道、插件 monkey-patch；含架构/主流程/时序三图 + 全部源码逐行注释 + 分阶段 M1–M3 + 验收清单 → **归档** [english/学习笔记独立弹窗.md](../english/学习笔记独立弹窗.md) |
| [第三方联邦插件接入.md](./plugins/第三方联邦插件接入.md) | **第三方 MF 插件接入配置**（核心加载已上线）：对方 CORS 契约、`tauri://localhost`、registry 上架、capabilities 不加第三方域、双端验收与 `/mf-proxy` 兜底 |
| [模块联邦CSS隔离.md](./plugins/模块联邦CSS隔离.md) | **MF 主/子样式互不影响**（已落地）：构建期 scoped CSS vs 半套 Shadow 否决、`untrusted` iframe、验收清单 |
| [学习笔记列表导出.md](./notes/学习笔记列表导出.md) | **学习笔记列表导出 Word**（规划）：后端拉全量笔记合成单个 .docx、复用单篇 HTML→DOCX 管线、200 篇上限 + 图片预算共享、M1–M2 分阶段 |
| [学习笔记导出与编辑打磨.md](./notes/学习笔记导出与编辑打磨.md) | **DOCX 插图导出可靠化 + 长文编辑打磨**（核心已落地）：sharp@0.33.5 懒加载、foreign/webp→JPEG、长文自然高度/末窗落点、GapCursor/空段删除；含 C1–C13 改动点对照 |
| [学习笔记DOCX导出手册.md](./notes/学习笔记DOCX导出手册.md) | **学习笔记富文本导出 Word（DOCX）端到端实现手册**（已上线）：从零复刻教学手册；M1–M14 全链路（DB→builder→Service→Controller→拦截器短路→Host downloadBlob→HostBridge→iframe RPC→插件 API→MobX action→按钮 UI→TipTap 富文本→长文性能优化），含完整源码 + 逐行注释 + 验收清单 + 常见坑排查 |
| [学习笔记全面实现.md](./notes/学习笔记全面实现.md) | **学习笔记端到端全面实现手册**（已上线，从零复刻）：以 MobX 单例 Store 为中枢，串联 CRUD、分栏列表、编辑/预览切换、长文窗口化、图片上传会话防孤儿、跨窗草稿同步（BroadcastChannel + localStorage 共享原始基线仲裁脏标记）、DOCX 服务端导出；含分层架构图 + CRUD 主流程图 + 保存跨窗同步时序图 + 编辑/预览状态机四图 + 13 个核心模块完整源码逐行注释 + M1–M7 分阶段落地 + 验收清单；DOCX 链路逐行讲解见 [学习笔记DOCX导出手册.md](./notes/学习笔记DOCX导出手册.md) |
| [电子书插件动态集成.md](./ebook/电子书插件动态集成.md) | **主项目 Ebook 插件动态接入**（核心已上线）：从零复刻端到端实现手册；Host Surface 发现机制、模块级单例 handlers 冻结代理、MF runtime + 共享 React 单例、PluginManager 生命周期、createHostBridge 按权限装配、Iframe RPC + 同步 getter 预取改写、`@scope` 样式隔离、i18n 双轨同步；M1–M8 分阶段 + 23 章节 + 完整源码逐行注释 + 验收清单 + 排查手册 |
| [Tauri剪贴板富文本粘贴.md](./tauri/Tauri剪贴板富文本粘贴.md) | **Tauri 桌面端剪贴板（文本/图文混合/图片/文件列表）**（已上线）：全局 keydown 接管 C/V/X/A、Rust arboard 读 HTML/位图/文件列表、四种 flavor 并行读 + 四级降级插入、TipTap parseSlice、React 受控输入同步、Web 端 ImageUpload handlePaste；含架构/流程/时序三图 + 完整源码逐行注释 + 验收清单 |
| [Tauri窗口缩放揭示.md](../tauri/Tauri窗口缩放揭示.md) | **macOS 窗口缩放零露白**（已落地）：swizzle `NSWindow.zoom:`、目标尺寸预布局 + 顶对齐 cover + 窗口揭开、dispatch2 帧循环、注入 JS 钉 `#root`/body 尺寸、首帧立刻 tick、移除 `background-attachment:fixed`；含架构/主流程/时序三图 + 完整源码逐行注释 + 几何数学 + 验收/排查清单 |
| [Tauri系统菜单快捷键.md](../tauri/Tauri系统菜单快捷键.md) | **系统菜单 + 全局/页面快捷键体系**（已上线）：store 为唯一真相源串起菜单加速键/全局热键/页面快捷键三类；IconMenuItem 运行时 `set_accelerator` 可改键、失焦反注册（显隐应用例外）、改键前 `clear_all_shortcuts` + `SHORTCUT_HANDLING_ENABLED` 双保险防误触、前端 `chordStringsSemanticallyEqual` 写法归一化冲突检测、页面键 `registerGlobally=false` 仅 store+DOM、macOS 编辑菜单系统项三延迟点中文化；含架构/改键流程/触发时序/失焦时序四图 + 完整源码逐行注释 + 键 ID 编排表 + 验收/排查清单 |
| [Vue插件HMR桥接.md](./plugins/Vue插件HMR桥接.md) | **Vue 插件桥接与 HMR 保障**（规划→已落地）：React Host 加载 Vue Remote 插件，Host 零 Vue 依赖，Remote 自管 `createApp` 生命周期；解决 MF 下 `optimizeDeps` 预打包冲突、双实例、React 重渲染劫持三大 HMR 根因；含架构图 + 主流程图 + HMR 时序图 + 分阶段落地与验收清单 |
| [模块联邦样式隔离实现.md](./plugins/模块联邦样式隔离实现.md) | **微前端样式隔离实现思路**（核心已落地）：Host 侧「选择器前缀 + CSSOM insertRule patch + Portal body 收编」三层架构，覆盖静态 CSS / CSS-in-JS / body 弹层 / HMR / 同 Remote 多插件共享 realm / 嵌套插件引用计数 / Host 关键样式保护 / untrusted iframe 兜底；含架构图 + 主流程图 + 时序图 + 完整 TS 代码逐行中文注释 + 分阶段落地 + 验收清单 + 读者 5 步复用方案 |
| [联邦工具提取.md](./plugins/联邦工具提取.md) | **微前端通用包 `@dnhyxc-ai/federation-kit` 抽离**（落地中）：内核 + HostCapabilities DI、style-isolation / react 子路径、本仓薄适配层、M0–M5 与兼容 barrel；任意项目可接入 |
| [非会员Token用量限制.md](./非会员Token用量限制.md) | **非会员 token 按模型记账（Chat + 向量）**（规划）：已确认免费白名单 `glm-4.7-flash` / `BAAI/bge-large-zh-v1.5` / `BAAI/bge-reranker-v2-m3`；计费模型共用 billable 额度；超额 Confirm |
| [经典句整集标注预热.md](./english/经典句整集标注预热.md) | **经典句库/Pack 一键标注预热**（SSE 已落地）：前端只传源 id；后端分批 LLM + **SSE 进度**（start/progress/complete）；≤6000 一次取句、>6000 批读；不含收藏/错题入口 |
| [整集标注省Token.md](./english/整集标注省Token.md) | **整集标注省 Token**（规划）：不改 SSE/验收/落库/练习契约；窗口清 priorThread + 入参/出参去冗余；M1–M3 主路径、M4 封闭词可选 |
| [标注任务持久化续跑.md](./english/标注任务持久化续跑.md) | **标注任务持久化与暂停继续**（核心已落地）：任务表+再开 SSE/句缓存 hit；暂停 force 快照、Token seed 累计；failed>0→部分失败可 resume；不含离线 Job |
| [语句库导出JSON.md](./english/语句库导出JSON.md) | **语句库 / 拉取历史导出 JSON**（规划）：行内按钮、复用 items 分页拉全、`saveFileWithPicker` 存原句四字段；不含单词库与词性标注 |
| [词库设为公共.md](./english/词库设为公共.md) | **单词库 / 语句库设为公共**（规划）：读侧/`is_public` 已有；放宽为所有者自助 + 列表公共按钮；对齐知识库 Owned‖SuperAdmin |
| [词库导出Word.md](./english/词库导出Word.md) | **单词库 / 语句库导出 Word**（规划/已部分落地）：复用收藏 DOCX builder；整库分页装载；JSON 入口保留 |
| [收藏错题全量导出Word.md](./english/收藏错题全量导出Word.md) | **收藏 / 错题 / 今日复习全量 Word**（规划）：去掉 3000 静默截断；分页装载全量；安全硬顶 + 大集合可选异步 Job |
| [英语学习DOCX导出.md](./english/英语学习DOCX导出.md) | **收藏 / 错题 / 今日复习导出 Word**（核心已落地）：共用 builder、`POST …/export-docx`；现网全量仍≤3000，全量改造见上篇 |
| [语句库标注手动导入.md](./english/语句库标注手动导入.md) | **标注按钮 hover 二选菜单**（核心已落地）：在线走 SSE；手动导入对齐 `batch2`（可**部分句**、忽略 `id`）→ `cache_key` upsert；不要求覆盖库/Pack 全集 |
| [练习题量上限对齐.md](./english/练习题量上限对齐.md) | **单场练习硬顶统一 100**（核心已落地）：`ENGLISH_PRACTICE_SESSION_MAX` ↔ `PRACTICE_MAX_WORDS`；覆盖复习/记词队列、结算 attempts、错题 batch、开局标注 batch |
| [短语词槽标注.md](./english/短语词槽标注.md) | **多词短语词槽挂载**（核心已落地）：`phr.n.` → 名词短语；音标段数等于词数才拆到各槽；词性与释义整组居中，不改分词、不调标注模型 |
| [练习报告存档.md](./english/练习报告存档.md) | **练习报告入库与回看页**（核心已落地）：Setup 手动/自动、`POST …/reports`、列表/详情；同 id 覆盖续写见续篇 |
| [练习多轮结算与报告续练.md](./english/练习多轮结算与报告续练.md) | **继续练习多轮明细 + 报告 rounds + 详情续练**（核心已落地）：`sessionRounds`、`sourceMeta`、同 reportId upsert、`resumeFromReport`；今日记词已对齐 |
| [今日记词与今日复习.md](./english/今日记词与今日复习.md) | **今日记词 → 今日复习入队**（核心已落地）：整场词入复习调度、不自动写错题；内容 `mistake ∪ daily_record`（优先错题）；`markReviewDueNow` 与加错题重置分离 |
| [听写TTS分批预取.md](./english/听写TTS分批预取.md) | **听写/拼写云端 TTS 预取**（核心已落地）：首题 stream + 出声后 `speech/batch`；每批 5 条**未启动**题；会话 LRU=100；修「已预取占窗口→一句一批」 |
| [练习听写请求防阻塞.md](./english/练习听写请求防阻塞.md) | **听写防阻塞定稿**：Abort + 应用层超时 + TTS 复用 CACHE_MANAGER/配额/mtime GC + 标注两步预热；含 §14 TTS·Redis·配额、§15 标注详解；**不改**验证码/Bull 连接 |
| [练习草稿按库分槽.md](./english/练习草稿按库分槽.md) | **练习续档按库/来源分槽**（已落地）：`active`=`kind:source:id`；多库草稿并存互不覆盖；今日记词保持 `el-daily-draft` 独立 |
| [练习与记词独立路由续档.md](./english/练习与记词独立路由续档.md) | **练习 + 今日记词**独立路由续档（**M1–M6 已落地**）：分槽续档；practice Setup + **daily Intro** 续练联动（模式写回/回显；题量·词数 Confirm 清档） |
| [拼写IME回车防跳题.md](./english/拼写IME回车防跳题.md) | **拼写中文输入法回车防跳题**（核心已落地）：compositionend 一拍 `imeConfirmGuard` + 全局 capture 过滤；上屏停全对结果态，再按 Enter 才下一题 |
| [每日阅读.md](./english/每日阅读.md) | **语句库下方每日阅读**（规划）：侧栏独立卡片；前一天 21:00 用 BullMQ 生成、当天再展示；独立列表页与详情页；`playPreferred` 朗读英文 |
| [每日阅读设置.md](./english/每日阅读设置.md) | **每日阅读设置页**：入口「生成资源」、页标题「资源生成配置」；联网按钮为「开启智能搜索 / 关闭智能搜索」；加载中 `contentLayout=fill` 让 Loading 居中覆盖内容区 |
| [每日阅读手动生成.md](./english/每日阅读手动生成.md) | **设置页底栏手动生成**（规划）：同步另插一篇 `slot` 行，发布日为今天所以立刻进列表；不覆盖定时篇，未保存不能生成 |
| [每日阅读流式生成.md](./english/每日阅读流式生成.md) | **手动生成改 SSE**（规划）：`streaming: true` + 模块级 Store；离开页面不断流；刷新靠 `sessionStorage` 保持按钮生成中，再续上同一条流，不再定时查 pending |
| [每日阅读流式防卡.md](./english/每日阅读流式防卡.md) | **手动生成白屏**（规划）：对齐英语 Agent——一帧就地写正文、只有预览订阅全文；生成中继续 `StreamingMarkdownBody`，未闭合围栏只换代码节点，闭合后冻住；不改 SSE |
| [刷新续接生成流.md](./english/刷新续接生成流.md) | **刷新后续接同一条模型流**（规划）：生产者与 SSE 拆开，按序号重放再实时听；手动任务只能改自己的 pending 行，不能清空已在列表里的 ready 篇 |
| [每日阅读来源切换.md](./english/每日阅读来源切换.md) | **列表按系统日推 / 手动生成分栏**（已落地）：收藏页同款下拉 + `?origin=`；详情面包屑带回手动栏；下拉无聚焦框 |
| [详情侧栏阅读列表.md](./english/详情侧栏阅读列表.md) | **详情页左侧阅读列表**（已按思路落地）：默认关闭；继续生成旁图标打开；`ResizablePanel` 分栏；`OriginMenu` 切系统日推 / 手动 |
| [每日阅读播放句高亮.md](./english/每日阅读播放句高亮.md) | **播放当前句高亮 + 句下中文**（规划）：`onCadenceChunk` + `buildSentenceOffsetSpans` SSOT；React CSS 高亮（对齐书库浅绿）；`sentenceZh` 优先、旧篇启发式兜底；不搬 EPUB SVG |
| [每日阅读按用户生成.md](./english/每日阅读按用户生成.md) | **已放弃**：定时生成不传 userId，继续用环境变量默认模型；不按用户拆篇，也不把某个人的 Key 用来写全站短文 |
| [每日阅读超管配置.md](./english/每日阅读超管配置.md) | **自动档仅超管可写**：壳标题「资源生成配置」；超管两块分别为「手动生成配置」「自动生成配置」；21:00 读自动档 |
| [日推入队时刻.md](./english/日推入队时刻.md) | **系统日推按超管整点入队**（已落地）：默认 23:00 上海；列表不再入队明天；只补已过点且未发布的一天 |
| [阅读档位随机.md](./english/阅读档位随机.md) | **难度 / 篇幅 / 侧重 / 理解题可随机**（已落地）：设置记住随机；每次生成再抽具体档；侧重含附词汇加语法 |
| [弱模型补单词释义.md](./english/弱模型补单词释义.md) | **flash 漏词再补一次**（规划）：仅 `glm-4-flash` / `glm-4.7-flash` 且释义不全时，同一模型只补 `wordGloss`；不重写正文，付费模型仍一次调用。截断场景改看下篇 |
| [阅读截断补释义.md](./english/阅读截断补释义.md) | **输出顶满 8192 时拆开短文与释义**（规划）：第一次不要 `wordGloss`；释义截断则抢救已闭合句，缺句每批 4 句；释义不齐也发布。历史行标题只读第一段短文 JSON |
| [阅读附件分请求.md](./english/阅读附件分请求.md) | **词汇 / 语法 / 理解题移出短文 JSON**（规划）：短文合格后另一次要附件；截断则抢救已闭合项，整类为空只补一次；附件失败仍发布。所有模型，不提高 8192 |
| [阅读语法说明.md](./english/阅读语法说明.md) | **语法须讲本文结构**（规划）：`point` + 正文摘录 + 含「表示/用于」的用法；翻译句丢掉后再要一次；旧字符串只读展示 |
| [阅读分路并行.md](./english/阅读分路并行.md) | **附件与序号释义并行**（已落地）：§3.3 对照调用次数。§3.4 段落后面缺词只补缺词，每批最多 4 句 |
| [阅读限流重试.md](./english/阅读限流重试.md) | **避免账户 429**（已落地）：同一篇生成的模型请求串行；只在 429 时退避重试这一次，然后继续后面的缺词批 |
| [阅读逐词释义补全.md](./english/阅读逐词释义补全.md) | **今日阅读逐词中文要稳定齐全**（规划）：服务端按播放句切词，模型只回等长中文数组；虚词本地补空位；实词仍缺最多再打一轮。短文发布规则不变，旧篇打开详情时补一次 |
| [阅读生成历史.md](./english/阅读生成历史.md) | **设置页生成历史**（规划）：终态快照进本机、按用户分桶；历史图标在生成按钮右侧；点记录打开资源生成信息弹窗；进行中行右侧 loading。行标题只解析第一段已闭合的短文 JSON |
| [手动阅读按用户隔离.md](./english/手动阅读按用户隔离.md) | **手动篇只给本人**（规划）：`user_id` 可空；列表和详情为定时篇或当前用户的手动篇；无主旧手动篇不展示 |
| [插件清单自动重签.md](./plugins/插件清单自动重签.md) | **子项目发布后主项目自动重签**（已被取代，不建议实施）：后端装 `@nestjs/schedule`，定时收敛器复用 `buildSignedRegistry()` 重算并原子写回。基于旧 `integrity-v1` payload，准入契约方案落地后不再需要，保留为决策记录 |
| [插件准入契约签名.md](./plugins/插件准入契约签名.md) | **签准入契约，不签产物内容**（**已落地 2026-12-28；同日二次收窄删除 v1 兼容层，三次收窄把方案标识定为 `admission-v1` 当作首次实现**）：`admission.ts` 对 `id/entry/trust/permissions/host.channels` 等授权字段稳定序列化后签 ECDSA；当前**只有 `admission-v1` 一种方案**，验签强制开启、`signatureScheme` 必需、`--check` 对非 `admission-v1` 直接报错，`integrity` 只是历史信息性字段。发布零重签、`INTEGRITY` 窗口从结构上消失；含 M1–M4 与三次收窄落地记录 |
| [plugins/微前端宿主接入简化.md](./plugins/微前端宿主接入简化.md) | **微前端宿主接入简化**（已被 [声明式接入重构](./plugins/微前端声明式接入重构.md) 取代，保留四候选比对）：先期设想「扩展 `createFederation({ host })`」，最终以 `createFederationApp` 落地；`@/federation` 已收缩为配置 + 产品扩展点 + 皮肤 + 112 符号兼容门面，实现归档见 [宿主声明式收口](../plugins/宿主声明式收口.md) |
| [plugins/微前端跨项目接入.md](./plugins/微前端跨项目接入.md) | **微前端跨项目接入**（核心已落地）：对标 qiankun / micro-app / wujie 的 3 步接入；最终命名为 `defineHostApp` / `createFederationApp` + `<FederationApp>` + `<ExtensionSlot>` + `federation-cli init/sign/types/emulator`，最小宿主见 `apps/federation-demo`；实现归档见 [联邦CLI与最小宿主](../plugins/联邦CLI与最小宿主.md)、[声明式React绑定与预设](../plugins/声明式React绑定与预设.md) |
| [plugins/微前端声明式接入重构.md](./plugins/微前端声明式接入重构.md) | **微前端声明式接入重构**（已落地 2026-12-29，主设计稿；2026-12-30 协议收口）：三候选比对后选「分层包 + `<FederationApp>` / `<ExtensionSlot>` + 统一类型化扩展点 + CLI」；实例级状态替代 globalThis，保留 `admission-v1` 验签与 25 个存量插件兼容。插件入口统一走原来的 `activate(api)` / `deactivate()`，挂载位置继续写 registry `host.surface` / `host.slot`（§4.5 决策 3、§17；2026-12-30 已落地）。§16 收录落地差异与五篇实现归档姊妹稿：[声明式内核与自定义体系](../plugins/声明式内核与自定义体系.md)、[实例隔离与通信内核](../plugins/实例隔离与通信内核.md)、[声明式React绑定与预设](../plugins/声明式React绑定与预设.md)、[宿主声明式收口](../plugins/宿主声明式收口.md)、[联邦CLI与最小宿主](../plugins/联邦CLI与最小宿主.md) |
| [plugins/微前端缺口收口.md](./plugins/微前端缺口收口.md) | **微前端缺口收口**（规划）：换壳后的剩余缺口分阶段收。先让页面命令解绑同时失效 `modules.point.command` 与 `api.callCommand`，并约定 `PointSlot` 省略 context 不改、`null` 才清空；再把信号收进实例注册表，把通道和列表挂到 `app` 句柄。插件五件套、产品抽屉 chrome、`admission-v2` 签名字段不动 |
| [plugins/示例插件与通信演示.md](./plugins/示例插件与通信演示.md) | **CLI 示例插件与通信演示**（规划，已落地并扩展；2026-12-30 入口口径改为 `activate`）：三候选比对后选「多模板渲染 + `admission-v1` 现签清单 + 宿主装配补齐 + 统一 `[mf-demo]` 观测台」；`create` 现默认一次产出宿主 + React/Vue 单页与多路由 4 个可信 Remote + 不可信 iframe（5 条现签描述符），8 类主子通信双向数据全部 `console.log`，`--no-demo` 回退纯宿主；示例 Remote 只导出 `activate` / `deactivate`。扩展记录见该文 §14。现行 8 类通信口径见 [全局通信统一门面与主子接入](../plugin-app-dev/16-全局通信统一门面与主子接入.md) §0.4 |
| [plugins/示例工程样式与导航.md](./plugins/示例工程样式与导航.md) | **CLI 示例工程导航与 Tailwind 统一样式**（规划）：修复 `templates/host-app/src/views/Home.tsx` 底部残留 `<a href>` 整页跳转为 React Router `<Link>` 卡片导航；宿主 `@theme` 定义唯一语义 token，5 个子项目各自接 `@tailwindcss/vite` + `@source` 只继承不覆写 `:root`/`.dark`（遵守样式隔离 token 剥离边界），独立预览另引 `preview-theme.css`，并加 CLI 回归护栏 |
| [plugins/子项目外观跟随主站.md](./plugins/子项目外观跟随主站.md) | **CLI 示例子项目外观跟随主站**（已落地）：宿主新增 `hostAppearance` 控制器（6 主题 × 8 强调色，含字体色与持久化）与独立 `/setting/theme` 设置页 `ThemePanel` + Header 右侧主题色快捷下拉（`useSyncExternalStore` 共享选中态），写 `:root` 的 `--demo-*` 并扩展 `themePropPattern`；4 个可信 Remote 以 `@theme inline` 继承，不可信 iframe 经 kit `getAppearance`/`onAppearanceChange` 收 `appearance` 快照落盘；含三方案比对、四图、M1–M4、AC1–AC7 与 §14 落地记录 |
| [plugins/插件通道桥清单驱动改造.md](./plugins/插件通道桥清单驱动改造.md) | **插件通道桥清单驱动改造**（已落地，2026-12-31）：三候选比对后选「已签名 `host.channelRelays` + 宿主 `channelSeeds` + kit 生命周期内置」；`deriveChannelBridgePlan` 从清单推导整表，`installChannelBridgePlan` 原子替换并单次 `apply()`，消除 `pending` 重入膨胀与宿主硬编码插件 ID；同步四方 `admissionPayload`、3 个实验室插件重签、CLI 模板与 `cli.test.ts`，存量 22 插件签名不变 |
| [plugins/扩展点机制下沉.md](./plugins/扩展点机制下沉.md) | **扩展点机制下沉**（规划）：把 frontend 与 CLI 重复的会话门面、命令活查找和 `modules.point` 注入收到 kit，继续复用 `ExtensionRegistry`；本仓只留目录、业务命令和 Drawer 皮肤；页面 API、插件五件套、点 id 与槽名不变 |
| [plugins/插件清单机制下沉.md](./plugins/插件清单机制下沉.md) | **插件清单机制下沉**（规划）：把 frontend 与 CLI 重复的清单拉取、缓存、撞车和保存骨架收到 kit 工厂；本仓只注入地址、请求、落盘签名、账号偏好和文案；`@/federation` 导出、缓存键、保存即签和上架偏好不变 |

**生成 Skill**：主仓 `dnhyxc-ai/.cursor/skills/feature-implementation-idea/SKILL.md`（默认落盘根目录：**本目录**）

**与正式文档边界**：

- 实现归档、改动前后对比 → **本目录上一级功能域**（如 `wiki/knowledge/`、`wiki/ebook/`；Skill：`implementation-doc-from-diff`）
- 开发者符号手册 → 主仓 `docs/ebook/developer/`（若仍用该 Skill）
- 改动影响面 → `wiki/impact/` 或 `wiki/Influence-point/`
- **规划态实现思路** → **本目录**（`remote-docs/wiki/ideas/`），不再写入主仓 `docs/ideas/`
