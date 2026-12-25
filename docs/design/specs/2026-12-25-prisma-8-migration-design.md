# Prisma 8 이전 검토 — 지금은 7 을 계속 쓰고, 사전 시험을 거친 뒤 7 과 8 을 함께 두고 옮기기를 권함

- **날짜**: 2026-12-25
- **상태**: 초안 — 저장소 주인이 아직 정하지 않음
- **논거 파일**: [`2026-12-25-prisma-8-migration-design-논거.md`](2026-12-25-prisma-8-migration-design-논거.md) — 측정값 · 세 안의 비교 · 권고의 이유 · 출처 주소
- **기준**: `dev` 가지 `82ea75a` · Prisma 7.10.1 · 바깥 사실은 2026-12-25 조사(그날 공식 문서와 npm 레지스트리를 읽은 것)
- **출처 표기**: `[STATUS]` 같은 대괄호 표기는 논거 파일 「출처 사전」 절의 주소를 가리킴
- **고정 표기**: 「추정」은 문서와 코드에서 이끌어 냈으나 돌려 보지 않은 판단을 가리키고, 「확인하지 못했습니다」는 조사에서 답을 얻지 못한 것을 가리킴

> 마커: `○` 확정 · `△` 후속 결정 · `⏸` 범위 밖 · `⚠` 주의
> 본문 전면 음슴체

---

## 3줄 요약

Prisma 8 로 가는 일은 판 번호를 올리는 일이 아니라 클라이언트를 통째로 바꾸는 일이어서, Prisma 에 닿는 원본 파일 221개와 시험 파일 50개를 손봐야 함.

이 문서는 「7 유지 · 함께 두고 조금씩 옮기기 · 한 번에 옮기기」 세 안의 비용과 위험을 재서 견주고, 7 을 계속 쓰면서 사전 시험(병합하지 않을 가지에서 8 을 설치해 돌려 보는 일)부터 하는 순서를 권함.

8 을 설치해 돌려 본 적이 없어 빌드 · 시험 · 마이그레이션이 실제로 되는지는 모르는 상태이고, 옮길지와 언제 옮길지는 저장소 주인이 정할 일로 남아 있음.

## 한눈에

| 질문 | 결정 |
|---|---|
| 지금 8 로 옮기기 시작하는가 | `△` 권고는 「7 을 계속 쓰고 사전 시험만 먼저 함」 — 저장소 주인이 정함 |
| 옮긴다면 어떤 방식인가 | `△` 권고는 「7 과 8 을 함께 두고 모듈 단위로 옮김」 — 사전 시험 결과를 보고 정함 |
| 7 을 언제까지 쓸 수 있는가 | `⚠` 7.x 의 버그 · 보안 수정은 2028-06-22 에 끝남 [STATUS] [POLICY] |
| 가장 큰 위험은 무엇인가 | `⚠` 마이그레이션에 손으로 쓴 SQL 이 새로 만드는 DB 에서 빠질 수 있음 — 「추정」이고 시험하지 않음 |
| 이 문서로 저장소에서 바뀌는 것은 무엇인가 | `⏸` 문서 2개(명세 · 논거) 추가뿐 — 코드 · 의존성 · DB 변경은 범위 밖 |

## 왜 — Prisma 8 로 가는 일이 판 올림이 아니라 질의를 다시 쓰는 일이어서

Prisma ORM 8 이 2026-12-22 에 정식으로 나왔음. 평소의 의존성 올림처럼 판 번호를 바꾸고 시험을 돌리는 방식으로는 갈 수 없어서, 옮길지 · 언제 옮길지 · 어떤 순서로 옮길지를 저장소 주인이 정할 수 있게 재료를 모아 둠.

- 첫 안정판은 8.0.1 이고 8.0.0 은 없음, 게시일은 2026-12-22 [STATUS] [REL]
- `@prisma/client` 는 8 로 나오지 않고 7.10.1 에 남음 — 8 의 클라이언트는 `@prisma/orm-postgres` 라는 다른 패키지임 [STATUS] [NPM]
- 8 에는 `PrismaClient` 도, 옛 질의 API 를 받아 주는 호환층도 없음 — 질의를 새 방식으로 다시 써야 함 [COMING] [INCR]
- 7 클라이언트와 8 클라이언트는 한 앱 안에서 함께 돌 수 있음 [COMING] [INCR]

이 결정은 이 저장소에서 끝나지 않음. 이 저장소는 보일러플레이트(다른 프로젝트를 만들 때 바탕으로 삼는 저장소)이고(`CLAUDE.md` 의 「브랜치 지형」 절), 이 저장소를 바탕으로 만든 프로젝트(아래부터 「파생 프로젝트」)는 여기서 고른 Prisma 판과 옮기는 방식을 그대로 물려받음.

이 문서가 하지 않는 일도 미리 적어 둠.

- `⏸` 8 을 설치하거나 코드 · 설정 · DB 를 바꾸는 일
- `⏸` 파생 프로젝트 하나하나의 이전 계획
- `⏸` PostgreSQL 이 아닌 DB — 8 의 MySQL · MariaDB · SQLite · MongoDB 지원은 Early Access 단계임 [POLICY] [NPM]
- `⏸` 작업 기간 어림 — 파일 수와 호출 수만 재고 날짜로 바꾸지 않음

## 지금 — Prisma 7.10.1 에 고정돼 있고 8 로 옮기는 작업은 시작하지 않았음

Prisma 와 닿는 설정은 아래와 같음. 모든 값은 기준 커밋의 파일에서 읽었음.

