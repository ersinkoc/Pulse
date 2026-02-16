import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'plugins/index': 'src/plugins/index.ts',
    'plugins/optional/react-plugin': 'src/plugins/optional/react-plugin.ts',
    'plugins/optional/vue-plugin': 'src/plugins/optional/vue-plugin.ts',
    'plugins/optional/svelte-plugin': 'src/plugins/optional/svelte-plugin.ts',
    'plugins/optional/operators-plugin': 'src/plugins/optional/operators-plugin.ts',
  },
  format: ['cjs', 'esm'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  treeshake: true,
  minify: false,
  external: ['react', 'vue', 'svelte', 'react/jsx-runtime'],
  esbuildOptions(options) {
    options.banner = {
      js: '// @oxog/pulse - Reactive signals & streams library\n// https://pulse.oxog.dev',
    };
  },
});
