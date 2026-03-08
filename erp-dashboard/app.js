/* ══════════════════════════════════════════════════════
   DEMANDRA — ERP LIVE DASHBOARD
   All data from Convex real-time. Seed button to populate demo data.
   ══════════════════════════════════════════════════════ */

import { ConvexClient } from "https://esm.sh/convex@1.10.0/browser";

const client = new ConvexClient("https://expert-kangaroo-753.convex.cloud");

// ── Constants ──
const STATUSES = ['pending', 'analysed', 'procuring', 'workforce', 'awaiting_approval', 'approved'];
const STATUS_LABELS = {
    pending: 'Pending', analysed: 'Analysed', procuring: 'Procuring',
    workforce: 'Workforce', awaiting_approval: 'Awaiting', approved: 'Approved',
    completed: 'Completed', rejected: 'Rejected'
};
const PILL_MAP = {
    pending: 'pill-pending', analysed: 'pill-analysed', procuring: 'pill-procuring',
    workforce: 'pill-workforce', awaiting_approval: 'pill-awaiting', approved: 'pill-approved',
    completed: 'pill-completed', rejected: 'pill-rejected'
};

// ── Seed data generators ──
const SEED_PRODUCTS = ["Raw Materials", "Components", "Packaging", "Electronics", "Metals", "Polymers", "Textiles", "Chemicals", "Glass", "Ceramics"];
const SEED_TYPES = [
    "3-Phase Induction Motor (20HP)", "Submersible Pump (5KW)", "Centrifugal Pump (1000 L/m)",
    "Copper Winding Coil (Grade A)", "Steel Shaft (EN8)", "Bearing Assembly (6308ZZ)",
    "Control Panel (VFD 15HP)", "Cable Assembly (XLPE 4C)", "Gasket Kit (NBR-70)", "Impeller (SS316)"
];
const SEED_CLIENTS = ["CLI-EXT88", "CLI-MFG12", "CLI-IND45", "CLI-AGR20", "CLI-PWR67", "CLI-MIN33", "CLI-CON90", "CLI-OIL15", "CLI-TEX78", "CLI-CHM41"];
const SEED_STATUSES = ["pending", "analysed", "procuring", "workforce", "awaiting_approval", "approved", "completed", "rejected"];
const SEED_WEIGHTS = [8, 12, 10, 8, 15, 25, 18, 4];
const SEED_VENDORS = ["Aurixa Heavy Metals Org.", "Global Copper Dynamics", "SteelWorks Prime", "FastTrack Components", "Silicon Laminates Inc.", "Everest Packaging Corp"];
const SEED_PRIORITIES = ["normal", "normal", "medium", "medium", "high"];
const QA_FEEDBACK = [
    "Motor vibration exceeds limits after 48h test.",
    "Incorrect shaft diameter — doesn't match PO spec.",
    "Packaging damaged during transit.",
    "Insulation resistance below spec on 12% of batch.",
    "Coupling misalignment — vendor tolerance issue."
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

function randomDate(days) {
    const dt = new Date();
    dt.setDate(dt.getDate() - Math.floor(Math.random() * days));
    dt.setHours(Math.floor(Math.random() * 24), Math.floor(Math.random() * 60));
    return dt.getTime();
}

// ── Strip nulls/undefined from seed objects — Convex rejects null for optional fields ──
function cleanForConvex(obj) {
    const result = {};
    for (const [k, v] of Object.entries(obj)) {
        if (v !== null && v !== undefined) result[k] = v;
    }
    return result;
}

function generateBatchForSeed(totalCount) {
    // Guarantee at least 50 entries with a fixed distribution of key statuses
    const guaranteed = [
        ...Array(5).fill('pending'),
        ...Array(8).fill('awaiting_approval'),
        ...Array(12).fill('approved'),
        ...Array(6).fill('completed'),
        ...Array(3).fill('rejected'),
        ...Array(6).fill('analysed'),
        ...Array(5).fill('procuring'),
        ...Array(5).fill('workforce'),
    ];
    const total = Math.max(totalCount, guaranteed.length);
    const statusPool = [...guaranteed];
    while (statusPool.length < total) statusPool.push(weightedRandom(SEED_STATUSES, SEED_WEIGHTS));
    for (let i = statusPool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [statusPool[i], statusPool[j]] = [statusPool[j], statusPool[i]];
    }

    const EXTRA_NOTES = [
        'Urgent restocking required.', 'Quality check passed on last shipment.',
        'Vendor to deliver in 3 days.', 'High seasonal demand expected.',
        'Emergency procurement — production line stopped.'
    ];

    return statusPool.map((status) => {
        const qty = Math.floor(Math.random() * 50000) + 100;
        const threshold = Math.floor(qty * (0.3 + Math.random() * 0.4));
        const spike = qty > threshold;
        const processed = status !== 'pending';
        const approved = ['approved', 'completed'].includes(status);
        const rejected = status === 'rejected';

        // Build entry — only include fields that have real values
        const entry = {
            clientId: SEED_CLIENTS[Math.floor(Math.random() * SEED_CLIENTS.length)],
            productName: SEED_PRODUCTS[Math.floor(Math.random() * SEED_PRODUCTS.length)],
            productType: SEED_TYPES[Math.floor(Math.random() * SEED_TYPES.length)],
            quantity: qty,
            threshold,
            priority: SEED_PRIORITIES[Math.floor(Math.random() * SEED_PRIORITIES.length)],
            status,
            spikeDetected: spike,
            createdAt: randomDate(90),
        };

        // Optional note (50% chance)
        if (Math.random() > 0.5) {
            entry.notes = EXTRA_NOTES[Math.floor(Math.random() * EXTRA_NOTES.length)];
        }

        // Risk + AI Insights only when processed
        if (processed) {
            const riskScore = Math.floor(Math.random() * 100);
            const riskLevel = riskScore > 70 ? 'high' : riskScore > 35 ? 'medium' : 'low';
            entry.riskScore = riskScore;
            entry.riskLevel = riskLevel;

            const vendors = [SEED_VENDORS[Math.floor(Math.random() * SEED_VENDORS.length)]];
            if (spike) vendors.push(SEED_VENDORS[Math.floor(Math.random() * SEED_VENDORS.length)]);
            entry.aiInsights = JSON.stringify({
                spikeDetected: spike, riskScore, riskLevel,
                severity: spike ? (riskScore > 70 ? 'critical' : riskScore > 35 ? 'moderate' : 'mild') : 'none',
                vendors,
                workersAssigned: spike ? Math.floor(Math.random() * 80) + 10 : null,
                overtime: spike ? Math.random() > 0.5 : false,
                recommendation: spike
                    ? `Spike confirmed. Multi-vendor allocation recommended. Risk: ${riskLevel}.`
                    : `Normal demand levels. Standard processing. Auto-approve eligible.`,
                accuracy: {
                    overall: +(75 + Math.random() * 20).toFixed(1),
                    demandAgent: +(70 + Math.random() * 25).toFixed(1),
                    procurementAgent: spike ? +(72 + Math.random() * 22).toFixed(1) : null,
                    workforceAgent: spike ? +(68 + Math.random() * 27).toFixed(1) : null,
                }
            });
        }

        // Approval fields
        if (approved) {
            entry.humanApproval = 'approved';
            entry.approvalNote = 'Approved by operator.';
            entry.updatedAt = entry.createdAt + Math.floor(Math.random() * 3600000);
        } else if (rejected) {
            entry.humanApproval = 'rejected';
            entry.approvalNote = 'Rejected — insufficient compliance.';
            entry.updatedAt = entry.createdAt + Math.floor(Math.random() * 3600000);
        }

        // Quality feedback on approved orders (35% chance)
        if (approved && Math.random() > 0.65) {
            const qSeverity = ['low', 'medium', 'high'][Math.floor(Math.random() * 3)];
            const qCategory = ['quality', 'delivery', 'packaging', 'quantity', 'other'][Math.floor(Math.random() * 5)];
            const qStatus = Math.random() > 0.45 ? 'analyzed' : 'reported';
            entry.qualityStatus = qStatus;
            entry.qualityFeedback = QA_FEEDBACK[Math.floor(Math.random() * QA_FEEDBACK.length)];
            entry.qualityFeedbackSeverity = qSeverity;
            entry.qualityFeedbackCategory = qCategory;
            if (qStatus === 'analyzed') {
                const causes = ['Material fatigue', 'Assembly defect', 'Supplier non-compliance', 'Transit damage'];
                const actions = ['Vendor recall initiated', 'Replacement in transit', 'Credit issued', 'Inspection flagged'];
                const capSev = qSeverity.charAt(0).toUpperCase() + qSeverity.slice(1);
                entry.qualityReport = `Root Cause: ${causes[Math.floor(Math.random() * causes.length)]}\nSeverity: ${capSev}\nAction: ${actions[Math.floor(Math.random() * actions.length)]}\nResolution ETA: ${Math.floor(Math.random() * 7) + 1} business days`;
            }
        }

        // Final: strip any accidental nulls before sending to Convex
        return cleanForConvex(entry);
    });
}

// Verify that a specific order is live in Convex DB (used after insert or approval)
async function verifyOrderInConvex(orderId) {
    try {
        const order = await client.query("requests:getOrderById", { id: orderId });
        return order;
    } catch (e) {
        console.warn('Order verification failed:', e);
        return null;
    }
}


// ── App State ──
let allRequests = [];
let selectedId = null;
let currentView = 'dashboard';
let isSeeding = false;
let autoSeeded = false;
const VIEW_TITLES = { dashboard: 'Command Center', orders: 'Orders', logistics: 'Logistics', workforce: 'Workforce' };

// ── View Routing ──
document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
        const view = btn.getAttribute('data-view');
        if (view === currentView) return;
        document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.view-page').forEach(p => p.classList.remove('active'));
        const target = document.querySelector(`[data-page="${view}"]`);
        if (target) target.classList.add('active');
        currentView = view;
        const h1 = document.querySelector('.topbar-left h1');
        const bc = document.querySelector('.topbar-left .breadcrumb');
        if (h1) h1.textContent = VIEW_TITLES[view] || 'Command Center';
        if (bc) bc.textContent = view === 'dashboard' ? 'Overview' : VIEW_TITLES[view];
        if (view === 'orders') renderOrdersView();
        else if (view === 'logistics') renderLogisticsView();
        else if (view === 'workforce') renderWorkforceView();
    });
});

