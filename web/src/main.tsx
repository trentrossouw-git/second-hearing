import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { startWall } from './lib/wall';
import './index.css';

const queryClient = new QueryClient();

// The page's layout in index.css is the body's own, so the app goes straight in
// a wrapper that leaves no box of its own.
const root = document.createElement('div');
root.style.display = 'contents';
document.body.append(root);

startWall();
createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
