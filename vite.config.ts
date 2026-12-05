import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

declare const process: { env: Record<string, string | undefined> };

export default defineConfig(({ mode }) => ({
  base: process.env.VERCEL ? '/' : mode === 'production' ? '/SynAck/' : '/',
  plugins: [react(), tailwindcss()],
}));
