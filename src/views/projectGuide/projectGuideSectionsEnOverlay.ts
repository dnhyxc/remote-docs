/**
 * 产品指南独立页的英文正文（与 projectGuideSections.ts 中章节/条目 id 一一对应）。
 */
export const PROJECT_GUIDE_SECTION_TITLES_EN: Record<string, string> = {
	'pg-s1': '1. What you can do with it',
	'pg-s2': '2. Desktop vs browser',
	'pg-s3': '3. Quick start (about 5 minutes)',
	'pg-s4': '4. Chat in depth',
	'pg-s5': '5. Knowledge base in depth',
	'pg-s6': '6. Markdown authoring',
	'pg-s7': '7. Shortcuts',
	'pg-s8': '8. Recommended settings',
	'pg-s9': '9. FAQ',
	'pg-s10': '10. Glossary',
	'pg-s11': '11. Sharing, RAG mode, and UI language',
	'pg-s12': '12. More in the Knowledge editor',
	'pg-s13': '13. English learning (word packs, quotes, favorites)',
	'pg-s14': '14. Going deeper',
	'pg-s15': '15. About window and legal pages',
	'pg-s16': '16. E-books (bookshelf & reader)',
	'pg-s17': '17. Plugin center (module management)',
	'pg-s18': '18. Operations admin: PM2 service logs',
	'pg-s19': '19. Notifications and contact email',
};

export const PROJECT_GUIDE_ITEMS_EN: Record<
	string,
	{ title: string; description: string }
