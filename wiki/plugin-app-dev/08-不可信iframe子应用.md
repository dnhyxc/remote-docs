# 不可信 iframe 子应用

当页面代码不能进入主站 JS 环境时，使用 `trust: "untrusted"`。宿主不会加载你的 Module Federation 包，只渲染一个沙箱 iframe。

虚拟项目：`atelier-sandbox`，端口 `9112`，主站路由 `/atelier-sandbox`。

## 1. 它和可信 Remote 的差别

| 项目 | 可信 Remote | 不可信 iframe |
| --- | --- | --- |
| 构建 | 需要 MF、`mf-manifest.json` | 普通 Vite SPA 即可 |
| 宿主加载 | `loadRemote` + `activate` | 只设置 iframe `src` |
| 样式 | 宿主做作用域隔离 | iframe 自己消化 `appearance` |
| `api` | 直接作为 props 传入 | 只能通过 `postMessage` RPC 调用宿主代为执行的方法 |
| 独立窗 | 官方插件可申请 | 不可用 |
| `hostApiRange` | 加载时校验 | 校验阶段跳过，但仍建议填写 |

iframe `sandbox` 为 `allow-scripts allow-same-origin allow-forms allow-popups`。

## 2. 创建普通前端项目

```bash
pnpm create vite atelier-sandbox --template react-ts
cd atelier-sandbox
pnpm add -D @tailwindcss/vite tailwindcss
```

`vite.config.ts` 不必加 federation：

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

## 3. 实现握手客户端

频道名必须与主站一致：`dnhyxc-mf-iframe`。

协议顺序：

1. iframe 向 `window.parent` 发送 `{ channel, type: 'ready', pluginId }`。可每 400ms 重试，建议最多约 25 次。
2. 宿主回复 `{ channel, type: 'init', theme, locale, plugin, appearance? }`。
3. 之后宿主可能继续推 `{ type: 'locale', locale }` 和 `{ type: 'appearance', appearance }`。
4. iframe 调用宿主能力时发送 `{ type: 'rpc', id, method, args }`。
5. 宿主回复 `{ type: 'rpc-result', id, ok, value }` 或 `{ ok: false, error }`。

握手、RPC 与宿主主动推送的完整时序：

```mermaid
sequenceDiagram
    participant I as iframe 子应用（iframeHostClient）
    participant P as 宿主父窗口（attachIframeBridge）

    I->>P: { channel, type: 'ready', pluginId }，约每 400ms 重试
    P-->>I: { channel, type: 'init', theme, locale, plugin, appearance? }
    P-->>I: { type: 'locale' } / { type: 'appearance' }，变化时异步推
    I->>P: { type: 'rpc', id, method, args }
    P->>P: 校验权限并调 createHostBridge 裁剪后的 api
    P-->>I: { type: 'rpc-result', id, ok, value } 或 { ok: false, error }
    P-->>I: { type: 'channel' } 通道快照与写入
    P-->>I: { type: 'channel-ask' } 主站发起问答，客户端回 channel.reply
    P-->>I: { type: 'topic' } 宿主主题叫醒
    P-->>I: { type: 'point' } 扩展点上下文变化
```

`src/iframeHostClient.ts`：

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

`ready.pluginId` 必须等于清单 `id`。对不上时宿主会忽略这次握手。

## 4. 页面里区分嵌入和独立打开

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

独立打开 `http://127.0.0.1:9112/` 时不要握手，直接渲染预览。

## 5. 宿主当前允许的 RPC

内置方法：

