# JWT 策略保持单例

> 文档角色：本篇是 **JWT 策略注册失败**（`Unknown authentication strategy "jwt"`，接口 500）的当前主文档。账号禁用/删除校验仍在，但不再把 `UserService` 注入进策略构造函数。
>
> 延伸阅读：
> - 会话槽互踢与 `assertSessionActive`：[登录单端互踢.md](./登录单端互踢.md)
> - 401 如何清退前端：[401清退链路与多Tab保护.md](./401清退链路与多Tab保护.md)
> - 路由守卫与登录页：[路由认证.md](./路由认证.md)

## 1. 背景与目标

账号禁用、启用、删除上线后，`JwtStrategy.validate` 需要读用户的 `isActive` / `deletedAt`。当时把 `UserService` 直接写进策略构造函数。应用能启动，但所有带 `JwtGuard` 的接口（书架、设置、知识库等）都返回 500，正文是 `Unknown authentication strategy "jwt"`。

根因不在 token，也不在某一条路由：

- `TypeOrmConfigService` 注入了 `REQUEST`，数据库连接以及依赖它的 Repository、`UserService` 都是**请求作用域**。
- Nest 会把这个作用域继续传给构造函数里注入了 `UserService` 的 `JwtStrategy`。
- Passport 只在策略**构造函数**里执行 `passport.use('jwt', this)`。请求作用域的类启动时不会被创建，所以进程里的策略表只有默认的 `session`，没有 `jwt`。
- `AuthGuard('jwt')` 按名字查找，找不到就抛普通 `Error`。全局异常过滤器把它收成 500，而不是 401。

目标：策略恢复为**单例**，启动时完成注册；禁用/删除校验仍在每次请求里执行；`version=v1` 仍能连到另一套端口。

## 2. 改动范围

- `apps/backend/src/services/auth/auth.strategy.ts`（构造函数改为 `ModuleRef`，校验时按当前请求解析 `UserService`）
- `apps/backend/src/database/typeorm-config.service.ts`（保留按请求选库，补上 `@Injectable()`，选库条件收成 `useV1`）

未改行为的上游：

- `apps/backend/src/services/user/user.service.ts` 的 `findGate`（仍只查 `id` / `isActive` / `deletedAt`）
- `apps/backend/src/guards/jwt.guard.ts`（仍是 `AuthGuard('jwt')`）
- `apps/backend/src/services/auth/auth-session.ts` 的 `assertAccountOpen` / `assertSessionActive`

## 3. 实现思路

Passport 的 `jwt` 名字是在 `JwtStrategy` 构造时注册的。只要构造函数的依赖里有请求作用域对象，Nest 就不会在启动时 new 这个类，名字永远不会出现。

因此构造函数只保留三个单例依赖：`ConfigService`、全局 `CACHE_MANAGER`、`ModuleRef`。`passReqToCallback: true` 让 `validate` 拿到当前请求。校验账号时用 `ContextIdFactory.getByRequest` 取出（或生成）这次请求的上下文，`registerRequestByContextId` 把请求对象放进该上下文，再 `moduleRef.resolve(UserService, contextId, { strict: false })`。这样 `UserService` 仍是请求作用域，但它的创建发生在**每次校验**，不再拖累策略本身的作用域。`strict: false` 是因为 `ModuleRef` 来自 `AuthModule`，默认只在本模块里找；`UserService` 由全局 `UserModule` 导出。

`TypeOrmConfigService` 继续注入 `REQUEST`。`query.version` 或 `body.version` 为 `v1` 时用 `DB_DB1_PORT` / `DB_DB1_SYNC`，否则用默认端口。主机、账号、密码、库名仍来自 `typeOrmConfig`，不读 `DB_DB1_NAME`。`@Injectable()` 是为了在去掉多余装饰器后，Nest 仍能把 `ConfigService` 注入进构造函数。`findGate` 仍是唯一的两列查询；因为解析发生在当前请求的上下文里，账号状态查的就是这次选中的那套库。

