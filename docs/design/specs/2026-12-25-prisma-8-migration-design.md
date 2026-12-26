# Prisma 8 이전 검토 — 사전 시험은 통과했고, 7 을 쓰며 조건이 풀리면 7 과 8 을 함께 두고 옮기기를 권함

- **날짜**: 2026-12-25 (2026-12-26 사전 시험 결과 반영)
- **상태**: 초안 — 저장소 주인이 아직 정하지 않음
- **논거 파일**: [`2026-12-25-prisma-8-migration-design-논거.md`](2026-12-25-prisma-8-migration-design-논거.md) — 측정값 · 세 안의 비교 · 권고의 이유 · 출처 주소
- **기준**: `dev` 가지 `82ea75a` · Prisma 7.10.1 · 바깥 사실은 2026-12-25 조사(그날 공식 문서와 npm 레지스트리를 읽은 것) · 사전 시험은 2026-12-26 에 `4d29a3f` 에서 8.0.1 로 돌린 것
- **출처 표기**: `[STATUS]` 같은 대괄호 표기는 논거 파일 「출처 사전」 절의 주소를 가리킴
- **고정 표기**: 「추정」은 문서와 코드에서 이끌어 냈으나 돌려 보지 않은 판단을 가리키고, 「확인하지 못했습니다」는 조사에서 답을 얻지 못한 것을 가리킴

> 마커: `○` 확정 · `△` 후속 결정 · `⏸` 범위 밖 · `⚠` 주의
> 본문 전면 음슴체

---

## 3줄 요약

Prisma 8 로 가는 일은 판 번호를 올리는 일이 아니라 클라이언트를 통째로 바꾸는 일이어서, Prisma 에 닿는 원본 파일 221개와 시험 파일 50개를 손봐야 함.

2026-12-26 에 8.0.1 을 병합하지 않을 가지에 설치해 돌려 보니 빌드 · 단위 시험 · 마이그레이션과 모듈 하나(`core/terms`)의 이전이 되었고, 가장 큰 위험이던 「손으로 쓴 SQL 이 빠지는 문제」는 8 의 계약 문법으로 풀리는 것을 확인했음.

남은 걸림돌은 8 의 CLI 가 끌고 오는 `tar` 보안 권고 22건이고, 언제 옮기기 시작할지는 저장소 주인이 정할 일로 남아 있음.

## 한눈에

| 질문 | 결정 |
|---|---|
| 지금 8 로 옮기기 시작하는가 | `△` 권고는 「7 을 계속 쓰고, `tar` 권고가 풀린 8 의 다음 판에서 시작함」 — 저장소 주인이 정함 |
| 옮긴다면 어떤 방식인가 | `△` 권고는 「7 과 8 을 함께 두고 옮김」 — 나누는 단위는 폴더가 아니라 한 트랜잭션으로 묶인 묶음임 |
| 7 을 언제까지 쓸 수 있는가 | `⚠` 7.x 의 버그 · 보안 수정은 2028-06-22 에 끝남 [STATUS] [POLICY] |
| 가장 큰 위험은 무엇인가 | `⚠` 7 스키마를 읽는 설정으로 `prisma db update` 를 돌리면 CHECK 12개와 검색 색인 2개를 지움 |
| 7 을 쓰는 동안 미리 한 것은 무엇인가 | `○` `engines.node` 를 `>=24.11.0` 으로 올림 — 모듈 설정은 바꿀 필요가 없었음 |

## 왜 — Prisma 8 로 가는 일이 판 올림이 아니라 질의를 다시 쓰는 일이어서

Prisma ORM 8 이 2026-12-22 에 정식으로 나왔음. 평소의 의존성 올림처럼 판 번호를 바꾸고 시험을 돌리는 방식으로는 갈 수 없어서, 옮길지 · 언제 옮길지 · 어떤 순서로 옮길지를 저장소 주인이 정할 수 있게 재료를 모아 둠.

