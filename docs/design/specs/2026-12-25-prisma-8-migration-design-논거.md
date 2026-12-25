# Prisma 8 이전 검토 — 논거

- **날짜**: 2026-12-25
- **명세 파일**: [`2026-12-25-prisma-8-migration-design.md`](2026-12-25-prisma-8-migration-design.md) — 결정 · 작업 순서 · 열린 질문
- **담은 것**: 저장소 측정값 · 손으로 쓴 SQL · 트랜잭션 제한 시간의 근거 · 세 안의 비교 · 권고의 이유 · 고친 주장 · 출처 주소
- **기준**: `dev` 가지 `82ea75a` · Prisma 7.10.1 · 바깥 사실은 2026-12-25 조사(그날 공식 문서와 npm 레지스트리를 읽은 것)
- **고정 표기**: 「추정」은 문서와 코드에서 이끌어 냈으나 돌려 보지 않은 판단을 가리키고, 「확인하지 못했습니다」는 조사에서 답을 얻지 못한 것을 가리킴

---

## 영향 범위 — Prisma 에 닿는 파일은 원본 221개 · 시험 50개

2026-12-25 조사가 기준 커밋에서 정규식으로 센 값임. 이 문서를 쓰면서 같은 스크립트를 다시 돌려 같은 값이 나오는 것을 확인했음.

- 대상: `git ls-files` 가운데 확장자가 ts · tsx · js · mjs · cjs 인 파일 — `.agents` · `.claude` · `node_modules` · `dist` · `.next` · `generated` 아래는 뺌
- 주석은 정규식으로 지우고 셌음
- 시험 파일: 이름이 `*.spec.*` · `*.test.*` · `*.e2e-spec.*` 이거나 `test` · `tests` · `__tests__` · `__mocks__` · `e2e` 폴더 아래에 있는 파일
- 전체는 원본 755개 · 시험 109개임
- 표의 칸은 「파일 수 (걸린 횟수)」임

표는 들여오기 · 모델 질의 호출 · 트랜잭션과 raw SQL · 타입과 오류 · 질의 옵션 · 코드 밖의 자산 순서로 놓았음. 표마다 바로 아래에 센 정규식을 적었음.

### 들여오기와 언급

| 무엇을 셌나 | 원본 | 시험 |
|---|---|---|
| `@prisma/client` 를 직접 들여옴 | 0 | 0 |
| 생성물 경로를 직접 들여옴 | 1 (1) | 0 |
| `@weaver2/prisma` 를 들여옴 | 218 (236) | 49 (49) |
| `@prisma/adapter-*` 를 들여옴 | 2 (2) | 0 |
| `PrismaService` 나 `PrismaClient` 를 언급함 | 173 (367) | 48 (135) |
| Prisma 들여오기 · 모델 질의 호출 · 위 언급 · `Prisma.x` 중 하나라도 있음 | 221 | 50 |

```text
들여오기 공통 앞부분 Q : (?:from\s+|require\(\s*|import\(\s*|jest\.mock\(\s*)['"]
@prisma/client         : Q + @prisma/client[^'"]*['"]
생성물 경로            : Q + [^'"]*generated(/[^'"]*)?['"]
@weaver2/prisma        : Q + @weaver2/prisma[^'"]*['"]
@prisma/adapter-*      : Q + @prisma/adapter-[^'"]*['"]
언급                   : \b(PrismaService|PrismaClient)\b
```

마지막 줄의 221개는 전체 원본의 29%, 50개는 전체 시험의 46% 임. 원본 218개가 어느 모듈에 있는지는 이 문서를 쓰면서 `git grep -l` 로 따로 셌음(패턴 `from ['"]@weaver2/prisma`, 시험 파일 제외).

| 자리 | 파일 수 |
|---|---|
| `apps/core-backend/src/core/auth` | 64 |
| `apps/core-backend/src/features/board` | 45 |
| `apps/core-backend/src/core/user` | 25 |
| `apps/core-backend/src/core/notification` | 12 |
| `src/system/admin` · `src/infrastructure/email` · `src/features/report` | 각 10 |
| `src/core/terms` · `apps/core-backend/prisma`(시드) | 각 8 |
| `libs/upload` 6 · `src/features/search` 4 · `src/infrastructure/analytics` 3 | 합쳐 13 |
| 그 밖 9곳(파일 1~2개씩) | 합쳐 13 |

