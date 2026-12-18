import { randomUUID } from "node:crypto";

import { assertRequestTransition, formatWorkOrderNumber } from "@serviceflow/application";
import type { OperationsStore } from "@serviceflow/application";
import { Prisma, type PrismaClient } from "@prisma/client";

import type {
  AddressRecord,
  ConsentRecord,
  CustomerRecord,
  DeviceRecord,
  JobRecord,
  PageCursor,
  RequestRecord,
  ServiceTypeRecord,
} from "@serviceflow/application";

type Tx = Prisma.TransactionClient;

export function createOperationsStore(prisma: PrismaClient): OperationsStore {
  return {
    async createServiceType(input) {
      try {
        return await prisma.$transaction(async (tx) => {
          const row = await tx.serviceType.create({
            data: {
              id: input.id,
              tenantId: input.tenantId,
              name: input.name,
              code: input.code,
              defaultDurationMinutes: input.defaultDurationMinutes,
              active: true,
              createdAt: input.now,
              updatedAt: input.now,
            },
          });
          await writeAudit(tx, input, "service_type.create", "ServiceType", row.id, ["name", "code"]);
          return serviceTypeOf(row);
        });
      } catch (error) {
        if (isUnique(error)) {
          throw coded("CODE_TAKEN");
        }
        throw error;
      }
    },
    async listServiceTypes(tenantId, limit, cursor) {
      const rows = await prisma.serviceType.findMany({
        where: pageWhere(tenantId, cursor),
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
      });
      return page(rows.map(serviceTypeOf), limit);
    },
    async updateServiceType(input) {
      return prisma.$transaction(async (tx) => {
        const updated = await tx.serviceType.updateMany({
          where: { id: input.id, tenantId: input.tenantId, version: input.expectedVersion },
          data: {
            name: input.name,
            defaultDurationMinutes: input.defaultDurationMinutes,
            active: input.active,
            version: { increment: 1 },
            updatedAt: input.now,
          },
        });
        if (updated.count !== 1) {
          await missingOrConflict(tx.serviceType.findFirst({ where: { id: input.id, tenantId: input.tenantId } }));
        }
        const row = await tx.serviceType.findFirstOrThrow({ where: { id: input.id, tenantId: input.tenantId } });
        await writeAudit(tx, input, "service_type.update", "ServiceType", row.id, ["name", "active"]);
        return serviceTypeOf(row);
      });
    },
    async createCustomer(input) {
      return prisma.$transaction(async (tx) => {
        const row = await tx.customer.create({
          data: {
            id: input.id,
            tenantId: input.tenantId,
            type: input.type,
            name: input.name,
            phoneNormalized: input.phoneNormalized,
            email: input.email,
            notes: input.notes,
            createdAt: input.now,
            updatedAt: input.now,
          },
        });
        await writeAudit(tx, input, "customer.create", "Customer", row.id, ["name", "type"]);
        return customerOf(row);
      });
    },
    async listCustomers(tenantId, limit, cursor) {
      const rows = await prisma.customer.findMany({
        where: pageWhere(tenantId, cursor),
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
      });
      return page(rows.map(customerOf), limit);
    },
    async findCustomer(tenantId, id) {
      const row = await prisma.customer.findFirst({ where: { id, tenantId } });
      return row ? customerOf(row) : null;
    },
    async updateCustomer(input) {
      return prisma.$transaction(async (tx) => {
        const updated = await tx.customer.updateMany({
          where: { id: input.id, tenantId: input.tenantId, version: input.expectedVersion },
          data: {
            name: input.name,
            phoneNormalized: input.phoneNormalized,
            email: input.email,
            notes: input.notes,
            version: { increment: 1 },
            updatedAt: input.now,
          },
        });
        if (updated.count !== 1) {
          await missingOrConflict(tx.customer.findFirst({ where: { id: input.id, tenantId: input.tenantId } }));
        }
        const row = await tx.customer.findFirstOrThrow({ where: { id: input.id, tenantId: input.tenantId } });
        await writeAudit(tx, input, "customer.update", "Customer", row.id, ["name"]);
        return customerOf(row);
      });
    },
    async archiveCustomer(input) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.customer.findFirst({ where: { id: input.id, tenantId: input.tenantId } });
        if (!current) {
          throw coded("NOT_FOUND");
        }
        if (!current.archivedAt) {
          await tx.customer.updateMany({
            where: { id: input.id, tenantId: input.tenantId },
            data: { archivedAt: input.now, version: { increment: 1 }, updatedAt: input.now },
          });
          await writeAudit(tx, input, "customer.archive", "Customer", current.id, ["archivedAt"]);
        }
        const row = await tx.customer.findFirstOrThrow({ where: { id: input.id, tenantId: input.tenantId } });
        return customerOf(row);
      });
    },
    async createAddress(input) {
      return prisma.$transaction(async (tx) => {
        await requireActiveCustomer(tx, input.tenantId, input.customerId);
        const row = await tx.customerAddress.create({
          data: {
            id: input.id,
            tenantId: input.tenantId,
            customerId: input.customerId,
            label: input.label,
            addressLine: input.addressLine,
            city: input.city,
            countryCode: input.countryCode,
            postalCode: input.postalCode,
            lat: input.lat,
            lng: input.lng,
            createdAt: input.now,
            updatedAt: input.now,
          },
        });
        await writeAudit(tx, input, "address.create", "CustomerAddress", row.id, ["city", "countryCode"]);
        return addressOf(row);
      });
    },
    async listAddresses(tenantId, customerId) {
      const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId }, select: { id: true } });
      if (!customer) {
        return null;
      }
      const rows = await prisma.customerAddress.findMany({
        where: { tenantId, customerId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      return rows.map(addressOf);
    },
    async archiveAddress(input) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.customerAddress.findFirst({ where: { id: input.id, tenantId: input.tenantId } });
        if (!current) {
          throw coded("NOT_FOUND");
        }
        if (!current.archivedAt) {
          await tx.customerAddress.updateMany({
            where: { id: input.id, tenantId: input.tenantId },
            data: { archivedAt: input.now, version: { increment: 1 }, updatedAt: input.now },
          });
          await writeAudit(tx, input, "address.archive", "CustomerAddress", current.id, ["archivedAt"]);
        }
        const row = await tx.customerAddress.findFirstOrThrow({ where: { id: input.id, tenantId: input.tenantId } });
        return addressOf(row);
      });
    },
    async createDevice(input) {
      return prisma.$transaction(async (tx) => {
        await assertLinks(tx, input.tenantId, {
          customerId: input.customerId,
          addressId: input.addressId,
          deviceId: null,
          serviceTypeId: input.serviceTypeId,
          requireReady: false,
        });
        const row = await tx.device.create({
          data: {
            id: input.id,
            tenantId: input.tenantId,
            customerId: input.customerId,
            addressId: input.addressId,
            serviceTypeId: input.serviceTypeId,
            brand: input.brand,
            model: input.model,
            serialNumber: input.serialNumber,
            installedOn: day(input.installedOn),
            warrantyUntil: day(input.warrantyUntil),
            createdAt: input.now,
            updatedAt: input.now,
          },
        });
        await writeAudit(tx, input, "device.create", "Device", row.id, ["brand", "serviceTypeId"]);
        return deviceOf(row);
      });
    },
    async listDevices(tenantId, customerId) {
      const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId }, select: { id: true } });
      if (!customer) {
        return null;
      }
      const rows = await prisma.device.findMany({
        where: { tenantId, customerId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      return rows.map(deviceOf);
    },
    async appendConsent(input) {
      return prisma.$transaction(async (tx) => {
        const customer = await tx.customer.findFirst({ where: { id: input.customerId, tenantId: input.tenantId } });
        if (!customer) {
          throw coded("NOT_FOUND");
        }
        const row = await tx.consent.create({
          data: {
            id: input.id,
            tenantId: input.tenantId,
            customerId: input.customerId,
            channel: input.channel,
            purpose: input.purpose,
            status: input.status,
            source: input.source,
            textVersion: input.textVersion,
            occurredAt: input.occurredAt,
            evidenceRef: input.evidenceRef,
            createdAt: input.now,
          },
        });
        await writeAudit(tx, input, "consent.append", "Consent", row.id, ["channel", "purpose", "status"]);
        return consentOf(row);
      });
    },
    async listConsents(tenantId, customerId) {
      const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId }, select: { id: true } });
      if (!customer) {
        return null;
      }
      const rows = await prisma.consent.findMany({
        where: { tenantId, customerId },
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      });
      return rows.map(consentOf);
    },
    async createRequest(input) {
      return prisma.$transaction(async (tx) => {
        await assertLinks(tx, input.tenantId, {
          customerId: input.customerId,
          addressId: input.addressId,
          deviceId: input.deviceId,
          serviceTypeId: input.serviceTypeId,
          requireReady: input.state === "READY",
        });
        if (input.state === "READY" && input.description.trim().length === 0) {
          throw coded("MISSING_FIELDS");
        }
        const row = await tx.serviceRequest.create({
          data: {
            id: input.id,
            tenantId: input.tenantId,
            customerId: input.customerId,
            addressId: input.addressId,
            deviceId: input.deviceId,
            serviceTypeId: input.serviceTypeId,
            source: input.source,
            description: input.description,
            state: input.state,
            sourceRef: input.sourceRef,
            createdAt: input.now,
            updatedAt: input.now,
          },
        });
        await writeAudit(tx, input, "request.create", "ServiceRequest", row.id, ["state", "source"]);
        return requestOf(row);
      });
    },
    async listRequests(tenantId, limit, cursor) {
      const rows = await prisma.serviceRequest.findMany({
        where: pageWhere(tenantId, cursor),
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
      });
      return page(rows.map(requestOf), limit);
    },
    async findRequest(tenantId, id) {
      const row = await prisma.serviceRequest.findFirst({ where: { id, tenantId } });
      return row ? requestOf(row) : null;
    },
    async transitionRequest(input) {
      return prisma.$transaction(async (tx) => {
        await lockRequest(tx, input.tenantId, input.id);
        const current = await tx.serviceRequest.findFirst({ where: { id: input.id, tenantId: input.tenantId } });
        if (!current) {
          throw coded("NOT_FOUND");
        }
        if (current.version !== input.expectedVersion) {
          throw coded("VERSION_CONFLICT");
        }
        assertRequestTransition(current.state, input.to);
        if (input.to === "READY") {
          await assertLinks(tx, input.tenantId, {
            customerId: current.customerId,
            addressId: current.addressId,
            deviceId: current.deviceId,
            serviceTypeId: current.serviceTypeId,
            requireReady: true,
          });
          if (current.description.trim().length === 0) {
            throw coded("MISSING_FIELDS");
          }
        }
        await tx.serviceRequest.updateMany({
          where: { id: input.id, tenantId: input.tenantId, version: input.expectedVersion },
          data: { state: input.to, version: { increment: 1 }, updatedAt: input.now },
        });
        await writeAudit(tx, input, "request.transition", "ServiceRequest", current.id, ["state"], { state: input.to });
        const row = await tx.serviceRequest.findFirstOrThrow({ where: { id: input.id, tenantId: input.tenantId } });
        return requestOf(row);
      });
    },
    async convertRequest(input) {
      return prisma.$transaction(async (tx) => {
        await lockRequest(tx, input.tenantId, input.requestId);
        const current = await tx.serviceRequest.findFirst({ where: { id: input.requestId, tenantId: input.tenantId } });
        if (!current) {
          throw coded("NOT_FOUND");
        }
        if (current.state === "CONVERTED" && current.jobId) {
          const existing = await tx.workOrder.findFirst({ where: { id: current.jobId, tenantId: input.tenantId } });
          if (!existing) {
            throw coded("NOT_FOUND");
          }
          return { created: false, job: jobOf(existing) };
        }
        if (current.state !== "READY") {
          throw coded("REQUEST_NOT_READY");
        }
        if (current.description.trim().length === 0) {
          throw coded("MISSING_FIELDS");
        }
        const links = await assertLinks(tx, input.tenantId, {
          customerId: current.customerId,
          addressId: current.addressId,
          deviceId: current.deviceId,
          serviceTypeId: current.serviceTypeId,
          requireReady: true,
        });
        const tenant = await tx.tenant.findFirst({ where: { id: input.tenantId }, select: { defaultCurrency: true } });
        if (!tenant || !links.customer || !links.address || !links.serviceType) {
          throw coded("NOT_FOUND");
        }
        const number = await nextWorkOrderNumber(tx, input.tenantId, input.sequenceId, input.now);
        const deviceSnapshot = links.device
          ? {
              id: links.device.id,
              brand: links.device.brand,
              model: links.device.model,
              serialNumber: links.device.serialNumber,
            }
          : Prisma.DbNull;
        const job = await tx.workOrder.create({
          data: {
            id: input.jobId,
            tenantId: input.tenantId,
            requestId: current.id,
            number,
            customerId: links.customer.id,
            addressId: links.address.id,
            deviceId: links.device?.id ?? null,
            serviceTypeId: links.serviceType.id,
            status: "DRAFT",
            priority: "NORMAL",
            summary: current.description.trim().slice(0, 180),
            description: current.description.trim(),
            customerSnapshot: { id: links.customer.id, type: links.customer.type, name: links.customer.name },
            addressSnapshot: {
              id: links.address.id,
              label: links.address.label,
              addressLine: links.address.addressLine,
              city: links.address.city,
              countryCode: links.address.countryCode,
              postalCode: links.address.postalCode,
            },
            deviceSnapshot,
            currency: tenant.defaultCurrency,
            freeOfCharge: false,
            createdAt: input.now,
            updatedAt: input.now,
          },
        });
        const linked = await tx.serviceRequest.updateMany({
          where: { id: current.id, tenantId: input.tenantId, version: current.version, state: "READY" },
          data: { state: "CONVERTED", jobId: job.id, version: { increment: 1 }, updatedAt: input.now },
        });
        if (linked.count !== 1) {
          throw coded("VERSION_CONFLICT");
        }
        await writeAudit(tx, input, "request.convert", "WorkOrder", job.id, ["number", "status"], { number });
        return { created: true, job: jobOf(job) };
      });
    },
    async listJobs(tenantId, limit, cursor) {
      const rows = await prisma.workOrder.findMany({
        where: pageWhere(tenantId, cursor),
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
      });
      return page(rows.map(jobOf), limit);
    },
    async findJob(tenantId, id) {
      const row = await prisma.workOrder.findFirst({ where: { id, tenantId } });
      return row ? jobOf(row) : null;
    },
  };
}

