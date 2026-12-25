export type CrmChannel =
  | "whatsapp"
  | "instagram"
  | "x"
  | "tiktok"
  | "phone"
  | "email";

export type CrmStage =
  | "lead"
  | "replied"
  | "proposal"
  | "active_client"
  | "completed"
  | "cold";

export interface CrmClient {
  id: string;
  name: string;
  roleOrCompany: string;
  channel: CrmChannel;
  contactInfo: string;
  stage: CrmStage;
  projectTitle: string;
  budget: number;
  paidAmount: number;
  nextFollowUp: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}
