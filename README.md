# RetinaScan AI

Research-stage AI-powered retinal image screening platform built with React 19, Vite, Tailwind CSS v4, Three.js, FastAPI, PyTorch, and Supabase.

> **Research-Use Disclaimer:** RetinaScan AI is an experimental screening-support and research platform. It is not a certified medical device and does not provide medical diagnoses, prescriptions, or treatment plans.

## Project Structure

- `frontend/` — React 19 + TypeScript + Vite + Tailwind CSS v4 + React Three Fiber UI
- `backend/` — FastAPI + Uvicorn + Pydantic + OpenCV + ReportLab PDF service
- `ml/` — PyTorch RFMiD dataset inspection, training, evaluation, Grad-CAM, and Colab notebook
- `supabase/` — PostgreSQL migrations, private storage bucket, and Row-Level Security policies
- `docs/` — Model checkpoint integration guide

## Local Setup

### 1. Frontend
```powershell
cd frontend
npm install
npm run dev
```

### 2. Backend
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 3. Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
