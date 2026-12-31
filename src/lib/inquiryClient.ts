import type { InquiryPayload, InquiryRecord } from '../types';
import { resolveApiUrl } from './apiConfig';

export interface InquiryApiResult {
  ok: boolean;
  record?: InquiryRecord;
  message: string;
  fieldErrors?: Record<string, string>;
  mode?: 'database_persisted' | 'postgresql_persisted' | 'preview_server_queue';
}

/**
 * Public inquiry submission client persisted to Cloud SQL PostgreSQL via Express.
 */
export async function submitInquiry(payload: InquiryPayload): Promise<InquiryApiResult> {
  try {
    const response = await fetch(resolveApiUrl('/api/inquiries'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BusinessHubWeb',
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json()) as Partial<InquiryApiResult>;

    if (!response.ok) {
      return {
        ok: false,
        message: data.message || 'Please review the highlighted fields and try again.',
        fieldErrors: data.fieldErrors,
      };
    }

    if (!data.record) {
      return {
        ok: false,
        message: 'Unexpected response from the intake service. Please try again.',
      };
    }

    return {
      ok: true,
      record: data.record,
      message: data.message || 'Inquiry saved to the BusinessHub database.',
      mode: data.mode || 'postgresql_persisted',
    };
  } catch {
    return {
      ok: false,
      message:
        'Could not reach the intake server right now. Check your connection or use the WhatsApp inquiry option below.',
    };
  }
}
