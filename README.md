# Baky Dessert House

The register records completed dessert-cart sales and the payment method. It also shows daily order history, records shop expenses by date and category, and summarizes daily sales and costs. Recording a card payment in the app does not charge the card.

## Run the app

```sh
npm ci
npm run dev
```

The terminal prints the development URL. To check the production build, run `npm run build`.

Demo mode uses sample menu items and saves orders and expenses in the current browser. With Supabase configured, use **Explore demo** on the sign-in screen to open it. Demo and hosted records are stored separately.

## Hosted Supabase

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the project's Connect panel. In local development, put them in the git-ignored `.env.local`. Vite exposes these settings to the browser. Use a publishable key and keep service-role keys, secret keys, and database passwords out of Vite variables. Restart the dev server after changing them.

The migration in `supabase/migrations` creates the register and expense schema, restricts access to authorized staff, and installs six sample products. Review the sample prices and currency before taking real orders. Review the migration before applying it to a hosted project. To deploy with the Supabase CLI, run `npx supabase login`, link the intended project with `npx supabase link --project-ref YOUR_PROJECT_REF`, and review `npx supabase db push --dry-run --remote` before applying the migration.

After applying the migration, create the staff account in **Authentication → Users** and copy its user ID. In the Supabase SQL Editor, add that ID to the shop's staff list:

```sql
insert into baky_private.staff (user_id)
values ('PASTE_STAFF_USER_UUID_HERE');
```

Repeat for each authorized staff member. Staff sign in with their email and password. Removing their row from the staff list revokes database access.

Pricing uses integer hundredths of the shop currency, and the display currency defaults to INR. Configure `VITE_CURRENCY` before recording live transactions and use a currency with two decimal places. The device's local calendar date determines the business day.

## Android app

The Android app packages the existing POS using Capacitor and supports Android 7.0 (API 24) and newer. Use JDK 21 and install Android SDK Platform 36 and Build Tools 35.0.0 through Android Studio. Set `ANDROID_HOME` to the SDK directory and configure the Supabase URL and publishable key before building to enable staff sign-in.

```sh
npm ci
npm run android:build
```

The installable debug APK is `android/app/build/outputs/apk/debug/app-debug.apk`. Use it for device testing. A production release requires your own release signing key. With an Android device connected and USB debugging enabled, install the test build with `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`.

## Admin and staff accounts

The app uses Anek and displays money in INR. Admin signs in with a Supabase email and password. Staff sign in with the number and password created by the admin in Manage staff. The admin password belongs in Supabase Auth and must never be added to app source.

Create the admin account in Supabase Authentication for bakydesserthouse@gmail.com and set its password there. Review that account before applying the admin role migration. Deploy the manage-staff Edge Function after the migration. It uses Supabase's service role key in the server environment to create and deactivate staff accounts.
