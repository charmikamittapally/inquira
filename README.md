# Smart Research Assistant

- API: `http://localhost:8000`
- Web: `http://localhost:3000`

Quickstart
- Backend
  - cd backend
  - python -m venv .venv
  - .\.venv\Scripts\pip install -r requirements.txt
  - set OPENAI_API_KEY=your_key (optional)
  - .\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
- Frontend
  - cd frontend
  - npm install
  - npm run dev

Deploy targets
- Frontend → Vercel
- Backend → Render/Railway

Notes
- FAISS index stored under `backend/data/faiss_index/`
- Uploads stored under `backend/data/uploads/`
- Usage tracked in SQLite by default; set `DATABASE_URL` for Postgres
