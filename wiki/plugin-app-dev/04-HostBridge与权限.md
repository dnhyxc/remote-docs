# HostBridge 与权限

宿主渲染可信插件时，会把下面这个对象传给你的 `default` 组件：

```ts
type HostBridgeProps = {
  api: HostApi;
  plugin: {
    id: string;
    version: string;
    routePath: string;
  };
};
```

`plugin` 只读，只有这三个字段。`api` 在创建后被冻结。没写进 `permissions` 的能力不会出现在 `api` 上，调用前先判断是否存在。

可信 React 的 `default` 组件收到的就是这份 `{ api, plugin }`。宿主用 `<Comp {...bridge} />` 展开，不会再传一个名叫 `bridge` 的 prop。通道在 `api.channel` 上。写成 `bridge?.api?.channel` 时，`bridge` 是 `undefined`，可选链会静默跳过写入。Vue 和 iframe 才从 `bridge` 上取。

Vue 插件拿到的是同一份 `bridge`，只是由你在 `mount(el, bridge)` 里交给根组件。宿主之后仍可能改 `bridge.api` 上的 `theme` / `locale`，所以 Vue 侧应对 `bridge` 做 `reactive`。

**权限如何决定 `api` 长什么样**：

```mermaid
flowchart TB
    REG["已签名插件清单<br/>permissions / host.channels / host.topics / host.pointId / trust"] --> VER["verifyPlugin 验签通过<br/>用同一份已验证描述符建桥"]
    VER --> FREEZE["freezeCapabilities → CapabilitySnapshot<br/>冻结为默认拒绝的白名单"]
    HOSTCFG["宿主 createFederationApp<br/>channels.restricted / httpAllowedOrigins"] --> GATE
    FREEZE --> GATE["CapabilityGate.dispatch<br/>每次调用按插件 id 裁决"]
    FREEZE --> BRIDGE["createHostBridge 按 permissions 裁剪"]
    BRIDGE --> API["冻结后的 api"]
    API --> ALWAYS["始终存在：theme / locale / event"]
    API --> CHAN["api.channel<br/>需要 event:channel + 非空 host.channels"]
    API --> TOPIC["api.event.onTopic / offTopic<br/>需要 event:topic + 非空 host.topics"]
    API --> PNT["api.modules.point<br/>需要 modules:point + 已登记 host.pointId"]
    API --> WIN["api.window<br/>需要 ui:window + first-party + 合法 popout"]
    API --> OTHER["api.ui / http / navigate / speech / modules.openThread<br/>按对应 permission 出现，未申请则为 undefined"]
```

## 始终存在的字段

### `api.theme`

- 类型：`'light' | 'dark'`
- 无权限门槛。
- 表示当前宿主外观。渲染期间会热更新。
- 需要在主题切换时重算界面，可同时听 `api.event.on('theme', handler)`。

### `api.locale`

- 类型：`'zh-CN' | 'en-US'`
- 无权限门槛。
- 其它语言值会被宿主收成 `zh-CN`。
- 切换语言时听 `api.event.on('locale', handler)`。

### `api.event`

按插件 `id` 隔离的事件总线。插件 A 发出的事件，插件 B 听不到。

| 方法 | 参数 | 说明 |
| --- | --- | --- |
| `on(event, handler)` | `event: string`，`handler(data?: unknown)` | 订阅。宿主会推 `locale`、`theme`。 |
| `off(event, handler)` | 必须传入当初的同一个函数引用 | 取消订阅。 |
| `emit(event, data?)` | 自定义事件名和载荷 | 只在本插件内广播。 |
| `onTopic(topic, handler)` | `topic: string`，`handler(envelope?: unknown)` | 订阅宿主数据主题。返回取消函数。须权限 `event:topic`，且 `host.topics` 非空；主题名还必须在该数组里 |
| `offTopic(topic, handler)` | 主题名，以及当初的同一个函数引用 | 取消主题订阅。条件与 `onTopic` 相同 |

