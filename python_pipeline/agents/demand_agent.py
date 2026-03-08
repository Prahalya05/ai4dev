"""
Demand Spike Analysis Agent
Uses Gemini to analyze if a new order represents a spike.
"""
import os
import json
import asyncio
from google import genai
from google.genai import types

_client = None

def get_client():
    global _client
    if _client is None:
        key = os.environ.get("GEMINI_API_KEY")
        if not key:
            raise RuntimeError("[FATAL] GEMINI_API_KEY is not set.")
        _client = genai.Client(api_key=key)
    return _client

async def analyze_demand_spike(quantity: int, threshold: int, history: list = []) -> dict:
    prompt = f"""
    You are an Autonomous ERP Demand Spike Analysis Agent.
    A new order has been placed.
    Quantity: {quantity}
    Threshold: {threshold}
    Historical Data: {json.dumps(history)}
    
    Determine if this is a demand spike. If quantity > threshold, it is definitely a spike.
    Return ONLY a valid JSON object:
    {{
      "isSpike": true,
      "severity": "none | low | medium | high",
      "explanation": "brief reason",
      "confidence": 0.95
    }}
    """
    try:
        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(
            None,
            lambda: get_client().models.generate_content(
                model="gemini-2.0-flash",
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json"
                )
            )
        )
        result = json.loads(response.text or "{}")
        print(f"  [DEMAND AGENT] {json.dumps(result)}")
        return result
    except Exception as e:
        print(f"  [DEMAND ERR] {str(e)}")
        is_spike = quantity > threshold
        return {
            "isSpike": is_spike,
            "severity": "medium" if is_spike else "none",
            "explanation": "Fallback analysis (API error).",
            "confidence": 0.75
        }
