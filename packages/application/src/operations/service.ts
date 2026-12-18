import type { AuthContext } from "../identity/service";
import type { MembershipRole } from "../identity/policy";
import { newId } from "../identity/tokens";
import { OperationsError } from "./errors";
import {
  assertCanReadCatalog,
  assertCanWriteCatalog,
  assertCanWriteCustomers,
  customerVisibility,
} from "./policy";
import type {
  AddressRecord,
  ConsentRecord,
  CustomerRecord,
  DeviceRecord,
  JobRecord,
  PageCursor,
  RequestRecord,
  ServiceTypeRecord,
} from "./records";
import type { OperationsStore } from "./store";

const CUSTOMER_CODES: Record<string, [number, string]> = {
  NOT_FOUND: [404, "Record was not found."],
  ADDRESS_CUSTOMER_MISMATCH: [422, "The address belongs to another customer."],
  DEVICE_CUSTOMER_MISMATCH: [422, "The device belongs to another customer."],
  DEVICE_ADDRESS_MISMATCH: [422, "The device is not at that address."],
  CUSTOMER_ARCHIVED: [422, "The customer is archived."],
  ADDRESS_ARCHIVED: [422, "The address is archived."],
  DEVICE_ARCHIVED: [422, "The device is archived."],
  SERVICE_TYPE_INACTIVE: [422, "The service type is inactive."],
  MISSING_FIELDS: [422, "Customer, address, service type, and description are required."],
  REQUEST_NOT_READY: [409, "Only a ready request can become a draft job."],
  VERSION_CONFLICT: [409, "The record was updated by someone else."],
  CODE_TAKEN: [409, "That service type code is already in use."],
};

