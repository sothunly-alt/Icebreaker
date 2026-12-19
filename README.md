# Startup Bingo

A one-page bingo card for the True Khmer Meet Up (Sat 19 Dec 2026, Floresta office, 4th floor).

Guests open the site, write their name, fill the card, and submit a line of four. The host watches the cards arrive live at `#/host`.

## 1. Create a Supabase project

Create a project at [supabase.com](https://supabase.com).

## 2. Run the database script

In the Supabase dashboard, open **SQL Editor**, paste `schema.sql`, and run it. If you already ran an older copy, run this file again. It is safe to repeat.

That creates the `submissions` table, locks it with row level security (guests can only insert, the host can read and update), and turns on realtime.

## 3. Host logins

The host page asks for a name and a password, not an email. The two names are **TK1** and **TK2**. Supabase stores a private email for each one (`tk1@hosts.truekhmer.local` and `tk2@hosts.truekhmer.local`). The passwords stay in Supabase and are not written into the site.

Leave public sign ups off. Anyone with an account can read the cards.

## 4. Add the API keys

In **Project Settings → API**, copy the project URL and the `anon` `public` key.

```bash
cp .env.example .env.local
```

On Windows PowerShell: `Copy-Item .env.example .env.local`

```
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

Vite reads these when the dev server starts and when you build. The anon key is meant to be public. Guests still cannot read cards, because the database rules block it.

## 5. Run it locally

```bash
npm install
npm run dev
```

- Game: `http://localhost:5173/`
- Host: `http://localhost:5173/#/host`

To change the squares, edit the list in `src/config/statements.js`. Each phone draws 16 at random.

## 6. Deploy

Set the same two env vars on the host, then:

```bash
npm run build
```

Upload the `dist` folder to any static host (Netlify, Vercel, Cloudflare Pages). `vercel.json` and `public/_redirects` send `/host` to the app. On a host without that rewrite, open `#/host`.

Point the QR code at the site root, for example `https://your-site.example/`.

If new cards do not show up on their own: **Database → Publications → supabase_realtime**, and include the `submissions` table.