// ── Init: subscribe to ALL Convex requests ──
document.addEventListener('DOMContentLoaded', async () => {
    showLiveBanner('Connecting to Convex...');

    // Real-time subscription — fires on every DB change
    client.onUpdate("requests:getAllRequests", {}, async (data) => {
        if (data && data.length > 0) {
            allRequests = data;
            showLiveBanner(`${data.length} orders · live`, 'green');
        } else {
            allRequests = [];
            showLiveBanner('Database is empty — seed demo data below', 'amber');

            // Auto-seed once per session when DB is empty
            if (!autoSeeded && !isSeeding) {
                autoSeeded = true;
                isSeeding = true;
                try {
                    const miniSeedStatuses = [
                        'pending', 'pending', 'pending',
                        'awaiting_approval', 'awaiting_approval',
                        'approved', 'approved', 'approved',
                        'analysed', 'procuring',
                        'workforce', 'rejected',
                        'completed', 'approved', 'pending'
                    ];
                    const batch = miniSeedStatuses.map((status) => {
                        const qty = Math.floor(Math.random() * 20000) + 500;
                        const threshold = Math.floor(qty * (0.3 + Math.random() * 0.4));
                        const spike = qty > threshold;
                        const processed = status !== 'pending';
                        const approved = ['approved', 'completed'].includes(status);
                        const rejected = status === 'rejected';
                        const entry = {
                            clientId: SEED_CLIENTS[Math.floor(Math.random() * SEED_CLIENTS.length)],
                            productName: SEED_PRODUCTS[Math.floor(Math.random() * SEED_PRODUCTS.length)],
                            productType: SEED_TYPES[Math.floor(Math.random() * SEED_TYPES.length)],
                            quantity: qty, threshold,
                            priority: SEED_PRIORITIES[Math.floor(Math.random() * SEED_PRIORITIES.length)],
                            status, spikeDetected: spike, createdAt: randomDate(30),
                        };
                        if (processed) {
                            const riskScore = Math.floor(Math.random() * 100);
                            const riskLevel = riskScore > 70 ? 'high' : riskScore > 35 ? 'medium' : 'low';
                            entry.riskScore = riskScore; entry.riskLevel = riskLevel;
                            const vendors = [SEED_VENDORS[Math.floor(Math.random() * SEED_VENDORS.length)]];
                            entry.aiInsights = JSON.stringify({
                                spikeDetected: spike, riskScore, riskLevel,
                                severity: spike ? (riskScore > 70 ? 'critical' : 'moderate') : 'none',
                                vendors, workersAssigned: spike ? Math.floor(Math.random() * 40) + 5 : null,
                                overtime: spike ? Math.random() > 0.5 : false,
                                recommendation: spike ? `Spike confirmed. Risk: ${riskLevel}.` : `Normal demand. Auto-approve eligible.`,
                                accuracy: { overall: +(78 + Math.random() * 17).toFixed(1), demandAgent: +(74 + Math.random() * 20).toFixed(1), procurementAgent: spike ? +(72 + Math.random() * 18).toFixed(1) : null, workforceAgent: spike ? +(70 + Math.random() * 18).toFixed(1) : null }
                            });
                        }
                        if (approved) { entry.humanApproval = 'approved'; entry.approvalNote = 'Auto-seeded order.'; entry.updatedAt = entry.createdAt + 1800000; }
                        else if (rejected) { entry.humanApproval = 'rejected'; entry.approvalNote = 'Auto-seeded rejected.'; entry.updatedAt = entry.createdAt + 1800000; }
                        return cleanForConvex(entry);
                    });
                    await client.mutation("requests:batchSeedRequests", { requests: batch });
                    showLiveBanner('✓ Database was empty — auto-seeded 15 demo orders', 'green');
                } catch (err) {
                    console.warn('Auto-seed failed:', err);
                } finally {
                    isSeeding = false;
                }
            }
        }
        render();
    });

    // Wire filters
    const fs = document.getElementById('ordFilterStatus');
    const fr = document.getElementById('ordFilterRisk');
    if (fs) fs.addEventListener('change', renderOrdersView);
    if (fr) fr.addEventListener('change', renderOrdersView);

    // Seed button
    const seedBtn = document.getElementById('seedBtn');
    if (seedBtn) {
        seedBtn.addEventListener('click', async () => {
            if (isSeeding) return;
            isSeeding = true;
            seedBtn.textContent = 'Seeding...';
            seedBtn.disabled = true;
            try {
                const batch = generateBatchForSeed(50); // Insert 50 realistic demo orders
                const result = await client.mutation("requests:batchSeedRequests", { requests: batch });
                seedBtn.textContent = `✓ ${result.inserted} orders seeded`;
                setTimeout(() => {
                    seedBtn.textContent = 'Seed Demo Data';
                    seedBtn.disabled = false;
                    isSeeding = false;
                }, 3000);
            } catch (err) {
                console.error('Seed failed', err);
                seedBtn.textContent = 'Seed failed';
                seedBtn.disabled = false;
                isSeeding = false;
            }
        });
    }

    // Clear button
    const clearBtn = document.getElementById('clearBtn');
    if (clearBtn) {
        clearBtn.addEventListener('click', async () => {
            if (!confirm('Clear all orders from the database? This cannot be undone.')) return;
            clearBtn.textContent = 'Clearing...';
            clearBtn.disabled = true;
            try {
                await client.mutation("requests:clearAllRequests", {});
                clearBtn.textContent = '✓ Cleared';
                setTimeout(() => { clearBtn.textContent = 'Clear DB'; clearBtn.disabled = false; }, 2000);
            } catch (e) {
                clearBtn.textContent = 'Clear DB';
                clearBtn.disabled = false;
            }
        });
    }
});

