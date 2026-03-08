// seed-data.js — Generates 1000 realistic supply chain entries for demo/offline mode
// Auto-detected by app.js if Convex is unavailable or dataset is empty

const PRODUCTS = [
    "Raw Materials", "Components", "Packaging", "Electronics", "Metals",
    "Polymers", "Textiles", "Chemicals", "Glass", "Ceramics"
];
const PRODUCT_TYPES = [
    "3-Phase Induction Motor (20HP)", "Submersible Pump (5KW)", "Centrifugal Pump (1000 L/m)",
    "Copper Winding Coil (Grade A)", "Steel Shaft (EN8)", "Bearing Assembly (6308ZZ)",
    "Control Panel (VFD 15HP)", "Cable Assembly (XLPE 4C)", "Gasket Kit (NBR-70)",
    "Impeller (SS316)", "Stator Core (CRGO M4)", "Coupling (Flexible Jaw)",
    "Thermal Relay (25A)", "Contactor (32A 3P)", "Terminal Block (Set 12W)"
];
const CLIENTS = [
    "CLI-EXT88", "CLI-MFG12", "CLI-IND45", "CLI-AGR20", "CLI-PWR67",
    "CLI-MIN33", "CLI-CON90", "CLI-OIL15", "CLI-TEX78", "CLI-CHM41",
    "CLI-AUT55", "CLI-DEF09", "CLI-SHP22", "CLI-ENR31", "CLI-PHA60"
];
const STATUSES = ["pending", "analysed", "procuring", "workforce", "awaiting_approval", "approved", "completed", "rejected"];
const STATUS_WEIGHTS = [8, 12, 10, 8, 15, 25, 18, 4]; // weighted distribution
const RISK_LEVELS = ["low", "medium", "high"];
const VENDORS = [
    "Aurixa Heavy Metals Org.", "Global Copper Dynamics", "SteelWorks Prime",
    "FastTrack Components", "Silicon Laminates Inc.", "Everest Packaging Corp",
    "Titan Alloys Ltd.", "Pacific Wire Solutions", "Alpine Bearings Co.",
    "Delta Polymer Tech", "Coastal Steel Fabricators", "Summit Casting Works"
];

function weightedRandom(items, weights) {
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < items.length; i++) {
        r -= weights[i];
        if (r <= 0) return items[i];
    }
    return items[items.length - 1];
}

function randomDate(daysBack) {
    const d = new Date();
    d.setDate(d.getDate() - Math.floor(Math.random() * daysBack));
    d.setHours(Math.floor(Math.random() * 24), Math.floor(Math.random() * 60));
    return d.getTime();
}