| 항목 | 지금 값 | 근거 파일 |
|---|---|---|
| Prisma 판 | `prisma` · `@prisma/client` · `@prisma/adapter-pg` 모두 7.10.1 로 고정(범위 기호 없음) | `package.json` |
| 클라이언트 생성물 | `libs/prisma/src/generated` 에 만들고 커밋하지 않음 | `apps/core-backend/prisma/schema/_config.prisma` · `.gitignore` |
| 클라이언트를 꺼내는 곳 | 앱과 라이브러리는 `@weaver2/prisma` 한 곳에서만 들여옴 | `libs/prisma/src/client.ts` · `libs/prisma/src/index.ts` |
| `PrismaService` | `PrismaClient` 를 상속하고 `PrismaPg` 어댑터로 연결 풀(최대 10 · 연결 제한 5초 · 유휴 300초)을 정함 | `libs/prisma/src/prisma.service.ts` |
| 모듈 방식 | `module: commonjs` · `moduleResolution: bundler` 이고 `strict` 는 `false` (TypeScript 6 으로 올리며 적음) | `tsconfig.json` |
| 빌드 | Nest CLI 가 webpack 으로 빌드하고 `@nestjs/swagger` 플러그인을 씀 | `nest-cli.json` |
| Node · PostgreSQL | `engines.node` 는 `>=24.9.0`, `.nvmrc` 와 CI 는 24, PostgreSQL 은 16 | `package.json` · `.nvmrc` · `.github/workflows/ci.yml` · `docker-compose.yml` |
| 시험 실행 | Jest 30 과 ts-jest 를 `--experimental-vm-modules` 옵션으로 돌림 | `package.json` 의 `test:core` · `apps/core-backend/jest.config.js` |

8 이 요구하는 환경과 견주면 맞는 것과 안 맞는 것이 갈림.

- Node: 8 은 22 계열 22.18 이상 · 24 계열 24.11 이상 · 26 이상을 요구함 [SUPPORTED] [NPM] — 이 저장소의 `>=24.9.0` 은 24.9 와 24.10 을 허용하므로 `>=24.11.0` 으로 올려야 함
- TypeScript: 5.9 이상을 요구함 [SUPPORTED] — 이 저장소는 `^6.0.3` 이라 맞음 (`package.json`)
- PostgreSQL: 15 이상을 요구함 [SUPPORTED] — 개발용 compose 와 CI 는 16 이라 맞음
- 드라이버: `pg ^8.22.0` 과 `@types/pg ^8.20.0` 을 요구함 [NPM] — 이 저장소는 둘 다 `^8.23.1` 이라 맞음 (`package.json`)
- `temporal-polyfill ^1.0.8` 을 함께 설치해야 함 [NPM] — 이 저장소에는 없음
- 「확인하지 못했습니다」 운영 서버와 파생 프로젝트의 Node 판 · PostgreSQL 판
- `⚠` 8 로 옮기지 않아도 지금 확인할 것: `docker-compose.prod.yml` 35번째 줄은 판을 적지 않은 `npx prisma migrate deploy` 를 부르고, 운영 이미지는 `pnpm install --prod` 로 만들어(`Dockerfile` 62번째 줄) devDependencies 인 `prisma` 가 들어 있지 않음 — 그래서 이 명령이 8 의 CLI 를 내려받아 실패할 것으로 「추정」함(컨테이너를 만들어 돌려 보지 않았음)

## 8 에서 달라지는 것 — 질의 · 타입 · 설정 · 마이그레이션이 함께 바뀜

아래는 8 에서 달라지는 것 가운데 이 저장소가 쓰는 기능에 닿는 것만 추린 것임. 얼마나 닿는지는 논거 파일의 「영향 범위」 절에 측정 표로 있음.

### 질의를 쓰는 방식

8 에는 클라이언트 생성기와 `PrismaClient` 가 없고, `@prisma/orm-postgres/runtime` 의 `postgres({ contract, url })` 가 돌려주는 `db` 객체로 질의함 [COMING]. 「계약(contract)」은 8 이 모델 정의를 부르는 이름임. `PrismaClient` 를 상속하는 지금의 `PrismaService` 는 같은 모양으로 남을 수 없음.

| 지금(7) | 8 에서 | 출처 |
|---|---|---|
| `prisma.user.findMany({ where, include })` 처럼 옵션 객체 하나를 넘김 | `db.orm.public.User.where(…).include(…).all()` 처럼 함수를 이어 부름 | [COMING] |
| `create({ data })` · `update` · `delete` | `create(값)` · `updateFirst` · `updateAll` · `deleteAll` — `data:` 로 감싸지 않음 | [COMING] [INCR] 5 |
| 대상 행이 없으면 P2025 오류를 던짐 | `updateFirst` · `deleteFirst` 가 null 을 돌려줌 | [CLIENT] |
| 필터 값이 `undefined` 면 그 조건을 무시함 | 오류로 처리하고, 필터 없는 쓰기는 거절함 | [FILTER] |
| `contains` · `startsWith` · `endsWith` · `mode: 'insensitive'` | `like` 에 `%` 를 직접 붙이고, 대소문자 무시는 `ilike` 로 함 | [COMING] |
| `count()` 가 숫자를 돌려주고 관계 수는 `_count` 에 담김 | `count` 는 `{ total }` 을 돌려주는 집계이고, 관계 수는 그 관계의 키에 담김 | [COMING] |
| `createMany` · `skipDuplicates` | `createAll` 또는 `createAndCount` · `{ onConflict: 'skip' }` | [COMING] |
| `increment` · `decrement` · `cursor` 와 `skip: 1` | `fns.add` · `fns.subtract` 콜백 · 커서 행을 빼고 돌려주므로 `skip: 1` 을 지움 | [COMING] |

