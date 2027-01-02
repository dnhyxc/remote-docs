# 联邦CLI与最小宿主 — 实现归档

> **状态**：已落地（工作区 `federation-v2`；2026-12-31 从「init / sign / types / emulator 四命令」升级为完整 `create` 脚手架） | **日期**：2026-12-29 首版；2026-12-31 源码事实；2027-01-01 文档归档
> **需求摘要**：新增 `@dnhyxc-ai/federation-cli` 本地开发工具链（`create` / `init` / `check` / `sign` / `types` / `emulator`），`create` 一次生成「宿主 + 5 个可信 MF Remote（React/Vue × 单页/多路由 + 类插件）+ 1 个不可信 iframe」共 7 个工程与 workspace 脚本，并现签 `local-registry.json`（6 条 `admission-v1`）后自检；开发密钥与生产私钥严格隔离。原 `apps/federation-demo` 最小宿主已删除，由 `create` 生成的宿主模板取代。
> **姊妹稿**：**模板与通信演示主文档 [CLI模板与通信演示.md](./CLI模板与通信演示.md)**（`host-app` 与 6 个子项目模板、`dev:demo` 8 进程、8 类通信端到端）；规划与设计见 [微前端声明式接入重构](../ideas/plugins/微前端声明式接入重构.md)（§14.3 M4）、[微前端跨项目接入](../ideas/plugins/微前端跨项目接入.md)、[示例插件与通信演示](../ideas/plugins/示例插件与通信演示.md)、[微前端易用性优化](../ideas/plugins/微前端易用性优化.md)；配套实现 [声明式内核与自定义体系](./声明式内核与自定义体系.md)、[声明式React绑定与预设](./声明式React绑定与预设.md)、[准入契约签名](./准入契约签名.md)、[清单驱动通道桥与宿主种子](../mf-arch/18-清单驱动通道桥与宿主种子.md)；中英开发手册 [plugin-app-dev/13-发布上架与验收](../plugin-app-dev/13-发布上架与验收.md) 与 [en-US/13-发布上架与验收](../plugin-app-dev/en-US/13-发布上架与验收.md)。
> **源码事实来源**：`packages/federation-cli/**`（`src/index.ts`、`src/commands/{create,templates,demoRegistry,init,check,sign,types,emulator}.ts`、`templates/**`、`test/cli.test.ts`）、`packages/federation-cli/README.md`、根 `package.json`。
> **注释口径**：全部可执行 TS/TSX/JS 语句均有上一行中文注释（做什么 + 为什么）；模板字符串内的 CLI 帮助文本、`init` 生成的宿主/插件模板与 `HOST_TEMPLATE` / `SHADCN_*` 常量按源码原样保留，不插入 `//` 注释，以免改变运行时输出内容；`__VAR__` 占位符为模板原样。
> **过时标注**：§1–§6 为 2026-12-29 四命令首版快照，仍可作设计对照；但其中 `apps/federation-demo` 已删除（当前 `apps/` 只有 `frontend` / `backend`）、`index.ts` 的 `printHelp` 与参数解析已新增 `create` / `check`、`init.ts` 的 `HOST_TEMPLATE` / `SHADCN_APP_TEMPLATE` 已改用 `createFederationApp` + `FederationAppProvider` + `PointSlot` + `PluginRenderer` + `presetReact` / `presetShadcn`。**最新实现以本文 §7 与 [CLI模板与通信演示.md](./CLI模板与通信演示.md) 为准。**
>
> **现行口径（2027-01-01）**
> - **kit 单入口**：`packages/federation-kit/package.json` 的 `exports` 只保留 `.`，CLI 生成宿主与插件模板只能从 `@dnhyxc-ai/federation-kit` 根入口导入；`core` / `react` / `preset` 子路径仅剩 `export * from '../index'` 兼容别名。`defineHostApp` 已删除，宿主直接调用 `createFederationApp` 并组合 `presetReact()` / `presetTauri()` / `presetShadcn()`。
> - **React 绑定与生命周期**：现行模板使用 `<FederationAppProvider app baseRoutes layouts loading onReady onError>`、`<PointSlot pointId slot context renderContribution>`、`<PluginRenderer>`；插件统一 `activate(api)` / `deactivate()`，旧 `setup(api)` 已删除。现行最小宿主三步见本文 §8。
> - **模板现状**：`create` 默认生成 7 工程 workspace（宿主 5173 + `demo-apps/{remote 8001,vue 8003,react-routes 8005,vue-routes 8007,class-plugin 8011,iframe 8009}`）+ registry 6292 + 现签 `local-registry.json`（6 条描述符）+ `dev:demo` 起 8 进程；`--no-demo` 回退旧行为。`create` / 模板与 8 类通信演示由同事持续更新，细节以 [CLI模板与通信演示.md](./CLI模板与通信演示.md) 为准。
> - **同轮新文档**：[扩展点机制下沉](./扩展点机制下沉.md)、[插件清单机制下沉](./插件清单机制下沉.md)、[CLI模板与通信演示](./CLI模板与通信演示.md)。
>
> **历史基线说明**：§2 架构图与 §5.3 / §5.8 代码块为 2026-12-29 基线（多入口子路径、`setup(api)`、`<FederationApp>` / `<ExtensionSlot>`、`defineHostApp`），保留作迁移对照；现行实现以本文 §7、§8 与 [CLI模板与通信演示.md](./CLI模板与通信演示.md) 为准。

## 0. 读本文你将得到什么

- `federation-cli init` 如何生成 ECDSA P-256 开发密钥对、宿主/插件模板与 `.env.local`。
- `sign` 如何按 `admission-v1` 稳定序列化契约签本地清单、拒绝接触生产私钥、支持 `--check`。
- `types` 如何从清单与扩展点声明生成 `HostApi` / `ExtensionPoints` / 插件联合类型。
- `emulator` 如何托管清单目录并用 iframe 嵌入真实宿主壳。
- `apps/federation-demo`（已删除，2026-12-29 基线）与现行 `federation-cli create` 7 工程模板、`test:federation` 的完整实现和逐行中文注释；现行最小宿主三步见 §8。

## 1. 改动前 / 改动后对照

| 能力 | 改动前 | 改动后 | 源文件 |
|------|--------|--------|--------|
| 本地脚手架 | 无 CLI，需手工复制主项目配置 | `federation-cli init` 生成密钥、模板与环境变量 | `packages/federation-cli/src/commands/init.ts` |
| 本地签名 | 只有主仓生产离线脚本 `scripts/sign-plugin-registry.mjs` | CLI `sign` 用 `.federation/dev-private.pem` 按 `admission-v1` 签本地清单，`assertDevKeyPath` 拒绝生产私钥路径 | `crypto.ts`、`commands/sign.ts` |
| 类型生成 | 手写类型 | `types` 从 `host.surface`/`host.slot` 或 `--points` 推导点、槽、权限联合类型 | `commands/types.ts` |
| 本地预览 | 需分别启动 9002/9013 | `emulator` 托管清单目录并在 `/` 用 iframe 嵌入 `--host-app` | `commands/emulator.ts` |
| 最小宿主 | 无独立最小验证工程 | `apps/federation-demo`（9013）展示 `core`/`react`/`preset` 三步接入 | `apps/federation-demo/**` |
| 测试门禁 | `check:admission` 用 `--experimental-strip-types` | 统一 `node --import tsx --test`，新增 `test:federation` 汇总 kit + CLI 测试 | `package.json` |

> ⚠️ **已过时（2026-12-31 核实）**：上表「最小宿主 → `apps/federation-demo`（9013）」一行已失效——当前仓库 `apps/` 只剩 `frontend` 与 `backend`，最小宿主改由 `federation-cli create` 生成的 `host-app` 模板承担（默认宿主端口 5173、清单服务 6292、6 个子项目 8001/8003/8005/8007/8009/8011）。根 `package.json` 里仍残留 `dev:federation-demo` 脚本，但对应目录已不存在，不要再用。本轮新增的 `create` / `templates` / `demoRegistry` / `check` 与 `initDevEnvironment` 见本文 §7。

## 2. 架构图

```mermaid
flowchart TB
  subgraph Legend["图例"]
    L1["矩形：命令/模块<br/>🆕：本轮新增<br/>箭头：文件产出或调用"]
  end
  subgraph CLI["@dnhyxc-ai/federation-cli 🆕"]
    Entry["<b>index.ts</b><br/>━━━<br/>• parseArgs 解析参数<br/>• 分发 init/sign/types/emulator"]
    Crypto["<b>crypto.ts</b><br/>━━━<br/>• ECDSA P-256 开发密钥<br/>• admissionPayload 唯一口径<br/>• assertDevKeyPath 防误用"]
    Init["<b>init.ts</b><br/>━━━<br/>• .federation 密钥对<br/>• host.tsx/plugin.tsx 模板<br/>• .env.local"]
    Sign["<b>sign.ts</b><br/>━━━<br/>• 写 signature/signatureScheme<br/>• --check 只验不改"]
    Types["<b>types.ts</b><br/>━━━<br/>• 插件 id/权限/槽位联合类型<br/>• HostApi + ExtensionPoints"]
    Emul["<b>emulator.ts</b><br/>━━━<br/>• 静态托管清单目录<br/>• / 提供 iframe 宿主壳"]
  end
  subgraph Output["本地开发产物"]
    Files["<b>.federation/*.pem · .env.local · federation.generated.d.ts</b><br/>━━━<br/>• 仅本地，禁止提交生产私钥"]
    Demo["<b>最小宿主模板（2027-01-01 现行：federation-cli create 生成 host-app :5173；旧 apps/federation-demo :9013 已删除）</b><br/>━━━<br/>• createFederationApp + presetReact<br/>• &lt;FederationAppProvider&gt; + &lt;PointSlot&gt;"]
  end
  Entry -- "命令分发" --> Init
  Entry --> Sign
  Entry --> Types
  Entry --> Emul
  Init -- "调用" --> Crypto
  Sign -- "调用" --> Crypto
  Crypto -- "复用 kit admissionPayload" --> Demo
  Init -- "写入" --> Files
  Types -- "写入" --> Files
  Emul -- "iframe 嵌入真实宿主" --> Demo
```

**图内方法说明（本图全部函数 / 方法）**

| 方法 | 做什么 |
| --- | --- |
| `parseArgs()` | 把 argv 解析为有值参数表与布尔开关集合，供四个子命令复用 |
| `generateDevKeyPair()` | 生成 ECDSA P-256 开发公私钥对并写入 .federation/ |
| `assertDevKeyPath()` | 拒绝 CLI 访问生产私钥目录 .signing 或 plugin-registry-private 前缀 |
| `signDescriptor()` | 按 admission-v1 的 admissionPayload 稳定序列化契约签单条描述符 |
| `verifyDescriptor()` | 用公钥验签已签名描述符，供 --check 只读校验 |
| `runInit()` | 生成开发密钥、宿主/插件模板与 .env.local，并把 .federation/ 加进 .gitignore |
| `runSign()` | 签本地清单或在 --check 模式下只验不改 |
| `runTypes()` | 生成 federation.generated.d.ts：插件 id/权限/扩展点联合类型 |
| `runEmulator()` | 托管清单目录并在 / 返回嵌入真实宿主的壳页面 |

**读图要点**：

- CLI 只服务本地开发，不复制 `apps/frontend`；真正的运行时架构来自 kit 的 `core`/`react`/`preset`。
- 签名口径与 kit 的 `admissionPayload` 同源，生产签名仍由 `scripts/sign-plugin-registry.mjs` 承担。

## 3. 主流程图

```mermaid
flowchart TD
  Start(["开始：npx federation-cli <command>"]) --> Parse["<b>parseArgs(argv)</b><br/>━━━<br/>• 有值参数 flags<br/>• 布尔开关 bools"]
  Parse --> Cmd{"子命令"}
  Cmd -->|init| Init["<b>生成 P-256 开发密钥对</b><br/>━━━<br/>• .federation/dev-private.pem<br/>• dev-public.pem + .env.local<br/>• 模板仅在文件缺失时写入"]
  Cmd -->|sign| KeyChk{"私钥路径合法?"}
  KeyChk -->|否| Deny["<b>拒绝访问生产私钥</b><br/>━━━<br/>• 明确报错退出"]
  KeyChk -->|是| Sign["<b>按 admission-v1 逐条签名</b><br/>━━━<br/>• --check 只验签不改文件<br/>• signature 插在 trust 前"]
  Cmd -->|types| Types["<b>从清单/--points 推导联合类型</b><br/>━━━<br/>• 去重排序保证稳定<br/>• 写 federation.generated.d.ts"]
  Cmd -->|emulator| Emul["<b>起本地静态服务 :4173</b><br/>━━━<br/>• 托管清单目录<br/>• / 返回 iframe 宿主壳"]
  Init --> End(["结束"])
  Deny --> End
  Sign --> End
  Types --> End
  Emul --> End
```

**图内方法说明（本图全部函数 / 方法）**

| 方法 | 做什么 |
| --- | --- |
| `parseArgs()` | 解析命令行参数为 flags 与 bools |
| `assertDevKeyPath()` | 校验私钥必须落在 .federation/ 开发目录，禁止触碰生产密钥 |
| `signDescriptor()` | 按 admission-v1 契约签单条插件描述符 |
| `runTypes()` | 生成类型声明文件 |
| `runEmulator()` | 启动静态服务与宿主壳页面 |

**读图要点**：

- 每次 `init` 都会重新生成开发密钥对（仅本地），宿主模板、插件模板与空清单只在文件不存在时创建，不覆盖用户内容。
- `sign --check` 与 `sign` 共用同一验签函数，避免「签得了但验不过」的分叉。

## 4. 核心时序图

```mermaid
sequenceDiagram
  participant D as 开发者
  participant CLI as federation-cli
  participant Crypto as crypto.ts
  participant Kit as federation-kit
  participant Host as federation-demo

  D->>CLI: init
  CLI->>Crypto: generateDevKeyPair()
  Crypto-->>CLI: dev-private.pem / dev-public.pem
  CLI-->>D: 写 .env.local（公钥 + registryUrl）
  D->>CLI: sign --registry local-registry.json
  CLI->>Crypto: assertDevKeyPath + signDescriptor()
  Crypto->>Kit: admissionPayload()
  Note right of Kit: 稳定序列化授权字段白名单<br/>与宿主验签唯一口径
  Kit-->>Crypto: payload bytes
  Crypto-->>CLI: signature + signatureScheme
  CLI-->>D: 写回本地清单
  D->>CLI: emulator --registry local-registry.json
  CLI-->>Host: / 页面 iframe 嵌入真实宿主
  Host->>Kit: createFederationApp + verifyPlugin()
  Note right of Host: 用 .env.local 开发公钥验签<br/>非法 admission-v1 拒载
```

**图内方法说明（本图全部函数 / 方法）**

| 方法 | 做什么 |
| --- | --- |
| `generateDevKeyPair()` | 生成 ECDSA P-256 本地开发密钥对 |
| `assertDevKeyPath()` | 阻止 CLI 读写生产私钥 |
| `signDescriptor()` | 调用 kit 的 admissionPayload 并按 admission-v1 签名 |
| `admissionPayload()` | kit 的稳定序列化授权字段白名单，宿主验签与 CLI 签名共用 |
| `runEmulator()` | 托管清单目录并提供 iframe 宿主壳 |
| `verifyPlugin()` | 宿主侧强制验签，缺少合法 admission-v1 签名即拒载 |

**读图要点**：

- 开发流程典型顺序为 `init → 填 local-registry.json → sign → types → emulator`，同时启动宿主 Vite 与插件 Vite。
- `admission-v1` 签名口径由 kit 统一提供，CLI 不另造序列化逻辑。

## 5. 完整实现代码（逐行中文注释）

> **快照边界**：§5.1–§5.11 收录的是 2026-12-29 首版四命令实现。2026-12-31 后 §5.1（`index.ts` 的 `printHelp` 已加 `create` / `check`，并新增 `parseCreateArgs`）、§5.3（`init.ts` 新增 `initDevEnvironment`，`HOST_TEMPLATE` / `SHADCN_APP_TEMPLATE` 已改用新 API）、§5.6（`emulator` 默认端口以源码 `--port` 缺省为准）、§5.8–§5.11（`apps/federation-demo` 已删除）已与当前源码不一致；最新实现以 **§7** 与 [CLI模板与通信演示.md](./CLI模板与通信演示.md) 为准。

### 5.1 CLI 入口与参数解析 🆕

源码路径：`packages/federation-cli/src/index.ts`

```typescript
#!/usr/bin/env node
// 对应 §14.3。federation-cli 入口：init / sign / types / emulator
import { runEmulator } from './commands/emulator';
// 引入 runInit：初始化开发密钥、模板文件与 .env.local
import { runInit } from './commands/init';
// 引入 runSign：按 admission-v1 给本地清单签名或 --check 验签
import { runSign } from './commands/sign';
// 引入 runTypes：从清单与扩展点声明生成类型化声明文件
import { runTypes } from './commands/types';

// 解析命令行参数为键值表与布尔标记集合
function parseArgs(argv: string[]): {
// flags 字段：声明本模块的稳定契约字段，便于调用方按名读写
	flags: Record<string, string>;
// bools 字段：声明本模块的稳定契约字段，便于调用方按名读写
	bools: Set<string>;
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} {
	// 有值参数表
	const flags: Record<string, string> = {};
	// 布尔开关集合
	const bools = new Set<string>();
	// 逐项扫描 argv
	for (let i = 0; i < argv.length; i++) {
		// 取当前 token
		const token = argv[i];
		// 非 -- 开头跳过
		if (!token.startsWith('--')) continue;
		// 下一个 token 是值则记录，否则记为布尔开关
		const next = argv[i + 1];
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (next && !next.startsWith('--')) {
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			flags[token] = next;
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			i++;
// 条件不满足时走兜底分支，保证所有输入都有确定行为
		} else {
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			bools.add(token);
		}
	}
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return { flags, bools };
}

// 打印用法说明
function printHelp(): void {
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	console.log(`federation-cli — 声明式微前端宿主开发工具

