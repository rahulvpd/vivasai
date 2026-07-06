"""
VivasAI — Tamil Nadu Agricultural Multi-Agent Advisory System
FastAPI Backend · Powered by Google Gemini 2.0 Flash
Kaggle AI Agents Capstone 2026
"""

import os
import re
import json
import asyncio
from typing import Optional

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL   = os.environ.get("GEMINI_MODEL", "gemini-2.0-flash")
GEMINI_URL     = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"

NVIDIA_API_KEY = os.environ.get("NVIDIA_API_KEY", "")
NVIDIA_URL     = "https://ai.api.nvidia.com/v1/cv/nvidia/nv-grounding-dino"
NVIDIA_POLL    = "https://ai.api.nvidia.com/v1/status/"
NV_CLASSES     = "disease spot . leaf blight . yellowing . brown spot . pest damage . wilting . fungal lesion . insect hole . rust . powdery mildew"

# ── NVIDIA LocateAnything-3B ───────────────────────────────────────────────────
LOCATEANYTHING_URL = os.environ.get("LOCATEANYTHING_URL", "https://integrate.api.nvidia.com/v1/chat/completions")
LOCATEANYTHING_MODEL = os.environ.get("LOCATEANYTHING_MODEL", "nvidia/locateanything-3b")
LOCATEANYTHING_PROMPT = (
    "Locate all visible plant diseases, pest damage, leaf spots, yellowing, "
    "wilting, brown patches, fungal lesions, insect holes, rust marks, "
    "and powdery mildew in this crop image. "
    "Return bounding boxes for each detected region."
)

app = FastAPI(
    title="VivasAI API",
    description="Multi-Agent Agricultural Advisory for Tamil Nadu — Powered by Google Gemini",
    version="2.0.0"
)

ALLOWED_ORIGINS = os.environ.get("ALLOWED_ORIGINS", "*").split(",")
app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS,
                   allow_methods=["GET","POST"], allow_headers=["*"])

# ── Schemas ────────────────────────────────────────────────────────────────────
class AdvisoryRequest(BaseModel):
    farmer_name: str = Field(..., max_length=100)
    district:    str = Field(..., max_length=60)
    crop_en:     str = Field(..., max_length=60)
    crop_ta:     str = Field(..., max_length=60)
    month:       str = Field(..., max_length=20)
    problem:     str = Field(..., max_length=1000)
    image_base64: Optional[str] = None

# ── Gemini Caller ──────────────────────────────────────────────────────────────
async def call_agent(system_prompt: str, user_message: str) -> dict:
    """Call Gemini with JSON mode — no markdown parsing needed. Handles transient 429 rate limits with exponential backoff."""
    text = ""
    max_retries = 4
    base_delay = 2.0
    
    for attempt in range(max_retries):
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                r = await client.post(
                    f"{GEMINI_URL}?key={GEMINI_API_KEY}",
                    json={
                        "system_instruction": {"parts": [{"text": system_prompt}]},
                        "contents": [{"role": "user", "parts": [{"text": user_message}]}],
                        "generationConfig": {
                            "temperature": 0.7,
                            "responseMimeType": "application/json"
                        }
                    }
                )
                if r.status_code == 429:
                    if attempt == max_retries - 1:
                        r.raise_for_status()
                    import random
                    sleep_time = (base_delay ** attempt) + random.uniform(0.5, 1.5)
                    await asyncio.sleep(sleep_time)
                    continue
                    
                r.raise_for_status()
                d = r.json()
                text = d["candidates"][0]["content"]["parts"][0]["text"]
                return json.loads(text)
        except json.JSONDecodeError:
            match = re.search(r'\{[\s\S]*\}', text)
            try: return json.loads(match.group(0))
            except: return {"_raw": text[:400]}
        except Exception as e:
            if attempt == max_retries - 1:
                return {"_error": str(e)}
            await asyncio.sleep(base_delay)
    return {"_error": "Max retries exceeded"}

# ── NVIDIA Grounding DINO Caller ───────────────────────────────────────────────
async def poll_nvidia(req_id: str, attempts: int = 0) -> dict:
    if attempts > 20:
        return {"_error": "NVIDIA timeout after polling"}
    await asyncio.sleep(1.5)
    try:
        async with httpx.AsyncClient() as client:
            headers = {"Authorization": f"Bearer {NVIDIA_API_KEY}"}
            r = await client.get(f"{NVIDIA_POLL}{req_id}", headers=headers)
            if r.status_code == 202:
                return await poll_nvidia(req_id, attempts + 1)
            if not r.is_success:
                return {"_error": f"NVIDIA poll error {r.status_code}"}
            return r.json()
    except Exception as e:
        return {"_error": str(e)}