`on` / `off` / `emit` 始终存在，只在本插件内部收发。`onTopic` / `offTopic` 没有配置时是 `undefined`。主题名、信封字段、注册表 `host.writes`，以及为什么不能用 `point.subscribe` 刷新列表，见 [宿主数据主题](./14-宿主数据主题.md)。

### `api.channel`

须声明 `event:channel`，否则整个对象是 `undefined`。**还须写非空 `host.channels` 名单**：建桥时 `freezeCapabilities()` 把它冻结成 `CapabilitySnapshot`，`allowsChannel()` 用 `gate.channels.has(shortChannelName(...))` 判定，空集即默认拒绝所有通道。受限名 `getUserInfo` 由宿主归一化拒绝，写进名单也不能解禁。共享通道不传 `scope`。私有回写仍写短名，并传 `{ scope: 'plugin' }`，宿主改写成 `{pluginId}.{name}`。每个方法的用法、错误码和实验室例子见 [主子全局通道](./15-主子全局通道.md)，现行架构见 [全局通信统一门面与主子接入](./16-全局通信统一门面与主子接入.md)。

`opts` 字段：

| 字段 | 用在 | 作用 |
| --- | --- | --- |
| `scope: 'plugin'` | 全部方法 | 把短名改写成 `{pluginId}.{name}`。不传则走公开名 |
| `to` | `set` / `request` | 定向目标。`'host'` 表示主站，字符串表示某个插件 id |
| `timeoutMs` | `request` | 等待回答的毫秒数。省略时 5000 |

#### `get(name, opts?)`

| 参数 | 必填 | 作用 |
| --- | --- | --- |
| `name` | 是 | 短名 |
| `opts.scope` | 否 | `'plugin'` 时读私有快照 |

返回当前快照副本。从未写过、刷新后尚未再写、或写了名单且名字不在名单里，返回 `undefined`。可信 Remote 同步读总线。iframe 读本地缓存，须先 `on`。

#### `set(name, data, opts?)`

| 参数 | 必填 | 作用 |
| --- | --- | --- |
| `name` | 是 | 短名 |
| `data` | 是 | 载荷。须能 `structuredClone`，JSON 长度不超过 64KB |
| `opts.scope` | 否 | `'plugin'` 时写到 `{pluginId}.{name}` |
| `opts.to` | 否 | 只投递给目标和主站，不改共享快照 |

不传 `to` 时覆盖该通道快照并通知监听者。写了名单且名字不在名单里时抛 `CHANNEL_DENIED`。宿主通道被插件覆盖时也是 `CHANNEL_DENIED`。可信 Remote 同步返回。iframe 返回 Promise。

#### `on(name, handler, fireImmediately?, opts?)`

| 参数 | 必填 | 作用 |
| --- | --- | --- |
| `name` | 是 | 短名 |
| `handler` | 是 | `(envelope) => void` |
| `fireImmediately` | 否 | 可信 Remote 默认 `true`：已有快照时订阅当下先回放一次。iframe 客户端没有这个参数，第三个参数就是 `opts` |
| `opts.scope` | 否 | `'plugin'` 时订私有通道 |

返回取消函数。写了名单且名字不在名单里时返回空取消函数。

#### `off(name, handler, opts?)`

| 参数 | 必填 | 作用 |
| --- | --- | --- |
| `name` | 是 | 与订阅时相同的短名 |
| `handler` | 是 | 当初的同一个函数引用 |
| `opts.scope` | 否 | 当初用了 `{ scope: 'plugin' }`，退订时也要带上 |

更省事的做法是调用 `on` 返回的取消函数。

#### `request(name, data, opts?)`

| 参数 | 必填 | 作用 |
| --- | --- | --- |
| `name` | 是 | 问答通道名。对方必须在同名上 `handle` |
| `data` | 是 | 请求载荷 |
| `opts.to` | 否 | 目标。插件省略时默认 `'host'` |
| `opts.timeoutMs` | 否 | 超时毫秒。省略时 5000 |
| `opts.scope` | 否 | `'plugin'` 时走私有全名 |

返回 `Promise`，resolve 为对方 `handle` 的返回值。不改通道快照。

