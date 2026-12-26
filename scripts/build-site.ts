import { build } from 'vite'
import { readFile, mkdir, copyFile, cp } from 'node:fs/promises'
import { existsSync } from 'node:fs'

// Keep worker bundles out of the Node server's public asset directory.
const site = existsSync('.openai/hosting.json')
const dir = site ? 'dist' : 'output/site'
await build({ build: { outDir: dir + '/client' } })
const html = await readFile(dir + '/client/index.html', 'utf8')
await build({
  configFile: false,
  publicDir: false,
  define: { __SHELL__: JSON.stringify(html), 'process.env.NODE_ENV': '"production"' },
  ssr: { noExternal: true },
  build: {
    target: 'es2023',
    minify: true,
    ssr: 'worker/index.ts',
    outDir: dir + '/server',
    rolldownOptions: {
      external: [/^node:/, /^cloudflare:/],
      output: { entryFileNames: 'index.js', codeSplitting: false },
    },
  },
})
if (site) {
  await mkdir(dir + '/.openai', { recursive: true })
  await copyFile('.openai/hosting.json', dir + '/.openai/hosting.json')
  await cp('drizzle', dir + '/.openai/drizzle', { recursive: true })
}
