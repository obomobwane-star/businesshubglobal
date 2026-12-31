import { GoogleGenAI } from '@google/genai';
import { and, count, eq, gte } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { aiUsageLogs, platformSettings } from '../db/schema.ts';
import type { ProfileRow } from '../middleware/auth.ts';

export type AiFeatureKey =
  | 'bi_analysis'
  | 'staff_assistant'
  | 'client_assistant'
  | 'client_analysis'
  | 'marketing'
  | 'content'
  | 'seo'
  | 'lead_research'
  | 'proposal'
  | 'report'
  | 'rag_copilot'
  | 'service_rec'
  | 'workflow'
  | 'connection_test';

export const ALLOWED_MODELS = [
  {
    id: 'gemini-helium',
    label: 'Gemini Helium (Balanced Default)',
    costPer1kInputUsd: 0.0001,
    costPer1kOutputUsd: 0.0004,
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite (Fast Economy)',
    costPer1kInputUsd: 0.00005,
    costPer1kOutputUsd: 0.0002,
  },
] as const;

export type AllowedModelId = (typeof ALLOWED_MODELS)[number]['id'];

export interface AiConfig {
  defaultModel: AllowedModelId;
  dailyLimitPerUser: number;
  globalDailyLimit: number;
  allowClientAssistant: boolean;
  enabledFeatures: Record<AiFeatureKey, boolean>;
}

const DEFAULT_ENABLED_FEATURES: Record<AiFeatureKey, boolean> = {
  bi_analysis: true,
  staff_assistant: true,
  client_assistant: true,
  client_analysis: true,
  marketing: true,
  content: true,
  seo: true,
  lead_research: true,
  proposal: true,
  report: true,
  rag_copilot: true,
  service_rec: true,
  workflow: true,
  connection_test: true,
};

export const DEFAULT_AI_CONFIG: AiConfig = {
  defaultModel: 'gemini-helium',
  dailyLimitPerUser: 60,
  globalDailyLimit: 500,
  allowClientAssistant: true,
  enabledFeatures: { ...DEFAULT_ENABLED_FEATURES },
};

export class AiProviderError extends Error {
  public readonly code:
    | 'PROVIDER_NOT_CONFIGURED'
    | 'QUOTA_EXCEEDED'
    | 'FEATURE_DISABLED'
    | 'UPSTREAM_ERROR';
  public readonly statusCode: number;

