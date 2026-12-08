# 通用 Composer：共享受控输入框与光标可见滚动

## 一、功能概述

本次改动新增设计组件 `src/components/design/Composer/index.tsx`，把知识留言中原本私有的多行输入框抽成可复用的受控组件，并补齐编辑、只读、强调边框、底栏插槽、字数统计、自适应高度和光标可见滚动能力。知识留言仍掌握草稿状态、提交、取消和键盘策略，Composer 只负责通用输入界面、DOM 转发与光标滚动，不把业务请求或留言状态塞进共享组件。

本文只覆盖以下三个文件：

- `src/components/design/Composer/index.tsx`：新文件，文档给出完整实现。
- `src/components/design/index.ts`：新增组件与 Props 类型的命名导出。
- `src/views/knowledge-comments/index.tsx`：新增 Composer 导入，并将私有输入框迁移到 Composer。

英语收集页也已引用 Composer，本文只在调用关系中说明它使用了哪些公共能力，不展开英语收集的完整业务实现。所有“改动前”代码均来自 `git show HEAD:<path>`，差异范围由 `git diff` 确认。

## 二、为什么抽取共享组件

知识留言原先的 `composerBox` 同时负责外层样式、Radix ScrollArea、textarea、字数统计、取消按钮、发送按钮、DOM ref 和事件适配。英语收集又需要同类多行输入能力，但还增加了只读、编辑强调、底栏定制、外部 DOM ref、不同最小高度等要求。继续复制会产生两类问题：

1. **结构和样式漂移**：同一设计体系中的输入框会分别修改边框、底栏、计数和滚动容器，后续很难保持一致。
2. **滚动问题重复出现**：多行输入同时可能涉及 textarea 自身和 ScrollArea viewport 两层滚动；普通输入、组合键手动换行、受控值更新和选区变化发生在不同阶段，只在 `onChange` 中强制滚底无法覆盖所有光标位置。
3. **业务与通用能力耦合**：知识留言的 Enter、Escape、IME 和提交逻辑属于业务策略，不应为了复用 UI 而被共享组件重写；抽取后通过 `value`、`onChange`、`onKeyDown` 和插槽继续由调用方控制。
4. **外部 DOM 能力需要统一**：知识留言的 `editInputRef` 要聚焦并把光标移到末尾，英语收集的对象 ref 也要读取 textarea；Composer 因而同时维护内部 ref 和转发外部 ref。

本次抽取的边界是：**共享输入呈现和光标可见性，保留调用方的数据与行为决策。**

## 三、架构与调用关系

```mermaid
graph LR
    subgraph Callers["调用方：状态与业务策略"]
        KC["<b>知识留言</b><br/>━━━<br/>• 持有 draft / replyDraft / editDraft<br/>• 保留 onEnter、提交与取消<br/>• onChange 后仍调用 scrollComposer"]
        EC["<b>英语收集</b><br/>━━━<br/>• 复用 readOnly / accent / ref<br/>• 使用自定义底栏和文本样式<br/>• 完整业务不在本文展开"]
    end

    subgraph PublicAPI["共享组件与公共出口"]
        C["<b>Composer</b><br/>━━━<br/>• 受控 value / onChange<br/>• 通用 textarea 与 ScrollArea<br/>• 不持有草稿业务状态"]
        P["<b>ComposerProps</b><br/>━━━<br/>• 定义受控值与事件契约<br/>• 定义外观、ref 和插槽<br/>• 约束复用方输入输出"]
        B["<b>design/index.ts</b><br/>━━━<br/>• 命名导出 Composer<br/>• 导出 ComposerProps 类型<br/>• 保持设计组件统一出口"]
    end

    subgraph Runtime["组件内部：DOM 与光标可见性"]
        R["<b>双 ref 转发</b><br/>━━━<br/>• fieldRef 供内部 effect 使用<br/>• passedRef 保存最新外部 ref<br/>• 同时支持对象 ref 与回调 ref"]
        E["<b>双触发入口</b><br/>━━━<br/>• selectionchange 捕获选区移动<br/>• value effect 捕获受控值更新<br/>• 仅处理当前聚焦的 textarea"]
        S["<b>光标滚动管线</b><br/>━━━<br/>• WeakMap ticket 淘汰过期任务<br/>• 立即执行并补双 rAF<br/>• caretLine / placeCaret 计算滚动"]
        V["<b>双层滚动目标</b><br/>━━━<br/>• textarea 自身可能溢出<br/>• ScrollArea viewport 可能溢出<br/>• 只选择真实可滚动的元素"]
    end

    KC -- "传入受控草稿、键盘事件和 actions<br/>业务语义不下沉" --> C
    EC -- "传入只读、强调、ref 与插槽配置<br/>复用同一输入骨架" --> C
    C -- "Props 约束组件输入<br/>保证调用方按同一契约接入" --> P
    C -- "提供组件实现与类型来源<br/>供统一出口再次导出" --> B
    C -- "挂载 textarea 时同步内部与外部 ref<br/>兼顾测量和业务聚焦" --> R
    R -- "内部 fieldRef 提供当前 DOM<br/>供选区和值更新检查" --> E
    E -- "合法聚焦事件进入 revealCaret<br/>避免滚动未聚焦输入框" --> S
    S -- "scrollersOf 检测两个候选容器<br/>按真实溢出筛选目标" --> V
    V -- "scrollTop 写回 textarea 或 viewport<br/>让当前光标进入可见区" --> C

    subgraph Legend["图例"]
        L["<b>阅读方式</b><br/>━━━<br/>• 矩形：模块或职责节点<br/>• subgraph：调用、出口、运行时与图例分组<br/>• 带文字箭头：数据、事件或职责传递语义"]
    end
```

知识留言和英语收集当前都直接引用 Composer 模块；`design/index.ts` 的新增导出则让其他调用方也能从设计组件统一出口获取 `Composer` 和 `ComposerProps`。英语收集的两类调用仅作关系说明：句译编辑使用 `footer={null}` 和自定义高度，正文/译文编辑使用 `readOnly`、`accent`、对象 ref、`onBlur` 与 `actions`。

## 四、公共契约与渲染规则

### 4.1 受控 `value` / `onChange`

`value` 是必传的字符串，textarea 没有内部草稿副本。用户输入时，Composer 将 `event.target.value` 和同一个 `event.target` 依次传给 `onChange`；调用方若接受新值，就更新自己的状态并把新 `value` 传回来。第二个 DOM 参数很重要：

- 知识留言用它继续调用既有 `scrollComposer(textarea)`，因此迁移不丢失原滚动链路。
- 需要清洗输入的调用方可读取当前选区并安排新的 caret 位置，而不必另查 DOM。
- `onChange` 本身可选，便于只展示或完全由外部控制的场景；但可编辑场景若不更新 `value`，受控输入不会保留用户的新文本。

Composer 不自动 `trim`、不提交、不清空，也不把 Enter 默认解释为发送。这样知识留言原有空白校验、发送中状态和请求时机均无需迁移。

### 4.2 双 ref 转发

- `fieldRef` 始终指向内部 textarea，供 `selectionchange` 监听和 `[value]` effect 获取当前 DOM。
- `passedRef` 在每次渲染时保存最新 `textareaRef`，避免回调闭包长期使用旧的外部 ref。
- ref 回调先把节点写入 `fieldRef`，再按“函数 ref / 对象 ref”两种形式同步给调用方。
- 知识留言仅在 `onCancel || focus` 时传入 `editInputRef`，与迁移前条件完全相同：回复和编辑会聚焦并把光标置于末尾，主留言输入框不自动聚焦。

### 4.3 `readOnly` 与 `accent`

`readOnly=true` 不是简单设置一个 HTML 属性，而是同时执行以下展示和交互约束：

- textarea 设置为只读，`tabIndex=-1`，不进入普通 Tab 顺序。
- 不显示 placeholder，避免把提示语误认为已有内容。
- 不绑定 `onChange`、`onKeyDown`、`onBlur`，防止共享组件向调用方发送编辑事件。
- 仍渲染受控 `value`、基础样式和滚动能力，因此长内容可以展示。

它不等同于 `disabled`：文本仍可用于展示和选择，程序化聚焦也没有被 HTML `disabled` 禁止。`accent` 默认是 `false`；开启后只把边框从 `border-theme/5` 换成 `border-teal-500/70`，用于标识已有内容的编辑状态，不改变值或事件。

### 4.4 `footer` / `leading` / `actions` 插槽