#### `handle(name, handler, opts?)`

| 参数 | 必填 | 作用 |
| --- | --- | --- |
| `name` | 是 | 与对方 `request` 使用的通道名一致 |
| `handler` | 是 | `(envelope) => unknown \| Promise<unknown>`。返回值交给请求方 |
| `opts.scope` | 否 | `'plugin'` 时登记在私有全名上 |

返回取消函数。同一写入方在同一通道上后登记的会覆盖先登记的。

信封字段：

| 字段 | 含义 |
| --- | --- |
| `channel` | 插件侧看到的是自己传入的短名 |
| `data` | 本次载荷。已经是克隆 |
| `from` | `'host'` 或写入方插件 id |
| `pluginId` | 接收方插件 id。主站监听者收到时是空字符串 |
| `to` | 仅定向投递时出现 |

可信 Remote 的 `get` / `set` 同步返回。iframe 的 `set` / `request` 返回 Promise，`get` 读本地缓存，`on` 没有 `fireImmediately`。通道名、快照、刷新后要重新写入，见第 15 章。

卸载插件时，宿主会清掉该 `id` 下的全部监听，包括主题监听和通道监听。该插件写下的通道快照也会清掉。你仍应在 `deactivate` 或组件卸载时自己取消，避免重复挂载叠监听。

## 权限 `ui:toast` → `api.ui`

声明 `ui:toast` 后，宿主挂上整个 `api.ui`。下面这些方法共用这一道门，没有单独的 `ui:download` 之类权限。

### `api.ui.showToast(options)`

```ts
api.ui.showToast({
  message: '已保存',
  type: 'success', // 'success' | 'error' | 'info'，缺省按 info
});
```

### `api.ui.setAppFullscreen(full)`

- `full: boolean`
- 进入或退出应用全屏。返回 `Promise<void>`。

### `api.ui.downloadBlob(options)`

```ts
const result = await api.ui.downloadBlob({
  fileName: 'notes.docx',
  data: bytes, // ArrayBuffer 或 Uint8Array
  mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
});
// result: { ok: boolean; hostToasted: boolean; message?: string }
```

- 未传 `mimeType` 时，当前宿主按 docx 处理。
- 桌面端宿主自己会提示下载结果，此时 `hostToasted === true`，插件不要再弹一次成功 Toast。
- 失败时看 `ok === false` 和 `message`。

### `api.ui.pickLocalFiles(options?)`

```ts
const files = await api.ui.pickLocalFiles({
  accept: '.mp4,.webm',
  multiple: true,
  title: '选择视频',
});
```

- 用户取消：返回 `null`。
- 成功：始终返回数组。单选时数组长度为 1。
- 每一项：`{ path, name, src }`。`path` 在桌面端是绝对路径，在 Web 上可能只是文件名；`src` 可直接作为媒体地址。

### `api.ui.readIconSvg(url)`

- 把插件中心的图标地址换成可内联的 SVG 标记。
- 失败返回 `null`。

## 权限 `nav:subtree` → `api.navigate`

```ts
api.navigate('/atelier-react-lab/detail');
```

- `to` 必须是字符串，并通过 `isRouteInSubtree(to, plugin.routePath)` 的**段边界校验**：`to` 等于 `routePath` 或以 `${routePath}/` 开头，且禁止 `..` 与反斜杠穿越。`/plugin` 不会放行 `/plugin-evil`。
- 越界抛 `NAV_OUT_OF_SCOPE: <to>`。
- 跳转由宿主注入的 navigate 实现执行：本仓 `<FederationAppProvider>` 创建受控 Router 后注入 `router.navigate`，因此走 React Router 路由守卫；只有尚未注入 navigate 时才会退回 `capabilities.navigate`（`window.location.assign`）。
- 查询串可以写在 `routePath` 后面，例如 `/english-learning/atelier-phrases?view=list`；`isRouteInSubtree` 会先剥离 `?` 与 `#` 再做段边界比较。

布局插件如果要用查询串切换内部视图，应走 `api.navigate`，这样宿主顶栏和布局状态能跟上。