async def call_nvidia_grounding_dino(image_base64: str) -> dict:
    """Call NVIDIA Grounding DINO API with the base64 image."""
    if not NVIDIA_API_KEY:
        return {"_error": "NVIDIA_API_KEY not configured"}
    
    if "," in image_base64:
        image_data = image_base64.split(",")[1]
    else:
        image_data = image_base64
        
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            headers = {
                "Authorization": f"Bearer {NVIDIA_API_KEY}",
                "Content-Type": "application/json",
                "Accept": "application/json"
            }
            payload = {
                "model": "nvidia/nv-grounding-dino",
                "messages": [
                  {
                    "role": "user",
                    "content": [
                      {
                        "type": "text",
                        "text": NV_CLASSES
                      },
                      {
                        "type": "image_url",
                        "image_url": {
                          "url": f"data:image/jpeg;base64,{image_data}"
                        }
                      }
                    ]
                  }
                ],
                "threshold": 0.25
            }
            
            r = await client.post(NVIDIA_URL, json=payload, headers=headers)
            if r.status_code == 202:
                req_id = r.headers.get("NVCF-REQID") or r.headers.get("nvcf-reqid")
                if not req_id:
                    return {"_error": "NVIDIA returned 202 but no request ID"}
                return await poll_nvidia(req_id)
                
            if not r.is_success:
                try:
                    e = r.json()
                    err_msg = e.get("detail") or e.get("message") or r.reason_phrase
                except:
                    err_msg = r.reason_phrase
                return {"_error": f"NVIDIA {r.status_code}: {err_msg}"}
                
            return r.json()
    except Exception as e:
        return {"_error": f"NVIDIA API Error: {str(e)}"}

# ── NVIDIA LocateAnything-3B Caller ────────────────────────────────────────────
def parse_locateanything_boxes(text: str) -> list:
    """Parse <box> tags from LocateAnything response into detection list."""
    detections = []
    # Pattern: <box>x1, y1, x2, y2</box> or <box><x1><y1><x2><y2></box>
    # Try token-style first: <box><123><456><789><012></box>
    token_pattern = re.findall(r'<box>\s*<(\d+)>\s*<(\d+)>\s*<(\d+)>\s*<(\d+)>\s*</box>', text)
    if token_pattern:
        for match in token_pattern:
            x1, y1, x2, y2 = [int(v) / 1000.0 for v in match]
            detections.append({
                "label": "crop anomaly",
                "bbox": [x1, y1, x2, y2],
                "score": None,
                "source": "locateanything"
            })
        return detections
    # Try comma-separated: <box>x1, y1, x2, y2</box>
    comma_pattern = re.findall(r'<box>\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*</box>', text)
    if comma_pattern:
        for match in comma_pattern:
            coords = [float(v) for v in match]
            # Normalize if values > 1 (assume 0-1000 scale)
            if any(c > 1 for c in coords):
                coords = [c / 1000.0 for c in coords]
            detections.append({
                "label": "crop anomaly",
                "bbox": coords,
                "score": None,
                "source": "locateanything"
            })
        return detections
    # Try to find any label + box pattern
    labeled_pattern = re.findall(r'([\w\s]+?)\s*<box>\s*([\d.,\s<>]+)\s*</box>', text)
    for label, box_str in labeled_pattern:
        nums = re.findall(r'[\d.]+', box_str)
        if len(nums) >= 4:
            coords = [float(n) for n in nums[:4]]
            if any(c > 1 for c in coords):
                coords = [c / 1000.0 for c in coords]
            detections.append({
                "label": label.strip() or "crop anomaly",
                "bbox": coords,
                "score": None,
                "source": "locateanything"
            })
    return detections

