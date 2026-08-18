import { build } from 'esbuild'

await Promise.all([
  build({
    entryPoints: ['src/index.js'],
    outfile: 'lib/index.js',
    bundle: true,
    platform: 'node',
    format: 'esm',
    external: ['@deepseek-ai/*'],
  }),
  build({
    entryPoints: ['src/client-entry.js'],
    outfile: 'lib/client.js',
    bundle: true,
    platform: 'browser',
    format: 'cjs',
    external: ['react', 'react-dom'],
    banner: {
      js: 'window.__ModuleLoader__.load({ id: "dsh-conversation-split", factory: (require) => { var module = { exports: {} }; var exports = module.exports;',
    },
    footer: {
      js: 'return module.exports; } });',
    },
  }),
])
