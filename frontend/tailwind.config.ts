import type { Config } from 'tailwindcss';

/**
 * DeepWebScraper — thème « terminal hacker ».
 * Toutes les couleurs pointent vers les variables CSS de `src/styles/tokens.css`
 * (triplets RGB) afin de garder la possibilité de basculer un thème sans rebuild.
 */
const rgb = (name: string): string => `rgb(var(--dws-${name}-rgb) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}', './.storybook/**/*.{ts,tsx}'],
  darkMode: ['class'],
  theme: {
    extend: {
      colors: {
        bg: rgb('bg'),
        surface: {
          DEFAULT: rgb('surface'),
          2: rgb('surface-2'),
        },
        line: {
          DEFAULT: rgb('line'),
          strong: rgb('line-strong'),
        },
        matrix: rgb('matrix'),
        cyan: rgb('cyan'),
        amber: rgb('amber'),
        danger: rgb('danger'),
        ink: rgb('ink'),
        mute: rgb('mute'),
      },
      fontFamily: {
        mono: [
          '"JetBrains Mono Variable"',
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace',
        ],
        sans: [
          '"JetBrains Mono Variable"',
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace',
        ],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.875rem', letterSpacing: '0.08em' }],
        xs: ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.04em' }],
        sm: ['0.75rem', { lineHeight: '1.125rem', letterSpacing: '0.02em' }],
        base: ['0.8125rem', { lineHeight: '1.25rem' }],
        lg: ['0.9375rem', { lineHeight: '1.375rem' }],
        xl: ['1.125rem', { lineHeight: '1.5rem', letterSpacing: '-0.01em' }],
        '2xl': ['1.375rem', { lineHeight: '1.75rem', letterSpacing: '-0.02em' }],
        '3xl': ['1.75rem', { lineHeight: '2rem', letterSpacing: '-0.03em' }],
        '4xl': ['2.25rem', { lineHeight: '2.5rem', letterSpacing: '-0.04em' }],
      },
      borderRadius: {
        none: '0px',
        sm: '1px',
        DEFAULT: '2px',
        md: '2px',
        lg: '2px',
        xl: '2px',
        '2xl': '2px',
        '3xl': '2px',
        full: '2px',
      },
      borderColor: {
        DEFAULT: rgb('line'),
      },
      boxShadow: {
        neon: '0 0 12px rgba(0, 255, 65, 0.45)',
        'neon-soft': '0 0 8px rgba(0, 255, 65, 0.22)',
        'neon-strong': '0 0 18px rgba(0, 255, 65, 0.65), 0 0 2px rgba(0, 255, 65, 0.9)',
        'neon-cyan': '0 0 12px rgba(0, 229, 255, 0.45)',
        'neon-amber': '0 0 12px rgba(255, 176, 0, 0.45)',
        'neon-danger': '0 0 12px rgba(255, 46, 77, 0.45)',
        panel: '0 18px 48px -24px rgba(0, 0, 0, 0.9)',
        inset: 'inset 0 0 0 1px rgba(18, 51, 18, 0.9)',
      },
      letterSpacing: {
        terminal: '0.14em',
      },
      backgroundImage: {
        'terminal-grid':
          'linear-gradient(rgba(0, 255, 65, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 255, 65, 0.05) 1px, transparent 1px)',
        scanlines:
          'repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.28) 0px, rgba(0, 0, 0, 0.28) 1px, transparent 1px, transparent 3px)',
      },
      backgroundSize: {
        'terminal-grid': '32px 32px',
      },
      transitionDuration: {
        fast: '120ms',
        base: '180ms',
      },
      transitionTimingFunction: {
        terminal: 'cubic-bezier(0.2, 0, 0, 1)',
      },
      keyframes: {
        blink: {
          '0%, 49%': { opacity: '1' },
          '50%, 100%': { opacity: '0' },
        },
        glitch: {
          '0%': { transform: 'translate(0, 0)', textShadow: 'none' },
          '25%': {
            transform: 'translate(-1px, 1px)',
            textShadow: '-1px 0 var(--dws-cyan), 1px 0 var(--dws-danger)',
          },
          '50%': {
            transform: 'translate(1px, -1px)',
            textShadow: '1px 0 var(--dws-cyan), -1px 0 var(--dws-danger)',
          },
          '75%': {
            transform: 'translate(-1px, 0)',
            textShadow: '-1px 0 var(--dws-danger)',
          },
          '100%': { transform: 'translate(0, 0)', textShadow: 'none' },
        },
        scan: {
          '0%': { backgroundPosition: '0 0' },
          '100%': { backgroundPosition: '0 100vh' },
        },
        sweep: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(300%)' },
        },
        flicker: {
          '0%, 19%, 21%, 23%, 25%, 54%, 56%, 100%': { opacity: '1' },
          '20%, 22%, 24%, 55%': { opacity: '0.72' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 6px rgba(0, 255, 65, 0.25)' },
          '50%': { boxShadow: '0 0 14px rgba(0, 255, 65, 0.55)' },
        },
        caret: {
          '0%, 49%': { opacity: '1' },
          '50%, 100%': { opacity: '0' },
        },
      },
      animation: {
        blink: 'blink 1s step-end infinite',
        caret: 'caret 1s step-end infinite',
        glitch: 'glitch 150ms steps(2, end) 1',
        scan: 'scan 8s linear infinite',
        sweep: 'sweep 2.4s cubic-bezier(0.2, 0, 0, 1) infinite',
        flicker: 'flicker 6s linear infinite',
        'pulse-glow': 'pulseGlow 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