function pageWhere(tenantId: string, cursor: PageCursor | null) {
  if (!cursor) {
    return { tenantId };
  }
  return {
    tenantId,
    OR: [{ createdAt: { lt: cursor.createdAt } }, { createdAt: cursor.createdAt, id: { lt: cursor.id } }],
  };
}

function page<T>(rows: T[], limit: number): { items: T[]; hasMore: boolean } {
  const hasMore = rows.length > limit;
  return { items: hasMore ? rows.slice(0, limit) : rows, hasMore };
}

async function lockRequest(tx: Tx, tenantId: string, id: string): Promise<void> {
  await tx.$queryRaw`
    SELECT id FROM service_requests
    WHERE tenantId = ${tenantId} AND id = ${id}
    FOR UPDATE
  `;
}

async function nextWorkOrderNumber(tx: Tx, tenantId: string, sequenceId: string, now: Date): Promise<string> {
  await tx.$executeRaw`
    INSERT INTO tenant_sequences (id, tenantId, sequenceKey, lastValue, createdAt, updatedAt)
    VALUES (${sequenceId}, ${tenantId}, 'work_order', 0, ${now}, ${now})
    ON DUPLICATE KEY UPDATE sequenceKey = sequenceKey
  `;
  const rows = await tx.$queryRaw<Array<{ lastValue: number }>>`
    SELECT lastValue FROM tenant_sequences
    WHERE tenantId = ${tenantId} AND sequenceKey = 'work_order'
    FOR UPDATE
  `;
  const lastValue = Number(rows[0]?.lastValue);
  if (!Number.isInteger(lastValue)) {
    throw coded("NOT_FOUND");
  }
  const next = lastValue + 1;
  await tx.tenantSequence.updateMany({
    where: { tenantId, sequenceKey: "work_order" },
    data: { lastValue: next, updatedAt: now },
  });
  return formatWorkOrderNumber(next);
}