지금 8 에 없는 기능도 있음 [COMING]. 이 저장소가 쓰는지는 패턴으로 훑었고, 결과는 논거 파일의 「영향 범위」 절에 있음.

- 없는 것: JSON 경로 필터 · 중첩 upsert · 관계의 `set` · 스칼라 목록 필터(`has` · `hasSome` 등) · `omit` · `Prisma.skip` · `findUnique` 묶음 처리 · 트랜잭션의 `maxWait`
- 있는 것: 관계 필터 `some` · `every` · `none` [CLIENT]

### 타입 · 오류 · 트랜잭션 · raw SQL

질의 밖에서 Prisma 에 기대는 코드도 함께 바뀜. 이 저장소에서 `Prisma.x` 꼴을 쓰는 원본 파일 73개 가운데 51개가 트랜잭션 타입(`Prisma.TransactionClient`)을 쓰는 파일임.

| 지금(7) | 8 에서 | 출처 |
|---|---|---|
| `Prisma.UserGetPayload` 같은 `Prisma.*` 타입 | 없음 — `contract.d.ts` 의 `Models` 와 `Scalars` · `Shape` · `ResultType` 으로 바꿈 | [COMING] [TX] |
| `Prisma.TransactionClient` | `@prisma/orm-postgres/runtime` 의 `PostgresTransactionContext<Contract>` | [TX] |
| 클라이언트에서 enum 을 들여옴 | 들여올 수 없음 — 이미 있는 PostgreSQL enum 의 값은 `db.nativeEnums.public.이름.values` 로 읽음 | [ONEPASS] 5.2 |
| 오류 코드 P2002 · P2025 | 없음 — DB 오류는 `sqlState`(23505 가 유일 제약 위반), 런타임 오류는 `RUNTIME.NO_ROWS` 같은 `code` 로 가림 | [COMING] [ERR] |
| `$transaction([…])` 배열 형태 | 없음 — `db.transaction(async tx => …)` 콜백 안에서 `tx.orm` 으로 질의함 | [TX] [TXF] |
| `$queryRaw` · `$executeRaw` | `db.raw.sql` 태그 템플릿에 돌려받을 칸의 타입을 모두 적고 `db.query()` 나 `db.execute()` 로 실행함 | [COMING] [RAW] |
| `Prisma.sql` · `join` · `raw` · `empty` · TypedSQL | 없음 — SQL 조각은 `fns.raw`, `SELECT … FOR UPDATE` 는 `.forUpdate()` 로 함 | [COMING] [RAW] |
| `$extends` · `$use` | `$extends` 는 없어졌고 `$use` 는 `middleware: []` 로 바뀜 | [COMING] |

트랜잭션과 오류는 모양뿐 아니라 동작도 달라짐 [TX] [TXF].

- 콜백 안에서 `tx` 가 아닌 `db` 를 부르면 같은 트랜잭션이 아니라 별개 트랜잭션으로 돎
- 중첩은 `tx.transaction` 으로 하고 savepoint 로 처리됨
- 같은 `tx` 에서 여러 문장을 쓰는 질의와 `Promise.all` 을 함께 쓰면 `RUNTIME.TRANSACTION_SUSPENDED` 오류가 남 — 문서는 `tx` 호출을 하나씩 보내라고 적음
- `isolationLevel` 과 `timeout` 은 있고 `maxWait` 는 없음
- `⚠` 8 에는 트랜잭션의 기본 제한 시간이 없음 [TX] — 7 의 기본값은 `timeout` 5000ms · `maxWait` 2000ms 이고, 이 저장소의 앱 코드는 값을 따로 정하지 않아 7 의 5초 제한에 기대고 있음(근거는 논거 파일의 「트랜잭션 제한 시간」 절)
- `△` 그래서 8 클라이언트를 만들 때 `transactionOptions.timeout` 을 직접 정해야 함 — 정하지 않으면 트랜잭션은 콜백이 도는 동안 계속 열려 있음 [TXF]
- `maxWait` 에 해당하는 옵션은 8 에 없음 [TX] — 연결을 기다리는 시간은 연결 풀의 `connectionTimeoutMillis`(기본 20초)가 정할 것으로 「추정」함
- 오류 객체 `SqlQueryError` 는 `sqlState` · `constraint` · `table` · `column` · `detail` 을 가짐 [NPM] — 지금 예외 필터의 「Duplicate field」 메시지를 `constraint` 로 다시 만들 수 있다는 것은 「추정」임

### 연결 · 설정 · 명령 · 모듈 방식

앱 코드 밖에서는 연결을 맺는 방식, 모듈 방식, 설정 파일, CLI 명령이 바뀜. 먼저 연결과 모듈 방식임.

| 지금(7) | 8 에서 | 출처 |
|---|---|---|
| `$connect` · `$disconnect` | `db.connect()` · `db.close()` | [TX] |
| `PrismaPg` 어댑터로 연결 풀을 정함 | 어댑터가 없어짐 — `poolOptions`(기본 최대 10 · 연결 제한 20초 · 유휴 30초)나 직접 만든 `pg.Pool` 을 넘김 | [ONEPASS] 6 · [TX] |
| CommonJS 로 빌드 | 8 패키지는 모두 ESM 전용임 — CommonJS 앱은 `require` 로 쓸 수 있되 `module` 과 `moduleResolution` 을 `nodenext`(번들 빌드는 `preserve` 와 `bundler`)로 맞춰야 함 | [SUPPORTED] [INCR] 2.5 |

