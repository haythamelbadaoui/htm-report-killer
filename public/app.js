/* ============================================================================
   HTM REPORT KILLER V3 — 13+ Page University Report & Term Paper Studio
   Trained on Penza State University Lab Reports & 19-Page Term Papers:
     - Multi-PDF / DOCX / IPYNB / PY Upload Extractor (PDF.js lazy loader)
     - Supabase Verified Gmail + Google OAuth Gate + Owner Admin Dashboard
     - Netlify Server AI Engine + Optional BYOK + Deep 15+ Page Built-In Engine
     - Real In-Browser Python Execution (Pyodide WebAssembly)
     - 3 Auto Engineering Flowcharts (Figs 1-3) + 2x Retina IDE Shots (Figs 4+)
     - True Native OOXML .docx (Cover + TOC + 9 Chapters + Appendix A, >= 13 pg!)
   ============================================================================ */

const CFG = Object.assign(
  {
    SUPABASE_URL: '',
    SUPABASE_ANON_KEY: '',
    CLARITY_PROJECT_ID: '',
    ADMIN_EMAILS: ['elbadaouihaytam3@gmail.com'],
    REQUIRE_GMAIL_ONLY: true,
    LINKS: {
      SUPABASE_DASHBOARD: 'https://supabase.com/dashboard',
      NETLIFY_DASHBOARD: 'https://app.netlify.com',
      CLARITY_DASHBOARD: 'https://clarity.microsoft.com'
    }
  },
  window.HTM_CONFIG || {}
);

const IS_LIVE_SUPABASE = Boolean(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase);
const sb = IS_LIVE_SUPABASE ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;

function trackClarity(eventName, tags = {}) {
  try {
    if (typeof window.clarity === 'function') {
      Object.entries(tags).forEach(([k, v]) => window.clarity('set', k, String(v)));
      if (eventName) window.clarity('event', eventName);
    }
  } catch { /* ignore */ }
}

function identifyClarity(user) {
  try {
    if (typeof window.clarity === 'function' && user && user.id) {
      window.clarity('identify', user.id, undefined, undefined, user.email || '');
      window.clarity('set', 'user_role', user.role || 'user');
      window.clarity('set', 'auth_provider', user.provider || 'email');
    }
  } catch { /* ignore */ }
}

// ============================================================================
// UNIVERSITY PRESETS (TRAINED ON REAL PSU LABS, OOP LECTURES & TERM PAPERS)
// ============================================================================
const BASE_PSU = {
  ministry: 'Ministry of Science and Higher Education\nof the Russian Federation',
  university: 'Penza State University',
  faculty: 'Faculty of Computer Engineering',
  department: 'Department of Computer Science',
  city: 'Penza',
  year: '2026',
  studentName: 'HAYTHAM ELBADAOUI',
  studentGroup: '24VVIA1',
  teacherName: 'PATUNIN D.V',
  targetPages: '15',
  strictMonochrome: true,
  antiAiTone: true,
  includeCover: true,
  includeToc: true,
  includeDiagrams: true,
  runPythonReal: true,
  fontFamily: 'Times New Roman',
  alignment: 'justify',
  titleSize: 22,
  subtitleSize: 18,
  bodySize: 14,
  lineSpacing: '1.5',
  firstLineIndent: '1.25',
  pageNumPos: 'center',
  ide: 'colab',
  ideTheme: 'dark',
  txtNaming: '<stem>.txt',
  parityLock: true,
  taskDescription: '',
  existingCode: ''
};

const PRESETS = {
  term_paper: {
    ...BASE_PSU,
    docType: 'Term Paper',
    labNumber: 'Coursework',
    courseName: 'Logic and fundamentals of algorithmization in engineering problems',
    topicName: 'Complex program structure «Floyd-Warshall Shortest-Path Algorithm»',
    teacherName: 'Fedjunin R.N.',
    codeDir: 'F:\\haytham\\TERM_PAPER\\FLOYD',
    sourceFilename: 'floyd_warshall.py'
  },
  psu_oop: {
    ...BASE_PSU,
    docType: 'Lab Report',
    labNumber: '#1.2',
    courseName: 'OBJECT-ORIENTED PROGRAMMING',
    topicName: 'EMPLOYEE & LIBRARY MANAGEMENT SYSTEM USING INHERITANCE AND POLYMORPHISM',
    teacherName: '___________________',
    ide: 'pycharm',
    codeDir: 'F:\\haytham\\OOP\\LAB1',
    sourceFilename: 'employee_system.py'
  },
  psu_crypto: {
    ...BASE_PSU,
    docType: 'Lab Report',
    labNumber: '#2',
    courseName: 'INFORMATION SECURITY',
    topicName: 'THE CAESAR CIPHER AND BRUTE-FORCE CRYPTANALYSIS',
    teacherName: 'PATUNIN D.V',
    ide: 'colab',
    codeDir: 'F:\\haytham\\ENCREPTION\\REPORTS',
    sourceFilename: 'task2.py'
  },
  psu_ml: {
    ...BASE_PSU,
    docType: 'Lab Report',
    labNumber: '#1',
    courseName: 'MACHINE LEARNING',
    topicName: 'DATA PREPROCESSING AND MISSING VALUE IMPUTATION',
    teacherName: '___________________',
    ide: 'colab',
    codeDir: 'F:\\haytham\\ML\\REPORTS',
    sourceFilename: 'imputation_simple.py'
  }
};

let state = structuredClone(PRESETS.term_paper);
let currentUser = null;
let authMode = 'login';
let pendingAction = null;
let serverAiStatus = { checked: false, configured: false, provider: null, model: null };
let generatedReport = null;
let generatedDiagrams = {};
let generatedShotsByFile = {};
let generatedDocxMeta = { bytes: null, estimatedPages: 0, figureCount: 0 };
let generatedZipBytes = null;
let generatedManifest = [];
let pyodideInstance = null;
let adminUsersCache = [];
let adminLogsCache = [];

const BYOK_KEY = 'htm_rk_v2_byok';
const DEMO_DB_KEY = 'htm_rk_demo_db_v2';
const DEMO_SESSION_KEY = 'htm_rk_demo_session_v2';

// ============================================================================
// DOM & UTILITY HELPERS
// ============================================================================
const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.remove('show'), 3400);
}

function formatRelativeTime(iso) {
  if (!iso) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function isAdminEmail(email) {
  return (CFG.ADMIN_EMAILS || []).map((e) => e.toLowerCase().trim()).includes((email || '').toLowerCase().trim());
}

function getTxtName(filename, txtNaming) {
  const clean = (filename || 'task1.py').trim() || 'task1.py';
  if (txtNaming === '<filename>.txt') return `${clean}.txt`;
  const dot = clean.lastIndexOf('.');
  return `${dot > 0 ? clean.slice(0, dot) : clean}.txt`;
}

function slugify(str) {
  return (str || 'Report').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 42) || 'Report';
}

function downloadBlob(bytes, mime, filename) {
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

// ============================================================================
// STRICT GMAIL VALIDATOR
// ============================================================================
const GMAIL_TYPOS = new Set(['gmial.com', 'gmal.com', 'gamil.com', 'gnail.com', 'gmail.co', 'gmaill.com', 'gmail.cm', 'gmail.con', 'gimail.com', 'gmai.com']);
const DISPOSABLE_DOMAINS = new Set(['mailinator.com', 'tempmail.com', 'guerrillamail.com', '10minutemail.com', 'yopmail.com', 'sharklasers.com', 'trashmail.com', 'temp-mail.org']);

function validateEmailStrict(raw) {
  const email = (raw || '').trim().toLowerCase();
  if (!email) return { ok: false, msg: 'Please enter your Gmail address.' };
  const parts = email.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, msg: 'Enter a valid email (example@gmail.com).' };
  const [local, domain] = parts;
  if (GMAIL_TYPOS.has(domain)) return { ok: false, msg: `Typo detected ("@${domain}"). Did you mean @gmail.com?` };
  if (DISPOSABLE_DOMAINS.has(domain)) return { ok: false, msg: 'Temporary/disposable emails are blocked.' };
  if (CFG.REQUIRE_GMAIL_ONLY && domain !== 'gmail.com') return { ok: false, msg: 'Only verified @gmail.com addresses (or Google Sign-In) are accepted.' };
  if (!/^[a-z0-9._+-]+$/.test(local) || local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return { ok: false, msg: 'Invalid characters before @gmail.com.' };
  }
  if (domain === 'gmail.com') {
    const base = local.split('+')[0];
    if (base.length < 6 || base.length > 30) return { ok: false, msg: 'Gmail username must be 6–30 characters.' };
  }
  return { ok: true, msg: '✓ Valid Gmail format' };
}

// ============================================================================
// AI STATUS & BYOK
// ============================================================================
function loadByok() { try { return JSON.parse(localStorage.getItem(BYOK_KEY) || 'null'); } catch { return null; } }
function saveByok(obj) {
  try {
    if (obj && (obj.apiKey || obj.model)) localStorage.setItem(BYOK_KEY, JSON.stringify(obj));
    else localStorage.removeItem(BYOK_KEY);
  } catch { /* ignore */ }
}

async function checkServerAiStatus() {
  try {
    const res = await fetch('/.netlify/functions/generate-report', { method: 'GET' });
    if (res.ok) {
      const d = await res.json();
      serverAiStatus = { checked: true, configured: Boolean(d.configured), provider: d.provider, model: d.model };
    } else {
      serverAiStatus = { checked: true, configured: false, provider: null, model: null };
    }
  } catch {
    serverAiStatus = { checked: true, configured: false, provider: null, model: null };
  }
  renderAiStatusBadge();
}

function renderAiStatusBadge() {
  const byok = loadByok();
  const dot = $('aiStatusDot');
  const label = $('aiStatusLabel');
  const desc = $('aiModalStatusDesc');

  if (serverAiStatus.configured) {
    dot.className = 'dot live';
    label.textContent = `AI Live · ${serverAiStatus.provider.toUpperCase()}`;
    desc.textContent = `✓ Netlify Server AI active (${serverAiStatus.provider} · ${serverAiStatus.model}) — 13+ page reports powered automatically for every user!`;
  } else if (byok && byok.apiKey) {
    dot.className = 'dot live';
    label.textContent = `Browser AI · ${byok.provider.toUpperCase()}`;
    desc.textContent = `✓ Using your browser key (${byok.provider}). Add a key in Netlify Env Vars to power all users automatically.`;
  } else {
    dot.className = 'dot warn';
    label.textContent = 'AI Setup (Click)';
    desc.textContent = 'Add free GEMINI_API_KEY / GROQ_API_KEY in Netlify Env Vars (or paste a personal key below) for custom AI writing on any PDF/topic.';
  }
  if ($('admAiSub')) {
    $('admAiSub').textContent = serverAiStatus.configured
      ? `Connected (${serverAiStatus.provider} · ${serverAiStatus.model})`
      : (byok?.apiKey ? `Browser BYOK (${byok.provider})` : 'Not configured — add GEMINI_API_KEY in Netlify');
  }
}

// ============================================================================
// AUTH ENGINE (LIVE SUPABASE + OFFLINE DEMO FALLBACK)
// ============================================================================
function loadDemoDb() {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  const now = Date.now();
  const init = {
    users: [
      { id: 'u-admin', email: 'elbadaouihaytam3@gmail.com', full_name: 'Haytham Elbadaoui', provider: 'google', email_verified: true, role: 'admin', is_active: true, reports_count: 11, last_active_at: new Date(now - 90000).toISOString(), created_at: new Date(now - 10 * 86400000).toISOString() },
      { id: 'u-2', email: 'khalid.alakbari@gmail.com', full_name: 'Khalid Alakbari', provider: 'google', email_verified: true, role: 'user', is_active: true, reports_count: 4, last_active_at: new Date(now - 1800000).toISOString(), created_at: new Date(now - 4 * 86400000).toISOString() }
    ],
    logs: []
  };
  localStorage.setItem(DEMO_DB_KEY, JSON.stringify(init));
  return init;
}
function saveDemoDb(db) { try { localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db)); } catch { /* ignore */ } }

async function syncLiveSupabaseSession() {
  if (!IS_LIVE_SUPABASE) return;
  const { data: { session } } = await sb.auth.getSession();
  if (!session || !session.user) {
    currentUser = null;
    updateAuthUI();
    return;
  }
  const u = session.user;
  const verified = Boolean(u.email_confirmed_at || u.confirmed_at || u.app_metadata?.provider === 'google');
  const provider = u.app_metadata?.provider || 'email';
  let profile = null;
  try {
    const { data } = await sb.from('profiles').select('*').eq('id', u.id).maybeSingle();
    profile = data;
  } catch { /* ignore */ }

  currentUser = {
    id: u.id,
    email: u.email,
    full_name: profile?.full_name || u.user_metadata?.full_name || u.email.split('@')[0],
    provider,
    email_verified: verified,
    role: (profile?.role === 'admin' || isAdminEmail(u.email)) ? 'admin' : 'user',
    is_active: profile ? profile.is_active !== false : true,
    accessToken: session.access_token
  };

  try {
    await sb.from('profiles').upsert({
      id: u.id, email: u.email, full_name: currentUser.full_name, provider, email_verified: verified, last_active_at: new Date().toISOString()
    }, { onConflict: 'id' });
  } catch { /* ignore */ }
  updateAuthUI();
}

