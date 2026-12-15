export type SchemaDomainId =
  | 'identity'
  | 'catalog'
  | 'orders'
  | 'growth'
  | 'finance'
  | 'cms';

export interface SchemaDomainMeta {
  id: SchemaDomainId;
  label: string;
  description: string;
  accentClass: string;
  dotColor: string;
}

export interface SchemaColumn {
  name: string;
  sqlType: string;
  tsType: string;
  prismaType: string;
  primaryKey?: boolean;
  unique?: boolean;
  nullable?: boolean;
  defaultValue?: string;
  references?: {
    table: string;
    column: string;
    cardinality: '1:1' | 'N:1';
    onDelete: 'CASCADE' | 'SET NULL' | 'RESTRICT';
    label: string;
  };
  description: string;
}

export interface SchemaTable {
  name: string;
  displayName: string;
  domain: SchemaDomainId;
  tsInterface: string;
  storageKey?: string;
  liveCountKey?:
    | 'users'
    | 'addresses'
    | 'payoutPreferences'
    | 'categories'
    | 'products'
    | 'productCategories'
    | 'productAttributes'
    | 'productVariations'
    | 'coupons'
    | 'orders'
    | 'orderItems'
    | 'orderNotes'
    | 'affiliateLinks'
    | 'mlmLevels'
    | 'categoryMlmRules'
    | 'commissions'
    | 'walletTransactions'
    | 'payoutRequests'
    | 'paymentGateways'
    | 'slides'
    | 'homepageBlocks'
    | 'pages'
    | 'contactMessages'
    | 'settings';
  summary: string;
  indexes: string[];
  columns: SchemaColumn[];
}

export interface SchemaEnum {
  name: string;
  tsType: string;
  domain: SchemaDomainId;
  values: string[];
  description: string;
}

export interface SchemaRelation {
  id: string;
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  cardinality: '1:1' | 'N:1';
  onDelete: 'CASCADE' | 'SET NULL' | 'RESTRICT';
  label: string;
  selfReferencing: boolean;
}

export interface SystemWorkflow {
  id: string;
  title: string;
  category: string;
  summary: string;
  modules: string[];
  tablesTouched: string[];
  steps: Array<{
    title: string;
    detail: string;
  }>;
  rules: string[];
}

export interface ProjectRouteEntry {
  path: string;
  area: 'Storefront' | 'Customer Portal' | 'Admin Back Office' | 'API Endpoint';
  method?: string;
  purpose: string;
  keyTables: string[];
}

export interface CoreModuleEntry {
  file: string;
  domain: string;
  purpose: string;
  hasUnitTests: boolean;
}

export const SCHEMA_DOMAINS: SchemaDomainMeta[] = [
  {
    id: 'identity',
    label: 'Identity & Access',
    description: 'Users, RBAC roles, shipping addresses, and saved payout destinations.',
    accentClass: 'text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800',
    dotColor: '#0F766E',
  },
  {
    id: 'catalog',
    label: 'Catalog & Variants',
    description: 'Hierarchical categories, simple & variable products, color swatches, and SKU variations.',
    accentClass: 'text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800',
    dotColor: '#0284C7',
  },
  {
    id: 'orders',
    label: 'Orders & Checkout',
    description: 'Retail & wholesale orders, line items, coupons, order notes, and fulfillment states.',
    accentClass: 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
    dotColor: '#D97706',
  },
  {
    id: 'growth',
    label: 'Affiliate & Referral',
    description: 'Tracking links, multi-tier Referral Program rules (global, category & wholesale), and commission ledger.',
    accentClass: 'text-indigo-800 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800',
    dotColor: '#4F46E5',
  },
  {
    id: 'finance',
    label: 'Wallet & Payouts',
    description: 'Per-program payout buckets, combined Shop with Wallet ledger, withdrawal requests, and checkout gateways.',
    accentClass: 'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
    dotColor: '#059669',
  },
  {
    id: 'cms',
    label: 'CMS & Configuration',
    description: 'Homepage builder blocks, storefront theme & product card styles, Shop mega menu, hero slides, static pages, inquiries, and global store settings.',
    accentClass: 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700',
    dotColor: '#475569',
  },
];

export const SCHEMA_ENUMS: SchemaEnum[] = [
  {
    name: 'user_role',
    tsType: 'UserRole',
    domain: 'identity',
    values: ['super_admin', 'manager', 'support', 'customer'],
    description: 'Role-based access control levels separating Back Office operators from customers.',
  },
  {
    name: 'affiliate_status',
    tsType: 'AffiliateStatus',
    domain: 'growth',
    values: ['none', 'pending', 'approved', 'suspended'],
    description: 'Approval lifecycle for a customer’s affiliate partner privileges.',
  },
  {
    name: 'product_type',
    tsType: 'ProductType',
    domain: 'catalog',
    values: ['simple', 'variable'],
    description: 'Determines whether inventory & pricing live on the parent product or child variations.',
  },
  {
    name: 'attribute_display_type',
    tsType: 'ProductAttributeDisplayType',
    domain: 'catalog',
    values: ['color', 'size', 'select'],
    description: 'Controls storefront selector UI (hex color swatches, size grid buttons, or select chips).',
  },
  {
    name: 'order_status',
    tsType: 'OrderStatus',
    domain: 'orders',
    values: [
      'pending_payment',
      'awaiting_wire',
      'processing',
      'on_hold',
      'shipped',
      'delivered',
      'completed',
      'cancelled',
      'refunded',
      'failed',
    ],
    description: 'Full fulfillment state machine driving commission approval, cashback credit, and reversals.',
  },
  {
    name: 'payment_method',
    tsType: 'PaymentMethod',
    domain: 'finance',
    values: ['cod', 'wire', 'paypal', 'youcan_pay', 'wallet'],
    description: 'Supported Moroccan and international checkout payment gateways plus internal wallet pay.',
  },
  {
    name: 'payment_status',
    tsType: 'PaymentStatus',
    domain: 'finance',
    values: ['pending', 'awaiting_wire', 'paid', 'failed', 'refunded'],
    description: 'Payment settlement state associated with an order.',
  },
  {
    name: 'commission_policy',
    tsType: 'CommissionProgramPolicy',
    domain: 'growth',
    values: ['stack', 'affiliate_priority', 'mlm_only', 'affiliate_only'],
    description: 'Store-wide conflict resolution rule when an order qualifies for both Affiliate and Referral Program tiers.',
  },
  {
    name: 'commission_value_type',
    tsType: 'CommissionValueType',
    domain: 'growth',
    values: ['percentage', 'fixed'],
    description: 'Calculation basis (% of net eligible subtotal vs fixed MAD per unit/order) for Affiliate, Referral tiers, Cashback, and Coupons.',
  },
  {
    name: 'commission_status',
    tsType: 'CommissionStatus',
    domain: 'growth',
    values: ['pending', 'approved', 'paid', 'reversed'],
    description: 'Commission maturity lifecycle from order creation through delivery approval or refund reversal.',
  },
  {
    name: 'payout_source',
    tsType: 'PayoutSource',
    domain: 'finance',
    values: ['affiliate', 'mlm', 'cashback'],
    description: 'Identifies which isolated earning program bucket (Affiliate, Referral Program, or Cashback) funds a withdrawal request.',
  },
  {
    name: 'payout_status',
    tsType: 'PayoutStatus',
    domain: 'finance',
    values: ['pending', 'requested', 'approved', 'paid', 'declined', 'rejected'],
    description: 'Admin payout review workflow supporting automatic per-program bucket refunds when declined.',
  },
  {
    name: 'payout_method',
    tsType: 'PayoutMethod',
    domain: 'finance',
    values: ['paypal', 'wire_transfer', 'bank_transfer', 'custom', 'wallet_credit'],
    description: 'Settlement rail used to disburse partner or cashback withdrawals.',
  },
  {
    name: 'currency_code',
    tsType: 'CurrencyCode',
    domain: 'finance',
    values: ['MAD', 'EUR', 'USD'],
    description: 'Base accounting currency (MAD) and live-converted storefront/admin display currencies.',
  },
  {
    name: 'homepage_block_type',
    tsType: 'HomepageBlockType',
    domain: 'cms',
    values: [
      'hero_slider',
      'categories_carousel',
      'flash_sales',
      'category_showcase',
      'featured_products',
      'craft_story',
      'growth_program',
    ],
    description: 'Modular storefront homepage section types configured via CMS & Appearance.',
  },
  {
    name: 'storefront_display_mode',
    tsType: 'StorefrontDisplayMode',
    domain: 'cms',
    values: ['grid', 'carousel'],
    description: 'Product showcase layout mode configurable globally and per homepage block in CMS.',
  },
  {
    name: 'storefront_card_style',
    tsType: 'StorefrontCardStyle',
    domain: 'cms',
    values: ['commerce_dual', 'classic_minimal'],
    description: 'Storefront product card aesthetic: green dual-CTA Buy Now + Add to Cart card vs classic editorial card.',
  },
  {
    name: 'storefront_card_radius',
    tsType: 'StorefrontCardRadius',
    domain: 'cms',
    values: ['sharp', 'rounded', 'soft'],
    description: 'Corner radius preset applied to storefront product cards in CMS Theme Designer.',
  },
  {
    name: 'storefront_image_aspect',
    tsType: 'StorefrontImageAspect',
    domain: 'cms',
    values: ['square', 'landscape', 'portrait'],
    description: 'Image aspect ratio preset applied to storefront product card thumbnails.',
  },
];