async function requireActiveCustomer(tx: Tx, tenantId: string, customerId: string) {
  const customer = await tx.customer.findFirst({ where: { id: customerId, tenantId } });
  if (!customer) {
    throw coded("NOT_FOUND");
  }
  if (customer.archivedAt) {
    throw coded("CUSTOMER_ARCHIVED");
  }
  return customer;
}

async function assertLinks(
  tx: Tx,
  tenantId: string,
  links: {
    customerId: string | null;
    addressId: string | null;
    deviceId: string | null;
    serviceTypeId: string | null;
    requireReady: boolean;
  },
) {
  const customer = links.customerId ? await requireActiveCustomer(tx, tenantId, links.customerId) : null;
  if (links.requireReady && !customer) {
    throw coded("MISSING_FIELDS");
  }
  const address = links.addressId
    ? await tx.customerAddress.findFirst({ where: { id: links.addressId, tenantId } })
    : null;
  if (links.addressId && !address) {
    throw coded("NOT_FOUND");
  }
  if (address && address.customerId !== links.customerId) {
    throw coded("ADDRESS_CUSTOMER_MISMATCH");
  }
  if (address?.archivedAt) {
    throw coded("ADDRESS_ARCHIVED");
  }
  if (links.requireReady && !address) {
    throw coded("MISSING_FIELDS");
  }
  const device = links.deviceId ? await tx.device.findFirst({ where: { id: links.deviceId, tenantId } }) : null;
  if (links.deviceId && !device) {
    throw coded("NOT_FOUND");
  }
  if (device && device.customerId !== links.customerId) {
    throw coded("DEVICE_CUSTOMER_MISMATCH");
  }
  if (device?.addressId && links.addressId && device.addressId !== links.addressId) {
    throw coded("DEVICE_ADDRESS_MISMATCH");
  }
  if (device?.archivedAt) {
    throw coded("DEVICE_ARCHIVED");
  }
  const serviceType = links.serviceTypeId
    ? await tx.serviceType.findFirst({ where: { id: links.serviceTypeId, tenantId } })
    : null;
  if (links.serviceTypeId && !serviceType) {
    throw coded("NOT_FOUND");
  }
  if (serviceType && !serviceType.active) {
    throw coded("SERVICE_TYPE_INACTIVE");
  }
  if (links.requireReady && !serviceType) {
    throw coded("MISSING_FIELDS");
  }
  return { customer, address, device, serviceType };
}

