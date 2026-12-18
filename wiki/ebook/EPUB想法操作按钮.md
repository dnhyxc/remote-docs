# EPUB 想法操作按钮链接化与语义色拆分

> **文档角色**：已落地实现归档；记录 2026-12-18 对 `EpubThought` 操作按钮的样式调整。  
> **源码范围**：仅 `apps/frontend/src/views/ebook/components/thought/EpubThought.tsx`。  
> **行为边界**：不改新建、编辑、私有保存、公开保存、删除、键盘保存、禁用条件或数据接口；只把块状按钮改成链接式文字按钮，并区分普通操作与删除操作的颜色。  
> **姊妹文档**：[EPUB阅读器Chrome对比度.md](./EPUB阅读器Chrome对比度.md)、[EPUB想法侧面板.md](./EPUB想法侧面板.md)、[developer/EPUB想法添加下划线开发.md](./developer/EPUB想法添加下划线开发.md)。

## 1. 功能目标与改动前后

旧实现把「取消」「私密保存」「公开保存」「编辑」渲染成描边或实心块按钮，「删除」也复用描边样式。本轮改成更轻量的文字操作区：

| 操作 | 改动前 | 改动后 | 保持不变的行为 |
|---|---|---|---|
| 取消 | `variant="outline"` + 阅读 Chrome 描边类 | `variant="link"` + 普通操作类 | 点击仍调用 `onClose`；`saving` 时禁用 |
| 私密保存 | `variant="outline"` + 阅读 Chrome 描边类 | `variant="link"` + 普通操作类 | 点击仍调用 `onSave(false)`；空正文或保存中禁用 |
| 公开保存 | 默认块状 variant + 阅读 Chrome 主按钮类 | 显式 `variant="link"` + 普通操作类 | 点击仍调用 `onSave(true)`；空正文或保存中禁用 |
| 删除 | `variant="outline"` + 阅读 Chrome 描边类 | `variant="link"` + 独立删除类 | 仅传入 `onDelete` 时显示；点击仍调用 `onDelete` |
| 编辑 | 默认块状 variant + 阅读 Chrome 主按钮类 | `variant="link"` + 普通操作类 | 仅传入 `onEdit` 时显示；点击仍调用 `onEdit` |
| 详情操作区间距 | `mt-6 flex justify-end gap-3` | `mt-6 flex justify-end gap-2` | 顶部间距与右对齐不变，仅缩小删除和编辑之间的间距 |

普通操作使用 `teal-500`，悬停切换为 `teal-400`；删除使用 `rose-500`，悬停切换为 `rose-400`。两组颜色在常量中分别定义，避免删除与普通操作共享同一语义色。

## 2. 实现结构

