# Trusted React sub-app

This chapter uses the fictional project `atelier-react` to take you from an empty directory to a full-page React sub-app that can be opened from the main-site global sidebar.

When you finish, you will have:

- Standalone preview at local `http://127.0.0.1:9100`
- Build output that includes `mf-manifest.json` and `remoteEntry.js`
- Main-site route `/atelier-react-lab` that can load the page
- A page that can read theme and language, and can call the host Toast

## 1. Create the project

```bash
pnpm create vite atelier-react --template react-ts
cd atelier-react
pnpm add react react-dom
pnpm add -D vite @vitejs/plugin-react @module-federation/vite @tailwindcss/vite tailwindcss typescript
```

`package.json` should keep at least:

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

Use React and React DOM 19, and keep the same major version as the main site. The host shares `react` and `react-dom` as singletons.

## 2. Configure Vite and Module Federation

Create `vite.config.ts`:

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
  // For production builds, change this to your static asset origin
  const origin = env.VITE_REMOTE_PUBLIC_ORIGIN || devOrigin;

  return {
    base: `${origin}/`,
    plugins: [
      react({
        // Send the dev HMR script back to the main-site page, instead of refreshing only on 9100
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

What these fields mean:

| Config | Description |
| --- | --- |
| `federation.name` | MF remote name. It may differ from the manifest `remoteName`, because the host loads from the manifest at `entry`. Still keep them the same to reduce debugging cost. |
| `filename` | Fixed as `remoteEntry.js`. |
| `manifest: true` | Generate `mf-manifest.json`. Manifest `entry` must point to it. |
| `exposes['./App']` | Must match the manifest `expose`. |
| `shared.react` / `shared['react-dom']` | Must be singleton; otherwise hooks will break. |
| `server.cors` and `Access-Control-Allow-Origin` | The main-site page must fetch modules from 9100, so this must be open. |
| `strictPort` | Fail immediately if the port is taken, so the manifest is not still pointing at 9100 while the server runs on another port. |

## 3. Prepare host types and styles

`src/types/host.ts`: copy `HostBridgeProps` from chapter 4.

`src/styles.css`:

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

After embedding in the main site, the host sends theme variables into the plugin scope. In standalone preview those variables may not exist, so write fallbacks.

## 4. Write the expose entry

`src/App.tsx`:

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
  // Module is loaded; the page is not mounted yet. Suitable for one-time subscriptions or prefetch.
  console.info('[atelier-react] activate', api.locale, api.theme);
};

App.deactivate = () => {
  console.info('[atelier-react] deactivate');
};

export default App;
```

`src/index.ts`:

```ts
import './styles.css';
export { default } from './App';
```

Key points:

- Styles must be imported in the expose entry. The host does not run `src/main.tsx`.
- Attach `activate` on `default`, or change it to `export async function activate`. The host accepts both; named export takes priority.
- If `ui:toast` is not declared, `api.ui` is `undefined`, so write `api.ui?.showToast`.

## 5. Standalone preview

The host does not run `main.tsx`, but local development needs it. Let preview use a mock bridge:

`src/previewBridge.ts`:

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

`src/main.tsx`:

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

## 6. Verify Remote output locally

```bash
pnpm dev
```

Open in the browser:

- `http://127.0.0.1:9100/` should show the standalone preview page
- `http://127.0.0.1:9100/mf-manifest.json` should return JSON and show expose `./App`

Then run `pnpm build` and confirm `dist/mf-manifest.json` exists.

## 7. Write the main-site manifest and list the plugin

Append the following entry to the `plugins` array in the main-site `plugins-registry.json`, save, refresh the main site, then go to the plugin center and enable `atelierReactLab` for the current account.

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

Then:

1. The global sidebar should show “工作台样式页”.
2. After clicking, the address should be `/atelier-react-lab`.
3. Switch the main site between light/dark and Chinese/English; page text and `api.theme` should follow.
4. Click Toast; a main-site notice should appear, not a browser `alert`. Only standalone preview uses the mock.

## 8. Places you will usually change next

- Replace the single page with your own business UI, but still keep `default` receiving `{ api, plugin }`.
- When you need to call main-site APIs, add `http:plugin-api` to the manifest, then use `api.http.get/post`.
- When you need to navigate to a child path inside the app, add `nav:subtree`, and the target address must start with `/atelier-react-lab`.
- If overlays or dropdowns portal to `document.body`, the host will try to pull them into the plugin scope. Still keep overlay roots inside the plugin tree to reduce style leakage.
- To exchange a live payload with the main site by channel name, add `event:channel` and a non-empty `host.channels` list to the manifest, then call `api.channel.on` / `set` / `get`. A trusted React `default` receives `{ api, plugin }`; do not read the channel from `bridge`. A trusted React Remote reads and writes synchronously. The steps are in [Host and sub-app channels](./15-主子全局通道.md).

## 9. Common failures

| Symptom | Cause |
| --- | --- |
| Main site reports expose missing default export | `src/index.ts` has no `export default` |
| Manifest save fails with a hostApiRange message | `hostApiRange` does not cover `1.0.0` |
| Browser CORS failure | 9100 does not have CORS enabled, or the main site is not accessed from an allowed origin |
| Page is blank, standalone preview works | The expose entry did not import styles, or the component throws immediately when `api` is missing |
| Sidebar has no entry | `menu` was not written, or the current account has not listed that `id` |
| Two plugins overwrite each other | Same `remoteName` but different `entry` |
