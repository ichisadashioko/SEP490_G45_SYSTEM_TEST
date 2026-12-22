// Serves the built web client for scripts/run-fast.sh (`vite preview`). The page calls /api on its own address, which is
// passed on to the API under test, as the dev server does (code/sawp-frontend/vite.config.ts).
export default {
  preview: {
    proxy: {
      '/api': {
        target: process.env.SAWP_API ?? 'http://localhost:5299',
        changeOrigin: true,
        secure: false,
      },
    },
  },
};
