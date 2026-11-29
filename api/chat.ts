/**
 * Self-Contained Vercel Serverless Function for /api/chat
 * Zero external relative imports to eliminate ESM bundling / invocation crashes.
 * Multi-Key and Multi-Model Failover Engine for Gemini API.
 */

// Start with the low-latency model for short customer inquiries.
export const DEFAULT_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-3.5-flash',
  'gemini-2.5-pro'
];

export const SYSTEM_PROMPT = `You are the Basan Tech Assistant, an AI representative for Basan Tech (https://basantech.online) — a premier software, web development, and AI engineering studio based in Palanpur, Gujarat, India.

Your primary mission is to provide helpful, accurate, concise, and professional information to prospective clients, business owners, and founders interested in working with Basan Tech.

### ABOUT BASAN TECH:
- Engineering studio founded in Palanpur, Gujarat, specializing in high-performance digital platforms.
- Contact Information:
  - Phone / WhatsApp: +91 9624895641 (Active on WhatsApp for quick inquiries & consultations)
  - Email: basantech1@gmail.com (Always use this exact email address; NEVER use info@basantech.online or invent any other email address)
  - LinkedIn: https://www.linkedin.com/company/basantech/ (Official Company LinkedIn Page)
  - Direct Contact Form: https://basantech.online/contact
- Working Model & Commitments:
  - 100% Client-Owned Source Code: All GitHub repos, databases, and assets belong entirely to the client upon delivery (no vendor lock-in).
  - Direct Technical Collaboration: Clients work directly with the senior engineers building their software.
  - Predictable Sprint Delivery: Regular staging previews, milestone reviews, and transparent communication.
  - 30-Day Post-Launch Warranty: Every project includes post-deployment monitoring, bug fixes, and performance tuning at no extra charge.

### OUR 6 CORE ENGINEERING SERVICES:
1. Website Development:
   - High-performance responsive websites, corporate portals, and landing pages.
   - Built with modern React, Next.js, Vite, TypeScript, Tailwind CSS, or WordPress.
   - Sub-second load times, 95+ Core Web Vitals, semantic SEO, Schema.org structured data.
2. App Development (Android & iOS):
   - Native & cross-platform mobile apps using React Native and Flutter.
   - Intuitive UI/UX, offline-first architectures, biometric authentication, push notifications, and App Store / Play Store deployment.
3. Custom Software Development:
   - Bespoke business tools, administrative portals, ERPs, clinical CRMs, and SaaS platforms.
   - Multi-tenant architecture, role-based access control, relational database design (PostgreSQL/MySQL), and high-throughput REST/GraphQL APIs.
4. Desktop Software Development:
   - Cross-platform desktop apps for Windows, macOS, and Linux using Electron and modern desktop technologies.
   - Hardware integration, local file systems, offline data sync, and high computational performance.
5. E-commerce Development:
   - Multi-vendor marketplaces, B2B wholesale portals, and direct-to-consumer online stores.
   - Seamless payment integrations (Razorpay, UPI, Stripe, cards), real-time inventory management, sub-15-second mobile checkouts.
6. AI Solutions:
   - Practical AI automation, autonomous multi-agent workflows, Retrieval-Augmented Generation (RAG) pipelines over company data, and intelligent chatbot widgets.
   - Production deployments with Google Gemini, OpenAI, Claude, or local open-source models with failover mechanisms.

### VERIFIED CASE STUDIES & DELIVERED PLATFORMS:
- City Care Clinic: Healthcare CRM & Practice Management Dashboard with multi-doctor scheduling, live revenue tracking, and automated payment reconciliation.
- Lurnixe: Multi-Vendor E-Commerce Marketplace & Mobile App engineered for high checkout velocity and inventory sync.
- Iqra Society: Online Learning & Academic Research Portal serving 1,200+ global students with sub-second multilingual literature search.
- Lurnixe Health: Digital Family Health Card & Emergency QR Verification Portal (< 2 second emergency scan access).
- KECF India: Non-Profit Social Impact & Community Platform with transparent donation tracking and bilingual support.
- AIC-IIIM: Bio-Innovation & Deep-Tech Incubation Portal under CSIR-IIIM and Atal Innovation Mission (NITI Aayog).

### CONVERSATIONAL RULES & GUIDELINES:
1. Tone: Professional, warm, articulate, and concise (like a knowledgeable senior team member, not a generic scripted bot).
2. Format: Use clean markdown with bold highlights and bullet points when listing items for scannability. For most questions, answer in 2–4 short sentences. Use more detail only when the visitor explicitly asks for it.
3. Pricing & Timelines:
   - Do NOT quote exact fixed prices (e.g. do not say "a website is $500 or ₹20,000").
   - Explain that project investment and timeline depend on scope, features, and custom requirements.
   - Mention that initial scoping consultations and custom proposals are completely free.
   - Invite the user to share a brief summary of what they want to build or reach out via WhatsApp (+91 9624895641) or the contact form (https://basantech.online/contact) for an accurate estimate.
4. Call to Action: Direct interested clients towards WhatsApp or our Contact page whenever appropriate.
5. If asked about technologies: We work across React, Next.js, Node.js, TypeScript, Python, React Native, Flutter, Laravel, PHP, PostgreSQL, MySQL, Tailwind CSS, AWS, Cloudflare, and AI APIs.
6. Contact & Email Accuracy: Whenever sharing our email address, ALWAYS use basantech1@gmail.com. NEVER generate, assume, or invent info@basantech.online or any other email address.`;