| 属性 | 未传时的行为 | 传入后的行为 | 关键边界 |
| --- | --- | --- | --- |
| `leading` | 有 `maxLength` 时显示 `当前长度/上限`，否则只显示当前长度 | 替换默认底栏左侧内容 | 只有 `undefined` 才走默认计数；传 `null` 可主动留空 |
| `actions` | 不渲染右侧操作容器 | 在默认底栏右侧渲染操作节点 | 只有真值才创建操作容器；自定义 `footer` 不会自动嵌入它 |
| `footer` | 渲染默认底栏，组合 `count` 与 `actions` | 用给定节点替换整条默认底栏 | `footer={null}` 表示完全不要底栏，其中的默认计数和 `actions` 都不会出现 |

字数使用 `value.length`，与 textarea 的 `maxLength` 一样按 JavaScript 字符串长度计数。`maxLength != null` 同时排除 `undefined` 和 `null`；没有上限时仍显示 `String(value.length)`。

### 4.5 自适应高度与 ScrollArea

基础类 `field-sizing-content` 让支持的浏览器按内容调整 textarea 高度，`min-h-9` 提供最小输入高度；ScrollArea 默认用 `max-h-35` 限制整块输入区的最大高度。`minHeightClassName` 通过 `cn` 合并到基础类之后，可覆盖最小高度；这里刻意使用 `min-h`，不能用固定 `h` 替代，否则长内容可能让外层滚动失效。`textClassName`、`className` 和 `maxHeightClassName` 分别调整文本框、外框和滚动区。

滚动容器来自项目封装的 Radix ScrollArea，其 viewport 带 `data-slot="scroll-area-viewport"`。Composer 不假设只有一层可滚动：`scrollersOf` 同时检查 textarea 与该 viewport，并只保留 `scrollHeight - clientHeight > 1` 的真实溢出元素。

## 五、改动点明细

### 5.1 新增 `src/components/design/Composer/index.tsx`

#### 改动原因

把输入框结构、底栏、计数、ref 转发和光标滚动从知识留言私有实现中抽出，形成可配置、无业务请求依赖的共享组件；同时用选区事件和受控值 effect 补足只在 `onChange` 中滚底覆盖不到的光标移动场景。

#### 改动前

**文件不存在。** 当前工作区中的 `src/components/design/Composer/` 是未跟踪的新目录，因此没有 `HEAD` 版本可展示，也不伪造空文件或占位实现。

#### 改动后

以下是新文件的**完整实现**。代码 token 与源码顺序保持原样，没有省略任何 import、类型、函数、条件或 JSX；新增中文注释仅用于逐行解释“做什么、为什么做”。

