# 英语 Agent 悬浮按钮对齐

> 相关文档：
> - 同批改动：[自选阅读多轮改稿草稿](./自选阅读多轮改稿草稿.md)
> - 组件来源：[Agent 侧栏融合](./英语Agent侧栏融合.md)（`AssistantFooter` / `ScrollFab` 的复用方）
> - 视觉约定：[侧边栏 UI 统一](./侧边栏UI统一.md)
>
> **后继更新（2026-12-11）**：[Agent 生成结果持久化](./Agent生成结果持久化.md)——`ScrollFab` 同行上方新增 `GenResultsFab` 角入口（本会话已完成生成收集），复用本篇 `floatAbove` 插槽与 `className` 覆盖定位约定：`scrollFabMode === 'hidden'` 时传 `right-0` 贴右缘，否则与 `ScrollFab` 右缘对齐。

## 一、功能概述

英语学习 Agent 侧栏的输入区顶部有一个「滚动到底部 / 滚动到顶部」悬浮按钮（`ScrollFab`）。它的定位是 `absolute right-4.5`，相对 `AssistantFooter` 内层容器计算。此前内层容器同时带了 `px-4.5` 与 `max-w-5xl`，于是在宽屏下：

- 输入框右缘 = 容器右缘 − `px-4.5`；
- 悬浮按钮右缘 = 容器右缘 − `right-4.5`。

两者恰好都减 1.125rem，视觉上对齐。但窗口变宽后，`max-w-5xl` 让容器宽度封顶，而外层 `ScrollArea` 的 `p-4.5` 会让消息列整体再向内缩，导致输入区与消息列的右缘出现细微错位，缩放到中间宽度时更明显。

本轮把「外边距」提到 `max-w` 外侧：外层包一层 `px-4.5`，`AssistantFooter` 内层改为 `px-0`，并给 `ScrollFab` 增加可覆盖定位的 `className`，用 `right-0` 让按钮右缘与输入框、消息列右缘严格对齐。

## 二、实现方案

```mermaid
flowchart LR
    subgraph BEFORE["改动前：边距在 max-w 内侧"]
        B1["<b>ScrollArea p-4.5</b><br/>━━━<br/>• 消息列外层内边距"]
        B2["<b>AssistantFooter</b><br/>━━━<br/>• 内层 px-4.5 + max-w-5xl"]
        B3["<b>ScrollFab</b><br/>━━━<br/>• absolute right-4.5"]
        B1 -- "消息列宽度 = 容器宽 − 2×4.5" --> B2
        B2 -- "按钮定位相对内层容器" --> B3
    end

    subgraph AFTER["改动后：边距在 max-w 外侧"]
        A1["<b>外层 div</b><br/>━━━<br/>• w-full min-w-0 px-4.5"]
        A2["<b>AssistantFooter</b><br/>━━━<br/>• containerClassName=px-0 + max-w-5xl"]
        A3["<b>ScrollFab</b><br/>━━━<br/>• className=right-0"]
        A1 -- "先缩进，再限宽" --> A2
        A2 -- "按钮贴容器右缘 = 输入右缘" --> A3
    end

    BEFORE -.->|"宽屏/中间宽度右缘错位"| AFTER

    LG["<b>图例</b><br/>━━━<br/>• 实线 = 结构关系<br/>• 虚线 = 修复方向"]
```

定位关系：

| 元素 | 右缘计算 | 说明 |
| --- | --- | --- |
| 消息列 | `ScrollArea` 宽度 − `p-4.5` − 居中留白 | 由外层容器决定 |
| 输入框 | 外层宽度 − `px-4.5` − 居中留白 | 改动后 |
| 悬浮按钮 | `AssistantFooter` 内层右缘 − `right-0` | 改动后与输入框同缘 |

## 三、改动点明细

### 3.1 `apps/frontend/src/components/design/Assistant/types.ts`

#### 改动原因

`ScrollFab` 的定位写在组件内部（`right-4.5`）。当调用方把外边距提到容器外侧后，按钮需要贴容器右缘，因此需要一个可覆盖定位的入口，而不是再复制一份组件。

#### 改动前

```ts
export type ScrollFabProps = {
	mode: ScrollFabMode;
	onClick: () => void;
	toBottomLabel: string;
	toTopLabel: string;
	/** default = 主聊样式；panel = 侧栏/嵌入助手（知识库、技能、电子书、英语学习等） */
	variant?: 'default' | 'panel' | 'corner';
};
```

#### 改动后

