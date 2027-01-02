# HostBridge and permissions

When the host renders a trusted plugin, it passes the following object to your `default` component:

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

`plugin` is read-only and has only these three fields. `api` is frozen after creation. Capabilities not listed in `permissions` do not appear on `api`; check that they exist before calling.

A trusted React `default` component receives this `{ api, plugin }` object. The host spreads it with `<Comp {...bridge} />` and does not pass a prop named `bridge`. The channel lives on `api.channel`. Writing `bridge?.api?.channel` leaves `bridge` as `undefined`, and optional chaining silently skips the write. Vue and iframe plugins read the channel from `bridge`.

A Vue plugin receives the same `bridge`; you hand it to the root component in `mount(el, bridge)`. The host may still later change `theme` / `locale` on `bridge.api`, so the Vue side should make `bridge` `reactive`.

**How permissions shape `api`**:

```mermaid
flowchart TB
    REG["Signed plugin manifest<br/>permissions / host.channels / host.topics / host.pointId / trust"] --> VER["verifyPlugin passes<br/>bridge built from the same verified descriptor"]
    VER --> FREEZE["freezeCapabilities → CapabilitySnapshot<br/>frozen default-deny whitelist"]
    HOSTCFG["Host createFederationApp<br/>channels.restricted / httpAllowedOrigins"] --> GATE
    FREEZE --> GATE["CapabilityGate.dispatch<br/>decides every call per plugin id"]
    FREEZE --> BRIDGE["createHostBridge trims api by permissions"]
    BRIDGE --> API["Frozen api"]
    API --> ALWAYS["Always present: theme / locale / event"]
    API --> CHAN["api.channel<br/>needs event:channel + non-empty host.channels"]
    API --> TOPIC["api.event.onTopic / offTopic<br/>needs event:topic + non-empty host.topics"]
    API --> PNT["api.modules.point<br/>needs modules:point + registered host.pointId"]
    API --> WIN["api.window<br/>needs ui:window + first-party + valid popout"]
    API --> OTHER["api.ui / http / navigate / speech / modules.openThread<br/>appear per permission, otherwise undefined"]
```

## Fields that are always present

### `api.theme`

- Type: `'light' | 'dark'`
- No permission gate.
- Represents the current host appearance. Hot-updated during render.
- If you need to recompute the UI when the theme switches, you can also listen with `api.event.on('theme', handler)`.

### `api.locale`

- Type: `'zh-CN' | 'en-US'`
- No permission gate.
- Other language values are collapsed by the host to `zh-CN`.
- When the language switches, listen with `api.event.on('locale', handler)`.

### `api.event`

An event bus isolated by plugin `id`. Events emitted by plugin A cannot be heard by plugin B.

| Method | Parameters | Description |
| --- | --- | --- |
| `on(event, handler)` | `event: string`, `handler(data?: unknown)` | Subscribe. The host pushes `locale` and `theme`. |
| `off(event, handler)` | Must pass the same function reference used originally | Unsubscribe. |
| `emit(event, data?)` | Custom event name and payload | Broadcasts only inside this plugin. |
| `onTopic(topic, handler)` | `topic: string`, `handler(envelope?: unknown)` | Subscribe to a host data topic. Returns an unsubscribe function. Requires permission `event:topic` and a non-empty `host.topics`; the topic name must also be in that array |
| `offTopic(topic, handler)` | Topic name, and the same function reference used originally | Unsubscribe from a topic. Same conditions as `onTopic` |

`on` / `off` / `emit` are always present and only send inside this plugin. `onTopic` / `offTopic` are `undefined` without the configuration. Topic names, envelope fields, manifest `host.writes`, and why `point.subscribe` must not refresh a list, are in [Host data topics](./14-宿主数据主题.md).

### `api.channel`

Requires `event:channel`; otherwise the whole object is `undefined`. **A non-empty `host.channels` list is also required**: `freezeCapabilities()` freezes it into `CapabilitySnapshot`, and `allowsChannel()` uses `gate.channels.has(shortChannelName(...))` — an empty set denies all channels. The restricted name `getUserInfo` is denied after normalization even if listed. Shared channels omit `scope`. Private write-back still uses the short name and passes `{ scope: 'plugin' }`; the host rewrites it to `{pluginId}.{name}`. Usage, error codes, and lab examples for each method are in [Host and sub-app channels](./15-主子全局通道.md).

`opts` fields:

| Field | Used by | Role |
| --- | --- | --- |
| `scope: 'plugin'` | Every method | Rewrite the short name to `{pluginId}.{name}`. Omit it to use the public name |
| `to` | `set` / `request` | Directed target. `'host'` means the main site; a string is a plugin id |
| `timeoutMs` | `request` | Milliseconds to wait for an answer. Defaults to 5000 |