export class OperationsService {
  constructor(
    private readonly store: OperationsStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  actor(auth: AuthContext): { tenantId: string; membershipId: string; role: MembershipRole } {
    const membership = auth.memberships.find(
      (item) => item.tenantId === auth.session.activeTenantId && item.status === "ACTIVE",
    );
    if (!membership || auth.session.activeTenantId === null) {
      throw new OperationsError("TENANT_CONTEXT_REQUIRED", 403, "An active tenant is required.");
    }
    return { tenantId: membership.tenantId, membershipId: membership.id, role: membership.role };
  }

  async createServiceType(
    auth: AuthContext,
    requestId: string,
    input: { name: string; code: string; defaultDurationMinutes: number },
  ) {
    const actor = this.actor(auth);
    assertCanWriteCatalog(actor.role);
    return serviceTypeView(
      await this.guard(() =>
        this.store.createServiceType({
          ...this.stamp(actor, requestId),
          id: newId(),
          tenantId: actor.tenantId,
          name: input.name.trim(),
          code: input.code.trim().toLowerCase(),
          defaultDurationMinutes: input.defaultDurationMinutes,
        }),
      ),
    );
  }

  async listServiceTypes(auth: AuthContext, limit: number, cursor: string | undefined) {
    const actor = this.actor(auth);
    assertCanReadCatalog(actor.role);
    const page = await this.store.listServiceTypes(actor.tenantId, limit, this.cursor(cursor));
    return { items: page.items.map(serviceTypeView), nextCursor: cursorFrom(page) };
  }

  async updateServiceType(
    auth: AuthContext,
    requestId: string,
    id: string,
    input: { expectedVersion: number; name?: string; defaultDurationMinutes?: number; active?: boolean },
  ) {
    const actor = this.actor(auth);
    assertCanWriteCatalog(actor.role);
    return serviceTypeView(
      await this.guard(() =>
        this.store.updateServiceType({
          ...this.stamp(actor, requestId),
          tenantId: actor.tenantId,
          id,
          expectedVersion: input.expectedVersion,
          name: input.name?.trim(),
          defaultDurationMinutes: input.defaultDurationMinutes,
          active: input.active,
        }),
      ),
    );
  }

  async createCustomer(
    auth: AuthContext,
    requestId: string,
    input: { type: "PERSON" | "BUSINESS"; name: string; phone?: string | null; email?: string | null; notes?: string | null },
  ) {
    const actor = this.actor(auth);
    assertCanWriteCustomers(actor.role);
    return customerView(
      await this.store.createCustomer({
        ...this.stamp(actor, requestId),
        id: newId(),
        tenantId: actor.tenantId,
        type: input.type,
        name: input.name.trim(),
        phoneNormalized: normalizePhone(input.phone),
        email: normalizeOptional(input.email)?.toLowerCase() ?? null,
        notes: normalizeOptional(input.notes),
      }),
      "full",
    );
  }

  async listCustomers(auth: AuthContext, limit: number, cursor: string | undefined) {
    const actor = this.actor(auth);
    const visibility = customerVisibility(actor.role);
    if (visibility === "hidden") {
      return { items: [], nextCursor: null };
    }
    const page = await this.store.listCustomers(actor.tenantId, limit, this.cursor(cursor));
    return { items: page.items.map((item) => customerView(item, visibility)), nextCursor: cursorFrom(page) };
  }

  async getCustomer(auth: AuthContext, id: string) {
    const actor = this.actor(auth);
    const visibility = customerVisibility(actor.role);
    if (visibility === "hidden") {
      throw new OperationsError("NOT_FOUND", 404, "Record was not found.");
    }
    const row = await this.store.findCustomer(actor.tenantId, id);
    if (!row) {
      throw new OperationsError("NOT_FOUND", 404, "Record was not found.");
    }
    return customerView(row, visibility);
  }

  async updateCustomer(
    auth: AuthContext,
    requestId: string,
    id: string,
    input: { expectedVersion: number; name?: string; phone?: string | null; email?: string | null; notes?: string | null },
  ) {
    const actor = this.actor(auth);
    assertCanWriteCustomers(actor.role);
    return customerView(
      await this.guard(() =>
        this.store.updateCustomer({
          ...this.stamp(actor, requestId),
          tenantId: actor.tenantId,
          id,
          expectedVersion: input.expectedVersion,
          name: input.name?.trim(),
          phoneNormalized: input.phone === undefined ? undefined : normalizePhone(input.phone),
          email: input.email === undefined ? undefined : normalizeOptional(input.email)?.toLowerCase() ?? null,
          notes: input.notes === undefined ? undefined : normalizeOptional(input.notes),
        }),
      ),
      "full",
    );
  }

  async archiveCustomer(auth: AuthContext, requestId: string, id: string) {
    const actor = this.actor(auth);
    assertCanWriteCustomers(actor.role);
    return customerView(
      await this.guard(() => this.store.archiveCustomer({ ...this.stamp(actor, requestId), tenantId: actor.tenantId, id })),
      "full",
    );
  }

  async createAddress(
    auth: AuthContext,
    requestId: string,
    customerId: string,
    input: {
      label: string;
      addressLine: string;
      city: string;
      countryCode: string;
      postalCode?: string | null;
      lat?: string | null;
      lng?: string | null;
    },
  ) {
    const actor = this.actor(auth);
    assertCanWriteCustomers(actor.role);
    return addressView(
      await this.guard(() =>
        this.store.createAddress({
          ...this.stamp(actor, requestId),
          id: newId(),
          tenantId: actor.tenantId,
          customerId,
          label: input.label.trim(),
          addressLine: input.addressLine.trim(),
          city: input.city.trim(),
          countryCode: input.countryCode.trim().toUpperCase(),
          postalCode: normalizeOptional(input.postalCode),
          lat: normalizeOptional(input.lat),
          lng: normalizeOptional(input.lng),
        }),
      ),
    );
  }

  async listAddresses(auth: AuthContext, customerId: string) {
    const actor = this.actor(auth);
    this.assertFullRead(actor.role);
    const rows = await this.store.listAddresses(actor.tenantId, customerId);
    if (!rows) {
      throw new OperationsError("NOT_FOUND", 404, "Record was not found.");
    }
    return rows.map(addressView);
  }

  async archiveAddress(auth: AuthContext, requestId: string, id: string) {
    const actor = this.actor(auth);
    assertCanWriteCustomers(actor.role);
    return addressView(
      await this.guard(() => this.store.archiveAddress({ ...this.stamp(actor, requestId), tenantId: actor.tenantId, id })),
    );
  }

  async createDevice(
    auth: AuthContext,
    requestId: string,
    customerId: string,
    input: {
      addressId?: string | null;
      serviceTypeId: string;
      brand: string;
      model?: string | null;
      serialNumber?: string | null;
      installedOn?: string | null;
      warrantyUntil?: string | null;
    },
  ) {
    const actor = this.actor(auth);
    assertCanWriteCustomers(actor.role);
    return deviceView(
      await this.guard(() =>
        this.store.createDevice({
          ...this.stamp(actor, requestId),
          id: newId(),
          tenantId: actor.tenantId,
          customerId,
          addressId: input.addressId ?? null,
          serviceTypeId: input.serviceTypeId,
          brand: input.brand.trim(),
          model: normalizeOptional(input.model),
          serialNumber: normalizeOptional(input.serialNumber),
          installedOn: normalizeOptional(input.installedOn),
          warrantyUntil: normalizeOptional(input.warrantyUntil),
        }),
      ),
    );
  }

  async listDevices(auth: AuthContext, customerId: string) {
    const actor = this.actor(auth);
    this.assertFullRead(actor.role);
    const rows = await this.store.listDevices(actor.tenantId, customerId);
    if (!rows) {
      throw new OperationsError("NOT_FOUND", 404, "Record was not found.");
    }
    return rows.map(deviceView);
  }

  async appendConsent(
    auth: AuthContext,
    requestId: string,
    customerId: string,
    input: {
      channel: string;
      purpose: string;
      status: "GRANTED" | "REVOKED";
      source: string;
      textVersion: string;
      occurredAt: string;
      evidenceRef?: string | null;
    },
  ) {
    const actor = this.actor(auth);
    assertCanWriteCustomers(actor.role);
    const occurredAt = new Date(input.occurredAt);
    if (Number.isNaN(occurredAt.getTime())) {
      throw new OperationsError("VALIDATION", 400, "Consent time is invalid.");
    }
    return consentView(
      await this.guard(() =>
        this.store.appendConsent({
          ...this.stamp(actor, requestId),
          id: newId(),
          tenantId: actor.tenantId,
          customerId,
          channel: input.channel.trim(),
          purpose: input.purpose.trim(),
          status: input.status,
          source: input.source.trim(),
          textVersion: input.textVersion.trim(),
          occurredAt,
          evidenceRef: normalizeOptional(input.evidenceRef),
        }),
      ),
    );
  }

  async listConsents(auth: AuthContext, customerId: string) {
    const actor = this.actor(auth);
    this.assertFullRead(actor.role);
    const rows = await this.store.listConsents(actor.tenantId, customerId);
    if (!rows) {
      throw new OperationsError("NOT_FOUND", 404, "Record was not found.");
    }
    return rows.map(consentView);
  }

  async createRequest(
    auth: AuthContext,
    requestId: string,
    input: {
      customerId?: string | null;
      addressId?: string | null;
      deviceId?: string | null;
      serviceTypeId?: string | null;
      source: "PHONE" | "WEB" | "COUNTER";
      description: string;
      state?: "NEW" | "READY";
      sourceRef?: string | null;
    },
  ) {
    const actor = this.actor(auth);
    assertCanWriteCustomers(actor.role);
    return requestView(
      await this.guard(() =>
        this.store.createRequest({
          ...this.stamp(actor, requestId),
          id: newId(),
          tenantId: actor.tenantId,
          customerId: input.customerId ?? null,
          addressId: input.addressId ?? null,
          deviceId: input.deviceId ?? null,
          serviceTypeId: input.serviceTypeId ?? null,
          source: input.source,
          description: input.description.trim(),
          state: input.state ?? "NEW",
          sourceRef: normalizeOptional(input.sourceRef),
        }),
      ),
      "full",
    );
  }

  async listRequests(auth: AuthContext, limit: number, cursor: string | undefined) {
    const actor = this.actor(auth);
    const visibility = customerVisibility(actor.role);
    if (visibility === "hidden") {
      return { items: [], nextCursor: null };
    }
    const page = await this.store.listRequests(actor.tenantId, limit, this.cursor(cursor));
    return { items: page.items.map((item) => requestView(item, visibility)), nextCursor: cursorFrom(page) };
  }

  async getRequest(auth: AuthContext, id: string) {
    const actor = this.actor(auth);
    const visibility = customerVisibility(actor.role);
    if (visibility === "hidden") {
      throw new OperationsError("NOT_FOUND", 404, "Record was not found.");
    }
    const row = await this.store.findRequest(actor.tenantId, id);
    if (!row) {
      throw new OperationsError("NOT_FOUND", 404, "Record was not found.");
    }
    return requestView(row, visibility);
  }

  async transitionRequest(
    auth: AuthContext,
    requestId: string,
    id: string,
    input: { expectedVersion: number; to: "NEW" | "NEEDS_INFO" | "READY" | "REJECTED" },
  ) {
    const actor = this.actor(auth);
    assertCanWriteCustomers(actor.role);
    return requestView(
      await this.guard(() =>
        this.store.transitionRequest({
          ...this.stamp(actor, requestId),
          tenantId: actor.tenantId,
          id,
          expectedVersion: input.expectedVersion,
          to: input.to,
        }),
      ),
      "full",
    );
  }

  async convertRequest(auth: AuthContext, requestId: string, id: string) {
    const actor = this.actor(auth);
    assertCanWriteCustomers(actor.role);
    return this.guard(() =>
      this.store.convertRequest({
        ...this.stamp(actor, requestId),
        tenantId: actor.tenantId,
        requestId: id,
        jobId: newId(),
        sequenceId: newId(),
      }),
    ).then((result) => ({ created: result.created, job: jobView(result.job, "full") }));
  }

  async listJobs(auth: AuthContext, limit: number, cursor: string | undefined) {
    const actor = this.actor(auth);
    const visibility = customerVisibility(actor.role);
    if (visibility === "hidden") {
      return { items: [], nextCursor: null };
    }
    const page = await this.store.listJobs(actor.tenantId, limit, this.cursor(cursor));
    return { items: page.items.map((item) => jobView(item, visibility)), nextCursor: cursorFrom(page) };
  }

  async getJob(auth: AuthContext, id: string) {
    const actor = this.actor(auth);
    const visibility = customerVisibility(actor.role);
    if (visibility === "hidden") {
      throw new OperationsError("NOT_FOUND", 404, "Record was not found.");
    }
    const row = await this.store.findJob(actor.tenantId, id);
    if (!row) {
      throw new OperationsError("NOT_FOUND", 404, "Record was not found.");
    }
    return jobView(row, visibility);
  }

  private stamp(
    actor: { tenantId: string; membershipId: string },
    requestId: string,
  ): { tenantId: string; actorMembershipId: string; requestId: string; now: Date } {
    return {
      tenantId: actor.tenantId,
      actorMembershipId: actor.membershipId,
      requestId,
      now: this.now(),
    };
  }

  private cursor(value: string | undefined): PageCursor | null {
    if (!value) {
      return null;
    }
    const raw = Buffer.from(value, "base64url").toString("utf8");
    const splitAt = raw.indexOf("\n");
    const iso = splitAt === -1 ? "" : raw.slice(0, splitAt);
    const id = splitAt === -1 ? "" : raw.slice(splitAt + 1);
    const createdAt = new Date(iso);
    if (!/^[0-9a-f-]{36}$/i.test(id) || Number.isNaN(createdAt.getTime())) {
      throw new OperationsError("VALIDATION", 400, "The list cursor is invalid.");
    }
    return { createdAt, id };
  }

  private assertFullRead(role: MembershipRole): void {
    const visibility = customerVisibility(role);
    if (visibility === "hidden") {
      throw new OperationsError("NOT_FOUND", 404, "Record was not found.");
    }
    if (visibility !== "full") {
      throw new OperationsError("FORBIDDEN", 403, "This role cannot read that customer record.");
    }
  }

  private async guard<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof OperationsError) {
        throw error;
      }
      const code = errorCode(error);
      const known = code ? CUSTOMER_CODES[code] : undefined;
      if (code && known) {
        throw new OperationsError(code, known[0], known[1]);
      }
      throw error;
    }
  }
}

