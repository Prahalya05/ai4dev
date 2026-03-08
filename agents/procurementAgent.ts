import { GoogleGenAI } from "@google/genai";

let ai: GoogleGenAI | null = null;

function getAI(): GoogleGenAI {
    if (!ai) {
        const key = process.env.GEMINI_API_KEY;
        if (!key) throw new Error("[FATAL] GEMINI_API_KEY is not set in environment.");
        ai = new GoogleGenAI({ apiKey: key });
    }
    return ai;
}

export async function optimizeProcurement(materialsRequired: any[], availableVendors: any[], urgency: string) {
    const prompt = `
    You are an Autonomous ERP Procurement Optimization Agent.
    Urgency: ${urgency}
    Materials Required: ${JSON.stringify(materialsRequired)}
    Available Vendors: ${JSON.stringify(availableVendors)}
    
    Determine the optimal vendors to use and the emergency procurement strategy.
    Rank vendors based on complianceScore and emergencyResponseTime.
    Return ONLY a JSON object matching this schema:
    {
      "selectedVendors": ["vendorName1", "vendorName2"],
      "allocationPlan": [{"materialId": "id", "vendor": "name", "quantity": 100}],
      "emergencyProcurementStrategy": "string",
      "reasoning": "string"
    }
    `;

    try {
        const response = await getAI().models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json"
            }
        });

        const parsed = JSON.parse(response.text || "{}");
        console.log("[PROCUREMENT AGENT] Response:", JSON.stringify(parsed));
        return parsed;
    } catch (error: any) {
        console.error("[GEMINI ERR] Procurement Agent Error:", error?.message || error);
        return {
            selectedVendors: availableVendors.map(v => v.name),
            allocationPlan: materialsRequired.map(m => ({ materialId: m.materialId, vendor: "Fallback Vendor", quantity: m.quantity })),
            emergencyProcurementStrategy: "Standard fallback execution.",
            reasoning: "API Failure - using fallback"
        };
    }
}
