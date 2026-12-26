/* ============================================================================
   HTM REPORT KILLER — Production Integration Config
   Paste your real keys from Supabase & Microsoft Clarity before deploying to Netlify.
   Leave empty to run in local Demo Auth Mode (great for testing the UI!).
   ============================================================================ */

window.HTM_CONFIG = {
  // 1. SUPABASE (https://supabase.com -> Project Settings -> API Keys)
  SUPABASE_URL: 'https://zglbufesmfzkexqxdigw.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_XPfhKuv8YIZnEwcclgOizQ_5GiW5Zel',

  // 2. MICROSOFT CLARITY (https://clarity.microsoft.com -> Settings -> Setup -> Project ID)
  CLARITY_PROJECT_ID: 'zyzpi9vbjl',

  // 3. ADMIN ACCESS (your own verified Gmail address(es) — ALSO set role='admin' in Supabase SQL!)
  ADMIN_EMAILS: [
    'elbadaouihaytam3@gmail.com'
  ],

  // 4. EMAIL POLICY
  // Set true to strictly require @gmail.com (or Google OAuth) for sign-ups;
  // set false to allow any valid verified email domain while still catching Gmail typos.
  REQUIRE_GMAIL_ONLY: true,

  // 5. DASHBOARD SHORTCUTS (optional links shown inside your Admin Panel)
  LINKS: {
    SUPABASE_DASHBOARD: 'https://supabase.com/dashboard/project/zglbufesmfzkexqxdigw',
    NETLIFY_DASHBOARD: 'https://app.netlify.com',
    CLARITY_DASHBOARD: 'https://clarity.microsoft.com/projects/view/zyzpi9vbjl/dashboard'
  }
};
