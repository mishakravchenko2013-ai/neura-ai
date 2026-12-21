import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase-server';
import Chat from './ui-chat';

export default async function Home() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const email = user.email || '';
  const owner = email.toLowerCase() === (process.env.OWNER_EMAIL || '').toLowerCase();

  return <Chat email={email} owner={owner} />;
}