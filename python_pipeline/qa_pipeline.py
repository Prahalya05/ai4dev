import sys
import json
import asyncio
import os
from dotenv import load_dotenv

load_dotenv()
sys.path.append(os.path.dirname(__file__))

import convex_client as convex
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage
from langchain_core.output_parsers import JsonOutputParser

def get_llm():
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        print("MISSING API KEY")
        sys.exit(1)
    return ChatGoogleGenerativeAI(
        model="gemini-2.0-flash",
        google_api_key=key,
        temperature=0.1,
    )

async def main():
    try:
        raw_input = json.loads(sys.argv[1])
    except Exception as e:
        print("ERROR: Invalid JSON arguments.")
        sys.exit(1)

    req_id = raw_input["requestId"]
    raw_feedback = raw_input["qualityFeedback"]

    print(f"\n[QA AGENT] Starting analysis for request: {req_id}")
    
    prompt = f"""You are an Autonomous ERP Quality Assurance Analyst.
A client has reported a quality issue with their delivered order.

RAW CLIENT FEEDBACK:
"{raw_feedback}"

Task: Standardize this feedback into a formal Quality Control report.
Extract or infer:
1. "faultCategory": What type of defect is this? (e.g. Material Defect, Fabrication Error, Packaging Issue, Unknown)
2. "severity": (Low, Medium, High, Critical)
3. "standardizedDescription": A professional, technical summary of the fault.
4. "recommendedAction": What the manufacturing/ERP operator should do immediately (e.g., Issue RMA, Refund, Ignore, Inspect Batch).

Return ONLY valid JSON matching this structure exactly:
{{
  "faultCategory": "...",
  "severity": "...",
  "standardizedDescription": "...",
  "recommendedAction": "..."
}}
"""
    
    try:
        llm = get_llm()
        parser = JsonOutputParser()
        response = await asyncio.get_event_loop().run_in_executor(
            None, lambda: llm.invoke([HumanMessage(content=prompt)])
        )
        result = parser.parse(response.content)
        
        # Serialize report neatly
        report_str = json.dumps(result, indent=2)
        print(f"  [QA AGENT] Processed QA Report: {result.get('faultCategory')} ({result.get('severity')})")
        
        await convex.mutation("requests:updateQualityReport", {
            "id": req_id,
            "report": report_str
        })
        print("  [QA AGENT] Successfully sent QA report to database.")
    except Exception as e:
        print(f"  [QA AGENT ERR] {e}")
        # Fallback mechanism if LLM fails (e.g., 429 RESOURCE EXHAUSTED)
        fallback_report = json.dumps({
            "faultCategory": "General Defect (Fallback)",
            "severity": "Unknown",
            "standardizedDescription": raw_feedback,
            "recommendedAction": "Manual QA review required due to system unavailability."
        }, indent=2)
        await convex.mutation("requests:updateQualityReport", {
            "id": req_id,
            "report": fallback_report
        })
        print("  [QA AGENT] Used fallback QA reporting due to LLM error.")

if __name__ == "__main__":
    asyncio.run(main())