function showLiveBanner(text, color = 'muted') {
    const el = document.getElementById('liveBanner');
    if (!el) return;
    el.textContent = text;
    el.className = `live-banner live-banner-${color}`;
}

function render() {
    updateStats();
    renderTable();
    if (selectedId) {
        const req = allRequests.find(r => r._id === selectedId);
        if (req) renderDetail(req);
    }
}

function updateStats() {
    document.getElementById('totalReqs').textContent = allRequests.length;
    document.getElementById('pendingReqs').textContent = allRequests.filter(r => r.status === 'pending').length;
    document.getElementById('activeSpikes').textContent = allRequests.filter(r => r.spikeDetected).length;
    document.getElementById('completedReqs').textContent = allRequests.filter(r => r.status === 'approved' || r.status === 'completed').length;
    const aw = allRequests.filter(r => r.status === 'awaiting_approval').length;
    const badge = document.getElementById('approvalBadge');
    if (badge) { badge.style.display = aw > 0 ? 'flex' : 'none'; }
    const ac = document.getElementById('approvalCount');
    if (ac) ac.textContent = aw;
}

function renderTable() {
    const tbody = document.getElementById('tableBody');
    if (!allRequests.length) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="6" style="padding:3rem;text-align:center">No orders yet — click "Seed Demo Data" to populate, or submit an order from the Client Portal</td></tr>';
        return;
    }
    tbody.innerHTML = allRequests.map(req => {
        const pillCls = PILL_MAP[req.status] || 'pill-pending';
        let riskHtml = '<span class="risk-tag-sm" style="opacity:0.3">—</span>';
        if (req.riskScore != null) {
            const cls = req.riskLevel === 'high' ? 'risk-high' : req.riskLevel === 'medium' ? 'risk-medium' : 'risk-low';
            riskHtml = `<span class="risk-tag-sm ${cls}">${req.riskScore}%</span>`;
        }
        let qaBadge = '';
        if (req.qualityStatus === 'reported' || req.qualityStatus === 'analyzed') {
            const sevColor = req.qualityFeedbackSeverity === 'high' ? '#f87171' : req.qualityFeedbackSeverity === 'medium' ? '#fbbf24' : '#34d399';
            qaBadge = `<span class="risk-tag-sm" style="background:rgba(251,191,36,0.15);color:#fbbf24;margin-left:6px">⚑ QA</span>`;
        }
        const priorityDot = req.priority === 'high' ? '🔴 ' : req.priority === 'medium' ? '🟡 ' : '';
        const date = new Date(req.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        return `<tr class="${selectedId === req._id ? 'selected' : ''}" data-id="${req._id}">
            <td style="font-weight:600;font-family:var(--mono);font-size:0.72rem">#${req._id.substring(0, 6)}</td>
            <td>${priorityDot}${req.productName || '—'} ${qaBadge}</td>
            <td style="font-family:var(--mono)">${(req.quantity || 0).toLocaleString()}</td>
            <td>${riskHtml}</td>
            <td><span class="pill ${pillCls}">${STATUS_LABELS[req.status] || req.status}</span></td>
            <td style="font-size:0.72rem;color:var(--text-3)">${date}</td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('tr[data-id]').forEach(row => {
        row.addEventListener('click', () => {
            selectedId = row.dataset.id;
            const req = allRequests.find(r => r._id === selectedId);
            if (req) renderDetail(req);
            tbody.querySelectorAll('tr').forEach(r => r.classList.remove('selected'));
            row.classList.add('selected');
        });
    });
}

// ── ORDERS VIEW ──
function renderOrdersView() {
    const fs = document.getElementById('ordFilterStatus')?.value || 'all';
    const fr = document.getElementById('ordFilterRisk')?.value || 'all';
    const filtered = allRequests.filter(r => {
        if (fs !== 'all' && r.status !== fs) return false;
        if (fr !== 'all' && r.riskLevel !== fr) return false;
        return true;
    });
    document.getElementById('ordPending').textContent = filtered.filter(r => r.status === 'pending').length;
    document.getElementById('ordAnalysed').textContent = filtered.filter(r => r.status === 'analysed').length;
    document.getElementById('ordApproved').textContent = filtered.filter(r => r.status === 'approved' || r.status === 'completed').length;
    document.getElementById('ordRejected').textContent = filtered.filter(r => r.status === 'rejected').length;
    const tb = document.getElementById('ordTableBody');
    if (!tb) return;
    tb.innerHTML = filtered.map(r => {
        const pillCls = PILL_MAP[r.status] || 'pill-pending';
        const riskHtml = r.riskScore != null
            ? `<span class="risk-tag-sm ${r.riskLevel === 'high' ? 'risk-high' : r.riskLevel === 'medium' ? 'risk-medium' : 'risk-low'}">${r.riskScore}%</span>`
            : '<span style="opacity:0.3">—</span>';
        const dt = new Date(r.createdAt);
        const dateStr = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        return `<tr><td style="font-weight:600;font-family:var(--mono);font-size:0.72rem">#${r._id.substring(0, 6)}</td><td>${r.clientId}</td><td>${r.productName}</td><td style="font-family:var(--mono)">${(r.quantity || 0).toLocaleString()}</td><td>${riskHtml}</td><td><span class="pill ${pillCls}">${STATUS_LABELS[r.status]}</span></td><td style="font-size:0.72rem;color:var(--text-3)">${dateStr}</td></tr>`;
    }).join('');
}

