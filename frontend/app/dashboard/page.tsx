"use client"
import { useEffect, useState } from 'react'
import { apiGet } from '../../lib/api'
import { motion } from 'framer-motion'

type Usage = { questions: number; reports: number; credits_left: number; monthly_progress: string }

type NewsItem = { id: string; title: string; snippet: string; url: string; published_at: string }

export default function DashboardPage() {
	const [usage, setUsage] = useState<Usage | null>(null)
	const [news, setNews] = useState<NewsItem[]>([])

	useEffect(() => {
		apiGet<Usage>('/usage').then(setUsage).catch(() => {})
		apiGet<NewsItem[]>('/news').then(setNews).catch(() => {})
	}, [])

	const progress = (() => {
		if (!usage) return 0
		const [used, total] = usage.monthly_progress.split('/').map(Number)
		if (!total) return 0
		return Math.min(100, Math.round((used / total) * 100))
	})()

	return (
		<div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
			<div className="space-y-4">
				<motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
					<div className="font-semibold text-lg">Usage</div>
					<div className="grid grid-cols-3 gap-4 mt-3">
						<Stat label="Questions" value={usage?.questions ?? 0} />
						<Stat label="Reports" value={usage?.reports ?? 0} />
						<Stat label="Credits Left" value={usage?.credits_left ?? 0} />
					</div>
					<div className="mt-4">
						<div className="text-sm mb-1">Monthly Usage: {usage?.monthly_progress ?? '0/1000'}</div>
						<div className="h-3 w-full bg-neutral-200 rounded">
							<div className="h-3 bg-primary rounded" style={{ width: `${progress}%` }} />
						</div>
					</div>
				</motion.div>

				<motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
					<div className="font-semibold mb-2">Pricing Summary</div>
					<ul className="text-sm list-disc pl-5 space-y-1">
						<li>$0.1 per Question</li>
						<li>$0.5 per Report</li>
					</ul>
				</motion.div>

				<motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
					<div className="font-semibold mb-2">Payment Method</div>
					<div className="text-sm">Visa •••• 4242 · 12/29</div>
					<button className="btn-primary px-3 py-2 mt-2">Update</button>
				</motion.div>
			</div>

			<motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
				<div className="font-semibold mb-2">Live Updates</div>
				<ul className="space-y-2">
					{news.map(n => (
						<li key={n.id} className="text-sm">
							<div className="font-medium">{n.title}</div>
							<div>{n.snippet}</div>
						</li>
					))}
				</ul>
			</motion.div>
		</div>
	)
}

function Stat({ label, value }: { label: string; value: number }) {
	return (
		<div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200">
			<div className="text-sm text-neutral-500">{label}</div>
			<div className="text-xl font-semibold">{value}</div>
		</div>
	)
}
