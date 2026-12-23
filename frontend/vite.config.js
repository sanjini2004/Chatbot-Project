import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/chat': 'http://localhost:5000',
      '/upload': 'http://localhost:5000',
      '/history': 'http://localhost:5000',
      '/status': 'http://localhost:5000',
    }
  }
})
