# VivasAI — Tamil Nadu Agricultural Multi-Agent Advisory System

## Overview
VivasAI is a 5-agent AI advisory system that gives Tamil Nadu farmers expert-level
agricultural guidance in Tamil and English, instantly. It targets the Agents for Good
track, addressing a critical real-world problem: 70%+ of Tamil Nadu's 9 million farmers
are small/marginal landholders with zero access to expert agronomic advice.

## Problem
A single wrong decision — wrong pesticide, wrong sell time, misdiagnosed disease — can
wipe out an entire harvest and push a farming family into debt. Agricultural extension
officers cover thousands of farmers each, making personalised advice impossible at scale.

## Solution
VivasAI runs 5 specialised Claude Sonnet agents in an orchestrated pipeline:
- 4 specialist agents run in parallel (Weather, Crop Expert, Pest Detector, Market Intel)
- 1 synthesis agent consolidates all outputs into a bilingual Tamil + English advisory

## Agent Architecture
```
Farmer Query (Tamil/English text)
         │
         ▼
  Orchestrator (Context Builder)
    │       │       │       │
    ▼       ▼       ▼       ▼
 Weather  Crop    Pest   Market
 Agent   Expert  Detect  Intel
 (async) (async) (async) (async)
    │       │       │       │
    └───────┴───────┴───────┘
                │
                ▼
         Synthesis Agent
                │
                ▼
    ┌─────────────────────┐
    │  Tamil Summary      │
    │  English Summary    │
    │  3 Priority Actions │
    │  Farm Health Score  │
    │  Govt Schemes       │
    │  Encouragement      │
    └─────────────────────┘
```

## Kaggle Course Concepts Used
1. **Agent Foundations (Day 1)**: Specialised system prompts; role-based reasoning
2. **Tools & Interoperability (Day 2)**: Multi-agent communication via context passing
3. **Memory & Context (Day 3)**: Synthesis agent holds full context of 4 agent outputs
4. **Quality & Security (Day 4)**: JSON schema enforcement, severity validation, error fallbacks
5. **Production Deployment (Day 5)**: FastAPI async server, CORS, .env config, Railway deploy

## Tech Stack
- Claude Sonnet 4.6 (all 5 agents)
- FastAPI + Python asyncio (parallel execution)
- Vanilla JS standalone demo (demo.html — works without any server)
- Tamil Unicode output (bilingual)
- Sarvam AI Bulbul TTS (optional Tamil audio)

## Impact
- 9 million Tamil Nadu farmers across 38 districts
- 15 major crops covered
- Bilingual: Tamil script + English
- Response time: ~10 seconds (parallel agents)
- Cost: ~₹0.25 per query

## Live Demo
Open demo.html in any browser — no server or setup needed.

## Video
https://youtu.be/RECORD_AND_ADD_LINK

## GitHub
https://github.com/deepesh-ceg/vivasai
