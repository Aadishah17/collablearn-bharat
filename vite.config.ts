import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { assetsInlineLimit: 0 },
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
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