| method | args | 所需权限 |
| --- | --- | --- |
| `http.get` | `[url]` | `http:plugin-api` |
| `http.post` | `[url, body]` | `http:plugin-api` |
| `http.put` | `[url, body]` | `http:plugin-api` |
| `http.delete` | `[url]` | `http:plugin-api` |
| `ui.showToast` | `[{ message, type? }]` | `ui:toast` |
| `ui.downloadBlob` | `[{ fileName, data, mimeType? }]` | `ui:toast` |
| `ui.pickLocalFiles` | `[{ accept?, multiple?, title? }]` | `ui:toast` |
| `event.onTopic` | `[topic]` | `event:topic`，且 `host.topics` 非空。主题名还必须在该数组里，宿主才会真正登记 |
| `event.offTopic` | `[topic]` | 同上 |
| `channel.on` | `[name, opts?]` | 须有 `event:channel` 且 `host.channels` 非空名单（冻结门闩默认拒绝）。`opts` 可含 `{ scope: 'plugin' }`。短名归一化后必须在名单里，宿主才会真正登记 |
| `channel.off` | `[name, opts?]` | 同上。`opts.scope` 须与订阅时一致 |
| `channel.set` | `[name, data, opts?]` | 同上。`opts` 可含 `to`、`scope`。写了名单且名字在名单外，或未挂方法时 `CHANNEL_DENIED` |
| `channel.get` | `[name, opts?]` | 同上。客户端平时读本地快照，这条 RPC 给宿主桥备用 |
| `channel.request` | `[name, data, opts?]` | 同上。`opts` 可含 `to`、`timeoutMs`、`scope`。省略 `to` 时默认问主站 |
| `channel.handle` | `[name, opts?]` | 同上。登记问答处理函数 |
| `channel.unhandle` | `[name, opts?]` | 同上。取消问答登记 |
| `channel.reply` | `[id, ok, valueOrError]` | 插件回答宿主推来的 `channel-ask`。业务代码走 `handle`，不要直接发这条 RPC |

主站还为阅读页不可信插件准备了额外 RPC，名称是历史接口，内部转到 `ebook.read` 扩展点：

| method | 作用 |
| --- | --- |
| `ebook.getBookId` | 读当前书 id |
| `ebook.getBookTitle` | 读当前书名 |
| `ebook.navigateToCfi` | 跳到划线位置 |
| `ebook.openThought` | 打开想法 |
| `ebook.closeIdeasList` | 关闭想法列表 |

这些额外方法只有在该 iframe 插件的 bridge 上确实存在 `modules.point` 时才有意义，因此清单仍需 `modules:point` 和合法的 `host.pointId`。普通整页沙箱应用用不到它们。

当前 iframe 客户端把 `navigate`，以及 `event.on` / `off` / `emit` 做成空操作。`event.onTopic` / `offTopic` 会发给宿主，宿主再把信封以 `type: "topic"` 推回来。清单没有同时声明 `event:topic` 和非空 `host.topics` 时，RPC 返回 `EVENT_TOPIC_DENIED`。主题名不在名单里时，RPC 仍成功，但宿主不登记，通知到不了处理函数。外观和语言仍以 `init` / `locale` / `appearance` 为准。接法和信封见 [宿主数据主题](./14-宿主数据主题.md)。

`api.channel` 同样走 RPC。插件侧签名是 `get(name, opts?)`、`set(name, data, opts?)`、`on(name, handler, opts?)`、`off(name, handler, opts?)`、`request(name, data, opts?)`、`handle(name, handler, opts?)`。`set` / `request` 返回 Promise。`on` 没有 `fireImmediately`。订阅成功后宿主用 `type: "channel"` 推送信封；`attachIframeBridge` 以 `bridge.api.channel.on(name, handler, true, opts)` 注册（`fireImmediately = true`），由 `ChannelBus` 的 replay 在建桥实例上下文内回放当前快照，因此能读到隔离实例里的 `channels.seeds` 快照，也不会重复推送。客户端缓存快照，让 `get` 保持同步。清单没有 `event:channel` 时，RPC 返回 `CHANNEL_DENIED`；**`host.channels` 必须是非空名单**，名单外的名字同样拒绝。扩展 RPC 走权限后置：先过 bridge 的 `api` 裁剪再按 capability 校验。每个参数的作用见 [主子全局通道](./15-主子全局通道.md) 第 5 节和第 5.10 节，现行架构见 [全局通信统一门面与主子接入](./16-全局通信统一门面与主子接入.md)。

## 6. 清单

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

注意：

- 必须有 `iframeUrl`。
- 不必写 `remoteName`、`expose`、`framework`。
- 生产环境把两个地址都改成 HTTPS 页面 URL。

## 7. 验收

1. 独立打开 9112，页面可直接使用。
2. 主站打开 `/atelier-sandbox`，iframe 完成握手，不再一直停在“正在连接宿主”。
3. 切换主站主题后，iframe 背景和文字跟着变。
4. Toast 出现在主站，而不是 iframe 自己 `alert`。
5. 把 `pluginId` 故意写错，应握手超时，而不是误连到别的插件。
