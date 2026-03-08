import { ConvexClient } from "https://esm.sh/convex@1.10.0/browser";
const client = new ConvexClient("https://expert-kangaroo-753.convex.cloud");

const STATUSES = ['pending', 'analysed', 'procuring', 'workforce', 'awaiting_approval', 'approved'];
const LABELS = {
    pending: 'Pending', analysed: 'Analysed', procuring: 'Procuring',
    workforce: 'Workforce', awaiting_approval: 'Approval', approved: 'Done',
    completed: 'Done', rejected: 'Rejected'
};

const STATUS_ICONS = {
    awaiting_approval: `<svg class="status-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    approved: `<svg class="status-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`,
    rejected: `<svg class="status-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
};

const HIST_STATUS_COLORS = {
    pending: '#94a3b8', analysed: '#818cf8', procuring: '#6ee7b7',
    workforce: '#fbbf24', awaiting_approval: '#fbbf24',
    approved: '#34d399', completed: '#34d399', rejected: '#f87171'
};

const STAR_LABELS = ['', 'Very Poor', 'Poor', 'Acceptable', 'Good', 'Excellent'];

let trackingId = null;
let fetched = { analysis: false, procurement: false, workforce: false };
let qaSeverity = 'low';
let qaRating = 0;
let qaFaulty = false;

// ── History State ──
let currentClientId = null;
let historyOrders = [];
let historyUnsub = null;     // Subscription for getRequestsByClient
let currentTab = 'new';      // 'new' | 'history'

// ── Tab Switching ──
window.switchPortalTab = function(tab) {
    currentTab = tab;
    const isHistory = tab === 'history';

    document.getElementById('tabNewRequest').classList.toggle('active', !isHistory);
    document.getElementById('tabMyOrders').classList.toggle('active', isHistory);
    document.getElementById('newRequestPanel').style.display = isHistory ? 'none' : '';
    document.getElementById('historyPanel').style.display = isHistory ? '' : 'none';

    if (isHistory && currentClientId) {
        loadClientHistory(currentClientId);
    }
};

// ── Load client history via Convex subscription ──
function loadClientHistory(clientId) {
    const labelEl = document.getElementById('historyClientLabel');
    if (labelEl) labelEl.textContent = `Showing all orders for Client ID: ${clientId}`;

    // Unsubscribe from any previous subscription
    if (historyUnsub) { try { historyUnsub(); } catch (e) {} historyUnsub = null; }

    historyUnsub = client.onUpdate("requests:getRequestsByClient", { clientId }, (orders) => {
        historyOrders = orders || [];
        renderHistory(historyOrders);
    });
}

function renderHistory(orders) {
    const search = (document.getElementById('historySearch')?.value || '').toLowerCase().trim();
    const filtered = search
        ? orders.filter(o =>
            (o.productName || '').toLowerCase().includes(search) ||
            o._id.toLowerCase().includes(search)
          )
        : orders;

    // Update status summary bar
    const pending = orders.filter(o => o.status === 'pending').length;
    const approved = orders.filter(o => o.status === 'approved' || o.status === 'completed').length;
    const rejected = orders.filter(o => o.status === 'rejected').length;
    const el = (id) => document.getElementById(id);
    if (el('histPending')) el('histPending').textContent = pending;
    if (el('histApproved')) el('histApproved').textContent = approved;
    if (el('histRejected')) el('histRejected').textContent = rejected;
    if (el('histTotal')) el('histTotal').textContent = orders.length;

    // Show badge on tab
    const badge = el('historyBadge');
    if (badge) {
        badge.style.display = orders.length > 0 ? 'inline-flex' : 'none';
        badge.textContent = orders.length;
    }

    // Show/hide summary & search
    const hasSome = orders.length > 0;
    if (el('historySummary')) el('historySummary').style.display = hasSome ? 'grid' : 'none';
    if (el('historySearchWrap')) el('historySearchWrap').style.display = hasSome ? '' : 'none';

    // Empty/table toggle
    if (el('historyEmpty')) el('historyEmpty').style.display = filtered.length === 0 ? '' : 'none';
    const tbl = el('historyTable');
    if (tbl) tbl.style.display = filtered.length > 0 ? '' : 'none';

    const tbody = el('historyTableBody');
    if (!tbody) return;

    tbody.innerHTML = filtered.map(o => {
        const statusColor = HIST_STATUS_COLORS[o.status] || '#94a3b8';
        const statusLabel = LABELS[o.status] || o.status;
        const date = new Date(o.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
        const isActive = trackingId === o._id;
        const canFeedback = o.status === 'approved' || o.status === 'completed';
        return `<tr class="history-row ${isActive ? 'history-row-active' : ''}" data-hid="${o._id}">
            <td class="hist-id">#${o._id.substring(0, 8).toUpperCase()}</td>
            <td>${o.productName || '—'}${canFeedback ? ' <span class="hist-qa-dot" title="QA available">●</span>' : ''}</td>
            <td style="font-family:var(--mono)">${(o.quantity || 0).toLocaleString()}</td>
            <td><span class="hist-status-pill" style="color:${statusColor}">${statusLabel}</span></td>
            <td style="font-size:0.72rem;color:var(--text-3)">${date}</td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('.history-row').forEach(row => {
        row.addEventListener('click', () => {
            const id = row.dataset.hid;
            loadOrderFromHistory(id);
        });
    });
}