- 첫 안정판은 8.0.1 이고 8.0.0 은 없음, 게시일은 2026-12-22 [STATUS] [REL]
- `@prisma/client` 는 8 로 나오지 않고 7.10.1 에 남음 — 8 의 클라이언트는 `@prisma/orm-postgres` 라는 다른 패키지임 [STATUS] [NPM]
- 8 에는 `PrismaClient` 도, 옛 질의 API 를 받아 주는 호환층도 없음 — 질의를 새 방식으로 다시 써야 함 [COMING] [INCR]
- 7 클라이언트와 8 클라이언트는 한 앱 안에서 함께 돌 수 있음 [COMING] [INCR]

이 결정은 이 저장소에서 끝나지 않음. 이 저장소는 보일러플레이트(다른 프로젝트를 만들 때 바탕으로 삼는 저장소)이고(`CLAUDE.md` 의 「브랜치 지형」 절), 이 저장소를 바탕으로 만든 프로젝트(아래부터 「파생 프로젝트」)는 여기서 고른 Prisma 판과 옮기는 방식을 그대로 물려받음.

이 문서가 하지 않는 일도 미리 적어 둠.

- `⏸` 8 을 `dev` 에 설치하거나 질의 코드 · DB 를 바꾸는 일 — 사전 시험에 쓴 가지는 버렸음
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
| Node · PostgreSQL | `engines.node` 는 `>=24.11.0`, `.nvmrc` 와 CI 는 24, PostgreSQL 은 16 | `package.json` · `.nvmrc` · `.github/workflows/ci.yml` · `docker-compose.yml` |
| 시험 실행 | Jest 30 과 ts-jest 를 `--experimental-vm-modules` 옵션으로 돌림 | `package.json` 의 `test:core` · `apps/core-backend/jest.config.js` |

8 이 요구하는 환경과 견주면 맞는 것과 안 맞는 것이 갈림.

- Node: 8 은 22 계열 22.18 이상 · 24 계열 24.11 이상 · 26 이상을 요구함 [SUPPORTED] [NPM] — 이 저장소는 2026-12-26 에 `>=24.9.0` 을 `>=24.11.0` 으로 올려 맞춤
- TypeScript: 5.9 이상을 요구함 [SUPPORTED] — 이 저장소는 `^6.0.3` 이라 맞음 (`package.json`)
- PostgreSQL: 15 이상을 요구함 [SUPPORTED] — 개발용 compose 와 CI 는 16 이라 맞음
- 드라이버: `pg ^8.22.0` 과 `@types/pg ^8.20.0` 을 요구함 [NPM] — 이 저장소는 둘 다 `^8.23.1` 이라 맞음 (`package.json`)
- `temporal-polyfill ^1.0.8` 을 함께 설치해야 함 [NPM] — 이 저장소에는 없음
- 「확인하지 못했습니다」 운영 서버와 파생 프로젝트의 Node 판 · PostgreSQL 판
- `docker-compose.prod.yml` 은 이미지에 든 `./node_modules/.bin/prisma` 를 불러 7 에 고정돼 있음(`a92bb7b` 에서 고침) — 8 로 옮길 때는 이 명령을 `prisma7` 로, 5단계 뒤에는 `prisma db migrate` 로 바꿔야 함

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
- 오류 객체 `SqlQueryError` 는 `sqlState` · `constraint` · `table` · `column` · `detail` 을 가짐 [NPM] — 지금 예외 필터의 「Duplicate field」 메시지는 `constraint` 의 제약 이름으로 다시 만들 수 있음(이름이 오는 것은 확인했고 필터는 만들어 보지 않았음)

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

