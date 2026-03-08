import { ConvexClient } from "https://esm.sh/convex@1.10.0/browser";

const client = new ConvexClient("https://expert-kangaroo-753.convex.cloud");

let selectedPlan = null;
const DOM = {
    list: document.getElementById('requestList'),
    empty: document.getElementById('emptyView'),
    detail: document.getElementById('detailView'),
    toast: document.getElementById('toast')
};

function showToast(message, type = 'success') {
    const t = DOM.toast;
    if (!t) return;
    t.textContent = message;
    t.className = `toast toast-${type} show`;
    setTimeout(() => t.classList.remove('show'), 3500);
}

// ── Info row helper ──
function infoRow(label, value, color = '') {
    return `<div class="dir-row">
        <span class="dir-label">${label}</span>
        <span class="dir-value"${color ? ` style="color:${color}"` : ''}>${value || '—'}</span>
    </div>`;
}

document.addEventListener('DOMContentLoaded', () => {
    // Subscribe to all requests (all statuses)
    client.onUpdate("requests:getAllRequests", {}, async (requests) => {
        let allPlans = [];
        for (const req of requests) {
            if (['procuring', 'awaiting_approval', 'approved', 'rejected'].includes(req.status)) {
                try {
                    const reqPlans = await client.query("requests:getProcurementPlans", { requestId: req._id });
                    if (reqPlans && reqPlans.length > 0) {
                        for (const p of reqPlans) {
                            // Attach full request context to each plan
                            allPlans.push({
                                ...p,
                                reqStatus: req.status,
                                originalReqId: req._id,
                                productNameDisplay: req.productName,
                                priorityDisplay: req.priority || 'normal',
                                // Full client request fields
                                clientId: req.clientId,
                                productType: req.productType,
                                reqNotes: req.notes,
                                reqThreshold: req.threshold,
                                reqQuantity: req.quantity,
                                // AI & QA
                                aiInsights: req.aiInsights,
                                riskScore: req.riskScore,
                                riskLevel: req.riskLevel,
                                spikeDetected: req.spikeDetected,
                                qualityStatus: req.qualityStatus,
                                qualityFeedback: req.qualityFeedback,
                                qualityFeedbackSeverity: req.qualityFeedbackSeverity,
                                qualityFeedbackCategory: req.qualityFeedbackCategory,
                            });
                        }
                    }
                } catch (e) {}
            }
        }
        renderList(allPlans);

        // Refresh selected plan details if already viewing one
        if (selectedPlan) {
            const updated = allPlans.find(p => p._id === selectedPlan._id);
            if (updated) {
                selectedPlan = updated;
                renderDetail(updated);
            }
        }
    });
});

function renderList(plans) {
    const batchCount = document.getElementById('batchCount');
    if (batchCount) batchCount.textContent = plans.length || '—';

    if (!plans || plans.length === 0) {
        DOM.list.innerHTML = `
            <div class="empty-list">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4">
                    <path d="M20 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/>
                    <line x1="12" y1="12" x2="12" y2="12"/>
                </svg>
                <span>No active batches</span>
            </div>`;
        return;
    }

    window.__PLANS = plans;

    const statusColors = { procuring: '#6ee7b7', awaiting_approval: '#fbbf24', approved: '#34d399', rejected: '#f87171' };
    const statusLabels = { procuring: 'Procuring', awaiting_approval: 'Awaiting Approval', approved: 'Approved', rejected: 'Rejected' };

    DOM.list.innerHTML = plans.map(p => {
        const isActive = selectedPlan && selectedPlan._id === p._id;
        const statusColor = statusColors[p.reqStatus] || '#94a3b8';
        const statusLabel = statusLabels[p.reqStatus] || p.reqStatus;
        const priorityClass = p.priorityDisplay === 'high' ? 'priority-high' : p.priorityDisplay === 'medium' ? 'priority-med' : 'priority-low';
        const hasQA = p.qualityStatus === 'reported' || p.qualityStatus === 'analyzed';
        return `
            <div class="request-card ${isActive ? 'active' : ''}" onclick="window.selectPlan('${p._id}')" id="card-${p._id}">
                <div class="card-top">
                    <span class="batch-id">BATCH_${p._id.substring(0, 8).toUpperCase()}</span>
                    <span class="priority-dot ${priorityClass}"></span>
                </div>
                <div class="card-product">${p.productNameDisplay || p.productName || '—'}${hasQA ? ' <span style="color:#f87171;font-size:0.6rem">⚑ QA</span>' : ''}</div>
                <div class="card-bottom">
                    <span class="card-qty">Qty: ${(p.quantity || 0).toLocaleString()}</span>
                    <span class="card-status" style="color:${statusColor}">${statusLabel}</span>
                </div>
            </div>
        `;
    }).join('');
}