다음은 설정 파일과 CLI 명령임. 7 의 명령을 8 의 CLI 에 넣으면 종료 코드 2 와 `CLI.V7_COMMAND` 오류로 끝남 [COMING].

| 지금(7) | 8 에서 | 출처 |
|---|---|---|
| `prisma.config.ts` 의 `defineConfig({ schema, migrations, datasource })` | 같은 파일 이름으로 새 형식만 받음 — `definePrismaConfig({ orm: defineConfig({ contract, output, db, extensions, migrations }) })` | [CONFIG] |
| 스키마 파일 10개 | 「계약」이 됨 — `prisma7Schema(경로)` 를 쓰면 7 스키마를 파일 하나든 폴더든 고치지 않고 읽음 | [CONFIG] [ONEPASS] 2.1 |
| 생성물을 커밋하지 않음 | `contract emit` 이 `contract.json` 과 `contract.d.ts` 를 만들고, 안내서는 이 둘을 커밋하라고 적음 | [COMING] [ONEPASS] 3.1 |
| `prisma generate` · `migrate deploy` · `migrate dev` | `contract emit` · `db migrate` · `db update` 또는 `migration plan` 뒤 `db migrate` | [COMING] |
| `prisma migrate reset` | `prisma db update` — 8 은 DB 를 초기화하지 않고, `db update` 는 DB 를 계약에 맞추되 데이터를 잃는 변경 앞에서는 물어봄 | [COMING] |
| `prisma db seed` · `validate` | 둘 다 없음 — 시드는 스크립트를 직접 실행하고, 계약이 틀리면 `contract emit` 이 실패함 | [COMING] [ONEPASS] 1.2 |
| `prisma format --check` | `prisma contract format` — CI 에서는 이 명령 뒤에 `git diff --exit-code` 를 붙여 확인하라고 적음 | [COMING] [CONFIG] |

이 저장소의 지금 설정과 부딪히는 자리는 아래와 같음.

- `moduleResolution` 이 `node` 나 `node10` 이면 `@prisma/orm-*` 패키지를 찾지 못함 [INCR] 2.5 — 이 저장소 `tsconfig.json` 은 TypeScript 6 으로 올리며 `moduleResolution: bundler` 가 되어 이 조건에서는 벗어남. `module` 은 아직 `commonjs` 라 위 표의 조합(`preserve` 와 `bundler`)과는 다르고, 이 조합에서 패키지가 찾아지는지는 확인하지 않음
- 두 안내서는 사전 조건으로 TypeScript 의 `"strict": true` 를 적음 [INCR] [ONEPASS] — 이 저장소 `tsconfig.json` 은 `strict` 가 `false` 이고 `strictNullChecks` · `noImplicitAny` · `strictBindCallApply` 만 켜져 있음
- `prisma orm init` 은 `tsconfig.json` 을 고쳐 쓰고 `"type": "module"` 을 더할 수 있음 — 문서는 CommonJS 프로젝트라면 되돌리라고 적음 [INIT] [SUPPORTED]
- CLI 가 `.env` 를 스스로 읽지 않는 점은 7 과 같음 [ONEPASS] 1.1 — 이 저장소 `prisma.config.ts` 는 이미 직접 읽음
- `⚠` 판을 고정하지 않은 `npm install prisma` 나 `npx prisma` 는 이제 8 의 CLI 를 받고, 그 CLI 에는 `generate` · `migrate dev` · `db push` 가 없음 [STATUS] — `package.json` 의 `db:*` 스크립트와 CI 는 7.10.1 로 고정된 `prisma` 를 쓰지만, 운영용 compose 는 「지금」 절에 적은 대로 고정돼 있지 않음
- `db:core:reset` 스크립트(`package.json` 61번째 줄)는 `migrate reset` 에 기대고 있어, 8 에서는 DB 를 비우는 단계를 따로 만들어야 함
- `⚠` npm 의 `orm` 이라는 패키지(8.0.2)는 Prisma 와 관계없는 다른 라이브러리임 [NPM] — 8 의 패키지 이름은 `@prisma/orm-postgres` 임

### 마이그레이션

마이그레이션은 이력을 관리하는 방식이 통째로 바뀜. **이 문서에서 위험이 가장 큰 부분임.**

- 8 은 옛 마이그레이션 폴더를 읽지 않음 [ONEPASS] 3.2 — 이 저장소에서는 `apps/core-backend/prisma/schema/migrations` 의 16개가 해당함
- 이미 있는 DB 에는 DB 하나에 한 번씩 `db sign` 을 돌림 — 표가 계약과 맞는지 본 뒤 DB 안 `prisma.signatures` 표에 서명을 적고, 표 자체는 바꾸지 않음 [ONEPASS] 2.3 [SIGN]
- 서명 뒤 첫 `migration plan` 이 「기준 마이그레이션(baseline)」을 씀 — 계약에 있는 표 · 색인 · 외래 키를 전부 만드는 마이그레이션이고, 새로 만드는 빈 DB 는 이것으로 스키마를 얻음 [ONEPASS] 3.1
- 그 뒤 옛 마이그레이션 폴더는 지우고, DB 의 `_prisma_migrations` 표는 쓰이지 않은 채 남음 [ONEPASS] 3.2
- `db sign` · `db verify` 와 마이그레이션 명령은 PostgreSQL 15 보다 낮은 서버를 거절함 [SUPPORTED]
- `⚠` 「추정」 기준 마이그레이션은 계약에서만 만들어지는데 7 스키마 문법은 마이그레이션에 손으로 쓴 SQL 을 표현하지 못하므로, 새로 만드는 DB(CI · e2e 용 DB · 파생 프로젝트의 새 DB)에서는 그 SQL 이 만든 것이 빠질 것으로 보임 — 돌려 보지 않았음

