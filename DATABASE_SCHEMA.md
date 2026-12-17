# TraceFlow — Database Schema

All tenant-owned collections include `organizationId` (`ObjectId`, indexed) and enforce tenant isolation at the service layer.

## Core Collections

| Collection | Key Fields | Compound / Unique Indexes |
| --- | --- | --- |
| `organizations` | `name`, `slug`, `industry`, `settings` (`allowNegativeStock`, `defaultAllocationStrategy`, `expiryAlertDays`) | `slug` (unique) |
| `roles` | `organizationId`, `name`, `permissions[]`, `isSystem` | `{ organizationId: 1, name: 1 }` (unique) |
| `users` | `organizationId`, `name`, `email`, `passwordHash`, `role`, `roleId`, `assignedWarehouses[]`, `isActive` | `email` (unique), `{ organizationId: 1, role: 1 }` |
| `refreshtokens` | `userId`, `organizationId`, `tokenHash`, `familyId`, `expiresAt`, `revokedAt` | `tokenHash` (unique), `expiresAt` (TTL) |
| `warehouses` | `organizationId`, `name`, `code`, `type`, `address`, `managerId`, `capacityUnits` | `{ organizationId: 1, code: 1 }` (unique) |
| `locations` | `organizationId`, `warehouseId`, `code`, `zone`, `aisle`, `rack`, `bin` | `{ organizationId: 1, warehouseId: 1, code: 1 }` (unique) |
| `products` | `organizationId`, `name`, `sku`, `category`, `unitOfMeasure`, `minStockLevel`, `unitCost`, `sellingPrice`, `isArchived` | `{ organizationId: 1, sku: 1 }` (unique) |
| `suppliers` | `organizationId`, `name`, `code`, `contactName`, `email`, `leadTimeDays`, `status` | `{ organizationId: 1, name: 1 }` |
| `customers` | `organizationId`, `name`, `company`, `email`, `phone`, `status` | `{ organizationId: 1, name: 1 }` |
| `batches` | `organizationId`, `batchNumber`, `productId`, `supplierId`, `warehouseId`, `expiryDate`, `initialQuantity`, `availableQuantity`, `reservedQuantity`, `status` | `{ organizationId: 1, batchNumber: 1, warehouseId: 1 }` (unique), `{ organizationId: 1, productId: 1, warehouseId: 1, status: 1, expiryDate: 1 }` |
| `inventories` | `organizationId`, `productId`, `warehouseId`, `onHandQty`, `reservedQty`, `availableQty`, `quarantinedQty` | `{ organizationId: 1, productId: 1, warehouseId: 1 }` (unique) |
| `stockmovements` | `organizationId`, `productId`, `warehouseId`, `batchId`, `type`, `quantity`, `balanceAfter`, `referenceType`, `referenceId`, `idempotencyKey` | `{ organizationId: 1, createdAt: -1 }`, `{ organizationId: 1, idempotencyKey: 1 }` (unique sparse) |
| `purchaseorders` | `organizationId`, `orderNumber`, `supplierId`, `warehouseId`, `items[]`, `totalAmount`, `status` | `{ organizationId: 1, orderNumber: 1 }` (unique) |
| `salesorders` | `organizationId`, `orderNumber`, `customerId`, `warehouseId`, `items[]`, `dispatchedBatches[]`, `status` | `{ organizationId: 1, orderNumber: 1 }` (unique) |
| `transfers` | `organizationId`, `transferNumber`, `sourceWarehouseId`, `destinationWarehouseId`, `productId`, `quantity`, `status` | `{ organizationId: 1, transferNumber: 1 }` (unique) |
| `recalls` | `organizationId`, `recallNumber`, `batchId`, `productId`, `reason`, `severity`, `status`, `quarantinedQty`, `dispatchedQty`, `affectedCustomers[]` | `{ organizationId: 1, recallNumber: 1 }` (unique) |
| `notifications` | `organizationId`, `type`, `severity`, `title`, `message`, `isRead` | `{ organizationId: 1, createdAt: -1 }` |
| `auditlogs` | `organizationId`, `userId`, `action`, `entityType`, `entityId`, `metadata` | `{ organizationId: 1, createdAt: -1 }` |
