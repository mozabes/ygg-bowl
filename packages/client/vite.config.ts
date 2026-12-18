import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 8010,
  },
  // @mozabes/ygg-ui is linked from ../../../../ygg-ui, which has its own React; keep one copy.
  resolve: { dedupe: ['react', 'react-dom'] },
})
