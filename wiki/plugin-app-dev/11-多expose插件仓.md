# 多 expose 插件仓

当你要同时交付多个官方插件，并且它们共享组件、请求封装、语言包和样式时，使用一个 Remote、多个 expose。虚拟项目：`atelier-plugins`，端口 `9108`。

宿主眼里仍然是“一条清单一条插件”。差别只是这些插件的 `entry` 都指向同一份 `http://127.0.0.1:9108/mf-manifest.json`。

## 1. 目录建议

```text
atelier-plugins/
  package.json
  vite.config.ts
  index.html
  src/
    main.tsx                 # 只给独立预览
    styles.css
    types/host.ts
    i18n/
    hooks/useHostLocale.ts
    views/
      clip-player/index.tsx  # expose ./ClipPlayer
      phrase-book/index.tsx  # expose ./PhraseBook
      study-pad/index.tsx    # expose ./StudyPad
      gloss-card/index.tsx   # expose ./GlossCard
      book-badge/index.tsx   # expose ./BookBadge
      margin-notes/index.tsx # expose ./MarginNotes
      doc-talk/index.tsx     # expose ./DocTalk
    router/routes.tsx        # 独立预览路由，path 与清单 routePath 对齐
```

每个 expose 一个目录。公共 UI、请求、i18n 放 `src` 公共层。不要让 expose 入口去跑 `main.tsx`。

## 2. Vite exposes

```ts
federation({
  name: 'atelier-plugins',
  filename: 'remoteEntry.js',
  manifest: true,
  exposes: {
    './ClipPlayer': './src/views/clip-player/index.tsx',
    './PhraseBook': './src/views/phrase-book/index.tsx',
    './StudyPad': './src/views/study-pad/index.tsx',
    './GlossCard': './src/views/gloss-card/index.tsx',
    './BookBadge': './src/views/book-badge/index.tsx',
    './MarginNotes': './src/views/margin-notes/index.tsx',
    './DocTalk': './src/views/doc-talk/index.tsx',
  },
  shared: {
    react: { singleton: true, requiredVersion: '^19.1.0' },
    'react-dom': { singleton: true, requiredVersion: '^19.1.0' },
  },
  hostInitInjectLocation: 'entry',
  dts: false,
  dev: { remoteHmr: true },
})
```

每个 expose 文件的第一批业务 import 之前，先：

```ts
import '@/styles.css';
```

宿主按 expose 加载模块，不会替你引入全局 CSS。漏写的那个插件在主站里会没有样式。

## 3. 清单怎么拆

同一份 `entry`，多条插件：

| id | expose | remoteName | 挂载方式 |
| --- | --- | --- | --- |
| `atelierClipPlayer` | `./ClipPlayer` | `atelier-clip-player` | 顶层路由 + 全局侧栏 |
| `atelierPhraseBook` | `./PhraseBook` | `atelier-phrase-book` | 布局 + 产品区 |
| `atelierStudyPad` | `./StudyPad` | `atelier-study-pad` | 布局 + 产品区 + 独立窗 |
| `atelierGlossCard` | `./GlossCard` | `atelier-gloss-card` | 词卡动作槽 |
| `atelierBookBadge` | `./BookBadge` | `atelier-book-badge` | 阅读顶栏 |
| `atelierMarginNotes` | `./MarginNotes` | `atelier-margin-notes` | 阅读右栏 |
| `atelierDocTalk` | `./DocTalk` | `atelier-doc-talk` | 知识文档抽屉 |

`remoteName` 建议一条插件一个，且都指向同一 `entry`。这样既不会触发“同名不同 entry”的冲突，也能让宿主按插件分别登记远程模块。

顶层播放器示例：

```json
{
  "id": "atelierClipPlayer",
  "remoteName": "atelier-clip-player",
  "expose": "./ClipPlayer",
  "title": { "zh-CN": "片段播放器", "en-US": "Clip player" },
  "routePath": "/atelier-clip",
  "entry": "http://127.0.0.1:9108/mf-manifest.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "injectRoute": true,
  "menu": { "order": 20, "icon": "Puzzle" },
  "permissions": ["ui:toast", "nav:subtree"],
  "preload": "route",
  "enabled": true,
  "trust": "first-party"
}
```

播放器若要选本地视频，再加 `ui:toast` 已经足够，因为 `pickLocalFiles` 与 Toast 共用这道权限。选完后用返回的 `src` 作为播放地址。

## 4. 独立预览

插件仓本地开发时，主站并不在场。做一个预览壳：

- `src/main.tsx` 渲染预览路由
- 每条预览路由的 `path` 与清单 `routePath` 对齐
- 页面外包一层 mock `api`
- 抽屉类插件可用预览抽屉模拟宿主槽位，但最终仍以主站业务页为准

预览路由只服务开发。宿主加载 expose 时不会走这套路由。

## 5. 语言包

插件 UI 文案不要写进清单 `title`。清单标题只给宿主侧栏、插件中心、槽位按钮用。

插件内部建议：

1. 自备 `zh-CN` / `en-US` 词典。
2. 初始语言读 `api.locale`。
3. 订阅 `api.event.on('locale')`，切换后重渲染。
4. 独立预览可用本地存储记住上次语言，但嵌入主站后以宿主语言为准。

## 6. 请求

声明 `http:plugin-api` 后，统一走 `api.http`。不要在插件里再做一套登录。接口路径、字段由你的后端约定；本章示例里的 `/api/atelier/...` 只是占位，你要换成自己的真实接口。

宿主 GET 支持 `{ silent: true }`，适合抽屉里的静默刷新。

## 7. 新增一个 expose 的固定步骤

1. 在 `src/views/<name>/index.tsx` 写组件，引入 `@/styles.css`，`export default`。
2. 在 `vite.config.ts` 的 `exposes` 增加 `'./YourExpose': './src/views/<name>/index.tsx'`。
3. 重启或等待开发服务器重新生成 manifest。确认 `mf-manifest.json` 里已经出现新 expose。
4. 在主站清单新增一条，填新的 `id`、`remoteName`、`expose` 和挂载字段。
5. 保存清单，给当前账号上架。
6. 到该插件对应的入口验收：全局侧栏、布局页、产品区卡片或业务页槽位。

漏做第 3 步时，主站会报 expose 加载失败。漏做第 4 步时，本地预览正常，主站完全看不到这个插件。

## 8. 构建注意

- `react` / `react-dom` 不要打进 Remote 自己的包，交给宿主单例。
- 开发服务器固定端口 `9108`，并打开 CORS。
- 生产构建把 `base` 和 manifest `publicPath` 指到最终静态资源域名。
- 改完代码后重新 `pnpm build`。宿主用 manifest 内容指纹做缓存破坏，发布新产物后用户不必等你改清单 `version`；但发版记录里仍建议递增 `version`。
