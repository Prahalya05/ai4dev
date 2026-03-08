export type RequestStatus = 
  | "pending" 
  | "analysed" 
  | "procuring" 
  | "workforce" 
  | "awaiting_approval" 
  | "approved" 
  | "completed" 
  | "rejected";

export type RiskLevel = "low" | "medium" | "high";

export type QualityStatus = "none" | "reported" | "analyzed";

export interface ClientRequest {
  _id: string;
  clientId: string;
  productName: string;
  productType: string;
  quantity: number;
  threshold: number | null;
  status: RequestStatus;
  spikeDetected: boolean;
  riskScore: number | null;
  riskLevel: RiskLevel | null;
  aiInsights: string | null;
  bomData: string | null;
  procurementData: string | null;
  workforceData: string | null;
  qualityFeedback: string | null;
  qualityReport: string | null;
  qualityStatus: QualityStatus;
  humanApproval: "pending" | "approved" | "rejected";
  approvalNote: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Product {
  _id: string;
  productName: string;
  productType: string;
  bom: Array<{
    materialId: string;
    quantityPerUnit: number;
  }>;
  laborPerUnit: number;
}

export interface RawMaterial {
  _id: string;
  name: string;
  stockAvailable: number;
  unit: string;
}

export interface Vendor {
  _id: string;
  name: string;
  materialsSupplied: string[];
  complianceScore: number;
  emergencyResponseTime: number;
}

export interface Workforce {
  _id: string;
  totalAvailable: number;
  skillType: string;
}

export interface ProcurementPlan {
  _id: string;
  requestId: string;
  selectedVendors: string[];
  materialsAllocated: Record<string, number>;
  status: string;
}

export interface WorkforcePlan {
  _id: string;
  requestId: string;
  assignedWorkers: number;
  overtimeRequired: boolean;
  shiftPlan: string;
}

export interface PipelineStep {
  id: string;
  label: string;
  status: "pending" | "active" | "completed";
}

export interface AIInsight {
  spikeDetected: boolean;
  severity?: string;
  vendors?: string[];
  workersAssigned?: number;
  overtime?: boolean;
  recommendation?: string;
  accuracy?: {
    overall: number;
    demandAgent?: number;
    procurementAgent?: number;
    workforceAgent?: number;
  };
}

export interface DemandAnalysis {
  isSpike: boolean;
  severity: "low" | "medium" | "high";
  explanation: string;
}

export interface ProcurementAnalysis {
  selectedVendors: string[];
  allocationPlan: Record<string, number>;
  emergencyStrategy: string;
  reasoning: string;
}

export interface WorkforceAnalysis {
  assignedWorkers: number;
  shiftPlan: string;
  overtimeRequired: boolean;
  loadBalancing: string;
}

export interface QAReport {
  originalFeedback: string;
  standardizedReport: string;
  severity: "low" | "medium" | "high";
  actionRequired: string;
  rootCause: string;
}
