# Untrusted iframe sub-app

When page code cannot enter the main site's JS environment, use `trust: "untrusted"`. The host does not load your Module Federation bundle; it only renders a sandboxed iframe.

Fictional project: `atelier-sandbox`, port `9112`, main-site route `/atelier-sandbox`.

## 1. How it differs from a trusted Remote

| Item | Trusted Remote | Untrusted iframe |
| --- | --- | --- |
| Build | Requires MF and `mf-manifest.json` | A regular Vite SPA is enough |
| Host loading | `loadRemote` + `activate` | Only sets the iframe `src` |
| Styles | The host applies scoped isolation | The iframe itself consumes `appearance` |
| `api` | Passed in directly as props | Can only call host-executed methods through `postMessage` RPC |
| Standalone window | Official plugins can request it | Unavailable |
| `hostApiRange` | Validated at load time | Skipped during validation, but still recommended to fill in |

The iframe `sandbox` is `allow-scripts allow-same-origin allow-forms allow-popups`.

## 2. Create a regular frontend project

```bash
pnpm create vite atelier-sandbox --template react-ts
cd atelier-sandbox
pnpm add -D @tailwindcss/vite tailwindcss
```

`vite.config.ts` does not need federation:

```ts
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  server: {
    host: '127.0.0.1',
    port: 9112,
    strictPort: true,
    cors: true,
    headers: { 'Access-Control-Allow-Origin': '*' },
  },
  preview: { host: '127.0.0.1', port: 9112, strictPort: true, cors: true },
});
```

## 3. Implement the handshake client

The channel name must match the main site: `dnhyxc-mf-iframe`.

Protocol order:

1. The iframe sends `{ channel, type: 'ready', pluginId }` to `window.parent`. It can retry every 400ms; about 25 attempts at most is recommended.
2. The host replies `{ channel, type: 'init', theme, locale, plugin, appearance? }`.
3. After that, the host may continue to push `{ type: 'locale', locale }` and `{ type: 'appearance', appearance }`.
4. When the iframe calls a host capability, it sends `{ type: 'rpc', id, method, args }`.
5. The host replies `{ type: 'rpc-result', id, ok, value }` or `{ ok: false, error }`.

Full handshake, RPC, and host-push sequence:

```mermaid
sequenceDiagram
    participant I as iframe app (iframeHostClient)
    participant P as Host parent window (attachIframeBridge)

    I->>P: { channel, type: 'ready', pluginId }, retry about every 400ms
    P-->>I: { channel, type: 'init', theme, locale, plugin, appearance? }
    P-->>I: { type: 'locale' } / { type: 'appearance' } pushed on change
    I->>P: { type: 'rpc', id, method, args }
    P->>P: check permission, call trimmed api from createHostBridge
    P-->>I: { type: 'rpc-result', id, ok, value } or { ok: false, error }
    P-->>I: { type: 'channel' } channel snapshot and writes
    P-->>I: { type: 'channel-ask' } host request, client replies channel.reply
    P-->>I: { type: 'topic' } host topic wake-up
    P-->>I: { type: 'point' } extension point context change
```

`src/iframeHostClient.ts`:

