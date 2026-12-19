import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/dati/**/*.test.ts'], environment: 'node' } });