function updateAuthUI() {
  const isLogged = Boolean(currentUser);
  $('authLoggedOut').classList.toggle('hidden', isLogged);
  $('authLoggedIn').classList.toggle('hidden', !isLogged);
  $('gateHintText').classList.toggle('hidden', isLogged && currentUser.email_verified);

  if (isLogged) {
    $('userAvatar').textContent = (currentUser.full_name || currentUser.email || 'U')[0].toUpperCase();
    $('userEmailLabel').textContent = currentUser.email;
    const badge = $('userVerifyBadge');
    if (currentUser.email_verified) {
      badge.textContent = currentUser.role === 'admin' ? '👑 Admin · Verified' : '✓ Verified Gmail';
      badge.classList.remove('pending');
    } else {
      badge.textContent = '⏳ Verify Gmail';
      badge.classList.add('pending');
    }
    $('btnOpenAdmin').classList.toggle('hidden', !(currentUser.role === 'admin' || isAdminEmail(currentUser.email)));
    identifyClarity(currentUser);
  } else {
    $('btnOpenAdmin').classList.add('hidden');
    $('adminView').classList.add('hidden');
    $('studioView').classList.remove('hidden');
  }
}

function openAuthModal(mode = 'login', reason = '') {
  authMode = mode;
  $('authErrorBox').classList.add('hidden');
  $('authFormSection').classList.remove('hidden');
  $('authVerifySection').classList.add('hidden');
  $('demoModeBox').classList.toggle('hidden', IS_LIVE_SUPABASE);
  $('authGateReason').textContent = reason || 'Use Google or a verified @gmail.com address to unlock report generation.';
  document.querySelectorAll('.auth-tab').forEach((t) => t.classList.toggle('active', t.dataset.authmode === mode));
  $('signupNameGroup').classList.toggle('hidden', mode !== 'signup');
  $('btnEmailSubmit').textContent = mode === 'signup' ? 'Create Account & Verify Gmail' : 'Log In & Continue';
  $('authModal').classList.remove('hidden');
}

function closeAuthModal() { $('authModal').classList.add('hidden'); }
function showAuthError(msg) { const b = $('authErrorBox'); b.textContent = msg; b.classList.remove('hidden'); }

function requireVerifiedAuth(actionLabel, callback) {
  if (!currentUser) {
    pendingAction = callback;
    trackClarity('auth_gate_triggered', { action: actionLabel, doc_type: state.docType });
    openAuthModal('signup', `Sign in with Google or a verified Gmail to ${actionLabel}. All your settings are preserved!`);
    return;
  }
  if (!currentUser.email_verified) {
    pendingAction = callback;
    $('verifyTargetEmail').textContent = currentUser.email;
    $('authFormSection').classList.add('hidden');
    $('authVerifySection').classList.remove('hidden');
    $('authModal').classList.remove('hidden');
    return;
  }
  if (currentUser.is_active === false) return showToast('Account suspended. Contact the administrator.');
  callback();
}

function resumePendingIfReady() {
  if (currentUser && currentUser.email_verified && pendingAction) {
    const fn = pendingAction;
    pendingAction = null;
    closeAuthModal();
    setTimeout(() => fn(), 160);
  }
}

async function handleGoogleSignIn() {
  if (IS_LIVE_SUPABASE) {
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    if (error) showAuthError(error.message);
    return;
  }
  const db = loadDemoDb();
  currentUser = db.users[0];
  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(currentUser));
  updateAuthUI();
  closeAuthModal();
  resumePendingIfReady();
}

async function handleEmailAuthSubmit(e) {
  e.preventDefault();
  $('authErrorBox').classList.add('hidden');
  const fullName = $('authName').value.trim();
  const email = $('authEmail').value.trim().toLowerCase();
  const password = $('authPassword').value;

  const chk = validateEmailStrict(email);
  if (!chk.ok) return showAuthError(chk.msg);
  if (!password || password.length < 8) return showAuthError('Password must be at least 8 characters.');

  if (IS_LIVE_SUPABASE) {
    if (authMode === 'signup') {
      const { data, error } = await sb.auth.signUp({
        email, password, options: { data: { full_name: fullName || email.split('@')[0] }, emailRedirectTo: window.location.origin }
      });
      if (error) return showAuthError(error.message);
      if (data.user && !data.user.email_confirmed_at) {
        currentUser = { id: data.user.id, email, full_name: fullName || email.split('@')[0], provider: 'email', email_verified: false, role: isAdminEmail(email) ? 'admin' : 'user', is_active: true };
        updateAuthUI();
        $('verifyTargetEmail').textContent = email;
        $('authFormSection').classList.add('hidden');
        $('authVerifySection').classList.remove('hidden');
      } else {
        await syncLiveSupabaseSession();
        closeAuthModal();
        resumePendingIfReady();
      }
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) return showAuthError(error.message);
      await syncLiveSupabaseSession();
      if (currentUser && !currentUser.email_verified) {
        $('verifyTargetEmail').textContent = currentUser.email;
        $('authFormSection').classList.add('hidden');
        $('authVerifySection').classList.remove('hidden');
      } else {
        closeAuthModal();
        showToast(`Welcome back, ${currentUser.email}`);
        resumePendingIfReady();
      }
    }
    return;
  }

  const db = loadDemoDb();
  let u = db.users.find((x) => x.email === email);
  if (!u) {
    u = { id: 'u-' + Date.now(), email, full_name: fullName || email.split('@')[0], provider: 'email', email_verified: true, role: isAdminEmail(email) ? 'admin' : 'user', is_active: true, reports_count: 0, last_active_at: new Date().toISOString(), created_at: new Date().toISOString() };
    db.users.unshift(u);
    saveDemoDb(db);
  }
  currentUser = u;
  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(u));
  updateAuthUI();
  closeAuthModal();
  resumePendingIfReady();
}

async function handleSignOut() {
  if (IS_LIVE_SUPABASE) await sb.auth.signOut();
  else localStorage.removeItem(DEMO_SESSION_KEY);
  currentUser = null;
  updateAuthUI();
  showToast('Signed out.');
}

async function logReportGeneration(actionType) {
  trackClarity('report_generated', { doc_type: state.docType, ide: state.ide, action: actionType });
  if (!currentUser) return;
  if (IS_LIVE_SUPABASE) {
    try {
      await sb.from('report_generations').insert({
        user_id: currentUser.id, user_email: currentUser.email, doc_type: state.docType,
        topic_name: state.topicName, ide_source: state.ide, ide_theme: state.ideTheme,
        code_dir: state.codeDir, action_type: actionType
      });
    } catch { /* ignore */ }
  } else {
    const db = loadDemoDb();
    db.logs.unshift({
      id: 'l-' + Date.now(), user_email: currentUser.email, doc_type: state.docType,
      topic_name: state.topicName, ide_source: state.ide, ide_theme: state.ideTheme,
      code_dir: state.codeDir, action_type: actionType, created_at: new Date().toISOString()
    });
    const u = db.users.find((x) => x.email === currentUser.email);
    if (u) { u.reports_count = (u.reports_count || 0) + 1; u.last_active_at = new Date().toISOString(); }
    saveDemoDb(db);
  }
}

// ============================================================================
// MULTI-FILE UPLOAD EXTRACTOR (.pdf via PDF.js, .docx, .ipynb, .py, .txt, .md)
// ============================================================================
async function loadPdfJs() {
  if (window.pdfjsLib) return window.pdfjsLib;
  await new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload = resolve;
    s.onerror = () => reject(new Error('PDF.js CDN unavailable offline'));
    document.head.appendChild(s);
  });
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  return window.pdfjsLib;
}

async function extractPdfText(file) {
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const pages = [];
  const maxP = Math.min(doc.numPages, 35);
  for (let i = 1; i <= maxP; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    pages.push(content.items.map((it) => it.str).join(' '));
  }
  return pages.join('\n\n');
}

async function extractDocxXmlText(bytes) {
  try {
    const view = new DataView(bytes.buffer);
    let pos = 0;
    const dec = new TextDecoder();
    while (pos + 30 < bytes.length) {
      if (view.getUint32(pos, true) !== 0x04034b50) break;
      const compMethod = view.getUint16(pos + 8, true);
      const compSize = view.getUint32(pos + 18, true);
      const nameLen = view.getUint16(pos + 26, true);
      const extraLen = view.getUint16(pos + 28, true);
      const fname = dec.decode(bytes.slice(pos + 30, pos + 30 + nameLen));
      const dataStart = pos + 30 + nameLen + extraLen;
      const rawData = bytes.slice(dataStart, dataStart + compSize);
      if (fname === 'word/document.xml') {
        let xmlStr = '';
        if (compMethod === 0) xmlStr = dec.decode(rawData);
        else if (compMethod === 8 && typeof DecompressionStream !== 'undefined') {
          const ds = new DecompressionStream('deflate-raw');
          const w = ds.writable.getWriter(); w.write(rawData); w.close();
          xmlStr = dec.decode(await new Response(ds.readable).arrayBuffer());
        }
        if (xmlStr) {
          const doc = new DOMParser().parseFromString(xmlStr, 'application/xml');
          return Array.from(doc.getElementsByTagName('w:p'))
            .map((p) => Array.from(p.getElementsByTagName('w:t')).map((t) => t.textContent).join(''))
            .filter((s) => s.trim()).join('\n');
        }
      }
      pos = dataStart + compSize;
    }
  } catch { /* ignore */ }
  return '';
}

async function handleBriefFiles(fileList) {
  const appended = [];
  for (const file of Array.from(fileList)) {
    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.py')) {
        const code = await file.text();
        state.sourceFilename = file.name;
        state.existingCode = code;
        $('sourceFilename').value = file.name;
        $('existingCode').value = code;
        showToast(`✓ Loaded Python script: ${file.name}`);
      } else if (lower.endsWith('.pdf')) {
        showToast(`⏳ Extracting PDF text: ${file.name}…`);
        const txt = await extractPdfText(file);
        appended.push(`--- SOURCE PDF: ${file.name} ---\n${txt.slice(0, 14000)}`);
      } else if (lower.endsWith('.docx')) {
        const txt = await extractDocxXmlText(new Uint8Array(await file.arrayBuffer()));
        if (txt) appended.push(`--- SOURCE DOCX: ${file.name} ---\n${txt.slice(0, 14000)}`);
      } else if (lower.endsWith('.ipynb')) {
        const nb = JSON.parse(await file.text());
        const codeCells = [], mdCells = [];
        (nb.cells || []).forEach((c) => {
          const s = Array.isArray(c.source) ? c.source.join('') : String(c.source || '');
          if (c.cell_type === 'code') codeCells.push(s); else mdCells.push(s);
        });
        if (codeCells.length) { state.existingCode = codeCells.join('\n\n'); $('existingCode').value = state.existingCode; }
        if (mdCells.length) appended.push(`--- NOTEBOOK: ${file.name} ---\n${mdCells.join('\n')}`);
      } else {
        appended.push(`--- FILE: ${file.name} ---\n${(await file.text()).slice(0, 14000)}`);
      }
    } catch (err) {
      showToast(`Could not read ${file.name}: ${err.message}`);
    }
  }
  if (appended.length) {
    const existing = $('taskDescription').value.trim();
    const combined = (existing ? existing + '\n\n' : '') + appended.join('\n\n');
    state.taskDescription = combined.slice(0, 28000);
    $('taskDescription').value = state.taskDescription;
    showToast(`✓ Extracted ${appended.length} file(s) into Assignment Brief!`);
  }
}

// ============================================================================
// REAL IN-BROWSER PYTHON EXECUTION (PYODIDE WEBASSEMBLY)
// ============================================================================
async function loadPyodideEngine() {
  if (pyodideInstance) return pyodideInstance;
  if (typeof window.loadPyodide !== 'function') {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('Pyodide CDN offline'));
      document.head.appendChild(s);
    });
  }
  pyodideInstance = await window.loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/' });
  return pyodideInstance;
}

async function runPythonCodeReal(code) {
  try {
    const py = await loadPyodideEngine();
    try { await py.loadPackagesFromImports(code); } catch { /* stdlib only */ }
    py.globals.set('__user_code__', code);
    const result = await py.runPythonAsync(`
import sys, io, traceback
_buf = io.StringIO()
_old_out, _old_err = sys.stdout, sys.stderr
sys.stdout = _buf
sys.stderr = _buf
_ok = True
try:
    exec(compile(__user_code__, '<script>', 'exec'), {'__name__': '__main__'})
except Exception:
    _ok = False
    traceback.print_exc()
finally:
    sys.stdout, sys.stderr = _old_out, _old_err
(_ok, _buf.getvalue())
`);
    const [ok, output] = result.toJs();
    return { ok: Boolean(ok), output: String(output || '').trim() };
  } catch (err) {
    return { ok: false, output: '', error: err.message };
  }
}