#### `get(name, opts?)`

| Parameter | Required | Role |
| --- | --- | --- |
| `name` | Yes | Short name |
| `opts.scope` | No | `'plugin'` reads the private snapshot |

Returns a copy of the current snapshot. Never written, not written again after a refresh, or a list is present and the name is outside it, returns `undefined`. A trusted Remote reads the bus synchronously. An iframe reads the local cache; call `on` first.

#### `set(name, data, opts?)`

| Parameter | Required | Role |
| --- | --- | --- |
| `name` | Yes | Short name |
| `data` | Yes | Payload. Must be `structuredClone`-able; JSON length at most 64KB |
| `opts.scope` | No | `'plugin'` writes `{pluginId}.{name}` |
| `opts.to` | No | Deliver only to the target and the host; do not change the shared snapshot |

Without `to`, this overwrites that channel’s snapshot and notifies listeners. If a list is present and the name is outside it, throws `CHANNEL_DENIED`. A plugin overwriting a host channel also throws `CHANNEL_DENIED`. A trusted Remote returns synchronously. An iframe returns a Promise.

#### `on(name, handler, fireImmediately?, opts?)`

| Parameter | Required | Role |
| --- | --- | --- |
| `name` | Yes | Short name |
| `handler` | Yes | `(envelope) => void` |
| `fireImmediately` | No | Trusted Remote default is `true`: if a snapshot exists, replay it once at subscribe time. The iframe client has no such argument; the third argument is `opts` |
| `opts.scope` | No | `'plugin'` subscribes to the private channel |

Returns an unsubscribe function. If a list is present and the name is outside it, returns an empty unsubscribe.

#### `off(name, handler, opts?)`

| Parameter | Required | Role |
| --- | --- | --- |
| `name` | Yes | The same short name used when subscribing |
| `handler` | Yes | The same function reference used originally |
| `opts.scope` | No | If subscribe used `{ scope: 'plugin' }`, unsubscribe must pass it too |

Calling the unsubscribe returned by `on` is simpler.

#### `request(name, data, opts?)`

| Parameter | Required | Role |
| --- | --- | --- |
| `name` | Yes | Question channel name. The other side must `handle` the same name |
| `data` | Yes | Request payload |
| `opts.to` | No | Target. A plugin that omits it defaults to `'host'` |
| `opts.timeoutMs` | No | Timeout in milliseconds. Defaults to 5000 |
| `opts.scope` | No | `'plugin'` uses the private full name |

Returns a `Promise` that resolves to the other side’s `handle` return value. Does not change the channel snapshot.

#### `handle(name, handler, opts?)`

| Parameter | Required | Role |
| --- | --- | --- |
| `name` | Yes | Must match the channel name used by the other side’s `request` |
| `handler` | Yes | `(envelope) => unknown \| Promise<unknown>`. The return value is given to the requester |
| `opts.scope` | No | `'plugin'` registers on the private full name |

Returns an unsubscribe function. A later registration from the same writer on the same channel overwrites the earlier one.

Envelope fields:

| Field | Meaning |
| --- | --- |
| `channel` | A plugin sees the short name it passed in |
| `data` | This payload. Already cloned |
| `from` | `'host'` or the writing plugin id |
| `pluginId` | Receiver plugin id. Host listeners receive an empty string |
| `to` | Present only on directed delivery |

A trusted Remote returns `get` / `set` synchronously. An iframe `set` / `request` returns a Promise, `get` reads the local cache, and `on` has no `fireImmediately`. Channel names, snapshots, and rewriting after a refresh are in chapter 15.

When a plugin is unmounted, the host clears all listeners under that `id`, including topic listeners and channel listeners. Snapshots that plugin wrote are also cleared. You should still unsubscribe yourself in `deactivate` or on component unmount, to avoid stacked listeners after remounts.

## Permission `ui:toast` → `api.ui`

After declaring `ui:toast`, the host attaches the whole `api.ui`. The methods below share this one gate; there is no separate permission such as `ui:download`.

### `api.ui.showToast(options)`

```ts
api.ui.showToast({
  message: '已保存',
  type: 'success', // 'success' | 'error' | 'info'; defaults to info
});
```

### `api.ui.setAppFullscreen(full)`

- `full: boolean`
- Enter or exit app fullscreen. Returns `Promise<void>`.

### `api.ui.downloadBlob(options)`

```ts
const result = await api.ui.downloadBlob({
  fileName: 'notes.docx',
  data: bytes, // ArrayBuffer or Uint8Array
  mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
});
// result: { ok: boolean; hostToasted: boolean; message?: string }
```

- If `mimeType` is omitted, the current host treats it as docx.
- The desktop host shows the download result itself; in that case `hostToasted === true`, and the plugin should not show another success Toast.
- On failure, check `ok === false` and `message`.

