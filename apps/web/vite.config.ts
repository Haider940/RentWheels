import { defineConfig } from 'vite';
const proxy = { '/api': process.env.VITE_API_TARGET || 'http://127.0.0.1:3001' };
export default defineConfig(({ mode }) => ({
  envPrefix: mode === 'showcase' ? 'SHOWCASE_PUBLIC_' : 'VITE_',
  define: { PUBLIC_SIMULATION: JSON.stringify(mode === 'showcase') },
  // Keep both servers local even if a previous dev command passed --host.
  plugins: [
    {
      name: 'private-preview',
      config: () => ({
        server: { host: '127.0.0.1', proxy },
        preview: { host: '127.0.0.1', proxy },
      }),
    },
  ],
}));
