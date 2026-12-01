import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    // Prebundle the dashboard dependencies at startup as well as the login dependencies.
    include: ['react', 'react-dom/client', 'react/jsx-dev-runtime', 'react-router-dom', '@mui/material', 'axios', 'recharts'],
    noDiscovery: true,
  },
  server: {
    host: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT || 5173),
    strictPort: true,
  },
})
