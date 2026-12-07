const { defineConfig } = require('vite');
const react = require('@vitejs/plugin-react');

// The preview proxy reaches the dev server under <port>-<sandbox id>.<domain>.
// Vite >= 6.1 appends __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS automatically; this
// config additionally allows the sandbox wildcard only in preview mode.
const allowedHosts = [];
if (process.env.BASE44_PREVIEW_MODE === '1' && process.env.BASE44_SANDBOX_HOST_DOMAIN) {
  allowedHosts.push(`.${process.env.BASE44_SANDBOX_HOST_DOMAIN}`);
}

module.exports = defineConfig({
  root: 'web',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: allowedHosts.length ? allowedHosts : undefined,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3001', changeOrigin: false },
    },
  },
  build: { outDir: '../dist', emptyOutDir: true },
});
