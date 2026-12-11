/**
 * Report submission with real XMLHttpRequest upload progress.
 * Success is ONLY reported after the server responds 2xx with a saved report.
 */
import { env } from '../lib/env';

export interface SubmitReportResult {
  id: string;
  ai_analysis?: {
    category: string;
    confidence: number;
    severity: string;
    priority_score: number;
    description?: string;
    suggested_action?: string;
    requires_human_review?: boolean;
  } | null;
}

export interface SubmitReportInput {
  imageUri: string;
  imageMimeType?: string;
  description: string;
  latitude?: number;
  longitude?: number;
  token: string;
  /** 0..1 progress callback (fires on the JS thread). */
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

function guessMime(uri: string): string {
  const lower = uri.split('?')[0].toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export function submitReport({
  imageUri,
  imageMimeType,
  description,
  latitude,
  longitude,
  token,
  onProgress,
  signal,
}: SubmitReportInput): Promise<SubmitReportResult> {
  if (!env.apiBaseUrl.startsWith('http')) {
    return Promise.reject(new Error('Backend URL is not configured (EXPO_PUBLIC_API_URL).'));
  }

  return new Promise<SubmitReportResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const url = `${env.apiBaseUrl.replace(/\/$/, '')}/api/reports`;

    const fail = (message: string, retryable = true) =>
      reject(Object.assign(new Error(message), { retryable }));

    xhr.open('POST', url, true);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.timeout = 60_000;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(event.loaded / event.total);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText) as SubmitReportResult;
          if (!parsed?.id) {
            fail('Server response was missing a report ID.', false);
            return;
          }
          onProgress?.(1);
          resolve(parsed);
        } catch {
          fail('Server returned an unreadable response.', false);
        }
      } else {
        let message = `Upload failed (${xhr.status}).`;
        try {
          const parsed = JSON.parse(xhr.responseText) as { error?: string; message?: string };
          message = parsed.error || parsed.message || message;
        } catch {
          // keep generic
        }
        fail(message, xhr.status >= 500 || xhr.status === 429);
      }
    };

    xhr.onerror = () => fail('Network error during upload. Check your connection and retry.', true);
    xhr.ontimeout = () => fail('Upload timed out. Retry when your connection is stable.', true);
    xhr.onabort = () => reject(new Error('Upload cancelled.'));

    if (signal) {
      if (signal.aborted) {
        reject(new Error('Upload cancelled.'));
        return;
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }

    const form = new FormData();
    // React Native's FormData accepts { uri, type, name } file objects at
    // runtime; the DOM lib types only model string | Blob, hence the cast.
    const fileName = `report-${Date.now()}.jpg`;
    const file = {
      uri: imageUri,
      type: imageMimeType || guessMime(imageUri),
      name: fileName,
    } as unknown as Blob;
    form.append('image', file, fileName);
    form.append('description', description);
    if (latitude !== undefined && longitude !== undefined) {
      form.append('latitude', String(latitude));
      form.append('longitude', String(longitude));
    }

    xhr.send(form);
  });
}