```ts
const CHANNEL = 'dnhyxc-mf-iframe';

type Appearance = {
  theme: 'light' | 'dark';
  cssVars: Record<string, string>;
  darkClass?: boolean;
};

function applyAppearance(appearance: Appearance) {
  const root = document.documentElement;
  root.dataset.theme = appearance.theme;
  const dark = appearance.darkClass ?? appearance.theme === 'dark';
  root.classList.toggle('dark', dark);
  for (const [key, value] of Object.entries(appearance.cssVars)) {
    root.style.setProperty(key, value);
  }
}

function post(msg: unknown) {
  window.parent.postMessage(msg, '*');
}

export function connectIframeHost(pluginId: string) {
  return new Promise<{
    plugin: { id: string; version: string; routePath: string };
    theme: 'light' | 'dark';
    locale: 'zh-CN' | 'en-US';
    showToast: (options: { message: string; type?: 'success' | 'error' | 'info' }) => Promise<void>;
    disconnect: () => void;
  }>((resolve, reject) => {
    const pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
    let settled = false;

    const rpc = (method: string, ...args: unknown[]) => {
      const id = `rpc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      return new Promise((res, rej) => {
        pending.set(id, { resolve: res, reject: rej });
        post({ channel: CHANNEL, type: 'rpc', id, method, args });
      });
    };

    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as Record<string, unknown>;
      if (!data || data.channel !== CHANNEL) return;
      if (data.type === 'init') {
        window.clearInterval(timer);
        const appearance = data.appearance as Appearance | undefined;
        if (appearance) applyAppearance(appearance);
        if (settled) return;
        settled = true;
        resolve({
          plugin: data.plugin as { id: string; version: string; routePath: string },
          theme: (appearance?.theme ?? data.theme ?? 'light') as 'light' | 'dark',
          locale: (data.locale as 'zh-CN' | 'en-US') || 'zh-CN',
          showToast: async (options) => {
            await rpc('ui.showToast', options);
          },
          disconnect,
        });
        return;
      }
      if (data.type === 'appearance') {
        applyAppearance(data.appearance as Appearance);
        return;
      }
      if (data.type === 'rpc-result') {
        const item = pending.get(String(data.id));
        if (!item) return;
        pending.delete(String(data.id));
        if (data.ok) item.resolve(data.value);
        else item.reject(new Error(String(data.error ?? 'RPC_FAILED')));
      }
    };

    const disconnect = () => {
      window.clearInterval(timer);
      window.removeEventListener('message', onMessage);
    };

    window.addEventListener('message', onMessage);
    let attempts = 0;
    const timer = window.setInterval(() => {
      if (settled) return;
      attempts += 1;
      post({ channel: CHANNEL, type: 'ready', pluginId });
      if (attempts > 25) {
        disconnect();
        reject(new Error('iframe host handshake timeout'));
      }
    }, 400);
    post({ channel: CHANNEL, type: 'ready', pluginId });
  });
}
```

`ready.pluginId` must equal the manifest `id`. If they do not match, the host ignores this handshake.

## 4. Distinguish embedded and standalone opening in the page

```tsx
import { useEffect, useState } from 'react';
import { connectIframeHost } from './iframeHostClient';

export function App() {
  const embedded = window.parent !== window;
  const [ready, setReady] = useState(!embedded);
  const [toast, setToast] = useState<null | ((msg: string) => void)>(null);

  useEffect(() => {
    if (!embedded) return;
    let disconnect: (() => void) | undefined;
    void connectIframeHost('atelierSandbox').then((bridge) => {
      disconnect = bridge.disconnect;
      setToast(() => (msg: string) => {
        void bridge.showToast({ message: msg, type: 'info' });
      });
      setReady(true);
    });
    return () => disconnect?.();
  }, [embedded]);

  if (!ready) return <p>正在连接宿主…</p>;

  return (
    <main>
      <h1>沙箱工作台</h1>
      <button type="button" onClick={() => toast?.('来自 iframe 的 Toast')}>
        Toast
      </button>
    </main>
  );
}
```

When opening `http://127.0.0.1:9112/` standalone, do not handshake; render the preview directly.

## 5. RPCs the host currently allows

Built-in methods:

| method | args | Required permission |
| --- | --- | --- |
| `http.get` | `[url]` | `http:plugin-api` |
| `http.post` | `[url, body]` | `http:plugin-api` |
| `http.put` | `[url, body]` | `http:plugin-api` |
| `http.delete` | `[url]` | `http:plugin-api` |
| `ui.showToast` | `[{ message, type? }]` | `ui:toast` |
| `ui.downloadBlob` | `[{ fileName, data, mimeType? }]` | `ui:toast` |
| `ui.pickLocalFiles` | `[{ accept?, multiple?, title? }]` | `ui:toast` |
| `event.onTopic` | `[topic]` | `event:topic`, and `host.topics` is non-empty. The topic name must also be in that array before the host actually registers it |
| `event.offTopic` | `[topic]` | Same as above |
| `channel.on` | `[name, opts?]` | Requires `event:channel`. `opts` may include `{ scope: 'plugin' }`. If a non-empty `host.channels` is written, the short name must also be in that array before the host actually registers it |
| `channel.off` | `[name, opts?]` | Same as above. `opts.scope` must match the subscribe call |
| `channel.set` | `[name, data, opts?]` | Same as above. `opts` may include `to` and `scope`. If a list is written and the name is outside it, or methods are not attached, returns `CHANNEL_DENIED` |
| `channel.get` | `[name, opts?]` | Same as above. The client normally reads the local snapshot; this RPC is a host-bridge fallback |
| `channel.request` | `[name, data, opts?]` | Same as above. `opts` may include `to`, `timeoutMs`, and `scope`. Omitting `to` asks the host |
| `channel.handle` | `[name, opts?]` | Same as above. Register a question handler |
| `channel.unhandle` | `[name, opts?]` | Same as above. Unregister the question handler |
| `channel.reply` | `[id, ok, valueOrError]` | The plugin answers a host `channel-ask`. Business code uses `handle` and does not send this RPC directly |

