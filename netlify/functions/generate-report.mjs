// HTM REPORT KILLER V3 — 13+ Page University AI Engine (Netlify Function)
// Trained on Penza State University Lab Reports & 19-Page Term Papers (GOST Standard).
// Zero external npm dependencies (native Node 18+/20+ fetch).
// Supports: GEMINI_API_KEY (free tier!), GROQ_API_KEY (free tier!), OPENAI_API_KEY, OPENROUTER_API_KEY.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8'
};

function jsonRes(statusCode, payload) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(payload) };
}

function detectProvider(preferredModel = '') {
  if (process.env.OPENROUTER_API_KEY) {
    const cleanPref = typeof preferredModel === 'string' && /^[a-z0-9._:/-]{3,90}$/i.test(preferredModel.trim())
      ? preferredModel.trim()
      : '';
    const defaultOrModel = (process.env.OPENROUTER_MODEL || process.env.AI_MODEL || 'nvidia/nemotron-3.5-super-vl:free').trim();
    const chosen = cleanPref && cleanPref !== 'google/gemini-2.0-flash-001' ? cleanPref : defaultOrModel;
    return {
      provider: 'openrouter',
      apiKey: process.env.OPENROUTER_API_KEY.trim(),
      model: chosen === 'google/gemini-2.0-flash-001' ? 'nvidia/nemotron-3.5-super-vl:free' : chosen
    };
  }
  if (process.env.GEMINI_API_KEY) {
    return { provider: 'gemini', apiKey: process.env.GEMINI_API_KEY.trim(), model: (process.env.AI_MODEL || 'gemini-2.5-flash').trim() };
  }
  if (process.env.GROQ_API_KEY) {
    return { provider: 'groq', apiKey: process.env.GROQ_API_KEY.trim(), model: (process.env.AI_MODEL || 'llama-3.3-70b-versatile').trim() };
  }
  if (process.env.OPENAI_API_KEY) {
    return { provider: 'openai', apiKey: process.env.OPENAI_API_KEY.trim(), model: (process.env.AI_MODEL || 'gpt-4o-mini').trim() };
  }
  return null;
}

async function verifySupabaseJwt(authHeader) {
  const supabaseUrl = (process.env.SUPABASE_URL || 'https://zglbufesmfzkexqxdigw.supabase.co').replace(/\/$/, '');
  const supabaseKey = process.env.SUPABASE_ANON_KEY || 'sb_publishable_XPfhKuv8YIZnEwcclgOizQ_5GiW5Zel';
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, error: 'Missing Authorization Bearer token. Please sign in first.' };
  }
  const token = authHeader.slice(7).trim();
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: supabaseKey }
    });
    if (!res.ok) return { ok: false, error: 'Invalid or expired session. Please log in again.' };
    const user = await res.json();
    const verified = Boolean(user.email_confirmed_at || user.confirmed_at || user.app_metadata?.provider === 'google');
    if (!verified) return { ok: false, error: 'Your Gmail is not verified yet.' };
    return { ok: true, user };
  } catch (err) {
    return { ok: false, error: `Auth check failed: ${err.message}` };
  }
}

