/**
 * One-time Owner Bootstrap Script (Server-Side Only)
 * Creates the owner user in Supabase Auth using ADMIN_INITIAL_EMAIL and ADMIN_INITIAL_PASSWORD
 * from environment variables (never hardcoded in frontend) and grants 'owner' role in user_roles.
 *
 * Usage:
 *   node --env-file=.env scripts/bootstrap-owner.mjs
 */
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.ADMIN_INITIAL_EMAIL;
const password = process.env.ADMIN_INITIAL_PASSWORD;

if (!supabaseUrl || !serviceRoleKey || !email || !password) {
  console.error(
    'Missing required env vars: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_INITIAL_EMAIL, ADMIN_INITIAL_PASSWORD'
  );
  process.exit(1);
}

const strongPwd =
  password.length >= 10 &&
  /[A-Z]/.test(password) &&
  /[a-z]/.test(password) &&
  /[0-9]/.test(password) &&
  /[^A-Za-z0-9]/.test(password);

if (!strongPwd) {
  console.error(
    'ADMIN_INITIAL_PASSWORD must be >= 10 chars and include uppercase, lowercase, number, and special character.'
  );
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: listData } = await admin.auth.admin.listUsers();
let ownerUser = listData?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());

if (!ownerUser) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: 'Atelier Owner' },
  });
  if (error) {
    console.error('Failed to create owner user:', error.message);
    process.exit(1);
  }
  ownerUser = data.user;
  console.log('Created owner auth user:', ownerUser.email);
} else {
  console.log('Found existing auth user:', ownerUser.email);
}

const { error: roleErr } = await admin
  .from('user_roles')
  .upsert({ user_id: ownerUser.id, role: 'owner' }, { onConflict: 'user_id' });

if (roleErr) {
  console.error('Failed to assign owner role:', roleErr.message);
  process.exit(1);
}

console.log('Successfully assigned owner role to', ownerUser.email);
console.log('The owner can now sign in at /admin and change their password anytime inside Security Settings.');
