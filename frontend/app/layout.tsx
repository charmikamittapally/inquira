import './globals.css'
import { ReactNode } from 'react'
import { Navbar } from '../components/Navbar'

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<body className="min-h-screen bg-gradient-to-b from-muted to-background text-foreground">
				<div className="mx-auto max-w-6xl px-4">
					<Navbar />
					<main className="py-6">{children}</main>
				</div>
			</body>
		</html>
	)
}