The main site also prepares extra RPCs for untrusted plugins on the reading page. The names are historical APIs; internally they forward to the `ebook.read` extension point:

| method | Purpose |
| --- | --- |
| `ebook.getBookId` | Read the current book id |
| `ebook.getBookTitle` | Read the current book title |
| `ebook.navigateToCfi` | Jump to a highlight position |
| `ebook.openThought` | Open a thought |
| `ebook.closeIdeasList` | Close the thought list |

These extra methods are only meaningful when `modules.point` actually exists on that iframe plugin's bridge, so the manifest still needs `modules:point` and a valid `host.pointId`. A regular full-page sandbox app does not use them.

The current iframe client implements `navigate`, and `event.on` / `off` / `emit`, as no-ops. `event.onTopic` / `offTopic` are sent to the host, and the host pushes the envelope back as `type: "topic"`. If the manifest does not declare both `event:topic` and a non-empty `host.topics`, the RPC returns `EVENT_TOPIC_DENIED`. If the topic name is outside the list, the RPC still succeeds, but the host does not register it and the notice does not reach the handler. Appearance and locale still follow `init` / `locale` / `appearance`. The integration steps and envelope are in [Host data topics](./14-宿主数据主题.md).

`api.channel` also goes through RPC. The plugin-facing signatures are `get(name, opts?)`, `set(name, data, opts?)`, `on(name, handler, opts?)`, `off(name, handler, opts?)`, `request(name, data, opts?)`, and `handle(name, handler, opts?)`. `set` / `request` return Promises. `on` has no `fireImmediately`. After a successful subscribe the host pushes the envelope as `type: "channel"`; `attachIframeBridge` registers `bridge.api.channel.on(name, handler, true, opts)` (`fireImmediately = true`), so `ChannelBus` replay runs in the bridge's instance context and can read the isolated instance's `channels.seeds` snapshot exactly once. The client caches snapshots so `get` stays synchronous. If the manifest has no `event:channel`, the RPC returns `CHANNEL_DENIED`. When a non-empty `host.channels` is written, names outside that list are also denied. Each parameter is explained in [Host and sub-app channels](./15-主子全局通道.md) sections 5 and 5.10.

## 6. Manifest

```json
{
  "id": "atelierSandbox",
  "title": { "zh-CN": "沙箱工作台", "en-US": "Atelier sandbox" },
  "description": {
    "zh-CN": "不可信 iframe 子应用，经 postMessage 调用宿主 Toast。",
    "en-US": "Untrusted iframe remote that toasts through postMessage."
  },
  "routePath": "/atelier-sandbox",
  "entry": "http://127.0.0.1:9112/",
  "iframeUrl": "http://127.0.0.1:9112/",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "injectRoute": true,
  "menu": { "order": 43, "icon": "Puzzle" },
  "permissions": ["ui:toast"],
  "preload": "route",
  "enabled": true,
  "trust": "untrusted"
}
```

Notes:

- `iframeUrl` is required.
- You do not need to write `remoteName`, `expose`, or `framework`.
- In production, change both addresses to HTTPS page URLs.

## 7. Acceptance

1. Opening 9112 standalone, the page can be used directly.
2. Opening `/atelier-sandbox` on the main site, the iframe completes the handshake and does not stay stuck on “正在连接宿主”.
3. After switching the main-site theme, the iframe background and text update with it.
4. Toast appears on the main site, not as the iframe's own `alert`.
5. If you deliberately write the wrong `pluginId`, the handshake should time out instead of connecting to another plugin by mistake.
