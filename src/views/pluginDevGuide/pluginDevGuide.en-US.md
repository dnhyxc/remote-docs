Audience: frontend developers building React / Vue Module Federation remotes (plugins) and untrusted iframe remotes for this host.

Goal: scaffold the project, export exposes correctly, register in the Host registry, match standalone styling when embedded (Tooltip / Dialog / Teleport); multi-page remotes must expose a router shell with activate; pick a form in chapter 15 before editing the host. Plugins that stay off the sidebar and embed in an existing English-learning page are chapter 14. A full page inside the English-learning shell is registry-only. A first-party window (open, save on close, sync across windows) is chapter 16. Third-party untrusted remotes use iframe + postMessage and must apply Host appearance snapshots (theme / accent).

References (micro-apps outside this monorepo):
- React multi-page: remote-react-shadcn (port 9010, in-memory NavigationProvider)
- Vue multi-page: remote-vue-shadcn (port 9009, vue-router WebHistory preview / MemoryHistory embed)
- iframe untrusted: micro-apps/remote-untrusted (port 9012; see chapter 10)
- Contracts: packages/federation-kit/docs/plugin-guide
- Host adapter: apps/frontend/src/federation (re-exports @dnhyxc-ai/federation-kit; appearance via capabilities/iframeAppearance.ts)

Updated: 2026-12-09

## Contents

