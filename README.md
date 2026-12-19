
# Baky Dessert House

The app is configured for Supabase project `dgllifamxhxpohezwqog`. Copy `.env.example` to `.env.local` before building. Only the public project URL and publishable key belong in the frontend. Never add the service-role or secret key to a `VITE_` variable or commit them.

For a fresh Supabase project, create the admin user in Authentication first, then run `supabase/setup_fresh_project.sql` once in SQL Editor. It combines the SQL files in `supabase/migrations` in filename order. The admin role migration claims the existing `bakydesserthouse@gmail.com` Auth user. Finally deploy `supabase/functions/manage-staff/index.ts` as the `manage-staff` Edge Function. The app requires the tables and function before live sign-in, orders, and staff creation will work.
