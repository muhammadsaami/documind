# DocuMind 🐍 — AI Document Intelligence (Python + FastAPI)

> Upload any document. Get instant AI-powered summaries, key insights, sentiment scores — and chat with your content in real time.

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python 3.11+, FastAPI, Uvicorn |
| AI / LLM | Anthropic API (claude-sonnet) |
| Frontend | HTML, CSS, Vanilla JS |
| HTTP Client | httpx (async) |
| Templating | Jinja2 |
| Config | python-dotenv |

## 📁 Project Structure

```
documind/
├── run.py                   # Entry point — python run.py
├── requirements.txt
├── .env.example             # Copy to .env and add your API key
├── app/
│   └── main.py              # FastAPI app — all routes & logic
├── templates/
│   └── index.html           # Jinja2 HTML template
└── static/
    ├── css/main.css          # Dark fintech UI styles
    ├── js/app.js             # Frontend logic (calls /api/*)
    └── img/favicon.svg
```

## ⚡ Quick Start

### 1. Clone the repo
```bash
git clone https://github.com/muhammadsaami/documind.git
cd documind
```

### 2. Create virtual environment
```bash
python -m venv venv
source venv/bin/activate        # Mac/Linux
venv\Scripts\activate           # Windows
```

### 3. Install dependencies
```bash
pip install -r requirements.txt
```

### 4. Add your API key
```bash
cp .env.example .env
# Open .env and set:
# ANTHROPIC_API_KEY=sk-ant-your-key-here
```

Get your key at [console.anthropic.com](https://console.anthropic.com)

### 5. Run the app
```bash
python run.py
```

Visit **http://localhost:8000** 🚀

## 🔌 REST API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Serve the web app |
| POST | `/api/analyze` | Analyze a document |
| POST | `/api/chat` | Chat with document context |
| GET | `/api/health` | Health check |
| GET | `/api/modes` | List analysis modes |

### POST /api/analyze
```json
{
  "content": "your document text here...",
  "mode": "comprehensive"
}
```
Modes: `comprehensive` · `summary` · `insights` · `sentiment`

### POST /api/chat
```json
{
  "question": "What are the main findings?",
  "document_context": "your document text here..."
}
```

## 🎯 Features

- 📄 **Multi-format** — TXT, MD, CSV, PDF (text-based)
- 🧠 **4 Analysis Modes** — Comprehensive, Summary, Insights, Sentiment
- 📊 **Visual Scores** — Sentiment, Readability, Complexity (0–100)
- 💡 **Key Insights + Action Items** — auto-extracted
- 💬 **Document Chat** — grounded Q&A using document context
- 🔒 **Privacy first** — no data stored; everything in-session
- ⚡ **Async FastAPI** — non-blocking, production-ready backend

## 📄 License

MIT © [Muhammad Sami](https://github.com/muhammadsaami)
