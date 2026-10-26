import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

function trainerAuthDevPlugin() {
  return {
    name: 'trainer-auth-dev-plugin',
    configureServer(server: any) {
      server.middlewares.use(async (req: any, res: any, next: any) => {
        const urlPath = req.url ? req.url.split('?')[0].replace(/\/$/, '') : '';
        if (urlPath === '/api/auth/trainer-login') {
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
              // Load the TypeScript handler directly via Vite SSR module loader
              // Ensures real-time TypeScript execution, automatic HMR cache invalidation,
              // and eliminates stale .js vs .ts conflicts
              const handlerModule = await server.ssrLoadModule('/api/auth/trainer-login.ts');
              await handlerModule.default(req, res);
            } catch (err: any) {
              console.error('[DevServer API Handler Error]:', err);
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
export default defineConfig(({ mode }) => {
  // Load environment variables from .env, .env.local, .env.[mode], etc. into process.env
  // so server-side API handlers and Firebase Admin SDK have access to them in local dev
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }

  return {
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
  };
});