## 权限 `http:plugin-api` → `api.http`

走主站已经带登录态的 HTTP 客户端。

| 方法 | 参数 | 说明 |
| --- | --- | --- |
| `get(url, config?)` | `config.silent` 为 true 时不弹宿主错误提示 | GET |
| `post(url, body?)` | 请求体 | POST |
| `put(url, body?)` | 请求体 | PUT |
| `delete(url)` | 无 | DELETE |

返回值是宿主客户端解包后的数据。业务接口若仍包一层 `{ data }`，插件要自己再取一次。

## 权限 `ui:speech` → `api.speech`

与扩展点无关的朗读能力。

### `speak(input)`

```ts
await api.speech.speak({
  text: 'Hello world',
  mode: 'utterance', // 或缺省；'article' 表示按句朗读
  onSentence: (sentence) => {},
  onAwaiting: (waiting) => {},
  isActive: () => true,
});
```

| 参数 | 说明 |
| --- | --- |
| `text` | 要朗读的文本。空白则直接结束。 |
| `mode` | `'utterance'` 整段播；`'article'` 按句播。 |
| `onSentence` | 文章模式下，当前句变化时回调。 |
| `onAwaiting` | 等待语音合成时回调 `true`，开始播放后回调 `false`。 |
| `isActive` | 文章模式下，返回 false 则停止继续播。 |

插件不能指定缓存目录。宿主把插件朗读写入固定缓存夹。

### 其它方法

| 方法 | 说明 |
| --- | --- |
| `stop()` | 停止当前全部播放。 |
| `pause()` | 软暂停。 |
| `resume()` | 尝试继续。返回是否成功恢复。 |

## 权限 `ui:window` → `api.window`

同时要求：

- `trust === "first-party"`
- 清单里的 `popout` 通过宿主校验

任一条件不满足，`api.window` 为 `undefined`。

| 方法 | 说明 |
| --- | --- |
| `isPopout()` | 当前地址是否就是清单里的 `popout.path`。 |
| `getWindowId()` | 当前窗的同步 id。 |
| `open({ handoff? })` | 按清单打开或聚焦独立窗。`handoff` 会写进查询串 `?handoff=`。 |
| `consumeHandoff()` | 读取并消费一次交接值。先看地址栏 `handoff`，再看 sessionStorage。读到后会清掉。 |
| `registerBeforeClose(fn)` | 登记关窗前回调，可异步。返回取消登记函数。 |
| `sync.publish(msg)` | `msg` 必须有非空 `type`。宿主会覆盖 `windowId`。 |
| `sync.subscribe(handler)` | 接收其它窗发来的消息。返回取消订阅函数。 |

跨窗通道按插件隔离。消息形状至少包含 `type`，其余字段由插件自己约定。

## 权限 `modules:chat` → `api.modules.openThread`

```ts
api.modules.openThread(threadId);
```

- `threadId` 必须是字符串，否则抛 `INVALID_THREAD_ID`。
- 宿主调用注入的 `navigate('/chat/c/<threadId>')`，本仓经受控 Router 注入的实现走 React Router 路由守卫，而不是整页跳转。

## 权限 `modules:point` → `api.modules.point`

还要求 `host.pointId` 能在宿主扩展点目录里查到。一个插件只会拿到**自己 pointId 上的那一个点**。

| 方法 | 参数 | 返回 | 说明 |
| --- | --- | --- | --- |
| `getContext()` | 无 | 对象或 `null` | 当前页上下文。只含该点声明过的键。离开页面后为 `null`。 |
| `getPayload(slot)` | 槽名，例如 `'drawer'` | 对象或 `null` | 该槽打开时写入的载荷。槽没开则为 `null`。 |
| `subscribe(listener)` | 无参回调 | 取消函数 | 上下文变化，或该点任意槽开关时调用。回调里自己再 `getContext` / `getPayload`。 |
| `publishSignal(name, value)` | 信号名和值 | 无 | 名字必须是该点声明的 `pending` 或 `stats`，否则丢弃。 |
| `command(name, arg)` | 命令名；没有参数时传 `undefined` | 各命令自己的返回值 | 名字必须在该点命令表里，否则抛 `UNKNOWN_POINT_COMMAND`。页面已离开、命令已解绑时抛 `POINT_COMMAND_UNBOUND`。 |

