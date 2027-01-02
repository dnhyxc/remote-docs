# Open the black box 4: how style isolation and Portal work

> **Current implementation note (2026-12-29 declarative integration refactor)**: This chapter preserves the first-generation `createFederation` / hand-written Router / `globalThis` bus baseline for comparison. The current architecture authority is [17-声明式宿主接入重构](./17-声明式宿主接入重构.md) (`createFederationApp`, `<FederationApp>`, `<PointSlot>`, instance-scoped `FederationInstanceContext` and official presets); full code with line-by-line Chinese comments is in [声明式内核与自定义体系](../../plugins/声明式内核与自定义体系.md), [实例隔离与通信内核](../../plugins/实例隔离与通信内核.md), [声明式React绑定与预设](../../plugins/声明式React绑定与预设.md), [宿主声明式收口](../../plugins/宿主声明式收口.md), and [联邦CLI与最小宿主](../../plugins/联邦CLI与最小宿主.md). Where they conflict with this chapter, chapter 17 and the current source win.
>
> **Migration in this chapter**: capture window, claiming, selector rewriting, and Portal adoption are unchanged; the new `styleIsolation.enabled` / `isStyleIsolationDisabled()` switch short-circuits `attachPluginStyleIsolation` when disabled.

Plugin CSS and the Host share one `document`. Without isolation, a Remote’s `body { height: 100% }` would crush the host Toast; overlays mounted on `document.body` also miss plugin selectors. This article goes from “how one CSS rule is rewritten” to “how one overlay node is collected into the plugin container”.

Related source:

- `packages/federation-kit/src/style-isolation/` (the whole package)
- `packages/federation-kit/src/runtime/createPluginRuntime.ts` (the capture window wrapped around `loadRemote`)
- `packages/federation-kit/src/react/PluginView.tsx` (the long window during mount + DOM tagging)
- `apps/frontend/src/federation/host/HostPoint.tsx` (the drawer claims Portal)

---

## 0. Plain-language version

Two things must happen together:

1. **CSS rewrite**: turn a plugin-injected rule from `.btn` into `[data-mf-style-realm="…"] .btn`, so it only hits DOM tagged with the same realm.
2. **Overlay relocation**: nodes from Ant / Vue Teleport / a direct `body.appendChild` are remounted into that plugin’s `[data-mf-portal-scope]` container on `body`, and tagged with the same realm, so rewritten CSS can still apply to the overlay.

Without step 1, the Host is polluted; without step 2, drawers/dropdowns look “unstyled”.

---

## 1. What a realm is, and where it is tagged on the DOM

Source: `style-isolation/protocol/index.ts`

```ts
export function styleRealmKey(
	entry: string,
	remoteName?: string,
	pluginId?: string,
): string {
	try {
		const u = new URL(entry);
		u.search = '';
		u.hash = '';
		let path = u.pathname.replace(
			/\/(?:mf-manifest\.json|remoteEntry\.js)\/?$/i,
			'',
		);
		if (!path.endsWith('/')) path += '/';
		// Same Remote origin shares one realm, so multiple exposes in the same repo do not each invent their own prefix
		return `entry:${u.origin}${path}`;
	} catch {
		const named = remoteName?.trim();
		if (named && named !== pluginId) return `remote:${named}`;
		return `plugin:${pluginId || 'unknown'}`;
	}
}
```

The matching DOM attribute selector:

```ts
scopeSelector(realm) → `[data-mf-style-realm="${escaped}"]`
```

`PluginView` tags the trusted plugin root with three attributes:

```tsx
<div
	data-mf-plugin={pluginId}
	data-mf-style-realm={realm}
	data-plugin-root
>
	<Comp {...liveBridge} />
</div>
```

- `data-mf-plugin`: Portal claiming and debugging.
- `data-mf-style-realm`: rewritten CSS matches through this attribute.
- `data-plugin-root`: `html`/`body` selectors are rewritten to `[realm][data-plugin-root]`, so they hit only the plugin root, not overlays.

The portal scope and claimed overlay nodes also carry `data-mf-style-realm`.

