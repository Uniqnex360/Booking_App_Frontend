import type { Config } from 'tailwindcss';

const config: Config = {
  future: {
    hoverOnlyWhenSupported: true,
  },
  darkMode: ['class'],
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        serif: ['Roboto', 'sans-serif'],
        sans: ['Roboto', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic':
          'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
        'wine-radial': 'radial-gradient(circle at 30% 20%, hsl(var(--wine-600) / 0.15), transparent 60%)',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      colors: {
        vybhz: {
          purple: '#6A00D7',
          pink: '#E4007F',
          blue: '#00B6FF',
          teal: '#00D4A6',
          orange: '#FF8A00',
          yellow: '#FFC400',
          'pink-badge': '#FF2DAA',
          ink: '#0F172A',
          slate: '#475569',
          line: '#E2E8F0',
          mist: '#F8F9FF',
          surface: '#FFFFFF',
        },
        'primary-wine': {
          DEFAULT: 'var(--primary-wine, #6A00D7)',
          hover: 'var(--primary-wine-hover, #E4007F)',
          light: 'var(--primary-wine-light, #F8F9FF)',
          muted: 'var(--primary-wine-muted, #7C3AED)',
        },
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        success: {
          DEFAULT: 'hsl(var(--success))',
          foreground: 'hsl(var(--success-foreground))',
        },
        warning: {
          DEFAULT: 'hsl(var(--warning))',
          foreground: 'hsl(var(--warning-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        chart: {
          '1': 'hsl(var(--chart-1))',
          '2': 'hsl(var(--chart-2))',
          '3': 'hsl(var(--chart-3))',
          '4': 'hsl(var(--chart-4))',
          '5': 'hsl(var(--chart-5))',
        },
        wine: {
          50: 'hsl(var(--wine-50))',
          100: 'hsl(var(--wine-100))',
          200: 'hsl(var(--wine-200))',
          300: 'hsl(var(--wine-300))',
          400: 'hsl(var(--wine-400))',
          500: 'hsl(var(--wine-500))',
          600: 'hsl(var(--wine-600))',
          700: 'hsl(var(--wine-700))',
          800: 'hsl(var(--wine-800))',
          900: 'hsl(var(--wine-900))',
          950: 'hsl(var(--wine-950))',
        },
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        shimmer: 'shimmer 2s infinite',
      },
      boxShadow: {
        'wine': '0 4px 24px -4px hsl(var(--wine-700) / 0.25)',
        'wine-lg': '0 12px 40px -8px hsl(var(--wine-700) / 0.3)',
        'soft': '0 2px 16px -4px rgba(0, 0, 0, 0.08)',
        'soft-lg': '0 8px 32px -8px rgba(0, 0, 0, 0.12)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
export default config;
