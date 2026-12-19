import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'POST required' }, 405);
  const url = Deno.env.get('SUPABASE_URL');
  const publishable = Deno.env.get('SUPABASE_ANON_KEY');
  const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !publishable || !secret) return json({ error: 'Server configuration missing' }, 500);

  const token = request.headers.get('Authorization')?.replace(/^Bearer /, '');
  if (!token) return json({ error: 'Sign in required' }, 401);
  const sessionClient = createClient(url, publishable, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: user, error: authError } = await sessionClient.auth.getUser(token);
  if (authError || !user.user) return json({ error: 'Sign in required' }, 401);
  const { data: role, error: roleError } = await sessionClient.rpc('baky_my_role');
  if (roleError || role !== 'admin') return json({ error: 'Admin access required' }, 403);

  let body: { action?: string; staffNumber?: string; password?: string; name?: string };
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const number = body.staffNumber?.trim() || '';
  if (!/^\d{4,15}$/.test(number)) return json({ error: 'Staff number must contain 4 to 15 digits' }, 400);

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const email = `${number}@staff.bakydesserthouse.com`;

  if (body.action === 'create') {
    if (!body.password || body.password.length < 8) return json({ error: 'Password must have at least 8 characters' }, 400);
    const name = body.name?.trim() || '';
    if (!name || name.length > 80) return json({ error: 'Enter a staff name (up to 80 characters)' }, 400);
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email, password: body.password, email_confirm: true, user_metadata: { display_name: name },
    });
    if (createError || !created.user) return json({ error: createError?.message || 'Account creation failed' }, 400);
    const { error: staffError } = await admin.rpc('baky_set_staff', { staff_user_id: created.user.id, staff_number_input: number, staff_active: true });
    if (staffError) {
      await admin.auth.admin.deleteUser(created.user.id);
      return json({ error: staffError.message }, 400);
    }
    return json({ ok: true });
  }
  if (body.action === 'deactivate') {
    const { data: staffId, error: updateError } = await admin.rpc('baky_deactivate_staff', { staff_number_input: number });
    if (updateError) return json({ error: updateError.message }, 400);
    if (!staffId) return json({ error: 'Staff member not found' }, 404);
    await admin.auth.admin.signOut(staffId, 'global');
    return json({ ok: true });
  }
  return json({ error: 'Unknown action' }, 400);
});