代价：每个已登录请求都会按上下文解析一次 `UserService`。连接本身仍走 `dataSourceFactory` 里按 version 缓存的 `DataSource`，不会为每次解析新建连接池。

```mermaid
flowchart TB
  subgraph Legend["图例"]
    L1["矩形：模块<br/>菱形：判断<br/>🆕：本轮改动"]
  end
  subgraph Guard["鉴权入口"]
    JwtGuard["<b>JwtGuard</b><br/>━━━<br/>• AuthGuard jwt<br/>• 按名字找策略"]
  end
  subgraph PassportBox["Passport"]
    Registry["<b>策略表</b><br/>━━━<br/>• 启动时只含 session<br/>• 策略构造后才有 jwt"]
  end
  subgraph Changed["本轮改动 🆕"]
    Strategy["<b>JwtStrategy 单例</b><br/>━━━<br/>• 构造时 passport.use<br/>• 不注入 UserService"]
    Ref["<b>ModuleRef</b><br/>━━━<br/>• 按本次请求解析<br/>• strict false"]
  end
  subgraph RequestScope["请求作用域（未改）"]
    UserSvc["<b>UserService</b><br/>━━━<br/>• findGate 两列<br/>• 跟着 Repository 变请求级"]
    Orm["<b>TypeOrmConfigService</b><br/>━━━<br/>• 注入 REQUEST<br/>• v1 换端口，否则默认库"]
  end
  JwtGuard -- "authenticate 名字 jwt" --> Registry
  Registry -- "已注册则进入 validate" --> Strategy
  Strategy -- "本次 Request 的 contextId" --> Ref
  Ref -- "解析请求级 UserService" --> UserSvc
  UserSvc -- "依赖请求级连接" --> Orm
```

**读图要点**：🆕 在策略和 `ModuleRef`。数据库仍按请求的 `version` 选端口。策略必须在启动时构造，所以不能再依赖 `UserService`；`findGate` 跟着这次请求走进对应的库。

```mermaid
flowchart TD
  Start(["带 Bearer 的受保护请求"]) --> Named{"策略表里有 jwt?"}
  Named -->|否 改前| Err500["500 Unknown authentication strategy jwt"]
  Named -->|是 改后| Wx{"payload.wechat 且缓存已解绑?"}
  Wx -->|是| Unbind["401 微信关联已解除"]
  Wx -->|否| Sid{"本端会话槽仍是这张票?"}
  Sid -->|否| Kick["401 账号已在别处登录"]
  Sid -->|是| Gate{"findGate 有行且账号开放?"}
  Gate -->|无行或已删或已禁用| Closed["401 账号不可用或已被禁用"]
  Gate -->|是| Ok(["req.user 写入 userId / sid / cli"])
```

**读图要点**：改前在第一颗菱形就失败，账号状态根本不会被查。改后互踢、解绑、禁用、删除四条拒绝都还在，且都是 401。

```mermaid
sequenceDiagram
  participant G as JwtGuard
  participant P as Passport
  participant S as JwtStrategy
  participant M as ModuleRef
  participant U as UserService

  G->>P: authenticate jwt
  Note right of P: 启动时已 use jwt<br/>找不到才会 500
  P->>S: validate
  Note right of S: req + payload<br/>passReqToCallback
  S->>M: resolve UserService
  Note right of M: contextId 绑定本次请求<br/>strict false
  M->>U: findGate
  Note right of U: id isActive deletedAt<br/>不加载角色和 profile
  U-->>S: gate 或 null
  S-->>G: user 或 401
```

## 3.1 如何请求另一套库

查询参数和 JSON 正文都可以，查询参数优先。值必须是字符串 `v1`。

```http
GET /api/ebook/shelf?version=v1&scope=public&pageNo=1&pageSize=1
```

```json
POST /api/auth/login
{ "version": "v1" }
```

