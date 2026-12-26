# Vue 可信子应用

本章用虚拟项目 `atelier-vue`，做一个能挂进主站的 Vue 3 整页子应用。

宿主本身不安装 Vue。它只准备一个空 `div`，再调用你导出的 `mount(el, bridge)`。Vue 运行时、组件库、内部路由都由 Remote 自己带上。

## 1. 创建项目

```bash
pnpm create vite atelier-vue --template vue-ts
cd atelier-vue
pnpm add vue
pnpm add -D vite @vitejs/plugin-vue @module-federation/vite typescript
```

如需组件库，按你的选型自行安装。无论用哪一套，expose 入口都必须先引入样式。

## 2. 配置 Vite

`vite.config.ts`：

```ts
import path from 'node:path';
import { federation } from '@module-federation/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';

const host = '127.0.0.1';
const port = 9101;
const devOrigin = `http://${host}:${port}`;

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const origin = env.VITE_REMOTE_PUBLIC_ORIGIN || devOrigin;

  return {
    base: `${origin}/`,
    plugins: [
      vue(),
      federation({
        name: 'atelierVue',
        filename: 'remoteEntry.js',
        manifest: true,
        exposes: {
          './App': './src/expose.ts',
        },
        shared: {
          // 这是 Remote 自己的共享配置。宿主不会提供 vue。
          vue: { singleton: true, requiredVersion: '^3.5.13' },
        },
        hostInitInjectLocation: 'entry',
        dts: false,
        dev: { remoteHmr: true },
      }),
    ],
    resolve: {
      alias: { '@': path.resolve(__dirname, 'src') },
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

宿主加载 Vue Remote 时**不会**把 `vue` 放进共享作用域。Remote 必须自带 Vue。`shared.vue` 只影响你这个 Remote 内部的打包，不影响主站。

## 3. 根组件接收 bridge

`src/types/host.ts`：复制第 4 章类型。

`src/App.vue`：

```vue
<script setup lang="ts">
import { computed } from 'vue';
import type { HostBridgeProps } from './types/host';

const props = defineProps<{ bridge: HostBridgeProps }>();

const title = computed(() =>
  props.bridge.api.locale === 'en-US' ? 'Atelier Vue Lab' : '工作台 Vue 页',
);

function ping() {
  props.bridge.api.ui?.showToast({
    type: 'info',
    message: title.value,
  });
}
</script>

<template>
  <div class="atelier-page" :data-theme="bridge.api.theme">
    <h1>{{ title }}</h1>
    <p>{{ bridge.plugin.id }} · {{ bridge.api.theme }} · {{ bridge.api.locale }}</p>
    <button type="button" @click="ping">Toast</button>
  </div>
</template>
```

因为 `mount` 时传入的是 `reactive(bridge)`，之后宿主更新 `bridge.api.locale`，模板会跟着变。

## 4. 编写 mount 入口

`src/expose.ts`：

```ts
import { createApp, reactive } from 'vue';
import App from './App.vue';
import type { HostBridgeProps } from './types/host';
import './styles.css';

export async function activate(api: HostBridgeProps['api']) {
  console.info('[atelier-vue] activate', api.locale, api.theme);
}

export async function deactivate() {
  console.info('[atelier-vue] deactivate');
}

export function mount(el: HTMLElement, bridge: HostBridgeProps) {
  const app = createApp(App, {
    bridge: reactive(bridge) as HostBridgeProps,
  });
  app.mount(el);
  return () => app.unmount();
}

export default { mount, activate, deactivate };
```

硬性要求：

- 清单必须写 `"framework": "vue"`。
- `default` 必须是 `{ mount }` 或 `mount` 函数。不要 `export default App`。
- `mount` 返回卸载函数。宿主在插件离开时调用它。
- 样式在本文件引入。

如果页面内部要切页，使用 Vue Router 的 **memory history**。不要在嵌入主站时改浏览器地址，除非你明确要走 `api.navigate`，并且目标仍落在自己的 `routePath` 下。

带内部路由的 `mount` 可以写成：

```ts
import { createMemoryHistory, createRouter } from 'vue-router';

export function mount(el: HTMLElement, bridge: HostBridgeProps) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: App },
      { path: '/detail', name: 'detail', component: App },
    ],
  });
  const app = createApp(App, { bridge: reactive(bridge) as HostBridgeProps });
  app.use(router);
  void router.replace({ name: 'home' });
  app.mount(el);
  return () => app.unmount();
}
```

独立预览继续用 `createWebHistory`，两套 history 不要混用。

## 5. 独立预览

`src/main.ts` 只服务本地打开 `http://127.0.0.1:9101/`：

```ts
import { createApp, reactive } from 'vue';
import App from './App.vue';
import type { HostBridgeProps } from './types/host';
import './styles.css';

const previewBridge: HostBridgeProps = {
  plugin: { id: 'atelierVueLab', version: '1.0.0', routePath: '/atelier-vue-lab' },
  api: {
    theme: 'light',
    locale: 'zh-CN',
    event: { on: () => undefined, off: () => undefined, emit: () => undefined },
    ui: { showToast: ({ message }) => window.alert(message) },
  },
};

createApp(App, { bridge: reactive(previewBridge) }).mount('#app');
```

## 6. 清单

```json
{
  "id": "atelierVueLab",
  "remoteName": "atelierVue",
  "expose": "./App",
  "framework": "vue",
  "title": { "zh-CN": "工作台 Vue 页", "en-US": "Atelier Vue Lab" },
  "description": {
    "zh-CN": "Vue 3 整页子应用，由 Remote 自己 mount。",
    "en-US": "Vue 3 full-page remote mounted by the remote itself."
  },
  "routePath": "/atelier-vue-lab",
  "entry": "http://127.0.0.1:9101/mf-manifest.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "injectRoute": true,
  "menu": { "order": 41, "icon": "Puzzle" },
  "permissions": ["ui:toast", "nav:subtree"],
  "preload": "route",
  "enabled": true,
  "trust": "first-party"
}
```

上架后打开 `/atelier-vue-lab`。若控制台出现 `framework "vue" 须 default 导出 mount(el, bridge)`，说明 expose 仍在导出单文件组件。

## 7. 验收

1. `http://127.0.0.1:9101/mf-manifest.json` 可访问。
2. 主站侧栏能进入该页。
3. 切换主站语言后，标题在中英文之间切换。
4. Toast 走主站提示。
5. 离开该路由再回来，页面能重新 mount，没有重复的 Vue 根实例。

要和主站按通道名交换当场载荷时，清单加上 `event:channel`，在页面里用 `bridge.api.channel`。可信 Vue 的 `get` / `set` 同步返回。挂载时先 `on`，再立刻 `get`；离开页时取消订阅。接法见 [主子全局通道](./15-主子全局通道.md)。
