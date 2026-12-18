export type ProbeStatus = "up" | "down";

export type LiveData = {
  status: "ok";
};

export type ReadyChecks = {
  mysql: ProbeStatus;
  redis: ProbeStatus;
  objectStorage: ProbeStatus;
};

export type ReadyData = {
  status: "ok" | "unavailable";
  checks: ReadyChecks;
};

export type SuccessEnvelope<T> = {
  data: T;
  meta: {
    requestId: string;
  };
};

export type ErrorBody = {
  code: string;
  message: string;
  details?: ReadyChecks;
};

export type ErrorEnvelope = {
  error: ErrorBody;
  requestId: string;
};

export function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  if (!("error" in value) || !("requestId" in value)) {
    return false;
  }
  const requestId = value.requestId;
  const error = value.error;
  if (typeof requestId !== "string" || requestId.length === 0) {
    return false;
  }
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  return typeof error.code === "string" && "message" in error && typeof error.message === "string";
}
