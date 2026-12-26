import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    assetsInlineLimit: 0,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'locales-1', test: /[/\\]locales[/\\](bn|gu|hi|kn|ml)\.ts$/ },
            { name: 'locales-2', test: /[/\\]locales[/\\](mr|or|pa|ta|te)\.ts$/ },
          ],
        },
      },
    },
  },
  server: {
    fs: {
      deny: [
        '.env',
        '.env*',
        '**/*.{crt,pem,sqlite,sqlite-*,db}',
        '**/.git/**',
        '**/server/**',
        '**/worker/**',
        '**/drizzle/**',
        '**/.openai/**',
        '**/data/**',
        '**/output/**',
      ],
    },
  },
})
