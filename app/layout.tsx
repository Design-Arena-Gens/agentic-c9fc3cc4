import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Day Planner - Smart Todo Alarms',
  description: 'Pre-plan your day and get timely alarms for tasks.',
  manifest: '/manifest.json',
  themeColor: '#4f46e5',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-192.png' }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}

'use client';
import { useEffect } from 'react';

function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);
  return null;
}