- `moduleResolution` 이 `node` 나 `node10` 이면 `@prisma/orm-*` 패키지를 찾지 못함 [INCR] 2.5 — 이 저장소는 `module: commonjs` · `moduleResolution: bundler` 이고, 안내서의 조합과 다르지만 이 설정 그대로 형 검사 · Jest · webpack 빌드가 모두 되었음
- 두 안내서는 사전 조건으로 TypeScript 의 `"strict": true` 를 적음 [INCR] [ONEPASS] — 이 저장소는 `strict` 가 `false` 인데 끈 채로 8 의 타입이 맞게 동작했음
- `prisma orm init` 은 `tsconfig.json` 을 고쳐 쓰고 `"type": "module"` 을 더할 수 있음 — 문서는 CommonJS 프로젝트라면 되돌리라고 적음 [INIT] [SUPPORTED]
- CLI 가 `.env` 를 스스로 읽지 않는 점은 7 과 같음 [ONEPASS] 1.1 — 이 저장소 `prisma.config.ts` 는 이미 직접 읽음
- `⚠` 판을 고정하지 않은 `npm install prisma` 나 `npx prisma` 는 이제 8 의 CLI 를 받고, 그 CLI 에는 `generate` · `migrate dev` · `db push` 가 없음 [STATUS] — `package.json` 의 `db:*` 스크립트와 CI 는 7.10.1 로 고정된 `prisma` 를 쓰지만, 운영용 compose 도 이미지에 든 7 을 씀
- `db:core:reset` 스크립트(`package.json` 61번째 줄)는 `migrate reset` 에 기대고 있어, 8 에서는 DB 를 비우는 단계를 따로 만들어야 함
- `⚠` npm 의 `orm` 이라는 패키지(8.0.2)는 Prisma 와 관계없는 다른 라이브러리임 [NPM] — 8 의 패키지 이름은 `@prisma/orm-postgres` 임

### 마이그레이션

마이그레이션은 이력을 관리하는 방식이 통째로 바뀜. **이 문서에서 위험이 가장 큰 부분임.**

- 8 은 옛 마이그레이션 폴더를 읽지 않음 [ONEPASS] 3.2 — 이 저장소에서는 `apps/core-backend/prisma/schema/migrations` 의 16개가 해당함
- 이미 있는 DB 에는 DB 하나에 한 번씩 `db sign` 을 돌림 — 표가 계약과 맞는지 본 뒤 DB 안 `prisma.signatures` 표에 서명을 적고, 표 자체는 바꾸지 않음 [ONEPASS] 2.3 [SIGN]
- 서명 뒤 첫 `migration plan` 이 「기준 마이그레이션(baseline)」을 씀 — 계약에 있는 표 · 색인 · 외래 키를 전부 만드는 마이그레이션이고, 새로 만드는 빈 DB 는 이것으로 스키마를 얻음 [ONEPASS] 3.1
- 그 뒤 옛 마이그레이션 폴더는 지우고, DB 의 `_prisma_migrations` 표는 쓰이지 않은 채 남음 [ONEPASS] 3.2
- `db sign` · `db verify` 와 마이그레이션 명령은 PostgreSQL 15 보다 낮은 서버를 거절함 [SUPPORTED]
- `⚠` 7 스키마를 읽어 만든 기준 마이그레이션에는 손으로 쓴 SQL 이 만든 것이 빠짐 — 빈 DB 에 돌려 CHECK 12개 · GIN 색인 2개 · 이메일 템플릿 1행이 없는 것을 확인했음

「손으로 쓴 SQL」은 Prisma 가 만든 마이그레이션 파일에 사람이 직접 더한 문장을 가리킴. 이 저장소에는 아래만큼 있고, 센 패턴과 파일은 논거 파일의 「손으로 쓴 SQL」 절에 있음.

- `to_tsvector` 표현식에 건 GIN 색인 2개(게시글 · 댓글 검색용)
- CHECK 제약 13줄(마이그레이션을 모두 적용한 DB 에는 12개가 남음)
- 데이터 문장 15개(`INSERT` 7 · `UPDATE` 7 · `DELETE` 1) — 이 가운데 이메일 템플릿을 넣는 `INSERT` 1개는 새 DB 에도 필요함
- 이미 있는 DB 는 서명만 하고 표를 바꾸지 않으므로 색인과 제약이 그대로 남음(확인함) — 위험한 쪽은 기준 마이그레이션으로 처음부터 만드는 DB 와 `db update` 를 돌린 DB 임