用法:
  federation-cli init [--template minimal|shadcn-vite] [--cwd <dir>]
                                                       生成开发密钥、宿主/插件模板并写入 .env.local
  federation-cli sign   --registry <json> [--key <pem>] [--check]
  federation-cli types  --registry <json> [--out <d.ts>] [--points <json>]
  federation-cli emulator --registry <json> [--port 4173] [--host-app http://127.0.0.1:9013/]

安全策略: sign 只接受 .federation/ 下的开发私钥，生产私钥不得进入 CLI。
`);
}

// 命令分发入口
async function main(): Promise<void> {
	// 解析命令名与参数
	const [command, ...rest] = process.argv.slice(2);
	// 解析参数
	const { flags, bools } = parseArgs(rest);
	// 无命令或 help 打印帮助
	if (
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		!command ||
// command 字段：声明本模块的稳定契约字段，便于调用方按名读写
		command === '--help' ||
// command 字段：声明本模块的稳定契约字段，便于调用方按名读写
		command === '-h' ||
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		bools.has('--help')
	)
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return printHelp();
	// 分支执行具体命令
	switch (command) {
		// 初始化开发密钥
		case 'init':
// 返回结果给调用方，保证上层能据此继续编排或渲染
			return runInit(flags['--cwd'], flags['--template']);
		// 签名或校验本地清单
		case 'sign':
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
			if (!flags['--registry']) throw new Error('sign 需要 --registry <json>');
// 返回结果给调用方，保证上层能据此继续编排或渲染
			return runSign({
// registry 字段：声明本模块的稳定契约字段，便于调用方按名读写
				registry: flags['--registry'],
// key 字段：声明本模块的稳定契约字段，便于调用方按名读写
				key: flags['--key'],
// publicKey 字段：声明本模块的稳定契约字段，便于调用方按名读写
				publicKey: flags['--public-key'],
// check 字段：声明本模块的稳定契约字段，便于调用方按名读写
				check: bools.has('--check'),
			});
		// 生成类型声明
		case 'types':
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
			if (!flags['--registry']) throw new Error('types 需要 --registry <json>');
// 返回结果给调用方，保证上层能据此继续编排或渲染
			return runTypes({
// registry 字段：声明本模块的稳定契约字段，便于调用方按名读写
				registry: flags['--registry'],
// out 字段：声明本模块的稳定契约字段，便于调用方按名读写
				out: flags['--out'],
// points 字段：声明本模块的稳定契约字段，便于调用方按名读写
				points: flags['--points'],
			});
		// 本地清单模拟服务
		case 'emulator':
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
			if (!flags['--registry'])
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				throw new Error('emulator 需要 --registry <json>');
// 返回结果给调用方，保证上层能据此继续编排或渲染
			return runEmulator({
// registry 字段：声明本模块的稳定契约字段，便于调用方按名读写
				registry: flags['--registry'],
// port 字段：声明本模块的稳定契约字段，便于调用方按名读写
				port: flags['--port'] ? Number(flags['--port']) : undefined,
// host 字段：声明本模块的稳定契约字段，便于调用方按名读写
				host: flags['--host'],
// hostApp 字段：声明本模块的稳定契约字段，便于调用方按名读写
				hostApp: flags['--host-app'],
			});
		// 未知命令
		default:
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			throw new Error(
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				`未知命令 ${command}；运行 federation-cli --help 查看用法`,
			);
	}
}

// 顶层异常捕获，统一非零退出
main().catch((error) => {
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	console.error(error instanceof Error ? error.message : String(error));
// 在 5.1 CLI 入口与参数解析 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	process.exitCode = 1;
});
```

### 5.2 开发密钥与 admission-v1 签名工具 🆕

源码路径：`packages/federation-cli/src/crypto.ts`

```typescript
// 对应 §14.3。CLI 签名工具：与 kit 的 admissionPayload 唯一口径完全对齐
import path from 'node:path';
// 引入 ADMISSION_SCHEME：供本模块复用既有实现，避免重复维护
import { ADMISSION_SCHEME, admissionPayload } from '@dnhyxc-ai/federation-kit';

// 开发密钥固定落在项目根 .federation/ 下，禁止 CLI 接触生产私钥
export const DEV_KEY_DIR = '.federation';
// 导出 const：供子路径或宿主按统一契约消费
export const DEV_PRIVATE_KEY = path.join(DEV_KEY_DIR, 'dev-private.pem');
// 导出 const：供子路径或宿主按统一契约消费
export const DEV_PUBLIC_KEY = path.join(DEV_KEY_DIR, 'dev-public.pem');

// 拷到独立 ArrayBuffer：TS 5.9+/6 的 BufferSource 只接受 ArrayBuffer 视图，不接受 ArrayBufferLike
function toCryptoBytes(
// bytes 字段：声明本模块的稳定契约字段，便于调用方按名读写
	bytes: Uint8Array<ArrayBufferLike> | ArrayBuffer,
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): Uint8Array<ArrayBuffer> {
	// ArrayBuffer 直接包一层视图，其底层即为 ArrayBuffer
	const view = bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes;
	// 按原长度新建，底层一定是 ArrayBuffer 而非 SharedArrayBuffer
	const copy = new Uint8Array(view.byteLength);
	// 拷贝密钥或签名字节，避免沿用 Buffer 池或共享内存里的底层缓冲
	copy.set(view);
	// 返回可直接交给 subtle.importKey / sign / verify 的视图
	return copy;
}

// 把 PEM 文本转成 WebCrypto 所需的 DER 字节，显式收窄为 ArrayBuffer 视图
export function pemToDer(pem: string): Uint8Array<ArrayBuffer> {
	// 去掉 PEM 头尾与所有空白字符
	const body = pem
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.replace(/-----BEGIN [A-Z ]+-----/g, '')
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.replace(/-----END [A-Z ]+-----/g, '')
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.replace(/\s+/g, '');
	// base64 解码并拷贝到独立 ArrayBuffer 视图
	return toCryptoBytes(Uint8Array.from(Buffer.from(body, 'base64')));
}

// 把 DER 字节转回标准 PEM 文本，同时兼容 ArrayBuffer 与任意 Uint8Array 视图
export function derToPem(
// der 字段：声明本模块的稳定契约字段，便于调用方按名读写
	der: ArrayBuffer | Uint8Array<ArrayBufferLike>,
// label 字段：声明本模块的稳定契约字段，便于调用方按名读写
	label: string,
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): string {
	// 统一归一化为独立 ArrayBuffer 视图后再编码
	const bytes = toCryptoBytes(der);
	// 每 64 字符折行，符合常规 PEM 格式
	const body =
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		Buffer.from(bytes)
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			.toString('base64')
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			.match(/.{1,64}/g)
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			?.join('\n') ?? '';
	// 拼接头尾
	return `-----BEGIN ${label}-----\n${body}\n-----END ${label}-----\n`;
}

// 生成 ECDSA P-256 开发密钥对，返回 PKCS8 私钥与 SPKI 公钥 PEM
export async function generateDevKeyPair(): Promise<{
// privatePem 字段：声明本模块的稳定契约字段，便于调用方按名读写
	privatePem: string;
// publicPem 字段：声明本模块的稳定契约字段，便于调用方按名读写
	publicPem: string;
// publicBase64 字段：声明本模块的稳定契约字段，便于调用方按名读写
	publicBase64: string;
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
}> {
	// WebCrypto 生成 P-256 签名密钥对，私钥不可导出以外的用途
	const pair = await globalThis.crypto.subtle.generateKey(
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		{ name: 'ECDSA', namedCurve: 'P-256' },
// 引入/导出 true，保持 5.2 开发密钥与 admission-v1 签名工具 🆕 与内核的类型和调用口径一致
		true,
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		['sign', 'verify'],
	);
	// 导出 PKCS8 格式私钥供本地开发签名
	const priv = await globalThis.crypto.subtle.exportKey(
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'pkcs8',
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		pair.privateKey,
	);
	// 导出 SPKI 格式公钥供宿主前端验签
	const pub = await globalThis.crypto.subtle.exportKey('spki', pair.publicKey);
	// 公钥 base64 形式直接写入宿主环境变量
	const publicBase64 = Buffer.from(pub).toString('base64');
	// 返回两份 PEM 与内联公钥
	return {
// privatePem 字段：声明本模块的稳定契约字段，便于调用方按名读写
		privatePem: derToPem(priv, 'PRIVATE KEY'),
// publicPem 字段：声明本模块的稳定契约字段，便于调用方按名读写
		publicPem: derToPem(pub, 'PUBLIC KEY'),
// 引入/导出 publicBase64，保持 5.2 开发密钥与 admission-v1 签名工具 🆕 与内核的类型和调用口径一致
		publicBase64,
	};
}

// 导入 PKCS8 私钥，仅用于签名
export async function importPrivateKey(privatePem: string): Promise<CryptoKey> {
	// 按 P-256 规范导入 DER
	return globalThis.crypto.subtle.importKey(
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'pkcs8',
// 调用 toCryptoBytes()：执行对应的内核或工具能力，完成本步骤职责
		toCryptoBytes(pemToDer(privatePem)),
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		{ name: 'ECDSA', namedCurve: 'P-256' },
// 引入/导出 false，保持 5.2 开发密钥与 admission-v1 签名工具 🆕 与内核的类型和调用口径一致
		false,
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		['sign'],
	);
}

// 导入 SPKI 公钥，仅用于验签
export async function importPublicKey(
// publicPemOrBase64 字段：声明本模块的稳定契约字段，便于调用方按名读写
	publicPemOrBase64: string,
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): Promise<CryptoKey> {
	// 兼容 PEM 与内联 base64 两种公钥形态
	const der = publicPemOrBase64.includes('-----BEGIN')
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		? pemToDer(publicPemOrBase64)
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		: Uint8Array.from(Buffer.from(publicPemOrBase64.trim(), 'base64'));
	// 按 P-256 规范导入 DER
	return globalThis.crypto.subtle.importKey(
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'spki',
// 调用 toCryptoBytes()：执行对应的内核或工具能力，完成本步骤职责
		toCryptoBytes(der),
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		{ name: 'ECDSA', namedCurve: 'P-256' },
// 引入/导出 false，保持 5.2 开发密钥与 admission-v1 签名工具 🆕 与内核的类型和调用口径一致
		false,
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		['verify'],
	);
}

// 对描述符的准入契约产出 base64 ECDSA 签名
export async function signDescriptor(
// key 字段：声明本模块的稳定契约字段，便于调用方按名读写
	key: CryptoKey,
// descriptor 字段：声明本模块的稳定契约字段，便于调用方按名读写
	descriptor: Record<string, unknown>,
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): Promise<string> {
	// 直接复用 kit 的 admissionPayload，禁止在 CLI 里复制契约逻辑
	const payload = admissionPayload(descriptor);
	// ECDSA P-256 / SHA-256 与现网后端、离线脚本一致
	const sig = await globalThis.crypto.subtle.sign(
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		{ name: 'ECDSA', hash: 'SHA-256' },
// 引入/导出 key，保持 5.2 开发密钥与 admission-v1 签名工具 🆕 与内核的类型和调用口径一致
		key,
// 调用 toCryptoBytes()：执行对应的内核或工具能力，完成本步骤职责
		toCryptoBytes(new TextEncoder().encode(payload)),
	);
	// 返回 base64 文本写入清单
	return Buffer.from(sig).toString('base64');
}

// 校验描述符签名是否有效
export async function verifyDescriptor(
// key 字段：声明本模块的稳定契约字段，便于调用方按名读写
	key: CryptoKey,
// descriptor 字段：声明本模块的稳定契约字段，便于调用方按名读写
	descriptor: Record<string, unknown>,
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): Promise<boolean> {
	// 缺少签名或方案不符直接判无效
	if (
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		descriptor.signatureScheme !== ADMISSION_SCHEME ||
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		typeof descriptor.signature !== 'string'
	)
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return false;
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	try {
		// 复用同一 payload 口径
		const payload = admissionPayload(descriptor);
		// 验签失败返回 false，不抛异常
		return await globalThis.crypto.subtle.verify(
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			{ name: 'ECDSA', hash: 'SHA-256' },
// 引入/导出 key，保持 5.2 开发密钥与 admission-v1 签名工具 🆕 与内核的类型和调用口径一致
			key,
// 调用 toCryptoBytes()：执行对应的内核或工具能力，完成本步骤职责
			toCryptoBytes(
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				Uint8Array.from(Buffer.from(descriptor.signature, 'base64')),
			),
// 调用 toCryptoBytes()：执行对应的内核或工具能力，完成本步骤职责
			toCryptoBytes(new TextEncoder().encode(payload)),
		);
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	} catch {
		// 非法 base64 视为验签失败
		return false;
	}
}

// 拒绝任何指向生产签名目录或环境变量的私钥路径
export function assertDevKeyPath(keyPath: string): void {
	// 解析为绝对路径便于检查
	const abs = path.resolve(keyPath);
	// 生产私钥目录特征：uploads/remotes/.signing 或 plugin-registry-private.pem
	const forbidden =
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		abs.includes(`${path.sep}.signing${path.sep}`) ||
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		path.basename(abs).startsWith('plugin-registry-private');
	// 命中生产特征立即拒绝
	if (forbidden)
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		throw new Error(
// 在 5.2 开发密钥与 admission-v1 签名工具 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			`[federation-cli] 拒绝使用生产私钥 ${abs}；本地开发请使用 --key ${DEV_PRIVATE_KEY}`,
		);
}
```

### 5.3 init 命令与模板 🆕（2026-12-29 基线）

> 历史基线：下方 `HOST_TEMPLATE` / `PLUGIN_TEMPLATE` / `SHADCN_APP_TEMPLATE` / `SHADCN_HOST_TEMPLATE` 为 2026-12-29 模板快照，含多入口子路径 `@dnhyxc-ai/federation-kit/core|react|preset`、`<FederationApp>` / `<ExtensionSlot>`、`setup(api)` 与 `defineHostApp`。现行模板由同事更新为 kit 根入口 + `FederationAppProvider` / `PointSlot` + `activate(api)` / `deactivate()`，以 [CLI模板与通信演示.md](./CLI模板与通信演示.md) 与 `packages/federation-cli/templates/**` 为准。

源码路径：`packages/federation-cli/src/commands/init.ts`

```typescript
// 对应 §14.3 / M4.1。init：生成开发密钥、宿主模板、插件模板，并写入 registryUrl 与公钥
import { mkdir, readFile, writeFile } from 'node:fs/promises';
// 引入 path：供本模块复用既有实现，避免重复维护
import path from 'node:path';
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
import {
// 引入/导出 DEV_KEY_DIR，保持 5.3 init 命令与模板 🆕 与内核的类型和调用口径一致
	DEV_KEY_DIR,
// 引入/导出 DEV_PRIVATE_KEY，保持 5.3 init 命令与模板 🆕 与内核的类型和调用口径一致
	DEV_PRIVATE_KEY,
// 引入/导出 DEV_PUBLIC_KEY，保持 5.3 init 命令与模板 🆕 与内核的类型和调用口径一致
	DEV_PUBLIC_KEY,
// generateDevKeyPair：生成 ECDSA P-256 开发密钥对，仅用于本地调试
	generateDevKeyPair,
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from '../crypto';

// writeIfMissing()：封装本模块的一段单一职责逻辑，供上层编排调用
async function writeIfMissing(
// filePath 字段：声明本模块的稳定契约字段，便于调用方按名读写
	filePath: string,
// contents 字段：声明本模块的稳定契约字段，便于调用方按名读写
	contents: string,
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): Promise<boolean> {
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	try {
// 等待异步操作完成后再继续，保证状态写入顺序确定
		await readFile(filePath);
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return false;
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	} catch {
// 等待异步操作完成后再继续，保证状态写入顺序确定
		await mkdir(path.dirname(filePath), { recursive: true });
// 等待异步操作完成后再继续，保证状态写入顺序确定
		await writeFile(filePath, contents);
// 返回结果给调用方，保证上层能据此继续编排或渲染
		return true;
	}
}

// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
const HOST_TEMPLATE = `// 对应 AC1。最小宿主：createFederationApp + FederationApp + ExtensionSlot
import { createFederationApp, defineExtensionPoint } from '@dnhyxc-ai/federation-kit/core';
import { ExtensionSlot, FederationApp } from '@dnhyxc-ai/federation-kit/react';
import { presetReact } from '@dnhyxc-ai/federation-kit/preset';
import { createRoot } from 'react-dom/client';
import { Outlet } from 'react-router';

const demoPoint = defineExtensionPoint({
	id: 'demo.read',
	slots: [
		{ name: 'toolbar', kind: 'toolbar' },
		{ name: 'drawer', kind: 'drawer' },
	],
	contextKeys: ['bookId'],
});

const app = createFederationApp({
	hostApiVersion: '1.0.0',
	signaturePublicKey: import.meta.env.VITE_FEDERATION_SIGNATURE_PUBLIC_KEY,
	registryUrl: import.meta.env.VITE_FEDERATION_REGISTRY_URL,
	preset: [presetReact()],
	extensions: { definitions: [demoPoint] },
});

function HostPage() {
	return (
		<main>
			<h1>Federation Host</h1>
			<ExtensionSlot pointId="demo.read" slot="toolbar" context={{ bookId: 'demo' }} />
		</main>
	);
}

createRoot(document.getElementById('root')!).render(
	<FederationApp
		app={app}
		baseRoutes={[{ element: <Outlet />, children: [{ index: true, element: <HostPage /> }] }]}
	/>,
);
`;

// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
const PLUGIN_TEMPLATE = `// 对应 AC3。最小插件：setup(api) 注册扩展点贡献，同时保留 default 组件兼容存量协议
import type { HostBridgeProps } from '@dnhyxc-ai/federation-kit';

export function setup(api: HostBridgeProps['api']) {
	api.registerExtension?.({
		pointId: 'demo.read',
		slot: 'toolbar',
	});
}

export default function Plugin({ api }: HostBridgeProps) {
	return <div>plugin ready: {api.locale}</div>;
}
`;

// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
const REGISTRY_TEMPLATE = `{
	"updatedAt": "2026-12-28T00:00:00.000Z",
	"plugins": []
}
`;

// shadcn-vite 模板：宿主接入只需「Vite 插件 + src/federation.ts + <FederationApp>」三处
const SHADCN_APP_TEMPLATE = `// 极简宿主接入：使用 defineHostApp + presetShadcn 收口全部默认装配
import { defineExtensionPoint } from '@dnhyxc-ai/federation-kit/core';
import {
	createShadcnToastCapability,
	defineHostApp,
	presetShadcn,
} from '@dnhyxc-ai/federation-kit/preset';
import { toast } from 'sonner';

// 宿主声明的扩展点闭集，与 local-registry.json 的 host.surface / host.slot 对齐
export const demoPoint = defineExtensionPoint({
	id: 'demo.read',
	slots: [
		{ name: 'toolbar', kind: 'toolbar' },
		{ name: 'drawer', kind: 'drawer' },
	],
	contextKeys: ['bookId'],
});

// 全局唯一宿主句柄：公钥与清单地址由 federation-cli init 写入 .env.local
export const federationApp = defineHostApp({
	hostApiVersion: '1.0.0',
	signaturePublicKey: import.meta.env.VITE_FEDERATION_SIGNATURE_PUBLIC_KEY,
	registryUrl: import.meta.env.VITE_FEDERATION_REGISTRY_URL,
	preset: [presetShadcn({ toast: createShadcnToastCapability(toast) })],
	extensions: { definitions: [demoPoint] },
});
`;

// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
const SHADCN_HOST_TEMPLATE = `// 宿主根挂载：<FederationApp> 托管启动、动态路由与 Context
import { ExtensionSlot, FederationApp } from '@dnhyxc-ai/federation-kit/react';
import { createRoot } from 'react-dom/client';
import { Outlet } from 'react-router';
import { federationApp } from '../src/federation';

function HostPage() {
	return (
		<main className="p-6 text-foreground">
			<h1 className="text-lg font-medium">Federation Host</h1>
			<ExtensionSlot
				pointId="demo.read"
				slot="toolbar"
				context={{ bookId: 'demo' }}
			/>
		</main>
	);
}

createRoot(document.getElementById('root')!).render(
	<FederationApp
		app={federationApp}
		baseRoutes={[
			{ element: <Outlet />, children: [{ index: true, element: <HostPage /> }] },
		]}
	/>,
);
`;

// Vite 配置片段：把 federation() 合入项目 vite.config.ts，并保证 React 单例
const SHADCN_VITE_SNIPPET = `// 把以下片段合入你的 vite.config.ts（react + tailwindcss + federation 插件顺序）
import { federation } from '@module-federation/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		react(),
		tailwindcss(),
		federation({
			name: 'host',
			filename: 'remoteEntry.js',
			remotes: {},
			shared: {
				react: { singleton: true, requiredVersion: '^19.1.0' },
				'react-dom': { singleton: true, requiredVersion: '^19.1.0' },
			},
			hostInitInjectLocation: 'entry',
			dts: false,
		}),
	],
	resolve: { dedupe: ['react', 'react-dom', 'react-router'] },
	optimizeDeps: {
		exclude: [
			'react',
			'react/jsx-runtime',
			'react/jsx-dev-runtime',
			'react-dom',
			'react-dom/client',
		],
	},
});
`;

// 在指定宿主目录初始化本地开发签名环境与脚手架
export async function runInit(
// cwd 字段：声明本模块的稳定契约字段，便于调用方按名读写
	cwd = process.cwd(),
// template 字段：声明本模块的稳定契约字段，便于调用方按名读写
	template = 'minimal',
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): Promise<void> {
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (template !== 'minimal' && template !== 'shadcn-vite') {
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		throw new Error(
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			`[federation-cli] 未知模板 ${template}；可选 minimal / shadcn-vite`,
		);
	}
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const isShadcn = template === 'shadcn-vite';
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const keyDir = path.join(cwd, DEV_KEY_DIR);
// 等待异步操作完成后再继续，保证状态写入顺序确定
	await mkdir(keyDir, { recursive: true });
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const pair = await generateDevKeyPair();
// 等待异步操作完成后再继续，保证状态写入顺序确定
	await writeFile(path.join(keyDir, 'dev-private.pem'), pair.privatePem, {
// mode 字段：声明本模块的稳定契约字段，便于调用方按名读写
		mode: 0o600,
	});
// 等待异步操作完成后再继续，保证状态写入顺序确定
	await writeFile(path.join(keyDir, 'dev-public.pem'), pair.publicPem);

// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const envPath = path.join(cwd, '.env.local');
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	let env = '';
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	try {
// env 字段：声明本模块的稳定契约字段，便于调用方按名读写
		env = await readFile(envPath, 'utf8');
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	} catch {
// env 字段：声明本模块的稳定契约字段，便于调用方按名读写
		env = '';
	}
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const envKey = 'VITE_FEDERATION_SIGNATURE_PUBLIC_KEY';
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const registryKey = 'VITE_FEDERATION_REGISTRY_URL';
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const lines = env
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.split('\n')
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.filter(
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			(line) =>
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				!line.startsWith(`${envKey}=`) && !line.startsWith(`${registryKey}=`),
		);
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const nextEnv =
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		`${lines.join('\n').replace(/\n+$/, '')}\n${envKey}=${pair.publicBase64}\n${registryKey}=http://127.0.0.1:4173/local-registry.json\n`.trimStart();
// 等待异步操作完成后再继续，保证状态写入顺序确定
	await writeFile(envPath, nextEnv);

// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const ignorePath = path.join(cwd, '.gitignore');
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	let ignore = '';
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	try {
// ignore 字段：声明本模块的稳定契约字段，便于调用方按名读写
		ignore = await readFile(ignorePath, 'utf8');
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	} catch {
// ignore 字段：声明本模块的稳定契约字段，便于调用方按名读写
		ignore = '';
	}
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (!ignore.split('\n').some((line) => line.trim() === `${DEV_KEY_DIR}/`)) {
// 等待异步操作完成后再继续，保证状态写入顺序确定
		await writeFile(
// 引入/导出 ignorePath，保持 5.3 init 命令与模板 🆕 与内核的类型和调用口径一致
			ignorePath,
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			`${ignore.replace(/\n+$/, '')}\n${DEV_KEY_DIR}/\n`.trimStart(),
		);
	}

// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const wroteHost = await writeIfMissing(
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		path.join(cwd, 'federation/host.tsx'),
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		isShadcn ? SHADCN_HOST_TEMPLATE : HOST_TEMPLATE,
	);
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const wrotePlugin = await writeIfMissing(
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		path.join(cwd, 'federation/plugin.tsx'),
// 引入/导出 PLUGIN_TEMPLATE，保持 5.3 init 命令与模板 🆕 与内核的类型和调用口径一致
		PLUGIN_TEMPLATE,
	);
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const wroteRegistry = await writeIfMissing(
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		path.join(cwd, 'local-registry.json'),
// 引入/导出 REGISTRY_TEMPLATE，保持 5.3 init 命令与模板 🆕 与内核的类型和调用口径一致
		REGISTRY_TEMPLATE,
	);
	// shadcn-vite 模板：额外生成极简宿主配置与 Vite 配置片段
	const wroteApp =
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		isShadcn &&
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		(await writeIfMissing(
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			path.join(cwd, 'src/federation.ts'),
// 引入/导出 SHADCN_APP_TEMPLATE，保持 5.3 init 命令与模板 🆕 与内核的类型和调用口径一致
			SHADCN_APP_TEMPLATE,
		));
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const wroteViteSnippet =
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		isShadcn &&
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		(await writeIfMissing(
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			path.join(cwd, 'federation/vite.config.snippet.ts'),
// 引入/导出 SHADCN_VITE_SNIPPET，保持 5.3 init 命令与模板 🆕 与内核的类型和调用口径一致
			SHADCN_VITE_SNIPPET,
		));

// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	console.log(`init ok: 开发密钥已写入 ${DEV_PRIVATE_KEY} / ${DEV_PUBLIC_KEY}`);
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	console.log(
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		`init ok: 开发公钥已写入 .env.local 的 ${envKey}；已从 .gitignore 排除 ${DEV_KEY_DIR}/`,
	);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (wroteHost) console.log('init ok: 已生成 federation/host.tsx');
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (wrotePlugin) console.log('init ok: 已生成 federation/plugin.tsx');
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (wroteRegistry) console.log('init ok: 已生成 local-registry.json');
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (wroteApp)
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		console.log('init ok: 已生成 src/federation.ts（defineHostApp 门面）');
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (wroteViteSnippet)
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		console.log('init ok: 已生成 federation/vite.config.snippet.ts');
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
	if (isShadcn) {
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		console.log(
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'next: 安装 @dnhyxc-ai/federation-kit @module-federation/vite @module-federation/enhanced sonner react-router',
		);
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		console.log(
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'next: 把 federation/vite.config.snippet.ts 合入 vite.config.ts，并让入口指向 federation/host.tsx',
		);
	}
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	console.log('next: federation-cli sign --registry local-registry.json');
// 在 5.3 init 命令与模板 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	console.log('next: federation-cli emulator --registry local-registry.json');
}
```

### 5.4 sign 命令 🆕

源码路径：`packages/federation-cli/src/commands/sign.ts`

```typescript
// 对应 §14.3。sign：用开发私钥按 admission-v1 契约签本地清单，禁止接触生产私钥
import { readFile, writeFile } from 'node:fs/promises';
// 引入 path：供本模块复用既有实现，避免重复维护
import path from 'node:path';
// 引入 ADMISSION_SCHEME：供本模块复用既有实现，避免重复维护
import { ADMISSION_SCHEME } from '@dnhyxc-ai/federation-kit';
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
import {
// assertDevKeyPath：拒绝 CLI 接触生产私钥目录
	assertDevKeyPath,
// 引入/导出 DEV_PRIVATE_KEY，保持 5.4 sign 命令 🆕 与内核的类型和调用口径一致
	DEV_PRIVATE_KEY,
// 引入/导出 DEV_PUBLIC_KEY，保持 5.4 sign 命令 🆕 与内核的类型和调用口径一致
	DEV_PUBLIC_KEY,
// 引入/导出 importPrivateKey，保持 5.4 sign 命令 🆕 与内核的类型和调用口径一致
	importPrivateKey,
// 引入/导出 importPublicKey，保持 5.4 sign 命令 🆕 与内核的类型和调用口径一致
	importPublicKey,
// signDescriptor：按 admission-v1 稳定序列化契约并用开发私钥签名
	signDescriptor,
// verifyDescriptor：用开发公钥验签以确认 CLI 签名有效
	verifyDescriptor,
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from '../crypto';

// 把 signature / signatureScheme 固定插在 trust 前，与现网离线脚本字段顺序一致
function withAdmissionFields(
// plugin 字段：声明本模块的稳定契约字段，便于调用方按名读写
	plugin: Record<string, unknown>,
// signature 字段：声明本模块的稳定契约字段，便于调用方按名读写
	signature: string,
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): Record<string, unknown> {
	// 逐字段重建，先移除旧的签名相关字段
	const out: Record<string, unknown> = {};
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const [key, value] of Object.entries(plugin)) {
		// 跳过旧签名，稍后统一写入
		if (key === 'signature' || key === 'signatureScheme') continue;
		// 在 trust 前插入新签名与方案
		if (key === 'trust') {
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			out.signature = signature;
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			out.signatureScheme = ADMISSION_SCHEME;
		}
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		out[key] = value;
	}
	// 描述符没有 trust 字段时补在末尾
	if (!('signature' in out)) {
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		out.signature = signature;
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		out.signatureScheme = ADMISSION_SCHEME;
	}
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return out;
}

// 签名或校验本地开发清单
export async function runSign(opts: {
// registry 字段：声明本模块的稳定契约字段，便于调用方按名读写
	registry: string;
// key 字段：声明本模块的稳定契约字段，便于调用方按名读写
	key?: string;
// publicKey 字段：声明本模块的稳定契约字段，便于调用方按名读写
	publicKey?: string;
// check 字段：声明本模块的稳定契约字段，便于调用方按名读写
	check?: boolean;
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
}): Promise<void> {
	// 相对路径以当前工作目录解析
	const registryPath = path.resolve(opts.registry);
	// 读取清单 JSON
	const raw = await readFile(registryPath, 'utf8');
	// 解析为带.plugins 的结构
	const data = JSON.parse(raw) as {
// plugins 字段：声明本模块的稳定契约字段，便于调用方按名读写
		plugins: Record<string, unknown>[];
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		[k: string]: unknown;
	};
	// 仅校验模式：用开发公钥逐条验签，不改磁盘
	if (opts.check) {
		// 默认读开发公钥
		const pubPath = path.resolve(opts.publicKey ?? DEV_PUBLIC_KEY);
		// 公钥同样拒绝生产路径
		assertDevKeyPath(pubPath);
		// 导入公钥
		const verifier = await importPublicKey(await readFile(pubPath, 'utf8'));
		// 逐条校验准入契约
		const problems: string[] = [];
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
		for (const plugin of data.plugins) {
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
			if (!(await verifyDescriptor(verifier, plugin)))
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				problems.push(`${String(plugin.id)}: 准入契约签名无效或缺失`);
		}
		// 有问题时以非零码退出，便于 CI 拦截
		if (problems.length) {
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
			for (const p of problems) console.error(`FAIL  ${p}`);
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			process.exitCode = 1;
// 引入/导出 return，保持 5.4 sign 命令 🆕 与内核的类型和调用口径一致
			return;
		}
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		console.log(
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			`OK  ${data.plugins.length} plugins: 开发清单准入契约签名均有效`,
		);
// 引入/导出 return，保持 5.4 sign 命令 🆕 与内核的类型和调用口径一致
		return;
	}
	// 签名模式：只允许开发私钥路径
	const keyPath = path.resolve(opts.key ?? DEV_PRIVATE_KEY);
// 调用 assertDevKeyPath()：拒绝 CLI 接触生产私钥目录
	assertDevKeyPath(keyPath);
	// 导入开发私钥
	const signer = await importPrivateKey(await readFile(keyPath, 'utf8'));
	// 签名后写回清单，保持原缩进风格
	const nextPlugins = [];
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const plugin of data.plugins) {
		// 复用 kit 唯一 payload 口径；先按待签字段计算
		const signature = await signDescriptor(signer, plugin);
		// 写回签名与方案标识
		nextPlugins.push(withAdmissionFields(plugin, signature));
	}
	// 保持 tab 缩进与现网清单一致
	const text = `${JSON.stringify({ ...data, plugins: nextPlugins }, null, '\t')}\n`;
	// 内容无变化则不触碰 mtime
	if (text !== raw) await writeFile(registryPath, text, 'utf8');
// 在 5.4 sign 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	console.log(`signed ${nextPlugins.length} plugins -> ${registryPath}`);
}
```

### 5.5 types 命令 🆕

源码路径：`packages/federation-cli/src/commands/types.ts`

```typescript
// 对应 §14.3 / M4.2。types：从本地清单与扩展点声明生成类型化 HostApi / ExtensionPoints / 插件联合类型
import { readFile, writeFile } from 'node:fs/promises';
// 引入 path：供本模块复用既有实现，避免重复维护
import path from 'node:path';

// 把字符串数组转成 TS 字面量联合；空集合回退给定兜底
function unionOf(values: string[], empty = 'string'): string {
	// 去重并按字典序排序，保证生成结果稳定
	const unique = [...new Set(values.filter(Boolean))].sort();
	// 空集合保留兜底类型，避免 never 让宿主无法编译
	if (unique.length === 0) return empty;
	// 逐项转义后生成联合类型
	return unique.map((v) => JSON.stringify(v)).join(' | ');
}

// 声明文件里合法的扩展点点位输入形状
type PointInput = {
	// 点 id
	id: string;
	// 槽闭集，允许字符串或带 name 的对象
	slots?: Array<string | { name?: string }>;
	// 下发给插件的上下文白名单字段
	contextKeys?: string[];
	// 宿主命令白名单
	commands?: string[];
};

// 从注册表描述符推导扩展点：host.surface 为点 id，host.slot 为槽名
function derivePointsFromRegistry(
// plugins 字段：声明本模块的稳定契约字段，便于调用方按名读写
	plugins: Array<{ host?: { surface?: string; slot?: string } }>,
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): PointInput[] {
	// 按 surface 聚合槽闭集
	const grouped = new Map<string, Set<string>>();
// 调用 for()：执行对应的内核或工具能力，完成本步骤职责
	for (const plugin of plugins) {
		// 无 surface 的描述符不参与扩展点声明
		const surface = plugin.host?.surface;
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (!surface) continue;
		// 未声明 slot 时按兼容层默认 drawer 处理
		const slot = plugin.host?.slot || 'drawer';
		// 初始化槽集合
		let slots = grouped.get(surface);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (!slots) {
// slots 字段：声明本模块的稳定契约字段，便于调用方按名读写
			slots = new Set<string>();
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			grouped.set(surface, slots);
		}
		// 收集槽名
		slots.add(slot);
	}
	// 转成统一的点输入结构
	return [...grouped.entries()].map(([id, slots]) => ({
		// 点 id
		id,
		// 槽闭集
		slots: [...slots],
	}));
}

// 读取可选的扩展点声明文件；不存在或格式异常时回退注册表推导
async function readPoints(
// pointsPath 字段：声明本模块的稳定契约字段，便于调用方按名读写
	pointsPath: string | undefined,
// plugins 字段：声明本模块的稳定契约字段，便于调用方按名读写
	plugins: Array<{ host?: { surface?: string; slot?: string } }>,
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
): Promise<PointInput[]> {
	// 未指定扩展点文件时从清单推导
	if (!pointsPath) return derivePointsFromRegistry(plugins);
	// 读取 JSON；支持数组或 { points: [] }
	const raw = JSON.parse(await readFile(path.resolve(pointsPath), 'utf8')) as
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		| PointInput[]
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		| { points?: PointInput[] };
	// 归一化出点数组
	const points = Array.isArray(raw) ? raw : (raw.points ?? []);
	// 仅保留有 id 的合法项
	return points.filter((point) => point && typeof point.id === 'string');
}

// 提取点的槽名闭集
function slotNamesOf(point: PointInput): string[] {
	// 槽可以是字符串或对象
	return (point.slots ?? [])
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.map((slot) => (typeof slot === 'string' ? slot : (slot.name ?? '')))
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.filter(Boolean);
}

// 生成宿主类型声明文件
export async function runTypes(opts: {
	// 清单路径
	registry: string;
	// 输出 .d.ts 路径
	out?: string;
	// 可选扩展点声明 JSON；缺省从清单推导
	points?: string;
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
}): Promise<void> {
	// 读取清单
	const raw = await readFile(path.resolve(opts.registry), 'utf8');
	// 解析插件数组
	const data = JSON.parse(raw) as {
// plugins 字段：声明本模块的稳定契约字段，便于调用方按名读写
		plugins: Array<{
// id 字段：声明本模块的稳定契约字段，便于调用方按名读写
			id: string;
// host 字段：声明本模块的稳定契约字段，便于调用方按名读写
			host?: { surface?: string; slot?: string };
// permissions 字段：声明本模块的稳定契约字段，便于调用方按名读写
			permissions?: string[];
		}>;
	};
	// 收集插件 id、业务面、槽位与权限闭集
	const ids = data.plugins.map((p) => p.id);
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const surfaces = data.plugins
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.map((p) => p.host?.surface ?? '')
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		.filter(Boolean);
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const slots = data.plugins.map((p) => p.host?.slot ?? '').filter(Boolean);
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const permissions = data.plugins.flatMap((p) => p.permissions ?? []);
	// 读取或推导扩展点声明
	const points = await readPoints(opts.points, data.plugins);
	// 每个点一行接口成员，供 ExtensionPoints 映射使用
	const pointMembers = points.map((point) => {
		// 槽位联合
		const slotUnion = unionOf(slotNamesOf(point), 'never');
		// 上下文白名单联合
		const contextUnion = unionOf(point.contextKeys ?? [], 'never');
		// 命令白名单联合
		const commandUnion = unionOf(point.commands ?? [], 'never');
		// 输出带注释的点位定义
		return [
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			`  /** 扩展点 ${point.id} */`,
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			`  ${JSON.stringify(point.id)}: {`,
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			`    slots: ${slotUnion};`,
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			`    contextKeys: ${contextUnion};`,
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			`    commands: ${commandUnion};`,
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'  };',
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		].join('\n');
	});
	// 组装自动生成的类型声明，附来源与勿手改提示
	const content = [
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'// 由 federation-cli types 从清单自动生成，请勿手改',
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"import type { HostBridgeProps } from '@dnhyxc-ai/federation-kit';",
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'',
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		`export type FederationPluginId = ${unionOf(ids)};`,
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		`export type FederationSurface = ${unionOf(surfaces)};`,
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		`export type FederationSlot = ${unionOf(slots)};`,
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		`export type FederationPermission = ${unionOf(permissions)};`,
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'',
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'/** 宿主下发给插件的 API 契约，与 createHostBridge 输出同源 */',
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"export type HostApi = HostBridgeProps['api'];",
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'',
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'/** 扩展点声明表：点 id -> 槽位 / 上下文白名单 / 命令白名单 */',
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		pointMembers.length > 0
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			? `export interface ExtensionPoints {\n${pointMembers.join('\n')}\n}`
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			: 'export interface ExtensionPoints {}',
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'/** 合法扩展点点 id 联合 */',
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'export type ExtensionPointId = keyof ExtensionPoints;',
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'',
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	].join('\n');
	// 输出路径缺省为当前目录 federation.generated.d.ts
	const outPath = path.resolve(opts.out ?? 'federation.generated.d.ts');
// 等待异步操作完成后再继续，保证状态写入顺序确定
	await writeFile(outPath, content, 'utf8');
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	console.log(
// 在 5.5 types 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		`types ok: ${data.plugins.length} plugins, ${points.length} points -> ${outPath}`,
	);
}
```

### 5.6 emulator 命令 🆕

源码路径：`packages/federation-cli/src/commands/emulator.ts`

```typescript
// 对应 §14.3 / M4.3。emulator：托管清单、静态资源，并提供可打开的宿主壳页面

// 引入 readFile：供本模块复用既有实现，避免重复维护
import { readFile } from 'node:fs/promises';
// 引入 createServer：供本模块复用既有实现，避免重复维护
import { createServer } from 'node:http';
// 引入 path：供本模块复用既有实现，避免重复维护
import path from 'node:path';

// hostShellHtml()：封装本模块的一段单一职责逻辑，供上层编排调用
function hostShellHtml(registryName: string, hostApp: string): string {
// 返回结果给调用方，保证上层能据此继续编排或渲染
	return `<!doctype html>
<html lang="zh-CN">
<head>
	<meta charset="utf-8" />
	<title>federation emulator</title>
	<style>
		body { font-family: sans-serif; margin: 0; }
		header { padding: 16px 24px; border-bottom: 1px solid #e4e4e7; }
		code { background: #f4f4f5; padding: 2px 6px; }
		iframe { width: 100%; height: calc(100vh - 148px); border: 0; }
		ul { margin: 8px 24px 16px; }
	</style>
</head>
<body>
	<header>
	<h1>Federation emulator 宿主壳</h1>
	<p>清单：<code>${registryName}</code>。下方嵌入真实 React 宿主，插件对着这份清单热更新调试。</p>
	<p>宿主：<a href="${hostApp}" target="_blank" rel="noreferrer">${hostApp}</a>　本仓：<code>pnpm dev:federation-demo</code></p>
	</header>
	<iframe title="federation host" src="${hostApp}"></iframe>
	<ul id="plugins"></ul>
	<script>
		fetch(${JSON.stringify(registryName)})
			.then((res) => res.json())
			.then((data) => {
				const root = document.getElementById('plugins');
				for (const plugin of data.plugins || []) {
					const item = document.createElement('li');
					const link = document.createElement('a');
					link.href = plugin.entry || plugin.iframeUrl || '#';
					link.textContent = plugin.id + ' · ' + (plugin.routePath || '');
					item.appendChild(link);
					root.appendChild(item);
				}
			})
			.catch((error) => {
				document.getElementById('plugins').textContent = String(error);
			});
	</script>
</body>
</html>`;
}