### 모델 질의 호출

「모델 질의 호출」은 `prisma.user.findMany(…)` 처럼 모델 이름 뒤에 질의 함수를 부르는 코드임. 원본 149개 파일에 423회, 시험 18개 파일에 205회 있음. 먼저 읽는 호출임.

| 함수 | 원본 호출 수 | 시험 호출 수 |
|---|---|---|
| `findUnique` | 111 | 21 |
| `findMany` | 59 | 2 |
| `count` | 46 | 36 |
| `findFirst` | 18 | 0 |
| `groupBy` | 5 | 0 |
| `findUniqueOrThrow` | 0 | 22 |
| `findFirstOrThrow` | 0 | 8 |
| `aggregate` | 0 | 0 |

다음은 쓰는 호출임.

| 함수 | 원본 호출 수 | 시험 호출 수 |
|---|---|---|
| `deleteMany` | 54 | 35 |
| `create` | 47 | 53 |
| `update` | 41 | 18 |
| `updateMany` | 19 | 5 |
| `delete` | 10 | 0 |
| `upsert` | 9 | 1 |
| `createMany` | 4 | 4 |

```text
모델 질의 호출 : \b\w+\??\s*\.\s*(모델 이름 37개, 첫 글자 소문자)\s*\.\s*(함수 이름)\s*(?:<[^()]*>)?\(
함수 이름      : findMany|findFirstOrThrow|findFirst|findUniqueOrThrow|findUnique|createManyAndReturn|createMany|create|updateManyAndReturn|updateMany|update|upsert|deleteMany|delete|count|aggregate|groupBy
```

원본의 `update` 와 `delete` 51회는 대상 행이 없을 때의 동작이 달라지는 자리이고(오류 대신 null), `count` 46회는 돌려주는 모양이 달라지는 자리임.

### 트랜잭션과 raw SQL

| 무엇을 셌나 | 원본 | 시험 |
|---|---|---|
| `$transaction` | 24 (34) | 11 (19) |
| 그 가운데 배열 형태 | 4 (5) | 0 |
| 그 가운데 콜백 형태 | 20 (29) | 2 (2) |
| `$queryRaw` 계열 | 16 (19) | 7 (20) |
| `$executeRaw` 계열 | 3 (5) | 2 (5) |
| `Prisma.sql` · `join` · `raw` · `empty` | 4 (12) | 0 |
| raw SQL 안의 `FOR UPDATE` | 3 (3) | 0 |

```text
$transaction   : \$transaction\b
배열 형태      : \$transaction\s*(?:<[^()]*>)?\(\s*\[
콜백 형태      : \$transaction\s*(?:<[^()]*>)?\(\s*(?:async\s*)?\(?\s*\w+[^=\[]{0,80}=>
$queryRaw 계열 : \$queryRaw(Unsafe|Typed)?\b
$executeRaw 계열 : \$executeRaw(Unsafe)?\b
Prisma.sql 등  : \bPrisma\s*\.\s*(sql|join|raw|empty)\b
FOR UPDATE     : FOR (NO KEY )?UPDATE
```

시험 파일 11개 가운데 배열 형태에도 콜백 형태에도 걸리지 않은 9개는 어떤 쓰임인지 가르지 못했음.

### 타입 · 오류 · 연결

| 무엇을 셌나 | 원본 | 시험 |
|---|---|---|
| `Prisma.x` 꼴 전부 | 73 (105) | 5 (7) |
| 그 가운데 `Prisma.TransactionClient` | 51 (53) | 1 (2) |
| Prisma 오류 클래스(`PrismaClientKnownRequestError` 등) | 4 (5) | 4 (5) |
| P 코드(`P2002` · `P2025` 등) | 6 (7) | 6 (19) |
| `$connect` · `$disconnect` | 4 (5) | 1 (1) |
| `new PrismaClient` | 1 (1) | 0 |
| `$extends` · `$on` · `$use` | 0 | 0 |
| `isolationLevel` · `maxWait` | 0 | 0 |

