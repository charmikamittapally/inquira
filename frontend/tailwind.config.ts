import type { Config } from 'tailwindcss'

const config: Config = {
	content: [
		"./pages/**/*.{js,ts,jsx,tsx}",
		"./components/**/*.{js,ts,jsx,tsx}",
		"./app/**/*.{js,ts,jsx,tsx}"
	],
	theme: {
		extend: {
			colors: {
				background: "hsl(0 0% 100%)",
				foreground: "hsl(222.2 84% 4.9%)",
				primary: {
					DEFAULT: "hsl(221.2 83.2% 53.3%)",
					foreground: "hsl(210 40% 98%)"
				},
				muted: {
					DEFAULT: "hsl(210 40% 96.1%)",
					foreground: "hsl(215.4 16.3% 46.9%)"
				},
				card: {
					DEFAULT: "hsl(0 0% 100%)",
					foreground: "hsl(222.2 84% 4.9%)"
				}
			}
		}
	},
	plugins: []
}
export default config