Protocol version mark: `/*mf-iso:3*/`. If the CSS text already has the current mark + realm, skip re-transpiling.

---

## 2. Capture window: who decides “CSS inserted during this period belongs to whom”

### 2.1 A stack, not a singleton switch

Source: `sandbox/context.ts`

Each `beginPluginStyleCapture` pushes a `CaptureCtx` onto `captureStack`. `activeCtx()` takes the top of the stack. During nested loading (one plugin is loading and another mounts), only the top realm claims new styles. The stack lives on `globalThis` so dual kit entries do not each keep a copy.

`CaptureCtx` has four fields:

| Field | Role |
| --- | --- |
| `pluginId` | current plugin |
| `realm` | style realm |
| `entryOrigin` | Remote origin, used to claim same-origin `<link>` |
| `claimUnmarked` | short window `true`: unmarked new styles can also be claimed; long window `false`: only claim nodes with a positive Remote signal |

### 2.2 While downloading the Remote (short window)

`createPluginRuntime` → `runLoad`:

```ts
registerRemote(meta, bust);
const endCapture = beginPluginStyleCapture(
	meta.id,
	meta.entry,
	meta.remoteName,
	// claimUnmarked defaults to true: <link>/<style> injected during loadRemote belong to this plugin
);
try {
	mod = await loadRemoteApp(meta);
} finally {
	endCapture();
}
```

`beginPluginStyleCapture` step by step:

1. Compute the realm and push it onto `captureStack`.
2. `ensureHeadPatch()`: hijack `document.head.appendChild` / `insertBefore`; after insert, if there is an `activeCtx`, call `processNode`. Also `ensureCssomPatch()`.
3. `repairHostCriticalStyles()`: strip Host styles that were isolated by mistake (sonner, Host Vite ids) back to bare CSS.
4. `reclaimEntryStyles(ctx)`: scan existing style/link nodes in head and reclaim styles of the same entry in `reclaim` mode.
5. `MutationObserver` listens to `childList` on `document.head` (direct children only; empty style / HMR are handled by node-level observers).
6. Return cleanup: disconnect observers, pop the stack, `releaseHeadPatch` (restore native methods only when the refcount hits 0).

### 2.3 While the component is mounted (long window)

`PluginView`’s `useLayoutEffect`:

```ts
return attachPluginStyleIsolation(pluginId, entry, loaded?.meta.remoteName);
```

`attachPluginStyleIsolation` = `beginPluginStyleCapture(..., { claimUnmarked: false })` + `attachPortalScopeBridge`.

`claimUnmarked: false`: HMR / delayed CSS during mount is still captured, but Host global styles with no positive Remote signal are not claimed as the plugin’s.

### 2.4 Why head hijacking is required

When Vite / MF inserts `<style>` or `<link>` into head, they go through `appendChild`. MutationObserver alone is one tick late: unisolated CSS has already taken effect for a frame. After hijacking, `processNode` runs as soon as the insert finishes.

Patch depth is stored on `globalThis`. When two plugins mount at once, `depth` increments; native methods are restored only after the last one unmounts.

---

## 3. How a style node is claimed: `looksLikeRemoteStyle`

Source: `sandbox/reclaim.ts`

Decision order (return on first match):

1. Already marked `data-mf-host-style="1"` → never claim.
2. Already has `data-mf-style-origin` → claim only if it matches the current `entryOrigin`.
3. `data-mf-style-owner` is already this realm or this pluginId → claim.
4. owner is already some other `entry:` / `remote:` / `plugin:` key → explicitly do not claim.
5. `<link rel="stylesheet">` → claim only if `href` origin equals `entryOrigin`.
6. `<style>` text contains `[data-sonner-toaster]` → mark as Host critical style and reject.
7. Has `data-vite-dev-id`:
   - Hits a Host Vite root (`/apps/frontend`, `/packages/`, `/src/` with no `apps/`) → reject.
   - vite id contains the current entry’s host → claim.
   - Other `apps/<remote>` paths, and the stack top is this realm → claim.
   - Short window `claimUnmarked` and the stack top is this realm → claim remaining non-Host vite styles.