```ts
// 悬浮滚动按钮的属性
export type ScrollFabProps = {
	// 按钮形态：隐藏 / 去底部 / 去顶部
	mode: ScrollFabMode;
	// 点击回调
	onClick: () => void;
	// 去底部时的无障碍文案
	toBottomLabel: string;
	// 去顶部时的无障碍文案
	toTopLabel: string;
	/** default = 主聊样式；panel = 侧栏/嵌入助手（知识库、技能、电子书、英语学习等） */
	// 预设样式：主聊 / 侧栏嵌入 / 角标
	variant?: 'default' | 'panel' | 'corner';
	/** 覆盖定位（如边距在 max-w 外时 panel 用 right-0 与输入右缘齐） */
	// 追加的 Tailwind 类名，用于覆盖默认的 right-* 定位
	className?: string;
};
```

### 3.2 `apps/frontend/src/components/design/Assistant/ScrollFab.tsx`

#### 改动原因

把 `className` 接到按钮的 `cn(...)` 末尾。Tailwind 的合并由 `cn`（`clsx` + `tailwind-merge`）负责，同属性的后写类会覆盖先写类，因此 `right-0` 能稳定盖掉 `right-4.5`。

#### 改动前

```tsx
export function ScrollFab({
	mode,
	onClick,
	toBottomLabel,
	toTopLabel,
	variant = 'default',
}: ScrollFabProps) {
	if (mode === 'hidden') return null;

	return (
		<button
			type="button"
			className={cn(
				'z-10 flex h-8 w-8 ...',
				variant === 'default' && 'absolute right-4.5 bottom-[calc(100%+1.12rem)]',
				variant === 'panel' && 'absolute right-4.5 bottom-[calc(100%+0.62rem)] h-5 w-8 rounded-sm ...',
				variant === 'corner' && 'h-7 w-7 absolute bottom-4 right-4 ...',
			)}
			aria-label={mode === 'toBottom' ? toBottomLabel : toTopLabel}
			onClick={onClick}
		>
			{/* ... */}
		</button>
	);
}
```

#### 改动后

```tsx
// 从图标库导入向下与向上箭头
import { ChevronDown, ChevronUp } from 'lucide-react';
// 导入类名合并工具（clsx + tailwind-merge）
import { cn } from '@/lib/utils';
// 导入属性类型
import type { ScrollFabProps } from './types';

// 悬浮滚动按钮：输入区上方的「去底部/去顶部」小按钮
export function ScrollFab({
	// 按钮形态
	mode,
	// 点击回调
	onClick,
	// 去底部无障碍文案
	toBottomLabel,
	// 去顶部无障碍文案
	toTopLabel,
	// 预设样式，默认主聊
	variant = 'default',
	// 调用方追加的类名，用于覆盖定位
	className,
}: ScrollFabProps) {
	// 隐藏形态直接不渲染
	if (mode === 'hidden') return null;

	// 渲染按钮本体
	return (
		<button
			// 按钮类型：避免在表单里触发表单提交
			type="button"
			// 合并基础样式、预设样式与调用方覆盖类
			className={cn(
				// 基础样式：尺寸、层级、边框、背景、毛玻璃与焦点环
				'z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-theme/10 bg-theme/5 text-textcolor/65 backdrop-blur-sm hover:bg-theme/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme/40',
				// 主聊样式：贴输入区右上
				variant === 'default' &&
					'absolute right-4.5 bottom-[calc(100%+1.12rem)]',
				// 侧栏嵌入样式：更矮更窄，贴输入区上方
				variant === 'panel' &&
					'absolute right-4.5 bottom-[calc(100%+0.62rem)] h-5 w-8 rounded-sm focus-visible:ring-theme/40',
				// 角标样式：贴容器右下角
				variant === 'corner' &&
					'h-7 w-7 absolute bottom-4 right-4 rounded-md border-theme/5 bg-theme/5 backdrop-blur-[2px] hover:bg-theme/15',
				// 调用方覆盖类放在最后，保证同属性时后写生效
				className,
			)}
			// 根据方向给无障碍标签
			aria-label={mode === 'toBottom' ? toBottomLabel : toTopLabel}
			// 点击回调由外部传入
			onClick={onClick}
		>
			{/* 向下代表去底部，向上代表去顶部 */}
			{mode === 'toBottom' ? (
				// 去底部：向下箭头
				<ChevronDown aria-hidden />
			) : (
				// 去顶部：向上箭头
				<ChevronUp aria-hidden />
			)}
		</button>
	);
}
```

