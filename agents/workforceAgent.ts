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

export async function planWorkforce(laborRequired: number, availableWorkforce: any[], deadline: string) {
    const prompt = `
    You are an Autonomous ERP Workforce Planning Agent.
    Labor Required: ${laborRequired} hours
    Available Workforce: ${JSON.stringify(availableWorkforce)}
    Deadline: ${deadline}
    
    Determine how to allocate workers and if overtime is needed.
    Return ONLY a JSON object matching this schema:
    {
      "assignedWorkers": 10,
      "shiftPlan": "string",
      "overtimeRequired": true,
      "loadBalancingSuggestion": "string"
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
        console.log("[WORKFORCE AGENT] Response:", JSON.stringify(parsed));
        return parsed;
    } catch (error: any) {
        console.error("[GEMINI ERR] Workforce Agent Error:", error?.message || error);
        return {
            assignedWorkers: Math.ceil(laborRequired / 8),
            shiftPlan: "Standard 8-hour shift fallback.",
            overtimeRequired: laborRequired > 40,
            loadBalancingSuggestion: "None."
        };
    }
}
