import { ConvexClient } from "https://esm.sh/convex@1.10.0/browser";

const client = new ConvexClient("https://expert-kangaroo-753.convex.cloud");

const STATUSES = ['pending', 'analysed', 'procuring', 'workforce', 'awaiting_approval', 'approved', 'completed'];
const STATUS_LABELS = {
  pending: 'Pending',
  analysed: 'Analysed',
  procuring: 'Procuring',
  workforce: 'Workforce',
  awaiting_approval: 'Awaiting',
  approved: 'Approved',
  completed: 'Completed',
  rejected: 'Rejected'
};

let allRequests = [];
let selectedId = null;

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

document.addEventListener('DOMContentLoaded', () => {
  client.onUpdate("requests:getRequests", {}, (data) => {
    allRequests = data || [];
    render();
  });
});

function render() {
  updateStats();
  renderTable();
  if (selectedId) {
    const req = allRequests.find(r => r._id === selectedId);
    if (req) renderDetail(req);
  }
}

function updateStats() {
  document.getElementById('totalOrders').textContent = allRequests.length;
  
  const processing = allRequests.filter(r => 
    ['pending', 'analysed', 'procuring', 'workforce'].includes(r.status)
  ).length;
  document.getElementById('processingOrders').textContent = processing;
  
  document.getElementById('activeSpikes').textContent = allRequests.filter(r => r.spikeDetected).length;
  document.getElementById('completedOrders').textContent = allRequests.filter(r => 
    r.status === 'approved' || r.status === 'completed'
  ).length;
  
  document.getElementById('pendingCount').textContent = allRequests.filter(r => r.status === 'pending').length;
  document.getElementById('spikeCount').textContent = allRequests.filter(r => r.spikeDetected).length;
  
  const awaiting = allRequests.filter(r => r.status === 'awaiting_approval').length;
  const approvalPill = document.getElementById('approvalPill');
  const approveAllBtn = document.getElementById('approveAllBtn');
  
  if (awaiting > 0) {
    approvalPill.style.display = 'flex';
    approveAllBtn.style.display = 'flex';
    document.getElementById('approvalCount').textContent = awaiting;
    document.getElementById('ordersBadge').textContent = awaiting;
  } else {
    approvalPill.style.display = 'none';
    approveAllBtn.style.display = 'none';
    document.getElementById('ordersBadge').textContent = '0';
  }
}

