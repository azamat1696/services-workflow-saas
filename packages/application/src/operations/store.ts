import type {
  AddressRecord,
  ConsentRecord,
  CustomerRecord,
  DeviceRecord,
  JobRecord,
  Page,
  PageCursor,
  RequestRecord,
  ServiceTypeRecord,
} from "./records";

export interface AuditStamp {
  actorMembershipId: string;
  requestId: string;
  now: Date;
}

export interface OperationsStore {
  createServiceType(input: AuditStamp & {
    id: string;
    tenantId: string;
    name: string;
    code: string;
    defaultDurationMinutes: number;
  }): Promise<ServiceTypeRecord>;
  listServiceTypes(tenantId: string, limit: number, cursor: PageCursor | null): Promise<Page<ServiceTypeRecord>>;
  updateServiceType(input: AuditStamp & {
    tenantId: string;
    id: string;
    expectedVersion: number;
    name?: string;
    defaultDurationMinutes?: number;
    active?: boolean;
  }): Promise<ServiceTypeRecord>;
  createCustomer(input: AuditStamp & {
    id: string;
    tenantId: string;
    type: "PERSON" | "BUSINESS";
    name: string;
    phoneNormalized: string | null;
    email: string | null;
    notes: string | null;
  }): Promise<CustomerRecord>;
  listCustomers(tenantId: string, limit: number, cursor: PageCursor | null): Promise<Page<CustomerRecord>>;
  findCustomer(tenantId: string, id: string): Promise<CustomerRecord | null>;
  updateCustomer(input: AuditStamp & {
    tenantId: string;
    id: string;
    expectedVersion: number;
    name?: string;
    phoneNormalized?: string | null;
    email?: string | null;
    notes?: string | null;
  }): Promise<CustomerRecord>;
  archiveCustomer(input: AuditStamp & { tenantId: string; id: string }): Promise<CustomerRecord>;
  createAddress(input: AuditStamp & {
    id: string;
    tenantId: string;
    customerId: string;
    label: string;
    addressLine: string;
    city: string;
    countryCode: string;
    postalCode: string | null;
    lat: string | null;
    lng: string | null;
  }): Promise<AddressRecord>;
  listAddresses(tenantId: string, customerId: string): Promise<AddressRecord[] | null>;
  archiveAddress(input: AuditStamp & { tenantId: string; id: string }): Promise<AddressRecord>;
  createDevice(input: AuditStamp & {
    id: string;
    tenantId: string;
    customerId: string;
    addressId: string | null;
    serviceTypeId: string;
    brand: string;
    model: string | null;
    serialNumber: string | null;
    installedOn: string | null;
    warrantyUntil: string | null;
  }): Promise<DeviceRecord>;
  listDevices(tenantId: string, customerId: string): Promise<DeviceRecord[] | null>;
  appendConsent(input: AuditStamp & {
    id: string;
    tenantId: string;
    customerId: string;
    channel: string;
    purpose: string;
    status: "GRANTED" | "REVOKED";
    source: string;
    textVersion: string;
    occurredAt: Date;
    evidenceRef: string | null;
  }): Promise<ConsentRecord>;
  listConsents(tenantId: string, customerId: string): Promise<ConsentRecord[] | null>;
  createRequest(input: AuditStamp & {
    id: string;
    tenantId: string;
    customerId: string | null;
    addressId: string | null;
    deviceId: string | null;
    serviceTypeId: string | null;
    source: "PHONE" | "WEB" | "COUNTER";
    description: string;
    state: "NEW" | "READY";
    sourceRef: string | null;
  }): Promise<RequestRecord>;
  listRequests(tenantId: string, limit: number, cursor: PageCursor | null): Promise<Page<RequestRecord>>;
  findRequest(tenantId: string, id: string): Promise<RequestRecord | null>;
  transitionRequest(input: AuditStamp & {
    tenantId: string;
    id: string;
    expectedVersion: number;
    to: "NEW" | "NEEDS_INFO" | "READY" | "REJECTED";
  }): Promise<RequestRecord>;
  convertRequest(input: AuditStamp & {
    tenantId: string;
    requestId: string;
    jobId: string;
    sequenceId: string;
  }): Promise<{ created: boolean; job: JobRecord }>;
  listJobs(tenantId: string, limit: number, cursor: PageCursor | null): Promise<Page<JobRecord>>;
  findJob(tenantId: string, id: string): Promise<JobRecord | null>;
}