「손으로 쓴 SQL」은 Prisma 가 만든 마이그레이션 파일에 사람이 직접 더한 문장을 가리킴. 이 저장소에는 아래만큼 있고, 센 패턴과 파일은 논거 파일의 「손으로 쓴 SQL」 절에 있음.

- `to_tsvector` 표현식에 건 GIN 색인 2개(게시글 · 댓글 검색용)
- CHECK 제약 13줄
- 데이터 문장 15개(`INSERT` 7 · `UPDATE` 7 · `DELETE` 1) — 이 가운데 이메일 템플릿을 넣는 `INSERT` 1개는 새 DB 에도 필요함
- 이미 있는 DB 는 서명만 하고 표를 바꾸지 않으므로 색인과 제약이 그대로 남을 것으로 「추정」함 — 위험한 쪽은 기준 마이그레이션으로 처음부터 만드는 DB 임

공식 문서에 적힌 대책은 아래와 같음.

- 8 의 계약 문법(`contract.prisma`)에는 `@@check` 와 `@@index(expression:, name:)` 이 있음 [ADV] — `prisma7Schema` 로 7 스키마를 읽는 동안에는 이 문법을 쓸 수 없다는 것이 2026-12-25 조사의 판단임(시험하지 않음)
- 마이그레이션 파일(`migration.ts`)에 `rawSql` 과 데이터 변환을 직접 적을 수 있음 [ADV] [EDIT]
- `contract infer` 는 이미 있는 색인과 CHECK 를 `map:` 과 함께 읽어 옴 [ADV]
- `⚠` `db verify` 는 `--strict` 없이는 계약에 없는 객체가 DB 에 더 있어도 통과시킴 [VERIFY] — 그래서 빠진 것을 이 명령으로는 알아챌 수 없을 것으로 「추정」함

## 선택지와 권고 — 지금은 A안, 사전 시험을 먼저 하고, 옮길 때는 B안

고를 수 있는 안은 셋임. 안마다의 비용 · 위험 표는 논거 파일의 「선택지」 절에, 권고의 이유는 같은 파일의 「권고의 이유」 절에 있음.

| 안 | 내용 | 따르는 공식 안내 |
|---|---|---|
| A안 「7 유지」 | 다시 검토할 조건을 정해 두고 그때까지 7.10.x 를 계속 씀 | 7 의 지원 기한 [STATUS] [POLICY] |
| B안 「함께 두고 조금씩 옮기기」 | 7 과 8 을 한 앱에 함께 설치하고 모듈 단위로 옮긴 뒤 7 을 뺌 | [INCR] · 예제 저장소 [EXAMPLE] |
| C안 「한 번에 옮기기」 | 가지 하나에서 설정 · 마이그레이션 · 모든 질의를 한꺼번에 바꿈 | [ONEPASS] |

- `△` 권고 1: 지금은 A안(7 유지)으로 두고, 옮기기로 정하기 전에 사전 시험을 먼저 함
- `△` 권고 2: 옮기기로 정하면 B안(함께 두고 조금씩 옮기기)으로 함
- `△` 권고 3: C안은 사전 시험에서 B안이 안 되는 이유가 나왔을 때만 다시 봄
- `⚠` 이 권고는 8 을 돌려 보지 않고 문서만 읽어 낸 것임 — 사전 시험 결과에 따라 바뀔 수 있음
- `⚠` A안이어도 할 일이 0 은 아님 — 다시 검토할 조건을 정해야 하고, 「지금」 절에 적은 운영용 compose 명령을 확인해야 함

## 작업 순서 — 옮기기로 정했을 때의 여덟 단계 (B안 기준)

공식 안내 [INCR] 의 다섯 단계를 이 저장소의 파일에 맞춰 풀어 쓴 것임. 앞에 준비 단계 둘(0 · 1)을, 뒤에 파생 프로젝트 단계(7)를 더했음. 각 단계는 따로 병합할 수 있는 크기로 잡았음.