async def call_nvidia_locateanything(image_base64: str) -> dict:
    """Call NVIDIA LocateAnything-3B for vision-language crop disease detection."""
    if not NVIDIA_API_KEY:
        return {"_error": "NVIDIA_API_KEY not configured"}
    
    if "," in image_base64:
        image_data = image_base64.split(",")[1]
    else:
        image_data = image_base64
    
    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            headers = {
                "Authorization": f"Bearer {NVIDIA_API_KEY}",
                "Content-Type": "application/json",
                "Accept": "application/json"
            }
            payload = {
                "model": LOCATEANYTHING_MODEL,
                "messages": [
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": LOCATEANYTHING_PROMPT},
                            {
                                "type": "image_url",
                                "image_url": {
                                    "url": f"data:image/jpeg;base64,{image_data}"
                                }
                            }
                        ]
                    }
                ],
                "max_tokens": 1024
            }
            
            r = await client.post(LOCATEANYTHING_URL, json=payload, headers=headers)
            
            if r.status_code == 202:
                req_id = r.headers.get("NVCF-REQID") or r.headers.get("nvcf-reqid")
                if req_id:
                    poll_res = await poll_nvidia(req_id)
                    if poll_res.get("_error"):
                        return poll_res
                    # Parse the polled response
                    text = ""
                    try:
                        text = poll_res.get("choices", [{}])[0].get("message", {}).get("content", "")
                    except:
                        text = str(poll_res)
                    detections = parse_locateanything_boxes(text)
                    return {"detections": detections, "raw_text": text[:500], "model": "locateanything-3b"}
                return {"_error": "LocateAnything returned 202 but no request ID"}
            
            if r.status_code == 404:
                return {
                    "_error": "LocateAnything model not hosted on NVIDIA cloud. "
                              "Please run LocateAnything-3B locally using vLLM and set "
                              "LOCATEANYTHING_URL=http://localhost:8001/v1/chat/completions in your .env file."
                }
            
            if not r.is_success:
                try:
                    e = r.json()
                    err_msg = e.get("detail") or e.get("message") or r.reason_phrase
                except:
                    err_msg = r.reason_phrase
                return {"_error": f"LocateAnything {r.status_code}: {err_msg}"}
            
            data = r.json()
            text = data.get("choices", [{}])[0].get("message", {}).get("content", "")
            detections = parse_locateanything_boxes(text)
            return {"detections": detections, "raw_text": text[:500], "model": "locateanything-3b"}
    except Exception as e:
        return {"_error": f"LocateAnything API Error: {str(e)}"}

# ── Context Builder ────────────────────────────────────────────────────────────
def build_context(req: AdvisoryRequest) -> str:
    return (f"Farmer: {req.farmer_name}, District: {req.district} (Tamil Nadu), "
            f"Crop: {req.crop_en} ({req.crop_ta}), Month: {req.month}. Problem: {req.problem}")

# ── Agents ─────────────────────────────────────────────────────────────────────
async def weather_agent(ctx: str) -> dict:
    return await call_agent(
        "You are a weather intelligence agent for Tamil Nadu agriculture.",
        f"{ctx}\nReturn JSON: {{\"weatherSummary\":\"\",\"rainfall\":\"\",\"temperature\":\"\","
        f"\"farmingImpact\":\"\",\"tamilWeatherAdvice\":\"Tamil script\"}}"
    )

async def crop_expert_agent(ctx: str) -> dict:
    return await call_agent(
        "You are a senior agronomist specialising in Tamil Nadu crops.",
        f"{ctx}\nReturn JSON: {{\"diagnosis\":\"\",\"immediateAction\":\"\",\"longTermAdvice\":\"\","
        f"\"bestPractices\":[\"\",\"\",\"\"],\"tamilCropAdvice\":\"Tamil script\"}}"
    )

async def pest_detector_agent(ctx: str, image_base64: Optional[str] = None) -> dict:
    dino_res = None
    locate_res = None
    visual_info = ""
    
    if image_base64 and NVIDIA_API_KEY:
        # Run BOTH Grounding DINO and LocateAnything in parallel
        dino_res, locate_res = await asyncio.gather(
            call_nvidia_grounding_dino(image_base64),
            call_nvidia_locateanything(image_base64)
        )
        
        # ── Process Grounding DINO results ──
        dino_dets = []
        if dino_res and not dino_res.get("_error"):
            dino_dets = dino_res.get("bboxes") or dino_res.get("detections") or dino_res.get("objects") or []
        if dino_dets:
            det_strs = []
            for det in dino_dets:
                label = det.get("label") or det.get("class") or "abnormality"
                score = det.get("score")
                if score is not None:
                    det_strs.append(f"{label} ({score*100:.0f}%)")
                else:
                    det_strs.append(label)
            visual_info += f"\n[NVIDIA Grounding DINO Visual Evidence]: Detected: {', '.join(det_strs)}."
        elif dino_res and dino_res.get("_error"):
            visual_info += f"\n[Grounding DINO]: {dino_res.get('_error')}"
        else:
            visual_info += "\n[Grounding DINO]: No diseases detected above threshold."
        
        # ── Process LocateAnything results ──
        if locate_res and not locate_res.get("_error"):
            la_dets = locate_res.get("detections", [])
            if la_dets:
                la_strs = [d.get("label", "anomaly") for d in la_dets]
                visual_info += f"\n[NVIDIA LocateAnything-3B Visual Evidence]: Located {len(la_dets)} region(s): {', '.join(la_strs)}. This model uses vision-language understanding to ground disease locations."
            else:
                raw = locate_res.get("raw_text", "")
                if raw:
                    visual_info += f"\n[NVIDIA LocateAnything-3B Analysis]: {raw[:300]}"
                else:
                    visual_info += "\n[LocateAnything-3B]: No disease regions located."
        elif locate_res and locate_res.get("_error"):
            visual_info += f"\n[LocateAnything-3B]: {locate_res.get('_error')}"
        
        visual_info += "\nUse ALL visual evidence from both NVIDIA models in your plant pathology diagnosis."

    res = await call_agent(
        "You are a plant pathologist for Tamil Nadu farms. Analyze visual evidence from NVIDIA Grounding DINO and LocateAnything-3B if provided, and combine it with text context.",
        f"{ctx}{visual_info}\nReturn JSON: {{\"identifiedThreat\":\"\",\"severity\":\"Low or Medium or High\","
        f"\"organicSolution\":\"\",\"chemicalSolution\":\"\","
        f"\"preventionTips\":[\"\",\"\"],\"tamilPestAdvice\":\"Tamil script\"}}"
    )
    if dino_res:
        res["dino_visuals"] = dino_res
    if locate_res:
        res["locateanything_visuals"] = locate_res
    return res

