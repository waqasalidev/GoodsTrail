# TraceFlow — Database Schema

All tenant-owned collections include `organizationId` (`ObjectId`, indexed) and enforce tenant isolation at the service and middleware layers. Global identity (`User`) is linked to organizations via `Membership`.

## Core Collections (17 Required + Supporting Models)

| Collection | Key Fields | Compound / Unique Indexes |
| --- | --- | --- |
| `users` | `organizationId`, `name`, `email`, `passwordHash` (`select: false`), `role`, `accountStatus`, `isEmailVerified`, `lastLoginAt`, `timestamps` | `email` (unique), `{ organizationId: 1, email: 1 }`, `{ organizationId: 1, role: 1 }` |
| `organizations` | `name`, `slug`, `logoUrl`, `ownerId`, `subscription` (`plan`, `status`, `seatsLimit`, `warehousesLimit`), `settings`, `status`, `timestamps` | `slug` (unique), `ownerId`, `status` |
| `memberships` | `organizationId`, `userId`, `role`, `roleId`, `permissions[]`, `status`, `joinedAt`, `timestamps` | `{ organizationId: 1, userId: 1 }` (unique), `{ userId: 1, status: 1 }` |
| `invitations` | `organizationId`, `email`, `role`, `tokenHash`, `invitedBy`, `status`, `expiresAt`, `timestamps` | `tokenHash` (unique), `{ organizationId: 1, email: 1, status: 1 }`, `expiresAt` (TTL) |
| `categories` | `organizationId`, `name`, `slug`, `parentId`, `description`, `status`, `createdBy` | `{ organizationId: 1, slug: 1 }` (unique), `{ organizationId: 1, name: 1 }` (unique) |
| `products` | `organizationId`, `name`, `sku`, `barcode`, `brand`, `category`, `categoryId`, `unitOfMeasure`, `reorderLevel`, `minStockLevel`, `maxStockLevel`, `unitCost`, `sellingPrice`, `status`, `isArchived`, `createdBy` | `{ organizationId: 1, sku: 1 }` (unique), `{ organizationId: 1, barcode: 1 }` (unique partial), `{ organizationId: 1, isArchived: 1, createdAt: -1 }` |
| `suppliers` | `organizationId`, `name`, `code`, `contactName`, `email`, `leadTimeDays`, `status` | `{ organizationId: 1, name: 1 }` |
| `customers` | `organizationId`, `name`, `company`, `email`, `phone`, `status` | `{ organizationId: 1, name: 1 }` |
| `warehouses` | `organizationId`, `name`, `code`, `type`, `address`, `managerId`, `capacityUnits` | `{ organizationId: 1, code: 1 }` (unique) |
| `inventories` | `organizationId`, `productId`, `warehouseId`, `onHandQty`, `reservedQty`, `availableQty`, `quarantinedQty` | `{ organizationId: 1, productId: 1, warehouseId: 1 }` (unique) |
| `stockmovements` | `organizationId`, `productId`, `warehouseId`, `batchId`, `type`, `quantity`, `balanceAfter`, `referenceType`, `referenceId`, `idempotencyKey` | `{ organizationId: 1, createdAt: -1 }`, `{ organizationId: 1, idempotencyKey: 1 }` (unique partial) |
| `batches` | `organizationId`, `batchNumber`, `productId`, `supplierId`, `warehouseId`, `expiryDate`, `initialQuantity`, `availableQuantity`, `reservedQuantity`, `status` | `{ organizationId: 1, batchNumber: 1, warehouseId: 1 }` (unique), `{ organizationId: 1, productId: 1, warehouseId: 1, status: 1, expiryDate: 1 }` |
| `purchaseorders` | `organizationId`, `orderNumber`, `supplierId`, `warehouseId`, `items[]`, `totalAmount`, `status` | `{ organizationId: 1, orderNumber: 1 }` (unique) |
| `salesorders` | `organizationId`, `orderNumber`, `customerId`, `warehouseId`, `items[]`, `dispatchedBatches[]`, `status` | `{ organizationId: 1, orderNumber: 1 }` (unique) |
| `transfers` | `organizationId`, `transferNumber`, `sourceWarehouseId`, `destinationWarehouseId`, `productId`, `quantity`, `status` | `{ organizationId: 1, transferNumber: 1 }` (unique) |
| `notifications` | `organizationId`, `type`, `severity`, `title`, `message`, `isRead` | `{ organizationId: 1, createdAt: -1 }` |
| `auditlogs` | `organizationId`, `userId`, `action`, `entityType`, `entityId`, `metadata` | `{ organizationId: 1, createdAt: -1 }`, `{ organizationId: 1, entityType: 1, entityId: 1 }` |

*Supporting Models*: `recalls`, `roles`, `refreshtokens`, `locations`.
