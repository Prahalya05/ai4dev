"""
Procurement Optimization Agent
Selects optimal vendors and builds an allocation plan.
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

async def optimize_procurement(materials_required: list, available_vendors: list, urgency: str) -> dict:
    prompt = f"""
    You are an Autonomous ERP Procurement Optimization Agent.
    Urgency: {urgency}
    Materials Required: {json.dumps(materials_required)}
    Available Vendors: {json.dumps(available_vendors)}
    
    Select the optimal vendors (ranked by complianceScore and emergencyResponseTime).
    Return ONLY a valid JSON object:
    {{
      "selectedVendors": ["Vendor A", "Vendor B"],
      "allocationPlan": [{{"materialId": "id", "vendor": "name", "quantity": 100, "estimatedCost": 5000}}],
      "emergencyProcurementStrategy": "description",
      "reasoning": "brief reason"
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
        print(f"  [PROCUREMENT AGENT] {json.dumps(result)}")
        return result
    except Exception as e:
        print(f"  [PROCUREMENT ERR] {str(e)}")
        return {
            "selectedVendors": [v.get("name", "Fallback") for v in available_vendors],
            "allocationPlan": [{"materialId": m.get("materialId", "?"), "vendor": "Fallback Vendor", "quantity": m.get("quantity", 0), "estimatedCost": 0} for m in materials_required],
            "emergencyProcurementStrategy": "Standard fallback execution.",
            "reasoning": "API Failure – using fallback"
        }
