# BriefReady — Real-Time Working Project

A full-stack, user-friendly MVP for turning informal project requests into evidence-backed requirements.

## What works
- React + Vite frontend and FastAPI backend
- Live request analysis through an API
- Confirmed / Unclear / Missing requirement classification
- Exact source-quote verification for stated requirements
- Editable items, category changes, approval, and manual additions
- Generated project brief, deliverables checklist, and prioritised clarification questions
- Copy actions and browser Print / Save as PDF
- Optional Gemini AI extraction when an API key is configured; transparent deterministic extraction fallback when it is not
- No database: requests are processed in memory and are not stored by this app

## Run on Windows

### 1. Backend (PowerShell window 1)
```powershell
cd .\BriefReady_RealTime_Working_Project\backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```
If PowerShell blocks activation, run the server without activation:
```powershell
py -m pip install -r requirements.txt
py -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend (PowerShell window 2)
Install Node.js 20+ first, then:
```powershell
cd .\BriefReady_RealTime_Working_Project\frontend
npm install
npm run dev
```
Open the URL printed by Vite, usually `http://localhost:5173`.

## Optional real AI mode (Gemini)
The app works without a key using its deterministic extraction engine. To enable AI-assisted extraction:
1. Create a Gemini API key in Google AI Studio.
2. Set it in the backend terminal before starting the server:
```powershell
$env:GEMINI_API_KEY="YOUR_API_KEY"
```
3. Restart Uvicorn. Never put the key in frontend source code or commit it to GitHub.

The backend validates AI-produced quotes against the original request. A matching quote only proves that the text exists; human review is still required.

## Deployment
- Frontend: deploy `frontend` to Vercel; framework Vite, build `npm run build`, output `dist`.
- Backend: deploy `backend` to a Python host that supports FastAPI/Uvicorn. Set `GEMINI_API_KEY` as a server environment variable if using AI mode.
- Set `VITE_API_URL` in the frontend deployment to the public backend URL, for example `https://your-api.example.com`.

## Honest MVP boundary
This is a working requirement-clarification tool, not a legal contract, guaranteed project estimate, payment system, freelancer marketplace, or project-management platform. Human review is required before sharing.
