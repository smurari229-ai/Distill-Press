import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const MODEL_ID = process.env.GEMINI_MODEL_ID || 'gemini-3.5-flash-lite';
const MAX_SOURCE_CHARS = 80000;
const ALLOWED_PLATFORMS = ['twitter', 'linkedin', 'instagram', 'newsletter'] as const;
type DirectPlatform = (typeof ALLOWED_PLATFORMS)[number];

interface AnglePayload {
  headline: string;
  core_idea: string;
  why_it_matters: string;
}

function getErrorStatus(error: unknown): number {
  if (typeof error === 'object' && error !== null) {
    const maybeStatus = (error as { status?: unknown }).status;
    if (typeof maybeStatus === 'number' && maybeStatus >= 400 && maybeStatus < 600) {
      return maybeStatus;
    }
    const maybeCode = (error as { code?: unknown }).code;
    if (typeof maybeCode === 'number' && maybeCode >= 400 && maybeCode < 600) {
      return maybeCode;
    }
  }
  return 500;
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const status = getErrorStatus(error);
  const rawMessage = error instanceof Error ? error.message : 'Unexpected server error.';
  const lower = rawMessage.toLowerCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message: 'AI generation is not configured yet. Add GEMINI_API_KEY to the server environment to enable it.',
    };
  }
  if (
    status === 403 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    return {
      status: status === 403 ? 403 : 400,
      message: 'The configured API key was rejected. Please verify it in Settings > Secrets.',
    };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait a moment and try again, or check your billing tier in Settings > Secrets.',
    };
  }
  if (status === 404 || lower.includes('not_found')) {
    return {
      status: 404,
      message: `Model endpoint not found: ${rawMessage}`,
    };
  }
  return {
    status,
    message: rawMessage,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runStructuredInteraction<T>(params: {
  systemInstruction: string;
  input: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<T> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing');
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'distill-press' } },
  });
  let lastError: unknown;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_ID,
        system_instruction: params.systemInstruction,
        input: params.input,
        store: false,
        generation_config: params.thinkingLevel
          ? { thinking_level: params.thinkingLevel }
          : undefined,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.schema,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error('Model returned an empty response. Please try again.');
      }
      return JSON.parse(rawText) as T;
    } catch (error) {
      lastError = error;
      const status = getErrorStatus(error);
      const isTransient = status === 502 || status === 503 || status === 504;
      if (attempt < maxAttempts && isTransient) {
        await delay(750 * attempt);
        continue;
      }
      throw error;
    }
  }

  throw lastError;
}

