import {redirect} from 'next/navigation';import {supabaseServer} from '@/lib/supabase-server';import {isOwner} from '@/lib/admin';import AdminPanel from './panel';
export default async function Admin(){const s=await supabaseServer();const {data:{user}}=await s.auth.getUser();if(!user||!isOwner(user.email))redirect('/');return <AdminPanel/>;}
