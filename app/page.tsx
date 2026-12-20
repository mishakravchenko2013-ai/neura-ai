import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase-server';
import Chat from './ui-chat';
export default async function Home() { const supabase = await supabaseServer(); const {data:{user}} = await supabase.auth.getUser(); if(!user) redirect('/login'); return <Chat email={user.email ?? ''} owner={user.email?.toLowerCase() === process.env.OWNER_EMAIL?.toLowerCase()} />; }