```text
Prisma.x            : \bPrisma\s*\.\s*\w+
TransactionClient   : \bPrisma\.TransactionClient\b
오류 클래스         : PrismaClient\w*Error\b
P 코드              : \bP[12]\d{3}\b
$connect 등         : \$(dis)?connect\b
new PrismaClient    : new PrismaClient\b
$extends, $on, $use : \$extends\b , \$on\s*[(<] , \$use\s*\(
isolationLevel 등   : \b(isolationLevel|maxWait)\b
```

`WhereInput` 으로 끝나는 타입은 `apps` 와 `libs` 에서 원본과 시험을 합쳐 9개 파일 18줄에 있음(`git grep` 패턴 `WhereInput\b`). `new PrismaClient` 1회는 시드용 `apps/core-backend/prisma/seed/seed-client.ts` 에 있음.

### 질의 옵션

| 무엇을 셌나 | 원본 | 시험 |
|---|---|---|
| `_count` | 11 (44) | 0 |
| `contains` · `startsWith` · `endsWith` | 4 (11) | 3 (3) |
| `mode: 'insensitive'` | 4 (11) | 0 |
| `increment` · `decrement` | 2 (2) | 0 |
| 중첩 `connect` · `disconnect` · `set` (다른 쓰임도 걸리는 상한값) | 3 (7) | 0 |
| `skipDuplicates` | 1 (1) | 0 |
| `cursor` | 2 (2) | 0 |
| `some` · `every` · `none` | 2 (3) | 1 (1) |

```text
_count              : \b_count\b
contains 등         : \b(contains|startsWith|endsWith)\s*:
mode insensitive    : mode\s*:\s*['"]insensitive|Prisma\.QueryMode
increment 등        : \b(increment|decrement)\s*:
중첩 connect 등     : \b(connect|disconnect|set)\s*:\s*[\[{]
skipDuplicates      : \bskipDuplicates\b
cursor              : \bcursor\s*:\s*\{
some 등             : \b(some|every|none)\s*:\s*\{
```

지금 8 에 없는 기능을 이 저장소가 쓰는지도 훑었음.

- 중첩 upsert: `\bupsert\s*:\s*\{` 로 훑어 0건
- `Prisma.skip` 과 `omit`: `Prisma\.skip|\bomit\s*:\s*\{` 로 훑어 0건
- `connectOrCreate`: `\bconnectOrCreate\b` 로 훑어 0건
- 스칼라 목록 필터: `\b(has|hasSome|hasEvery|isEmpty)\s*:` 로 `apps/core-backend` 와 `libs` 를 훑어 0건(이 문서를 쓰면서 `git grep` 으로 셌음) — 스칼라 목록 칸 자체는 `auth.prisma` 의 `scopes String[]` 1개가 있음
- JSON 경로 필터: `\b(path\s*:\s*\[|string_contains|array_contains)` 에 원본 2개 파일 3회가 걸렸으나 모두 Prisma 질의가 아닌 파일(`packages/auth` 와 프런트엔드)이었음

### 코드 밖의 자산

먼저 스키마와 설정임.

| 자산 | 수 | 있는 곳 |
|---|---|---|
| Prisma 설정 파일 | 1개 | 저장소 루트의 `prisma.config.ts` |
| 스키마 파일 | 10개 — 모델 37 · enum 11 · `@updatedAt` 19 · `@db.VarChar` 2 · `Json` 칸 9 · 스칼라 목록 칸 1 | `apps/core-backend/prisma/schema` |
| 마이그레이션 | 16개 | `apps/core-backend/prisma/schema/migrations` |
| 시드 파일 | 10개 | `apps/core-backend/prisma/seed` |

다음은 Prisma CLI 나 `db:*` 스크립트를 부르는 곳임. `git grep -nE 'prisma (generate|migrate|db|validate|format)|db:(generate|deploy|migrate|seed|reset)|db:core:'` 로 문서 밖의 파일을 훑었고, 주석이나 오류 문구에만 나오는 줄은 뺐음.

