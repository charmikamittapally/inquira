"use client"
import { useEffect, useMemo, useRef, useState } from 'react'
import { apiPost, apiUpload, apiGet } from '../lib/api'
import { motion } from 'framer-motion'

type Citation = { source: string; snippet: string }
type SearchResponse = { query: string; answer: string; citations: Citation[]; report: boolean }

type NewsItem = { id: string; title: string; snippet: string; url: string; published_at: string }

export default function SearchPage() {
	const [query, setQuery] = useState('')
	const [answer, setAnswer] = useState<SearchResponse | null>(null)
	const [loading, setLoading] = useState(false)
	const [report, setReport] = useState(false)
	const [history, setHistory] = useState<string[]>([])
	const [news, setNews] = useState<NewsItem[]>([])

	useEffect(() => {
		apiGet<NewsItem[]>('/news').then(setNews).catch(() => {})
	}, [])

	useEffect(() => {
		const h = JSON.parse(localStorage.getItem('sra_history') || '[]') as string[]
		setHistory(h)
	}, [])

	useEffect(() => {
		localStorage.setItem('sra_history', JSON.stringify(history.slice(0, 5)))
	}, [history])

	async function onSearch() {
		if (!query.trim()) return
		setLoading(true)
		try {
			const res = await apiPost<SearchResponse>('/search', { query, report })
			setAnswer(res)
			setHistory(prev => [query, ...prev.filter(x => x !== query)].slice(0, 5))
		} catch (e) {
			setAnswer({ query, answer: 'Request failed.', citations: [], report })
		} finally {
			setLoading(false)
		}
	}

	async function onUpload(file: File) {
		setLoading(true)
		try {
			await apiUpload('/upload', file)
		} finally {
			setLoading(false)
		}
	}

	return (
		<div className="grid grid-cols-1 md:grid-cols-[1fr_280px] gap-6">
			<div>
				<motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
					<div className="flex gap-2">
						<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Ask a research question..." className="input" />
						<button onClick={onSearch} className="btn-primary px-4">{loading ? '...' : 'Search'}</button>
					</div>
					<div className="mt-3 flex items-center gap-2">
						<input id="report" type="checkbox" checked={report} onChange={e => setReport(e.target.checked)} />
						<label htmlFor="report">Generate Report</label>
					</div>
				</motion.div>

				{answer && (
					<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card p-4 mt-4">
						<div className="text-lg font-semibold mb-2">Answer</div>
						<p className="whitespace-pre-wrap">{answer.answer}</p>
						<div className="mt-4">
							<div className="font-medium mb-1">Citations</div>
							<ul className="list-disc pl-5 space-y-1">
								{answer.citations.map((c, i) => (
									<li key={i}><span className="font-medium">{c.source}:</span> {c.snippet}</li>
								))}
							</ul>
						</div>
					</motion.div>
				)}

				<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card p-4 mt-4">
					<div className="font-medium mb-2">Upload Files (PDF/DOCX/TXT)</div>
					<FileDrop onFile={onUpload} />
				</motion.div>
			</div>

			<div className="space-y-4">
				<motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
					<div className="font-semibold mb-2">Recent Queries</div>
					<ul className="space-y-1 text-sm">
						{history.map((h, i) => (
							<li key={i}>
								<button className="underline" onClick={() => setQuery(h)}>{h}</button>
							</li>
						))}
					</ul>
				</motion.div>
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
		</div>
	)
}

function FileDrop({ onFile }: { onFile: (f: File) => void }) {
	const [hover, setHover] = useState(false)
	return (
		<div className={`border-2 border-dashed rounded-xl p-6 text-center ${hover ? 'bg-neutral-50' : ''}`}
			onDragOver={e => { e.preventDefault(); setHover(true) }}
			onDragLeave={() => setHover(false)}
			onDrop={e => { e.preventDefault(); setHover(false); const f = e.dataTransfer.files?.[0]; if (f) onFile(f) }}
		>
			<div className="text-sm">Drag & drop a file here or</div>
			<label className="btn-primary px-3 py-2 inline-block mt-2 cursor-pointer">
				<input type="file" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f) }} />
				Select File
			</label>
		</div>
	)
}
