import { defineConfig } from 'tsup';

// Shared @oxog code is bundled, so the published package has no runtime
// dependencies: the JavaScript inlines @oxog/emitter (the kernel's private event
// bus), and the declarations would inline any @oxog type the API used.
const OXOG = /^@oxog\//;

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
  dts: { resolve: [OXOG] },
  // One shared copy of the reactive core across all entry points; separate
  // copies would keep independent dependency graphs and break reactivity.
  splitting: true,
  sourcemap: true,
  clean: true,
  treeshake: true,
  minify: false,
  noExternal: [OXOG],
  external: ['react', 'vue', 'svelte', 'react/jsx-runtime'],
  esbuildOptions(options) {
    options.banner = {
      js: '// @oxog/pulse - Reactive signals & streams library\n// https://pulse.oxog.dev',
    };
  },
});
