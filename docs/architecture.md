# VivasAI — Architecture Documentation

## Multi-Agent System Design

### Agent Communication Flow
```
User Input
    │
    ▼
Context Builder
    │  (builds a shared context string for all agents)
    ▼
┌─────────────────────────────────────────────┐
│           Parallel Execution Layer          │
│                                             │
│  🌦 Weather   🌾 Crop   🔬 Pest   📊 Market │
│   Agent      Expert   Detector   Intel     │
│  (async)    (async)   (async)   (async)    │
└──────────────┬──────────────────────────────┘
               │  all 4 complete (Promise.all)
               ▼
          🧠 Synthesis Agent
         (reads all 4 outputs)
               │
               ▼
        Final Advisory Output
        ├── Tamil Summary (5 sentences)
        ├── English Summary
        ├── 3 Priority Actions
        ├── Farm Health Score (0-100)
        ├── Government Schemes (2)
        └── Encouragement (Tamil)
```

## Course Concepts Mapping (Kaggle)

### Day 1 — Agent Foundations
- Each agent has a specialised system prompt defining its role
- Orchestrator decides which agents to activate
- Agent reasoning via Claude Sonnet 4.6

### Day 2 — Tools & Interoperability
- Weather API integration (OpenWeather)
- Sarvam AI Bulbul TTS for Tamil audio
- Agent-to-agent communication via context passing
- MCP-ready architecture for future tool extensions

### Day 3 — Memory & Context
- Synthesis agent holds full context of all 4 specialist outputs
- Shared context string passed to all agents
- Session persistence via Supabase (optional)
- Farmer profile memory across sessions

### Day 4 — Quality & Security
- JSON schema enforcement on all agent outputs
- Severity validation (Low/Medium/High constraint)
- Fallback error handling on each agent
- Input sanitisation before context building

### Day 5 — Production Deployment
- FastAPI async server with uvicorn
- CORS middleware for frontend-backend separation
- Environment variable config (.env)
- Railway / Render / Vercel deployment ready

## API Schema

### POST /api/advisory
```json
Request:
{
  "farmer_name": "Murugan",
  "district": "Thanjavur",
  "crop_en": "Rice",
  "crop_ta": "நெல்",
  "month": "June",
  "problem": "Yellow leaves after heavy rain"
}

Response:
{
  "success": true,
  "agents": {
    "weather":    { "weatherSummary": "...", "tamilWeatherAdvice": "..." },
    "crop_expert":{ "diagnosis": "...", "tamilCropAdvice": "..." },
    "pest_detector":{ "identifiedThreat": "...", "severity": "Medium", ... },
    "market_intel":{ "priceRange": "₹1800-2200/quintal", "priceTrend": "Stable", ... },
    "synthesis":  { "tamilSummary": "...", "overallScore": 72, ... }
  }
}
```

## Extending VivasAI

### Add a new agent
1. Create a new async function in `backend/main.py`
2. Add to `AGENTS` constant in `frontend/src/App.jsx`
3. Include in `Promise.all()` parallel execution
4. Pass result to synthesis agent

### Add Sarvam AI TTS
```python
import httpx

async def text_to_speech_tamil(text: str) -> bytes:
    async with httpx.AsyncClient() as client:
        r = await client.post(
            "https://api.sarvam.ai/text-to-speech",
            headers={"API-Subscription-Key": os.environ["SARVAM_API_KEY"]},
            json={
                "inputs": [text],
                "target_language_code": "ta-IN",
                "speaker": "meera",
                "model": "bulbul:v1"
            }
        )
        return r.json()["audios"][0]
```

### Add Real-Time Weather
```python
import httpx

async def get_weather(district: str) -> dict:
    coords = DISTRICT_COORDS[district]  # pre-built mapping
    async with httpx.AsyncClient() as client:
        r = await client.get(
            "https://api.openweathermap.org/data/2.5/weather",
            params={"lat": coords["lat"], "lon": coords["lon"],
                    "appid": os.environ["OPENWEATHER_API_KEY"], "units": "metric"}
        )
        return r.json()
```