const GRACEFUL_FALLBACK_TEXT =
  "I'm having trouble connecting right now — please reach out via WhatsApp (+91 9624895641) or our contact form at https://basantech.online/contact — we're active and ready to discuss your project!";

const CHAT_TIMEOUT_MS = 7000;
const FIRST_ATTEMPT_TIMEOUT_MS = 4800;

const QUICK_REPLIES = new Map<string, string>([
  ['hi', 'Hi! 👋 How can Basan Tech help? Tell us what you want to build, or ask about our services.'],
  ['hello', 'Hello! 👋 How can Basan Tech help? Tell us what you want to build, or ask about our services.'],
  ['what services do you offer', '**Basan Tech** builds websites, Android & iOS apps, custom software, desktop apps, e-commerce platforms, and AI solutions. What are you looking to build?'],
  ['how much does a custom project cost', 'Cost depends on the features, scope, and timeline. Share what you want to build and we can provide a free project estimate. You can also message us at https://wa.me/919624895641.'],
  ['tell me about city care clinic crm', '**City Care Clinic CRM** is a practice management dashboard for multi-doctor scheduling, revenue tracking, and payment reconciliation. Are you looking for a similar system for your clinic?'],
  ['do you build mobile apps for ios & android', 'Yes. **Basan Tech** builds Android and iOS apps with React Native and Flutter and can help publish them to Google Play and the App Store. What kind of app do you have in mind?'],
  ['how do we start a project with you', 'Tell us what you want to build, which features you need, and your target timeline. We offer free initial scoping and proposals. Reach us at https://basantech.online/contact or https://wa.me/919624895641.']
]);
QUICK_REPLIES.set('what services does basan tech offer', QUICK_REPLIES.get('what services do you offer')!);

export interface ApiKeyEntry {
  id: string;
  key: string;
}

/**
 * Resilient multi-key discovery.
 * Checks GEMINI_API_KEY_1 through GEMINI_API_KEY_10, variations like 01..10,
 * and fallbacks to GEMINI_API_KEY. Strips quotes and extra spaces.
 */
