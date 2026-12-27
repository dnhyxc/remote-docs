# Monaco / Markdown 编辑器

知识库等场景使用的 `MarkdownEditor`（Monaco + 预览 + 底部操作栏 + 可选文档助手）。

**本轮变更索引（2026-12-27 · 去 CDN 离线化）**：[编辑器离线加载.md](./编辑器离线加载.md)（本地 Worker + ESM 实例注入 + 错误边界）、[代码高亮内联.md](./代码高亮内联.md)（highlight.js 主题 CSS 内联注入）。两篇是加载链路与高亮样式的权威实现文档，旧文中的对应描述以它们为准。

| 专题 | 说明 |
| --- | --- |
| [编辑器离线加载.md](./编辑器离线加载.md) | **本地化加载主文档**：`setup.ts` 同源 Worker、`loader.config({ monaco })`、错误边界与重试、Tauri 白名单收窄与发布配套 |
| [代码高亮内联.md](./代码高亮内联.md) | **高亮样式主文档**：`getChatMarkdownHighlightCss` 与五个 `MarkdownParser` 调用点接入 `highlightThemeCss` |
| [Markdown视图面板滚动.md](./Markdown视图面板滚动.md) | 预览/编辑/助手 Panel 布局、全屏预览、切换时滚动对齐 |
| [Markdown预览编辑滚动恢复.md](./Markdown预览编辑滚动恢复.md) | **preview↔edit 双向滚动恢复**（含助手同开 / deferred） |
| [Markdown分屏滚动同步.md](./Markdown分屏滚动同步.md) | 分屏（split）左右跟随滚动折线算法 |
| [Markdown底部栏.md](./Markdown底部栏.md) | 底部操作栏与快捷键 |
| [Markdown分屏差异对比.md](./Markdown分屏差异对比.md) | 分屏 Diff 对照 |
| [Markdown预览目录哈希导航.md](./Markdown预览目录哈希导航.md) | 预览 TOC / hash 跳转 |
| [解析器Markdown预览窗格.md](./解析器Markdown预览窗格.md) | **ParserMarkdownPreviewPane 组件**：Mermaid island 布局、FAB 置底/触底后置顶、`enableCodeFloatingToolbar` 门禁、`pendingSourceMarkdown` 兜底、`embedInParentScroll` 父级滚动接入（知识库预览 + 助手同开滚动卡顿修复） |

更多见仓库 [`docs/README.md`](../README.md) 功能域表。
