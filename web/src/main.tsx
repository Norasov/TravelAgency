import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router/dom';
import { queryClient } from '@/api/queryClient';
import { createAppRouter } from '@/app/router';
import { usePrefs } from '@/lib/prefs';
import { initI18n } from '@/i18n';
import { UpdateBanner } from '@/components/SiteNotices';
import './index.css';
import './lake.css';
import './stitch.css';

// Смена языка перезапрашивает данные с новым Accept-Language (ТЗ 6.1).
usePrefs.subscribe((s, prev) => {
  if (s.language !== prev.language) void queryClient.invalidateQueries();
});

void initI18n().then(() => {
  // Загрузчики первого маршрута сразу обращаются к переводам выбранного языка.
  const router = createAppRouter();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <UpdateBanner />
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
});