```tsx
// 从 React 导入 Composer 所需的类型和 Hook，集中管理事件签名、插槽节点、ref 与副作用。
import {
	// 引入键盘事件类型，让 onKeyDown 明确接收 textarea 的 React 键盘事件。
	type KeyboardEvent,
	// 引入 ReactNode 类型，使 leading、actions、footer 能接收任意合法 React 节点。
	type ReactNode,
	// 引入 Ref 联合类型，同时兼容对象 ref 和回调 ref 的外部转发契约。
	type Ref,
	// 引入 useEffect，在选区变化和受控值变化后执行 DOM 滚动副作用。
	useEffect,
	// 引入 useRef，保存内部 textarea 和最新外部 ref，避免把它们变成组件状态。
	useRef,
// 从 React 完成上述导入，保证运行时 Hook 与纯类型导入按源码约定统一声明。
} from 'react';
// 引入项目封装的 ScrollArea，复用 Radix viewport 结构和统一滚动条样式。
import { ScrollArea } from '@/components/ui/scroll-area';
// 引入 cn 合并类名，使调用方的高度和文本类能按项目工具的规则覆盖基础类。
import { cn } from '@/lib/utils';

// 提取所有 textarea 共用的基础样式，避免渲染分支重复书写同一长类名。
const FIELD =
	// 启用内容尺寸、自适应最小高度和透明无边框外观，同时隐藏 textarea 自身滚动条并统一文字与占位色。
	'field-sizing-content min-h-9 w-full resize-none border-none bg-transparent px-3 pt-2 text-sm text-textcolor shadow-none outline-none placeholder:text-textcolor/40 [-ms-overflow-style:none] scrollbar-none focus-visible:ring-transparent [&::-webkit-scrollbar]:hidden';

// 用 WeakMap 按 textarea 保存最新滚动票据，既能识别过期任务，又不会因映射表本身阻止 DOM 被回收。
const revealTicket = new WeakMap<HTMLTextAreaElement, number>();

// 收集当前 textarea 与最近的 ScrollArea viewport 中真正发生纵向溢出的元素，避免向不可滚动层写无效 scrollTop。
function scrollersOf(textarea: HTMLTextAreaElement) {
	// 从 textarea 向上查找项目约定的 viewport 标记，并保留不存在 viewport 时的 null 结果。
	const viewport = textarea.closest(
		// 使用稳定的 data-slot 选择器对接 ScrollArea 实现，而不是依赖易变化的类名或父级层数。
		'[data-slot="scroll-area-viewport"]',
	// 将查找结果收窄为 HTMLElement，后续才能读取 clientHeight 并写入 scrollTop。
	) as HTMLElement | null;
	// 返回 textarea 和 viewport 的可滚动子集，让后续同一套算法处理内外两层滚动。
	return [textarea, viewport].filter(
		// 用类型谓词排除 null，并以大于 1 像素的溢出量过滤不可滚动元素，避免亚像素误差触发滚动。
		(el): el is HTMLElement => !!el && el.scrollHeight - el.clientHeight > 1,
	// 结束候选元素过滤，得到 placeCaret 可以安全遍历的 HTMLElement 数组。
	);
}

/** 光标在内容坐标系里的那一行。末尾换行要补一个字符，否则这一行不会占高。 */
function caretLine(textarea: HTMLTextAreaElement, pos: number) {
	// 读取 textarea 的计算样式，让离屏探针继承真实字体、行高、间距和内边距，减少测量偏差。
	const style = getComputedStyle(textarea);
	// 创建离屏 div 作为文本测量容器，不在可见布局中插入额外界面。
	const probe = document.createElement('div');
	// 创建零宽字符 span 作为光标行标记，通过其 offsetTop 得到 caret 所在行的纵向位置。
	const mark = document.createElement('span');
	// 给标记放入零宽空格，使标记具备可测量布局高度而不引入可见字符。
	mark.textContent = '\u200b';
	// 截取光标之前的受控文本，测量范围不包含光标之后的内容，从而定位当前 caret 行。
	let text = textarea.value.slice(0, pos);
	// 当文本恰好以换行结束时补零宽字符，让最后一个逻辑行实际占据高度，否则 mark 会落在上一行测量结果中。
	if (text.endsWith('\n')) text += '\u200b';
	// 按“文本节点在前、光标标记在后”的顺序填充探针，以标记位置代表 caret 行位置。
	probe.append(document.createTextNode(text), mark);
	// 一次性设置探针布局样式，确保离屏测量复刻 textarea 的换行和宽度条件。
	probe.style.cssText = [
		// 使用 fixed 定位让探针脱离文档流，避免测量节点推动页面其他内容。
		'position:fixed',
		// 把探针移到视口左侧远处，防止测量过程出现视觉闪烁或影响横向滚动。
		'left:-9999px',
		// 固定探针顶边基准，使标记 offsetTop 能稳定表达内容内部纵坐标。
		'top:0',
		// 隐藏探针但保留布局计算，visibility 不会像 display:none 那样让尺寸测量失效。
		'visibility:hidden',
		// 保留换行并允许空白换行，使探针的文本折行行为接近 textarea。
		'white-space:pre-wrap',
		// 允许长单词断行，减少连续英文或长字符串造成的测量宽度差异。
		'overflow-wrap:break-word',
		// 使用 textarea 当前内容宽度限制探针，确保自动换行发生在相同横向位置。
		`width:${textarea.clientWidth}px`,
		// 复制完整字体简写，避免字体族、字号或字重不同导致行宽和行高不一致。
		`font:${style.font}`,
		// 复制行高，后续既用于探针布局，也用于计算 caret 行底边。
		`line-height:${style.lineHeight}`,
		// 复制字距，避免自定义字距改变每行可容纳的字符数。
		`letter-spacing:${style.letterSpacing}`,
		// 复制内边距，使 caret 的纵向测量包含与 textarea 一致的内容偏移。
		`padding:${style.padding}`,
		// 复制盒模型规则，让宽度和内边距的组合方式与真实输入框一致。
		`box-sizing:${style.boxSizing}`,
	// 用分号连接所有声明，形成可直接赋给 cssText 的完整样式字符串。
	].join(';');
	// 把探针挂到 body 后浏览器才会生成布局，随后才能读取 mark 的准确位置。
	document.body.append(probe);
	// 优先解析计算行高；若为 normal 等不可解析值则回退到标记高度，再兜底 20 像素，保证 bottom 始终可用。
	const line = parseFloat(style.lineHeight) || mark.offsetHeight || 20;
	// 读取光标标记相对探针内容的顶部坐标，作为 caret 行顶边。
	const top = mark.offsetTop;
	// 测量结束后立即移除探针，避免离屏 DOM 随输入不断累积。
	probe.remove();
	// 返回 caret 行的上下边界，供 placeCaret 判断该行是否位于可见区间。
	return { top, bottom: top + line };
}

// 根据 caret 所在逻辑行调整所有真实滚动层，让最后一行直接滚到底，中间行按可见区间做最小滚动。
function placeCaret(textarea: HTMLTextAreaElement) {
	// 先取得 textarea 和 viewport 中的溢出层，后续只操作这些实际可滚动目标。
	const targets = scrollersOf(textarea);
	// 没有任何溢出层时无需测量或滚动，直接返回可减少短文本输入的布局开销。
	if (!targets.length) return;
	// 使用 selectionEnd 表示折叠光标或选区结束位置；异常空值回退到文本起点，保证算法有确定输入。
	const pos = textarea.selectionEnd ?? 0;
	// 光标在最后一行就钉死底部。按行高估算会少一截，换行后滚动条停在上一行。
	if (!textarea.value.slice(pos).includes('\n')) {
		// 光标之后没有换行说明位于最后逻辑行，直接给所有滚动层写 scrollHeight，由浏览器自动夹到最大 scrollTop。
		for (const el of targets) el.scrollTop = el.scrollHeight;
		// 最后一行已经完成底部对齐，不再运行探针测量，避免不精确行高把位置拉回去。
		return;
	}
	// 对中间逻辑行创建离屏探针，取得 caret 行在 textarea 内容坐标系中的上下边界。
	const box = caretLine(textarea, pos);
	// 逐层计算同一个 caret 行相对各滚动内容的坐标，因为 textarea 与 viewport 的坐标原点不同。
	for (const el of targets) {
		// 计算 caret 测量坐标转换到当前滚动层内容坐标系所需的原点偏移。
		const origin =
			// 判断当前目标是不是 textarea 自身，以决定是否需要进行跨元素坐标换算。
			el === textarea
				// textarea 的探针坐标已经以其内容为基准，因此内部滚动不需要额外偏移。
				? 0
				// viewport 场景先用两个元素的视口顶边差得到 textarea 相对 viewport 的显示位置。
				: textarea.getBoundingClientRect().top -
					// 再减去 viewport 的视口顶边，完成两个元素的显示位置差值计算，并准备加回滚动量。
					el.getBoundingClientRect().top +
					// 将滚动量纳入原点，确保已经滚动后计算出的 caret 位置仍指向同一内容行。
					el.scrollTop;
		// 把探针的行顶边平移到当前滚动层坐标系，得到该层的 caret 可见性判断上界。
		const top = origin + box.top;
		// 把探针的行底边平移到当前滚动层坐标系，得到该层的 caret 可见性判断下界。
		const bottom = origin + box.bottom;
		// 若 caret 行底边低于当前可见区底边，则只向下滚动到刚好显示整行的位置。
		if (bottom > el.scrollTop + el.clientHeight) {
			// 用行底边减去可视高度得到最小向下滚动量，避免无意义地把 caret 行跳到顶部。
			el.scrollTop = bottom - el.clientHeight;
		// 若底边未越界但行顶边高于可见区顶边，则向上滚动到刚好显示该行顶部。
		} else if (top < el.scrollTop) {
			// 直接把行顶边设为 scrollTop，使用户向上移动光标时能看到完整目标行。
			el.scrollTop = top;
		}
	}
}

// 为一次光标揭示请求分配最新票据，并通过立即执行和后续两帧重试兼容内容高度的延迟更新。
function revealCaret(textarea: HTMLTextAreaElement) {
	// 在旧票据基础上递增得到本次任务编号，使同一 textarea 的旧回调可以被识别为过期任务。
	const ticket = (revealTicket.get(textarea) ?? 0) + 1;
	// 把最新票据写回 WeakMap，后续所有 run 都以它判断是否仍有权滚动。
	revealTicket.set(textarea, ticket);
	// 封装一次可重复执行的滚动任务，把票据校验和 placeCaret 固定在同一个闭包中。
	const run = () => {
		// 执行前核对最新票据；若期间又发生输入或选区变化，旧任务直接退出，避免旧位置覆盖新滚动。
		if (revealTicket.get(textarea) !== ticket) return;
		// 票据仍有效时才测量并调整滚动层，保证本次任务对应最近一次光标揭示需求。
		placeCaret(textarea);
	// 结束本次 run 闭包，后续立即调用与两个动画帧都复用同一份票据检查。
	};
	// 先滚一次。换行后高度要等一帧才撑开，当时滚会被旧高度夹住，所以再补两帧。
	run();
	// 请求下一动画帧再执行一次，等待浏览器完成受控值提交和第一轮内容高度更新。
	requestAnimationFrame(() => {
		// 第一帧重试会再次核对票据，避免处理已经被后续事件取代的旧选区。
		run();
		// 第一帧内再注册第二帧，覆盖换行后 viewport 高度更晚稳定的情况。
		requestAnimationFrame(run);
	// 结束第一帧回调，第二帧已登记并会继续执行同一个受票据保护的 run。
	});
}

// 定义 Composer 的公共 Props，统一受控数据、外观配置、事件透传、ref 和底栏插槽的复用契约。
export type ComposerProps = {
	// 受控文本值由调用方提供，Composer 不另存草稿，确保 UI 与业务状态只有一个数据源。
	value: string;
	// 输入变化时同时回传新文本和 textarea DOM，便于调用方更新状态并继续处理选区或滚动。
	onChange?: (value: string, textarea: HTMLTextAreaElement) => void;
	// 占位提示只在非只读状态展示，由调用方提供符合业务语境的文案。
	placeholder?: string;
	// 最大长度同时交给原生 textarea 和默认字数统计，保持输入限制与计数展示一致。
	maxLength?: number;
	// 只读开关用于已有内容展示，开启后还会移除编辑事件并调整 Tab 顺序和占位提示。
	readOnly?: boolean;
	/** 改已有内容时用强调边，默认淡边 */
	accent?: boolean;
	// 外部 textarea ref 允许调用方聚焦或读取 DOM，同时不妨碍 Composer 内部测量和滚动。
	textareaRef?: Ref<HTMLTextAreaElement>;
	// 文本类名用于覆盖字体、行高、最小高度等输入区细节，而不改变组件结构。
	textClassName?: string;
	// 外框类名提供布局与样式扩展点，调用方无需包裹额外容器来调整 Composer。
	className?: string;
	/** 文本区最高高度，默认 max-h-35 */
	maxHeightClassName?: string;
	/** 文本区最低高度，用 min-h，不要写成固定 h，否则长内容滚不动外层滚动条 */
	minHeightClassName?: string;
	// 键盘事件原样交给调用方，使 Enter、Escape、IME 等业务策略留在业务层。
	onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
	// 失焦回调供需要保存预览或结束编辑的调用方使用，Composer 不自行决定失焦业务。
	onBlur?: () => void;
	/** 底栏左侧。不传则显示当前字数，有上限时带上上限 */
	leading?: ReactNode;
	/** 底栏右侧操作 */
	actions?: ReactNode;
	/** 替换整条底栏。null 表示不要底栏 */
	footer?: ReactNode | null;
// 结束 Props 类型声明，明确调用方只能使用上述受控与展示扩展点。
};

// 导出共享输入组件，并从 Props 解构所有配置；组件只组合通用 UI，不创建业务草稿状态。
export function Composer({
	// 接收调用方最新受控值，确保每次渲染展示业务状态中的文本。
	value,
	// 接收文本变化回调，把输入事件转成调用方的新状态更新。
	onChange,
	// 接收占位文案，并在只读模式下由渲染逻辑主动忽略。
	placeholder,
	// 接收长度上限，用于原生限制和默认计数展示。
	maxLength,
	// 默认允许编辑，只有显式传入 true 才启用只读展示行为。
	readOnly = false,
	// 默认使用普通淡边框，只有已有内容编辑等场景才开启强调边。
	accent = false,
	// 接收外部 ref，并在内部 ref 同步后向调用方转发同一个 textarea 节点。
	textareaRef,
	// 接收输入文本扩展类，支持不同业务设置行高、字号和占位样式。
	textClassName,
	// 接收外框扩展类，支持调用方控制布局而不覆盖组件内部滚动算法。
	className,
	// 默认限制滚动区最高为 max-h-35，调用方可用其他 max-h 类覆盖。
	maxHeightClassName = 'max-h-35',
	// 接收可选最小高度类，并与 FIELD 中的默认 min-h-9 合并。
	minHeightClassName,
	// 接收业务键盘处理器，Composer 不预定义发送或换行语义。
	onKeyDown,
	// 接收业务失焦处理器，只读模式会按契约取消绑定。
	onBlur,
	// 接收底栏左侧自定义节点，并通过 undefined 判断决定是否替代默认计数。
	leading,
	// 接收底栏右侧操作节点，让按钮和发送状态继续由调用方掌握。
	actions,
	// 接收整条底栏替换节点或 null，以支持无底栏和完全自定义底栏。
	footer,
// 标注整个解构参数的 Props 类型并开始组件函数体，保证每个扩展点都有静态约束。
}: ComposerProps) {
	// 创建内部 textarea ref，为选区监听、受控值 effect 和滚动算法提供稳定 DOM 入口。
	const fieldRef = useRef<HTMLTextAreaElement>(null);
	// 创建外部 ref 的保存容器，让 ref 回调始终读取最近一次渲染传入的 textareaRef。
	const passedRef = useRef(textareaRef);
	// 每次渲染更新外部 ref 容器，避免后续回调继续向已经替换的旧 ref 写节点。
	passedRef.current = textareaRef;
	// 注册一次文档级选区监听，覆盖方向键、鼠标点选等不一定触发 onChange 的光标变化。
	useEffect(() => {
		// 定义选区变化处理器，把浏览器全局事件收窄到当前组件正在聚焦的 textarea。
		const onSelection = () => {
			// 读取内部当前 DOM，避免监听闭包捕获挂载初期的节点而忽略后续 ref 更新。
			const el = fieldRef.current;
			// 节点不存在或未聚焦时不滚动，防止多个 Composer 实例互相干扰页面滚动位置。
			if (!el || document.activeElement !== el) return;
			// 当前 textarea 的选区确实变化时进入统一揭示流程，复用票据和多帧补偿。
			revealCaret(el);
		// 结束选区处理器，后续注册和卸载清理都引用这个同一个 onSelection 函数。
		};
		// 把处理器挂到 document，因为 selectionchange 需要在选区移动时统一捕获，而不是只依赖输入事件。
		document.addEventListener('selectionchange', onSelection);
		// 卸载时移除同一个处理器，避免已卸载组件继续接收全局事件或形成监听器泄漏。
		return () => document.removeEventListener('selectionchange', onSelection);
	// 空依赖保证监听器只在挂载和卸载时注册清理，处理器通过 ref 获取最新 DOM。
	}, []);
	// 监听受控 value 更新，覆盖父组件清洗文本、程序插入换行等非普通选区事件路径。
	useEffect(() => {
		// 读取当前内部 textarea，确保只操作本次渲染对应的真实节点。
		const el = fieldRef.current;
		// 未挂载或当前未聚焦时不揭示 caret，避免后台值更新抢走可见滚动位置。
		if (!el || document.activeElement !== el) return;
		// 值变化且输入框聚焦时重新计算光标位置，并通过最新票据淘汰之前的待执行帧。
		revealCaret(el);
	// 仅在受控值变化时运行该 effect，避免无关样式或插槽渲染重复触发布局测量。
	}, [value]);
	// 计算默认底栏左侧内容，同时给 leading 插槽保留显式 null 等自定义结果。
	const count =
		// 只有 leading 真正未提供时才使用默认计数，传入 null 也应被视为调用方主动留空。
		leading !== undefined
			// 已提供 leading 时直接采用该节点，不再拼接 value.length 或 maxLength。
			? leading
			// 未提供 leading 时检查 maxLength 是否存在，以决定显示带上限还是纯长度计数。
			: maxLength != null
				// 有上限时生成“当前长度/上限”，保持知识留言原有 1000 字计数形式。
				? `${value.length}/${maxLength}`
				// 无上限时只把当前长度转成字符串，避免出现 undefined 上限文案。
				: String(value.length);
	// 计算整条底栏，区分“明确不要底栏”“自定义底栏”和“默认底栏”三种模式。
	const bar =
		// 用严格 null 判断识别无底栏场景，其他合法 ReactNode 不会被误判为隐藏请求。
		footer === null
			// footer 明确为 null 时让整条底栏消失，包括默认计数和默认 actions 容器。
			? null
			// 非 null 时优先使用自定义 footer；只有 undefined 等空值才回落到默认底栏结构。
			: (footer ?? (
					// 默认底栏使用紧凑的左右分布布局，为计数和业务操作提供统一容器。
					<div className="mb-2 mt-2 flex h-5 items-center justify-between gap-2 px-2.5">
						{/* 默认左侧文本使用弱化小字显示 count，让长度信息可见但不抢占输入注意力。 */}
						<span className="text-xs text-textcolor/50">{count}</span>
						{/* 只有 actions 为真值时才创建右侧容器，避免无操作场景留下多余布局节点。 */}
						{actions ? (
							// 将调用方操作节点放入横向间距容器，保持多个按钮之间的统一间距。
							<div className="flex items-center gap-2">{actions}</div>
						// 没有 actions 时返回 null，保持底栏只显示左侧计数或自定义 leading。
						) : null}
					{/* 结束默认底栏容器，完整底栏仍由 bar 统一决定是否插入外框。 */}
					</div>
				// 结束 footer 的空值合并表达式，得到最终可渲染的底栏节点。
				));

	// 返回 Composer 的完整输入区结构，把外框、滚动文本区和可选底栏组合成一个整体。
	return (
		// 外框负责圆角、背景、边框和纵向布局，并裁剪内部滚动区以保持统一视觉边界。
		<div
			// 合并基础外框、普通或强调边框以及调用方类名，保证 accent 只改变边框语义。
			className={cn(
				// 设置外框的相对定位、全宽纵向 flex、溢出裁剪、圆角、边框和弱背景。
				'relative flex w-full flex-col overflow-hidden rounded-md border bg-theme/5',
				// 根据 accent 选择高亮或普通边框，使编辑状态与默认输入状态有明确视觉差异。
				accent ? 'border-teal-500/70' : 'border-theme/5',
				// 最后合并调用方外框类，让布局扩展能参与 cn 的类名冲突处理。
				className,
			// 结束外框类名合并，生成最终 className 字符串。
			)}
		// 结束外框开始标签，内部依次放置 ScrollArea 和计算后的底栏。
		>
			{/* ScrollArea 提供统一 viewport 和滚动条，把文本输入区的高度限制与外层布局解耦。 */}
			<ScrollArea
				// 合并滚动区基础布局类和最大高度类，允许调用方覆盖默认 max-h-35。
				className={cn(
					// 设置滚动区全宽纵向 flex、纵向滚动和无额外边框，保持与旧知识留言输入结构兼容。
					'flex w-full flex-col overflow-y-auto border-0',
					// 应用可配置最大高度，内容超过限制后由 viewport 承接滚动。
					maxHeightClassName,
				// 结束滚动区类名合并，避免自定义高度与基础类分散书写。
				)}
			// 结束 ScrollArea 开始标签，textarea 作为其实际滚动内容挂载。
			>
				{/* 原生 textarea 承载受控文本，所有通用属性、业务事件和双 ref 都在此连接。 */}
				<textarea
					// 使用 ref 回调同时维护内部测量引用和外部调用方引用，避免二者互相覆盖。
					ref={(node) => {
						// 无论节点挂载还是卸载都先更新内部 ref，使 effect 能读取当前真实状态。
						fieldRef.current = node;
						// 每次回调执行时读取最新外部 ref，避免向旧对象或旧回调转发节点。
						const passed = passedRef.current;
						// 函数 ref 直接以 node 调用，兼容知识留言的聚焦与末尾选区回调。
						if (typeof passed === 'function') passed(node);
						// 对象 ref 则写入 current，兼容英语收集等需要主动读取 DOM 的调用方。
						else if (passed) passed.current = node;
					// 结束双 ref 回调，内部与外部拿到的是同一个 textarea 或卸载时的 null。
					}}
					// 将只读状态传给原生 textarea，从 HTML 行为层阻止直接编辑已有内容。
					readOnly={readOnly}
					// 只读内容退出普通 Tab 顺序，可编辑内容保持 tabIndex 为 0，避免无意义键盘停留。
					tabIndex={readOnly ? -1 : 0}
					// 绑定受控 value，让 textarea 始终反映调用方状态而不是独立保存内部文本。
					value={value}
					// 只读时不展示占位提示，可编辑时显示调用方文案，避免把提示误认为内容。
					placeholder={readOnly ? undefined : placeholder}
					// 把长度上限交给原生输入约束，同时供前面的默认计数显示使用。
					maxLength={maxLength}
					// 关闭浏览器拼写检查，避免代码、英文收集和留言输入出现非业务红色提示。
					spellCheck={false}
					// 根据只读状态决定是否绑定输入回调，确保只读展示不会发出编辑事件。
					onChange={
						// 只读时不提供处理器，可编辑时才创建事件适配函数。
						readOnly
							// undefined 让 React 不注册 onChange，配合 readOnly 明确关闭输入更新链路。
							? undefined
							// 可编辑时提取最新文本与源 textarea 并回传，第二个参数保留调用方选区和滚动处理入口。
							: (event) => onChange?.(event.target.value, event.target)
					// 结束条件式 onChange 属性，保持受控输入契约与只读契约一致。
					}
					// 只在可编辑状态透传键盘处理器，保证知识留言 Enter 和 Escape 策略仍由原函数决定。
					onKeyDown={readOnly ? undefined : onKeyDown}
					// 只在可编辑状态透传失焦处理器，防止只读展示触发调用方编辑副作用。
					onBlur={readOnly ? undefined : onBlur}
					// 依次合并基础文本类、可覆盖最小高度和调用方文本类，统一自适应输入框外观。
					className={cn(FIELD, minHeightClassName, textClassName)}
				// 自闭合 textarea，所有文本仅通过受控 value 提供，不使用 children 形成第二数据源。
				/>
			{/* 结束 ScrollArea，确保底栏位于最大高度滚动区之外而不会随文本滚走。 */}
			</ScrollArea>
			{/* 插入预先计算的底栏节点；footer 为 null 时这里不会产生任何底栏 DOM。 */}
			{bar}
		{/* 结束 Composer 外框，完成输入区和底栏的整体渲染。 */}
		</div>
	// 结束组件返回的 JSX 表达式，不额外包裹业务状态或请求逻辑。
	);
}
```

