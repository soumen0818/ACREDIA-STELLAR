import { configDefaults, defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
    resolve: {
        tsconfigPaths: true,
        alias: {
            // Next resolves this marker to its empty server entry during builds.
            'server-only': fileURLToPath(new URL('./node_modules/next/dist/compiled/server-only/empty.js', import.meta.url)),
        },
    },
    test: {
        environment: 'node',
        include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
        // Real-database tests; they run via `npm run test:rls` (vitest.rls.config.mts).
        exclude: [...configDefaults.exclude, 'tests/rls/**'],
        globals: true,
        coverage: {
            reporter: ['text', 'json-summary', 'lcov'],
            reportOnFailure: true,
            thresholds: {
                lines: 55,
                functions: 55,
                branches: 55,
                statements: 55,
            },
        },
    },
});