공식 문서에 적힌 대책은 아래와 같음.

- 8 의 계약 문법(`contract.prisma`)에는 `@@check` 와 `@@index(expression:, name:)` 이 있음 [ADV] — `contract print` 로 7 스키마를 이 문법으로 바꾼 뒤 14줄을 더하면 손으로 쓴 SQL 이 모두 계약에 담김(확인함)
- 마이그레이션 파일(`migration.ts`)에 `rawSql` 과 데이터 변환을 직접 적을 수 있음 [ADV] [EDIT]
- `contract infer` 는 이미 있는 색인과 CHECK 를 `map:` 과 함께 읽어 옴 [ADV]
- `⚠` `db verify` 는 `--strict` 없이는 계약에 없는 객체가 DB 에 더 있어도 통과시킴 [VERIFY] — `--strict` 를 붙이면 CHECK 12개와 색인 2개를 하나씩 짚어 줌(확인함)

## 선택지와 권고 — 지금은 A안, 조건이 풀리면 B안

고를 수 있는 안은 셋임. 안마다의 비용 · 위험 표는 논거 파일의 「선택지」 절에, 권고의 이유는 같은 파일의 「권고의 이유」 절에 있음.

| 안 | 내용 | 따르는 공식 안내 |
|---|---|---|
| A안 「7 유지」 | 다시 검토할 조건을 정해 두고 그때까지 7.10.x 를 계속 씀 | 7 의 지원 기한 [STATUS] [POLICY] |
| B안 「함께 두고 조금씩 옮기기」 | 7 과 8 을 한 앱에 함께 설치하고 나눠 옮긴 뒤 7 을 뺌 | [INCR] · 예제 저장소 [EXAMPLE] |
| C안 「한 번에 옮기기」 | 가지 하나에서 설정 · 마이그레이션 · 모든 질의를 한꺼번에 바꿈 | [ONEPASS] |

- `△` 권고 1: 지금은 A안(7 유지)으로 둠 — 기술로 막힌 것은 없고, `tar` 권고와 게시된 지 나흘 된 판이라는 점이 이유임
- `△` 권고 2: 아래 두 조건이 모두 맞으면 B안으로 시작함
- `△` 권고 3: C안은 고르지 않음 — B안이 안 되는 이유가 사전 시험에서 나오지 않았음

다시 검토할 조건은 다음 두 가지로 권함. 둘 다 명령 하나로 볼 수 있음.

- `△` 조건 1: `prisma` 8 의 새 판이 `tar` 8.0.2 이상을 물거나 `tar` 를 물지 않음 — 8 을 넣은 가지에서 `node scripts/audit-gate.mjs --level=moderate` 가 통과함
- `△` 조건 2: 8 의 다음 minor 판(8.1)이 나옴 — `npm view prisma dist-tags`

## 작업 순서 — 옮기기로 정했을 때의 여덟 단계 (B안 기준)

공식 안내 [INCR] 의 다섯 단계를 이 저장소의 파일에 맞춰 풀어 쓴 것임. 앞에 준비 단계 둘(0 · 1)을, 뒤에 파생 프로젝트 단계(7)를 더했음. 각 단계는 따로 병합할 수 있는 크기로 잡았음.