8. Production has no vite id, and the old owner still wraps this plugin’s `@scope` → can be upgraded to the realm.
9. `reclaim` mode: do not touch unmarked nodes.
10. Empty `<style>` is not claimed (sonner inserts an empty node then fills the full text; CSS-in-JS goes through `insertRule`).
11. Short window `claimUnmarked` and the stack top is this realm → claim unmarked non-empty style.

`processNode` only handles `HTMLStyleElement` and `link[rel=stylesheet]`; other nodes are ignored.

---

## 4. How rewriting happens after claiming

### 4.1 `<style>`: `scopeStyleElement`

1. Check Host critical CSS again; on a hit, mark as Host and return.
2. Text is empty: attach a MutationObserver, then run `looksLikeRemoteStyle` + this function after the text appears.
3. Already isolated to this realm and no rewrite needed: if the current `mf-iso` mark is missing, upgrade the protocol; attach the HMR observer.
4. Otherwise `el.textContent = wrapWithPrefix(text, sel, realm)`, and set `mfScoped` / `mfStyleOwner=realm` / `mfStyleOrigin`.
5. Listen for text replacement only on styles with `data-vite-dev-id`. antd cssinjs and similar runtimes rely on `insertRule`; wrapping their `textContent` again would fight itself and freeze the whole page.

When the HMR observer finds the text needs re-isolation: first `disconnect`, then clear `mfScoped`, then call `scopeStyleElement`, so `set textContent` does not re-enter the callback synchronously.

### 4.2 `<link>`: `scopeLinkElement`

1. If head already has `style[data-mf-from-link=href]`, reuse it and disable the original link.
2. Otherwise `fetch(href, { credentials: 'omit', mode: 'cors' })`.
3. Immediately `el.disabled = true` to shorten the unisolated window.
4. Create a new `<style>`, write the CSS after `wrapWithPrefix`, and insert it after the link.
5. CORS / offline failure: keep the original link and do not block functionality (isolation degrades).

### 4.3 CSSOM: `insertRule`

antd and similar libraries do not change `textContent`; they call `sheet.insertRule('.foo{}')`. `ensureCssomPatch` wraps it:

1. Read `data-mf-style-owner` from `sheet.ownerNode` as the realm.
2. If there is still no owner and there is a current `activeCtx`, write the stack-top realm as owner (this specifically collects Remote CSS-in-JS during the long mount window; at that point `claimUnmarked=false`, so the head observer will not claim unmarked styles).
3. `transpileStyleRule` prefixes this one rule.
4. Then call the native `insertRule`.

Sheets the Host marked `mfHostStyle` are not transpiled.

---

## 5. How selectors are rewritten: `transpileStyleText`

Source: `css/transpile.ts`

The entry of `wrapWithPrefix` is `transpileStyleText`:

1. Empty text is returned as-is.
2. `alreadyScoped` (current mark + realm selector are both present) → skip idempotently.
3. `unwrapScope` strips the outermost `@scope (...) { … }`, then clears historical `mf-iso` marks.
4. Extract `@import`, `@font-face`, `@namespace`, then hoist them to the front of the file (fonts must stay global).
5. Hand the remaining body to `prefixCssRules`.
6. Prefix the body with `/*mf-iso:3*/`.

`prefixCssRules` is a hand-written scanner that splits by comments / whitespace / at-rules / ordinary rules:

| Fragment | Handling |
| --- | --- |
| `/* ... */` | copy as-is |
| `@import` / `@charset` and other blockless statements | as-is |
| `@keyframes` / `@font-face` / `@property` / `@page` | whole block as-is (the inside is not selectors) |
| `@media` / `@supports` / `@layer` / `@container` / `@document` | keep the prelude, recurse `prefixCssRules` inside |
| unknown at-rule | conservatively as-is |
| ordinary rule `selector { decls }` | prefix the selector; if the selector is entirely `:root`/`:host`, strip Host theme variable declarations |

`prefixOneSelector`:

| Original | Rewrite result |
| --- | --- |
| `.x` | `[realm] .x,[realm].x` (descendant + same element, covering the overlay root itself) |
| starts with `:root` | replace with realm (variables can sit on the overlay root) |
| starts with `html` / `body` | replace with `[realm][data-plugin-root]`, so Toast does not pick up `height:100%` |
| inside `:is(html, body)` | tokens map the same way, otherwise after double prefixing they would never match |
| already contains the current realm selector | as-is, to avoid a duplicate prefix |

`stripHostThemeDecls`: custom properties on `:root`/`:host` that match `themePropPattern` (by default `--theme-*`, `--background`, `--primary`, etc.) are stripped, so after embed they inherit the host site. `--color-*` / `--el-*` are not on the default list and are kept. The Host can override with `configureStyleIsolation({ themePropPattern })`.

`findMatchingBrace` skips comments, strings, and escaped quotes. Selectors often contain `\"` (for example Tailwind’s `.after\:content-\[\"\"\]`); if an escaped quote is treated as the start of a string, `@layer utilities` pairing fails, and later `html/body/#root` leak wholesale onto the Host.

---

## 6. Portal: why overlays must relocate

### 6.1 What the container looks like

Source: `portal/scopeDom.ts`

`ensureBodyPortalScope(pluginId)` creates or reuses on `body`:

```html
<div
  data-mf-plugin="vocabDetail"
  data-mf-style-realm="entry:http://localhost:9008/..."
  data-mf-portal-scope="vocabDetail"
  data-mf-portal-stamp="1"
  style="position:fixed;inset:0;width:100%;height:100%;...;pointer-events:none;z-index:1000;"
></div>
```

- Full-screen `fixed`, itself `pointer-events:none`, clicks pass through to the main UI.
- Also insert a Host style: `[data-mf-portal-scope]>*{pointer-events:auto;}`, so the subtree gets clicks back.
- `z-index: 1000` is below the Host Toaster, so it does not block Toast hover.
- On create, `bodyPatchBusy = true`, so this `appendChild` is not collected again by the Portal patch.

### 6.2 Who creates the container, and when

| Entry | What it does |
| --- | --- |
| `attachPortalScopeBridge` | plugin mount: register `portalPlugins`, create the scope, reclaim Element Plus stray `#*-popper-container-*` |
| `ensurePluginPortalScope` | only prepare the container; do not change global claiming. The drawer uses the return value as `container` |
| `claimPluginPortalTarget` | claim synchronously before opening a shell that will Portal, so the first-frame `createPortal` already enters the scope |

Unmount: the cleanup of `attachPortalScopeBridge` first removes itself from `portalPlugins`, then tears down the scope in `queueMicrotask`. Parent `useLayoutEffect` cleanup runs before the child-tree portal’s `removeChild`; if the scope is torn down synchronously and native `removeChild` is restored, React calling it on body again raises `NotFoundError`.

### 6.3 Claim priority

`resolveClaimPluginId()`:

1. **override**: written explicitly by `claimPluginPortalTarget`.
2. **lastTouched**: the plugin recorded by the `pointerover` / `focusin` bridge.
3. **activeElement** falls inside some plugin tree.
4. **sticky hover**: some scope contains `:hover`.

`claimIdFromElement`: first check whether it is inside some `data-mf-portal-scope`; otherwise look at the nearest `[data-mf-plugin]` (excluding stamp and the scope itself).

With no claim, `retargetPortalContainer` returns body as-is, the overlay still mounts on body → rewritten plugin CSS cannot hit it.

### 6.4 `createPortal` patch

```ts
ReactDOM.createPortal = (children, container, key) => {
	if (isHostProtectedPortalChildren(children)) {
		return nativeCreatePortal(children, container, key);
	}
	const next =
		portalPlugins.size > 0 || portalState.portalClaimOverride
			? retargetPortalContainer(container)
			: container;
	return nativeCreatePortal(children, next, key);
};
```

The Host’s own toaster (`data-sonner-toaster` / `data-mf-host-portal` / class containing `toaster`) is not remounted. Remount only when the target is `document.body` or `document.documentElement`.

### 6.5 `body.appendChild` patch