| 단계 | 하는 일 | 손대는 곳 | 끝났다고 보는 기준 |
|---|---|---|---|
| 0 | 사전 시험 — 병합하지 않을 가지에서 8 을 설치해 돌려 봄 | 없음(가지를 버림) | 「사전 시험」 절의 항목마다 답이 나옴 |
| 1 | 7 인 채로 할 수 있는 준비 — 모듈 설정 변경, `engines.node` 올림, `undefined` 필터와 P2025 에 기대는 자리의 목록 작성 | `tsconfig.json` · `package.json` | 7 에서 형 검사 · 빌드 · 시험이 전과 같이 통과함 |
| 2 | 7 을 다른 이름으로 옮김 — 패키지는 `@prisma/prisma7`, 설정은 `prisma7.config.ts` [INCR] 1 | `package.json` · `prisma.config.ts` · CI · `.husky/pre-push` · `docker-compose.prod.yml` | 동작 변화 없이 CI 가 통과함 |
| 3 | 8 을 더함 — 8 패키지 설치, 새 `prisma.config.ts`, `contract emit`, `@weaver2/prisma` 에 8 클라이언트를 내주는 공급자 추가 [INCR] 2 | `libs/prisma` · `prisma.config.ts` | 8 을 쓰는 앱 코드가 없는 채로 형 검사와 빌드가 통과함 |
| 4 | 작은 모듈 하나를 옮기고, 통과하면 나머지 모듈을 차례로 옮김 [INCR] 3 | `apps/core-backend/src` · `libs` | 옮긴 모듈마다 단위 · 통합 · e2e 시험이 통과함 |
| 5 | 마이그레이션을 8 이 맡게 함 — `db sign`, 기준 마이그레이션, 손으로 쓴 SQL 옮기기, 시드와 CI 명령 교체 [INCR] 4 | `apps/core-backend/prisma` · CI · `scripts` · `Dockerfile` · compose 파일 2개 | 빈 DB 에 새 방식으로 만든 스키마가 옛 방식으로 만든 것과 같음 |
| 6 | 7 을 뺌 — `@prisma/prisma7` · `@prisma/client` · `@prisma/adapter-pg` 와 옛 설정 · 옛 마이그레이션 폴더 · 옛 생성물 삭제 [INCR] 5 | `package.json` · `libs/prisma` · `.gitignore` | 7 을 들여오는 파일이 0개임 |
| 7 | 파생 프로젝트가 따라 할 안내 문서를 씀 | `docs/handbook` | 파생 프로젝트 하나가 그 문서만 보고 옮김 |

단계 사이의 순서와 주의할 점은 아래와 같음.

- Prisma 명령을 부르는 곳은 `package.json` 의 `db:*` 10줄 · CI 9줄 · 셸 스크립트 4개 · `.husky/pre-push` · `Dockerfile` · compose 파일 2개임 — 줄 번호는 논거 파일의 「코드 밖의 자산」 절에 있음
- `△` 3단계에서 8 클라이언트를 만들 때 `transactionOptions.timeout` 을 함께 정함 — 8 에는 기본 제한 시간이 없음 [TX]
- 1단계를 앞에 둔 이유: 모듈 설정을 바꾸는 일과 ORM 을 바꾸는 일이 한 변경에 섞이면, 빌드가 깨졌을 때 원인을 가리기 어려움
- 4단계에서 먼저 옮길 후보는 파일 수가 적은 모듈임 — `system/health` 2개 · `infrastructure/config` 2개 · `core/terms` 8개
- raw SQL 로 검색하는 `features/search` 4개는 새 raw API 를 확인한 뒤로 미룸
- 4단계의 마지막은 파일이 가장 많은 `features/board` 45개와 `core/auth` 64개임
- 5단계는 모든 모듈을 옮기기 전에도 할 수 있음 — 안내서에서 질의를 옮기는 일과 마이그레이션을 넘기는 일은 서로 따로 진행됨 [INCR]
- `⚠` 안내서는 마이그레이션을 넘기는 일을 일상 단계가 아니라 결정으로 다루라고 적음 [INCR] 4 — 넘긴 뒤에는 사람도 CI 도 7 의 마이그레이션 명령을 쓰면 안 됨
- `⚠` 5단계에서는 이미 있는 DB 하나에 한 번씩 `db sign` 을 돌려야 함 [ONEPASS] 2.3 — 파생 프로젝트의 개발 DB 와 운영 DB 가 모두 해당함
- `prisma orm init --from-prisma7-schema` 명령이 2단계와 3단계의 설치 · 설정을 대신 해 줌 [INCR] 1 [INIT] — 이 저장소의 `tsconfig.json` 을 어떻게 고쳐 놓는지는 「확인하지 못했습니다」 항목임
- Prisma 는 이전을 돕는 에이전트 스킬(`prisma-postgres-upgrade`)을 제공함 [ONEPASS] — 이 저장소에서 써 보지는 않았음

## 사전 시험 — 옮기기로 정하기 전에 돌려 봐야 아는 것

아래는 2026-12-25 조사가 문서만 읽고는 답하지 못한 것들임. **모두 「확인하지 못했습니다」 상태이고, 사전 시험(작업 순서의 0단계)에서 답을 얻어야 함.**

### 빌드와 실행

가장 먼저 볼 것은 8 패키지를 넣은 채로 빌드와 시험이 도는지임. 여기서 막히면 뒤의 항목은 볼 수 없음.

| 확인할 것 | 지금 아는 것 | 확인하는 방법 |
|---|---|---|
| `tsconfig.json` 을 어느 설정으로 바꿔야 하는가 | 안내서는 실행 방식에 따라 `nodenext` 와 `preserve` + `bundler` 를 가름 [INCR] 2.5 — 이 저장소는 webpack 빌드 · ts-node · ts-jest 를 함께 씀 | 설정을 바꾸고 `pnpm typecheck` · `pnpm build:core` · `pnpm test:core` · `pnpm openapi:metadata` 를 돌림 |
| Jest 가 ESM 전용인 8 패키지를 읽는가 | 지금도 `--experimental-vm-modules` 로 돌고 있어 될 수 있다는 것은 「추정」임 — 읽은 페이지에 Jest 안내는 없었음 | 8 클라이언트를 쓰는 단위 시험 1개와 통합 시험 1개를 돌림 |
| webpack 빌드 결과가 8 패키지와 함께 실행되는가 | 모름 | `pnpm build:core` 뒤 빌드 결과를 실행함 |
| `@nestjs/swagger` 플러그인이 새 모델 타입을 다루는가 | 모름 | `pnpm openapi:generate` 결과를 지금 것과 비교함 |
| `"strict": true` 가 꼭 필요한가 | 안내서의 사전 조건에 적혀 있음 [INCR] [ONEPASS] — 이 저장소는 꺼져 있음 | 끈 채로 `contract.d.ts` 를 형 검사하고, 안 되면 켰을 때의 오류 수를 셈 |