function cursorFrom(page: { items: Array<{ createdAt: Date; id: string }>; hasMore: boolean }): string | null {
  if (!page.hasMore || page.items.length === 0) {
    return null;
  }
  const last = page.items[page.items.length - 1];
  if (!last) {
    return null;
  }
  return Buffer.from(`${last.createdAt.toISOString()}\n${last.id}`).toString("base64url");
}

function customerView(row: CustomerRecord, visibility: "full" | "minimal") {
  const base = {
    id: row.id,
    type: row.type,
    name: row.name,
    archivedAt: iso(row.archivedAt),
    version: row.version,
    createdAt: row.createdAt.toISOString(),
  };
  if (visibility === "minimal") {
    return base;
  }
  return {
    ...base,
    phoneNormalized: row.phoneNormalized,
    email: row.email,
    notes: row.notes,
  };
}

function addressView(row: AddressRecord) {
  return {
    id: row.id,
    customerId: row.customerId,
    label: row.label,
    addressLine: row.addressLine,
    city: row.city,
    countryCode: row.countryCode,
    postalCode: row.postalCode,
    lat: row.lat,
    lng: row.lng,
    archivedAt: iso(row.archivedAt),
    version: row.version,
    createdAt: row.createdAt.toISOString(),
  };
}

function deviceView(row: DeviceRecord) {
  return {
    id: row.id,
    customerId: row.customerId,
    addressId: row.addressId,
    serviceTypeId: row.serviceTypeId,
    brand: row.brand,
    model: row.model,
    serialNumber: row.serialNumber,
    installedOn: row.installedOn,
    warrantyUntil: row.warrantyUntil,
    archivedAt: iso(row.archivedAt),
    version: row.version,
    createdAt: row.createdAt.toISOString(),
  };
}