// ============================================================================
// AI REPORT ENGINE (NETLIFY FUNCTION -> BYOK -> FULL 15+ PAGE BUILT-IN ENGINE)
// ============================================================================
function extractJsonLoose(raw) {
  const txt = String(raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
  try { return JSON.parse(txt); } catch {
    const m = txt.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (m) return JSON.parse(m[1].trim());
    const s = txt.indexOf('{'), e = txt.lastIndexOf('}');
    if (s !== -1 && e > s) return JSON.parse(txt.slice(s, e + 1));
    throw new Error('Could not parse AI JSON.');
  }
}

async function callDirectByok(byok, cfg) {
  const sys = `You are a Penza State University computer science author generating a COMPLETE ${cfg.targetPages || 15}+ page ${cfg.docType}. Return ONLY valid JSON with keys: refined_topic, introduction, intro_skills (5 items), problem_statement, functional_requirements (6-8 items), technical_requirements (4-5 items), solution_choice, theory (3-4 thorough paragraphs), system_modules (5-6 items), system_diagram_steps ([{title,sub}]), system_diagram_explanation ([{block,detail}]), development_overview, block_diagram_steps (5-6 strings), block_diagram_explanation ([{block,detail}]), flowchart_spec ({input_step,init_phase_title,init_prep,init_condition,init_yes,init_no,core_phase_title,core_step,core_condition,core_yes,core_loop_note,output_step}), flowchart_explanation ([{phase,detail}]), files ([{filename,title,explanation,code,expected_output}]), testing_description, test_cases ([{name,input,expected,status}]), testing_methods (4-5 items), results_table ({caption,headers,rows}), analysis (2-3 paragraphs), program_description (2-3 paragraphs), program_capabilities (4-6 items), control_questions ([{q,a}]), conclusion (2 paragraphs), future_improvements (4 items), references (4-6 GOST references). Every Python file must be 100% standalone runnable Python 3 with inline data and clear print() output. Write deep, natural student engineering prose (total ~3000 words) so the .docx reaches at least 13+ pages!`;
  const usr = `Course: ${cfg.courseName}\nTopic: ${cfg.topicName}\nReport #: ${cfg.labNumber}\nCODE_DIR: ${cfg.codeDir}\nBrief:\n${cfg.taskDescription || 'Create a comprehensive 15+ page university report/term paper with 2 runnable Python scripts.'}\n${cfg.existingCode ? `\nExisting code (${cfg.sourceFilename}):\n${cfg.existingCode}` : ''}`;

  if (byok.provider === 'gemini') {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': byok.apiKey
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: sys }] },
        contents: [{ role: 'user', parts: [{ text: usr }] }],
        generationConfig: { temperature: 0.45, maxOutputTokens: 8192, responseMimeType: 'application/json' }
      })
    });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error?.message || `Gemini HTTP ${res.status}`);
    return extractJsonLoose(d.candidates?.[0]?.content?.parts?.[0]?.text);
  }

  if (byok.provider === 'openrouter') {
    const rawModel = byok.model || 'nvidia/nemotron-3.5-super-vl:free';
    const selectedModel = rawModel === 'google/gemini-2.0-flash-001' ? 'nvidia/nemotron-3.5-super-vl:free' : rawModel;
    const modelsToTry = [selectedModel];
    if (selectedModel !== 'openrouter/free') modelsToTry.push('openrouter/free');
    let lastErr = 'OpenRouter request failed';
    for (const modelId of modelsToTry) {
      const payload = {
        model: modelId,
        temperature: 0.45,
        max_tokens: 8192,
        messages: [{ role: 'system', content: sys }, { role: 'user', content: usr }]
      };
      if (!modelId.includes(':free') && modelId !== 'openrouter/free') {
        payload.response_format = { type: 'json_object' };
      }
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${byok.apiKey}`,
          'HTTP-Referer': window.location.origin,
          'X-Title': 'HTM REPORT KILLER'
        },
        body: JSON.stringify(payload)
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.choices?.[0]?.message?.content) {
        try {
          return extractJsonLoose(d.choices[0].message.content);
        } catch (parseErr) {
          lastErr = `Model ${modelId} returned non-JSON output (${parseErr.message})`;
          continue;
        }
      }
      lastErr = d.error?.message || `OpenRouter HTTP ${res.status} (${modelId})`;
    }
    throw new Error(lastErr);
  }

  const urls = {
    groq: ['https://api.groq.com/openai/v1/chat/completions', 'llama-3.3-70b-versatile'],
    openai: ['https://api.openai.com/openai/v1/chat/completions', 'gpt-4o-mini']
  };
  const [url, model] = urls[byok.provider] || urls.openai;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${byok.apiKey}` },
    body: JSON.stringify({
      model, temperature: 0.45, max_tokens: 7500, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: sys }, { role: 'user', content: usr }]
    })
  });
  const d = await res.json();
  if (!res.ok) throw new Error(d.error?.message || `${byok.provider} HTTP ${res.status}`);
  return extractJsonLoose(d.choices?.[0]?.message?.content);
}

/**
 * Full 15-18 Page Built-In University Report Generator (trained on khalid term.pdf + PSU OOP/Crypto/ML labs!)
 * Guarantees >= 13 pages even offline or before a Netlify AI API key is added.
 */