// 启动本地清单模拟服务
export async function runEmulator(opts: {
// registry 字段：声明本模块的稳定契约字段，便于调用方按名读写
	registry: string;
// port 字段：声明本模块的稳定契约字段，便于调用方按名读写
	port?: number;
// host 字段：声明本模块的稳定契约字段，便于调用方按名读写
	host?: string;
// hostApp 字段：声明本模块的稳定契约字段，便于调用方按名读写
	hostApp?: string;
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
}): Promise<void> {
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const registryPath = path.resolve(opts.registry);
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const registryName = `/${path.basename(registryPath)}`;
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const hostApp = opts.hostApp ?? 'http://127.0.0.1:9013/';
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const staticRoot = path.dirname(registryPath);
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const server = createServer(async (req, res) => {
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		res.setHeader('Access-Control-Allow-Origin', '*');
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (req.method === 'OPTIONS') {
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.writeHead(204);
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.end();
// 引入/导出 return，保持 5.6 emulator 命令 🆕 与内核的类型和调用口径一致
			return;
		}
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (req.method !== 'GET') {
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.writeHead(405);
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.end();
// 引入/导出 return，保持 5.6 emulator 命令 🆕 与内核的类型和调用口径一致
			return;
		}
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
		// 根路径返回宿主壳，插件开发者可直接打开查看清单与入口
		if (urlPath === '/' || urlPath === '/host' || urlPath === '/host/') {
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.end(hostShellHtml(registryName, hostApp));
// 引入/导出 return，保持 5.6 emulator 命令 🆕 与内核的类型和调用口径一致
			return;
		}
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const rel = urlPath.replace(/^\/+/, '');
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		const filePath = path.resolve(staticRoot, rel);
// 调用 if()：执行对应的内核或工具能力，完成本步骤职责
		if (!filePath.startsWith(staticRoot)) {
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.writeHead(403);
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.end('forbidden');
// 引入/导出 return，保持 5.6 emulator 命令 🆕 与内核的类型和调用口径一致
			return;
		}
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		try {
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			const body = await readFile(filePath);
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			const mime = filePath.endsWith('.json')
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				? 'application/json; charset=utf-8'
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				: filePath.endsWith('.js')
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
					? 'text/javascript; charset=utf-8'
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
					: filePath.endsWith('.css')
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
						? 'text/css; charset=utf-8'
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
						: filePath.endsWith('.html')
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
							? 'text/html; charset=utf-8'
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
							: 'application/octet-stream';
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.writeHead(200, { 'Content-Type': mime });
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.end(body);
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		} catch {
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.writeHead(404);
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			res.end('not found');
		}
	});
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const port = opts.port ?? 4173;
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	const host = opts.host ?? '127.0.0.1';
// 等待异步操作完成后再继续，保证状态写入顺序确定
	await new Promise<void>((resolve) => {
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		server.listen(port, host, () => {
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			console.log(`emulator listening http://${host}:${port}${registryName}`);
// 在 5.6 emulator 命令 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			console.log(`emulator host shell http://${host}:${port}/`);
// 调用 resolve()：执行对应的内核或工具能力，完成本步骤职责
			resolve();
		});
	});
}
```

### 5.8 最小可运行宿主 🆕（2026-12-29 基线，目录已删除）

> 历史基线：`apps/federation-demo` 已从仓库删除；下方代码使用旧子路径导入、`<FederationApp>` / `<ExtensionSlot>`，仅作迁移对照。现行最小宿主见 §8 与 [CLI模板与通信演示.md](./CLI模板与通信演示.md)。

源码路径：`apps/federation-demo/src/main.tsx`

```tsx
// 对应 AC1 / AC16。最小宿主：只依赖 kit 子路径完成 3 步接入
import {
// createFederationApp：声明式宿主唯一内核入口，统一装配 preset、能力集与扩展点注册表
	createFederationApp,
// defineExtensionPoint：声明扩展点闭集并原样返回，供宿主集中登记
	defineExtensionPoint,
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
} from '@dnhyxc-ai/federation-kit/core';
// 引入 presetReact：默认 Web 预设：补齐必填能力、插件页与状态皮肤
import { presetReact } from '@dnhyxc-ai/federation-kit/preset';
// 引入 ExtensionSlot：声明式扩展点槽位：订阅注册表、发布白名单上下文并渲染贡献
import { ExtensionSlot, FederationApp } from '@dnhyxc-ai/federation-kit/react';
// 引入 createRoot：供本模块复用既有实现，避免重复维护
import { createRoot } from 'react-dom/client';
// 引入 Link：供本模块复用既有实现，避免重复维护
import { Link, Outlet } from 'react-router';

// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
const SIGNATURE_PUBLIC_KEY =
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEzr2qfhaHlsrwkdtMuinn/Vy6B4Y/am954G4nF0Rbowo55kn443HYf9kb3XmpPwsBaz42K+cYFihXhMZNJmnu0Q==';

// 演示宿主没有账号偏好服务：清单 enabled 为 true 的插件，以及 ebook.read 槽位插件一并打开
const DEMO_ENABLED = new Set([
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'ebookNotes',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'ebookIdeas',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'ebookTestBookInfo',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'ebookHighlights',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'videoPlayer',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'vueStyleIsolationLab',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'ReactStyleIsolationLab',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'ElementDemo',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'remoteReactShadcn',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'routeOnlyDemo',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'untrustedDemo',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'remoteDocsUpdateInfo',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'remoteDocsProjectGuide',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'remoteDocsPluginDevGuide',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'remoteDocsPluginAppDev',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'remoteDocsMfArch',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'remoteDocsServicePolicy',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'remoteDocsUserAgreement',
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	'englishCollect',
]);

// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
const demoPoint = defineExtensionPoint({
// id 字段：声明本模块的稳定契约字段，便于调用方按名读写
	id: 'ebook.read',
// slots 字段：声明本模块的稳定契约字段，便于调用方按名读写
	slots: [
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		{ name: 'toolbar', kind: 'toolbar' },
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		{ name: 'drawer', kind: 'drawer' },
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		{ name: 'panel', kind: 'panel' },
	],
// contextKeys 字段：声明本模块的稳定契约字段，便于调用方按名读写
	contextKeys: ['bookId', 'bookTitle'] as string[],
});

// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
const app = createFederationApp({
// hostApiVersion 字段：声明本模块的稳定契约字段，便于调用方按名读写
	hostApiVersion: '1.0.0',
// signaturePublicKey 字段：声明本模块的稳定契约字段，便于调用方按名读写
	signaturePublicKey:
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		import.meta.env.VITE_FEDERATION_SIGNATURE_PUBLIC_KEY?.trim() ||
// 引入/导出 SIGNATURE_PUBLIC_KEY，保持 5.8 最小可运行宿主 🆕 与内核的类型和调用口径一致
		SIGNATURE_PUBLIC_KEY,
// registryUrl 字段：声明本模块的稳定契约字段，便于调用方按名读写
	registryUrl:
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		import.meta.env.VITE_FEDERATION_REGISTRY_URL?.trim() ||
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		'/remotes/plugins-registry.json',
// preset 字段：声明本模块的稳定契约字段，便于调用方按名读写
	preset: [presetReact()],
// extensions 字段：声明本模块的稳定契约字段，便于调用方按名读写
	extensions: { definitions: [demoPoint] },
// enabledStore 字段：声明本模块的稳定契约字段，便于调用方按名读写
	enabledStore: {
// get 字段：声明本模块的稳定契约字段，便于调用方按名读写
		get: (id) => DEMO_ENABLED.has(id),
	},
// capabilities 字段：声明本模块的稳定契约字段，便于调用方按名读写
	capabilities: {
// toast 字段：声明本模块的稳定契约字段，便于调用方按名读写
		toast: (options) => {
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			window.alert(options.message);
		},
	},
// prod 字段：声明本模块的稳定契约字段，便于调用方按名读写
	prod: false,
});

// DemoPage()：封装本模块的一段单一职责逻辑，供上层编排调用
function DemoPage() {
// 调用 return()：执行对应的内核或工具能力，完成本步骤职责
	return (
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		<main
// style 字段：声明本模块的稳定契约字段，便于调用方按名读写
			style={{
// fontFamily 字段：声明本模块的稳定契约字段，便于调用方按名读写
				fontFamily: 'sans-serif',
// padding 字段：声明本模块的稳定契约字段，便于调用方按名读写
				padding: 24,
// background 字段：声明本模块的稳定契约字段，便于调用方按名读写
				background: '#fff',
// color 字段：声明本模块的稳定契约字段，便于调用方按名读写
				color: '#111',
// minHeight 字段：声明本模块的稳定契约字段，便于调用方按名读写
				minHeight: '100vh',
			}}
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			<h1>Federation demo host</h1>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			<p>扩展点 ebook.read：工具栏 / 抽屉 / 分栏由存量插件按 registry 挂上。</p>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			<p>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				整页插件：
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				<Link to="/route-only">routeOnlyDemo</Link>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				{' · '}
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				<Link to="/element-demo">ElementDemo</Link>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			</p>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			<section>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				<h2>toolbar</h2>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				<ExtensionSlot
// pointId 字段：声明本模块的稳定契约字段，便于调用方按名读写
					pointId="ebook.read"
// slot 字段：声明本模块的稳定契约字段，便于调用方按名读写
					slot="toolbar"
// context 字段：声明本模块的稳定契约字段，便于调用方按名读写
					context={{ bookId: 'demo', bookTitle: 'demo' }}
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				/>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			</section>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			<section>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				<h2>drawer</h2>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				<ExtensionSlot pointId="ebook.read" slot="drawer" />
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			</section>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			<section>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				<h2>panel</h2>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				<ExtensionSlot pointId="ebook.read" slot="panel" />
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			</section>
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		</main>
	);
}

// 调用 createRoot()：执行对应的内核或工具能力，完成本步骤职责
createRoot(document.getElementById('root')!).render(
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	<FederationApp
// app 字段：声明本模块的稳定契约字段，便于调用方按名读写
		app={app}
// baseRoutes 字段：声明本模块的稳定契约字段，便于调用方按名读写
		baseRoutes={[
			{
// element 字段：声明本模块的稳定契约字段，便于调用方按名读写
				element: <Outlet />,
// children 字段：声明本模块的稳定契约字段，便于调用方按名读写
				children: [{ index: true, element: <DemoPage /> }],
			},
		]}
// 在 5.8 最小可运行宿主 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	/>,
);
```

### 5.9 最小宿主 Vite/MF 配置 🆕

源码路径：`apps/federation-demo/vite.config.ts`

```typescript
// 引入 federation：供本模块复用既有实现，避免重复维护
import { federation } from '@module-federation/vite';
// 引入 react：供本模块复用既有实现，避免重复维护
import react from '@vitejs/plugin-react';
// 引入 defineConfig：供本模块复用既有实现，避免重复维护
import { defineConfig } from 'vite';