```mermaid
flowchart TB
  subgraph Legend["图例"]
    L["<b>读图规则</b><br/>• 节点列出按钮职责与样式来源<br/>• 连线文字表示组件复用或事件调用<br/>• 本轮只调整表现层"]
  end
  subgraph Styles["局部样式常量"]
    Action["<b>THOUGHT_ACTION_CLASS</b><br/>• h-auto 与 px-1 收紧点击区外观<br/>• 静止 teal-500<br/>• 悬停 teal-400"]
    Delete["<b>THOUGHT_DELETE_CLASS</b><br/>• 与普通操作使用相同紧凑尺寸<br/>• 静止 rose-500<br/>• 悬停 rose-400"]
  end
  subgraph Compose["新建与编辑底部操作区"]
    Cancel["<b>取消</b><br/>• link variant<br/>• saving 时禁用<br/>• onClick=onClose"]
    Private["<b>私密保存</b><br/>• link variant<br/>• 空正文或 saving 时禁用<br/>• onSave(false)"]
    Public["<b>公开保存</b><br/>• link variant<br/>• 空正文或 saving 时禁用<br/>• onSave(true)"]
  end
  subgraph View["详情操作区"]
    Row["<b>详情操作容器</b><br/>• mt-6 与右对齐保持不变<br/>• gap-3 收紧为 gap-2<br/>• 只影响按钮间距"]
    Remove["<b>删除</b><br/>• 仅有 onDelete 时渲染<br/>• link variant + 删除色<br/>• saving 时禁用"]
    Edit["<b>编辑</b><br/>• 仅有 onEdit 时渲染<br/>• link variant + 普通色<br/>• saving 时禁用"]
  end
  Action -->|"统一普通操作视觉"| Cancel
  Action -->|"统一普通操作视觉"| Private
  Action -->|"统一普通操作视觉"| Public
  Action -->|"统一普通操作视觉"| Edit
  Delete -->|"突出危险操作"| Remove
  Row -->|"承载删除操作"| Remove
  Row -->|"承载编辑操作"| Edit
  Cancel -->|"关闭当前想法面板"| CloseEvent["onClose 回调不变"]
  Private -->|"isPublic=false"| SaveEvent["onSave 回调不变"]
  Public -->|"isPublic=true"| SaveEvent
  Remove -->|"删除当前想法"| DeleteEvent["onDelete 回调不变"]
  Edit -->|"切换到编辑模式"| EditEvent["onEdit 回调不变"]
```

**边界说明**：`epubReaderChromeTextareaClass` 与 `epubReaderChromeBorderColorClass` 仍保留，因此输入文字、占位符、光标和编辑模式分隔线仍跟随阅读设置。只有上述五个操作按钮不再引用 `epubReaderChromeOutlineButtonClass` / `epubReaderChromePrimaryButtonClass`；其它阅读 Chrome 按钮继续使用那两个公共常量。

## 3. 改动前实现

以下旧代码来自本轮 `git diff` 的旧侧。注释说明旧按钮为何呈现块状与阅读 Chrome 配色。

### 3.1 旧公共按钮样式导入

```tsx
// 旧文件在同一个阅读设置导入块中引入四个样式常量。
import {
	// 分隔线样式在旧版和当前版本都保留。
	epubReaderChromeBorderColorClass,
	// 旧取消、私密保存与删除共用描边按钮样式。
	epubReaderChromeOutlineButtonClass,
	// 旧公开保存与编辑共用主按钮样式。
	epubReaderChromePrimaryButtonClass,
	// 输入框仍使用阅读 Chrome 文本样式。
	epubReaderChromeTextareaClass,
// 结束旧阅读 Chrome 样式导入。
} from '../../utils/epub/reader/epubReaderSettings';
```

### 3.2 旧新建与编辑操作按钮

```tsx
// 取消按钮使用描边块状外观。
<Button
	// 原生按钮类型，避免触发表单提交。
	type="button"
	// 保留小组件尺寸。
	size="sm"
	// 使用描边 variant。
	variant="outline"
	// 使用随阅读字色变化的描边样式。
	className={epubReaderChromeOutlineButtonClass}
	// 保存中禁止重复关闭。
	disabled={saving}
	// 点击关闭想法面板。
	onClick={onClose}
// 结束取消按钮。
>
// 私密保存同样使用描边块状外观。
<Button
	// 原生按钮类型。
	type="button"
	// 保留小组件尺寸。
	size="sm"
	// 使用描边 variant。
	variant="outline"
	// 使用阅读 Chrome 描边样式。
	className={epubReaderChromeOutlineButtonClass}
	// 空正文与保存中均不可提交。
	disabled={!content.trim() || saving}
	// false 表示保存为私密想法。
	onClick={() => void onSave(false)}
// 结束私密保存按钮。
>
// 公开保存使用默认块状 variant 和主按钮类。
<Button
	// 原生按钮类型。
	type="button"
	// 保留小组件尺寸。
	size="sm"
	// 使用阅读 Chrome 主按钮样式。
	className={epubReaderChromePrimaryButtonClass}
	// 空正文与保存中均不可提交。
	disabled={!content.trim() || saving}
	// true 表示保存为公开想法。
	onClick={() => void onSave(true)}
// 结束公开保存按钮。
>
```