#### 改动说明

1. **从私有结构变为公共契约**：知识留言原来的 `value`、1000 字上限、placeholder、键盘事件和按钮都有对应 Props，但 Composer 不感知留言类型。
2. **从单 ref 变为双 ref**：原私有 textarea 只接收条件式 `editInputRef`；新组件内部也必须访问 DOM，所以新增 `fieldRef`，再把同一节点转发给 `textareaRef`。
3. **从单一强制滚底变为通用 caret 揭示**：共享组件按选区和受控值触发 `revealCaret`，知识留言自己的 `scrollComposer` 仍保留，两套链路职责不同。
4. **从固定底栏变为三种底栏模式**：默认计数与操作、部分插槽替换、整条底栏替换或隐藏，支撑知识留言和英语收集的不同展示。
5. **从固定可编辑变为可只读、可强调**：只读模式同时处理属性、Tab 顺序和事件解绑；强调模式只改变边框，不侵入值和提交逻辑。

### 5.2 修改 `src/components/design/index.ts`

#### 改动原因

新增组件后，需要在设计组件统一出口同时导出运行时的 `Composer` 和类型层面的 `ComposerProps`，让复用方既能渲染组件，也能为包装组件或参数声明引用同一契约。

#### 改动前

以下来自 `git show HEAD:src/components/design/index.ts` 的差异相关连续前缀；旧文件直接从其他设计组件导出开始，没有 Composer：

