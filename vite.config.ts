import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  // Served at https://aadityasigdel.github.io/MyEmu/ — must match the repo name exactly (case-sensitive),
  // or every built asset URL (JS/CSS/fonts) will 404 once deployed.
  base: '/MyEmu/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': '/src',
    },
  },
})
