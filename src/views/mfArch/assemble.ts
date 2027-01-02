import { parseMarkdownToc } from '@/components/design/DocToc';

const CHAPTER_FILES = [
	'01-实现原理.md',
	'02-维护指南.md',
	'03-API方法参考.md',
	'04-跨项目落地手册.md',
	'05-冷启动到路由就绪.md',
	'06-插件上屏完整路径.md',
	'07-Bridge与权限如何裁剪.md',
	'08-样式隔离与Portal如何生效.md',
	'09-扩展点从目录到上屏.md',
	'10-Vue挂载与iframe握手.md',
	'11-宿主数据主题如何投递.md',
	'12-主子全局通道如何投递.md',
	'13-全局通信实现原理与统一门面.md',
	'14-全局通信逐逻辑拆解.md',
	'15-全局通信治理与接入落地.md',
	'16-准入契约签名运行过程与工作原理.md',
	'17-声明式宿主接入重构.md',
	'18-清单驱动通道桥与宿主种子.md',
] as const;

/**
 * 把 wiki 分章拼成一篇：章标题升为 h2 以便目录收录，
 * `./xx.md` 按文件名改成页内锚点（链接文字与章标题不一致）。
 */
export function assembleMfArch(readme: string, chapters: string[]): string {
	const titles = chapters.map(
		(ch) => ch.trim().match(/^# (.+)$/m)?.[1] ?? '',
	);
	const body = [
		readme.trim(),
		...chapters.map((ch) => ch.trim().replace(/^# /, '## ')),
	].join('\n\n');
	const idByTitle = new Map(
		parseMarkdownToc(body)
			.filter((item) => item.level === 2)
			.map((item) => [item.text, item.id]),
	);
	const idByFile = new Map<string, string | undefined>(
		CHAPTER_FILES.map((file, i) => [file, idByTitle.get(titles[i])]),
	);
	return body.replace(
		/\]\(\.\/([^)#]+\.md)\)/g,
		(full, file: string) => {
			const id = idByFile.get(file);
			return id ? `](#${id})` : full;
		},
	);
}
