import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && key);

function makeClient(storageKey, persistSession) {
  return createClient(url, key, {
    auth: {
      persistSession,
      autoRefreshToken: persistSession,
      detectSessionInUrl: false,
      storageKey,
    },
  });
}

// Guests always insert as anonymous, even if this browser is logged in as the host.
export const guestDb = isConfigured ? makeClient("startup-bingo-guest", false) : null;

// Host login lives in its own storage key so it never becomes the guest session.
export const supabase = isConfigured ? makeClient("startup-bingo-host", true) : null;