没带，或值不是 `v1`，走默认库（`DB_PORT`、`DB_SYNC`）。v1 只改端口和 `synchronize`：`DB_DB1_PORT`、`DB_DB1_SYNC`。主机、账号、密码、库名仍是 `DB_HOST`、`DB_DATABASE`。另一套库必须开在 `DB_DB1_PORT` 上，并且里面有同名库。`DB_DB1_NAME` 不参与这次切换。

`app.module.ts` 的 `dataSourceFactory` 用选项上的 `version` 做缓存键（`v1` 或 `default`），同一版本复用已有 `DataSource`。这个字段不是 MySQL 服务器版本号。

登录和随后的 `findGate` 都发生在同一次请求的上下文里，所以带 `version=v1` 的登录和业务接口会查 v1 那套端口里的用户表。

## 4. 关键代码对比与注释

### 4.1 文件顶部 import（`apps/backend/src/services/auth/auth.strategy.ts`）

**对比范围**：文件顶部 import 区（基线 L1–L14，当前 L1–L16）。`wechatUnbindCacheKey` 及以下未改的导出不在此块。

**改动前** · `apps/backend/src/services/auth/auth.strategy.ts`（基线，约 L1–L14）

```typescript
// 注入缓存令牌，供微信解绑标记和会话槽读取，不自己 new Redis
import { CACHE_MANAGER } from '@nestjs/cache-manager';
// 注入装饰器、可注入标记和 401 异常，策略校验失败时抛未授权
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
// 读 SECRET，给 passport-jwt 验签，避免把密钥写死在策略里
import { ConfigService } from '@nestjs/config';
// 把 passport-jwt 的 Strategy 包成 Nest 可注册的命名策略
import { PassportStrategy } from '@nestjs/passport';
// 只取 Cache 类型，标注缓存依赖，运行时不引入实现
import type { Cache } from 'cache-manager';
// 从 Authorization Bearer 取票，并用 HS256 策略验签
import { ExtractJwt, Strategy } from 'passport-jwt';
// SECRET 的配置键名，和 JwtModule 签发用同一把密钥
import { ConfigEnum } from '../../enum/config.enum';
// 直接当构造依赖注入，用来查 isActive / deletedAt
import { UserService } from '../user/user.service';
// 从会话模块取出类型和三个纯函数，互踢与账号开关不进策略类本身
import {
	// 端类型，回写 req.user.cli 时收窄 web 或 mini
	type AuthClient,
	// 禁用和软删的统一拒绝，登录与请求文案不同
	assertAccountOpen,
	// 比对 Redis 会话槽，不是本票就 401
	assertSessionActive,
	// 载荷里的 cli 不在枚举内则不当作端
	isAuthClient,
// 这些符号都来自同目录会话模块，避免策略再依赖控制器
} from './auth-session';
```

**改动后** · `apps/backend/src/services/auth/auth.strategy.ts`（当前，约 L1–L16）

```typescript
// 注入缓存令牌，微信解绑和会话槽仍走全局缓存，不改存储
import { CACHE_MANAGER } from '@nestjs/cache-manager';
// 注入装饰器、可注入标记和 401 异常，拒绝文案仍由策略抛出
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
// 读 SECRET，验签密钥与签发端保持一致
import { ConfigService } from '@nestjs/config';
// 按当前请求取上下文，并在校验时解析请求级 provider
import { ContextIdFactory, ModuleRef } from '@nestjs/core';
// 把 passport-jwt 的 Strategy 包成名为 jwt 的 Nest 策略
import { PassportStrategy } from '@nestjs/passport';
// 只取 Cache 类型，标注缓存依赖
import type { Cache } from 'cache-manager';
// 校验函数第一参是 Express 请求，只作类型、避免运行时引入 express
import type { Request } from 'express';
// 从 Bearer 取票并验签，签名算法仍由密钥决定
import { ExtractJwt, Strategy } from 'passport-jwt';
// SECRET 的配置键名，和 JwtModule 共用
import { ConfigEnum } from '../../enum/config.enum';
// 不再构造注入；校验时按请求解析，避免把策略拖成请求作用域
import { UserService } from '../user/user.service';
// 会话与账号开关仍是纯函数，策略类不复制这套判断
import {
	// 端类型，成功时写入 req.user.cli
	type AuthClient,
	// 请求场景下禁用或已删除一律 401
	assertAccountOpen,
	// 互踢：本端槽里的 sid 必须等于这张票
	assertSessionActive,
	// 非法 cli 不写入用户对象
	isAuthClient,
// 符号仍从同目录会话模块引入
} from './auth-session';
```

