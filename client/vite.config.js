import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dev server also acts as a proxy, so ONE https link (cloudflared tunnel) is enough for phone + PC:
//   /api, /socket.io  -> Node backend (port 5000)
//   /ml/...           -> Python ML service (port 8000)
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': 'http://localhost:5000',
      '/socket.io': { target: 'http://localhost:5000', ws: true },
      '/ml': { target: 'http://localhost:8000', rewrite: (p) => p.replace(/^\/ml/, '') }
    }
  }
});
