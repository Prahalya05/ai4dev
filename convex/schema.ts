import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
    // ── Client accounts (dashboard users) ──
    clients: defineTable({
        clientId: v.string(),
        name: v.string(),
        email: v.string(),
        passwordHash: v.string(),
        company: v.optional(v.string()),
        createdAt: v.number(),
    })
        .index("by_email", ["email"])
        .index("by_clientId", ["clientId"]),

    // ── Demand / order requests ──
    clientRequests: defineTable({
        clientId: v.string(),
        productName: v.string(),
        productType: v.optional(v.string()),
        quantity: v.number(),
        threshold: v.optional(v.number()),
        priority: v.optional(v.string()),
        notes: v.optional(v.string()),
        status: v.string(),
        // pending | analysed | procuring | workforce | awaiting_approval | completed | approved
        spikeDetected: v.optional(v.boolean()),
        riskScore: v.optional(v.number()),          // 0–100
        riskLevel: v.optional(v.string()),           // low | medium | high
        humanApproval: v.optional(v.string()),       // pending | approved | rejected
        approvalNote: v.optional(v.string()),        // human reviewer note
        aiInsights: v.optional(v.string()),          // JSON stringified summary from AI
        qualityFeedback: v.optional(v.string()),     // raw client feedback
        qualityFeedbackSeverity: v.optional(v.string()), // low | medium | high
        qualityFeedbackCategory: v.optional(v.string()), // delivery | quality | quantity | packaging | other
        qualityStatus: v.optional(v.string()),       // "reported", "analyzed"
        qualityReport: v.optional(v.string()),       // Standardized AI QA report
        createdAt: v.any(),
        updatedAt: v.optional(v.any()),
    })
        .index("by_clientId", ["clientId"])
        .index("by_status", ["status"]),

    // ── Product catalogue ──
    products: defineTable({
        name: v.string(),
        category: v.optional(v.string()),
        unit: v.optional(v.string()),
        description: v.optional(v.string()),
    }),

    // ── Procurement plans (read-only for dashboard) ──
    procurementPlans: defineTable({
        requestId: v.optional(v.string()),
        productName: v.optional(v.string()),
        vendor: v.optional(v.string()),
        quantity: v.optional(v.number()),
        estimatedCost: v.optional(v.number()),
        status: v.optional(v.string()),
        createdAt: v.optional(v.number()),
    }),

    // ── Workforce plans (read-only for dashboard) ──
    workforcePlans: defineTable({
        requestId: v.optional(v.string()),
        role: v.optional(v.string()),
        headcount: v.optional(v.number()),
        shiftSchedule: v.optional(v.string()),
        status: v.optional(v.string()),
        createdAt: v.optional(v.number()),
    }),

    // ── Demand analysis results ──
    demandAnalysis: defineTable({
        requestId: v.optional(v.string()),
        productName: v.optional(v.string()),
        forecastedDemand: v.optional(v.number()),
        spikeDetected: v.optional(v.boolean()),
        confidence: v.optional(v.number()),
        analysis: v.optional(v.string()),
        bom: v.optional(v.string()),
        createdAt: v.optional(v.number()),
    }),

    // ── Vendor intelligence ──
    vendors: defineTable({
        name: v.optional(v.string()),
        rating: v.optional(v.number()),
        leadTime: v.optional(v.number()),
        products: v.optional(v.array(v.string())),
        trustScore: v.optional(v.number()), // 0-100 for existing vendors
        complianceMatch: v.optional(v.number()), // 0-100 for new vendors
    }),

    // ── Block Ledger for Decisions ──
    blockLedgers: defineTable({
        inputPattern: v.string(),     // Encoded pattern of the demand/context
        outputDecision: v.string(),   // The decision taken (JSON string)
        context: v.optional(v.string()),
        isHuman: v.boolean(),         // Was this a human overriding or AI autonomous?
        timestamp: v.number(),
    }).index("by_pattern", ["inputPattern"]),
});
