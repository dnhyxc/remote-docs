# 插件与子应用开发指南

本指南根据主站宿主接入代码、注册表运行时，以及各类 Remote / 插件仓的真实实现整理。示例全部使用虚拟名称，便于你对照步骤做成自己的应用。

主站当前宿主 API 版本为 **`1.0.0`**。插件清单里的 `hostApiRange` 必须覆盖这个版本，常用写法是 `"^1.0.0"`。

## 阅读顺序

1. [总览与选型](./01-总览与选型.md)：先判断你要做的是哪一种子应用或插件。
2. [注册表字段全解](./02-注册表字段全解.md)：每一条清单字段的含义、默认值和冲突规则。
3. [HostBridge 与权限](./03-HostBridge与权限.md)：插件能拿到的每一个 `api` 方法和参数。
4. 按形态跟着做：
   - [React 可信子应用](./04-React可信子应用.md)
   - [Vue 可信子应用](./05-Vue可信子应用.md)
   - [多页与仅路由子应用](./06-多页与仅路由子应用.md)
   - [不可信 iframe 子应用](./07-不可信iframe子应用.md)
   - [布局页与产品区插件](./08-布局页与产品区插件.md)
   - [扩展点插件](./09-扩展点插件.md)
   - [独立窗插件](./10-独立窗插件.md)
   - [多 expose 插件仓](./11-多expose插件仓.md)
5. [发布、上架与验收](./12-发布上架与验收.md)

## 本指南里的虚拟项目

| 虚拟名称 | 形态 | 建议端口 |
| --- | --- | --- |
| `atelier-react` | React Module Federation 整页子应用 | 9100 |
| `atelier-vue` | Vue Module Federation 整页子应用 | 9101 |
| `atelier-pages` | React 多页内存路由子应用 | 9110 |
| `atelier-route` | 只注入路由、不进全局侧栏 | 9111 |
| `atelier-sandbox` | 不可信 iframe 子应用 | 9112 |
| `atelier-handbook` | 同一 Remote、多条清单、按 `routePath` 打开不同页 | 9113 |
| `atelier-plugins` | 一个 Remote、多个 expose 的官方插件仓 | 9108 |

这些名字只出现在本指南。接入时请换成你自己的包名、插件 `id`、`remoteName`、路由和端口。

## 宿主已经固定、插件不能自造的名字

下面这些是主站源码里的闭集。插件只能选用，不能发明新值：

- 布局 `layout`：目前只有 `english-learning`，对应路径前缀 `/english-learning`。
- 产品区 `areaMenu.area`：目前宿主侧栏只渲染 `english-learning`。
- 扩展点 `host.surface`：必须是宿主目录里已登记的点，例如 `ebook.read`、`english.vocab.card`、`knowledge.article`。
- 槽位 `host.slot`：必须是该点编译出来的槽名，例如 `toolbar`、`drawer`、`panel`、`card-action`。

插件自己的 `id`、标题、`routePath`、`remoteName`、`expose` 可以自定，但必须在整份清单里唯一，且布局插件的 `routePath` 必须是布局前缀下的子路径。
