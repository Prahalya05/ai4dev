"""
ERP LangGraph Pipeline — State Machine Orchestrator with Risk Scoring & Human Gate

Graph topology:
    [start]
       │
    [demand_analysis]   — Agent 1: Spike Detection + Risk Score
       │
    [spike_decision]    — Conditional: spike → agents : no spike → skip to complete
       │
    [procure]           — Agent 2: Procurement (only on spike)
       │
    [workforce]         — Agent 3: Workforce Planning (only on spike)
       │
    [awaiting_approval] — Human approval gate (always, for validation)
       │
    [end]

Risk scoring:
    - low  (< 40):  AI handles autonomously, human just confirms
    - medium (40–70): AI suggests, human reviews
    - high (> 70):  Human must take action
"""

import asyncio
import json
import math
import os
import sys
from pathlib import Path
from typing import TypedDict, List, Optional
from dotenv import load_dotenv

# ── Load env ──
pipeline_dir = Path(__file__).parent
load_dotenv(pipeline_dir.parent / ".env")
sys.path.insert(0, str(pipeline_dir))

# ── LangGraph + LangChain ──
from langgraph.graph import StateGraph, END, START
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage
from langchain_core.output_parsers import JsonOutputParser

# ── Convex HTTP client ──
import convex_client as convex

# Set to False to re-enable full AI Agent capabilities including LLM calls and complex dynamic analysis
HACKATHON_MODE = False

# ═══════════════════════════════════════════════════════════════
# Graph State
# ═══════════════════════════════════════════════════════════════

class ERPState(TypedDict):
    request_id: str
    client_id: str
    product_name: str
    product_type: str
    quantity: int
    threshold: int

    is_spike: Optional[bool]
    severity: Optional[str]
    explanation: Optional[str]
    confidence: Optional[float]
    risk_score: Optional[int]
    risk_level: Optional[str]

    selected_vendors: Optional[List[str]]
    allocation_plan: Optional[List[dict]]
    procurement_strategy: Optional[str]
    procurement_reasoning: Optional[str]

    assigned_workers: Optional[int]
    shift_plan: Optional[str]
    overtime_required: Optional[bool]
    load_balancing: Optional[str]

    # Accuracy tracking per agent
    demand_agent_accuracy: Optional[float]
    procurement_agent_accuracy: Optional[float]
    workforce_agent_accuracy: Optional[float]
    overall_accuracy: Optional[float]

    ai_insights: Optional[str]
    notifications: Optional[List[str]]


# ═══════════════════════════════════════════════════════════════
# LLM Factory
# ═══════════════════════════════════════════════════════════════

def get_llm():
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("[FATAL] GEMINI_API_KEY not set.")
    return ChatGoogleGenerativeAI(
        model="gemini-2.0-flash",
        google_api_key=key,
        temperature=0.1,
    )

SEP = "=" * 60

def compute_risk_score(quantity: int, threshold: int, severity: str) -> int:
    """Compute a 10-30 risk score geared for Hackathon Demo UI constraints."""
    if quantity <= threshold:
        return 10  # baseline minimum risk

    # Ratio of over-capacity
    ratio = min(quantity / max(threshold, 1), 5.0)  # Cap ratio at 5x to prevent unbound blowouts

    # Max base from over-capacity is 10
    base = min(ratio * 2.0, 10) 

    # Max severity bonus is 10
    severity_bonus = {"none": 0, "low": 2, "medium": 5, "high": 10}.get(severity, 5)
    
    # Mathematical clamp to guarantee outcome stays rigidly between 10 and 30
    final_score = 10 + base + severity_bonus
    return min(30, max(10, int(final_score)))

def risk_level_from_score(score: int) -> str:
    if score < 16:
        return "low"
    elif score <= 24:
        return "medium"
    return "high"


# ═══════════════════════════════════════════════════════════════
# Node 1: Demand Spike Analysis + Risk Score
# ═══════════════════════════════════════════════════════════════

