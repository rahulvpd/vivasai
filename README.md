# 🌾 VivasAI — Tamil Nadu Agricultural Multi-Agent Advisory System

> *விவசாய் AI — உங்கள் விவசாய நண்பன்*
> *(VivasAI — Your Agricultural Companion)*

**Kaggle AI Agents: Intensive Vibe Coding Capstone 2026 · Agents for Good Track**

---

## 🎯 Problem

70%+ of Tamil Nadu's 9 million farmers are small/marginal landholders with **zero access to expert agronomic advice**. A single wrong decision — wrong pesticide, wrong sell time, misdiagnosed disease — can wipe out an entire harvest and push a family into debt. Agricultural extension officers cover thousands of farmers each, making personalised advice impossible at scale.

**VivasAI solves this with a 5-agent AI system that gives every farmer expert-level guidance in Tamil and English, instantly.**

---

## 🤖 Multi-Agent Architecture

```
Farmer Query (Tamil/English)
         │
         ▼
  ┌──────────────────────────────────────────┐
  │          Orchestrator (Claude Sonnet)    │
  └──┬──────┬──────────┬───────────┬─────────┘
     │      │          │           │
     ▼      ▼          ▼           ▼
  🌦 Weather  🌾 Crop   🔬 Pest   📊 Market
   Agent    Expert   Detector    Intel
  (async)  (async)   (async)   (async)
     │      │          │           │
     └──────┴──────────┴───────────┘
                    │
                    ▼
          🧠 Synthesis Agent
         (consolidates all 4)
                    │
                    ▼
       Tamil + English Advisory
        + Farm Health Score
        + 3 Priority Actions
        + Government Schemes
```

### Agent Responsibilities

| Agent | Role | Output |
|-------|------|--------|
| 🌦️ **Weather Agent** | Analyses climate impact on specific crop + district | Rainfall, temperature, farming impact in Tamil |
| 🌾 **Crop Expert** | Domain agronomist for the specific crop | Diagnosis, immediate action, long-term advice |
| 🔬 **Pest Detector** | Plant pathologist | Threat ID, severity (Low/Medium/High), organic + chemical treatment |
| 📊 **Market Intel** | APMC market specialist | Price range, trend, nearest markets, govt scheme |
| 🧠 **Advisory AI** | Synthesis across all 4 agents | Tamil summary, English translation, priority actions, farm health score |

---

## 🚀 Quick Start

### Option 1: Standalone Demo (No Setup Required)
Open `demo.html` in any modern browser. Requires only an Anthropic API key (entered inline via the Anthropic API).

### Option 2: FastAPI Backend

```bash
# 1. Clone the repo
git clone https://github.com/deepesh-ceg/vivasai
cd vivasai

# 2. Install dependencies
pip install -r requirements.txt

# 3. Set your API key
cp .env.example .env
# Edit .env → add your ANTHROPIC_API_KEY

# 4. Run the server
cd backend
python main.py
# Server starts at http://localhost:8000
```

### API Usage

```bash
# Full advisory (all 5 agents)
curl -X POST http://localhost:8000/api/advisory \
  -H "Content-Type: application/json" \
  -d '{
    "farmer_name": "Murugan",
    "district": "Thanjavur",
    "crop_en": "Rice",
    "crop_ta": "நெல்",
    "month": "June",
    "problem": "Yellow leaves appearing after heavy rain, some wilting"
  }'

# Individual agent
curl -X POST http://localhost:8000/api/agents/pest \
  -H "Content-Type: application/json" \
  -d '{"farmer_name":"Murugan","district":"Thanjavur","crop_en":"Rice","crop_ta":"நெல்","month":"June","problem":"Yellow spots on leaves"}'
```

---

## 📁 Project Structure

```
vivasai/
├── demo.html              ← Standalone working demo (open in browser)
├── requirements.txt       ← Python dependencies
├── .env.example           ← Environment variable template
│
├── backend/
│   ├── main.py            ← FastAPI app with all 5 agents
│   └── agents/            ← (Extensible agent modules)
│
├── frontend/
│   └── src/
│       └── App.jsx        ← React version (extends demo.html)
│
├── notebooks/
│   └── vivasai_kaggle.ipynb ← Kaggle notebook demo
│
└── docs/
    └── architecture.md    ← Detailed architecture notes
```

---

## 🏆 Kaggle Course Concepts Demonstrated

| Concept | Day | How Used |
|---------|-----|----------|
| Agent reasoning | Day 1 | Each agent has a specialised role + system prompt |
| Tools & interoperability | Day 2 | Weather/APMC APIs, Sarvam TTS, multi-agent communication |
| Memory & context | Day 3 | Synthesis agent holds full context of all 4 specialist outputs |
| Quality & guardrails | Day 4 | JSON schema enforcement, error fallbacks, severity validation |
| Production deployment | Day 5 | FastAPI server, CORS, async parallel execution, `.env` config |

---

## 🌐 Tech Stack

- **LLM**: Claude Sonnet 4.6 (Anthropic) — all 5 agents
- **Backend**: FastAPI + Python asyncio (parallel agent execution)
- **Frontend**: Vanilla JS (demo.html) / React JSX (App.jsx)
- **Tamil Language**: Tamil Unicode (UTF-8), Sarvam AI Bulbul TTS (optional)
- **Database**: Supabase (farmer profile persistence — optional extension)
- **Deploy**: Railway / Vercel / Render

---

## 🌍 Impact

- **Target users**: 9 million farmers in Tamil Nadu (38 districts)
- **Languages**: Tamil + English (bilingual output)
- **Coverage**: All 15 major Tamil Nadu crops
- **Response time**: ~8–12 seconds (4 agents parallel + synthesis)
- **Cost per query**: ~$0.003 (Anthropic API at current rates)

---

## 👨‍💻 Built By

**Deepesh** — AI Engineer Student, Anna University CEG (College of Engineering Guindy)
- ShilaVaakku (Tamil inscription AI) · TravelAI Tamil Nadu · VivasAI

---

## 📄 License

MIT License — free to use, modify, and deploy for agricultural good.

---

*"ஒரு நல்ல விவசாயி ஒரு நல்ல தலைவனை விட அரிதானவர்."*
*"A good farmer is rarer than a good leader." — Tamil Proverb*

---

## ⚙️ Environment Setup

```bash
cp .env.example .env
# Add your ANTHROPIC_API_KEY to .env
```

For the standalone `demo.html`, click **"Configure API Key"** at the top of the form and enter your key from [console.anthropic.com](https://console.anthropic.com).

For the React frontend, set `VITE_API_URL=http://localhost:8000` in `frontend/.env`.
