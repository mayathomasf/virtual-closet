# Virtual Closet

Photograph your clothes, keep them in a virtual closet, and plan outfits on a weekly calendar.

**Live app:** https://virtual-closet-ivory-ten.vercel.app/

A final project by Maya Thomas-Fubler. It's designed for phone browsers first and works on a laptop too.

## Features

- **Accounts:** sign up and log in with email and password. Each person only ever sees their own clothes and outfits.
- **Add clothes:** take or upload a photo, pick a category, and add an optional name, brand and size.
  The background is removed automatically in your browser. A Before/After toggle lets you keep whichever version looks better.
- **Closet:** all your clothes, with a tab for each category (tops, bottoms, dresses, outerwear, shoes, accessories, other).
  Tap an item to edit its details or delete it.
- **Outfit Planner:**
  - swipe through a row of clothes for each category, or search by name or brand;
  - tap pieces to add them to a collage;
  - drag to move, use the corner handle to resize, and bring pieces forward or send them backward;
  - save the outfit to a date with an optional label like "class" or "dinner".
- **Week calendar:** the upcoming Monday to Sunday week, with a small picture of each day's outfits and that day's weather.
  On Sundays it opens on the next week, ready for planning.
- **Day view:** one day's outfits at full size, with the weather, plus buttons to edit, delete, or plan another outfit.
- **Weather:** the daily high and low and the conditions for your city, using your browser's location.
  If you don't share your location, it shows New York.

## Built with

| Part | What it uses |
| --- | --- |
| Website and API | [Next.js 16](https://nextjs.org/) (App Router, TypeScript); the API is Next.js route handlers in `web/app/api/` |
| Styling | [Tailwind CSS v4](https://tailwindcss.com/); shared styles are in `web/lib/ui.ts` |
| Database, login and photo storage | [Supabase](https://supabase.com/) (Postgres, Auth, Storage) |
| Hosting | [Vercel](https://vercel.com/), which redeploys on every push to `main` |
| Background removal | [@imgly/background-removal](https://github.com/imgly/background-removal-js), which runs in the browser |
| Weather | [Open-Meteo](https://open-meteo.com/) (free, no API key) |
| City name for the weather | [BigDataCloud](https://www.bigdatacloud.com/free-api/free-reverse-geocode-to-city-api) free reverse geocoding (no API key) |

## Run it yourself

You need [Node.js](https://nodejs.org/) 20 or newer and a free [Supabase](https://supabase.com/) account.

### 1. Set up Supabase

1. Create a new Supabase project.
2. Open **SQL Editor → New query**, paste in all of [`web/lib/supabase/schema.sql`](web/lib/supabase/schema.sql), and click **Run**.
   This creates the `items` and `plans` tables, their security rules, and the private `closet` photo bucket.
   It's safe to run again whenever the file changes.
3. Go to **Authentication → Sign In / Providers → Email** and turn **Confirm email** off.
   Supabase's built-in email service only sends a few emails per hour.
4. Go to **Authentication → URL Configuration**:
   - set **Site URL** to where the app will live, e.g. your Vercel URL;
   - add `http://localhost:3000/**` (and your Vercel URL) to **Redirect URLs**.

### 2. Run it on your computer

```powershell
cd web
npm install
copy .env.example .env.local
```

Open `web/.env.local` and fill in your project's values from Supabase:

| Variable | Value | Where to find it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your project URL, e.g. `https://abcd1234.supabase.co` | **Project Settings → Data API**, or the **Connect** button |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The **publishable** key (`sb_publishable_...`). Never use the secret key in this app. | **Project Settings → API Keys** |

Then start it:

```powershell
npm run dev
```

and open http://localhost:3000. Sign up, and you're in.

On Windows, if PowerShell says running scripts is disabled, use `npm.cmd` in place of `npm` (and `npx.cmd` in place of `npx`).

### 3. Deploy to Vercel

1. Import the GitHub repo into Vercel and set **Root Directory** to `web`.
2. Add the same two environment variables under **Settings → Environment Variables**.
3. Deploy. After changing environment variables later, use **Redeploy** so they take effect.
4. Put the Vercel URL into Supabase's **Site URL** and **Redirect URLs** (step 1.4).

Run `npm run build` before pushing: Vercel runs the same build, so if it fails on your computer, it'll fail there too.

A free Supabase project pauses after 7 days without use. Resume it from the Supabase dashboard if the app stops loading.

## How it fits together

```
web/
  app/                  pages (calendar, day/[date], plan, closet, login, signup)
  app/api/              the API (items, plans)
  components/           the screens' building blocks (calendar, planner, closet, forms...)
  lib/                  shared code: Supabase clients, date and weather helpers, item/plan rules, styles
  lib/supabase/schema.sql   the whole database setup
  proxy.ts              runs before every request: keeps you logged in, sends logged-out visitors to /login
```

### API

All routes need you to be logged in. If you're not, they answer `401`.

| Route | What it does |
| --- | --- |
| `GET /api/items?category=tops` | Your items (all of them, or one category), each with a photo link |
| `POST /api/items` | Add an item (form data: `image`, `category`, optional `name`, `brand`, `size`) |
| `PATCH /api/items/[id]` | Change an item's category, name, brand or size |
| `DELETE /api/items/[id]` | Delete an item and its photo, and take it out of any outfits |
| `GET /api/plans?from=YYYY-MM-DD&to=YYYY-MM-DD` | Your outfits between two dates, with their items |
| `POST /api/plans` | Save an outfit: `{ date, label?, item_ids, layout }` |
| `GET` / `PATCH` / `DELETE /api/plans/[id]` | Get, change, or delete one outfit |

An outfit's `layout` stores where each piece sits in the collage as fractions of the canvas, so a collage looks the same at any size:
`{ "<item id>": { "x": 0.25, "y": 0.1, "w": 0.5, "z": 2 } }`.

## Privacy

- **The database keeps everyone's data separate.** Supabase Row Level Security only lets you see and change your own items, outfits and photos, even if the app's code had a bug.
- **Photos are private.** They're stored in a private bucket and shown through links that stop working after an hour.
- **Background removal runs on your device.** Your photos are not sent anywhere to be processed.
  The first time you use it, the browser downloads the model files from IMG.LY's servers.
- **Weather uses your location only if you allow it.** It's rounded to about 1 km and sent to Open-Meteo for the forecast and to BigDataCloud for the city name.
  Neither needs an account or a key.

## License note

Background removal uses [@imgly/background-removal](https://github.com/imgly/background-removal-js), which is licensed under the
[GNU AGPL-3.0](https://www.gnu.org/licenses/agpl-3.0.html). Because of that license, this project's source code is kept public.