### `api.ui.pickLocalFiles(options?)`

```ts
const files = await api.ui.pickLocalFiles({
  accept: '.mp4,.webm',
  multiple: true,
  title: '选择视频',
});
```

- User cancel: returns `null`.
- Success: always returns an array. For single select, the array length is 1.
- Each item: `{ path, name, src }`. On desktop `path` is an absolute path; on Web it may be only a file name; `src` can be used directly as a media URL.

### `api.ui.readIconSvg(url)`

- Converts a plugin-center icon URL into inlineable SVG markup.
- Returns `null` on failure.

## Permission `nav:subtree` → `api.navigate`

```ts
api.navigate('/atelier-react-lab/detail');
```

- `to` must be a string that passes `isRouteInSubtree(to, plugin.routePath)`, a **segment-boundary check**: `to` equals `routePath` or starts with `${routePath}/`, with `..` and backslashes rejected. `/plugin` does not allow `/plugin-evil`.
- Out of range throws `NAV_OUT_OF_SCOPE: <to>`.
- Navigation goes through the host-injected `mf.setNavigate`. In this repo `<FederationAppProvider>` injects `router.navigate` after creating the controlled Router, so plugin navigation obeys the React Router guards; only before injection does it fall back to `capabilities.navigate` (`window.location.assign`).
- A query string may be written after `routePath`, for example `/english-learning/atelier-phrases?view=list`; `isRouteInSubtree` strips `?` and `#` before comparing segments.

If a layout plugin uses a query string to switch an internal view, it should go through `api.navigate` so the host top bar and layout state can keep up.

## Permission `http:plugin-api` → `api.http`

Uses the main-site HTTP client that already carries the login session.

| Method | Parameters | Description |
| --- | --- | --- |
| `get(url, config?)` | When `config.silent` is true, the host error toast is not shown | GET |
| `post(url, body?)` | Request body | POST |
| `put(url, body?)` | Request body | PUT |
| `delete(url)` | none | DELETE |

The return value is the data after the host client unwraps it. If a business API still wraps `{ data }`, the plugin must unwrap it again itself.

## Permission `ui:speech` → `api.speech`

Speech capability that is independent of extension points.

### `speak(input)`

```ts
await api.speech.speak({
  text: 'Hello world',
  mode: 'utterance', // or omit; 'article' means read sentence by sentence
  onSentence: (sentence) => {},
  onAwaiting: (waiting) => {},
  isActive: () => true,
});
```

| Parameter | Description |
| --- | --- |
| `text` | Text to speak. If blank, it ends immediately. |
| `mode` | `'utterance'` plays the whole passage; `'article'` plays sentence by sentence. |
| `onSentence` | In article mode, called when the current sentence changes. |
| `onAwaiting` | Calls back `true` while waiting for speech synthesis, and `false` after playback starts. |
| `isActive` | In article mode, returning false stops further playback. |

The plugin cannot specify a cache directory. The host writes plugin speech into a fixed cache folder.

### Other methods

| Method | Description |
| --- | --- |
| `stop()` | Stop all current playback. |
| `pause()` | Soft pause. |
| `resume()` | Try to continue. Returns whether resume succeeded. |

## Permission `ui:window` → `api.window`

Also requires:

- `trust === "first-party"`
- `popout` in the manifest passes host validation

If either condition fails, `api.window` is `undefined`.

| Method | Description |
| --- | --- |
| `isPopout()` | Whether the current address is the manifest’s `popout.path`. |
| `getWindowId()` | Synchronous id of the current window. |
| `open({ handoff? })` | Open or focus the standalone window according to the manifest. `handoff` is written into the query string `?handoff=`. |
| `consumeHandoff()` | Read and consume the handoff value once. Looks at the address-bar `handoff` first, then sessionStorage. After a successful read, it is cleared. |
| `registerBeforeClose(fn)` | Register a before-close callback; it may be async. Returns an unregister function. |
| `sync.publish(msg)` | `msg` must have a non-empty `type`. The host overwrites `windowId`. |
| `sync.subscribe(handler)` | Receive messages from other windows. Returns an unsubscribe function. |

The cross-window channel is isolated by plugin. The message shape includes at least `type`; remaining fields are agreed by the plugin itself.

## Permission `modules:chat` → `api.modules.openThread`

```ts
api.modules.openThread(threadId);
```

- `threadId` must be a string; otherwise `INVALID_THREAD_ID` is thrown.
- The host calls the injected `navigate('/chat/c/<threadId>')`. In this repo `mf.setNavigate` routes it through React Router guards rather than a full-page reload.

## Permission `modules:point` → `api.modules.point`

Also requires that `host.pointId` can be found in the host extension-point catalog. A plugin receives **only the one point on its own surface**.

