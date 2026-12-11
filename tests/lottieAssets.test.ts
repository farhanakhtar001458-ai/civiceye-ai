/**
 * Guards the Lottie animation assets: they must remain structurally valid
 * Lottie JSON so the app never ships a blank animation.
 */
import loadingSpinner from '../assets/lottie/loading-spinner.json';
import successCheck from '../assets/lottie/success-check.json';
import errorRetry from '../assets/lottie/error-retry.json';

const animations: [string, Record<string, unknown>][] = [
  ['loading-spinner', loadingSpinner as unknown as Record<string, unknown>],
  ['success-check', successCheck as unknown as Record<string, unknown>],
  ['error-retry', errorRetry as unknown as Record<string, unknown>],
];

describe('Lottie assets', () => {
  it.each(animations)('%s has valid Lottie structure', (name, anim) => {
    expect(typeof anim.v).toBe('string');
    expect(typeof anim.fr).toBe('number');
    expect(typeof anim.ip).toBe('number');
    expect(typeof anim.op).toBe('number');
    expect((anim.op as number) > (anim.ip as number)).toBe(true);
    expect(anim.w).toBeGreaterThan(0);
    expect(anim.h).toBeGreaterThan(0);

    const layers = anim.layers as Array<{
      ty: number;
      ks: Record<string, unknown>;
      shapes: Array<{ it: Array<{ ty: string }> }>;
    }>;
    expect(Array.isArray(layers)).toBe(true);
    expect(layers.length).toBeGreaterThan(0);

    for (const layer of layers) {
      expect(layer.ty).toBe(4); // shape layer only
      expect(layer.ks).toMatchObject({ o: expect.anything(), r: expect.anything(), p: expect.anything(), s: expect.anything() });
      for (const group of layer.shapes) {
        for (const item of group.it) {
          expect(['el', 'sh', 'tm', 'st', 'tr']).toContain(item.ty);
        }
      }
    }
  });

  it('loading spinner loops a full rotation', () => {
    const layers = loadingSpinner.layers as Array<{ ks: { r: { a: number; k: unknown } } }>;
    expect(layers[0].ks.r.a).toBe(1); // animated rotation
  });

  it('success check animates the trim path (draw-on checkmark)', () => {
    const layers = successCheck.layers as Array<{
      shapes: Array<{ it: Array<{ ty: string; e?: { a: number } }> }>;
    }>;
    const hasAnimatedTrim = layers.some((l) =>
      l.shapes.some((g) => g.it.some((item) => item.ty === 'tm' && item.e?.a === 1)),
    );
    expect(hasAnimatedTrim).toBe(true);
  });
});