### 3.3 `apps/frontend/src/views/englishLearning/agent/index.tsx`

#### 改动原因

把页脚外边距从 `AssistantFooter` 内层挪到外层 `div`：外层负责 `px-4.5` 缩进，内层只负责 `max-w-5xl` 限宽（`px-0`），悬浮按钮用 `right-0` 贴住内层右缘，从而与输入框右缘、消息列右缘对齐。

#### 改动前

```tsx
footer={
	<AssistantFooter
		// 嵌入模式：会话列激活时贴边
		embedded={conversationColumnActive}
		// 内层水平内边距
		containerClassName="px-4.5"
		// 与消息列同宽
		maxWidth={AGENT_MAX_WIDTH}
		// 会话列激活且需要时才显示悬浮按钮
		showScrollFab={conversationColumnActive && scrollFabMode !== 'hidden'}
		scrollFab={{
			// 当前形态
			mode: scrollFabMode,
			// 点击滚动
			onClick: onScrollFabClick,
			// 无障碍文案
			toBottomLabel: t('common.scrollToBottom'),
			toTopLabel: t('common.scrollToTop'),
			// 侧栏样式
			variant: 'panel',
		}}
		// 浮动在输入区上方的状态条
		floatAbove={floatAbove}
	>
		{footerBody}
		{shareChatNode}
	</AssistantFooter>
}
```

#### 改动后

```tsx
footer={
	/* 边距在 max-w 外侧：与 ScrollArea p-4.5 + 消息列 max-w 同宽，放大缩小都对齐 */
	// 外层负责水平内边距，内层只负责限宽
	<div className="w-full min-w-0 px-4.5">
		<AssistantFooter
			// 嵌入模式：会话列激活时贴边
			embedded={conversationColumnActive}
			// 内层不再承担水平内边距
			containerClassName="px-0"
			// 与消息列同宽
			maxWidth={AGENT_MAX_WIDTH}
			// 会话列激活且需要时才显示悬浮按钮
			showScrollFab={conversationColumnActive && scrollFabMode !== 'hidden'}
			scrollFab={{
				// 当前形态
				mode: scrollFabMode,
				// 点击滚动
				onClick: onScrollFabClick,
				// 无障碍文案
				toBottomLabel: t('common.scrollToBottom'),
				toTopLabel: t('common.scrollToTop'),
				// 侧栏样式
				variant: 'panel',
				// 边距在 max-w 外、内层 px-0：右缘与输入/消息列齐平
				className: 'right-0',
			}}
			// 浮动在输入区上方的状态条
			floatAbove={floatAbove}
		>
			{footerBody}
			{shareChatNode}
		</AssistantFooter>
	</div>
}
```

## 四、功能实现逻辑

```mermaid
sequenceDiagram
    participant W as 窗口宽度变化
    participant O as 外层 div（px-4.5）
    participant F as AssistantFooter（max-w-5xl）
    participant S as ScrollFab（right-0）
    participant I as 输入框

    W->>O: 宽度变化
    Note right of O: 先扣掉左右各 4.5 的内边距
    O->>F: 可用宽度
    Note right of F: 居中并封顶 max-w-5xl
    F->>I: 内容宽度（px-0）
    F->>S: 内层右缘 = 输入右缘
    Note right of S: right-0 贴住同一条边
    S-->>W: 任意宽度下按钮与输入框齐平
```

`cn` 的合并顺序决定了覆盖是否生效：基础类 → variant 类 → `className`。`tailwind-merge` 会把同组的 `right-4.5` 与 `right-0` 归并，只保留后者。

## 五、注意事项 / 风险点

1. **只影响英语 Agent 侧栏**：其它复用 `AssistantFooter` 的页面仍按原 `px-4.5 + right-4.5` 计算，没有传 `className`，视觉不变。
2. **`className` 是通用逃生口**：如果后续有页面传了 `bottom-*`，同样会覆盖 variant 的 `bottom-[calc(...)]`，需要调用方自己保证完整定位（`right` / `bottom` 成对）。
3. **外层 `min-w-0` 不能省**：Flex 子项默认 `min-width: auto`，去掉后在窄窗口下输入区会把容器撑出横向滚动。
4. **与消息列对齐依赖同一个 `AGENT_MAX_WIDTH`**：若消息列与页脚使用了不同的 `max-w`，仍会错位；两者必须继续共用 `AGENT_MAX_WIDTH`（当前为 `max-w-5xl`）。
