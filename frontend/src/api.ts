const API_BASE = "/api";

let accessToken: string | null = null;

let unauthorizedHandler: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function setUnauthorizedHandler(
  handler: (() => void) | null
) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("Invalid API path");
  }

  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
    redirect: "error",
  });

  if (response.status === 401) {
    accessToken = null;
    unauthorizedHandler?.();

    throw new ApiError(401, "Session expired");
  }

  if (response.status === 403) {
    throw new ApiError(403, "Access denied");
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;

    try {
      const data = await response.json();

      if (typeof data.detail === "string") {
        message = data.detail;
      }
    } catch {
      // Keep the default error message.
    }

    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  get<T>(path: string, signal?: AbortSignal) {
    return request<T>(path, {
      method: "GET",
      signal,
    });
  },

  post<T>(path: string, data: unknown) {
    return request<T>(path, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  patch<T>(path: string, data?: unknown) {
    return request<T>(path, {
      method: "PATCH",
      body:
        data === undefined
          ? undefined
          : JSON.stringify(data),
    });
  },

  put<T>(path: string, data: unknown) {
    return request<T>(path, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  delete<T>(path: string) {
    return request<T>(path, {
      method: "DELETE",
    });
  },
};

export interface DashboardStats {
  total_facilities: number;
  active_employees: number;
  total_tasks: number;
  open_tasks: number;
  in_progress_tasks: number;
  completed_tasks: number;
  open_faults: number;
  critical_faults: number;
  active_locations: number;
  visits_last_24_hours: number;
  task_completion_rate: number | null;
}

export interface Facility {
  id: string;
  name: string;
}

export interface Employee {
  id: string;
  facility_id: string;
  display_name: string;
  active: boolean;
}

export interface Task {
  id: string;
  facility_id: string;
  employee_id: string | null;
  title: string;
  status: "open" | "in_progress" | "done";
  created_at: string;
}

export interface Fault {
  id: string;
  facility_id: string;
  title: string;
  description: string | null;
  priority: "low" | "medium" | "high" | "critical";
  status: "open" | "in_progress" | "resolved";
  created_at: string;
}

export interface Location {
  id: string;
  facility_id: string;
  name: string;
  description: string | null;
  building: string | null;
  floor: string | null;
  category: string;
  qr_token: string;
  is_active: boolean;
  created_at: string;
}

export interface EmployeePerformance {
  id: string;
  display_name: string;
  facility_id: string;
  total_tasks: number;
  completed_tasks: number;
  open_tasks: number;
  in_progress_tasks: number;
  completion_rate: number | null;
}

export interface FaultAnalysis {
  priority: string;
  status: string;
  total: number;
}

export interface LocationActivity {
  id: string;
  name: string;
  category: string;
  facility_id: string;
  total_visits: number;
  visits_last_24_hours: number;
  last_visit: string | null;
}