**变更摘要**：新增 `ContextIdFactory`、`ModuleRef` 和 `Request`。`UserService` 仍被引用，但只出现在 `validate` 的 `resolve` 里。

### 4.2 `JwtStrategy` 类（`apps/backend/src/services/auth/auth.strategy.ts`）

**对比范围**：`JwtStrategy` 类从装饰器到类闭合。基线约 L19–L67，当前约 L21–L79。

**改动前** · `apps/backend/src/services/auth/auth.strategy.ts`（基线，约 L19–L67）

```typescript
// 源码自带说明：这是自动校验 JWT 的策略类
// 自动校验 JWT 策略
// 标记可注入。因下一构造参数含 UserService，Nest 会把它标成请求作用域，启动时不创建
@Injectable()
// 继承名为 jwt 的 Passport 策略；名字要和 JwtGuard 的 AuthGuard('jwt') 一致
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
	// 构造时注入配置、缓存和用户服务；用户服务这一参导致整类无法在启动时 new
	constructor(
		// 配置服务是单例，只为读取验签密钥
		protected configService: ConfigService,
		// 全局缓存，读解绑标记和会话槽；令牌注入避免 Cache 接口丢失类型
		@Inject(CACHE_MANAGER) private readonly cache: Cache,
		// 用户服务在此被构造注入，作用域从 Repository 传到本类，passport.use 不会在启动时执行
		private readonly userService: UserService,
	// 参数结束，进入构造函数体去调用 super
	) {
		// 把验签选项交给 passport-jwt；Nest 会在 super 之后把实例注册成 jwt
		super({
			// 只从 Authorization Bearer 取票，不接受 query 里的 token
			jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
			// 过期票直接失败，不把过期登录当成仍有效
			ignoreExpiration: false,
			// 与签发使用同一 SECRET；缺失时后续验签会失败，而不是换成空密钥放行
			secretOrKey: configService.get<string>(ConfigEnum.SECRET)!,
		});
	}

	// 验签成功后的业务校验。此时还没有 Request，无法按本次请求解析别的作用域
	async validate(payload: {
		// 用户 id，对应 users.id，后面 findGate 用它
		sub: number;
		// 登录名，原样放回 req.user，本方法不据此查库
		username: string;
		// 微信登录票才有；用来决定要不要查解绑缓存
		wechat?: boolean;
		// 本张票的会话 id，和 Redis 槽比较以实现互踢
		sid?: string;
		// 端标记 web 或 mini，互踢分槽，两端互不影响
		cli?: string;
	// 载荷类型结束，进入校验逻辑
	}) {
		// 仅微信票查解绑；普通账密票没有 wechat 字段，跳过这条
		if (payload.wechat) {
			// 读解绑标记；有值表示 Web 端已解除关联，这张微信票不能再用
			const revoked = await this.cache.get(wechatUnbindCacheKey(payload.sub));
			// 标记存在就拒绝，避免解绑后旧微信票继续访问
			if (revoked) {
				// 抛 401 并带具体原因，前端可区分「解绑」和「普通未登录」
				throw new UnauthorizedException('微信关联已解除，请重新登录');
			}
		}

		// 比对会话槽；缺 sid/cli 或槽里是另一张票则 401，互踢逻辑不改
		await assertSessionActive(this.cache, payload);

		// 用构造注入的 userService 查两列；此调用本身没问题，问题是注入方式毁了策略注册
		const gate = await this.userService.findGate(payload.sub);
		// 没有行视为账号已不可用，不把「查无此人」放行成匿名
		if (!gate) {
			// 401，让前端走重新登录，而不是 404
			throw new UnauthorizedException('账号不可用，请重新登录');
		}
		// 已删除或已禁用按请求场景拒绝；删除和禁用的文案不同
		assertAccountOpen(gate, 'request');

		// cli 先收窄成 web | mini | undefined，非法字符串不写进 req.user
		const cli: AuthClient | undefined = isAuthClient(payload.cli)
			// 合法端原样返回，供后续按端读会话槽
			? payload.cli
			// 缺失或未知端留空，避免把脏值当成一个新端
			: undefined;

		// 返回给 Passport 的用户对象，JwtGuard 会把它挂到 req.user
		return {
			// 业务侧统一读 userId，而不是 JWT 的 sub
			userId: payload.sub,
			// 登录名随票返回，减少再查一次用户名
			username: payload.username,
			// 会话 id 留给需要识别「哪一次登录」的调用方
			sid: payload.sid,
			// 已收窄的端；undefined 表示这张票没有合法 cli
			cli,
		};
	}
}
```