async function missingOrConflict(lookup: Promise<unknown>): Promise<never> {
  const row = await lookup;
  if (!row) {
    throw coded("NOT_FOUND");
  }
  throw coded("VERSION_CONFLICT");
}

async function writeAudit(
  tx: Tx,
  stamp: { tenantId: string; actorMembershipId: string; requestId: string; now: Date },
  action: string,
  entityType: string,
  entityId: string,
  fields: string[],
  extra?: Record<string, string>,
): Promise<void> {
  await tx.auditLog.create({
    data: {
      id: randomUUID(),
      tenantId: stamp.tenantId,
      actorType: "MEMBERSHIP",
      actorMembershipId: stamp.actorMembershipId,
      action,
      entityType,
      entityId,
      changesRedacted: { fields, ...extra },
      requestId: stamp.requestId,
      createdAt: stamp.now,
    },
  });
}

function customerOf(row: {
  id: string;
  type: "PERSON" | "BUSINESS";
  name: string;
  phoneNormalized: string | null;
  email: string | null;
  notes: string | null;
  archivedAt: Date | null;
  version: number;
  createdAt: Date;
}): CustomerRecord {
  return row;
}

function addressOf(row: {
  id: string;
  customerId: string;
  label: string;
  addressLine: string;
  city: string;
  countryCode: string;
  postalCode: string | null;
  lat: Prisma.Decimal | null;
  lng: Prisma.Decimal | null;
  archivedAt: Date | null;
  version: number;
  createdAt: Date;
}): AddressRecord {
  return {
    id: row.id,
    customerId: row.customerId,
    label: row.label,
    addressLine: row.addressLine,
    city: row.city,
    countryCode: row.countryCode,
    postalCode: row.postalCode,
    lat: row.lat?.toString() ?? null,
    lng: row.lng?.toString() ?? null,
    archivedAt: row.archivedAt,
    version: row.version,
    createdAt: row.createdAt,
  };
}

