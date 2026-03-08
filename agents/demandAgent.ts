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

export async function analyzeDemandSpike(quantity: number, threshold: number, history: any = []) {
    const prompt = `
    You are an Autonomous ERP Demand Spike Analysis Agent.
    A new order has been placed.
    Quantity: ${quantity}
    Threshold: ${threshold}
    Historical Data: ${JSON.stringify(history)}
    
    Determine if this is a demand spike. If quantity > threshold, it is definitely a spike.
    Return ONLY a JSON object:
    {
      "isSpike": boolean,
      "severity": "none" | "low" | "medium" | "high",
      "explanation": "string"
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
        console.log("[DEMAND AGENT] Response:", JSON.stringify(parsed));
        return parsed;
    } catch (error: any) {
        console.error("[GEMINI ERR] Demand Agent Error:", error?.message || error);
        return { isSpike: quantity > threshold, severity: quantity > threshold ? "medium" : "none", explanation: "Fallback analysis" };
    }
}