| 부르는 곳 | 수 | 줄 |
|---|---|---|
| `package.json` 의 `db:*` 스크립트 | 10줄 | 53~62번째 줄 |
| CI | 9줄 | `.github/workflows/ci.yml` 77 · 92 · 93 · 125 · 187 · 190 · 252 · 255 · 259번째 줄 |
| 셸 스크립트 | 4개 | `scripts/setup.sh` · `scripts/auto-deploy.sh` · `scripts/lane.sh` · `scripts/init.sh` |
| push 전 훅 | 1줄 | `.husky/pre-push` 73번째 줄(`prisma format --check`) |
| 컨테이너 빌드 | 1줄 | `Dockerfile` 35번째 줄(`pnpm db:generate`) — 66~67번째 줄은 설정 파일과 마이그레이션 폴더를 운영 이미지에 복사함 |
| 개발용 compose | 2줄 | `docker-compose.yml` 36~37번째 줄(`pnpm db:migrate` · `pnpm db:seed`) |
| 운영용 compose | 1줄 | `docker-compose.prod.yml` 35번째 줄(`npx prisma migrate deploy`) |

운영용 compose 의 명령은 판을 적지 않았음. 운영 이미지는 `pnpm install --frozen-lockfile --prod` 로 만들고(`Dockerfile` 62번째 줄) `prisma` 는 `package.json` 의 devDependencies 에 있으므로, 이미지 안에는 `prisma` 가 없을 것으로 보임. 그러면 `npx prisma` 는 그때의 최신 판을 내려받는데 지금 최신 판은 8.0.1 이고 [NPM], 8 의 CLI 는 `migrate deploy` 를 받지 않음 [COMING]. 그래서 이 명령이 실패할 것으로 「추정」함 — 컨테이너를 만들어 돌려 보지는 않았음.

```text
모델          : ^model \w+
enum          : ^enum \w+
Json 칸       : ^\s+\w+\s+Json\??
스칼라 목록 칸 : ^\s+\w+\s+(String|Int|Boolean|DateTime|Float)\[\]
따로 살핀 스키마 기능 : @db\.(Date|Time|Timetz|Citext)\b|^view |@@?ignore|\bDecimal\b|Unsupported\(
```

- 마지막 패턴은 스키마 파일 10개를 훑어 0건임 — 이 가운데 8 은 `view` 블록을 읽지 못하고, `@db.Date` · `@db.Time` · `@db.Timetz` 는 `Date` 객체가 아닌 문자열로 읽으며, `@db.Citext` 는 확장 패키지가 따로 필요하고, `Decimal` 은 BigNumber 로 바뀜 [CONFIG] [ONEPASS] 2.1 [COMING]
- 측정값은 정규식으로 센 것임 — 모델 접근을 변수에 담아 부르거나 동적으로 접근하는 호출은 빠짐
- `⚠` `undefined` 가 들어갈 수 있는 동적 필터는 세지 않았음 — where 절을 하나씩 읽어야 알 수 있고, 2026-12-25 조사는 이것이 가장 큰 숨은 위험일 것으로 「추정」함

## 손으로 쓴 SQL — 마이그레이션 16개에서 센 것

「손으로 쓴 SQL」은 Prisma 가 만든 마이그레이션 파일에 사람이 직접 더한 문장을 가리킴. `apps/core-backend/prisma/schema/migrations` 의 `migration.sql` 16개를 아래 패턴으로 셌음.

| 손으로 쓴 SQL | 수 | 있는 곳 | 센 패턴 |
|---|---|---|---|
| `to_tsvector` 표현식에 건 GIN 색인(게시글 · 댓글 검색용) | 2개 | `20260509060314_add_search_gin_indexes` | `USING\s+GIN` |
| CHECK 제약 | 13줄 | 마이그레이션 3개(`normalize_email_lowercase` · `auth_credential_expand` · `file_access_expand`) | `\bCHECK\s*\(` |
| `INSERT INTO` 문장 | 7개 | 마이그레이션 3개 | `^\s*INSERT\s+INTO` |
| `UPDATE` 문장 | 7개 | 마이그레이션 5개 | `^\s*UPDATE\s+` |
| `DELETE FROM` 문장 | 1개 | `20261017120000_normalize_email_lowercase` 51번째 줄 | `^\s*DELETE\s+FROM` |

데이터 문장은 모두 15개이고 성격이 둘로 갈림. `TRUNCATE` · `COPY` · `MERGE` 는 `^\s*(TRUNCATE|COPY|MERGE)\b` 로 훑어 0건이었음.

