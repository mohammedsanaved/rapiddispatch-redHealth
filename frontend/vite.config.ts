import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/bookings": "http://localhost:3001",
      "/ambulances": "http://localhost:3001",
      "/health": "http://localhost:3001",
      "/reports": "http://localhost:3001",
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    pool: 'threads',
  },
})
