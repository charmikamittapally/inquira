import os
import datetime
from typing import List, Optional

from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pydantic_settings import BaseSettings

from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker, DeclarativeBase, Mapped, mapped_column
from sqlalchemy.types import Integer, String, Float, Date

# LangChain / FAISS
from langchain_community.vectorstores import FAISS
from langchain_community.document_loaders import PyPDFLoader, Docx2txtLoader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain.docstore.document import Document

# Embeddings
from langchain_openai import OpenAIEmbeddings
from langchain_community.embeddings import FakeEmbeddings

# QA Chain
from langchain.chains import RetrievalQA
from langchain_openai import ChatOpenAI

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
FAISS_DIR = os.path.join(DATA_DIR, "faiss_index")
os.makedirs(FAISS_DIR, exist_ok=True)


class Settings(BaseSettings):
	api_base_url: str = "http://localhost:8000"
	openai_api_key: Optional[str] = os.getenv("OPENAI_API_KEY")
	database_url: str = os.getenv("DATABASE_URL", "sqlite:///" + os.path.abspath(os.path.join(os.path.dirname(__file__), "app.db")))
	allowed_origin: str = "http://localhost:3000"
	base_monthly_credits: int = 1000

	class Config:
		env_file = ".env"


settings = Settings()


class Base(DeclarativeBase):
	pass


class UsageStat(Base):
	__tablename__ = "usage_stats"
	id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
	month_key: Mapped[str] = mapped_column(String(7), index=True)  # YYYY-MM
	questions: Mapped[int] = mapped_column(Integer, default=0)
	reports: Mapped[int] = mapped_column(Integer, default=0)
	credits_spent: Mapped[float] = mapped_column(Float, default=0.0)
	last_reset: Mapped[Optional[datetime.date]] = mapped_column(Date, nullable=True)


def get_month_key(dt: Optional[datetime.date] = None) -> str:
	if dt is None:
		dt = datetime.date.today()
	return f"{dt.year:04d}-{dt.month:02d}"


engine = create_engine(settings.database_url, echo=False, future=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(bind=engine)


# Embeddings utility

def get_embeddings():
	if settings.openai_api_key:
		return OpenAIEmbeddings()
	# Fallback for local dev if no API key provided
	return FakeEmbeddings(size=1536)


# Vector store helpers

def faiss_index_path() -> str:
	return os.path.join(FAISS_DIR, "index")


def load_faiss_store() -> Optional[FAISS]:
	path = faiss_index_path()
	if os.path.isdir(path):
		try:
			return FAISS.load_local(path, embeddings=get_embeddings(), allow_dangerous_deserialization=True)
		except Exception:
			return None
	return None


def save_faiss_store(store: FAISS) -> None:
	store.save_local(faiss_index_path())


# News mock
class NewsItem(BaseModel):
	id: str
	title: str
	snippet: str
	url: str
	published_at: str


def get_mock_news() -> List[NewsItem]:
	today = datetime.datetime.utcnow()
	items = []
	for i in range(3):
		items.append(NewsItem(
			id=f"n{i+1}",
			title=f"AI Research Update #{i+1}",
			snippet=f"Breakthrough #{i+1}: New findings in retrieval-augmented generation and agent frameworks.",
			url=f"https://example.com/news/{i+1}",
			published_at=(today - datetime.timedelta(hours=i*3)).isoformat() + "Z",
		))
	return items


# Pydantic Schemas
class SearchRequest(BaseModel):
	query: str
	report: bool = False


class Citation(BaseModel):
	source: str
	snippet: str


class SearchResponse(BaseModel):
	query: str
	answer: str
	citations: List[Citation]
	report: bool


class UsageResponse(BaseModel):
	questions: int
	reports: int
	credits_left: int
	monthly_progress: str


app = FastAPI(title="Smart Research Assistant API")
app.add_middleware(
	CORSMiddleware,
	allow_origins=[settings.allowed_origin],
	allow_credentials=True,
	allow_methods=["*"],
	allow_headers=["*"],
)


@app.get("/news", response_model=List[NewsItem])
async def news_endpoint():
	return get_mock_news()


@app.get("/usage", response_model=UsageResponse)
async def usage_endpoint():
	month = get_month_key()
	with SessionLocal() as db:
		row = db.execute(select(UsageStat).where(UsageStat.month_key == month)).scalars().first()
		if not row:
			row = UsageStat(month_key=month, questions=0, reports=0, credits_spent=0.0, last_reset=datetime.date.today())
			db.add(row)
			db.commit()
			db.refresh(row)
		credits_left = max(0, settings.base_monthly_credits - int(round(row.credits_spent)))
		monthly_progress = f"{int(round(row.credits_spent))}/{settings.base_monthly_credits}"
		return UsageResponse(
			questions=row.questions,
			reports=row.reports,
			credits_left=credits_left,
			monthly_progress=monthly_progress,
		)


@app.post("/upload")
async def upload_endpoint(file: UploadFile = File(...)):
	filename = file.filename or "uploaded"
	ext = os.path.splitext(filename)[1].lower()
	# Save to a temp bytes buffer for loaders that expect a path
	content = await file.read()
	temp_dir = os.path.join(DATA_DIR, "uploads")
	os.makedirs(temp_dir, exist_ok=True)
	temp_path = os.path.join(temp_dir, filename)
	with open(temp_path, "wb") as f:
		f.write(content)

	# Load documents
	docs: List[Document] = []
	if ext in [".pdf"]:
		loader = PyPDFLoader(temp_path)
		docs = loader.load()
	elif ext in [".docx"]:
		loader = Docx2txtLoader(temp_path)
		docs = loader.load()
	else:
		# Treat as plain text
		text = content.decode("utf-8", errors="ignore")
		docs = [Document(page_content=text, metadata={"source": filename})]

	# Chunk
	text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=150)
	chunks = text_splitter.split_documents(docs)

	# Embed and store in FAISS
	embeddings = get_embeddings()
	store = load_faiss_store()
	if store is None:
		store = FAISS.from_documents(chunks, embedding=embeddings)
	else:
		store.add_documents(chunks)
	save_faiss_store(store)

	return {"message": "uploaded", "filename": filename, "chunks_indexed": len(chunks)}


