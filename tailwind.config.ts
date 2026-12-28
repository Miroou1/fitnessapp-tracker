import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{js,ts,jsx,tsx}', './components/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'lime': { '50': '#f7fee7', '100': '#ecfdf5', '200': '#d1fae5', '300': '#a7f3d0', '400': '#6ee7b7', '500': '#10b981', '600': '#059669', '700': '#047857', '800': '#065f46', '900': '#064e3b' },
        'accent': '#ccff00',
      },
      fontFamily: { 'sans': ['system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
export default config;
