import type { Config } from "tailwindcss";

export default {
	darkMode: ["class"],
	content: [
		"./pages/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"./app/**/*.{ts,tsx}",
		"./src/**/*.{ts,tsx}",
	],
	prefix: "",
	theme: {
		container: {
			center: true,
			padding: '2rem',
			screens: {
				'2xl': '1400px'
			}
		},
		extend: {
			fontFamily: {
				// One brand font across the whole platform (variable Inter), with a safe system fallback.
				sans: ['Inter Variable', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
			},
			colors: {
				// NexEagle design system (27 Dec 2026): one blue for every NexEagle product, 600 = #0B6FCC.
				// indigo, violet and purple point at the same scale so older screens follow without edits.
				brand: {
					50: '#eaf3fc', 100: '#d5e7f8', 200: '#abcef0', 300: '#7fb3e8', 400: '#4c93dc',
					500: '#2580d4', 600: '#0b6fcc', 700: '#085aa8', 800: '#0a4a86', 900: '#0b3c6b', 950: '#0a2747',
				},
				indigo: {
					50: '#eaf3fc', 100: '#d5e7f8', 200: '#abcef0', 300: '#7fb3e8', 400: '#4c93dc',
					500: '#2580d4', 600: '#0b6fcc', 700: '#085aa8', 800: '#0a4a86', 900: '#0b3c6b', 950: '#0a2747',
				},
				violet: {
					50: '#eaf3fc', 100: '#d5e7f8', 200: '#abcef0', 300: '#7fb3e8', 400: '#4c93dc',
					500: '#2580d4', 600: '#0b6fcc', 700: '#085aa8', 800: '#0a4a86', 900: '#0b3c6b', 950: '#0a2747',
				},
				purple: {
					50: '#eaf3fc', 100: '#d5e7f8', 200: '#abcef0', 300: '#7fb3e8', 400: '#4c93dc',
					500: '#2580d4', 600: '#0b6fcc', 700: '#085aa8', 800: '#0a4a86', 900: '#0b3c6b', 950: '#0a2747',
				},
				border: 'hsl(var(--border))',
				input: 'hsl(var(--input))',
				ring: 'hsl(var(--ring))',
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				primary: {
					DEFAULT: 'hsl(var(--primary))',
					foreground: 'hsl(var(--primary-foreground))'
				},
				secondary: {
					DEFAULT: 'hsl(var(--secondary))',
					foreground: 'hsl(var(--secondary-foreground))'
				},
				destructive: {
					DEFAULT: 'hsl(var(--destructive))',
					foreground: 'hsl(var(--destructive-foreground))'
				},
				muted: {
					DEFAULT: 'hsl(var(--muted))',
					foreground: 'hsl(var(--muted-foreground))'
				},
				accent: {
					DEFAULT: 'hsl(var(--accent))',
					foreground: 'hsl(var(--accent-foreground))'
				},
				popover: {
					DEFAULT: 'hsl(var(--popover))',
					foreground: 'hsl(var(--popover-foreground))'
				},
				card: {
					DEFAULT: 'hsl(var(--card))',
					foreground: 'hsl(var(--card-foreground))'
				},
				sidebar: {
					DEFAULT: 'hsl(var(--sidebar-background))',
					foreground: 'hsl(var(--sidebar-foreground))',
					primary: 'hsl(var(--sidebar-primary))',
					'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
					accent: 'hsl(var(--sidebar-accent))',
					'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
					border: 'hsl(var(--sidebar-border))',
					ring: 'hsl(var(--sidebar-ring))'
				},
				healthcare: {
					primary: 'hsl(var(--healthcare-primary))',
					secondary: 'hsl(var(--healthcare-secondary))',
					success: 'hsl(var(--healthcare-success))',
					warning: 'hsl(var(--healthcare-warning))',
					error: 'hsl(var(--healthcare-error))',
					info: 'hsl(var(--healthcare-info))'
				},
				slot: {
					available: 'hsl(var(--slot-available))',
					'available-border': 'hsl(var(--slot-available-border))',
					'available-hover': 'hsl(var(--slot-available-hover))',
					booked: 'hsl(var(--slot-booked))',
					'booked-border': 'hsl(var(--slot-booked-border))',
					'booked-hover': 'hsl(var(--slot-booked-hover))',
					selected: 'hsl(var(--slot-selected))',
					'selected-border': 'hsl(var(--slot-selected-border))'
				}
			},
			backgroundImage: {
				'gradient-primary': 'var(--gradient-primary)',
				'gradient-secondary': 'var(--gradient-secondary)',
				'gradient-subtle': 'var(--gradient-subtle)'
			},
			boxShadow: {
				'elegant': 'var(--shadow-elegant)',
				'card': 'var(--shadow-card)',
				'hover': 'var(--shadow-hover)'
			},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)'
			},
			keyframes: {
				'accordion-down': {
					from: {
						height: '0'
					},
					to: {
						height: 'var(--radix-accordion-content-height)'
					}
				},
				'accordion-up': {
					from: {
						height: 'var(--radix-accordion-content-height)'
					},
					to: {
						height: '0'
					}
				},
				'fade-in': {
					'0%': { opacity: '0', transform: 'translateY(10px)' },
					'100%': { opacity: '1', transform: 'translateY(0)' }
				},
				'scale-in': {
					'0%': { transform: 'scale(0.95)', opacity: '0' },
					'100%': { transform: 'scale(1)', opacity: '1' }
				},
				'online-row-flash': {
					'0%, 100%': { backgroundColor: 'rgb(14 165 233 / 0.04)' },
					'50%': { backgroundColor: 'rgb(14 165 233 / 0.22)' }
				}
			},
			animation: {
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
				'fade-in': 'fade-in 0.3s ease-out',
				'scale-in': 'scale-in 0.2s ease-out',
				'online-row-flash': 'online-row-flash 1.4s ease-in-out 4'
			}
		}
	},
	plugins: [require("tailwindcss-animate")],
} satisfies Config;
