# React 可信子应用

本章用虚拟项目 `atelier-react`，带你从空目录做到能在主站全局侧栏打开的整页 React 子应用。

做完后你将得到：

- 本地 `http://127.0.0.1:9100` 可独立预览
- 构建产物含 `mf-manifest.json` 与 `remoteEntry.js`
- 主站路由 `/atelier-react-lab` 能加载该页
- 页面能读主题、语言，并能调用宿主 Toast

## 1. 创建项目

```bash
pnpm create vite atelier-react --template react-ts
cd atelier-react
pnpm add react react-dom
pnpm add -D vite @vitejs/plugin-react @module-federation/vite @tailwindcss/vite tailwindcss typescript
```

`package.json` 至少保留：

```json
{
  "name": "@atelier/atelier-react",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  }
}
```

React 与 React DOM 使用 19，并与主站保持同一大版本。宿主会把 `react`、`react-dom` 做成单例共享。

## 2. 配置 Vite 与 Module Federation

新建 `vite.config.ts`：

```ts
import path from 'node:path';
import { federation } from '@module-federation/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const host = '127.0.0.1';
const port = 9100;
const devOrigin = `http://${host}:${port}`;

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // 生产构建时改成你的静态资源域名
  const origin = env.VITE_REMOTE_PUBLIC_ORIGIN || devOrigin;

  return {
    base: `${origin}/`,
    plugins: [
      react({
        // 让开发态热更新脚本回到主站页面，而不是只在 9100 自己刷新
        reactRefreshHost: env.VITE_REACT_REFRESH_HOST || 'http://127.0.0.1:9002',
      }),
      tailwindcss(),
      federation({
        name: 'atelierReact',
        filename: 'remoteEntry.js',
        manifest: true,
        exposes: {
          './App': './src/index.ts',
        },
        shared: {
          react: { singleton: true, requiredVersion: '^19.1.0' },
          'react-dom': { singleton: true, requiredVersion: '^19.1.0' },
        },
        hostInitInjectLocation: 'entry',
        dts: false,
        dev: { remoteHmr: true },
      }),
    ],
    resolve: {
      alias: { '@': path.resolve(__dirname, 'src') },
    },
    optimizeDeps: {
      exclude: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client'],
    },
    server: {
      host,
      port,
      strictPort: true,
      origin: devOrigin,
      cors: true,
      headers: { 'Access-Control-Allow-Origin': '*' },
    },
    preview: {
      host,
      port,
      strictPort: true,
      cors: true,
    },
    build: {
      target: 'esnext',
      modulePreload: false,
      minify: false,
    },
  };
});
```

这些字段的含义：

| 配置 | 说明 |
| --- | --- |
| `federation.name` | MF 远程名。可以和清单 `remoteName` 不同，因为宿主是按 `entry` 这份 manifest 加载的。仍建议两者保持一致，减少排查成本。 |
| `filename` | 固定 `remoteEntry.js`。 |
| `manifest: true` | 生成 `mf-manifest.json`。清单 `entry` 必须指向它。 |
| `exposes['./App']` | 必须与清单 `expose` 一致。 |
| `shared.react` / `shared['react-dom']` | 必须 singleton，否则 hooks 会错乱。 |
| `server.cors` 与 `Access-Control-Allow-Origin` | 主站页面要从 9100 拉模块，必须放开。 |
| `strictPort` | 端口被占用时直接失败，避免清单还指着 9100、服务却跑到别的端口。 |

## 3. 准备宿主类型和样式

`src/types/host.ts`：复制第 4 章的 `HostBridgeProps`。

`src/styles.css`：

```css
@import "tailwindcss";

html, body, #root {
  height: 100%;
}