// ── LOGISTICS VIEW ──
function renderLogisticsView() {
    const dispatched = allRequests.filter(r => r.status === 'approved' || r.status === 'completed');
    const qaAlerts = allRequests.filter(r => r.qualityFeedback);
    document.getElementById('logDispatched').textContent = dispatched.length;
    document.getElementById('logRerouted').textContent = allRequests.filter(r => !r.spikeDetected && r.status !== 'pending' && r.riskLevel === 'low').length;
    document.getElementById('logInTransit').textContent = allRequests.filter(r => r.status === 'procuring' || r.status === 'workforce').length;
    document.getElementById('logQaAlerts').textContent = qaAlerts.length;
    const tb = document.getElementById('logTableBody');
    if (!tb) return;
    tb.innerHTML = dispatched.map(r => {
        let vendor = '—';
        try { const p = JSON.parse(r.aiInsights); if (p.vendors?.[0]) vendor = p.vendors[0]; } catch (e) {}
        const pillCls = PILL_MAP[r.status] || 'pill-approved';
        return `<tr><td style="font-weight:600;font-family:var(--mono);font-size:0.72rem">#${r._id.substring(0, 6)}</td><td>${r.productName}</td><td style="font-family:var(--mono)">${(r.quantity || 0).toLocaleString()}</td><td style="font-size:0.78rem">${vendor}</td><td><span class="pill ${pillCls}">${STATUS_LABELS[r.status]}</span></td></tr>`;
    }).join('');
}

