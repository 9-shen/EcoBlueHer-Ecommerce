import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORE_LIB_MODULES,
  extractSchemaRelations,
  filterSchemaTables,
  generatePostgresSql,
  generatePrismaSchema,
  getTableConnections,
  PROJECT_ROUTES,
  SCHEMA_ENUMS,
  SCHEMA_TABLES,
  SYSTEM_WORKFLOWS,
} from './dev-schema';

test('every foreign key in SCHEMA_TABLES references an existing table and column', () => {
  const tableMap = new Map(SCHEMA_TABLES.map((t) => [t.name, t]));
  const relations = extractSchemaRelations(SCHEMA_TABLES);

  assert.ok(SCHEMA_TABLES.length >= 24, 'Expected full relational schema coverage incl. category_mlm_rules');
  assert.ok(relations.length >= 20, 'Expected comprehensive FK relation coverage');

  for (const rel of relations) {
    const target = tableMap.get(rel.toTable);
    assert.ok(target, `Missing target table "${rel.toTable}" referenced by ${rel.fromTable}.${rel.fromColumn}`);
    const targetCol = target.columns.find((c) => c.name === rel.toColumn);
    assert.ok(
      targetCol,
      `Missing target column "${rel.toTable}.${rel.toColumn}" referenced by ${rel.fromTable}.${rel.fromColumn}`
    );
  }
});

test('filterSchemaTables and getTableConnections filter accurately and surface incoming/outgoing edges', () => {
  const catalogTables = filterSchemaTables(SCHEMA_TABLES, { domain: 'catalog' });
  assert.ok(catalogTables.every((t) => t.domain === 'catalog'));
  assert.ok(catalogTables.some((t) => t.name === 'product_variations'));

  const swatchSearch = filterSchemaTables(SCHEMA_TABLES, { search: 'swatches' });
  assert.ok(swatchSearch.some((t) => t.name === 'product_attributes'));

  const relations = extractSchemaRelations(SCHEMA_TABLES);
  const usersConn = getTableConnections('users', relations);
  assert.ok(usersConn.outgoing.some((r) => r.selfReferencing && r.fromColumn === 'sponsor_id'));
  assert.ok(usersConn.incoming.some((r) => r.fromTable === 'orders' && r.fromColumn === 'user_id'));
  assert.ok(usersConn.incoming.some((r) => r.fromTable === 'payout_requests'));

  const categoriesConn = getTableConnections('categories', relations);
  assert.ok(
    categoriesConn.incoming.some((r) => r.fromTable === 'category_mlm_rules' && r.fromColumn === 'category_id'),
    'category_mlm_rules.category_id should reference categories.id'
  );
  assert.ok(
    categoriesConn.incoming.some((r) => r.fromTable === 'commission_records' && r.fromColumn === 'category_id'),
    'commission_records.category_id should reference categories.id'
  );
});

test('generatePostgresSql and generatePrismaSchema emit valid DDL covering all tables, new columns, and enums', () => {
  const sql = generatePostgresSql(SCHEMA_TABLES, SCHEMA_ENUMS);
  const prisma = generatePrismaSchema(SCHEMA_TABLES, SCHEMA_ENUMS);

  for (const en of SCHEMA_ENUMS) {
    assert.ok(sql.includes(`CREATE TYPE ${en.name} AS ENUM`), `SQL missing enum ${en.name}`);
  }
  for (const table of SCHEMA_TABLES) {
    assert.ok(sql.includes(`CREATE TABLE ${table.name} (`), `SQL missing table ${table.name}`);
    assert.ok(prisma.includes(`@@map("${table.name}")`), `Prisma missing model mapping for ${table.name}`);
  }
  assert.ok(sql.includes('PRIMARY KEY (product_id, category_id)'), 'Composite PK missing in SQL');
  assert.ok(prisma.includes('@@id([productId, categoryId])'), 'Composite PK missing in Prisma');
  assert.ok(sql.includes('REFERENCES users(id) ON DELETE SET NULL'));
  assert.ok(prisma.includes('@relation(fields: [sponsorId], references: [id], onDelete: SetNull)'));

  // Verify recent schema additions appear in SQL & Prisma DDL
  for (const expectedCol of [
    'program_balances',
    'affiliate_commission_type',
    'wallet_source_breakdown',
    'storefront_theme',
    'shop_mega_menu',
    'display_mode',
    'free_shipping_by_qty_enabled',
    'affiliate_default_commission_type',
  ]) {
    assert.ok(sql.includes(expectedCol), `SQL missing column ${expectedCol}`);
  }
  assert.ok(sql.includes('CREATE TABLE category_mlm_rules ('), 'SQL missing category_mlm_rules');
  assert.ok(prisma.includes('model CategoryMlmRules {'), 'Prisma missing CategoryMlmRules model');
});

test('routes, modules, and workflows stay synchronized with recent features and Referral Program terminology', () => {
  const routePaths = new Set(PROJECT_ROUTES.map((r) => r.path));
  for (const requiredRoute of [
    '/api/shop/products',
    '/api/health',
    '/admin/orders/[id]',
    '/admin/orders/new',
    '/admin/affiliate-payouts',
    '/admin/mlm-payouts',
    '/admin/cashback-payouts',
    '/account/orders/[id]',
    '/about',
    '/contact',
    '/login',
    '/register',
  ]) {
    assert.ok(routePaths.has(requiredRoute), `PROJECT_ROUTES missing ${requiredRoute}`);
  }

  const moduleFiles = new Set(CORE_LIB_MODULES.map((m) => m.file));
  for (const requiredMod of [
    'lib/payout-balances.ts',
    'lib/admin-order-edit.ts',
    'lib/shop-catalog-query.ts',
    'lib/storefront-theme.ts',
    'lib/mega-menu.ts',
    'lib/referral-upline.ts',
  ]) {
    assert.ok(moduleFiles.has(requiredMod), `CORE_LIB_MODULES missing ${requiredMod}`);
  }

  // Ensure outdated "Referral Network" phrasing is replaced consistently with "Referral Program"
  const serialized = JSON.stringify({ SCHEMA_TABLES, SYSTEM_WORKFLOWS, PROJECT_ROUTES });
  assert.equal(
    serialized.includes('Referral Network'),
    false,
    'Found stale "Referral Network" label; use "Referral Program" consistently'
  );
});