### `pending` 信号

用于词卡一类按钮转圈：

```ts
point.publishSignal('pending', {
  key: word,
  on: true,
});
```

`key` 必须是字符串，`on` 必须是布尔。不需要传 `pluginId`：宿主按当前插件自动归属，同一个词上各插件的转圈状态互不影响。

### `stats` 信号

用于顶栏统计：

```ts
point.publishSignal('stats', { total: 20, loaded: 8 });
point.publishSignal('stats', null); // 作废当前统计
```

`total`、`loaded` 必须能转成有限数字。

### 各点命令参数

调用时第二个参数必须传。没有参数就传 `undefined`。

| 点 | 命令 | 参数 | 结果 |
| --- | --- | --- | --- |
| `english.vocab.card` | `play` | 词面字符串，或 `{ word }` | 朗读该词 |
| `english.vocab.card` | `stop` | `undefined` | 停止播放 |
| `english.vocab.library` | `pickJsonFile` | `undefined` | 宿主弹出 JSON 文件选择 |
| `english.vocab.library` | `openCard` | `{ word, ... }` | 打开词卡详解抽屉，并标记来自列表 |
| `english.dailyReading.article` | `play` | 要朗读的字符串 | 按文章缓存朗读 |
| `english.dailyReading.article` | `stop` | `undefined` | 停止播放 |
| `english.dailyReading.article` | `detailEntries` | `undefined` | `{ detail, list, import }` 三个布尔，表示对应插件是否已上架 |
| `english.dailyReading.article` | `openDetail` | `{ word, translationZh?, example?, source? }` | 打开词卡详解 |
| `english.dailyReading.article` | `openReading` | 由阅读页绑定 | 页面离开后会变成未绑定 |
| `ebook.read` | `navigateToCfi` | CFI 字符串 | 跳到划线位置 |
| `ebook.read` | `openThought` | 想法相关载荷 | 打开对应想法 |
| `ebook.read` | `closeIdeasList` | `undefined` | 关闭阅读页抽屉 |
| 所有 `english.*` 点 | `openDetailList` | `{ scope?: string }` 或省略 | 打开词库解析列表。`scope` 只接受字母开头、最长 32 的标识；非法或省略时落到默认范围 |
| 所有 `english.*` 点 | `openDetailImport` | `{ scope?: string }` 或省略 | 打开导入抽屉 |

词卡抽屉载荷里，宿主和现有插件约定这些键：`word`（必填）、`pos`、`ipa`、`translationZh`、`example`、`source`。`source === 'list'` 表示从列表进入。

词库导入抽屉载荷可能是：

- `{ scope: 'dailyReading' }`
- `{ scope: 'collect' }`
- `{ libraryId, title }`

## 建议复制的类型文件

插件仓不必依赖宿主包。可以自备一份与上表对齐的类型：