### 3.3 旧详情操作按钮

```tsx
// 旧详情操作区使用 gap-3，顶部间距和右对齐保持不变。
<div className="mt-6 flex justify-end gap-3">
// 删除按钮使用描边块状外观。
<Button
	// 原生按钮类型。
	type="button"
	// 使用描边 variant。
	variant="outline"
	// 保留小组件尺寸。
	size="sm"
	// 使用阅读 Chrome 描边样式。
	className={epubReaderChromeOutlineButtonClass}
	// 保存中禁止删除。
	disabled={saving}
	// 忽略异步返回值并调用删除回调。
	onClick={() => void onDelete()}
// 结束删除按钮。
>
// 编辑按钮使用默认块状 variant 和主按钮类。
<Button
	// 原生按钮类型。
	type="button"
	// 保留小组件尺寸。
	size="sm"
	// 使用阅读 Chrome 主按钮样式。
	className={epubReaderChromePrimaryButtonClass}
	// 保存中禁止切换编辑。
	disabled={saving}
	// 点击进入编辑模式。
	onClick={onEdit}
// 结束编辑按钮。
>
// 结束旧详情操作区。
</div>
```

## 4. 改动后完整实现

下面收录当前 `EpubThought.tsx` 全文件。为便于复刻，在源码行上方补充中文注释；样式常量、Props、组件状态、完整 JSX、所有按钮禁用条件与回调均保留，没有省略分支。

