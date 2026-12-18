# Baky Dessert House

The register records completed dessert-cart sales and the payment method. It also shows daily order history and records shop expenses by date and category. Recording a card payment in the app does not charge the card.

## Run the app

```sh
npm ci
npm run dev
```

The terminal prints the development URL. To check the production build, run `npm run build`.

Demo mode uses sample menu items and saves orders and expenses in the current browser. With Supabase configured, use **Explore demo** on the sign-in screen to open it. Demo and hosted records are stored separately.

## Hosted Supabase

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the project's Connect panel. In local development, put them in the git-ignored `.env.local`. Vite exposes these settings to the browser. Use a publishable key and keep service-role keys, secret keys, and database passwords out of Vite variables. Restart the dev server after changing them.

Run `npx supabase login` in the terminal where you plan to use the CLI. Linking the project and inspecting its existing schema come after login. The current frontend expects staff email/password authentication and the products, orders, expenses, and checkout operation defined in `src/data.js`. If the project already has these workflows under other table names, map the frontend to the existing schema. Hosted reads and writes require suitable grants and Row Level Security for authorized staff.

Pricing uses integer hundredths of the shop currency, and the display currency defaults to USD. Configure `VITE_CURRENCY` before recording live transactions and use a currency with two decimal places. The device's local calendar date determines the business day.