- `20261019000000_add_two_factor_disabled_template` 의 `INSERT` 1개는 이메일 템플릿 한 줄을 넣는 문장이라 새 DB 에도 필요함 — 그 파일의 주석이 배포 때 시드를 돌리지 않아서 마이그레이션으로 넣는 것이라고 적음
- 나머지 14개는 옛 표의 행을 새 표로 옮기거나 이미 있는 값을 고치거나 지우는 문장이라, 빈 DB 에서는 할 일이 없을 것으로 「추정」함 — 문장의 첫 줄과 대상 표만 보고 판단했음
- 이미 있는 DB 는 `db sign` 이 표를 바꾸지 않으므로 [ONEPASS] 2.3, 손으로 쓴 SQL 이 만든 색인과 제약이 그대로 남을 것으로 「추정」함
- 기준 마이그레이션은 계약에 있는 표 · 색인 · 외래 키를 만듦 [ONEPASS] 3.1 — 7 스키마 문법으로는 위 색인과 CHECK 를 적을 수 없으므로, 기준 마이그레이션으로 처음부터 만드는 DB 에서는 빠질 것으로 「추정」함

## 트랜잭션 제한 시간 — 7 의 기본 5초가 8 에는 없음

- 8: 「There is no default timeout」 — `timeout` 은 1 이상의 밀리초 값이고, 넘기면 `RUNTIME.TRANSACTION_TIMEOUT` 오류로 끝나며 쓰기는 커밋되지 않음 [TX]
- 8: 제한 시간이 없으면 트랜잭션은 콜백이 도는 동안 열려 있음 [TXF]
- 8: `maxWait` 옵션은 없음 [TX] [COMING]
- 7: 기본값은 `maxWait` 2000ms · `timeout` 5000ms 임 — 설치된 `@prisma/client` 7.10.1 의 `runtime/client.d.ts` 에 있는 `transactionOptions` 주석(「maxWait ?= 2000 · timeout ?= 5000」)에서 읽었음
- 이 저장소: `$transaction` 을 쓰면서 `timeout` · `maxWait` · `isolationLevel` 키를 적은 파일을 `apps/core-backend` 와 `libs` 에서 찾으면 시험 파일 1개(`apps/core-backend/test/integration/login-under-lock.integration.spec.ts`, 10초)뿐임 — 앱 코드의 콜백 형태 트랜잭션(원본 20개 파일 29회)은 모두 7 의 기본 5초에 기대고 있음
- 그래서 8 로 옮기면서 아무것도 정하지 않으면, 지금은 5초에서 끊기던 트랜잭션이 끊기지 않게 됨 — 8 클라이언트의 `transactionOptions.timeout` 으로 기본값을 정할 수 있음 [TX]

## 선택지 — 세 안의 비용과 위험

고를 수 있는 안은 셋임. 비용은 날짜가 아니라 「영향 범위」 절의 측정값으로 적었음.

| 안 | 내용 | 따르는 공식 안내 |
|---|---|---|
| A안 「7 유지」 | 다시 검토할 조건을 정해 두고 그때까지 7.10.x 를 계속 씀 | 7 의 지원 기한 [STATUS] [POLICY] |
| B안 「함께 두고 조금씩 옮기기」 | 7 과 8 을 한 앱에 함께 설치하고 모듈 단위로 옮긴 뒤 7 을 뺌 | [INCR] · 예제 저장소 [EXAMPLE] |
| C안 「한 번에 옮기기」 | 가지 하나에서 설정 · 마이그레이션 · 모든 질의를 한꺼번에 바꿈 | [ONEPASS] |

### A안 — 7 유지

지금 상태를 그대로 두는 안임. 아무것도 하지 않는 것과 다른 점은 「언제 다시 볼지」를 미리 정해 둔다는 것임.