```tsx
// 想法正文输入复用项目聊天文本域组件。
import ChatTextArea from '@design/ChatTextArea';
// 五个操作入口复用统一 Button 组件。
import { Button } from '@ui/index';
// 读取当前界面语言与翻译函数。
import { useI18n } from '@/hooks';
// cn 用于合并条件 class。
import { cn } from '@/lib/utils';
// 固定想法输入框 id，供阅读页 settle 后交焦逻辑定位。
import { EPUB_THOUGHT_COMPOSE_INPUT_ID } from '../../utils/common/epubThoughtComposeInput';
// 从阅读设置工具中导入仍然需要的 Chrome 样式。
import {
	// 编辑模式输入区顶部分隔线继续跟随阅读正文字色。
	epubReaderChromeBorderColorClass,
	// 输入文字、占位符与光标继续跟随阅读正文字色。
	epubReaderChromeTextareaClass,
// 结束阅读 Chrome 样式导入。
} from '../../utils/epub/reader/epubReaderSettings';
// 引用区操作条使用既有 Props 类型，保证复制、划线等配置兼容。
import type { EpubQuoteActionBarProps } from '../selection/EpubQuoteActionBar';
// 面板壳统一承载滚动正文与固定 footer。
import { EpubThoughtPanelShell } from './EpubThoughtPanelShell';
// 导入想法面板使用的三个展示组件。
import {
	// 新建与编辑 footer 的输入及操作卡片。
	EpubThoughtComposeCard,
	// 查看模式下的想法正文卡片。
	EpubThoughtItemCard,
	// 顶部引用、标题与关闭区域。
	EpubThoughtQuoteCard,
// 结束展示组件导入。
} from './EpubThoughtParts';

// 想法面板只有新建、查看和编辑三种模式。
export type EpubThoughtMode = 'create' | 'view' | 'edit';

// EpubThought 的输入属性保持原接口不变。
type Props = {
	// 关闭按钮与取消按钮共用的关闭回调。
	onClose: () => void;
	// 当前模式决定标题、正文只读状态和 footer 是否渲染。
	mode: EpubThoughtMode;
	// 兼容旧调用的滚动 key；实际交焦由 read 页 settle 路径负责。
	scrollToComposeKey?: number;
	// 当前想法关联的书籍原文。
	quote: string;
	// 当前输入或查看的想法正文。
	content: string;
	// 查看或编辑时显示的用户名。
	username?: string;
	// 查看或编辑时显示的头像。
	avatar?: string;
	// 想法创建时间。
	createdAt?: string;
	// 想法更新时间字段仍保留在 Props 中供调用契约兼容。
	updatedAt?: string;
	// 想法是否公开。
	isPublic?: boolean;
	// 输入变化时同步父组件状态。
	onContentChange: (value: string) => void;
	// 保存时通过布尔参数明确公开或私密。
	onSave: (isPublic: boolean) => void | Promise<void>;
	// 可选删除回调；缺省时详情不显示删除按钮。
	onDelete?: () => void | Promise<void>;
	// 可选编辑回调；缺省时详情不显示编辑按钮。
	onEdit?: () => void;
	// 保存中统一禁用相关操作。
	saving?: boolean;
	// 引用卡片的可选操作条配置。
	quoteActions?: EpubQuoteActionBarProps | null;
	// 可选引用点击回调。
	onQuoteHighlightClick?: () => void;
// 结束 Props 定义。
};

// 普通操作使用链接式紧凑布局；静止 teal-500，悬停 teal-400。
const THOUGHT_ACTION_CLASS = 'h-auto px-1 text-teal-500 hover:text-teal-400';
// 删除单独使用 rose 色系，避免危险操作与普通操作同色。
const THOUGHT_DELETE_CLASS = 'h-auto px-1 text-rose-500 hover:text-rose-400';

// 合并想法输入框的布局、焦点与阅读 Chrome 字色样式。
const THOUGHT_TEXTAREA_CLASS = cn(
	// 输入区填满高度并移除默认边框、阴影与圆角。
	'h-full min-h-0 field-sizing-fixed resize-none border-none bg-transparent p-0 shadow-none rounded-none',
	// 关闭默认焦点环并设置正文字号。
	'focus-visible:ring-transparent text-base',
	// 输入文本、占位符和光标仍跟阅读设置。
	epubReaderChromeTextareaClass,
// 结束输入框 class 合并。
);

// 导出想法面板组件；函数签名与回调结构未因按钮换样式而变化。
export function EpubThought({
	// 解构关闭回调。
	onClose,
	// 解构当前面板模式。
	mode,
	// 解构当前引用。
	quote,
	// 解构当前正文。
	content,
	// 解构可选用户名。
	username,
	// 解构可选头像。
	avatar,
	// 解构可选创建时间。
	createdAt,
	// 解构可选公开状态。
	isPublic,
	// 解构正文变化回调。
	onContentChange,
	// 解构保存回调。
	onSave,
	// 解构可选删除回调。
	onDelete,
	// 解构可选编辑回调。
	onEdit,
	// 保存状态缺省为 false。
	saving = false,
	// 解构引用操作条配置。
	quoteActions,
	// 解构引用点击回调。
	onQuoteHighlightClick,
// 参数整体使用上述 Props 类型。
}: Props) {
	// 获取翻译函数。
	const { t } = useI18n();
	// 查看模式只读，新建和编辑模式显示固定输入 footer。
	const readOnly = mode === 'view';
	// 没有用户名时使用本地化未知用户文案。
	const displayName = username || t('ebook.read.thought.unknownUser');

	// 标题按新建、编辑、查看三种模式选择。
	const title =
		// 新建模式先作为第一个条件。
		mode === 'create'
			// 条件成立时使用新建标题。
			? t('ebook.read.thought.createTitle')
			// 非新建时再区分编辑与查看。
			: mode === 'edit'
				// 编辑条件成立时使用编辑标题。
				? t('ebook.read.thought.editTitle')
				// 剩余查看分支使用查看标题。
				: t('ebook.read.thought.viewTitle');

	// 键盘保存继续复用公开保存行为。
	const handleSaveFromKeyboard = () => {
		// 空正文或保存中不触发键盘保存。
		if (!content.trim() || saving) return;
		// 键盘提交等价于公开保存。
		void onSave(true);
	// 结束键盘保存处理。
	};

	// 返回完整想法面板结构。
	return (
		// 面板壳通过 footer 固定新建或编辑输入区。
		<EpubThoughtPanelShell
			// 查看模式不传 footer，新建和编辑模式渲染输入卡片。
			footer={
				// 只读分支不渲染 footer。
				readOnly ? undefined : (
					// 输入卡片承载用户元信息、正文输入和操作按钮。
					<EpubThoughtComposeCard
						// 编辑模式显示当前用户名，新建模式不显示。
						username={mode === 'edit' ? displayName : undefined}
						// 编辑模式显示当前头像。
						avatar={mode === 'edit' ? avatar : undefined}
						// 编辑模式显示创建时间。
						createdAt={mode === 'edit' ? createdAt : undefined}
						// 编辑模式把缺失公开状态视为公开。
						isPublic={mode === 'edit' ? isPublic !== false : undefined}
						// 把当前模式传给输入卡片。
						mode={mode}
						// 编辑模式增加顶部间距。
						className={mode === 'edit' ? 'pt-3' : undefined}
						// actions 插槽统一放置取消、私密保存和公开保存。
						actions={
							// Fragment 让三个按钮作为同一组插槽内容。
							<>
								// 取消按钮改为链接式普通操作。
								<Button
									// 阻止按钮被解释为表单提交。
									type="button"
									// 保留原小组件尺寸。
									size="sm"
									// 使用链接外观替代描边块状外观。
									variant="link"
									// 使用 teal 普通操作色与紧凑尺寸。
									className={THOUGHT_ACTION_CLASS}
									// 保存中禁止关闭，保持原禁用规则。
									disabled={saving}
									// 点击仍调用原关闭回调。
									onClick={onClose}
								// 结束取消按钮属性。
								>
									// 显示本地化取消文案。
									{t('common.cancel')}
								// 结束取消按钮。
								</Button>
								// 私密保存改为链接式普通操作。
								<Button
									// 阻止表单默认提交。
									type="button"
									// 保留原小组件尺寸。
									size="sm"
									// 使用链接外观替代描边块状外观。
									variant="link"
									// 与取消、公开保存共享普通操作色。
									className={THOUGHT_ACTION_CLASS}
									// 空正文或保存中禁用，规则不变。
									disabled={!content.trim() || saving}
									// false 仍表示保存为私密想法。
									onClick={() => void onSave(false)}
								// 结束私密保存按钮属性。
								>
									// 显示本地化私密保存文案。
									{t('ebook.read.thought.sendPrivate')}
								// 结束私密保存按钮。
								</Button>
								// 公开保存改为链接式普通操作。
								<Button
									// 阻止表单默认提交。
									type="button"
									// 保留原小组件尺寸。
									size="sm"
									// 显式使用链接外观替代默认块状外观。
									variant="link"
									// 与其它普通操作共享 teal 色。
									className={THOUGHT_ACTION_CLASS}
									// 空正文或保存中禁用，规则不变。
									disabled={!content.trim() || saving}
									// true 仍表示保存为公开想法。
									onClick={() => void onSave(true)}
								// 结束公开保存按钮属性。
								>
									// 显示本地化公开保存文案。
									{t('ebook.read.thought.sendPublic')}
								// 结束公开保存按钮。
								</Button>
							// 结束操作按钮 Fragment。
							</>
						// 结束 actions 插槽。
						}
					// 结束输入卡片属性。
					>
						// 正文输入继续使用原 ChatTextArea 与交焦 id。
						<ChatTextArea
							// 固定 id 供阅读页定位并聚焦。
							textareaId={EPUB_THOUGHT_COMPOSE_INPUT_ID}
							// 输入值来自父组件正文状态。
							input={content}
							// 输入变化直接回写父组件。
							setInput={onContentChange}
							// 键盘发送复用公开保存处理。
							sendMessage={handleSaveFromKeyboard}
							// 保存中显示 loading。
							loading={saving}
							// 正文最大长度仍为 500。
							maxLength={500}
							// 使用本地化占位提示。
							placeholder={t('ebook.read.thought.placeholder')}
							// 合并输入容器的基础与模式样式。
							className={cn(
								// 输入容器占满可用高度并移除卡片默认边框。
								'h-full max-h-none border-0 px-3 pt-3',
								// 编辑模式补充分隔线，新建模式不额外加线。
								mode === 'edit'
									// 编辑模式合并顶部边框和阅读 Chrome 分隔线色。
									? cn('border-t', epubReaderChromeBorderColorClass)
									// 新建模式不额外添加 class。
									: undefined,
							// 结束输入容器 class 合并。
							)}
							// 文本域使用前述布局与阅读 Chrome 字色。
							textareaClassName={THOUGHT_TEXTAREA_CLASS}
						// 结束正文输入组件。
						/>
					// 结束输入卡片。
					</EpubThoughtComposeCard>
				// 结束非只读 footer 分支。
				)
			// 结束 footer 属性。
			}
		// 结束面板壳属性。
		>
			// 引用卡片展示标题、原文与关闭入口。
			<EpubThoughtQuoteCard
				// 传入当前引用正文。
				quote={quote}
				// 传入按模式计算的标题。
				title={title}
				// 关闭按钮复用同一回调。
				onClose={onClose}
				// 查看与编辑模式使用各自的关闭按钮提示。
				closeMode={mode === 'view' ? 'view' : 'edit'}
				// 透传引用操作条。
				quoteActions={quoteActions}
				// 透传可选引用点击回调。
				onQuoteHighlightClick={onQuoteHighlightClick}
				// 非查看模式保留引用区底部分隔线。
				className={readOnly ? undefined : 'border-b border-theme/10'}
			// 结束引用卡片。
			/>

			// 只有查看模式显示想法详情卡片。
			{readOnly ? (
				// 详情卡片显示用户、时间与公开状态。
				<EpubThoughtItemCard
					// 显示用户名或未知用户回退文案。
					username={displayName}
					// 显示可选头像。
					avatar={avatar}
					// 显示创建时间。
					createdAt={createdAt}
					// 缺失公开状态仍按公开处理。
					isPublic={isPublic !== false}
				// 结束详情卡片属性。
				>
					// 正文保持两端对齐和长单词换行。
					<p className="text-textcolor text-justify text-sm wrap-break-word">
						// 空正文显示本地化空状态，否则显示去首尾空白后的正文。
						{content.trim() || t('ebook.read.thought.empty')}
					// 结束正文段落。
					</p>
					// 至少提供删除或编辑回调时才渲染操作区。
					{onDelete || onEdit ? (
						// 操作区保持右对齐；gap-2 取代旧 gap-3，缩小链接按钮间距。
						<div className="mt-6 flex justify-end gap-2">
							// 删除按钮仍由 onDelete 是否存在控制。
							{onDelete ? (
								// 删除使用独立链接式危险操作样式。
								<Button
									// 阻止表单默认提交。
									type="button"
									// 使用链接外观替代描边块状外观。
									variant="link"
									// 保留原小组件尺寸。
									size="sm"
									// 使用 rose 删除色而不是普通 teal 色。
									className={THOUGHT_DELETE_CLASS}
									// 保存中禁止删除，规则不变。
									disabled={saving}
									// 点击仍调用原异步删除回调。
									onClick={() => void onDelete()}
								// 结束删除按钮属性。
								>
									// 显示本地化删除文案。
									{t('common.delete')}
								// 结束删除按钮。
								</Button>
							// 没有删除回调时不渲染任何占位。
							) : null}
							// 编辑按钮仍由 onEdit 是否存在控制。
							{onEdit ? (
								// 编辑使用链接式普通操作样式。
								<Button
									// 阻止表单默认提交。
									type="button"
									// 显式使用链接外观替代默认块状外观。
									variant="link"
									// 保留原小组件尺寸。
									size="sm"
									// 与普通操作共享 teal 色。
									className={THOUGHT_ACTION_CLASS}
									// 保存中禁止进入编辑，规则不变。
									disabled={saving}
									// 点击仍调用原编辑回调。
									onClick={onEdit}
								// 结束编辑按钮属性。
								>
									// 显示本地化编辑文案。
									{t('ebook.read.thought.edit')}
								// 结束编辑按钮。
								</Button>
							// 没有编辑回调时不渲染任何占位。
							) : null}
						// 结束详情操作区。
						</div>
					// 没有操作回调时不渲染操作区。
					) : null}
				// 结束详情卡片。
				</EpubThoughtItemCard>
			// 新建和编辑模式不渲染详情卡片。
			) : null}
		// 结束想法面板壳。
		</EpubThoughtPanelShell>
	// 结束组件返回值。
	);
// 结束 EpubThought 组件。
}
```