| 단계 | 하는 일 | 손대는 곳 | 끝났다고 보는 기준 |
|---|---|---|---|
| 0 | 사전 시험 — **2026-12-26 에 마침** | 없음(가지를 버림) | 「사전 시험」 절의 항목마다 답이 나옴 |
| 1 | 7 인 채로 할 수 있는 준비 — **2026-12-26 에 마침**: `engines.node` 올림, `undefined` 필터와 P2025 에 기대는 자리의 목록 작성 | `package.json` · 논거 파일 | 7 에서 형 검사 · 시험이 전과 같이 통과함 |
| 2 | 7 을 다른 이름으로 옮김 — 패키지는 `@prisma/prisma7`, 설정은 `prisma7.config.ts` [INCR] 1 | `package.json` · `prisma.config.ts` · CI · `.husky/pre-push` · `docker-compose.prod.yml` | 동작 변화 없이 CI 가 통과함 |
| 3 | 8 을 더함 — 8 패키지 설치, 새 `prisma.config.ts`, `contract emit`, `@weaver2/prisma` 에 8 클라이언트를 내주는 공급자 추가 [INCR] 2 | `libs/prisma` · `prisma.config.ts` | 8 을 쓰는 앱 코드가 없는 채로 형 검사와 빌드가 통과함 |
| 4 | `core/terms` 를 옮기고, 통과하면 나머지를 트랜잭션으로 묶인 묶음마다 옮김 [INCR] 3 | `apps/core-backend/src` · `libs` | 옮긴 모듈마다 단위 · 통합 · e2e 시험이 통과함 |
| 5 | 마이그레이션을 8 이 맡게 함 — `db sign`, 기준 마이그레이션, 손으로 쓴 SQL 옮기기, 시드와 CI 명령 교체 [INCR] 4 | `apps/core-backend/prisma` · CI · `scripts` · `Dockerfile` · compose 파일 2개 | 빈 DB 에 새 방식으로 만든 스키마가 옛 방식으로 만든 것과 같음 |
| 6 | 7 을 뺌 — `@prisma/prisma7` · `@prisma/client` · `@prisma/adapter-pg` 와 옛 설정 · 옛 마이그레이션 폴더 · 옛 생성물 삭제 [INCR] 5 | `package.json` · `libs/prisma` · `.gitignore` | 7 을 들여오는 파일이 0개임 |
| 7 | 파생 프로젝트가 따라 할 안내 문서를 씀 | `docs/handbook` | 파생 프로젝트 하나가 그 문서만 보고 옮김 |

단계 사이의 순서와 주의할 점은 아래와 같음.

- Prisma 명령을 부르는 곳은 `package.json` 의 `db:*` 10줄 · CI 9줄 · 셸 스크립트 4개 · `.husky/pre-push` · `Dockerfile` · compose 파일 2개임 — 줄 번호는 논거 파일의 「코드 밖의 자산」 절에 있음
- `△` 3단계에서 8 클라이언트를 만들 때 `transactionOptions.timeout` 을 함께 정함 — 8 에는 기본 제한 시간이 없음 [TX]
- `⚠` 5단계 앞에서는 어느 DB 에도 `prisma db update` 를 돌리지 않음 — 7 스키마를 읽는 설정에서는 손으로 쓴 CHECK 와 색인을 지우는 문장이 나옴
- `⚠` 한 트랜잭션 안의 질의는 모두 한 번에 옮김 — 7 쓰기와 8 쓰기를 섞고 실패시키면 7 쪽 쓰기가 남았음
- `⚠` 4단계에서 `update` · `delete` 를 옮길 때마다 null 을 확인하는 줄을 더함 — 지금은 예외 필터가 P2025 를 404 로 바꾸지만 8 은 null 을 돌려주고 끝남
- 4단계에서 먼저 옮길 것은 `core/terms` 임 — 사전 시험에서 옮겨 본 모듈이고 트랜잭션이 없음
- 5단계의 계약은 `contract print` 로 만든 파일에 `contract infer` 가 뽑은 `@@check` 12줄과 `@@index(expression:)` 2줄을 더해 만듦 — `infer` 만 쓰면 모델 이름이 표 이름(`Files`)으로 바뀜
- raw SQL 로 검색하는 `features/search` 4개도 옮길 수 있음 — `Prisma.join` 의 `IN (…)` 은 배열을 JSON 으로 넘겨 `jsonb_array_elements_text` 로 푸는 방식으로 바꿈
- 4단계의 마지막은 파일이 가장 많은 `features/board` 45개와 `core/auth` 64개임
- 5단계는 모든 모듈을 옮기기 전에도 할 수 있음 — 안내서에서 질의를 옮기는 일과 마이그레이션을 넘기는 일은 서로 따로 진행됨 [INCR]
- `⚠` 안내서는 마이그레이션을 넘기는 일을 일상 단계가 아니라 결정으로 다루라고 적음 [INCR] 4 — 넘긴 뒤에는 사람도 CI 도 7 의 마이그레이션 명령을 쓰면 안 됨
- `⚠` 5단계에서는 이미 있는 DB 하나에 한 번씩 `db sign` 을 돌려야 함 [ONEPASS] 2.3 — 파생 프로젝트의 개발 DB 와 운영 DB 가 모두 해당함
- `prisma orm init --from-prisma7-schema` 명령이 2단계와 3단계의 설치 · 설정을 대신 해 줌 [INCR] 1 [INIT] — 사전 시험에서는 이 명령을 쓰지 않고 손으로 설정했음
- Prisma 는 이전을 돕는 에이전트 스킬(`prisma-postgres-upgrade`)을 제공함 [ONEPASS] — 이 저장소에서 써 보지는 않았음