// 导出 default：供子路径或宿主按统一契约消费
export default defineConfig({
// plugins 字段：声明本模块的稳定契约字段，便于调用方按名读写
	plugins: [
// 调用 react()：执行对应的内核或工具能力，完成本步骤职责
		react(),
// 调用 federation()：执行对应的内核或工具能力，完成本步骤职责
		federation({
// name 字段：声明本模块的稳定契约字段，便于调用方按名读写
			name: 'federation-demo-host',
// filename 字段：声明本模块的稳定契约字段，便于调用方按名读写
			filename: 'remoteEntry.js',
// remotes 字段：声明本模块的稳定契约字段，便于调用方按名读写
			remotes: {},
// shared 字段：声明本模块的稳定契约字段，便于调用方按名读写
			shared: {
// react 字段：声明本模块的稳定契约字段，便于调用方按名读写
				react: { singleton: true, requiredVersion: '^19.1.0' },
// 在 5.9 最小宿主 Vite/MF 配置 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
				'react-dom': { singleton: true, requiredVersion: '^19.1.0' },
			},
// hostInitInjectLocation 字段：声明本模块的稳定契约字段，便于调用方按名读写
			hostInitInjectLocation: 'entry',
// dts 字段：声明本模块的稳定契约字段，便于调用方按名读写
			dts: false,
		}),
	],
// resolve 字段：声明本模块的稳定契约字段，便于调用方按名读写
	resolve: {
// dedupe 字段：声明本模块的稳定契约字段，便于调用方按名读写
		dedupe: ['react', 'react-dom', 'react-router'],
	},
// server 字段：声明本模块的稳定契约字段，便于调用方按名读写
	server: {
// port 字段：声明本模块的稳定契约字段，便于调用方按名读写
		port: 9013,
// strictPort 字段：声明本模块的稳定契约字段，便于调用方按名读写
		strictPort: true,
// proxy 字段：声明本模块的稳定契约字段，便于调用方按名读写
		proxy: {
// 在 5.9 最小宿主 Vite/MF 配置 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
			'/remotes': {
// target 字段：声明本模块的稳定契约字段，便于调用方按名读写
				target: 'http://localhost:9226',
// changeOrigin 字段：声明本模块的稳定契约字段，便于调用方按名读写
				changeOrigin: true,
			},
		},
	},
});
```

### 5.10 最小宿主包清单 🆕

源码路径：`apps/federation-demo/package.json`

```json
{
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	"name": "@dnhyxc-ai/federation-demo",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	"private": true,
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	"version": "0.0.1",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	"type": "module",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	"description": "最小声明式微前端宿主：只依赖 federation-kit 子路径，不复制 apps/frontend 适配层",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	"scripts": {
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"dev": "vite",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"build": "tsc --noEmit && vite build",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"preview": "vite preview"
	},
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	"dependencies": {
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"@dnhyxc-ai/federation-kit": "workspace:^",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"@module-federation/enhanced": "^2.8.0",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"react": "^19.1.0",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"react-dom": "^19.1.0",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"react-router": "^7.10.1"
	},
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
	"devDependencies": {
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"@module-federation/vite": "^1.18.2",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"@types/react": "^19.1.8",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"@types/react-dom": "^19.1.6",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"@vitejs/plugin-react": "^4.6.0",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"typescript": "^5.8.3",
// 在 5.10 最小宿主包清单 🆕 中执行该语句，保证当前分支/契约行为完整且可维护
		"vite": "^7.0.4"
	}
}
```

### 5.11 根工程脚本：dev:federation-demo 与 test:federation

源码路径：`package.json`（scripts 段）

```json
{
	"scripts": {
		"start": "pnpm -C apps/backend start:dev & pnpm -C apps/frontend tauri dev",
		"dev": "pnpm -C apps/frontend tauri dev",
		"build": "pnpm run build:patch && npm run publish",
		"build:patch": "eval $(pnpm -C apps/frontend exec release-kit print-tauri-signing-env) && pnpm -C apps/frontend exec release-kit bump-version patch && pnpm -C apps/frontend tauri build && pnpm -C apps/frontend exec release-kit update-latest && pnpm -C apps/frontend exec release-kit upload-release && pnpm -C apps/frontend exec release-kit upload-dmg",
		"build:minor": "eval $(pnpm -C apps/frontend exec release-kit print-tauri-signing-env) && pnpm -C apps/frontend exec release-kit bump-version minor && pnpm -C apps/frontend tauri build && pnpm -C apps/frontend exec release-kit update-latest && pnpm -C apps/frontend exec release-kit upload-release && pnpm -C apps/frontend exec release-kit upload-dmg",
		"build:major": "eval $(pnpm -C apps/frontend exec release-kit print-tauri-signing-env) && pnpm -C apps/frontend exec release-kit bump-version major && pnpm -C apps/frontend tauri build && pnpm -C apps/frontend exec release-kit update-latest && pnpm -C apps/frontend exec release-kit upload-release && pnpm -C apps/frontend exec release-kit upload-dmg",
		"server:dev": "pnpm -C apps/backend start:dev",
		"server:start": "pnpm -C apps/backend start",
		"server:debug": "pnpm -C apps/backend start:debug",
		"server:prod": "pnpm -C apps/backend start:prod",
		"server:build": "pnpm -C apps/backend build",
		"uni:dev": "pnpm -C apps/universal dev",
		"dev:frontend": "pnpm -C apps/frontend dev",
		"dev:federation-demo": "pnpm -C apps/federation-demo dev",
		"dev:remote-demo": "pnpm -C apps/remote-demo dev",
		"dev:remote-counter": "pnpm -C apps/remote-counter dev",
		"dev:micro": "pnpm -C apps/micro dev",
		"dev:remote-plugins": "pnpm -C apps/micro dev",
		"dev:mf": "pnpm -C apps/remote-demo dev & pnpm -C apps/remote-counter dev & pnpm -C apps/micro dev & pnpm -C apps/frontend dev",
		"sign:plugins": "node scripts/sign-plugin-registry.mjs",
		"sign:plugins:check": "node scripts/sign-plugin-registry.mjs --check && npm run check:admission",
		"check:admission": "node --experimental-strip-types scripts/check-admission-consistency.mjs && node --import tsx --test packages/federation-kit/test/admission.test.mjs packages/federation-kit/test/verifier.test.mjs",
		"test:federation": "npm run check:admission && node --import tsx --test packages/federation-kit/test/*.test.mjs packages/federation-cli/test/*.test.mjs packages/federation-kit/test/points-session.test.mts",
		"check": "biome check --write",
		"check:staged": "biome check --staged --no-errors-on-unmatched",
		"stage": "pnpm check && git add .",
		"format": "biome format --write",
		"prepare": "husky install",
		"commit": "git-cz",
		"version": "pnpm -C apps/frontend exec release-kit bump-version",
		"version:patch": "pnpm -C apps/frontend exec release-kit bump-version patch",
		"version:minor": "pnpm -C apps/frontend exec release-kit bump-version minor",
		"version:major": "pnpm -C apps/frontend exec release-kit bump-version major",
		"latest": "pnpm -C apps/frontend exec release-kit update-latest",
		"upload": "pnpm -C apps/frontend exec release-kit upload-release",
		"upload-dmg": "pnpm -C apps/frontend exec release-kit upload-dmg",
		"publish": "pnpm -C apps/frontend run publish",
		"deploy": "pnpm -C apps/frontend run build && pnpm run publish",
		"publish:server": "pnpm -C apps/backend run publish",
		"update-wiki": "pnpm -C apps/frontend exec release-kit wiki-sync-update-info",
		"guide-wiki": "pnpm -C apps/frontend exec release-kit wiki-sync-guide",
		"changeset": "changeset",
		"changeset:version": "changeset version",
		"changeset:publish": "changeset publish",
		"test": "pnpm --filter @dnhyxc-ai/markdown-kit test && pnpm --filter @dnhyxc-ai/richtext-kit test"
	}
}
```

## 6. 验收清单

| # | 用例 | 步骤 | 期望 |
|---|------|------|------|
| AC1 | 从零接入 | 新建 React + Vite 工程执行 `npx federation-cli init` | 生成 `.federation/dev-*.pem`、`.env.local` 与模板；`.gitignore` 含 `.federation/` |
| AC2 | 本地签名 | `sign --registry local-registry.json`，再 `sign --check` | 签名写入成功且校验通过；改动 `entry` 后 `--check` 失败 |
| AC3 | 生产私钥防护 | `--key .signing/private.pem` 或 `--key plugin-registry-private.pem` | 明确拒绝，避免误签生产清单 |
| AC4 | 类型生成 | `types --registry local-registry.json` | 生成插件 id、槽位、权限联合类型与 `HostApi` / `ExtensionPoints` |
| AC5 | 最小宿主（**已过时**） | 原 `pnpm dev:federation-demo` + `emulator` | 历史行为：拉清单、验签、插件挂到 `ExtensionSlot` 或自身 `routePath`。现行以 `federation-cli create demo-host` + `pnpm dev:demo` 验收，见 §7.6 与 [CLI模板与通信演示.md](./CLI模板与通信演示.md) §5.2 |
| AC6 | 测试门禁 | `npm run test:federation` | `check:admission` + kit/CLI 全部单测通过 |

---

## 7. 2026-12-31 升级：`create` 脚手架、`templates` / `demoRegistry` / `check` 与 `initDevEnvironment`

> 本节是四命令 CLI 升级为完整脚手架后的**当前实现**；模板产物（`host-app`、6 个子项目、`demo-workspace`）的逐行代码在姊妹稿 [CLI模板与通信演示.md](./CLI模板与通信演示.md)。

### 7.1 改动前 / 改动后对照

| 能力 | 改动前（12-29 首版） | 改动后（12-31 现行） | 源文件 |
| --- | --- | --- | --- |
| 命令集合 | `init` / `sign` / `types` / `emulator` | `create` / `init` / `check` / `sign` / `types` / `emulator` | `src/index.ts` |
| 参数解析 | 只有 `parseArgs`（值 / 布尔二元表） | 新增 `parseCreateArgs`：显式列出 11 个有值 flag，避免把 `--port 5300` 的取值误当项目名 | `src/index.ts` |
| `--help` | 4 条命令 + 安全策略 | 增加 `create` 用法（9 个端口/频道选项、`--force` / `--no-demo`）、`check` 用法与两行摘要 | `src/index.ts` `printHelp` |
| 项目生成 | 无（需手工建 Vite 工程） | `create <name>` 渲染宿主 + 6 子项目 + workspace，默认现签 6 条描述符并自检 | `src/commands/create.ts` |
| 默认端口 | — | 宿主 5173 / 清单 6292 / React 单页 8001 / Vue 单页 8003 / React 多路由 8005 / Vue 多路由 8007 / iframe 8009 / 类插件 8011 | `create.ts` `runCreate` |
| 示例子项目数 | 0（`apps/federation-demo` 单工程） | 6 个子项目 = 5 个可信 Remote（含类插件）+ 1 个不可信 iframe；外加 `demo-workspace` 写根级 `pnpm-workspace.yaml` 与 `scripts/dev-demo.mjs` | `create.ts` `demoApps` |
| 模板定位与渲染 | init 内联字符串 | 物理模板目录 `templates/**`，`resolveTemplateRoot` 三位置 + `listTemplateFiles` + `renderTemplate` + `targetFileName` | `src/commands/templates.ts` |
| 清单 | 空清单，需手写描述符后 `sign` | `buildDemoRegistry` 按端口现生成 6 条描述符，用开发私钥签 `admission-v1`，再 `runSign --check` 自检 | `src/commands/demoRegistry.ts` |
| 开发环境初始化 | `runInit` 内联 | 抽出 `initDevEnvironment(cwd, { registryPort, reuseKeys })` 供 `init` / `create` 共用；`.env.local` 幂等重写两项 | `src/commands/init.ts` |
| 静态契约校验 | 无 | `federation-cli check`：relay 三规则、重复 channels、有 relay 无 `event:channel`、seed 未声明 / 受限 | `src/commands/check.ts` |
| `init` 生成的宿主模板 | 旧 `<FederationApp>` + `<ExtensionSlot>` | `createFederationApp` + `FederationAppProvider` + `PointSlot` + `PluginRenderer` + `presetReact`；shadcn 模板用 `presetShadcn({ toast: createShadcnToastCapability(toast) })` | `src/commands/init.ts` |

**`create` 参数与默认值**（源码事实）：

| 参数 | 类型 | 默认值 | 落到哪里 |
| --- | --- | --- | --- |
| `<name>`（位置参数） | 必填 | — | 目标目录 `<cwd>/<name>`；`NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/` 且不得含 `..`、不得以 `.` 开头或结尾 |
| `--cwd` | 有值 | `process.cwd()` | 父目录；解析后必须仍在父目录下，杜绝 `../` 逃逸 |
| `--template` | 有值 | `host-app` | `resolveTemplateRoot(template)` |
| `--port` | 数值 | `5173` | 宿主 Vite 端口 + emulator `--host-app` |
| `--registry-port` | 数值 | `6292` | `.env.local` 清单地址 + `federation:emulator --port` |
| `--remote-port` | 数值 | `8001` | `demo-apps/remote` |
| `--vue-port` | 数值 | `8003` | `demo-apps/vue` |
| `--react-routes-port` | 数值 | `8005` | `demo-apps/react-routes` |
| `--vue-routes-port` | 数值 | `8007` | `demo-apps/vue-routes` |
| `--iframe-port` | 数值 | `8009` | `demo-apps/iframe` |
| `--class-plugin-port` | 数值 | `8011` | `demo-apps/class-plugin` |
| `--iframe-channel` | 有值 | `dnhyxc-mf-iframe` | 宿主 `iframe.channel` + `iframeHostClient.ts` 的 `CHANNEL` |
| `--force` | 布尔 | `false` | 目录非空仍继续，仅补缺失文件；已有清单 / 密钥复用不换 |
| `--no-demo` | 布尔 | `false` | 只出宿主，删 `package.json` 的 `dev:demo`，不现签清单 |

### 7.2 流程图：`create` 的完整生成链路

```mermaid
flowchart TD
  Start(["federation-cli create &lt;name&gt; [options]"]) --> Parse["<b>parseCreateArgs(argv)</b><br/>━━━<br/>• 11 个有值 flag 跳过取值<br/>• 首个非 -- token 作为项目名<br/>• 其余 -- 进 bools"]
  Parse --> Guard["<b>runCreate 前置校验</b><br/>━━━<br/>• 缺项目名直接报错<br/>• assertProjectName 拦 ../ 与非法字符<br/>• targetDir 不得越出 parent<br/>• assertTargetDir：非空且无 --force 拒绝"]
  Guard --> Vars["<b>组装唯一 TemplateVars</b><br/>━━━<br/>• PROJECT_NAME / DEV_PORT / REGISTRY_PORT<br/>• 6 子项目端口 + IFRAME_CHANNEL<br/>• KIT_VERSION 去 ^ 前缀 + CLI_VERSION"]
  Vars --> Host["<b>renderTemplateSet('host-app')</b><br/>━━━<br/>• 渲染到 &lt;name&gt;/<br/>• 越界判定 + writeIfMissing"]
  Host --> Demo{"demo === true ?"}
  Demo -->|是| Subs["<b>6 次 renderTemplateSet</b><br/>━━━<br/>• remote / vue / react-routes<br/>• vue-routes / class-plugin / iframe<br/>• 目标 demo-apps/&lt;dir&gt;"]
  Subs --> WS["<b>renderTemplateSet('demo-workspace')</b><br/>━━━<br/>• pnpm-workspace.yaml<br/>• scripts/dev-demo.mjs"]
  Demo -->|否| NoDemo["<b>删 dev:demo 脚本</b><br/>━━━<br/>• 读 package.json<br/>• Object.hasOwn 命中才写回"]
  WS --> Env["<b>initDevEnvironment(targetDir, { registryPort, reuseKeys })</b><br/>━━━<br/>• 复用/生成开发密钥<br/>• 重写 .env.local 两项<br/>• .gitignore 加 .federation/<br/>• 缺失时写空清单"]
  NoDemo --> Env
  Env --> Sign{"demo 且清单原本不存在 ?"}
  Sign -->|是| Build["<b>buildDemoRegistry(vars, privatePem)</b><br/>━━━<br/>• 6 条描述符闭集<br/>• 逐条 signDescriptor<br/>• signatureScheme = admission-v1"]
  Build --> Check["<b>runSign --check 自检</b><br/>━━━<br/>• 失败转抛错终止<br/>• 不留下半可用清单"]
  Sign -->|否| Skip["<b>跳过清单</b><br/>━━━<br/>• --force 保留旧签名<br/>• 打印「已跳过清单」"]
  Check --> Done(["create ok + next 指引"])
  Skip --> Done
```

**图内方法说明**

| 方法 | 做什么 |
| --- | --- |
| `parseCreateArgs()` | 在 `index.ts` 中单独解析 `create` 参数：跳过有值 flag 取值，取首个非 flag token 为项目名，其余 `--` 记入 `bools` |
| `runCreate()` | 校验 → 组装 `TemplateVars` → 渲染宿主 / 子项目 / workspace → 初始化环境 → 现签并自检 → 打印结果与 `next` |
| `assertProjectName()` | `NAME_RE` 校验 + 拒绝 `..` / 首尾点号，避免路径穿越与非法 npm 包名 |
| `assertTargetDir()` | 目录存在且非空、且未 `--force` 时抛错 |
| `renderTemplateSet()` | 定位模板根 → 枚举排序 → 渲染 `__VAR__` → 越界校验 → `writeIfMissing`，累计 `written/skipped` |
| `initDevEnvironment()` | 开发密钥（可复用）、`.env.local` 两项、`.gitignore`、空 `local-registry.json` |
| `buildDemoRegistry()` | 6 条描述符 + `importPrivateKey` + 逐条 `signDescriptor`，返回清单文本 |
| `runSign({ check: true })` | 用 `.federation/dev-public.pem` 验签；通过 `process.exitCode` 报失败，`runCreate` 再转抛错 |

**读图要点**：

- 模板渲染**先于** `initDevEnvironment`：因为 `host-app` 的 `package.json` 会写 `__KIT_VERSION__` / `__CLI_VERSION__`，而 `.env.local`、密钥与清单链路由环境初始化负责，两者互不覆盖。
- `--force` 下 `reuseKeys = demo && registryExists`：只要示例清单已存在就复用旧密钥，避免「重新生成密钥 → 旧清单全部验签失败」。
- `--no-demo` 分支不生成清单、不建 `demo-apps/`，只把宿主 `package.json` 里指向不存在脚本的 `dev:demo` 删掉。

### 7.3 完整实现代码（逐行中文注释）

#### 7.3.1 `src/index.ts` 新增：`parseCreateArgs` / `printHelp` / `create` 与 `check` 分发

```ts
// create 的位置参数解析：跳过有值 flag 的取值，避免把 flag 值误当项目名
function parseCreateArgs(argv: string[]): {
	// 项目名（第一个非 flag token）
	name?: string;
	// 有值参数表：--port 5300 → flags['--port'] = '5300'
	flags: Record<string, string>;
	// 布尔开关集合：--force / --no-demo / --help
	bools: Set<string>;
} {
	// 显式列出全部需要取值的 flag，其余 -- 开头一律视为布尔开关
	const valueFlags = new Set([
		// 父目录
		'--cwd',
		// 模板名
		'--template',
		// 宿主端口
		'--port',
		// 清单服务端口
		'--registry-port',
		// React 单页端口
		'--remote-port',
		// Vue 单页端口
		'--vue-port',
		// React 多路由端口
		'--react-routes-port',
		// Vue 多路由端口
		'--vue-routes-port',
		// iframe 端口
		'--iframe-port',
		// 类插件端口
		'--class-plugin-port',
		// iframe postMessage 频道名
		'--iframe-channel',
	]);
	// 收集有值参数
	const flags: Record<string, string> = {};
	// 收集布尔开关
	const bools = new Set<string>();
	// 解析出的项目名
	let name: string | undefined;
	// 逐 token 扫描
	for (let i = 0; i < argv.length; i++) {
		// 当前 token
		const token = argv[i];
		// 命中需要取值的 flag
		if (valueFlags.has(token)) {
			// 看下一个 token 是否是可取值
			const next = argv[i + 1];
			// 下一个存在且不是 flag 才当作取值
			if (next && !next.startsWith('--')) {
				// 记录取值
				flags[token] = next;
				// 跳过已被消费的取值
				i++;
			}
			// 无论有没有取值都不再当位置参数
			continue;
		}
		// 其它 -- 开头一律是布尔开关
		if (token.startsWith('--')) {
			// 记录开关
			bools.add(token);
			// 继续下一个 token
			continue;
		}
		// 首个非 flag token 就是项目名
		if (!name) name = token;
	}
	// 返回解析结果
	return { name, flags, bools };
}
```

```ts
// 打印用法说明（新增 create 与 check 两段）
function printHelp(): void {
	console.log(`federation-cli — 声明式微前端宿主开发工具

用法:
  federation-cli create <name> [--cwd <dir>] [--template host-app] [--port 5173]
                        [--registry-port 6292] [--remote-port 8001] [--vue-port 8003]
                        [--react-routes-port 8005] [--vue-routes-port 8007]
                        [--iframe-port 8009] [--class-plugin-port 8011]
                        [--iframe-channel dnhyxc-mf-iframe]
                        [--force] [--no-demo]
                                                       生成宿主 + 5 个可信示例子项目（React/Vue × 单页/多路由
                                                       + 类插件）+ 不可信 iframe + 现签清单（--no-demo 只出宿主）
  federation-cli init [--template minimal|shadcn-vite] [--cwd <dir>]
                                                       在已有项目里生成开发密钥、宿主/插件模板并写入 .env.local
  federation-cli check  --registry <json> [--seeds <a,b>] [--restricted <a,b>]
                                                       清单静态对齐校验：host.channels 重复、
                                                       host.channelRelays 三规则、种子 key 是否已声明
  federation-cli sign   --registry <json> [--key <pem>] [--check]
  federation-cli types  --registry <json> [--out <d.ts>] [--points <json>]
  federation-cli emulator --registry <json> [--port 6292] [--host-app http://127.0.0.1:9013/]

安全策略: sign 只接受 .federation/ 下的开发私钥，生产私钥不得进入 CLI。
`);
}
```

```ts
// 命令分发入口（节选 create 与 check 分支；其余分支保持首版实现）
async function main(): Promise<void> {
	// 取命令名与剩余参数
	const [command, ...rest] = process.argv.slice(2);
	// 通用解析，供 init / sign / types / emulator / check 复用
	const { flags, bools } = parseArgs(rest);
	// 无命令或显式 help 时打印用法
	if (
		// 未给命令
		!command ||
		// 命令即 --help
		command === '--help' ||
		// 短选项 -h
		command === '-h' ||
		// 把 --help 写在子命令之后
		bools.has('--help')
	)
		// 打印帮助后结束
		return printHelp();
	// 按命令名分发
	switch (command) {
		// 生成完整宿主项目骨架
		case 'create': {
			// create 用独立解析器，避免 flag 取值被当项目名
			const createArgs = parseCreateArgs(process.argv.slice(3));
			// 交给 runCreate 执行
			return runCreate(createArgs.name, {
				// 父目录
				cwd: createArgs.flags['--cwd'],
				// 模板名
				template: createArgs.flags['--template'],
				// 宿主端口：有值才转数值，否则交给默认值
				port: createArgs.flags['--port']
					? Number(createArgs.flags['--port'])
					: undefined,
				// 清单服务端口
				registryPort: createArgs.flags['--registry-port']
					? Number(createArgs.flags['--registry-port'])
					: undefined,
				// React 单页端口
				remotePort: createArgs.flags['--remote-port']
					? Number(createArgs.flags['--remote-port'])
					: undefined,
				// Vue 单页端口
				vuePort: createArgs.flags['--vue-port']
					? Number(createArgs.flags['--vue-port'])
					: undefined,
				// React 多路由端口
				reactRoutesPort: createArgs.flags['--react-routes-port']
					? Number(createArgs.flags['--react-routes-port'])
					: undefined,
				// Vue 多路由端口
				vueRoutesPort: createArgs.flags['--vue-routes-port']
					? Number(createArgs.flags['--vue-routes-port'])
					: undefined,
				// iframe 端口
				iframePort: createArgs.flags['--iframe-port']
					? Number(createArgs.flags['--iframe-port'])
					: undefined,
				// 类插件端口
				classPluginPort: createArgs.flags['--class-plugin-port']
					? Number(createArgs.flags['--class-plugin-port'])
					: undefined,
				// iframe 频道名
				iframeChannel: createArgs.flags['--iframe-channel'],
				// 默认出示例；显式 --no-demo 才关掉
				demo: !createArgs.bools.has('--no-demo'),
				// 布尔开关：--force 只补缺失文件
				force: createArgs.bools.has('--force'),
			});
		}
		// 清单通道契约静态对齐校验（不验签、不联网）
		case 'check':
			// 把三个可选参数直接透传给 runCheck
			return runCheck({
				// 清单路径
				registry: flags['--registry'],
				// 宿主种子 key 列表
				seeds: flags['--seeds'],
				// 受限通道名单
				restricted: flags['--restricted'],
			});
		// 其余分支（init / sign / types / emulator）与首版一致
		default:
			// 未知命令给出可读提示
			throw new Error(
				`未知命令 ${command}；运行 federation-cli --help 查看用法`,
			);
	}
}
```

#### 7.3.2 `src/commands/templates.ts` — 模板定位、枚举与占位渲染

```ts
// 对应 §14.3 / create 命令。物理模板目录的定位、枚举与变量渲染，模板与生成代码解耦
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 模板变量统一用 __NAME__ 占位，避免与 TS 模板字符串 ${} 冲突
export type TemplateVars = Record<string, string>;

/** 定位模板根目录：兼容 dist 产物、src 源码直跑与命令文件直跑三种位置 */
export async function resolveTemplateRoot(template: string): Promise<string> {
	// 当前模块所在目录
	const here = path.dirname(fileURLToPath(import.meta.url));
	// 按运行形态依次尝试三种相对位置
	const candidates = [
		// tsup 产物 dist/index.js → <pkg>/templates
		path.resolve(here, '../templates', template),
		// tsx 直跑 src/index.ts → <pkg>/templates
		path.resolve(here, 'templates', template),
		// 直接跑 src/commands/*.ts → <pkg>/templates
		path.resolve(here, '../../templates', template),
	];
	// 逐个候选试探
	for (const candidate of candidates) {
		try {
			// 能读到目录内容就说明存在
			await readdir(candidate);
			// 命中即返回
			return candidate;
		} catch {
			// 当前候选不存在，继续尝试下一个
		}
	}
	// 三处都没有时报错并列出尝试过的路径
	throw new Error(
		`[federation-cli] 找不到模板 ${template}；已尝试 ${candidates.join(' / ')}`,
	);
}

/** 递归枚举模板下的所有文件，返回相对路径（POSIX 分隔符） */
export async function listTemplateFiles(root: string): Promise<string[]> {
	// 收集相对路径
	const out: string[] = [];
	async function walk(dir: string, prefix: string): Promise<void> {
		// 带类型读取目录项
		const entries = await readdir(dir, { withFileTypes: true });
		// 逐项判断
		for (const entry of entries) {
			// 模板目录里可能残留本机 node_modules / .DS_Store，脚手架产物不应带上它们
			if (entry.name === '.DS_Store' || entry.name === 'node_modules') continue;
			// 拼相对路径，目录与文件统一用 / 分隔
			const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
			// 目录递归
			if (entry.isDirectory()) await walk(path.join(dir, entry.name), rel);
			// 文件直接收集
			else if (entry.isFile()) out.push(rel);
		}
	}
	// 从根目录开始遍历
	await walk(root, '');
	// 排序保证同参数两次生成的文件顺序与输出计数稳定
	return out.sort();
}

/** 根级 gitignore 在模板里去掉点号，避免 npm 打包时忽略该文件 */
export function targetFileName(rel: string): string {
	// 只有根级 gitignore 需要还原点号，其余原样
	return rel === 'gitignore' ? '.gitignore' : rel;
}

/** 把 __VAR__ 占位替换为实际值；未提供的占位原样保留，便于测试发现遗漏 */
export function renderTemplate(text: string, vars: TemplateVars): string {
	// 只匹配全大写变量名，避免误伤普通下划线文本
	return text.replace(/__([A-Z0-9_]+)__/g, (match, key: string) =>
		// 有提供值才替换，未提供保持原样交给测试护栏
		Object.hasOwn(vars, key) ? vars[key] : match,
	);
}

