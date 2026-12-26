# HTM REPORT KILLER — Complete 3-Platform Launch Guide
### Supabase (`supabase.com`) · Netlify (`app.netlify.com`) · Microsoft Clarity (`clarity.microsoft.com`)

---

## Step 1 — Set Up Database, Verified Gmail Auth & Admin RLS in **Supabase**

1. Log in to **https://supabase.com/dashboard** and open (or create) your project for **HTM REPORT KILLER**.
2. **Create Tables, Triggers & Admin Security (SQL):**
   - Go to **SQL Editor** → **New Query**.
   - Open `supabase/schema.sql`, copy the entire file, paste it in, and click **Run**.
   - This creates:
     - `public.profiles` (stores every user, email, Google/Email provider, verification status, `role` = `'user'` or `'admin'`, `reports_count`, `last_active_at`, `is_active`).
     - `public.report_generations` (logs every generated/extracted report with deliverable type, IDE, `CODE_DIR`, and timestamp).
     - Automatic signup & verification trigger (`on_auth_user_created`).
     - Strict **Row Level Security (RLS)** so normal users only see their own data, while your `admin` account sees **all active users and logs**.
3. **Require Real Email Verification (for Gmail Sign-Ups):**
   - Go to **Authentication** → **Providers** → **Email**.
   - Make sure **Enable Email provider** is **ON** and **Confirm email** is **ON** (this sends a real verification link to the user's Gmail inbox; unverified users are blocked by HTM REPORT KILLER from generating/extracting).
4. **Enable "Continue with Google" (Instant Verified Gmail):**
   - Go to **Authentication** → **Providers** → **Google** and toggle it **ON**.
   - Copy the **Callback URL** shown by Supabase (looks like `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`).
   - Open **https://console.cloud.google.com** → **APIs & Services** → **Credentials** → **Create Credentials** → **OAuth client ID** → **Web application**:
     - Under **Authorized redirect URIs**, paste your Supabase Callback URL.
     - Copy the generated **Client ID** and **Client Secret** back into Supabase → **Authentication** → **Providers** → **Google** and click **Save**.
5. **Grab Your 2 Supabase API Keys:**
   - Go to **Project Settings** → **API**.
   - Copy:
     - **Project URL** (`https://xxxxx.supabase.co`)
     - **anon / public key** (`eyJhbG...`)

---

## Step 2 — Get Your Project ID in **Microsoft Clarity**

1. Log in to **https://clarity.microsoft.com**.
2. Click **+ New Project** → enter **HTM REPORT KILLER** and your Netlify website URL (you can add/update the URL right after Step 4).
3. Go to **Settings** → **Overview** (or **Setup**) and copy your **Project ID** (a short string like `k9x8y7z6w5`).
4. HTM REPORT KILLER automatically loads Microsoft Clarity AND sends custom tags/events (`user_role`, `auth_provider`, `doc_type`, `auth_gate_triggered`, `report_generated`) so you can filter heatmaps and recordings by logged-in users and report generations!

---

## Step 3 — Paste Your Keys into `public/config.js`

Open **`public/config.js`** and fill in your 4 values:

```js
window.HTM_CONFIG = {
  SUPABASE_URL: 'https://YOUR_PROJECT_REF.supabase.co',
  SUPABASE_ANON_KEY: 'YOUR_SUPABASE_ANON_PUBLIC_KEY',
  CLARITY_PROJECT_ID: 'YOUR_CLARITY_PROJECT_ID',
  ADMIN_EMAILS: [
    'your-real-gmail@gmail.com'
  ],
  REQUIRE_GMAIL_ONLY: true,
  LINKS: {
    SUPABASE_DASHBOARD: 'https://supabase.com/dashboard',
    NETLIFY_DASHBOARD: 'https://app.netlify.com',
    CLARITY_DASHBOARD: 'https://clarity.microsoft.com'
  }
};
```

> **Note:** Your Supabase `anon` key is designed to be public in frontend apps because PostgreSQL **Row Level Security (RLS)** in `supabase/schema.sql` protects every table. Never put your `service_role` secret key in `config.js`.

---

## Step 4 — Deploy Live on **Netlify** (`app.netlify.com`)

You have two easy ways:

### Option A — Instant Drag-and-Drop (Fastest, 30 seconds)
1. Log in to **https://app.netlify.com**.
2. Click **Add new site** → **Deploy manually**.
3. Drag and drop the **`public/`** folder (containing `index.html`, `styles.css`, `app.js`, `config.js`) directly onto Netlify!
4. Netlify gives you your live URL (e.g., `https://htm-report-killer.netlify.app` or your existing custom domain).

### Option B — GitHub Auto-Deploy (Recommended for updates)
1. Push the `htm-report-killer/` folder (including `netlify.toml` and `public/`) to a GitHub repository.
2. In **https://app.netlify.com**, click **Add new site** → **Import an existing project** → pick your repo.
3. Netlify reads `netlify.toml` automatically (`publish = "public"`) and deploys on every push.

---

## Step 5 — Connect Your Live Netlify URL Back to Supabase & Promote Yourself to Admin

1. **Whitelist your Netlify URL in Supabase (required for Google OAuth & Email Confirmation redirects!):**
   - Go to **Supabase** → **Authentication** → **URL Configuration**.
   - Set **Site URL** to your live Netlify URL (e.g., `https://htm-report-killer.netlify.app`).
   - Under **Redirect URLs**, add `https://htm-report-killer.netlify.app/**` and click **Save**.
2. **Sign in for the first time** on your live Netlify site using your own Gmail (Google or Email).
3. **Grant yourself permanent Admin permissions in Supabase SQL Editor:**
   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'your-real-gmail@gmail.com';
   ```
4. Refresh your live site — the glowing **`👑 Admin`** button appears in the top bar! Click it to see all registered & active users, Gmail verification status, report generation logs, CSV export, and direct links to Supabase, Netlify, and Microsoft Clarity.