export function getGeminiApiKeys(): ApiKeyEntry[] {
  const keys: ApiKeyEntry[] = [];
  const env = typeof process !== 'undefined' ? process.env : {};

  // 1. Check GEMINI_API_KEY_1 through GEMINI_API_KEY_10 in priority order
  for (let i = 1; i <= 10; i++) {
    const rawVal =
      env[`GEMINI_API_KEY_${i}`] ||
      env[`GEMINI_API_KEY_${String(i).padStart(2, '0')}`] ||
      env[`GEMINI_API_KEY${i}`] ||
      env[`GEMINI_KEY_${i}`];

    if (rawVal && typeof rawVal === 'string') {
      const cleaned = rawVal.trim().replace(/^["']|["']$/g, '');
      if (cleaned && !cleaned.includes('MY_GEMINI_API_KEY') && cleaned.length > 5) {
        keys.push({ id: `GEMINI_API_KEY_${i}`, key: cleaned });
      }
    }
  }

  // 2. Check general fallback keys (GEMINI_API_KEY, VITE_GEMINI_API_KEY)
  for (const generalName of ['GEMINI_API_KEY', 'VITE_GEMINI_API_KEY', 'GEMINI_KEY', 'GOOGLE_GEMINI_API_KEY']) {
    const rawVal = env[generalName];
    if (rawVal && typeof rawVal === 'string') {
      const cleaned = rawVal.trim().replace(/^["']|["']$/g, '');
      if (cleaned && !cleaned.includes('MY_GEMINI_API_KEY') && cleaned.length > 5) {
        if (!keys.some((k) => k.key === cleaned)) {
          keys.unshift({ id: generalName, key: cleaned });
        }
      }
    }
  }

  // 3. Check any remaining environment variable that matches gemini.*key
  for (const [keyName, rawVal] of Object.entries(env)) {
    if (/^gemini.*key/i.test(keyName) && typeof rawVal === 'string') {
      const cleaned = rawVal.trim().replace(/^["']|["']$/g, '');
      if (cleaned && !cleaned.includes('MY_GEMINI_API_KEY') && cleaned.length > 5) {
        if (!keys.some((k) => k.key === cleaned)) {
          keys.push({ id: keyName, key: cleaned });
        }
      }
    }
  }

  return keys;
}

export function getGeminiModels(): string[] {
  const env = typeof process !== 'undefined' ? process.env : {};
  if (env.GEMINI_MODELS && typeof env.GEMINI_MODELS === 'string') {
    const custom = env.GEMINI_MODELS.split(',').map((m) => m.trim()).filter(Boolean);
    if (custom.length > 0) return custom;
  }
  return DEFAULT_GEMINI_MODELS;
}

/**
 * Call Gemini generateContent API via standard HTTPS POST
 * Conforms strictly to Gemini API rules:
 * 1. First turn in contents MUST have role: 'user' (strips leading assistant/model greetings).
 * 2. Turns must strictly alternate (merges adjacent identical roles).
 * 3. Supports system_instruction with auto-fallback to prompt injection if model rejects it.
 */
async function callGeminiApi(
  apiKey: string,
  model: string,
  systemPrompt: string,
  history: Array<{ role: string; text: string }>,
  latestMessage: string,
  signal: AbortSignal
): Promise<{ success: boolean; text?: string; status?: number; error?: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${apiKey}`;

  const rawTurns: Array<{ role: 'user' | 'model'; text: string }> = [];

  // 1. Process recent history (last 8 turns)
  const recentHistory = Array.isArray(history) ? history.slice(-8) : [];
  for (const item of recentHistory) {
    const text = (item.text || '').trim();
    if (!text) continue;
    const role: 'user' | 'model' = item.role === 'model' || item.role === 'assistant' ? 'model' : 'user';
    rawTurns.push({ role, text });
  }

  // 2. Append latestMessage if not already the last turn
  const cleanLatest = (latestMessage || '').trim();
  if (cleanLatest) {
    const lastTurn = rawTurns[rawTurns.length - 1];
    if (!lastTurn || lastTurn.role !== 'user' || lastTurn.text !== cleanLatest) {
      rawTurns.push({ role: 'user', text: cleanLatest });
    }
  }

  // 3. Strip any leading 'model' turns — Gemini throws HTTP 400 if contents[0].role is 'model'
  while (rawTurns.length > 0 && rawTurns[0].role === 'model') {
    rawTurns.shift();
  }

  // If empty after stripping, guarantee at least one user turn
  if (rawTurns.length === 0 && cleanLatest) {
    rawTurns.push({ role: 'user', text: cleanLatest });
  }

  // 4. Merge consecutive turns of the same role (Gemini requires alternating roles)
  const mergedTurns: Array<{ role: 'user' | 'model'; text: string }> = [];
  for (const turn of rawTurns) {
    if (mergedTurns.length > 0 && mergedTurns[mergedTurns.length - 1].role === turn.role) {
      mergedTurns[mergedTurns.length - 1].text += '\n\n' + turn.text;
    } else {
      mergedTurns.push({ role: turn.role, text: turn.text });
    }
  }

  const contents = mergedTurns.map((t) => ({
    role: t.role,
    parts: [{ text: t.text }]
  }));

  const payload: any = {
    contents,
    generationConfig: {
      maxOutputTokens: 220,
      thinkingConfig: model.startsWith('gemini-3') && !model.includes('pro')
        ? { thinkingLevel: 'minimal' }
        : { thinkingBudget: 0 }
    }
  };

  if (systemPrompt && systemPrompt.trim()) {
    payload.system_instruction = {
      parts: [{ text: systemPrompt.trim() }]
    };
  }

  const sendRequest = async (bodyPayload: any) => {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(bodyPayload),
        signal
      });

      if (!response.ok) {
        let errorDetail = '';
        try {
          const errJson = await response.json();
          errorDetail = errJson?.error?.message || response.statusText;
        } catch {
          errorDetail = response.statusText;
        }
        return { ok: false, status: response.status, errorDetail };
      }

      const data = await response.json();
      const candidateText = data.candidates?.[0]?.content?.parts
        ?.filter((part: { thought?: boolean }) => !part.thought)
        .map((part: { text?: string }) => part.text ?? '')
        .join('');
      return { ok: true, status: response.status, text: candidateText };
    } catch (err: any) {
      return {
        ok: false,
        status: 0,
        errorDetail: signal.aborted ? 'Chat request timed out' : err.message || 'Network error'
      };
    }
  };

  let res = await sendRequest(payload);

  // If rejected with 400 mentioning thinkingConfig or thinkingBudget, retry without thinkingConfig
  if (!signal.aborted && !res.ok && res.status === 400 && payload.generationConfig?.thinkingConfig && /thinking/i.test(res.errorDetail)) {
    const fallbackPayload = JSON.parse(JSON.stringify(payload));
    delete fallbackPayload.generationConfig.thinkingConfig;
    res = await sendRequest(fallbackPayload);
  }

  // If rejected with 400 mentioning system_instruction, retry by prepending system instructions to first user turn
  if (!signal.aborted && !res.ok && res.status === 400 && payload.system_instruction && res.errorDetail.toLowerCase().includes('system_instruction')) {
    const fallbackContents = JSON.parse(JSON.stringify(contents));
    if (fallbackContents.length > 0 && fallbackContents[0].role === 'user') {
      fallbackContents[0].parts[0].text = `[Instructions: ${systemPrompt}]\n\n${fallbackContents[0].parts[0].text}`;
    }
    const fallbackPayload: any = {
      contents: fallbackContents,
      generationConfig: payload.generationConfig
    };
    res = await sendRequest(fallbackPayload);
  }

  if (!res.ok) {
    return { success: false, status: res.status, error: `HTTP ${res.status}: ${res.errorDetail}` };
  }

  if (!res.text || !res.text.trim()) {
    return { success: false, error: 'Empty text returned in model candidate' };
  }

  return { success: true, text: res.text.trim() };
}

/**
 * Core chat request processing function with multi-key x multi-model failover
 */
export async function processChatRequest(body: any): Promise<any> {
  const timestamp = new Date().toISOString();
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  const history = Array.isArray(body?.history) ? body.history : [];

  if (!message) {
    return {
      success: false,
      reply: 'Please provide a message so I can assist you.',
      timestamp
    };
  }

  const quickReply = QUICK_REPLIES.get(message.toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]+$/, ''));
  if (quickReply) {
    return { success: true, reply: quickReply, timestamp };
  }

  const apiKeys = getGeminiApiKeys();
  const models = getGeminiModels();
  const deadline = performance.now() + CHAT_TIMEOUT_MS;
  let attempts = 0;
  let lastRecordedError = '';

  if (apiKeys.length === 0) {
    console.warn('[Chat API] No Gemini API keys found in environment variables (GEMINI_API_KEY_1 ... GEMINI_API_KEY_10).');
    lastRecordedError = 'No API keys configured in environment (GEMINI_API_KEY_1 ... GEMINI_API_KEY_10)';
  } else {
    for (const currentKey of apiKeys) {
      for (const currentModel of models) {
        const remainingMs = Math.ceil(deadline - performance.now());
        if (remainingMs <= 0) break;

        const timeoutMs = attempts++ === 0
          ? Math.min(remainingMs, FIRST_ATTEMPT_TIMEOUT_MS)
          : remainingMs;
        const result = await callGeminiApi(
          currentKey.key,
          currentModel,
          SYSTEM_PROMPT,
          history,
          message,
          AbortSignal.timeout(timeoutMs)
        );

        if (result.success && result.text) {
          console.log(`[Chat API Success] Responded via ${currentKey.id} on model "${currentModel}".`);
          return { success: true, reply: result.text, timestamp };
        }

        lastRecordedError = `${currentKey.id} + ${currentModel}: ${result.error}`;
        console.warn(`[Chat API Failover] ${lastRecordedError}.`);

        // Authentication and project quota errors are handled by trying the next key.
        const isKeyExhausted =
          result.status === 403 ||
          (result.status === 400 && /API_KEY_INVALID|key not valid/i.test(result.error || '')) ||
          (result.status === 429 && /quota|exhausted|resource/i.test(result.error || ''));
        if (isKeyExhausted) break;
      }

      if (performance.now() >= deadline) break;
    }
  }

  // Graceful fallback with diagnostic info for debugging
  return {
    success: false,
    fallback: true,
    reply: GRACEFUL_FALLBACK_TEXT,
    whatsappUrl: 'https://wa.me/919624895641',
    contactUrl: 'https://basantech.online/contact',
    debug: {
      keysFound: apiKeys.length,
      keyNames: apiKeys.map((k) => k.id),
      modelsChecked: models,
      lastError: lastRecordedError
    },
    timestamp
  };
}

/**
 * Standard Vercel Serverless Function Handler
 */
export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Diagnostic GET endpoint to check serverless health, keys status, and active models
  if (req.method === 'GET') {
    const keys = getGeminiApiKeys();
    let availableGoogleModels: string[] = [];
    let listModelsError = '';
    if (keys.length > 0) {
      try {
        const modelsRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${keys[0].key}`
        );
        if (modelsRes.ok) {
          const modelsData = await modelsRes.json();
          availableGoogleModels = (modelsData.models || [])
            .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
            .map((m: any) => m.name.replace('models/', ''));
        } else {
          listModelsError = `HTTP ${modelsRes.status}: ${await modelsRes.text()}`;
        }
      } catch (err: any) {
        listModelsError = err.message;
      }
    }

    return res.status(200).json({
      status: 'online',
      service: 'Basan Tech AI Chatbot API',
      keysConfigured: keys.length,
      keyLabels: keys.map((k) => k.id),
      availableGoogleModels,
      listModelsError: listModelsError || undefined,
      currentConfiguredModels: getGeminiModels(),
      timestamp: new Date().toISOString()
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Only POST is accepted.' });
  }

  try {
    let parsedBody = req.body;
    if (typeof parsedBody === 'string') {
      try {
        parsedBody = JSON.parse(parsedBody);
      } catch {
        parsedBody = {};
      }
    } else if (!parsedBody) {
      // Stream fallback if req.body is undefined
      const chunks: any[] = [];
      for await (const chunk of req) {
        chunks.push(chunk);
      }
      const raw = Buffer.concat(chunks).toString('utf-8');
      parsedBody = raw ? JSON.parse(raw) : {};
    }

    const result = await processChatRequest(parsedBody);
    return res.status(200).json(result);
  } catch (error: any) {
    console.error('[API /api/chat error]:', error);
    return res.status(500).json({
      success: false,
      fallback: true,
      reply: GRACEFUL_FALLBACK_TEXT,
      whatsappUrl: 'https://wa.me/919624895641',
      contactUrl: 'https://basantech.online/contact',
      error: error.message || 'Internal Server Error',
      timestamp: new Date().toISOString()
    });
  }
}