## 사전 시험 — 2026-12-26 에 돌려 얻은 답

DB 를 따로 가진 작업 폴더에 `prisma` 8.0.1 과 `@prisma/orm-*` 8.0.1 을 7.10.1 옆에 설치하고, `core/terms` 모듈을 실제로 옮겨 돌렸음. 쓴 설정과 명령은 논거 파일의 「사전 시험 기록」 절에 있음.

### 빌드와 실행 — 지금 설정 그대로 됨

막힌 항목은 없었고 `tsconfig.json` 은 한 줄도 바꾸지 않았음.

| 확인한 것 | 답 |
|---|---|
| `tsconfig.json` 을 바꿔야 하는가 | 아니요 — `commonjs` + `bundler` 그대로 `typecheck:core` 오류 0건 |
| Jest 가 ESM 전용인 8 패키지를 읽는가 | 예 — 단위 시험 689개가 모두 통과하고, 8 로 실제 DB 를 쓰는 통합 시험 4개를 새로 써서 통과함(1개는 값을 출력해 눈으로 본 것) |
| webpack 빌드 결과가 실행되는가 | 예 — 빌드본을 띄워 옮긴 `GET /v1/terms/latest` 가 200 을 돌려줌 |
| `@nestjs/swagger` 플러그인이 새 타입을 다루는가 | 예 — `openapi.json` 이 7 만 쓸 때와 바이트까지 같음 |
| `strict: true` 가 필요한가 | 아니요 — 켜면 오류 310건이 나오는데 모두 TS2564(생성자에서 값을 안 넣은 칸)이고 Prisma 와 관계없음 |

### 스키마와 마이그레이션 — 8 의 계약 문법을 쓰면 옛 방식과 같음

계약을 어떻게 두느냐에 따라 결과가 갈렸음. 표의 「7 스키마」는 `prisma7Schema` 로 지금 파일을 읽는 방식이고, 「8 계약」은 `contract print` 결과에 손으로 쓴 제약과 색인 14줄을 더한 방식임.

| 확인한 것 | 7 스키마 | 8 계약 |
|---|---|---|
| `contract emit` | 됨 — 파일 10개를 고치지 않고 읽음 | 됨 — 모델 이름 37개가 같음 |
| 이미 있는 DB 에 `db sign` | 통과 | 통과 |
| `db verify --strict` | 실패 — 계약에 없는 것 14개를 짚음 | 통과 |
| `db update --dry-run` | `⚠` CHECK 12개와 색인 2개를 지우려 함 | 할 일 없음 |
| 빈 DB 에 기준 마이그레이션을 적용한 결과 | CHECK 12개 · 색인 2개가 빠짐 — `migration.ts` 에 `rawSql` 로 적으면 같아짐 | 옛 방식과 같음 |