### 스키마와 마이그레이션

다음은 8 이 이 저장소의 스키마와 DB 를 받아들이는지임. 「가장 큰 위험」으로 적은 손으로 쓴 SQL 의 「추정」도 여기서 가려짐.

| 확인할 것 | 지금 아는 것 | 확인하는 방법 |
|---|---|---|
| `prisma7Schema` 가 이 스키마를 받는가 | `contract emit` 을 돌려야만 알 수 있음 — 스키마는 파일 10개짜리 폴더이고 `Json` 칸 9개 · `String[]` 칸 1개가 있음 | `contract emit` 을 돌림 |
| `db sign` 이 실제 DB 에서 통과하는가 | DB 에는 계약에 없는 CHECK 13줄과 GIN 색인 2개가 있음 | 개발 DB 를 복사한 DB 에 `db sign` 을 돌림 |
| 기준 마이그레이션에서 손으로 쓴 SQL 이 빠지는가 | 빠질 것으로 「추정」함 | 빈 DB 에 기준 마이그레이션만 적용하고 `pg_constraint` · `pg_indexes` 를 옛 DB 와 비교함 |
| `db verify` 와 `migration plan` 이 손으로 만든 색인 · 제약을 어떻게 다루는가 | `--strict` 없이는 더 있는 객체를 통과시킴 [VERIFY] — 지우려 하는지는 모름 | 서명한 DB 에서 두 명령을 돌림 |
| 손으로 쓴 SQL 을 어디에 옮기는가 | `migration.ts` 의 `rawSql` [ADV] [EDIT] 과 `contract.prisma` 의 `@@check` · `@@index(expression:)` [ADV] 두 가지가 문서에 있음 | 색인 1개와 CHECK 1개를 두 방식으로 옮겨 봄 |
| 이메일 템플릿을 넣는 `INSERT` 를 새 DB 에 어떻게 넣는가 | 데이터 문장 15개 가운데 새 DB 에도 필요한 것이 1개 있음 | 기준 마이그레이션에 데이터 변환으로 더해 봄 |

### 질의와 동작

그다음은 질의를 실제로 옮겨 보며 동작 차이를 재는 일임. 여기서 나온 값으로 「옮기는 데 드는 양」을 어림함.

| 확인할 것 | 지금 아는 것 | 확인하는 방법 |
|---|---|---|
| `undefined` 가 들어갈 수 있는 필터가 몇 곳인가 | 세지 않았음 — 8 에서는 오류가 됨 [FILTER] | 모듈 하나의 where 절을 모두 읽어 비율을 어림함 |
| 7 질의와 8 질의를 한 트랜잭션에 묶을 수 있는가 | 못 할 것으로 「추정」함 | 한 서비스에서 7 쓰기와 8 쓰기를 섞고 중간에 실패시켜 봄 |
| 정한 트랜잭션 제한 시간이 그대로 지켜지는가 | 8 에는 기본 제한 시간이 없고, 정한 시간을 넘기면 `RUNTIME.TRANSACTION_TIMEOUT` 오류를 냄 [TX] | `transactionOptions.timeout` 을 정하고 오래 걸리는 콜백으로 시험함 |
| tsvector 검색을 새 raw API 로 쓸 수 있는가 | 모름 — 대상은 `features/search/repositories` 의 질의 파일 2개임 | 질의 1개를 `db.raw.sql` 로 옮김 |
| `like` 에서 사용자가 넣은 `%` 와 `_` 를 어떻게 막는가 | 조사하지 않았음 | 관리자 검색 질의 1개를 옮기고 `%` 를 넣어 봄 |
| enum 의 타입 표기를 무엇으로 바꾸는가 | 값 목록은 `db.nativeEnums` 로 읽음 [ONEPASS] 5.2 — 타입 표기는 조사하지 않았음 | enum 을 쓰는 DTO 1개를 옮김 |
| `PrismaService` 를 무엇으로 바꾸는가 | 공식 NestJS 이전 안내가 없음 [NEST] — 공식 안내가 아닌 커뮤니티 요청 글이 값 공급자와 종료 때의 `db.close()` 를 제안함 [ISSUE] | 공급자를 만들어 모듈 1개에 주입함 |
| 단위 시험의 모의 객체를 어떻게 바꾸는가 | `PrismaService` 나 `PrismaClient` 를 언급하는 시험 파일이 48개임 | 단위 시험 1개를 8 방식으로 옮김 |

### 바깥 조건

마지막은 이 저장소 밖에서 확인할 것들임. 코드를 돌리지 않고도 볼 수 있음.