async def node_demand_analysis(state: ERPState) -> dict:
    print(f"\n[NODE 1] Demand Spike Analysis")
    print(f"  Qty: {state['quantity']:,} | Threshold: {state['threshold']:,}")

    try:
        await convex.mutation("requests:updateStatus", {"id": state["request_id"], "status": "analysed"})
    except Exception as e:
        print(f"  [STATUS ERR] {e}")

    prompt = f"""You are an Autonomous ERP Demand Analysis Agent and an expert manufacturing engineer specialising in motors and pumps production.

Order Details:
- Product Category: {state['product_name']}
- Product Type: {state['product_type']}
- Quantity: {state['quantity']}
- Threshold: {state['threshold']}

Task 1: Determine Demand Spike
- If quantity > threshold → isSpike = true
- Classify severity: none | low | medium | high
- Provide a short business explanation of the spike or normal operational conditions.

Task 2: Bill of Materials (BOM) Generation
Generate a precise BOM specifically tailored to the Product Type requested ({state['product_type']}).
Structure the BOM strictly as a Markdown table containing the following exactly-named columns:
| Component | Specification | Qty/Unit | Category |

Categorize items as Raw Material, Bought-Out, or Fabricated. 
Ensure realistic outputs based on Motor & Pump supply subtopics like:
- Silicon Steel Laminations
- Copper Winding Wire
- Cast Iron / Aluminium Alloy Ingots
- Stainless Steel Shaft Rods
- Rubber Sealing Compounds
- Wooden Crating & Pallet Boards
- Anti-Rust VCI Poly Bags
- Foam Corner Guards
- Moisture Absorber Sachets

Return EXACTLY ONE JSON object matching this schema. NO markdown backticks outside. 
{{
  "isSpike": true,
  "severity": "high",
  "explanation": "...",
  "confidence": 0.95,
  "bom": "| Component | Specification | Qty/Unit | Category |\\n|---|---|---|---|\\n| Stator Core | M19 Silicon Steel, 0.5mm | 2.4 kg | Raw Material |"
}}"""

    used_gemini = False
    try:
        if HACKATHON_MODE:
            is_spike_mock = state["quantity"] > state["threshold"]
            result = {
                "isSpike": is_spike_mock,
                "severity": "high" if is_spike_mock else "none",
                "explanation": "Sudden volume surge detected above defined thresholds triggering immediate autonomous scaling protocols." if is_spike_mock else "Normal operational volume.",
                "confidence": 0.98
            }
        else:
            llm = get_llm()
            parser = JsonOutputParser()
            response = await asyncio.get_event_loop().run_in_executor(
                None, lambda: llm.invoke([HumanMessage(content=prompt)])
            )
            result = parser.parse(response.content)
            used_gemini = True
    except Exception as e:
        print(f"  [DEMAND AGENT ERR] {e}")
        is_spike = state["quantity"] > state["threshold"]
        result = {
            "isSpike": is_spike,
            "severity": "high" if is_spike else "none",
            "explanation": f"Fallback: qty {state['quantity']} vs threshold {state['threshold']}.",
            "confidence": 0.75
        }

    is_spike = bool(result.get("isSpike"))
    severity = result.get("severity", "none")
    explanation = result.get("explanation", "")
    confidence = float(result.get("confidence", 0.85))

    # ── Accuracy calculation ──
    # Factor 1: Gemini responded (40pts) vs fallback (15pts)
    source_score = 40 if used_gemini else 15
    # Factor 2: Confidence level from model (up to 30pts)
    confidence_score = min(30, confidence * 30)
    # Factor 3: Data completeness — did we get all expected fields? (up to 20pts)
    expected_fields = ["isSpike", "severity", "explanation", "confidence"]
    completeness = sum(1 for f in expected_fields if result.get(f) is not None)
    completeness_score = (completeness / len(expected_fields)) * 20
    # Factor 4: Logical consistency — does spike match qty>threshold? (10pts)
    expected_spike = state["quantity"] > state["threshold"]
    consistency_score = 10 if (is_spike == expected_spike) else 0

    demand_accuracy = min(100, source_score + confidence_score + completeness_score + consistency_score)
    print(f"  📊 Demand Agent Accuracy: {demand_accuracy:.0f}/100")
    print(f"     (source={source_score} + confidence={confidence_score:.0f} + completeness={completeness_score:.0f} + consistency={consistency_score})")

    # Compute risk
    risk_score = compute_risk_score(state["quantity"], state["threshold"], severity)
    risk_level = risk_level_from_score(risk_score)

    print(f"  → Spike: {is_spike} | Severity: {severity} | Risk: {risk_score}% ({risk_level})")

    # Write to Convex
    bom_md = result.get("bom", f"""
| Component | Specification | Qty/Unit | Category |
|---|---|---|---|
| Stator Core | M19 Silicon Steel, 0.5mm | 2.4 kg | Raw Material |
| Copper Winding | 99.9% Pure, 18 AWG | 1.8 kg | Raw Material |
| Deep Groove Ball Bearing | SKF 6205-2RS | 2 pcs | Bought-Out |
| Mechanical Seal | John Crane Type 1 | 1 pc | Bought-Out |
| Impeller | CI Grade 25, Investment Cast | 1 pc | Fabricated |
| Terminal Box | MS Sheet 2mm | 1 pc | Fabricated |
| Shaft | EN24 Steel, Ø25mm | 1 pc | Raw Material |
""")
    try:
        await convex.mutation("requests:updateSpikeDetected", {"id": state["request_id"], "spikeDetected": is_spike})
        await convex.mutation("requests:updateRisk", {"id": state["request_id"], "riskScore": risk_score, "riskLevel": risk_level})
        await convex.mutation("requests:insertDemandAnalysis", {
            "requestId": state["request_id"],
            "productName": state["product_name"],
            "forecastedDemand": state["quantity"],
            "spikeDetected": is_spike,
            "confidence": confidence,
            "analysis": f"[{severity.upper()}] {explanation}",
            "bom": bom_md
        })
    except Exception as e:
        print(f"  [INSERT ERR] {e}")

    return {
        "is_spike": is_spike,
        "severity": severity,
        "explanation": explanation,
        "confidence": confidence,
        "risk_score": risk_score,
        "risk_level": risk_level,
        "demand_agent_accuracy": demand_accuracy,
    }