function generateId() {
    return 'j' + Array.from({ length: 24 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
}

function generateEntry(index) {
    const status = weightedRandom(STATUSES, STATUS_WEIGHTS);
    const quantity = Math.floor(Math.random() * 50000) + 100;
    const threshold = Math.floor(quantity * (0.3 + Math.random() * 0.4));
    const spikeDetected = quantity > threshold;

    let riskScore = null;
    let riskLevel = null;
    if (status !== "pending") {
        riskScore = Math.floor(Math.random() * 100);
        riskLevel = riskScore > 70 ? "high" : riskScore > 35 ? "medium" : "low";
    }

    const hasApproval = ["approved", "completed"].includes(status);
    const isRejected = status === "rejected";
    const isAwaiting = status === "awaiting_approval";

    let aiInsights = null;
    if (status !== "pending") {
        const selectedVendors = [VENDORS[Math.floor(Math.random() * VENDORS.length)]];
        if (spikeDetected) selectedVendors.push(VENDORS[Math.floor(Math.random() * VENDORS.length)]);

        aiInsights = JSON.stringify({
            spikeDetected,
            severity: spikeDetected ? (riskScore > 70 ? "critical" : riskScore > 35 ? "moderate" : "mild") : "none",
            riskScore,
            riskLevel,
            vendors: selectedVendors,
            workersAssigned: spikeDetected ? Math.floor(Math.random() * 80) + 10 : null,
            overtime: spikeDetected ? Math.random() > 0.5 : false,
            recommendation: generateRecommendation(status, spikeDetected, riskLevel),
            accuracy: {
                overall: +(75 + Math.random() * 20).toFixed(1),
                demandAgent: +(70 + Math.random() * 25).toFixed(1),
                procurementAgent: spikeDetected ? +(72 + Math.random() * 22).toFixed(1) : null,
                workforceAgent: spikeDetected ? +(68 + Math.random() * 27).toFixed(1) : null
            }
        });
    }

    let qualityStatus = null;
    let qualityFeedback = null;
    let qualityReport = null;
    if (hasApproval && Math.random() > 0.7) {
        qualityStatus = Math.random() > 0.5 ? "analyzed" : "reported";
        qualityFeedback = getRandomQAFeedback();
        if (qualityStatus === "analyzed") {
            qualityReport = `Root Cause: ${['Material fatigue', 'Assembly defect', 'Supplier non-compliance', 'Transit damage'][Math.floor(Math.random()*4)]}\nSeverity: ${['Critical','Major','Minor'][Math.floor(Math.random()*3)]}\nAction: ${['Vendor recall initiated','Replacement in transit','Credit issued','Inspection flagged'][Math.floor(Math.random()*4)]}`;
        }
    }

    return {
        _id: generateId(),
        _creationTime: randomDate(90),
        clientId: CLIENTS[Math.floor(Math.random() * CLIENTS.length)],
        productName: PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)],
        productType: PRODUCT_TYPES[Math.floor(Math.random() * PRODUCT_TYPES.length)],
        quantity,
        threshold,
        status,
        spikeDetected,
        riskScore,
        riskLevel,
        aiInsights,
        humanApproval: hasApproval ? "approved" : isRejected ? "rejected" : null,
        approvalNote: hasApproval ? "Approved by operator." : isRejected ? "Rejected — insufficient compliance." : null,
        qualityStatus,
        qualityFeedback,
        qualityReport
    };
}

function generateRecommendation(status, spike, riskLevel) {
    const recs = spike ? [
        `High demand spike detected. ${riskLevel === 'high' ? 'Escalate to senior procurement.' : 'AI-drafted plan ready for review.'}`,
        `Demand exceeds threshold by significant margin. Multi-vendor allocation recommended.`,
        `Supply chain stress detected. ${riskLevel === 'low' ? 'Auto-approved.' : 'Manual review suggested.'}`,
        `Spike confirmed via historical pattern. Block ledger match found — reusing prior allocation.`,
        `Emergency procurement protocol activated. Vendor trust scores evaluated.`
    ] : [
        `Normal demand levels. Standard processing. Auto-approve recommended.`,
        `Low demand — rerouted from neighboring warehouse B.`,
        `Routine order. No action required beyond standard fulfillment.`,
        `Demand within expected range. Ledger pattern matched.`
    ];
    return recs[Math.floor(Math.random() * recs.length)];
}

function getRandomQAFeedback() {
    const fb = [
        "Motor vibration exceeds acceptable limits after 48h run test.",
        "Received incorrect shaft diameter — does not match PO spec.",
        "Packaging damaged during transit, surface corrosion visible on 3 units.",
        "Insulation resistance below spec on 12% of batch.",
        "Coupling misalignment noted during assembly — vendor tolerance issue.",
        "Thermal relay tripping prematurely at 80% rated load.",
        "Cable jacket showing micro-cracks after bend test.",
        "Impeller balance check failed — weight distribution off by 8g."
    ];
    return fb[Math.floor(Math.random() * fb.length)];
}

function generateSeedData(count) {
    count = count || 1000;
    const data = [];
    for (let i = 0; i < count; i++) {
        data.push(generateEntry(i));
    }
    // Sort by creation time descending (newest first)
    data.sort((a, b) => b._creationTime - a._creationTime);
    return data;
}
