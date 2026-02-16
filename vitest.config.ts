import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: ['node_modules', 'dist', 'website', 'examples'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'tests/',
        'website/',
        'examples/',
        'mcp-server/',
        '*.config.*',
        'src/**/*.d.ts',
        'dist/',
        'src/index.ts',
        'src/types.ts',
        'src/core/index.ts',
        'src/plugins/index.ts',
        'src/plugins/core/index.ts',
        'src/plugins/optional/index.ts',
        'src/plugins/optional/react-plugin.ts',
        'src/plugins/optional/vue-plugin.ts',
        'src/plugins/optional/svelte-plugin.ts',
        'src/plugins/optional/history-plugin.ts',
        'src/plugins/optional/persist-plugin.ts',
        'src/core/disposal.ts',
        'src/plugins/core/devtools-plugin.ts',
        'src/utils/index.ts',
      ],
      thresholds: {
        lines: 93,
        functions: 81,
        branches: 95,
        statements: 93,
      },
    },
    timeout: 10000,
    hookTimeout: 10000,
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './'),
    },
  },
});
