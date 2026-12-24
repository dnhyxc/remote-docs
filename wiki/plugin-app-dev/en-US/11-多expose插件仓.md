# Multi-expose plugin repo

When you need to ship several official plugins at once, and they share components, request wrappers, language packs, and styles, use one Remote with multiple exposes. Fictional project: `atelier-plugins`, port `9108`.

From the host’s point of view it is still “one manifest entry, one plugin.” The only difference is that these plugins’ `entry` values all point to the same `http://127.0.0.1:9108/mf-manifest.json`.

## 1. Suggested directory layout

```text
atelier-plugins/
  package.json
  vite.config.ts
  index.html
  src/
    main.tsx                 # standalone preview only
    styles.css
    types/host.ts
    i18n/
    hooks/useHostLocale.ts
    views/
      clip-player/index.tsx  # expose ./ClipPlayer
      phrase-book/index.tsx  # expose ./PhraseBook
      study-pad/index.tsx    # expose ./StudyPad
      gloss-card/index.tsx   # expose ./GlossCard
      book-badge/index.tsx   # expose ./BookBadge
      margin-notes/index.tsx # expose ./MarginNotes
      doc-talk/index.tsx     # expose ./DocTalk
    router/routes.tsx        # standalone preview routes; path aligned with the manifest routePath
```

One directory per expose. Shared UI, requests, and i18n go in the shared `src` layer. Do not let an expose entry run `main.tsx`.

## 2. Vite exposes

```ts
federation({
  name: 'atelier-plugins',
  filename: 'remoteEntry.js',
  manifest: true,
  exposes: {
    './ClipPlayer': './src/views/clip-player/index.tsx',
    './PhraseBook': './src/views/phrase-book/index.tsx',
    './StudyPad': './src/views/study-pad/index.tsx',
    './GlossCard': './src/views/gloss-card/index.tsx',
    './BookBadge': './src/views/book-badge/index.tsx',
    './MarginNotes': './src/views/margin-notes/index.tsx',
    './DocTalk': './src/views/doc-talk/index.tsx',
  },
  shared: {
    react: { singleton: true, requiredVersion: '^19.1.0' },
    'react-dom': { singleton: true, requiredVersion: '^19.1.0' },
  },
  hostInitInjectLocation: 'entry',
  dts: false,
  dev: { remoteHmr: true },
})
```

Before the first business imports in each expose file, first:

```ts
import '@/styles.css';
```

The host loads modules by expose and will not pull in global CSS for you. The plugin that omits this will have no styles on the main site.

## 3. How to split the manifest

Same `entry`, multiple plugins:

| id | expose | remoteName | Mounting |
| --- | --- | --- | --- |
| `atelierClipPlayer` | `./ClipPlayer` | `atelier-clip-player` | Top-level route + global sidebar |
| `atelierPhraseBook` | `./PhraseBook` | `atelier-phrase-book` | Layout + product area |
| `atelierStudyPad` | `./StudyPad` | `atelier-study-pad` | Layout + product area + popout window |
| `atelierGlossCard` | `./GlossCard` | `atelier-gloss-card` | Word-card action slot |
| `atelierBookBadge` | `./BookBadge` | `atelier-book-badge` | Reading toolbar |
| `atelierMarginNotes` | `./MarginNotes` | `atelier-margin-notes` | Reading right panel |
| `atelierDocTalk` | `./DocTalk` | `atelier-doc-talk` | Knowledge-document drawer |

Give each plugin its own `remoteName`, and point them all at the same `entry`. That avoids the “same name, different entry” conflict, and still lets the host register remote modules per plugin.

Top-level player example:

```json
{
  "id": "atelierClipPlayer",
  "remoteName": "atelier-clip-player",
  "expose": "./ClipPlayer",
  "title": { "zh-CN": "片段播放器", "en-US": "Clip player" },
  "routePath": "/atelier-clip",
  "entry": "http://127.0.0.1:9108/mf-manifest.json",
  "version": "1.0.0",
  "hostApiRange": "^1.0.0",
  "injectRoute": true,
  "menu": { "order": 20, "icon": "Puzzle" },
  "permissions": ["ui:toast", "nav:subtree"],
  "preload": "route",
  "enabled": true,
  "trust": "first-party"
}
```

If the player needs to pick a local video, adding `ui:toast` is enough, because `pickLocalFiles` shares this permission with Toast. After selection, use the returned `src` as the playback address.

## 4. Standalone preview

When developing the plugin repo locally, the main site is not present. Build a preview shell:

- `src/main.tsx` renders the preview routes
- Each preview route’s `path` is aligned with the manifest `routePath`
- Wrap the page in a mock `api`
- Drawer-style plugins can use a preview drawer to simulate the host slot, but the final check is still the main-site business page

Preview routes serve development only. When the host loads an expose, it does not go through these routes.

## 5. Language packs

Do not put plugin UI copy into the manifest `title`. Manifest titles are only for the host sidebar, the plugin center, and slot buttons.

Inside the plugin, the recommended approach is:

1. Provide your own `zh-CN` / `en-US` dictionaries.
2. Read the initial language from `api.locale`.
3. Subscribe to `api.event.on('locale')` and re-render after a switch.
4. Standalone preview may remember the last language in local storage, but once embedded in the main site, the host language takes precedence.

## 6. Requests

After declaring `http:plugin-api`, go through `api.http` uniformly. Do not implement another login flow inside the plugin. API paths and fields are agreed with your backend; `/api/atelier/...` in this chapter’s examples is only a placeholder, and you should replace it with your real APIs.

Host GET supports `{ silent: true }`, which suits silent refresh inside a drawer.

## 7. Fixed steps for adding an expose

1. Write the component in `src/views/<name>/index.tsx`, import `@/styles.css`, and `export default`.
2. In `vite.config.ts` `exposes`, add `'./YourExpose': './src/views/<name>/index.tsx'`.
3. Restart or wait for the dev server to regenerate the manifest. Confirm that the new expose already appears in `mf-manifest.json`.
4. Add a new entry to the main-site manifest, filling in the new `id`, `remoteName`, `expose`, and mounting fields.
5. Save the manifest and list it for the current account.
6. Accept at the entry that matches the plugin: global sidebar, layout page, product-area card, or business-page slot.

If step 3 is skipped, the main site reports that the expose failed to load. If step 4 is skipped, local preview works, but the main site cannot see the plugin at all.

## 8. Build notes

- Do not bundle `react` / `react-dom` into the Remote’s own package; leave them to the host singleton.
- Fix the dev server port at `9108`, and enable CORS.
- For production builds, point `base` and the manifest `publicPath` at the final static-asset domain.
- After changing code, run `pnpm build` again. The host uses the manifest content fingerprint for cache busting, so after a new artifact is published users do not have to wait for you to change the manifest `version`; still, incrementing `version` in the release record is recommended.
