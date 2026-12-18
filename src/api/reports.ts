/**
 * Report submission with real XMLHttpRequest upload progress.
 * Success is ONLY reported after the server responds 2xx with a saved report.
 */
import { Platform } from 'react-native';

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
  /** True when the photo updated an existing nearby issue instead of creating a new report. */
  updated_existing?: boolean;
  /** True when AI merged this submission into an existing same-issue report. */
  duplicate_merged?: boolean;
  /** Current status after an update (progress-photo match) or auto-approval. */
  status?: string;
  /** True when AI auto-approved a High/Critical priority report. */
  auto_approved?: boolean;
  /** Human-readable outcome for the success screen. */
  message?: string;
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

function extForMime(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

/**
 * Builds the multipart body in a platform-correct way:
 * - Web: DOM FormData only accepts string | Blob — the React Native
 *   { uri, type, name } file object throws
 *   "Failed to execute 'append' on 'FormData': parameter 2 is not of type 'Blob'".
 *   We fetch the picker's blob:/data: URI into a real Blob instead.
 * - Native: React Native's FormData accepts { uri, type, name } at runtime
 *   (the DOM lib types only model string | Blob, hence the cast).
 */
async function buildForm({
  imageUri,
  imageMimeType,
  description,
  latitude,
  longitude,
}: Omit<SubmitReportInput, 'token' | 'onProgress' | 'signal'>): Promise<FormData> {
  const form = new FormData();
  form.append('description', description);
  if (latitude !== undefined && longitude !== undefined) {
    form.append('latitude', String(latitude));
    form.append('longitude', String(longitude));
  }

  const stamp = Date.now();

  if (Platform.OS === 'web') {
    let blob: Blob;
    try {
      blob = await fetch(imageUri).then((r) => r.blob());
    } catch {
      throw new Error('Could not read the selected image. Try a different photo.');
    }
    const mime = blob.type || imageMimeType || guessMime(imageUri);
    form.append('image', blob, `report-${stamp}.${extForMime(mime)}`);
  } else {
    const fileName = `report-${stamp}.${extForMime(imageMimeType || guessMime(imageUri))}`;
    const file = {
      uri: imageUri,
      type: imageMimeType || guessMime(imageUri),
      name: fileName,
    } as unknown as Blob;
    form.append('image', file, fileName);
  }

  return form;
}

export async function submitReport({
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
    throw new Error('Backend URL is not configured (EXPO_PUBLIC_API_URL).');
  }

  const form = await buildForm({ imageUri, imageMimeType, description, latitude, longitude });

  return new Promise<SubmitReportResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const url = `${env.apiBaseUrl.replace(/\/$/, '')}/api/reports`;

    const fail = (message: string, retryable = true) =>
      reject(Object.assign(new Error(message), { retryable }));

    xhr.open('POST', url, true);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.timeout = 180_000; // Allow Render cold starts + image processing + Gemini analysis.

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
    xhr.ontimeout = () => fail('Submission is taking longer than expected. Keep the app open and retry; your report is not marked successful until the server confirms it.', true);
    xhr.onabort = () => reject(new Error('Upload cancelled.'));

    if (signal) {
      if (signal.aborted) {
        reject(new Error('Upload cancelled.'));
        return;
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }

    xhr.send(form);
  });
}
