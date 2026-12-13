import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import type { CSSProperties } from 'react';

/**
 * RN style object → DOM style (web wrappers around the Liquid Glass kit).
 * - RN-only keys that CSS ignores or that the kit draws itself are dropped
 *   (shadows — the kit has its own drop shadow; elevation; tint/resize).
 * - RN axis paddings/margins map to physical CSS properties.
 * - `flexDirection`/`gap`/alignment imply a flex container in RN but not in
 *   CSS — a container display:flex (+ default column) is added.
 * - `transform` arrays become CSS transform strings.
 */
const DROP = new Set([
  'shadowColor',
  'shadowOffset',
  'shadowOpacity',
  'shadowRadius',
  'elevation',
  'writingDirection',
  'tintColor',
  'resizeMode',
  'overlayColor',
  'pointerEvents',
]);

const AXIS: Record<string, [string, string]> = {
  paddingHorizontal: ['paddingLeft', 'paddingRight'],
  paddingVertical: ['paddingTop', 'paddingBottom'],
  marginHorizontal: ['marginLeft', 'marginRight'],
  marginVertical: ['marginTop', 'marginBottom'],
};

const FLEX_KEYS = new Set(['flexDirection', 'alignItems', 'justifyContent', 'gap', 'rowGap', 'columnGap']);

function transformToCss(value: unknown): string | undefined {
  if (!Array.isArray(value)) return undefined;
  const parts: string[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const [key, raw] = Object.entries(entry as Record<string, unknown>)[0] ?? [];
    if (!key || raw === undefined || raw === null) continue;
    const num = typeof raw === 'number';
    switch (key) {
      case 'scale':
      case 'scaleX':
      case 'scaleY':
        parts.push(`${key}(${raw})`);
        break;
      case 'rotate':
      case 'rotateX':
      case 'rotateY':
      case 'rotateZ':
        parts.push(`${key}(${num ? `${raw}deg` : raw})`);
        break;
      case 'perspective':
        parts.push(`${key}(${num ? `${raw}px` : raw})`);
        break;
      default:
        // translate, translateX, translateY…
        parts.push(`${key}(${num ? `${raw}px` : raw})`);
    }
  }
  return parts.length ? parts.join(' ') : undefined;
}

export function toDomStyle(style?: StyleProp<ViewStyle>): CSSProperties | undefined {
  if (style === undefined || style === null) return undefined;
  const flat = StyleSheet.flatten(style) as Record<string, unknown> | false | null | undefined;
  if (!flat) return undefined;

  const out: Record<string, unknown> = {};
  let needsFlex = false;

  for (const [key, value] of Object.entries(flat)) {
    if (value === undefined || value === null || DROP.has(key)) continue;

    const axis = AXIS[key];
    if (axis) {
      out[axis[0]] = value;
      out[axis[1]] = value;
      continue;
    }
    if (key === 'transform') {
      const css = transformToCss(value);
      if (css) out.transform = css;
      continue;
    }
    if (key === 'flex' && typeof value === 'number') {
      out.flex = `${value} 1 0%`;
      continue;
    }
    if (FLEX_KEYS.has(key)) {
      needsFlex = true;
      out[key] = value;
      continue;
    }
    out[key] = value;
  }

  if (needsFlex && out.display === undefined) {
    out.display = 'flex';
    if (out.flexDirection === undefined) out.flexDirection = 'column';
  }

  return out as CSSProperties;
}
