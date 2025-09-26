"use client"
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function Navbar() {
	const pathname = usePathname()
	const linkCls = (href: string) => `px-3 py-2 rounded-md ${pathname === href ? 'bg-primary text-primary-foreground' : 'hover:bg-neutral-100'}`
	return (
		<div className="flex items-center justify-between py-4">
			<div className="text-xl font-semibold">Smart Research Assistant</div>
			<nav className="flex gap-2">
				<Link className={linkCls('/')} href="/">Search</Link>
				<Link className={linkCls('/dashboard')} href="/dashboard">Dashboard</Link>
			</nav>
		</div>
	)
}
