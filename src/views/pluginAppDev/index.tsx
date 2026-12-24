import { Puzzle } from 'lucide-react';
import { useMemo } from 'react';
import { DocToc, parseMarkdownToc } from '@/components/design/DocToc';
import { Header } from '@/components/design/Header';
import Markdown from '@/components/design/Markdown';
import { useI18n } from '@/i18n';
import readmeZh from '../../../wiki/plugin-app-dev/README.md?raw';
import ch01Zh from '../../../wiki/plugin-app-dev/01-总览与选型.md?raw';
import ch02Zh from '../../../wiki/plugin-app-dev/02-注册表字段全解.md?raw';
import ch03Zh from '../../../wiki/plugin-app-dev/03-HostBridge与权限.md?raw';
import ch04Zh from '../../../wiki/plugin-app-dev/04-React可信子应用.md?raw';
import ch05Zh from '../../../wiki/plugin-app-dev/05-Vue可信子应用.md?raw';
import ch06Zh from '../../../wiki/plugin-app-dev/06-多页与仅路由子应用.md?raw';
import ch07Zh from '../../../wiki/plugin-app-dev/07-不可信iframe子应用.md?raw';
import ch08Zh from '../../../wiki/plugin-app-dev/08-布局页与产品区插件.md?raw';
import ch09Zh from '../../../wiki/plugin-app-dev/09-扩展点插件.md?raw';
import ch10Zh from '../../../wiki/plugin-app-dev/10-独立窗插件.md?raw';
import ch11Zh from '../../../wiki/plugin-app-dev/11-多expose插件仓.md?raw';
import ch12Zh from '../../../wiki/plugin-app-dev/12-发布上架与验收.md?raw';
import readmeEn from '../../../wiki/plugin-app-dev/en-US/README.md?raw';
import ch01En from '../../../wiki/plugin-app-dev/en-US/01-总览与选型.md?raw';
import ch02En from '../../../wiki/plugin-app-dev/en-US/02-注册表字段全解.md?raw';
import ch03En from '../../../wiki/plugin-app-dev/en-US/03-HostBridge与权限.md?raw';
import ch04En from '../../../wiki/plugin-app-dev/en-US/04-React可信子应用.md?raw';
import ch05En from '../../../wiki/plugin-app-dev/en-US/05-Vue可信子应用.md?raw';
import ch06En from '../../../wiki/plugin-app-dev/en-US/06-多页与仅路由子应用.md?raw';
import ch07En from '../../../wiki/plugin-app-dev/en-US/07-不可信iframe子应用.md?raw';
import ch08En from '../../../wiki/plugin-app-dev/en-US/08-布局页与产品区插件.md?raw';
import ch09En from '../../../wiki/plugin-app-dev/en-US/09-扩展点插件.md?raw';
import ch10En from '../../../wiki/plugin-app-dev/en-US/10-独立窗插件.md?raw';
import ch11En from '../../../wiki/plugin-app-dev/en-US/11-多expose插件仓.md?raw';
import ch12En from '../../../wiki/plugin-app-dev/en-US/12-发布上架与验收.md?raw';
import { assemblePluginAppDev, nestPluginAppDevToc } from './assemble';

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
	],
};

export default function PluginAppDevPage() {
	const { t, locale } = useI18n();
	const pack = locale === 'en-US' ? EN : ZH;
	const markdown = useMemo(
		() => assemblePluginAppDev(pack.readme, pack.chapters),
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
				title={t('route.pluginAppDev.title')}
				icon={Puzzle}
				iconClassName="size-5 shrink-0 text-violet-400"
			/>
			<DocToc toc={toc} label={tocLabel}>
				<main className="mx-auto w-full max-w-4xl p-4">
					<Markdown
						markdown={markdown}
						documentIdentity={`plugin-app-dev-${locale}`}
						enableMermaid={false}
						withScrollArea={false}
					/>
				</main>
			</DocToc>
		</div>
	);
}
