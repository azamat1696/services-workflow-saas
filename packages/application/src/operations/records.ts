export interface PageCursor {
  createdAt: Date;
  id: string;
}

export interface CustomerRecord {
  id: string;
  type: "PERSON" | "BUSINESS";
  name: string;
  phoneNormalized: string | null;
  email: string | null;
  notes: string | null;
  archivedAt: Date | null;
  version: number;
  createdAt: Date;
}

export interface AddressRecord {
  id: string;
  customerId: string;
  label: string;
  addressLine: string;
  city: string;
  countryCode: string;
  postalCode: string | null;
  lat: string | null;
  lng: string | null;
  archivedAt: Date | null;
  version: number;
  createdAt: Date;
}

export interface DeviceRecord {
  id: string;
  customerId: string;
  addressId: string | null;
  serviceTypeId: string;
  brand: string;
  model: string | null;
  serialNumber: string | null;
  installedOn: string | null;
  warrantyUntil: string | null;
  archivedAt: Date | null;
  version: number;
  createdAt: Date;
}

export interface ServiceTypeRecord {
  id: string;
  name: string;
  code: string;
  defaultDurationMinutes: number;
  active: boolean;
  version: number;
  createdAt: Date;
}

export interface ConsentRecord {
  id: string;
  customerId: string;
  channel: string;
  purpose: string;
  status: "GRANTED" | "REVOKED";
  source: string;
  textVersion: string;
  occurredAt: Date;
  evidenceRef: string | null;
  createdAt: Date;
}

export interface RequestRecord {
  id: string;
  customerId: string | null;
  addressId: string | null;
  deviceId: string | null;
  serviceTypeId: string | null;
  source: "PHONE" | "WEB" | "COUNTER";
  description: string;
  state: "NEW" | "NEEDS_INFO" | "READY" | "CONVERTED" | "REJECTED";
  sourceRef: string | null;
  jobId: string | null;
  version: number;
  createdAt: Date;
}

export interface JobRecord {
  id: string;
  requestId: string | null;
  number: string;
  customerId: string;
  addressId: string;
  deviceId: string | null;
  serviceTypeId: string;
  status: "DRAFT";
  priority: "LOW" | "NORMAL" | "HIGH";
  summary: string;
  description: string;
  currency: string;
  customerSnapshot: { id: string; type: string; name: string };
  addressSnapshot: {
    id: string;
    label: string;
    addressLine: string;
    city: string;
    countryCode: string;
    postalCode: string | null;
  };
  deviceSnapshot: { id: string; brand: string; model: string | null; serialNumber: string | null } | null;
  version: number;
  createdAt: Date;
}

export interface Page<T> {
  items: T[];
  hasMore: boolean;
}