// ── Load a historical order into the right-panel tracker ──
function loadOrderFromHistory(orderId) {
    const order = historyOrders.find(o => o._id === orderId);
    if (!order) return;

    trackingId = orderId;
    fetched = { analysis: false, procurement: false, workforce: false };
    resetTracking();

    document.getElementById('emptyState').classList.add('hidden');
    document.getElementById('orderView').classList.remove('hidden');

    renderOrder(order);

    // Re-render history to highlight the active row
    renderHistory(historyOrders);
}

// ── DOM Ready ──
document.addEventListener('DOMContentLoaded', () => {
    // ── Order Submission Form ──
    const form = document.getElementById('demandForm');
    const btn = document.getElementById('submitBtn');
    const msg = document.getElementById('formStatus');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        btn.disabled = true;
        btn.querySelector('.btn-text').textContent = 'Submitting...';
        msg.textContent = ''; msg.className = 'form-msg';

        const submittedClientId = document.getElementById('clientId').value.trim();

        try {
            trackingId = await client.mutation("requests:insertRequest", {
                clientId: submittedClientId,
                productName: document.getElementById('productName').value,
                productType: document.getElementById('productType').value || undefined,
                quantity: Number(document.getElementById('quantity').value),
                threshold: document.getElementById('threshold').value ? Number(document.getElementById('threshold').value) : undefined,
                priority: document.getElementById('priority').value || undefined,
                notes: document.getElementById('notes').value || undefined,
            });

            msg.textContent = '✓ Request submitted — tracking live below';
            msg.className = 'form-msg success';
            fetched = { analysis: false, procurement: false, workforce: false };
            resetTracking();
            document.getElementById('emptyState').classList.add('hidden');
            document.getElementById('orderView').classList.remove('hidden');

            // Set clientId and start history subscription if new
            currentClientId = submittedClientId;
            loadClientHistory(currentClientId);

            // Auto-switch to My Orders tab after submit
            setTimeout(() => switchPortalTab('history'), 1200);

            // Verify the order is live in Convex DB after a brief delay
            setTimeout(async () => {
                try {
                    const verified = await client.query("requests:getOrderById", { id: trackingId });
                    if (verified) {
                        showConvexVerify(`✓ Order #${trackingId.substring(0, 8).toUpperCase()} confirmed live in Convex DB`);
                    }
                } catch (e) { /* silently skip */ }
            }, 1200);

        } catch (err) {
            console.error(err);
            msg.textContent = '✕ Error submitting. Please try again.';
            msg.className = 'form-msg error';
        }

        btn.disabled = false;
        btn.querySelector('.btn-text').textContent = 'Submit Request';
    });

    // ── Real-time Subscription for current tracking order ──
    client.onUpdate("requests:getRequests", {}, (data) => {
        if (!trackingId || !data) return;
        const order = data.find(r => r._id === trackingId);
        if (order) renderOrder(order);
    });

    // ── History search input live filter ──
    const histSearch = document.getElementById('historySearch');
    if (histSearch) {
        histSearch.addEventListener('input', () => renderHistory(historyOrders));
    }

    // ── Star Rating ──
    const stars = document.querySelectorAll('.star');
    stars.forEach(star => {
        star.addEventListener('click', () => {
            qaRating = Number(star.dataset.val);
            updateStars(qaRating);
            const lbl = document.getElementById('starLabel');
            if (lbl) lbl.textContent = STAR_LABELS[qaRating] || 'Rated';
        });
        star.addEventListener('mouseenter', () => updateStars(Number(star.dataset.val)));
        star.addEventListener('mouseleave', () => updateStars(qaRating));
    });

    // ── Faulty Product Toggle ──
    const faultyToggle = document.getElementById('qaFaultyToggle');
    if (faultyToggle) {
        faultyToggle.addEventListener('change', () => {
            qaFaulty = faultyToggle.checked;
            const lbl = document.getElementById('qaFaultyLabel');
            if (lbl) lbl.textContent = qaFaulty ? 'Yes — marked faulty' : 'No';
            if (lbl) lbl.style.color = qaFaulty ? '#f87171' : 'var(--text-3)';
        });
    }

    // ── Severity Pills ──
    document.querySelectorAll('.sev-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            document.querySelectorAll('.sev-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            qaSeverity = pill.dataset.sev;
        });
    });

    // ── QA Feedback Submit ──
    const qaBtn = document.getElementById('qaSubmitBtn');
    if (qaBtn) {
        qaBtn.addEventListener('click', async () => {
            const fbInput = document.getElementById('qaFeedbackInput');
            const qaCategory = document.getElementById('qaCategory');
            const qaMsgEl = document.getElementById('qaFormMsg');

            if (!fbInput.value.trim()) {
                if (qaMsgEl) { qaMsgEl.textContent = '⚠ Please describe the issue before submitting.'; qaMsgEl.className = 'qa-form-msg error'; }
                return;
            }
            if (!trackingId) {
                if (qaMsgEl) { qaMsgEl.textContent = '⚠ No active order to report on.'; qaMsgEl.className = 'qa-form-msg error'; }
                return;
            }

            qaBtn.disabled = true;
            qaBtn.innerHTML = '<span>Submitting to QA Agent...</span>';

            // Build enriched feedback text including rating + faulty flag
            const ratingNote = qaRating > 0 ? `\n[Rating: ${qaRating}/5 — ${STAR_LABELS[qaRating]}]` : '';
            const faultyNote = qaFaulty ? '\n[FAULTY PRODUCT REPORTED]' : '';
            const fullFeedback = fbInput.value.trim() + ratingNote + faultyNote;

            try {
                await client.mutation("requests:reportQualityIssue", {
                    id: trackingId,
                    feedback: fullFeedback,
                    severity: qaSeverity,
                    category: qaCategory ? qaCategory.value : 'quality',
                });
                if (qaMsgEl) {
                    qaMsgEl.textContent = '✓ Feedback submitted. QA Agent is reviewing your report.';
                    qaMsgEl.className = 'qa-form-msg success';
                }
                // Verify update in Convex
                setTimeout(async () => {
                    try {
                        const updated = await client.query("requests:getOrderById", { id: trackingId });
                        if (updated && updated.qualityStatus) {
                            showConvexVerify(`✓ Feedback recorded in Convex — QA status: ${updated.qualityStatus}`);
                        }
                    } catch (e) { /* silently skip */ }
                }, 800);
            } catch (e) {
                console.error('Failed QA submission', e);
                if (qaMsgEl) { qaMsgEl.textContent = '✕ Failed to submit. Please try again.'; qaMsgEl.className = 'qa-form-msg error'; }
                qaBtn.disabled = false;
                qaBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> Submit Feedback to QA Agent`;
            }
        });
    }
});

// ── Star Rendering ──
function updateStars(rating) {
    document.querySelectorAll('.star').forEach(s => {
        const val = Number(s.dataset.val);
        s.classList.toggle('active', val <= rating);
    });
}

// ── Convex Verification Banner ──
function showConvexVerify(text) {
    const banner = document.getElementById('convexVerifyBanner');
    const textEl = document.getElementById('convexVerifyText');
    if (!banner) return;
    if (textEl) textEl.textContent = text;
    banner.classList.remove('hidden');
    banner.classList.add('show');
    setTimeout(() => { banner.classList.remove('show'); banner.classList.add('hidden'); }, 5000);
}

function resetTracking() {
    ['riskBox', 'statusMsg', 'resultsSection', 'resultAnalysis', 'resultBOM',
     'resultProcurement', 'resultWorkforce', 'mapBox', 'qualitySection', 'qualityReportBox',
     'convexVerifyBanner'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });
    // Reset feedback form state
    qaRating = 0; qaSeverity = 'low'; qaFaulty = false;
    updateStars(0);
    const lbl = document.getElementById('starLabel'); if (lbl) lbl.textContent = 'Tap to rate';
    const faultyToggle = document.getElementById('qaFaultyToggle'); if (faultyToggle) faultyToggle.checked = false;
    const faultyLbl = document.getElementById('qaFaultyLabel'); if (faultyLbl) { faultyLbl.textContent = 'No'; faultyLbl.style.color = ''; }
    document.querySelectorAll('.sev-pill').forEach(p => { p.classList.remove('active'); if (p.dataset.sev === 'low') p.classList.add('active'); });
    const fb = document.getElementById('qaFeedbackInput'); if (fb) fb.value = '';
    const catEl = document.getElementById('qaCategory'); if (catEl) catEl.value = 'quality';
    const qaMsgEl = document.getElementById('qaFormMsg'); if (qaMsgEl) { qaMsgEl.textContent = ''; qaMsgEl.className = 'qa-form-msg'; }
    const qaBtn = document.getElementById('qaSubmitBtn');
    if (qaBtn) {
        qaBtn.disabled = false;
        qaBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> Submit Feedback to QA Agent`;
    }
}

function renderOrder(req) {
    document.getElementById('orderId').textContent = `#${req._id.substring(0, 8).toUpperCase()}`;

    // Spike tag
    const spike = document.getElementById('spikeTag');
    if (req.spikeDetected === true) { spike.textContent = 'SPIKE DETECTED'; spike.className = 'spike-tag spike-yes'; }
    else if (req.spikeDetected === false) { spike.textContent = 'NORMAL FLOW'; spike.className = 'spike-tag spike-no'; }
    else { spike.textContent = ''; spike.className = 'spike-tag'; }

    // Risk panel
    if (req.riskScore != null) {
        document.getElementById('riskBox').classList.remove('hidden');
        const colors = { high: '#f87171', medium: '#fbbf24', low: '#34d399' };
        const color = colors[req.riskLevel] || '#94a3b8';
        document.getElementById('riskFill').style.cssText = `width:${req.riskScore}%; background: linear-gradient(90deg, ${color}88, ${color})`;
        document.getElementById('riskScore').textContent = `${req.riskScore}%`;
        document.getElementById('riskScore').style.color = color;
        document.getElementById('riskLevel').textContent = (req.riskLevel || '—').toUpperCase();
        document.getElementById('riskLevel').style.color = color;
    }

    // Pipeline
    const steps = req.spikeDetected ? STATUSES : ['pending', 'analysed', 'awaiting_approval', 'approved'];
    const idx = steps.indexOf(req.status);
    document.getElementById('pipelineTrack').innerHTML = steps.map((s, i) => {
        const cls = i < idx ? 'done' : i === idx ? 'active' : '';
        return `<div class="pipe-step ${cls}">${LABELS[s] || s}</div>`;
    }).join('');

    // Status banner
    const sm = document.getElementById('statusMsg');
    if (req.status === 'awaiting_approval') {
        sm.classList.remove('hidden'); sm.className = 'status-banner waiting';
        sm.innerHTML = `${STATUS_ICONS.awaiting_approval} Order is under review — awaiting human approval`;
    } else if (req.status === 'approved' || req.humanApproval === 'approved') {
        sm.classList.remove('hidden'); sm.className = 'status-banner approved';
        sm.innerHTML = `${STATUS_ICONS.approved} Order approved and dispatched by vendor`;
    } else if (req.status === 'rejected') {
        sm.classList.remove('hidden'); sm.className = 'status-banner rejected';
        sm.innerHTML = `${STATUS_ICONS.rejected} Order rejected by operator`;
    } else {
        sm.classList.add('hidden');
    }

    fetchResults(req, idx);

    // Dispatch / map — show for approved AND awaiting
    if (req.status === 'approved' || req.status === 'completed') {
        document.getElementById('mapBox').classList.remove('hidden');
        const mt = document.getElementById('mapTag');
        mt.textContent = 'Order Ready — Vendor Dispatched'; mt.className = 'dispatch-tag ready';

        if (!req.qualityStatus) {
            document.getElementById('qualitySection').classList.remove('hidden');
            document.getElementById('qualityReportBox').classList.add('hidden');
        } else if (req.qualityStatus === 'reported') {
            document.getElementById('qualitySection').classList.add('hidden');
            document.getElementById('qualityReportBox').classList.remove('hidden');
            document.getElementById('dataQualityReport').textContent = 'Analyzing with autonomous QA agent...\nPlease wait.';
        } else if (req.qualityStatus === 'analyzed' && req.qualityReport) {
            document.getElementById('qualitySection').classList.add('hidden');
            document.getElementById('qualityReportBox').classList.remove('hidden');
            document.getElementById('dataQualityReport').textContent = req.qualityReport;
        }
    } else if (req.status === 'awaiting_approval') {
        document.getElementById('mapBox').classList.remove('hidden');
        document.getElementById('mapTag').textContent = 'Awaiting Approval';
        document.getElementById('mapTag').className = 'dispatch-tag waiting';
        document.getElementById('qualitySection').classList.add('hidden');
        document.getElementById('qualityReportBox').classList.add('hidden');
    }
}

function fetchResults(req, idx) {
    if (idx >= 1 && !fetched.analysis) {
        client.query("requests:getDemandAnalysis", { requestId: req._id }).then(res => {
            if (!res) return;
            document.getElementById('resultsSection').classList.remove('hidden');
            const card = document.getElementById('resultAnalysis');
            card.classList.remove('hidden');

            const grid = document.getElementById('analysisGrid');
            if (grid) {
                grid.innerHTML = `
                    <div class="data-grid-item"><div class="dgi-label">Forecasted Demand</div><div class="dgi-value" style="color:#34d399">${(res.forecastedDemand || 0).toLocaleString()}</div></div>
                    <div class="data-grid-item"><div class="dgi-label">Confidence</div><div class="dgi-value" style="color:#818cf8">${((res.confidence || 0) * 100).toFixed(0)}%</div></div>
                    <div class="data-grid-item"><div class="dgi-label">Spike</div><div class="dgi-value" style="color:${res.spikeDetected ? '#f87171' : '#34d399'}">${res.spikeDetected ? 'YES' : 'NO'}</div></div>
                `;
            }
            document.getElementById('dataAnalysis').textContent = res.analysis || '';
            document.getElementById('analysisBody').classList.add('open');
            card.querySelector('.result-card-header').classList.add('open');

            if (res.bom) {
                document.getElementById('resultBOM').classList.remove('hidden');
                document.getElementById('dataBOM').textContent = res.bom.trim();
            }
            fetched.analysis = true;
        }).catch(() => {});
    }

    if (idx >= 2 && req.spikeDetected && !fetched.procurement) {
        client.query("requests:getProcurementPlans", { requestId: req._id }).then(res => {
            if (!res || !res.length) return;
            document.getElementById('resultsSection').classList.remove('hidden');
            const card = document.getElementById('resultProcurement');
            card.classList.remove('hidden');
            document.getElementById('dataProcurement').innerHTML = res.map(r =>
                `<div class="proc-row">
                    <span>${r.vendor || '—'}</span>
                    <span>Qty: ${(r.quantity || 0).toLocaleString()}</span>
                    <span style="color:#34d399">$${(r.estimatedCost || 0).toLocaleString()}</span>
                </div>`
            ).join('');
            fetched.procurement = true;
        }).catch(() => {});
    }

    if (idx >= 3 && req.spikeDetected && !fetched.workforce) {
        client.query("requests:getWorkforcePlans", { requestId: req._id }).then(res => {
            if (!res || !res.length) return;
            document.getElementById('resultsSection').classList.remove('hidden');
            const card = document.getElementById('resultWorkforce');
            card.classList.remove('hidden');
            document.getElementById('dataWorkforce').innerHTML = res.map(r =>
                `<div class="wf-row">
                    <span>${r.role || '—'}</span>
                    <span style="color:#818cf8">${r.headcount || 0} people</span>
                    <span>${r.shiftSchedule || '—'}</span>
                </div>`
            ).join('');
            fetched.workforce = true;
        }).catch(() => {});
    }
}