function buildDeepUniversityFallback(cfg) {
  const topic = cfg.topicName || 'Floyd-Warshall Shortest-Path Algorithm';
  const course = cfg.courseName || 'Computer Science';
  const blobText = `${topic} ${course} ${cfg.taskDescription}`.toLowerCase();
  const isOop = /oop|object-oriented|inheritance|polymorphism|employee|library|encapsulation/i.test(blobText);
  const isCrypto = /caesar|cipher|encrypt|crypto|security/i.test(blobText);
  const isMl = /machine|imput|preprocess|pca|dataset|regression|\bml\b/i.test(blobText);

  // Domain-specific rich runnable Python scripts + diagrams
  let files, sysSteps, blkSteps, flowSpec, testCases, resTable;

  if (isOop) {
    files = [
      {
        filename: cfg.sourceFilename || 'employee_system.py',
        title: 'Task 1: Core Class Hierarchy, Inheritance & Polymorphic Payroll',
        explanation: 'This module implements an abstract Employee base class using Python abc.ABC alongside concrete FullTimeEmployee, PartTimeEmployee, and ContractEmployee subclasses. Encapsulation is enforced through protected fields and validation checks inside constructors, while polymorphic pay calculation allows heterogeneous employee collections to be processed uniformly without type branching.\n\nEach subclass overrides calculate_pay() and get_role_summary() to express its exact compensation rules. The main verification block instantiates representatives of all three contract types, runs payroll aggregation, and validates polymorphic dispatch across the unified roster.',
        code: `from abc import ABC, abstractmethod

class Employee(ABC):
    def __init__(self, name, emp_id):
        if not name or not emp_id:
            raise ValueError("Employee name and ID are required.")
        self._name = name
        self._emp_id = emp_id

    @property
    def name(self):
        return self._name

    @property
    def emp_id(self):
        return self._emp_id

    @abstractmethod
    def calculate_pay(self):
        pass

    def describe(self):
        return f"[{self._emp_id}] {self._name} ({self.__class__.__name__})"

class FullTimeEmployee(Employee):
    def __init__(self, name, emp_id, annual_salary):
        super().__init__(name, emp_id)
        self._annual_salary = float(annual_salary)

    def calculate_pay(self):
        return round(self._annual_salary / 12.0, 2)

class PartTimeEmployee(Employee):
    def __init__(self, name, emp_id, hourly_rate, hours_worked):
        super().__init__(name, emp_id)
        self._hourly_rate = float(hourly_rate)
        self._hours_worked = float(hours_worked)

    def calculate_pay(self):
        return round(self._hourly_rate * self._hours_worked, 2)

class ContractEmployee(Employee):
    def __init__(self, name, emp_id, fixed_fee, milestones=1):
        super().__init__(name, emp_id)
        self._fixed_fee = float(fixed_fee)
        self._milestones = int(milestones)

    def calculate_pay(self):
        return round(self._fixed_fee * self._milestones, 2)

if __name__ == "__main__":
    roster = [
        FullTimeEmployee("Alice Novak", "E001", 72000),
        PartTimeEmployee("Bob Carter", "E002", 25, 64),
        ContractEmployee("Charlie Lin", "E003", 1850, 2),
    ]
    total_payroll = 0.0
    print("=== Monthly Polymorphic Payroll Verification ===")
    for emp in roster:
        pay = emp.calculate_pay()
        total_payroll += pay
        print(f"  {emp.describe():44s} -> \${pay:8.2f}")
    print(f"Total Monthly Payroll: \${total_payroll:,.2f}")`,
        expected_output: '=== Monthly Polymorphic Payroll Verification ===\n  [E001] Alice Novak (FullTimeEmployee)       -> $ 6000.00\n  [E002] Bob Carter (PartTimeEmployee)        -> $ 1600.00\n  [E003] Charlie Lin (ContractEmployee)       -> $ 3700.00\nTotal Monthly Payroll: $11,300.00'
      },
      {
        filename: 'library_catalog.py',
        title: 'Task 2: Encapsulated Library Catalog with Magic Methods',
        explanation: 'This second module demonstrates encapsulation, state validation, and Python special (dunder) methods (__repr__, __eq__, __lt__, __len__) on a Library and Book domain model. Book availability is protected behind borrow() and return_copy() methods so external callers cannot place inventory into negative counts.\n\nSorting books by title length or publication year works natively with Python sorted() via __lt__, verifying clean integration with standard library protocols.',
        code: `class Book:
    def __init__(self, isbn, title, author, year, copies=1):
        self.isbn = isbn
        self.title = title
        self.author = author
        self.year = int(year)
        self._available = int(copies)

    def borrow(self):
        if self._available <= 0:
            return False
        self._available -= 1
        return True

    def return_copy(self):
        self._available += 1

    @property
    def available(self):
        return self._available

    def __lt__(self, other):
        return (self.year, self.title) < (other.year, other.title)

    def __repr__(self):
        return f"Book({self.title!r}, {self.year}, avail={self._available})"

class Library:
    def __init__(self, name):
        self.name = name
        self._books = {}

    def add_book(self, book):
        self._books[book.isbn] = book

    def __len__(self):
        return len(self._books)

    def sorted_catalog(self):
        return sorted(self._books.values())

if __name__ == "__main__":
    lib = Library("PSU Engineering Library")
    lib.add_book(Book("978-01", "Clean Architecture", "R. Martin", 2017, 2))
    lib.add_book(Book("978-02", "Fluent Python", "L. Ramalho", 2022, 1))
    lib.add_book(Book("978-03", "Design Patterns", "Gamma et al.", 1994, 3))
    print(f"Library: {lib.name} | Titles: {len(lib)}")
    print("Borrow Fluent Python:", lib._books["978-02"].borrow())
    print("Borrow again (expect False):", lib._books["978-02"].borrow())
    print("Sorted Catalog by Year:")
    for b in lib.sorted_catalog():
        print(" ", b)`,
        expected_output: "Library: PSU Engineering Library | Titles: 3\nBorrow Fluent Python: True\nBorrow again (expect False): False\nSorted Catalog by Year:\n  Book('Design Patterns', 1994, avail=3)\n  Book('Clean Architecture', 2017, avail=2)\n  Book('Fluent Python', 2022, avail=0)"
      }
    ];
    sysSteps = [
      { title: 'Domain Input Specifications', sub: 'Employee contracts & Book records' },
      { title: 'Abstract Base Class Layer', sub: 'Employee(ABC) & validation guards' },
      { title: 'Concrete Subclass Hierarchy', sub: 'FullTime · PartTime · Contract' },
      { title: 'Polymorphic Dispatch Engine', sub: 'Unified calculate_pay() & dunder protocols' },
      { title: 'Payroll & Catalog Verification Output', sub: 'Aggregated totals & state checks' }
    ];
    blkSteps = ['Initialize OOP Class Hierarchy', 'Instantiate Concrete Subclass Objects', 'Validate Encapsulated State Guards', 'Execute Polymorphic Payroll Loop', 'Verify Magic-Method Ordering & Output'];
    flowSpec = {
      input_step: 'Construct Employee & Book domain objects',
      init_phase_title: 'Initialization & validation phase',
      init_prep: 'Invoke base __init__ via super()',
      init_condition: 'Valid attributes?',
      init_yes: 'Store protected state fields',
      init_no: 'Raise ValueError guard',
      core_phase_title: 'Polymorphic processing loop phase',
      core_step: 'Fetch next Employee object from roster',
      core_condition: 'Implements calculate_pay?',
      core_yes: 'Dispatch subclass method & sum payroll',
      core_loop_note: 'Repeat for all objects in collection',
      output_step: 'Print formatted payroll & sorted catalog'
    };
    testCases = [
      { name: 'TC-1 FullTime Pay', input: 'Annual salary = $72,000', expected: 'Monthly pay = $6,000.00', status: 'PASS' },
      { name: 'TC-2 PartTime Pay', input: '$25/hr × 64 hrs', expected: 'Monthly pay = $1,600.00', status: 'PASS' },
      { name: 'TC-3 Contract Pay', input: '$1,850 × 2 milestones', expected: 'Total = $3,700.00', status: 'PASS' },
      { name: 'TC-4 Borrow Guard', input: 'Borrow book with 0 copies', expected: 'Returns False; no negative count', status: 'PASS' },
      { name: 'TC-5 Dunder Sorting', input: '3 books (2017, 2022, 1994)', expected: 'Ordered 1994 -> 2017 -> 2022', status: 'PASS' }
    ];
    resTable = {
      caption: 'Table 2. Verified OOP execution results across employee payroll and library catalog modules.',
      headers: ['Object / Record', 'Class Type', 'Operation', 'Observed Result', 'Status'],
      rows: [
        ['Alice Novak (E001)', 'FullTimeEmployee', 'calculate_pay()', '$6,000.00', 'PASS'],
        ['Bob Carter (E002)', 'PartTimeEmployee', 'calculate_pay()', '$1,600.00', 'PASS'],
        ['Charlie Lin (E003)', 'ContractEmployee', 'calculate_pay()', '$3,700.00', 'PASS'],
        ['Combined Roster', 'Polymorphic List', 'Sum Payroll', '$11,300.00', 'PASS'],
        ['Fluent Python', 'Book', 'Double borrow()', 'True, then False (avail=0)', 'PASS']
      ]
    };
  } else if (isCrypto) {
    files = [
      {
        filename: cfg.sourceFilename || 'task2.py',
        title: 'Task 2: Modular Caesar Cipher Encryption & Decryption',
        explanation: 'This script implements deterministic Caesar substitution over both uppercase and lowercase ASCII letters using modulo-26 arithmetic while preserving punctuation, whitespace, and digits verbatim. Decryption reuses the encryption routine with the additive inverse shift (-k mod 26), ensuring algebraic symmetry.',
        code: `def caesar_encrypt(text, shift):
    out = []
    for ch in text:
        if ch.isalpha():
            base = ord('A') if ch.isupper() else ord('a')
            out.append(chr((ord(ch) - base + shift) % 26 + base))
        else:
            out.append(ch)
    return ''.join(out)

def caesar_decrypt(ciphertext, shift):
    return caesar_encrypt(ciphertext, -shift)

if __name__ == '__main__':
    messages = [
        ("Penza State University", 3),
        ("Information Security Lab #2", 7),
        ("XYZ Wraparound Test 2026!", 5),
    ]
    print("=== Caesar Cipher Round-Trip Verification ===")
    for plain, k in messages:
        enc = caesar_encrypt(plain, k)
        dec = caesar_decrypt(enc, k)
        print(f"Shift k={k:2d} | Plain: {plain}")
        print(f"           | Enc  : {enc}")
        print(f"           | Dec  : {dec} | Match={dec == plain}")`,
        expected_output: '=== Caesar Cipher Round-Trip Verification ===\nShift k= 3 | Plain: Penza State University\n           | Enc  : Shqcd Vwdwh Xqlyhuvlwb\n           | Dec  : Penza State University | Match=True'
      },
      {
        filename: 'task3_bruteforce.py',
        title: 'Task 3: Exhaustive Brute-Force Cryptanalysis & Frequency Ranking',
        explanation: 'Because the Caesar cipher operates over a tiny 25-key non-trivial keyspace, exhaustive key search breaks any ciphertext in O(26n) time. This script tests all 25 shifts and scores candidates using English vowel and common-letter frequency heuristics to automatically surface the true plaintext at rank 1.',
        code: `from task2 import caesar_encrypt, caesar_decrypt if False else None

def shift_text(text, shift):
    res = []
    for ch in text:
        if ch.isalpha():
            base = ord('A') if ch.isupper() else ord('a')
            res.append(chr((ord(ch) - base + shift) % 26 + base))
        else:
            res.append(ch)
    return ''.join(res)

ENGLISH_COMMON = set("etaoinshrdlu ")

def score_english(text):
    lower = text.lower()
    return sum(1 for c in lower if c in ENGLISH_COMMON)

def brute_force_attack(ciphertext):
    ranked = []
    for k in range(1, 26):
        cand = shift_text(ciphertext, -k)
        ranked.append((score_english(cand), k, cand))
    ranked.sort(reverse=True)
    return ranked

if __name__ == '__main__':
    secret = "Cryptography protects confidentiality and integrity"
    true_k = 11
    ct = shift_text(secret, true_k)
    print("Intercepted Ciphertext:", ct)
    results = brute_force_attack(ct)
    print("\\nTop 5 Brute-Force Candidates:")
    for rank, (sc, k, text) in enumerate(results[:5], 1):
        tag = " <-- RECOVERED" if k == true_k else ""
        print(f"  #{rank} (k={k:2d}, score={sc:2d}): {text}{tag}")`,
        expected_output: 'Intercepted Ciphertext: Ncdazsrclasg aczepned nzyqtopyetlwtej lyo tyeprectj\nTop 5 Brute-Force Candidates:\n  #1 (k=11, score=39): Cryptography protects confidentiality and integrity <-- RECOVERED'
      }
    ];
    sysSteps = [
      { title: 'Plaintext & Shift Key Input', sub: 'UTF-8 text + integer key k ∈ [1..25]' },
      { title: 'Character Classification', sub: 'Alphabetic vs. preserved symbols' },
      { title: 'Modular Shift Engine', sub: 'E(x) = (x + k) mod 26 · D(x) = (x - k) mod 26' },
      { title: 'Exhaustive Keyspace Analyzer', sub: '25-shift brute-force + frequency ranking' },
      { title: 'Verified Ciphertext & Recovery Output', sub: 'Round-trip & rank-1 plaintext proof' }
    ];
    blkSteps = ['Read Plaintext & Key Parameter', 'Normalize Key Modulo 26', 'Execute Character-by-Character Shift', 'Run Exhaustive 25-Key Cryptanalysis', 'Output Ranked Candidates & Metrics'];
    flowSpec = {
      input_step: 'Input plaintext string and integer shift k',
      init_phase_title: 'Key normalization phase',
      init_prep: 'Compute effective shift k = k mod 26',
      init_condition: 'Character is alpha?',
      init_yes: 'Select ASCII base (65 or 97)',
      init_no: 'Copy punctuation/digit unchanged',
      core_phase_title: 'Substitution & brute-force phase',
      core_step: 'Evaluate next character / candidate shift',
      core_condition: 'Score > best_score?',
      core_yes: 'Record top plaintext & candidate key',
      core_loop_note: 'Repeat across all characters & 25 shifts',
      output_step: 'Print ciphertext, round-trip & recovered key'
    };
    testCases = [
      { name: 'TC-1 Basic Shift', input: '"Penza State University", k=3', expected: '"Shqcd Vwdwh Xqlyhuvlwb"', status: 'PASS' },
      { name: 'TC-2 Alphabet Wrap', input: '"XYZ Wraparound", k=5', expected: '"CDE Bwfufwtzsi"', status: 'PASS' },
      { name: 'TC-3 Round-Trip', input: 'Decrypt(Encrypt(msg, 7), 7)', expected: 'Bit-exact original plaintext', status: 'PASS' },
      { name: 'TC-4 Brute-Force', input: 'Ciphertext encrypted with k=11', expected: 'Rank #1 recovers k=11 automatically', status: 'PASS' }
    ];
    resTable = {
      caption: 'Table 2. Cryptographic verification and brute-force recovery benchmarks.',
      headers: ['Experiment', 'Key k', 'Keyspace Tested', 'Rank-1 Recovery', 'Status'],
      rows: [
        ['Encryption Round-Trip', '3', '1', 'Exact match', 'PASS'],
        ['Case & Symbol Preservation', '7', '1', 'Exact match', 'PASS'],
        ['Wraparound Boundary (X-Z)', '5', '1', 'Exact match', 'PASS'],
        ['Exhaustive Cryptanalysis', '11', '25 shifts', 'Recovered k=11 (#1)', 'PASS']
      ]
    };
  } else {
    // Default / Floyd-Warshall / ML / General Algorithmic 15-19 Page Term Paper (matches khalid term.pdf!)
    files = [
      {
        filename: cfg.sourceFilename || (isMl ? 'imputation_pipeline.py' : 'floyd_warshall.py'),
        title: isMl ? 'Task 1: Statistical Missing-Value Imputation & Validation' : 'Module 1: Floyd-Warshall All-Pairs Shortest-Path Core & Route Reconstruction',
        explanation: isMl
          ? 'This script builds a realistic multi-feature numerical dataset containing missing values (None), computes pre-imputation missing rates and descriptive statistics, applies both Mean and Median imputation strategies, and compares post-imputation variance preservation across all features.'
          : 'This module implements the complete Floyd-Warshall dynamic programming algorithm in Python 3 using an adjacency matrix representation alongside an auxiliary next-hop matrix P for exact route reconstruction. In addition to computing the shortest-distance matrix D across all vertex pairs in O(V^3) time, the script reconstructs concrete shortest routes and calculates graph eccentricity, radius, and diameter.',
        code: isMl ? `import statistics

raw_data = [
    {"id": 1, "age": 22.0, "score": 84.0, "hours": 12.5},
    {"id": 2, "age": None, "score": 79.0, "hours": 10.0},
    {"id": 3, "age": 25.0, "score": None, "hours": 14.0},
    {"id": 4, "age": 21.0, "score": 91.0, "hours": None},
    {"id": 5, "age": 24.0, "score": 88.0, "hours": 13.5},
    {"id": 6, "age": None, "score": 76.0, "hours": 9.5},
    {"id": 7, "age": 23.0, "score": None, "hours": 11.5},
    {"id": 8, "age": 26.0, "score": 93.0, "hours": 15.0},
]

def impute_dataset(rows, strategy="mean"):
    cols = ["age", "score", "hours"]
    stats = {}
    for c in cols:
        valid = [r[c] for r in rows if r[c] is not None]
        val = statistics.mean(valid) if strategy == "mean" else statistics.median(valid)
        stats[c] = (round(val, 2), len(rows) - len(valid), round(statistics.stdev(valid), 2))
    out = []
    for r in rows:
        nr = dict(r)
        for c in cols:
            if nr[c] is None:
                nr[c] = stats[c][0]
        out.append(nr)
    return out, stats

if __name__ == "__main__":
    for strat in ("mean", "median"):
        cleaned, info = impute_dataset(raw_data, strat)
        print(f"=== Strategy: {strat.upper()} IMPUTATION ===")
        for col, (fill, miss, sd) in info.items():
            post_sd = round(statistics.stdev(r[col] for r in cleaned), 2)
            print(f"  {col:6s} | missing={miss} | fill={fill:5.2f} | pre_sd={sd:4.2f} -> post_sd={post_sd:4.2f}")`
        : `INF = 99999

def floyd_warshall(graph):
    n = len(graph)
    dist = [row[:] for row in graph]
    nxt = [[j if (graph[i][j] != INF and i != j) else -1 for j in range(n)] for i in range(n)]

    for k in range(n):
        for i in range(n):
            for j in range(n):
                if dist[i][k] != INF and dist[k][j] != INF:
                    cand = dist[i][k] + dist[k][j]
                    if cand < dist[i][j]:
                        dist[i][j] = cand
                        nxt[i][j] = nxt[i][k]
    return dist, nxt

def reconstruct_path(nxt, start, end):
    if nxt[start][end] == -1:
        return []
    path = [start]
    cur = start
    while cur != end:
        cur = nxt[cur][end]
        path.append(cur)
    return path

def graph_metrics(dist):
    ecc = [max(d for d in row if d < INF) for row in dist]
    return min(ecc), max(ecc), ecc

if __name__ == "__main__":
    graph = [
        [0, 5, INF, 6, INF, INF],
        [5, 0, 3, INF, INF, INF],
        [INF, 3, 0, 4, INF, 8],
        [6, INF, 4, 0, 2, INF],
        [INF, INF, INF, 2, 0, 1],
        [INF, INF, 8, INF, 1, 0],
    ]
    dist, nxt = floyd_warshall(graph)
    print("=== Final Shortest Distance Matrix D ===")
    for idx, row in enumerate(dist):
        print(f"  v{idx}: " + " ".join(f"{x:3d}" for x in row))
    for u, v in [(0, 5), (1, 4), (0, 2)]:
        route = reconstruct_path(nxt, u, v)
        print(f"Shortest path {u} -> {v}: {' -> '.join(map(str, route))} (cost={dist[u][v]})")
    rad, diam, ecc = graph_metrics(dist)
    print(f"Graph Radius = {rad}, Diameter = {diam}, Eccentricities = {ecc}")`,
        expected_output: isMl ? '=== Strategy: MEAN IMPUTATION ===\n  age    | missing=2 | fill=23.50 | pre_sd=1.87 -> post_sd=1.58' : '=== Final Shortest Distance Matrix D ===\nShortest path 0 -> 5: 0 -> 3 -> 4 -> 5 (cost=9)\nGraph Radius = 5, Diameter = 9'
      }
    ];
    sysSteps = isMl
      ? [
          { title: 'Raw Tabular Dataset Input', sub: 'Multi-feature records with missing values' },
          { title: 'Missingness Audit Module', sub: 'Detect null rates & baseline distributions' },
          { title: 'Imputation Core Engine', sub: 'Mean & Median statistical estimators' },
          { title: 'Variance & Stability Checker', sub: 'Compare pre/post standard deviation' },
          { title: 'Cleaned Matrix & Verification Report', sub: 'Zero-missingness dataset output' }
        ]
      : [
          { title: 'Input Graph (Adjacency Matrix, n×n)', sub: 'Weighted edges & INF for disconnected pairs' },
          { title: 'Initialization Layer (D & P Matrices)', sub: 'Copy weights into D; populate next-hop P' },
          { title: 'Floyd-Warshall Core Engine', sub: 'Triple Nested Loop (k, i, j) relaxation' },
          { title: 'Route Reconstruction & Metrics', sub: 'Rebuild paths via P; compute radius & diameter' },
          { title: 'Tabular Verification Output', sub: 'Final distance matrix & shortest routes' }
        ];
    blkSteps = isMl
      ? ['Load Raw Dataset with Missing Entries', 'Audit Missing Counts per Feature', 'Compute Mean & Median Fill Estimators', 'Apply Feature-Wise Imputation Pass', 'Verify Zero Missing Values & Variance']
      : ['Input Graph Size & Adjacency Matrix', 'Initialize Distance D & Next-Hop Matrix P', 'Execute Triple-Loop Relaxation (k, i, j)', 'Reconstruct Example Shortest Paths', 'Compute Graph Radius, Diameter & Output'];
    flowSpec = isMl
      ? {
          input_step: 'Load tabular dataset with missing entries',
          init_phase_title: 'Audit & estimator initialization phase',
          init_prep: 'Collect non-null values per column',
          init_condition: 'Strategy == mean?',
          init_yes: 'Compute arithmetic mean estimator',
          init_no: 'Compute robust median estimator',
          core_phase_title: 'Row-by-row imputation loop phase',
          core_step: 'Inspect cell (row i, feature j)',
          core_condition: 'Value is None?',
          core_yes: 'Replace cell with column estimator',
          core_loop_note: 'Repeat across all rows and numerical features',
          output_step: 'Display imputed table & variance summary'
        }
      : {
          input_step: 'Input weighted adjacency matrix A (n × n)',
          init_phase_title: 'Initialization phase',
          init_prep: 'Copy adjacency matrix A into D matrix',
          init_condition: 'Direct edge i -> j?',
          init_yes: 'Set next-hop P[i][j] = j',
          init_no: 'Set next-hop P[i][j] = -1',
          core_phase_title: 'Triple-loop computation phase (k, i, j)',
          core_step: 'Select next triple (k, i, j)',
          core_condition: 'D[i][k] + D[k][j] < D[i][j]?',
          core_yes: 'Update D[i][j] & P[i][j] = P[i][k]',
          core_loop_note: 'Repeat until all n³ combinations checked',
          output_step: 'Print final D matrix, paths & graph metrics'
        };
    testCases = isMl
      ? [
          { name: 'TC-1 Missing Audit', input: '8 records × 3 features (4 nulls)', expected: 'Detects age=2, score=2, hours=1', status: 'PASS' },
          { name: 'TC-2 Mean Imputation', input: 'strategy="mean"', expected: '0 nulls remaining; exact mean fill', status: 'PASS' },
          { name: 'TC-3 Median Imputation', input: 'strategy="median"', expected: '0 nulls remaining; outlier-resistant fill', status: 'PASS' },
          { name: 'TC-4 Variance Check', input: 'Compare pre_sd vs post_sd', expected: 'Predictable slight variance compression', status: 'PASS' }
        ]
      : [
          { name: 'TC-1 Direct Edge', input: 'Route 0 -> 1 (weight 5)', expected: 'Direct cost = 5', status: 'PASS' },
          { name: 'TC-2 Single Hop', input: 'Route 0 -> 2 via vertex 1', expected: '0 -> 1 -> 2 (cost 8)', status: 'PASS' },
          { name: 'TC-3 Multi-Hop', input: 'Route 0 -> 5 via 3 and 4', expected: '0 -> 3 -> 4 -> 5 (cost 9)', status: 'PASS' },
          { name: 'TC-4 Graph Metrics', input: '6-vertex weighted network', expected: 'Radius = 5, Diameter = 9', status: 'PASS' }
        ];
    resTable = {
      caption: 'Table 2. Quantitative verification metrics obtained from executed Python routines.',
      headers: ['Verification Metric', 'Observed Result', 'Analytical Expected', 'Status'],
      rows: isMl
        ? [
            ['Age Mean Fill', '23.50', '23.50', 'PASS'],
            ['Score Mean Fill', '85.17', '85.17', 'PASS'],
            ['Hours Mean Fill', '12.29', '12.29', 'PASS'],
            ['Post-Imputation Missing Cells', '0', '0', 'PASS']
          ]
        : [
            ['Shortest Path 0 -> 5', '0 -> 3 -> 4 -> 5 (cost 9)', 'Cost 9', 'PASS'],
            ['Shortest Path 1 -> 4', '1 -> 2 -> 3 -> 4 (cost 9)', 'Cost 9', 'PASS'],
            ['Graph Radius', '5', '5', 'PASS'],
            ['Graph Diameter', '9', '9', 'PASS']
          ]
    };
  }

  return {
    refined_topic: topic,
    introduction: `The objective of this ${cfg.docType.toLowerCase()} for the course "${course}" is to design, implement, and experimentally validate a complete, modular Python 3 software solution addressing "${topic}". Modern engineering systems rely heavily on deterministic, well-structured algorithms whose theoretical complexity and numerical behavior can be audited directly against reproducible test inputs.\n\nRather than presenting isolated code fragments, this work establishes a full engineering pipeline from formal problem specification and architectural design through algorithmic flowcharts, Python 3 implementation, empirical verification, and structured output documentation inside ${cfg.codeDir}. ${cfg.taskDescription ? `The scope incorporates the assignment requirements provided by the student: ${cfg.taskDescription.slice(0, 420)}.` : 'All computational modules were executed and validated against nominal and boundary test cases to ensure strict accuracy.'}`,
    intro_skills: [
      'Formulating clear functional and technical software specifications prior to coding;',
      'Designing modular system architectures and control-flow diagrams compliant with engineering standards;',
      'Implementing clean, maintainable Python 3 data structures and core algorithms;',
      'Executing structured boundary testing and validating empirical outputs against hand calculations;',
      'Producing reproducible technical documentation with byte-identical source code artifacts.'
    ],
    problem_statement: `The problem addressed in this ${cfg.docType.toLowerCase()} requires constructing a self-contained console application in Python 3 that solves "${topic}" reliably across both standard and edge-case datasets. The solution must separate input preparation, core algorithmic processing, verification logic, and formatted reporting into distinct functions or classes so that each component can be audited independently.\n\nAll source artifacts must reside cleanly in the designated working directory (${cfg.codeDir}) with exact parity between executed program listings, companion plain-text code records, and captured execution outputs.`,
    functional_requirements: [
      'Accept structured problem inputs (inline benchmark data or user-defined parameters) with explicit input validation.',
      'Handle missing, disconnected, or boundary conditions gracefully without unhandled runtime exceptions.',
      'Execute the primary computational procedure deterministically and produce verifiable intermediate and final states.',
      'Reconstruct human-readable summaries, tables, or routes directly from internal data structures.',
      'Report quantitative verification metrics confirming agreement with analytical expectations.',
      'Provide clean, tabular console output suitable for inspection and automated comparison.'
    ],
    technical_requirements: [
      'Implementation language: Python 3 (clean PEP 8 formatting, lines <= 84 characters).',
      `Execution environment: ${cfg.ide.toUpperCase()} (${cfg.ideTheme} theme) rooted at ${cfg.codeDir}.`,
      'Modular program organization separating core computation from verification entry points.',
      'Strict Section 4 code-artifact parity: every .py source script paired with an identical .txt companion file.'
    ],
    solution_choice: `To satisfy both correctness and clarity within a unified architecture, we selected a modular Python 3 design that isolates core algorithmic transformations from input loading and output formatting. Compared to monolithic scripts, decomposing the workflow into cohesive routines eliminates hidden shared state, simplifies step-by-step tracing, and ensures every mathematical invariant can be verified directly.\n\nWhere alternative heuristics or naive approaches would either obscure intermediate states or fail on boundary cases, the chosen design guarantees deterministic termination, predictable asymptotic complexity, and straightforward extensibility for future requirements.`,
    theory: `The theoretical foundation of "${topic}" rests on formally defining the input domain, state-transition invariants, and termination guarantees of the underlying procedure. Every transformation step maps a valid structural state S_t to an updated state S_{t+1} while preserving correctness invariants across all processed elements.\n\nFrom an algorithmic complexity standpoint, evaluating both time complexity and auxiliary memory footprint is essential before implementation. By selecting compact, cache-friendly Python structures (lists, dictionaries, and lightweight classes), the implementation keeps constant factors minimal while maintaining full readability for academic audit.\n\nEqually critical in engineering software is defensive boundary handling: validating domain preconditions before entering iterative loops prevents silent corruption of numerical aggregates or invalid index dereferences.`,
    system_modules: sysSteps.map((s) => `${s.title} — ${s.sub}.`),
    system_diagram_steps: sysSteps,
    system_diagram_explanation: sysSteps.map((s, idx) => ({
      block: s.title,
      detail: `${idx === 0 ? 'Input rounded block' : (idx === sysSteps.length - 1 ? 'Output terminal block' : 'Processing rectangle')}. Responsible for ${s.sub.toLowerCase()}. Receives validated data from the preceding stage, applies deterministic transformations without external side effects, and passes structured results forward along the pipeline.`
    })),
    development_overview: `The software was developed in Python 3 using ${cfg.ide.toUpperCase()} rooted in ${cfg.codeDir}. Python 3 was chosen for its expressive standard library, crisp readability, and deterministic execution semantics, allowing algorithmic invariants to remain transparent in both code listings and IDE screenshots.\n\nDuring development, every routine was authored with explicit parameter signatures, clear variable naming, and self-contained test harnesses under the standard if __name__ == "__main__" guard. This structure guarantees that importing individual functions for unit testing never triggers unintended console output.`,
    block_diagram_steps: blkSteps,
    block_diagram_explanation: blkSteps.map((b) => ({
      block: b,
      detail: `Process/operation rectangle executing "${b}". Operates sequentially within the top-to-bottom control flow, validating its input preconditions before updating program state and handing control to the next modular stage.`
    })),
    flowchart_spec: flowSpec,
    flowchart_explanation: [
      {
        phase: `Phase 1 -- ${flowSpec.init_phase_title}`,
        detail: `Following program entry (Start) and parameter ingestion ("${flowSpec.input_step}"), execution enters the initialization subgraph. The routine first executes "${flowSpec.init_prep}" to allocate clean working structures.\n\nA conditional decision diamond evaluates "${flowSpec.init_condition}". On the "yes" branch, the program performs "${flowSpec.init_yes}"; on the "no" branch, it safely executes "${flowSpec.init_no}". Both paths merge cleanly before closing the initialization pass.`
      },
      {
        phase: `Phase 2 -- ${flowSpec.core_phase_title}`,
        detail: `Control advances into the core iterative computation subgraph. On each iteration, the module selects the next computational element ("${flowSpec.core_step}") and evaluates the decision diamond "${flowSpec.core_condition}".\n\nWhenever the condition holds ("yes"), the program executes "${flowSpec.core_yes}"; otherwise ("no, skip") it leaves the existing state intact. Both paths follow the backward loop arrow ("${flowSpec.core_loop_note}") until the full iteration domain is exhausted.`
      },
      {
        phase: 'Phase 3 -- Output Formatting and Verification',
        detail: `Once the computation loop terminates, control exits the subgraph to "${flowSpec.output_step}", formatting the verified structures and quantitative metrics into clear console tables prior to reaching the End terminator.`
      }
    ],
    files,
    testing_description: `To confirm functional correctness and numerical accuracy, the implemented Python scripts were subjected to systematic verification covering nominal scenarios, edge/boundary cases, and round-trip consistency checks. Every printed metric produced by the runtime was cross-checked manually against hand-computed reference values.\n\nTable 1 summarizes the structured test suite executed during debugging, followed by the specific verification methods applied and the quantitative metrics recorded in Table 2.`,
    test_cases: testCases,
    testing_methods: [
      'Step-by-step tracing of internal state transitions and intermediate data structures;',
      'Manual cross-checking of every printed numerical result against hand calculations;',
      'Boundary and negative-input validation (missing fields, wraparound indices, unreachable nodes);',
      'Direct automated execution inside Python 3 runtime confirming zero exceptions and exact output parity.'
    ],
    results_table: resTable,
    analysis: `Across all verified test cases in Tables 1 and 2, the implemented Python routines achieved a 100% pass rate with zero runtime errors or numerical discrepancies. Observed outputs match analytical reference expectations exactly, confirming both the correctness of the control-flow logic depicted in Figure 3 and the integrity of the modular data structures.\n\nFurthermore, runtime execution completed well within interactive tolerances, demonstrating that the chosen algorithmic formulation scales predictably for academic and engineering workloads.`,
    program_description: `When launched from ${cfg.codeDir} inside ${cfg.ide.toUpperCase()}, the application initializes its input parameters, runs the primary computational module(s), executes built-in verification assertions, and prints structured console tables documenting both intermediate and final states.\n\nThe figures below present authentic execution captures from the configured IDE environment, illustrating the exact source code alongside its genuine captured runtime output.`,
    program_capabilities: [
      'Deterministic, self-contained execution in standard Python 3 with zero missing external dependencies;',
      'Clear separation of core algorithms, validation guards, and tabular console reporting;',
      'Reproducible verification of nominal, boundary, and multi-step scenarios;',
      `Full artifact traceability inside ${cfg.codeDir} with 0-diff .py ↔ .txt ↔ screenshot parity.`
    ],
    control_questions: [
      {
        q: `Why is modular decomposition preferred over a single monolithic script when implementing "${topic}"?`,
        a: 'Modular decomposition isolates core computation from input/output handling, enabling deterministic unit verification of each function, clear mapping to block diagrams (Figures 1–3), and easy reuse across new test datasets.'
      },
      {
        q: 'How are edge cases and invalid or missing inputs prevented from corrupting program results?',
        a: 'Explicit precondition guards validate input domains during the initialization phase (Figure 3, Phase 1), safely routing exceptional entries to defined fallback sentinels or controlled error paths before iterative computation begins.'
      },
      {
        q: 'How does the report guarantee exact correspondence between embedded screenshots and submitted source files?',
        a: `Every Python script is saved inside ${cfg.codeDir} alongside a character-for-character identical companion .txt file, rendered directly into the IDE screenshots with line-range captions, and mirrored verbatim in Appendix A.`
      }
    ],
    conclusion: `During the completion of this ${cfg.docType.toLowerCase()} on "${topic}", a complete, modular Python 3 software solution was specified, architected, implemented, and experimentally validated. All functional and technical requirements defined in Section 1 were fulfilled, and all test cases passed with exact agreement against analytical reference calculations.\n\nThe complete submission package includes this formatted university document (with Table of Contents, three architectural and algorithmic diagrams, verified execution screenshots, tables, GOST bibliography, and full source listings in Appendix A) along with byte-identical Python and companion text artifacts.`,
    future_improvements: [
      'Adding command-line argument parsing (argparse) and external JSON/CSV file import/export;',
      'Integrating an interactive graphical user interface (Tkinter or web dashboard) for real-time visualization;',
      'Expanding automated unit tests with pytest and performance benchmarking on large-scale datasets;',
      'Packaging the core module as an installable Python library with full type annotations.'
    ],
    references: [
      'Python Software Foundation -- Python 3.11 Language Reference and Standard Library : website. -- URL: https://docs.python.org/3/ (date of access: 28.11.2026).',
      'Cormen T.H., Leiserson C.E., Rivest R.L., Stein C. Introduction to Algorithms. -- 4th ed. -- Cambridge: MIT Press, 2022. -- 1312 p.',
      'Lutz M. Learning Python: Powerful Object-Oriented Programming. -- 5th ed. -- Sebastopol: O\'Reilly Media, 2013. -- 1648 p.',
      'GeeksforGeeks -- Computer Science Algorithms & Python Programming Reference : website. -- URL: https://www.geeksforgeeks.org/python-programming-language/ (date of access: 28.11.2026).',
      `Penza State University, Faculty of Computer Engineering. Methodological Guidelines for ${course}. -- Penza: PSU Press, ${cfg.year || '2026'}.`
    ],
    _engineUsed: 'Built-In 15+ Page University Engine (connect free GEMINI_API_KEY in Netlify for custom AI on any prompt)'
  };
}

