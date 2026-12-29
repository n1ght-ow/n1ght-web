import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LandmarksApp } from './LandmarksApp';
import './styles.css';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found');
}

createRoot(rootEl).render(
  <StrictMode>
    <LandmarksApp
      exitHref="../"
      exitLabel="返回主站"
      assetBaseUrl="../assets/landmarks/"
      containerClassName="relative flex h-dvh w-full overflow-hidden bg-[#0b0e14]"
    />
  </StrictMode>,
);
