import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Calls to /api/... are forwarded to the Spring Boot backend, so no CORS setup is needed in dev.
    proxy: { '/api': 'http://localhost:8080' },
  },
})
