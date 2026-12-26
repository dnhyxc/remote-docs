# Trusted Vue sub-app

This chapter uses the fictional project `atelier-vue` to build a full-page Vue 3 sub-app that can be mounted into the main site.

The host itself does not install Vue. It only prepares an empty `div`, then calls the `mount(el, bridge)` you export. The Vue runtime, component library, and internal routing are all brought by the Remote itself.

## 1. Create the project

```bash
pnpm create vite atelier-vue --template vue-ts
cd atelier-vue
pnpm add vue
pnpm add -D vite @vitejs/plugin-vue @module-federation/vite typescript
```

If you need a component library, install it according to your choice. Whichever one you use, the expose entry must import styles first.

## 2. Configure Vite

`vite.config.ts`:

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
          // This is the Remote's own shared config. The host will not provide vue.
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

When the host loads a Vue Remote, it **does not** put `vue` into the shared scope. The Remote must bring Vue itself. `shared.vue` only affects packaging inside this Remote; it does not affect the main site.

## 3. Root component receives the bridge

`src/types/host.ts`: copy the types from Chapter 4.

`src/App.vue`:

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

Because `mount` passes in `reactive(bridge)`, when the host later updates `bridge.api.locale`, the template updates with it.

## 4. Write the mount entry

`src/expose.ts`:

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

Hard requirements:

- The manifest must set `"framework": "vue"`.
- `default` must be `{ mount }` or a `mount` function. Do not `export default App`.
- `mount` returns an unmount function. The host calls it when the plugin leaves.
- Import styles in this file.

If the page needs to switch views internally, use Vue Router's **memory history**. Do not change the browser address while embedded in the main site, unless you explicitly want to go through `api.navigate` and the target still falls under your own `routePath`.

A `mount` with internal routing can be written as:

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

Standalone preview continues to use `createWebHistory`. Do not mix the two history implementations.

## 5. Standalone preview

`src/main.ts` only serves local opening of `http://127.0.0.1:9101/`:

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

## 6. Manifest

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

After listing, open `/atelier-vue-lab`. If the console shows `framework "vue" 须 default 导出 mount(el, bridge)`, the expose is still exporting a single-file component.

## 7. Acceptance

1. `http://127.0.0.1:9101/mf-manifest.json` is reachable.
2. The main-site sidebar can enter this page.
3. After switching the main-site language, the title switches between Chinese and English.
4. Toast goes through the main-site prompt.
5. After leaving this route and coming back, the page can mount again, with no duplicate Vue root instance.

To exchange a live payload with the main site by channel name, add `event:channel` to the manifest and use `bridge.api.channel` on the page. A trusted Vue Remote returns `get` / `set` synchronously. On mount, call `on` first and then `get` immediately; unsubscribe when leaving the page. The steps are in [Host and sub-app channels](./15-主子全局通道.md).