| Method | Parameters | Return | Description |
| --- | --- | --- | --- |
| `getContext()` | none | object or `null` | Current page context. Contains only keys declared by that point. `null` after leaving the page. |
| `getPayload(slot)` | Slot name, for example `'drawer'` | object or `null` | Payload written when that slot opens. `null` if the slot is not open. |
| `subscribe(listener)` | no-arg callback | unsubscribe function | Called when context changes, or when any slot on that point opens or closes. In the callback, call `getContext` / `getPayload` yourself. |
| `publishSignal(name, value)` | Signal name and value | none | The name must be `pending` or `stats` declared by that point; otherwise it is discarded. |
| `command(name, arg)` | Command name; pass `undefined` when there is no argument | The command’s own return value | The name must be in that point’s command table; otherwise `UNKNOWN_POINT_COMMAND` is thrown. If the page has left and the command is unbound, `POINT_COMMAND_UNBOUND` is thrown. |

### `pending` signal

Used for spinner state on word-card style buttons:

```ts
point.publishSignal('pending', {
  pluginId: plugin.id,
  key: word,
  on: true,
});
```

`pluginId` and `key` must be strings; `on` must be a boolean.

### `stats` signal

Used for top-bar statistics:

```ts
point.publishSignal('stats', { total: 20, loaded: 8 });
point.publishSignal('stats', null); // invalidate the current stats
```

`total` and `loaded` must convert to finite numbers.

### Command arguments by point

When calling, the second argument must be passed. If there is no argument, pass `undefined`.

| Point | Command | Argument | Result |
| --- | --- | --- | --- |
| `english.vocab.card` | `play` | Word-surface string, or `{ word }` | Speak that word |
| `english.vocab.card` | `stop` | `undefined` | Stop playback |
| `english.vocab.library` | `pickJsonFile` | `undefined` | Host opens a JSON file picker |
| `english.vocab.library` | `openCard` | `{ word, ... }` | Open the word-card detail drawer and mark that it came from the list |
| `english.dailyReading.article` | `play` | String to speak | Speak using the article cache |
| `english.dailyReading.article` | `stop` | `undefined` | Stop playback |
| `english.dailyReading.article` | `detailEntries` | `undefined` | `{ detail, list, import }` three booleans indicating whether the corresponding plugins are listed |
| `english.dailyReading.article` | `openDetail` | `{ word, translationZh?, example?, source? }` | Open word-card details |
| `english.dailyReading.article` | `openReading` | Bound by the reading page | Becomes unbound after leaving the page |
| `ebook.read` | `navigateToCfi` | CFI string | Jump to the highlight location |
| `ebook.read` | `openThought` | Thought-related payload | Open the corresponding thought |
| `ebook.read` | `closeIdeasList` | `undefined` | Close the reading-page drawer |
| All `english.*` points | `openDetailList` | `{ scope?: string }` or omitted | Open the vocabulary analysis list. `scope` accepts only identifiers that start with a letter and are at most 32 characters; invalid or omitted values fall back to the default scope |
| All `english.*` points | `openDetailImport` | `{ scope?: string }` or omitted | Open the import drawer |

In the word-card drawer payload, the host and existing plugins agree on these keys: `word` (required), `pos`, `ipa`, `translationZh`, `example`, `source`. `source === 'list'` means entry from the list.

The vocabulary-library import drawer payload may be:

- `{ scope: 'dailyReading' }`
- `{ scope: 'collect' }`
- `{ libraryId, title }`

## Type file recommended to copy

A plugin repository does not need to depend on the host package. You can keep your own types aligned with the tables above:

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

## Permissions and capabilities

| permissions | Fields the plugin sees |
| --- | --- |
| (none) | `theme` `locale` `event` |
| `ui:toast` | `ui.showToast` `ui.setAppFullscreen` `ui.downloadBlob` `ui.pickLocalFiles` `ui.readIconSvg` |
| `nav:subtree` | `navigate` |
| `http:plugin-api` | `http.get/post/put/delete` |
| `ui:speech` | `speech.speak/stop/pause/resume` |
| `ui:window` | `window.*`, and it must be an official plugin with a valid `popout` |
| `modules:chat` | `modules.openThread` |
| `modules:point` | `modules.point`, and `host.pointId` must be a registered extension point |
| `event:topic` | `event.onTopic` `event.offTopic`, and `host.topics` must be non-empty |
| `event:channel` | `channel.get` `channel.set` `channel.on` `channel.off` `channel.request` `channel.handle`. **Must be accompanied by a non-empty `host.channels`**; the frozen gate denies by default |

Request only the permissions you actually call. Extra entries do not add buttons to the UI; missing entries make the corresponding fields `undefined`.