## 5. 样式常量与事件契约

| 常量或属性 | 作用 | 不应误改成的行为 |
|---|---|---|
| `THOUGHT_ACTION_CLASS` | 取消、私密保存、公开保存、编辑共用 teal 普通操作色 | 不要把删除也合并进这个常量 |
| `THOUGHT_DELETE_CLASS` | 删除使用 rose 危险操作色 | 不要继续复用 Chrome 描边色 |
| `h-auto px-1` | 配合 `variant="link"` 收紧按钮高度和水平内边距 | 不改变 `size="sm"` 与禁用逻辑 |
| `mt-6 flex justify-end gap-2` | 保持详情操作区顶部间距和右对齐，间距由旧 `gap-3` 收紧 | 不要误改为 `gap-3`；那属于改动前源码 |
| `hover:text-teal-400` | 普通操作悬停反馈 | 不是静止色；静止仍为 teal-500 |
| `hover:text-rose-400` | 删除悬停反馈 | 不是公开保存或编辑的悬停色 |
| `onSave(false)` | 私密保存 | 不能因按钮同风格而改成公开保存 |
| `onSave(true)` | 公开保存与键盘保存 | 键盘保存路径未改 |
| `onDelete` / `onEdit` 条件渲染 | 决定详情操作是否出现 | 链接化后仍不能无条件显示 |