**改动后** · `apps/backend/src/services/auth/auth.strategy.ts`（当前，约 L21–L79）

```typescript
// 源码说明策略必须在构造时注册；下一行说明不能构造注入 UserService
// 自动校验 JWT 策略。必须保持单例：构造时才会 passport.use('jwt')。
// UserService 跟着按 version 选库的 TypeORM 变成请求作用域，不能注入到构造函数。
// 标记可注入且不声明 REQUEST 作用域，三个依赖都是单例，启动时就会 new 并注册 jwt
@Injectable()
// 策略名仍是 jwt，与 JwtGuard 的 AuthGuard('jwt') 对齐，否则守卫找不到名字
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
	// 只注入单例：配置、缓存、模块引用。拿掉 UserService 后本类不再继承请求作用域
	constructor(
		// 配置服务读 SECRET，验签与签发共用一把密钥
		protected configService: ConfigService,
		// 全局缓存仍在构造期注入，解绑标记和会话槽不需要请求级服务
		@Inject(CACHE_MANAGER) private readonly cache: Cache,
		// 模块引用是单例；真正的 UserService 留到 validate 里按请求解析
		private readonly moduleRef: ModuleRef,
	// 参数结束，进入构造函数体完成 Passport 注册
	) {
		// 验签选项增加把请求传进 validate，否则拿不到上下文就无法解析请求级服务
		super({
			// 仍只接受 Authorization Bearer，不放宽取票位置
			jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
			// 过期票仍然失败
			ignoreExpiration: false,
			// 密钥来源不变；非空断言与基线一致，缺密钥时启动或验签会失败
			secretOrKey: configService.get<string>(ConfigEnum.SECRET)!,
			// 让 passport-jwt 以 (req, payload) 调用 validate，后面才能绑定这次请求
			passReqToCallback: true,
		});
	}

	// 验签之后的业务校验；第一参是当前请求，用来建立和 TypeORM 相同的请求上下文
	async validate(
		// Express 请求。守卫执行时 Nest 通常已挂上上下文 id，没有则工厂会新建一个
		req: Request,
		// 已验签载荷，字段含义与基线相同
		payload: {
			// 用户主键，findGate 只按它查
			sub: number;
			// 登录名，成功时原样放回
			username: string;
			// 有此字段才查微信解绑缓存
			wechat?: boolean;
			// 本票会话 id，与 Redis 槽比较
			sid?: string;
			// 端标记，互踢按 web / mini 分槽
			cli?: string;
		},
	// 签名结束，开始按票做业务拒绝
	) {
		// 微信票才查解绑，账密票不读这把缓存
		if (payload.wechat) {
			// 按用户 id 读解绑标记，有值说明关联已在 Web 端解除
			const revoked = await this.cache.get(wechatUnbindCacheKey(payload.sub));
			// 已解绑则这张微信票立即作废
			if (revoked) {
				// 401 文案与基线一致，前端仍能识别解绑
				throw new UnauthorizedException('微信关联已解除，请重新登录');
			}
		}

		// 会话槽校验仍用构造期注入的缓存，不经过 UserService，互踢行为不变
		await assertSessionActive(this.cache, payload);

		// 取出或生成与该请求绑定的 contextId，后续解析必须用同一个 id
		const contextId = ContextIdFactory.getByRequest(req);
		// 把请求对象放进该上下文，TypeOrmConfigService 注入的 REQUEST 才能拿到 query/body
		this.moduleRef.registerRequestByContextId(req, contextId);
		// 在这个上下文里解析 UserService；strict false 才能看到全局 UserModule 导出的服务
		const userService = await this.moduleRef.resolve(UserService, contextId, {
			// 关闭模块边界，避免 AuthModule 的 ModuleRef 找不到导入的 UserService
			strict: false,
		});
		// 仍只查 id、isActive、deletedAt，不在策略里另写 SQL
		const gate = await userService.findGate(payload.sub);
		// 无行则账号不可用，与基线相同
		if (!gate) {
			// 401，促使前端重新登录
			throw new UnauthorizedException('账号不可用，请重新登录');
		}
		// 软删或禁用在请求场景抛 401；登录场景的文案仍由登录接口自己处理
		assertAccountOpen(gate, 'request');

		// 收窄 cli，避免未知字符串进入 req.user
		const cli: AuthClient | undefined = isAuthClient(payload.cli)
			// 合法端保留，互踢槽与票一致
			? payload.cli
			// 非法或缺失则不写入端
			: undefined;

		// Passport 把返回值交给守卫，挂到 req.user
		return {
			// 控制器用 userId，不直接读 JWT sub
			userId: payload.sub,
			// 登录名来自票，不再查库
			username: payload.username,
			// 本次登录的会话 id
			sid: payload.sid,
			// 收窄后的端
			cli,
		};
	}
}
```

