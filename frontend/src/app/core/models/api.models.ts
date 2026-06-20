export interface ApproverUser {
  approverId: number;
  identification: string;
  username: string;
  displayName: string;
  position: string | null;
  email: string | null;
  companyId: number;
  companyNit: string;
}

export interface ApproverAuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  approver: ApproverUser;
}

export interface MessageResponse {
  message: string;
}

export interface ApprovalRequestListItem {
  id: number;
  employeeName: string;
  status: string;
  requestType: string;
  registeredAt: string | null;
  description: string | null;
}

export interface ApprovalRequestListResponse {
  status: string;
  items: ApprovalRequestListItem[];
}

export interface ApprovalRequestDetail {
  id: number;
  employeeFullName: string;
  status: string;
  requestType: string;
  managerComment: string | null;
  requestReason: string | null;
  description: string | null;
  registeredAt: string | null;
  contractId: number;
  managerId: number;
  authorizedById: number | null;
}

export interface AbsenceType {
  id: number;
  description: string;
}

export interface AbsenceTypeListResponse {
  items: AbsenceType[];
}

export interface ApprovalDecisionRequest {
  decision: string;
  comment?: string | null;
  payrollConceptId?: number | null;
  startDate?: string | null;
  capital?: number | null;
  term?: number | null;
  rate?: number | null;
  installment?: number | null;
  days?: number | null;
  hours?: number | null;
  severanceValue?: number | null;
  absenceTypeId?: number | null;
  severanceType?: number | null;
}

export interface ApprovalDecisionRecipient {
  email: string;
  fullName: string;
  identification: string;
}

export interface ApprovalDecisionResponse {
  requestId: number;
  decision: string;
  message: string;
  recipients: ApprovalDecisionRecipient[];
  emailsSent: number;
  totalEmails: number;
}