## 6. 影响范围与回归清单

- **输入框与分隔线**：阅读设置的字色仍通过 `epubReaderChromeTextareaClass`、`epubReaderChromeBorderColorClass` 生效。
- **其它 Chrome 按钮**：公共描边/主按钮常量仍被其它面板使用，本轮没有从工具文件中删除它们。
- **新建与编辑**：三个 footer 按钮显示为 teal 链接式文字；空正文不能保存，保存中三个按钮均禁用。
- **公开与私密**：分别点击后仍调用 `onSave(true)` 与 `onSave(false)`；Enter 键盘保存仍走公开保存。
- **查看详情**：删除显示 rose，编辑显示 teal；无对应回调时按钮不渲染；操作区保持右对齐，按钮间距使用 `gap-2`。
- **业务数据**：想法创建、更新、删除、公开状态、虚线标注、列表聚合与同步接口均未改变。
- **PDF**：该组件属于 EPUB 想法侧栏，本轮不影响 PDF 阅读器。

## 7. 后继维护入口

按钮表现以本文和当前 `EpubThought.tsx` 为准；整体阅读 Chrome 的背景、边框、输入框与 Portal 对比度仍阅读 [EPUB阅读器Chrome对比度.md](./EPUB阅读器Chrome对比度.md)。想法保存到服务端、生成虚线以及详情/列表流转请阅读 [developer/EPUB想法添加下划线开发.md](./developer/EPUB想法添加下划线开发.md)，不要把本次纯样式调整误写成数据链路改造。