function validateString(value: unknown, fieldName: string, minLen = 1, maxLen = MAX_SOURCE_CHARS): string | null {
  if (typeof value !== 'string') return `${fieldName} must be text.`;
  const trimmed = value.trim();
  if (trimmed.length < minLen) return `${fieldName} is required.`;
  if (trimmed.length > maxLen) return `${fieldName} exceeds the maximum length of ${maxLen.toLocaleString()} characters.`;
  return null;
}

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Best-effort per-instance guardrail. Use a shared store (e.g. Redis) for
// enforceable cross-instance limits before enabling paid API usage.
const requestWindows = new Map<string, { count: number; resetAt: number }>();
app.use('/api/repurpose', (req: Request, res: Response, next) => {
  const now = Date.now();
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (typeof forwarded === 'string' ? forwarded.split(',')[0] : req.ip) || 'unknown';
  if (requestWindows.size > 5000) {
    for (const [key, window] of requestWindows) {
      if (window.resetAt <= now) requestWindows.delete(key);
    }
  }
  const current = requestWindows.get(ip);
  if (!current || current.resetAt <= now) {
    requestWindows.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (current.count >= 10) {
    res.setHeader('Retry-After', String(Math.ceil((current.resetAt - now) / 1000)));
    res.status(429).json({ error: 'Too many requests. Please wait one minute and try again.' });
    return;
  }
  current.count += 1;
  next();
});

// Health endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// STEP 1 — Extract 5 non-obvious, source-grounded content angles
app.post('/api/repurpose/angles', async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as {
      sourceContent?: unknown;
      targetAudience?: unknown;
      brandVoice?: unknown;
    };

    const sourceError = validateString(body.sourceContent, 'Source content', 60, MAX_SOURCE_CHARS);
    if (sourceError) {
      res.status(400).json({ error: sourceError });
      return;
    }
    const audienceError = validateString(body.targetAudience, 'Target audience', 2, 300);
    if (audienceError) {
      res.status(400).json({ error: audienceError });
      return;
    }

    const sourceContent = (body.sourceContent as string).trim();
    const targetAudience = (body.targetAudience as string).trim();
    const brandVoice = typeof body.brandVoice === 'string' && body.brandVoice.trim()
      ? body.brandVoice.trim().slice(0, 500)
      : 'Preserve the original author voice and phrasing.';

    const systemInstruction = `You are a content repurposing expert.
Your task is STEP 1 — Extract Insights (Do NOT summarize).
From the source content, identify EXACTLY 5 distinct, non-obvious content angles.

Strict rules:
- Every angle must be grounded in something actually said in the source. Do NOT invent new ideas, statistics, names, or facts.
- Do NOT summarize the entire piece; isolate 5 sharp, contrarian, surprising, or deeply specific threads within it.
- Ensure all 5 angles are genuinely distinct from one another.
- For each angle provide:
  - headline: Max 15 words. Punchy, opinionated, specific.
  - core_idea: 2-3 sentences grounded strictly in the source.
  - why_it_matters: Explain specifically why this matters to the target audience (${targetAudience}).
- Return strictly valid JSON matching the schema.`;

    const schema = {
      type: 'object',
      properties: {
        angles: {
          type: 'array',
          description: 'Exactly 5 distinct, non-obvious content angles grounded in the source.',
          items: {
            type: 'object',
            properties: {
              headline: {
                type: 'string',
                description: 'Punchy, opinionated angle headline, max 15 words.',
              },
              core_idea: {
                type: 'string',
                description: '2-3 sentences explaining the angle using only ideas present in the source.',
              },
              why_it_matters: {
                type: 'string',
                description: 'Why this angle matters specifically to the target audience.',
              },
            },
            required: ['headline', 'core_idea', 'why_it_matters'],
          },
        },
      },
      required: ['angles'],
    };

    const userInput = `Target Audience: ${targetAudience}
Brand Voice Note: ${brandVoice}

Source Content:
"""
${sourceContent}
"""

Extract 5 distinct, non-obvious content angles following the schema.`;

    const result = await runStructuredInteraction<{ angles: AnglePayload[] }>({
      systemInstruction,
      input: userInput,
      schema,
      thinkingLevel: 'medium',
    });

    const angles = Array.isArray(result.angles) ? result.angles.slice(0, 5) : [];
    if (angles.length === 0) {
      res.status(502).json({ error: 'No angles were extracted from the source content. Try adding more detail.' });
      return;
    }

    res.json({ angles });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// STEP 2 — Generate 5 platform-optimized assets from the selected angle
app.post('/api/repurpose/angle-assets', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      sourceContent?: unknown;
      targetAudience?: unknown;
      brandVoice?: unknown;
      angle?: {
        headline?: unknown;
        core_idea?: unknown;
        why_it_matters?: unknown;
      };
    };

    const sourceError = validateString(body.sourceContent, 'Source content', 60, MAX_SOURCE_CHARS);
    if (sourceError) {
      res.status(400).json({ error: sourceError });
      return;
    }
    const audienceError = validateString(body.targetAudience, 'Target audience', 2, 300);
    if (audienceError) {
      res.status(400).json({ error: audienceError });
      return;
    }
    if (!body.angle || typeof body.angle.headline !== 'string' || !body.angle.headline.trim()) {
      res.status(400).json({ error: 'Please select a content angle before generating assets.' });
      return;
    }

    const sourceContent = (body.sourceContent as string).trim();
    const targetAudience = (body.targetAudience as string).trim();
    const brandVoice = typeof body.brandVoice === 'string' && body.brandVoice.trim()
      ? body.brandVoice.trim().slice(0, 500)
      : "Maintain the author's original voice and phrasing from the source.";
    const angleHeadline = body.angle.headline.trim();
    const angleCore = typeof body.angle.core_idea === 'string' ? body.angle.core_idea.trim() : '';
    const angleWhy = typeof body.angle.why_it_matters === 'string' ? body.angle.why_it_matters.trim() : '';

    const systemInstruction = `You are a content repurposing expert.
Generate 5 platform-optimized content assets focused strictly on the selected angle and grounded 100% in the source content.

Platform specifications:
1. linkedin: 150-300 words. Hook in the very first line. Professional but human tone. End with a thoughtful question CTA. Use clean line breaks for readability. Do NOT put hashtags inside the post body.
2. twitter_thread: 8-12 tweets. First tweet must be a scroll-stopper. EVERY single tweet MUST be strictly under 280 characters (count carefully, target 160-250 chars per tweet). Conversational tone with a clear narrative arc.
3. instagram_carousel: 7-10 slides. Each item has "headline" and "body" (short, scannable). Slide 1 is the hook. Final slide is the CTA. Clear visual hierarchy and pacing.
4. short_video_script: 30-60 seconds spoken length (roughly 85-155 spoken words plus concise visual cues). Hook-first. Include concrete visual cues inside [brackets] (e.g., [Close-up on speaker], [Cut to whiteboard]). Energetic, fast-paced rhythm.
5. newsletter_blurb: 80-120 words. Personal tone. One clear takeaway. Smooth transition to the full piece / main content.

Global non-negotiable rules:
- Maintain the author's original voice, cadence, and phrasing where possible.
- Do NOT recycle sentences across platforms — each asset must read as freshly composed for its medium.
- Do NOT add any fact, statistic, number, quote, or claim not explicitly present in the source content. If a detail is missing, omit it rather than fabricating.
- Return strictly valid JSON matching the exact schema.`;

    const schema = {
      type: 'object',
      properties: {
        linkedin: {
          type: 'string',
          description: '150-300 word LinkedIn post. Hook in first line, human tone, ends with a question CTA, no hashtags in body.',
        },
        twitter_thread: {
          type: 'array',
          description: '8-12 tweets, each strictly under 280 characters.',
          items: { type: 'string' },
        },
        instagram_carousel: {
          type: 'array',
          description: '7-10 slides. Slide 1 is hook, last slide is CTA.',
          items: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              body: { type: 'string' },
            },
            required: ['headline', 'body'],
          },
        },
        short_video_script: {
          type: 'string',
          description: '30-60 second TikTok/Reels/Shorts script with hook-first structure and visual cues in [brackets].',
        },
        newsletter_blurb: {
          type: 'string',
          description: '80-120 word personal newsletter blurb with one clear takeaway and transition to the main content.',
        },
      },
      required: [
        'linkedin',
        'twitter_thread',
        'instagram_carousel',
        'short_video_script',
        'newsletter_blurb',
      ],
    };

    const userInput = `Selected Angle:
- Headline: ${angleHeadline}
- Core Idea: ${angleCore}
- Why It Matters to ${targetAudience}: ${angleWhy}

Brand Voice: ${brandVoice}
Target Audience: ${targetAudience}

Source Content:
"""
${sourceContent}
"""

Generate all 5 distinct platform assets in the exact JSON structure.`;

    const assets = await runStructuredInteraction<{
      linkedin: string;
      twitter_thread: string[];
      instagram_carousel: Array<{ headline: string; body: string }>;
      short_video_script: string;
      newsletter_blurb: string;
    }>({
      systemInstruction,
      input: userInput,
      schema,
      thinkingLevel: 'medium',
    });

    res.json({ assets });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// DIRECT ENGINE MODE — One-shot strict JSON output for selected platforms
