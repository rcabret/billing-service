import { ClickUIProvider } from '@clickhouse/click-ui';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <ClickUIProvider theme="light">
      <App />
    </ClickUIProvider>
  </StrictMode>,
);
