"""
DocuMind — FastAPI Backend
AI-powered document analysis platform
Author: Muhammad Sami
"""

import os
import json
import httpx
from fastapi import FastAPI, Request, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(
    title="DocuMind API",
    description="AI-powered document intelligence platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages"
MODEL = "claude-sonnet-4-20250514"
MAX_TOKENS = 1000


# ── Request/Response Models ──────────────────────────────────────────────────

class AnalyzeRequest(BaseModel):
    content: str
    mode: str = "comprehensive"

class ChatRequest(BaseModel):
    question: str
    document_context: str

class AnalysisResult(BaseModel):
    title: str
    documentType: str
    summary: str
    keyInsights: list[str]
    topics: list[str]
    sentiment: str
    sentimentScore: int
    readabilityScore: int
    complexityScore: int
    wordCount: int
    keyEntities: list[str]
    actionItems: list[str]

class ChatResponse(BaseModel):
    answer: str


# ── Prompts ───────────────────────────────────────────────────────────────────

ANALYSIS_SCHEMA = """{
  "title": "short document title or main topic",
  "documentType": "e.g. Research Paper / Contract / Article / Report / Email",
  "summary": "2-3 sentence summary in plain language",
  "keyInsights": ["insight 1", "insight 2", "insight 3", "insight 4"],
  "topics": ["topic1", "topic2", "topic3", "topic4"],
  "sentiment": "Positive | Negative | Neutral | Mixed",
  "sentimentScore": 80,
  "readabilityScore": 75,
  "complexityScore": 60,
  "wordCount": 450,
  "keyEntities": ["entity1", "entity2", "entity3"],
  "actionItems": ["action 1", "action 2", "action 3"]
}"""

BASE_INSTRUCTION = f"""You are DocuMind, an expert document intelligence engine.
Analyze the provided document thoroughly.
Return ONLY a valid JSON object matching the exact schema below.
No preamble, no explanation, no markdown fences — raw JSON only.
Schema: {ANALYSIS_SCHEMA}"""

PROMPTS = {
    "comprehensive": BASE_INSTRUCTION + "\nFocus: Full deep analysis covering all fields with maximum detail. Scores range 0-100.",
    "summary": BASE_INSTRUCTION + "\nFocus: Concise summarization. Make summary 4-5 sentences. Keep keyInsights to 3 most important.",
    "insights": BASE_INSTRUCTION + "\nFocus: Extract maximum actionable value. Provide 5-6 keyInsights and 4-5 actionItems.",
    "sentiment": BASE_INSTRUCTION + "\nFocus: Tone, emotion, persuasion analysis. sentimentScore: 0=very negative, 50=neutral, 100=very positive.",
}


# ── Helpers ───────────────────────────────────────────────────────────────────

async def call_anthropic(system_prompt: str, user_message: str) -> str:
    """Call Anthropic API and return raw text response."""
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="ANTHROPIC_API_KEY not set in environment")

    headers = {
        "Content-Type": "application/json",
        "x-api-key": api_key,
        "anthropic-version": "2023-06-01",
    }
    payload = {
        "model": MODEL,
        "max_tokens": MAX_TOKENS,
        "system": system_prompt,
        "messages": [{"role": "user", "content": user_message}],
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(ANTHROPIC_API_URL, headers=headers, json=payload)

    if response.status_code != 200:
        detail = response.json().get("error", {}).get("message", f"API error {response.status_code}")
        raise HTTPException(status_code=502, detail=detail)

    data = response.json()
    text = data.get("content", [{}])[0].get("text", "")
    if not text:
        raise HTTPException(status_code=502, detail="Empty response from Anthropic API")
    return text


def parse_json_response(raw: str) -> dict:
    """Strip markdown fences and parse JSON."""
    clean = raw.replace("```json", "").replace("```", "").strip()
    return json.loads(clean)


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/")
async def index(request: Request):
    """Serve the main frontend."""
    return templates.TemplateResponse("index.html", {"request": request})


@app.post("/api/analyze", response_model=AnalysisResult)
async def analyze_document(body: AnalyzeRequest):
    """
    Analyze a document using the selected mode.
    Modes: comprehensive | summary | insights | sentiment
    """
    if body.mode not in PROMPTS:
        raise HTTPException(status_code=400, detail=f"Invalid mode. Choose from: {list(PROMPTS.keys())}")

    system_prompt = PROMPTS[body.mode]
    user_message = f"Analyze this document:\n\n{body.content[:4500]}"

    raw = await call_anthropic(system_prompt, user_message)

    try:
        result = parse_json_response(raw)
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=502, detail=f"Failed to parse AI response as JSON: {e}")

    return result


@app.post("/api/chat", response_model=ChatResponse)
async def chat_with_document(body: ChatRequest):
    """
    Answer a question grounded in the uploaded document context.
    """
    system_prompt = f"""You are DocuMind, a helpful document assistant.
Answer questions accurately and concisely based ONLY on the document content below.
If the answer is not in the document, say so clearly.
Keep answers under 150 words unless more detail is genuinely needed.

Document content:
---
{body.document_context[:3500]}
---"""

    answer = await call_anthropic(system_prompt, body.question)
    return ChatResponse(answer=answer)


@app.get("/api/health")
async def health():
    """Health check endpoint."""
    return {"status": "ok", "model": MODEL, "version": "1.0.0"}


@app.get("/api/modes")
async def get_modes():
    """Return available analysis modes."""
    return {
        "modes": [
            {"id": "comprehensive", "label": "Comprehensive", "description": "Full deep analysis"},
            {"id": "summary",       "label": "Quick Summary",  "description": "Key points fast"},
            {"id": "insights",      "label": "Key Insights",   "description": "Actionable findings"},
            {"id": "sentiment",     "label": "Sentiment",      "description": "Tone & emotion"},
        ]
    }