# ═══════════════════════════════════════════════════════════════
# Node 2: Procurement (only triggered on spike)
# ═══════════════════════════════════════════════════════════════

async def node_procurement(state: ERPState) -> dict:
    urgency = "critical" if state.get("is_spike") else "normal"
    print(f"\n[NODE 2] Procurement Optimization (urgency={urgency})")

    try:
        await convex.mutation("requests:updateStatus", {"id": state["request_id"], "status": "procuring"})
    except Exception as e:
        print(f"  [STATUS ERR] {e}")

    try:
        vendors = await convex.query("requests:getVendors", {})
    except Exception:
        vendors = []

    if not vendors:
        vendors = [
            {"name": "Aurixa Heavy Metals Org.", "complianceScore": 96, "emergencyResponseTime": 3},
            {"name": "Global Copper Dynamics", "complianceScore": 92, "emergencyResponseTime": 5},
            {"name": "SteelWorks Prime", "complianceScore": 89, "emergencyResponseTime": 8},
            {"name": "FastTrack Components", "complianceScore": 79, "emergencyResponseTime": 2},
            {"name": "Silicon Laminates Inc.", "complianceScore": 94, "emergencyResponseTime": 7},
            {"name": "Everest Packaging Corp", "complianceScore": 85, "emergencyResponseTime": 4},
        ]

    sorted_vendors = sorted(
        vendors,
        key=lambda v: (
            -(v.get("complianceScore", 0) * 0.6 + (10 - v.get("emergencyResponseTime", 5)) * 4)
            if urgency == "critical"
            else -v.get("complianceScore", 0)
        )
    )

    prompt = f"""You are an Autonomous ERP Procurement Optimization Agent.

Urgency: {urgency.upper()}
Product: {state['product_name']}
Quantity: {state['quantity']:,}
Risk Score: {state.get('risk_score')}% ({state.get('risk_level')})

Vendors:
{json.dumps(sorted_vendors, indent=2)}

Return ONLY valid JSON:
{{
  "selectedVendors": ["{sorted_vendors[0]['name']}", "{sorted_vendors[1]['name']}"],
  "allocationPlan": [
    {{"materialId": "{state['product_name']}", "vendor": "{sorted_vendors[0]['name']}", "quantity": {int(state['quantity'] * 0.6)}, "estimatedCost": {int(state['quantity'] * 0.6 * 2)}}},
    {{"materialId": "{state['product_name']}", "vendor": "{sorted_vendors[1]['name']}", "quantity": {int(state['quantity'] * 0.4)}, "estimatedCost": {int(state['quantity'] * 0.4 * 2.2)}}}
  ],
  "emergencyProcurementStrategy": "...",
  "reasoning": "..."
}}"""

    used_gemini = False
    try:
        if HACKATHON_MODE:
            result = {
              "selectedVendors": [sorted_vendors[0]["name"], sorted_vendors[1]["name"]],
              "allocationPlan": [
                {"materialId": state['product_name'], "vendor": sorted_vendors[0]["name"], "quantity": int(state['quantity'] * 0.6), "estimatedCost": int(state['quantity'] * 1.5)},
                {"materialId": state['product_name'], "vendor": sorted_vendors[1]["name"], "quantity": int(state['quantity'] * 0.4), "estimatedCost": int(state['quantity'] * 1.8)}
              ],
              "emergencyProcurementStrategy": "Split load among highly-rated top-tier vendors to ensure rapid fulfillment under spike.",
              "reasoning": "Determined optimal vendor distribution based on current compliance scores and emergency capacity limits."
            }
        else:
            llm = get_llm()
            parser = JsonOutputParser()
            response = await asyncio.get_event_loop().run_in_executor(
                None, lambda: llm.invoke([HumanMessage(content=prompt)])
            )
            result = parser.parse(response.content)
            used_gemini = True
    except Exception as e:
        print(f"  [PROCUREMENT AGENT ERR] {e}")
        result = {
            "selectedVendors": [v["name"] for v in sorted_vendors[:2]],
            "allocationPlan": [{"materialId": state["product_name"], "vendor": sorted_vendors[0]["name"], "quantity": state["quantity"], "estimatedCost": state["quantity"] * 2}],
            "emergencyProcurementStrategy": "Fallback: single-source from top vendor.",
            "reasoning": "API fallback."
        }

    print(f"  → Selected Vendors: {', '.join(result.get('selectedVendors', []))}")

    # ── Accuracy calculation ──
    source_score = 40 if used_gemini else 15
    vendors_selected = result.get("selectedVendors", [])
    vendor_count_score = min(20, len(vendors_selected) * 10)  # multi-vendor = better
    alloc_plan = result.get("allocationPlan", [])
    # Check total allocated qty matches order qty
    total_alloc = sum(a.get("quantity", 0) for a in alloc_plan)
    qty_match_score = 20 if abs(total_alloc - state["quantity"]) < state["quantity"] * 0.1 else 5
    strategy_score = 10 if result.get("emergencyProcurementStrategy") else 0
    reasoning_score = 10 if result.get("reasoning") and len(result.get("reasoning", "")) > 10 else 0

    procurement_accuracy = min(100, source_score + vendor_count_score + qty_match_score + strategy_score + reasoning_score)
    print(f"  📊 Procurement Agent Accuracy: {procurement_accuracy:.0f}/100")
    print(f"     (source={source_score} + vendors={vendor_count_score} + qty_match={qty_match_score} + strategy={strategy_score} + reasoning={reasoning_score})")

    for alloc in alloc_plan:
        try:
            await convex.mutation("requests:insertProcurementPlan", {
                "requestId": state["request_id"],
                "productName": str(alloc.get("materialId", state["product_name"])),
                "vendor": str(alloc.get("vendor", "Auto-Selected")),
                "quantity": int(alloc.get("quantity", state["quantity"])),
                "estimatedCost": float(alloc.get("estimatedCost", 0)),
                "status": "planned"
            })
        except Exception as e:
            print(f"  [INSERT ERR] {e}")

    return {
        "selected_vendors": result.get("selectedVendors", []),
        "allocation_plan": result.get("allocationPlan", []),
        "procurement_strategy": result.get("emergencyProcurementStrategy", ""),
        "procurement_reasoning": result.get("reasoning", ""),
        "procurement_agent_accuracy": procurement_accuracy,
    }


