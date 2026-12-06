/** @type {import('tailwindcss').Config} */
export default {
  content: {
    relative: true,
    files: ['./index.html', './src/**/*.{js,jsx}'],
  },
  theme: {
    extend: {
      boxShadow: { card: 'var(--shadow)', pop: 'var(--shadow-pop)', login: 'var(--shadow-login)' },
      colors: {
        bg: 'var(--bg)', background: 'var(--bg)', foreground: 'var(--ink)',
        card: { DEFAULT: 'var(--card)', foreground: 'var(--ink)' },
        popover: { DEFAULT: 'var(--card)', foreground: 'var(--ink)' },
        primary: { DEFAULT: 'var(--brand)', foreground: '#fff' },
        secondary: { DEFAULT: 'var(--surface-muted)', foreground: 'var(--ink)' },
        accent: { DEFAULT: 'var(--interactive-hover)', foreground: 'var(--interactive-hover-text)' },
        destructive: { DEFAULT: 'var(--danger)', foreground: '#fff' },
        border: 'var(--line)', input: 'var(--line)', ring: 'var(--brand)',
        bg: 'var(--bg)', ink: 'var(--ink)', muted: 'var(--muted)', 'muted-foreground': 'var(--muted)',
        line: 'var(--line)', thead: 'var(--thead)', brand: 'var(--brand)', side: 'var(--side)',
        'surface-muted': 'var(--surface-muted)',
        'side-active': 'var(--side-active)', danger: 'var(--danger)',
        'interactive-hover': 'var(--interactive-hover)', 'interactive-hover-text': 'var(--interactive-hover-text)',
        'row-hover': 'var(--row-hover)',
      },
    },
  },
  plugins: [],
}
