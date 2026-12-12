import { beforeEach, describe, expect, it, vi } from 'vitest';

process.env.SUPABASE_URL = 'https://unit-test.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key-for-unit-tests-0123456789';
process.env.GEMINI_API_KEY = 'fake-gemini-key-0123456789';
process.env.AI_MAX_RETRIES = '0';

import { resetConfigCache } from '../src/config';
import { analyzeImage } from '../src/services/gemini';
import { CATEGORIES } from '../src/schemas/ai';

const VALID_ANALYSIS = {
  category: 'Pothole',
  confidence: 0.9,
  severity: 'Medium',
  priority_score: 50,
  description: 'A pothole in the road',
  suggested_action: 'Repair the road surface',
  requires_human_review: false,
};

describe('analyzeImage prompt', () => {
  beforeEach(() => {
    resetConfigCache();
    vi.unstubAllGlobals();
  });

  it('sends every allowed category to the model (enum must be visible)', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: JSON.stringify(VALID_ANALYSIS) }] } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      const result = await analyzeImage({
        imageBase64: 'AAAA',
        mimeType: 'image/png',
        description: 'test image',
      });
      expect(result.ok).toBe(true);

      const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as {
        contents: Array<{ parts: Array<Record<string, unknown>> }>;
        systemInstruction?: { parts: Array<{ text: string }> };
      };
      const allText = [
        ...(body.systemInstruction?.parts ?? []).map((p) => p.text),
        ...body.contents.flatMap((c) => c.parts.map((p) => String(p.text ?? ''))),
      ].join('\n');

      for (const category of CATEGORIES) {
        expect(allText).toContain(category);
      }
      expect(allText).toContain('Other Civic Issue');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