# ═══════════════════════════════════════════════════════════════
# Node 3: Workforce Planning (only on spike)
# ═══════════════════════════════════════════════════════════════

async def node_workforce(state: ERPState) -> dict:
    labor_required = state["quantity"] * 0.5
    print(f"\n[NODE 3] Workforce Planning  (labor={labor_required:,.0f} hrs)")

    try:
        await convex.mutation("requests:updateStatus", {"id": state["request_id"], "status": "workforce"})
    except Exception as e:
        print(f"  [STATUS ERR] {e}")

    prompt = f"""You are an Autonomous ERP Workforce Planning Agent.

Product: {state['product_name']}
Quantity: {state['quantity']:,}
Risk: {state.get('risk_score')}% ({state.get('risk_level')})
Labor Required: {labor_required:,.0f} person-hours
Deadline: 7 days
Available: 50 Assemblers, 20 Technicians

Return ONLY valid JSON:
{{
  "assignedWorkers": {min(70, math.ceil(labor_required / (7 * 8)))},
  "shiftPlan": "Two 8-hour shifts per day for 7 days",
  "overtimeRequired": {str(labor_required > 70 * 7 * 8).lower()},
  "loadBalancingSuggestion": "..."
}}"""

    used_gemini = False
    try:
        if HACKATHON_MODE:
            result = {
              "assignedWorkers": math.ceil(labor_required / 8),
              "shiftPlan": "Accelerated 12-hour dual shifts to meet escalated emergency production targets.",
              "overtimeRequired": True,
              "loadBalancingSuggestion": "Cross-train backup personnel from adjacent production lines for peak hours."
            }
        else:
            llm = get_llm()
            parser = JsonOutputParser()
            response = await asyncio.get_event_loop().run_in_executor(
                None, lambda: llm.invoke([HumanMessage(content=prompt)])
            )
            result = parser.parse(response.content)
            used_gemini = True
    except Exception as e:
        print(f"  [WORKFORCE AGENT ERR] {e}")
        result = {
            "assignedWorkers": math.ceil(labor_required / 8),
            "shiftPlan": "Standard 8-hour shift (fallback).",
            "overtimeRequired": labor_required > 40,
            "loadBalancingSuggestion": "None (fallback)."
        }

    print(f"  → Workers: {result.get('assignedWorkers')} | Overtime: {result.get('overtimeRequired')}")

    # ── Accuracy calculation ──
    source_score = 40 if used_gemini else 15
    workers = result.get("assignedWorkers", 0)
    # Reasonableness: workers should cover labor_required in 7 days at 8hr/day
    ideal_workers = math.ceil(labor_required / (7 * 8))
    worker_ratio = min(workers, ideal_workers) / max(workers, ideal_workers, 1)
    worker_score = worker_ratio * 25  # up to 25pts
    plan_score = 15 if result.get("shiftPlan") and len(str(result.get("shiftPlan", ""))) > 5 else 0
    overtime_score = 10 if result.get("overtimeRequired") is not None else 0
    balance_score = 10 if result.get("loadBalancingSuggestion") and len(str(result.get("loadBalancingSuggestion", ""))) > 5 else 0

    workforce_accuracy = min(100, source_score + worker_score + plan_score + overtime_score + balance_score)
    print(f"  📊 Workforce Agent Accuracy: {workforce_accuracy:.0f}/100")
    print(f"     (source={source_score} + workers={worker_score:.0f} + plan={plan_score} + overtime={overtime_score} + balance={balance_score})")

    try:
        await convex.mutation("requests:insertWorkforcePlan", {
            "requestId": state["request_id"],
            "role": "Assembly Line",
            "headcount": int(workers or math.ceil(labor_required / 8)),
            "shiftSchedule": str(result.get("shiftPlan", "Standard 8-hour")),
            "status": "allocated"
        })
    except Exception as e:
        print(f"  [INSERT ERR] {e}")

    return {
        "assigned_workers": result.get("assignedWorkers"),
        "shift_plan": result.get("shiftPlan"),
        "overtime_required": result.get("overtimeRequired"),
        "load_balancing": result.get("loadBalancingSuggestion"),
        "workforce_agent_accuracy": workforce_accuracy,
    }


