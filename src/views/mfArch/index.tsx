import { Boxes } from 'lucide-react';
import { useMemo } from 'react';
import { DocToc, parseMarkdownToc } from '@/components/design/DocToc';
import { Header } from '@/components/design/Header';
import Markdown from '@/components/design/Markdown';
import { useI18n } from '@/i18n';
import readmeZh from '../../../wiki/mf-arch/README.md?raw';
import ch01Zh from '../../../wiki/mf-arch/01-实现原理.md?raw';
import ch02Zh from '../../../wiki/mf-arch/02-维护指南.md?raw';
import ch03Zh from '../../../wiki/mf-arch/03-API方法参考.md?raw';
import ch04Zh from '../../../wiki/mf-arch/04-跨项目落地手册.md?raw';
import ch05Zh from '../../../wiki/mf-arch/05-冷启动到路由就绪.md?raw';
import ch06Zh from '../../../wiki/mf-arch/06-插件上屏完整路径.md?raw';
import ch07Zh from '../../../wiki/mf-arch/07-Bridge与权限如何裁剪.md?raw';
import ch08Zh from '../../../wiki/mf-arch/08-样式隔离与Portal如何生效.md?raw';
import ch09Zh from '../../../wiki/mf-arch/09-扩展点从目录到上屏.md?raw';
import ch10Zh from '../../../wiki/mf-arch/10-Vue挂载与iframe握手.md?raw';
import ch11Zh from '../../../wiki/mf-arch/11-宿主数据主题如何投递.md?raw';
import ch12Zh from '../../../wiki/mf-arch/12-主子全局通道如何投递.md?raw';
import ch13Zh from '../../../wiki/mf-arch/13-全局通信实现原理与统一门面.md?raw';
import ch14Zh from '../../../wiki/mf-arch/14-全局通信逐逻辑拆解.md?raw';
import ch15Zh from '../../../wiki/mf-arch/15-全局通信治理与接入落地.md?raw';
import ch16Zh from '../../../wiki/mf-arch/16-准入契约签名运行过程与工作原理.md?raw';
import ch17Zh from '../../../wiki/mf-arch/17-声明式宿主接入重构.md?raw';
import ch18Zh from '../../../wiki/mf-arch/18-清单驱动通道桥与宿主种子.md?raw';
import readmeEn from '../../../wiki/mf-arch/en-US/README.md?raw';
import ch01En from '../../../wiki/mf-arch/en-US/01-实现原理.md?raw';
import ch02En from '../../../wiki/mf-arch/en-US/02-维护指南.md?raw';
import ch03En from '../../../wiki/mf-arch/en-US/03-API方法参考.md?raw';
import ch04En from '../../../wiki/mf-arch/en-US/04-跨项目落地手册.md?raw';
import ch05En from '../../../wiki/mf-arch/en-US/05-冷启动到路由就绪.md?raw';
import ch06En from '../../../wiki/mf-arch/en-US/06-插件上屏完整路径.md?raw';
import ch07En from '../../../wiki/mf-arch/en-US/07-Bridge与权限如何裁剪.md?raw';
import ch08En from '../../../wiki/mf-arch/en-US/08-样式隔离与Portal如何生效.md?raw';
import ch09En from '../../../wiki/mf-arch/en-US/09-扩展点从目录到上屏.md?raw';
import ch10En from '../../../wiki/mf-arch/en-US/10-Vue挂载与iframe握手.md?raw';
import ch11En from '../../../wiki/mf-arch/en-US/11-宿主数据主题如何投递.md?raw';
import ch12En from '../../../wiki/mf-arch/en-US/12-主子全局通道如何投递.md?raw';
import ch13En from '../../../wiki/mf-arch/en-US/13-全局通信实现原理与统一门面.md?raw';
import ch14En from '../../../wiki/mf-arch/en-US/14-全局通信逐逻辑拆解.md?raw';
import ch15En from '../../../wiki/mf-arch/en-US/15-全局通信治理与接入落地.md?raw';
import ch16En from '../../../wiki/mf-arch/en-US/16-准入契约签名运行过程与工作原理.md?raw';
import ch17En from '../../../wiki/mf-arch/en-US/17-声明式宿主接入重构.md?raw';
import ch18En from '../../../wiki/mf-arch/en-US/18-清单驱动通道桥与宿主种子.md?raw';
import { nestPluginAppDevToc } from '@/views/pluginAppDev/assemble';
import { assembleMfArch } from './assemble';

const ZH = {
	readme: readmeZh,
	chapters: [
		ch01Zh,
		ch02Zh,
		ch03Zh,
		ch04Zh,
		ch05Zh,
		ch06Zh,
		ch07Zh,
		ch08Zh,
		ch09Zh,
		ch10Zh,
		ch11Zh,
		ch12Zh,
		ch13Zh,
		ch14Zh,
		ch15Zh,
		ch16Zh,
		ch17Zh,
		ch18Zh,
	],
};

const EN = {
	readme: readmeEn,
	chapters: [
		ch01En,
		ch02En,
		ch03En,
		ch04En,
		ch05En,
		ch06En,
		ch07En,
		ch08En,
		ch09En,
		ch10En,
		ch11En,
		ch12En,
		ch13En,
		ch14En,
		ch15En,
		ch16En,
		ch17En,
		ch18En,
	],
};

export default function MfArchPage() {
	const { t, locale } = useI18n();
	const pack = locale === 'en-US' ? EN : ZH;
	const markdown = useMemo(
		() => assembleMfArch(pack.readme, pack.chapters),
		[pack],
	);
	const toc = useMemo(
		() => nestPluginAppDevToc(parseMarkdownToc(markdown)),
		[markdown],
	);
	const tocLabel = locale === 'en-US' ? 'Contents' : '目录';

	return (
		<div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden text-textcolor">
			<Header
				title={t('route.mfArch.title')}
				icon={Boxes}
				iconClassName="size-5 shrink-0 text-sky-400"
			/>
			<DocToc toc={toc} label={tocLabel}>
				<main className="mx-auto w-full max-w-4xl p-4">
					<Markdown
						markdown={markdown}
						documentIdentity={`mf-arch-${locale}`}
						withScrollArea={false}
					/>
				</main>
			</DocToc>
		</div>
	);
}
