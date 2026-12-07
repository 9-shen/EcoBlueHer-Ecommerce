import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractSchemaRelations,
  filterSchemaTables,
  generatePostgresSql,
  generatePrismaSchema,
  getTableConnections,
  SCHEMA_ENUMS,
  SCHEMA_TABLES,
} from './dev-schema';

test('every foreign key in SCHEMA_TABLES references an existing table and column', () => {
  const tableMap = new Map(SCHEMA_TABLES.map((t) => [t.name, t]));
  const relations = extractSchemaRelations(SCHEMA_TABLES);

  assert.ok(SCHEMA_TABLES.length >= 20, 'Expected full relational schema coverage');
  assert.ok(relations.length >= 18, 'Expected comprehensive FK relation coverage');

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
});

test('generatePostgresSql and generatePrismaSchema emit valid DDL covering all tables and enums', () => {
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
});