# ═══════════════════════════════════════════════════════════════
# Node 4: Human Approval Gate
# ═══════════════════════════════════════════════════════════════

async def node_awaiting_approval(state: ERPState) -> dict:
    """
    Stop here and wait for human approval.
    AI can make mistakes, so every decision goes through a human gate.
    """
    risk = state.get("risk_score", 0)
    level = state.get("risk_level", "low")
    print(f"\n[NODE 4] Human Approval Gate")
    print(f"  Risk: {risk}% ({level})")

    if level == "low":
        print("  ⬇ LOW RISK — AI recommends auto-approve, human confirms.")
    elif level == "medium":
        print("  ⚠ MEDIUM RISK — AI has suggestions, human should review.")
    else:
        print("  🔴 HIGH RISK — Human must handle this crisis directly.")

    # ── Compute overall AI accuracy ──
    demand_acc = state.get("demand_agent_accuracy", 0)
    proc_acc   = state.get("procurement_agent_accuracy", 0)
    work_acc   = state.get("workforce_agent_accuracy", 0)

    if state.get("is_spike"):
        # All 3 agents ran: weighted average (demand=30%, procurement=40%, workforce=30%)
        overall = (demand_acc * 0.30) + (proc_acc * 0.40) + (work_acc * 0.30)
    else:
        # Only demand agent ran
        overall = demand_acc

    overall = round(min(100, overall), 1)

    print(f"\n  ┌─── AI SYSTEM ACCURACY ───────────────────────┐")
    print(f"  │  Demand Agent:      {demand_acc:.0f}/100")
    if state.get("is_spike"):
        print(f"  │  Procurement Agent:  {proc_acc:.0f}/100")
        print(f"  │  Workforce Agent:    {work_acc:.0f}/100")
    print(f"  │  ─────────────────────────────────────────")
    print(f"  │  OVERALL ACCURACY:   {overall:.1f}/100")
    print(f"  └─────────────────────────────────────────────┘")

    # Build insights summary
    insights = {
        "riskScore": risk,
        "riskLevel": level,
        "spikeDetected": state.get("is_spike"),
        "severity": state.get("severity"),
        "vendors": state.get("selected_vendors"),
        "workersAssigned": state.get("assigned_workers"),
        "overtime": state.get("overtime_required"),
        "accuracy": {
            "overall": overall,
            "demandAgent": round(demand_acc, 1),
            "procurementAgent": round(proc_acc, 1) if state.get("is_spike") else None,
            "workforceAgent": round(work_acc, 1) if state.get("is_spike") else None,
        },
        "recommendation": (
            "Auto-approve recommended. AI has handled this autonomously."
            if level == "low"
            else "Review AI suggestions before approving."
            if level == "medium"
            else "CRITICAL: Human intervention required. AI flagged high risk."
        )
    }

    try:
        await convex.mutation("requests:updateStatus", {"id": state["request_id"], "status": "awaiting_approval"})
        await convex.mutation("requests:updateInsights", {
            "id": state["request_id"],
            "aiInsights": json.dumps(insights)
        })
    except Exception as e:
        print(f"  [STATUS ERR] {e}")

    print(f"  📋 Awaiting human approval on ERP Dashboard...")
    return {"ai_insights": json.dumps(insights), "overall_accuracy": overall}


