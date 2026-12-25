/**
 * @nestjs/swagger CLI 플러그인의 정적 메타데이터(metadata.ts)를 생성한다.
 *
 * 플러그인은 원래 컴파일 타임 transformer라 nest build(webpack)에서만 적용되는데,
 * PluginMetadataGenerator가 TS Compiler API로 소스를 정적 분석해 같은 메타데이터를
 * 파일로 뽑아준다. 이 파일을 generate-openapi.ts가 loadPluginMetadata로 로드하면
 * @ApiProperty를 손으로 안 붙인 DTO도 스키마가 채워진다.
 *
 * ⚠️ ReadonlyVisitor 옵션은 nest-cli.json의 plugins[].options와 동기화 유지할 것.
 * 생성물 metadata.ts는 빌드 산출물이라 커밋하지 않는다(.gitignore).
 */
import { join } from 'path';
import { PluginMetadataGenerator } from '@nestjs/cli/lib/compiler/plugins/plugin-metadata-generator';

// 공개 경로 `/plugin` 으로 가져온다. @nestjs/swagger 11.4 부터 package.json 에 exports 맵이
// 생겨, Node 가 내부 경로 `dist/plugin` 을 막는다 (ERR_PACKAGE_PATH_NOT_EXPORTED).
//
// 타입도 같은 경로에서 풀린다 — tsconfig 의 moduleResolution 이 bundler 라 TS 가 exports 맵을
// 읽는다. (TypeScript 5 까지는 node10 방식이라 타입은 dist 에서, 값은 공개 경로에서 따로 가져왔다.)
//
// ⚠ 이 경로가 틀리면 시험도 빌드도 다 통과하는데 `pnpm openapi:types` 만 죽는다.
//   즉 CI 의 openapi 걸음(ci.yml)에서 처음 만난다.
import { ReadonlyVisitor } from '@nestjs/swagger/plugin';

const generator = new PluginMetadataGenerator();
generator.generate({
  visitors: [
    new ReadonlyVisitor({
      introspectComments: true,
      pathToSource: join(__dirname, '..', 'src'),
    }),
  ],
  outputDir: 'apps/core-backend/src',
  filename: 'metadata.ts',
  tsconfigPath: 'apps/core-backend/tsconfig.app.json',
  watch: false,
  printDiagnostics: false,
});
