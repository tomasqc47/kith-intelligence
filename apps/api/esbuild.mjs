// Bundles the Hono API into a single ESM file for Vercel's serverless runtime.
//
// Why: the workspace packages (@meridian/db, @meridian/reporting) expose TypeScript
// *source* as their entry points, which a plain `tsc` build leaves as bare
// `import "@meridian/db"` statements that Node cannot resolve at runtime. esbuild
// inlines those wrappers instead.
//
// Prisma is kept external so its native query engine is loaded at runtime:
//   - @prisma/client (the @meridian/db client) resolves from node_modules; Vercel's
//     file tracing bundles its engine.
//   - the @meridian/reporting client lives at packages/reporting/src/generated/client
//     (regenerated with the Linux engine during install); we externalize it and
//     copy it next to the bundle so its relative engine lookups keep working.
import * as esbuild from 'esbuild';
import { cpSync, rmSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = dirname(fileURLToPath(import.meta.url));
const dashClientSrc = resolve(root, '../../packages/reporting/src/generated/client');
const dashClientOut = resolve(root, 'dist/generated/client');

await esbuild.build({
  entryPoints: [resolve(root, 'src/index.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  outfile: resolve(root, 'dist/index.js'),
  // Keep Prisma external (native engine must load at runtime, not be bundled).
  external: ['@prisma/client', '.prisma/client', '@prisma/engines'],
  banner: {
    js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);",
  },
  logLevel: 'info',
  plugins: [
    {
      // The @meridian/reporting wrapper imports its generated client by relative
      // path. Externalize it to a stable path next to the output bundle.
      name: 'externalize-dashboard-client',
      setup(build) {
        build.onResolve({ filter: /generated[\\/]client(\/index\.js)?$/ }, () => ({
          path: './generated/client/index.js',
          external: true,
        }));
      },
    },
  ],
});

rmSync(dashClientOut, { recursive: true, force: true });
cpSync(dashClientSrc, dashClientOut, { recursive: true });

// Vercel's tracing does not include the externalized bare `@prisma/client`
// import, so ship it (with its regenerated Linux engine) into the function's
// node_modules. Resolve from packages/db, which depends on it directly.
const reqFromDb = createRequire(resolve(root, '../../packages/db/package.json'));
const prismaClientDir = dirname(reqFromDb.resolve('@prisma/client/package.json'));
cpSync(prismaClientDir, resolve(root, 'dist/node_modules/@prisma/client'), {
  recursive: true,
  dereference: true,
});
// Best-effort: ship a sibling .prisma/client too if Prisma generated one there.
for (const candidate of ['../../.prisma/client', '../.prisma/client']) {
  const dotPrisma = resolve(prismaClientDir, candidate);
  if (existsSync(dotPrisma)) {
    cpSync(dotPrisma, resolve(root, 'dist/node_modules/.prisma/client'), {
      recursive: true,
      dereference: true,
    });
    break;
  }
}
console.log('esbuild: bundled api; shipped dashboard client + @prisma/client into dist');