async def market_intel_agent(ctx: str) -> dict:
    return await call_agent(
        "You are a market intelligence agent for Tamil Nadu APMC markets.",
        f"{ctx}\nReturn JSON: {{\"priceRange\":\"Rs.X-Y/quintal\",\"priceTrend\":\"Rising or Falling or Stable\","
        f"\"bestSellTime\":\"\",\"nearestMarkets\":[\"\",\"\"],"
        f"\"governmentScheme\":\"\",\"tamilMarketAdvice\":\"Tamil script\"}}"
    )

async def synthesis_agent(ctx: str, weather: dict, crop: dict, pest: dict, market: dict) -> dict:
    return await call_agent(
        "You are the final synthesis agent for VivasAI Tamil Nadu agricultural advisory.",
        f"{ctx}\nWeather:{json.dumps(weather,ensure_ascii=False)}\n"
        f"Crop:{json.dumps(crop,ensure_ascii=False)}\n"
        f"Pest:{json.dumps(pest,ensure_ascii=False)}\n"
        f"Market:{json.dumps(market,ensure_ascii=False)}\n"
        f"Return JSON: {{\"tamilSummary\":\"4-5 Tamil script sentences\","
        f"\"englishSummary\":\"same in English\","
        f"\"priorityActions\":[\"\",\"\",\"\"],\"overallScore\":75,"
        f"\"governmentSchemes\":[\"\",\"\"],\"encouragement\":\"Tamil sentence\"}}"
    )

# ── Routes ─────────────────────────────────────────────────────────────────────
@app.get("/")
async def root():
    return {"service":"VivasAI","version":"2.0.0","model":GEMINI_MODEL,
            "agents":["weather","crop_expert","pest_detector","market_intel","synthesis"]}

@app.post("/api/advisory")
async def get_advisory(req: AdvisoryRequest):
    ctx = build_context(req)
    # Stagger task creation by 300ms to avoid free-tier Gemini 429 bursts
    t_weather = asyncio.create_task(weather_agent(ctx))
    await asyncio.sleep(0.3)
    t_crop = asyncio.create_task(crop_expert_agent(ctx))
    await asyncio.sleep(0.3)
    t_pest = asyncio.create_task(pest_detector_agent(ctx, req.image_base64))
    await asyncio.sleep(0.3)
    t_market = asyncio.create_task(market_intel_agent(ctx))
    weather, crop, pest, market = await asyncio.gather(t_weather, t_crop, t_pest, t_market)
    synth = await synthesis_agent(ctx, weather, crop, pest, market)
    return {"success":True,"farmer":req.farmer_name,"district":req.district,
            "crop":f"{req.crop_en} ({req.crop_ta})","month":req.month,
            "agents":{"weather":weather,"crop_expert":crop,
                      "pest_detector":pest,"market_intel":market,"synthesis":synth}}

@app.post("/api/agents/weather")
async def get_weather(req: AdvisoryRequest):
    return {"agent":"weather","data": await weather_agent(build_context(req))}

@app.post("/api/agents/crop")
async def get_crop(req: AdvisoryRequest):
    return {"agent":"crop_expert","data": await crop_expert_agent(build_context(req))}

@app.post("/api/agents/pest")
async def get_pest(req: AdvisoryRequest):
    return {"agent":"pest_detector","data": await pest_detector_agent(build_context(req))}

@app.post("/api/agents/market")
async def get_market(req: AdvisoryRequest):
    return {"agent":"market_intel","data": await market_intel_agent(build_context(req))}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=os.environ.get("HOST","0.0.0.0"),
                port=int(os.environ.get("PORT",8000)), reload=True)
