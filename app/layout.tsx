import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'NEURA AI — умный помощник', description: 'Твой AI-помощник для идей, учёбы и повседневных задач.' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="ru"><body>{children}</body></html>; }