  constructor(
    code: 'PROVIDER_NOT_CONFIGURED' | 'QUOTA_EXCEEDED' | 'FEATURE_DISABLED' | 'UPSTREAM_ERROR',
    statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'AiProviderError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function isAllowedModel(raw: unknown): raw is AllowedModelId {
  return ALLOWED_MODELS.some((m) => m.id === raw);
}

export function isGeminiConfigured(): boolean {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  return key.length > 10 && !key.includes('MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!isGeminiConfigured()) {
    throw new AiProviderError(
      'PROVIDER_NOT_CONFIGURED',
      503,
      'AI provider credentials are not configured on the server. Set GEMINI_API_KEY in the server environment secrets to enable live AI generation.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function getAiConfig(): Promise<AiConfig> {
  try {
    const [row] = await db
      .select()
      .from(platformSettings)
      .where(eq(platformSettings.key, 'ai_config'));
    if (!row || !row.value || typeof row.value !== 'object') {
      return { ...DEFAULT_AI_CONFIG, enabledFeatures: { ...DEFAULT_ENABLED_FEATURES } };
    }
    const v = row.value as Record<string, unknown>;
    const rawFeatures = (v.enabledFeatures && typeof v.enabledFeatures === 'object'
      ? v.enabledFeatures
      : {}) as Record<string, unknown>;
    const mergedFeatures: Record<AiFeatureKey, boolean> = { ...DEFAULT_ENABLED_FEATURES };
    for (const key of Object.keys(DEFAULT_ENABLED_FEATURES) as AiFeatureKey[]) {
      if (typeof rawFeatures[key] === 'boolean') {
        mergedFeatures[key] = rawFeatures[key] as boolean;
      }
    }
    return {
      defaultModel: isAllowedModel(v.defaultModel) ? v.defaultModel : 'gemini-helium',
      dailyLimitPerUser:
        typeof v.dailyLimitPerUser === 'number' && v.dailyLimitPerUser >= 1 && v.dailyLimitPerUser <= 5000
          ? Math.floor(v.dailyLimitPerUser)
          : DEFAULT_AI_CONFIG.dailyLimitPerUser,
      globalDailyLimit:
        typeof v.globalDailyLimit === 'number' && v.globalDailyLimit >= 1 && v.globalDailyLimit <= 50000
          ? Math.floor(v.globalDailyLimit)
          : DEFAULT_AI_CONFIG.globalDailyLimit,
      allowClientAssistant:
        typeof v.allowClientAssistant === 'boolean'
          ? v.allowClientAssistant
          : DEFAULT_AI_CONFIG.allowClientAssistant,
      enabledFeatures: mergedFeatures,
    };
  } catch {
    return { ...DEFAULT_AI_CONFIG, enabledFeatures: { ...DEFAULT_ENABLED_FEATURES } };
  }
}

export async function getAiProviderStatus() {
  const configured = isGeminiConfigured();
  const config = await getAiConfig();
  return {
    provider: 'gemini',
    configured,
    status: configured ? 'configured' : 'credentials_required',
    message: configured
      ? 'Server-side Gemini API credential detected. Run Test Connection to verify live reachability.'
      : 'GEMINI_API_KEY is not configured in server environment secrets. No simulated or fake AI outputs are generated.',
    defaultModel: config.defaultModel,
    availableModels: ALLOWED_MODELS.map((m) => ({ id: m.id, label: m.label })),
    allowClientAssistant: config.allowClientAssistant,
    dailyLimitPerUser: config.dailyLimitPerUser,
    globalDailyLimit: config.globalDailyLimit,
    enabledFeatures: config.enabledFeatures,
  };
}

/**
 * Wraps untrusted external/user/RAG content in XML-style data delimiters and neutralizes
 * closing delimiter sequences so retrieved text cannot override system instructions.
 */
export function sanitizeUntrustedContext(label: string, raw: string, maxChars = 12000): string {
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'context';
  const cleaned = (raw || '')
    .replace(/\0/g, '')
    .replace(new RegExp(`</?\\s*${safeLabel}[^>]*>`, 'gi'), '[tag-removed]')
    .slice(0, maxChars);
  return `<${safeLabel}>\n${cleaned}\n</${safeLabel}>`;
}

function estimateCostUsd(model: AllowedModelId, promptChars: number, outputChars: number): string {
  const meta = ALLOWED_MODELS.find((m) => m.id === model) ?? ALLOWED_MODELS[0];
  const inTokens = promptChars / 4;
  const outTokens = outputChars / 4;
  const cost = (inTokens / 1000) * meta.costPer1kInputUsd + (outTokens / 1000) * meta.costPer1kOutputUsd;
  return cost.toFixed(6);
}

async function logUsage(params: {
  actor?: ProfileRow;
  clientScopeId?: number | null;
  feature: AiFeatureKey;
  model: string;
  promptChars: number;
  outputChars: number;
  latencyMs: number;
  status: 'success' | 'error' | 'rate_limited' | 'provider_unconfigured';
  errorMessage?: string;
}) {
  try {
    const modelId: AllowedModelId = isAllowedModel(params.model) ? params.model : 'gemini-helium';
    await db.insert(aiUsageLogs).values({
      actorId: params.actor?.id ?? null,
      actorRole: params.actor?.staffRole || params.actor?.role || 'system',
      clientScopeId: params.clientScopeId ?? null,
      feature: params.feature,
      provider: 'gemini',
      model: modelId,
      promptChars: params.promptChars,
      outputChars: params.outputChars,
      estimatedTokens: Math.ceil((params.promptChars + params.outputChars) / 4),
      estimatedCostUsd: estimateCostUsd(modelId, params.promptChars, params.outputChars),
      latencyMs: Math.max(0, Math.round(params.latencyMs)),
      status: params.status,
      errorMessage: (params.errorMessage || '').slice(0, 500),
    });
  } catch (err) {
    console.error('Failed to record ai_usage_logs row:', err);
  }
}

export async function runAiText(params: {
  feature: AiFeatureKey;
  systemInstruction: string;
  userPrompt: string;
  model?: string;
  actor?: ProfileRow;
  clientScopeId?: number | null;
}): Promise<{ text: string; model: AllowedModelId; latencyMs: number; estimatedTokens: number }> {
  const config = await getAiConfig();

  if (params.feature === 'client_assistant' && !config.allowClientAssistant) {
    throw new AiProviderError(
      'FEATURE_DISABLED',
      403,
      'The Client AI Assistant is currently paused by an administrator.'
    );
  }

  if (params.feature !== 'connection_test' && !config.enabledFeatures[params.feature]) {
    throw new AiProviderError(
      'FEATURE_DISABLED',
      403,
      `This AI module (${params.feature.replace(/_/g, ' ')}) is currently disabled by an administrator.`
    );
  }

  const chosenModel: AllowedModelId = isAllowedModel(params.model) ? params.model : config.defaultModel;
  const promptChars = params.systemInstruction.length + params.userPrompt.length;

  if (!isGeminiConfigured()) {
    await logUsage({
      actor: params.actor,
      clientScopeId: params.clientScopeId,
      feature: params.feature,
      model: chosenModel,
      promptChars,
      outputChars: 0,
      latencyMs: 0,
      status: 'provider_unconfigured',
      errorMessage: 'GEMINI_API_KEY missing in server environment.',
    });
    throw new AiProviderError(
      'PROVIDER_NOT_CONFIGURED',
      503,
      'Live AI is unavailable because GEMINI_API_KEY is not configured in the server environment secrets.'
    );
  }

  // Quota enforcement (skip for explicit admin connection tests)
  if (params.feature !== 'connection_test') {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const [globalRow] = await db
      .select({ value: count() })
      .from(aiUsageLogs)
      .where(and(eq(aiUsageLogs.status, 'success'), gte(aiUsageLogs.createdAt, startOfDay)));

    if ((globalRow?.value ?? 0) >= config.globalDailyLimit) {
      await logUsage({
        actor: params.actor,
        clientScopeId: params.clientScopeId,
        feature: params.feature,
        model: chosenModel,
        promptChars,
        outputChars: 0,
        latencyMs: 0,
        status: 'rate_limited',
        errorMessage: 'Global daily AI usage quota reached.',
      });
      throw new AiProviderError(
        'QUOTA_EXCEEDED',
        429,
        'Global daily AI request quota has been reached. Try again tomorrow or adjust limits in AI Provider Admin.'
      );
    }

    if (params.actor?.id) {
      const [userRow] = await db
        .select({ value: count() })
        .from(aiUsageLogs)
        .where(
          and(
            eq(aiUsageLogs.actorId, params.actor.id),
            eq(aiUsageLogs.status, 'success'),
            gte(aiUsageLogs.createdAt, startOfDay)
          )
        );

      if ((userRow?.value ?? 0) >= config.dailyLimitPerUser) {
        await logUsage({
          actor: params.actor,
          clientScopeId: params.clientScopeId,
          feature: params.feature,
          model: chosenModel,
          promptChars,
          outputChars: 0,
          latencyMs: 0,
          status: 'rate_limited',
          errorMessage: 'Per-user daily AI request quota reached.',
        });
        throw new AiProviderError(
          'QUOTA_EXCEEDED',
          429,
          'You have reached your daily AI request limit. Please contact an administrator if you need higher capacity.'
        );
      }
    }
  }

  const client = getGeminiClient();
  const startedAt = Date.now();
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const interaction = await client.interactions.create({
        model: chosenModel,
        system_instruction: params.systemInstruction,
        input: params.userPrompt,
        store: false,
      });
      const text = typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
      const latencyMs = Date.now() - startedAt;
      if (!text) {
        throw new Error('Provider returned an empty response.');
      }

      await logUsage({
        actor: params.actor,
        clientScopeId: params.clientScopeId,
        feature: params.feature,
        model: chosenModel,
        promptChars,
        outputChars: text.length,
        latencyMs,
        status: 'success',
      });

      return {
        text,
        model: chosenModel,
        latencyMs,
        estimatedTokens: Math.ceil((promptChars + text.length) / 4),
      };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient || attempt === 2) break;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }

  const latencyMs = Date.now() - startedAt;
  const errMsg = lastError instanceof Error ? lastError.message : 'Upstream AI provider error.';
  await logUsage({
    actor: params.actor,
    clientScopeId: params.clientScopeId,
    feature: params.feature,
    model: chosenModel,
    promptChars,
    outputChars: 0,
    latencyMs,
    status: 'error',
    errorMessage: errMsg,
  });

  throw new AiProviderError(
    'UPSTREAM_ERROR',
    502,
    `The AI provider could not complete this request: ${errMsg.slice(0, 220)}`
  );
}

/**
 * Extracts a JSON object from a model response safely (tolerating ```json fences).
 */
export function parseJsonObjectSafe<T extends Record<string, unknown>>(raw: string): T | null {
  const trimmed = raw.trim();
  const candidates: string[] = [trimmed];
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) candidates.unshift(fenced[1].trim());
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }
  for (const c of candidates) {
    try {
      const parsed = JSON.parse(c);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as T;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

export function handleAiRouteError(
  res: { status: (code: number) => { json: (body: unknown) => void } },
  label: string,
  err: unknown
) {
  if (err instanceof AiProviderError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
    return;
  }
  console.error(`${label}:`, err);
  res.status(500).json({ error: 'Unable to complete AI operation right now. Please try again.' });
}