```ts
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
      onTopic?: (
        topic: string,
        handler: (envelope?: unknown) => void,
      ) => () => void;
      offTopic?: (topic: string, handler: (envelope?: unknown) => void) => void;
    };
    channel?: {
      get: (name: string, opts?: { scope?: 'plugin' }) => unknown;
      set: (
        name: string,
        data: unknown,
        opts?: { to?: 'host' | string; scope?: 'plugin' },
      ) => void;
      on: (
        name: string,
        handler: (envelope: {
          channel: string;
          data: unknown;
          from: 'host' | string;
          pluginId: string;
          to?: 'host' | string;
        }) => void,
        fireImmediately?: boolean,
        opts?: { scope?: 'plugin' },
      ) => () => void;
      off: (
        name: string,
        handler: (envelope: {
          channel: string;
          data: unknown;
          from: 'host' | string;
          pluginId: string;
          to?: 'host' | string;
        }) => void,
        opts?: { scope?: 'plugin' },
      ) => void;
      request: (
        name: string,
        data: unknown,
        opts?: { to?: 'host' | string; timeoutMs?: number; scope?: 'plugin' },
      ) => Promise<unknown>;
      handle: (
        name: string,
        handler: (envelope: {
          channel: string;
          data: unknown;
          from: 'host' | string;
          pluginId: string;
          to?: 'host' | string;
        }) => unknown | Promise<unknown>,
        opts?: { scope?: 'plugin' },
      ) => () => void;
    };
    http?: {
      get: <T = unknown>(url: string, config?: { silent?: boolean }) => Promise<T>;
      post: <T = unknown>(url: string, body?: unknown) => Promise<T>;
      put: <T = unknown>(url: string, body?: unknown) => Promise<T>;
      delete: <T = unknown>(url: string) => Promise<T>;
    };
    ui?: {
      showToast: (options: {
        message: string;
        type?: 'success' | 'error' | 'info';
      }) => void;
      setAppFullscreen?: (full: boolean) => Promise<void>;
      downloadBlob?: (options: {
        fileName: string;
        data: ArrayBuffer | Uint8Array;
        mimeType?: string;
      }) => Promise<{ ok: boolean; hostToasted: boolean; message?: string }>;
      pickLocalFiles?: (options?: {
        accept?: string;
        multiple?: boolean;
        title?: string;
      }) => Promise<{ path: string; name: string; src: string }[] | null>;
      readIconSvg?: (url: string) => Promise<string | null>;
    };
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
    modules?: {
      openThread?: (id: string) => void;
      point?: {
        getContext: () => Record<string, unknown> | null;
        getPayload: (slot: string) => Record<string, unknown> | null;
        subscribe: (listener: () => void) => () => void;
        publishSignal: (name: string, value: unknown) => void;
        command: (name: string, arg: unknown) => unknown;
      };
    };
  };
  plugin: {
    id: string;
    version: string;
    routePath: string;
  };
};
```

## 权限与能力对照

| permissions | 插件侧看到的字段 |
| --- | --- |
| （无） | `theme` `locale` `event` |
| `ui:toast` | `ui.showToast` `ui.setAppFullscreen` `ui.downloadBlob` `ui.pickLocalFiles` `ui.readIconSvg` |
| `nav:subtree` | `navigate` |
| `http:plugin-api` | `http.get/post/put/delete` |
| `ui:speech` | `speech.speak/stop/pause/resume` |
| `ui:window` | `window.*`，且必须是官方插件并且 `popout` 合法 |
| `modules:chat` | `modules.openThread` |
| `modules:point` | `modules.point`，且 `host.pointId` 必须是已登记扩展点 |
| `event:topic` | `event.onTopic` `event.offTopic`，且 `host.topics` 必须非空 |
| `event:channel` | `channel.get` `channel.set` `channel.on` `channel.watch` `channel.off` `channel.request` `channel.handle`。**须同时写非空 `host.channels`**，冻结门闩默认拒绝 |

只申请你真正要调用的权限。多写不会让界面多出按钮，少写则对应字段为 `undefined`。

另外两个方法不受 `permissions` 控制，宿主能力集恒定提供（缺省时为 `undefined`）：

- `api.registerExtension(contribution)`：在 `activate(api)` 里运行时补充登记扩展点贡献，入参 `{ pointId, slot, Component?, commands? }`。默认挂载位置仍写在清单 `host.pointId` / `host.slot`。
- `api.callCommand(pointId, name, arg?)`：调用宿主扩展点命令，等价于 `api.modules.point` 暴露的命令调用，但不要求 `modules:point` 权限（命令本身是否可执行仍由宿主目录裁决）。

`api.channel.on` 与 `api.channel.watch` 的差别：`on(name, handler, fireImmediately = true)` 的第三参可以关掉「订阅时立即回放最后一次值」；`watch(name, handler)` 固定为「订阅即回放」，等价 `on(name, handler, true)`。两者都返回取消函数。
