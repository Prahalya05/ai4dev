import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const cleanOldRecords = mutation({
    args: {},
    handler: async (ctx) => {
        const requests = await ctx.db.query("clientRequests").collect();
        for (const req of requests) {
            const r = req as any;
            if (!("productName" in r) || !("createdAt" in r) || r.productName === null) {
                await ctx.db.delete(r._id);
            }
        }
    }
});

// Delete ALL records (used by Clear DB button in ERP dashboard)
export const clearAllRequests = mutation({
    args: {},
    handler: async (ctx) => {
        const requests = await ctx.db.query("clientRequests").collect();
        let deleted = 0;
        for (const req of requests) {
            await ctx.db.delete(req._id);
            deleted++;
        }
        return { deleted };
    }
});

// ── QUERIES ──

// Last 20 — used by client & vendor dashboards
export const getRequests = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("clientRequests").order("desc").take(20);
    },
});

// All requests — used by ERP dashboard (no limit)
export const getAllRequests = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("clientRequests").order("desc").collect();
    },
});

// Requests filtered by clientId — used by Client Portal history tab
export const getRequestsByClient = query({
    args: { clientId: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("clientRequests")
            .filter((q) => q.eq(q.field("clientId"), args.clientId))
            .order("desc")
            .collect();
    },
});

// ── Fetch a single order by ID — used for real-time order update verification ──
export const getOrderById = query({
    args: { id: v.id("clientRequests") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    },
});

// ── All orders with quality feedback — used by ERP QA monitoring panel ──
export const getClientFeedbacks = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db
            .query("clientRequests")
            .filter((q) => q.neq(q.field("qualityFeedback"), undefined))
            .order("desc")
            .collect();
    },
});

export const getPendingRequests = query({
    args: { status: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("clientRequests")
            .withIndex("by_status", (q) => q.eq("status", args.status))
            .collect();
    },
});

export const getAwaitingApproval = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db
            .query("clientRequests")
            .withIndex("by_status", (q) => q.eq("status", "awaiting_approval"))
            .collect();
    },
});

export const getProduct = query({
    args: { name: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("products")
            .filter((q) => q.eq(q.field("name"), args.name))
            .first();
    },
});

export const getVendors = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("vendors").collect();
    },
});

export const getDemandAnalysis = query({
    args: { requestId: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("demandAnalysis")
            .filter((q) => q.eq(q.field("requestId"), args.requestId))
            .first();
    },
});

export const getProcurementPlans = query({
    args: { requestId: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("procurementPlans")
            .filter((q) => q.eq(q.field("requestId"), args.requestId))
            .collect();
    },
});

export const getWorkforcePlans = query({
    args: { requestId: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("workforcePlans")
            .filter((q) => q.eq(q.field("requestId"), args.requestId))
            .collect();
    },
});

// ── Mutations ──

export const insertRequest = mutation({
    args: {
        clientId: v.string(),
        productName: v.string(),
        productType: v.optional(v.string()),
        quantity: v.number(),
        threshold: v.optional(v.number()),
        priority: v.optional(v.string()),
        notes: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("clientRequests", {
            ...args,
            status: "pending",
            createdAt: Date.now(),
        });
    },
});

export const updateStatus = mutation({
    args: {
        id: v.id("clientRequests"),
        status: v.string(),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, {
            status: args.status,
            updatedAt: Date.now(),
        });
    },
});

export const updateSpikeDetected = mutation({
    args: {
        id: v.id("clientRequests"),
        spikeDetected: v.boolean(),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, {
            spikeDetected: args.spikeDetected,
            updatedAt: Date.now(),
        });
    },
});

// Update risk score and level
export const updateRisk = mutation({
    args: {
        id: v.id("clientRequests"),
        riskScore: v.number(),
        riskLevel: v.string(),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, {
            riskScore: args.riskScore,
            riskLevel: args.riskLevel,
            updatedAt: Date.now(),
        });
    },
});

// Update AI insights summary
export const updateInsights = mutation({
    args: {
        id: v.id("clientRequests"),
        aiInsights: v.string(),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, {
            aiInsights: args.aiInsights,
            updatedAt: Date.now(),
        });
    },
});