export const SCHEMA_TABLES: SchemaTable[] = [
  {
    name: 'users',
    displayName: 'Users & Partners',
    domain: 'identity',
    tsInterface: 'User',
    storageKey: 'daratlas_state_v1.users',
    liveCountKey: 'users',
    summary:
      'Core account directory storing admins, customers, affiliate partners (% or fixed MAD/unit), Referral Program hierarchy via self-referencing sponsor_id, isolated per-program payout balances, and combined Shop with Wallet balance.',
    indexes: ['idx_users_email (UNIQUE)', 'idx_users_referral_code (UNIQUE)', 'idx_users_sponsor_id', 'idx_users_role_status'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Unique user identifier (e.g. u-admin, u-nadia).' },
      { name: 'name', sqlType: 'VARCHAR(160)', tsType: 'string', prismaType: 'String', description: 'Customer or operator full name.' },
      { name: 'email', sqlType: 'VARCHAR(255)', tsType: 'string', prismaType: 'String', unique: true, description: 'Unique login email address (lowercased).' },
      { name: 'password_hash', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Password credential (redacted from all API/SSR payloads).' },
      { name: 'phone', sqlType: 'VARCHAR(40)', tsType: 'string', prismaType: 'String', description: 'Contact phone number for delivery & support.' },
      { name: 'role', sqlType: 'user_role', tsType: 'UserRole', prismaType: 'UserRole', defaultValue: "'customer'", description: 'RBAC role controlling access to Admin Back Office.' },
      { name: 'status', sqlType: 'VARCHAR(20)', tsType: "'active' | 'suspended'", prismaType: 'String', defaultValue: "'active'", description: 'Account active/suspended state (last active Super Admin protected).' },
      { name: 'referral_code', sqlType: 'VARCHAR(40)', tsType: 'string', prismaType: 'String', unique: true, description: 'Shareable affiliate & Referral Program attribution code (e.g. AFF-NADIA).' },
      {
        name: 'sponsor_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string | null',
        prismaType: 'String?',
        nullable: true,
        references: {
          table: 'users',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'SET NULL',
          label: 'Direct upline referral sponsor (self-referencing tree)',
        },
        description: 'Direct upline sponsor forming the multi-tier Referral Program hierarchy (cycle-checked, shown in Upline table column).',
      },
      { name: 'affiliate_status', sqlType: 'affiliate_status', tsType: 'AffiliateStatus', prismaType: 'AffiliateStatus', defaultValue: "'none'", description: 'Affiliate partner approval status.' },
      { name: 'affiliate_commission_override', sqlType: 'DECIMAL(10,2)', tsType: 'number | undefined', prismaType: 'Decimal?', nullable: true, description: 'Optional per-partner override (% or fixed MAD/unit depending on affiliate_commission_type).' },
      { name: 'affiliate_commission_type', sqlType: 'commission_value_type', tsType: 'CommissionValueType | undefined', prismaType: 'CommissionValueType?', nullable: true, defaultValue: "'percentage'", description: 'Per-partner affiliate commission basis: percentage (%) or fixed (MAD per unit).' },
      { name: 'wallet_balance', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0.00', description: 'Combined Shop with Wallet balance in MAD (pools Affiliate + Referral + Cashback + Store Credit).' },
      { name: 'program_balances', sqlType: 'JSONB', tsType: 'ProgramWalletBalances | undefined', prismaType: 'Json?', nullable: true, description: 'Isolated withdrawable balances per program { affiliate, mlm, cashback } synced with wallet_balance.' },
      { name: 'created_at', sqlType: 'TIMESTAMPTZ', tsType: 'string', prismaType: 'DateTime', defaultValue: 'NOW()', description: 'Account registration timestamp (ISO-8601).' },
    ],
  },
  {
    name: 'user_addresses',
    displayName: 'User Addresses',
    domain: 'identity',
    tsInterface: 'Address',
    storageKey: 'users[].addresses',
    liveCountKey: 'addresses',
    summary: 'Saved customer shipping addresses reused across retail and wholesale checkout.',
    indexes: ['idx_user_addresses_user_id'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Address record ID.' },
      {
        name: 'user_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        references: {
          table: 'users',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Owning customer account',
        },
        description: 'Owner user foreign key.',
      },
      { name: 'label', sqlType: 'VARCHAR(60)', tsType: 'string', prismaType: 'String', description: 'Friendly label (e.g. Home, Studio, Primary).' },
      { name: 'full_name', sqlType: 'VARCHAR(160)', tsType: 'string', prismaType: 'String', description: 'Recipient full name.' },
      { name: 'phone', sqlType: 'VARCHAR(40)', tsType: 'string', prismaType: 'String', description: 'Delivery recipient phone.' },
      { name: 'country', sqlType: 'VARCHAR(80)', tsType: 'string', prismaType: 'String', description: 'Destination country (default Morocco).' },
      { name: 'city', sqlType: 'VARCHAR(80)', tsType: 'string', prismaType: 'String', description: 'Destination city.' },
      { name: 'line1', sqlType: 'VARCHAR(255)', tsType: 'string', prismaType: 'String', description: 'Street address line 1.' },
      { name: 'line2', sqlType: 'VARCHAR(255)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Optional apartment, floor, or suite.' },
      { name: 'postal_code', sqlType: 'VARCHAR(24)', tsType: 'string', prismaType: 'String', description: 'Postal / ZIP code.' },
    ],
  },
  {
    name: 'user_payout_preferences',
    displayName: 'Payout Preferences',
    domain: 'identity',
    tsInterface: 'PayoutPreference',
    storageKey: 'users[].payoutPreference',
    liveCountKey: 'payoutPreferences',
    summary: 'Default withdrawal destination per user (PayPal email, Bank Wire IBAN/RIB + SWIFT, or custom method).',
    indexes: ['idx_payout_pref_user_id (UNIQUE)'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Preference record ID.' },
      {
        name: 'user_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        unique: true,
        references: {
          table: 'users',
          column: 'id',
          cardinality: '1:1',
          onDelete: 'CASCADE',
          label: 'One default payout destination per partner',
        },
        description: 'Unique FK to users.id (1:1).',
      },
      { name: 'method', sqlType: 'VARCHAR(32)', tsType: 'PreferredPayoutMethodType', prismaType: 'String', description: 'Preferred payout rail: paypal | wire_transfer | custom.' },
      { name: 'paypal_email', sqlType: 'VARCHAR(255)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'PayPal account email when method = paypal.' },
      { name: 'bank_name', sqlType: 'VARCHAR(120)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Receiving bank institution name.' },
      { name: 'account_holder', sqlType: 'VARCHAR(160)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Beneficiary bank account holder name.' },
      { name: 'iban_or_rib', sqlType: 'VARCHAR(64)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Moroccan 24-digit RIB or international IBAN.' },
      { name: 'swift_code', sqlType: 'VARCHAR(24)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Optional BIC/SWIFT routing code.' },
      { name: 'custom_method_name', sqlType: 'VARCHAR(80)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Custom withdrawal rail name (e.g. CashPlus, Wise).' },
      { name: 'custom_details', sqlType: 'TEXT', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Custom transfer instructions or handle.' },
      { name: 'updated_at', sqlType: 'TIMESTAMPTZ', tsType: 'string | undefined', prismaType: 'DateTime?', nullable: true, description: 'Last preference update timestamp.' },
    ],
  },
  {
    name: 'categories',
    displayName: 'Categories (Tree)',
    domain: 'catalog',
    tsInterface: 'Category',
    storageKey: 'daratlas_state_v1.categories',
    liveCountKey: 'categories',
    summary: 'Nested multi-level category taxonomy with SEO metadata, featured imagery, and a protected Default fallback category.',
    indexes: ['idx_categories_slug (UNIQUE)', 'idx_categories_parent_id', 'idx_categories_sort_visible'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Category ID (cat-default is protected from deletion).' },
      {
        name: 'parent_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string | null',
        prismaType: 'String?',
        nullable: true,
        references: {
          table: 'categories',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'SET NULL',
          label: 'Parent category for nested breadcrumbs & descendant filtering',
        },
        description: 'Self-referencing parent category ID (null for root categories).',
      },
      { name: 'name', sqlType: 'VARCHAR(160)', tsType: 'string', prismaType: 'String', description: 'Display category title.' },
      { name: 'slug', sqlType: 'VARCHAR(160)', tsType: 'string', prismaType: 'String', unique: true, description: 'URL-safe slug used in /shop?category=<slug>.' },
      { name: 'description', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Category editorial description.' },
      { name: 'featured_image', sqlType: 'TEXT', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Optional thumbnail for carousels and collection headers.' },
      { name: 'meta_title', sqlType: 'VARCHAR(160)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Custom SEO <title> override.' },
      { name: 'meta_description', sqlType: 'VARCHAR(320)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Custom SEO meta description override.' },
      { name: 'sort_order', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '0', description: 'Explicit display ordering weight.' },
      { name: 'visible', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Whether category appears in public storefront navigation.' },
      { name: 'is_default', sqlType: 'BOOLEAN', tsType: 'boolean | undefined', prismaType: 'Boolean', defaultValue: 'FALSE', description: 'System fallback flag receiving orphaned products on deletion.' },
    ],
  },
  {
    name: 'products',
    displayName: 'Products',
    domain: 'catalog',
    tsInterface: 'Product',
    storageKey: 'daratlas_state_v1.products',
    liveCountKey: 'products',
    summary:
      'Master catalog supporting both simple and variable products, retail/sale/wholesale pricing, stock thresholds, and per-product affiliate/referral rules.',
    indexes: ['idx_products_slug (UNIQUE)', 'idx_products_sku (UNIQUE)', 'idx_products_status_featured'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Product ID (e.g. prod-linen-tunic).' },
      { name: 'product_type', sqlType: 'product_type', tsType: 'ProductType', prismaType: 'ProductType', defaultValue: "'simple'", description: 'Simple single-SKU product vs multi-attribute variable product.' },
      { name: 'title', sqlType: 'VARCHAR(200)', tsType: 'string', prismaType: 'String', description: 'Product display title.' },
      { name: 'slug', sqlType: 'VARCHAR(200)', tsType: 'string', prismaType: 'String', unique: true, description: 'Unique storefront URL slug (/product/[slug]).' },
      { name: 'short_description', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Brief catalog card and PDP summary.' },
      { name: 'long_description', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Markdown-formatted story & craftsmanship details.' },
      { name: 'sku', sqlType: 'VARCHAR(80)', tsType: 'string', prismaType: 'String', unique: true, description: 'Parent/base stock-keeping unit.' },
      { name: 'regular_price', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', description: 'Base retail price in MAD (synced to cheapest variation when variable).' },
      { name: 'sale_price', sqlType: 'DECIMAL(12,2)', tsType: 'number | null', prismaType: 'Decimal?', nullable: true, description: 'Optional promotional sale price in MAD.' },
      { name: 'wholesale_price', sqlType: 'DECIMAL(12,2)', tsType: 'number | null', prismaType: 'Decimal?', nullable: true, description: 'Optional B2B wholesale unit price in MAD.' },
      { name: 'wholesale_min_qty', sqlType: 'INTEGER', tsType: 'number | undefined', prismaType: 'Int?', nullable: true, description: 'Optional per-item wholesale minimum quantity hint.' },
      { name: 'stock_qty', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '0', description: 'Available inventory (sum of enabled variation stocks for variable products).' },
      { name: 'low_stock_threshold', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '3', description: 'Alert threshold triggering Admin low-stock warnings and PDP urgency.' },
      { name: 'featured_image', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Primary product hero photo path or safe image URL.' },
      { name: 'gallery_images', sqlType: 'JSONB', tsType: 'string[]', prismaType: 'Json', defaultValue: "'[]'", description: 'Ordered array of up to 3 product gallery photos.' },
      { name: 'tags', sqlType: 'JSONB', tsType: 'string[]', prismaType: 'Json', defaultValue: "'[]'", description: 'Searchable merchandising tags.' },
      { name: 'weight_kg', sqlType: 'DECIMAL(8,3)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Shipping weight in kilograms.' },
      { name: 'dimensions', sqlType: 'VARCHAR(80)', tsType: 'string', prismaType: 'String', description: 'Physical dimensions specification string.' },
      { name: 'status', sqlType: 'VARCHAR(20)', tsType: "'draft' | 'published' | 'private'", prismaType: 'String', defaultValue: "'published'", description: 'Storefront publication visibility.' },
      { name: 'affiliate_commission_override', sqlType: 'DECIMAL(10,2)', tsType: 'number | null', prismaType: 'Decimal?', nullable: true, description: 'Optional per-product affiliate % or fixed MAD/unit commission override.' },
      { name: 'affiliate_commission_type', sqlType: 'commission_value_type', tsType: 'CommissionValueType', prismaType: 'CommissionValueType', defaultValue: "'percentage'", description: 'Whether override is percentage (%) or fixed MAD per unit.' },
      { name: 'mlm_excluded', sqlType: 'BOOLEAN', tsType: 'boolean | undefined', prismaType: 'Boolean', defaultValue: 'FALSE', description: 'Excludes this product’s subtotal from Referral Program commissions.' },
      { name: 'featured', sqlType: 'BOOLEAN', tsType: 'boolean | undefined', prismaType: 'Boolean', defaultValue: 'FALSE', description: 'Pins item to Featured Products homepage block.' },
      { name: 'created_at', sqlType: 'TIMESTAMPTZ', tsType: 'string', prismaType: 'DateTime', defaultValue: 'NOW()', description: 'Product creation timestamp.' },
    ],
  },
  {
    name: 'product_categories',
    displayName: 'Product ↔ Categories',
    domain: 'catalog',
    tsInterface: 'Product.categoryIds[]',
    storageKey: 'products[].categoryIds',
    liveCountKey: 'productCategories',
    summary: 'Many-to-many junction table linking each product to one or more categories.',
    indexes: ['pk_product_categories (product_id, category_id)', 'idx_product_categories_category_id'],
    columns: [
      {
        name: 'product_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        primaryKey: true,
        references: {
          table: 'products',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Product assigned to category',
        },
        description: 'FK to products.id.',
      },
      {
        name: 'category_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        primaryKey: true,
        references: {
          table: 'categories',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Assigned category',
        },
        description: 'FK to categories.id.',
      },
    ],
  },
  {
    name: 'product_attributes',
    displayName: 'Product Attributes',
    domain: 'catalog',
    tsInterface: 'ProductAttribute',
    storageKey: 'products[].attributes',
    liveCountKey: 'productAttributes',
    summary: 'Configurable option axes (Color, Size, Glaze Finish, Height) with display styles and custom hex color swatch maps.',
    indexes: ['idx_product_attributes_product_id'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Attribute definition ID.' },
      {
        name: 'product_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        references: {
          table: 'products',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Parent variable product',
        },
        description: 'Parent product foreign key.',
      },
      { name: 'name', sqlType: 'VARCHAR(80)', tsType: 'string', prismaType: 'String', description: 'Attribute axis name (e.g. Color, Size, Glaze Finish).' },
      { name: 'values', sqlType: 'JSONB', tsType: 'string[]', prismaType: 'Json', description: 'Ordered list of option values (e.g. ["XS","S","M","L","XL"]).' },
      { name: 'used_for_variations', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Whether this axis participates in variation Cartesian generation.' },
      { name: 'display_type', sqlType: 'attribute_display_type', tsType: 'ProductAttributeDisplayType', prismaType: 'AttributeDisplayType', defaultValue: "'select'", description: 'Visual selector mode: color swatches, size buttons, or select chips.' },
      { name: 'swatches', sqlType: 'JSONB', tsType: 'Record<string, string>', prismaType: 'Json?', nullable: true, description: 'Custom value -> #RRGGBB hex color overrides for color display type.' },
    ],
  },
  {
    name: 'product_variations',
    displayName: 'Product Variations',
    domain: 'catalog',
    tsInterface: 'ProductVariation',
    storageKey: 'products[].variations',
    liveCountKey: 'productVariations',
    summary: 'Concrete sellable SKU variants (Color × Size) with independent retail, sale, wholesale prices, stock counts, and optional per-variant image.',
    indexes: ['idx_product_variations_product_id', 'idx_product_variations_sku (UNIQUE)'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Variation identifier stored in cart & order_items.' },
      {
        name: 'product_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        references: {
          table: 'products',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Parent variable product',
        },
        description: 'FK to products.id.',
      },
      { name: 'sku', sqlType: 'VARCHAR(100)', tsType: 'string', prismaType: 'String', unique: true, description: 'Variant-specific SKU (e.g. EBH-CLO-040-M-TERR).' },
      { name: 'attributes', sqlType: 'JSONB', tsType: 'Record<string, string>', prismaType: 'Json', description: 'Exact key-value pair combination (e.g. {"Color":"Terracotta","Size":"M"}).' },
      { name: 'regular_price', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', description: 'Variant retail price in MAD.' },
      { name: 'sale_price', sqlType: 'DECIMAL(12,2)', tsType: 'number | null', prismaType: 'Decimal?', nullable: true, description: 'Optional promotional sale price for this variant.' },
      { name: 'wholesale_price', sqlType: 'DECIMAL(12,2)', tsType: 'number | null', prismaType: 'Decimal?', nullable: true, description: 'Optional B2B wholesale unit price override for this variant.' },
      { name: 'stock_qty', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '0', description: 'Independent inventory count decremented on checkout.' },
      { name: 'image', sqlType: 'TEXT', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Optional variant-specific gallery photo.' },
      { name: 'enabled', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Controls whether this combination is purchasable on storefront.' },
    ],
  },
  {
    name: 'coupons',
    displayName: 'Discount Coupons',
    domain: 'orders',
    tsInterface: 'Coupon',
    storageKey: 'daratlas_state_v1.coupons',
    liveCountKey: 'coupons',
    summary: 'Checkout promotional discount codes with percentage or fixed MAD reductions and minimum order thresholds.',
    indexes: ['idx_coupons_active_expires'],
    columns: [
      { name: 'code', sqlType: 'VARCHAR(40)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Uppercase promo code (e.g. WELCOME10, ATLAS50).' },
      { name: 'type', sqlType: 'commission_value_type', tsType: 'CommissionValueType', prismaType: 'CommissionValueType', description: 'Discount mode: percentage | fixed.' },
      { name: 'value', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', description: 'Percentage off or fixed MAD amount off.' },
      { name: 'min_order_amount', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Minimum cart subtotal required to apply.' },
      { name: 'active', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Whether the coupon is currently redeemable.' },
      { name: 'expires_at', sqlType: 'TIMESTAMPTZ', tsType: 'string', prismaType: 'DateTime', description: 'Expiration date/time.' },
    ],
  },
  {
    name: 'orders',
    displayName: 'Orders',
    domain: 'orders',
    tsInterface: 'Order',
    storageKey: 'daratlas_state_v1.orders',
    liveCountKey: 'orders',
    summary:
      'Transactional retail and wholesale orders (editable post-placement in Admin) capturing pricing breakdown, payment gateway, combined wallet waterfall breakdown, affiliate attribution, frozen sponsor chain snapshot, and cashback status.',
    indexes: ['idx_orders_number (UNIQUE)', 'idx_orders_user_id', 'idx_orders_status_created_at', 'idx_orders_affiliate_id'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Internal order ID (e.g. ord-1008).' },
      { name: 'number', sqlType: 'VARCHAR(40)', tsType: 'string', prismaType: 'String', unique: true, description: 'Human-readable order number (e.g. DA-2026-1008).' },
      { name: 'order_type', sqlType: 'VARCHAR(20)', tsType: "'retail' | 'wholesale'", prismaType: 'String', defaultValue: "'retail'", description: 'Distinguishes standard retail checkout from B2B wholesale (configurable min units).' },
      {
        name: 'user_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string | null',
        prismaType: 'String?',
        nullable: true,
        references: {
          table: 'users',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'SET NULL',
          label: 'Purchasing customer (null for guest checkout)',
        },
        description: 'Buyer account FK (nullable for guest orders).',
      },
      { name: 'customer_name', sqlType: 'VARCHAR(160)', tsType: 'string', prismaType: 'String', description: 'Snapshot of buyer name at checkout (editable in Admin).' },
      { name: 'customer_email', sqlType: 'VARCHAR(255)', tsType: 'string', prismaType: 'String', description: 'Snapshot of buyer email at checkout (editable in Admin).' },
      { name: 'customer_phone', sqlType: 'VARCHAR(40)', tsType: 'string', prismaType: 'String', description: 'Snapshot of buyer phone at checkout (editable in Admin).' },
      { name: 'status', sqlType: 'order_status', tsType: 'OrderStatus', prismaType: 'OrderStatus', description: 'Current fulfillment & lifecycle status.' },
      { name: 'subtotal', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', description: 'Line items subtotal before discount/shipping/tax (MAD).' },
      { name: 'discount', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Applied coupon or admin manual discount amount (MAD).' },
      {
        name: 'coupon_code',
        sqlType: 'VARCHAR(40)',
        tsType: 'string | undefined',
        prismaType: 'String?',
        nullable: true,
        references: {
          table: 'coupons',
          column: 'code',
          cardinality: 'N:1',
          onDelete: 'SET NULL',
          label: 'Promo coupon redeemed on order',
        },
        description: 'Optional FK to coupons.code.',
      },
      { name: 'shipping', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Shipping fee (0 when qualifying for amount or quantity free-shipping rule).' },
      { name: 'tax', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Calculated VAT amount (0 when vat_rate = 0).' },
      { name: 'total', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', description: 'Grand order total in MAD.' },
      { name: 'currency', sqlType: 'currency_code', tsType: 'CurrencyCode', prismaType: 'CurrencyCode', defaultValue: "'MAD'", description: 'Display currency chosen at order placement.' },
      {
        name: 'payment_method',
        sqlType: 'payment_method',
        tsType: 'PaymentMethod',
        prismaType: 'PaymentMethod',
        references: {
          table: 'payment_gateways',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'RESTRICT',
          label: 'Gateway used to settle order',
        },
        description: 'Payment method ID (cod, wire, paypal, youcan_pay, wallet).',
      },
      { name: 'payment_status', sqlType: 'payment_status', tsType: 'PaymentStatus', prismaType: 'PaymentStatus', description: 'Payment settlement status.' },
      { name: 'transaction_id', sqlType: 'VARCHAR(120)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'External gateway reference or internal wallet receipt ID.' },
      {
        name: 'affiliate_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string | null',
        prismaType: 'String?',
        nullable: true,
        references: {
          table: 'users',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'SET NULL',
          label: 'Attributed affiliate partner (30-day cookie)',
        },
        description: 'Referring affiliate user ID (self-referral blocked when configured).',
      },
      { name: 'affiliate_code', sqlType: 'VARCHAR(40)', tsType: 'string | null', prismaType: 'String?', nullable: true, description: 'Snapshot of referral code present at checkout.' },
      { name: 'sponsor_chain_snapshot', sqlType: 'JSONB', tsType: 'string[]', prismaType: 'Json', defaultValue: "'[]'", description: 'Immutable upline sponsor IDs [Tier 1, Tier 2, Tier 3...] captured at order time.' },
      { name: 'shipping_address', sqlType: 'JSONB', tsType: 'Order.shippingAddress', prismaType: 'Json', description: 'Delivery address snapshot (editable in Admin order view).' },
      { name: 'cashback_amount', sqlType: 'DECIMAL(10,2)', tsType: 'number | undefined', prismaType: 'Decimal?', nullable: true, description: 'Loyalty cashback earned (eligible from customer’s 2nd+ qualifying order).' },
      { name: 'cashback_status', sqlType: 'VARCHAR(20)', tsType: "'pending' | 'credited' | 'reversed'", prismaType: 'String?', nullable: true, description: 'Cashback wallet settlement status.' },
      { name: 'cashback_type', sqlType: 'commission_value_type', tsType: 'CommissionValueType | undefined', prismaType: 'CommissionValueType?', nullable: true, description: 'Cashback calculation mode snapshotted on order placement (fixed or percentage).' },
      { name: 'cashback_rate_or_amount', sqlType: 'DECIMAL(10,2)', tsType: 'number | undefined', prismaType: 'Decimal?', nullable: true, description: 'Applied cashback rate (%) or fixed MAD amount.' },
      { name: 'customer_order_sequence', sqlType: 'INTEGER', tsType: 'number | undefined', prismaType: 'Int?', nullable: true, description: '1-based qualifying order number for the buyer (1 = first, >=2 = cashback eligible).' },
      { name: 'wallet_amount_used', sqlType: 'DECIMAL(12,2)', tsType: 'number | undefined', prismaType: 'Decimal?', nullable: true, description: 'Combined Shop with Wallet balance debited toward this order across all earnings buckets (partial or full).' },
      { name: 'wallet_source_breakdown', sqlType: 'JSONB', tsType: 'ProgramWalletBalances & { storeCredit?: number }', prismaType: 'Json?', nullable: true, description: 'Exact waterfall deduction { storeCredit, cashback, mlm, affiliate } restored to matching program buckets on cancel/refund.' },
      { name: 'wallet_refunded', sqlType: 'BOOLEAN', tsType: 'boolean | undefined', prismaType: 'Boolean', defaultValue: 'FALSE', description: 'Idempotency guard preventing double wallet refund on cancel/refund.' },
      { name: 'created_at', sqlType: 'TIMESTAMPTZ', tsType: 'string', prismaType: 'DateTime', defaultValue: 'NOW()', description: 'Order placement timestamp.' },
    ],
  },
  {
    name: 'order_items',
    displayName: 'Order Line Items',
    domain: 'orders',
    tsInterface: 'OrderItem',
    storageKey: 'orders[].items',
    liveCountKey: 'orderItems',
    summary: 'Line-item snapshots linking each order to purchased products and exact SKU variations (supports admin post-order qty/price edits with automatic stock delta reconciliation).',
    indexes: ['idx_order_items_order_id', 'idx_order_items_product_id'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Surrogate line-item ID.' },
      {
        name: 'order_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        references: {
          table: 'orders',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Parent order',
        },
        description: 'FK to orders.id.',
      },
      {
        name: 'product_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        references: {
          table: 'products',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'RESTRICT',
          label: 'Purchased product',
        },
        description: 'FK to products.id.',
      },
      {
        name: 'variation_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string | undefined',
        prismaType: 'String?',
        nullable: true,
        references: {
          table: 'product_variations',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'SET NULL',
          label: 'Purchased variation SKU (if variable product)',
        },
        description: 'Optional FK to product_variations.id.',
      },
      { name: 'variation_label', sqlType: 'VARCHAR(160)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Formatted attribute summary (e.g. Color: Terracotta · Size: M).' },
      { name: 'title', sqlType: 'VARCHAR(200)', tsType: 'string', prismaType: 'String', description: 'Product title snapshot at purchase time.' },
      { name: 'sku', sqlType: 'VARCHAR(100)', tsType: 'string', prismaType: 'String', description: 'Exact simple or variation SKU snapshot.' },
      { name: 'quantity', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', description: 'Units ordered.' },
      { name: 'unit_price', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', description: 'Effective retail, sale, or wholesale unit price in MAD.' },
      { name: 'total', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', description: 'Line total (unit_price × quantity).' },
    ],
  },
  {
    name: 'order_notes',
    displayName: 'Order Timeline Notes',
    domain: 'orders',
    tsInterface: 'OrderNote',
    storageKey: 'orders[].notes',
    liveCountKey: 'orderNotes',
    summary: 'Audit trail of status changes, admin annotations, wire transfer confirmations, and fulfillment events.',
    indexes: ['idx_order_notes_order_id'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Note ID.' },
      {
        name: 'order_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        references: {
          table: 'orders',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Parent order timeline',
        },
        description: 'FK to orders.id.',
      },
      { name: 'author', sqlType: 'VARCHAR(120)', tsType: 'string', prismaType: 'String', description: 'System or admin operator name.' },
      { name: 'text', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Timestamped event note text.' },
      { name: 'created_at', sqlType: 'TIMESTAMPTZ', tsType: 'string', prismaType: 'DateTime', defaultValue: 'NOW()', description: 'Event creation timestamp.' },
    ],
  },
  {
    name: 'affiliate_links',
    displayName: 'Affiliate Tracking Links',
    domain: 'growth',
    tsInterface: 'AffiliateLink',
    storageKey: 'daratlas_state_v1.affiliateLinks',
    liveCountKey: 'affiliateLinks',
    summary: 'Partner-generated deep links targeting home, category, or specific product pages with click, conversion, and revenue telemetry.',
    indexes: ['idx_affiliate_links_affiliate_id', 'idx_affiliate_links_short_code (UNIQUE)'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Tracking link ID.' },
      {
        name: 'affiliate_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        references: {
          table: 'users',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Partner who owns this tracking link',
        },
        description: 'FK to users.id.',
      },
      { name: 'target_type', sqlType: 'VARCHAR(20)', tsType: "'home' | 'category' | 'product'", prismaType: 'String', description: 'Destination type for deep link.' },
      { name: 'target_id', sqlType: 'VARCHAR(64)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Optional category or product ID.' },
      { name: 'target_label', sqlType: 'VARCHAR(200)', tsType: 'string', prismaType: 'String', description: 'Human-readable destination label.' },
      { name: 'url', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Full shareable URL with ?ref=<code> query parameter.' },
      { name: 'short_code', sqlType: 'VARCHAR(40)', tsType: 'string', prismaType: 'String', unique: true, description: 'Short campaign identifier.' },
      { name: 'clicks', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '0', description: 'Total referral link clicks.' },
      { name: 'unique_visitors', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '0', description: 'Unique attributed sessions.' },
      { name: 'conversions', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '0', description: 'Completed orders attributed to this link.' },
      { name: 'revenue', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Gross attributed order revenue in MAD.' },
      { name: 'commission_earned', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Total affiliate commission generated by this link.' },
      { name: 'created_at', sqlType: 'TIMESTAMPTZ', tsType: 'string', prismaType: 'DateTime', defaultValue: 'NOW()', description: 'Link creation timestamp.' },
    ],
  },
  {
    name: 'mlm_levels',
    displayName: 'Referral Program Tiers',
    domain: 'growth',
    tsInterface: 'MlmLevel',
    storageKey: 'daratlas_state_v1.mlmLevels',
    liveCountKey: 'mlmLevels',
    summary: 'Global default multi-tier Referral Program commission tiers (Tier 1, Tier 2, Tier 3 — extensible up to N tiers) supporting percentage or fixed MAD/unit.',
    indexes: ['idx_mlm_levels_level (UNIQUE)'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Tier config ID.' },
      { name: 'level', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', unique: true, description: '1-based upline tier depth (Tier 1 = direct upline, Tier 2 = second upline, Tier 3 = third upline).' },
      { name: 'type', sqlType: 'commission_value_type', tsType: 'CommissionValueType', prismaType: 'CommissionValueType', description: 'Payout basis: percentage | fixed (MAD per unit).' },
      { name: 'value', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', description: 'Rate % or fixed MAD/unit earned per qualifying downline order.' },
      { name: 'active', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Enables or pauses commission payouts for this tier.' },
    ],
  },
  {
    name: 'category_mlm_rules',
    displayName: 'Category Referral Rules',
    domain: 'growth',
    tsInterface: 'CategoryMlmRule',
    storageKey: 'daratlas_state_v1.settings.categoryMlmRules',
    liveCountKey: 'categoryMlmRules',
    summary: 'Per-category and Wholesale Referral Program commission overrides replacing global Tier 1..N rules independently per product category or B2B wholesale checkout.',
    indexes: ['idx_category_mlm_rules_scope_key (UNIQUE)', 'idx_category_mlm_rules_category_id'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Rule record ID.' },
      { name: 'scope_key', sqlType: 'VARCHAR(80)', tsType: 'string', prismaType: 'String', unique: true, description: 'Unique rule scope: Category.id or "__wholesale__" sentinel for B2B wholesale orders.' },
      {
        name: 'category_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string | null',
        prismaType: 'String?',
        nullable: true,
        references: {
          table: 'categories',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Target category for custom Referral Program tiers (null for wholesale scope)',
        },
        description: 'Optional FK to categories.id (null when scope_key = "__wholesale__").',
      },
      { name: 'enabled', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Enables or disables this scope override independently.' },
      { name: 'min_order_amount', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Minimum net subtotal of items in this category/scope required to unlock tier payouts.' },
      { name: 'levels', sqlType: 'JSONB', tsType: 'MlmLevel[]', prismaType: 'Json', description: 'Ordered Tier 1..N commission rules (% or fixed MAD/unit) overriding global mlm_levels.' },
    ],
  },
  {
    name: 'commission_records',
    displayName: 'Commission Ledger',
    domain: 'growth',
    tsInterface: 'CommissionRecord',
    storageKey: 'daratlas_state_v1.commissions',
    liveCountKey: 'commissions',
    summary: 'Per-order Affiliate and Referral Program commission entries linked to order lifecycle transitions (pending -> approved -> reversed) with category attribution.',
    indexes: ['idx_commissions_order_id', 'idx_commissions_beneficiary_id', 'idx_commissions_source_status', 'idx_commission_records_category_id'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Commission record ID.' },
      {
        name: 'order_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        references: {
          table: 'orders',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Source qualifying order',
        },
        description: 'FK to orders.id.',
      },
      { name: 'order_number', sqlType: 'VARCHAR(40)', tsType: 'string', prismaType: 'String', description: 'Denormalized order number for ledger display.' },
      {
        name: 'beneficiary_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        references: {
          table: 'users',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Earning affiliate or upline sponsor',
        },
        description: 'FK to users.id receiving the commission.',
      },
      { name: 'beneficiary_name', sqlType: 'VARCHAR(160)', tsType: 'string', prismaType: 'String', description: 'Beneficiary name snapshot.' },
      { name: 'source', sqlType: 'VARCHAR(20)', tsType: "'affiliate' | 'mlm'", prismaType: 'String', description: 'Program source: affiliate vs mlm (Referral Program).' },
      { name: 'level', sqlType: 'INTEGER', tsType: 'number | null', prismaType: 'Int?', nullable: true, description: 'Null for Affiliate; 1..N tier depth (Tier 1..N) for Referral Program.' },
      { name: 'type', sqlType: 'commission_value_type', tsType: 'CommissionValueType', prismaType: 'CommissionValueType', description: 'Calculation basis: percentage | fixed (MAD/unit).' },
      { name: 'rate_or_amount', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', description: 'Applied percentage rate or fixed MAD/unit value.' },
      { name: 'base_amount', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', description: 'Eligible net product amount used for calculation.' },
      { name: 'amount', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', description: 'Final calculated commission in MAD.' },
      { name: 'status', sqlType: 'commission_status', tsType: 'CommissionStatus', prismaType: 'CommissionStatus', description: 'pending -> approved (credits matching program bucket + wallet) -> paid / reversed.' },
      { name: 'policy_applied', sqlType: 'commission_policy', tsType: 'CommissionProgramPolicy', prismaType: 'CommissionPolicy', description: 'Snapshot of store commission policy active at calculation.' },
      {
        name: 'category_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string | null | undefined',
        prismaType: 'String?',
        nullable: true,
        references: {
          table: 'categories',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'SET NULL',
          label: 'Category whose Referral Program rule generated this commission',
        },
        description: 'Optional FK to categories.id when generated via a category-specific Referral rule.',
      },
      { name: 'category_name', sqlType: 'VARCHAR(160)', tsType: 'string | null | undefined', prismaType: 'String?', nullable: true, description: 'Snapshot of category or Wholesale rule name applied.' },
      { name: 'created_at', sqlType: 'TIMESTAMPTZ', tsType: 'string', prismaType: 'DateTime', defaultValue: 'NOW()', description: 'Creation timestamp.' },
      { name: 'approved_at', sqlType: 'TIMESTAMPTZ', tsType: 'string | undefined', prismaType: 'DateTime?', nullable: true, description: 'Timestamp when order delivery unlocked commission to program bucket.' },
    ],
  },
  {
    name: 'wallet_transactions',
    displayName: 'Wallet Ledger',
    domain: 'finance',
    tsInterface: 'WalletTransaction',
    storageKey: 'daratlas_state_v1.walletTransactions',
    liveCountKey: 'walletTransactions',
    summary: 'Append-only double-entry audit ledger of every credit (commissions, cashback, refunds), debit (checkout pay), reversal, and payout withdrawal.',
    indexes: ['idx_wallet_tx_user_created', 'idx_wallet_tx_reference_id'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Ledger entry ID.' },
      {
        name: 'user_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        references: {
          table: 'users',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Wallet owner',
        },
        description: 'FK to users.id.',
      },
      { name: 'type', sqlType: 'VARCHAR(20)', tsType: "'credit' | 'debit' | 'reversal' | 'payout'", prismaType: 'String', description: 'Movement classification.' },
      { name: 'amount', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', description: 'Signed MAD delta (+ for credits/refunds, - for debits/payouts/reversals).' },
      { name: 'description', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Human-readable ledger memo.' },
      { name: 'reference_id', sqlType: 'VARCHAR(80)', tsType: 'string', prismaType: 'String', description: 'Polymorphic reference to order_id, payout_id, or admin adjustment.' },
      { name: 'balance_after', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', description: 'Exact running wallet balance immediately after this entry.' },
      { name: 'created_at', sqlType: 'TIMESTAMPTZ', tsType: 'string', prismaType: 'DateTime', defaultValue: 'NOW()', description: 'Ledger posting timestamp.' },
    ],
  },
  {
    name: 'payout_requests',
    displayName: 'Payout Requests',
    domain: 'finance',
    tsInterface: 'PayoutRequest',
    storageKey: 'daratlas_state_v1.payoutRequests',
    liveCountKey: 'payoutRequests',
    summary: 'Isolated per-program customer withdrawal requests segmented by source (Affiliate, Referral, Cashback). Each program withdraws strictly from its own bucket and restores that exact bucket if declined.',
    indexes: ['idx_payouts_user_id', 'idx_payouts_source_status'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Payout request ID.' },
      {
        name: 'user_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string',
        prismaType: 'String',
        references: {
          table: 'users',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'CASCADE',
          label: 'Requesting partner or customer',
        },
        description: 'FK to users.id.',
      },
      { name: 'user_name', sqlType: 'VARCHAR(160)', tsType: 'string', prismaType: 'String', description: 'Requester name snapshot.' },
      { name: 'source', sqlType: 'payout_source', tsType: 'PayoutSource', prismaType: 'PayoutSource', description: 'Isolated earning program bucket: affiliate | mlm | cashback.' },
      { name: 'amount', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', description: 'Requested withdrawal amount in MAD (Affiliate/Referral min 200 MAD; Cashback min 50 MAD).' },
      { name: 'method', sqlType: 'payout_method', tsType: 'PayoutMethod', prismaType: 'PayoutMethod', description: 'Settlement rail (PayPal, Wire Transfer, Custom, Wallet Credit).' },
      { name: 'account_details', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Snapshot of destination account/IBAN/email.' },
      { name: 'status', sqlType: 'payout_status', tsType: 'PayoutStatus', prismaType: 'PayoutStatus', defaultValue: "'pending'", description: 'Approval status (declined automatically restores both users.program_balances[source] and users.wallet_balance).' },
      { name: 'created_at', sqlType: 'TIMESTAMPTZ', tsType: 'string', prismaType: 'DateTime', defaultValue: 'NOW()', description: 'Submission timestamp.' },
      { name: 'processed_at', sqlType: 'TIMESTAMPTZ', tsType: 'string | undefined', prismaType: 'DateTime?', nullable: true, description: 'Timestamp when admin approved, paid, or declined.' },
    ],
  },
  {
    name: 'payment_gateways',
    displayName: 'Payment Gateways',
    domain: 'finance',
    tsInterface: 'PaymentGatewayConfig',
    storageKey: 'daratlas_state_v1.paymentGateways',
    liveCountKey: 'paymentGateways',
    summary: 'Checkout gateway registry configuring COD, Bank Wire, YouCan Pay, PayPal, and Wallet Balance fees and min/max order limits.',
    indexes: ['idx_payment_gateways_enabled'],
    columns: [
      { name: 'id', sqlType: 'payment_method', tsType: 'PaymentMethod', prismaType: 'PaymentMethod', primaryKey: true, description: 'Gateway key: cod | wire | paypal | youcan_pay | wallet.' },
      { name: 'title', sqlType: 'VARCHAR(120)', tsType: 'string', prismaType: 'String', description: 'Customer-facing gateway display name.' },
      { name: 'description', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Checkout instructions shown below method option.' },
      { name: 'enabled', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Toggles availability on retail & wholesale checkout.' },
      { name: 'fee', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Fixed gateway surcharge in MAD (waived if paid 100% by wallet).' },
      { name: 'sandbox_mode', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Test vs live gateway toggle.' },
      { name: 'min_amount', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Minimum eligible order amount.' },
      { name: 'max_amount', sqlType: 'DECIMAL(12,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '100000', description: 'Maximum eligible order amount.' },
      { name: 'details', sqlType: 'TEXT', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Wire transfer IBAN/RIB instructions or gateway notes.' },
      { name: 'public_key', sqlType: 'VARCHAR(255)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Optional publishable client key for card/online gateway.' },
    ],
  },
  {
    name: 'hero_slides',
    displayName: 'Hero Slider Slides',
    domain: 'cms',
    tsInterface: 'HeroSlide',
    storageKey: 'daratlas_state_v1.slides',
    liveCountKey: 'slides',
    summary: 'Storefront homepage hero banner slides with headline, subtitle, CTA link, and ordering.',
    indexes: ['idx_hero_slides_order_active'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Slide ID.' },
      { name: 'title', sqlType: 'VARCHAR(200)', tsType: 'string', prismaType: 'String', description: 'Hero H1 headline.' },
      { name: 'subtitle', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Supporting hero lead copy.' },
      { name: 'button_text', sqlType: 'VARCHAR(80)', tsType: 'string', prismaType: 'String', description: 'Primary CTA button label.' },
      { name: 'button_link', sqlType: 'VARCHAR(255)', tsType: 'string', prismaType: 'String', description: 'Destination path (e.g. /shop).' },
      { name: 'image', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Hero background artwork image path.' },
      { name: 'active', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Visibility toggle.' },
      { name: 'sort_order', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '0', description: 'Slide presentation order.' },
    ],
  },
  {
    name: 'homepage_blocks',
    displayName: 'Homepage Sections',
    domain: 'cms',
    tsInterface: 'HomepageBlock',
    storageKey: 'daratlas_state_v1.homepageBlocks',
    liveCountKey: 'homepageBlocks',
    summary: 'Ordered CMS section builder controlling storefront layout and per-section product card styling (Grid vs Carousel, 3–6 columns, custom accent/background colors, dual-CTA Buy Now, stock bar).',
    indexes: ['idx_homepage_blocks_order_active'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Block ID.' },
      { name: 'type', sqlType: 'homepage_block_type', tsType: 'HomepageBlockType', prismaType: 'HomepageBlockType', description: 'Section renderer component type.' },
      { name: 'title', sqlType: 'VARCHAR(200)', tsType: 'string', prismaType: 'String', description: 'Section display title.' },
      { name: 'subtitle', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Section subtitle.' },
      { name: 'active', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Show/hide section on storefront.' },
      { name: 'sort_order', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '0', description: 'Vertical render sequence.' },
      { name: 'item_count', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '6', description: 'Max items rendered in section.' },
      {
        name: 'category_id',
        sqlType: 'VARCHAR(64)',
        tsType: 'string | null',
        prismaType: 'String?',
        nullable: true,
        references: {
          table: 'categories',
          column: 'id',
          cardinality: 'N:1',
          onDelete: 'SET NULL',
          label: 'Target category for Category Showcase blocks',
        },
        description: 'Optional FK to categories.id for showcase blocks.',
      },
      { name: 'category_ids', sqlType: 'JSONB', tsType: 'string[] | undefined', prismaType: 'Json?', nullable: true, description: 'Optional subset of categories for carousels.' },
      { name: 'cta_label', sqlType: 'VARCHAR(80)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Optional section header explore CTA label.' },
      { name: 'cta_href', sqlType: 'VARCHAR(255)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Optional section header CTA destination path.' },
      { name: 'flash_ends_at', sqlType: 'TIMESTAMPTZ', tsType: 'string | undefined', prismaType: 'DateTime?', nullable: true, description: 'Countdown deadline for Flash Sales block.' },
      { name: 'flash_badge_text', sqlType: 'VARCHAR(80)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Optional Flash Sales urgency badge copy.' },
      { name: 'flash_product_ids', sqlType: 'JSONB', tsType: 'string[] | undefined', prismaType: 'Json?', nullable: true, description: 'Optional pinned product IDs for Flash Sales.' },
      { name: 'display_mode', sqlType: 'storefront_display_mode', tsType: 'StorefrontDisplayMode | undefined', prismaType: 'StorefrontDisplayMode?', nullable: true, description: 'Per-section layout override: grid vs horizontal carousel.' },
      { name: 'columns', sqlType: 'INTEGER', tsType: 'StorefrontColumns | undefined', prismaType: 'Int?', nullable: true, description: 'Desktop grid column density override (3, 4, 5, or 6).' },
      { name: 'accent_color', sqlType: 'VARCHAR(24)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Optional hex accent color override for buttons & highlights (e.g. #047857).' },
      { name: 'background_color', sqlType: 'VARCHAR(24)', tsType: 'string | undefined', prismaType: 'String?', nullable: true, description: 'Optional section background color override.' },
      { name: 'card_style', sqlType: 'VARCHAR(32)', tsType: "'inherit' | StorefrontCardStyle | undefined", prismaType: 'String?', nullable: true, description: 'Per-section product card preset (inherit | commerce_dual | classic_minimal).' },
      { name: 'show_stock_bar', sqlType: 'BOOLEAN', tsType: 'boolean | undefined', prismaType: 'Boolean?', nullable: true, description: 'Per-section toggle for available stock / High Demand progress bar.' },
      { name: 'show_buy_now', sqlType: 'BOOLEAN', tsType: 'boolean | undefined', prismaType: 'Boolean?', nullable: true, description: 'Per-section toggle for primary Buy Now button on product cards.' },
    ],
  },
  {
    name: 'cms_pages',
    displayName: 'CMS Static Pages',
    domain: 'cms',
    tsInterface: 'CmsPage',
    storageKey: 'daratlas_state_v1.pages',
    liveCountKey: 'pages',
    summary: 'Editable Markdown content pages such as Craft & Provenance (/about) and Privacy Policy.',
    indexes: ['idx_cms_pages_slug (UNIQUE)'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Page ID.' },
      { name: 'slug', sqlType: 'VARCHAR(120)', tsType: 'string', prismaType: 'String', unique: true, description: 'Route slug (e.g. about, privacy).' },
      { name: 'title', sqlType: 'VARCHAR(200)', tsType: 'string', prismaType: 'String', description: 'Page heading.' },
      { name: 'excerpt', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Lead summary paragraph.' },
      { name: 'content', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Markdown body content.' },
      { name: 'updated_at', sqlType: 'TIMESTAMPTZ', tsType: 'string', prismaType: 'DateTime', defaultValue: 'NOW()', description: 'Last edit timestamp.' },
    ],
  },
  {
    name: 'contact_messages',
    displayName: 'Contact Inquiries',
    domain: 'cms',
    tsInterface: 'ContactMessage',
    storageKey: 'daratlas_state_v1.contactMessages',
    liveCountKey: 'contactMessages',
    summary: 'Customer support and studio inquiries submitted via /contact.',
    indexes: ['idx_contact_messages_status_created'],
    columns: [
      { name: 'id', sqlType: 'VARCHAR(64)', tsType: 'string', prismaType: 'String', primaryKey: true, description: 'Message ID.' },
      { name: 'name', sqlType: 'VARCHAR(160)', tsType: 'string', prismaType: 'String', description: 'Sender name.' },
      { name: 'email', sqlType: 'VARCHAR(255)', tsType: 'string', prismaType: 'String', description: 'Sender email.' },
      { name: 'subject', sqlType: 'VARCHAR(200)', tsType: 'string', prismaType: 'String', description: 'Inquiry subject.' },
      { name: 'message', sqlType: 'TEXT', tsType: 'string', prismaType: 'String', description: 'Message body.' },
      { name: 'status', sqlType: 'VARCHAR(20)', tsType: "'new' | 'read' | 'replied'", prismaType: 'String', defaultValue: "'new'", description: 'Support triage status.' },
      { name: 'created_at', sqlType: 'TIMESTAMPTZ', tsType: 'string', prismaType: 'DateTime', defaultValue: 'NOW()', description: 'Submission timestamp.' },
    ],
  },
  {
    name: 'store_settings',
    displayName: 'Store Settings (Singleton)',
    domain: 'cms',
    tsInterface: 'StoreSettings',
    storageKey: 'daratlas_state_v1.settings',
    liveCountKey: 'settings',
    summary:
      'Single-row global configuration for branding, VAT, amount/quantity shipping rules, wholesale minimum units, affiliate (% or fixed) & Referral Program policies, loyalty cashback, storefront theme, Shop mega menu, and SMTP templates.',
    indexes: ['pk_store_settings (id = 1)'],
    columns: [
      { name: 'id', sqlType: 'INTEGER', tsType: '1', prismaType: 'Int', primaryKey: true, defaultValue: '1', description: 'Singleton primary key (always 1).' },
      { name: 'store_name', sqlType: 'VARCHAR(120)', tsType: 'string', prismaType: 'String', description: 'Brand name rendered in headers & invoices (ecoblueher).' },
      { name: 'currency', sqlType: 'currency_code', tsType: 'CurrencyCode', prismaType: 'CurrencyCode', defaultValue: "'MAD'", description: 'Default base accounting currency.' },
      { name: 'vat_rate', sqlType: 'DECIMAL(5,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Tax percentage applied to discounted subtotal (0% by default — no TVA).' },
      { name: 'flat_shipping_fee', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '45', description: 'Standard shipping cost in MAD.' },
      { name: 'free_shipping_threshold', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '0', description: 'Optional order subtotal threshold for free shipping (0 = disabled).' },
      { name: 'free_shipping_by_qty_enabled', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'FALSE', description: 'Enables complimentary shipping when total item quantity exceeds free_shipping_min_qty.' },
      { name: 'free_shipping_min_qty', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '3', description: 'Item quantity threshold unlocking free shipping when quantity rule is active.' },
      { name: 'wholesale_min_order_qty', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '5', description: 'Minimum total units required to unlock B2B wholesale checkout.' },
      { name: 'guest_checkout_enabled', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Allows unauthenticated buyers to place retail orders.' },
      { name: 'max_image_upload_size_mb', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '1', description: 'Dynamic upload size cap validated by lib/product-media.ts.' },
      { name: 'affiliate_enabled', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Master toggle for Affiliate Program.' },
      { name: 'affiliate_cookie_days', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '30', description: 'First-party ?ref= attribution window in days.' },
      { name: 'affiliate_attribution_model', sqlType: 'VARCHAR(20)', tsType: "'last_click' | 'first_click'", prismaType: 'String', defaultValue: "'last_click'", description: 'Attribution conflict model when multiple affiliate links are clicked.' },
      { name: 'affiliate_block_self_referral', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Prevents partners from earning affiliate commissions on their own orders.' },
      { name: 'affiliate_default_rate', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '8', description: 'Fallback affiliate value (% or fixed MAD/unit depending on affiliate_default_commission_type).' },
      { name: 'affiliate_default_commission_type', sqlType: 'commission_value_type', tsType: 'CommissionValueType | undefined', prismaType: 'CommissionValueType?', nullable: true, defaultValue: "'percentage'", description: 'Global default affiliate commission basis: percentage (%) or fixed (MAD/unit).' },
      { name: 'affiliate_hold_days', sqlType: 'INTEGER', tsType: 'number', prismaType: 'Int', defaultValue: '14', description: 'Commission maturity hold window before payout eligibility.' },
      { name: 'affiliate_min_payout', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '200', description: 'Minimum withdrawal threshold in MAD for Affiliate & Referral payouts (Cashback min is 50 MAD).' },
      { name: 'affiliate_auto_approve', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'FALSE', description: 'Auto-approves new affiliate partner applications without manual review.' },
      { name: 'mlm_enabled', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Master toggle for Referral Program tiers.' },
      { name: 'mlm_min_order_amount', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '100', description: 'Global minimum eligible subtotal for multi-tier Referral Program payouts.' },
      { name: 'program_policy', sqlType: 'commission_policy', tsType: 'CommissionProgramPolicy', prismaType: 'CommissionPolicy', defaultValue: "'stack'", description: 'Interaction policy between Affiliate and Referral Program commissions.' },
      { name: 'cashback_enabled', sqlType: 'BOOLEAN', tsType: 'boolean', prismaType: 'Boolean', defaultValue: 'TRUE', description: 'Enables 2nd+ order customer loyalty cashback.' },
      { name: 'cashback_type', sqlType: 'commission_value_type', tsType: 'CommissionValueType', prismaType: 'CommissionValueType', defaultValue: "'fixed'", description: 'Cashback calculation mode: fixed | percentage.' },
      { name: 'cashback_value', sqlType: 'DECIMAL(10,2)', tsType: 'number', prismaType: 'Decimal', defaultValue: '5', description: 'Cashback amount (5 MAD fixed or % of eligible subtotal).' },
      { name: 'storefront_theme', sqlType: 'JSONB', tsType: 'StorefrontThemeConfig | undefined', prismaType: 'Json?', nullable: true, description: 'Global storefront product card theme (green primary accent, dual-CTA labels, grid/carousel defaults, radius, aspect ratio).' },
      { name: 'shop_mega_menu', sqlType: 'JSONB', tsType: 'ShopMegaMenuConfig | undefined', prismaType: 'Json?', nullable: true, description: 'Admin CMS configuration for the responsive Shop mega menu (categories, thumbnails, subcategories, counts, 2–4 columns, promo cards).' },
    ],
  },
];

export const SYSTEM_WORKFLOWS: SystemWorkflow[] = [
  {
    id: 'order-checkout-edit-stock',
    title: '1. Retail & Wholesale Checkout, Admin Order Editing & Stock Sync',
    category: 'Commerce Core',
    summary:
      'Handles isolated retail and wholesale bags, flexible amount/quantity shipping rules, combined Shop with Wallet checkout, manual order creation, post-placement Admin order editing with stock delta reconciliation, and fulfillment state transitions.',
    modules: [
      'lib/store.tsx',
      'lib/commission-engine.ts',
      'lib/wholesale-pricing.ts',
      'lib/admin-order.ts',
      'lib/admin-order-edit.ts',
      'lib/order-status.ts',
    ],
    tablesTouched: ['orders', 'order_items', 'order_notes', 'products', 'product_variations', 'coupons', 'payment_gateways'],
    steps: [
      {
        title: 'Cart Isolation, Stock Clamping & Wholesale Gate',
        detail:
          'Retail bag (daratlas_cart_v1) and Wholesale B2B bag (daratlas_wholesale_cart_v1) are isolated. Variation availability and stock_qty clamping run on every add/increment. Wholesale checkout enforces store_settings.wholesale_min_order_qty (default 5 units) via evaluateWholesaleCart().',
      },
      {
        title: 'Totals, Free Shipping Rules & Combined Wallet Pay',
        detail:
          'calculateOrderTotals() evaluates subtotal, coupon discount, shipping (supporting both amount threshold and quantity-based free shipping), VAT (default 0%), and payment fee. Combined Shop with Wallet accepts all earnings (Affiliate + Referral + Cashback + Store Credit) and waives gateway fees when covering 100%.',
      },
      {
        title: 'Atomic Inventory Deduction & Variant Normalization',
        detail:
          'On placement, simple products decrement products.stock_qty; variable products decrement matching product_variations.stock_qty and re-run normalizeProductSummaryFields() so parent price ranges and total stock stay synced.',
      },
      {
        title: 'Post-Placement Admin Order Editing (/admin/orders/[id])',
        detail:
          'lib/admin-order-edit.ts lets admins add/remove line items, adjust quantities/unit prices, edit discount/shipping/customer details, and change status. Stock deltas (old qty vs new qty) are reconciled automatically across simple and variable SKUs alongside totals, commission, and cashback sync.',
      },
    ],
    rules: [
      'Wallet checkout requires a signed-in account; guests cannot apply wallet credit.',
      'Cancelling or refunding an order reverses commissions, reverses cashback, and restores exact program buckets from wallet_source_breakdown once (guarded by wallet_refunded).',
    ],
  },
  {
    id: 'catalog-variants-pagination',
    title: '2. Variable Products, Color Swatches & Server-Side Shop Pagination',
    category: 'Catalog Engine',
    summary:
      'Powering Color × Size SKU matrices (up to 64 combinations), hex swatch resolution, stock-aware selectors, and server-side paginated shop catalog queries (/api/shop/products) with category descendants and attribute facets.',
    modules: [
      'lib/product-variants.ts',
      'lib/shop-catalog-query.ts',
      'app/api/shop/products/route.ts',
      'components/ProductCard.tsx',
      'components/admin/VariableProductPanel.tsx',
    ],
    tablesTouched: ['products', 'product_attributes', 'product_variations', 'categories', 'product_categories'],
    steps: [
      {
        title: 'Attribute Modeling & Display Styles',
        detail:
          'Each ProductAttribute stores display_type (color | size | select) plus optional custom hex swatches. inferAttributeDisplayType() auto-detects color/finish/glaze vs size/height axes.',
      },
      {
        title: 'Cartesian Generation Preserving Overrides',
        detail:
          'generateVariationCombinations() builds the attribute Cartesian product while matching existing variations by normalized key so custom SKUs, prices, wholesale rates, stock, and images are preserved.',
      },
      {
        title: 'Server-Side Shop Filtering, Facets & Pagination',
        detail:
          '/shop delegates search, nested category + descendant filtering, Color/Size attribute facets, in-stock toggle, sort order, and page slicing to GET/POST /api/shop/products backed by lib/shop-catalog-query.ts.',
      },
      {
        title: 'Smart Variant Fallback & Swatch Deep Links',
        detail:
          'ProductCard renders clickable color swatches linking to /product/[slug]?color=<value>. On the PDP, getAttributeOptionAvailability() and selectAttributeWithFallback() guide shoppers smoothly to the closest in-stock SKU.',
      },
    ],
    rules: [
      'Product detail inner state is keyed by slug + ?color= query so navigating between products never leaks prior selections.',
      'Light swatches (luminance > 0.72) automatically receive slate borders and dark checkmarks for contrast.',
    ],
  },
  {
    id: 'cms-storefront-theme-megamenu',
    title: '3. Storefront Product Card Designer & Configurable Shop Mega Menu',
    category: 'CMS & Experience',
    summary:
      'Full Admin CMS visual customization for storefront product cards (green dual-CTA commerce cards, stock demand bars, Grid vs Carousel, 3–6 columns, colors, radius, image aspect) and a responsive Shop Mega Menu with categories, thumbnails, and promo cards.',
    modules: [
      'lib/storefront-theme.ts',
      'lib/mega-menu.ts',
      'lib/homepage-sections.ts',
      'components/StorefrontProductShowcase.tsx',
      'components/Navbar.tsx',
      'app/admin/cms/page.tsx',
    ],
    tablesTouched: ['store_settings', 'homepage_blocks', 'hero_slides', 'categories', 'cms_pages'],
    steps: [
      {
        title: 'Global Storefront Theme Designer (CMS)',
        detail:
          'store_settings.storefront_theme configures green primary accent color (#047857), card surface color, dual-CTA commerce vs classic minimal style, card radius (sharp/rounded/soft), image aspect ratio, Buy Now / Add to Cart labels, and stock demand bar visibility.',
      },
      {
        title: 'Per-Section Overrides (Grid vs Carousel)',
        detail:
          'Each homepage_blocks row (Flash Sales, Category Showcase, Featured Products) can inherit global theme defaults or override display_mode (grid | carousel), columns (3/4/5/6), accent_color, background_color, show_stock_bar, and show_buy_now independently.',
      },
      {
        title: 'Configurable Shop Mega Menu (Desktop & Mobile)',
        detail:
          'lib/mega-menu.ts resolves store_settings.shop_mega_menu into a responsive navigation menu (Home, Shop Mega Menu, About, Contact, Login / Sign Up) featuring auto or custom category selection, thumbnails, nested subcategories, live product counts, 2–4 columns, and editorial promo cards.',
      },
      {
        title: 'Live CMS Controls & Safe Fallbacks',
        detail:
          'normalizeStorefrontTheme() and normalizeShopMegaMenuConfig() merge defaults safely on hydration so older localStorage snapshots inherit new design options without breaking existing CMS edits.',
      },
    ],
    rules: [
      'Dual-CTA commerce cards keep Buy Now (instant checkout redirect) and Add to Cart clearly differentiated while respecting out-of-stock and variable-option states.',
      'Mobile drawer mirrors the exact CMS mega menu categories with an accessible expandable accordion.',
    ],
  },
  {
    id: 'affiliate-referral-commission-engine',
    title: '4. Affiliate Program (% or Fixed) & Multi-Tier Referral Program Engine',
    category: 'Growth & Attribution',
    summary:
      'Calculates direct Affiliate commissions (% or fixed MAD/unit at store, partner, and product levels) and multi-tier Referral Program commissions (Tier 1, Tier 2, Tier 3... with per-category and Wholesale overrides), plus a paginated rules table and Upline column.',
    modules: [
      'lib/commission-engine.ts',
      'lib/referral-upline.ts',
      'lib/affiliate-stats.ts',
      'lib/admin-customer.ts',
    ],
    tablesTouched: [
      'orders',
      'users',
      'mlm_levels',
      'category_mlm_rules',
      'commission_records',
      'affiliate_links',
      'store_settings',
    ],
    steps: [
      {
        title: 'Affiliate Attribution & % or Fixed Resolution',
        detail:
          'First-party ?ref= cookies honor affiliate_cookie_days, first_click/last_click models, and self-referral blocking. Rate precedence resolves Product override (% or fixed MAD/unit) -> Partner override (users.affiliate_commission_type) -> Store default (store_settings.affiliate_default_commission_type).',
      },
      {
        title: 'Cycle-Safe Sponsor Chain & Upline Directory Column',
        detail:
          'resolveSponsorChain() freezes sponsor_chain_snapshot = [Tier 1, Tier 2, Tier 3...] at checkout. lib/referral-upline.ts powers the direct Upline column (name & email) in the Admin Referral Program directory.',
      },
      {
        title: 'Category-Based & Wholesale Referral Program Rules',
        detail:
          'category_mlm_rules allows independent Tier 1..N rules (% or fixed MAD/unit) and minimum purchase thresholds per Category.id or "__wholesale__", managed via a paginated Configured Category Commission Rules table in /admin/mlm.',
      },
      {
        title: 'Policy Conflict Resolution & Lifecycle Sync',
        detail:
          'calculateOrderCommissions() enforces store_settings.program_policy (stack, affiliate_priority, mlm_only, affiliate_only). Delivery/completion approves pending commissions into the beneficiary’s isolated affiliate or mlm program bucket; cancel/refund reverses them.',
      },
    ],
    rules: [
      'Deleting a customer via deleteCustomerSafely() re-links direct downlines to the deleted user’s upline so the Referral Program tree never breaks.',
      'Editing a user’s sponsor is validated by wouldCreateSponsorCycle() to prevent circular upline graphs.',
    ],
  },
  {
    id: 'independent-payouts-combined-wallet',
    title: '5. Independent Per-Program Payouts & Combined Shop with Wallet',
    category: 'Finance & Ledger',
    summary:
      'Tracks Affiliate, Referral Program, and Loyalty Cashback (2nd+ order) in strictly isolated withdrawable buckets with independent payout thresholds, while Shop with Wallet accepts all earnings combined across retail and wholesale checkout.',
    modules: [
      'lib/payout-balances.ts',
      'lib/cashback.ts',
      'lib/wallet-payment.ts',
      'lib/payout-preferences.ts',
      'lib/customer-earnings-stats.ts',
    ],
    tablesTouched: ['users', 'orders', 'commission_records', 'wallet_transactions', 'payout_requests', 'user_payout_preferences'],
    steps: [
      {
        title: 'Per-Program Balance Isolation (Affiliate / Referral / Cashback)',
        detail:
          'lib/payout-balances.ts derives and maintains users.program_balances { affiliate, mlm, cashback } independently. Each dashboard (/account/affiliate-payouts, /account/mlm-payouts, /account/cashback-payouts) calculates its own available, pending, and paid-out totals.',
      },
      {
        title: 'Independent Program Withdrawals & Decline Refunds',
        detail:
          'Submitting a payout validates strictly against that single program’s available balance and threshold (Affiliate & Referral >= 200 MAD; Cashback >= 50 MAD). Declining/rejecting a payout restores that exact program bucket and wallet_balance.',
      },
      {
        title: 'Combined Shop with Wallet Waterfall Deduction',
        detail:
          'At retail or wholesale checkout, Shop with Wallet pools all earnings combined (Store Credit + Cashback + Referral + Affiliate) and deducts deterministically in order via deductCombinedWalletForOrder(), saving the exact wallet_source_breakdown on the order.',
      },
      {
        title: '2nd+ Order Loyalty Cashback & Exact Refund Restoration',
        detail:
          'countCustomerQualifyingOrders() unlocks cashback starting on order #2. When a wallet-paid order is cancelled/refunded, restoreWalletBucketsFromOrder() refunds every dirham back to its original program bucket with sequential balance_after ledger entries.',
      },
    ],
    rules: [
      'Withdrawals never borrow across programs — Affiliate earnings can only be withdrawn from Affiliate Payouts, Referral from Referral Payouts, and Cashback from Cashback Payouts.',
      'Shop with Wallet is explicitly multi-bucket: customers can spend 100% of their combined earnings on any storefront or wholesale order.',
    ],
  },
  {
    id: 'currency-ssr-security',
    title: '6. Live Multi-Currency, Hybrid SSR/API & Security Boundaries',
    category: 'Platform & Infrastructure',
    summary:
      'Base accounting is strictly in MAD while display prices convert live to EUR/USD via server-cached open exchange rates, backed by pure domain queries, CSV import/export, health checks, and transport sanitization.',
    modules: [
      'app/api/exchange-rates/route.ts',
      'app/api/shop/products/route.ts',
      'lib/exchange-rates.ts',
      'lib/security-utils.ts',
      'lib/product-csv.ts',
      'lib/order-analytics.ts',
    ],
    tablesTouched: ['store_settings', 'orders', 'products', 'users'],
    steps: [
      {
        title: 'Base MAD Accounting + Live FX Conversion',
        detail:
          'All persisted prices, commissions, program balances, and wallet entries are stored in MAD. /api/exchange-rates caches live FX rates (15-min TTL, 2 allowlisted free providers, static fallback) for global formatMoney() rendering.',
      },
      {
        title: 'State Persistence & Versioned Seed Migrations',
        detail:
          'AppProvider hydrates state from localStorage (daratlas_state_v1) and runs idempotent versioned migrations (categories, homepage blocks, wholesale pricing, variable products, storefront theme, mega menu, program balances) without losing user data.',
      },
      {
        title: 'Hybrid SSR & Paginated Server Query Endpoints',
        detail:
          'Storefront /shop (/api/shop/products) and high-volume Admin views (/admin/customers, /admin/customers/[id], /admin/affiliate) query dedicated Next.js API endpoints for bounded search, filtering, and pagination.',
      },
      {
        title: 'Transport Sanitization & Safe Media Guard',
        detail:
          'sanitizeUsersForTransport() strips user passwords across all API routes and SSR props. SafeImage validates every URL with isSafeNextImageSrc() before rendering Next.js <Image>.',
      },
    ],
    rules: [
      'No secrets are exposed to browser bundles; external exchange-rate fetches use hardcoded allowlisted URLs with 5-second timeouts.',
      'All core business math lives in decoupled lib/*.ts pure modules covered by deterministic node:test unit tests.',
    ],
  },
];

export const PROJECT_ROUTES: ProjectRouteEntry[] = [
  // Storefront
  { path: '/', area: 'Storefront', purpose: 'Dynamic CMS homepage with Hero Slider, Category Carousel, Flash Sales & customizable Product Showcases (Grid/Carousel)', keyTables: ['hero_slides', 'homepage_blocks', 'categories', 'products', 'store_settings'] },
  { path: '/shop', area: 'Storefront', purpose: 'Server-paginated catalog listing (/api/shop/products) with Category hierarchy, Color/Size facets, stock toggle, search & sort', keyTables: ['products', 'product_variations', 'categories', 'store_settings'] },
  { path: '/categories', area: 'Storefront', purpose: 'Visual category tree explorer with nested subcategory counts', keyTables: ['categories', 'product_categories'] },
  { path: '/product/[slug]', area: 'Storefront', purpose: 'Product detail page with hex color swatches, size stock matrix, ?color= deep-link & affiliate share', keyTables: ['products', 'product_attributes', 'product_variations'] },
  { path: '/checkout', area: 'Storefront', purpose: 'Retail checkout with coupons, COD/Wire/YouCan/PayPal, Combined Shop with Wallet pay & cashback preview', keyTables: ['orders', 'order_items', 'coupons', 'payment_gateways', 'wallet_transactions'] },
  { path: '/about', area: 'Storefront', purpose: 'CMS-backed brand story & craftsmanship provenance page', keyTables: ['cms_pages'] },
  { path: '/contact', area: 'Storefront', purpose: 'Customer & wholesale contact inquiry form persisting to Admin inbox', keyTables: ['contact_messages', 'store_settings'] },
  { path: '/login', area: 'Storefront', purpose: 'Customer & Admin sign-in page with demo quick-fill accounts', keyTables: ['users'] },
  { path: '/register', area: 'Storefront', purpose: 'Customer account registration capturing optional upline referral sponsor code', keyTables: ['users'] },

  // Customer Portal
  { path: '/account', area: 'Customer Portal', purpose: 'Customer overview KPIs (combined wallet, isolated affiliate/referral/cashback balances) & recent orders', keyTables: ['users', 'orders', 'commission_records'] },
  { path: '/account/orders', area: 'Customer Portal', purpose: 'Searchable & paginated customer order history', keyTables: ['orders', 'order_items'] },
  { path: '/account/orders/[id]', area: 'Customer Portal', purpose: 'Customer single-order detail view with line items, shipping address, wallet breakdown & timeline', keyTables: ['orders', 'order_items', 'order_notes'] },
  { path: '/account/earnings', area: 'Customer Portal', purpose: 'Wallet & Payout Hub showing isolated Affiliate, Referral & Cashback balances, Combined Shop with Wallet banner, Payout Preference & ledger', keyTables: ['users', 'wallet_transactions', 'payout_requests', 'user_payout_preferences'] },
  { path: '/account/affiliate', area: 'Customer Portal', purpose: 'Affiliate link generator (home/category/product) with % or fixed MAD payout preview & click telemetry', keyTables: ['affiliate_links', 'commission_records'] },
  { path: '/account/affiliate-payouts', area: 'Customer Portal', purpose: 'Isolated Affiliate commission earnings & independent withdrawal workspace (min 200 MAD)', keyTables: ['payout_requests', 'commission_records', 'users'] },
  { path: '/account/network', area: 'Customer Portal', purpose: 'Interactive Referral Program downline tree & Tier 1/2/3 team sales metrics', keyTables: ['users', 'mlm_levels', 'category_mlm_rules', 'commission_records'] },
  { path: '/account/mlm-payouts', area: 'Customer Portal', purpose: 'Isolated Referral Program commission earnings & independent withdrawal workspace (min 200 MAD)', keyTables: ['payout_requests', 'commission_records', 'users'] },
  { path: '/account/cashback', area: 'Customer Portal', purpose: 'Loyalty cashback tracker (2nd+ order eligibility) & qualifying order history', keyTables: ['orders', 'store_settings'] },
  { path: '/account/cashback-payouts', area: 'Customer Portal', purpose: 'Isolated Cashback reward balance & independent withdrawal workspace (min 50 MAD)', keyTables: ['payout_requests', 'orders', 'users'] },
  { path: '/account/wholesale', area: 'Customer Portal', purpose: 'B2B wholesale catalog with tier pricing, isolated wholesale bag & configurable unit minimum gate', keyTables: ['products', 'product_variations', 'store_settings'] },
  { path: '/account/wholesale/checkout', area: 'Customer Portal', purpose: 'Dedicated B2B wholesale checkout supporting Combined Shop with Wallet & payment gateways', keyTables: ['orders', 'order_items', 'payment_gateways', 'wallet_transactions'] },

  // Admin Back Office
  { path: '/admin', area: 'Admin Back Office', purpose: 'Executive Overview KPIs, Recharts 30-day Order Status Chart, gateway revenue & operational alerts', keyTables: ['orders', 'users', 'commission_records', 'products'] },
  { path: '/admin/products', area: 'Admin Back Office', purpose: 'Product catalog table, CSV import/export & low-stock tracking', keyTables: ['products', 'product_attributes', 'product_variations'] },
  { path: '/admin/products/new', area: 'Admin Back Office', purpose: 'Dedicated full-page Simple & Variable product creator with color swatches & affiliate %/fixed overrides', keyTables: ['products', 'product_attributes', 'product_variations', 'product_categories'] },
  { path: '/admin/products/[id]/edit', area: 'Admin Back Office', purpose: 'Dedicated full-page product & SKU variation editor', keyTables: ['products', 'product_attributes', 'product_variations', 'product_categories'] },
  { path: '/admin/categories', area: 'Admin Back Office', purpose: 'Hierarchical category manager with SEO metadata, featured photos & safe Default fallback', keyTables: ['categories', 'product_categories'] },
  { path: '/admin/orders', area: 'Admin Back Office', purpose: 'Order management table, bulk status filtering & quick actions', keyTables: ['orders', 'order_items', 'order_notes'] },
  { path: '/admin/orders/new', area: 'Admin Back Office', purpose: 'Manual admin order builder with customer lookup, retail/wholesale item pricing & stock sync', keyTables: ['orders', 'order_items', 'products', 'users'] },
  { path: '/admin/orders/[id]', area: 'Admin Back Office', purpose: 'Full order detail & post-placement Admin Order Editor (items, qty, prices, shipping, discount, status) with stock delta & commission sync', keyTables: ['orders', 'order_items', 'order_notes', 'products', 'product_variations', 'commission_records'] },
  { path: '/admin/customers', area: 'Admin Back Office', purpose: 'SSR + paginated customer directory with role/status filters & search', keyTables: ['users', 'orders'] },
  { path: '/admin/customers/new', area: 'Admin Back Office', purpose: 'Admin customer & partner creation form with sponsor assignment', keyTables: ['users', 'user_addresses'] },
  { path: '/admin/customers/[id]', area: 'Admin Back Office', purpose: '6-tab customer dossier (Overview, Orders, Affiliate, Referral, Wallet, Payouts) with wallet adjustments', keyTables: ['users', 'orders', 'commission_records', 'wallet_transactions', 'payout_requests'] },
  { path: '/admin/customers/[id]/edit', area: 'Admin Back Office', purpose: 'Admin customer profile, role, sponsor (cycle-checked) & affiliate %/fixed override editor', keyTables: ['users', 'user_addresses'] },
  { path: '/admin/payments', area: 'Admin Back Office', purpose: 'Payment gateway fees/limits configuration & unified payout approval queue', keyTables: ['payment_gateways', 'payout_requests'] },
  { path: '/admin/affiliate', area: 'Admin Back Office', purpose: 'Affiliate partner approvals, % or fixed MAD/unit overrides (global & per-partner), tracking links & attribution rules', keyTables: ['users', 'affiliate_links', 'commission_records', 'store_settings'] },
  { path: '/admin/affiliate-payouts', area: 'Admin Back Office', purpose: 'Dedicated Admin Affiliate payout review, approval & decline-refund queue', keyTables: ['payout_requests', 'users', 'wallet_transactions'] },
  { path: '/admin/mlm', area: 'Admin Back Office', purpose: 'Referral Program global Tier 1/2/3 editor, paginated Category & Wholesale Commission Rules table, and Directory with Upline column', keyTables: ['mlm_levels', 'category_mlm_rules', 'users', 'commission_records'] },
  { path: '/admin/mlm-payouts', area: 'Admin Back Office', purpose: 'Dedicated Admin Referral Program payout review, approval & decline-refund queue', keyTables: ['payout_requests', 'users', 'wallet_transactions'] },
  { path: '/admin/cashback', area: 'Admin Back Office', purpose: 'Cashback rule manager (fixed/percentage, 2nd+ order) & qualifying order ledger', keyTables: ['store_settings', 'orders'] },
  { path: '/admin/cashback-payouts', area: 'Admin Back Office', purpose: 'Dedicated Admin Cashback payout review, approval & decline-refund queue', keyTables: ['payout_requests', 'users', 'wallet_transactions'] },
  { path: '/admin/cms', area: 'Admin Back Office', purpose: 'Storefront Theme & Product Card Designer, Shop Mega Menu configurator, Homepage Builder (Grid/Carousel), Hero slides, CMS pages & inbox', keyTables: ['store_settings', 'homepage_blocks', 'hero_slides', 'cms_pages', 'contact_messages'] },
  { path: '/admin/reports', area: 'Admin Back Office', purpose: 'Revenue, conversion, gateway & commission financial analytics', keyTables: ['orders', 'commission_records', 'payout_requests'] },
  { path: '/admin/settings', area: 'Admin Back Office', purpose: 'Global store branding, VAT, amount/quantity shipping rules, wholesale minimum, upload limits, currency & SMTP templates', keyTables: ['store_settings'] },
  { path: '/admin/dev-space', area: 'Admin Back Office', purpose: 'Interactive Schema Explorer, ERD relations, Architecture guide & PostgreSQL/Prisma DDL generator', keyTables: ['store_settings'] },

  // API Endpoints
  { path: '/api/shop/products', area: 'API Endpoint', method: 'GET / POST', purpose: 'Server-side shop catalog search, category/descendant filter, Color/Size facets, sorting & pagination', keyTables: ['products', 'product_variations', 'categories'] },
  { path: '/api/exchange-rates', area: 'API Endpoint', method: 'GET', purpose: 'Server-cached live MAD -> EUR/USD exchange rate feed with dual free-provider fallback', keyTables: ['store_settings'] },
  { path: '/api/health', area: 'API Endpoint', method: 'GET', purpose: 'Lightweight server liveness healthcheck endpoint', keyTables: ['store_settings'] },
  { path: '/api/admin/customers/query', area: 'API Endpoint', method: 'GET / POST', purpose: 'Sanitized server-side search, role/status filtering & pagination for customer directory', keyTables: ['users', 'orders'] },
  { path: '/api/admin/customers/[id]/query', area: 'API Endpoint', method: 'GET / POST', purpose: 'Sanitized 6-tab customer dossier builder (orders, affiliate, referral, wallet, payouts)', keyTables: ['users', 'orders', 'commission_records', 'wallet_transactions', 'payout_requests'] },
  { path: '/api/admin/affiliate/query', area: 'API Endpoint', method: 'GET / POST', purpose: 'Sanitized affiliate KPI aggregation and paginated partners/links queries', keyTables: ['users', 'affiliate_links', 'commission_records', 'payout_requests'] },
  { path: '/api/affiliate/targets', area: 'API Endpoint', method: 'GET / POST', purpose: 'Searchable combobox endpoint returning bounded published products/categories for link builder', keyTables: ['products', 'categories'] },
];

export const CORE_LIB_MODULES: CoreModuleEntry[] = [
  { file: 'lib/types.ts', domain: 'Schema', purpose: 'Canonical TypeScript domain interfaces, CMS/Theme/MegaMenu configs & union enums', hasUnitTests: false },
  { file: 'lib/store.tsx', domain: 'State', purpose: 'React Context store, localStorage persistence, versioned migrations & state mutations', hasUnitTests: false },
  { file: 'lib/seed.ts', domain: 'Seed', purpose: 'Deterministic demo catalog (simple + variable products), users, orders, category rules & CMS defaults', hasUnitTests: false },
  { file: 'lib/commission-engine.ts', domain: 'Growth', purpose: 'Order totals, sponsor chains, Affiliate (% or fixed) & Category/Wholesale Referral Tier calculator', hasUnitTests: true },
  { file: 'lib/payout-balances.ts', domain: 'Finance', purpose: 'Independent per-program balance calculator (Affiliate/Referral/Cashback) & combined Shop with Wallet waterfall', hasUnitTests: true },
  { file: 'lib/wallet-payment.ts', domain: 'Finance', purpose: 'Full/partial combined wallet checkout evaluation & sequential debit/credit ledger math', hasUnitTests: true },
  { file: 'lib/payout-preferences.ts', domain: 'Finance', purpose: 'Payout destination validation and status transition state machine (incl. bucket decline refunds)', hasUnitTests: true },
  { file: 'lib/cashback.ts', domain: 'Finance', purpose: '2nd+ qualifying order counter, cashback calculation & customer/admin stats', hasUnitTests: true },
  { file: 'lib/customer-earnings-stats.ts', domain: 'Finance', purpose: 'Per-program earnings KPI aggregation across Affiliate, Referral Program, and Cashback', hasUnitTests: true },
  { file: 'lib/referral-upline.ts', domain: 'Growth', purpose: 'Direct upline (name & email) and cycle-safe upline chain resolver for Referral Program directory', hasUnitTests: true },
  { file: 'lib/affiliate-stats.ts', domain: 'Growth', purpose: 'Affiliate partner KPI aggregation, conversion metrics & paginated directory/link queries', hasUnitTests: true },
  { file: 'lib/shop-catalog-query.ts', domain: 'Catalog', purpose: 'Server-side shop filtering, category descendants, Color/Size facets, sorting & pagination', hasUnitTests: true },
  { file: 'lib/storefront-theme.ts', domain: 'CMS', purpose: 'Storefront green product card theme presets, per-section visual resolver & Grid/Carousel helpers', hasUnitTests: true },
  { file: 'lib/mega-menu.ts', domain: 'CMS', purpose: 'Shop mega menu config normalizer, category/subcategory tree & product count resolver', hasUnitTests: true },
  { file: 'lib/homepage-sections.ts', domain: 'CMS', purpose: 'Homepage block ordering, Flash Sales countdown/product selection & category showcase resolver', hasUnitTests: true },
  { file: 'lib/product-variants.ts', domain: 'Catalog', purpose: 'Color swatches, display styles, Cartesian SKU generator, availability matrix & shop facets', hasUnitTests: true },
  { file: 'lib/product-media.ts', domain: 'Catalog', purpose: 'Dynamic image upload size/MIME validation and product gallery helper utilities', hasUnitTests: true },
  { file: 'lib/product-csv.ts', domain: 'Catalog', purpose: 'RFC-4180 CSV parser, WooCommerce/Shopify header auto-mapper & variable product round-trip', hasUnitTests: true },
  { file: 'lib/category-breadcrumbs.ts', domain: 'Catalog', purpose: 'Recursive category breadcrumb trail and descendant ID resolution', hasUnitTests: true },
  { file: 'lib/category-seo.ts', domain: 'Catalog', purpose: 'Category SEO title/meta description fallbacks and slug normalization', hasUnitTests: true },
  { file: 'lib/wholesale-pricing.ts', domain: 'Commerce', purpose: 'B2B wholesale price resolver, configurable minimum-units validator & category filter', hasUnitTests: true },
  { file: 'lib/admin-order.ts', domain: 'Orders', purpose: 'Manual admin order builder with line-item pricing, shipping & stock validation', hasUnitTests: true },
  { file: 'lib/admin-order-edit.ts', domain: 'Orders', purpose: 'Post-placement Admin order editor with SKU stock delta reconciliation & totals/commission sync', hasUnitTests: true },
  { file: 'lib/order-detail.ts', domain: 'Orders', purpose: 'Order detail summary presenter, payment breakdown & customer/admin formatting helpers', hasUnitTests: true },
  { file: 'lib/order-status.ts', domain: 'Orders', purpose: 'Order fulfillment state machine metadata, badge styling & valid status transitions', hasUnitTests: true },
  { file: 'lib/order-analytics.ts', domain: 'Analytics', purpose: '30-day Order Status Distribution aggregator powering Admin Recharts Donut/Bar chart', hasUnitTests: true },
  { file: 'lib/admin-customer.ts', domain: 'Identity', purpose: 'Cycle-safe sponsor validation, safe customer deletion & 6-tab customer dossier builder', hasUnitTests: true },
  { file: 'lib/customer-table-query.ts', domain: 'Query', purpose: 'Reusable pagination & multi-filter query engine for admin customer tables', hasUnitTests: true },
  { file: 'lib/account-table-query.ts', domain: 'Query', purpose: 'Customer portal order, ledger, and payout table search & pagination helpers', hasUnitTests: true },
  { file: 'lib/searchable-combobox.ts', domain: 'UI Logic', purpose: 'Bounded searchable combobox filtering & keyboard selection helpers for affiliate link builder', hasUnitTests: true },
  { file: 'lib/security-utils.ts', domain: 'Security', purpose: 'Transport password redaction and Next.js Image URL safety validation', hasUnitTests: true },
  { file: 'lib/exchange-rates.ts', domain: 'Currency', purpose: 'Exchange-rate payload parsers, staleness checks & MAD/EUR/USD conversion math', hasUnitTests: true },
  { file: 'lib/dev-schema.ts', domain: 'Dev Space', purpose: 'Single-source relational schema metadata, FK graph extractor & PostgreSQL/Prisma DDL generators', hasUnitTests: true },
];

export function extractSchemaRelations(tables: SchemaTable[] = SCHEMA_TABLES): SchemaRelation[] {
  const relations: SchemaRelation[] = [];
  for (const table of tables) {
    for (const col of table.columns) {
      if (!col.references) continue;
      relations.push({
        id: `${table.name}.${col.name}->${col.references.table}.${col.references.column}`,
        fromTable: table.name,
        fromColumn: col.name,
        toTable: col.references.table,
        toColumn: col.references.column,
        cardinality: col.references.cardinality,
        onDelete: col.references.onDelete,
        label: col.references.label,
        selfReferencing: table.name === col.references.table,
      });
    }
  }
  return relations;
}

export function filterSchemaTables(
  tables: SchemaTable[],
  filters: { search?: string; domain?: SchemaDomainId | 'all' }
): SchemaTable[] {
  const q = (filters.search ?? '').trim().toLowerCase();
  const domain = filters.domain ?? 'all';

  return tables.filter((table) => {
    if (domain !== 'all' && table.domain !== domain) return false;
    if (!q) return true;
    const hay = [
      table.name,
      table.displayName,
      table.tsInterface,
      table.summary,
      ...table.columns.map((c) => `${c.name} ${c.sqlType} ${c.description}`),
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}

export function getTableConnections(
  tableName: string,
  relations: SchemaRelation[]
): { outgoing: SchemaRelation[]; incoming: SchemaRelation[] } {
  const outgoing = relations.filter((r) => r.fromTable === tableName);
  const incoming = relations.filter((r) => r.toTable === tableName && r.fromTable !== tableName);
  return { outgoing, incoming };
}

function toPascalCase(snake: string): string {
  return snake
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

function toCamelCase(snake: string): string {
  const pascal = toPascalCase(snake);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

export function generatePostgresSql(
  tables: SchemaTable[] = SCHEMA_TABLES,
  enums: SchemaEnum[] = SCHEMA_ENUMS
): string {
  const lines: string[] = [
    '-- ============================================================================',
    '-- ecoblueher — PostgreSQL Relational Schema DDL',
    `-- Generated from lib/dev-schema.ts (${tables.length} tables, ${enums.length} enums)`,
    '-- Base Accounting Currency: MAD (Moroccan Dirham)',
    '-- ============================================================================',
    '',
  ];

  for (const en of enums) {
    const vals = en.values.map((v) => `'${v}'`).join(', ');
    lines.push(`CREATE TYPE ${en.name} AS ENUM (${vals});`);
  }

  lines.push('');

  for (const table of tables) {
    lines.push(`-- ${table.displayName}: ${table.summary}`);
    lines.push(`CREATE TABLE ${table.name} (`);

    const pkCols = table.columns.filter((c) => c.primaryKey);
    const hasCompositePk = pkCols.length > 1;
    const colLines: string[] = [];

    for (const col of table.columns) {
      const parts: string[] = [`  ${col.name} ${col.sqlType}`];
      if (col.primaryKey && !hasCompositePk) {
        parts.push('PRIMARY KEY');
      }
      if (!col.nullable && !col.primaryKey) {
        parts.push('NOT NULL');
      }
      if (col.unique && !col.primaryKey) {
        parts.push('UNIQUE');
      }
      if (col.defaultValue !== undefined) {
        parts.push(`DEFAULT ${col.defaultValue}`);
      }
      if (col.references) {
        parts.push(
          `REFERENCES ${col.references.table}(${col.references.column}) ON DELETE ${col.references.onDelete}`
        );
      }
      colLines.push(parts.join(' '));
    }

    if (hasCompositePk) {
      colLines.push(`  PRIMARY KEY (${pkCols.map((c) => c.name).join(', ')})`);
    }

    lines.push(colLines.join(',\n'));
    lines.push(');');

    for (const idx of table.indexes) {
      if (idx.startsWith('pk_') || idx.includes('(UNIQUE)')) continue;
      const cleanName = idx.replace(/[^a-zA-Z0-9_]/g, '');
      const inferredCol = cleanName.replace(`idx_${table.name}_`, '');
      if (table.columns.some((c) => c.name === inferredCol)) {
        lines.push(`CREATE INDEX ${cleanName} ON ${table.name} (${inferredCol});`);
      }
    }

    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function generatePrismaSchema(
  tables: SchemaTable[] = SCHEMA_TABLES,
  enums: SchemaEnum[] = SCHEMA_ENUMS
): string {
  const lines: string[] = [
    '// ============================================================================',
    '// ecoblueher — Prisma Schema Specification',
    `// Generated from lib/dev-schema.ts (${tables.length} models, ${enums.length} enums)`,
    '// ============================================================================',
    '',
    'generator client {',
    '  provider = "prisma-client-js"',
    '}',
    '',
    'datasource db {',
    '  provider = "postgresql"',
    '  url      = env("DATABASE_URL")',
    '}',
    '',
  ];

  for (const en of enums) {
    lines.push(`enum ${toPascalCase(en.name)} {`);
    for (const val of en.values) {
      lines.push(`  ${val}`);
    }
    lines.push('}');
    lines.push('');
  }

  for (const table of tables) {
    const modelName = toPascalCase(table.name);
    const pkCols = table.columns.filter((c) => c.primaryKey);
    const hasCompositePk = pkCols.length > 1;

    lines.push(`/// ${table.summary}`);
    lines.push(`model ${modelName} {`);

    for (const col of table.columns) {
      const fieldName = toCamelCase(col.name);
      const attrs: string[] = [];
      if (col.primaryKey && !hasCompositePk) attrs.push('@id');
      if (col.unique && !col.primaryKey) attrs.push('@unique');
      if (col.defaultValue === 'NOW()') {
        attrs.push('@default(now())');
      } else if (col.defaultValue === 'TRUE') {
        attrs.push('@default(true)');
      } else if (col.defaultValue === 'FALSE') {
        attrs.push('@default(false)');
      } else if (col.defaultValue && /^\d+(\.\d+)?$/.test(col.defaultValue)) {
        attrs.push(`@default(${col.defaultValue})`);
      }
      if (fieldName !== col.name) {
        attrs.push(`@map("${col.name}")`);
      }
      lines.push(`  ${fieldName.padEnd(28)} ${col.prismaType.padEnd(20)} ${attrs.join(' ')}`.trimEnd());

      if (col.references) {
        const targetModel = toPascalCase(col.references.table);
        const relFieldName = toCamelCase(col.name.replace(/_id$/, '').replace(/_code$/, ''));
        const safeRelField = relFieldName === fieldName ? `${relFieldName}Ref` : relFieldName;
        const nullableSuffix = col.nullable ? '?' : '';
        const onDeletePrisma =
          col.references.onDelete === 'CASCADE'
            ? 'Cascade'
            : col.references.onDelete === 'SET NULL'
              ? 'SetNull'
              : 'Restrict';
        lines.push(
          `  ${safeRelField.padEnd(28)} ${(targetModel + nullableSuffix).padEnd(20)} @relation(fields: [${fieldName}], references: [${toCamelCase(col.references.column)}], onDelete: ${onDeletePrisma})`
        );
      }
    }

    if (hasCompositePk) {
      lines.push(`  @@id([${pkCols.map((c) => toCamelCase(c.name)).join(', ')}])`);
    }
    lines.push(`  @@map("${table.name}")`);
    lines.push('}');
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}