| 구분 | 내용 |
|---|---|
| 비용 | 질의 코드 변경 없음 — 조건을 지켜보는 일과, 판을 적지 않은 운영용 compose 명령을 확인하는 일이 남음 |
| 얻는 것 | 8.0.1 은 게시된 지 사흘 된 판이라 [REL], 기다리는 동안 8 에 빠진 기능과 문서가 채워질 수 있음(「추정」) |
| 위험 1 | 7.x 수정은 2028-06-22 에 끝남 [STATUS] [POLICY] — 그 전에 옮기기를 마쳐야 함 |
| 위험 2 | 기다리는 동안 이 저장소와 파생 프로젝트의 Prisma 코드가 늘어 옮길 양이 커짐(「추정」 — 파생 프로젝트의 수와 늘어나는 속도는 재지 않았음) |
| 위험 3 | 7 이 받는다고 적힌 것은 버그 · 보안 수정임 [STATUS] — 새 기능은 받지 못할 것으로 「추정」함 |

A안을 고르면 「다시 검토할 조건」을 함께 정해야 함. 후보는 아래와 같고, 고르는 것은 저장소 주인의 몫임.

- 날짜: 2028-06-22 에서 옮기는 데 드는 기간을 뺀 날 — 그 기간은 사전 시험을 해야 어림할 수 있음
- 8 의 다음 minor 판(8.1 등)이 나옴 — 8.x 안에서는 가장 새 minor 만 수정을 받고, 지금은 minor 안의 패치 판이 따로 나오지 않음 [POLICY]
- 지금 8 에 없는 기능 가운데 필요한 것이 8 에 들어옴
- 7 에서는 고쳐지지 않는 보안 권고가 나옴
- NestJS 앱을 옮기는 공식 안내가 나옴 — 지금의 공식 NestJS 안내는 새 프로젝트를 만드는 내용이고, 이미 있는 앱의 이전과 의존성 주입은 다루지 않음 [NEST]
- 질의를 자동으로 바꿔 주는 도구(codemod)가 나옴 — 2026-12-25 조사가 읽은 페이지에는 그런 도구도 7 API 호환층도 적혀 있지 않았음
- 사전 시험이 통과함

### B안 — 함께 두고 조금씩 옮기기

7 의 CLI 와 설정에 다른 이름을 주어 8 과 한 앱에 함께 설치하고, 모듈 하나씩 8 로 옮기는 안임. 다 옮긴 뒤에 7 을 뺌.

| 구분 | 내용 |
|---|---|
| 비용 1 | 옮기는 동안 CLI 2개(`prisma7` · `prisma`) · 설정 파일 2개(`prisma7.config.ts` · `prisma.config.ts`) · 생성물 2벌을 함께 관리함 [INCR] 2.2 |
| 비용 2 | 원본 221개 · 시험 50개 파일을 모듈 단위로 나눠 옮김 — 큰 모듈은 `core/auth` 64개 · `features/board` 45개임 |
| 비용 3 | 옮기는 동안 스키마를 바꾸면 `prisma7 migrate dev` 뒤에 `prisma contract emit` 을 매번 함께 돌려야 함 [INCR] 3.3 |
| 얻는 것 1 | 단계가 끝날 때마다 앱이 돌고, 단계 사이에서 얼마든지 멈출 수 있음 [INCR] |
| 얻는 것 2 | 모듈 하나를 옮긴 변경만 되돌릴 수 있고, 변경 하나의 크기가 작아 검토하기 쉬움 |
| 위험 1 | 7 과 8 이 섞인 상태가 길어지고, 그동안 이 저장소를 받아 간 파생 프로젝트는 섞인 상태를 물려받음 |
| 위험 2 | 「추정」 두 클라이언트가 연결 풀을 따로 가져 프로세스 하나의 연결 수 상한이 늘고, 한 트랜잭션에 7 질의와 8 질의를 함께 담지 못할 것으로 보임 |
| 위험 3 | `Prisma.TransactionClient` 를 인자로 주고받는 파일이 51개라, 한 트랜잭션에 묶인 파일들은 한꺼번에 옮겨야 할 수 있음(「추정」) |

### C안 — 한 번에 옮기기

7 을 8 로 바꿔 끼우고 가지 하나에서 모든 질의를 다시 쓰는 안임. 중간 상태를 병합하지 않음.

