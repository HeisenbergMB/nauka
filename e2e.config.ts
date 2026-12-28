import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';

// Testy w prawdziwej przeglądarce (bez modelu AI): lokatory i asercje.
// Serwer statyczny startuje runner na wolnym porcie.
export default {
  tests: 'e2e/**/*.e2e.ts',
  targets: [
    {
      engine: web(),
      app: {
        url: 'http://127.0.0.1:0',
        command: { executable: 'python3', args: ['-m', 'http.server', '{port}', '--bind', '127.0.0.1'], log: '.e2e/logs/app.log' },
      },
    },
  ],
} satisfies E2EConfig;