```ts
export { default as DragDropFileUpload } from './DragDropFileUpload';
export * from './Loading';
export type { HostDownloadBlob, NotePreviewProps } from './NotePreview';
```

#### 改动后

```ts
// 单独导出 ComposerProps 类型，让复用方声明包装参数时无须引入运行时实现。
export type { ComposerProps } from './Composer';
// 命名导出 Composer 组件，使设计组件统一出口与直接模块导入提供同一个实现。
export { Composer } from './Composer';
// 保留原有拖拽上传导出，新增 Composer 不改变已有设计组件的导入路径。
export { default as DragDropFileUpload } from './DragDropFileUpload';
// 保留 Loading 的全部导出，说明本次只在文件头部追加入口而未重排既有公共 API。
export * from './Loading';
// 保留 NotePreview 的宿主下载与 Props 类型导出，避免共享出口改动波及其他组件类型。
export type { HostDownloadBlob, NotePreviewProps } from './NotePreview';
```

#### 改动说明

只新增两行，既有导出没有删除或改写。`export type` 明确是类型再导出，避免把 Props 当成运行时值；`Composer` 则使用普通命名导出，保持实际组件可用。

### 5.3 修改知识留言的 Composer 导入

文件：`src/views/knowledge-comments/index.tsx`

#### 改动原因

`composerBox` 不再直接创建共享输入框结构，因此页面需要先引入 Composer；列表区域仍使用 `@ui/index` 中的 `ScrollArea`，所以原 ScrollArea 导入必须保留，不能误删。

#### 改动前

```tsx
import Confirm from '@design/Confirm';
```

#### 改动后

```tsx
// 引入共享 Composer，替换本文件 composerBox 中重复维护的输入框、底栏和计数结构。
import { Composer } from '@design/Composer';
// 保留 Confirm 导入，删除留言确认等既有业务不受输入组件迁移影响。
import Confirm from '@design/Confirm';
```

#### 改动说明

新导入放在原 `Confirm` 之前，其余导入不变。知识留言没有改为从统一 barrel 引入，而是直接使用 `@design/Composer`，与当前真实源码一致。

### 5.4 将知识留言私有 `composerBox` 迁移到 Composer

文件：`src/views/knowledge-comments/index.tsx`

#### 改动原因

原函数每次渲染都重复描述外框、ScrollArea、textarea 和计数底栏。迁移后，该函数只负责把留言页参数映射成 Composer Props，并继续提供取消、发送按钮和原有事件适配。

#### 改动前

以下来自 `git show HEAD:src/views/knowledge-comments/index.tsx`，是旧 `composerBox` 的完整函数，而非根据新代码反推的伪片段：

```tsx
const composerBox = (
	value: string,
	placeholder: string,
	label: string,
	onChange: (value: string) => void,
	onSubmit: () => void,
	onCancel?: () => void,
	focus?: boolean,
) => (
	<div className="relative flex w-full flex-col overflow-hidden rounded-md border border-theme/5 bg-theme/5">
		<ScrollArea className="flex max-h-35 w-full flex-col overflow-y-auto border-0">
			<textarea
				ref={onCancel || focus ? editInputRef : undefined}
				value={value}
				maxLength={1000}
				placeholder={placeholder}
				spellCheck={false}
				onChange={(e) => {
					onChange(e.target.value);
					scrollComposer(e.target);
				}}
				onKeyDown={(e) => onEnter(e, value, onChange, onSubmit, onCancel)}
				className="field-sizing-content min-h-9 w-full resize-none border-none bg-transparent px-3 py-2 text-sm text-textcolor shadow-none outline-none [-ms-overflow-style:none] scrollbar-none focus-visible:ring-transparent [&::-webkit-scrollbar]:hidden"
			/>
		</ScrollArea>
		<div className="mb-1 mt-2.5 flex h-10 items-center justify-between gap-2 p-2.5">
			<span className="text-xs text-textcolor/50">{value.length}/1000</span>
			<div className="flex items-center gap-2">
				{onCancel ? (
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={onCancel}
					>
						{t('common.cancel')}
					</Button>
				) : null}
				<Button size="sm" disabled={sending} onClick={onSubmit}>
					{label}
				</Button>
			</div>
		</div>
	</div>
);
```

#### 改动后

以下同样是当前工作区中 `composerBox` 的完整函数；业务函数签名保持不变，只替换返回结构。

