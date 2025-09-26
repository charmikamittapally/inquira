Backend (FastAPI)

Run locally:
- Create venv
- pip install -r requirements.txt
- Set OPENAI_API_KEY (optional, otherwise uses FakeEmbeddings and heuristic answers)
- Run: uvicorn app.main:app --reload --port 8000

Environment:
- DATABASE_URL (default sqlite file)
- OPENAI_API_KEY (optional)
- ALLOWED_ORIGIN (default http://localhost:3000)

Data:
- Persisted FAISS index saved under app/../data/faiss_index/
- Uploaded files under app/../data/uploads/