// ── WORKFORCE VIEW ──
function renderWorkforceView() {
    const spikeOrders = allRequests.filter(r => r.spikeDetected && r.aiInsights);
    let totalWorkers = 0, overtimeCount = 0;
    spikeOrders.forEach(r => {
        try { const p = JSON.parse(r.aiInsights); if (p.workersAssigned) totalWorkers += p.workersAssigned; if (p.overtime) overtimeCount++; } catch (e) {}
    });
    document.getElementById('wfTotal').textContent = totalWorkers;
    document.getElementById('wfOvertime').textContent = overtimeCount;
    document.getElementById('wfCompleted').textContent = allRequests.filter(r => r.status === 'completed' || r.status === 'approved').length;
    document.getElementById('wfSpike').textContent = spikeOrders.length;
    const tb = document.getElementById('wfTableBody');
    if (!tb) return;
    tb.innerHTML = spikeOrders.map(r => {
        let workers = '—', overtime = 'No', severity = '—';
        try { const p = JSON.parse(r.aiInsights); workers = p.workersAssigned || '—'; overtime = p.overtime ? 'Yes' : 'No'; severity = (p.severity || '—').toUpperCase(); } catch (e) {}
        const pillCls = PILL_MAP[r.status] || 'pill-pending';
        const sevCls = severity === 'CRITICAL' ? 'risk-high' : severity === 'MODERATE' ? 'risk-medium' : 'risk-low';
        return `<tr><td style="font-weight:600;font-family:var(--mono);font-size:0.72rem">#${r._id.substring(0, 6)}</td><td>${r.productName}</td><td style="font-family:var(--mono)">${workers}</td><td>${overtime}</td><td><span class="risk-tag-sm ${sevCls}">${severity}</span></td><td><span class="pill ${pillCls}">${STATUS_LABELS[r.status]}</span></td></tr>`;
    }).join('');
}

