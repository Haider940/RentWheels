import { createClient } from '@supabase/supabase-js';
// Supabase's publishable browser identifier. Access is controlled by the signed-in user's RLS policies.
export const customerAuth = createClient(
  'https://axxgqmdpkunllljctbuw.supabase.co',
  'sb_publishable_Wna1UNr-QLh9OIvPGqPJdQ_CJgshRt-',
  { auth: { storageKey: 'rentwheels-customer-auth', detectSessionInUrl: false } },
);
