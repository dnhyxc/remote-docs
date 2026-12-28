import {
	parseMarkdownToc,
	type TocItem,
} from '@/components/design/DocToc';

const CHAPTER_FILES = [
	'01-总览与选型.md',
	'02-主站接入点与宿主能力.md',
	'03-注册表字段全解.md',
	'04-HostBridge与权限.md',
	'05-React可信子应用.md',
	'06-Vue可信子应用.md',
	'07-多页与仅路由子应用.md',
	'08-不可信iframe子应用.md',
	'09-布局页与产品区插件.md',
	'10-扩展点插件.md',
	'11-独立窗插件.md',
	'12-多expose插件仓.md',
	'13-发布上架与验收.md',
	'14-宿主数据主题.md',
	'15-主子全局通道.md',
	'16-全局通信统一门面与主子接入.md',
	'17-准入契约签名运行过程与工作原理.md',
] as const;

/**
 * 把 wiki 分章拼成一篇：章标题升为 h2 以便目录收录，
 * `./xx.md` 按文件名改成页内锚点，中英文链接文字都可以对上。
 */
export function assemblePluginAppDev(
	readme: string,
	chapters: string[],
): string {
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

/** 带序号的 h2 挂到上一章下面；其下原 h3 再缩一层 */
export function nestPluginAppDevToc(toc: TocItem[]): TocItem[] {
	let underNumbered = false;
	return toc.map((item) => {
		if (item.level === 2 && /^\d+\.\s/.test(item.text)) {
			underNumbered = true;
			return { ...item, level: 3 };
		}
		if (item.level === 2) {
			underNumbered = false;
			return item;
		}
		return underNumbered ? { ...item, level: 4 } : item;
	});
}