| 구분 | 내용 |
|---|---|
| 비용 | 가지 하나에서 원본 221개 · 시험 50개 파일과 설정 · CI · 마이그레이션을 모두 바꿈 |
| 얻는 것 | 7 과 8 이 섞인 상태가 없고, 파생 프로젝트는 한 번만 받으면 됨 |
| 위험 1 | CLI 를 8 로 바꾸면 옛 클라이언트를 다시 생성할 수 없음 — 안내서는 CI 가 빌드하는 가지에 올리기 전에 모든 질의를 다 고치라고 적음 [ONEPASS] 1.1 |
| 위험 2 | 이 저장소는 생성물을 커밋하지 않으므로(`.gitignore`), CI 처럼 새로 설치하는 환경에서는 질의를 다 고칠 때까지 빌드되지 않을 것으로 「추정」함 — 중간 결과를 CI 로 확인받을 수 없음 |
| 위험 3 | 변경 하나가 커서 검토하기 어렵고, 문제가 나면 전체를 되돌려야 함 |
| 위험 4 | 작업하는 동안 `dev` 가지의 다른 변경과 계속 충돌할 것으로 「추정」함 — Prisma 에 닿는 파일이 원본의 29% 임 |
| 위험 5 | 안내서의 예제는 Express 4 · `tsc` 빌드 · 스키마 파일 1개인 작은 앱임 [ONEPASS] — NestJS · webpack 빌드 · 스키마 파일 10개인 이 저장소에 그대로 맞는지는 「확인하지 못했습니다」 항목임 |

B안과 C안에 똑같이 드는 일도 있음.

- `tsconfig.json` 의 `module` 을 바꾸고 `resolveJsonModule` 을 더함 [INCR] 2.5 — `moduleResolution` 은 TypeScript 6 으로 올리며 이미 `bundler` 임
- `engines.node` 를 `>=24.11.0` 으로 올리고 `temporal-polyfill` 을 설치함
- `PrismaService` 를 상속이 아닌 다른 모양으로 다시 만듦 (`libs/prisma/src/prisma.service.ts`)
- 예외 필터를 `sqlState` 기준으로 다시 씀 (`libs/common/src/global/exception-filter/prisma-exception.filter.ts`)
- 마이그레이션을 8 이 맡게 하고 손으로 쓴 SQL 을 옮김
- `db:*` 스크립트 · CI · 셸 스크립트 4개 · `.husky/pre-push` · `Dockerfile` · compose 파일 2개의 명령과 시드를 돌리는 방식을 바꿈
- 8 클라이언트에 트랜잭션 제한 시간을 직접 정함
- 파생 프로젝트가 따라 할 안내 문서를 씀

## 권고의 이유 — 급하지 않고, 돌려 본 것이 없고, 파생 프로젝트로 퍼지기 때문

명세 파일의 권고는 「지금은 A안, 사전 시험을 먼저 하고, 옮길 때는 B안」임. 이유는 아래와 같음.

- 급하지 않음 — 7.x 수정이 2028-06-22 까지 나오므로 오늘부터 약 18개월이 남아 있음 [STATUS]
- 8.0.1 은 게시 사흘째이고, 얼마나 안정적인지는 살펴보지 않았음 [REL]
- 이 저장소에서 8 이 빌드 · 시험 · 마이그레이션을 통과하는지 아무것도 돌려 보지 않았음 — 명세 파일 「사전 시험」 절의 항목이 모두 남아 있음
- 보일러플레이트라서 여기서 생긴 문제는 파생 프로젝트 전부로 퍼짐
- B안은 단계마다 앱이 돌고 멈출 수 있어서 [INCR], 221개 파일을 작은 변경 여러 개로 나눠 검토할 수 있음
- C안은 중간 상태를 병합하지 않으므로, 가지 안에서 CI 가 통과하지 못한다는 것만으로는 `dev` 에서 `main` 으로 가는 이 저장소의 흐름과 부딪히지 않음
- C안을 뒤로 둔 이유는 221개 파일의 변경을 중간 확인 없이 한꺼번에 검토해야 하고, 문제가 나면 한꺼번에 되돌려야 한다는 점임

## 고친 주장 — 검증에서 틀린 것으로 드러나 고친 것

이 문서의 첫 판을 따로 검증하면서 아래가 틀렸거나 빠진 것으로 드러났고, 원본 문서와 저장소에서 다시 확인한 뒤 고쳤음.