**变更摘要**：构造函数用 `ModuleRef` 替换 `UserService`，并打开 `passReqToCallback`。`validate` 增加 `req`，在查 `findGate` 之前按当前请求解析 `UserService`。解绑、互踢、禁用、删除的拒绝条件没有改。`findGate` 使用的库与这次请求的 `version` 一致。

### 4.3 `TypeOrmConfigService`（`apps/backend/src/database/typeorm-config.service.ts`）

**对比范围**：`TypeOrmConfigService` 类从声明到闭合。基线约 L9–L53，当前约 L9–L46。选库结果与基线相同：`v1` 换端口，其它走默认库。

**改动前** · `apps/backend/src/database/typeorm-config.service.ts`（基线，约 L9–L53）

```typescript
// 按请求选库的配置类。当时没有 @Injectable，靠 @Inject(REQUEST) 带出构造参数元数据
export class TypeOrmConfigService implements TypeOrmOptionsFactory {
	// 源码注释：说明这个类会读请求，并因此变成请求作用域
	/**
	 * TypeORM 配置服务
	 *
	 * 使用 @Inject(REQUEST) 在每次请求时动态获取数据库配置
	 *
	 * 注意：这会导致此服务变成 request-scoped
	 */
	// 注入当前请求和配置。REQUEST 让整条 Repository 链变成请求作用域
	constructor(
		// 当前 HTTP 请求，用来读 query.version 和 body.version
		@Inject(REQUEST) private readonly request: Request,
		// 读 DB_PORT / DB_DB1_PORT 等环境变量
		private configService: ConfigService,
	// 构造函数没有方法体，选项在 createTypeOrmOptions 里算
	) {}
	// 保留 Nest 传入的连接名参数，本类不使用它
	createTypeOrmOptions(
		// 具名连接名。这里只有默认连接，参数未使用
		_connectionOptions?: string,
	// 返回值允许 Promise，实际是同步对象
	): TypeOrmModuleOptions | Promise<TypeOrmModuleOptions> {
		// 查询参数缺省当空串，避免对 undefined 做严格相等
		const { version = '' } = this.request?.query || {};
		// 正文可能没有，POST JSON 里的 version 从这里取
		const body = this.request?.body;

		// 先铺默认连接，再按版本覆盖端口
		const envConfig = {
			// 主机、账号、密码、库名都来自默认 ormconfig
			...typeOrmConfig,
			// 实体路径按编译产物目录找，避免启动时找不到表映射
			entities: [`${__dirname}/../**/*.entity{.ts,.js}`],
			// 源码注释：这是给 dataSourceFactory 的缓存键，不是服务器版本号
			// 额外参数
			// 查询参数优先，否则用正文，都没有则记为 default
			version: version || body?.version || 'default',
		};

		// 先写成默认端口，v1 分支再覆盖
		let config = {
			// 默认库端口
			port: this.configService.get(ConfigEnum.DB_PORT),
			// 默认库是否自动同步表结构
			synchronize: this.configService.get(ConfigEnum.DB_SYNC) === 'true',
		};

		// 查询或正文任一为 v1 就换另一套端口
		if (version === 'v1' || body?.version === 'v1') {
			// 覆盖为 v1 的端口和同步开关
			config = {
				// v1 库所在端口
				port: this.configService.get(ConfigEnum.DB_DB1_PORT),
				// v1 是否自动同步表结构
				synchronize: this.configService.get(ConfigEnum.DB_DB1_SYNC) === 'true',
			};
		// 不是 v1 时显式回到默认端口，避免沿用上一次赋值
		} else {
			// 非 v1 再写一次默认端口，和进入分支前相同
			config = {
				// 默认端口
				port: this.configService.get(ConfigEnum.DB_PORT),
				// 默认同步开关
				synchronize: this.configService.get(ConfigEnum.DB_SYNC) === 'true',
			};
		}

		// 端口和同步开关盖到默认连接上，version 缓存键保留
		return Object.assign(envConfig, config);
	}
}
```