// Human approval action
export const approveRequest = mutation({
    args: {
        id: v.id("clientRequests"),
        approval: v.string(),   // approved | rejected
        note: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, {
            humanApproval: args.approval,
            approvalNote: args.note ?? "",
            status: args.approval === "approved" ? "approved" : "rejected",
            updatedAt: Date.now(),
        });
    },
});

export const insertDemandAnalysis = mutation({
    args: {
        requestId: v.string(),
        productName: v.string(),
        forecastedDemand: v.number(),
        spikeDetected: v.boolean(),
        confidence: v.number(),
        analysis: v.string(),
        bom: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("demandAnalysis", {
            ...args,
            createdAt: Date.now(),
        });
    },
});

export const insertProcurementPlan = mutation({
    args: {
        requestId: v.string(),
        productName: v.string(),
        vendor: v.string(),
        quantity: v.number(),
        estimatedCost: v.number(),
        status: v.string(),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("procurementPlans", {
            ...args,
            createdAt: Date.now(),
        });
    },
});

export const insertWorkforcePlan = mutation({
    args: {
        requestId: v.string(),
        role: v.string(),
        headcount: v.number(),
        shiftSchedule: v.string(),
        status: v.string(),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("workforcePlans", {
            ...args,
            createdAt: Date.now(),
        });
    },
});

// Report quality issue on ANY processed order (not just approved)
export const reportQualityIssue = mutation({
    args: {
        id: v.id("clientRequests"),
        feedback: v.string(),
        severity: v.optional(v.string()),  // low | medium | high
        category: v.optional(v.string()),  // delivery | quality | quantity | packaging | other
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, {
            qualityFeedback: args.feedback,
            qualityFeedbackSeverity: args.severity ?? "medium",
            qualityFeedbackCategory: args.category ?? "quality",
            qualityStatus: "reported",
            updatedAt: Date.now(),
        });
    },
});

// Batch seed Convex with demo requests (call once from ERP dashboard)
export const batchSeedRequests = mutation({
    args: {
        requests: v.array(v.object({
            clientId: v.string(),
            productName: v.string(),
            productType: v.optional(v.string()),
            quantity: v.number(),
            threshold: v.optional(v.number()),
            priority: v.optional(v.string()),
            notes: v.optional(v.string()),
            status: v.string(),
            spikeDetected: v.optional(v.boolean()),
            riskScore: v.optional(v.number()),
            riskLevel: v.optional(v.string()),
            humanApproval: v.optional(v.string()),
            approvalNote: v.optional(v.string()),
            aiInsights: v.optional(v.string()),
            qualityStatus: v.optional(v.string()),
            qualityFeedback: v.optional(v.string()),
            qualityFeedbackSeverity: v.optional(v.string()),
            qualityFeedbackCategory: v.optional(v.string()),
            qualityReport: v.optional(v.string()),
            createdAt: v.number(),
            updatedAt: v.optional(v.number()),
        }))
    },
    handler: async (ctx, args) => {
        const ids = [];
        for (const req of args.requests) {
            const id = await ctx.db.insert("clientRequests", req);
            ids.push(id);
        }
        return { inserted: ids.length, timestamp: Date.now() };
    },
});

export const getPendingQA = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("clientRequests")
            .filter(q => q.eq(q.field("qualityStatus"), "reported"))
            .collect();
    }
});

export const updateQualityReport = mutation({
    args: {
        id: v.id("clientRequests"),
        report: v.string(),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, {
            qualityReport: args.report,
            qualityStatus: "analyzed",
            updatedAt: Date.now(),
        });
    },
});

export const getBlockLedger = query({
    args: { inputPattern: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("blockLedgers")
            .withIndex("by_pattern", (q) => q.eq("inputPattern", args.inputPattern))
            .first();
    },
});

export const insertBlockLedger = mutation({
    args: {
        inputPattern: v.string(),
        outputDecision: v.string(),
        context: v.optional(v.string()),
        isHuman: v.boolean(),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("blockLedgers", {
            ...args,
            timestamp: Date.now(),
        });
    },
});