- 이메일 템플릿 1행은 어느 쪽에서도 저절로 들어가지 않음 — 기준 마이그레이션에 `rawSql` 한 개로 넣는 것을 확인했음
- 「같음」은 칸 · 제약 · 색인 · enum 목록을 비교한 것이고, 기본값 표기 `CURRENT_TIMESTAMP` 와 `now()` 는 같은 것으로 보았음

### 질의와 동작 — 날짜 타입은 그대로이고, 섞은 트랜잭션은 안 됨

`core/terms` 를 옮기는 데 파일 6개에서 43줄을 더하고 44줄을 지웠음. 같은 행을 7 과 8 로 읽은 값은 같았음.

| 확인한 것 | 답 |
|---|---|
| 날짜 칸의 타입 | `Date` 그대로임 — 밀리초까지 같음 |
| 필터 값이 `undefined` | `where()` 를 부르는 순간 `ORM.ARGUMENT_INVALID` 오류 — 이 저장소에서 걸릴 자리는 9곳이고 목록은 논거 파일에 있음 |
| 없는 행을 `updateFirst` | null — 돌려주는 타입에 null 이 있어 컴파일러가 알려 줌 |
| 유일 제약 위반 | `sqlState` 23505 와 `constraint` 이름이 함께 옴 — 예외 필터를 다시 만들 재료가 있음 |
| 7 과 8 을 섞은 트랜잭션 | `⚠` 묶이지 않음 — 되돌린 뒤 8 쓰기는 0건, 7 쓰기는 1건이 남음 |
| 트랜잭션 제한 시간 | 지켜짐 — 넘기면 `RUNTIME.TRANSACTION_TIMEOUT` |
| `ilike` 의 `%` 와 `_` | 7 의 `contains` 와 같은 결과임 — 둘 다 와일드카드로 읽고, 8 에서는 `\%` 로 막을 수 있음 |

- 전문 검색 SQL 은 `db.raw.sql` 로 돎 — 같은 검색을 7 과 8 로 돌려 같은 결과를 얻었고, 배열 인자는 `pg/text-array@1` 로 넘기면 오류가 나서 JSON 으로 넘겼음
- 서비스에 주입하는 모양은 `db` 를 칸으로 가진 일반 클래스(`Prisma8Service`)로 충분했음 — 상속을 하지 않으므로 `this.prisma.db.orm.…` 으로 부름
- 약관 모듈에는 단위 시험이 없어, 모의 객체를 쓰는 시험 파일 48개를 옮기는 양은 재지 않았음

### 바깥 조건 — 보안 권고가 걸림

코드 밖에서는 하나가 걸렸음.

| 확인한 것 | 답 |
|---|---|
| 보안 감사 | `⚠` `tar` 7.5.24 에 권고 22건(high 21 · moderate 1)이 새로 나와 `audit-gate.mjs --level=moderate` 가 실패함 |
| 그 `tar` 가 어디서 오는가 | `prisma` 8.0.1 → `@prisma/compute-sdk` → `@vercel/nft` → `@mapbox/node-pre-gyp` — CLI 의 클라우드 배포 기능임 |
| CLI 의 사용 통계 | `⚠` 기본으로 켜져 있음 — CI 와 스크립트에 `DO_NOT_TRACK=1` 을 둘 것을 권함 |
| 공식 NestJS 이전 안내 | 아직 없음 — 요청 글이 열려 있음 [ISSUE] |
| 운영 서버와 파생 프로젝트의 Node · PostgreSQL 판 | 「확인하지 못했습니다」 — 이 저장소 밖이라 보지 않았음 |

## 열린 질문 — 저장소 주인이 정할 것 열 가지

아래는 이 문서가 정하지 않고 남겨 둔 결정임. 사전 시험 뒤 모든 항목에 권고를 달았고, 정하는 사람은 저장소 주인임. 먼저 방침에 관한 다섯 가지임.

