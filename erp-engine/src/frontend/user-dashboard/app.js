import { ConvexClient } from "https://esm.sh/convex@1.10.0/browser";

const client = new ConvexClient("https://expert-kangaroo-753.convex.cloud");

const STATUSES = ['pending', 'analysed', 'procuring', 'workforce', 'awaiting_approval', 'approved', 'completed'];
const STATUS_LABELS = {
  pending: 'Received',
  analysed: 'Analyzed',
  procuring: 'Procuring',
  workforce: 'Workforce',
  awaiting_approval: 'Awaiting',
  approved: 'Approved',
  completed: 'Completed',
  rejected: 'Rejected'
};

let currentRequestId = null;
let latestRequest = null;

const form = document.getElementById('demandForm');
const submitBtn = document.getElementById('submitBtn');
const formStatus = document.getElementById('formStatus');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const clientId = document.getElementById('clientId').value;
  const productName = document.getElementById('productName').value;
  const productType = document.getElementById('productType').value;
  const quantity = parseInt(document.getElementById('quantity').value, 10);
  const threshold = document.getElementById('threshold').value ? parseInt(document.getElementById('threshold').value, 10) : null;
  
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span>Submitting...</span>';
  formStatus.textContent = '';
  formStatus.className = 'form-status';
  
  try {
    const result = await client.mutation("requests:createRequest", {
      clientId,
      productName,
      productType,
      quantity,
      threshold
    });
    
    currentRequestId = result;
    formStatus.textContent = '✓ Request submitted successfully!';
    formStatus.className = 'form-status success';
    
    form.reset();
    document.getElementById('clientId').value = 'CLI-EXT88';
    document.getElementById('quantity').value = '10000';
    
  } catch (error) {
    console.error('Error:', error);
    formStatus.textContent = 'Error: ' + error.message;
    formStatus.className = 'form-status error';
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = `
      <span>Submit Request</span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <line x1="5" y1="12" x2="19" y2="12"/>
        <polyline points="12 5 19 12 12 19"/>
      </svg>
    `;
  }
});

client.onUpdate("requests:getRequests", {}, (data) => {
  if (!data || data.length === 0) return;
  
  if (currentRequestId) {
    latestRequest = data.find(r => r._id === currentRequestId);
    if (latestRequest) {
      document.getElementById('emptyState').classList.add('hidden');
      document.getElementById('orderView').classList.remove('hidden');
      renderOrder(latestRequest);
    }
  } else {
    latestRequest = data[data.length - 1];
    if (latestRequest) {
      currentRequestId = latestRequest._id;
      document.getElementById('emptyState').classList.add('hidden');
      document.getElementById('orderView').classList.remove('hidden');
      renderOrder(latestRequest);
    }
  }
});

