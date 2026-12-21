import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { Organization } from '../modules/organizations/organization.model.js';
import { User } from '../modules/users/user.model.js';
import { Membership } from '../models/Membership.js';
import { Category } from '../models/Category.js';
import { Warehouse } from '../modules/warehouses/warehouse.model.js';
import { Supplier } from '../modules/suppliers/supplier.model.js';
import { Customer } from '../modules/customers/customer.model.js';
import { Product } from '../modules/products/product.model.js';
import { Inventory } from '../modules/inventory/inventory.model.js';
import { Batch } from '../modules/batches/batch.model.js';
import { StockMovement } from '../modules/stockMovements/stockMovement.model.js';
import { PurchaseOrder } from '../modules/purchaseOrders/purchaseOrder.model.js';
import { SalesOrder } from '../modules/salesOrders/salesOrder.model.js';
import { Recall } from '../modules/recalls/recall.model.js';
import { Notification } from '../modules/notifications/notification.model.js';
import { AuditLog } from '../modules/auditLogs/auditLog.model.js';
import { DEFAULT_ROLE_PERMISSIONS, ROLES } from '../utils/permissions.js';
import {
  receiveStock,
  reserveStock,
  dispatchStock,
  quarantineBatchStock,
} from '../modules/inventory/inventory.service.js';

export const DEMO_ORG_SLUG = 'northstar-distribution-group';
export const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || 'NorthstarDemo#2026';

const assertDemoAllowed = () => {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED_IN_PRODUCTION !== 'true') {
    throw new Error(
      'Demo seed and reset are blocked in production. Set ALLOW_DEMO_SEED_IN_PRODUCTION=true only in a dedicated demo environment.'
    );
  }
};

export const DEMO_ACCOUNTS = [
  { name: 'Elena Vance', email: 'owner@northstar.demo', role: ROLES.OWNER },
  { name: 'Marcus Chen', email: 'admin@northstar.demo', role: ROLES.ADMIN },
  { name: 'Priya Nair', email: 'manager@northstar.demo', role: ROLES.MANAGER },
  { name: 'Devon Brooks', email: 'employee@northstar.demo', role: ROLES.EMPLOYEE },
  { name: 'Clara Morales', email: 'viewer@northstar.demo', role: ROLES.VIEWER },
];

export const resetNorthstarDemo = async () => {
  assertDemoAllowed();
  const existingOrg = await Organization.findOne({ slug: DEMO_ORG_SLUG });
  if (!existingOrg) return;

  const orgId = existingOrg._id;
  await Promise.all([
    AuditLog.deleteMany({ organizationId: orgId }),
    Notification.deleteMany({ organizationId: orgId }),
    Recall.deleteMany({ organizationId: orgId }),
    SalesOrder.deleteMany({ organizationId: orgId }),
    PurchaseOrder.deleteMany({ organizationId: orgId }),
    StockMovement.deleteMany({ organizationId: orgId }),
    Batch.deleteMany({ organizationId: orgId }),
    Inventory.deleteMany({ organizationId: orgId }),
    Product.deleteMany({ organizationId: orgId }),
    Customer.deleteMany({ organizationId: orgId }),
    Supplier.deleteMany({ organizationId: orgId }),
    Warehouse.deleteMany({ organizationId: orgId }),
    Category.deleteMany({ organizationId: orgId }),
    Membership.deleteMany({ organizationId: orgId }),
    User.deleteMany({ organizationId: orgId }),
    Organization.deleteOne({ _id: orgId }),
  ]);
};