**改动后** · `apps/backend/src/database/typeorm-config.service.ts`（当前，约 L8–L46）

```typescript
// 显式可注入。没有这个装饰器时，Nest 不会把 ConfigService 传进构造函数
@Injectable()
// 仍按请求选库。选中的端口决定这次请求的全部 Repository
export class TypeOrmConfigService implements TypeOrmOptionsFactory {
	// 源码注释写明为何必须留 REQUEST，以及策略不能构造注入 UserService
	/**
	 * 按请求的 version 选库，因此必须注入 REQUEST。
	 * 这会让 Repository 变成请求作用域。JwtStrategy 不能在构造函数里注入 UserService，
	 * 否则启动时不会 passport.use('jwt')。
	 */
	// 依赖与基线相同：当前请求 + 配置
	constructor(
		// 读 query.version / body.version，所以这个类只能是请求作用域
		@Inject(REQUEST) private readonly request: Request,
		// 读默认端口和 v1 端口
		private configService: ConfigService,
	// 无方法体，选库在下面的方法里完成
	) {}

	// 不再接收未使用的连接名；返回值改为同步对象
	createTypeOrmOptions(): TypeOrmModuleOptions {
		// 查询参数缺省为空串，和基线一样
		const { version = '' } = this.request?.query || {};
		// POST JSON 的 version 仍可用
		const body = this.request?.body;
		// 缓存键：查询参数优先，否则正文，否则 default
		const dbVersion = version || body?.version || 'default';
		// 查询或正文为 v1 才换端口，判断和基线相同
		const useV1 = version === 'v1' || body?.version === 'v1';

		// 源码注释：options.version 只给 app.module 的连接缓存用
		// version 只给 dataSourceFactory 当缓存键，不是 TypeORM 的服务器版本号
		// 一份对象返回，避免基线里先写默认再在 else 里写第二遍
		return Object.assign(
			{
				// 主机、账号、密码、库名仍是默认库，v1 不改库名
				...typeOrmConfig,
				// 实体扫描路径与基线相同
				entities: [`${__dirname}/../**/*.entity{.ts,.js}`],
				// 连接缓存键，v1 与 default 各保留一条 DataSource
				version: dbVersion,
			},
			// 按 useV1 只覆盖端口和同步开关
			useV1
				// v1 走另一套端口
				? {
						// v1 端口
						port: this.configService.get(ConfigEnum.DB_DB1_PORT),
						// v1 同步开关，单独成行以便和默认分支对齐
						synchronize:
							// 环境变量是字符串，只有 true 才打开同步
							this.configService.get(ConfigEnum.DB_DB1_SYNC) === 'true',
					}
				// 其它请求走默认库端口
				: {
						// 默认端口
						port: this.configService.get(ConfigEnum.DB_PORT),
						// 默认同步开关
						synchronize: this.configService.get(ConfigEnum.DB_SYNC) === 'true',
					},
		);
	}
}
```

