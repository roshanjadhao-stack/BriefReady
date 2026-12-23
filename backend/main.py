from __future__ import annotations
import json, os, re, urllib.request, urllib.error
from typing import Literal
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="BriefReady API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_credentials=False,
    allow_methods=["*"], allow_headers=["*"]
)

Category = Literal["confirmed", "unclear", "missing"]

class AnalyzeRequest(BaseModel):
    text: str = Field(min_length=10, max_length=12000)

class Item(BaseModel):
    id: str
    title: str
    category: Category
    evidence_state: str
    quote: str = ""
    note: str = ""
    approved: bool = False
    priority: int = 3

class AnalyzeResponse(BaseModel):
    source: str
    mode: str
    items: list[Item]
    questions: list[str]
    checklist: list[str]
    warnings: list[str]

def make_id(s: str, i: int) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:24] + f"-{i}"

def deterministic_extract(source: str) -> list[dict]:
    s = source.strip()
    items = []
    def add(title, category, state, quote="", note="", priority=3):
        if not any(x["title"].lower() == title.lower() for x in items):
            items.append({"id": make_id(title, len(items)+1), "title": title,
                          "category": category, "evidence_state": state,
                          "quote": quote, "note": note, "approved": False,
                          "priority": priority})
    # Extract explicit domain/project and deliverable phrases conservatively.
    patterns = [
        (r"\b(e-commerce|ecommerce|online store|website|mobile app|web app|dashboard|portfolio|booking app|attendance app)\b", "Project type"),
        (r"\b(clothing brand|fashion brand|restaurant|school|college|hospital|gym|small business|startup)\b", "Business / domain"),
        (r"\b(login|sign[- ]?up|authentication|user registration)\b", "Authentication"),
        (r"\b(admin panel|admin dashboard|teacher portal|student portal|customer portal)\b", "User portal"),
        (r"\b(payment gateway|online payment|upi|cash on delivery|card payment)\b", "Payment"),
        (r"\b(booking|appointment|reservation)\b", "Booking capability"),
        (r"\b(search|filter|sorting)\b", "Search and filtering"),
        (r"\b(notification|email alert|sms alert)\b", "Notifications"),
        (r"\b(report|analytics|analytics dashboard)\b", "Reports / analytics"),
        (r"\b(source code|documentation|deployment|hosting)\b", "Handover / deployment"),
    ]
    for pat, label in patterns:
        m = re.search(pat, s, re.I)
        if m:
            add(f"{label}: {m.group(0)}", "confirmed", "Stated", m.group(0),
                "Extracted from the request. Review the meaning before approval.", 2)
    # Preserve explicit dates and numbers as stated evidence, but don't infer scope.
    for m in re.finditer(r"\b(?:by|before|on|deadline|due)\s+(?:the\s+)?(?:\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}\s+[A-Za-z]+\s+\d{4}|[A-Za-z]+\s+\d{1,2}(?:,\s*\d{4})?)", s, re.I):
        add("Timeline: " + m.group(0), "confirmed", "Stated", m.group(0),
            "A date-like phrase was found; confirm the intended milestone.", 1)
    vague = ["modern", "quickly", "fast", "user-friendly", "attractive", "best", "secure",
             "easy", "professional", "low cost", "soon", "high quality", "as soon as possible"]
    for word in vague:
        m = re.search(r"\b" + re.escape(word) + r"\b", s, re.I)
        if m:
            add(f"Define “{m.group(0)}”", "unclear", "Ambiguous", m.group(0),
                "This wording needs a measurable definition or example.", 1)
    # Standard discovery gaps. These remain missing unless directly addressed.
    missing_checks = [
        ("Number of pages / screens", [r"\b\d+\s+(?:pages|screens)\b"]),
        ("Required features and user roles", [r"\b(features?|modules?|roles?)\b"]),
        ("Payment requirements", [r"\b(payment|upi|cash on delivery|gateway)\b"]),
        ("Content owner and assets", [r"\b(content|images|logo|assets|copywriting)\b"]),
        ("Acceptance criteria", [r"\b(acceptance criteria|success criteria|done when)\b"]),
        ("Delivery date and milestones", [r"\b(by|before|deadline|due date|delivery date)\b"]),
        ("Budget and constraints", [r"\b(budget|₹|inr|cost limit)\b"]),
        ("Reference designs / examples", [r"\b(reference|inspiration|example site|figma)\b"]),
    ]
    for title, pats in missing_checks:
        if not any(re.search(p, s, re.I) for p in pats):
            add(title, "missing", "Unknown", "", "Not established in the supplied request. To be confirmed.", 2)
    return items