/** 读取并渲染单个模板文件 */
export async function readRenderedTemplate(
	// 模板根
	root: string,
	// 文件相对路径
	rel: string,
	// 渲染变量表
	vars: TemplateVars,
	// 返回渲染后的完整文本
): Promise<string> {
	// 读原始内容并一次性替换占位
	const contents = await readFile(path.join(root, rel), 'utf8');
	// 渲染后返回
	return renderTemplate(contents, vars);
}
```

#### 7.3.3 `src/commands/demoRegistry.ts` — 描述符闭集与 `admission-v1` 现签

```ts
// 对应 §4.4 步骤 3 / 决策 D2-B。描述符闭集与现签收在一个模块，签名与授权字段同源
// 复用 CLI 既有的纯 Node 签名实现，不引入任何第三方运行时依赖
import { importPrivateKey, signDescriptor } from '../crypto';
// 端口与频道名只从生成期变量表取，避免宿主、子项目、清单三处口径漂移
import type { TemplateVars } from './templates';

// 对应 §4.4 步骤 3。只声明会进 admissionPayload 的字段 + 清单必需的展示字段
export type DemoDescriptor = {
	// 插件 id 同时是私有通道前缀、enabledStore 启用键与 iframe 客户端入参
	id: string;
	// 可信 Remote 的 mf-manifest.json 地址；untrusted 也用它承载 HTML 地址
	entry: string;
	// 不可信 iframe 的嵌入地址，由 verifyPlugin 按 trust 分支校验
	iframeUrl?: string;
	// first-party 与 untrusted 决定走 MF 动态加载还是 postMessage 桥
	trust: string;
	// 授权字段变动必须重签，因此集中在一处维护
	permissions: string[];
	// host 子对象的 channels / channelRelays / topics / writes / pointId / slot 都在 pickAdmission 的签名范围
	host: {
		// 通道短名白名单，空集即拒绝全部
		channels: string[];
		// 私有回写转发契约：由 kit 推导安装，宿主零手写桥规则
		channelRelays?: Array<{ from: string; to: string }>;
		// 数据主题白名单，需与 writes[].topic 逐字一致
		topics?: string[];
		// HTTP 写入声明，命中后由 installHostWriteNotify 转成主题
		writes?: Array<{ path: string; topic: string; surface?: string }>;
		// 挂载业务面（点 id），扩展点与主题投递都按它裁剪
		pointId?: string;
		// 扩展点槽位，须落在 demoPoint.slots 闭集里
		slot?: string;
	};
	// 联邦名，与子项目 vite.config.ts 的 federation.name 一致
	remoteName?: string;
	// 暴露模块，与子项目 exposes 的 key 一致
	expose?: string;
	// 整页路由，交给内核 routeInjector 动态注入
	routePath: string;
	// 显式注入整页路由才能看到 layout 之外的插件页
	injectRoute: boolean;
	// 必须覆盖宿主 createFederationApp 的 hostApiVersion
	hostApiRange: string;
	// 清单展示字段，不进 admissionPayload，签名后仍可编辑
	version: string;
	// 与 enabledStore 默认值一致，保证生成即可用
	enabled: boolean;
	// 侧栏/路由标题
	title: Record<string, string>;
	// 内核加载 MF Remote 时的框架提示，vue 走 createVueHostBridge
	framework?: string;
	// eager 保证启动即拉清单并建桥，演示日志不需要先进路由
	preload?: string;
};

// 与 templates/host-app/src/federation/demoChannels.ts 逐字同构的通道前缀表。
// 每个示例工程只声明自己那一套 demo.<前缀>.<用途>，主项目与该子项目之间闭环通信，
// 不再共用 demo.ping / demo.pong 导致一次操作牵连全部工程。
const DEMO_CHANNEL_PREFIX: Record<string, string> = {
	// React 单页
	demoRemote: 'remote',
	// Vue 单页
	demoVue: 'vue',
	// React 多路由
	demoReactRoutes: 'reactRoutes',
	// Vue 多路由
	demoVueRoutes: 'vueRoutes',
	// 不可信 iframe
	demoIframe: 'iframe',
	// 类插件
	demoClassPlugin: 'classPlugin',
};

/** 5 个用途：下发 / 公开回写 / 私有草稿 / RPC / 宿主回显；另加共享只读 userInfo */
function demoChannels(id: string): string[] {
	// 取该工程前缀
	const prefix = DEMO_CHANNEL_PREFIX[id];
	// 未知 id 立即报错，防止新增示例忘了加前缀
	if (!prefix) throw new Error(`UNKNOWN_DEMO_ID: ${id}`);
	// 返回白名单：5 个专属用途 + 共享只读 userInfo
	return [
		// 展开 ping / pong / draft / ask / echo 五个用途
		...['ping', 'pong', 'draft', 'ask', 'echo'].map(
			// 统一拼成 demo.<前缀>.<用途>
			(kind) => `demo.${prefix}.${kind}`,
		),
		// 对齐 apps/frontend：宿主 seeds 下发，清单只声明短名，不配 channelRelays
		'userInfo',
	];
}

/** 每条描述符自带私有 draft → 公开 echo 转发契约，替代模板手写 forward 循环 */
function demoRelays(id: string): Array<{ from: string; to: string }> {
	// 取该工程前缀
	const prefix = DEMO_CHANNEL_PREFIX[id];
	// 未知 id 立即报错
	if (!prefix) throw new Error(`UNKNOWN_DEMO_ID: ${id}`);
	// 私有草稿经内核自动化成公开回显，两边都在本工程白名单内
	return [{ from: `demo.${prefix}.draft`, to: `demo.${prefix}.echo` }];
}

// 8 类通信所需权限一次给齐；framework 不同不影响授权面，便于横向对比
const DEMO_PERMISSIONS = [
	// 通道读写与 RPC
	'event:channel',
	// 主题订阅
	'event:topic',
	// 扩展点命令与信号
	'modules:point',
	// Toast 能力
	'ui:toast',
	// 路由子树导航
	'nav:subtree',
	// 插件 HTTP 能力
	'http:plugin-api',
	// 独立窗能力
	'ui:window',
];

// 一条可信示例子项目的全部差异点：框架、端口、联邦名、expose、路由与标题
type TrustedDemoSpec = {
	// 清单 id
	id: string;
	// 端口（字符串形式，模板变量原样）
	port: string;
	// 框架提示，驱动内核选 React 组件桥或 Vue 桥
	framework: 'react' | 'vue';
	// 联邦名，与子项目 federation.name 一致
	remoteName: string;
	// 暴露模块，与子项目 exposes key 一致
	expose: string;
	// 整页路由
	routePath: string;
	// 多语言标题
	title: Record<string, string>;
	// 只有一条描述符需要 host.writes，其余给空数组避免并集重复
	withWrites?: boolean;
};

/** 由差异点生成一条可信 Remote 描述符；授权字段与其余示例完全同源 */
function trustedDescriptor(spec: TrustedDemoSpec): DemoDescriptor {
	return {
		// id 与每工程 forward 的 pluginId、prefs 默认启用键逐字一致
		id: spec.id,
		// 可信插件由 verifyPlugin 拉取此 manifest 后动态注册 remote
		entry: `http://127.0.0.1:${spec.port}/mf-manifest.json`,
		// first-party 才允许 ui:window 等需要宿主角色的能力
		trust: 'first-party',
		// 通道、主题、扩展点、宿主能力四类权限一次给齐
		permissions: [...DEMO_PERMISSIONS],
		// host 子对象进签名，任何字段调整都会触发重签
		host: {
			// 只声明本工程专属的一套，capabilityGate 白名单天然隔离其它工程
			channels: demoChannels(spec.id),
			// 自描述私有回写转发，内核按清单自动安装，宿主模板零手写规则
			channelRelays: demoRelays(spec.id),
			// 主题名与 writes[].topic 一致，否则主题不投递
			topics: ['demo.records'],
			// 只让 React 单页示例承写入声明，验证 installHostWriteNotify 转主题
			writes: spec.withWrites
				? [
						{
							// 命中宿主 http.post 的路径
							path: '/demo/records',
							// 对应主题名
							topic: 'demo.records',
							// 业务面标识
							surface: 'demo.read',
						},
					]
				: [],
			// 挂载面对齐宿主 extensionDefinitions 的 demo.read
			pointId: 'demo.read',
			// 槽位对齐 demoPoint.slots 的 toolbar
			slot: 'toolbar',
		},
		// 联邦名与子项目 vite.config.ts 的 federation.name 对齐
		remoteName: spec.remoteName,
		// 暴露模块与子项目 exposes key 对齐
		expose: spec.expose,
		// 整页路由演示 routeInjector 动态注入
		routePath: spec.routePath,
		// 显式注入，默认 false 会看不到整页插件
		injectRoute: true,
		// 覆盖宿主 hostApiVersion: '1.0.0'
		hostApiRange: '^1.0.0',
		// 清单展示字段
		version: '1.0.0',
		// 生成即可用，不依赖账号偏好服务
		enabled: true,
		// 侧栏标题
		title: spec.title,
		// react 走默认组件桥；vue 走 createVueHostBridge 的 mount(el, bridge)
		framework: spec.framework,
		// 启动即拉清单，观测台安装时已能建桥
		preload: 'eager',
	};
}

// 对应 §4.4 步骤 3。按端口生成 6 条描述符并用同一把开发私钥现签，保证验签必过
// WebCrypto 的密钥导入与签名都是异步，因此这里声明为 async
export async function buildDemoRegistry(
	// 端口与频道变量的唯一来源，由 runCreate 从 CLI 参数组装
	vars: TemplateVars,
	// initDevEnvironment 刚生成的开发私钥 PEM，只落在 .federation/ 下
	privatePem: string,
	// 返回可直接写入 local-registry.json 的文本，调用方再跑一次验签自检
): Promise<string> {
	// 不可信 iframe 的嵌入地址与 __IFRAME_PORT__ 同源，端口漂移会直接导致握手失败
	const iframeEntry = `http://127.0.0.1:${vars.IFRAME_PORT}/`;
	// 4 条可信 Remote：React/Vue 各一份单页与一份多路由，端口互不重叠
	const trusted: DemoDescriptor[] = [
		trustedDescriptor({
			// React 单页示例
			id: 'demoRemote',
			// 端口取 --remote-port
			port: vars.REMOTE_PORT,
			// React 桥
			framework: 'react',
			// 联邦名
			remoteName: 'demoRemote',
			// 暴露模块与 vite 配置一致
			expose: './DemoApp',
			// 整页路由
			routePath: '/demo-remote',
			// 中英标题
			title: { 'zh-CN': 'React 单页示例', 'en-US': 'React single page demo' },
			// 唯一承担 HTTP 写入声明，验证 topic 通知
			withWrites: true,
		}),
		trustedDescriptor({
			// Vue 单页示例
			id: 'demoVue',
			// 端口取 --vue-port
			port: vars.VUE_PORT,
			// Vue 桥
			framework: 'vue',
			// 联邦名
			remoteName: 'demoVue',
			// 暴露模块与 vue 子项目一致
			expose: './VueApp',
			// 整页路由
			routePath: '/demo-vue',
			// 中英标题
			title: { 'zh-CN': 'Vue 单页示例', 'en-US': 'Vue single page demo' },
		}),
		trustedDescriptor({
			// React 多路由示例
			id: 'demoReactRoutes',
			// 端口取 --react-routes-port
			port: vars.REACT_ROUTES_PORT,
			// React 桥
			framework: 'react',
			// 联邦名
			remoteName: 'demoReactRoutes',
			// 暴露模块
			expose: './ReactRoutesApp',
			// 整页路由
			routePath: '/demo-react-routes',
			// 中英标题
			title: {
				'zh-CN': 'React 多路由示例',
				'en-US': 'React multi-route demo',
			},
		}),
		trustedDescriptor({
			// Vue 多路由示例
			id: 'demoVueRoutes',
			// 端口取 --vue-routes-port
			port: vars.VUE_ROUTES_PORT,
			// Vue 桥
			framework: 'vue',
			// 联邦名
			remoteName: 'demoVueRoutes',
			// 暴露模块
			expose: './VueRoutesApp',
			// 整页路由
			routePath: '/demo-vue-routes',
			// 中英标题
			title: { 'zh-CN': 'Vue 多路由示例', 'en-US': 'Vue multi-route demo' },
		}),
	];
	// 描述符闭集：5 条可信 Remote 覆盖两条框架、两类路由与类插件，1 条不可信 iframe 覆盖 postMessage 桥
	const descriptors: DemoDescriptor[] = [
		// 先放 4 条可信 Remote
		...trusted,
		// 第五条：不可信 iframe，走 attachIframeBridge 的 postMessage 桥
		{
			// 不可信插件 id 也是 connectIframeHost 的入参
			id: 'demoIframe',
			// untrusted 分支只校验 iframeUrl；entry 仍按 PluginDescriptor 必填给出同一地址
			entry: iframeEntry,
			// iframe 走 iframeUrl 而非 entry
			iframeUrl: iframeEntry,
			// untrusted 触发 attachIframeBridge 的 postMessage RPC 桥
			trust: 'untrusted',
			// 只给三类权限，展示能力裁剪后的 RPC 白名单
			permissions: ['event:channel', 'event:topic', 'ui:toast'],
			// iframe 的通道名同样受 capabilityGate 冻结快照约束
			host: {
				// iframe 同样只声明自己那一套，验证 untrusted 分支的 capabilityGate 裁剪
				channels: demoChannels('demoIframe'),
				// untrusted 分支同样由清单自带 draft → echo 转发契约
				channelRelays: demoRelays('demoIframe'),
				// 同主题订阅验证跨窗镜像后重新裁决
				topics: ['demo.records'],
				// 无写入声明，iframe 不触发宿主 HTTP 写入通知
				writes: [],
				// pointId 与 slot 让 PointSlot 也能挂出 iframe 沙箱
				pointId: 'demo.read',
				// 槽位对齐 demoPoint.slots 的 toolbar
				slot: 'toolbar',
			},
			// 整页路由是 untrusted 插件进入 PluginView 的可靠入口
			routePath: '/demo-iframe',
			// 显式注入，保证 attachIframeBridge 一定被挂载
			injectRoute: true,
			// 与可信插件同版本约束
			hostApiRange: '^1.0.0',
			// 清单展示字段
			version: '1.0.0',
			// 生成即可用
			enabled: true,
			// 侧栏标题
			title: {
				'zh-CN': '不可信 iframe 示例',
				'en-US': 'Untrusted iframe demo',
			},
		},
		// 第六条：类插件，按 OOP 形态封装 activate / deactivate 与专属通道
		trustedDescriptor({
			// 类插件清单 id
			id: 'demoClassPlugin',
			// 端口取 --class-plugin-port
			port: vars.CLASS_PLUGIN_PORT,
			// React 桥
			framework: 'react',
			// 联邦名
			remoteName: 'demoClassPlugin',
			// 暴露模块
			expose: './ClassPluginApp',
			// 整页路由
			routePath: '/demo-class-plugin',
			// 中英标题
			title: {
				'zh-CN': '类插件示例',
				'en-US': 'Class-based plugin demo',
			},
		}),
	];
	// 导入 create 刚生成的开发私钥，签名口径与 runSign 完全共用
	const signer = await importPrivateKey(privatePem);
	// 逐条现签，避免把签名写死进模板后授权字段一改就验签失败
	const signed: Array<Record<string, unknown>> = [];
	// 按 descriptors 顺序签，保证清单文本可复现
	for (const descriptor of descriptors) {
		// signDescriptor 内部走 admissionPayload 与 ECDSA P-256，与 kit 验签同口径
		const signature = await signDescriptor(
			// 用刚导入的开发私钥，公钥已写进 .env.local 供 verifyPlugin 使用
			signer,
			// 描述符转成普通记录，pickAdmission 会跳过未声明的展示字段
			descriptor as unknown as Record<string, unknown>,
		);
		// signatureScheme 必填且只能是 admission-v1，缺省会被 verifyPlugin 拒载
		signed.push({ ...descriptor, signature, signatureScheme: 'admission-v1' });
	}
	// 时间戳取生成时刻，便于排查 emulator 缓存
	return `${JSON.stringify({ updatedAt: new Date().toISOString(), plugins: signed }, null, '\t')}\n`;
}
```

#### 7.3.4 `src/commands/create.ts` — `runCreate` 与 `renderTemplateSet`

```ts
// 对应 §4.4 步骤 1/2/3。一次性生成宿主 + 子项目 + 现签清单
import { access, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEV_PUBLIC_KEY } from '../crypto';
import { buildDemoRegistry } from './demoRegistry';
import {
	// .env.local 两个变量名
	ENV_PUBLIC_KEY,
	ENV_REGISTRY_URL,
	// 开发环境初始化
	initDevEnvironment,
	// 缺失才写的工具
	writeIfMissing,
} from './init';
import { runSign } from './sign';
import {
	// 枚举模板文件
	listTemplateFiles,
	// 读并渲染单个文件
	readRenderedTemplate,
	// 定位模板根
	resolveTemplateRoot,
	// 变量表类型
	type TemplateVars,
	// gitignore 还原
	targetFileName,
} from './templates';

export type CreateOptions = {
	// 生成到哪个父目录下，默认当前工作目录
	cwd?: string;
	// 模板名，默认 host-app
	template?: string;
	// 宿主 Vite 端口，默认 5173
	port?: number;
	// emulator 端口，默认 6292
	registryPort?: number;
	// React 单页可信 Remote 端口，默认 8001（保留旧参数名兼容）
	remotePort?: number;
	// Vue 单页可信 Remote 端口，默认 8003
	vuePort?: number;
	// React 多路由可信 Remote 端口，默认 8005
	reactRoutesPort?: number;
	// Vue 多路由可信 Remote 端口，默认 8007
	vueRoutesPort?: number;
	// 不可信 iframe 子项目端口，默认 8009
	iframePort?: number;
	// 类插件（Class-based Plugin）子项目端口，默认 8011
	classPluginPort?: number;
	// iframe postMessage 频道名，默认与 kit 的 DEFAULT_MF_IFRAME_CHANNEL 一致
	iframeChannel?: string;
	// 关闭示例子项目与现签清单，完整回退到「只出宿主」的旧行为
	demo?: boolean;
	// 目标目录非空时仍补齐缺失文件（不覆盖已有文件）
	force?: boolean;
};

// 项目名白名单正则：字母/数字开头，之后允许点、下划线、连字符
const NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
// 默认模板
const DEFAULT_TEMPLATE = 'host-app';
// 本地产出清单文件名
const REGISTRY_FILE = 'local-registry.json';

/** 读取 CLI 自身包版本与 kit 依赖版本，用于生成项目的 package.json */
async function resolvePackageVersions(): Promise<{
	// CLI 版本
	cliVersion: string;
	// kit 版本（带 ^）
	kitVersion: string;
}> {
	// 当前模块目录
	const here = path.dirname(fileURLToPath(import.meta.url));
	// 两种运行形态下的 CLI package.json 位置
	const candidates = [
		// dist/index.js → ../package.json
		path.resolve(here, '../package.json'),
		// src/commands/*.ts → ../../package.json
		path.resolve(here, '../../package.json'),
	];
	// 逐个候选尝试
	for (const candidate of candidates) {
		try {
			// 读取并解析 package.json
			const pkg = JSON.parse(await readFile(candidate, 'utf8')) as {
				version?: string;
				dependencies?: Record<string, string>;
				devDependencies?: Record<string, string>;
			};
			// CLI 版本缺省回落 0.1.2
			const cliVersion = pkg.version ?? '0.1.2';
			// CLI 不在运行时依赖 kit，版本口径写在 devDependencies（发布时 workspace:^ 会被改写）
			const rawKit =
				pkg.dependencies?.['@dnhyxc-ai/federation-kit'] ??
				pkg.devDependencies?.['@dnhyxc-ai/federation-kit'] ??
				'';
			// 只有 semver 范围才能直接写进生成物
			let kitVersion =
				rawKit.startsWith('^') || rawKit.startsWith('~') ? rawKit : '';
			// workspace: 协议没有 semver，改从同仓/同机已安装的 kit 包读取真实版本
			if (!kitVersion) {
				// 三种可能的 kit 包位置
				for (const kitPkg of [
					// 同仓 packages/federation-kit
					path.resolve(here, '../../federation-kit/package.json'),
					// 本包 node_modules
					path.resolve(
						here,
						'../node_modules/@dnhyxc-ai/federation-kit/package.json',
					),
					// 上层 node_modules
					path.resolve(
						here,
						'../../node_modules/@dnhyxc-ai/federation-kit/package.json',
					),
				]) {
					try {
						// 读取 kit 包版本
						const kit = JSON.parse(await readFile(kitPkg, 'utf8')) as {
							version?: string;
						};
						// 命中版本就拼成 ^x.y.z 并停止
						if (kit.version) {
							kitVersion = `^${kit.version}`;
							break;
						}
					} catch {
						// 该位置没有 kit 包，继续尝试下一个
					}
				}
			}
			// 独立安装的 CLI 拿不到 kit 包时退回同批次已发布版本
			return { cliVersion, kitVersion: kitVersion || '^0.1.2' };
		} catch {
			// 当前候选不存在或不可解析，继续尝试下一个
		}
	}
	// 全部失败时给兜底版本
	return { cliVersion: '0.1.2', kitVersion: '^0.1.2' };
}

