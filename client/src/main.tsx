import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import 'katex/dist/katex.min.css';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            borderRadius: '12px',
            border: '1px solid #E2E8F0',
            color: '#0F172A',
            fontFamily: 'Be Vietnam Pro, sans-serif',
          },
        }}
      />
    </BrowserRouter>
  </StrictMode>
);