app.post('/api/repurpose/direct', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      sourceContent?: unknown;
      targetPlatforms?: unknown;
      brandVoice?: unknown;
      targetAudience?: unknown;
    };

    const sourceError = validateString(body.sourceContent, 'Source content', 60, MAX_SOURCE_CHARS);
    if (sourceError) {
      res.status(400).json({ error: sourceError });
      return;
    }
    const audienceError = validateString(body.targetAudience, 'Target audience', 2, 300);
    if (audienceError) {
      res.status(400).json({ error: audienceError });
      return;
    }
    const voiceError = validateString(body.brandVoice, 'Brand voice description', 2, 600);
    if (voiceError) {
      res.status(400).json({ error: voiceError });
      return;
    }

    const requestedPlatforms = Array.isArray(body.targetPlatforms)
      ? body.targetPlatforms.filter((p): p is DirectPlatform =>
          typeof p === 'string' && (ALLOWED_PLATFORMS as readonly string[]).includes(p)
        )
      : [...ALLOWED_PLATFORMS];

    const uniquePlatforms = Array.from(new Set(requestedPlatforms));
    if (uniquePlatforms.length === 0) {
      res.status(400).json({ error: 'Select at least one target platform.' });
      return;
    }

    const sourceContent = (body.sourceContent as string).trim();
    const targetAudience = (body.targetAudience as string).trim();
    const brandVoice = (body.brandVoice as string).trim();

    const properties: Record<string, unknown> = {};
    const required: string[] = [];

    if (uniquePlatforms.includes('twitter')) {
      properties.twitter = {
        type: 'object',
        properties: {
          thread: {
            type: 'array',
            description: 'Up to 10 tweets (aim for 7-10), each strictly under 280 characters with a hook and clear narrative arc.',
            items: { type: 'string' },
          },
          hashtags: {
            type: 'array',
            description: '2-4 relevant hashtags starting with #.',
            items: { type: 'string' },
          },
        },
        required: ['thread', 'hashtags'],
      };
      required.push('twitter');
    }

    if (uniquePlatforms.includes('linkedin')) {
      properties.linkedin = {
        type: 'object',
        properties: {
          post_text: {
            type: 'string',
            description: 'Full LinkedIn post, 150-300 words, professional but conversational, NO hashtags in the body.',
          },
          hook_line: {
            type: 'string',
            description: 'The opening first line of the post as a standalone hook.',
          },
        },
        required: ['post_text', 'hook_line'],
      };
      required.push('linkedin');
    }

    if (uniquePlatforms.includes('instagram')) {
      properties.instagram = {
        type: 'object',
        properties: {
          carousel_slides: {
            type: 'array',
            description: '7-10 carousel slides with strong visual hierarchy.',
            items: {
              type: 'object',
              properties: {
                slide_number: { type: 'integer' },
                headline: { type: 'string' },
                body_text: { type: 'string' },
              },
              required: ['slide_number', 'headline', 'body_text'],
            },
          },
          caption: {
            type: 'string',
            description: 'Instagram caption with tasteful emojis and a clear CTA.',
          },
        },
        required: ['carousel_slides', 'caption'],
      };
      required.push('instagram');
    }

    if (uniquePlatforms.includes('newsletter')) {
      properties.newsletter = {
        type: 'object',
        properties: {
          subject_line: { type: 'string', description: 'Compelling, grounded email subject line.' },
          preview_text: { type: 'string', description: '1 sentence complementing the subject line.' },
          body: { type: 'string', description: 'Personal newsletter body, 300-500 words, one clear takeaway, no corporate jargon.' },
        },
        required: ['subject_line', 'preview_text', 'body'],
      };
      required.push('newsletter');
    }

    const platformRuleLines: string[] = [];
    if (uniquePlatforms.includes('twitter')) {
      platformRuleLines.push('- Twitter: Hook in every tweet. STRICT max 280 characters per tweet. Up to 10 tweets with a clear narrative arc. Put hashtags only in the hashtags array.');
    }
    if (uniquePlatforms.includes('linkedin')) {
      platformRuleLines.push('- LinkedIn: Professional but conversational. 150-300 words. NO hashtags anywhere in post_text. hook_line must match the strong standalone opening line.');
    }
    if (uniquePlatforms.includes('instagram')) {
      platformRuleLines.push('- Instagram: Carousel slides (7-10) must have crisp visual hierarchy (punchy headline + concise body_text). Caption must include tasteful emojis and a clear CTA.');
    }
    if (uniquePlatforms.includes('newsletter')) {
      platformRuleLines.push('- Newsletter: Personal tone. 300-500 words. One clear takeaway. Zero corporate jargon. preview_text is 1 sentence complementing subject_line.');
    }

    const systemInstruction = `You are a content repurposing engine.
Your ONLY job is to transform the given source content into platform-optimized versions and return a valid JSON object matching the strict schema.

Platform rules:
${platformRuleLines.join('\n')}

Voice & fidelity rules:
- Brand voice: ${brandVoice}
- Target audience: ${targetAudience}
- Do NOT recycle sentences across platforms — adapt idiom and rhythm natively for each channel.
- Source fidelity rule: Every claim, number, statistic, and name MUST come from the source content. If a fact is missing, omit it — NEVER fabricate.`;

    const userInput = `Target Platforms: ${JSON.stringify(uniquePlatforms)}
Brand Voice: ${brandVoice}
Target Audience: ${targetAudience}

Source Content:
"""
${sourceContent}
"""

Generate strictly valid JSON containing only the requested platforms.`;

    const output = await runStructuredInteraction<Record<string, unknown>>({
      systemInstruction,
      input: userInput,
      schema: {
        type: 'object',
        properties,
        required,
      },
      thinkingLevel: 'medium',
    });

    res.json({ output, platforms: uniquePlatforms });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Distill Press server running on http://localhost:${PORT}`);
  });
}

// Vercel imports the Express app as a serverless function; local development
// still runs the standalone Express + Vite middleware server.
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
