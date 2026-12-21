import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NEURA AI — умный помощник',
  description: 'AI-помощник для учёбы и работы',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}