/** 校验项目名，拒绝路径穿越与非法 npm 包名字符 */
function assertProjectName(name: string): void {
	if (
		// 不符合白名单字符
		!NAME_RE.test(name) ||
		// 含 .. 可能路径穿越
		name.includes('..') ||
		// 以点开头会变隐藏目录
		name.startsWith('.') ||
		// 以点结尾在部分平台非法
		name.endsWith('.')
	)
		throw new Error(
			`[federation-cli] 非法项目名 ${name}；只允许字母/数字开头，含 . _ - 的单个目录名`,
		);
}

/** 目标目录非空时拒绝覆盖，除非显式 --force（force 也只补缺失文件） */
async function assertTargetDir(
	// 目标目录
	targetDir: string,
	// 是否允许非空
	force: boolean,
): Promise<void> {
	// 默认视为空
	let entries: string[] = [];
	try {
		// 读目录项
		entries = await readdir(targetDir);
	} catch {
		// 目录不存在直接返回，后续写入时自动创建
		return;
	}
	// 非空且未显式 --force 时拒绝
	if (entries.length > 0 && !force)
		throw new Error(
			`[federation-cli] 目录已存在且非空：${targetDir}；换一个名字，或加 --force 只补齐缺失文件`,
		);
}

/** 文件是否存在；用于决定 --force 下清单与密钥是否复用 */
async function exists(filePath: string): Promise<boolean> {
	try {
		// 能 access 即存在
		await access(filePath);
		return true;
	} catch {
		// 不存在或无权限一律视为不存在
		return false;
	}
}

/** 对应 §4.4 步骤 2。把单个模板根渲染到目标目录，复用同一套占位符与越界防护 */
export async function renderTemplateSet(
	// 模板根目录名，由 resolveTemplateRoot 按 dist / tsx 直跑 / 命令直跑定位
	template: string,
	// 本次渲染的目标目录，宿主是 <name>/，子项目是 <name>/demo-apps/*
	targetDir: string,
	// 同一份变量表，保证端口与项目名在三份工程里不漂移
	vars: TemplateVars,
	// 返回写入与跳过计数，交给 runCreate 汇总输出
): Promise<{ written: number; skipped: number }> {
	// 复用现有模板定位，兼容 dist 产物 / tsx 直跑 / 命令文件直跑三种位置
	const root = await resolveTemplateRoot(template);
	// 累计写入数，让 create 的输出一次报出总数
	let written = 0;
	// 累计跳过数，--force 语义与现状保持一致
	let skipped = 0;
	// 枚举排序后写入，保证同参数两次生成的文件顺序一致
	for (const rel of await listTemplateFiles(root)) {
		// 同一套 __VAR__ 渲染，端口与项目名不会在子项目里漂移
		const contents = await readRenderedTemplate(root, rel, vars);
		// 根级 gitignore 去点号后还原成 .gitignore
		const target = path.join(targetDir, targetFileName(rel));
		// 模板相对路径不允许写出目标目录，沿用 create 已有防护
		if (!target.startsWith(`${targetDir}${path.sep}`))
			// 抛错终止本次生成，不留下越界写出的半个文件
			throw new Error(`[federation-cli] 模板路径越界：${rel}`);
		// 统一走 writeIfMissing，不为子项目另写一套覆盖策略
		if (await writeIfMissing(target, contents)) written++;
		// 已存在文件时只累加跳过数，--force 也不覆盖用户代码
		else skipped++;
	}
	// 返回计数给 runCreate 汇总
	return { written, skipped };
}

/** 生成完整宿主项目骨架，并按示例模式自动接入子项目、现签清单与自检 */
export async function runCreate(
	// 项目名，第一个位置参数
	name?: string,
	// 全部可选参数
	options: CreateOptions = {},
): Promise<void> {
	// 缺项目名直接报错
	if (!name)
		throw new Error(
			'[federation-cli] create 需要项目名：federation-cli create <name> [--cwd <dir>]',
		);
	// 校验项目名合法性
	assertProjectName(name);

	// 模板名缺省 host-app
	const template = options.template ?? DEFAULT_TEMPLATE;
	// 宿主端口缺省 5173
	const port = options.port ?? 5173;
	// 清单服务端口缺省 6292
	const registryPort = options.registryPort ?? 6292;
	// React 单页端口缺省 8001
	const remotePort = options.remotePort ?? 8001;
	// Vue 单页端口缺省 8003
	const vuePort = options.vuePort ?? 8003;
	// React 多路由端口缺省 8005
	const reactRoutesPort = options.reactRoutesPort ?? 8005;
	// Vue 多路由端口缺省 8007
	const vueRoutesPort = options.vueRoutesPort ?? 8007;
	// iframe 端口缺省 8009
	const iframePort = options.iframePort ?? 8009;
	// 类插件端口缺省 8011
	const classPluginPort = options.classPluginPort ?? 8011;
	// iframe 频道名缺省与 kit 常量一致
	const iframeChannel = options.iframeChannel ?? 'dnhyxc-mf-iframe';
	// 只要没显式传 demo:false 就出示例
	const demo = options.demo !== false;
	// 父目录绝对路径
	const parent = path.resolve(options.cwd ?? process.cwd());
	// 目标目录绝对路径
	const targetDir = path.resolve(parent, name);
	// 解析后必须仍在父目录下，杜绝 ../ 逃逸
	if (!targetDir.startsWith(`${parent}${path.sep}`))
		throw new Error(`[federation-cli] 目标目录越界：${targetDir}`);
	// 非空目录默认拒绝，--force 放行
	await assertTargetDir(targetDir, options.force ?? false);

	// 解析 CLI 与 kit 版本
	const { cliVersion, kitVersion } = await resolvePackageVersions();
	// 端口与频道名的唯一来源：宿主、子项目、清单共用这一份变量表
	const vars: TemplateVars = {
		// 项目名（同时用于 styleIsolation 根标记与 localStorage 前缀）
		PROJECT_NAME: name,
		// 宿主端口
		DEV_PORT: String(port),
		// 清单服务端口
		REGISTRY_PORT: String(registryPort),
		// React 单页端口
		REMOTE_PORT: String(remotePort),
		// Vue 单页端口
		VUE_PORT: String(vuePort),
		// React 多路由端口
		REACT_ROUTES_PORT: String(reactRoutesPort),
		// Vue 多路由端口
		VUE_ROUTES_PORT: String(vueRoutesPort),
		// iframe 端口
		IFRAME_PORT: String(iframePort),
		// 类插件端口
		CLASS_PLUGIN_PORT: String(classPluginPort),
		// iframe 频道名
		IFRAME_CHANNEL: iframeChannel,
		// 生成物 package.json 写 ^__KIT_VERSION__，这里去掉前缀符
		KIT_VERSION: kitVersion.replace(/^\^|^~/, ''),
		// 生成物 devDependencies 里的 CLI 版本
		CLI_VERSION: cliVersion,
	};

	// 清单路径
	const registryPath = path.join(targetDir, REGISTRY_FILE);
	// --force 且清单已存在时跳过覆盖，并复用旧密钥避免旧签名作废
	const registryExists = await exists(registryPath);

	// 先渲染宿主模板
	const host = await renderTemplateSet(template, targetDir, vars);
	// 汇总写入数
	let written = host.written;
	// 汇总跳过数
	let skipped = host.skipped;
	// 示例模式才渲染子项目与 workspace
	if (demo) {
		// 5 个可信 MF Remote（React/Vue × 单页/多路由 + 类插件）+ 1 个不可信 iframe
		// 统一在此声明，端口由同一份 vars 下发，新增示例只需加一行
		const demoApps: ReadonlyArray<readonly [string, string]> = [
			// 模板名 → 目标目录名
			['demo-remote', 'remote'],
			// Vue 单页
			['demo-vue', 'vue'],
			// React 多路由
			['demo-react-routes', 'react-routes'],
			// Vue 多路由
			['demo-vue-routes', 'vue-routes'],
			// 类插件
			['demo-class-plugin', 'class-plugin'],
			// 不可信 iframe
			['demo-iframe', 'iframe'],
		];
		// 逐个渲染独立物理工程，互不覆盖，--force 语义保持一致
		for (const [templateName, dirName] of demoApps) {
			// 渲染到 demo-apps/<dir>
			const result = await renderTemplateSet(
				templateName,
				path.join(targetDir, 'demo-apps', dirName),
				vars,
			);
			// 累加写入数
			written += result.written;
			// 累加跳过数
			skipped += result.skipped;
		}
		// workspace 清单与并行启动脚本只在示例模式落到宿主根目录
		const workspace = await renderTemplateSet(
			'demo-workspace',
			targetDir,
			vars,
		);
		// 累加写入数
		written += workspace.written;
		// 累加跳过数
		skipped += workspace.skipped;
	} else {
		// 旧路径：去掉指向 demo 专属脚本的 dev:demo，避免留下悬空命令
		const pkgPath = path.join(targetDir, 'package.json');
		// 读宿主 package.json
		const pkg = JSON.parse(await readFile(pkgPath, 'utf8')) as {
			scripts?: Record<string, string>;
		};
		// 只有确实存在 dev:demo 才改写，避免无意义重写文件
		if (pkg.scripts && Object.hasOwn(pkg.scripts, 'dev:demo')) {
			// 删掉悬空脚本
			delete pkg.scripts['dev:demo'];
			// 用制表符缩进写回，保持与模板一致
			await writeFile(pkgPath, `${JSON.stringify(pkg, null, '\t')}\n`, 'utf8');
		}
	}

	// create 与 init 共用同一份密钥/.env.local/.gitignore/清单初始化；放在模板渲染之后
	const env = await initDevEnvironment(targetDir, {
		// 清单地址端口取 --registry-port
		registryPort,
		// 示例清单已存在时复用旧密钥，旧签名继续有效
		reuseKeys: demo && registryExists,
	});

	// 清单现签：只在示例模式且清单原本缺失时写入，--force 沿用不覆盖语义
	let signedRegistry = false;
	if (demo && !registryExists) {
		// buildDemoRegistry 是唯一描述符与签名来源，端口变化自动跟上
		const text = await buildDemoRegistry(vars, env.privatePem);
		// initDevEnvironment 可能刚写过空清单；此处是「本次新建」分支，直接覆盖为空壳
		await writeFile(registryPath, text, 'utf8');
		// 标记本次确实现签
		signedRegistry = true;
		// runSign --check 用开发公钥逐条验签；路径用绝对路径避免受 cwd 影响
		const previousExit = process.exitCode;
		// 复用 sign 命令的验签逻辑，保证「签得了就验得过」
		await runSign({
			// 待验签清单
			registry: registryPath,
			// 用刚生成的开发公钥
			publicKey: path.join(targetDir, DEV_PUBLIC_KEY),
			// 只验不改
			check: true,
		});
		// runSign 失败时只置 exitCode，不抛错；这里显式转成终止异常
		const failed = process.exitCode && process.exitCode !== previousExit;
		// 失败则终止
		if (failed) {
			// 还原外层退出码，交给抛错统一处理
			process.exitCode = previousExit;
			// 抛出可读错误，避免留下半可用清单
			throw new Error(
				`[federation-cli] 示例清单验签失败；已终止，避免留下半可用清单：${registryPath}`,
			);
		}
	}

	// 输出生成摘要：文件数 + 模板说明
	console.log(
		`create ok: 已在 ${targetDir} 生成 ${written} 个文件（模板 ${template}${demo ? ' + 5 个可信 Remote（含类插件）+ demo-iframe + demo-workspace' : ''}）`,
	);
	// 有跳过时额外提示
	if (skipped > 0)
		console.log(`create ok: 跳过 ${skipped} 个已存在文件（未覆盖）`);
	// 输出 .env.local 写入结果
	console.log(
		`create ok: .env.local 写入 ${ENV_PUBLIC_KEY} 与 ${ENV_REGISTRY_URL}=${env.registryUrl}`,
	);
	// 示例模式的 next 指引
	if (demo) {
		// 本次现签成功
		if (signedRegistry)
			console.log(
				'create ok: local-registry.json 已写入 6 条现签示例描述符并通过验签自检',
			);
		// 复用了旧清单
		else if (registryExists)
			console.log(
				'create ok: 已跳过清单（local-registry.json 已存在，未覆盖）',
			);
		// 安装依赖
		console.log(`next: cd ${name} && pnpm install`);
		// 并行启动宿主、6 个子项目与清单服务
		console.log('next: pnpm dev:demo   # 一次起宿主、6 个子项目与清单服务');
		// 打开宿主并按 [mf-demo] 过滤
		console.log(
			`next: 打开 http://127.0.0.1:${port}/ 并按 [mf-demo] 过滤控制台`,
		);
	} else {
		// 只出宿主：先装依赖
		console.log(`next: cd ${name} && pnpm install`);
		// 起清单服务
		console.log('next: pnpm federation:emulator   # 托管 local-registry.json');
		// 起宿主
		console.log(`next: pnpm dev                   # 宿主 Vite ${port}`);
		// 手写插件后签名与校验
		console.log(
			'next: 把插件写进 local-registry.json 后执行 pnpm federation:sign / pnpm federation:check',
		);
	}
}
```

#### 7.3.5 `src/commands/init.ts` 新增：`initDevEnvironment` 与模板升级

```ts
// 开发环境变量名：init 与 create 共用同一份 .env.local 契约
export const ENV_PUBLIC_KEY = 'VITE_FEDERATION_SIGNATURE_PUBLIC_KEY';
export const ENV_REGISTRY_URL = 'VITE_FEDERATION_REGISTRY_URL';

export type DevEnvironmentOptions = {
	// emulator 端口，决定写入 .env.local 的清单地址
	registryPort?: number;
	// --force 且清单已存在时复用旧密钥，避免把已签清单作废
	reuseKeys?: boolean;
};