| 정할 것 | 권고 | 다른 답 |
|---|---|---|
| `△` 지금의 방침 | A안(7 유지) | B안을 바로 시작 — 이때는 `tar` 권고를 `ignoreGhsas` 로 드러내 놓고 넘겨야 함 |
| `△` 사전 시험을 다시 할지 | 옮기기 시작하는 날의 판으로 「빌드와 실행」 · 「스키마와 마이그레이션」만 다시 돌림 | 8.0.1 결과를 그대로 씀 |
| `△` 다시 검토할 조건 | `tar` 권고가 풀리고 8.1 이 나옴 | 날짜로 정함 |
| `△` 옮길 때의 방식 | B안 | C안 |
| `△` 파생 프로젝트가 따라오는 방식 | 각 프로젝트에 맡김 — 7 의 지원이 2028-06-22 까지라 함께 옮길 까닭이 없음 | 기한을 정해 함께 옮김 · 7 가지를 남김 |

다음은 옮기기로 정했을 때 함께 정할 기술 결정 다섯 가지임.

| 정할 것 | 권고 | 까닭 |
|---|---|---|
| `△` CommonJS 를 유지할지 | 유지하고 `tsconfig.json` 도 그대로 둠 | 지금 설정으로 모두 되었음 |
| `△` `strict: true` 를 켤지 | 켜지 않음 | 8 과 관계없는 310건을 함께 고치게 됨 |
| `△` 트랜잭션 제한 시간 | 5000ms | 7 의 기본값과 같아 동작이 바뀌지 않음 |
| `△` 생성물을 커밋할지 | 커밋함 | 마이그레이션 폴더가 같은 계약의 사본을 담아 커밋되므로, 둘이 어긋나면 변경 내용에서 보임 |
| `△` 옛 마이그레이션과 손으로 쓴 SQL | 8 계약에 `@@check` · `@@index` 로 적고 기준 마이그레이션 하나로 합침 | `db update` 가 지우지 않고 `--strict` 검사가 통과하는 방식은 이것뿐이었음 |

## 한계 — 모듈 하나만 옮겨 보았고, 통합 · e2e 전체와 컨테이너는 돌리지 않았음

이 문서의 판단은 공식 문서를 읽은 것, 저장소를 정규식으로 센 것, 그리고 8.0.1 로 한 차례 돌린 사전 시험에 기대고 있음.

- 8 로 옮겨 본 코드는 `core/terms` 하나임 — 관계 `include` · `_count` · `groupBy` · `upsert` · 커서 · `FOR UPDATE` · enum 타입 표기는 8 로 돌려 보지 않았음
- 7 과 8 을 함께 설치한 채로 통합 시험 전체 · e2e · 운영 이미지 빌드 · 시드는 돌리지 않았음
- 사전 시험의 DB 서버는 PostgreSQL 18.4 임 — CI 와 compose 가 쓰는 16 에서는 돌리지 않았음
- 성능은 재지 않았음 — 연결 풀이 둘이 되었을 때의 연결 수도 보지 않았음
- `undefined` 필터 9곳은 7 의 `strictUndefinedChecks` 와 `exactOptionalPropertyTypes` 로 컴파일해 걸린 오류 79줄을 보고 가린 것임 — `libs/pagination` 처럼 `where` 를 `any` 나 `Record` 로 넘기는 자리는 컴파일러가 보지 못함
- 바깥 사실은 논거 파일 「출처 사전」의 주소와 npm 레지스트리 조회로만 훑었음
- npm 레지스트리에서 읽은 값은 주소가 아니라 `pnpm view` 명령이 출처임
- 저장소 측정은 논거 파일 「영향 범위」 절에 적은 정규식으로 훑은 값임 — 별칭이나 동적 접근으로 부르는 질의는 잡지 못함
- 「0건」으로 적은 기능은 함께 적은 패턴으로 훑어 걸리지 않았다는 뜻임 — 다른 모양으로 쓴 것은 잡지 못함
- 파생 프로젝트의 코드 · DB · 서버는 보지 않았음
- 작업 기간은 어림하지 않았음