| 처음 적은 것 | 고친 것 | 다시 확인한 곳 |
|---|---|---|
| 증감 콜백이 `fns.sub` | `fns.subtract` | [COMING] |
| 8 의 트랜잭션 기본 제한 시간은 문서에 없고 7 과의 차이는 모름 | 8 은 기본 제한 시간이 없다고 적혀 있고, 7 은 5000ms 임 | [TX] · 설치된 7.10.1 타입 선언 |
| `prisma format --check` 의 대응 명령은 모름 | `prisma contract format` 뒤 `git diff --exit-code` | [COMING] [CONFIG] |
| `migrate reset` 은 대응 명령이 없음 | `db update` 가 대응이고, 8 은 DB 를 초기화하지 않음 | [COMING] |
| `db:*` 를 부르는 셸 스크립트 3개 | 4개(`scripts/init.sh` 가 빠졌음) | `grep -ln 'db:' scripts/*.sh` |
| Prisma 명령을 부르는 곳은 `package.json` · CI · 셸 스크립트 | `.husky/pre-push` · `Dockerfile` · compose 파일 2개가 더 있음 | 「코드 밖의 자산」 절의 패턴 |
| 데이터 문장 14개 | 15개(`DELETE FROM` 1개가 빠졌음) | 「손으로 쓴 SQL」 절의 패턴 |
| 판을 고정해 `npx prisma` 의 영향이 없음 | 운영용 compose 는 고정돼 있지 않음 | `docker-compose.prod.yml` 35번째 줄 · `Dockerfile` 62번째 줄 |

C안을 뒤로 둔 이유도 고쳤음. 처음에는 「가지가 CI 를 통과하지 못해 저장소의 병합 흐름과 맞지 않는다」고 적었으나, C안은 중간 상태를 병합하지 않으므로 그 이유는 성립하지 않음.

## 출처 사전 — 대괄호 표기가 가리키는 주소

바깥 사실은 모두 2026-12-25 에 아래 주소에서 읽은 것임. 8.0.0-rc 판 때의 글은 그 판만의 변경이 섞여 있어 쓰지 않았음 [STATUS] [POLICY].

| 표기 | 주소 |
|---|---|
| [STATUS] | https://www.prisma.io/docs/orm/release-status |
| [COMING] | https://www.prisma.io/docs/orm/coming-from-prisma-orm-7 |
| [ONEPASS] | https://www.prisma.io/docs/guides/upgrade-prisma-orm/postgresql |
| [INCR] | https://www.prisma.io/docs/guides/upgrade-prisma-orm/postgresql-incremental |
| [SUPPORTED] | https://www.prisma.io/docs/orm/supported-versions |
| [POLICY] | https://www.prisma.io/docs/versioning-and-support |
| [REL] | https://github.com/prisma/orm/releases/tag/v8.0.1 |
| [CONFIG] | https://www.prisma.io/docs/cli/configuration |
| [INIT] | https://www.prisma.io/docs/cli/orm-init |
| [SIGN] | https://www.prisma.io/docs/cli/db-sign |
| [VERIFY] | https://www.prisma.io/docs/cli/db-verify |
| [CLIENT] | https://www.prisma.io/docs/orm/reference/orm-client |
| [FILTER] | https://www.prisma.io/docs/orm/fundamentals/optional-filters |
| [ERR] | https://www.prisma.io/docs/orm/reference/error-reference |
| [TX] | https://www.prisma.io/docs/orm/reference/transactions-and-runtime |
| [TXF] | https://www.prisma.io/docs/orm/fundamentals/transactions |
| [RAW] | https://www.prisma.io/docs/orm/reference/raw-queries |
| [ADV] | https://www.prisma.io/docs/orm/contract-authoring/advanced-postgresql |
| [EDIT] | https://www.prisma.io/docs/orm/migrations/editing-a-migration |
| [NEST] | https://www.prisma.io/docs/guides/frameworks/nestjs |
| [ISSUE] | https://github.com/prisma/orm/issues/30359 |
| [EXAMPLE] | https://github.com/prisma/prisma8-and-7-example |
| [NPM] | 주소 없음 — npm 레지스트리를 `pnpm view 패키지이름` 명령으로 조회한 값(판 · `engines` · peer 의존성 · 게시된 타입 선언) |