| 확인할 것 | 지금 아는 것 | 확인하는 방법 |
|---|---|---|
| 8.0.1 이 얼마나 안정적인가 | 게시 사흘째이고 이슈의 양은 살펴보지 않았음 | 공개 이슈 목록에서 PostgreSQL · CommonJS 관련 이슈를 읽음 |
| codemod 가 있는가 | 읽은 페이지에는 없었음 — 그 밖은 찾아보지 않았음 | 공식 저장소와 문서를 다시 검색함 |
| 운영 서버의 Node 와 PostgreSQL 판이 맞는가 | 보지 않았음 — 8 은 Node 24.11 이상 · PostgreSQL 15 이상을 요구함 [SUPPORTED] | 서버에서 `node --version` 과 `SELECT version()` 을 돌림 |
| 파생 프로젝트가 8 에 없는 기능을 쓰는가 | 이 저장소는 논거 파일 「영향 범위」 절의 패턴으로 훑어 0건이나, 파생 프로젝트는 보지 않았음 | 파생 프로젝트마다 같은 패턴으로 훑음 |

사전 시험의 결과물은 코드가 아니라 위 항목의 답과 「옮기는 데 드는 양」의 어림임. 시험에 쓴 가지는 병합하지 않고 버림.

## 열린 질문 — 저장소 주인이 정할 것 열 가지

아래는 이 문서가 정하지 않고 남겨 둔 결정임. 권고가 있는 항목에도 정하는 사람은 저장소 주인임. 먼저 방침에 관한 다섯 가지임.

| 정할 것 | 고를 수 있는 답 | 재료가 있는 곳 |
|---|---|---|
| `△` 지금의 방침 | A안(7 유지) · B안 시작 · C안 시작 — 권고는 A안 | 논거 파일 「선택지」 |
| `△` 사전 시험을 할지, 한다면 언제 하고 시간을 얼마까지 쓸지 | 지금 8.0.1 로 함 · 다음 minor 판 뒤에 함 · 하지 않음 | 「사전 시험」 |
| `△` A안일 때 다시 검토할 조건 | 날짜 · 다음 minor 판 · 필요한 기능 · 보안 권고 · NestJS 안내 · codemod · 사전 시험 통과 가운데 고름 | 논거 파일 「선택지」의 A안 |
| `△` 옮길 때의 방식 | B안 · C안 — 권고는 B안 | 논거 파일 「선택지」 |
| `△` 파생 프로젝트가 따라오는 방식 | 기한을 정해 함께 옮김 · 7 을 계속 쓸 파생 프로젝트를 위해 7 가지를 남김 · 각 프로젝트에 맡김 | 「작업 순서」의 7단계 |

다음은 옮기기로 정했을 때 함께 정할 기술 결정 다섯 가지임.

| 정할 것 | 고를 수 있는 답 | 재료가 있는 곳 |
|---|---|---|
| `△` CommonJS 를 유지할지 | 유지하고 `nodenext` 로 맞춤 · ESM 으로 바꿈 | 「8 에서 달라지는 것」의 모듈 방식 |
| `△` TypeScript 의 `strict: true` 를 켤지 | 켬(두 안내서의 사전 조건) · 끈 채로 되는지 사전 시험에서 보고 정함 | 「8 에서 달라지는 것」의 모듈 방식 · 「사전 시험」 |
| `△` 8 클라이언트의 트랜잭션 제한 시간 | 7 의 기본값과 같은 5000ms · 다른 값 · 정하지 않음(제한 없음) | 논거 파일 「트랜잭션 제한 시간」 |
| `△` 생성물(`contract.json` · `contract.d.ts`)을 커밋할지 | 커밋함(8 안내서의 방식) · 지금처럼 커밋하지 않고 CI 에서 만듦(되는지는 사전 시험에서 확인) | 「8 에서 달라지는 것」의 설정 |
| `△` 옛 마이그레이션 16개와 손으로 쓴 SQL 을 어떻게 둘지 | 기준 마이그레이션 하나로 합치고 SQL 은 `migration.ts` 에 둠 · `contract.prisma` 로 바꿔 `@@check` 로 적음 | 「8 에서 달라지는 것」의 마이그레이션 |

## 한계 — 문서와 정규식으로만 훑었고 8 은 한 번도 돌리지 않았음

이 문서의 모든 판단은 공식 문서를 읽은 것과 저장소를 정규식으로 센 것 두 가지에만 기대고 있음.

- 8 을 설치하거나 실행하지 않았음 — 형 검사 · 빌드 · 시험 · 마이그레이션 가운데 8 로 돌려 본 것은 0건임
- 바깥 사실은 논거 파일 「출처 사전」의 주소 22곳과 npm 레지스트리 조회로만 훑었음 — 그 밖의 글과 이슈 목록, RC 판 때의 글은 보지 않았음
- npm 레지스트리에서 읽은 값은 주소가 아니라 `pnpm view` 명령이 출처임
- 7 의 트랜잭션 기본값은 공식 문서가 아니라 설치된 `@prisma/client` 7.10.1 의 타입 선언 주석에서 읽었음
- 저장소 측정은 논거 파일 「영향 범위」 절에 적은 정규식으로 훑은 값임 — 별칭이나 동적 접근으로 부르는 질의와 `undefined` 가 들어가는 필터는 잡지 못함
- Prisma 명령을 부르는 곳은 논거 파일 「코드 밖의 자산」 절의 패턴으로 훑은 것임 — 그 패턴에 걸리지 않는 모양의 호출은 잡지 못함
- 「0건」으로 적은 기능은 함께 적은 패턴으로 훑어 걸리지 않았다는 뜻임 — 다른 모양으로 쓴 것은 잡지 못함
- 운영용 compose 명령이 실패한다는 것은 파일을 읽고 낸 「추정」임 — 컨테이너를 만들어 돌려 보지 않았음
- 파생 프로젝트의 코드 · DB · 서버는 보지 않았음
- 작업 기간은 어림하지 않았음