def call_gemini(source: str) -> list[dict] | None:
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        return None
    prompt = """Extract requirements from the user request. Return ONLY JSON array.
Each item keys: title, category (confirmed|unclear|missing), evidence_state, quote, note, priority (1 highest to 5).
Rules: confirmed items must have an exact verbatim quote from the request. Never invent details.
Vague subjective terms are unclear. Details not supplied are missing. Keep titles concise.
Request:
""" + source
    body = json.dumps({"contents":[{"parts":[{"text":prompt}]}],
                       "generationConfig":{"temperature":0.1,"responseMimeType":"application/json"}}).encode()
    req = urllib.request.Request(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key="+key,
        data=body, headers={"Content-Type":"application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            data = json.loads(resp.read().decode())
        raw = data["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(raw)
        if not isinstance(parsed, list): return None
        out=[]
        for i,x in enumerate(parsed[:60]):
            cat=x.get("category","missing")
            if cat not in ("confirmed","unclear","missing"): cat="unclear"
            quote=str(x.get("quote",""))
            if cat=="confirmed" and (not quote or quote not in source):
                cat="unclear"
            title=str(x.get("title","Requirement"))[:140]
            out.append({"id":make_id(title,i+1),"title":title,"category":cat,
                        "evidence_state":str(x.get("evidence_state","Unknown"))[:40],
                        "quote":quote if quote in source else "",
                        "note":str(x.get("note","Review this item."))[:300],
                        "approved":False,"priority":max(1,min(5,int(x.get("priority",3))))})
        return out or None
    except Exception:
        return None

def build_questions(items):
    templates = {
      "Number of pages / screens":"How many pages or screens are required, and what should each contain?",
      "Required features and user roles":"Which features are essential, and which user roles need access?",
      "Payment requirements":"Are payments required? If yes, which methods and payment provider should be supported?",
      "Content owner and assets":"Who will provide the text, images, logo, and other content?",
      "Acceptance criteria":"What exact conditions must be met for the project to be accepted?",
      "Delivery date and milestones":"What is the target delivery date, and are there intermediate milestones?",
      "Budget and constraints":"What is the approved budget and any technical or platform constraints?",
      "Reference designs / examples":"Can you share reference websites, screenshots, or a design direction?",
    }
    questions=[]
    for x in sorted(items, key=lambda z:(z["priority"], z["title"])):
        if x["category"]=="missing" and x["title"] in templates:
            questions.append(("[P%d] "%x["priority"])+templates[x["title"]])
        elif x["category"]=="unclear":
            questions.append(("[P1] Please define "+x["title"].replace("Define ","")+
                              " with a concrete example or measurable expectation."))
    return questions[:12]

@app.get("/api/health")
def health():
    return {"status":"ok","service":"BriefReady API","ai_enabled":bool(os.getenv("GEMINI_API_KEY"))}

@app.post("/api/analyze", response_model=AnalyzeResponse)
def analyze(payload: AnalyzeRequest):
    source=payload.text.strip()
    ai=call_gemini(source)
    items=ai if ai else deterministic_extract(source)
    # Deterministic evidence validation is authoritative.
    for x in items:
        if x["category"]=="confirmed":
            if not x.get("quote") or x["quote"] not in source:
                x["category"]="unclear"
                x["evidence_state"]="Undecided"
                x["note"]="No exact source quote could be verified. Human review required."
    checklist=[x["title"] for x in items if x["category"]=="confirmed"]
    warnings=["AI extraction is a proposal, not proof of semantic correctness.",
              "Review every item and approve it before sharing.",
              "No requirements are stored by this API."]
    return {"source":source,"mode":"Gemini AI + deterministic validation" if ai else "Deterministic live analysis (configure GEMINI_API_KEY for AI-assisted extraction)",
            "items":items,"questions":build_questions(items),"checklist":checklist,"warnings":warnings}