function buildSystemPrompt(cfg) {
  const minPages = Number(cfg.targetPages) || 15;
  const toneRules = cfg.antiAiTone
    ? 'Write in grounded, clear, natural university engineering student prose (Penza State University / GOST style). NEVER use AI cliches ("delve", "tapestry", "in today\'s rapidly evolving landscape", "it is worth noting", "paramount", "holistic", "seamless", em-dash spam, or marketing buzzwords). Write concise, factual, technically rigorous paragraphs.'
    : 'Write in formal academic engineering prose.';

  return `You are an expert Penza State University computer science and engineering technical writer generating a FULL, submission-ready ${minPages}+ page ${cfg.docType || 'Lab Report'}.

CRITICAL QUALITY & DEPTH STANDARDS (MUST HIT AT LEAST ${minPages} PRINTED A4 PAGES):
1. ${toneRules}
2. Output ONLY valid JSON matching the exact schema below — zero markdown fences, zero text outside JSON.
3. DEPTH REQUIREMENT: Do NOT write thin 2-sentence summaries! Every narrative section MUST contain thorough, detailed, multi-paragraph academic prose (target ~2,800–4,200 total words across all chapters + complete runnable Python source listings + detailed diagram component explanations + comprehensive test cases + GOST references), matching the depth of a 15–19 page university course project / term paper!
4. PYTHON CODE REQUIREMENT: Every item in "files" MUST be 100% self-contained, syntactically valid Python 3 (lines <= 84 chars), runnable directly in standard Python 3 (stdlib, math, heapq, collections, statistics, json, abc, dataclasses, numpy, pandas, scikit-learn ONLY — NEVER load missing local files; define realistic datasets inline!). Include clear, structured print() verification outputs showing input, intermediate states, and final results. Produce 2 cohesive Python scripts (or 1 comprehensive 70–110 line script if appropriate for the task).
5. DIAGRAM & FLOWCHART SPECS: Provide exact topic-specific labels for Figure 1 (system_diagram_steps), Figure 2 (block_diagram_steps), and Figure 3 (flowchart_spec), PLUS thorough block-by-block explanations (system_diagram_explanation, block_diagram_explanation, flowchart_explanation) just like a real Penza State University Explanatory Note!
6. GOST BIBLIOGRAPHY: Format references as real numbered academic sources with authors, titles, publishers/URLs, and access dates (date of access: 28.11.2026).

RETURN ONLY THIS EXACT JSON SCHEMA:
{
  "refined_topic": "string",
  "introduction": "2-3 thorough paragraphs introducing the problem domain, engineering relevance, and project objective",
  "intro_skills": ["5 specific engineering/programming skills strengthened"],
  "problem_statement": "2 detailed paragraphs formulating the technical task, inputs, outputs, and constraints",
  "functional_requirements": ["6-8 concrete numbered functional requirements"],
  "technical_requirements": ["4-5 concrete technical/language/environment constraints"],
  "solution_choice": "2 detailed paragraphs justifying the chosen algorithm, data structures, and design architecture over alternatives",
  "theory": "3-4 thorough paragraphs covering formal definitions, mathematical notation, complexity (time & space), and key theoretical properties",
  "system_modules": ["5-6 named software modules with short purpose descriptions"],
  "system_diagram_steps": [
    { "title": "Block 1 Title", "sub": "Short technical subtitle" }
  ],
  "system_diagram_explanation": [
    { "block": "Block 1 Title", "detail": "Detailed paragraph explaining shape type (input/processing/output rectangle), data format, and responsibility" }
  ],
  "development_overview": "2-3 detailed paragraphs describing implementation language (Python 3), IDE environment, directory layout, and modular design decisions",
  "block_diagram_steps": ["5-6 sequential program block labels between BEGIN and END"],
  "block_diagram_explanation": [
    { "block": "Block label", "detail": "Paragraph explaining inputs, operations, and state transitions of this block" }
  ],
  "flowchart_spec": {
    "input_step": "string",
    "init_phase_title": "Initialization phase",
    "init_prep": "string",
    "init_condition": "short yes/no condition?",
    "init_yes": "string",
    "init_no": "string",
    "core_phase_title": "Core computation phase",
    "core_step": "string",
    "core_condition": "short yes/no condition?",
    "core_yes": "string",
    "core_loop_note": "string",
    "output_step": "string"
  },
  "flowchart_explanation": [
    { "phase": "Phase 1 -- Initialization and Validation", "detail": "2 paragraphs detailing every block, decision diamond branch, and invariant" },
    { "phase": "Phase 2 -- Core Computation Loop", "detail": "2 paragraphs detailing iteration bounds, conditional updates, termination, and Big-O complexity" },
    { "phase": "Phase 3 -- Output Formatting and Verification", "detail": "1-2 paragraphs describing result reconstruction and console output" }
  ],
  "files": [
    {
      "filename": "task1.py",
      "title": "Module Title",
      "explanation": "2 paragraphs explaining classes/functions, edge-case handling, and verification prints",
      "code": "complete runnable Python 3 script (50-100 lines, inline test data, clear print output)",
      "expected_output": "realistic stdout"
    }
  ],
  "testing_description": "2 paragraphs describing debugging workflow, test harness design, and boundary verification",
  "test_cases": [
    { "name": "Test 1", "input": "concrete input", "expected": "concrete expected output", "status": "PASS" }
  ],
  "testing_methods": ["4-5 concrete debugging & verification techniques used"],
  "results_table": {
    "caption": "Table 2. Quantitative verification and complexity metrics.",
    "headers": ["Metric / Case", "Input", "Observed Output", "Expected", "Status"],
    "rows": [["...", "...", "...", "...", "PASS"]]
  },
  "analysis": "2-3 thorough paragraphs interpreting observed outputs, performance behavior, and correctness",
  "program_description": "2-3 paragraphs explaining step-by-step runtime behavior when executed in the user's working directory",
  "program_capabilities": ["4-6 concrete supported features"],
  "control_questions": [
    { "q": "Specific exam/control question", "a": "Substantive 1-paragraph technical answer" }
  ],
  "conclusion": "2 paragraphs summarizing concrete technical outcomes and verified requirements",
  "future_improvements": ["4 realistic technical extensions"],
  "references": ["4-6 GOST-formatted references with access date 28.11.2026"]
}`;
}