.atelier-page {
  min-height: 100%;
  padding: 24px;
  background: var(--theme-background, #fff);
  color: var(--theme-textcolor, #111);
}
```

嵌入主站后，宿主会把主题变量送进插件作用域。独立预览时这些变量可能不存在，所以要写回退值。

## 4. 编写 expose 入口

`src/App.tsx`：

```tsx
import { useEffect, useState } from 'react';
import type { HostBridgeProps } from './types/host';
import './styles.css';

function App({ api, plugin }: HostBridgeProps) {
  const [locale, setLocale] = useState(api.locale);

  useEffect(() => {
    const onLocale = (next?: unknown) => {
      if (next === 'zh-CN' || next === 'en-US') setLocale(next);
    };
    api.event.on('locale', onLocale);
    return () => api.event.off('locale', onLocale);
  }, [api.event]);

  return (
    <div className="atelier-page" data-theme={api.theme}>
      <h1>{locale === 'en-US' ? 'Atelier React Lab' : '工作台样式页'}</h1>
      <p>
        {plugin.id} · {plugin.version} · {api.theme} · {locale}
      </p>
      <button
        type="button"
        onClick={() =>
          api.ui?.showToast({
            type: 'success',
            message: locale === 'en-US' ? 'Host toast works' : '宿主 Toast 可用',
          })
        }
      >
        Toast
      </button>
    </div>
  );
}

App.activate = async (api: HostBridgeProps['api']) => {
  // 模块已加载、页面尚未挂上。适合做一次性订阅或预取。
  console.info('[atelier-react] activate', api.locale, api.theme);
};

App.deactivate = () => {
  console.info('[atelier-react] deactivate');
};

export default App;
```

`src/index.ts`：

```ts
import './styles.css';
export { default } from './App';
```

要点：

- 样式必须在 expose 入口引入。宿主不会跑 `src/main.tsx`。
- `activate` 挂在 `default` 上，或改成 `export async function activate`。两种宿主都认，named export 优先。
- 未声明 `ui:toast` 时 `api.ui` 为 `undefined`，所以要写 `api.ui?.showToast`。

## 5. 独立预览

宿主不会执行 `main.tsx`，但你本地开发需要它。让预览走 mock bridge：

`src/previewBridge.ts`：

```ts
import type { HostBridgeProps } from './types/host';

export const previewBridge: HostBridgeProps = {
  plugin: { id: 'atelierReactLab', version: '1.0.0', routePath: '/atelier-react-lab' },
  api: {
    theme: 'light',
    locale: 'zh-CN',
    event: { on: () => undefined, off: () => undefined, emit: () => undefined },
    ui: {
      showToast: ({ message }) => window.alert(message),
    },
    navigate: (to) => {
      window.location.assign(to);
    },
  },
};
```

`src/main.tsx`：

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { previewBridge } from './previewBridge';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App {...previewBridge} />
  </StrictMode>,
);
```

## 6. 本地验证 Remote 产物

```bash
pnpm dev
```

浏览器打开：

- `http://127.0.0.1:9100/` 应看到独立预览页
- `http://127.0.0.1:9100/mf-manifest.json` 应返回 JSON，且能看到 expose `./App`

再执行 `pnpm build`，确认 `dist/mf-manifest.json` 存在。

## 7. 写入主站清单并上架

把下面这一条追加进主站 `plugins-registry.json` 的 `plugins` 数组，保存后刷新主站，再到插件中心为当前账号打开 `atelierReactLab`。

```json
{
  "id": "atelierReactLab",
  "remoteName": "atelierReact",
  "expose": "./App",
  "framework": "react",
  "title": { "zh-CN": "工作台样式页", "en-US": "Atelier style page" },
  "description": {
    "zh-CN": "React 整页子应用，验证主题、语言和 Toast。",
    "en-US": "React full-page remote for theme, locale, and toast."
  },
  "routePath": "/atelier-react-lab",
  "entry": "http://127.0.0.1:9100/mf-manifest.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "injectRoute": true,
  "menu": { "order": 40, "icon": "Puzzle" },
  "permissions": ["ui:toast", "nav:subtree"],
  "preload": "route",
  "enabled": true,
  "trust": "first-party"
}
```

然后：

1. 全局侧栏应出现「工作台样式页」。
2. 点击后地址为 `/atelier-react-lab`。
3. 切换主站深浅色、中英文，页面文字和 `api.theme` 应跟着变。
4. 点 Toast，应出现主站提示，而不是浏览器 `alert`。独立预览才会走 mock。

## 8. 你接下来通常会改的地方

- 把单页换成自己的业务界面，但仍保持 `default` 接收 `{ api, plugin }`。
- 需要请求主站接口时，给清单加上 `http:plugin-api`，再用 `api.http.get/post`。
- 需要在应用内跳到子路径时，加上 `nav:subtree`，并且目标地址必须以 `/atelier-react-lab` 开头。
- 弹层、下拉如果 portal 到 `document.body`，宿主会尝试把它们收进插件作用域。仍建议弹层根节点留在插件树内，减少样式泄漏。
- 要和主站按通道名交换当场载荷时，清单加上 `event:channel` 和非空 `host.channels`，再调 `api.channel.on` / `set` / `get`。可信 React 的 `default` 收到 `{ api, plugin }`，不要从 `bridge` 上取通道。可信 React 的读写是同步的。接法见 [主子全局通道](./15-主子全局通道.md)。

## 9. 常见失败

| 现象 | 原因 |
| --- | --- |
| 主站提示 expose missing default export | `src/index.ts` 没有 `export default` |
| 清单保存失败，提示 hostApiRange | `hostApiRange` 没覆盖 `1.0.0` |
| 浏览器跨域失败 | 9100 没开 CORS，或主站不是从允许的来源访问 |
| 页面是空白，独立预览正常 | expose 入口没引入样式，或组件在缺少 `api` 时直接抛错 |
| 侧栏没有入口 | 没写 `menu`，或当前账号没有上架该 `id` |
| 两个插件互相覆盖 | `remoteName` 相同但 `entry` 不同 |