- [1. Architecture & loading](#1-architecture-loading)
  - [1.1 Roles](#11-roles)
  - [1.2 Trust levels](#12-trust-levels)
  - [1.3 MF load flow](#13-mf-load-flow)
  - [1.4 Suggested layout](#14-suggested-layout)
- [2. Environment & scaffolding](#2-environment-scaffolding)
  - [2.1 Tooling](#21-tooling)
  - [2.2 .env](#22-env)
  - [2.3 React dependencies](#23-react-dependencies)
  - [2.4 Vue dependencies](#24-vue-dependencies)
- [3. React: Vite + Module Federation](#3-react-vite-module-federation)
  - [3.1 Full vite.config.ts (React)](#31-full-viteconfigts-react)
  - [3.2 React Vite checklist](#32-react-vite-checklist)
- [4. Vue: Vite + Module Federation](#4-vue-vite-module-federation)
  - [4.1 Full vite.config.ts (Vue)](#41-full-viteconfigts-vue)
  - [4.2 Hard rules for Vue remotes](#42-hard-rules-for-vue-remotes)
- [5. Implementing a React plugin](#5-implementing-a-react-plugin)
  - [5.1 HostBridgeProps](#51-hostbridgeprops)
  - [5.2 Expose entry (must import styles)](#52-expose-entry-must-import-styles)
  - [5.3 Single-page App + static lifecycle](#53-single-page-app-static-lifecycle)
  - [5.4 Standalone main.tsx](#54-standalone-maintsx)
  - [5.5 Multi-page rules (remote-react-shadcn)](#55-multi-page-rules-remote-react-shadcn)
  - [5.6 In-memory NavigationContext](#56-in-memory-navigationcontext)
  - [5.7 Multi-page shell App.tsx](#57-multi-page-shell-apptsx)
  - [5.8 AppRouter](#58-approuter)
  - [5.9 Leaf navigation](#59-leaf-navigation)
  - [5.10 Calling Host APIs safely](#510-calling-host-apis-safely)
  - [5.10.1 Draw an icon configured in the plugin center](#5101-draw-an-icon-configured-in-the-plugin-center)
  - [5.11 Lifecycle patterns](#511-lifecycle-patterns)
- [6. Implementing a Vue plugin](#6-implementing-a-vue-plugin)
  - [6.1 How Host mounts Vue](#61-how-host-mounts-vue)
  - [6.2 Types](#62-types)
  - [6.3 Multi-page rules (remote-vue-shadcn)](#63-multi-page-rules-remote-vue-shadcn)
  - [6.4 vue-router Web / Memory](#64-vue-router-web-memory)
  - [6.5 useHostBridge](#65-usehostbridge)
  - [6.6 Root App.vue](#66-root-appvue)
  - [6.7 Expose mount + lifecycle](#67-expose-mount-lifecycle)
  - [6.8 Leaf router.push](#68-leaf-routerpush)
  - [6.9 Standalone main.ts](#69-standalone-maints)
  - [6.10 Common Vue mistakes](#610-common-vue-mistakes)
- [7. Styles, isolation & overlays](#7-styles-isolation-overlays)
  - [7.1 Host isolation (zero remote invasion)](#71-host-isolation-zero-remote-invasion)
  - [7.2 CRITICAL: import styles in every expose](#72-critical-import-styles-in-every-expose)
  - [7.3 styles.css sample](#73-stylescss-sample)
  - [7.4 Overlay acceptance](#74-overlay-acceptance)
- [8. Plugin i18n & Host locale](#8-plugin-i18n-host-locale)
  - [8.1 Rules](#81-rules)
  - [8.2 useHostLocale (React)](#82-usehostlocale-react)
- [9. Permissions & registry fields](#9-permissions-registry-fields)
  - [9.1 Permissions](#91-permissions)
  - [9.2 React registry sample](#92-react-registry-sample)
  - [9.3 Vue registry (framework required)](#93-vue-registry-framework-required)
  - [9.4 Field cheat-sheet](#94-field-cheat-sheet)
  - [9.5 untrusted iframe sample](#95-untrusted-iframe-sample)
- [10. iframe isolation (untrusted)](#10-iframe-isolation-untrusted)
  - [10.1 When iframe is mandatory](#101-when-iframe-is-mandatory)
  - [10.2 Architecture](#102-architecture)
  - [10.3 How Host mounts the iframe (lifecycle)](#103-how-host-mounts-the-iframe-lifecycle)
  - [10.4 Protocol (6 message types)](#104-protocol-6-message-types)
  - [10.5 HostIframeAppearance: why a snapshot, not a theme string](#105-hostiframeappearance-why-a-snapshot-not-a-theme-string)
  - [10.6 applyHostAppearance (full file from remote-untrusted)](#106-applyhostappearance-full-file-from-remote-untrusted)
  - [10.7 iframeHostClient (full file from remote-untrusted)](#107-iframehostclient-full-file-from-remote-untrusted)
  - [10.8 Dual-mode App entry (full file from remote-untrusted)](#108-dual-mode-app-entry-full-file-from-remote-untrusted)
  - [10.9 Entry & iframeUrl (no separate /embed route required)](#109-entry-iframeurl-no-separate-embed-route-required)
  - [10.10 Registry (untrusted, matches remote-untrusted)](#1010-registry-untrusted-matches-remote-untrusted)
  - [10.11 Pitfalls](#1011-pitfalls)
  - [10.12 iframe acceptance](#1012-iframe-acceptance)
- [11. Preview, deploy & debug](#11-preview-deploy-debug)
  - [11.1 Local order](#111-local-order)
  - [11.2 Build & hosting](#112-build-hosting)
  - [11.3 Debug tips](#113-debug-tips)
- [12. Acceptance checklist](#12-acceptance-checklist)
  - [12.1 Before ship](#121-before-ship)
- [13. FAQ](#13-faq)
  - [13.1 Fine standalone, broken overlays in Host?](#131-fine-standalone-broken-overlays-in-host)
  - [13.2 Vue blank / treated as React?](#132-vue-blank-treated-as-react)
  - [13.3 Styles leak into Host?](#133-styles-leak-into-host)
  - [13.4 backdrop-filter only broken when embedded?](#134-backdrop-filter-only-broken-when-embedded)
  - [13.5 Host still shows old bundle?](#135-host-still-shows-old-bundle)
  - [13.6 React: detail click does nothing?](#136-react-detail-click-does-nothing)
  - [13.7 Vue: navigating detail breaks Host URL?](#137-vue-navigating-detail-breaks-host-url)
  - [13.8 activate missing / console warn?](#138-activate-missing-console-warn)
  - [13.9 iframe accent / dark borders not following Host?](#139-iframe-accent-dark-borders-not-following-host)
  - [13.10 iframe stuck connecting / handshake timeout?](#1310-iframe-stuck-connecting-handshake-timeout)
- [14. Build a plugin inside an existing page](#14-build-a-plugin-inside-an-existing-page)
  - [14.1 Pick how it mounts](#141-pick-how-it-mounts)
  - [14.2 Where it can mount](#142-where-it-can-mount)
  - [14.3 Files you add](#143-files-you-add)
  - [14.4 Write a toolbar plugin](#144-write-a-toolbar-plugin)
  - [14.5 Write a button-and-drawer plugin](#145-write-a-button-and-drawer-plugin)
  - [14.6 Write a page-owned drawer plugin](#146-write-a-page-owned-drawer-plugin)
  - [14.7 Commands](#147-commands)
  - [14.8 Styles, HTTP, and preview](#148-styles-http-and-preview)
  - [14.9 It does not show up](#149-it-does-not-show-up)
  - [14.10 When the host project has to change](#1410-when-the-host-project-has-to-change)
  - [14.11 Acceptance](#1411-acceptance)
- [15. Which files a new plugin kind touches](#15-which-files-a-new-plugin-kind-touches)
  - [15.1 Pick one form](#151-pick-one-form)
  - [15.2 Full page inside English learning](#152-full-page-inside-english-learning)
  - [15.2.1 Add a window on the same row](#1521-add-a-window-on-the-same-row)
  - [15.3 Top-level menu](#153-top-level-menu)
  - [15.4 An existing extension point](#154-an-existing-extension-point)
  - [15.5 Host files, only when you must](#155-host-files-only-when-you-must)
  - [15.6 Where the registry lives](#156-where-the-registry-lives)
  - [15.7 Acceptance](#157-acceptance)
- [16. Add a plugin with its own window](#16-add-a-plugin-with-its-own-window)
  - [16.1 What you ship, what the host ships](#161-what-you-ship-what-the-host-ships)
  - [16.2 Registry](#162-registry)
  - [16.3 Types](#163-types)
  - [16.4 Page: open, handoff, save, sync](#164-page-open-handoff-save-sync)
  - [16.5 Expose](#165-expose)
  - [16.6 Where the main page mounts](#166-where-the-main-page-mounts)
  - [16.7 Field limits](#167-field-limits)
  - [16.8 Acceptance](#168-acceptance)

## 1. Architecture & loading

### 1.1 Roles

- Host (apps/frontend + @dnhyxc-ai/federation-kit): registry, registerRemotes, loadRemote, routes/sidebar, PluginHostPage, runtime @scope CSS isolation, Portal/Teleport retargeting.
- Remote: Vite + @module-federation/vite exposes; you own default export + HostBridge APIs allowed by permissions.
- Registry (plugins-registry.json): id / entry / expose / remoteName / framework / permissions / trust. Copy changes only need registry edits—not Host i18n keys.

### 1.2 Trust levels

- first-party / partner: MF embed; Host scopes CSS with @scope([data-mf-style-realm]); React createPortal + Vue Teleport(to body) are retargeted into [data-mf-portal-scope].
- untrusted: iframe + postMessage (sandbox); set iframeUrl (https in prod). Host sends init (with appearance snapshot) and hot-updates appearance / locale; RPC covers http / ui.* (see chapter 10).
Missing permissions ⇒ bridge fields undefined—always optional-chain.

### 1.3 MF load flow

1. PluginManager.init() fetches registry.
2. A top-level route is injected only when `injectRoute !== false`. The sidebar is separate: an item is added only when `menu` is set. An embedded plugin sets `injectRoute: false` and omits `menu`. See chapter 14.
3. ensurePlugin → one GET mf-manifest.json → bust version@manifestHash → remoteEntry.js?v=.
4. loadRemote → normalizePluginModule (pickPluginLifecycle: named export or default.activate).
   React default must be the shell for multi-page; Vue uses createVueHostBridge(mount).
5. Missing activate/deactivate → console.warn (non-blocking); else await activate(api).
6. PluginHostPage sets data-mf-plugin + data-mf-style-realm and attachPluginStyleIsolation.
7. Unload: deactivate + teardown isolation.

### 1.4 Suggested layout

One repo may expose many modules (see apps/micro).

```markdown
my-plugin/
├── src/
│   ├── main.tsx / main.ts     # 仅独立预览
│   ├── index.ts               # MF expose：styles + default App（+ activate 再导出）
│   ├── App.tsx / App.vue      # MF 壳（Provider/RouterView + activate）；untrusted 则为单入口双模式（嵌入握手 / 独立预览）
│   ├── styles.css
│   ├── types/host.ts
│   ├── utils/                 # untrusted 常用
│   │   ├── iframeHostClient.ts
│   │   └── applyHostAppearance.ts
│   ├── router/                # React: NavigationContext；Vue: vue-router
│   ├── views/home|info|detail # 叶子页（勿作为 expose default）
│   ├── composables/           # Vue: useHostBridge
│   ├── hooks/ / i18n/
│   └── components/ui/
├── vite.config.ts
└── package.json
```

## 2. Environment & scaffolding

### 2.1 Tooling

Node ≥ 20, pnpm ≥ 8. Use @module-federation/vite (not legacy @originjs/vite-plugin-federation). Typical ports: Host 9002, Vue remote 9009, React multi-page 9010.

### 2.2 .env

VITE_REMOTE_PUBLIC_ORIGIN must match registry entry origin and vite base.

```dotenv
# 与 Host registry entry 同源
# React 多页样例 remote-react-shadcn 常用 9010；Vue 多页样例 remote-vue-shadcn 常用 9009
VITE_REMOTE_PUBLIC_ORIGIN=http://127.0.0.1:9010

# React 插件：指向 Host 开发服，供 React Refresh
VITE_REACT_REFRESH_HOST=http://127.0.0.1:9002
```

### 2.3 React dependencies

Share React major with Host; shared singletons: react + react-dom only.

```bash
mkdir my-react-plugin && cd my-react-plugin
pnpm init

pnpm add react react-dom
pnpm add -D vite @vitejs/plugin-react @module-federation/vite \
  typescript @types/node @types/react @types/react-dom \
  tailwindcss @tailwindcss/vite
```

### 2.4 Vue dependencies

Host has no Vue. Remote owns vue + exports mount(el, bridge). No homemade React bridge.

```bash
mkdir my-vue-plugin && cd my-vue-plugin
pnpm init

pnpm add vue vue-router
pnpm add -D vite @vitejs/plugin-vue @module-federation/vite \
  typescript @types/node vue-tsc \
  tailwindcss @tailwindcss/vite

# UI（可选，与样例 remote-vue-shadcn 对齐）
pnpm add reka-ui class-variance-authority clsx tailwind-merge @vueuse/core @lucide/vue
```

## 3. React: Vite + Module Federation

### 3.1 Full vite.config.ts (React)

Must-haves: base; name/filename/manifest/exposes; react|react-dom singleton; hostInitInjectLocation: "entry"; optimizeDeps.exclude React; CORS; modulePreload: false. Do not share react-router.

```typescript
import fs from 'node:fs';
import path from 'node:path';
import { federation } from '@module-federation/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** MF mf_owner id 递增后 .vite/deps 会失效，serve 时清缓存 */
function clearMfViteDepCache(): Plugin {
  return {
    name: 'clear-mf-vite-dep-cache',
    enforce: 'pre',
    config(config, { command }) {
      if (command !== 'serve') return;
      const root = config.root ? path.resolve(config.root) : process.cwd();
      fs.rmSync(path.join(root, 'node_modules/.vite'), {
        recursive: true,
        force: true,
      });
    },
  };
}

const host = '127.0.0.1';
const port = 9008;
const devOrigin = 'http://' + host + ':' + port;

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const origin = env.VITE_REMOTE_PUBLIC_ORIGIN || devOrigin;
  const reactRefreshHost =
    env.VITE_REACT_REFRESH_HOST || 'http://127.0.0.1:9002';

  return {
    // 必须与 Host registry entry 同源
    base: origin + '/',
    plugins: [
      clearMfViteDepCache(),
      react({ reactRefreshHost }),
      tailwindcss(),
      federation({
        name: 'myReactPlugin', // 与 registry.remoteName 一致
        filename: 'remoteEntry.js',
        manifest: true,
        exposes: {
          // 每个 expose 入口内必须 import '@/styles.css'
          './App': './src/views/app/index.tsx',
        },
        shared: {
          // 勿 shared react-router；仅 react / react-dom
          react: { singleton: true, requiredVersion: '^19.1.0' },
          'react-dom': { singleton: true, requiredVersion: '^19.1.0' },
        },
        hostInitInjectLocation: 'entry',
        dts: false,
        dev: { remoteHmr: true },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@ui': path.resolve(__dirname, 'src/components/ui'),
      },
    },
    optimizeDeps: {
      include: [], // 重依赖（如 @tiptap/*）建议 include，避免 HMR 整页 reload
      exclude: [
        'react',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-dom',
        'react-dom/client',
      ],
    },
    server: {
      host,
      port,
      strictPort: true,
      origin: devOrigin,
      cors: true,
      headers: { 'Access-Control-Allow-Origin': '*' },
    },
    preview: { host, port, strictPort: true, cors: true },
    build: { target: 'esnext', modulePreload: false, minify: false },
  };
});
```

### 3.2 React Vite checklist

- base ↔ registry entry
- name ↔ remoteName; expose path ↔ registry.expose
- Every expose file imports styles.css
- Start remote before opening the plugin in Host
- Invalid hook call ⇒ duplicate React

## 4. Vue: Vite + Module Federation

### 4.1 Full vite.config.ts (Vue)

plugin-vue; shared.vue only; expose an index.ts that re-exports App.vue.

```typescript
import fs from 'node:fs';
import path from 'node:path';
import { federation } from '@module-federation/vite';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv, type Plugin } from 'vite';

function clearMfViteDepCache(): Plugin {
  return {
    name: 'clear-mf-vite-dep-cache',
    enforce: 'pre',
    config(config, { command }) {
      if (command !== 'serve') return;
      const root = config.root ? path.resolve(config.root) : process.cwd();
      fs.rmSync(path.join(root, 'node_modules/.vite'), {
        recursive: true,
        force: true,
      });
    },
  };
}

const host = '127.0.0.1';
const port = 9009;
const devOrigin = 'http://' + host + ':' + port;

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const origin = env.VITE_REMOTE_PUBLIC_ORIGIN || devOrigin;

  return {
    base: origin + '/',
    plugins: [
      clearMfViteDepCache(),
      vue(),
      tailwindcss(),
      federation({
        name: 'microVue', // registry.remoteName
        filename: 'remoteEntry.js',
        manifest: true,
        exposes: {
          './StyleIsolationLab': './src/views/info/index.ts',
        },
        shared: {
          // Vue 只 shared vue；勿在 Remote 自建 React 桥
          vue: { singleton: true, requiredVersion: '^3.5.0' },
        },
        hostInitInjectLocation: 'entry',
        dts: false,
        // 与 Host remoteHmr 配合；Vue 无 reactRefreshHost，靠 shared vue + Host HMR guard
        dev: { remoteHmr: true },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@ui': path.resolve(__dirname, 'src/components/ui'),
      },
      dedupe: ['vue'],
    },
    // 禁止预打包 vue，否则与 Host registerShared(vue) 拆成双实例，嵌入后 HMR 失效
    optimizeDeps: { exclude: ['vue'] },
    server: {
      host,
      port,
      strictPort: true,
      origin: devOrigin,
      cors: true,
      headers: { 'Access-Control-Allow-Origin': '*' },
    },
    preview: { host, port, strictPort: true, cors: true },
    build: { target: 'esnext', modulePreload: false, minify: false },
  };
});
```

### 4.2 Hard rules for Vue remotes

1. Registry MUST set "framework": "vue".
2. Export Vue default only—no required export const framework when registry has it.
3. Never build a React bridge inside the remote.
4. Root props: bridge: HostBridgeProps (reactive), not top-level {api, plugin}.
5. Do not custom-target Teleport containers; Host retargets body mounts.
6. Every expose imports "@/styles.css".

## 5. Implementing a React plugin

### 5.1 HostBridgeProps

No api.t. Maintain your own i18n; follow api.locale. Guard optional APIs.

```typescript
/** 与 @dnhyxc-ai/federation-kit HostBridgeProps 对齐的最小子集（无 api.t） */
export type HostLocale = 'zh-CN' | 'en-US';

export type HostBridgeProps = {
  api: {
    theme: 'light' | 'dark';
    locale: HostLocale;
    navigate?: (to: string) => void;
    event: {
      on: (event: string, handler: (data?: unknown) => void) => void;
      off: (event: string, handler: (data?: unknown) => void) => void;
      emit: (event: string, data?: unknown) => void;
    };
    http?: {
      get: <T = unknown>(url: string) => Promise<T>;
      post: <T = unknown>(url: string, body?: unknown) => Promise<T>;
      put: <T = unknown>(url: string, body?: unknown) => Promise<T>;
      delete: <T = unknown>(url: string) => Promise<T>;
    };
    ui?: {
      showToast: (options: {
        message: string;
        type?: 'success' | 'error' | 'info' | 'warning';
        title?: string;
      }) => void;
      /** 应用级影院全屏（藏侧栏/顶栏）；需 ui:toast */
      setAppFullscreen?: (full: boolean) => Promise<void>;
      downloadBlob?: (options: {
        fileName: string;
        data: ArrayBuffer | Uint8Array;
        mimeType?: string;
      }) => Promise<{ ok: boolean; hostToasted: boolean; message?: string }>;
      /** 让用户选本地文件（跨端）；需 ui:toast */
      pickLocalFiles?: (options?: {
        accept?: string;
        multiple?: boolean;
      }) => Promise<{ path: string; name: string; src: string }[] | null>;
      /** Plugin-center icon URL → colored svg markup. Requires ui:toast */
      readIconSvg?: (url: string) => Promise<string | null>;
    };
    /** Speech. Requires ui:speech. See §15.2 */
    speech?: {
      speak: (input: {
        text: string;
        mode?: 'utterance' | 'article';
        onSentence?: (sentence: string) => void;
        onAwaiting?: (waiting: boolean) => void;
        isActive?: () => boolean;
      }) => Promise<void>;
      stop: () => void;
      pause: () => void;
      resume: () => boolean;
    };
    /** First-party window. Requires ui:window and a valid registry popout. See chapter 16 */
    window?: {
      isPopout: () => boolean;
      getWindowId: () => string;
      open: (options?: { handoff?: string }) => Promise<void>;
      consumeHandoff: () => string | null;
      registerBeforeClose: (fn: () => void | Promise<void>) => () => void;
      sync: {
        publish: (msg: { type: string } & Record<string, unknown>) => void;
        subscribe: (
          handler: (msg: { type: string; windowId?: string } & Record<string, unknown>) => void,
        ) => () => void;
      };
    };
    modules?: Readonly<Record<string, (...args: unknown[]) => unknown>>;
  };
  plugin: { id: string; version: string; routePath: string };
};
```

### 5.2 Expose entry (must import styles)

Host loads only the expose module. Multi-page: default must be the shell App—not a leaf InfoPage.

```tsx
// src/index.ts —— MF expose 入口（Host 只加载这里，不跑 main.tsx）
// ★ default 必须是带 NavigationProvider 的壳 App，不要再导出叶子页 InfoPage
import '@/styles.css';
import App from './App';

export default App;
// 兼容只读 named export 的 Host；入口无 JSX，不影响 App.tsx Fast Refresh
export const activate = App.activate;
export const deactivate = App.deactivate;
```

### 5.3 Single-page App + static lifecycle

Hang activate/deactivate on App (do not export function activate—breaks Fast Refresh). Missing hooks → Host warns.

```tsx
// src/App.tsx —— 单页插件最小形态
import type { HostBridgeProps } from '@/types/host';

function App({ api, plugin }: HostBridgeProps) {
  return (
    <div className="plugin-standalone h-full" data-plugin-root>
      <h1>
        {plugin.id} v{plugin.version}
      </h1>
      <p>
        theme={api.theme} · locale={api.locale}
      </p>
      <button
        type="button"
        onClick={() =>
          api.ui?.showToast({ message: 'Hello from React plugin', type: 'success' })
        }
      >
        Toast
      </button>
    </div>
  );
}

// 钩子挂在 expose 的 default 上（勿同文件 export function activate —— 会破坏 Fast Refresh）
App.activate = async (api: HostBridgeProps['api']) => {
  console.log('[plugin] activate', api.locale);
};
App.deactivate = () => {
  console.log('[plugin] deactivate');
};

export default App;
```

### 5.4 Standalone main.tsx

Render the same shell App. Host never runs this file.

```tsx
// src/main.tsx —— 仅独立预览；Host 嵌入时不会执行
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

### 5.5 Multi-page rules (remote-react-shadcn)

Host injects one routePath. Expose a NavigationProvider shell; leaves call useNavigation().navigate. activate must live on the shell App. See federation-kit plugin-guide ch.06 §5.

### 5.6 In-memory NavigationContext

Does not change the browser URL (stays on Host routePath).

```tsx
// src/router/NavigationContext.tsx —— 内存路由（不改 Host URL）
import {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
} from 'react';

type NavigationContextValue = {
  path: string;
  navigate: (to: string) => void;
};

// 默认 navigate 为空函数：忘记包 Provider 时点击「没反应」，便于发现 expose 接错
const NavigationContext = createContext<NavigationContextValue>({
  path: '/home',
  navigate: () => {},
});

export function NavigationProvider({
  children,
  initialPath = '/home',
}: {
  children: ReactNode;
  initialPath?: string;
}) {
  const [path, setPath] = useState(initialPath);
  const navigate = useCallback((to: string) => setPath(to), []);
  return (
    <NavigationContext.Provider value={{ path, navigate }}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  return useContext(NavigationContext);
}
```

### 5.7 Multi-page shell App.tsx

Provider + AppRouter; lifecycle on this function.

```tsx
// src/App.tsx —— 多页壳（参考 remote-react-shadcn）
import { NavigationProvider } from '@/router/NavigationContext';
import { AppRouter } from '@/router/AppRouter';
import type { HostBridgeProps } from '@/types/host';

type AppProps = Partial<Pick<HostBridgeProps, 'api' | 'plugin'>>;

function App(props: AppProps = {}) {
  const hasBridge = !!(props.api && props.plugin);
  // 嵌入 Host 默认进业务页；独立预览进首页
  const initialPath = hasBridge ? '/info' : '/home';

  return (
    <NavigationProvider initialPath={initialPath}>
      <AppRouter bridge={hasBridge ? (props as HostBridgeProps) : undefined} />
    </NavigationProvider>
  );
}

// ★ 生命周期必须挂在壳 App 上；挂 InfoPage 无效（Host 只读 expose default）
App.activate = async (api: HostBridgeProps['api']) => {
  console.log('[remote-react-shadcn] activate', api.locale);
};
App.deactivate = () => {
  console.log('[remote-react-shadcn] deactivate');
};

export default App;
```

### 5.8 AppRouter

Switch child pages by internal path.

```tsx
// src/router/AppRouter.tsx
import { useNavigation } from './NavigationContext';
import HomePage from '@/views/home/HomePage';
import InfoPage from '@/views/info';
import DetailPage from '@/views/detail/DetailPage';
import type { HostBridgeProps } from '@/types/host';

export function AppRouter({ bridge }: { bridge?: HostBridgeProps }) {
  const { path } = useNavigation();
  switch (path) {
    case '/info':
      return <InfoPage bridge={bridge} />;
    case '/detail':
      return <DetailPage />;
    case '/home':
    default:
      return <HomePage />;
  }
}
```

### 5.9 Leaf navigation

Use internal navigate only; never hang activate on a leaf.

```tsx
// 子页跳转：只用内部 useNavigation，不要 expose 叶子页
import { useNavigation } from '@/router/NavigationContext';

function InfoPage({ bridge }: { bridge?: HostBridgeProps }) {
  const { navigate } = useNavigation();
  return (
    <div data-plugin-root>
      <button type="button" onClick={() => navigate('/detail')}>
        查看详情
      </button>
    </div>
  );
}
export default InfoPage;
```

### 5.10 Calling Host APIs safely

ui:toast (showToast / setAppFullscreen / downloadBlob / pickLocalFiles / readIconSvg) / nav:subtree (must prefix routePath) / http:plugin-api / modules:* — check before use. Drawing a plugin-center icon: §5.10.1.

```tsx
export default function App({ api, plugin }: HostBridgeProps) {
  const onFetch = async () => {
    // ✅ 受限 API 使用前检查存在性（无权限时 Host 不注入该字段）
    if (!api.http) return;
    const data = await api.http.get('/api/plugin-data');
    console.log(data);
  };

  const onNav = () => {
    api.navigate?.(plugin.routePath + '/detail');
  };

  const onToast = () => {
    api.ui?.showToast({ message: 'ok', type: 'success' });
  };

  const onFullscreen = async () => {
    // 需 ui:toast；进出影院态成对调用，卸载时记得退出
    await api.ui?.setAppFullscreen?.(true);
  };

  return null;
}
```

### 5.10.1 Draw an icon configured in the plugin center

The host already paints sidebar icons and HostPoint buttons. A plugin page that must show an icon uploaded in the plugin center reads the registry cache and asks the host to color the SVG.

1. Add `ui:toast` to permissions. Without it, `api.ui` is missing.
2. Read localStorage. The key is `dnhyxc.plugin.registry.${import.meta.env.PROD ? 'prod' : 'dev'}.v1`.
3. Find the target plugin and take `(menu?.icon ?? host?.icon ?? areaMenu?.icon)?.trim()`. A layout page stores its icon on `areaMenu.icon`.
4. `const markup = await api.ui.readIconSvg(url)`. The value is a full `<svg>…</svg>` string, or `null`.
5. Render it with `dangerouslySetInnerHTML` inside `inline-flex size-4 text-current`, so the icon follows the button text color.
6. No URL, no `read`, `null`, or a thrown error: render `Puzzle`. While the request is in flight, keep an empty `size-4` box.

Do not fetch the URL inside the plugin, and do not add `@tauri-apps/plugin-http`. On the desktop production build the address is a cross-origin COS URL. A CSS mask of that URL stays blank, and `currentColor` inside an `<img>` becomes black. The host `loadPluginIconMarkup` already rewrites the URL, uses Tauri HTTP, and recolors the SVG. The iframe RPC list does not include `ui.readIconSvg`.

```tsx
import { Puzzle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

type RegistryPlugin = {
  id: string;
  menu?: { icon?: string };
  host?: { icon?: string };
  areaMenu?: { icon?: string };
};

function registryIcon(id: string): string | undefined {
  try {
    const key = `dnhyxc.plugin.registry.${import.meta.env.PROD ? 'prod' : 'dev'}.v1`;
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const plugins = (JSON.parse(raw) as { plugins?: RegistryPlugin[] }).plugins;
    const plugin = plugins?.find((item) => item.id === id);
    return (
      plugin?.menu?.icon ??
      plugin?.host?.icon ??
      plugin?.areaMenu?.icon
    )?.trim() || undefined;
  } catch {
    return;
  }
}

function RegistryIcon({
  id,
  read,
}: {
  id: string;
  read?: (url: string) => Promise<string | null>;
}) {
  const url = registryIcon(id);
  const [svg, setSvg] = useState<string | null>(null);
  const [miss, setMiss] = useState(false);
  useEffect(() => {
    if (!url || !read) {
      setSvg(null);
      setMiss(!url || !read);
      return;
    }
    let cancel = false;
    setMiss(false);
    void read(url)
      .then((markup) => {
        if (cancel) return;
        setSvg(markup);
        setMiss(!markup);
      })
      .catch(() => {
        if (!cancel) setMiss(true);
      });
    return () => {
      cancel = true;
    };
  }, [url, read]);
  const markup = useMemo(() => (svg ? { __html: svg } : null), [svg]);
  if (!url || miss) return <Puzzle className="size-4" aria-hidden />;
  if (!markup) return <span className="inline-block size-4" aria-hidden />;
  return (
    <span
      aria-hidden
      className="inline-flex size-4 text-current"
      dangerouslySetInnerHTML={markup}
    />
  );
}

<RegistryIcon id="vocabDetailList" read={api.ui?.readIconSvg} />
```

Standalone preview has no `readIconSvg`, so the button shows Puzzle. After the plugin is embedded and the icon is saved, refresh to see the SVG.

### 5.11 Lifecycle patterns

Prefer static props; optional named re-export from the expose entry.

```typescript
// 推荐：挂在 default 组件静态属性上（与组件同文件且保 Fast Refresh）
function App(props: HostBridgeProps) {
  return <div data-plugin-root>...</div>;
}
App.activate = async (api: HostBridgeProps['api']) => {
  api.event.on('book-changed', (data) => console.log(data));
};
App.deactivate = () => {
  /* 清理订阅 / 定时器 */
};
export default App;

// expose 入口再导出 named（兼容旧 Host）：
// export const activate = App.activate;
// export const deactivate = App.deactivate;
//
// ✗ 禁止：同文件 export function activate —— Vite Fast Refresh 整页刷新
// ✗ 禁止：钩子挂在叶子页，expose 却是壳 App —— Host 读不到
// 缺钩子时 Host normalizePluginModule 会 console.warn，不阻断加载
```

## 6. Implementing a Vue plugin

### 6.1 How Host mounts Vue

normalizePluginModule → createVueHostBridge: React mounts a div, then Remote.mount(el, bridge). Remote createApp(App, { bridge: reactive(bridge) }).use(router).mount(el).

### 6.2 Types

Same HostBridgeProps; consume via props.bridge / useHostBridge().

```typescript
/** 与 @dnhyxc-ai/federation-kit HostBridgeProps 对齐的最小子集（无 api.t） */
export type HostLocale = 'zh-CN' | 'en-US';

export type HostBridgeProps = {
  api: {
    theme: 'light' | 'dark';
    locale: HostLocale;
    navigate?: (to: string) => void;
    event: {
      on: (event: string, handler: (data?: unknown) => void) => void;
      off: (event: string, handler: (data?: unknown) => void) => void;
      emit: (event: string, data?: unknown) => void;
    };
    http?: {
      get: <T = unknown>(url: string) => Promise<T>;
      post: <T = unknown>(url: string, body?: unknown) => Promise<T>;
      put: <T = unknown>(url: string, body?: unknown) => Promise<T>;
      delete: <T = unknown>(url: string) => Promise<T>;
    };
    ui?: {
      showToast: (options: {
        message: string;
        type?: 'success' | 'error' | 'info' | 'warning';
        title?: string;
      }) => void;
      /** 应用级影院全屏（藏侧栏/顶栏）；需 ui:toast */
      setAppFullscreen?: (full: boolean) => Promise<void>;
      downloadBlob?: (options: {
        fileName: string;
        data: ArrayBuffer | Uint8Array;
        mimeType?: string;
      }) => Promise<{ ok: boolean; hostToasted: boolean; message?: string }>;
      /** 让用户选本地文件（跨端）；需 ui:toast */
      pickLocalFiles?: (options?: {
        accept?: string;
        multiple?: boolean;
      }) => Promise<{ path: string; name: string; src: string }[] | null>;
      /** Plugin-center icon URL → colored svg markup. Requires ui:toast */
      readIconSvg?: (url: string) => Promise<string | null>;
    };
    /** Speech. Requires ui:speech. See §15.2 */
    speech?: {
      speak: (input: {
        text: string;
        mode?: 'utterance' | 'article';
        onSentence?: (sentence: string) => void;
        onAwaiting?: (waiting: boolean) => void;
        isActive?: () => boolean;
      }) => Promise<void>;
      stop: () => void;
      pause: () => void;
      resume: () => boolean;
    };
    /** First-party window. Requires ui:window and a valid registry popout. See chapter 16 */
    window?: {
      isPopout: () => boolean;
      getWindowId: () => string;
      open: (options?: { handoff?: string }) => Promise<void>;
      consumeHandoff: () => string | null;
      registerBeforeClose: (fn: () => void | Promise<void>) => () => void;
      sync: {
        publish: (msg: { type: string } & Record<string, unknown>) => void;
        subscribe: (
          handler: (msg: { type: string; windowId?: string } & Record<string, unknown>) => void,
        ) => () => void;
      };
    };
    modules?: Readonly<Record<string, (...args: unknown[]) => unknown>>;
  };
  plugin: { id: string; version: string; routePath: string };
};
```

### 6.3 Multi-page rules (remote-vue-shadcn)

mount the RouterView root App; preview = WebHistory, embed = MemoryHistory; share one routes table; activate receives api. See federation-kit plugin-guide ch.09 §5.

### 6.4 vue-router Web / Memory

Memory embed keeps Host URL on routePath.

```typescript
// src/router/index.ts —— 预览 WebHistory / 嵌入 MemoryHistory
import {
  createMemoryHistory,
  createRouter,
  createWebHistory,
  type Router,
  type RouterHistory,
} from 'vue-router';
import HomePage from '@/views/home/HomePage.vue';
import InfoPage from '@/views/info/App.vue';
import DetailPage from '@/views/detail/index.vue';

const routes = [
  { path: '/', name: 'home', component: HomePage },
  { path: '/info', name: 'info', component: InfoPage },
  { path: '/detail', name: 'detail', component: DetailPage },
];

export function createAppRouter(
  history: RouterHistory = createWebHistory(),
): Router {
  return createRouter({ history, routes });
}

/** 独立预览：可改浏览器地址栏 */
export const router = createAppRouter(createWebHistory());

/** Host 嵌入：不改写主站 URL（等价 React 内存路由） */
export function createHostRouter(): Router {
  return createAppRouter(createMemoryHistory());
}
```

### 6.5 useHostBridge

provide in App.vue; inject in leaves.

```typescript
// src/composables/useHostBridge.ts
import { inject, type InjectionKey, type Ref } from 'vue';
import type { HostBridgeProps } from '@/types/host';

export const HOST_BRIDGE_KEY: InjectionKey<Ref<HostBridgeProps>> =
  Symbol('hostBridge');

export function useHostBridge(): Ref<HostBridgeProps> {
  const bridge = inject(HOST_BRIDGE_KEY);
  if (!bridge) throw new Error('useHostBridge() 须在 App.vue 子树内使用');
  return bridge;
}
```

### 6.6 Root App.vue

provide bridge + RouterView.

```vue
<!-- src/App.vue —— 根壳：provide bridge + RouterView -->
<script setup lang="ts">
import { provide, toRef } from 'vue';
import { RouterView } from 'vue-router';
import { HOST_BRIDGE_KEY } from '@/composables/useHostBridge';
import type { HostBridgeProps } from '@/types/host';

const props = defineProps<{ bridge: HostBridgeProps }>();
provide(HOST_BRIDGE_KEY, toRef(props, 'bridge'));
</script>

<template>
  <RouterView />
</template>
```

### 6.7 Expose mount + lifecycle

Import styles; new Memory router per mount; hooks on default object.

```typescript
// src/views/info/index.ts —— MF expose（Vue，参考 remote-vue-shadcn）
// Host 不装 Vue：须导出 mount(el, bridge)；嵌入用 MemoryHistory，不改主站 URL
import '@/styles.css';
import { createApp, reactive } from 'vue';
import App from '@/App.vue';
import { createHostRouter } from '@/router';
import type { HostBridgeProps } from '@/types/host';

export function mount(el: HTMLElement, bridge: HostBridgeProps) {
  const router = createHostRouter(); // createMemoryHistory
  const app = createApp(App, { bridge: reactive(bridge) as HostBridgeProps });
  app.use(router);
  void router.replace({ name: 'info' }); // 嵌入默认进业务页
  app.mount(el);
  return () => app.unmount();
}

async function activate(api: HostBridgeProps['api']) {
  console.log('[vue-shadcn] activate', api.locale);
}
async function deactivate() {
  console.log('[vue-shadcn] deactivate');
}

export default { mount, activate, deactivate };
```

### 6.8 Leaf router.push

Same API standalone and embedded.

```vue
<!-- 子页：标准 vue-router；嵌入与预览写法相同 -->
<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useHostBridge } from '@/composables/useHostBridge';

const bridge = useHostBridge();
const router = useRouter();

function goDetail() {
  void router.push('/detail');
}
</script>

<template>
  <div data-plugin-root>
    <p>plugin={{ bridge.plugin.id }}</p>
    <button type="button" @click="goDetail">跳转到详情页</button>
  </div>
</template>
```

### 6.9 Standalone main.ts

WebHistory + previewBridge; Host never runs this file.

```typescript
// src/main.ts —— 独立预览：WebHistory + 同一套 App / routes
import { createApp } from 'vue';
import App from './App.vue';
import { previewBridge } from './previewBridge';
import { router } from './router';
import './styles.css';

createApp(App, { bridge: previewBridge }).use(router).mount('#app');
```

### 6.10 Common Vue mistakes

- styles only in main.ts
- missing registry framework: "vue"
- WebHistory while embedded
- mount leaf without app.use(router)
- expecting top-level {api, plugin} props
- hand-written data-mf-* / portal containers

## 7. Styles, isolation & overlays

### 7.1 Host isolation (zero remote invasion)

Full Tailwind + Preflight is OK for first-party/partner. Host wraps injected CSS in @scope([data-mf-style-realm]). Do not rely on legacy "Tailwind prefix / disable Preflight" advice. Do not pass custom portal containers for MF.

### 7.2 CRITICAL: import styles in every expose

main.ts(x) CSS runs only in standalone preview. Expose-entry import runs when Host loads the remote. Multi-expose repos: import in each entry.

### 7.3 styles.css sample

Align tokens with Host or remote-*-shadcn styles.css.

```css
/* src/styles.css —— 可完整 @import tailwind（含 Preflight）；隔离由 Host @scope 负责 */
@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:where(.dark, .dark *));

#app,
#root,
[data-plugin-root] {
  height: 100%;
  min-height: 100%;
  width: 100%;
  background-color: var(--background);
  color: var(--foreground);
  font-family: ui-sans-serif, system-ui, sans-serif;
}

:root {
  --radius: 0.625rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0.02 264);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0.02 264);
  /* …其余 token 对齐 Host / apps/micro/src/styles.css */
}

.dark {
  --background: oklch(0.145 0.02 264);
  --foreground: oklch(0.985 0.002 247.839);
  /* … */
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
}
```

### 7.4 Overlay acceptance

Tooltip/Dialog/ContextMenu/Sheet/Sonner keep utilities; nodes sit under [data-mf-portal-scope]; Host toaster stays fixed; do not invent data-mf-* in business UI.

## 8. Plugin i18n & Host locale

### 8.1 Rules

No api.t. Own dictionaries. MF: api.locale + event "locale". Standalone: ?lang= / local storage. iframe: init.locale + type:"locale"; appearance via type:"appearance" (ch.10). iframe api.event is a no-op. Isolate storage keys from Host.

### 8.2 useHostLocale (React)

Vue: watch bridge.api.locale + event.on("locale").

```typescript
// src/hooks/useHostLocale.ts
import { useEffect } from 'react';
import { applyHostLocale, isLocale, type Locale } from '@/i18n';

export function useHostLocale(api?: {
  locale?: Locale;
  event?: {
    on: (event: string, handler: (data?: unknown) => void) => void;
    off: (event: string, handler: (data?: unknown) => void) => void;
  };
}) {
  useEffect(() => {
    if (isLocale(api?.locale)) applyHostLocale(api.locale);
  }, [api?.locale]);

  useEffect(() => {
    const event = api?.event;
    if (!event) return;
    const onLocale = (data?: unknown) => {
      if (isLocale(data)) applyHostLocale(data);
    };
    event.on('locale', onLocale);
    return () => event.off('locale', onLocale);
  }, [api?.event]);
}
```

## 9. Permissions & registry fields

### 9.1 Permissions

ui:toast (showToast / setAppFullscreen / downloadBlob / pickLocalFiles / readIconSvg — plugin-center icons, §5.10.1), nav:subtree, http:plugin-api, ui:speech (`api.speech`; speech, not an extension point; §15.2), ui:window (`api.window`; first-party window, save-on-close, and cross-window sync; only when `trust` is `first-party` and `popout` is valid; chapter 16), modules:point (a registered extension point, including `ebook.read`; chapter 14), modules:chat (open one thread; not an extension point). Least privilege; null-check APIs. A permission you did not list is undefined on the bridge.

### 9.2 React registry sample

No titleKey/descriptionKey/menu.nameKey. hostApiRange covers Host VITE_HOST_API_VERSION—not plugin version.

```json
{
  "id": "myReactPlugin",
  "remoteName": "myReactPlugin",
  "expose": "./App",
  "title": {
    "zh-CN": "我的 React 插件",
    "en-US": "My React plugin"
  },
  "description": {
    "zh-CN": "React MF 子应用示例。",
    "en-US": "React Module Federation remote sample."
  },
  "routePath": "/my-react-plugin",
  "entry": "http://127.0.0.1:9008/mf-manifest.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "injectRoute": true,
  "menu": { "order": 100, "icon": "Puzzle" },
  "permissions": ["ui:toast", "nav:subtree"],
  "preload": "route",
  "enabled": true,
  "trust": "first-party"
}
```

### 9.3 Vue registry (framework required)

Set framework: "vue". Align remoteName/expose with vite config.

```json
{
  "id": "vueStyleIsolationLab",
  "remoteName": "microVue",
  "expose": "./StyleIsolationLab",
  "framework": "vue",
  "title": {
    "zh-CN": "Vue 样式实验室",
    "en-US": "Vue style lab"
  },
  "description": {
    "zh-CN": "Vue3 子应用：验收 Teleport 与 Host 样式隔离。",
    "en-US": "Vue3 remote for Teleport + Host CSS isolation."
  },
  "routePath": "/vue-style-lab",
  "entry": "http://127.0.0.1:9009/mf-manifest.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "injectRoute": true,
  "menu": { "order": 102, "icon": "FlaskConical" },
  "permissions": ["ui:toast", "nav:subtree"],
  "preload": "route",
  "enabled": true,
  "trust": "first-party"
}
```

### 9.4 Field cheat-sheet

id, remoteName, expose, framework, entry, routePath, injectRoute, menu, permissions, preload, trust, iframeUrl, host (`surface` and `slot` must already exist in the §14.2 table, SVG `icon`, `order`; chapter 14), layout / areaMenu (mount inside an existing product layout and show a card there; the only layout id today is `english-learning`; `areaMenu.order` is ascending and defaults to 100; chapter 15; an `areaMenu.actions[]` item may set `"popout": true` and omit `to` to open the chapter 16 window), popout (path, label, title, and size for a first-party window; also requires `ui:window` and `trust: "first-party"`; chapter 16). Do not set `host` and `layout` on the same plugin. The plugin center sorts by the first of `menu.order`, `host.order`, and `areaMenu.order`. Deploy new dist for cache bust—Host fingerprints mf-manifest.json.

### 9.5 untrusted iframe sample

trust + iframeUrl are required. entry is a placeholder for untrusted (no MF load). permissions still gate RPC. Full protocol & appearance sync: chapter 10.

```json
{
  "id": "untrustedDemo",
  "title": { "zh-CN": "不受信演示", "en-US": "Untrusted demo" },
  "routePath": "/untrusted-demo",
  "entry": "https://example.com/unused-for-iframe.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "permissions": ["ui:toast"],
  "enabled": true,
  "trust": "untrusted",
  "iframeUrl": "http://127.0.0.1:9012/"
}
```

## 10. iframe isolation (untrusted)

### 10.1 When iframe is mandatory

- Third-party / untrusted code: trust: "untrusted".
- Need browser-level isolation: separate JS/CSS document; cannot touch Host DOM.
- first-party / partner should NOT use iframe—use MF embed (Host @scope already isolates CSS).

Why not MF for untrusted? Dynamic import shares the Host realm; malware can touch document / cookies / storage. iframe + sandbox splits the execution context; capabilities only flow through postMessage RPC gated by permissions.

### 10.2 Architecture

Host PluginHostView sees trust===untrusted → UntrustedIframe(src=iframeUrl) → attachIframeBridge.
Your embed page: connectIframeHost(pluginId) → ready → init (theme/locale/plugin/appearance) → buildBridge → render App.
Then: Host locale pushes locale; theme/accent pushes appearance; business calls http/ui via rpc → rpc-result.
Default channel: dnhyxc-mf-iframe (must match Host createFederation({ iframeChannel })).

### 10.3 How Host mounts the iframe (lifecycle)

Do not copy this into the remote—but understand why effect deps are only [src], why about:blank on unload, and why the wrapper paints --theme-background (avoids flash / freeze / handshake storms).

```tsx
/** Host 侧 UntrustedIframe（federation-kit PluginHostView）——理解即可，子应用勿抄进 Remote
 *
 * 为何 effect 只依赖 src？bridge / iframeBridge 每次 render 可能是新对象；
 * 若放进 deps 会反复 detach/attach，postMessage 抖动、Strict Mode 下更糟。
 * 为何 unload 先 about:blank？跨域 iframe 在路由切换时硬拆，桌面 WebView 可能主线程卡死。
 * 为何外层铺 --theme-background？握手前 iframe 默认白底，暗色主题会闪白屏。
 */
function UntrustedIframe({ pluginId, src, bridge, iframeBridge }) {
  const iframeRef = useRef(null);
  const bridgeRef = useRef(bridge);
  const optsRef = useRef(iframeBridge);
  bridgeRef.current = bridge;
  optsRef.current = iframeBridge;

  useEffect(() => {
    const el = iframeRef.current;
    if (!el) return;
    let origin;
    try {
      origin = new URL(src).origin;
    } catch {
      return;
    }
    const detach = attachIframeBridge(el, bridgeRef.current, origin, optsRef.current);
    return () => {
      try {
        el.src = 'about:blank';
      } catch {
        /* ignore */
      }
      detach();
    };
  }, [src]);

  return (
    <div
      className="h-full w-full min-h-0"
      style={{ background: 'var(--theme-background, var(--background, transparent))' }}
    >
      <iframe
        ref={iframeRef}
        title={pluginId}
        src={src}
        className="h-full w-full border-0 bg-transparent"
        style={{ backgroundColor: 'transparent' }}
        data-mf-plugin={pluginId}
        data-mf-trust="untrusted"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      />
    </div>
  );
}
```

### 10.4 Protocol (6 message types)

| msg | direction | payload | when |
| --- | --- | --- | --- |
| ready | iframe→Host | `{ channel, type, pluginId }` | poll until handshake |
| init | Host→iframe | `{ channel, type, theme, locale, plugin, appearance? }` | ready / load / 120ms kick |
| locale | Host→iframe | `{ channel, type, locale }` | Host language change |
| appearance | Host→iframe | `{ channel, type, appearance }` | theme/accent change (fingerprint dedupe) |
| rpc | iframe→Host | `{ channel, type, id, method, args }` | restricted capability call |
| rpc-result | Host→iframe | `{ channel, type, id, ok, value\|error }` | RPC done |

Built-in RPC: http.get/post/put/delete; ui.showToast; ui.downloadBlob; ui.pickLocalFiles. There is no ui.readIconSvg, so an iframe plugin cannot load a plugin-center icon yet. Extra methods via Host iframeRpcHandlers (e.g. ebook.*).

ready is acked once (readyAcked); load may send init without consuming the ready slot.

### 10.5 HostIframeAppearance: why a snapshot, not a theme string

Defined in remote-untrusted `src/utils/applyHostAppearance.ts` (aligned with federation-kit).
theme alone is not enough—accent/surface tokens will not follow Host. Host often uses theme-black without .dark; forcing .dark trips dark:border-*.
darkClass falls back to theme==="dark" when omitted (old Hosts); only add .dark when Host truly has it.

```typescript
export type HostIframeAppearance = {
	theme: 'light' | 'dark';
	cssVars: Record<string, string>;
	/** 与 Host 一致；缺省时回退为 theme==='dark'（旧协议） */
	darkClass?: boolean;
};
```

### 10.6 applyHostAppearance (full file from remote-untrusted)

Path: `src/utils/applyHostAppearance.ts`.
Fingerprint dedupe (same appearance → return false, still revealEmbedChrome); reject unresolved var() in cssVars; whitelist HOST_SYNC_VAR_RE; pin tokens via <style id="dnhyxc-host-chrome"> !important; toggle .dark from darkClass; clear embed-pending to avoid white flash.

```typescript
/** Host 外观快照 → 写进本页 :root / body（untrusted iframe） */

export type HostIframeAppearance = {
	theme: 'light' | 'dark';
	cssVars: Record<string, string>;
	/** 与 Host 一致；缺省时回退为 theme==='dark'（旧协议） */
	darkClass?: boolean;
};

/** 允许 Host 热推的 chrome token（强调色 + 边框/表面） */
const HOST_SYNC_VAR_RE =
	/^(--brand-accent|--border|--theme-border|--theme-color|--input|--ring|--background|--foreground|--card|--popover|--muted|--secondary|--primary|--theme-background|--theme-foreground|--theme-card|--theme-muted|--theme-secondary|--theme-textcolor)/;

/** 仅清「不应残留」的误写 token；当前要同步的表面色不在此列 */
const STALE_THEME_VARS = [
	'--card-foreground',
	'--popover-foreground',
	'--primary-foreground',
	'--secondary-foreground',
	'--muted-foreground',
	'--accent',
	'--accent-foreground',
	'--destructive',
	'--sidebar',
	'--radius',
	'--theme-sidebar',
	'--theme-default',
] as const;

let lastAppliedFp = '';

/** 揭开 embed-pending：主题已就绪（或至少收到过 appearance） */
function revealEmbedChrome() {
	document.documentElement.classList.remove('embed-pending');
	document.getElementById('embed-pending-style')?.remove();
}

/** Host 外观：按 darkClass 决定是否加 .dark；cssVars 用 <style !important> 注入 */
export function applyHostAppearance(appearance: HostIframeAppearance) {
	const root = document.documentElement;
	const body = document.body;
	const darkClass = appearance.darkClass ?? appearance.theme === 'dark';
	const fp = `${appearance.theme}|${darkClass}|${JSON.stringify(appearance.cssVars)}`;
	if (fp === lastAppliedFp) {
		revealEmbedChrome();
		return false;
	}
	lastAppliedFp = fp;

	for (const name of STALE_THEME_VARS) {
		root.style.removeProperty(name);
		body.style.removeProperty(name);
	}

	const decls: string[] = [];
	for (const [name, value] of Object.entries(appearance.cssVars)) {
		if (!value || !HOST_SYNC_VAR_RE.test(name)) continue;
		// 拒绝未解析 var()：写入后 color-mix(border-theme/10) 会整段失效
		if (value.includes('var(')) continue;
		decls.push(`${name}: ${value} !important`);
		root.style.setProperty(name, value);
		body.style.setProperty(name, value);
		// Tailwind 工具类也可能吃 --color-theme；与 --theme-color 一并钉死
		if (name === '--theme-color') {
			decls.push(`--color-theme: ${value} !important`);
			root.style.setProperty('--color-theme', value);
			body.style.setProperty('--color-theme', value);
		}
	}

	let styleEl = document.getElementById(
		'dnhyxc-host-chrome',
	) as HTMLStyleElement | null;
	if (!styleEl) {
		styleEl = document.getElementById(
			'dnhyxc-host-accent',
		) as HTMLStyleElement | null;
	}
	if (!styleEl) {
		styleEl = document.createElement('style');
		styleEl.id = 'dnhyxc-host-chrome';
		document.head.appendChild(styleEl);
	} else {
		styleEl.id = 'dnhyxc-host-chrome';
	}
	styleEl.textContent = decls.length
		? `:root, html, body, .dark { ${decls.join('; ')}; }`
		: '';

	// 与 Host 对齐：theme-black 场景通常无 .dark，勿强加（否则 outline 走 dark:border-input）
	root.classList.toggle('dark', darkClass);
	body.classList.toggle('dark', darkClass);
	root.setAttribute('data-theme', appearance.theme);
	root.style.colorScheme = appearance.theme;
	revealEmbedChrome();
	return true;
}
```

### 10.7 iframeHostClient (full file from remote-untrusted)

Path: `src/utils/iframeHostClient.ts`.
channel dnhyxc-mf-iframe; ready polling + AbortSignal; ConnectedBridge with onAppearanceChange/disconnect; call appearance handler only when applyHostAppearance returns true; event/navigate no-op; ui.showToast via RPC; re-exports applyHostAppearance / HostIframeAppearance.

```typescript
/** Host ↔ untrusted iframe 协议客户端（与 federation-kit attachIframeBridge 对齐） */

import type { HostBridgeProps } from '@/types/host';
import {
	applyHostAppearance,
	type HostIframeAppearance,
} from './applyHostAppearance';

export type { HostIframeAppearance } from './applyHostAppearance';
export { applyHostAppearance } from './applyHostAppearance';

const CHANNEL = 'dnhyxc-mf-iframe';
const PLUGIN_ID = 'untrustedDemo';

type HostLocale = 'zh-CN' | 'en-US';

type RpcResult =
	| { channel: string; type: 'rpc-result'; id: string; ok: true; value: unknown }
	| {
			channel: string;
			type: 'rpc-result';
			id: string;
			ok: false;
			error: string;
	  };

const pending = new Map<
	string,
	{ resolve: (v: unknown) => void; reject: (e: Error) => void }
>();

function post(msg: unknown) {
	window.parent.postMessage(msg, '*');
}

function rpc<T = unknown>(method: string, ...args: unknown[]): Promise<T> {
	const id = `rpc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
	return new Promise<T>((resolve, reject) => {
		pending.set(id, {
			resolve: (v) => resolve(v as T),
			reject,
		});
		post({ channel: CHANNEL, type: 'rpc', id, method, args });
	});
}

export type ConnectedBridge = HostBridgeProps & {
	onLocaleChange: (fn: (locale: HostLocale) => void) => void;
	onAppearanceChange: (fn: (appearance: HostIframeAppearance) => void) => void;
	appearance?: HostIframeAppearance;
	/** 卸监听 / 停 ready 轮询；Strict Mode / 卸载时必须调 */
	disconnect: () => void;
};

function buildBridge(
	init: Record<string, unknown>,
	onLocaleChange: (fn: (locale: HostLocale) => void) => void,
	onAppearanceChange: (fn: (appearance: HostIframeAppearance) => void) => void,
	disconnect: () => void,
	appearance?: HostIframeAppearance,
): ConnectedBridge {
	const plugin = (init.plugin as HostBridgeProps['plugin']) ?? {
		id: PLUGIN_ID,
		version: '1.0.0',
		routePath: '/untrusted-demo',
	};
	const theme =
		appearance?.theme ?? (init.theme as 'light' | 'dark') ?? 'light';

	return {
		api: {
			theme,
			locale: (init.locale as HostLocale) || 'zh-CN',
			navigate: () => undefined,
			event: {
				on: () => undefined,
				off: () => undefined,
				emit: () => undefined,
			},
			ui: {
				showToast: (o) => {
					void rpc('ui.showToast', o);
				},
			},
		},
		plugin,
		appearance,
		onLocaleChange,
		onAppearanceChange,
		disconnect,
	};
}

export type ConnectIframeHostOptions = {
	signal?: AbortSignal;
};

/** 握手 Host：ready → init；之后可用 bridge.api.ui.showToast（RPC） */
export function connectIframeHost(
	pluginId = PLUGIN_ID,
	opts?: ConnectIframeHostOptions,
): Promise<ConnectedBridge> {
	return new Promise((resolve, reject) => {
		let settled = false;
		let localeHandler: ((locale: HostLocale) => void) | undefined;
		let appearanceHandler:
			| ((appearance: HostIframeAppearance) => void)
			| undefined;
		const setLocaleHandler = (fn: (locale: HostLocale) => void) => {
			localeHandler = fn;
		};
		const setAppearanceHandler = (
			fn: (appearance: HostIframeAppearance) => void,
		) => {
			appearanceHandler = fn;
		};

		const disconnect = () => {
			window.clearInterval(timer);
			window.removeEventListener('message', onMessage);
			opts?.signal?.removeEventListener('abort', onAbort);
		};

		const fail = (err: Error) => {
			if (settled) return;
			settled = true;
			disconnect();
			reject(err);
		};

		const onAbort = () => {
			fail(new Error('iframe host handshake aborted'));
		};

		const onMessage = (ev: MessageEvent) => {
			const data = ev.data as Record<string, unknown>;
			if (!data || data.channel !== CHANNEL) return;

			if (data.type === 'init') {
				window.clearInterval(timer);
				const appearance = data.appearance as
					| HostIframeAppearance
					| undefined;
				const theme =
					appearance?.theme ?? (data.theme as 'light' | 'dark') ?? 'light';
				const next: HostIframeAppearance = appearance ?? {
					theme,
					cssVars: {},
				};
				if (!appearance) {
					next.theme = theme;
				}
				applyHostAppearance(next);
				// 握手完成：停 ready；保留 listener 收 locale / appearance / rpc-result
				if (settled) return;
				settled = true;
				opts?.signal?.removeEventListener('abort', onAbort);
				resolve(
					buildBridge(
						data,
						setLocaleHandler,
						setAppearanceHandler,
						disconnect,
						next,
					),
				);
				return;
			}

			if (data.type === 'locale') {
				localeHandler?.(data.locale as HostLocale);
				return;
			}

			if (data.type === 'appearance') {
				const appearance = data.appearance as HostIframeAppearance;
				if (appearance && applyHostAppearance(appearance)) {
					appearanceHandler?.(appearance);
				}
				return;
			}

			if (data.type === 'rpc-result') {
				const result = data as unknown as RpcResult;
				const p = pending.get(result.id);
				if (!p) return;
				pending.delete(result.id);
				if (result.ok) p.resolve(result.value);
				else p.reject(new Error(result.error));
			}
		};

		window.addEventListener('message', onMessage);
		if (opts?.signal) {
			if (opts.signal.aborted) {
				onAbort();
				return;
			}
			opts.signal.addEventListener('abort', onAbort);
		}

		let attempts = 0;
		const timer = window.setInterval(() => {
			if (settled) {
				window.clearInterval(timer);
				return;
			}
			attempts += 1;
			post({ channel: CHANNEL, type: 'ready', pluginId });
			if (attempts > 25) {
				fail(new Error('iframe host handshake timeout'));
			}
		}, 400);
		post({ channel: CHANNEL, type: 'ready', pluginId });
	});
}
```

### 10.8 Dual-mode App entry (full file from remote-untrusted)

Path: `src/App.tsx`. iframeUrl can point at the app root (e.g. http://127.0.0.1:9012/); detect embed with window.parent !== window.
Embedded: AbortController + connectIframeHost; abort/disconnect on unmount; transparent placeholder before handshake; do not wrap another .dark.
Standalone: skip handshake, in-memory preview. pluginId must equal registry.id (untrustedDemo).

```tsx
import { useEffect, useState } from 'react';
import { NavigationProvider } from '@/router/NavigationContext';
import { AppRouter } from '@/router/AppRouter';
import {
	connectIframeHost,
	type ConnectedBridge,
	type HostIframeAppearance,
} from '@/utils/iframeHostClient';
import type { HostBridgeProps } from '@/types/host';
import '@/styles.css';

const PLUGIN_ID = 'untrustedDemo';

/**
 * 主题 / 强调色由 applyHostAppearance 写到 documentElement；此处勿再包一层 .dark，
 * 否则 portal 到 body 的 Dialog/Sheet 与树内主题不同步，且 appearance 热更新会多余重渲染。
 */
export default function App() {
	const embedded = typeof window !== 'undefined' && window.parent !== window;
	const [bridge, setBridge] = useState<HostBridgeProps | null>(null);
	const [theme, setTheme] = useState<'light' | 'dark'>('light');
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!embedded) return;
		const ac = new AbortController();
		let disconnect: (() => void) | undefined;
		void connectIframeHost(PLUGIN_ID, { signal: ac.signal })
			.then((b: ConnectedBridge) => {
				if (ac.signal.aborted) {
					b.disconnect();
					return;
				}
				disconnect = b.disconnect;
				setBridge(b);
				setTheme(b.appearance?.theme ?? b.api.theme);
				b.onAppearanceChange((appearance: HostIframeAppearance) => {
					// 只更新展示用 theme；同值跳过，避免无意义整树渲染
					setTheme((prev) =>
						prev === appearance.theme ? prev : appearance.theme,
					);
				});
			})
			.catch((e) => {
				if (ac.signal.aborted) return;
				if (e instanceof Error && e.message.includes('aborted')) return;
				setError(e instanceof Error ? e.message : String(e));
			});
		return () => {
			ac.abort();
			disconnect?.();
		};
	}, [embedded]);

	if (!embedded) {
		return (
			<NavigationProvider initialPath="/home">
				<AppRouter />
			</NavigationProvider>
		);
	}

	if (error) {
		return (
			<div className="text-destructive box-border h-full p-5.5 text-sm">
				握手失败：{error}
			</div>
		);
	}

	if (!bridge) {
		// 握手前保持空白透明，避免白底 +「连接中」文案再闪一次
		return <div className="h-full w-full bg-transparent" aria-busy="true" />;
	}

	return (
		<div className="h-full min-h-0 w-full" data-theme={theme}>
			<NavigationProvider initialPath="/info">
				<AppRouter bridge={bridge} />
			</NavigationProvider>
		</div>
	);
}
```

### 10.9 Entry & iframeUrl (no separate /embed route required)

remote-untrusted uses a single entry: main mounts App; Host registry.iframeUrl points at the root URL. A dedicated /embed/... page is optional—not what this sample does.

```markdown
/** remote-untrusted：无需单独 /embed 路由
 *
 * iframeUrl 直接指向应用根（如 http://127.0.0.1:9012/）。
 * App 用 window.parent !== window 判断是否嵌入：
 * - 独立打开：跳过握手，走内存路由预览（/home）
 * - Host 嵌入：connectIframeHost → 握手后渲染业务壳（默认 /info）
 *
 * 若你坚持单独 /embed 页也可以，但本示例项目采用「单入口双模式」更简单。
 */
// vite: port 9012；Host registry.iframeUrl = "http://127.0.0.1:9012/"
// main.tsx 只挂载 <App />；嵌入判定与握手全在 App.tsx（见 10.8）
```

### 10.10 Registry (untrusted, matches remote-untrusted)

- trust: "untrusted" + iframeUrl required; prod iframeUrl must be https.
- entry may be a placeholder (no loadRemote).
- permissions gate RPC; sample minimum is ui:toast.
- id / pluginId = untrustedDemo; dev port 9012.

```json
{
  "id": "untrustedDemo",
  "title": { "zh-CN": "不受信演示", "en-US": "Untrusted demo" },
  "routePath": "/untrusted-demo",
  "entry": "https://example.com/unused-for-iframe.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "permissions": ["ui:toast"],
  "enabled": true,
  "trust": "untrusted",
  "iframeUrl": "http://127.0.0.1:9012/"
}
```

### 10.11 Pitfalls

- channel mismatch → never receives init.
- ignore appearance / skip applyHostAppearance → accent drift; theme-black borders break.
- add .dark when theme===dark (ignore Host darkClass) → outline borders vanish.
- rely on api.event for locale/theme → no-op in iframe.
- pluginId ≠ registry.id → ready dropped.
- missing AbortSignal / disconnect → Strict Mode leaks ready polling.
- wrong DevTools context → missing embed logs.

### 10.12 iframe acceptance

□ iframeUrl reachable (sample: http://127.0.0.1:9012/)
□ handshake ok (ready/init visible)
□ init.appearance applied; Host accent/theme changes sync
□ outline borders visible under theme-black (no bogus .dark)
□ ui.showToast works with ui:toast
□ fast route switches do not freeze; unmount clears intervals
□ Tab reaches iframe inputs

## 11. Preview, deploy & debug

### 11.1 Local order

[MF] Start remote → start Host → open the plugin route when `injectRoute` is not false. Embedded plugins have no sidebar entry: open the business page after enabling the plugin in the plugin center (chapter 14). Expect one mf-manifest.json + remoteEntry.js?v=.

[iframe] Start remote-untrusted (http://127.0.0.1:9012/) → registry trust=untrusted + iframeUrl root + id=untrustedDemo → open Host route; pick iframe DevTools context for handshake & appearance.

### 11.2 Build & hosting

pnpm build; enable CORS; prefer no-store with Host bust. Prod iframeUrl must be https.

```nginx
server {
  listen 9008;
  server_name _;
  root /path/to/plugin/dist;
  location / {
    try_files $uri $uri/ /index.html;
    add_header Access-Control-Allow-Origin "*";
    add_header Access-Control-Allow-Methods "GET, OPTIONS";
    add_header Cache-Control "no-store";
  }
}
```

### 11.3 Debug tips

Duplicate React; CORS; missing expose on deployed build; CSS not on expose; Vue missing framework; locale not wired (MF: useHostLocale; iframe: type:"locale"); iframe theme/accent drift (applyHostAppearance + appearance listener); React leaf expose without Provider; Vue WebHistory while embedded; activate not on expose default.

## 12. Acceptance checklist

### 12.1 Before ship

[Build] MF vite plugin; manifest; entry inject; correct shared singletons; styles on every expose.
[Component] default export; React {api,plugin} / Vue props.bridge+mount; data-plugin-root; activate on shell; multi-page shell (React NavigationProvider / Vue MemoryHistory).
[Registry] locale maps; hostApiRange; Vue framework; minimal permissions; trust/iframeUrl match.
[iframe] dual-mode App + connectIframeHost(AbortSignal); applyHostAppearance; matching channel; theme-black borders OK.
[UX] overlays match standalone; in-plugin navigation works; activate visible or intentional warn; Host toaster intact; fullscreen paired if used.

## 13. FAQ

### 13.1 Fine standalone, broken overlays in Host?

Import "@/styles.css" from the expose entry first; then verify portal-scope + style-realm.

### 13.2 Vue blank / treated as React?

registry "framework": "vue"; export mount(el, bridge); Host has no vue package.

### 13.3 Styles leak into Host?

Host @scope should contain remote CSS. Check bypass injectors / wrong trust. Do not rely on legacy prefix/Preflight hacks.

### 13.4 backdrop-filter only broken when embedded?

Host shell overflow on the same node as border-radius—see PluginPageShell / Layout guidance.

### 13.5 Host still shows old bundle?

Deploy new dist; Host busts via remote mf-manifest fingerprint—no need to bump registry updatedAt just for cache.

### 13.6 React: detail click does nothing?

You likely exposed a leaf InfoPage without NavigationProvider. Expose the shell App (sections 5.5–5.9).

### 13.7 Vue: navigating detail breaks Host URL?

Embedded remotes must use createMemoryHistory (createHostRouter), not WebHistory (sections 6.3–6.4).

### 13.8 activate missing / console warn?

Hooks must sit on the expose default (App.activate or { mount, activate }). Leaf hooks are ignored. Force reload: pluginManager.ensurePlugin(id, { force: true }).

### 13.9 iframe accent / dark borders not following Host?

Handle init.appearance and type:"appearance" with applyHostAppearance. Do not force .dark when theme===dark—follow darkClass. See §10.5–10.7.

### 13.10 iframe stuck connecting / handshake timeout?

Check channel (dnhyxc-mf-iframe), pluginId===registry.id, iframeUrl reachable and origin matches; pick the iframe DevTools context and confirm ready is posting.

## 14. Build a plugin inside an existing page

This chapter is for one kind of plugin: it stays off the sidebar and mounts inside a page English learning already has. The host draws the chrome: the icon button, the drawer, and the drawer title. You draw what goes inside. A full page that owns one English-learning sidebar card is chapter 15. That kind does not set `host`.

A plugin that actually shows up on the page is these four things:

1. A React component, default-exported, with props `{ api }`.
2. One new key in `vite.config.ts` `exposes`, pointing at that component's entry.
3. One registry row: `injectRoute: false`, no `menu`, `permissions` includes `modules:point`, and `host.surface` / `host.slot` copied from the table in §14.2.
4. Enable that row in the plugin center, and refetch the registry.

Scaffolding, style isolation, and shared federation dependencies stay in chapters 1–8. Word detail, the detail list, and import already live in `dnhyxc-ai-plugins`. A new plugin built into that same remote keeps pointing `entry` at the same `mf-manifest.json`.

The learning-notes window uses `ui:window` in chapter 16. Opening a chat thread stays on `modules:chat`. Neither belongs to this chapter. The reader surface `ebook.read` is this chapter: context is `bookId` and `bookTitle`, commands are `navigateToCfi`, `openThought`, and `closeIdeasList`. The reader page still draws its own buttons and drawer.

### 14.1 Pick how it mounts

Pick the page in §14.2, then pick one of the three mounts. The component props are the same. What changes is the registry `slot`, and whether the component reads `getContext` or `getPayload`.

**Toolbar.** Registry `slot` is `toolbar`. The host paints your component straight into the toolbar. It is visible as soon as the plugin is enabled. There is no click. Data is `point.getContext()`. The root node is the content, and its width follows the toolbar.

**Icon button, then your content.** Registry `slot` is the action name: `card-action`, `item-action`, or `library-card-action`. The host paints a 28px icon button from the registry `icon` and `title`. Your component is painted inside the drawer named by that action's `opens`. After the click, the host writes this click's payload into the drawer and only then mounts your component. On the first render the click has already happened, so call `getPayload(drawer slot)` immediately. The drawer slot is the "Rendered in" column of §14.2. It is a different string from the registry `slot`.

**A drawer the page already opens.** Today only the vocabulary-library analysis list works this way. Registry `slot` is `drawer`. The button lives on the vocabulary library page; its label and icon still come from your registry row. The component is the drawer body. The current library id is `point.getContext().libraryId`, not a click payload.

One `surface` can host several plugins, one registry row each. Several plugins on the same action slot render as several buttons in a row. The drawer mounts only the plugin whose button was clicked. Smaller `host.order` comes first.

The classic-library catalog also has a slot named `drawer`. No button on that page opens it. A classic-library plugin uses `toolbar`, `item-action`, or `library-card-action`.

### 14.2 Where it can mount

`host.surface` must equal a surface below, and `host.slot` must equal the "Registry slot" cell. Any other name: the page never shows the plugin, and `api.modules.point` is `undefined`.

"Read" is the call the component actually makes. The field names are the keys the host writes today. Extra keys are not there. A missing key is `undefined`. New fields mean a host page change, §14.10.

| surface | Page | Registry slot | Rendered in | Read | Fields |
| --- | --- | --- | --- | --- | --- |
| `english.vocab.card` | Tail of each word card | `card-action` | Drawer `drawer` | `getPayload('drawer')` | `word`, `pos`, `ipa`, `translationZh`, `example`. `openCard` also sets `source: 'list'` |
| `english.vocab.library` | Vocabulary library toolbar | `toolbar` | Toolbar | `getContext()` | `libraryId` of the current library. `null` context when none is selected |
| `english.vocab.library` | Tail of each vocabulary row | `item-action` | Drawer `item-drawer` | `getPayload('item-drawer')` | Same as the word card: `word`, `pos`, `ipa`, `translationZh`, `example` |
| `english.vocab.library` | The list button on the library page | `drawer` | That drawer | `getContext()` | `libraryId`. This point also accepts `publishSignal('stats', …)`, which the heading counts read |
| `english.vocab.library` | Import button on a library card | `library-card-action` | Drawer `import-drawer` | `getPayload('import-drawer')` | `libraryId`, `title` |
| `english.classic.card` | Tail of each sentence card | `card-action` | Drawer `drawer` | `getPayload('drawer')` | `english`, `translationZh`, `source`, `noteZh` |
| `english.classic.library` | Classic library toolbar | `toolbar` | Toolbar | `getContext()` | `libraryId` |
| `english.classic.library` | Tail of each classic row | `item-action` | Drawer `item-drawer` | `getPayload('item-drawer')` | Same as the sentence card: `english`, `translationZh`, `source`, `noteZh` |
| `english.classic.library` | Button on a classic library card | `library-card-action` | Drawer `import-drawer` | `getPayload('import-drawer')` | `libraryId`, `title` |
| `english.mistakes` | Mistakes toolbar | `toolbar` | Toolbar | `getContext()` | `kind`: `'vocab'` or `'classic'`, matching the current tab |
| `english.mistakes` | Tail of each mistakes row | `item-action` | Drawer `drawer` | `getPayload('drawer')` | A word row uses the word-card fields. A sentence row uses the sentence-card fields |
| `english.review` | Today's review | Same as mistakes | Same as mistakes | Same as mistakes | `kind` is `'vocab'` or `'classic'` here too |
| `english.favorites` | Favorites | Same as mistakes | Same as mistakes | Same as mistakes | `kind` |
| `english.dailyReading` | Daily reading toolbar | `toolbar` | Toolbar | `getContext()` | `origin` |
| `english.dailyReading` | Tail of each daily-reading row | `item-action` | Drawer `drawer` | `getPayload('drawer')` | `id`, `titleEn`, `publishDate`, `origin` |
| `ebook.read` | Reader toolbar, or the reader's own drawer | `toolbar` or `drawer` | Toolbar, or the reader drawer | `getContext()` | `bookId`, `bookTitle`. Commands: `navigateToCfi`, `openThought`, `closeIdeasList` |

On mistakes, review, favorites, and daily reading, the row button and `drawer` share one drawer slot. Do not put two plugins there that both need to stay open. The later open replaces the earlier body. Vocabulary and classic libraries open row actions in a separate `item-drawer`, so a row click does not replace the `drawer` list.

Review and mistakes are two surfaces. To show on both pages, register two rows and change only `id`, `remoteName`, and `host.surface`. One plugin does not detect "this is the review page now".

Signals and commands belong to the surface, not the slot. A toolbar plugin and the import plugin on the vocabulary library receive the same `api.modules.point`, so both can call `pickJsonFile` and `openCard`. Classic library, mistakes, review, favorites, and daily reading have no signals and no commands.

| surface | `publishSignal` names | `command` names |
| --- | --- | --- |
| `english.vocab.card` | `pending` | `play`, `stop` |
| `english.vocab.library` | `stats` | `pickJsonFile`, `openCard` |
| `ebook.read` | None | `navigateToCfi` (CFI string), `openThought` (thought object), `closeIdeasList` (`undefined`). Bound only while an EPUB is open |
| Every other surface | None. Other names are dropped | None. The call throws `UNKNOWN_POINT_COMMAND` |

`pending` is `{ pluginId, key, on }`. `pluginId` is the registry `id`, `key` is the current `word`, `on` is a boolean. Only a button whose payload has `word` spins. A sentence card's `english` does not. Closing the drawer does not clear the spinner. The spin stops when the request sends `on: false`.

`stats` is `{ total, loaded }`, or `null` to clear. Non-finite `total` or `loaded` leaves the last good numbers on the heading. The vocabulary library heading reads this. Other pages do not.

### 14.3 Files you add

The smallest plugin below shows, in the mistakes toolbar, whether the current tab is words or sentences. Rename it. The remote is `dnhyxc-ai-plugins`.

**1. Types,** `src/views/mistake-note/point.ts`

The host always sends these five methods. Keep the names. Do not declare `modules:vocabDetail`.

```ts
export type PointModule = {
  getContext: () => Record<string, unknown> | null;
  getPayload: (slot: string) => Record<string, unknown> | null;
  subscribe: (listener: () => void) => () => void;
  publishSignal: (name: string, value: unknown) => void;
  command: (name: string, arg?: unknown) => unknown;
};
```

`src/views/vocab-detail/point.ts` already exports this type. A new plugin can import it from there, or copy the lines into its own folder.

**2. Entry,** `src/views/mistake-note/index.ts`

The first line has to import styles. Without it the embedded plugin has no Tailwind.

```ts
import '@/styles.css';

export { default } from './panel';
```

**3. Component,** `src/views/mistake-note/panel.tsx`, in §14.4. A button plugin uses the component in §14.5. The vocabulary-library list drawer uses §14.6.

**4. Federation expose.** Add one line to `exposes` in `vite.config.ts`. The key matches the registry `expose` exactly:

```ts
exposes: {
  './MistakeNote': './src/views/mistake-note/index.ts',
}
```

**5. Registry.** For local development, append to the `plugins` array of `apps/backend/uploads/remotes/plugins-registry.json` in the host repo:

```json
{
  "id": "mistakeNote",
  "remoteName": "dnhyxc-ai-mistake-note",
  "expose": "./MistakeNote",
  "title": { "zh-CN": "错题备注", "en-US": "Mistake note" },
  "description": {
    "zh-CN": "错题集顶栏里的备注。",
    "en-US": "A note in the mistakes toolbar."
  },
  "routePath": "/english-learning/mistake-note",
  "entry": "http://127.0.0.1:9008/mf-manifest.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "injectRoute": false,
  "host": {
    "surface": "english.mistakes",
    "slot": "toolbar",
    "order": 10,
    "icon": "https://example.com/note.svg"
  },
  "permissions": ["modules:point"],
  "preload": "idle",
  "enabled": false,
  "trust": "first-party"
}
```

How to fill each field:

1. `id` is the unique name in the plugin center, and the value `pending.pluginId` must use.
2. Give every plugin its own `remoteName`. Two plugins sharing one `remoteName` let the later load overwrite the earlier cache-bust mark.
3. `expose` equals the `exposes` key, including the leading `./`.
4. `entry` is the plugin dev server's `mf-manifest.json`. Sharing the word-detail remote means `http://127.0.0.1:9008/mf-manifest.json`.
5. Copy `host.surface` and `host.slot` from the table.
6. `title` is the button label and the drawer title. A toolbar plugin has no title bar; the plugin center still uses `title` as the name.
7. `icon` is an SVG URL. The button reads `plugin.host.icon`. A toolbar plugin does not show this icon; the component draws its own content.
8. `permissions` includes `modules:point` at minimum. Add `http:plugin-api` to call the host HTTP client, and `ui:toast` to call `showToast`. Anything you leave out is `undefined` on `api`.
9. `injectRoute` stays `false`. Do not set `menu`. A `menu` adds a sidebar entry that opens an empty page.
10. `routePath` is required on the descriptor. With `injectRoute: false` the user cannot open that URL.
11. Keep `hostApiRange` at `^1.0.0`. This change does not bump the host API version.
12. Leave `enabled` false. The page paints the plugin after the user turns it on in the plugin center.

After saving, refetch the registry in the plugin center and enable the row. If the file changed but the browser still has the old permissions cached, `api.modules.point` is still `undefined`.

**6. Run it.** Start the plugin dev server and confirm `entry` opens. Refresh an English-learning page in the host. After `mistakeNote` is enabled, the mistakes toolbar shows this block. Today's review does not.

### 14.4 Write a toolbar plugin

The component is painted in the toolbar. This is the `panel.tsx` from §14.3. Once enabled, the mistakes toolbar shows the current tab.

```tsx
import { useEffect, useState } from 'react';
import { useHostLocale } from '@/hooks';
import type { PointModule } from './point';

type HostApi = {
  locale?: 'zh-CN' | 'en-US';
  event?: {
    on: (event: string, handler: (data?: unknown) => void) => void;
    off: (event: string, handler: (data?: unknown) => void) => void;
  };
  modules?: { point?: PointModule };
};

export default function MistakeNotePanel({ api }: { api: HostApi }) {
  useHostLocale(api);
  const point = api.modules?.point;
  const [kind, setKind] = useState('');

  useEffect(() => {
    if (!point) return;
    const pull = () => {
      const ctx = point.getContext();
      setKind(ctx && typeof ctx.kind === 'string' ? ctx.kind : '');
    };
    pull();
    return point.subscribe(pull);
  }, [point]);

  if (!point) return <p className="text-sm">Missing modules:point</p>;

  return (
    <p className="px-2 text-sm text-textcolor/80">
      {kind === 'classic' ? 'Sentence mistakes' : kind === 'vocab' ? 'Word mistakes' : 'List not open'}
    </p>
  );
}
```

What each part does:

- `useHostLocale(api)` follows the host language. In standalone preview, with no `event`, it does nothing.
- Missing `api.modules?.point` means the registry omitted `modules:point`, the `surface` is not in the catalog, or the registry cache is stale. Render a missing-permission line. Do not render half a feature.
- Call `pull` once immediately. The toolbar mounts after the context is already published. There is no second "page opened" event.
- `subscribe` runs when the context changes, or when any slot on this point opens or closes. Return the unsubscribe function from `useEffect`. Switching the words/sentences tab changes `kind` from `'vocab'` to `'classic'`.
- `publishSignal` does not call `subscribe`. Writing counts or a spinner does not enter `pull`.

To turn this into your feature, change three things: which key you read from `getContext()` (the §14.2 row for your surface), the request URL, and what the root renders. Do not wrap the toolbar root in a Drawer or Dialog.

To call the API, add `http:plugin-api` and request from `pull` using the context. `api.http` already has `/api` in its base URL. Write the path after that, send no token, and read business fields on `data`:

```tsx
const res = await api.http.get(
  `/english-learning/vocab-detail?word=${encodeURIComponent(word)}`,
);
const body =
  res && typeof res === 'object' && 'data' in res
    ? (res as { data: unknown }).data
    : res;
```

If `libraryId`, `kind`, or `origin` did not change, do not clear and reload. `subscribe` also runs when some other drawer on this point toggles. Keep the last id in a ref and return when it is unchanged. The vocabulary list does this in `src/views/vocab-detail-list/list.tsx`.

### 14.5 Write a button-and-drawer plugin

The registry `slot` is the action. The component is the drawer body. The sample is a mistakes word row: `surface` is `english.mistakes`, registry `slot` is `item-action`, and the body reads `getPayload('drawer')`. On another page, set `PAYLOAD_SLOT` to the "Rendered in" cell of §14.2 and read that row's fields.

```tsx
import { useEffect, useState } from 'react';
import { useHostLocale } from '@/hooks';
import type { PointModule } from './point';

const PAYLOAD_SLOT = 'drawer';

type HostApi = {
  locale?: 'zh-CN' | 'en-US';
  event?: {
    on: (event: string, handler: (data?: unknown) => void) => void;
    off: (event: string, handler: (data?: unknown) => void) => void;
  };
  http?: { get: <T = unknown>(url: string) => Promise<T> };
  modules?: { point?: PointModule };
};

export default function RowPanel({ api }: { api: HostApi }) {
  useHostLocale(api);
  const point = api.modules?.point;
  const [word, setWord] = useState('');

  useEffect(() => {
    if (!point) return;
    const pull = () => {
      const payload = point.getPayload(PAYLOAD_SLOT);
      setWord(
        payload && typeof payload.word === 'string' ? payload.word.trim() : '',
      );
    };
    pull();
    return point.subscribe(pull);
  }, [point]);

  if (!point) {
    return (
      <div className="flex h-full min-h-0 items-center justify-center text-sm">
        Missing modules:point
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col px-4 py-3 text-sm">
      {word ? word : 'This row has no word'}
    </div>
  );
}
```

What the click actually does:

1. The page shows an icon button first. Your component is not mounted yet.
2. The user clicks. If this same plugin already has the drawer open for the same `word` or `english`, the host closes it. The next click opens it. The plugin does not implement that toggle.
3. On open, the host writes the row payload into `PAYLOAD_SLOT`, then mounts your component.
4. `pull()` reads the word immediately. Do not wait for another click. The component does not receive a click event.
5. Closing the drawer unmounts the component. The next open is a fresh mount, and `useEffect` runs again.

Word detail is this kind of plugin: `surface` `english.vocab.card`, `slot` `card-action`, `PAYLOAD_SLOT` `'drawer'`. Import is too: `slot` `library-card-action`, `PAYLOAD_SLOT` `'import-drawer'`, reading `libraryId` and `title`. A sentence card reads `payload.english` instead of `payload.word`. Daily reading reads `payload.id`.

While a word-card request is in flight, hand the spinner to the host. `pluginId` is the registry `id`:

```tsx
point.publishSignal('pending', {
  pluginId: 'vocabDetail',
  key: word,
  on: true,
});
```

When the request finishes, success or failure, send `on: false`. On a point that has no `pending`, the call is dropped, the button does not spin, and the component still renders.

`subscribe` also runs when another slot on the same point toggles. The import drawer is only hidden while detail is open, and `getPayload('import-drawer')` still has its value. Update from the payload itself. Do not clear your target because some other drawer opened.

The drawer body root is `flex h-full min-h-0 flex-col`, or Loading sticks to the top. Use the plugin's own `Loading`, `Button`, and `ScrollArea`. Do not wrap another Drawer or Dialog, and do not set a portal container. The host already retargets overlays into the plugin style realm.

### 14.6 Write a page-owned drawer plugin

Only the vocabulary library `drawer` works this way. The button is on the library page. The component is the list. The current library is in the context. Switching library publishes a new `libraryId`. Leaving the page, or having no library yet, publishes `null`.

```tsx
import { useEffect, useRef, useState } from 'react';
import { useHostLocale } from '@/hooks';
import type { PointModule } from './point';

type HostApi = {
  locale?: 'zh-CN' | 'en-US';
  event?: {
    on: (event: string, handler: (data?: unknown) => void) => void;
    off: (event: string, handler: (data?: unknown) => void) => void;
  };
  http?: { get: <T = unknown>(url: string) => Promise<T> };
  modules?: { point?: PointModule };
};

export default function LibraryListPanel({ api }: { api: HostApi }) {
  useHostLocale(api);
  const point = api.modules?.point;
  const libraryRef = useRef('');
  const [libraryId, setLibraryId] = useState('');

  useEffect(() => {
    if (!point) return;
    const apply = () => {
      const ctx = point.getContext();
      const next = ctx && typeof ctx.libraryId === 'string' ? ctx.libraryId : '';
      if (next === libraryRef.current) return;
      libraryRef.current = next;
      setLibraryId(next);
      point.publishSignal('stats', { total: 0, loaded: 0 });
    };
    apply();
    return point.subscribe(apply);
  }, [point]);

  if (!point) {
    return (
      <div className="flex h-full min-h-0 items-center justify-center text-sm">
        Missing modules:point
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col px-4 py-3 text-sm">
      {libraryId || 'No library yet'}
    </div>
  );
}
```

Keep `if (next === libraryRef.current) return`. Opening the import drawer or a row drawer on this point also calls `apply`. An unchanged library id keeps the current list. Without that line, every other drawer open clears and reloads the list.

After each successful page, write the counts back. The host repaints the heading. This call does not enter `apply` again:

```tsx
point.publishSignal('stats', { total: page.total, loaded: loadedCount });
```

To open word detail from a row, call `openCard` (§14.7). It opens the word-card drawer and leaves this list open. The library list drawer covers the word-card drawer. Closing the list leaves the word-card drawer open.

The shipped list is `src/views/vocab-detail-list/list.tsx`: cursor paging, `stats`, and `openCard`. The first page uses a full Loading block. Further pages use one small line. A first-page failure offers retry. A later-page failure retries at the bottom and keeps the rows already loaded.

### 14.7 Commands

`command` requires the second argument. Pass `undefined` when there is none. A name missing from the §14.2 command table throws `UNKNOWN_POINT_COMMAND`. A name the catalog lists but the host has not bound throws `POINT_COMMAND_UNBOUND`. Classic library and mistakes throw the first error for every command today.

| Point | Call | Result |
| --- | --- | --- |
| Word card | `command('play', text)` | A `Promise`. `text` is the string to speak. An empty string resolves without synthesis. The host picks the cache folder |
| Word card | `command('stop', undefined)` | Stops whatever is playing. Call it on unmount |
| Vocabulary library | `command('pickJsonFile', undefined)` | `Promise<File \| null>`. Cancel is `null`. A non-JSON file throws `accept`. Catch it |
| Vocabulary library | `command('openCard', lemma)` | `true` when the word-detail drawer opened. `lemma` is the word string. An empty word, or a disabled plugin whose id is `vocabDetail`, returns `false` |

Calling `openCard` again with the same word does not close it. The user closes it from outside the drawer, or with the same button on the word card.

```tsx
const opened = point.command('openCard', lemma) === true;
if (!opened) {
  api.ui?.showToast({ message: 'Enable word detail in the plugin center', type: 'info' });
}
```

`showToast` needs `ui:toast`. Do not call `command` when `point` is missing. Standalone preview can fall back to a hidden `<input type="file">`. Inside the host, use `pickJsonFile`.

Do not `new SpeechSynthesisUtterance` yourself. Standalone preview may speak from the fake `command`. Inside the host, `play` is what uses member TTS and the disk cache.

### 14.8 Styles, HTTP, and preview

Keep `import '@/styles.css'` as the first line of the entry. Tooltips and dialogs from the plugin's own components are retargeted into the plugin style realm. Another drawer around them nests inside the host drawer.

HTTP:

- Do not hard-code the backend origin, do not prefix `/api`, and do not attach a token. A 401 shows as failure plus retry.
- Lists use a cursor. Omitting `cursor` is the first page. Pass `nextCursor` back as a string. `null` means the end. A ref separates "not requested yet" from "already at the end", so an empty list does not request page one again.
- On failure, hold until the user retries, so a sentinel at the bottom of the viewport does not hammer a failing request.
- Reuse the in-flight `Promise` for the same word in a `Map`. Closing the drawer does not cancel it. The spinner follows `pending`, not the drawer.
- `GET /english-learning/vocab-detail/list` is registered before `GET /english-learning/vocab-detail`, or `list` is captured as a word. That order is the host's. The plugin only has to request the right path.

Standalone preview has no host-injected `api`. In the plugin's own router, pass a fake `point` through `mockApi`. `getContext` / `getPayload` return the fields §14.2 says this plugin reads. `subscribe` can return a no-op unsubscribe. Word detail's preview is `previewPoint` in `src/router/routes.tsx`. Preview shows layout. It does not show the button, drawer stacking, or the empty slot when the plugin is disabled. Check those on the host page.

### 14.9 It does not show up

Check in this order. Stop at the first failure.

1. The plugin dev server is up, and the registry `entry` opens in a browser.
2. `expose` matches the `vite.config.ts` key, and the dev server recompiled after the `exposes` edit.
3. The plugin center shows this row enabled. `true` in the file does nothing until the center refetches.
4. `injectRoute` is `false` and there is no `menu`. A new sidebar entry means `menu` is still set.
5. `host.surface` and `host.slot` match §14.2, including case. Do not use `drawer` on the classic library.
6. `permissions` includes `modules:point`. Refetch after changing permissions. If this plugin's `api.modules` has no `point`, this is the cause.
7. An action plugin shows an icon button first. The component is inside the drawer after the click. A toolbar plugin is the toolbar content, with no button.
8. The vocabulary `drawer` button sits beside the list heading, not on the library card. The card button is `library-card-action`.
9. "Missing modules:point" inside the drawer: permission or surface. "This row has no word": this page's payload uses a different key. Check §14.2.
10. `UNKNOWN_POINT_COMMAND` in the console: this surface does not have that command. Only the word card has `play`. Only the vocabulary library has `openCard`.

Opening the same word twice must not fire two requests. After the drawer closes, a button whose payload has `word` keeps spinning until the request finishes.

### 14.10 When the host project has to change

Mounting on a slot that already exists in §14.2 is the plugin repo plus the registry. Do not add a directory under `apps/frontend/src/federation/modules/`, and do not add `modules:<plugin id>` inside `buildModules`. A full page in the English-learning layout, its sidebar card, and speech do not use an extension point. The file list is chapter 15.

The host changes only for the cases below. The plugin still uses `modules:point` afterwards:

1. A new place to mount. Add a slot in `apps/frontend/src/federation/points/catalog.ts`, or add a point, and render a `HostPoint` on that page. An action slot sets `opens: 'some-drawer-slot'`, and the page also renders a `HostPoint` for that drawer slot. Otherwise the button opens a drawer with nowhere to mount the component.
2. A new payload or context field. The catalog does not define fields. Context comes from `usePointContext(pointId, data)`. Click payload comes from `<HostPoint payload={...} />`. The plugin can read only the keys those calls write.
3. A new piece of chrome state. Add the name to that point's `signals`, then subscribe on the page and paint it. The plugin can then `publishSignal`.
4. A new host action, such as another kind of speech or navigation. Add the name to that point's `commands`. If it does not close over page state, `bindPointCommand` in `points/command.ts`. If it needs the router or the current page, bind it in that page's effect and unbind on cleanup. The plugin then calls `command`.

The vocabulary list drawer puts counts in its title and skips the enter animation when detail was already open. Those two behaviors belong to the vocabulary library page. A new plugin on some other slot uses the shared drawer. Do not copy a second drawer component.

### 14.11 Acceptance

- With the plugin disabled, its button or toolbar block is absent and takes no blank space.
- Once enabled, the icon and drawer title come from the registry `icon` and `title`. The sidebar has no extra entry.
- The bridge has `api.modules.point`. An old bundle that only declared `modules:vocabDetail` does not.
- A toolbar plugin can read `getContext()` as soon as the page opens, and it updates when the words/sentences tab or the library changes.
- A button plugin opened before the remote finishes downloading already has the row fields in `getPayload`.
- Clicking the same button for the same word or sentence closes the drawer. Clicking another row replaces the body.
- The vocabulary list reloads when the library changes. It does not reload when the import drawer or a row drawer toggles, or when it writes `stats`.
- `openCard === true` opens word detail and leaves the list drawer open. A disabled `vocabDetail` returns `false`: toast only, no empty drawer.
- Import does not clear its target while detail is open. After detail closes, the import target is still there.
- A mistakes plugin does not appear on today's review. Two registry rows are required for both pages.
- A 401 shows failure and retry. The plugin does not attach a token.
- Opening the same word twice does not fire two requests. After the drawer closes, a button whose payload has `word` keeps spinning until the request finishes.

## 15. Which files a new plugin kind touches

Pick where the plugin shows up, then edit files. For the matching form, most plugins touch two places: the remote's expose, and `apps/backend/uploads/remotes/plugins-registry.json`. Host pages, the sidebar, and extension points are a closed set. Leave a file alone unless the table says to change it.

One plugin has one mount. If you set `layout`, do not also set `host`. Speech is the `ui:speech` permission. Do not spend a `surface` on it, and do not bind `play` for that plugin in `points/command.ts`.

### 15.1 Pick one form

| Form | Where the user sees it | Registry | Host source |
| --- | --- | --- | --- |
| A. Existing extension point | A slot that already exists on a word card, a library, mistakes, favorites, review, daily reading, or the reader | `injectRoute: false`, `host.surface`, `host.slot`, permission `modules:point` | No change. Fields and commands are chapter 14 |
| B. New extension point | A page that has no slot yet | Same as A | Yes. See §15.5 |
| C. Page-owned full screen | A page outside the registered layouts, embedded in a page the host already owns | `injectRoute: false`, no `host`, no `layout` | Yes: one static route in `router/routes.ts` and a `PluginHostPage`. An English-learning page, including one with a window, uses form E |
| D. Top-level menu | One item on the main app menu, outside the English-learning shell | `injectRoute: true` (the default) and `menu` | No change |
| E. English-learning layout page | One card on the English-learning sidebar. The page stays inside that layout. Sentence collect is this form. Learning notes is the same form plus a window | `layout: "english-learning"`, `injectRoute: false`, `areaMenu`. Add `popout` and `ui:window` for a window. See §15.2.1 | No change |

If both `injectRoute` and `layout` are true, the host keeps the layout route after startup. The top-level route does not remain.

### 15.2 Full page inside English learning

This plugin ships two things. Host source stays untouched:

1. A default-exported page component with props `{ api }`. Add its key under `exposes` in `vite.config.ts`. Import styles from the expose entry, as in chapter 7.
2. One registry row. The shape below is sentence collect as it ships. Replace `id`, `expose`, and `routePath`. `title` is the sidebar card title. `description` is the plugin center. The short lines on the card live in `areaMenu`. Do not reuse the long plugin-center description as the card copy.

```json
{
  "id": "englishCollect",
  "remoteName": "remotePlugins-englishCollect",
  "expose": "./EnglishCollect",
  "title": {
    "zh-CN": "英文收集",
    "en-US": "Collect sentences and passages"
  },
  "description": {
    "zh-CN": "收集自己的英文语句和短文，并为句子和单词填写中文释义。",
    "en-US": "Collect your own sentences and passages, and add Chinese glosses."
  },
  "routePath": "/english-learning/collect",
  "entry": "http://127.0.0.1:9008/mf-manifest.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "injectRoute": false,
  "layout": "english-learning",
  "areaMenu": {
    "area": "english-learning",
    "order": 20,
    "description": {
      "zh-CN": "短语、一句或一篇都行",
      "en-US": "A phrase, sentence, or passage"
    },
    "actionHint": {
      "zh-CN": "开始收集，或查看已经记下的",
      "en-US": "Start collecting, or open what you saved"
    },
    "actions": [
      {
        "label": { "zh-CN": "去收集", "en-US": "Go collect" },
        "to": "/english-learning/collect?view=compose"
      },
      {
        "label": { "zh-CN": "已收集", "en-US": "Collected" },
        "to": "/english-learning/collect?view=list"
      }
    ]
  },
  "permissions": ["ui:toast", "nav:subtree", "http:plugin-api", "ui:speech"],
  "preload": "route",
  "enabled": true,
  "trust": "first-party"
}
```

Path rules:

- `layout` may only be `english-learning` today. Any other id logs `[federation] unknown layout` once and mounts nowhere.
- `routePath` must continue past `/english-learning/`, for example `/english-learning/collect`. `/english-learning` would take the layout home and is dropped. `/english-learning-extra/a` does not match and is dropped.
- The host inserts that relative path as a child of the English-learning layout. Do not add the same path again in `apps/frontend/src/router/routes.ts`.
- `areaMenu.area` is `english-learning`. Each `actions[].to` must equal this plugin's `routePath`, or start with that path plus `?`, `#`, or `/`. A `to` of `/chat` is not shown and does not navigate.
- An omitted or empty `actions` list makes the card link `title` to `routePath`.
- `areaMenu.order` sorts the card. Smaller comes first. Omitted means 100. The plugin center reads the first of `menu.order`, `host.order`, and `areaMenu.order`. A top-level menu uses `menu.order`, an extension point uses `host.order`, and a layout page uses `areaMenu.order`. Do not add `menu` or `host` only to get a sort key.
- The icon is `areaMenu.icon`, then `host.icon`, and the value is an SVG URL. Uploading an icon in the plugin center writes `icon` on each of `menu`, `host`, and `areaMenu` that already exists. It does not create `menu` or `host`. With neither, the card shows a puzzle icon. Every card of this kind uses the host's fixed cyan gradient. The registry cannot pass a color class.
- The sidebar key is `plugin:<id>`. `id` is 1 to 64 characters of letters, digits, underscore, or hyphen. Before the first drag, cards in the same area follow `areaMenu.order`. After a drag, the account order wins, and changing `order` does not move a saved card. Disabling and enabling it again appends it again.
- Delisting keeps the route. The original URL shows the delisted message, not a 404.

To speak, add `ui:speech` and call `api.speech`. Without that permission `api.speech` is `undefined`. Fall back to `speechSynthesis` in the remote.

```ts
await api.speech?.speak({
  text,
  onAwaiting: (waiting) => setLoading(waiting),
  isActive: () => stillPlaying(),
});

await api.speech?.speak({
  text,
  mode: 'article',
  onSentence: (sentence) => mark(sentence),
  onAwaiting: (waiting) => setLoading(waiting),
  isActive: () => stillPlaying(),
});

api.speech?.pause();
const stayed = api.speech?.resume();
api.speech?.stop();
```

- Omitting `mode` speaks one utterance. The cache folder is fixed at `plugin_speech`. The cache title is the first 80 characters. A plugin cannot choose the vocab or reading folders.
- `mode: 'article'` calls `onSentence` with that sentence's text. The early tick is skipped.
- `pause` pauses the media. The `speak` promise stays pending. `resume` returns `false` when there is nothing soft-paused to continue, and the caller starts again.
- `stop` stops whatever the host is playing, including audio from another page.

`onSentence` is a function and cannot cross an iframe `postMessage`. A `trust: "untrusted"` plugin must not depend on these callbacks.

### 15.2.1 Add a window on the same row

Learning notes has moved off the host's static route and onto this row. Compared with sentence collect, the registry adds `popout` and the `ui:window` permission, and one `areaMenu.actions` item sets `"popout": true` and omits `to`. The host does not change `routes.ts` or `EnglishSidebar.tsx`.

The page and the window use two injector keys, so both can live on one registry row. The page uses the plugin id and mounts inside the English-learning layout. The window uses `popout:<id>` and mounts outside that layout. `popout.path` must differ from `routePath`. `/english-learning/notes/popout` sits under the English-learning URL and is still a route outside the shell.

```json
{
  "id": "learningNotes",
  "remoteName": "remotePlugins-learningNotes",
  "expose": "./LearningNotes",
  "title": { "zh-CN": "学习笔记", "en-US": "Learning notes" },
  "routePath": "/english-learning/notes",
  "entry": "http://127.0.0.1:9008/mf-manifest.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "injectRoute": false,
  "layout": "english-learning",
  "areaMenu": {
    "area": "english-learning",
    "order": 10,
    "description": {
      "zh-CN": "用插件记录学习收获",
      "en-US": "Capture learning notes via MF plugin demo"
    },
    "actionHint": {
      "zh-CN": "在当前页面打开笔记，或独立窗口",
      "en-US": "Open notes on this page, or in a separate window"
    },
    "actions": [
      {
        "label": { "zh-CN": "打开学习笔记", "en-US": "Open study notes" },
        "to": "/english-learning/notes"
      },
      {
        "label": { "zh-CN": "独立窗口打开", "en-US": "Open in window" },
        "popout": true
      }
    ]
  },
  "popout": {
    "path": "/english-learning/notes/popout",
    "label": "learning-notes-popout",
    "title": "学习笔记",
    "width": 942,
    "height": 664,
    "minWidth": 720,
    "minHeight": 510
  },
  "permissions": ["ui:toast", "nav:subtree", "http:plugin-api", "ui:window"],
  "preload": "route",
  "enabled": true,
  "trust": "first-party"
}
```

The sidebar key is `plugin:learningNotes`. The card uses the same gradient as every other plugin card, including sentence collect. A previously saved order key `notes` is no longer recognized, so the card shows at the end until the user drags it once.

Opening the window, saving on close, and syncing across windows are chapter 16. `trust` must be `first-party`. Refetch the registry in the plugin center after editing it. An old cached row without `layout` makes the page URL 404.

### 15.3 Top-level menu

Expose the remote as usual. Set `menu`. Omit `injectRoute` or set it true. Do not set `layout` or `host`.

```json
{
  "id": "myPlayer",
  "remoteName": "myPlayer",
  "expose": "./App",
  "title": { "zh-CN": "播放器", "en-US": "Player" },
  "routePath": "/my-player",
  "entry": "http://127.0.0.1:9008/mf-manifest.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "menu": { "order": 100, "icon": "https://example.com/icon.svg" },
  "permissions": ["ui:toast", "nav:subtree"],
  "preload": "route",
  "enabled": true,
  "trust": "first-party"
}
```

On startup the host adds this route under the main layout. The URL is `routePath`. It is not inside the English-learning layout, and the English sidebar does not grow a `plugin:<id>` card. Omitting `menu` keeps the route and skips the left menu.

### 15.4 An existing extension point

`host.surface` and `host.slot` must already be in the §14.2 table. Include `modules:point`, set `injectRoute: false`, and omit `menu` and `layout`. The component reads `api.modules.point`. Files, payload fields, and commands are chapter 14. Host source does not change.

`play` / `stop` already bound on the word card and the daily-reading article stay extension-point commands in the host. A new plugin that needs speech uses `api.speech` from §15.2. Do not add commands on a point such as `english.collect`.

### 15.5 Host files, only when you must

| You need | Change | Leave alone |
| --- | --- | --- |
| Another English-learning page, its sidebar card, or speech on that page | The remote, plus registry `layout`, `areaMenu`, and `ui:speech` | `router/routes.ts`, `EnglishSidebar.tsx`, `points/catalog.ts`, `points/command.ts` |
| A new layout id, for example a full page inside the ebook shell | Add one line to `LAYOUTS` in `apps/frontend/src/federation/runtime/layoutRoutes.ts`. The value is that layout route's `path`, and that route is already a child of the main layout | Do not infer the layout from a path prefix. `/english-learning/notes/popout` sits under the English-learning URL and is still injected from `popout`, outside the shell. It is not form C |
| A product-area sidebar that is not English learning | That area's page calls `useAreaPlugins(area)` and draws its own cards. Set `areaMenu.area` to the same area | `packages/federation-kit/src/enabled/areaMenu.ts` stays as it is. The `plugin:` order store belongs to the English-learning sidebar and does not appear in other areas |
| A new slot, or a point the page does not have | Add the point or slot in `apps/frontend/src/federation/points/catalog.ts` and render `HostPoint` on the page. An action slot sets `opens`, and the page also renders the drawer slot's `HostPoint`. Fields come from `usePointContext` and `<HostPoint payload>`. Commands with no page closure go in `points/command.ts`. Commands that close over the page bind in that page's effect | Do not add a directory under `federation/modules/`, and do not add `modules:<plugin id>` |
| An English-learning page plus a window, as learning notes has | The remote, plus registry `layout`, `areaMenu`, `popout`, and `ui:window`. The plugin calls only `api.window`. See chapter 16 | `router/routes.ts` and `EnglishSidebar.tsx`. Do not add `federation/modules/<plugin id>` or `modules:<plugin id>` |
| A host-owned English-learning sidebar card, not a plugin | Add the same key to `apps/frontend/src/views/englishLearning/sidebar/cardKeys.ts` and `apps/backend/src/services/english-learning/english-learning-sidebar-card.constants.ts`, and register the node in the sidebar `cardNodes` | Do not put `plugin:` keys in those two lists. The server appends missing host keys only. The order DTO is an array of strings |

An unknown layout, a child path that does not match, and a `to` outside the plugin route are skipped quietly. If the plugin center shows it enabled and the page does not, check those three, then refetch the registry.

### 15.6 Where the registry lives

The file is `apps/backend/uploads/remotes/plugins-registry.json`. Saving from the plugin center writes the same file. The host force-fetches it on startup. After a local edit, refetch in the plugin center and enable the row.

Permissions live in the registry and are merged by an admin. The plugin binary cannot grant itself `ui:speech` or `modules:point`.

The sidebar-order API keeps well-formed `plugin:<id>` keys and still appends missing host keys. It does not read the registry, so it does not invent plugin keys that were never saved. The English-learning sidebar appends those in memory until the user drags once.

### 15.7 Acceptance

- The new registry `id` does not appear in host source. Once enabled, the English-learning sidebar shows the card, the opened URL is `/english-learning/<child>`, and the page stays inside the English-learning layout.
- `layout` set to `ebook` logs one unknown-layout warning and shows nothing in the sidebar or the router.
- Delist: the card disappears. The original URL shows the delisted message, not a 404.
- An `actions[].to` of `/chat` is not rendered.
- Without `ui:speech`, `api.speech` is `undefined`. With it, an utterance caches under `plugin_speech`, and an article reports each sentence as text.
- Drag the plugin card between host cards and refresh: the position remains. Disable and enable a plugin that was never dragged: it returns at the end.
- Word-card playback and top-level `injectRoute` plugins keep their existing behavior. Check the learning-notes window against chapter 16: the main page opens the window, close runs the save callback, and the other window receives the `type`.

## 16. Add a plugin with its own window

This chapter is how a first-party plugin keeps a page inside the host and also opens one separate window. Learning notes already ships this way. Copy the registry row and the component below, replace `studyBoard` with your id, and replace the draft field with your own data.

The host opens the window, draws the window chrome, waits for save on close, and delivers messages to the other window. The plugin owns the button, the content to save, and the message `type`. Do not add `modules/<plugin id>` for this, and do not declare `modules:learningNotes`. That permission is no longer wired, so the object is never there.

### 16.1 What you ship, what the host ships

You ship three things:

1. One default-exported page component. The main page and the window load the same expose.
2. One registry row: `trust` is `first-party`, `permissions` includes `ui:window`, and `popout` is set. `popout.path` and `routePath` are two different in-app paths.
3. Calls only on `api.window`. If that object is missing, do not render "Open window".

The host already does the rest. Do not rebuild it in the plugin:

- It injects a route outside the app shell at `popout.path`, with the same `pluginId`. That window has no English-learning sidebar.
- On desktop, closing the window runs every `registerBeforeClose` callback, then closes. Closing a browser child window does not run those callbacks.
- The sync channel is `dnhyxc-<plugin id>-sync-v1`. Do not open your own `BroadcastChannel`.
- `publish` has its `windowId` overwritten by the host.

`api.window` is `undefined` unless all of these hold: `trust` is `first-party`, `ui:window` is listed, and `popout` has a legal path and label. `partner`, `untrusted`, and iframe plugins do not receive it even if they list the permission.

### 16.2 Registry

Learning notes uses this shape. The row below is a copyable "study board":

```json
{
  "id": "studyBoard",
  "remoteName": "remotePlugins-studyBoard",
  "expose": "./StudyBoard",
  "title": { "zh-CN": "学习看板", "en-US": "Study board" },
  "description": {
    "zh-CN": "在主页面和独立窗里编辑同一份草稿。",
    "en-US": "Edit one draft in the page and in its own window."
  },
  "routePath": "/english-learning/study-board",
  "entry": "http://127.0.0.1:9008/mf-manifest.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "injectRoute": false,
  "layout": "english-learning",
  "areaMenu": {
    "area": "english-learning",
    "order": 30,
    "actions": [
      {
        "label": { "zh-CN": "打开", "en-US": "Open" },
        "to": "/english-learning/study-board"
      },
      {
        "label": { "zh-CN": "独立打开", "en-US": "Open window" },
        "popout": true
      }
    ]
  },
  "popout": {
    "path": "/english-learning/study-board/popout",
    "label": "study-board-popout",
    "title": "学习看板",
    "width": 942,
    "height": 664,
    "minWidth": 720,
    "minHeight": 510
  },
  "permissions": ["ui:toast", "nav:subtree", "http:plugin-api", "ui:window"],
  "preload": "route",
  "enabled": true,
  "trust": "first-party"
}
```

The shipped learning-notes row uses the same fields: `layout` is `english-learning`, `routePath` is `/english-learning/notes`, `popout.path` is `/english-learning/notes/popout`, `popout.label` is `learning-notes-popout`, and permissions include `ui:window`. The sidebar card comes from `areaMenu`, with key `plugin:learningNotes`. There is no `host`, no `modules:learningNotes`, and no static `/english-learning/notes` route in the host.

A form E `areaMenu` can open the window from a card button:

```json
"actions": [
  {
    "label": { "zh-CN": "独立打开", "en-US": "Open window" },
    "popout": true
  }
]
```

When `"popout": true`, omit `to`. That action can sit on a plugin that also sets `layout`. The layout route is injected under the plugin id, and the window route under `popout:<id>`, so they do not replace each other. The learning-notes sidebar button is this `areaMenu` action. The button inside the plugin page still calls `win.open()` below.

### 16.3 Types

The `HostBridgeProps` in §5.1 already includes `api.window`. You define the extra message fields. The host only requires a string `type`. Learning notes uses `selection`, `draft`, `saved`, `deleted`, `list-changed`, `request-state`, and `state-snapshot`. A new plugin picks its own names.

```typescript
type BoardMsg = {
  type: string;
  windowId?: string;
  text?: string;
};
```

### 16.4 Page: open, handoff, save, sync

`src/views/study-board/index.tsx`. The close callback must read the latest text from a ref. Putting `text` in the effect dependencies re-registers the callback on every keystroke.

```tsx
import { useEffect, useRef, useState } from 'react';
import type { HostBridgeProps } from '@/types/host';

type BoardMsg = {
  type: string;
  windowId?: string;
  text?: string;
};

export default function StudyBoard({ api }: HostBridgeProps) {
  const win = api.window;
  const [text, setText] = useState('');
  const textRef = useRef(text);
  textRef.current = text;

  useEffect(() => {
    if (!win) return;
    const localId = win.getWindowId();
    const offSync = win.sync.subscribe((msg: BoardMsg) => {
      if (msg.windowId === localId) return;
      if (msg.type === 'draft' && typeof msg.text === 'string') setText(msg.text);
      if (msg.type === 'saved' && typeof msg.text === 'string') setText(msg.text);
    });
    const handoff = win.consumeHandoff();
    if (handoff) setText(handoff);
    const offClose = win.isPopout()
      ? win.registerBeforeClose(async () => {
          const latest = textRef.current;
          await api.http?.put('/plugin-api/study-board', { text: latest });
          win.sync.publish({ type: 'saved', text: latest });
        })
      : undefined;
    return () => {
      offSync();
      offClose?.();
    };
  }, [api.http, win]);

  if (!win) return <p>This plugin has no window. Check trust, ui:window, and popout.</p>;

  return (
    <section>
      {win.isPopout() ? null : (
        <button type="button" onClick={() => void win.open({ handoff: textRef.current })}>
          Open window
        </button>
      )}
      <textarea
        value={text}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          win.sync.publish({ type: 'draft', text: next });
        }}
      />
    </section>
  );
}
```

What each method does:

- `isPopout()` is true when the current URL is `popout.path`. Do not render "Open window" there.
- `open({ handoff })` opens or focuses the window using the registry label, title, and size. `handoff` becomes `?handoff=` on the child URL. Omit it to open the window alone.
- `consumeHandoff()` reads the `handoff` query and removes it from the address bar, then reads this window's `sessionStorage` key `dnhyxc_popout_handoff_<plugin id>`. The value is deleted after the read. Call it once on mount. `sessionStorage` is not shared across windows, so `open` puts the value on the query string.
- `getWindowId()` is this window's id. Compare it inside `subscribe` and ignore messages you just published.
- `sync.publish({ type, ... })` drops the message when `type` is empty. Every other field is yours. The host sets `windowId`.
- `registerBeforeClose(fn)` should be registered only when `isPopout()` is true. The return value unregisters it. `fn` may be async. Desktop waits for it. Handle a failed save inside `fn`; the host still closes the window.

Standalone preview has no host, so `api.window` is missing. Add a no-op in `src/utils/mockHost.ts` so the preview can render the button:

```typescript
window: {
  isPopout: () => false,
  getWindowId: () => 'preview',
  open: async () => {},
  consumeHandoff: () => null,
  registerBeforeClose: () => () => {},
  sync: {
    publish: () => {},
    subscribe: () => () => {},
  },
},
```

### 16.5 Expose

The host loads the expose and does not run `main.tsx`. Import styles from the entry, as in chapter 7.

```tsx
// src/index.ts
import '@/styles.css';
import StudyBoard from './views/study-board';

export default StudyBoard;
```

Add `"./StudyBoard": "./src/index.ts"` under `exposes` in `vite.config.ts`. `remoteName` matches the federation `name`.

### 16.6 Where the main page mounts

Do not add the window path to `routes.ts`. Pick the main page from chapter 15:

- An English-learning page plus a window, like learning notes: form E. Set `layout: "english-learning"`, `areaMenu`, `popout`, and `ui:window`. `syncLayoutRoutes` injects the page, and `popout.path` injects the window. Do not add either path to `routes.ts`.
- A top-level menu page: form D, `injectRoute: true` plus `menu`. Keep a separate `popout.path`. With no `layout`, the window route is still injected.

The same expose mounts once on the main page and once in the window. Use `isPopout()` to hide the button, and `sync` to keep the text together.

### 16.7 Field limits

A bad value leaves `api.window` undefined, and the window does not open.

- `id`: 1 to 64 characters of letters, digits, underscore, or hyphen.
- `popout.label`: 1 to 64 characters of lowercase letters, digits, or hyphen. Learning notes uses `learning-notes-popout`.
- `popout.path`: an in-app path starting with `/`. It must not start with `//` and must not contain `..`, `?`, or `#`. It must differ from `routePath`.
- `width` is clamped to 480–1600 and `height` to 360–1200. `minWidth` / `minHeight` default to the width and height, then clamp to that same range without exceeding them.
- `title` defaults to `label` and is cut at 80 characters.
- An admin writes the permission, `popout`, and `trust` into the registry. The plugin binary cannot grant itself `ui:window`.

### 16.8 Acceptance

- Without `ui:window`, or with `trust` set to `partner`, `api.window` is `undefined` and the page has no "Open window" button.
- `popout.path` set to `https://example.com` also leaves `api.window` undefined.
- "Open window" on the main page opens a desktop window whose title and size match the registry. The window shows the same plugin and has no "Open window" button. A second click focuses that window.
- Editing the draft on the main page updates the window. Closing the window on desktop finishes the save inside `registerBeforeClose`, and the main page receives `type: "saved"`.
- After `open({ handoff: "some-id" })`, `consumeHandoff()` in the window returns that string, and `handoff` is gone from the address bar.
- With both `layout: "english-learning"` and `popout`, `/english-learning/study-board` opens inside the English-learning layout, and `/english-learning/study-board/popout` opens the same plugin outside that layout. Neither path is a static route in `routes.ts`.
