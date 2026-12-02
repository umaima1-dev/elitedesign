export type Profile = {
  id: string;
  username: string;
  full_name: string | null;
  contact_email: string | null;
  role: "student" | "admin";
  track: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
};

export type Lesson = {
  id: number;
  day: number;
  title: string;
  summary: string | null;
  video_url: string | null;
  task_title: string | null;
  task_body: string | null;
  published: boolean;
};

export type ResourceKind = "link" | "file" | "text" | "prompt" | "markdown" | "html" | "skill" | "zip";

export type Resource = {
  id: string;
  lesson_id: number;
  title: string;
  description: string | null;
  kind: ResourceKind;
  url: string | null;
  storage_path: string | null;
  file_name: string | null;
  content: string | null;
  sort: number;
};

export type Progress = {
  user_id: string;
  lesson_id: number;
  video_done: boolean;
  task_done: boolean;
};

export type HomeLink = {
  id: number;
  title: string;
  description: string | null;
  url: string | null;
  sort: number;
};

export type Question = {
  id: string;
  lesson_id: number;
  message: string;
  slack_status: string;
  created_at: string;
};
