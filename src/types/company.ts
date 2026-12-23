export type EmployeeId =
  | "fatima"
  | "yunus"
  | "abdulrahman"
  | "jubran"
  | "ali"
  | "hamza";

export type EmployeeStatus = "available" | "busy" | "reviewing";

export interface EmployeeProfile {
  id: EmployeeId;
  name: string;
  role: string;
  department: string;
  shortDesc: string;
  initials: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  roomLabel: string;
  linkedPath: string;
  linkedLabel: string;
  capabilities: string[];
  systemPrompt: string;
}

export type TaskPriority = "normal" | "high" | "urgent";

export type TaskStatus =
  | "assigned"
  | "in_progress"
  | "review"
  | "needs_revision"
  | "completed";

export interface CompanyTask {
  id: string;
  title: string;
  description: string;
  assigneeId: EmployeeId;
  priority: TaskPriority;
  status: TaskStatus;
  source: "manual" | "ceo" | "idea" | "crm";
  sourceId?: string;
  deliverable?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  employeeId: EmployeeId;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  createdTasks?: Array<{ id: string; title: string; assigneeId: EmployeeId }>;
}

export type KnowledgeScope = "shared" | EmployeeId;

export interface KnowledgeDoc {
  id: string;
  title: string;
  content: string;
  scope: KnowledgeScope;
  category: string;
  createdAt: string;
  updatedAt: string;
}

export type IdeaStatus =
  | "new"
  | "validating"
  | "approved"
  | "in_production"
  | "launched";

export type BrandChannel =
  | "انس-برمجة-AI"
  | "انس-تصميم-مواقع"
  | "قناة-خطى"
  | "كفاف-كفي"
  | "المدونة"
  | "منتج-رقمي";

export interface CompanyIdea {
  id: string;
  title: string;
  problem: string;
  audience: string;
  brand: BrandChannel;
  status: IdeaStatus;
  notes: string;
  linkedTaskId?: string;
  createdAt: string;
  updatedAt: string;
}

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

export type ApprovalItemType =
  | "video_script"
  | "competitor_report"
  | "skill_install"
  | "site_review"
  | "custom_request";

export type ApprovalStatus =
  | "pending_approval"
  | "approved"
  | "in_progress"
  | "completed"
  | "needs_revision"
  | "rejected";

export type ExecutionMode =
  | "cloud_elevenlabs"
  | "local_antigravity"
  | "manual";

export interface ApprovalMetadata {
  competitorUrl?: string;
  skillSourceUrl?: string;
  skillTargetName?: string;
  previewUrl?: string;
  repoPath?: string;
  securitySummary?: string;
  uxSummary?: string;
  outputPath?: string;
  hasAudio?: boolean;
  audioGeneratedAt?: string;
  audioCharCount?: number;
  audioChunkCount?: number;
  voiceId?: string;
}

export interface ApprovalItem {
  id: string;
  type: ApprovalItemType;
  title: string;
  summary: string;
  brand?: BrandChannel;
  createdBy: EmployeeId | "antigravity" | "owner";
  status: ApprovalStatus;
  executionMode: ExecutionMode;
  content: string;
  voiceScript?: string;
  ownerNotes?: string;
  metadata?: ApprovalMetadata;
  createdAt: string;
  updatedAt: string;
}