/** 初始化开发签名环境：密钥对、.env.local、.gitignore 与本地清单 */
export async function initDevEnvironment(
	// 宿主项目根目录，默认当前工作目录
	cwd = process.cwd(),
	// 可选：清单端口与是否复用密钥
	options: DevEnvironmentOptions = {},
): Promise<{
	// 写入 .env.local 的公钥 base64
	publicBase64: string;
	// 写入 .env.local 的清单地址
	registryUrl: string;
	// 本次是否新建了空清单
	wroteRegistry: boolean;
	// 现签清单所需的开发私钥，与写入 .federation/ 的内容一致
	privatePem: string;
}> {
	// 清单地址由端口拼出，与 emulator 托管路径一致
	const registryUrl = `http://127.0.0.1:${options.registryPort ?? 6292}/local-registry.json`;
	// 开发密钥目录 .federation
	const keyDir = path.join(cwd, DEV_KEY_DIR);
	// 确保目录存在
	await mkdir(keyDir, { recursive: true });
	// 复用路径：--force 且已有清单时，重新生成密钥会让旧签名全部失效
	let pair: {
		privatePem: string;
		publicPem: string;
		publicBase64: string;
	} | null = null;
	// 需要复用时先尝试读旧密钥
	if (options.reuseKeys) {
		try {
			// 读开发私钥
			const privatePem = await readFile(
				path.join(keyDir, 'dev-private.pem'),
				'utf8',
			);
			// 读开发公钥
			const publicPem = await readFile(
				path.join(keyDir, 'dev-public.pem'),
				'utf8',
			);
			// 公钥 base64 与 .env.local 口径一致，去掉 PEM 头尾与空白
			pair = {
				privatePem,
				publicPem,
				publicBase64: publicPem
					.replace(/-----BEGIN [A-Z ]+-----/g, '')
					.replace(/-----END [A-Z ]+-----/g, '')
					.replace(/\s+/g, ''),
			};
		} catch {
			// 密钥缺失时退回重新生成
			pair = null;
		}
	}
	// 没有可复用密钥就新生成一对
	if (!pair) {
		// WebCrypto 生成 ECDSA P-256 密钥对
		pair = await generateDevKeyPair();
		// 私钥权限 0600，只允许当前用户读写
		await writeFile(path.join(keyDir, 'dev-private.pem'), pair.privatePem, {
			mode: 0o600,
		});
		// 公钥可公读
		await writeFile(path.join(keyDir, 'dev-public.pem'), pair.publicPem);
	}

	// .env.local 路径
	const envPath = path.join(cwd, '.env.local');
	// 默认空内容
	let env = '';
	try {
		// 已存在则读出来保留其它变量
		env = await readFile(envPath, 'utf8');
	} catch {
		// 不存在视为空
		env = '';
	}
	// 先过滤掉旧的两项，避免重复追加
	const lines = env
		.split('\n')
		.filter(
			(line) =>
				// 旧的公钥行
				!line.startsWith(`${ENV_PUBLIC_KEY}=`) &&
				// 旧的清单地址行
				!line.startsWith(`${ENV_REGISTRY_URL}=`),
		);
	// 拼接：原内容去尾空行 + 新的两项；trimStart 处理首次文件为空的情况
	const nextEnv =
		`${lines.join('\n').replace(/\n+$/, '')}\n${ENV_PUBLIC_KEY}=${pair.publicBase64}\n${ENV_REGISTRY_URL}=${registryUrl}\n`.trimStart();
	// 写回
	await writeFile(envPath, nextEnv);

	// .gitignore 路径
	const ignorePath = path.join(cwd, '.gitignore');
	// 默认空内容
	let ignore = '';
	try {
		// 已存在则读取
		ignore = await readFile(ignorePath, 'utf8');
	} catch {
		// 不存在视为空
		ignore = '';
	}
	// 没有 .federation/ 这一行才追加，保证幂等
	if (!ignore.split('\n').some((line) => line.trim() === `${DEV_KEY_DIR}/`)) {
		// 追加目录（模板里的 gitignore 已统一由 init 负责落这一行）
		await writeFile(
			ignorePath,
			`${ignore.replace(/\n+$/, '')}\n${DEV_KEY_DIR}/\n`.trimStart(),
		);
	}

	// 本地清单只在缺失时生成，重复 init / create 不覆盖用户已填的插件
	const wroteRegistry = await writeIfMissing(
		path.join(cwd, 'local-registry.json'),
		registryTemplate(),
	);
	// 返回四项结果供 runCreate / runInit 使用
	return {
		publicBase64: pair.publicBase64,
		registryUrl,
		wroteRegistry,
		privatePem: pair.privatePem,
	};
}
```

**`init.ts` 模板常量升级对照**（`HOST_TEMPLATE` / `PLUGIN_TEMPLATE` / `SHADCN_*`）：

| 常量 | 改动前（12-29） | 改动后（12-31） |
| --- | --- | --- |
| `HOST_TEMPLATE`（写 `federation/host.tsx`） | `<FederationApp>` + `<ExtensionSlot>` + 旧 `createFederation` | `createFederationApp({ hostApiVersion, signaturePublicKey, registry, presets: [presetReact()], extensionPoints })` + `<FederationAppProvider app baseRoutes>` + `<PointSlot pointId="demo.read" slot="toolbar" context={{ bookId: 'demo' }} renderContribution>` + `<PluginRenderer key={`${item.pluginId}:${item.pointId}:${item.slot}`}>` |
| `PLUGIN_TEMPLATE`（写 `federation/plugin.tsx`） | `activate(api)` 注册扩展点 + default 组件 | 不变，仍为 `api.registerExtension?.({ pointId, slot })` + `export default function Plugin({ api })` |
| `SHADCN_APP_TEMPLATE`（写 `src/federation.ts`） | 无 | `createFederationApp` + `presets: [presetShadcn({ toast: createShadcnToastCapability(toast) })]`，并导出 `demoPoint` 扩展点定义 |
| `SHADCN_HOST_TEMPLATE`（写 `federation/host.tsx`） | 无 | `<FederationAppProvider app={federationApp} baseRoutes>` + `<PointSlot>` + `<PluginRenderer>` |
| `SHADCN_VITE_SNIPPET`（写 `federation/vite.config.snippet.ts`） | 无 | `federation({ name: 'host', filename: 'remoteEntry.js', shared: { react / react-dom singleton }, hostInitInjectLocation: 'entry', dts: false })` + `resolve.dedupe` + `optimizeDeps.exclude` |
| 模板文件本身 | 无 | 物理模板在 `templates/{host-app,demo-*,demo-workspace}/**`；`init` 只生成 `federation/host.tsx`、`federation/plugin.tsx`（shadcn 另加两份），不生成项目骨架 |

#### 7.3.6 `src/commands/check.ts` — 清单通道契约静态对齐

```ts
// federation-cli check：清单通道契约静态对齐校验（只读、不验签、不联网）
// 复用运行期 relayViolation 的三条同名规则，把配置错误前移到签名之前暴露
import fs from 'node:fs';

// 描述符只取本命令关心的字段；其余字段不参与对齐校验
type CheckDescriptor = {
	// 描述符 id：问题输出用它定位
	id: string;
	// 只看 event:channel：没有该权限时运行期既不计入声明并集，也整段跳过 relay
	permissions?: string[];
	// host 子对象：channels 白名单与自描述转发契约
	host?: {
		// 本插件声明的通道短名白名单
		channels?: string[];
		// 私有回写转发契约，与运行期 HostChannelRelay 同形
		channelRelays?: Array<{ from: string; to: string }>;
	};
};

// 清单顶层形状与 sign 一致：{ plugins: [...] }
type CheckRegistry = {
	// 插件描述符列表
	plugins: CheckDescriptor[];
};

// 与运行期 relayViolation 同名的三条规则在这里静态复跑；
// 原因字符串是 CLI 与 kit 之间唯一的「字符串契约」，改动必须两侧同步
function relayViolationStatic(
	// 单条转发契约
	relay: { from: string; to: string },
	// 本插件自己的白名单，校验 from
	own: ReadonlySet<string>,
	// 全部具备 event:channel 权限插件的 channels 并集，校验 to
	declared: ReadonlySet<string>,
	// 受限名单，to 命中即违规
	restricted: ReadonlySet<string>,
): string | null {
	// from 必须在本插件白名单内：防止越权读私有通道
	if (!own.has(relay.from)) return 'relay-from-not-declared-by-plugin';
	// to 命中受限名单：防止私有数据回流受限通道
	if (restricted.has(relay.to)) return 'relay-to-restricted';
	// to 必须在声明并集内：防止把私有数据广播到未授权通道
	if (!declared.has(relay.to)) return 'relay-to-not-declared';
	// 三条全过才视为合法转发契约
	return null;
}

// 命令入口：只读解析，不验签、不联网；问题逐条打印并以退出码 1 失败
export function runCheck(opts: {
	// 清单路径
	registry?: string;
	// 宿主种子 key 列表（逗号分隔）
	seeds?: string;
	// 受限名单（逗号分隔）
	restricted?: string;
}): void {
	// 清单路径缺省取约定位置 local-registry.json，与 sign 的默认一致
	const file = opts.registry ?? 'local-registry.json';
	// 解析失败直接报 PARSE_ERROR：JSON 坏掉时后续规则无从谈起
	let data: CheckRegistry;
	try {
		// 同步读并解析
		data = JSON.parse(fs.readFileSync(file, 'utf8')) as CheckRegistry;
	} catch (error) {
		// 统一输出可读原因，交给顶层 catch 以非零退出码结束
		const message = error instanceof Error ? error.message : String(error);
		// 抛出带前缀的解析错误
		throw new Error(`[check] PARSE_ERROR: ${message}`);
	}
	// 顶层必须是带 plugins 数组的清单；形状不对同样视为解析失败
	if (!Array.isArray(data.plugins)) {
		// 缺 plugins 数组直接失败
		throw new Error('[check] PARSE_ERROR: 清单缺少 plugins 数组');
	}
	// 声明并集 = 具备 event:channel 权限插件的 host.channels 汇总，
	// 与运行期 declaredHostChannels() 的过滤口径一致
	const declared = new Set(
		data.plugins
			// 只收具备 event:channel 权限的插件
			.filter((d) => d.permissions?.includes('event:channel'))
			// 摊平它们的 channels
			.flatMap((d) => d.host?.channels ?? []),
	);
	// 受限名单来自 --restricted 逗号分隔参数；缺省为空集，与内核默认一致
	const restricted = new Set(
		// 切分并过滤空串
		(opts.restricted ?? '').split(',').filter(Boolean),
	);
	// 问题桶：字符串条目按「descId 原因 细节」输出
	const problems: string[] = [];

	// 第一轮：逐描述符校验自身 channels 与 relays
	for (const d of data.plugins) {
		// channels 为空不算错误（拒绝全部通道是合法声明），重复才算
		const channels = d.host?.channels ?? [];
		// 重复短名会让并集统计与排查失真，静态期直接拦下
		if (new Set(channels).size !== channels.length) {
			// 重复短名直接记问题：让并集统计与排查都建立在唯一短名上
			problems.push(`${d.id} duplicate-channels: ${channels.join(',')}`);
		}
		// 声明了转发契约但没有 event:channel 权限：运行期整段跳过，提前告知
		const relays = d.host?.channelRelays ?? [];
		if (relays.length > 0 && !d.permissions?.includes('event:channel')) {
			// 有转发契约却没通道权限：运行期整段跳过，签名前告知最省事
			problems.push(`${d.id} relay-without-event-channel-permission`);
			// 该插件不参与运行期 relay 推导，继续跑三规则只会产生误导性报错
			continue;
		}
		// 逐条 relay 静态复跑运行期三规则
		const own = new Set(channels);
		for (const relay of relays) {
			// 命中规则则记问题；原因字符串与运行期 deny 同名，可直接搜文档
			const reason = relayViolationStatic(relay, own, declared, restricted);
			// 有违规立刻记下 from→to 细节
			if (reason)
				problems.push(`${d.id} ${reason}: ${relay.from}->${relay.to}`);
		}
	}

	// 第二轮：可选校验宿主种子 key ⊆ 声明并集且不在受限名单
	for (const seed of (opts.seeds ?? '').split(',').filter(Boolean)) {
		// 未声明：运行期会记 bridge.seed:* 单条丢弃，签名前就能修
		if (!declared.has(seed))
			problems.push(`seed host-channel-not-declared: ${seed}`);
		// 命中受限：运行期同样丢弃，且属于宿主私有敏感通道，必须修
		else if (restricted.has(seed))
			problems.push(`seed host-channel-restricted: ${seed}`);
	}

	// 有问题：逐条输出并以非零退出码结束，方便 CI 卡住合并
	if (problems.length > 0) {
		// 逐条打到 stderr：stdout 留给可预期的 PASS 输出
		for (const p of problems) console.error(`[check] ${p}`);
		// 退出码 1 是本命令唯一的失败信号，输出格式不承诺稳定
		process.exitCode = 1;
		// 用 exitCode 而不是 process.exit：让 Node 自然收尾、冲刷输出流
		return;
	}
	// 全部通过：打印 PASS，交给下一步 sign
	console.log(`check ok: ${data.plugins.length} descriptors aligned`);
}
```

### 7.4 `create` 与模板目录对照表

| `runCreate` 的一行调用 | 模板目录 | 写入位置 | 产出要点 |
| --- | --- | --- | --- |
| `renderTemplateSet(template, targetDir, vars)`（`--template` 默认 `host-app`） | `templates/host-app/` | `<name>/` | `index.html`、`vite.config.ts`、`package.json`（`dev:demo`、`federation:sign/check/types/emulator`）、`tsconfig*.json`、`components.json`、`.gitignore`、`src/**`（`main.tsx` / `App.tsx` / `router/` / `layout/` / `views/` / `theme/` / `components/` / `lib/` / `federation/**`） |
| `['demo-remote','remote']` | `templates/demo-remote/` | `demo-apps/remote/` | React 单页可信 Remote（8001），`manifest: true`、`expose './DemoApp'`，`Home` + `demo/comms.ts` 7 类动作 |
| `['demo-vue','vue']` | `templates/demo-vue/` | `demo-apps/vue/` | Vue 单页（8003），`expose './VueApp'`，`mount(el, bridge)` + `app.provide(bridgeKey, reactive(bridge))` |
| `['demo-react-routes','react-routes']` | `templates/demo-react-routes/` | `demo-apps/react-routes/` | React 多路由（8005），`NavigationProvider` + `api.navigate` 写 URL 子树，内部 3 页 |
| `['demo-vue-routes','vue-routes']` | `templates/demo-vue-routes/` | `demo-apps/vue-routes/` | Vue 多路由（8007），`createHostRouter(base)` 按整页态 / 扩展点态切 history，3 页 |
| `['demo-class-plugin','class-plugin']` | `templates/demo-class-plugin/` | `demo-apps/class-plugin/` | 类插件（8011），`abstract class FederationPlugin` + `DemoClassPlugin` 单例，named `activate/deactivate` |
| `['demo-iframe','iframe']` | `templates/demo-iframe/` | `demo-apps/iframe/` | 不可信 iframe（8009），无 MF，`connectIframeHost` 握手 + `applyHostAppearance` |
| `renderTemplateSet('demo-workspace', targetDir, vars)` | `templates/demo-workspace/` | `<name>/` 根 | `pnpm-workspace.yaml`（`packages: ['.', 'demo-apps/*']`）、`scripts/dev-demo.mjs`（8 条命令并行） |
| `buildDemoRegistry(vars, env.privatePem)` | —（代码生成，无模板） | `<name>/local-registry.json` | 6 条描述符：`demoRemote → demoVue → demoReactRoutes → demoVueRoutes → demoIframe → demoClassPlugin`，均带 `signature` 与 `signatureScheme: 'admission-v1'` |
| `initDevEnvironment(targetDir, …)` | —（代码生成，无模板） | `<name>/.federation/`、`.env.local`、`.gitignore`、`local-registry.json` | 密钥对（`reuseKeys` 可复用）、`VITE_FEDERATION_SIGNATURE_PUBLIC_KEY`、`VITE_FEDERATION_REGISTRY_URL=http://127.0.0.1:<registryPort>/local-registry.json`、`.federation/` 进忽略、空清单（若刚才未写） |

### 7.5 注意事项 / 风险点

| # | 风险 | 说明 | 规避 |
| --- | --- | --- | --- |
| C1 | 端口、频道、清单三处口径漂移 | `TemplateVars` 之外手改任何一处都会让清单 entry 与子项目端口不一致，宿主拉清单或验签失败 | 统一由 `runCreate` 组装 `vars`；改端口重新 `create` 或手工改完跑 `federation-cli sign` |
| C2 | `--force` 覆盖用户代码 | 语义定为「只补缺失文件」 | `renderTemplateSet` 统一走 `writeIfMissing`；`--force` 不重写已有清单与密钥 |
| C3 | `--force` 重生成密钥使旧签名失效 | 旧清单由旧密钥签，换密钥后全部验签失败 | `reuseKeys: demo && registryExists`；测试断言 `--force` 前后清单与公钥字节一致 |
| C4 | 未替换的 `__VAR__` 占位泄漏进产物 | `renderTemplate` 对未提供变量原样保留 | 测试遍历生成物断言不残留 `/__[A-Z0-9_]+__/`（`.pem` / `.svg` 除外） |
| C5 | `create` 参数被误解析 | `parseArgs` 会把 `--port 5300` 的 `5300` 当位置参数 | `parseCreateArgs` 显式列出 11 个有值 flag，先消费取值再判项目名 |
| C6 | 描述符顺序漂移 | 测试按 `demoRemote, demoVue, demoReactRoutes, demoVueRoutes, demoIframe, demoClassPlugin` 断言 id 数组 | 新增示例只追加、不插队；`buildDemoRegistry` 按 descriptors 顺序签 |
| C7 | `runSign --check` 失败不抛错 | `runSign` 只用 `process.exitCode` 表达失败 | `runCreate` 比较前后 `exitCode`，变化即把退出码还原并抛错终止 |
| C8 | `--no-demo` 留下悬空 `dev:demo` | 宿主 `package.json` 模板里始终带 `dev:demo` | `runCreate` 在 `--no-demo` 分支删除该脚本（`Object.hasOwn` 命中才写回） |
| C9 | `check` 输出格式被自动化脚本依赖 | 原因字符串与运行期 `relayViolation` 同名，属于「字符串契约」 | 改动三规则原因字符串必须 CLI 与 kit 两侧同步；输出格式本身不承诺稳定，只看退出码 |
| C10 | 模板目录污染 | 模板里残留 `node_modules` / `.DS_Store` 会被一起复制 | `listTemplateFiles` 显式跳过；打包 `files` 白名单只含 `dist` / `templates` / `README.md` |

### 7.6 验收清单（命令层）

| # | 用例 | 步骤 | 期望 |
| --- | --- | --- | --- |
| C-AC1 | `create` 骨架 | `federation-cli create demo-host --cwd <tmp>` | 生成宿主骨架、`.env.local`、`.federation/`、`local-registry.json`；输出 `create ok:` 与两条 `next:` |
| C-AC2 | 7 工程与 workspace 脚本 | 检查 `<tmp>/demo-host` | 宿主 + `demo-apps/{remote,vue,react-routes,vue-routes,class-plugin,iframe}` + `pnpm-workspace.yaml` + `scripts/dev-demo.mjs` |
| C-AC3 | 端口参数全链路 | `create p --port 5300 --remote-port 8101` | 宿主 vite `port: 5300`；`demo-apps/remote/vite.config.ts` `port = 8101`；清单 `entry` 为 `http://127.0.0.1:8101/mf-manifest.json` |
| C-AC4 | 清单现签与自检 | 查看输出与 `local-registry.json` | 输出 `OK  6 plugins` 与「现签示例描述符」；6 条 `signatureScheme === 'admission-v1'`；再跑 `sign --check` 通过 |
| C-AC5 | `--force` 只补缺失 | 改一个文件后再 `create demo-host --force` | 输出「跳过 N 个已存在文件」与「已跳过清单」；被改文件不被覆盖；清单与 `dev-public.pem` 字节不变 |
| C-AC6 | `--no-demo` 回退 | `create bare-host --no-demo` | 无 `demo-apps/`、无 `dev-demo.mjs`、清单为空；`package.json` 不含 `dev:demo` |
| C-AC7 | 非法输入 | `create` 缺名 / `create ../x` / 非空目录不带 `--force` / `--template nope` | 分别报「需要项目名」「非法项目名」「目录已存在且非空」「找不到模板」 |
| C-AC8 | `check` 三规则 | 破坏 `local-registry.json` 中一条 relay（改 `from` / 改 `to` 为受限 / 改 `to` 为未声明）后 `check --registry ...` | 分别输出 `relay-from-not-declared-by-plugin` / `relay-to-restricted` / `relay-to-not-declared`，退出码 1 |
| C-AC9 | `check` 重复与权限 | 复制 `host.channels` 中一项；删掉 `event:channel` 权限 | 输出 `duplicate-channels` 与 `relay-without-event-channel-permission` |
| C-AC10 | `check` 种子 | `check --seeds userInfo,getUserInfo --restricted getUserInfo` | `userInfo` 通过（已声明且未受限）；`getUserInfo` 报 `host-channel-not-declared`（若未声明）或 `host-channel-restricted` |
| C-AC11 | `init` 兼容旧路径 | 在已有 React + Vite 项目执行 `init` / `init --template shadcn-vite` | 生成密钥、`.env.local`、`federation/host.tsx`、`federation/plugin.tsx`（shadcn 另生成 `src/federation.ts`、`federation/vite.config.snippet.ts`）；`host.tsx` 使用 `createFederationApp` + `FederationAppProvider` + `PointSlot` + `PluginRenderer` |
| C-AC12 | 测试门禁 | `pnpm --filter @dnhyxc-ai/federation-cli test`（含 `pretest` 构建） | `test/cli.test.ts` 全部用例通过（含生成物 import 图环检测、无占位残留、8 进程脚本断言） |

## 8. 2027-01-01 现行口径：最小宿主三步

> 本节只统一最小宿主的导入入口与 React 绑定口径；`create` 脚手架、模板与通信演示细节由 [CLI模板与通信演示.md](./CLI模板与通信演示.md) 承载。

```tsx
// 第 1 步：从 kit 根入口导入内核、预设、Provider、槽位与插件渲染器
import {
// createFederationApp：声明式宿主唯一内核入口
	createFederationApp,
// presetReact：Web 默认预设
	presetReact,
// FederationAppProvider：托管启动与受控 Router
	FederationAppProvider,
// PointSlot：扩展点槽位组件（旧 ExtensionSlot 已删除）
	PointSlot,
// PluginRenderer：统一插件渲染入口
	PluginRenderer,
// defineExtensionPoint：编译声明式扩展点定义
	defineExtensionPoint,
// 类型：Portal 贡献渲染上下文
	type ExtensionContributionRenderer,
} from '@dnhyxc-ai/federation-kit';
// 宿主根节点创建
import { createRoot } from 'react-dom/client';
// 路由布局出口
import { Outlet } from 'react-router';
// 本仓声明扩展点闭集
const demoPoint = defineExtensionPoint({
// 扩展点 id
	id: 'demo.read',
// 槽位闭集
	slots: [{ name: 'toolbar', kind: 'toolbar' }],
// 上下文白名单
	contextKeys: ['bookId'],
});
// 宿主实例：公钥与清单地址由 federation-cli 写入 .env.local
const app = createFederationApp({
// 契约版本号
	hostApiVersion: '1.0.0',
// 验签公钥
	signaturePublicKey: import.meta.env.VITE_FEDERATION_SIGNATURE_PUBLIC_KEY,
// 清单地址
	registry: { url: import.meta.env.VITE_FEDERATION_REGISTRY_URL },
// 默认 Web 预设
	presets: [presetReact()],
// 扩展点定义与堆叠规则
	extensionPoints: { definitions: [demoPoint], stacks: [] },
});
// 业务页：用 PointSlot 渲染插件贡献
function HostPage() {
// 返回页面结构
	return (
// 页面主体
		<main>
// 页面标题
			<h1>Federation Host</h1>
// 槽位：发布白名单上下文并渲染贡献
			<PointSlot pointId="demo.read" slot="toolbar" context={{ bookId: 'demo' }} />
// 结束 main
		</main>
// 结束返回
	);
// 结束页面组件
}
// 第 2 步：用 FederationAppProvider 托管启动与路由
createRoot(document.getElementById('root')!).render(
// Provider 根挂载
	<FederationAppProvider
// 宿主实例句柄
		app={app}
// 静态路由表：默认页展示 HostPage
		baseRoutes={[{ element: <Outlet />, children: [{ index: true, element: <HostPage /> }] }]}
// 结束 Provider
	/>,
// 结束渲染调用
);
// 第 3 步：插件侧统一使用 activate(api) / deactivate()
export function activate(_api: unknown): void {
// 插件激活：通过宿主提供的 api.registerExtension 等能力登记贡献
// （具体 api 类型由 federation-cli types 生成的 HostApi 提供）
}
// 插件卸载：释放插件在 activate 中登记的监听与资源
export function deactivate(): void {
// 卸载时由运行时调用
}
```
