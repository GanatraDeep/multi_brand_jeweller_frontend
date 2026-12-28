import { ApprovalPendingError } from '@jeweller/api';
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { Toaster, toast } from 'sonner';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
  // A change held by an approval rule is not a failure: say where it went, everywhere.
  mutationCache: new MutationCache({
    onError: (error) => {
      if (error instanceof ApprovalPendingError) {
        toast.info('Sent to the owner for approval', { description: error.request.summary });
        void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      }
    },
  }),
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
        <Toaster position="top-right" richColors closeButton toastOptions={{ className: 'font-sans' }} />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