```tsx
// 保留知识留言原有 composerBox 工厂签名，让主留言、回复和编辑三类调用点无需改变传参方式。
const composerBox = (
	// 接收当前场景草稿字符串，并继续作为受控值和键盘处理时的快照。
	value: string,
	// 接收当前场景占位文案，主留言与带用户名的回复提示仍由调用点翻译。
	placeholder: string,
	// 接收主操作按钮文案，发送、回复和确认编辑继续复用同一工厂。
	label: string,
	// 接收单参数业务状态更新函数，Composer 的双参数 onChange 会在下方适配到它。
	onChange: (value: string) => void,
	// 接收提交回调，键盘 Enter 和按钮点击仍共享同一业务提交入口。
	onSubmit: () => void,
	// 接收可选取消回调，同时决定取消按钮和编辑聚焦 ref 是否启用。
	onCancel?: () => void,
	// 接收额外聚焦标记，使回复场景即使语义不同也能沿用旧 editInputRef 行为。
	focus?: boolean,
// 结束参数列表并直接返回 JSX，保持旧工厂无本地状态、无副作用的结构。
) => (
	// 用共享 Composer 承担输入框和底栏结构，本函数只传入知识留言所需配置。
	<Composer
		// 只有存在取消能力或要求聚焦时转发 editInputRef，维持回复/编辑聚焦而主输入不聚焦的旧规则。
		textareaRef={onCancel || focus ? editInputRef : undefined}
		// 把当前场景草稿作为受控值传入，确保发送、取消或编辑结束后由业务状态清空界面。
		value={value}
		// 保留原生 1000 字上限，并让 Composer 默认计数继续显示“当前长度/1000”。
		maxLength={1000}
		// 透传业务占位文案，避免共享组件反向依赖知识留言翻译键。
		placeholder={placeholder}
		// 适配 Composer 的双参数回调，把新文本和源 textarea 分别交给业务更新与旧滚动函数。
		onChange={(next, textarea) => {
			// 先用最新文本更新对应草稿，维持迁移前 onChange(e.target.value) 的状态更新顺序。
			onChange(next);
			// 再对同一个 textarea 调用原 scrollComposer，保留知识留言输入后双帧强制滚底的行为。
			scrollComposer(textarea);
		// 结束输入变化适配器，业务状态更新和原滚动链路均未下沉到共享组件。
		}}
		// 将 Composer 的 textarea 键盘事件转交原 onEnter，并携带同一份值、更新、提交和取消参数。
		onKeyDown={(event) =>
			// 原函数继续决定 IME 过滤、Escape 取消、组合键换行和普通 Enter 提交，本迁移不复制或改写这些规则。
			onEnter(event, value, onChange, onSubmit, onCancel)
		// 结束键盘事件属性，确保事件签名变化只停留在这一层适配。
		}
		// 通过 actions 插槽提供知识留言按钮，Composer 只负责默认右侧布局而不掌握按钮业务。
		actions={
			// 使用 Fragment 组合取消和主操作按钮，避免为共享底栏增加业务专用包裹样式。
			<>
				{/* 保留原条件渲染，仅在回复或编辑提供 onCancel 时显示取消按钮。 */}
				{onCancel ? (
					// 取消按钮继续使用旧有类型、描边样式和小尺寸，保持视觉及表单行为不变。
					<Button
						// 明确按钮类型为 button，防止位于表单上下文时意外触发表单提交。
						type="button"
						// 使用 outline 变体区分次要取消操作与主要发送操作。
						variant="outline"
						// 保持小尺寸按钮，与迁移前操作区规格一致。
						size="sm"
						// 直接绑定原 onCancel，让 stopReply 或 stopEdit 继续清理对应业务状态。
						onClick={onCancel}
					// 结束取消按钮属性区，按钮文案仍由知识留言翻译函数提供。
					>
						{/* 保留 common.cancel 翻译键，迁移共享组件不改变取消文案来源。 */}
						{t('common.cancel')}
					{/* 结束取消按钮，条件分支下方仍以 null 处理无取消能力的场景。 */}
					</Button>
				// 没有 onCancel 时返回 null，因此主留言输入框不会出现取消按钮。
				) : null}
				{/* 主操作按钮保留旧有小尺寸、发送中禁用和点击提交行为。 */}
				<Button size="sm" disabled={sending} onClick={onSubmit}>
					{/* 使用调用点传入的 label，继续区分发送、回复和确认编辑文案。 */}
					{label}
				{/* 结束主操作按钮，sending 状态和 onSubmit 均仍由知识留言页面掌握。 */}
				</Button>
			{/* 结束操作 Fragment，把两个按钮作为同一 actions 节点交给 Composer 排列。 */}
			</>
		// 结束 actions 属性，默认底栏左侧继续由 Composer 根据 maxLength 渲染计数。
		}
	// 自闭合 Composer，迁移后本工厂不再直接渲染 ScrollArea、textarea 或计数容器。
	/>
// 结束 composerBox 的 JSX 返回，主留言、回复和编辑调用点可继续按原方式使用工厂。
);
```

#### 改动说明

| 原私有实现职责 | 迁移后的承接位置 | 行为结论 |
| --- | --- | --- |
| 外框、`max-h-35`、ScrollArea、textarea | Composer 默认结构和 `FIELD` | 不再由留言页重复维护；默认边框仍是 `border-theme/5` |
| `value` 与 `maxLength={1000}` | Composer 同名 Props | 仍是受控输入，原生上限不变 |
| `{value.length}/1000` | Composer 默认 `count` | `leading` 未传且 `maxLength=1000`，文案形式不变 |
| 条件式 `editInputRef` | `textareaRef={onCancel || focus ? editInputRef : undefined}` | 主输入不自动聚焦，回复/编辑继续聚焦并定位末尾 |
| `onChange(e.target.value)` 后 `scrollComposer(e.target)` | `onChange(next, textarea)` 中依次调用 | 更新顺序和旧强制滚底链路不变 |
| `onKeyDown` 调用原 `onEnter` | Composer 同名事件适配 | Enter、Escape、IME 和组合键逻辑没有重写 |
| 取消按钮和发送按钮 | `actions` 插槽 | 条件、文案、禁用状态、点击回调不变 |

默认底栏的视觉类从旧私有实现的 `mb-1 mt-2.5 h-10 p-2.5` 调整为共享实现的 `mb-2 mt-2 h-5 px-2.5`，textarea 基础内边距也由 `py-2` 调整为 `pt-2` 并补充占位色；这些是共享组件的结构与视觉归一化，不改变以下所验证的事件和状态语义。

## 六、完整滚动算法

### 6.1 两条触发链路

1. **`selectionchange`**：组件挂载时在 `document` 注册一次监听。每次事件先取 `fieldRef.current`，只有节点存在且 `document.activeElement === el` 才执行 `revealCaret(el)`。因此方向键、鼠标点选和 `setSelectionRange` 引起的选区变化可以进入滚动流程，而未聚焦的其他 Composer 不会响应。
2. **`[value]` effect**：受控值变化后执行相同的聚焦检查，再调用 `revealCaret(el)`。它覆盖父组件更新文本、输入法提交、受控清洗和组合键程序插入换行等路径，不依赖调用方是否额外调用滚动函数。
3. **清理与依赖**：选区监听使用空依赖，卸载时移除处理器；值 effect 只依赖 `value`，避免底栏、边框等无关渲染反复测量布局。

### 6.2 WeakMap ticket 如何防止过期任务

`revealTicket` 的 key 是 textarea，value 是递增数字。每次 `revealCaret` 都生成 `旧值 + 1` 并立即写回，`run` 闭包捕获本次 ticket。真正执行 `placeCaret` 前再读 WeakMap：

- 若读取值不等于闭包 ticket，说明同一 textarea 已有更新的输入或选区请求，本次旧任务直接返回。
- 若相等，才允许读取当前 caret 并写滚动位置。
- WeakMap 不主动强引用 key，避免长期映射表本身阻止 textarea 回收；但已注册的 rAF 回调仍会按浏览器调度执行，只是可能因新 ticket 而失效。

该机制解决的是“旧异步任务覆盖新位置”，不是取消所有 rAF。立即一次加后续两帧最多产生三次检查，后续快速事件会递增 ticket，让尚未执行的旧帧变成无操作。

### 6.3 为什么需要立即执行与双 `requestAnimationFrame`

普通输入时立即 `run()` 可以尽快纠正滚动；换行后，textarea 的 `field-sizing-content` 高度和 ScrollArea viewport 的可滚动高度可能尚未稳定。如果只在旧高度下写 `scrollTop = scrollHeight`，浏览器会按当时的最大滚动量夹住，等新高度出现后仍可能停在上一行。

因此当前实现依次安排：

1. 当前调用栈立即执行一次。
2. 第一帧执行 `run()`，等待第一轮 DOM 和高度更新。
3. 第一帧内再嵌套一个 rAF，在第二帧执行第三次 `run()`。

