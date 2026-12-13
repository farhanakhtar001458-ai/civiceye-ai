/**
 * Expo Metro runs PostCSS for CSS imports (web). Tailwind v4 compiles
 * `src/styles/kit.css` (imported through src/styles/kit-css.web.ts).
 * Native never loads global CSS (Expo ignores stylesheets there).
 */
export default {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};