@app.post("/search", response_model=SearchResponse)
async def search_endpoint(req: SearchRequest):
	# Update usage: every search is a question
	q_cost = 0.1
	r_cost = 0.5 if req.report else 0.0
	month = get_month_key()
	with SessionLocal() as db:
		row = db.execute(select(UsageStat).where(UsageStat.month_key == month)).scalars().first()
		if not row:
			row = UsageStat(month_key=month, questions=0, reports=0, credits_spent=0.0, last_reset=datetime.date.today())
			db.add(row)
		row.questions += 1
		if req.report:
			row.reports += 1
		row.credits_spent = float((row.credits_spent or 0.0) + q_cost + r_cost)
		db.commit()

	# Build retriever
	store = load_faiss_store()
	citations: List[Citation] = []
	context_docs: List[Document] = []
	if store is not None:
		retrieved = store.similarity_search(req.query, k=3)
		for d in retrieved:
			context_docs.append(d)
			snippet = d.page_content[:300]
			source = d.metadata.get("source") or d.metadata.get("file_path") or "document"
			citations.append(Citation(source=os.path.basename(str(source)), snippet=snippet))

	# News snippets
	news_items = get_mock_news()[:3]
	for item in news_items:
		citations.append(Citation(source="news", snippet=item.snippet))

	# Compose context
	context_texts = [d.page_content for d in context_docs]
	news_texts = [n.snippet for n in news_items]
	prompt_context = "\n\n".join(context_texts + news_texts)

	# Run QA - fallback to simple concat if no API key
	answer_text = ""
	try:
		llm = ChatOpenAI(model="gpt-4o-mini") if settings.openai_api_key else None
		if llm and store is not None:
			retriever = store.as_retriever(search_kwargs={"k": 3})
			qa = RetrievalQA.from_chain_type(llm=llm, retriever=retriever, return_source_documents=False)
			res = qa.invoke({"query": req.query})
			answer_text = res["result"] if isinstance(res, dict) else str(res)
		else:
			answer_text = f"Based on retrieved context and news, here is a synthesized answer to: '{req.query}'.\n\n"[:]
			if prompt_context:
				answer_text += (prompt_context[:800] + ("..." if len(prompt_context) > 800 else ""))
	except Exception:
		answer_text = f"Summary based on available context: {prompt_context[:800]}"

	return SearchResponse(query=req.query, answer=answer_text, citations=citations[:5], report=req.report)


if __name__ == "__main__":
	import uvicorn
	uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
