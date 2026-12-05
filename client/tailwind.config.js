/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)', fg: 'var(--fg)', card: 'var(--card)', line: 'var(--line)', muted: 'var(--muted)',
        accent: 'var(--accent)', 'accent-fg': 'var(--accent-fg)', danger: 'var(--danger)', ok: 'var(--ok)'
      }
    }
  },
  plugins: []
};