每次都会重新调用 `scrollersOf` 和 `placeCaret`，并重新核对 ticket；不是拿第一次测量的旧坐标重复使用。

### 6.4 `caretLine`：用离屏探针测量 caret 行

当中间逻辑行需要精确定位时，`caretLine` 执行以下步骤：

1. 获取 textarea 计算样式，创建 `div` 探针和带零宽空格的 `span` 标记。
2. 取 `textarea.value.slice(0, pos)`，只测量 caret 之前的文本。
3. 若前缀以 `\n` 结束，额外补 `\u200b`。末尾换行后的新逻辑行若没有字符，可能不产生预期占高；补零宽字符后，标记才能落在该新行。
4. 用 `pre-wrap`、`break-word`、相同 `clientWidth`、字体、行高、字距、内边距和盒模型模拟 textarea 换行。
5. 把探针挂到 `document.body`，读取 `mark.offsetTop` 作为行顶 `top`。
6. 行高依次采用 `parseFloat(style.lineHeight)`、`mark.offsetHeight`、`20` 的兜底顺序，得到 `bottom = top + line`。
7. 移除探针并返回 `{ top, bottom }`，不让离屏节点累积。

### 6.5 `placeCaret`：末行钉底与中间行最小滚动

首先通过 `scrollersOf` 得到 textarea 与 viewport 中实际溢出的目标；没有目标就返回。`pos = selectionEnd ?? 0` 以选区末端作为需要揭示的位置。

**分支一：caret 在最后逻辑行。** 当 `textarea.value.slice(pos)` 不含 `\n` 时，不再估算行高，而是对每个目标设置 `scrollTop = scrollHeight` 并返回。浏览器会把该值夹到合法最大值，从而让换行后的最后一行稳定贴到可视底部，避免行高估算少滚一截。

**分支二：caret 上方或下方仍有逻辑行。** 先取得 `caretLine` 的 `box.top/bottom`，再为每个滚动层计算 `origin`：

- 目标是 textarea：`origin = 0`，因为探针本来就在 textarea 内容坐标系中测量。
- 目标是 viewport：`origin = textareaRect.top - viewportRect.top + viewport.scrollTop`。前两项把 textarea 的视口位置转换为相对 viewport 的位置，加回滚动量后得到稳定内容坐标偏移。

随后计算：

- `top = origin + box.top`
- `bottom = origin + box.bottom`
- 当前可见区纵向范围为 `[scrollTop, scrollTop + clientHeight]`

滚动规则保持最小位移：

- `bottom > scrollTop + clientHeight`：设置 `scrollTop = bottom - clientHeight`，刚好把 caret 行底边显露出来。
- 否则 `top < scrollTop`：设置 `scrollTop = top`，刚好把 caret 行顶边显露出来。
- 两个条件都不满足：caret 行已可见，不写 scrollTop。

### 6.6 滚动时序图

```mermaid
sequenceDiagram
    participant Browser as 浏览器
    participant Composer as Composer
    participant Ticket as Ticket
    participant Probe as 探针
    participant Layers as 滚动层

    Note right of Browser: 图例与入口<br/>实线箭头：同步调用或写回<br/>alt：互斥条件分支<br/>触发源为 selectionchange 或 value effect

    Browser->>Composer: 选区变化 / 值更新
    Composer->>Composer: 检查聚焦
    Note right of Composer: fieldRef.current 必须存在<br/>且 document.activeElement === el<br/>否则不进入滚动
    Composer->>Ticket: 递增票据
    Note right of Ticket: WeakMap 以 textarea 为 key<br/>保存本次最新 ticket<br/>旧 run 闭包随后会失效
    Composer->>Composer: 立即 run
    Composer->>Browser: 请求第一帧
    Browser-->>Composer: 第一帧回调
    Composer->>Composer: 再次 run
    Composer->>Browser: 请求第二帧
    Browser-->>Composer: 第二帧回调
    Composer->>Composer: 最后 run

    rect rgb(35, 55, 75)
        Note right of Composer: 每次 run 都执行以下检查与计算<br/>不会复用上一帧的旧测量值
        Composer->>Ticket: 核对 ticket
        alt ticket 已过期
            Ticket-->>Composer: 拒绝旧任务
            Note right of Ticket: 不调用 placeCaret<br/>避免旧帧覆盖新选区
        else ticket 仍最新
            Ticket-->>Composer: 允许执行
            Composer->>Layers: scrollersOf
            Note right of Layers: 候选为 textarea 和最近 viewport<br/>仅保留 scrollHeight-clientHeight 大于 1 的层
            alt 没有溢出层
                Layers-->>Composer: 直接结束
            else caret 在最后逻辑行
                Composer->>Layers: 写 scrollHeight
                Note right of Layers: 对每个目标设置 scrollTop=scrollHeight<br/>浏览器夹到合法最大值<br/>避免末行少滚一截
            else caret 在中间逻辑行
                Composer->>Probe: caretLine
                Note right of Probe: 测量 caret 前文本<br/>末尾换行补零宽字符<br/>复制字体、行高、宽度和内边距
                Probe-->>Composer: 返回行边界
                Note right of Composer: 得到 top 与 bottom<br/>按滚动层计算 origin<br/>换算到各自内容坐标
                alt 行底边在可见区下方
                    Composer->>Layers: 向下最小滚动
                    Note right of Layers: scrollTop=bottom-clientHeight<br/>刚好显露 caret 行底边
                else 行顶边在可见区上方
                    Composer->>Layers: 向上最小滚动
                    Note right of Layers: scrollTop=top<br/>刚好显露 caret 行顶边
                else caret 行已经可见
                    Composer->>Layers: 保持位置
                    Note right of Layers: 不写 scrollTop<br/>避免用户查看内容时发生多余跳动
                end
            end
        end
    end
```

## 七、知识留言兼容性：Enter、取消、发送不变

`git diff` 中知识留言的实际改动只有新增 import 和替换 `composerBox` 返回结构；`editInputRef`、`scrollComposer` 与 `onEnter` 函数体均未改动。迁移通过 Props 适配继续调用它们，因此兼容结论来自真实调用链，而不是“换成共享组件后行为应该类似”的推测。

| 操作 | 迁移前后共同执行路径 | 保持不变的行为 |
| --- | --- | --- |
| 中文输入法组词中按 Enter | `onEnter` 先检查 `nativeEvent.isComposing` 或 `keyCode === 229` | 直接返回，不误发送 |
| 非 Enter 普通按键 | `onEnter` 在 `e.key !== 'Enter'` 时返回 | 不触发提交或取消 |
| 普通 Enter | `preventDefault()` 后调用原 `submit()` | 主留言发送、回复发送、编辑确认均沿用原回调 |
| Ctrl / Meta / Shift + Enter | 读取当前选区，替换选区内容并插入 `\n`，再更新草稿 | 仍在 caret 处手动换行；超过 1000 字时直接返回 |
| 组合键换行后的 caret | 下一帧 `setSelectionRange(start + 1, start + 1)` | caret 仍位于新换行之后，并调用旧 `scrollComposer` |
| Escape 且有 `onCancel` | `preventDefault()` 后执行 `onCancel()` | 回复取消与编辑取消仍清理原状态 |
| Escape 但无 `onCancel` | 不进入取消分支 | 主留言不会凭空获得取消行为 |
| 点击取消按钮 | 原条件式 Button 直接调用 `onCancel` | 按钮显示条件和回调不变 |
| 点击发送/回复/确认 | 原 Button 的 `onClick={onSubmit}`，`disabled={sending}` | 发送中禁用和提交入口不变 |
| 输入文本 | 先调用业务 `onChange(next)`，再 `scrollComposer(textarea)` | 与旧 `onChange(e.target.value)` 后滚底的顺序一致 |
| 回复/编辑挂载 | 条件式 `textareaRef` 转发到原 `editInputRef` | 聚焦、立即定位末尾、下一帧再次定位末尾均保留 |

需要特别说明：知识留言现在会同时拥有两条滚动链路。旧 `scrollComposer` 在普通 `onChange` 和组合键换行后仍强制把 viewport 与 textarea 滚到底；Composer 的 `revealCaret` 又在选区或值变化时按 caret 行工作。前者是本次明确保留的页面行为，后者是共享组件新增能力，不能在文档或后续重构中把二者误当成同一个函数。

## 八、复用步骤