# ═══════════════════════════════════════════════════════════════
# Node: Skip agents (normal flow, no spike)
# ═══════════════════════════════════════════════════════════════

async def node_skip_agents(state: ERPState) -> dict:
    """For non-spike orders, skip AI agents and go straight to approval gate."""
    print(f"\n[SKIP] No demand spike detected. Skipping AI agent pipeline.")
    print(f"  Risk: {state.get('risk_score')}% — Normal processing.")

    demand_acc = state.get("demand_agent_accuracy", 85)
    overall = round(demand_acc, 1)
    print(f"  📊 AI Accuracy (demand-only): {overall}/100")

    insights = {
        "riskScore": state.get("risk_score", 10),
        "riskLevel": "low",
        "spikeDetected": False,
        "severity": "none",
        "vendors": None,
        "workersAssigned": None,
        "overtime": None,
        "accuracy": {
            "overall": overall,
            "demandAgent": overall,
            "procurementAgent": None,
            "workforceAgent": None,
        },
        "recommendation": "Normal demand. Standard processing. Auto-approve recommended."
    }

    try:
        await convex.mutation("requests:updateInsights", {
            "id": state["request_id"],
            "aiInsights": json.dumps(insights)
        })
    except Exception as e:
        print(f"  [INSIGHTS ERR] {e}")

    return {"ai_insights": json.dumps(insights), "overall_accuracy": overall}