**变更摘要**：选库规则没变。补了 `@Injectable()`，删掉未使用的连接名参数，用 `useV1` 去掉默认配置写两遍。`version` 仍只作为连接缓存键。

## 5. 行为变化与兼容性

- 已登录请求恢复可用。策略未注册时的 500 消失；无效或过期票仍是 401「请先登录后再试」。
- 禁用、软删、微信解绑、同端互踢的 401 文案不变。
- 没有新的环境变量或开关。已签发的 JWT 不用重新登录即可恢复调用，只要账号仍开放且会话槽仍是这张票。
- 带 `version=v1`（查询参数或 JSON 正文）仍连 `DB_DB1_PORT`；不带则连 `DB_PORT`。库名不跟着变。
- 不要为了「省一次 resolve」把 `UserService` 加回策略构造函数，那会再次取消 `jwt` 注册。也不要去掉 `TypeOrmConfigService` 的 `REQUEST`，否则 `version=v1` 不再选库。

## 6. 测试与回归建议

- 启动后策略表含 `jwt`：`app.get(JwtStrategy)` 不应再报 `marked as a scoped provider`。
- 受保护接口：无票或坏票为 401；有效票且账号开放为 2xx。
- 禁用、软删、微信解绑、另一端再次登录后的旧票，仍分别为对应 401，而不是 500。
- `?version=v1` 或正文 `version: "v1"` 使用 `DB_DB1_PORT`；缺省使用 `DB_PORT`。同一版本第二次请求复用已缓存的 DataSource。

## 7. 未涵盖与后续

- 不能把 TypeORM 改回单例，除非另有办法按请求选 `DB_DB1_PORT`。去掉 `REQUEST` 后 `version=v1` 会失效。
- 若以后不再需要按版本选库，才可以把 `UserService` 直接注入策略构造函数，并删掉 `ModuleRef`。
- 未改 `JwtGuard.handleRequest`。非 `UnauthorizedException` 的验签失败仍会被收成「请先登录后再试」。

## 8. 相关源码路径

| 说明 | 路径 |
| ---- | ---- |
| 本轮改动的策略 | `apps/backend/src/services/auth/auth.strategy.ts` |
| 按 version 选端口 | `apps/backend/src/database/typeorm-config.service.ts` |
| 连接按 version 缓存 | `apps/backend/src/app.module.ts` 的 `dataSourceFactory` |
| 两列账号查询（未改） | `apps/backend/src/services/user/user.service.ts` 的 `findGate` |
| 守卫 | `apps/backend/src/guards/jwt.guard.ts` |
| 互踢与账号开关 | `apps/backend/src/services/auth/auth-session.ts` |

---

（若与仓库最新源码不一致，以源码为准）