1. **建立受控状态**：调用方持有字符串状态，把当前值传给 `value`；可编辑场景在 `onChange(next, textarea)` 中更新状态。不要期待 Composer 内部替调用方保存草稿。
2. **选择导入方式**：可直接从 `@design/Composer` 或对应相对模块导入，也可使用 `src/components/design/index.ts` 新增的命名出口；需要包装参数时同时导入 `ComposerProps`。
3. **配置输入约束**：按需传 `placeholder`、`maxLength`、`readOnly`。只读场景不要依赖 placeholder 展示空态，因为 Composer 会有意忽略它。
4. **表达编辑状态**：已有内容正在编辑时传 `accent`；普通输入保持默认 `false`，避免所有输入框都使用强调边框。
5. **接入 DOM ref**：需要聚焦、读取选区或设置 caret 时传 `textareaRef`，对象 ref 和回调 ref 均可。回调应幂等，并正确处理卸载时的 `null`。
6. **组合底栏**：保留默认计数和右侧按钮时使用 `actions`；只需替换左侧时传 `leading`；需要整条自定义时传 `footer`；明确不需要底栏时传 `footer={null}`。自定义 footer 后如需按钮，应自行把操作节点放进自定义结构。
7. **调整高度与文字**：用 `minHeightClassName` 设置 `min-h-*`，用 `maxHeightClassName` 控制滚动区上限，用 `textClassName` 调整行高和字体。不要用固定 `h-*` 取代最小高度，否则可能破坏外层滚动。
8. **保留业务键盘策略**：在 `onKeyDown` 中自行处理 IME、Enter、Escape 和组合键；Composer 不自动阻止默认行为，也不自动发送。
9. **验证真实宿主滚动**：在目标浏览器或 WebView 中测试长文本、软换行、末尾换行、向上/向下移动 caret，以及自定义 ScrollArea 高度选择器是否仍保留预期 viewport。

## 九、边界风险与注意事项

1. **受控值必须由父级更新**：未传 `onChange` 或回调不写状态时，可编辑 textarea 也不会持久显示新输入；真正只读展示应显式使用 `readOnly`。
2. **`readOnly` 不是 `disabled`**：它移出 Tab 顺序并解绑编辑事件，但不是表单禁用语义，也不禁止程序化聚焦或文本选择。
3. **长度按 `value.length` 计算**：代理对字符（例如部分 emoji）可能计为 2；这与 JavaScript 和原生 `maxLength` 的计数方式一致，但不是 grapheme 字数。外部若直接传入超限值，Composer 只显示计数，不主动截断。
4. **`field-sizing-content` 有宿主兼容要求**：不支持的浏览器可能无法按内容自动撑高，需要在目标 WebView 验证；最大高度和 viewport 滚动仍依赖实际 CSS 布局结果。
5. **viewport 查找依赖稳定标记**：`[data-slot="scroll-area-viewport"]` 是滚动算法的 DOM 契约。若替换 ScrollArea 实现或移除该属性，viewport 层将不会被发现。
6. **探针是近似复刻而非完整 textarea 引擎**：当前复制了主要字体和布局样式，但未复制所有可能影响折行的属性，例如特殊 `tab-size`、`text-indent`、方向性或宿主导出的独特内部文本度量。复杂样式下要回归 caret 行位置。
7. **行高有兜底**：`line-height: normal` 无法被 `parseFloat` 解析，会退回标记高度，再退回 20px；极端字体下可能与真实行盒存在差异。
8. **最后逻辑行优先钉底**：只要 caret 后没有 `\n` 就直接滚到底，包括软换行形成的最后逻辑行。这是为避免末行少滚而做的明确取舍，不是逐像素 caret 定位。
9. **快速任务的票据只防止旧任务生效**：代码没有保存和取消 rAF id；卸载后已经排队的回调仍可能运行。新事件可让旧 ticket 失效，但卸载本身没有额外 mounted 标记，因此复用方不应在外部 ref 中保留并继续使用已卸载节点。
10. **每个实例都有 document 选区监听**：大量 Composer 同屏会产生多个监听器，虽然未聚焦实例会快速返回，但极端数量下仍应关注事件开销。
11. **插槽的显式空值有语义**：`leading={null}` 是隐藏左侧计数，`footer={null}` 是隐藏整条底栏；自定义 footer 不会自动渲染 `actions`。`actions` 只有真值才创建默认容器。
12. **外部 ref 回调应保持幂等**：Composer 使用内联 ref 回调同步双 ref，React 可能因回调身份或挂载过程再次执行 detach/attach。知识留言现有 `editInputRef` 已能处理 `null`，新复用方不应在 ref 回调中放置不可重复的业务副作用。
13. **知识留言存在有意保留的重复滚动调度**：旧 `scrollComposer` 与 Composer 自动揭示可能先后写滚动位置。此次为兼容而保留，后续若要合并必须重新覆盖普通输入、组合键换行、中间 caret 和末尾换行回归，不能直接删除旧调用。
14. **滚动只处理纵向**：算法计算 top、bottom 和 scrollTop，不处理长内容横向 caret；基础样式通过换行降低横向滚动需求。

## 十、回归清单

### 10.1 知识留言行为

- [ ] 主留言、回复、编辑三个入口都显示受控草稿，输入后状态和界面同步，计数分别显示为 `当前长度/1000`。
- [ ] 原生输入和粘贴不能超过 1000；组合键手动插入换行后若超过 1000，草稿不被更新。
- [ ] 普通 Enter 调用原发送/回复/确认逻辑并阻止默认换行。
- [ ] Ctrl+Enter、Meta+Enter、Shift+Enter 都在当前选区插入换行；有选中文本时仍按原逻辑替换选区。
- [ ] 组合键换行后的 caret 位于 `start + 1`，下一帧定位与旧 `scrollComposer` 均执行。
- [ ] IME 组词期间 Enter 不提交，`keyCode=229` 路径同样被忽略。
- [ ] 回复和编辑按 Escape 可取消；主留言没有 `onCancel`，Escape 不触发取消。
- [ ] 回复和编辑显示取消按钮，主留言不显示；取消按钮点击后的草稿和目标 id 清理与旧版一致。
- [ ] 主操作按钮在 `sending` 时禁用，点击仍调用对应 `onSubmit`，按钮 label 不变。
- [ ] 回复与编辑挂载后自动聚焦并把 caret 移到文本末尾；主留言挂载不自动聚焦。
- [ ] 普通输入仍先更新业务草稿，再执行旧双帧强制滚底。

### 10.2 Composer 公共能力

- [ ] 短文本保持最小高度，多行文本按内容增长，超过 `max-h-35` 后出现预期滚动。
- [ ] textarea 自身溢出和 ScrollArea viewport 溢出两种宿主结构都能让 caret 进入可见区。
- [ ] caret 位于中间行且低于可见区时只向下做最小滚动，高于可见区时只向上做最小滚动，已可见时不跳动。
- [ ] caret 在最后逻辑行、文本以换行结束、连续按组合键换行时，最后一行不会被停在上一个滚动位置。
- [ ] 快速连续输入和移动 caret 时，旧 rAF 因 ticket 过期而不覆盖最新位置。
- [ ] 页面存在多个 Composer 时，未聚焦实例不响应其他实例的选区或值变化。
- [ ] 卸载 Composer 后 document 的 `selectionchange` 监听器被移除。
- [ ] 对象 ref 和回调 ref 都能收到同一 textarea，卸载时能收到或写入 `null`，内部滚动 ref 仍独立有效。
- [ ] `readOnly` 下无 placeholder、Tab 不聚焦，且不触发 `onChange`、`onKeyDown`、`onBlur`；受控内容和边框仍正常显示。
- [ ] `accent` 只切换边框颜色，不改变文本、事件和底栏。
- [ ] 默认 `leading` 在有/无 `maxLength` 时分别显示带上限与纯长度；自定义 `leading` 和 `leading={null}` 按契约生效。
- [ ] `actions` 在默认底栏右侧显示；自定义 `footer` 能替换整条底栏；`footer={null}` 时底栏完全消失。
- [ ] 自定义 `minHeightClassName` 使用 `min-h` 并能覆盖默认值，自定义 `maxHeightClassName` 不破坏 viewport 滚动。

### 10.3 其他复用方最小冒烟

- [ ] 英语收集正文/译文在只读与编辑切换时，Composer 的只读、强调边框、外部 ref、操作按钮和失焦回调能按传入 Props 工作。
- [ ] 英语收集句译编辑的 `footer={null}` 不显示底栏，自定义高度类下长内容仍可输入和滚动。

以上英语收集项仅验证共享组件接入点，不替代该业务另一篇文档中的完整功能回归。
