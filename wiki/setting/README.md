# 设置页（setting）专题索引

本目录收录**设置页**相关功能的实现说明与排查文档，覆盖 `apps/frontend/src/views/setting/` 下的能力（系统快捷键、主题色 / 强调色等）。

| 专题 | 说明 |
| ---- | ---- |
| [消息推送.md](./消息推送.md) | **全站消息推送与联系邮箱统一（当前生效）**：`site_notify_setting` 单行配置 + `site_notify_mail_log` 投递台账、`NotifyService.deliver()` 唯一发信口、超管设置页 `/setting/notify` 与测发、公开只读 `GET /settings/notify/contact`、书架/阅读页/知识库下架 Toast 动态申诉邮箱（含改动前/后对比、逐行注释与 Mermaid 架构/时序图） |
| [朗读设置加载态.md](./朗读设置加载态.md) | 朗读设置加载态从硬编码中文 `Loading` 收敛为国际化 `t('common.loading')` 段落 |
| [强调色设置.md](./强调色设置.md) | 主题色（强调色）可配置系统：10 色预设 + CSS 变量覆盖 + 首屏防闪 + 原版 teal 豁免 |
| [系统快捷键实现记录.md](./系统快捷键实现记录.md) | 系统菜单与快捷键体系实现记录 |
| [系统快捷键冲突与提示.md](./系统快捷键冲突与提示.md) | 快捷键冲突检测与提示 |
