import { defineConfig } from 'vite';

export default defineConfig({
  test: { include: ['src/test/rules/**/*.spec.ts'], fileParallelism: false, testTimeout: 30000, hookTimeout: 60000 }
});