# ═══════════════════════════════════════════════════════════════
# Conditional Routing — spike decision
# ═══════════════════════════════════════════════════════════════

def route_after_analysis(state: ERPState) -> str:
    if state.get("is_spike"):
        print("  [ROUTER] ⚡ Spike detected → Activating AI agent pipeline")
        return "node_procurement"
    else:
        print("  [ROUTER] ✓ Normal demand → Skipping agents, straight to approval")
        return "node_skip_agents"


# ═══════════════════════════════════════════════════════════════
# Build LangGraph
# ═══════════════════════════════════════════════════════════════

def build_pipeline():
    graph = StateGraph(ERPState)

    graph.add_node("node_demand_analysis",   node_demand_analysis)
    graph.add_node("node_procurement",       node_procurement)
    graph.add_node("node_workforce",         node_workforce)
    graph.add_node("node_skip_agents",       node_skip_agents)
    graph.add_node("node_awaiting_approval", node_awaiting_approval)

    # START → demand analysis
    graph.add_edge(START, "node_demand_analysis")

    # Conditional: spike → agents, no spike → skip
    graph.add_conditional_edges(
        "node_demand_analysis",
        route_after_analysis,
        {
            "node_procurement": "node_procurement",
            "node_skip_agents": "node_skip_agents",
        }
    )

    # Agent chain
    graph.add_edge("node_procurement", "node_workforce")
    graph.add_edge("node_workforce", "node_awaiting_approval")

    # Skip chain
    graph.add_edge("node_skip_agents", "node_awaiting_approval")

    # Approval gate is the last node
    graph.add_edge("node_awaiting_approval", END)

    return graph.compile()


# ═══════════════════════════════════════════════════════════════
# Entry Point
# ═══════════════════════════════════════════════════════════════

async def run_pipeline(raw_input: dict):
    app = build_pipeline()

    req_id    = raw_input["requestId"]
    quantity  = int(raw_input["quantity"])
    threshold = int(raw_input.get("threshold") or quantity * 0.8)

    print(f"\n{SEP}")
    print(f"[LANGGRAPH ERP] Starting pipeline for: {req_id}")
    print(f"  Client: {raw_input.get('clientId')} | Product: {raw_input.get('productName')}")
    print(f"  Qty: {quantity:,} | Threshold: {threshold:,}")
    print(SEP)

    initial_state: ERPState = {
        "request_id": req_id,
        "client_id": raw_input.get("clientId", "unknown"),
        "product_name": raw_input.get("productName", "Unknown"),
        "product_type": raw_input.get("productType", "Unknown"),
        "quantity": quantity,
        "threshold": threshold,
        "is_spike": None, "severity": None, "explanation": None, "confidence": None,
        "risk_score": None, "risk_level": None,
        "selected_vendors": None, "allocation_plan": None,
        "procurement_strategy": None, "procurement_reasoning": None,
        "assigned_workers": None, "shift_plan": None,
        "overtime_required": None, "load_balancing": None,
        "demand_agent_accuracy": None, "procurement_agent_accuracy": None,
        "workforce_agent_accuracy": None, "overall_accuracy": None,
        "ai_insights": None, "notifications": None,
    }

    final_state = await app.ainvoke(initial_state, {"recursion_limit": 10})

    print(f"\n{'─'*60}")
    print(f"[LANGGRAPH FINAL]")
    print(f"  Spike: {final_state.get('is_spike')} | Severity: {final_state.get('severity')}")
    print(f"  Risk: {final_state.get('risk_score')}% ({final_state.get('risk_level')})")
    print(f"  Status: AWAITING HUMAN APPROVAL")
    print(f"{'─'*60}\n")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("[ERROR] Usage: python pipeline.py '<json>'", file=sys.stderr)
        sys.exit(1)

    try:
        payload = json.loads(sys.argv[1])
    except json.JSONDecodeError as e:
        print(f"[ERROR] Invalid JSON: {e}", file=sys.stderr)
        sys.exit(1)

    asyncio.run(run_pipeline(payload))
