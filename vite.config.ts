import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

function trainerAuthDevPlugin() {
  return {
    name: 'trainer-auth-dev-plugin',
    configureServer(server: any) {
      server.middlewares.use(async (req: any, res: any, next: any) => {
        const urlPath = req.url ? req.url.split('?')[0].replace(/\/$/, '') : '';

        // Route map for serverless API handlers in local development
        const apiRouteMap: Record<string, string> = {
          '/api/auth/trainer-login': '/api/auth/trainer-login.ts',
          '/api/portal/lookup': '/api/portal/lookup.ts',
          '/api/settings': '/api/settings.ts',
          '/api/expenses': '/api/expenses.ts',
          '/api/reports': '/api/reports.ts',
          '/api/staff': '/api/staff.ts',
          '/api/notifications/config': '/api/notifications/config.ts',
          '/api/notifications/process-reminders': '/api/notifications/process-reminders.ts',
          '/api/notifications/retry': '/api/notifications/retry.ts',
          '/api/notifications/send-single': '/api/notifications/send-single.ts',
        };

        const handlerPath = apiRouteMap[urlPath];

        if (handlerPath) {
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
              const handlerModule = await server.ssrLoadModule(handlerPath);
              await handlerModule.default(req, res);
            } catch (err: any) {
              console.error(`[DevServer API Handler Error for ${urlPath}]:`, err);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: err.message || 'Server error' }));
            }
          });
          return;
        }

        // If an unhandled /api/ endpoint is called, return 404 JSON instead of falling through to Vite HTML
        if (urlPath.startsWith('/api/')) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: `API route "${urlPath}" not found.` }));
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

