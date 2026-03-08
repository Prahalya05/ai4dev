"""
Workforce Planning Agent
Allocates workers, shifts, and overtime to meet production deadlines.
"""
import os
import json
import math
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

async def plan_workforce(labor_required: float, available_workforce: list, deadline: str) -> dict:
    prompt = f"""
    You are an Autonomous ERP Workforce Planning Agent.
    Labor Required: {labor_required} hours
    Available Workforce: {json.dumps(available_workforce)}
    Deadline: {deadline}
    
    Determine how to assign workers, whether overtime is needed, and the shift plan.
    Return ONLY a valid JSON object:
    {{
      "assignedWorkers": 25,
      "shiftPlan": "Two 8-hour shifts",
      "overtimeRequired": true,
      "loadBalancingSuggestion": "string"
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
        print(f"  [WORKFORCE AGENT] {json.dumps(result)}")
        return result
    except Exception as e:
        print(f"  [WORKFORCE ERR] {str(e)}")
        return {
            "assignedWorkers": math.ceil(labor_required / 8),
            "shiftPlan": "Standard 8-hour shift fallback.",
            "overtimeRequired": labor_required > 40,
            "loadBalancingSuggestion": "None (fallback)."
        }