function buildUserPrompt(cfg) {
  const parts = [
    `Deliverable Type: ${cfg.docType || 'Lab Report'}`,
    `Target Length: At least ${cfg.targetPages || 15} formatted A4 pages`,
    `Course: ${cfg.courseName || 'Computer Science'}`,
    `Topic: ${cfg.topicName || 'Academic Assignment'}`,
    `Report / Project #: ${cfg.labNumber || '#1'}`,
    `University: ${cfg.university || 'Penza State University'} — ${cfg.faculty || 'Faculty of Computer Engineering'}`,
    `IDE Environment: ${cfg.ide || 'colab'} (${cfg.ideTheme || 'dark'})`,
    `Working Directory CODE_DIR: ${cfg.codeDir || 'F:\\haytham\\REPORTS'}`
  ];

  if (cfg.taskDescription && cfg.taskDescription.trim()) {
    parts.push(`\nASSIGNMENT / LECTURE / PDF CONTENT UPLOADED BY STUDENT:\n${cfg.taskDescription.trim().slice(0, 28000)}`);
  } else {
    parts.push(`\nGenerate a complete, deeply detailed ${cfg.targetPages || 15}+ page university ${cfg.docType || 'Lab Report'} for Course "${cfg.courseName}" and Topic "${cfg.topicName}" with multiple runnable Python scripts, realistic datasets, 3 technical diagrams, comprehensive test cases, and GOST bibliography.`);
  }

  if (cfg.existingCode && cfg.existingCode.trim()) {
    parts.push(`\nEXISTING SOURCE CODE PROVIDED BY STUDENT (${cfg.sourceFilename || 'main.py'}) — include, preserve accurately, and document thoroughly:\n\`\`\`python\n${cfg.existingCode.trim().slice(0, 14000)}\n\`\`\``);
  }
  return parts.join('\n');
}

function extractJsonObject(rawText) {
  const cleaned = String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
  try { return JSON.parse(cleaned); } catch {
    const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) return JSON.parse(fenced[1].trim());
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error('AI response did not contain valid JSON.');
  }
}

async function callProvider(prov, systemPrompt, userPrompt) {
  if (prov.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(prov.model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': prov.apiKey
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.45, maxOutputTokens: 8192, responseMimeType: 'application/json' }
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || `Gemini HTTP ${res.status}`);
    return extractJsonObject(data.candidates?.[0]?.content?.parts?.[0]?.text || '');
  }

  if (prov.provider === 'openrouter') {
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${prov.apiKey}`,
      'HTTP-Referer': 'https://htm-report-killer.netlify.app',
      'X-Title': 'HTM REPORT KILLER'
    };
    const modelsToTry = [prov.model];
    if (prov.model !== 'openrouter/free') modelsToTry.push('openrouter/free');

    let lastErr = 'OpenRouter request failed';
    for (const modelId of modelsToTry) {
      const payload = {
        model: modelId,
        temperature: 0.45,
        max_tokens: 8192,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      };
      if (!modelId.includes(':free') && modelId !== 'openrouter/free') {
        payload.response_format = { type: 'json_object' };
      }
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.choices?.[0]?.message?.content) {
        try {
          return {
            report: extractJsonObject(data.choices[0].message.content),
            usedModel: data.model || modelId
          };
        } catch (parseErr) {
          lastErr = `Model ${modelId} returned non-JSON output (${parseErr.message})`;
          continue;
        }
      }
      lastErr = data.error?.message || `OpenRouter HTTP ${res.status} (${modelId})`;
    }
    throw new Error(lastErr);
  }

  const endpointMap = {
    groq: 'https://api.groq.com/openai/v1/chat/completions',
    openai: 'https://api.openai.com/openai/v1/chat/completions'
  };
  const res = await fetch(endpointMap[prov.provider], {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${prov.apiKey}` },
    body: JSON.stringify({
      model: prov.model,
      temperature: 0.45,
      max_tokens: 7500,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `${prov.provider} HTTP ${res.status}`);
  return { report: extractJsonObject(data.choices?.[0]?.message?.content || ''), usedModel: prov.model };
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: CORS_HEADERS, body: '' };

  if (event.httpMethod === 'GET') {
    const prov = detectProvider();
    return jsonRes(200, { ok: true, configured: Boolean(prov), provider: prov?.provider || null, model: prov?.model || null });
  }
  if (event.httpMethod !== 'POST') return jsonRes(405, { error: 'Method not allowed' });

  const auth = await verifySupabaseJwt(event.headers?.authorization || event.headers?.Authorization);
  if (!auth.ok) return jsonRes(401, { error: auth.error });

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return jsonRes(400, { error: 'Invalid JSON body.' }); }

  const prov = detectProvider(body.preferredModel || '');
  if (!prov) {
    return jsonRes(503, { error: 'AI API key not configured on Netlify yet. Add OPENROUTER_API_KEY in Netlify Keys & Secrets.', code: 'NO_SERVER_AI_KEY' });
  }

  try {
    const result = await callProvider(prov, buildSystemPrompt(body), buildUserPrompt(body));
    const report = result.report || result;
    const usedModel = result.usedModel || prov.model;
    return jsonRes(200, { ok: true, provider: prov.provider, model: usedModel, report });
  } catch (err) {
    return jsonRes(502, { error: `AI Generation failed (${prov.provider}): ${err.message}` });
  }
}