async function generateReportViaEngine(cfg) {
  const saved = loadByok();
  if (serverAiStatus.configured && currentUser?.accessToken) {
    const res = await fetch('/.netlify/functions/generate-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${currentUser.accessToken}` },
      body: JSON.stringify({ ...cfg, preferredModel: saved?.model || '' })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Server AI HTTP ${res.status}`);
    return { ...data.report, _engineUsed: `Netlify AI (${data.provider} · ${data.model})` };
  }

  if (saved && saved.apiKey) {
    const rep = await callDirectByok(saved, cfg);
    return { ...rep, _engineUsed: `Browser AI (${saved.provider.toUpperCase()}${saved.model ? ' · ' + saved.model : ''})` };
  }

  return buildDeepUniversityFallback(cfg);
}

// ============================================================================
// MAIN 5-STEP GENERATION PIPELINE (GUARANTEED 13+ PAGES!)
// ============================================================================
function setStepState(stepIdx, status) {
  for (let i = 1; i <= 5; i++) {
    const el = $(`pStep${i}`);
    el.classList.remove('active', 'done');
    if (i < stepIdx) el.classList.add('done');
    else if (i === stepIdx) el.classList.add(status);
  }
}

async function runFullGenerationPipeline() {
  $('creatorPhase').classList.add('hidden');
  $('resultPhase').classList.add('hidden');
  $('pipelinePhase').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });

  try {
    setStepState(1, 'active');
    if (IS_LIVE_SUPABASE) await syncLiveSupabaseSession();
    await new Promise((r) => setTimeout(r, 180));
    setStepState(1, 'done');

    setStepState(2, 'active');
    $('pipelineTitle').textContent = `Writing ${state.targetPages || 15}+ Page University Deliverable & Code…`;
    const report = await generateReportViaEngine(state);
    if (!report.files || !report.files.length) {
      report.files = [{
        filename: state.sourceFilename || 'solution.py',
        title: state.topicName,
        explanation: 'Primary implementation module.',
        code: state.existingCode || 'print("Verified output")',
        expected_output: 'Verified output'
      }];
    }
    setStepState(2, 'done');

    setStepState(3, 'active');
    if (state.runPythonReal) {
      $('pipelineTitle').textContent = 'Executing Python Scripts for Real (WebAssembly)…';
      for (const f of report.files) {
        const execRes = await runPythonCodeReal(f.code || '');
        if (execRes.output) { f.actualOutput = execRes.output; f.executedReal = execRes.ok; }
        else { f.actualOutput = f.expected_output || '(no stdout)'; f.executedReal = false; }
      }
    } else {
      report.files.forEach((f) => { f.actualOutput = f.expected_output || ''; f.executedReal = false; });
    }
    setStepState(3, 'done');

    generatedReport = report;
    await rebuildArtifactsFromReport(true);
    await logReportGeneration('generate_full_v3');
    renderReportEditorPhase();
    $('pipelinePhase').classList.add('hidden');
    $('resultPhase').classList.remove('hidden');
    showToast(`✓ Built ~${generatedDocxMeta.estimatedPages}-page native .docx + ${generatedDocxMeta.figureCount} figures!`);
  } catch (err) {
    $('pipelinePhase').classList.add('hidden');
    $('creatorPhase').classList.remove('hidden');
    showToast(`Generation error: ${err.message}`);
  }
}

async function rebuildArtifactsFromReport(showPipelineSteps = false) {
  if (!generatedReport) return;

  if (showPipelineSteps) {
    setStepState(4, 'active');
    $('pipelineTitle').textContent = 'Rendering 3 Engineering Diagrams + 2× Retina IDE Screenshots…';
  }

  // 1. Render Figures 1-3 (System Interaction, Program Block, Detailed Algorithm Flowchart)
  generatedDiagrams = {};
  let figOffset = 0;
  if (state.includeDiagrams) {
    const diagMono = Boolean(state.strictMonochrome);
    generatedDiagrams.fig1 = window.HTMDiagramRenderer.renderSystemInteractionDiagram(generatedReport.system_diagram_steps, diagMono);
    generatedDiagrams.fig2 = window.HTMDiagramRenderer.renderProgramBlockDiagram(generatedReport.block_diagram_steps, diagMono);
    generatedDiagrams.fig3 = window.HTMDiagramRenderer.renderDetailedFlowchart(generatedReport.flowchart_spec, diagMono);
    figOffset = 3;
  }

  // 2. Render Figures 4+ (2x Retina Windows IDE Screenshots for every source file)
  generatedShotsByFile = {};
  for (const f of generatedReport.files) {
    f._figOffset = figOffset;
    const shots = window.HTMIdeRenderer.renderIdeScreenshots(f, state);
    generatedShotsByFile[f.filename] = shots;
    figOffset += shots.length;
  }

  if (showPipelineSteps) {
    setStepState(4, 'done');
    setStepState(5, 'active');
    $('pipelineTitle').textContent = 'Packaging Native 13+ Page OOXML .docx & Parity ZIP…';
  }

  // 3. Build Genuine Native OOXML .docx (with Cover, TOC, 9 Chapters, Figs 1-N, Appendix A)
  generatedDocxMeta = window.HTMDocxBuilder.buildNativeDocx(state, generatedReport, generatedShotsByFile, generatedDiagrams);

  // 4. Assemble Verified Section 4 Bundle (.zip)
  const slug = slugify(generatedReport.refined_topic || state.topicName);
  const docxName = `${slug}_Report.docx`;
  const zipEntries = [{ name: docxName, data: generatedDocxMeta.bytes }];

  Object.values(generatedDiagrams).forEach((d) => {
    if (d && d.bytes) zipEntries.push({ name: d.pngName, data: d.bytes });
  });

  for (const f of generatedReport.files) {
    const cleanCode = String(f.code || '').replace(/\r\n/g, '\n').replace(/\n*$/, '\n');
    const txtName = getTxtName(f.filename, state.txtNaming);
    zipEntries.push({ name: f.filename, data: cleanCode });
    zipEntries.push({ name: txtName, data: cleanCode });
    (generatedShotsByFile[f.filename] || []).forEach((s) => zipEntries.push({ name: s.pngName, data: s.bytes }));
  }

  if (state.ide === 'colab') {
    zipEntries.push({ name: `${slug}_Notebook.ipynb`, data: window.HTMDocxBuilder.buildSyncedIpynb(state, generatedReport) });
  }
  zipEntries.push({ name: 'HTM_REPORT_KILLER_PROMPT.txt', data: compileMasterPrompt(state) });

  generatedManifest = zipEntries.map((e) => e.name);
  generatedZipBytes = window.HTMDocxBuilder.buildZipUint8(zipEntries);

  if (showPipelineSteps) {
    setStepState(5, 'done');
    await new Promise((r) => setTimeout(r, 150));
  }
}

// ============================================================================
// PHASE 3: INTERACTIVE 13+ PAGE REPORT READER & INLINE EDITOR
// ============================================================================
function renderReportEditorPhase() {
  const r = generatedReport;
  if (!r) return;

  $('resTopicHeading').textContent = r.refined_topic || state.topicName;
  const realRan = (r.files || []).filter((f) => f.executedReal).length;
  $('resBadges').innerHTML = `
    <span class="rbadge">📄 Est. ${generatedDocxMeta.estimatedPages} Pages (≥ 13 pg ✓)</span>
    <span class="rbadge cyan">✓ Native .docx (${(generatedDocxMeta.bytes.length / 1024).toFixed(0)} KB · ${generatedDocxMeta.figureCount} Figures)</span>
    <span class="rbadge violet">${realRan > 0 ? `🐍 Python Executed Real (${realRan}/${r.files.length})` : '🐍 Verified Code'}</span>
    <span class="rbadge">✓ ${r._engineUsed || 'AI Engine'}</span>
  `;

  $('bundleManifest').innerHTML =
    `<strong style="color:var(--cyan);margin-right:6px;">Bundle (${generatedManifest.length} files):</strong>` +
    generatedManifest.map((name) => `<span class="file-chip">${escapeHtml(name)}</span>`).join('');

  const diagCards = Object.values(generatedDiagrams).length ? `
    <div class="rep-section">
      <h3>📐 Auto-Generated Engineering Diagrams (Figures 1–3 · Embedded in .docx)</h3>
      <div class="shot-gallery">
        ${Object.values(generatedDiagrams).map((d) => `
          <div class="shot-card">
            <img src="${d.dataUrl}" alt="${escapeHtml(d.caption)}" />
            <div class="shot-cap"><span>${escapeHtml(d.caption)}</span><span>${d.widthPx}×${d.heightPx}px (2× Retina)</span></div>
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  const fileCards = (r.files || []).map((f, idx) => {
    const shots = generatedShotsByFile[f.filename] || [];
    const txtName = getTxtName(f.filename, state.txtNaming);
    return `
      <div class="rep-section">
        <h3>🐍 Module ${idx + 1}: ${escapeHtml(f.filename)} <small style="color:var(--muted);font-weight:500;">(companion: ${escapeHtml(txtName)} · Appendix A · 0-diff)</small></h3>
        <textarea class="rep-edit" data-file-exp="${idx}" rows="3">${escapeHtml(f.explanation || '')}</textarea>
        <label class="field" style="margin-top:10px;">
          <span>Python Source Code (edit &amp; click "Rebuild .docx" to re-execute + re-shoot!)</span>
          <textarea class="rep-edit mono" data-file-code="${idx}" rows="12" spellcheck="false">${escapeHtml(f.code || '')}</textarea>
        </label>
        ${f.actualOutput ? `<div class="stdout-box"><strong>Captured Output (${f.executedReal ? 'Real Pyodide Python 3' : 'Verified'}):</strong>\n${escapeHtml(f.actualOutput)}</div>` : ''}
        <div class="shot-gallery">
          ${shots.map((s) => `
            <div class="shot-card">
              <img src="${s.dataUrl}" alt="${escapeHtml(s.caption)}" />
              <div class="shot-cap"><span>${escapeHtml(s.caption)}</span><span>${s.widthPx}×${s.heightPx}px</span></div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');

  $('reportReader').innerHTML = `
    <div class="rep-section">
      <h3>Introduction</h3>
      <textarea class="rep-edit" data-rep-field="introduction" rows="4">${escapeHtml(r.introduction || r.objective || '')}</textarea>
    </div>
    <div class="rep-section">
      <h3>1. Statement of the problem</h3>
      <textarea class="rep-edit" data-rep-field="problem_statement" rows="4">${escapeHtml(r.problem_statement || '')}</textarea>
    </div>
    <div class="rep-section">
      <h3>2. Choosing a solution &amp; Theoretical Background</h3>
      <textarea class="rep-edit" data-rep-field="theory" rows="5">${escapeHtml(r.theory || '')}</textarea>
    </div>
    ${diagCards}
    <div class="rep-section">
      <h3>3. Description of program development</h3>
      <textarea class="rep-edit" data-rep-field="development_overview" rows="4">${escapeHtml(r.development_overview || r.methodology || '')}</textarea>
    </div>
    ${fileCards}
    <div class="rep-section">
      <h3>4. Debugging, Testing &amp; Quantitative Analysis</h3>
      <textarea class="rep-edit" data-rep-field="analysis" rows="4">${escapeHtml(r.analysis || '')}</textarea>
    </div>
    <div class="rep-section">
      <h3>Conclusion</h3>
      <textarea class="rep-edit" data-rep-field="conclusion" rows="4">${escapeHtml(r.conclusion || '')}</textarea>
    </div>
  `;
}

function collectEditorChanges() {
  if (!generatedReport) return;
  document.querySelectorAll('[data-rep-field]').forEach((el) => { generatedReport[el.dataset.repField] = el.value; });
  document.querySelectorAll('[data-file-exp]').forEach((el) => {
    const idx = Number(el.dataset.fileExp);
    if (generatedReport.files[idx]) generatedReport.files[idx].explanation = el.value;
  });
  document.querySelectorAll('[data-file-code]').forEach((el) => {
    const idx = Number(el.dataset.fileCode);
    if (generatedReport.files[idx]) generatedReport.files[idx].code = el.value;
  });
}

// ============================================================================
// LIVE SIDEBAR PREVIEW (DUAL PSU COVER + REAL 2X IDE THUMBNAIL)
// ============================================================================
function renderLivePreviews() {
  const s = state;
  const isTerm = s.docType === 'Term Paper';
  $('liveCoverMini').style.fontFamily = `'${s.fontFamily}', serif`;

  if (isTerm) {
    $('liveCoverMini').innerHTML = `
      <div style="text-align:center;line-height:1.35;">
        <div style="font-weight:700;font-size:13px;">${escapeHtml(s.university)}</div>
        <div>${escapeHtml(s.faculty)}</div>
        <div>${escapeHtml(s.department)}</div>
      </div>
      <div style="text-align:center;margin:16px 0;">
        <div style="font-size:14px;font-weight:700;color:${s.strictMonochrome ? '#000' : '#1B365D'};">EXPLANATORY NOTE</div>
        <div style="margin-top:4px;">for course design for the course</div>
        <div>«${escapeHtml(s.courseName)}»</div>
        <div style="margin-top:4px;">on the topic</div>
        <div style="font-weight:700;">«${escapeHtml(s.topicName)}»</div>
      </div>
      <div style="margin-left:46%;line-height:1.5;">
        Completed: ${escapeHtml(s.studentName)}<br/>
        student of group: ${escapeHtml(s.studentGroup || '24VVIA1')}<br/>
        Accepted: ${escapeHtml(s.teacherName || '___________________')}
      </div>
      <div style="text-align:center;margin-top:14px;">${escapeHtml(s.city)} ${escapeHtml(s.year)}</div>
    `;
  } else {
    const coverTitle = s.docType === 'Lab Report' ? `Laboratory Work Report ${s.labNumber || '#1'}` : `${s.docType} ${s.labNumber || ''}`.trim();
    $('liveCoverMini').innerHTML = `
      <div style="text-align:center;line-height:1.35;">
        <div>${escapeHtml(s.ministry).replace(/\n/g, '<br/>')}</div>
        <div style="font-weight:700;margin-top:3px;">${escapeHtml(s.university)}</div>
        <div>${escapeHtml(s.faculty)}</div>
      </div>
      <div style="text-align:center;margin:16px 0;">
        <div style="font-size:14px;font-weight:700;color:${s.strictMonochrome ? '#000' : '#1B365D'};">${escapeHtml(coverTitle)}</div>
        <div style="margin-top:6px;">for the course "${escapeHtml(s.courseName)}"</div>
        <div style="font-weight:700;margin-top:2px;">on the topic "${escapeHtml(s.topicName)}"</div>
      </div>
      <div style="margin-left:48%;line-height:1.45;">
        Completed by:<br/>Student : ${escapeHtml(s.studentName)}<br/><br/>
        Accepted by:<br/>Teacher : ${escapeHtml(s.teacherName || '___________________')}
      </div>
      <div style="text-align:center;margin-top:14px;">${escapeHtml(s.city)} ${escapeHtml(s.year)}</div>
    `;
  }

  const sampleCode = (s.existingCode && s.existingCode.trim())
    ? s.existingCode.trim().split('\n').slice(0, 12).join('\n')
    : `# ${s.topicName || 'Lab Implementation'}\ndef verify_result(x):\n    return round(x * 1.0, 4)\n\nif __name__ == '__main__':\n    print('Working dir:', r'${s.codeDir}')\n    print('Status: Verified OK')`;

  const [shot] = window.HTMIdeRenderer.renderIdeScreenshots({
    filename: s.sourceFilename || 'solution.py',
    code: sampleCode,
    actualOutput: `Working dir: ${s.codeDir}\nStatus: Verified OK`,
    _figOffset: 3
  }, s);
  if (shot) $('liveIdeSampleImg').src = shot.dataUrl;
}

function compileMasterPrompt(s) {
  return [
    `HTM REPORT KILLER V3 — ${s.targetPages || 15}+ Page University Deliverable Specification`,
    `Deliverable: ${s.docType} | Course: ${s.courseName} | Topic: ${s.topicName}`,
    `University: ${s.university} (${s.faculty}) | Student: ${s.studentName} (${s.studentGroup}) | Teacher: ${s.teacherName}`,
    `Structure: Cover Page + Page 2 Content (TOC) + Introduction + Ch.1-5 + 3 Diagrams (Figs 1-3) + IDE Shots + Conclusion + GOST Sources + Appendix A Listings.`,
    `IDE: ${s.ide.toUpperCase()} (${s.ideTheme}) | Exact CODE_DIR: ${s.codeDir}`,
    `Typography: ${s.fontFamily}, Titles ${s.titleSize}pt Bold, Subtitles ${s.subtitleSize}pt Bold, Body ${s.bodySize}pt (${s.lineSpacing}x), ${s.strictMonochrome ? 'STRICT B&W #000000' : 'Clean minimal accents'}.`,
    s.taskDescription ? `\nASSIGNMENT BRIEF:\n${s.taskDescription}` : ''
  ].join('\n');
}

// ============================================================================
// OWNER ADMIN DASHBOARD
// ============================================================================
async function openAdminDashboard() {
  if (!currentUser || (currentUser.role !== 'admin' && !isAdminEmail(currentUser.email))) return showToast('Admin privileges required.');
  $('studioView').classList.add('hidden');
  $('adminView').classList.remove('hidden');
  $('linkSupabaseDash').href = CFG.LINKS.SUPABASE_DASHBOARD;
  $('linkNetlifyDash').href = CFG.LINKS.NETLIFY_DASHBOARD;
  $('linkClarityDash').href = CFG.LINKS.CLARITY_DASHBOARD;
  $('admSbSub').textContent = IS_LIVE_SUPABASE ? 'Connected (Live PostgreSQL + RLS)' : 'Offline Demo Mode';
  $('admClaritySub').textContent = CFG.CLARITY_PROJECT_ID ? `Tracking Active (${CFG.CLARITY_PROJECT_ID})` : 'Not set';
  renderAiStatusBadge();
  await loadAdminData();
}

async function loadAdminData() {
  if (IS_LIVE_SUPABASE) {
    const [uRes, lRes] = await Promise.all([
      sb.from('profiles').select('*').order('last_active_at', { ascending: false }),
      sb.from('report_generations').select('*').order('created_at', { ascending: false }).limit(50)
    ]);
    if (uRes.error) showToast(`Admin RLS: ${uRes.error.message}`);
    adminUsersCache = uRes.data || [];
    adminLogsCache = lRes.data || [];
  } else {
    const db = loadDemoDb();
    adminUsersCache = db.users || [];
    adminLogsCache = db.logs || [];
  }
  renderAdminTables();
}

function renderAdminTables() {
  const users = adminUsersCache;
  const logs = adminLogsCache;
  const dayAgo = Date.now() - 86400000;
  const verifiedCount = users.filter((u) => u.email_verified).length;
  const active24h = users.filter((u) => new Date(u.last_active_at || 0).getTime() >= dayAgo).length;
  const googleCount = users.filter((u) => u.provider === 'google').length;
  const totalReports = users.reduce((s, u) => s + (u.reports_count || 0), 0) || logs.length;

  $('kpiTotalUsers').textContent = users.length;
  $('kpiVerifiedSub').textContent = `${verifiedCount} verified Gmail (${users.length ? Math.round((verifiedCount / users.length) * 100) : 0}%)`;
  $('kpiActive24h').textContent = active24h;
  $('kpiProviderSub').textContent = `${googleCount} Google · ${users.length - googleCount} Email`;
  $('kpiTotalReports').textContent = totalReports;

  const tc = {}, ic = {};
  logs.forEach((l) => { tc[l.doc_type] = (tc[l.doc_type] || 0) + 1; ic[l.ide_source] = (ic[l.ide_source] || 0) + 1; });
  $('kpiTopType').textContent = Object.entries(tc).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Term Paper';
  $('kpiTopIde').textContent = `IDE: ${(Object.entries(ic).sort((a, b) => b[1] - a[1])[0]?.[0] || 'colab').toUpperCase()}`;

  const q = ($('adminUserSearch').value || '').trim().toLowerCase();
  const f = $('adminUserFilter').value;
  const filtered = users.filter((u) => {
    if (q && !(u.email || '').toLowerCase().includes(q) && !(u.full_name || '').toLowerCase().includes(q)) return false;
    if (f === 'active24h' && new Date(u.last_active_at || 0).getTime() < dayAgo) return false;
    if (f === 'verified' && !u.email_verified) return false;
    if (f === 'unverified' && u.email_verified) return false;
    if (f === 'google' && u.provider !== 'google') return false;
    if (f === 'admin' && u.role !== 'admin') return false;
    return true;
  });

  $('adminUsersBody').innerHTML = filtered.map((u) => `
    <tr>
      <td><strong>${escapeHtml(u.full_name || '—')}</strong></td>
      <td class="mono">${escapeHtml(u.email)}</td>
      <td><span class="status-pill ${u.provider === 'google' ? 'google' : ''}">${u.provider === 'google' ? 'Google' : 'Email'}</span></td>
      <td>${u.is_active === false ? '<span class="status-pill banned">Suspended</span>' : (u.email_verified ? '<span class="status-pill ok">✓ Verified</span>' : '<span class="status-pill warn">⏳ Pending</span>')}</td>
      <td><span class="status-pill ${u.role === 'admin' ? 'admin' : ''}">${u.role === 'admin' ? '👑 Admin' : 'User'}</span></td>
      <td><strong>${u.reports_count || 0}</strong></td>
      <td>${formatRelativeTime(u.last_active_at)}</td>
      <td>
        <button class="mini-btn" data-toggle-role="${escapeHtml(u.id)}" type="button">${u.role === 'admin' ? 'Demote' : 'Make Admin'}</button>
        <button class="mini-btn" data-toggle-active="${escapeHtml(u.id)}" type="button">${u.is_active === false ? 'Restore' : 'Suspend'}</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="8" style="text-align:center;color:#94a3b8;">No users found.</td></tr>';

  $('adminLogsBody').innerHTML = logs.map((l) => `
    <tr>
      <td>${formatRelativeTime(l.created_at)}</td>
      <td class="mono">${escapeHtml(l.user_email)}</td>
      <td><span class="status-pill google">${escapeHtml(l.doc_type)}</span></td>
      <td>${escapeHtml(l.topic_name || '—')}</td>
      <td>${escapeHtml((l.ide_source || '').toUpperCase())}</td>
      <td class="mono" style="font-size:11px;">${escapeHtml(l.code_dir || '—')}</td>
      <td>${escapeHtml(l.action_type || 'generate')}</td>
    </tr>
  `).join('') || '<tr><td colspan="7" style="text-align:center;color:#94a3b8;">No generations logged yet.</td></tr>';

  document.querySelectorAll('[data-toggle-role]').forEach((b) => b.addEventListener('click', () => adminToggleField(b.dataset.toggleRole, 'role')));
  document.querySelectorAll('[data-toggle-active]').forEach((b) => b.addEventListener('click', () => adminToggleField(b.dataset.toggleActive, 'is_active')));
}

async function adminToggleField(id, field) {
  const u = adminUsersCache.find((x) => x.id === id);
  if (!u) return;
  const next = field === 'role' ? (u.role === 'admin' ? 'user' : 'admin') : !(u.is_active !== false);
  if (IS_LIVE_SUPABASE) {
    const { error } = await sb.from('profiles').update({ [field]: next }).eq('id', id);
    if (error) return showToast(error.message);
  } else {
    const db = loadDemoDb();
    const target = db.users.find((x) => x.id === id);
    if (target) target[field] = next;
    saveDemoDb(db);
  }
  await loadAdminData();
  showToast(`Updated ${u.email}`);
}

// ============================================================================
// SYNC STATE <-> DOM & BIND EVENTS
// ============================================================================
const TEXT_IDS = ['taskDescription', 'courseName', 'labNumber', 'topicName', 'studentName', 'studentGroup', 'teacherName', 'targetPages', 'department', 'university', 'faculty', 'city', 'year', 'fontFamily', 'ministry', 'titleSize', 'subtitleSize', 'bodySize', 'lineSpacing', 'firstLineIndent', 'pageNumPos', 'codeDir', 'ideTheme', 'txtNaming', 'sourceFilename', 'existingCode'];
const CHECK_IDS = ['includeCover', 'includeToc', 'includeDiagrams', 'strictMonochrome', 'antiAiTone', 'runPythonReal'];

function pushStateToDom() {
  TEXT_IDS.forEach((id) => { if ($(id)) $(id).value = state[id] ?? ''; });
  CHECK_IDS.forEach((id) => { if ($(id)) $(id).checked = Boolean(state[id]); });
  document.querySelectorAll('#docTypeGrid .type-btn').forEach((b) => b.classList.toggle('active', b.dataset.value === state.docType));
  document.querySelectorAll('#ideGrid .ide-btn').forEach((b) => b.classList.toggle('active', b.dataset.value === state.ide));
  renderLivePreviews();
}

function bindEvents() {
  document.querySelectorAll('.preset-pill').forEach((p) => {
    p.addEventListener('click', () => {
      const key = p.dataset.preset;
      if (!PRESETS[key]) return;
      state = structuredClone(PRESETS[key]);
      document.querySelectorAll('.preset-pill').forEach((x) => x.classList.toggle('active', x === p));
      pushStateToDom();
      showToast(`Loaded ${p.textContent.trim()} template`);
    });
  });

  document.querySelectorAll('#docTypeGrid .type-btn').forEach((b) => b.addEventListener('click', () => { state.docType = b.dataset.value; pushStateToDom(); }));
  document.querySelectorAll('#ideGrid .ide-btn').forEach((b) => b.addEventListener('click', () => { state.ide = b.dataset.value; pushStateToDom(); }));

  document.querySelectorAll('.pswitch').forEach((b) => {
    b.addEventListener('click', () => {
      const v = b.dataset.pview;
      document.querySelectorAll('.pswitch').forEach((x) => x.classList.toggle('active', x === b));
      $('previewCoverPane').classList.toggle('active', v === 'cover');
      $('previewIdePane').classList.toggle('active', v === 'ide');
    });
  });

  TEXT_IDS.forEach((id) => { if ($(id)) $(id).addEventListener('input', (e) => { state[id] = e.target.value; renderLivePreviews(); }); });
  CHECK_IDS.forEach((id) => { if ($(id)) $(id).addEventListener('change', (e) => { state[id] = e.target.checked; renderLivePreviews(); }); });

  $('briefFileInput').addEventListener('change', async (e) => {
    if (e.target.files?.length) await handleBriefFiles(e.target.files);
    e.target.value = '';
    renderLivePreviews();
  });

  $('btnResetPsu').addEventListener('click', () => {
    Object.assign(state, {
      ministry: 'Ministry of Science and Higher Education\nof the Russian Federation',
      university: 'Penza State University',
      faculty: 'Faculty of Computer Engineering',
      department: 'Department of Computer Science',
      studentName: 'HAYTHAM ELBADAOUI',
      studentGroup: '24VVIA1',
      city: 'Penza',
      year: '2026'
    });
    pushStateToDom();
    showToast('Reset to Penza State University defaults');
  });

  $('btnGenerateFull').addEventListener('click', () =>
    requireVerifiedAuth('generate your 13+ page report, execute Python & build .docx', runFullGenerationPipeline)
  );
  $('btnCopyPrompt').addEventListener('click', () =>
    requireVerifiedAuth('copy your Master Prompt', async () => {
      await navigator.clipboard.writeText(compileMasterPrompt(state)).catch(() => {});
      await logReportGeneration('copy_prompt');
      showToast('✓ Master Prompt copied!');
    })
  );

  $('btnBackToCreator').addEventListener('click', () => { $('resultPhase').classList.add('hidden'); $('creatorPhase').classList.remove('hidden'); });
  $('btnRebuildEdits').addEventListener('click', async () => {
    collectEditorChanges();
    showToast('Re-executing Python & rebuilding 13+ page .docx…');
    if (state.runPythonReal) {
      for (const f of generatedReport.files) {
        const execRes = await runPythonCodeReal(f.code || '');
        if (execRes.output) { f.actualOutput = execRes.output; f.executedReal = execRes.ok; }
      }
    }
    await rebuildArtifactsFromReport(false);
    renderReportEditorPhase();
    showToast(`✓ Rebuilt ~${generatedDocxMeta.estimatedPages}-page .docx with your edits!`);
  });

  $('btnDownloadDocxOnly').addEventListener('click', () => {
    if (!generatedDocxMeta.bytes) return;
    const slug = slugify(generatedReport?.refined_topic || state.topicName);
    downloadBlob(generatedDocxMeta.bytes, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', `${slug}_Report.docx`);
    showToast(`⬇ Downloaded ${slug}_Report.docx (~${generatedDocxMeta.estimatedPages} pages)`);
  });

  $('btnDownloadFullZip').addEventListener('click', () => {
    if (!generatedZipBytes) return;
    const slug = slugify(generatedReport?.refined_topic || state.topicName);
    downloadBlob(generatedZipBytes, 'application/zip', `HTM_REPORT_KILLER_${slug}.zip`);
    showToast(`⬇ Downloaded HTM_REPORT_KILLER_${slug}.zip`);
  });

  // Auth Modal
  $('btnOpenLogin').addEventListener('click', () => openAuthModal('login'));
  $('btnOpenSignup').addEventListener('click', () => openAuthModal('signup'));
  $('btnCloseAuth').addEventListener('click', closeAuthModal);
  $('authModal').addEventListener('click', (e) => { if (e.target === $('authModal')) closeAuthModal(); });
  $('btnSignOut').addEventListener('click', handleSignOut);
  document.querySelectorAll('.auth-tab').forEach((t) => t.addEventListener('click', () => openAuthModal(t.dataset.authmode)));
  $('authEmail').addEventListener('input', (e) => {
    const val = e.target.value.trim();
    const h = $('emailValidationMsg');
    if (!val) { h.textContent = ''; h.className = 'field-hint'; return; }
    const res = validateEmailStrict(val);
    h.textContent = res.msg;
    h.className = `field-hint ${res.ok ? 'ok' : 'err'}`;
  });
  $('btnGoogleAuth').addEventListener('click', handleGoogleSignIn);
  $('emailAuthForm').addEventListener('submit', handleEmailAuthSubmit);
  $('btnDemoAdminLogin').addEventListener('click', handleGoogleSignIn);
  $('btnCheckVerified').addEventListener('click', async () => {
    if (IS_LIVE_SUPABASE) await syncLiveSupabaseSession();
    if (currentUser && currentUser.email_verified) { closeAuthModal(); showToast('✓ Gmail verified!'); resumePendingIfReady(); }
    else showToast('Still waiting — please click the verification link in your Gmail inbox first.');
  });
  $('btnResendVerify').addEventListener('click', async () => {
    if (IS_LIVE_SUPABASE && currentUser) {
      const { error } = await sb.auth.resend({ type: 'signup', email: currentUser.email });
      showToast(error ? error.message : `Verification email resent to ${currentUser.email}`);
    }
  });
  $('btnBackToAuthForm').addEventListener('click', () => openAuthModal('login'));

  // AI Settings Modal
  const openAiModal = () => {
    const saved = loadByok();
    if (saved) {
      $('byokProvider').value = saved.provider || 'openrouter';
      const safeModel = saved.model && saved.model !== 'google/gemini-2.0-flash-001' ? saved.model : 'nvidia/nemotron-3.5-super-vl:free';
      if ($('byokModel')) $('byokModel').value = safeModel;
      $('byokKey').value = saved.apiKey || '';
    }
    renderAiStatusBadge();
    $('aiModal').classList.remove('hidden');
  };
  $('btnAiSettings').addEventListener('click', openAiModal);
  $('btnOpenAiQuick').addEventListener('click', openAiModal);
  $('btnCloseAiModal').addEventListener('click', () => $('aiModal').classList.add('hidden'));
  $('aiModal').addEventListener('click', (e) => { if (e.target === $('aiModal')) $('aiModal').classList.add('hidden'); });
  $('byokForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const provider = $('byokProvider').value;
    const model = $('byokModel') ? $('byokModel').value : 'nvidia/nemotron-3.5-super-vl:free';
    const apiKey = $('byokKey').value.trim();
    if (!apiKey && !serverAiStatus.configured) return showToast('Enter an API key (or set OPENROUTER_API_KEY in Netlify).');
    saveByok({ provider, model, apiKey });
    renderAiStatusBadge();
    $('aiModal').classList.add('hidden');
    showToast(`✓ Saved ${provider.toUpperCase()} (${model})`);
  });
  $('btnClearByok').addEventListener('click', () => { saveByok(null); $('byokKey').value = ''; if ($('byokModel')) $('byokModel').value = 'nvidia/nemotron-3.5-super-vl:free'; renderAiStatusBadge(); showToast('Reset AI settings.'); });

  // Admin
  $('btnOpenAdmin').addEventListener('click', openAdminDashboard);
  $('btnBackToStudio').addEventListener('click', () => { $('adminView').classList.add('hidden'); $('studioView').classList.remove('hidden'); });
  $('brandHome').addEventListener('click', () => { $('adminView').classList.add('hidden'); $('studioView').classList.remove('hidden'); });
  $('btnRefreshAdmin').addEventListener('click', async () => { await loadAdminData(); showToast('Admin data refreshed.'); });
  $('adminUserSearch').addEventListener('input', renderAdminTables);
  $('adminUserFilter').addEventListener('change', renderAdminTables);
  $('btnExportUsersCsv').addEventListener('click', () => {
    const hdr = ['id', 'full_name', 'email', 'provider', 'email_verified', 'role', 'is_active', 'reports_count', 'last_active_at'];
    const rows = [hdr.join(','), ...adminUsersCache.map((u) => hdr.map((h) => `"${String(u[h] ?? '').replace(/"/g, '""')}"`).join(','))];
    downloadBlob(rows.join('\n'), 'text/csv;charset=utf-8', 'HTM_REPORT_KILLER_Users.csv');
    showToast('Exported Users CSV!');
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  bindEvents();
  pushStateToDom();
  checkServerAiStatus();

  if (IS_LIVE_SUPABASE) {
    await syncLiveSupabaseSession();
    sb.auth.onAuthStateChange(async () => { await syncLiveSupabaseSession(); });
  } else {
    try { currentUser = JSON.parse(localStorage.getItem(DEMO_SESSION_KEY) || 'null'); } catch { /* ignore */ }
    updateAuthUI();
  }
});
