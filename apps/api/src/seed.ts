import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { seed } from './domain.js';
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
  throw Error('Set Supabase server credentials in apps/api/.env');
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const { error } = await db
  .from('app_state')
  .upsert({ id: 1, payload: seed(), version: 0 }, { onConflict: 'id', ignoreDuplicates: true });
if (error) throw error;
console.log('Fleet initialized; existing state preserved.');