function renderTable() {
  const tbody = document.getElementById('ordersTableBody');
  
  if (!allRequests.length) {
    tbody.innerHTML = `
      <tr class="empty-state">
        <td colspan="6">
          <div class="empty-content">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
              <path d="M16 16h6"/>
              <path d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4"/>
              <path d="m3.3 7 8.7 5 8.7-5"/>
              <path d="M12 22V12"/>
            </svg>
            <p>No orders yet</p>
            <span>Orders will appear here when submitted</span>
          </div>
        </td>
      </tr>
    `;
    return;
  }
  
  tbody.innerHTML = allRequests.map((req, index) => {
    const isSelected = selectedId === req._id;
    const isSpike = req.spikeDetected;
    
    let riskHtml = '<span style="opacity: 0.3;">—</span>';
    if (req.riskScore != null) {
      const cls = req.riskLevel === 'high' ? 'risk-high' : 
                  req.riskLevel === 'medium' ? 'risk-medium' : 'risk-low';
      riskHtml = `<span class="risk-cell ${cls}">${req.riskScore}%</span>`;
    }
    
    let qaBadge = '';
    if (req.qualityStatus === 'reported' || req.qualityStatus === 'analyzed') {
      qaBadge = `<span class="qa-indicator">⚠ QA</span>`;
    }
    
    return `
      <tr class="${isSelected ? 'selected' : ''} ${isSpike ? 'order-spike' : ''}" data-id="${req._id}" style="animation-delay: ${index * 30}ms">
        <td><span class="order-id">#${req._id.substring(0, 8)}</span></td>
        <td><span class="order-product">${req.productName || '—'}</span>${qaBadge}</td>
        <td><span class="order-qty">${(req.quantity || 0).toLocaleString()}</span></td>
        <td>${riskHtml}</td>
        <td><span class="status-badge ${req.status}">${STATUS_LABELS[req.status] || req.status}</span></td>
        <td>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="opacity: 0.3;">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </td>
      </tr>
    `;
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

function renderDetail(req) {
  document.getElementById('detailEmpty').style.display = 'none';
  const dc = document.getElementById('detailContent');
  dc.style.display = 'flex';
  dc.style.flexDirection = 'column';
  
  document.getElementById('detailTitle').textContent = `#${req._id.substring(0, 8)}`;
  
  const st = document.getElementById('detailStatus');
  st.textContent = STATUS_LABELS[req.status] || req.status;
  st.className = `status-badge ${req.status}`;
  
  document.getElementById('detailMeta').innerHTML = `
    <strong>${req.clientId}</strong> · ${req.productName || '—'} · ${req.productType || '—'} · Qty: ${(req.quantity || 0).toLocaleString()}
  `;
  
  // Risk
  const riskSection = document.getElementById('riskSection');
  if (req.riskScore != null) {
    riskSection.style.display = 'block';
    const color = req.riskLevel === 'high' ? 'var(--color-danger)' : 
                  req.riskLevel === 'medium' ? 'var(--color-warning)' : 'var(--color-success)';
    document.getElementById('riskBarFill').style.cssText = `width: ${req.riskScore}%; background: ${color}`;
    document.getElementById('riskScore').textContent = `${req.riskScore}%`;
    document.getElementById('riskScore').style.color = color;
    document.getElementById('riskLevel').textContent = `${(req.riskLevel || 'unknown').toUpperCase()} RISK`;
    document.getElementById('riskLevel').style.color = color;
  } else {
    riskSection.style.display = 'none';
  }
  
  // Pipeline
  const steps = req.spikeDetected ? STATUSES : ['pending', 'analysed', 'awaiting_approval', 'approved'];
  const idx = steps.indexOf(req.status);
  document.getElementById('pipelineTrack').innerHTML = steps.map((s, i) => {
    let cls = '';
    if (i < idx) cls = 'done';
    else if (i === idx) cls = 'active';
    return `<div class="pipeline-step ${cls}">${STATUS_LABELS[s] || s}</div>`;
  }).join('');
  
  // Insights
  const insightsSection = document.getElementById('insightsSection');
  if (req.aiInsights) {
    insightsSection.style.display = 'block';
    try {
      const p = JSON.parse(req.aiInsights);
      let html = '';
      
      if (p.spikeDetected !== undefined) {
        html += insightRow('Spike Detected', p.spikeDetected ? '⚡ Yes' : '✓ No');
      }
      if (p.severity) {
        html += insightRow('Severity', p.severity.toUpperCase());
      }
      if (p.vendors && p.vendors.length) {
        html += insightRow('Vendors', p.vendors.join(', '));
      }
      if (p.workersAssigned) {
        html += insightRow('Workers Assigned', p.workersAssigned);
      }
      if (p.overtime !== undefined) {
        html += insightRow('Overtime Required', p.overtime ? 'Yes' : 'No');
      }
      if (p.recommendation) {
        html += `<div class="insight-recommendation">"${p.recommendation}"</div>`;
      }
      
      if (p.accuracy) {
        const a = p.accuracy;
        const grade = a.overall >= 90 ? 'A+' : a.overall >= 80 ? 'A' : a.overall >= 70 ? 'B' : a.overall >= 60 ? 'C' : 'D';
        const color = a.overall >= 80 ? 'var(--color-success)' : a.overall >= 60 ? 'var(--color-warning)' : 'var(--color-danger)';
        
        html += `
          <div class="accuracy-display">
            <div class="accuracy-header">
              <span class="accuracy-label">AI Confidence</span>
              <span class="accuracy-score" style="color: ${color}">${a.overall}/100 <small style="font-size: 0.7em; opacity: 0.7;">${grade}</small></span>
            </div>
            <div class="accuracy-agents">
              ${a.demandAgent != null ? `<div class="accuracy-agent"><span class="accuracy-agent-name">Demand Agent</span><span class="accuracy-agent-val">${a.demandAgent}%</span></div>` : ''}
              ${a.procurementAgent != null ? `<div class="accuracy-agent"><span class="accuracy-agent-name">Procurement Agent</span><span class="accuracy-agent-val">${a.procurementAgent}%</span></div>` : ''}
              ${a.workforceAgent != null ? `<div class="accuracy-agent"><span class="accuracy-agent-name">Workforce Agent</span><span class="accuracy-agent-val">${a.workforceAgent}%</span></div>` : ''}
            </div>
          </div>
        `;
      }
      
      document.getElementById('insightsCard').innerHTML = html;
    } catch (e) {
      document.getElementById('insightsCard').textContent = req.aiInsights;
    }
  } else {
    insightsSection.style.display = 'none';
  }
  
  // Approval
  const approvalSection = document.getElementById('approvalSection');
  const approvalFeedback = document.getElementById('approvalFeedback');
  
  window.approveAllAwaiting = async () => {
    const awaiting = allRequests.filter(r => r.status === 'awaiting_approval');
    if (!awaiting.length) return;
    
    const btn = document.getElementById('approveAllBtn');
    const origText = btn.innerHTML;
    btn.innerHTML = '<span>Processing...</span>';
    
    let successCount = 0;
    for (const r of awaiting) {
      try {
        await client.mutation("requests:approveRequest", { id: r._id, approval: "approved", note: "Bulk approved." });
        successCount++;
      } catch (e) {
        console.error(e);
      }
    }
    btn.innerHTML = origText;
  };
  
  if (req.status === 'awaiting_approval') {
    approvalSection.style.display = 'block';
    document.getElementById('approvalActions').style.display = 'flex';
    document.getElementById('approvalMessage').textContent = 'Review the AI analysis and approve or reject this order.';
    approvalFeedback.textContent = '';
    
    document.getElementById('btnApprove').onclick = async () => {
      try {
        await client.mutation("requests:approveRequest", { id: req._id, approval: "approved", note: "Approved by operator." });
        approvalFeedback.textContent = '✓ Successfully approved';
        approvalFeedback.className = 'approval-feedback success';
      } catch (e) {
        approvalFeedback.textContent = 'Error: ' + e.message;
        approvalFeedback.className = 'approval-feedback error';
      }
    };
    
    document.getElementById('btnReject').onclick = async () => {
      try {
        await client.mutation("requests:approveRequest", { id: req._id, approval: "rejected", note: "Rejected by operator." });
        approvalFeedback.textContent = '✗ Request rejected';
        approvalFeedback.className = 'approval-feedback error';
      } catch (e) {
        approvalFeedback.textContent = 'Error: ' + e.message;
        approvalFeedback.className = 'approval-feedback error';
      }
    };
  } else if (req.humanApproval === 'approved') {
    approvalSection.style.display = 'block';
    document.getElementById('approvalActions').style.display = 'none';
    document.getElementById('approvalMessage').textContent = '✓ ' + (req.approvalNote || 'Approved by operator.');
  } else if (req.humanApproval === 'rejected') {
    approvalSection.style.display = 'block';
    document.getElementById('approvalActions').style.display = 'none';
    document.getElementById('approvalMessage').textContent = '✗ ' + (req.approvalNote || 'Rejected by operator.');
  } else {
    approvalSection.style.display = 'none';
  }
  
  // QA Section
  const qaSection = document.getElementById('qaSection');
  if (req.qualityFeedback) {
    qaSection.style.display = 'block';
    document.getElementById('qaFeedbackText').textContent = `"${req.qualityFeedback}"`;
    document.getElementById('qaReportText').textContent = req.qualityReport || 'AI Autonomous Review in progress...';
  } else {
    qaSection.style.display = 'none';
  }
}

function insightRow(label, value) {
  return `
    <div class="insight-row">
      <span class="insight-label">${label}</span>
      <span class="insight-value">${value}</span>
    </div>
  `;
}