// ── DETAIL PANEL ──
function renderDetail(req) {
    document.getElementById('detailEmpty').style.display = 'none';
    const dc = document.getElementById('detailContent');
    dc.style.display = 'block';
    document.getElementById('detailTitle').textContent = `#${req._id.substring(0, 8)}`;

    const st = document.getElementById('detailStatus');
    st.textContent = STATUS_LABELS[req.status] || req.status;
    st.className = `pill ${PILL_MAP[req.status] || 'pill-pending'}`;

    document.getElementById('detailMeta').innerHTML =
        `<strong>Client:</strong> ${req.clientId} &nbsp;·&nbsp; <strong>Product:</strong> ${req.productName || '—'} &nbsp;·&nbsp; <strong>Qty:</strong> ${(req.quantity || 0).toLocaleString()} &nbsp;·&nbsp; <strong>Priority:</strong> ${req.priority || 'normal'}`;

    // Risk
    const rs = document.getElementById('riskSection');
    if (req.riskScore != null) {
        rs.style.display = 'block';
        const color = req.riskLevel === 'high' ? 'var(--red)' : req.riskLevel === 'medium' ? 'var(--amber)' : 'var(--green)';
        document.getElementById('riskFill').style.cssText = `width:${req.riskScore}%;background:${color}`;
        const rn = document.getElementById('riskNum'); rn.textContent = `${req.riskScore}%`; rn.style.color = color;
        const rt = document.getElementById('riskTag'); rt.textContent = `${req.riskLevel.toUpperCase()} RISK`; rt.style.color = color;
    } else { rs.style.display = 'none'; }

    // Pipeline
    const steps = req.spikeDetected ? STATUSES : ['pending', 'analysed', 'awaiting_approval', 'approved'];
    const idx = steps.indexOf(req.status);
    document.getElementById('pipeline').innerHTML = steps.map((s, i) => {
        const cls = i < idx ? 'done' : i === idx ? 'active' : '';
        return `<div class="pipe-step ${cls}"></div>`;
    }).join('');

    // AI Insights
    const isec = document.getElementById('insightsSection');
    if (req.aiInsights) {
        isec.style.display = 'block';
        try {
            const p = JSON.parse(req.aiInsights);
            let html = '';
            if (p.spikeDetected !== undefined) html += insightRow('Spike', p.spikeDetected ? '⚡ Yes' : '✓ No');
            if (p.severity) html += insightRow('Severity', p.severity.toUpperCase());
            if (p.vendors?.length) html += insightRow('Vendors', p.vendors.join(', '));
            if (p.workersAssigned) html += insightRow('Workers', p.workersAssigned);
            if (p.overtime !== undefined) html += insightRow('Overtime', p.overtime ? 'Yes' : 'No');
            if (p.recommendation) html += `<div style="margin-top:8px;font-size:0.72rem;color:var(--text-2);line-height:1.5;font-style:italic">"${p.recommendation}"</div>`;
            if (p.accuracy) {
                const a = p.accuracy;
                const grade = a.overall >= 90 ? 'A+' : a.overall >= 80 ? 'A' : a.overall >= 70 ? 'B' : 'C';
                const acolor = a.overall >= 80 ? 'var(--green)' : a.overall >= 60 ? 'var(--amber)' : 'var(--red)';
                html += `<div class="accuracy-bar"><div class="accuracy-header"><span class="accuracy-title">AI Accuracy</span><span class="accuracy-score" style="color:${acolor}">${a.overall}/100 <small>${grade}</small></span></div><div class="accuracy-agents">
                    ${a.demandAgent != null ? `<div class="acc-agent"><span class="acc-agent-name">Demand Agent</span><span class="acc-agent-val">${a.demandAgent}</span></div>` : ''}
                    ${a.procurementAgent != null ? `<div class="acc-agent"><span class="acc-agent-name">Procurement Agent</span><span class="acc-agent-val">${a.procurementAgent}</span></div>` : ''}
                    ${a.workforceAgent != null ? `<div class="acc-agent"><span class="acc-agent-name">Workforce Agent</span><span class="acc-agent-val">${a.workforceAgent}</span></div>` : ''}
                </div></div>`;
            }
            document.getElementById('insightsBox').innerHTML = html;
        } catch { document.getElementById('insightsBox').textContent = req.aiInsights; }
    } else { isec.style.display = 'none'; }

    // Approval
    const asec = document.getElementById('approvalSection');
    const fb = document.getElementById('approvalFeedback');

    window.approveAllAwaiting = async () => {
        const awaiting = allRequests.filter(r => r.status === 'awaiting_approval');
        for (const r of awaiting) {
            try { await client.mutation("requests:approveRequest", { id: r._id, approval: "approved", note: "Bulk approved." }); } catch (e) {}
        }
    };

    if (req.status === 'awaiting_approval') {
        asec.style.display = 'block';
        document.getElementById('approvalBtns').style.display = 'flex';
        document.getElementById('approvalMsg').textContent = 'Review the AI analysis and approve or reject this order.';
        if (fb) fb.textContent = '';
        document.getElementById('btnApprove').onclick = async () => {
            try {
                await client.mutation("requests:approveRequest", { id: req._id, approval: "approved", note: "Approved by operator." });
                if (fb) { fb.textContent = '✓ Approved'; fb.style.color = 'var(--green)'; }
            } catch (e) { console.error(e); }
        };
        document.getElementById('btnReject').onclick = async () => {
            try {
                await client.mutation("requests:approveRequest", { id: req._id, approval: "rejected", note: "Rejected by operator." });
                if (fb) { fb.textContent = '✗ Rejected'; fb.style.color = 'var(--red)'; }
            } catch (e) { console.error(e); }
        };
    } else if (req.humanApproval === 'approved') {
        asec.style.display = 'block';
        document.getElementById('approvalBtns').style.display = 'none';
        document.getElementById('approvalMsg').textContent = '✓ ' + (req.approvalNote || 'Approved by operator.');
    } else { asec.style.display = 'none'; }

    // Dispatch / Map
    document.getElementById('mapSection').style.display = (req.status === 'approved' || req.status === 'completed') ? 'block' : 'none';

    // QA Section — visible for any order that has quality feedback
    const qaSec = document.getElementById('qaSystemSection');
    if (req.qualityFeedback) {
        qaSec.style.display = 'block';
        document.getElementById('qaFeedbackBox').textContent = `"${req.qualityFeedback}"`;
        const sevLabel = req.qualityFeedbackSeverity ? `[${req.qualityFeedbackSeverity.toUpperCase()}]` : '';
        const catLabel = req.qualityFeedbackCategory ? `Category: ${req.qualityFeedbackCategory}` : '';
        document.getElementById('qaMetaBox').textContent = `${sevLabel} ${catLabel}`.trim();
        document.getElementById('qaReportBox').textContent = req.qualityReport || 'AI Autonomous Review in progress...';
    } else { qaSec.style.display = 'none'; }
}

function insightRow(label, value) {
    return `<div class="insight-row"><span class="insight-label">${label}</span><span class="insight-value">${value}</span></div>`;
}
