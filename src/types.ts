export type RecruitmentStatus = "招募中" | "即将满员" | "已关闭" | "待核验";
export type ApplicationStatus = "pending" | "approved" | "rejected" | "withdrawn";

export interface ProjectItem {
  content_id: string;
  title: string;
  ownerName?: string;
  summary: string;
  description: string;
  content_type: string;
  project_type: string;
  subject_domain: string;
  task_type: string;
  skill_required: string[];
  role_required: string[];
  vacancies?: { role: string; count: number; recruited?: number }[];
  team_size_current: number | null;
  team_size_target: number | null;
  time_commitment: string;
  difficulty_level: string;
  deadline: string;
  deadline_note: string;
  language: string;
  tags: string[];
  category_path: string;
  parent_content_id: string;
  content_series: string;
  display_order: number;
  component_blocks: string;
  source_ref: string;
  source: string;
  source_url: string;
  media_assets: string;
  publish_status: string;
  review_status: string;
  recruitment_status: RecruitmentStatus | string;
  visibility: string;
  content_owner_role: string;
  content_origin: string;
  created_at: string;
  updated_at: string;
  review_due_at: string;
  valid_until: string;
  rights_note: string;
  version: string;
  last_verified_by_role: string;
  last_verified_at: string;
  content_format: string;
  update_frequency: string;
  data_origin_label: string;
  deadline_kind: string;
  custom?: boolean;
  projectStart?: string | null;
  projectEnd?: string | null;
  recruitmentOpens?: string | null;
  captainContact?: string | null;
  captainBio?: string | null;
}

export interface Profile {
  name: string;
  grade: string;
  major: string;
  bio: string;
  skills: string[];
  preferredRoles: string[];
  availability: string;
  experiences: string;
}

export interface PrivacySettings {
  profileVisibility: "申请对象可见" | "校内公开" | "仅自己可见";
  experienceVisibility: "申请对象可见" | "校内公开" | "仅自己可见";
  availabilityVisibility: "申请对象可见" | "校内公开" | "仅自己可见";
  applicationNotifications: boolean;
  resultNotifications: boolean;
  weeklyRecommendations: boolean;
}

export interface Application {
  id: string;
  projectId: string;
  applicantName: string;
  applicantMajor: string;
  role: string;
  availability: string;
  message: string;
  status: ApplicationStatus;
  createdAt: string;
  ownerNote?: string;
}

export interface PublishInput {
  draftId?: string;
  title: string;
  projectType: string;
  subjectDomain: string;
  taskType: string;
  summary: string;
  description: string;
  vacancies: { role: string; count: number }[];
  skills: string[];
  teamSizeCurrent: number;
  teamSizeTarget: number;
  timing: { start: string; end: string; opens: string; hours: number; period: string };
  contact: string;
  bio: string;
  deadline: string;
  source: string;
  visibility: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone?: "default" | "success" | "warning";
}