function renderOrder(req) {
  document.getElementById('orderId').textContent = `#${req._id.substring(0, 8)}`;
  
  const spikeIndicator = document.getElementById('spikeIndicator');
  if (req.spikeDetected) {
    spikeIndicator.className = 'spike-indicator spike';
    spikeIndicator.innerHTML = '<span class="spike-dot"></span><span class="spike-text">Demand Spike Detected</span>';
  } else {
    spikeIndicator.className = 'spike-indicator normal';
    spikeIndicator.innerHTML = '<span class="spike-dot"></span><span class="spike-text">Normal Demand</span>';
  }
  
  const riskCard = document.getElementById('riskCard');
  if (req.riskScore != null) {
    riskCard.classList.remove('hidden');
    const percentage = req.riskScore;
    document.getElementById('riskBarProgress').style.width = `${percentage}%`;
    document.getElementById('riskPercentage').textContent = `${percentage}%`;
    
    let label = 'Low';
    let color = 'var(--color-success)';
    if (req.riskLevel === 'high') {
      label = 'High';
      color = 'var(--color-danger)';
    } else if (req.riskLevel === 'medium') {
      label = 'Medium';
      color = 'var(--color-warning)';
    }
    
    document.getElementById('riskLabel').textContent = `${label} Risk`;
    document.getElementById('riskLabel').style.color = color;
    document.getElementById('riskPercentage').style.color = color;
  } else {
    riskCard.classList.add('hidden');
  }
  
  const steps = req.spikeDetected ? STATUSES : ['pending', 'analysed', 'awaiting_approval', 'approved'];
  const idx = steps.indexOf(req.status);
  document.getElementById('pipelineTrack').innerHTML = steps.map((s, i) => {
    let cls = '';
    if (i < idx) cls = 'done';
    else if (i === idx) cls = 'active';
    return `<div class="pipeline-step ${cls}">${STATUS_LABELS[s] || s}</div>`;
  }).join('');
  
  const statusMsg = document.getElementById('statusMessage');
  if (['approved', 'completed'].includes(req.status)) {
    statusMsg.className = 'status-message approved';
    statusMsg.textContent = '✓ Your request has been approved and is being processed';
  } else if (req.status === 'rejected') {
    statusMsg.className = 'status-message rejected';
    statusMsg.textContent = '✗ Your request was rejected';
  } else if (req.status === 'awaiting_approval') {
    statusMsg.className = 'status-message pending';
    statusMsg.textContent = '⏳ Awaiting human approval';
  } else {
    statusMsg.className = 'status-message pending';
    statusMsg.textContent = '🔄 Processing your request...';
  }
  statusMsg.classList.remove('hidden');
  
  const resultsSection = document.getElementById('resultsSection');
  if (req.aiInsights || req.bomData || req.procurementData || req.workforceData) {
    resultsSection.classList.remove('hidden');
    
    if (req.aiInsights) {
      document.getElementById('resultAnalysis').classList.remove('hidden');
      try {
        const insights = JSON.parse(req.aiInsights);
        document.getElementById('dataAnalysis').textContent = JSON.stringify(insights, null, 2);
      } catch {
        document.getElementById('dataAnalysis').textContent = req.aiInsights;
      }
    } else {
      document.getElementById('resultAnalysis').classList.add('hidden');
    }
    
    if (req.bomData) {
      document.getElementById('resultBOM').classList.remove('hidden');
      try {
        const bom = JSON.parse(req.bomData);
        document.getElementById('dataBOM').textContent = JSON.stringify(bom, null, 2);
      } catch {
        document.getElementById('dataBOM').textContent = req.bomData;
      }
    } else {
      document.getElementById('resultBOM').classList.add('hidden');
    }
    
    if (req.procurementData) {
      document.getElementById('resultProcurement').classList.remove('hidden');
      try {
        const proc = JSON.parse(req.procurementData);
        document.getElementById('dataProcurement').textContent = JSON.stringify(proc, null, 2);
      } catch {
        document.getElementById('dataProcurement').textContent = req.procurementData;
      }
    } else {
      document.getElementById('resultProcurement').classList.add('hidden');
    }
    
    if (req.workforceData) {
      document.getElementById('resultWorkforce').classList.remove('hidden');
      try {
        const wf = JSON.parse(req.workforceData);
        document.getElementById('dataWorkforce').textContent = JSON.stringify(wf, null, 2);
      } catch {
        document.getElementById('dataWorkforce').textContent = req.workforceData;
      }
    } else {
      document.getElementById('resultWorkforce').classList.add('hidden');
    }
  } else {
    resultsSection.classList.add('hidden');
  }
  
  const logisticsCard = document.getElementById('logisticsCard');
  if (['approved', 'completed'].includes(req.status)) {
    logisticsCard.classList.remove('hidden');
    document.getElementById('logisticsStatus').textContent = 'Ready for Delivery';
  } else {
    logisticsCard.classList.add('hidden');
  }
  
  const qaSection = document.getElementById('qaSection');
  const qaReportCard = document.getElementById('qaReportCard');
  
  if (req.status === 'completed') {
    qaSection.classList.remove('hidden');
    
    const qaSubmitBtn = document.getElementById('qaSubmitBtn');
    qaSubmitBtn.onclick = async () => {
      const feedback = document.getElementById('qaFeedbackInput').value;
      if (!feedback.trim()) return;
      
      qaSubmitBtn.disabled = true;
      qaSubmitBtn.textContent = 'Submitting...';
      
      try {
        await client.mutation("requests:submitQualityFeedback", {
          requestId: req._id,
          feedback: feedback
        });
        qaSubmitBtn.textContent = 'Submitted!';
      } catch (error) {
        console.error('Error:', error);
        qaSubmitBtn.textContent = 'Error - Try Again';
        qaSubmitBtn.disabled = false;
      }
    };
  } else {
    qaSection.classList.add('hidden');
  }
  
  if (req.qualityReport) {
    qaReportCard.classList.remove('hidden');
    document.getElementById('dataQualityReport').textContent = req.qualityReport;
  } else {
    qaReportCard.classList.add('hidden');
  }
}
