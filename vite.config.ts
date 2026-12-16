import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` → แอปปกติ (PWA) ใน dist/
// `npm run build:demo-single` → ไฟล์ HTML ไฟล์เดียว (โหมดสาธิต) ใน dist-single/
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'singlefile' ? [viteSingleFile()] : [])],
  build: mode === 'singlefile' ? { outDir: 'dist-single', copyPublicDir: false } : {
          outDir: 'dist',
          rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom', 'react-router-dom'], charts: ['recharts'], supabase: ['@supabase/supabase-js'] } } },
          chunkSizeWarningLimit: 700,
        },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}));
