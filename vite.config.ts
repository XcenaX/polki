import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Только процессор (wasm), без WebGPU: пакет меньше вдвое, а для маленькой модели разницы нет.
    // Движок ONNX (.wasm) Vite кладёт в assets/: код из сети магазин не разрешает.
    alias: { 'onnxruntime-web/webgpu': here('node_modules/onnxruntime-web/dist/ort.wasm.bundle.min.mjs') },
  },
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome120',
    modulePreload: false,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        app: here('app.html'),
        popup: here('popup.html'),
        background: here('src/background.ts'),
      },
      output: {
        // У служебного скрипта постоянное имя: на него ссылается manifest.json.
        entryFileNames: (chunk) => (chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js'),
      },
    },
  },
});