function serviceTypeView(row: ServiceTypeRecord) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    defaultDurationMinutes: row.defaultDurationMinutes,
    active: row.active,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
  };
}

function consentView(row: ConsentRecord) {
  return {
    id: row.id,
    customerId: row.customerId,
    channel: row.channel,
    purpose: row.purpose,
    status: row.status,
    source: row.source,
    textVersion: row.textVersion,
    occurredAt: row.occurredAt.toISOString(),
    evidenceRef: row.evidenceRef,
    createdAt: row.createdAt.toISOString(),
  };
}

function requestView(row: RequestRecord, visibility: "full" | "minimal") {
  const base = {
    id: row.id,
    customerId: row.customerId,
    state: row.state,
    jobId: row.jobId,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
  };
  if (visibility === "minimal") {
    return base;
  }
  return {
    ...base,
    addressId: row.addressId,
    deviceId: row.deviceId,
    serviceTypeId: row.serviceTypeId,
    source: row.source,
    description: row.description,
    sourceRef: row.sourceRef,
  };
}

function jobView(row: JobRecord, visibility: "full" | "minimal") {
  const base = {
    id: row.id,
    number: row.number,
    status: row.status,
    customerId: row.customerId,
    requestId: row.requestId,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
  };
  if (visibility === "minimal") {
    return base;
  }
  return {
    ...base,
    addressId: row.addressId,
    deviceId: row.deviceId,
    serviceTypeId: row.serviceTypeId,
    priority: row.priority,
    summary: row.summary,
    description: row.description,
    currency: row.currency,
    customer: row.customerSnapshot,
    address: row.addressSnapshot,
    device: row.deviceSnapshot,
  };
}

function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function normalizePhone(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const digits = value.replace(/\D/g, "");
  return digits.length === 0 ? null : digits.slice(0, 32);
}

function normalizeOptional(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function errorCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  return null;
}
