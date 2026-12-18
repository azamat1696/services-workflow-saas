-- P2 customers, requests, and draft work orders.
-- Optional links stay composite foreign keys. MySQL skips a composite key when one column is NULL.

CREATE TABLE `service_types` (
    `id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `tenantId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `code` VARCHAR(64) NOT NULL,
    `defaultDurationMinutes` INTEGER NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `version` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `service_types_tenantId_id_key`(`tenantId`, `id`),
    UNIQUE INDEX `service_types_tenantId_code_key`(`tenantId`, `code`),
    PRIMARY KEY (`id`),
    CONSTRAINT `service_types_tenant_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `customers` (
    `id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `tenantId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `type` ENUM('PERSON', 'BUSINESS') NOT NULL,
    `name` VARCHAR(180) NOT NULL,
    `phoneNormalized` VARCHAR(32) NULL,
    `email` VARCHAR(320) NULL,
    `notes` VARCHAR(2000) NULL,
    `archivedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `customers_tenantId_id_key`(`tenantId`, `id`),
    INDEX `customers_tenantId_phoneNormalized_idx`(`tenantId`, `phoneNormalized`),
    INDEX `customers_tenantId_name_idx`(`tenantId`, `name`),
    PRIMARY KEY (`id`),
    CONSTRAINT `customers_tenant_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `customer_addresses` (
    `id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `tenantId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `customerId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `label` VARCHAR(80) NOT NULL,
    `addressLine` VARCHAR(255) NOT NULL,
    `city` VARCHAR(120) NOT NULL,
    `countryCode` CHAR(2) NOT NULL,
    `postalCode` VARCHAR(16) NULL,
    `lat` DECIMAL(9, 6) NULL,
    `lng` DECIMAL(9, 6) NULL,
    `archivedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `customer_addresses_tenantId_id_key`(`tenantId`, `id`),
    INDEX `customer_addresses_tenantId_customerId_idx`(`tenantId`, `customerId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `customer_addresses_tenant_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `customer_addresses_customer_fkey` FOREIGN KEY (`tenantId`, `customerId`) REFERENCES `customers`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `devices` (
    `id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `tenantId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `customerId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `addressId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `serviceTypeId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `brand` VARCHAR(100) NOT NULL,
    `model` VARCHAR(100) NULL,
    `serialNumber` VARCHAR(120) NULL,
    `installedOn` DATE NULL,
    `warrantyUntil` DATE NULL,
    `archivedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `devices_tenantId_id_key`(`tenantId`, `id`),
    INDEX `devices_tenantId_customerId_idx`(`tenantId`, `customerId`),
    INDEX `devices_tenantId_serialNumber_idx`(`tenantId`, `serialNumber`),
    PRIMARY KEY (`id`),
    CONSTRAINT `devices_tenant_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `devices_customer_fkey` FOREIGN KEY (`tenantId`, `customerId`) REFERENCES `customers`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `devices_address_fkey` FOREIGN KEY (`tenantId`, `addressId`) REFERENCES `customer_addresses`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `devices_service_type_fkey` FOREIGN KEY (`tenantId`, `serviceTypeId`) REFERENCES `service_types`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `consents` (
    `id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `tenantId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `customerId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `channel` VARCHAR(64) NOT NULL,
    `purpose` VARCHAR(64) NOT NULL,
    `status` ENUM('GRANTED', 'REVOKED') NOT NULL,
    `source` VARCHAR(64) NOT NULL,
    `textVersion` VARCHAR(32) NOT NULL,
    `occurredAt` DATETIME(3) NOT NULL,
    `evidenceRef` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `consents_tenantId_id_key`(`tenantId`, `id`),
    INDEX `consents_tenant_customer_channel_idx`(`tenantId`, `customerId`, `channel`, `purpose`, `occurredAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `consents_tenant_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `consents_customer_fkey` FOREIGN KEY (`tenantId`, `customerId`) REFERENCES `customers`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `service_requests` (
    `id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `tenantId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `customerId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `addressId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `deviceId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `serviceTypeId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `source` ENUM('PHONE', 'WEB', 'COUNTER') NOT NULL,
    `description` VARCHAR(4000) NOT NULL,
    `state` ENUM('NEW', 'NEEDS_INFO', 'READY', 'CONVERTED', 'REJECTED') NOT NULL,
    `sourceRef` VARCHAR(120) NULL,
    `jobId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `version` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `service_requests_tenantId_id_key`(`tenantId`, `id`),
    UNIQUE INDEX `service_requests_tenantId_jobId_key`(`tenantId`, `jobId`),
    INDEX `service_requests_tenantId_state_createdAt_idx`(`tenantId`, `state`, `createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `service_requests_tenant_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `service_requests_customer_fkey` FOREIGN KEY (`tenantId`, `customerId`) REFERENCES `customers`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `service_requests_address_fkey` FOREIGN KEY (`tenantId`, `addressId`) REFERENCES `customer_addresses`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `service_requests_device_fkey` FOREIGN KEY (`tenantId`, `deviceId`) REFERENCES `devices`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `service_requests_service_type_fkey` FOREIGN KEY (`tenantId`, `serviceTypeId`) REFERENCES `service_types`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `work_orders` (
    `id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `tenantId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `requestId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `number` VARCHAR(16) NOT NULL,
    `customerId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `addressId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `deviceId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `serviceTypeId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `status` ENUM('DRAFT') NOT NULL,
    `priority` ENUM('LOW', 'NORMAL', 'HIGH') NOT NULL,
    `summary` VARCHAR(180) NOT NULL,
    `description` VARCHAR(4000) NOT NULL,
    `addressSnapshot` JSON NOT NULL,
    `customerSnapshot` JSON NOT NULL,
    `deviceSnapshot` JSON NULL,
    `currency` CHAR(3) NOT NULL,
    `freeOfCharge` BOOLEAN NOT NULL DEFAULT false,
    `freeReason` VARCHAR(255) NULL,
    `version` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `work_orders_tenantId_id_key`(`tenantId`, `id`),
    UNIQUE INDEX `work_orders_tenantId_number_key`(`tenantId`, `number`),
    UNIQUE INDEX `work_orders_tenantId_requestId_key`(`tenantId`, `requestId`),
    INDEX `work_orders_tenantId_status_createdAt_idx`(`tenantId`, `status`, `createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `work_orders_tenant_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `work_orders_customer_fkey` FOREIGN KEY (`tenantId`, `customerId`) REFERENCES `customers`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `work_orders_address_fkey` FOREIGN KEY (`tenantId`, `addressId`) REFERENCES `customer_addresses`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `work_orders_device_fkey` FOREIGN KEY (`tenantId`, `deviceId`) REFERENCES `devices`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `work_orders_service_type_fkey` FOREIGN KEY (`tenantId`, `serviceTypeId`) REFERENCES `service_types`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `work_orders_request_fkey` FOREIGN KEY (`tenantId`, `requestId`) REFERENCES `service_requests`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `service_requests`
    ADD CONSTRAINT `service_requests_job_fkey` FOREIGN KEY (`tenantId`, `jobId`) REFERENCES `work_orders`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE `tenant_sequences` (
    `id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `tenantId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `sequenceKey` VARCHAR(64) NOT NULL,
    `lastValue` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `tenant_sequences_tenantId_id_key`(`tenantId`, `id`),
    UNIQUE INDEX `tenant_sequences_tenantId_sequenceKey_key`(`tenantId`, `sequenceKey`),
    PRIMARY KEY (`id`),
    CONSTRAINT `tenant_sequences_tenant_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `audit_logs` (
    `id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `tenantId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `actorType` VARCHAR(32) NOT NULL,
    `actorMembershipId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `action` VARCHAR(64) NOT NULL,
    `entityType` VARCHAR(64) NOT NULL,
    `entityId` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `changesRedacted` JSON NOT NULL,
    `requestId` VARCHAR(80) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `audit_logs_tenantId_id_key`(`tenantId`, `id`),
    INDEX `audit_logs_tenant_entity_idx`(`tenantId`, `entityType`, `entityId`, `createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `audit_logs_tenant_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `audit_logs_actor_fkey` FOREIGN KEY (`tenantId`, `actorMembershipId`) REFERENCES `memberships`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
