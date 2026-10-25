import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

function trainerAuthDevPlugin() {
  return {
    name: 'trainer-auth-dev-plugin',
    configureServer(server: any) {
      server.middlewares.use(async (req: any, res: any, next: any) => {
        if (req.url === '/api/auth/trainer-login') {
          let body = '';
          req.on('data', (chunk: any) => {
            body += chunk;
          });
          req.on('end', async () => {
            try {
              req.body = body ? JSON.parse(body) : {};
            } catch {
              req.body = {};
            }

            // Decorate res to match Serverless Function response interface
            res.status = function (code: number) {
              res.statusCode = code;
              return res;
            };
            res.json = function (obj: any) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(obj));
            };

            try {
              const handlerModule = await import('./api/auth/trainer-login.js');
              await handlerModule.default(req, res);
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: err.message || 'Server error' }));
            }
          });
          return;
        }
        next();
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), trainerAuthDevPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          'vendor-charts': ['recharts'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
    chunkSizeWarningLimit: 650,
  },
});
