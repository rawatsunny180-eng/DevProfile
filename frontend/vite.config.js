import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  // Read the project's root .env ('..'), with '' meaning "all keys, not only VITE_*".
  const env = loadEnv(mode, '..', '')
  return {
    plugins: [react(), tailwindcss()],
    // Replaces this text in the frontend code with the client id at build time. The client id is public, not a secret.
    define: {
      'import.meta.env.GOOGLE_CLIENT_ID': JSON.stringify(env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || ''),
    },
    server: {
      // Calls to /api/... are forwarded to the Spring Boot backend, so no CORS setup is needed in dev.
      proxy: { '/api': 'http://localhost:8080' },
    },
  }
})