export const seedNorthstarDemo = async ({ reset = false } = {}) => {
  assertDemoAllowed();
  if (reset) {
    await resetNorthstarDemo();
  }

  const existing = await Organization.findOne({ slug: DEMO_ORG_SLUG });
  if (existing) {
    return { alreadySeeded: true, organizationId: existing._id };
  }

  const org = await Organization.create({
    name: 'Northstar Distribution Group',
    slug: DEMO_ORG_SLUG,
    industry: 'Medical & Cold-Chain Distribution',
    email: 'operations@northstar.demo',
    phone: '+1-312-555-0190',
    address: {
      line1: '450 West Logistics Pkwy',
      city: 'Chicago',
      state: 'IL',
      country: 'United States',
      postalCode: '60607',
    },
    settings: {
      allowNegativeStock: false,
      defaultAllocationStrategy: 'FEFO',
      currency: 'USD',
      timezone: 'America/Chicago',
      dateFormat: 'YYYY-MM-DD',
      locale: 'en-US',
      lowStockAlertEnabled: true,
      lowStockThresholdDefault: 25,
      expiryAlertDays: 30,
      orderPrefixes: { purchaseOrder: 'PO-', salesOrder: 'SO-', transfer: 'TR-' },
    },
  });

  const passwordHash = await User.hashPassword(DEMO_PASSWORD);
  const users = [];
  for (const acc of DEMO_ACCOUNTS) {
    const user = await User.create({
      organizationId: org._id,
      name: acc.name,
      email: acc.email,
      passwordHash,
      role: acc.role,
      isEmailVerified: true,
    });
    await Membership.create({
      userId: user._id,
      organizationId: org._id,
      role: acc.role,
      permissions: DEFAULT_ROLE_PERMISSIONS[acc.role] || [],
      status: 'ACTIVE',
    });
    users.push(user);
  }

  const owner = users[0];
  org.ownerId = owner._id;
  await org.save();

  const [catDiag, catSterile, catPpe] = await Category.insertMany([
    { organizationId: org._id, name: 'Cold-Chain Diagnostics', slug: 'cold-chain-diagnostics', description: 'Temperature-sensitive test kits', createdBy: owner._id },
    { organizationId: org._id, name: 'Sterile Consumables', slug: 'sterile-consumables', description: 'Single-use clinical supplies', createdBy: owner._id },
    { organizationId: org._id, name: 'PPE & Safety', slug: 'ppe-and-safety', description: 'Protective equipment', createdBy: owner._id },
  ]);

  const [whChi, whEwr, whDfw] = await Warehouse.insertMany([
    { organizationId: org._id, name: 'Chicago Central Cold Hub', code: 'NS-CHI', city: 'Chicago', country: 'US', createdBy: owner._id },
    { organizationId: org._id, name: 'Newark East Port', code: 'NS-EWR', city: 'Newark', country: 'US', createdBy: owner._id },
    { organizationId: org._id, name: 'Dallas Regional Depot', code: 'NS-DFW', city: 'Dallas', country: 'US', createdBy: owner._id },
  ]);

  const [supMed, supApex] = await Supplier.insertMany([
    { organizationId: org._id, name: 'MedCore BioSystems', email: 'supply@medcore.demo', paymentTerms: 'NET_30', createdBy: owner._id },
    { organizationId: org._id, name: 'Apex Sterile Labs', email: 'orders@apexlabs.demo', paymentTerms: 'NET_45', createdBy: owner._id },
  ]);

  const [custMidwest, custLakeshore] = await Customer.insertMany([
    { organizationId: org._id, name: 'Midwest Regional Hospital', email: 'receiving@midwesthosp.demo', createdBy: owner._id },
    { organizationId: org._id, name: 'Lakeshore Clinic Network', email: 'procurement@lakeshore.demo', createdBy: owner._id },
  ]);

  const [pReagent, pSwab, pGloves, pVial] = await Product.insertMany([
    {
      organizationId: org._id,
      name: 'CryoTest PCR Reagent Kit',
      sku: 'NS-PCR-100',
      barcode: '8901000001012',
      category: catDiag.name,
      categoryId: catDiag._id,
      unitCost: 42,
      sellingPrice: 78,
      minStockLevel: 20,
      reorderLevel: 20,
      imageUrl: '/demo-products/pcr-reagent-kit.svg',
      createdBy: owner._id,
    },
    {
      organizationId: org._id,
      name: 'Sterile Transport Swab Pack (50ct)',
      sku: 'NS-SWB-200',
      barcode: '8901000002026',
      category: catSterile.name,
      categoryId: catSterile._id,
      unitCost: 14,
      sellingPrice: 28,
      minStockLevel: 40,
      reorderLevel: 40,
      imageUrl: '/demo-products/sterile-swab-pack.svg',
      createdBy: owner._id,
    },
    {
      organizationId: org._id,
      name: 'Nitrile Exam Gloves (Box 100)',
      sku: 'NS-GLV-300',
      barcode: '8901000003030',
      category: catPpe.name,
      categoryId: catPpe._id,
      unitCost: 9,
      sellingPrice: 19,
      minStockLevel: 50,
      reorderLevel: 50,
      imageUrl: '/demo-products/nitrile-gloves.svg',
      createdBy: owner._id,
    },
    {
      organizationId: org._id,
      name: 'Vacutainer Sample Vials (100ct)',
      sku: 'NS-VIL-400',
      barcode: '8901000004044',
      category: catSterile.name,
      categoryId: catSterile._id,
      unitCost: 22,
      sellingPrice: 44,
      minStockLevel: 30,
      reorderLevel: 30,
      imageUrl: '/demo-products/sample-vials.svg',
      createdBy: owner._id,
    },
  ]);

  const in10Days = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  const in180Days = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000);

  // Receive initial batches across warehouses via inventory.service (keeps ledger 100% in sync)
  await receiveStock({
    organizationId: org._id,
    productId: pReagent._id,
    warehouseId: whChi._id,
    supplierId: supMed._id,
    batchNumber: 'NS-LOT-PCR-01',
    expiryDate: in10Days,
    quantity: 15, // Intentionally below minStockLevel (20) for low-stock & near-expiry alerts!
    unitCost: 42,
    performedBy: owner._id,
  });

  await receiveStock({
    organizationId: org._id,
    productId: pSwab._id,
    warehouseId: whChi._id,
    supplierId: supApex._id,
    batchNumber: 'NS-LOT-SWB-01',
    expiryDate: in180Days,
    quantity: 120,
    unitCost: 14,
    performedBy: owner._id,
  });

  await receiveStock({
    organizationId: org._id,
    productId: pGloves._id,
    warehouseId: whEwr._id,
    supplierId: supApex._id,
    batchNumber: 'NS-LOT-GLV-01',
    expiryDate: in180Days,
    quantity: 25, // Intentionally below minStockLevel (50)
    unitCost: 9,
    performedBy: owner._id,
  });

  const vialRec = await receiveStock({
    organizationId: org._id,
    productId: pVial._id,
    warehouseId: whDfw._id,
    supplierId: supMed._id,
    batchNumber: 'NS-LOT-VIL-01',
    expiryDate: in180Days,
    quantity: 40,
    unitCost: 22,
    performedBy: owner._id,
  });

  // Purchase Order workflow (Received PO + Pending Submitted PO)
  const po1 = await PurchaseOrder.create({
    organizationId: org._id,
    orderNumber: 'PO-00001',
    supplierId: supMed._id,
    warehouseId: whChi._id,
    status: 'RECEIVED',
    items: [{ productId: pReagent._id, quantity: 30, receivedQty: 30, unitPrice: 42 }],
    totalAmount: 30 * 42,
    createdBy: owner._id,
    approvedBy: owner._id,
  });
  await receiveStock({
    organizationId: org._id,
    productId: pReagent._id,
    warehouseId: whChi._id,
    supplierId: supMed._id,
    purchaseOrderId: po1._id,
    batchNumber: 'NS-LOT-PCR-02',
    expiryDate: in180Days,
    quantity: 30,
    unitCost: 42,
    referenceType: 'PURCHASE_ORDER',
    referenceId: po1._id,
    referenceNumber: po1.orderNumber,
    performedBy: owner._id,
  });

  await PurchaseOrder.create({
    organizationId: org._id,
    orderNumber: 'PO-00002',
    supplierId: supApex._id,
    warehouseId: whEwr._id,
    status: 'SUBMITTED',
    items: [{ productId: pGloves._id, quantity: 80, receivedQty: 0, unitPrice: 9 }],
    totalAmount: 80 * 9,
    createdBy: owner._id,
  });

  // Sales Order workflow (Fulfilled SO + Confirmed Reserved SO)
  const so1 = await SalesOrder.create({
    organizationId: org._id,
    orderNumber: 'SO-00001',
    customerId: custMidwest._id,
    warehouseId: whChi._id,
    status: 'FULFILLED',
    items: [{ productId: pSwab._id, quantity: 20, reservedQty: 0, shippedQty: 20, unitPrice: 28 }],
    totalAmount: 20 * 28,
    createdBy: owner._id,
  });
  await dispatchStock({
    organizationId: org._id,
    productId: pSwab._id,
    warehouseId: whChi._id,
    quantity: 20,
    referenceType: 'SALES_ORDER',
    referenceId: so1._id,
    referenceNumber: so1.orderNumber,
    performedBy: owner._id,
  });

  const soPending = await SalesOrder.create({
    organizationId: org._id,
    orderNumber: 'SO-00002',
    customerId: custLakeshore._id,
    warehouseId: whChi._id,
    status: 'CONFIRMED',
    items: [{ productId: pReagent._id, quantity: 5, reservedQty: 5, shippedQty: 0, unitPrice: 78 }],
    totalAmount: 5 * 78,
    createdBy: owner._id,
  });
  await reserveStock({
    organizationId: org._id,
    productId: pReagent._id,
    warehouseId: whChi._id,
    quantity: 5,
    referenceType: 'SALES_ORDER',
    referenceId: soPending._id,
    referenceNumber: soPending.orderNumber,
    performedBy: owner._id,
  });

  // Active Recall scenario on Dallas Vial batch
  const recall = await Recall.create({
    organizationId: org._id,
    recallNumber: 'RCL-00001',
    title: 'Vial Cap Seal Advisory',
    reason: 'Supplier QA advisory on lot NS-LOT-VIL-01',
    severity: 'HIGH',
    status: 'ACTIVE',
    productId: pVial._id,
    batchId: vialRec.batch._id,
    affectedWarehouses: [whDfw._id],
    quarantinedQty: 40,
    dispatchedQty: 0,
    initiatedBy: owner._id,
    activatedAt: new Date(),
  });
  await quarantineBatchStock({
    organizationId: org._id,
    batchId: vialRec.batch._id,
    recallId: recall._id,
    reason: recall.reason,
    performedBy: owner._id,
  });

  await Notification.create({
    organizationId: org._id,
    recipientUserId: owner._id,
    eventType: 'recall.activated',
    title: 'Recall Activated: RCL-00001',
    message: '40 units of Vacutainer Sample Vials (NS-LOT-VIL-01) quarantined at Dallas Depot.',
    resourceType: 'Recall',
    resourceId: recall._id,
    severity: 'CRITICAL',
  });

  await AuditLog.create({
    organizationId: org._id,
    actorId: owner._id,
    action: 'DEMO_DATASET_SEEDED',
    entityType: 'Organization',
    entityId: org._id,
    metadata: { organizationName: org.name },
  });

  return {
    alreadySeeded: false,
    organizationId: org._id,
    organizationName: org.name,
    demoAccounts: DEMO_ACCOUNTS.map((a) => ({ email: a.email, role: a.role })),
  };
};

const isCli = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isCli) {
  const reset = process.argv.includes('--reset');
  connectDB(env.mongodbUri)
    .then(() => seedNorthstarDemo({ reset }))
    .then((res) => {
      console.log(JSON.stringify({ status: 'ok', ...res }, null, 2));
      return mongoose.connection.close();
    })
    .catch((err) => {
      console.error('Demo seed failed:', err);
      process.exit(1);
    });
}