> = {
	'pg-s1-1': {
		title: 'Chat',
		description:
			'Ask questions, discuss plans, polish writing, and collaborate on code and documents.',
	},
	'pg-s1-2': {
		title: 'Knowledge base',
		description:
			'Capture notes in Markdown (cloud or local), then reuse them while writing and searching.',
	},
	'pg-s1-english': {
		title: 'English learning',
		description:
			'Stream themed word packs and classic sentences; import JSON into libraries with paginated browsing, pull history, multi-session Agent chat, favorites, and one-click Word (DOCX) export. Main flows require signing in.',
	},
	'pg-s1-3': {
		title: 'Rich Markdown',
		description:
			'Math (KaTeX), code highlighting, task lists, Mermaid diagrams—suited for technical notes and specs. External links in the text open in a new tab by default, without replacing the current app page.',
	},
	'pg-s1-4': {
		title: 'Desktop experience',
		description:
			'On desktop you get deeper OS integration: global shortcuts, folder pickers, launch at login, and more.',
	},
	'pg-s2-1': {
		title: '2.1 Desktop (recommended)',
		description:
			'Best when you need stronger local capabilities: global shortcuts, choosing a folder for files, startup options—ideal for heavy writing and long-term knowledge management.',
	},
	'pg-s2-2': {
		title: '2.2 Browser',
		description:
			'Good for quick access. Features are limited to what the web platform allows; some actions show “desktop only.” When logged out you can still browse the home page, open Knowledge (local mode by default), and read some public pages (product guide, release notes, policies, etc.). Flows that need an account (e.g. Chat) will prompt you to sign in after you enter.',
	},
	'pg-s3-1': {
		title: '3.1 First-time suggestions',
		description:
			'(1) Open Chat and ask about a real task (e.g. weekly report or comparison).\n(2) Open Knowledge and save conclusions as Markdown.\n(3) If you write technical docs, try task lists, math, and Mermaid.',
	},
	'pg-s3-2': {
		title: '3.2 Typical workflows',
		description:
			'Chat then capture: outline in chat, then persist conclusions in Knowledge.\nOrganize sources: turn links and summaries into searchable Markdown.\nSpec writing: Background → Goals → Options → Trade-offs → Conclusion, plus Mermaid flow or sequence diagrams.',
	},
	'pg-s3-3': {
		title: '3.3 Home “Quick start”: steps vs top bar',
		description:
			"The step list and the top “quick start” button differ: the top button still opens /chat. The “Create account” step opens Login with the registration form (URL carries mode=register so refresh or copy keeps you on register). “Get started” steps match the top bar and open Chat. Toggling login/register syncs the address bar; history usually uses replace to avoid stacking duplicate /login entries. Opening /login?mode=register from a bookmark also lands on register.\nDemo account: when the site has a demo test account configured, visiting the homepage with a special parameter auto-fills the username and password on the login page (password shown as masked dots ••••; inspecting elements won't leak the real password) for one-tap login. Once logged in as the test account, modifying profile, purchasing membership, resetting password, and binding/unbinding WeChat are disabled; the email on the profile page is masked (e.g. d•••e@xx.com). When env vars are not configured, this feature does not affect regular users.",
	},
	'pg-s3-4': {
		title: '3.4 How to enable plugins: off by default & cross-device sync',
		description:
			'If you don’t see a feature entry on the sidebar or home page (Learning notes, Ideas list, or another independent module), it’s probably just not enabled yet.\n1) Open the Plugin Center: every available independent module shows as a card. Each card has a toggle on the right, with the module version and a short intro next to the title.\n2) Everything is off by default: the first time you sign in with a new account, all feature modules stay off. The sidebar and home stay uncluttered, so you can enable what you want at your own pace.\n3) Toggle ON (publish): the module registers its entry points in the UI immediately—the sidebar may gain a menu item, and the home screen may show a new card or shortcut. The module code loads on-demand at runtime; if loading fails, you get a stable hint and can usually retry manually without a blank screen.\n4) Toggle OFF (unpublish): the module’s entry points disappear instantly. If you were already on that module’s page when you turn it off, the page unloads automatically and returns you to a safe empty state so you don’t keep looking at a removed module.\n5) Account-level cross-device sync: enablement preferences are saved against your signed-in account. Modules you turned on in a browser on Computer A auto-mount in the same state when you sign in on Computer B or in the desktop app using the same account. Switching accounts—signing out into another account, or being redirected to sign in again after a session expiry—also refreshes the side entries automatically to match the NEW account’s preferences; no manual refresh needed.\n6) Old local records auto-migrate once: if you previously stored enablement history only on this device in an older version, the first time you open the Plugin Center after signing in, those preferences are migrated ONCE from local storage into the account’s cloud preferences. After migration, even clearing browser cache won’t lose them.\n7) Switch/label interaction details: each card’s toggle is correctly paired with its own label text. Clicking the toggle itself or the enable/disable label text to the right of the SAME card flips THAT card’s state only; you never toggle the wrong card by mistake. Mouse and keyboard both work reliably even with dozens of switches on the same page.\n8) Readable failure reasons: if the Plugin Center or registry fails to load, the page tells you specifically whether it’s “no network connection,” “expired credentials—please sign in again,” “malformed registry—contact maintainers,” or “other internal error”, so you can try reconnecting / re-signing in before asking for help.',
	},
	'pg-s3-5': {
		title: '3.5 Home hero stage card & focus carousel',
		description:
			'The first screen you see when opening the home page is made of two parts: a Stage Card (shell) and a Focus Carousel (content). Below them are the showcase grid, step list, and quick links.\nStage Card (shell): top to bottom—top brand bar (brand name + subtitle + a pulsing status dot on the right), the focus carousel main content area, the bottom watermark (a large brand wordmark that gradients with the current accent color), and the bottom entry bar (evenly spaced quick-action buttons, usually three: left-aligned / center / right-aligned). The bottom entries differ from the “quick start” steps below—the entries jump straight to core features (e.g. Knowledge, Chat), while the steps offer more detailed onboarding guidance.\nMouse-follow 3D tilt & layered parallax: moving the mouse into the hero card tilts the whole card slightly toward the cursor (3D rotation), while the top bar, bottom bar, main content, and watermark shift by different amounts in the opposite direction, creating a layered parallax depth. The card smoothly resets when the mouse leaves. If your system is set to “reduce motion”, tilt is disabled; when the card scrolls off-screen it stops computing.\nFocus Carousel: the main content area shows multiple carousel slides, each with a number badge, a two-tone title (main color + accent color), a subtitle, and a set of clickable action buttons. Interactions: auto-play (advances every ~5 s; pauses while the mouse hovers over the carousel, resumes on leave); arrow navigation (left/right arrows in the bottom control bar); dot navigation (dots jump to a specific slide; the active dot widens and highlights); counter (shows current / total); touch swipe (swipe left/right on touch devices; vertical scrolling is not intercepted); horizontal wheel/trackpad (swipe horizontally on a trackpad to change slides; vertical scroll is not intercepted).\nControl bar left hint: on desktop wide screens, a short hint text (e.g. a services overview) appears on the left of the control bar; it hides automatically on narrow screens.',
	},
	'pg-s4-1': {
		title: '4.1 Basic prompts',
		description:
			'Structure prompts with context, goal, constraints (length, tone, audience, steps vs comparison), and desired format (e.g. table or numbered steps). Example: “PRD review—need a one-page summary, under 300 words, bullet list.”',
	},
	'pg-s4-2': {
		title: '4.2 Streaming, stop, and continue',
		description:
			'Streaming: replies appear as they generate.\nStop: end early if you already have what you need.\nContinue: extend the current answer.\nCode block horizontal scroll: while a reply is streaming, scroll sideways inside a fenced code block to read long lines; this works even after the closing fence if the model keeps writing prose below.\n- **Code block & diagram visual unification**: Code blocks and Mermaid diagram blocks have symmetric shells and consistent coloring; toolbars (copy, download, toggle code/diagram) keep bottom-only rounded corners when pinned; borders and toolbar backgrounds follow the accent color.\nBranches & regeneration: work in a message tree; shared read-only pages try to keep order and layout consistent in complex branch cases.\nServer-side generation now goes through the SiliconFlow-compatible API; you use Chat the same way—no extra setup.',
	},
	'pg-s4-3': {
		title: '4.3 Web search and citations',
		description:
			'Ask for up-to-date info or sourced answers. You can require authoritative sources, clickable citations, or “sources first, then summary.”',
	},
	'pg-s4-4': {
		title: '4.4 Attachments and OCR',
		description:
			'Upload images or screenshots and ask to extract text, summarize, or turn tables into Markdown. After upload, attachments appear above the input; tap an image card to preview. Chinese filenames are handled automatically; web and desktop can preview in chat without opening a new tab. On the production website, preview uses the same site address as chat—no separate static image gateway is usually required. If preview still fails after upgrading, redeploy frontend and backend and restart services. When you send a message with images, the server first recognizes on-screen text and scene details, then passes that to the chat model. That recognition step is independent of the chat model you choose in Settings. Self-hosted instances need a Zhipu API credential on the server for image attachments to work.',
	},
	'pg-s4-5': {
		title: '4.5 Desktop voice input (Tauri)',
		description:
			'On desktop, hover the round main button to open the input mode menu and switch between text and voice. In voice mode, tap to speak; recognized text fills the input continuously; tap again to stop. Edit before sending. Menu strings follow the UI language.',
	},
	'pg-s4-6': {
		title: '4.6 Unified send button visuals',
		description:
			'The send buttons in the main chat input and the knowledge-base assistant input now share one lightweight style (tinted gradient + soft ring) that sits better on card backgrounds in dark themes. The stop-generation button and the desktop voice input-mode menu interactions (hover to expand, leave to close after a delay, tap to send) are unchanged.',
	},
	'pg-s4-7': {
		title: '4.7 Input toolbar buttons: History and Share',
		description:
			'History: the History button next to New Chat in the input toolbar opens the session drawer; while the drawer is open the button stays highlighted and disabled until you close it. Share: the Share button after Web Search enters share selection (pick the Q&A pairs to include, then generate a link); it appears only inside a session that has finished loading and is disabled while a reply is generating.',
	},
	'pg-s5-1': {
		title: '5.1 Cloud vs local',
		description:
			'Cloud suits multi-device sync; local keeps Markdown in a folder you control. When logged out, Knowledge defaults to local mode and hides irrelevant entries (e.g. recycle bin).',
	},
	'pg-s5-2': {
		title: '5.2 Create and edit',
		description:
			'Create a doc (title + body), write Markdown, then save manually or rely on auto-save. Suggested outline: title, background, goals, conclusion first, reasoning, todos, references.',
	},
	'pg-s5-3': {
		title: '5.3 Save modes',
		description:
			'Manual save for explicit checkpoints; overwrite when updating one canonical doc; debounced auto-save after you pause typing to reduce lost work. Both manual and auto-save format the document before persisting. Long drafts favor auto-save; structured edits may favor manual save.',
	},
	'pg-s5-4': {
		title: '5.4 Local folders: scan, open, delete, external editors',
		description:
			'Folders are scanned recursively for Markdown. Edit in-app or open in an external editor (e.g. Cursor). On desktop, hovering a list row also shows a Reveal in Finder button that opens the system file manager (macOS Finder / Windows Explorer) and selects the file. On desktop, delete behavior depends on source: local files affect disk only; cloud entries linked to local files may offer delete local only, cloud only, or both.',
	},
	'pg-s5-5': {
		title: '5.5 Trash: edit, restore, and permanent deletion',
		description:
			'Moving a cloud document to Trash preserves its original id, category, visibility, comments, and likes, while hiding it from library lists, public details, and RAG retrieval. New shares are blocked. Existing shares stop live reads; if a creation-time snapshot exists, the established fallback still serves that snapshot. Open the item from Trash to edit the title or body; manual and automatic saves update the same trashed record without creating a library item, and the editor share action stays disabled until restoration. Restore one or many items to recover the original ids, categories, visibility, and comments, then rebuild vectors from the latest content. Permanent single or batch deletion asks for confirmation and removes documents, comments, likes, vectors, and related assistant sessions; deleting the document currently open in the editor resets it to a new draft.',
	},
	'pg-s5-15': {
		title: '5.15 When an administrator takes a document down',
		description:
			'If an administrator takes a knowledge document down, it disappears from library lists, the Public tab, category counts, and search, and even the author cannot open it.\n\n• Opening an old page: visiting the document shows “This document has been taken down” with a link to the admin knowledge page to see the reason; the link stays clickable for five seconds, and the notice also shows the administrator’s latest contact email for appeals or questions\n• Share links: shares created before the takedown stop working immediately, even when a body snapshot was stored\n• Knowledge Q&A: questions no longer use that document, and neither answers nor citations include it\n• What the author can do: while it is down the author cannot edit it, change visibility, move it to Trash, restore it, or delete it permanently; comments and likes are kept and not cleaned up\n• Restoring: after an administrator puts it back, the document becomes visible again according to its original public setting with no re-save needed, and the next question can retrieve it\n• Who can act: only super administrators can take documents down or put them back; regular admin users see the taken-down badge and reason but not the buttons',
	},
	'pg-s5-16': {
		title: '5.16 Why trashed documents restore faster',
		description:
			'When you move a cloud document to Trash, its retrieval data (vector chunks) is no longer deleted; it is kept and marked as trashed.\n\n• Q&A is unaffected: those chunks are skipped during retrieval, so trashed documents never appear in answers or citations and do not take the place of in-library documents\n• Unchanged restores skip recomputation: if you did not change the title or body in Trash, restoring reuses the original retrieval data with no re-chunking or re-embedding, so long documents come back noticeably faster\n• Edited restores are rebuilt: documents whose title or body was changed in Trash, or legacy trashed documents whose retrieval data was already gone before this change, are rebuilt from the latest content, so Q&A matches the new text\n• No half-restored state: restore prepares retrieval data first and only then returns the document to the library; if that fails the document stays in Trash, so you never see a restored item that Q&A cannot find\n• Permanent deletion still cleans up: deleting from Trash permanently still removes retrieval data, comments, likes, and assistant sessions and cannot be undone\n• Implementation and boundaries: see the knowledge trash vector tagging topic',
	},
	'pg-s5-6': {
		title: '5.6 In-document AI assistant (logged in)',
		description:
			'When logged in while editing Knowledge, use the doc assistant at the bottom for multi-turn help on the current Markdown—polish, summarize, or Q&A.\nHidden when logged out; local editing still works.\nLong threads: scroll-to-bottom / scroll-to-top near the input; during streaming, scroll back to follow the latest output; after streaming ends, if you had scrolled up to stop auto-follow, the list stays where you left it.\nSend selected text to the assistant (context menu or ⌘/Ctrl+Shift+V) for AI or RAG follow-ups; the input auto-focuses with the caret at the end of the inserted text; overlapping selections may be deduped (per release).\nSkill slash picker: type / in the assistant input to multi-select saved Skills, then send; replies follow the selected Skills while messages stay in the current document assistant session and history drawer; applied Skill names appear on the reply; the tip remains after refresh or after saving a draft into a formal document. Unsaved drafts can use Skills too, with history separate from saved documents.\nMulti-turn: AI mode uses saved session history within the token budget; RAG mode mainly uses retrieved chunks each turn. Backend generation is aligned with main Chat via SiliconFlow; interaction is unchanged.\nDesktop: text/voice input like Chat, follows UI language; dictation fills the input live and stays after you stop recording.\nGenerate outline: in AI mode (not RAG), use “Generate outline”; the TOC is prepended or the top heading is normalized to “## 目录”; skipped if that heading already exists; anchor-only lists get the heading only.\nStreaming: no “thinking process” block; the generating spinner animates correctly.',
	},
	'pg-s5-7': {
		title: '5.7 Long-form editing',
		description:
			'For long articles (e.g. tens of thousands of characters) with the doc assistant open, typing in edit-only mode for title, body, and assistant questions should feel noticeably smoother. Preview and split preview still render the full document after switching; save, auto-save, and assistant send behavior are unchanged.',
	},
	'pg-s5-8': {
		title: '5.8 Local folder tree browsing',
		description:
			'When using local knowledge base mode on desktop, after selecting a folder the app automatically scans for Markdown files and displays them as an expandable folder tree.\n\n• Folder structure: hierarchy is built from the actual file paths; empty folders are automatically filtered, showing only paths with .md files\n• Expand/collapse: click a folder row or press Enter/Space to expand or collapse subfolders; the selected root folder is expanded by default\n• File operations: click a file row to edit in-app; use the right-click or action button to open in an external editor or delete the file\n• Hierarchy indentation: files are indented by their folder level for easy identification\n• Cloud mode unaffected: only local folder mode uses the tree view; the cloud knowledge base still uses the list view',
	},
	'pg-s5-9': {
		title: '5.9 Title search (list and trash)',
		description:
			'When your knowledge base or trash has many entries, use the top search box in either drawer to quickly find documents by title.\n\n• Trigger: type a title keyword (e.g. "Weekly", "API") and press Enter to submit; no request fires while typing, so the list does not refresh on every keystroke\n• Cloud mode: the backend runs a paged fuzzy title query and remains compatible with scroll-to-load-more\n• Local folder mode: filtering happens in the frontend; after matching files are found, all parent folders containing matches are auto-expanded so you do not need to open directories by hand\n• Trash support: the trash drawer also supports title filtering; when no matches are found, a specific "No matching documents" hint is shown\n• Case insensitive: matching ignores letter case so "Report" and "report" give the same results\n• Clear search: delete all text and press Enter once more (or leave only whitespace) to restore the full list',
	},
	'pg-s5-10': {
		title: '5.10 Knowledge base category management',
		description:
			'In the cloud knowledge base list drawer, you can use categories to organize many documents.\n\n• Category tab bar: below the search box there is a horizontally scrollable tab bar with "All", each category name (with a document count badge), and "Uncategorized" (shown only when uncategorized documents exist). Click a tab to filter by that category\n• Manage categories: click the "Manage categories" button to the left of the tab bar to open a dialog where you can create, rename, delete, and reorder categories with up/down arrows\n• Default categories: the first time you open category management, 5 default categories are auto-created (Chinese: Notes / Docs / Tutorials / Work / Other; English: Notes / Docs / Tutorials / Work / Other). You can create up to 50 categories\n• Assign documents: hover over a document row to see a "Move to category" button; click it to choose a target category or move to Uncategorized from a dropdown. Only your own documents can change category; others\' public documents cannot be moved\n• Delete category: deleting a category moves its documents to Uncategorized; documents are not deleted\n• Public first: public documents are always sorted to the top, with updatedAt descending within each group\n• Scope: categories are only available in cloud mode; local folder mode does not show category tabs',
	},
	'pg-s5-11': {
		title: '5.11 Knowledge "Public" tab: browse others\' shared docs',
		description:
			'When other users mark documents as public, an additional "Public" tab appears in the knowledge category tab bar. It only shows documents that are public AND owned by others (your own public docs do not appear here; they remain visible under "All" and their categories).\n\n• Visibility: the "Public" tab only appears when the count of others\' public documents is greater than 0; it is automatically hidden when there are no public docs to avoid an empty tab\n• Switch filter: click the "Public" tab to switch to others-public-only view; title search and scroll-to-load-more continue to work exactly as in other tabs\n• "All" badge includes public count: the count badge next to the "All" tab now shows your doc count plus others\' public count, matching the documents you can actually browse in the tab bar\n• Others\' public docs cannot be re-categorized: the "Move to category" action for others\' public docs is hidden in the Public tab to prevent invalid operations\n• Scope: the Public tab is only available in cloud mode; local folder mode does not show category tabs or public filtering',
	},
	'pg-s5-12': {
		title: '5.12 Ebook shelf: search by book title',
		description:
			'On the ebook shelf page, you can quickly find books by searching.\n\n• Open search: click the Search button on the right side of the shelf header bar; the search input expands with an animation\n• Enter search: type a book title keyword (e.g. "Python", "Three-Body") and press Enter to submit; search is case insensitive, and both your shelf and the public shelf results are filtered together\n• Close search: click the button again (now showing "Close search") or press Esc to collapse the search box; if there is an active search keyword, closing automatically clears it and restores the full list\n• Empty results: when no matches are found, a "No matching books" hint is shown',
	},
	'pg-s5-13': {
		title: '5.13 Skill management and try-run',
		description:
			'Open Skill from the sidebar (/skills) to manage personal Skills and try them on the right.\n\n• List and edit: browse saved Skills on the left; create, rename, edit description/body, save or delete\n• Try / generate: validate Skills in a side chat with multiple try-run sessions and history. Try-run history stays on this page and does not appear in the English-learning Agent drawer\n• Rename sessions: hover a session in the history drawer to reveal an edit icon; click to edit the title inline. Pressing Enter during IME composition does not submit prematurely\n• Relation to the knowledge assistant: / in the document assistant selects Skills saved here; editing and try-run stay on this page while document chats remain in the knowledge assistant shell',
	},
	'pg-s5-14': {
		title: '5.14 Document comments',
		description:
			'After you open a saved cloud document, the editor header shows Comments. A new unsaved draft does not have this entry.\n\n• Open: click Comments to open Document comments on the right. Beside the title is “N total / N loaded”. Loaded counts roots already fetched plus replies already shown on those roots, including the two earliest replies attached by default\n• Who can read: you can always comment on your own documents. Someone else’s document can be read and commented on only after they make it public\n• Private: the author sees that comments stay visible only to them until the document is public and they agree to publish the comments. Publishing the document later still leaves those comments visible only to the author\n• Share with readers: when the document is public and some comments are still author-only, a count and “Publish these comments” appear above the list. You can also choose “Make public” or “Make private” on a single comment. That changes only that comment, not the replies under it\n• Paging: scrolling the root list to the bottom loads 50 more. Replies start with two; “N more replies” loads the next page, then “More replies”\n• Write and edit: the box at the bottom sends a new comment. Reply places the box under that row. Your own comment can be edited from the menu; Enter saves, Esc or Cancel discards\n• Missing document: if the document was deleted or is no longer public, the line under the title says the document does not exist or is no longer public, and the composer is hidden. Deleting your own document also deletes its comments\n• Sensitive-word and contact masking: abusive, political, violent, or sexual terms, as well as phone numbers, QQ, WeChat, URLs, and emails in a comment, are replaced on display with * based on their original length (for example “****”). The original text is still stored in full, so administrators reviewing it see the original; masking affects display only and never blocks you from posting',
	},
	'pg-s5-17': {
		title: '5.17 Why Q&A is more accurate: section chunking and section answers',
		description:
			'Questions like “how do I publish with CI” are now answered by splitting documents on Markdown heading levels instead of cutting them at a fixed character count.\n\n• One section per chunk: a parent section keeps its subsections and only a heading at the same or a higher level starts a new section; a parent heading with no body is merged into the subsections below, so no more chunks that contain a single heading line\n• Code stays intact: a reasonably short code block stays in one chunk together with its section heading; only very long code is split by line, and every piece still carries the heading so section-level questions can match\n• Sections are completed after a hit: once a fragment is matched, the surrounding fragments of the same section are stitched back together (up to about 2,000 characters) before the model answers, so it sees a complete section instead of half a sentence\n• Old documents rebuild in the background: after changing the vector model or collection, the new settings apply immediately while existing documents rebuild account by account in the background; until rebuilding finishes, content in leftover collections is still searchable with its original model\n• You can change the model again while rebuilding: while a rebuild is still running, you can save another vector model or collection immediately. The current pass stops, then continues with the last saved settings. If you save a document and change the model before its search data finishes writing, the text is kept and another pass follows\n• Settings show the real configuration: the bottom of the vector settings page shows “Active model · collection (source)”, where the source is BGE only, Custom, or System default, matching what the backend really writes to',
	},
	'pg-s6-1': {
		title: '6.1 Task lists',
		description:
			'Use `- [ ]` / `- [x]` for plans, milestones, and acceptance checks.',
	},
	'pg-s6-2': {
		title: '6.2 Math (KaTeX)',
		description: 'Inline and block equations for algorithms and derivations.',
	},
	'pg-s6-3': {
		title: '6.3 Code blocks',
		description:
			'Paste commands and snippets with language-specific highlighting; colors follow the light/dark theme and work offline or in the desktop app without an external style service. During streaming chat replies, scroll horizontally inside a code block when lines are wider than the pane.',
	},
	'pg-s6-4': {
		title: '6.4 Mermaid',
		description:
			'Flowcharts, sequence diagrams, state charts from text. Draft with Chat, then refine in Knowledge.',
	},
	'pg-s7-1': {
		title: '7.1 Global shortcuts (desktop)',
		description:
			"Configure shortcuts for common actions. Conflicts are blocked with a clear message so one shortcut does not trigger multiple actions. The macOS menu bar provides full File, Edit, and other system menus with zh/en labels and unified SF Symbols icons; changing a shortcut in Settings updates the menu-bar accelerator immediately without restart. Global shortcuts auto-release when the window loses focus (except Show/Hide App), so they do not hijack other apps' shortcuts.",
	},
	'pg-s7-2': {
		title: '7.2 In-page shortcuts (Knowledge)',
		description:
			'The Knowledge page provides in-page shortcuts. Save and New are universal shortcuts (work on any document page); others such as import, open list, and toggle toolbar are Knowledge- or editor-specific and only apply on the corresponding page. View and edit them in Settings → System → Shortcuts.',
	},
	'pg-s7-3': {
		title: '7.3 Form filling tips',
		description:
			'On login, register, and settings forms, Tab jumps directly between input fields—skipping buttons and links—and Enter submits the form, so filling is faster. Password fields have an eye icon on the right to toggle plaintext, letting you spot and fix typos without deleting everything.',
	},
	'pg-s8-1': {
		title: '8.1 File storage',
		description:
			'On desktop, pick a default folder that fits your workflow (sync drive, project root, etc.).',
	},
	'pg-s8-2': {
		title: '8.2 Startup and quit (desktop)',
		description:
			'Balance always-available (launch at login, minimize to tray) vs freeing resources (quit fully on close).',
	},
	'pg-s8-3': {
		title: '8.3 LLM (custom config)',
		description:
			'After sign-in: Settings → LLM (/setting/llm). Fill API Key, Base URL, and model name—the Key field is empty until you have saved one on this page and the API echoes it back.\nType directly or use the button beside Base URL / model to pick Zhipu GLM, SiliconFlow, or DeepSeek presets; switching preset or model does not clear an API Key you already entered.\nSave when all fields are complete to enable custom config—the footer shows the active model in green for your account only. Without custom config, gray text shows the default model (SiliconFlow for active members, Zhipu GLM for non-members). Unsaved edits or incomplete fields show hints and keep Save disabled. Use the eye icon to show/hide the key. Use Restore default to revert.\n\nVector model (Knowledge RAG, saved separately from chat LLM): scroll to the Vector model block on the same page (hidden for non–super-admins when a super admin enables site-wide “BGE vector collection only”). Fill API Key, vector model URL and rerank model URL (full URLs), embedding and rerank model names, and collection name; presets are available. Choosing BGE or Qwen3 tiers auto-pairs the three model/collection fields without clearing the vector API Key. Super admins can toggle site-wide BGE-only mode. Save vector config to enable; each save records collections you have used and lists them under collections included in search. RAG searches those collections in parallel, always includes the system default bge collection, and for active members also merges the member default Qwen3 collection; new articles index into the currently selected collection. After you change the model or collection and save, existing documents rebuild in the background; if a rebuild is still running you can change the settings again and save, and the system continues with the last saved configuration. Restore vector default clears only vector settings, not chat LLM.',
	},
	'pg-s8-4': {
		title: '8.4 Voice settings',
		description:
			'Settings → Voice settings (/setting/cloud-tts), available to all users. Top: Local voice settings—pick browser voices by female/male groups, preview, prefs saved per account on this device.\nPlayback source at the top (mutually exclusive): all signed-in users can choose Local voice or Edge cloud (Microsoft online speech—free, no API Key); active members can also choose MiniMax cloud or iFlytek cloud. Sets the default synthesis path for English learning and EPUB listen-to-book; may fall back to local when unavailable. When any cloud source is selected, the local voice block is disabled (local preview still uses browser voice).\nWith Edge cloud selected, configure voice and Edge-specific speed/volume/pitch in the Edge block (before MiniMax), with preview and restore-default; disabled when Edge is not selected.\nWith MiniMax cloud selected, fill API Key (blank uses server default) and model in Cloud voice settings—type directly or pick speech-2.8-turbo (default, faster) or speech-2.8-hd (higher quality); only these two are accepted—then adjust voice, MiniMax-specific speed/volume/pitch, emotion, format, language boost, etc. With Language boost set to Chinese, the voice list shows Chinese system voices; English shows English voices only; Auto shows all. Use ? beside the section title for field help. The MiniMax block is disabled when MiniMax is not selected.\nWith iFlytek cloud selected, fill APP ID, API Key, and API Secret in the iFlytek block (all three required for your own app; blank uses server default), plus voice and iFlytek-specific speed, volume, and pitch (0–100, 50 default), with preview and restore-default; disabled when iFlytek is not selected. Speed/volume/pitch are stored separately per provider and sync across devices for the same account.\nLong passages (cloud): with Edge, MiniMax, or iFlytek cloud, longer text is synthesized in sentence-sized segments—the first segment starts as soon as it is ready and the next is prefetched while the current one plays; short words and phrases still use a single request. When cloud is unavailable, you are notified and playback falls back to local voice.\nAuto-stop on page switch & media-control cleanup: after tapping the speaker to read a classic quote or word in English Learning, switching to another sub-page or leaving English Learning stops playback immediately—no audio bleeding across pages. Tapping another entry to trigger a stop no longer leaves a silent progress bar in system media controls (Touch Bar / Control Center / Bluetooth headset popup). Classic-quote and word cloud TTS also switched to single-utterance synthesis for a faster first packet.',
	},
	'pg-s8-5': {
		title: '8.5 Account avatar (cloud storage)',
		description:
			'After sign-in, open /profile (personal home) or /profile/account (account settings); the sidebar avatar area also opens account settings. Profile, account settings, and membership payment are now unified under /profile/*; old /account and /pay links auto-redirect. Choose an image in the avatar area, then save. The sidebar and profile page update together. Use preview or the upload-area download control to save the avatar; you get a success or failure toast. If the image fails to load, try uploading again; on the web, use this site rather than old external links. Chat attachments use the same Tencent Cloud COS storage as avatars, shown via the site proxy; legacy local paths in old messages remain read-only compatible.',
	},
	'pg-s8-6': {
		title: '8.6 Membership billing (Stripe)',
		description:
			'After sign-in, open /profile/pay (or tap Buy membership on /profile). Old /pay links auto-redirect to the new path. Pick Monthly ¥9.9 (30 days), Quarterly ¥25.9 (90 days), or Annual ¥99.9 (365 days)—fixed prices, not editable. Click "Start payment" to open embedded checkout and pay with Stripe; on success you are redirected to profile with a gold Member badge and gold "Valid until …" line. Renewals stack after the current expiry; when membership lapses, profile shows non-member state and you can purchase again.\nLayout optimization: the payment page adapts to the profile route shell—content scrolls within the page when overflowing; the redundant header and badges are removed; copy is more concise; overall visuals are cleaner.',
	},
	'pg-s8-7': {
		title: '8.7 Accent color',
		description:
			'Open Settings → Theme (/setting/theme). The “Accent color” section lists 10 presets: Default (teal), Lime, Peach pink, Indigo, Ochre, Xiang yellow, Apricot, Dai teal, Pine flower, Evergreen. Each row shows a color dot, name, hex badge, and a short description, with a check mark on the current choice.\nPick any color to apply instantly—hover, selected, link, and button accents across the app update with it (feature-card entry arrows, settings check marks, link highlights, etc.). No extra save needed; the choice is stored per signed-in account and syncs across devices.\nThe accent color is orthogonal to the “color theme” above (white / dark / red / beige): color theme sets backgrounds and text hue, accent color sets interactive accents, and they can be combined freely.\nRefreshing the page or restarting the desktop app will not flash back to the default color (the first paint already applies your choice).\nSome decorative areas (home Quick-start gradient buttons, English-learning sidebar gradients for daily memorization / word packs, vocabulary-stream progress bars, word-pack count buttons) intentionally keep the original teal and do not follow the accent color—this is by design, not a bug.\nIndependent pages / external links follow the main site accent: when opening via a share link, external link, or independent page (download page, update info, etc.), the ?accent= URL parameter is parsed and applied automatically; an inline first-paint script reads it synchronously to avoid flashing. Share links also auto-append the parameter so recipients see the same color scheme.',
	},
	'pg-s9-1': {
		title: '9.1 Why “desktop only”?',
		description:
			'Browsers cannot access some OS APIs (global shortcuts, native folder pickers, etc.). Desktop builds include those capabilities.',
	},
	'pg-s9-2': {
		title: '9.2 Markdown looks wrong',
		description:
			'Check fenced code blocks are closed; validate Mermaid/math syntax; split content to isolate issues. Pasting large ```tsx fences containing literal ```mermaid can confuse formatting—back up or paste in smaller chunks.',
	},
	'pg-s9-3': {
		title: '9.3 Turning chat into reusable knowledge',
		description:
			'Ask the model for conclusions, key points, and todos; paste into Knowledge; add your context and final decisions.',
	},
	'pg-s9-4': {
		title:
			'9.4 Will I still see the previous account’s content after switching?',
		description:
			'No—in the same browser tab without a full reload. When you sign out, sign in with another account, or the session is cleared after 401, client-side display cache for the previous account is reset (unsaved knowledge drafts, document assistant and RAG chats, English Agent threads, in-progress vocabulary/classic streams, etc.). Updating profile or membership for the same user does not clear your work. If something looks wrong, refresh or sign in again.',
	},
	'pg-s10-1': {
		title: 'Terms',
		description:
			'Tauri: desktop shell wrapping the web UI.\nSSE: server-sent events for streaming.\nOCR: text extraction from images.\nGFM: GitHub-flavored Markdown.\nMermaid: text-based diagrams.\nDebounce: delay action until input pauses.\nRAG: retrieval-augmented generation—retrieve snippets then generate (used in Knowledge assistant modes).',
	},
	'pg-s11-1': {
		title: '11.1 Shared sessions (read-only)',
		description:
			'Share generates a link for read-only viewing in a browser—no install required. Message order matches the conversation, including branches/regeneration. User message attachments appear as cards with preview and download; layout aligns with the online reader. Saved cloud knowledge articles can use a knowledge share link; the “Updated” line matches the cloud library list—save to the library before sharing. Links expire after 7 days by default; when creating, click the clock icon next to the create button to pick 1 hour/1 day/3 days/30 days or a custom duration (up to 30 days). The expiry time shows in the dialog after creation and at the top of the shared page; once created the period is locked—create a new link for a different duration. If a share must be cleaned up permanently, an operator can delete the record in the admin console; after a confirmation step the link stops working immediately and cannot be restored. This differs from Deleting a share in the product, which only marks it invalid and keeps the record.',
	},
	'pg-s11-2': {
		title: '11.2 Knowledge assistant: AI vs RAG',
		description:
			'Besides default AI mode (multi-turn on current Markdown), switch to RAG to answer using retrieved snippets—good for “questions against your corpus.” Mode switching and streaming mirror Chat; citations help verify sources.',
	},
	'pg-s11-3': {
		title: '11.3 UI language',
		description:
			'Switch Chinese/English in Settings; Chat, Knowledge assistant, menus, and common prompts follow. Desktop voice needs microphone permission. Untranslated spots are usually new UI pending i18n keys.',
	},
	'pg-s12-1': {
		title: 'Preview TOC and anchors',
		description:
			'Long docs: use the preview outline or heading anchors (including hash navigation).',
	},
	'pg-s12-2': {
		title: 'Context menu',
		description:
			'After selecting text in the editor, use the context menu for quick edits alongside the bottom toolbar.',
	},
	'pg-s12-3': {
		title: 'Mermaid zoom and preview',
		description: 'Zoom complex diagrams for easier reading.',
	},
	'pg-s12-4': {
		title: 'Format code blocks',
		description:
			'Format supported fenced languages when available; nested fences may need backup or incremental paste.',
	},
	'pg-s12-5': {
		title: 'Preview/edit & document assistant',
		description:
			'Full-width preview; with the assistant open, toggling preview/edit keeps the panel and switches the left pane while restoring scroll in both directions when possible; leaving split for full preview also keeps scroll where feasible. Long or diagram-heavy docs keep preview and assistant scrolling responsive; during streaming you can scroll up to read history and only resume follow-bottom after scrolling back down. Very long docs with many code fences should also scroll smoothly in preview-only mode; the sticky code bar can still appear when a fence crosses the top edge, and in-block copy/download stay available.',
	},
	'pg-s12-6': {
		title: 'Offline use & load-failure message',
		description:
			'The editor and code-highlighting styles ship with the app, so they work offline, on a weak network, or in the desktop app; code colors follow the light/dark theme. If the editor ever fails to load, the page shows the failure reason and a "Reload" button so you can retry instead of staring at a spinner.',
	},
	'pg-s12-7': {
		title: 'Saving indicator',
		description:
			'While a save request is in progress, the save icon in the toolbar turns into a spinner and the button is disabled; the original icon returns as soon as the save finishes or fails. The spinner color follows the light/dark theme, so it never feels like the click did nothing.',
	},
	'pg-s13-1': {
		title: '13.1 Word packs and classic lines (streaming)',
		description:
			'Fill a theme and optional count—leave it empty to generate 100 words or 100 classic lines by default—then generate with streaming UI; cancel per product controls; errors show readable messages. Main pass summarizes points; web search triggers when the model judges it needed (e.g. time-sensitive topics). Combine with Knowledge RAG so answers carry verifiable citations, consistent with the Knowledge assistant domain.',
	},
	'pg-s13-2': {
		title: '13.2 Quick intents (toolbar chips)',
		description:
			'Toolbar chips attach prefixes or intent hints; tap again to deselect. Labels follow the UI language from Settings.',
	},
	'pg-s13-3': {
		title: '13.3 Left form and returning to the page',
		description:
			'Theme, counts, and other left-panel fields are generally restored after you navigate away and back (works with streaming singleton state; exact behavior per release).',
	},
	'pg-s13-4': {
		title: '13.4 Favorites, drawer, and DOCX export',
		description:
			'Favorite words or lines; browse and manage in a paginated drawer, with multi-select and confirmed batch unfavorite. Favorites list uses the same virtual-scrolling grid as the resource library (1/2/3 columns adaptive), staying smooth at any size; it remembers where you left off — re-entering jumps back to that entry even after closing the browser or quitting the desktop app; a floating corner button (bottom-right) lets you jump to the top or bottom; deleting favorites refreshes the list in place without jumping to the first page. Export word favorites or quote favorites to Word (DOCX); the server aggregates up to about 3000 items per account by favorite time (newest first), independent of the drawer page; word export may include part-of-speech (pos) fields. Browser and desktop both use binary download and local save; desktop dedupe prompts if implemented.',
	},
	'pg-s13-5': {
		title: '13.5 Libraries and JSON import',
		description:
			'Use the left-rail library area to import. Standalone page /english-learning/import with kind=vocab or kind=classic. Drag a .json file, preview/validate, set a title, and save; large packs use an upload path suited to big files. After save you land in the library with the new pack selected; the title can be prefilled from the filename without extension.',
	},
	'pg-s13-6': {
		title: '13.6 Browse and manage libraries',
		description:
			"After picking a word or classic-quote library on the left, the right pane shows entry cards in a responsive grid — 1 column on narrow screens, 2 on medium, 3 on wide — adapting smoothly as you resize the window. Even with tens of thousands of entries, only the cards on screen are rendered (row-level virtual scrolling), so fast swipes up or down don't cause blank flashes or frame drops. The entry list remembers where you last read: after closing the browser, quitting the desktop app, or refreshing the page, the same library jumps straight back to the entry you were near. If you left off deep in the library (e.g. beyond entry #3000), the first render no longer shows just the last page alone — the full window before and after the resume anchor is presented in one shot, so scrolling either way has content immediately. Switching libraries or leaving and returning within the same session restores loaded entries, scroll position, and resume anchor from a local snapshot nearly instantly; data is only re-pulled when the snapshot cannot cover the resume position. Browse progress is sent to your account when you leave the page, switch to background, or close the window, so any device signed into the same account can restore it; non-owners of a public library keep independent progress that does not overwrite each other; switching accounts clears the previous account's local cache. Delete a word library and its entries after a two-step confirmation. Favorite stars in library and pack lists load in the same pagination window and at the same pace as the entries themselves — stars are already correct when cards first appear, with no empty-then-lit flicker. Scroll to the bottom to auto-load the next batch; once the resume window is fully rendered on first enter, you just scroll down for more.",
	},
	'pg-s13-7': {
		title: '13.7 Pull history, results page, and stop',
		description:
			'History drawer lists past pack runs; in-progress rows are marked and usually not deletable. Opening history goes to the results page without overwriting the left-rail form for a new pull. Finished history can be deleted. Header shows topic and web-search summary; live vs history paging differs. Stopping a stream keeps generated content and typically avoids a harsh error toast.',
	},
	'pg-s13-8': {
		title: '13.8 English-learning Agent (multi-session History isolation: the drawer only lists English-learning Agent sessions and does not mix in knowledge-assistant Skill chats or Skill try-run sessions.)',
		description:
			'Agent chat supports multiple sessions with a paginated history drawer; “New chat” clears the view and creates the server session on first send. Scroll-to-bottom / scroll-to-top near the input; scrolling up during streaming stops auto-follow and your position is kept after streaming ends. Intent phrases: you can say things like “generate sentences about…”, “find words about… in a library”, “what have I favorited”, “I need to favorite… about…”, “favorite those above”, or “cancel that for me”—the system picks generate confirm, in-library filter cards, browse favorites, or add/cancel confirm, and is less likely to treat a generate topic as continuing an old library filter in long chats. You can also ask “what resources are in my mistake list?” or “which sentence libraries do I have, and which greetings are in …”—you get mistake cards or a library-list card plus a category card, not just a text table. Manual reading and confirm bar: saying “generate an English reading resource…with vocabulary” goes to manual daily reading (not a vocab pack); generation starts only after you tap “Confirm start manual generation”. Follow-ups like “add grammar on top of the attached vocab” update the confirm bar and receipt. Sending a new message clears the previous untapped bar; already-favorited lists also dismiss the old bar. Batch favorite counts match the bar and the bubble text. Quick intents affect only the current turn, not stored transcript. Saving to the knowledge base may navigate you there to continue editing. Selecting text in an Agent message and right-clicking offers Read aloud or Copy; read-aloud reuses the book-reader segmented cloud TTS, with a floating control bar above the input for play/pause, stop, speed, and dragging to any position; with no text selected, the system default menu is used. The floating bar is now also resizable with corner handles and automatically switches to a vertical layout when tall enough. Sentence highlighting in mixed Chinese-English passages is more accurate thanks to character-type weighting, and speed changes made while TTS is loading take effect immediately once the audio is ready.',
	},
	'pg-s13-9': {
		title: '13.9 List and left-rail UX details',
		description:
			'Pulled word or quote grids can collapse/expand; a new pull expands automatically. Quick intents show a few chips by default with expand for all. Word packs can show abbreviated part-of-speech labels (e.g. n, v, adj).',
	},
	'pg-s13-10': {
		title: '13.10 When the network is flaky (especially desktop)',
		description:
			'On desktop, transient list or favorite-status failures may auto-retry read-only calls and show readable toasts instead of raw transport errors. Write actions such as favorite/unfavorite are generally not retried to avoid duplicate side effects.',
	},
	'pg-s13-11': {
		title: '13.11 Dictation & spelling (vocab & classic quotes)',
		description:
			'Entries and grading as in the Chinese guide. Header shows word vs sentence mode. First wrong: field hints + circular Show answer; full reveal field layout. Show answer or → does not stop audio already playing. Footer Previous when not on the first item. Shift+Space play/stop; on wrong screens ↑ previous, ← try again, → show answer, ↓ next. Dictation triple-play on new question, retry, and main play when hint is closed. ? icon lists shortcuts. Summary and mistake book unchanged. Both classic-quote and vocabulary see-and-write use per-word slots: each word has its own input box with real-time grading (green when correct, red when wrong); auto-submit once all words are correct. Press Enter to jump to the next incomplete slot, or Backspace in an empty slot to go back. Above each slot the part of speech, British IPA, and Chinese meaning are shown (classic quotes from bulk annotation warm-up or live annotation, see §13.24; for vocabulary phrases the POS and meaning sit on the first slot, and IPA is split across slots when the segments match the word count — phrase POS is labelled as "verb phrase", "noun phrase", etc.).',
	},
	'pg-s13-12': {
		title: '13.12 Mistake book (vocab & classic)',
		description:
			'Sidebar or in-page tabs; total/loaded counts; remove and footer practice. Mistakes list uses the same virtual-scrolling grid as the resource library (1/2/3 columns adaptive), staying smooth at any size; it remembers where you left off — re-entering jumps back to that entry even after closing the browser or quitting the desktop app; a floating corner button (bottom-right) lets you jump to the top or bottom; deleting mistakes refreshes the list in place without jumping to the first page. Re-saving updates last wrong input when spelling differs; snapshots unchanged.',
	},
	'pg-s13-14': {
		title: "13.14 Today's review (spaced repetition)",
		description:
                        'On the English learning home sidebar, Today\'s review shows due counts for vocabulary and sentences. New mistakes or changed misspellings join today\'s queue; correct answers remove them. Tap to open the practice setup page (mode and count). The queue is due-order only. After a session, the next review time updates and counts refresh; Back returns to the home page. Continue practice draws more due items if any remain. Tapping the "Today\'s review" title opens the review list page (/english-learning/review), which paginates all due classic quotes and words and lets you jump straight into practice. You can also export everything to Word (.docx) — the document includes the original sentence, its meaning, and a per-word table of part of speech / IPA / meaning for printing or offline review.',
	},
	'pg-s13-15': {
		title: '13.15 Daily memorize',
		description:
			'On the English learning home sidebar, Daily memorize lets you set words per round and start. Flow: intro → recognition → Test me (multiple choice) → feedback → next word. Distractors favor similar part of speech and definition length with less repetition within one round. Start memorizing footer spacing matches dictation/spelling setup; Test me and related buttons are full-width without an extra dark bordered gap. After entering memorize practice, the address bar carries a ?run=1 flag (indicating an active memorize session); refreshing or opening the link on another device keeps you in practice mode. Tapping Exit in the header returns to the intro page and clears the run parameter.',
	},
	'pg-s13-16': {
		title: '13.16 Library edit and public libraries',
		description:
			'On vocabulary or quotes library lists, hover or select a card and use Edit (owners on private libraries; super admins on public ones). Rename up to 50 characters with a live count; only the owner can save. Press Enter in the dialog to save when there are changes. Super administrators can toggle Make public library so all signed-in users can browse and practice; new libraries stay private until published. You can delete only libraries you own. A Public badge appears on published libraries for all users.',
	},
	'pg-s13-17': {
		title: '13.17 Home sidebar layout and interaction',
		description:
			'Each left-sidebar feature sits in its own card with a colored icon beside the title, subtle borders, and block-specific button colors. Use the six-dot handle beside a card title to drag it onto another card and swap their positions; the cards between them stay put, and buttons, menus, and scrolling inside cards are unaffected. For signed-in users, the order is saved to the account and restored after refresh, on other devices, or after signing in again. Handles pause while saving, and a failed save rolls back with a notice. Signed-out reordering lasts only for the current session; switching accounts or signing out clears the previous account’s local order. A separate Restore default order action is not included yet. JSON format examples in library cards remain collapsed by default, and expanded quick-intent chips use two columns in a narrow sidebar and add columns as it widens.',
	},
	'pg-s13-18': {
		title: '13.18 Learning notes',
		description:
			'Entry: open Learning notes from the English Learning sidebar, or go to /english-learning/notes. Usage: the page shows the notes module (loaded from an independent feature module). If the module is unavailable, check the network and tap Reload; other English Learning pages are unaffected. Rich-text editing: the notes editor supports text formatting (bold, italic, strikethrough, inline code, etc.), highlight markers, ordered/unordered lists, and code blocks for flexible formatting and annotation; on hover, toolbar buttons now draw a thin stroke along the Lucide icon for a more tactile feel. Split layout: left side shows the note list, right side has the editor and preview; list width is draggable, and the list can be collapsed so the editor takes full width. Save: click toolbar Save or press ⌘/Ctrl+S to write to your account; an orange dot appears on the Save icon when there are unsaved changes. New note titles are extracted from the first heading in the editor. Public/private notes: notes are private by default. Tap the “Public” button from the hover card or the preview header and confirm the dialog to publish it; other logged-in users can then read it in their own notes list. Others’ public notes show a sky-blue “Public” badge and the author’s name on the card and are read-only. List & refresh: the list uses a responsive grid of cards; a Refresh button at the top of the panel re-fetches the latest list after edits, and scrolling to the bottom auto-loads more.',
	},
	'pg-s13-19': {
		title: '13.19 Per-module resume toggle & one-tap clear',
		description:
			'The five English Learning sidebar modules — Vocabulary library, Quotes library, Favorites, Mistake book, and Daily memorize records — each remember where you left off. If you don’t want a module to keep tracking your position, or want to wipe old progress and start over, use the gear menu next to the sidebar title. Gear location: each of the five module titles has a gear icon on the right; click it to open a dropdown with a “Settings” header and two actions. Clear reading progress: a confirm dialog zeroes out both the local and server-side resume positions for that module and reloads the list from the top — handy when switching topics or starting fresh. Disable/Enable reading progress: Disable stops that module from recording resume positions on this device and on every other device signed in to the same account, and the list also reloads from the top right away. Re-enabling restores resume behavior; the next visit picks up from any existing position (or from entry 0 if it was cleared). State sync: toggle state is saved per account and synced across devices; while logged out it is only cached locally (default-on, reset on refresh); switching accounts clears the previous account’s disabled set and the new account defaults to all-on. Modules are independent: toggling one does not affect the other four. No new resume table: disabling does not auto-delete existing positions — you must tap “Clear reading progress” to zero them; re-enabling resumes from whatever position is still stored.',
	},
	'pg-s13-20': {
		title: '13.20 Favorite star no longer flickers; syncs across pages',
		description:
			'On English-learning lists (resource library, favorites, mistakes, daily memorize, review queue), the favorite star on each card used to flicker “empty then lit” when components remounted or the list scrolled back and forth. Now, once a star is lit it stays lit: entries already queried in the current session are cached locally and reused on remount or cache restore, so the server is not queried again. The backend also returns the favoriteId directly in the response of vocabulary-pack history, mistakes, daily memorize, review queue, and random-pick endpoints, so the star lights up without a second status query. Favoriting or unfavoriting an entry on any page instantly updates the star on every other loaded list card that contains it, with no manual refresh needed. Signing out or switching accounts clears the previous session cache, and the new account sees its own favorite state.',
	},
	'pg-s13-21': {
		title: '13.21 Favorite from practice & merged daily feedback panel',
		description:
			'A favorite button is added to the practice session header, so you can favorite the current item while answering without waiting for the summary or opening the favorites drawer; the daily memorize correct / wrong feedback panels are also visually and interactively unified. Favorite from practice: dictation, spelling, and see-Chinese-write practice cards now show a star button in the top-right of the card header — tap to favorite the current word or classic quote, tap again to unfavorite; state syncs in real time with the resource library and favorites drawer. Merged feedback panel: the correct (green) and wrong (red) daily memorize feedback panels now share the same layout — a header of “status icon + text + favorite button + play button”, distinguished only by color tone — matching the rest of the cards and avoiding the previous style drift. Unified play button: the play button in the daily feedback panel now uses the standard system button style, with hover and active colors aligned to teal-green, matching the resource library and favorites drawer.',
	},
	'pg-s13-22': {
		title: '13.22 Learning-note images on cloud storage with auto-cleanup',
		description:
			'Images inside learning-note bodies are now uploaded to server-side cloud object storage, with only the cloud URL kept in the body — no more base64; desktop pasted images also go through the same cloud upload as the browser. Orphaned objects are also auto-reclaimed, so unused images do not linger. Body stores only cloud URL: when you paste or drop an image, it is first uploaded to cloud object storage, then the cloud address is inserted into the body — a few screenshots no longer bloat the note or slow serialization, and Word export no longer re-encodes each image, making long-note export more stable. Desktop paste auto-upload: desktop pasted images (screenshots, file lists, local images inside rich-text HTML) now automatically upload to the cloud, matching the browser paste experience, instead of being embedded as base64 in the note body. Orphan auto-reclaim: (1) close a new note without saving — if you paste images but close the page without saving, the cloud auto-cleans those unreferenced images after one hour; (2) paste then delete during edit then save — images you delete before saving are reference-counted and reclaimed (when the same image is referenced by multiple notes, deleting one note only drops the reference without affecting the same image in other notes); (3) delete an entire note — when you delete a note, its referenced images are also cleaned up unless another note still references them.',
	},
	'pg-s13-23': {
		title: '13.23 Learning-notes popout window with multi-window sync',
		description:
			'On desktop, learning notes can now be popped out into a standalone window — click "Open in window" on the notes card in the sidebar, and notes open in an independent window alongside the main window, so you can study and take notes at the same time. Open in window: a new "Open in window" button appears on the notes card in the sidebar; clicking it opens notes in a standalone window (slightly smaller than the main window), no longer occupying the main window viewport; clicking again when the popout is already open brings it to the front instead of opening a duplicate. Real-time bidirectional sync: the popout and the main window stay in sync in real time — edit a draft in one window and the other sees the content change instantly; save or delete a note in one window and the list and preview refresh automatically in the other; all sync is done at the host layer, transparent to the plugin. Managed close save: closing the popout does not destroy the window immediately — instead the native close button is intercepted, unsaved drafts are written to the backend before the window is actually closed; network failures do not freeze the window, and it can still be closed. Appearance follow: the popout theme (light / dark), accent color, and language follow the main window in real time, so there is no mismatch.',
	},
	'pg-s13-24': {
		title: '13.24 Classic-quote bulk annotation warm-up & JSON export/import',
		description:
			'The part-of-speech, IPA, and meaning hints in classic-quote see-and-write come from in-sentence word annotation. You can warm-annotate an entire library ahead of time so practice hits the cache instantly, or export original sentences and manually import annotations. Bulk annotation warm-up: on a classic-quote library or pack detail page, tap "Annotate warm-up" — the system automatically annotates every word of every sentence with part of speech, British IPA, and Chinese meaning. Results are cached globally and shared across all users (anyone\'s annotation benefits everyone). Warm-up shows progress on a task card (annotated / failed / remaining / tokens used) and supports pause / resume; closing the page or losing the network auto-saves progress, and tapping "Resume" continues from where it left off; if the model keeps failing, the circuit breaker trips automatically. Export original-sentence JSON: on a library / pack page, tap "Export / Import → Export original JSON" to download a JSON file with English sentences and Chinese meanings. Import word-annotation JSON: tap "Export / Import → Import annotation JSON" and select a JSON file bulk-annotated in Excel or a script (structure: an items array, each item with english and a words array whose elements contain word, posZh, ipa, meaningZh). The system accepts an entry only when its word segmentation matches the file\'s word sequence exactly; partial imports are allowed. Import does not call the model — it writes directly to the cache. Mistakes / favorites DOCX export: all four lists — word favorites, word mistakes, classic-quote favorites, classic-quote mistakes — support one-click Word export (the "Export DOCX" button on each list page). Documents use multi-level heading outlines, and classic-quote exports include a per-word part-of-speech / IPA / meaning table.',
	},
	'pg-s13-25': {
		title: '13.25 Practice reports',
		description:
			'After dictation, spelling, or see-Chinese-write practice ends, the summary page can save the session as a "practice report" for later review. Save report: the summary footer has a "Save report" button — tap to save; if you do not save manually, exiting the summary page auto-saves once. The report records a snapshot of every item (prompt, your answer, correct/wrong) plus summary stats; saving the same report multiple times produces only one record, never duplicates. Report list: from the English-learning sidebar or the practice entry, open "My reports"; the list has two tabs — word practice and classic-quote practice — with load-more paging. Each report shows date, stats, and item count; tap to open the detail. Report detail: opening a report restores the original summary layout — the stats panel, wrong-item list, and play buttons all match the original, so you can replay each item. Reports store item snapshots, so even if the underlying entries are later edited or deleted, the historical report content stays unchanged.',
	},
	'pg-s13-26': {
		title: '13.26 Practice report deletion',
		description:
			'Each report row in the list has a trash button for single deletion; select multiple rows and tap "Delete selected (N)" in the top-right to delete in batch; the detail page also has a "Delete report" entry in the top-right. Every deletion shows a confirmation dialog and is irreversible once confirmed. On success, the list auto-refreshes; deleting from the detail page returns you to the list.',
	},
	'pg-s13-27': {
		title: '13.27 Practice reports: multi-round and resume',
		description:
			'A practice session can be completed across multiple rounds. On the summary page, tap "Continue practice" to pull un-practiced items from the same pool and append a new round; tap "Retry wrong items" to practice only the items you got wrong — correct answers improve accuracy in place without adding a redundant round. The summary shows per-round right/wrong detail and overall accuracy. From a report detail page you can launch three resume actions: "Continue practice" (excluding already-seen items), "Retry wrong items", or "Reset to setup" (go back to setup and start a brand-new report). Resuming reuses the same report, so the list puts the most recently resumed report at the top.',
	},
	'pg-s13-28': {
		title: '13.28 Daily memorize: recognition mode',
		description:
			'Daily memorize adds a "recognition" mode and makes it the default, great for quickly going through words: it first shows the word form, IPA, part of speech, Chinese meaning, and example sentence for you to memorize, then tap "Start quiz" to pick the correct Chinese meaning from four options. Distractors are preferentially picked from other words in the current round that share the same part of speech and have a similar length, so they are not obviously wrong; the same meaning is not reused across multiple questions. If you prefer output practice, switch to "dictation" (listen and write the word) or "spelling" (see the meaning and write the word) on the daily memorize setup page. After a round you can continue practice or retry wrong items, and save a practice report.',
	},
	'pg-s13-29': {
		title: '13.29 Mistake source and memorize-reset protection',
		description:
			'Each mistake now carries a source tag: mistakes answered wrong in daily memorize are tagged "Daily memorize", mistakes answered wrong in practice are tagged "Practice". When you reset daily memorize progress on the memorized-records page, only mistakes whose source is "Daily memorize" are removed — mistakes you accumulated in practice for the same word form are kept. If a word is first answered wrong in practice and then wrong again in daily memorize, its source stays "Practice", so it will not be accidentally removed by a memorize reset.',
	},
	'pg-s13-30': {
		title: '13.30 Practice cloud TTS batch prefetch',
		description:
			'During dictation / spelling practice, cloud TTS no longer waits per item: after the current item starts playing, the system automatically batch-prefetches audio for the next ~5 items (one HTTP request synthesizes multiple texts), so playback on the next item starts almost instantly. During practice the cloud TTS cache is temporarily enlarged so a 100-item session does not evict unplayed prefetched audio, and it is released when you leave. A single failed synthesis does not block the rest — playback falls back to per-item fetch automatically.',
	},
	'pg-s13-31': {
		title: '13.31 Annotate progress page visual restructure',
		description:
			'The classic-sentence whole-set annotation progress page is upgraded: tasks are shown in a card grid consistent with the practice report page; each card displays total / hit / annotated / failed in four colored stat cells; the progress bar and status text use four tones (running / done / can-continue / error), and running-but-disconnected streaming shows as "can-continue". Numbers in annotation-related copy now render correctly.',
	},
	'pg-s13-32': {
		title: '13.32 Cloud TTS persistent disk cache',
		description:
			'Cloud TTS synthesized audio is now persisted to server disk: the same sentence with the same parameters (voice, speed, etc.) is synthesized only once, so reading it again hits the cache instantly with consistent pronunciation. The cache survives service restarts and replica switches. It has a size budget and disk-space protection — when space is low it skips writing without affecting playback — and expired files are cleaned up by age, no manual maintenance needed. Path index and byte quota reuse the existing cache channel, so practice peaks are less likely to stall TTS when connection limits are tight.',
	},
	'pg-s13-33': {
		title: '13.33 Practice question-switch cancellation & favorite pre-warm',
		description:
			'In dictation / spelling practice, switching questions / queues / going to the previous question now auto-cancels the previous question\'s in-flight annotation, cloud TTS prefetch, and favorite-status requests, preventing stale results from overwriting the new question or competing for bandwidth / quota — switching feels smoother with no UI flicker. At session start / continue / retry-wrong, the entire queue\'s favorite status is written to the session cache in one pass, so the favorite toggle hits the cache on mount with zero extra requests (items carrying a favorite id skip the HTTP call entirely). Word-list paging is also hardened: library rows use row.id as key (avoiding same-content duplicate rows being merged into one), random mode picks one unused page first, the last page is returned even if shorter than the round size, continue-practice excludes all rounds\' practiced keys, and an empty queue reconciles the remaining count to avoid false "N left" hints.',
	},
	'pg-s13-34': {
		title: '13.34 Sentence-word annotation disconnect cancellation',
		description:
			'Sentence-word annotation (part-of-speech / IPA / meaning) for classic-sentence dictation now supports client-disconnect cancellation. When you switch questions, close the page, or the network drops, the backend immediately stops the running LLM annotation loop — no more wasted quota or connections. Mid-loop cancellation is logged as "aborted" rather than "failed", keeping error logs clean. The frontend also truly cancels the fetch (instead of just discarding the result); on cancel it skips writing the cache and suppresses error toasts.',
	},
	'pg-s13-35': {
		title: '13.35 Redis cache timeout bypass protection',
		description:
			'Redis cache reads/writes for the English-learning library now have a 1500ms timeout bypass. When Redis is slow or hiccupping, a single cache command waits at most 1.5s; on timeout it falls back to a direct DB lookup (read) or silently skips (write), so requests are no longer blocked and you no longer see interface stalls or 504s. This also silences the BullMQ maxRetriesPerRequest startup warning and removes a dead test-connection code block.',
	},
	'pg-s13-36': {
		title: '13.36 Router deferred mounting on startup',
		description:
			'On app startup, the Router is created only after plugin loading finishes. During plugin loading a full-screen spinner is shown, eliminating the route flicker (blank page then real page). The Router is created exactly once, making navigation more stable; the desktop About / Logout menu is registered only after the Router is ready, avoiding occasional non-responses from repeated mounting.',
	},
	'pg-s13-37': {
		title: '13.37 Practice & daily word session draft resume',
		description:
			'Dictation / spelling practice and daily memorization sessions now save their progress automatically, so refreshing or reopening a link resumes where you left off. Refreshing mid-session restores the original question order and position — random order is not reshuffled. On the practice setup or daily intro page, an unfinished session shows a banner describing the source and progress; click "Continue" to resume or "Discard" to clear it. Changing the question count or order while a session exists shows a confirmation dialog before discarding the old progress and starting a new one, preventing accidental data loss. Signing out clears the current account\'s drafts, so switching accounts never exposes the previous account\'s unfinished sessions.',
	},
	'pg-s13-38': {
		title: '13.38 Practice IME keyboard guard',
		description:
			'In dictation / spelling practice and classic-sentence word-slot practice, using a Chinese IME to compose and pressing Enter to commit no longer mistakenly triggers "Next question" or the play shortcut. After composition end, a one-tick guard flag swallows the extra Enter that the IME fires; the slot composing flag is also cleared one tick later, with a keyCode 229 fallback for broader browser / IME coverage. During composition, all shortcuts are suppressed. Behavior is unchanged when no IME is in use.',
	},
	'pg-s13-39': {
		title: '13.39 Vocabulary library JSON export',
		description:
			'Vocabulary libraries in the English-learning resource library now have a JSON export button (file icon) on each row. Clicking it paginates through all entries in the library (including IPA, part of speech, segmentation, Chinese translation, and example) and saves them as a single .json file. The library API supports up to 1000 items per page, the history API up to 200; at most 40 pages are fetched. Empty libraries show a toast and no partial file is written; the button is disabled with a spinner during export. The filename defaults to the library title (falling back to vocabulary.json). The export format is { title, items }, matching the classic-quotes JSON export.',
	},
	'pg-s13-40': {
		title: '13.40 Whole vocabulary / classic-quotes library export to Word (DOCX)',
		description:
			'The export button on vocabulary-library and classic-quotes-library rows in the English-learning resource library is now a dropdown menu: hover to expand and choose Export JSON or Export Word (.docx); the menu closes shortly after the mouse leaves. Word export is only available on resource-library rows (history / pack rows show only Export JSON). Word documents are generated server-side for the whole library: vocabulary libraries include word, IPA, part of speech, segmentation, Chinese translation, and example; classic-quotes libraries include the English sentence, Chinese translation, source, and notes—matching the favorites / mistakes DOCX format. Larger libraries take longer, so the download timeout is raised to 3 minutes. Empty libraries show an "empty" toast; the button is disabled with a spinner during export. Desktop shows a system download notification, while the browser shows an "export succeeded" toast.',
	},
	'pg-s13-41': {
		title: '13.41 Large-collection Word export now runs in the background',
		description:
			'Word export for favorites, mistakes, and review collections now supports background generation to avoid freezing the page on large collections. When the export count is 10,000 items or fewer, the original synchronous download is used (generated and downloaded immediately, no confirmation needed). When it exceeds 10,000, a confirmation dialog first explains that generation will happen in the background; after confirming, the server generates the Word document in the background while you keep browsing, with an "in progress" toast. When generation finishes, the file downloads automatically; if it fails, an error toast appears. This applies to vocabulary favorites, classic-quote favorites, vocabulary mistakes, classic-quote mistakes, and today\'s review. Whole vocabulary / classic-quotes library export still uses synchronous generation (with the 3-minute timeout for large libraries).',
	},
	'pg-s13-42': {
		title: '13.42 Resource library visibility is now owner-only',
		description:
			'Whether a resource library (vocabulary / classic-quotes) is public is now decided only by its owner. The edit entry and the "Make public" switch appear only on libraries you created; turning it on makes the library visible to and usable by all signed-in users, and turning it off makes it private again. Libraries created by others have no edit entry—even a super admin cannot modify or publish them. Newly imported or created libraries are private by default and need the owner to enable public access in the edit dialog; published libraries still show a "Public" badge for everyone.',
	},
	'pg-s13-43': {
		title: '13.43 Unfinished practice is kept separately per library',
		description:
			'"Continue last time" no longer keeps a single progress shared by all dictation / spelling sessions; it is now kept per library / word pack. Different vocabulary / quotes libraries and different word packs no longer overwrite each other, so multiple progresses can coexist. Clicking "Continue last time" on a library\'s practice setup page returns only to that library\'s unfinished session, without switching to another library. Clicking "Discard" clears only the current library\'s progress and leaves other libraries untouched.',
	},
	'pg-s13-44': {
                title: '13.44 Return to the library from practice via the breadcrumb',
                description:
                        'After entering a library\'s dictation / spelling practice from the resource library (vocabulary / quotes library), the top breadcrumb adds a "Library" level between "English Learning" and "Dictation & Spelling". Clicking "Library" in the breadcrumb returns you to that library\'s list, staying on the same type (vocabulary / quotes) and the same library, so you do not need to press the browser back button repeatedly. When entering practice from the home page, generation history, word pack, favorites, or other entries, the breadcrumb does not show the "Library" level.',
        },
        'pg-s13-45': {
                title: '13.45 Daily reading',
                description:
                        'A new "Daily reading" card in the English learning sidebar (with "Start reading" and "Generate resources" entries) offers one short English passage per day. The list has two categories (switchable at the top right): "System daily"—one site-wide passage per day, with the next day\'s passage generated at the hour set by a super admin (23:00 by default)—and "Custom", passages you generate anytime, visible only to you. If today\'s passage is still being prepared, the top of the page shows "Preparing" and refreshes automatically for up to about 10 minutes; the system retries up to five times, and if it still fails the page clearly says "Today\'s passage is not available yet"—no manual retry is needed, and a background check keeps re-queueing today or tomorrow when a passage is missing. The detail page shows English on top and Chinese below; the title, read-aloud, and list toggle stay pinned at the top instead of scrolling away; tapping any word opens its in-context Chinese gloss with individual pronunciation. You can expand the Chinese translation, and passages may include vocabulary cards, grammar notes, and comprehension quizzes per your settings—grammar notes appear as three-part cards (pattern name, a verbatim excerpt from the passage, and a usage explanation) with mixed-language typography matching the body text, and quizzes try to match the count you set. The metadata row shows date, origin, level, length, study focus, and quiz count. A reading list column on the right shows recent passages so you can switch without going back to the list; in the "Custom" category, hover a passage to reveal a delete button (with confirmation)—deleting the current one opens the next, and deleting the last returns to the list. On the "Generate resources" page you can maintain the theme pool (1–16 characters each, at least one), choose level (A2–C1 or random), length (short / medium / long or random), study focus (passage only / with vocabulary / with grammar—vocabulary and grammar can both be on, or random), quiz count (including random), and the web-sourcing switch; changes apply after saving. "Random" picks one value automatically each time, and published passages stay unchanged. "Generate reading resources" immediately writes another passage at the current settings without saving them: the text streams in as it is written, and the info bar shows live elapsed time, token usage, and the level, length, study focus, and quiz count of the run; dropped connections resume automatically, and you can refresh and keep watching; you can stop anytime—stopping keeps the partial passage, which you can save if satisfied. If the model is rate-limited, generation waits briefly and retries instead of failing. A generation history at the top right lists each run\'s duration, tokens, settings used, and status; finished records offer a "Read" button that jumps straight to the passage, and unwanted records can be deleted. Saving settings does not alter already published passages; the site-wide automatic settings, including the generation hour, are maintained separately by a super admin lower on the same page and take effect immediately after saving. Manual profile now supports a one-shot prompt before themes (not saved with settings; cleared on generate).',
        },
        'pg-s13-46': {
                title: '13.46 The Agent reads and writes your study data (domain tools)',
                description:
                        'The Agent on the right of English learning can now query your study data directly instead of guessing. What it can query: word/quote libraries, daily reading, favorites, today\'s review, memorization records, mistake collections, word pack history, and learning notes—just mention them in your question, e.g. "which travel words are in my favorites" or "how many reviews are due today". Transparency: small markers near each reply show which tools were used, so you can see what data the Agent consulted. Writes need confirmation: data-changing actions (such as adding words to favorites) first present a proposal card describing what goes where, and only take effect after you confirm—nothing is done on your behalf without approval. Confirming does not start another chat turn: the card writes immediately and the chat only gains an assistant receipt. One batch per card: naming several words, or saying "save every word about food", produces a single card, and a second card will not appear in the same turn. Generation waits too: word packs, classic-quote packs, and custom reading show a card first and start only after you confirm; if one is already running, another confirm says so. Lists refresh automatically: after the Agent changes data, the corresponding lists on the left (favorites, mistakes, etc.) refresh on their own.',
        },
        'pg-s13-47': {
                title: '13.47 Agent list cards and continue-on-cutoff',
                description:
                        'Large lists become cards: when you ask the Agent for a large list such as an entire library, the reply no longer floods the chat—the list is collected into a card you can scroll, filter by keyword, and read item by item with the speaker icon; scrolling to the bottom loads more. Cards can be revisited and re-fetched: list cards remain available for a while, and after they expire a button on the card re-fetches the same list. Whole-library questions produce cards reliably: asking "what words are in this whole library" reliably attaches a card without duplicates; if a card genuinely cannot be attached, the Agent says so in the reply instead of pretending it was generated. Continue on cutoff: in the rare case a reply is cut off by the length limit, a "Continue" button appears at the end of the message—tap it and the Agent picks up where it stopped.',
        },
        'pg-s13-48': {
                title: '13.48 Generate daily reading from the chat',
                description:
                        'One sentence starts it: tell the Agent "give me a B2 medium passage on technology" and a confirmation card appears first; custom generation starts only after you confirm, and the Agent will not say it has already started. You can also ask "is my passage ready yet" to check progress. Preset rules: the level, length, themes, quiz count, and web-sourcing you mention in your own words take effect as said; anything you do not mention follows the custom preferences saved on the "Generate resources" page; the run does not modify your saved settings. No duplicates: if a generation is already running, the Agent reports its progress instead of starting another; when it finishes, the new passage appears in the "Custom" list. Uttered subjects become this-run prompts; only “主题：/主题为” without a subject changes themes.',
        },
        'pg-s13-49': {
                title: '13.49 Copy words from the tap-to-gloss popover',
                description:
                        'The word popover in daily reading passages gains a copy button (a small icon next to the speaker): one tap copies the word to the clipboard, the icon briefly turns into a checkmark to confirm, and it reverts after about a second. The end-of-article vocabulary list is unchanged.',
        },
        'pg-s13-50': {
                title: '13.50 List words and sentences by category in the Agent',
                description:
                        'List by category: say "list all the verbs" or "group the sentences by topic" and the Agent recognizes the category, checks the matching library batch by batch, and hangs the hits as a list card. Instant repeat: asking the same category in the same library reuses the previous result instead of re-judging every row. The Agent keeps explaining after the card: once the category card appears, it continues with a summary (for example how many hits this category had, or related categories you might want) instead of stopping at the card. IPA and part of speech inline: word rows in list cards now show pronunciation and part of speech directly, no need to open each one.',
        },
        'pg-s13-51': {
                title: '13.51 One proposal for whole-category favorites',
                description:
                        'One confirmation for a whole category: for requests like "favorite every food word" or "save all the travel sentences", the Agent first shows the category card, then merges everything into a single confirmation bar; once you confirm, all hits are written at once instead of popping several bars. Sidebar refresh: after the favorites are written, the favorites list on the left refreshes itself, no manual reload needed. More accurate receipt unit: the receipt for sentence favorites now counts in "tiao" (rows) instead of "ge" (items), matching the visual unit of one row.',
        },
        'pg-s13-52': {
                title: '13.52 Confirmation bars stay per conversation',
                description:
                        'No cross-chat leakage: after switching to another conversation, you no longer see the unconfirmed bar from the previous one; when you return, that bar is still waiting in place. No extra receipt for pure display cards: once a display-only card such as a category card is shown, the Agent simply continues its reply instead of popping an extra "I have shown the card" confirmation.',
        },
        'pg-s13-53': {
                title: '13.53 Sentence-by-sentence daily reading with translations and pause/resume',
                description:
                        'Sentence highlight: while a daily reading passage is read aloud, the sentence being spoken is highlighted in pale green and scrolled into view automatically, so you never have to hunt for where it is in a long article. Sentence translation: a new “Show sentence translation” toggle in the header puts the Chinese translation directly under each English sentence; during playback the current sentence’s translation also appears beneath it for easy side-by-side listening. Translations are aligned sentence by sentence—if they cannot be aligned, none are shown, so text never mismatches. Pause / resume: during playback the speaker button becomes a pause icon; tap it to stop where you are, then tap resume to continue from that sentence instead of starting over. When playback stops or finishes, the button returns to the speaker icon. Switching to another passage resets playback state and the sentence-translation toggle.',
        },
        'pg-s13-54': {
                title: '13.54 Steadier daily reading: rate-limit backoff and fallback model',
                description:
                        'Hitting a rate limit no longer fails outright: manual generation and the daily push back off and retry using the wait time suggested by the provider (up to 4 attempts for model overload, 3 for account rate limits), and pressing Stop during the wait aborts immediately with no further request. If the primary GLM model stays overloaded, generation automatically switches to a fallback model under the same account, and the passage records the model that actually wrote it; the SiliconFlow channel only backs off and never switches. Quota problems such as an overdue balance fail fast instead of retrying in vain.',
        },
        'pg-s13-55': {
                title: '13.55 Word highlight and reading detail polish',
                description:
                        'Word hover no longer sticks: the hover highlight follows the pointer in and out, so nothing stays lit after scrolling. The Reference link responds only within its own text, not the whole row. Sidebar order tweak: Daily Reading now sits after Favorites and Mistake Book — Classics, Favorites, Mistake Book, Daily Reading, Review, Practice Report.',
        },
        'pg-s13-56': {
                title: '13.56 Daily reading full-article playback unified with selection speak; right-click selection menu',
                description:
                        'Full-article playback now shares the same bar as selection speak: tap the speaker next to the title to play the whole article, tap again to stop (pause/resume is no longer supported). The bar appears below the article and supports dragging and speed control. Right-click a selection in the article: choose “Speak” to read the selected sentence or “Copy” to copy it; the selection highlight stays visible while the menu is open. Cross-word drag selection works for word glosses: gloss popovers no longer steal focus, so dragging across multiple words selects them normally; clicking a word while a selection exists will not open the gloss popover, avoiding accidental triggers.',
        },
        'pg-s13-57': {
                title: '13.57 Word detail and the word detail list',
                description:
                        'Enable Word Detail in the plugin center first; only then does a detail icon appear on word cards. Tap it to slide out the panel on the right, tap the same icon again to close, and switch to another word without closing the panel. Each paragraph can be read aloud. The panel covers word-formation parts, a memory hook, senses by part of speech and context, example pairs, derived words, collocations, synonyms and tags; empty sections are hidden. The first open needs a model call and the icon spins; closing and reopening the same word will not start another call. Details are cached per word, so later openings appear almost instantly. The vocabulary list header now has a Word Detail entry next to Favorites, ordered by most recently generated, 50 rows per page with infinite scrolling and “N total / M loaded” beside the title. Click a row to open that word detail; closing returns to the list in place, with phonetic spelling and part of speech filled in on open.',
        },
	'pg-s13-58': {
		title: '13.58 Regenerate, stop, and manually import word details',
		description:
			'Inside the detail drawer, tap Regenerate to call the model again for the current word. The result only overrides what you see, without changing the shared cache or affecting other users. When opening a word, details are returned in the order Regenerate → Manual Import → Shared Cache; only when none exist does the model run. While it is being generated, tap Stop to interrupt immediately and leave no half-written result; after stopping, the word keeps its previous detail if any. Manual import: after enabling “Import Word Details” in the plugin center, an import icon appears next to the edit button on each vocabulary library card. Open the drawer to paste or upload JSON and bulk-import details. Only words already in this library are accepted; words not in the library or with invalid structure are skipped and reported. Re-importing the same word overwrites it. Imported details are visible only to you and never enter the shared cache.',
	},
        'pg-s13-60': {
                title: '13.60 Word detail and export on daily-reading saved words',
                description:
                        'Enable Word Detail in the plugin center first. Enable Word Detail List and Import Word Details only if you need those entries; disabled ones do not appear. The book icon on a saved-word card opens that word’s detail, carrying the word, Chinese gloss, and example sentence. To the right of search: export, then the detail list, then import. The list shows only words that already have a detail and appear in your saved words. Import accepts only those words; anything else is skipped and counted as not in your saved words. Opening a word from the list or import hides that drawer and shows the detail in place; closing the detail returns to the same place without sliding in from the right again. JSON and Word export follow the selected passage plus the search you already submitted. Text still sitting in the box before Enter does not count. A selected passage uses its Chinese title as the file name; All passages, or a passage with no Chinese title, uses “每日阅读生词”. If nothing matches, you only see a notice and no save dialog.',
        },
        'pg-s13-59': {
                title: '13.59 How the three word-detail plugins work together',
                description:
                        'Word Detail, Word Detail List, and Import Word Details are three separate plugins in the plugin center, and enabling only one still works: the detail plugin owns the word-card icon and the right-hand panel, the list plugin owns the summary entry in the vocabulary header, and the import plugin owns the import entry on library cards. Disabled plugins leave no empty slot. The bottom of the detail panel lists the sources available for the current word, letting you switch between Import, Original, and New; the switch is hidden when only one source exists. Regenerating adds a New version without overwriting your import or affecting other users. Each plugin updates on its own without waiting for a full English release; re-enter the page from the plugin center after an update to see the latest UI. The first click on a plugin entry on a word card or library card keeps the selected word or library while the plugin loads. Moving between the detail list, word detail, and import drawer also preserves the current context, preventing ignored first clicks or lost targets.',
        },
        'pg-s13-61': {
                title: '13.61 Single-item re-annotation on word and sentence cards',
                description:
                        'Both word cards and classic sentence cards have an annotation button in the top-right corner. Tap it to force a fresh annotation for just that one word or sentence, overwriting the previous result with the latest one. Re-annotation runs on the server in the background: while it is running, switching pages, refreshing the browser, or even reconnecting after a network drop will not interrupt it. The card shows a stop icon while running; if a task is in progress when you refresh, the icon is automatically restored to the stop state, so no progress is lost. Tap stop to interrupt at any time; when it finishes, the card refreshes to the latest annotation automatically. Single-item re-annotation does not overwrite batch annotation; while batch warm-up is running, manual import is temporarily blocked to prevent a just-imported result from being overwritten by a model write-back.',
        },
        'pg-s13-62': {
                title: '13.62 Constituent color blocks in look-and-write',
                description:
                        'In the classic sentence look-and-write practice, after revealing the answer or turning on part-of-speech display, each word slot is painted with colored blocks and small labels by sentence constituent (subject, predicate, object, predicative, attributive, adverbial, complement, appositive, and others — 10 categories in all). Words that share the same consecutive constituent use the same color, making the subject-predicate-object-attributive-adverbial structure easy to see at a glance; constituents are limited to these 10 fixed values, with no invented labels. No constituent blocks are painted before the answer is revealed or part-of-speech display is off, to avoid leaking the sentence structure early. Constituent data can come from online annotation or from manually imported JSON; both sources are recognized and painted.',
        },
        'pg-s13-63': {
                title: '13.63 Generation prompt for manual annotation import',
                description:
                        'When you tap the annotation button in a sentence library or pack and choose "manual import", a blank file picker no longer pops up directly — a dialog opens first. Inside is a one-click copyable generation prompt that specifies the output JSON format, the rules for part of speech / IPA / Chinese gloss, the 10 allowed constituent values, and two full examples; copy it into any model to produce a directly importable annotation file. Inside the dialog you can click to pick a file or drag a .json file in; dropping or selecting a non-JSON file warns that the file type is not accepted. After tapping copy, a "copied" notice shows for about a second before reverting; the dialog cannot be closed while an import is in progress, and can be closed normally once the import finishes.',
        },
        'pg-s13-64': {
                title: '13.64 English collect (phrases and passages combined into one piece)',
                description:
                        'After enabling English Collect in the plugin center, a Collect card appears in the left sidebar of the English Learning home: tap "Go collect" for the editor, or "Collected" for your list. The editor has a single body field — a phrase, a single sentence, or multiple paragraphs of English all go into the same piece. Chinese characters entered in the English body are removed with a notice. The whole-piece Chinese gloss is required, and with two or more sentences you can also add per-sentence and per-word glosses; when a piece has only one sentence, the whole-piece Chinese is that sentence’s gloss. On save, glosses are aligned by sentence text, so editing the body will not shift one sentence’s Chinese onto another; the body must be 20,000 characters or fewer and split into 80 sentences or fewer to save. Pieces can be read aloud in full, sentence by sentence, or word by word, with pause, resume, stop, and waiting feedback. The list is ordered by most recently updated and loads more as you scroll. Existing pieces are read-only until you tap Edit. Reset clears the current piece, deletion requires confirmation, and switching views or opening another item with unsaved changes also asks for confirmation. The card is hidden when the plugin is not enabled.',
        },
	'pg-s13-65': {
		title: '13.65 One-shot prompt & dialogue subjects',
		description:
			'On Generate Resources, the prompt field sits before themes. It is sent only when you generate and then cleared; Save settings does not persist it. The box supports multiline and Tab indent, similar to the Agent composer but without the send toolbar. In Agent chat, “about …” subjects become this-run prompts; only “主题：/主题为” without a subject changes themes. Level tags like “秋天的C1” are not swallowed into the prompt.',
	},
	'pg-s13-66': {
		title: '13.66 Multi-turn edits to a manual reading plan',
		description:
			'After asking the Agent to generate a daily reading, you can keep refining in the same chat: “make it 3 questions”, “no grammar”, “switch to autumn”, or “short, no web search” only change what you name, and everything else stays from the previous plan instead of falling back to saved settings. If the plan already has attached vocabulary, saying “add grammar” / “add grammar on top of the attached vocab” becomes vocab + grammar without dropping vocabulary; when the receipt is still not grammar-focused, the assistant will not falsely promise that grammar will be explained in the passage. The confirmation card refreshes as you revise and the old card is invalidated; the receipt marks each item as from this turn or from saved settings. Say “cancel” to clear the plan; confirming also clears it once generation starts.',
	},
	'pg-s13-67': {
		title: '13.67 Reading resources with vocab stay on custom reading',
		description:
			'Asking the Agent to “generate an English reading resource…with vocabulary” shows a **custom reading confirmation card** first, then writes the passage after you confirm—it will not be treated as a word-pack request. To generate a vocab pack, say “generate a word pack / vocab materials” without “reading resource / short passage” wording.',
	},
	'pg-s13-68': {
		title: '13.68 Task card and completion receipt for Agent custom reading',
		description:
			'After you confirm a custom reading in the English learning Agent, a task card appears above the composer and shows the current stage (preparing, searching sources, writing, adding glossary). When done, it says the custom reading is ready and offers Open reading. A completion note is added to the current conversation with a clickable passage link, so you can still see and open the result after leaving the page; the same passage does not show the completion toast twice. If generation fails, the card says so and warns once instead of spinning forever. The card only shows progress—dismissing it does not stop background generation; if it says the progress feed failed, generation continues and you can check the daily reading list later.',
	},
	'pg-s13-69': {
		title: '13.69 Task card for vocab packs and classic sentences',
		description:
			'After you confirm a vocab pack or classic sentence generation in the English learning Agent, a “Generating materials” task card appears above the composer. When done, it says the materials are ready and offers Open result, which opens the generated content page. Dismissing the card does not stop background generation; the result is still saved to history and can be opened from the pack history later. Requests like “20 classic sentences about business English” or “20 sentences related to 「daily spoken English」” now resolve the topic and count correctly instead of falling back to the default 100.',
	},
	'pg-s13-70': {
		title: '13.70 Finished-generation corner entry survives refresh',
		description:
			'After you finish a custom reading, vocabulary pack, or classic sentence generation in the English learning Agent, a small badge with a count appears at the bottom-right of the composer. Open it to list everything generated in this session and tap any item to open it. The bottom task card auto-dismisses about 10 seconds after completion, and also dismisses when you tap Open reading / Open result or send a new message, but the corner entry remains and survives a page refresh or reopening the same session. Dismissing the card mid-generation or sending a new message only hides the progress bar; the background run still lands on the list, and the same generation never appears twice.',
	},
	'pg-s13-71': {
		title: '13.71 No more redundant “Started generating” bubbles',
		description:
			'Confirming a vocabulary pack, classic sentence, or custom reading no longer inserts a “Started generating” assistant bubble; watch progress in the bottom task card and find results in the bottom-right “Finished this session” corner entry. Write-action confirmations (favorites, mistake book) still show a receipt message, and the “custom reading finished” note and toast on reading completion are unchanged.',
	},
	'pg-s13-72': {
		title: '13.72 Daily reading sentence-translation backfill and aligned boundaries',
		description:
			'Per-sentence Chinese on the daily reading detail page requires the translation count to match the English sentence count exactly; mismatches are dropped and not shown. Previously the backend split sentences differently from the frontend player and older articles had no translations, so many articles never showed per-sentence Chinese. The backend now uses the same splitting rules as the frontend; during generation, if the Chinese passage does not align, the model fills in one translation per numbered English sentence with strict validation; opening an older article that still lacks translations triggers a silent background backfill that writes back on success, so the toggle appears naturally. Failure only degrades to no translations—never mismatched Chinese, and the main text is unaffected.',
	},
	'pg-s13-74': {
		title: '13.74 Complete word-by-word Chinese in daily readings and older-article backfill',
		description:
			'Fuller word glosses: daily reading passages now assign a Chinese gloss to every English word along the same sentence boundaries used by playback, including short words such as a, the, and of. Tapping a word no longer leaves the second half of a sentence or small words without a gloss.\nOne shared sentence boundary: word glosses, playback, and per-sentence Chinese all follow the same splitting rules, so each word popover stays aligned with the sentence being played.\nOlder articles backfill automatically: opening an older article whose word list is missing or misaligned triggers one silent background backfill that saves the result. Each article is attempted only once, and a failure keeps the existing glosses without affecting reading.',
	},
	'pg-s13-73': {
		title: '13.73 Collected words and detail list improvements',
		description:
			'Select or tap a word in a collected passage to save it into your vocabulary book; the same word from multiple passages merges into one entry. The collected-words page supports search, pagination, gloss editing, deletion, and filtered export. Detail lists now use a database materialized table so large libraries no longer stall; closing a detail keeps the list in place. Collected words can also view detail lists and imports. List and import commands are compiled into all English-learning points—plugins just pass a scope.\nVocabulary entry and source: the vocabulary page is now provided by a module in the Plugin Center; disabling it hides the vocabulary button in articles, selection-based collection, and the sidebar card together, and enabling it brings them back. Entering from Daily Reading or English Collections shows the matching parent entry in the breadcrumb, so you can return to the original list instead of always landing on Daily Reading.',
	},


        'pg-s13-13': {
		title: '13.13 Classic mistake row fields',
		description:
			'Classic rows show English, Chinese meaning, source, notes, and last wrong input; play reads the full sentence. See §13.12 for navigation and actions.',
	},
	'pg-s14-1': {
		title: 'Topic notes and release overview',
		description:
			'This page targets everyday use. For hosting, reverse proxies, editor edge cases, or contributing, search topic-specific maintainer material in your local clone—feature index, deployment examples, desktop voice, Monaco notes, etc. Release notes open in the system browser or a new tab and show only the latest day; earlier notes are under “See earlier updates”. The page lives on the independent docs site, so it can change without republishing the app. Two more public documentation sites are available: one explains how to build plugin apps, and one explains how the micro-frontend architecture works. Both open without signing in and follow the current interface language; the plugin-development entry on the home page and the Developer guide button shown when a plugin fails to load open the former.',
	},
	'pg-s15-1': {
		title: '15.1 Service policy and user agreement',
		description:
			'From About, User service policy and User service agreement open in the system browser (desktop) or a new tab (web), not inside the small About window. The app builds the docs-site URL with the current language, theme, and accent. Paths are /service-policy and /user-agreement on the docs site; available logged out.\nLayout matches the product guide: header, table of contents, section titles, and item text. The header language toggle updates ?lang=.\nLegal copy is product-level; specific rights follow published notices and applicable law.',
	},
	'pg-s15-2': {
		title: '15.2 Release notes (independent docs site)',
		description:
			'About also opens Release Notes in the system browser or a new tab on the independent docs site. The app builds the URL with the current language, theme, and accent color; it no longer occupies an in-app page. Regular section layout (not a Markdown preview wall). It opens on the latest day’s notes and names that day. “See earlier updates”, or ?scope=all, unfolds the full history; “Latest only” or Back returns to that day. A link to an older note opens the full history and scrolls to it. Content lives on the independent docs site, so updates do not require republishing the app.',
	},
	'pg-s15-3': {
		title: '15.3 Product guide (independent docs site)',
		description:
			'Home “Learn more” opens this guide in the default browser or a new tab. Route /project-guide; full-page scroll; logged-out OK. Header title plus language toggle (?lang=), same pattern as legal standalone pages. Structured sections like release notes; keep frontend guide modules (including English overlay) in sync when this prose changes.',
	},
	'pg-s16-1': {
		title: '16.1 Bookshelf and importing',
		description:
			'Entry: sidebar Bookshelf or /ebook. Managing the shelf, uploads, and progress sync requires sign-in; the page may open when logged out but shelf features will not work.\nMembership: Active members can import files in the browser (upload to cloud) and get cloud backup on desktop after selecting a local file. Non-members cannot import in the browser (a membership prompt appears); on desktop they can still add a local path and read locally without cloud backup.\nDesktop (Tauri): Select local file and pick epub or pdf. The book is added to the shelf immediately and you can tap Read right away; members get a cloud backup in the background (progress bar for large files). Selecting the same local path again shows “already on shelf—no need to upload again.” The file stays on disk; reading prefers local, with cloud fallback if the file is moved or deleted and backup succeeded. One book, one progress record.\nBrowser (members only): Import file uploads epub/pdf to your account shelf; you stay on the shelf and tap Read on the card to open.\nSize limits: about 120MB per file for browser/cloud upload; desktop local reading allows larger files (about 512MB)—you can still read locally if cloud backup fails.\nShelf list: scroll down to load more; each category tab shows its book count. Shelf cards are ordered by last read time (descending)—books you just read float to the top, while unread books still keep their added-time order; the order updates immediately as you read and progress is saved, no manual refresh needed.\nShelf cards: vertical layout with optional custom cover, format (EPUB/PDF), and four-edge progress ring; the progress label uses a whole-number percentage (e.g. “About 12% read”); hover for Read/Continue, set cover, progress, or delete (confirm). Tap the title below the card to edit; Enter saves, Esc or click outside cancels; hover the title to see category and full title (shows Uncategorized when the book has no category or its category was deleted).\nHeader and categories: main app header shows Moke BookHouse > My Bookshelf (same style as Moke BookHouse > Reading). Shelf toolbar: Manage categories | category tabs (All / Public / custom / Uncategorized, scroll horizontally; tabs with zero books are hidden) | Import (hover for hints). Manage categories to create, rename, delete, or reorder; tap the folder icon to the right of the title under a card to move a book (hidden while editing the title). Deleting a category moves its books to Uncategorized. After you move or delete the last book in a category, the view returns to All. New imports default to the selected category (last choice remembered).\nPublic books: owners of cloud-backed EPUB source books can toggle Public / Private from the shelf card or reading header (globe/lock icon, confirm). When public, all signed-in users see the book under All or Public (owner name/avatar) and can tap Read—no share link. Local-only books must be backed up to the cloud before publishing. PDF cannot be published yet. Each reader keeps their own progress, highlights, and notes; owner public reading notes are visible (see 16.6 for underline colors). Unpublishing removes the book from others’ shelves; existing reading records are kept.',
	},
	'pg-s16-2': {
		title: '16.2 Reading, TOC, and page turns',
		description:
			'Reader header: Back returns to the shelf; center shows the book title; EPUB shows previous/next only in Paginated page-flow mode (hidden in Continuous scroll—use scrolling to move between chapters). Both EPUB and PDF have a TOC button (drawer title “Book contents”; PDF uses embedded bookmarks; empty message when none). When the TOC drawer opens, the entry for your current reading position is highlighted and scrolled into view; a scroll button at the bottom-right of the list cycles Scroll to bottom → top → current chapter (icons switch accordingly). In Continuous scroll, tapping a TOC entry scrolls to the start of that chapter (or its in-book anchor) so you can begin reading from the heading.\nPDF page numbers appear between the header page-turn buttons (no footer bar).\nPDF zoom: header zoom out/in and percentage (100% = fit width); about 50%–300%, stored locally.\nPDF scroll page turns: on long pages, scroll to the top or bottom, pause, then scroll again for previous/next page (like EPUB continuous scroll). Single-screen pages turn with the wheel. Header buttons and ↑/←, ↓/→ still work.\nPDF scrollbar: long PDF pages scroll inside the reader with a thin, theme-colored scrollbar matching EPUB continuous scroll.\nProgress saves automatically while reading; reopening the same book restores position when possible. Refreshing the page, closing the tab, or switching away tries to sync immediately to your account, reducing lost position after a hard refresh. During listen-while-reading and other frequent updates, cloud sync requests are merged; local resume position still updates right away.\nEPUB text color: choose among 12 text colors in Reading settings (including follow app); the choice syncs to the header, side panels, input fields, listen menus, settings panel, and TOC so chrome stays readable with the book body.\nWindow size: after you maximize or enlarge the window, EPUB body text re-centers to the new reading width without refreshing. Dragging the MOKE/notes split still stays smooth and avoids white flashes (see 16.3 for settings and split panel).\nKeyboard: ↑ or ← previous page; ↓ or → next page. Ignored when the TOC drawer is open or focus is in an input.\nMain app header shows Moke BookHouse > Reading; the book title appears in the reader header.',
	},
	'pg-s16-3': {
		title: '16.3 EPUB reader settings (EPUB only)',
		description:
			'Entry: while reading EPUB, Reading settings (bolt icon) next to TOC in the reader header.\nAdjust font size and line spacing; 12 reading backgrounds and 12 text colors (swatch picker, including follow app/theme). Follow app uses the same background as Settings → theme colors. Reading background applies to the header, right side panel (notes / MOKE), and settings panel; text color also syncs to side-panel buttons, dividers, MOKE input, listen sentence/speed menus, and the active TOC item highlight.\nPage flow: Continuous scroll (default) or Paginated. In Continuous scroll, EPUB previous/next entries are hidden from the header and context menu; Paginated still shows them. Two side-by-side buttons switch page flow.\nClose overlays: while Reading settings, the listen sentence list, or the speed menu is open, tap the left reading area to close (same as before for settings alone).\nRestore defaults at the bottom of the panel (defaults to continuous scroll).\nPreferences are stored on this device only; changing page flow briefly reloads the book while trying to keep your position. The panel scrolls with the app ScrollArea style when there are many options.',
	},
	'pg-s16-4': {
		title: '16.4 MOKE reading assistant (EPUB & PDF)',
		description:
			'Entry: while reading EPUB or PDF, tap the Bot icon in the reader header, or Right-click → Reading assistant in the reading area. EPUB also supports body right-click (assistant when nothing is selected; copy, MK ask, and write note only after you drag-select first—right-click alone does not auto-select a word). Opening the context menu dismisses the floating selection toolbar if it was visible.\nLayout: reader left, MOKE assistant right, draggable split (~50% each by default); not a modal or drawer. While dragging the split, EPUB text reflows smoothly and user highlights do not flash white. Opening MK from the reading-notes side panel keeps the split width; closing MK restores full-width reading when no other right panel applies, or returns to notes if you were in the list/details. Closing the notes list, deleting the last note, or after a dev hot reload also restores full width immediately with no blank right column.\nRequires sign-in; ask about the book, context, or takeaways. Streaming scroll matches the knowledge assistant (scroll up to stop auto-follow; position kept after streaming ends). One independent session per book.\nInput focus: opening MK ask from a selection (or focusing the assistant input after opening from the header) focuses the right-panel input after the split settles; switching between reading notes and MK also refocuses the visible panel’s input so you can type immediately.\nAI reply actions: copy, Save to knowledge base (opens the knowledge editor), or Share the current Q&A pair.\nPDF: no ask-about-selection because PDF text cannot be selected; other assistant features match EPUB.\nKeyboard: when the assistant is open and the input is focused, page-turn shortcuts (↑/←/↓/→) are ignored.',
	},
	'pg-s16-5': {
		title: '16.5 PDF reading context menu (PDF only)',
		description:
			'Entry: right-click inside the PDF reading area.\nItems (top to bottom): Reading assistant → TOC → Zoom in/out → Previous/Next page.\nRepeated zoom clicks keep the menu open; TOC and page turns match the header controls.',
	},
	'pg-s16-6': {
		title: '16.6 EPUB reading notes (EPUB only)',
		description:
			'Entry: select text → floating toolbar or right-click → Write note; or tap the dashed underline to open the list.\nThe floating toolbar uses a frosted panel so it stays readable on dark reading backgrounds and colored themes; after copy, a brief Copied state shows before the selection clears.\nUI: list, details, and compose use the right reading column (mutually exclusive with 16.4 MK ask-about-selection; same resizable slot). Header shows title and note count; close on top-right; Cancel/Save privately/Save publicly at the panel footer when composing, Delete/Edit when viewing.\nActions: Cancel, Save privately, Save publicly, and Edit use teal link-style text buttons; Delete uses rose. Public/private values, empty-content and saving disabled states, and click callbacks are unchanged.\nList & details: avatar, username, publish time, and body; quote card shortcuts for copy, write note, MK ask, and Share quote (see 16.4 and 16.8).\nCompose/edit: up to 500 characters; Enter to save, Shift/Ctrl/Cmd+Enter for new lines; input fixed at the panel footer with quote/details scrolling above. Opening Write note from a selection focuses the input after the split settles so you can type immediately; switching back from MK ask refocuses it as well.\nMark: amber dashed underline after save; restored when reopening the book. On publicly shared EPUBs, owner/others’ notes use gray dashes and yours amber; where yours overlaps theirs, only your underline shows; multiple partially overlapping notes of your own also render as one underline.\nView: tap underline → list first (even one note) → item for details; closing details returns to the list when opened from it; if the list is empty, the side panel closes.\nDelete: after deleting a note in details, if no notes remain in the list, the reading-notes panel closes; otherwise you return to the updated list. Note body alignment matches the list when entering details.\nClick aggregation: nested selections (whole paragraph plus sub-phrases) default to the full excerpt with every related note listed. Adjacent phrases merge only when punctuation or line breaks between them also have notes—unannotated gaps stay separate. Group section headers support expand/collapse for long excerpts.\nList actions: a single tap on a note opens its details (no longer switches the quote excerpt); the list quote area is not tappable to jump to the in-book PopBar—use the footer action bar for highlights.\nReading position & quote stay in view: opening or closing the right panel, dragging the split, or resizing the window keeps the current reading line on screen as much as possible; when a quote excerpt is shown in the side panel, that passage also stays in view instead of scrolling away after the column resizes.\nOverlapping selections: one visible underline for nested or partially overlapping ranges; opening the list follows the aggregation rules above.\nSelection: drag-release does not open the list—tap the underline intentionally.\nSign-in & sync: sign-in required; notes on your account; deleting the book removes its notes.\nPDF not supported yet; independent from MK ask-about-selection.',
	},
	'pg-s16-7': {
		title: '16.7 EPUB user highlights (EPUB only)',
		description:
			'Entry: select text → floating toolbar → Highlight; or tap an existing colored mark to change style or remove. The reading-notes sidebar quote area also offers Highlight (creates one if missing) or Remove highlight (matches the selection toolbar: Remove highlight only when the entire displayed quote excerpt is already highlighted; otherwise Highlight adds a highlight for the full excerpt). The same toolbar also offers Share quote (see 16.8).\nStyles: background fill, straight underline, or wavy underline; five preset colors (pink, purple, blue, green, yellow), plus Custom color on the style strip to pick any hue and adjust fill opacity (saved per highlight).\nStyle strip: on a fresh selection with no user highlight yet, the top style/color strip is hidden; it appears once the selection already has a user highlight (including partial coverage) so you can change style or color.\nMerge: overlapping or adjacent highlights become one mark; the latest color and style win.\nScope: highlights match by position—duplicate sentences in the book do not affect each other.\nToolbar: Remove highlight when the whole selection is already highlighted; Highlight when mixed or not highlighted yet (single slot, no empty gap).\nSmoothness: marks appear sooner after highlight, remove, or reading notes, and scrolling stays responsive during sync; the toolbar no longer flashes when switching highlight state.\nVs notes: solid user marks vs amber dashed note underlines (16.6). Both can exist on the same passage; dashes hide when fully covered by a fill until you remove the highlight.\nSign-in & sync: sign-in required; highlights on your account; deleting the book removes its highlights.\nPDF not supported yet.',
	},
	'pg-s16-8': {
		title: '16.8 EPUB quote share (EPUB only)',
		description:
			'Entry: while reading EPUB, select text → floating toolbar → Share quote; or tap Share quote on the quote card footer in the reading-notes list or details.\nGeneration: opens a Share quote dialog with an auto-generated calendar-style card showing today’s date, the excerpt, book title, and Moke BookHouse branding; font sizes and weights are preserved when possible.\nDialog & preview: the dialog title and buttons follow your reading background and text color for readability; the generated share image and preview area keep the fixed light-gray calendar card look for sharing outward.\nActions: copy the image to the system clipboard to paste into WeChat and similar apps, or download a PNG file.\nNotes: the selection toolbar can stay visible while the share dialog is open; the MK assistant side panel is unaffected. PDF quote share is not supported yet.',
	},
	'pg-s16-9': {
		title: '16.9 EPUB quote “Listen” (EPUB only)',
		description:
			'Entry: while reading EPUB, select text → floating toolbar → Listen; or tap Listen on the quote card footer in the reading-notes list or details.\nPlayback: starts at the sentence that contains the selection and continues downward like full Listen (not only the selected span). Same TTS stack as English learning (active members default to cloud; local speech otherwise). The button label stays Listen—each tap restarts from the current selection; use the bottom bar to pause/resume.\nBar: quote Listen shares the same bottom bar as listen-while-reading (pause/resume, stop, sentence list, previous/next chapter, speed 0.5×–3×). While speech is loading, the play button shows a loading state.\nSelection bar: tapping Listen dismisses the floating toolbar and clears the text highlight.\nSentence highlight: light yellow on the current sentence; clears on handoff; independent from user highlights and reading-note underlines.\nAuto-follow: the current sentence scrolls into view while playing. Manual scroll or selecting body text pauses follow; a bottom-right button returns to playback and resumes follow.\nNotes: PDF has no Listen entry yet.',
	},
	'pg-s16-10': {
		title: '16.10 EPUB listen while reading (EPUB only)',
		description:
			'Entry: while reading EPUB, tap the headphones icon left of the Bot icon in the header to start Listen to book; tap again to stop.\nPlayback: continuous TTS from the visible chapter (or the sentence at your current reading position). With cloud voice, audio is synthesized by paragraph while the UI still highlights sentence by sentence (first sentence starts sooner); advances to the next spine section at section end; shows a message when the book is finished. In continuous scroll reading mode, playback continues into the next on-screen block after the current section finishes. Full-line decorative separators (such as a long run of asterisks) are not spoken.\nBar: a fixed bottom bar with pause/resume, stop, sentence list jump, previous/next chapter, playback speed 0.5×–3× (ruler in 0.1 steps), and chapter/sentence progress. Previous/next chapter and jumps from the sentence list do not exit playback.\nPause and resume: resume continues from where you paused; system Control Center or headset media keys stay in sync with the bar. Stop or tapping Listen again ends speech and unbinds media-key handlers.\nSentences menu: tap Sentences (list icon) on the bar to open a per-chapter list; tap any line to start from that sentence and scroll it to the center of the screen—the list scrolls to the line currently playing when opened; long chapters use virtual scrolling; a header scroll button cycles Scroll to bottom → top → current sentence (icons switch accordingly). Use this menu for sentence jumps (bar arrows now change chapters). After you change the reading background, the active sentence’s highlight colors follow the reading text color so it stays readable.\nLoading: whenever the utterance about to play is still loading and has not started (start listen, chapter change, sentence jump, between paragraph packs, etc.), the play button shows a loading state and is not clickable until speech starts, then switches to pause. Do not rely on Touch Bar / Control Center controls while loading—system media keys only stay in sync with the player bar after audio begins. Background prefetch of the next segment does not alone trigger loading.\nSpeed: tap the speed button (e.g. 1.0 X) to open a ruler panel—drag or tap round presets (1.0, 1.5, 2.0, etc.) for 0.5×–3×; with cloud voice, heard speed matches the UI. Speed is synced to your account and applies to all books by default; turn on Apply to this book only under the panel to limit it to the current book—others keep their own speed or the default 1.0×. You can open or change speed while speech is loading; an open speed panel does not close when the next sentence starts loading.\nHighlight: light yellow tint on the current sentence (same as quote Listen); clears at sentence end; independent from user highlights and reading-note underlines; stays aligned when you resize the right sidebar or toggle the reading-notes panel.\nAuto-follow: the current sentence scrolls into view while playing; manual scroll, wheel, or selecting body text pauses follow—a bottom-right button returns to the playing line and resumes follow (works even after scrolling to a distant chapter in continuous scroll).\nTOC / bar chapter jump: while listening, picking another chapter in the book TOC or tapping previous/next chapter on the bar continues from the start of that section (TOC entry) and keeps your playback speed. If several TOC entries share one chapter file (split by in-page anchors), jumps land on the matching section rather than the start of the whole file. The bar uses the sentence currently being spoken to decide the current section before choosing neighbors.\nVs quote Listen: selection/thought Listen joins the same playback session as header Listen and continues reading; starting Listen again from a new selection restarts from that selection. PDF has no listen-while-reading yet.\nVs assistant selection-speak: chapter Listen and selection-speak in the assistant panel share one audio engine on the reader page, so they are strictly mutually exclusive. Starting chapter Listen automatically stops any selection-speak in progress; using “read aloud” on a selection in the assistant panel first stops the current chapter Listen before starting the new朗读. For continuous reading, use chapter Listen; for one-off reading of a passage, stop Listen first then use selection-speak.',
	},
	'pg-s16-11': {
		title: '16.11 EPUB reader plugins: all ideas & all highlights (EPUB only)',
		description:
			'Entry: while reading an EPUB, tap All ideas (lightbulb) or All highlights (highlighter) next to the toolbar TOC button.\nAll ideas: opens a bottom drawer listing every idea in the current book with scroll pagination; the header shows the book title and loaded count; tap an item to jump to its highlight position and open the idea detail.\nAll highlights: opens a bottom drawer listing every user highlight with scroll pagination; tap an item to jump to its position. Adding, restyling, or deleting a highlight in the book refreshes the list immediately—no need to reopen or reload the page.\nNotes: requires sign-in; data is shared with reading ideas and user highlights. EPUB only; PDF not supported.',
	},
	'pg-s16-12': {
		title: '16.12 What a policy-based book takedown means',
		description:
			'Card message: if your source book or a public book you already joined is removed by an administrator for a policy violation, its card stays on your shelf with “This book was removed for a policy violation” and “Contact an administrator to restore it,” explaining why reading is temporarily unavailable. The note ends with the administrator’s latest contact email, which also appears when you open an old reading URL.\nReading is blocked: reading controls no longer open the book. An old reading URL shows the same explanation and a Back to shelf button instead of book files or chapters.\nRemoved from discovery: the book disappears from the public gallery and from shelves of users who never joined it, so new readers cannot discover or join it; existing holders keep the explanatory card.\nRestoration: contact an administrator. The owner’s Public / Private switch is separate from policy-based takedown, and making the book public again does not bypass administrator restoration.\nYou can still remove your card: takedown does not automatically delete your data. You can still delete your own book or reading record through the usual confirmation flow; this is personal shelf management, not restoration.',
	},
	'pg-s16-13': {
		title: '16.13 Does deleting a book keep my data?',
		description:
			'Deleting removes it from your shelf: after you confirm deletion, the book disappears from your shelf, the public gallery, and category counts, and no longer appears in any list.\nData is kept: deletion only marks the book as deleted; its files, chapters, reading progress, highlights, and notes are not permanently removed. The confirmation copy now says the book and reading progress will be kept, instead of “cannot be undone.”\nOld URLs no longer open: visiting a deleted book’s reading URL shows “This book has been deleted.” with a Back to shelf button, and you cannot read the body or files.\nDifference from policy takedown: a policy-based takedown is an administrator action that keeps the card with “This book was removed for a policy violation”; deleting it yourself removes the card from your shelf and old URLs say “This book has been deleted.” These are separate states and do not affect each other.\nHow to get it back: deleted data is still retained on the backend; contact an administrator if you need a deleted book restored.\nUnreadable books are intercepted: whether removed by an administrator, deleted by the owner, or taken down, opening an old reading URL shows the matching notice with a Back to shelf button instead of the body, and the book is removed from your shelf list. If a book becomes unreadable while you are reading, the page switches to the notice instead of repeatedly showing load-failure toasts.',
	},
	'pg-s16-14': {
		title: '16.14 Reading notes and reader side-panel plugins (EPUB only)',
		description:
			'Entry: after enabling reading notes in the Plugin Center, a matching icon appears to the left of All Thoughts in the EPUB reader header. When disabled, no icon is shown and no space is reserved.\nRight side panel: clicking the icon opens the plugin in the resizable right side panel, sharing the area with the MOKE assistant, thought composer, and thought list; click again to collapse. Opening the panel automatically closes the assistant and thought panels. Switching to the assistant, thought detail, new thought, or thought list does not close the note—it is only hidden temporarily, and the two never appear side by side. Dismiss the assistant or click the note icon again to return to exactly where you were, with unsaved text, formatting, and the cursor intact. Switching books, leaving the reader, or moving to PDF still closes the note as before.\nPer-book storage: notes are saved per signed-in account and per book, with one note per book. Switching books or accounts never mixes them up. EPUB only; the PDF reader does not offer this entry.\nEditing and preview: rich text formatting is supported without a separate title field. A book with a saved note opens in read-only preview mode and can be switched back to editing; a book that has never been saved opens in edit mode, and unsaved drafts can be previewed too. Saving successfully switches to preview; if saving fails, an error is shown and the draft stays in the editor.',
	},
	'pg-s16-15': {
		title: '16.15 Reader header hints and reading settings',
		description:
			'Hints above the buttons: hints on the EPUB and PDF reader headers now appear above their buttons instead of being covered by the book text or the right side panel; the delay, spacing, and shadow keep the same look.\nSettings entry: the Reading settings button in the header also has a hint matching the other buttons. The hint steps aside while the settings panel is open so it never fights for focus, and returns once the panel is closed.\nConsistent plugin icons: icons added to the header by plugins use the same hint direction as the host buttons, so hover position and styling no longer differ.',
	},
	'pg-s17-1': {
		title: '17.1 Open the plugin center',
		description:
			'Entry: Plugin Center (flower icon) in the left sidebar, or visit /plugins. Toggling modules and editing the registry require signing in.',
	},
	'pg-s17-2': {
		title: '17.2 Enable / disable (shelf toggle)',
		description:
			'Card list: the page shows every available module as a card with a name, description, and switch. Enable (switch on): the state is saved to your account and takes effect immediately—the sidebar entry appears and the module is usable; if it has not been downloaded yet, it loads on first entry. Disable (switch off): the state is also saved and takes effect immediately—the sidebar entry disappears and any open page is unloaded; enabling again restores it. Load failure: if a module fails to load, the page shows a stable message with manual retry—no flicker loops—and other features are unaffected.',
	},
	'pg-s17-3': {
		title: '17.3 Registry editor (advanced)',
		description:
			'Entry: the registry editor entry inside the plugin center (sign-in required). Purpose: view and edit the raw module list as JSON; saving reloads the configuration automatically. Field help: the info icon beside the title explains each field (including the difference between version and Host API compatibility range); the host slot supports panel, which puts the icon in the reader header and the body in the right side panel instead of a bottom sheet. Set module icon: open the module list from the title bar and upload an SVG for a chosen module; on success the sidebar and (if present) surface trigger icon fields are written. Monochrome artwork follows the host selected color and the same hover stroke animation; changing an icon only needs the registry upload, not a host code change. Shortcuts: ⌘/Ctrl+S saves; an orange dot on the save control indicates unsaved changes. Validation: structural checks run on save, and each module’s Host API compatibility range is verified; invalid content is rejected with a message and not written.\nSave signs automatically / "Sign admission contract": after editing the registry, just click "Save to server". The system signs the admission information describing who may connect with which permissions, writes the list back, refreshes the editor and reloads plugins, so there is no separate signing button to remember; Super Admin only, and unsaved edits in the editor are not overwritten by the older list on disk. "Sign admission contract" remains in the toolbar as the manual retry when automatic signing fails; on success it reports how many plugins were resigned, how many contracts were processed, and lists the affected plugins. Save and upload controls are mutually exclusive during signing. If automatic signing fails, the message explicitly says the catalog was saved and asks you to click "Sign admission contract" to retry, instead of reporting a generic save failure.\nAdmission checks: before a plugin loads, the host verifies the signature over the admission information. Changing an entry, permissions, or channel allowlists without signing, or a missing/invalid signature, rejects the plugin; older caches without signing information are treated as invalid and refetched. Publishing a new artifact alone needs no re-signing, and modules shown in an isolated page detect new versions automatically so the desktop app no longer keeps an old page; third-party pages that do not allow reading fall back automatically, so normal use is unaffected.',
	},
	'pg-s17-4': {
		title: '17.4 Video player plugin',
		description:
			'Enable: turn on the Video Player card in the Plugin Center; a TV-icon entry appears in the sidebar. Upload: on the page, click the drop zone or drag-and-drop local video files into the area; up to 100 files can be selected at once. Playback modes: the top-left mode button switches between Auto Play, Loop One, and Stop When Finished. Custom control bar: the progress bar at the bottom is clickable to seek; hovering shows a video-frame thumbnail preview and a time tip, with automatic inward clearance when near the bar edges; dragging the thumb fine-seeks. Icons on the right are, in order: mirror flip, settings panel (playback mode / rate), Picture-in-Picture, fullscreen, and playlist. The volume button opens a vertical slider with mute toggle. The playback rate button opens a dial that supports arrow-key adjustments between 0.5X and 3.0X in 0.1 steps, plus five preset buttons (0.5X / 1.0X / 1.5X / 2.0X / 3.0X). Tick labels and preset buttons auto-adapt to light / dark themes, so they stay readable. Picture-in-Picture (PiP): click the PiP button to shrink the video into a floating window; works on Chrome / Edge / Firefox / Safari (macOS / iOS) and other mainstream browsers; when PiP is active, the main player area shows a hint overlay, and play/pause actions inside the PiP window sync back to the main player; entering PiP while playing resumes playback on exit; entering while paused stays paused on exit. Tooltips: the small hints on progress, volume, rate, and playlist controls now appear consistently in both the standalone preview and the host-mounted plugin page, no longer missing in certain entry points. Player language follows the host: switching the interface language (zh / en) automatically switches the player’s internal buffering hints to the matching language. Theater fullscreen: clicking the fullscreen button hides the host sidebar, header, and ICP footer for a true theater experience. On Tauri the app window is taken to system fullscreen; in the browser it falls back to document fullscreen. Press Esc or click the fullscreen button again to exit. On macOS desktop, exiting fullscreen via the green traffic-light button or the window menu "Enter Full Screen" option also collapses the sidebar and header before the resize animation begins, giving a perfectly consistent visual experience with pressing Esc. Multi-file playlist: when multiple files are uploaded, the list icon in the bottom-right opens a scrollable playlist for switching. When playback ends, the next file starts or stops depending on the current mode. Cleanup: leaving the player page automatically exits theater mode and destroys the player instance so other pages are not affected. Add more / reset: while playing, click the "+ Continue" button in the bottom-right to add more files; clicking "Reset" now thoroughly clears the current playlist, preview state, and held local file handles.',
	},
	'pg-s17-5': {
		title: '17.5 Plugins / Apps tabs and cards',
		description:
			'Tab split: the Plugin Center now has two tabs at the top—"Plugins" and "Apps". Business-embedded modules (e.g. the e-book reader plugin, auto-mounted inside a business page) go under "Plugins"; standalone-route modules (e.g. the video player, with its own page entry) go under "Apps". Plugins that only declare data-notification or channel capability without being embedded in a page still appear under Apps according to their actual standalone entry, and are no longer misfiled under Plugins. Each tab carries a count badge, and each empty state has its own hint. Three-section card: every card is divided top-to-bottom into—header: icon (prefers the registry-configured SVG icon; when missing, plugins show a puzzle icon and apps show an app-window icon), title and version, and enable switch; body: description; footer: trust level on the left (e.g. "Untrusted" carries a Chinese explanation), with applicable locations on the right under the Plugins tab or the "Enter" button under the Apps tab. Applicable locations: Plugin-tab cards show where the module appears once enabled, such as "Ebook reader · Side panel", "Word card · Card button", or "English Learning · Sidebar card". Multiple locations are listed together; labels follow the actual registry mounting configuration and switch language with the interface, replacing the old "Sidebar: Yes/No" text. App "Enter" button: cards under the Apps tab have an "Enter" button on the right of the footer—after enabling, you can click it to jump straight to the page, without first finding the entry in the sidebar; the button is disabled when not enabled, while switching, or when there is no route. Untrusted-plugin theme follow: modules running in isolated iframes now follow the host theme and accent color in real time—after switching "Settings → Accent color" or the light/dark theme, button, link, and border colors inside the iframe change in sync; in dark mode the outlined-button border no longer disappears. Clearer card icons: header icons are one size larger, and custom SVG icons match the built-in puzzle / app-window icons in size. Delisted cards fade as a whole, so even colorful icons clearly read as disabled; the three-section card and the enable switch behave exactly as before. Automatic plugin data sync: plugins that support host data topics only need to declare the page data and write endpoints they care about in the plugin registry. After a successful add, update, or delete from either the host page or the plugin itself, subscribed plugins receive a notice for that page and refetch their lists automatically—no need to reopen or reload; rapid operations are coalesced and failed requests do not trigger a refresh. Plugins that do not declare this capability are unaffected. Two-way host/sub-app channels: to exchange live payloads immediately, declare channel capability in the plugin registry and explicitly list the channel names allowed; leaving the list empty now denies all channels rather than permitting any name with the permission. The main site and plugins send and receive by agreed channel name, and each channel keeps its last value, so pages or plugins opened later receive the current value and writer on subscribe. Restricted sensitive channel names are blocked whether written as a short name or as a plugin-prefixed full name. Disabling or unloading a plugin, or switching accounts, clears the associated state and cross-window snapshots; snapshots live only in the current window and must be written again after a refresh, while data that must persist still goes through the API.',
	},
	'pg-s17-6': {
		title: '17.6 Registry access, theme and sheet light-mode UX',
		description:
			'Registry permissions: the "Edit Registry" entry in the Plugin Center header is visible only to Super Admin accounts—regular signed-in users neither see the entry nor can save via the API, which instead rejects the request with "Super admin privileges required"; you can still browse the JSON structure inside the editor page, but only admins save via ⌘/Ctrl+S. Light-theme sheet & card borders: when you toggle light/dark or accent colors in "Settings → Appearance", cards, modals, and side sheets all render a soft ink border around all four sides so they never look like pure white blocks floating on a white background; card edges and tinted backgrounds also get a faint ink outline so nothing feels floating. Body text stays readable: in light theme body descriptions, headings, and captions all use a dark ink, avoiding any white-on-white scenario. Hero gradient stays intact: the large gradient title on the home stage still renders its original white-gradient effect, independent of the ink-baseline token used elsewhere. Dark theme is unchanged.',
	},
	'pg-s17-7': {
		title: '17.7 No white flash when switching plugin pages',
		description:
			'When entering or switching to an untrusted plugin page in dark theme, the container now paints the host theme background first, then seamlessly hands off once the plugin is ready—no more brief white flash during the handshake phase.',
	},
	'pg-s17-8': {
		title: '17.8 Plugin registry conflict detection',
		description:
			'Editing the registry JSON now detects duplicate ids, duplicate route paths, duplicate popout labels, and remote-name conflicts in real time, showing the reason at the bottom; save and upload actions are disabled while conflicts exist. The field-help panel covers all sub-fields and permission meanings, with unique fields marked as "unique".',
	},
	'pg-s18-1': {
		title: '18.1 Read historical and live logs',
		description:
			'Entry: the Service Logs menu in the operations admin is visible only to super administrators. Regular operators cannot read processes or logs through the APIs even if they type the URL directly.\nProcess and output: choose a PM2 process and switch between Standard output and Error output; the server process is preferred when present.\nHistory: the page loads the most recent window first. Use Earlier to page toward the beginning while keeping your current reading position.\nLive output: new lines append automatically. Reading farther up pauses auto-scroll but not live intake; Back to latest reloads the tail and resumes following.\nInterruption and rotation: a closed stream retries every second. If the file is replaced or truncated, the page reloads its latest history. Failures show a reason and offer Retry.',
	},
	'pg-s18-2': {
		title: '18.2 Filtering, downloads, and read-only boundaries',
		description:
			'Filtering: keywords only filter text already loaded in the browser and matching is case-sensitive. Load older windows with Earlier before searching unloaded history.\nDownloads: download the current stdout or stderr file; buttons for detected rotated archives appear as well.\nSecurity: the SSH password remains in backend environment variables and never reaches the browser. The viewer is read-only: it offers no web terminal, arbitrary command execution, process restart, or PM2 log clearing.',
	},
	'pg-s19-1': {
		title: '19.1 Entry and permissions',
		description:
			'Entry: super admins open Settings → Notifications to view and change the recipient email.\nPermissions: the menu and page are visible only to super admins. Regular accounts are redirected back to Settings even if they type the URL directly, and the save and test APIs reject their requests too.\nPublic read: the contact email can be read without signing in, so signed-out users also see the correct appeal address in book or knowledge takedown notices.',
	},
	'pg-s19-2': {
		title: '19.2 Saving, testing, and send history',
		description:
			'Save: enter a valid email and click Save. Once confirmed, the contact email in bookshelf, reader, and knowledge takedown notices updates immediately.\nTest email: Send test email delivers to the saved address. Save your changes first so the test does not go to the old address; success and failure both show a clear message.\nSend history: the page links to the admin console where you can review every delivery (sent / failed / skipped) and its failure reason.',
	},
	'pg-s19-3': {
		title: '19.3 Automatic alerts and takedown hints',
		description:
			'Daily reading alert: after five consecutive failures to generate the daily passage, an alert email is sent with the date, failure count, and reason, plus a pointer to manual regeneration in the admin console. At most one alert succeeds per date and attempt round, and a scheduled check retries if delivery failed at the time.\nAppeal email: the address shown at the end of book takedown notices (shelf and reader) and knowledge document takedown hints comes from the same setting. If the email cannot be loaded temporarily, the main notice and admin link still work.\nAdmin links: takedown hints and the home quick link open the matching backend address for the current environment—local backend in development, production backend in production.',
	},
};