Some libraries skip `createPortal` and call `document.body.appendChild(node)` directly. Patch logic:

1. Caller is not body/html, or there is currently no plugin and no override → native path.
2. Node is script/style/link, already a portal scope, already stamped, sonner, `data-mf-host-portal` → do not collect.
3. Otherwise `retargetBodyMount` swaps the parent to that plugin’s scope, native-appends onto the scope, then `stampRealmOnPortalNode`.

`removeChild` / `replaceChild`: the caller still operates on body, but the child’s actual parent is already the scope. `resolveRetargetedChildParent` operates from the actual parent instead, avoiding `NotFoundError`.

After the last plugin unmounts, `maybeReleaseBodyPortalPatch` restores the native methods.

### 6.6 How the Host drawer uses this

When `HostPoint` draws a drawer:

```ts
const portalContainer =
	session.open && plugin
		? ensurePluginPortalScope(plugin.id, styleRealmKey(...))
		: undefined;

// Before opening (trigger click / body mount while not yielding)
claimPluginPortalTarget(plugin.id, styleRealmKey(...));

<Drawer container={portalContainer} ...>
	<PluginHostPage part="drawer" />
</Drawer>
```

On close or unmount, `clearPluginPortalClaim`. When yielding (conceal), the list-layer claim is not cleared, so the body is not moved into the detail layer and then unmounted as a whole tree. `ensurePluginPortalScope` always returns that plugin’s own scope, so after yielding, drawing still mounts in the original place.

### 6.7 Which nodes are not collected

- Already inside some `data-mf-portal-scope`
- The Host’s own `data-mf-host-portal` / sonner toaster
- `data-mf-portal-stamp` nodes
- script / style / link / meta / noscript / template / base

---

## 7. Timeline when the two layers work together

```mermaid
sequenceDiagram
  autonumber
  participant Ensure as ensurePlugin / loadRemote
  participant Capture as Style capture short window
  participant Head as document.head hook
  participant View as PluginView mount
  participant Portal as Portal adoption

  Ensure->>Capture: beginPluginStyleCapture(claimUnmarked=true)
  Capture->>Head: head.appendChild hijacked
  Head->>Head: new style/link -> looksLikeRemoteStyle -> transpile<br/>adds mf-iso marker and realm prefix
  Ensure->>Capture: endCapture()
  Ensure->>View: render Remote
  View->>View: root node gets data-mf-plugin / data-mf-style-realm
  View->>Portal: attachPluginStyleIsolation(long window claimUnmarked=false)
  View->>Portal: Remote createPortal(body) -> relocated to portal-scope with realm
  Note over View,Portal: Host drawer opening calls claimPluginPortalTarget to adopt overlay container
```

```text
ensurePlugin → loadRemote
  ├─ beginPluginStyleCapture (short window, claimUnmarked=true)
  │    head.appendChild is hijacked
  │    new <style>/<link> → looksLikeRemoteStyle → transpile → /*mf-iso:3*/ + realm prefix
  │    insertRule → transpileStyleRule
  └─ endCapture

PluginView mount
  ├─ root node data-mf-plugin / data-mf-style-realm / data-plugin-root
  ├─ attachPluginStyleIsolation (long window claimUnmarked=false + portal bridge)
  └─ Remote renders; if createPortal(body) → remounted into portal-scope, and stamped with realm

HostPoint opens drawer
  ├─ claimPluginPortalTarget
  ├─ Drawer container = portal-scope
  └─ plugin overlay CSS hits overlay nodes under [realm]
```

---

## 8. Self-check after reading

1. Why do multiple exposes of the same Remote share one `entry:…` realm, instead of one realm per pluginId?
2. Why is `claimUnmarked: false` during mount?
3. If the drawer does not `claimPluginPortalTarget`, where might the first-frame overlay mount?
4. After `html, body { height: 100% }` is rewritten into what, why does it not crush the Host Toast?
5. Why can an empty `<style>` not be claimed at the moment of insert?
6. How does the `insertRule` patch fill in owner for unmarked styles during the long mount window?
7. Why must plugin unmount `queueMicrotask` before tearing down the portal scope?