window.selectPlan = function(id) {
    if (!window.__PLANS) return;
    const plan = window.__PLANS.find(p => p._id === id);
    if (!plan) return;
    selectedPlan = plan;

    document.querySelectorAll('.request-card').forEach(c => c.classList.remove('active'));
    const card = document.getElementById(`card-${id}`);
    if (card) card.classList.add('active');

    DOM.empty.style.display = 'none';
    DOM.detail.style.display = 'flex';

    renderDetail(plan);

    // Async fetch BOM from demandAnalysis
    client.query("requests:getDemandAnalysis", { requestId: plan.originalReqId }).then(da => {
        const bomSec = document.getElementById('bomSection');
        const bomBody = document.getElementById('bomBody');
        if (da && da.bom && bomBody && bomSec) {
            bomSec.style.display = '';
            bomBody.textContent = da.bom.trim();
        } else if (bomSec) {
            bomSec.style.display = 'none';
        }
    }).catch(() => {});
};

function renderDetail(plan) {
    document.getElementById('detId').textContent = `#${plan.originalReqId.substring(0, 8).toUpperCase()}`;
    document.getElementById('detProd').textContent = plan.productNameDisplay || plan.productName || '—';
    document.getElementById('detQty').textContent = (plan.quantity || 0).toLocaleString();
    document.getElementById('detCost').textContent = '$' + (plan.estimatedCost || 0).toLocaleString();
    document.getElementById('detVendor').textContent = plan.vendor || '—';

    const statusEl = document.getElementById('detStatus');
    const statusColors = { procuring: '#6ee7b7', awaiting_approval: '#fbbf24', approved: '#34d399', rejected: '#f87171' };
    const statusLabels = { procuring: 'PROCURING', awaiting_approval: 'AWAITING APPROVAL', approved: 'APPROVED', rejected: 'REJECTED' };
    statusEl.textContent = statusLabels[plan.reqStatus] || plan.reqStatus?.toUpperCase();
    statusEl.style.color = statusColors[plan.reqStatus] || '#94a3b8';

    // ── Client Request Info ──
    const clientSec = document.getElementById('clientInfoSection');
    const clientRows = document.getElementById('clientInfoRows');
    if (clientRows && clientSec) {
        const priorityColor = plan.priorityDisplay === 'high' ? '#f87171' : plan.priorityDisplay === 'medium' ? '#fbbf24' : '#94a3b8';
        clientRows.innerHTML =
            infoRow('Client ID', `<span style="font-family:var(--mono);font-weight:600">${plan.clientId || '—'}</span>`) +
            infoRow('Product Type', plan.productType) +
            infoRow('Priority', plan.priorityDisplay ? plan.priorityDisplay.toUpperCase() : '—', priorityColor) +
            infoRow('Quantity', (plan.reqQuantity || plan.quantity || 0).toLocaleString()) +
            infoRow('Threshold', plan.reqThreshold != null ? plan.reqThreshold.toLocaleString() : '—') +
            (plan.reqNotes ? infoRow('Notes', plan.reqNotes) : '');
        clientSec.style.display = '';
    }

    // ── AI Insights ──
    const aiSec = document.getElementById('aiInsightsSection');
    const aiRows = document.getElementById('aiInsightsRows');
    if (aiRows && aiSec && plan.aiInsights) {
        try {
            const ins = JSON.parse(plan.aiInsights);
            const riskColor = ins.riskLevel === 'high' ? '#f87171' : ins.riskLevel === 'medium' ? '#fbbf24' : '#34d399';
            let html = '';
            html += infoRow('Risk Score', ins.riskScore != null ? `${ins.riskScore}%` : '—', riskColor);
            html += infoRow('Risk Level', ins.riskLevel ? ins.riskLevel.toUpperCase() : '—', riskColor);
            html += infoRow('Spike Detected', ins.spikeDetected ? '⚡ Yes' : '✓ No', ins.spikeDetected ? '#f87171' : '#34d399');
            if (ins.severity) html += infoRow('Severity', ins.severity.toUpperCase());
            if (ins.vendors?.length) html += infoRow('Vendors', ins.vendors.join(', '));
            if (ins.workersAssigned) html += infoRow('Workers Assigned', ins.workersAssigned);
            if (ins.recommendation) html += `<div style="margin-top:8px;padding:8px 10px;background:rgba(129,140,248,0.07);border-radius:8px;border:1px solid rgba(129,140,248,0.15);font-size:0.73rem;color:#94a3b8;line-height:1.5;font-style:italic">"${ins.recommendation}"</div>`;
            if (ins.accuracy) {
                const a = ins.accuracy;
                const acolor = a.overall >= 80 ? '#34d399' : a.overall >= 60 ? '#fbbf24' : '#f87171';
                html += `<div style="margin-top:8px;padding:8px 10px;background:rgba(255,255,255,0.03);border-radius:8px;border:1px solid rgba(255,255,255,0.08)">`;
                html += `<div style="display:flex;justify-content:space-between;margin-bottom:6px"><span style="font-size:0.7rem;color:#475569;font-family:var(--mono);text-transform:uppercase">AI Accuracy</span><span style="color:${acolor};font-weight:700;font-size:0.82rem">${a.overall}/100</span></div>`;
                if (a.demandAgent != null) html += `<div style="display:flex;justify-content:space-between;font-size:0.72rem"><span style="color:#64748b">Demand Agent</span><span style="color:#94a3b8">${a.demandAgent}</span></div>`;
                if (a.procurementAgent != null) html += `<div style="display:flex;justify-content:space-between;font-size:0.72rem"><span style="color:#64748b">Procurement Agent</span><span style="color:#94a3b8">${a.procurementAgent}</span></div>`;
                if (a.workforceAgent != null) html += `<div style="display:flex;justify-content:space-between;font-size:0.72rem"><span style="color:#64748b">Workforce Agent</span><span style="color:#94a3b8">${a.workforceAgent}</span></div>`;
                html += `</div>`;
            }
            aiRows.innerHTML = html;
            aiSec.style.display = '';
        } catch {
            aiRows.textContent = plan.aiInsights;
            aiSec.style.display = '';
        }
    } else if (aiSec) {
        aiSec.style.display = 'none';
    }

    // ── QA Alert ──
    const qaBanner = document.getElementById('qaAlertBanner');
    const qaBody = document.getElementById('qaAlertBody');
    const qaSev = document.getElementById('qaAlertSev');
    if (qaBanner) {
        if (plan.qualityStatus === 'reported' || plan.qualityStatus === 'analyzed') {
            qaBanner.style.display = 'flex';
            if (qaBody) qaBody.textContent = plan.qualityFeedback || '—';
            const sevColor = plan.qualityFeedbackSeverity === 'high' ? '#f87171' : plan.qualityFeedbackSeverity === 'medium' ? '#fbbf24' : '#34d399';
            if (qaSev) {
                qaSev.textContent = (plan.qualityFeedbackSeverity || 'low').toUpperCase();
                qaSev.style.color = sevColor;
                qaSev.style.borderColor = sevColor + '40';
            }
        } else {
            qaBanner.style.display = 'none';
        }
    }

    // ── Action Bar ──
    const actionBar = document.getElementById('actionBar');
    if (plan.reqStatus === 'approved') {
        actionBar.innerHTML = `<div class="dispatched-badge">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            Order Dispatched & Approved
        </div>`;
    } else if (plan.reqStatus === 'rejected') {
        actionBar.innerHTML = `<div class="rejected-badge">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            Order Rejected
        </div>`;
    } else {
        actionBar.innerHTML = `
            <button class="btn btn-accept" id="btnAccept">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                Acknowledge & Dispatch
            </button>
            <button class="btn btn-reject" id="btnReject">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                Reject
            </button>`;
        document.getElementById('btnAccept').addEventListener('click', async () => {
            const btn = document.getElementById('btnAccept');
            btn.disabled = true;
            btn.innerHTML = `<span class="spinner"></span> Dispatching...`;
            try {
                await client.mutation("requests:updateStatus", { id: plan.originalReqId, status: "approved" });
                showToast('✓ Batch dispatched — order marked Approved', 'success');
                const overlay = document.getElementById('dispatchOverlay');
                if (overlay) {
                    document.getElementById('dispatchId').textContent = `#${plan.originalReqId.substring(0, 8)}`;
                    overlay.classList.add('visible');
                    setTimeout(() => overlay.classList.remove('visible'), 3000);
                }
            } catch (err) {
                showToast('Dispatch failed. Try again.', 'error');
                btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Acknowledge & Dispatch`;
                btn.disabled = false;
            }
        });
        document.getElementById('btnReject').addEventListener('click', async () => {
            const btn = document.getElementById('btnReject');
            btn.disabled = true;
            try {
                await client.mutation("requests:updateStatus", { id: plan.originalReqId, status: "rejected" });
                showToast('Batch rejected — routed back to Command Center', 'error');
            } catch (err) {
                showToast('Rejection failed. Try again.', 'error');
                btn.disabled = false;
            }
        });
    }
}
