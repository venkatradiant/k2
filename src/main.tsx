import './styles/index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { env } from '@/app/config/env';
import { App } from '@/app/App';

async function start() {
  // The mock server is only bundled into builds that use it.
  if (env.apiMode === 'mock') {
    const { startMockServer } = await import('@/mocks/browser');
    startMockServer();
  }
  const root = document.getElementById('root');
  if (!root) throw new Error('Root element #root not found');
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start();