function deviceOf(row: {
  id: string;
  customerId: string;
  addressId: string | null;
  serviceTypeId: string;
  brand: string;
  model: string | null;
  serialNumber: string | null;
  installedOn: Date | null;
  warrantyUntil: Date | null;
  archivedAt: Date | null;
  version: number;
  createdAt: Date;
}): DeviceRecord {
  return {
    id: row.id,
    customerId: row.customerId,
    addressId: row.addressId,
    serviceTypeId: row.serviceTypeId,
    brand: row.brand,
    model: row.model,
    serialNumber: row.serialNumber,
    installedOn: row.installedOn ? row.installedOn.toISOString().slice(0, 10) : null,
    warrantyUntil: row.warrantyUntil ? row.warrantyUntil.toISOString().slice(0, 10) : null,
    archivedAt: row.archivedAt,
    version: row.version,
    createdAt: row.createdAt,
  };
}

function serviceTypeOf(row: {
  id: string;
  name: string;
  code: string;
  defaultDurationMinutes: number;
  active: boolean;
  version: number;
  createdAt: Date;
}): ServiceTypeRecord {
  return row;
}

function consentOf(row: {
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
}): ConsentRecord {
  return row;
}

function requestOf(row: {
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
}): RequestRecord {
  return row;
}

function jobOf(row: {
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
  customerSnapshot: Prisma.JsonValue;
  addressSnapshot: Prisma.JsonValue;
  deviceSnapshot: Prisma.JsonValue | null;
  version: number;
  createdAt: Date;
}): JobRecord {
  return {
    id: row.id,
    requestId: row.requestId,
    number: row.number,
    customerId: row.customerId,
    addressId: row.addressId,
    deviceId: row.deviceId,
    serviceTypeId: row.serviceTypeId,
    status: row.status,
    priority: row.priority,
    summary: row.summary,
    description: row.description,
    currency: row.currency,
    customerSnapshot: objectOf(row.customerSnapshot) as JobRecord["customerSnapshot"],
    addressSnapshot: objectOf(row.addressSnapshot) as JobRecord["addressSnapshot"],
    deviceSnapshot: row.deviceSnapshot === null ? null : (objectOf(row.deviceSnapshot) as JobRecord["deviceSnapshot"]),
    version: row.version,
    createdAt: row.createdAt,
  };
}

function objectOf(value: Prisma.JsonValue): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value;
  }
  return {};
}

function day(value: string | null): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

function coded(code: string): Error & { code: string } {
  const error = new Error(code) as Error & { code: string };
  error.code = code;
  return error;
}

function isUnique(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: string }).code === "P2002";
}
