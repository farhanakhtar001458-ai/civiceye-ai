/** Admin queue API — server-enforced role gate (admin/moderator). */
import { apiFetch } from './client';

export interface AdminReportItem {
  id: string;
  category: string;
  description: string | null;
  status: string;
  priority: string;
  priority_score: number;
  created_at: string;
  reporter: string;
  ai: {
    category: string;
    confidence: number;
    requires_human_review: boolean;
  } | null;
}

export function fetchAdminReports(token: string | undefined, status?: string): Promise<AdminReportItem[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiFetch<AdminReportItem[]>(`/api/admin/reports${qs}`, { token });
}

export function updateAdminReportStatus(
  token: string | undefined,
  id: string,
  status: string,
  note?: string,
): Promise<{ ok: boolean; status: string }> {
  return apiFetch<{ ok: boolean; status: string }>(`/api/admin/reports/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    token,
    body: { status, ...(note ? { note } : {}) },
  });
}
