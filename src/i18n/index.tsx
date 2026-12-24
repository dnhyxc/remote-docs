import {
	createContext,
	useCallback,
	useContext,
	useMemo,
	useState,
	type ReactNode,
} from 'react';
import type { HostLocale } from '@/types/host';

export type Locale = HostLocale;

const messages = {
	'zh-CN': {
		'route.updateInfo.title': '更新信息',
		'route.projectGuide.title': '产品指南',
		'route.pluginDevGuide.title': '插件开发手册',
		'route.pluginAppDev.title': '插件与子应用开发指南',
		'route.mfArch.title': '微前端架构实现与维护',
		'route.servicePolicy.title': '用户服务政策',
		'route.userAgreement.title': '用户服务协议',
		'header.toggleLanguage': '切换语言',
		'updateInfoPage.item.dateLabel': '更新：{date}',
		'updateInfoPage.latest.more': '了解更多历史更新',
		'updateInfoPage.latest.only': '只看最新',
		'nav.home': '文档首页',
		'nav.updateInfo': '更新信息',
		'nav.projectGuide': '产品指南',
		'nav.pluginDevGuide': '插件开发手册',
		'nav.pluginAppDev': '插件与子应用开发指南',
		'nav.mfArch': '微前端架构实现与维护',
		'nav.servicePolicy': '用户服务政策',
		'nav.userAgreement': '用户服务协议',
		'home.intro': '独立预览入口。Host 嵌入后默认进入「更新信息」。',
		'home.hero.tag': 'Docs Gallery',
		'home.category.product': '产品',
		'home.category.dev': '开发',
		'home.category.legal': '条款',
		'home.updateInfo.desc': '版本变更与功能更新说明',
		'home.projectGuide.desc': '产品能力与使用说明',
		'home.pluginDevGuide.desc': 'Remote 插件接入与开发约定',
		'home.pluginAppDev.desc': '按形态接入子应用、插件与上架验收',
		'home.mfArch.desc': 'Host、注册表、加载与维护的实现说明',
		'home.servicePolicy.desc': '用户服务政策全文',
		'home.userAgreement.desc': '用户服务协议全文',
		'code.copy': '复制',
		'code.download': '下载',
		'markdown.preview.loading': '内容加载中…',
		'markdown.preview.empty': '预览内容为空',
	},
	'en-US': {
		'route.updateInfo.title': 'Release notes',
		'route.projectGuide.title': 'Product guide',
		'route.pluginDevGuide.title': 'Plugin development guide',
		'route.pluginAppDev.title': 'Plugin and sub-app guide',
		'route.mfArch.title': 'Micro-frontend architecture',
		'route.servicePolicy.title': 'User service policy',
		'route.userAgreement.title': 'User service agreement',
		'header.toggleLanguage': 'Toggle language',
		'updateInfoPage.item.dateLabel': 'Updated: {date}',
		'updateInfoPage.latest.more': 'See earlier updates',
		'updateInfoPage.latest.only': 'Latest only',
		'nav.home': 'Docs home',
		'nav.updateInfo': 'Release notes',
		'nav.projectGuide': 'Product guide',
		'nav.pluginDevGuide': 'Plugin guide',
		'nav.pluginAppDev': 'Plugin and sub-app guide',
		'nav.mfArch': 'Micro-frontend architecture',
		'nav.servicePolicy': 'User service policy',
		'nav.userAgreement': 'User service agreement',
		'home.intro':
			'Standalone preview. When embedded in Host, opens Release notes by default.',
		'home.hero.tag': 'Docs Gallery',
		'home.category.product': 'Product',
		'home.category.dev': 'Developers',
		'home.category.legal': 'Legal',
		'home.updateInfo.desc': 'Release notes and feature changes',
		'home.projectGuide.desc': 'Product capabilities and how to use them',
		'home.pluginDevGuide.desc': 'Remote plugin setup and conventions',
		'home.pluginAppDev.desc': 'Sub-apps, plugins, and publishing by shape',
		'home.mfArch.desc': 'Host, registry, loading, and maintenance',
		'home.servicePolicy.desc': 'User service policy',
		'home.userAgreement.desc': 'User service agreement',
		'code.copy': 'Copy',
		'code.download': 'Download',
		'markdown.preview.loading': 'Loading…',
		'markdown.preview.empty': 'Preview is empty',
	},
} as const;

type MessageKey = keyof (typeof messages)['zh-CN'];

type I18nContextValue = {
	locale: Locale;
	setLocale: (next: Locale) => void;
	t: (key: MessageKey, params?: Record<string, string>) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

function readInitialLocale(): Locale {
	if (typeof window === 'undefined') return 'zh-CN';
	const q = new URLSearchParams(window.location.search).get('lang');
	return q === 'en-US' || q === 'zh-CN' ? q : 'zh-CN';
}

export function I18nProvider({ children }: { children: ReactNode }) {
	const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

	const setLocale = useCallback((next: Locale) => {
		setLocaleState(next);
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('lang', next);
		window.history.replaceState(null, '', url.toString());
	}, []);

	const t = useCallback(
		(key: MessageKey, params?: Record<string, string>) => {
			let text: string = messages[locale][key] ?? messages['zh-CN'][key] ?? key;
			if (params) {
				for (const [k, v] of Object.entries(params)) {
					text = text.replace(`{${k}}`, v);
				}
			}
			return text;
		},
		[locale],
	);

	const value = useMemo(
		() => ({ locale, setLocale, t }),
		[locale, setLocale, t],
	);

	return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
	const ctx = useContext(I18nContext);
	if (!ctx) throw new Error('useI18n must be used within I18nProvider');
	return ctx;
}
