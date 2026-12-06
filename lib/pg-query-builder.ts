/**
 * PostgreSQL Query Builder — Drop-in replacement for @supabase/supabase-js
 *
 * Implements the Supabase chainable query API but executes directly against
 * PostgreSQL via the `pg` pool in lib/db.ts.
 *
 * Supported methods:
 *   from, select, insert, update, delete, upsert
 *   eq, neq, gt, gte, lt, lte, in, not, is, or, ilike, like, filter, contains
 *   order, limit, range, single, maybeSingle
 *
 * Return format: always `{ data, error }` to match Supabase conventions.
 */

import { db } from '@/lib/db';
import { hasEmbeds, parseSelect, loadMeta, buildEmbedSql, type ParsedSelect, type EmbedFilter, type DbMeta } from '@/lib/pg-embed';

// ─── Types ────────────────────────────────────────────────────────────────────

type PgError = { message: string; code?: string; details?: string; hint?: string; [key: string]: any };
type PgResponse = { data: any; error: PgError | null; count?: number };
type SupabaseResponse<T> = Promise<{ data: T | null; error: PgError | null; count?: number }>;
type SupabaseListResponse<T> = Promise<{ data: T[] | null; error: PgError | null; count?: number }>;

type OrderOption = { ascending?: boolean; nullsFirst?: boolean };
type WhereClause = { sql: string; params: any[] };

type Operation = 'select' | 'insert' | 'update' | 'delete' | 'upsert';

// ─── Helper Utilities ─────────────────────────────────────────────────────────

let _paramIdx = 0;
function nextParam(): string {
  _paramIdx++;
  return `$${_paramIdx}`;
}

function escapeIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

// ─── or() filter parsing ──────────────────────────────────────────────────────

const SAFE_IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

const OR_OPS: Record<string, string> = {
  eq: '=', neq: '!=', gt: '>', gte: '>=', lt: '<', lte: '<=',
  like: 'LIKE', ilike: 'ILIKE',
};

const OR_IS_VALUES: Record<string, string> = { null: 'NULL', true: 'TRUE', false: 'FALSE' };

/** Split on commas that are not inside parentheses or double quotes. */
function splitTopLevel(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inQuotes = false;
  let current = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      current += ch;
      if (ch === '\\' && i + 1 < input.length) {
        current += input[++i];
      } else if (ch === '"') {
        inQuotes = false;
      }
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (inQuotes || depth !== 0) throw new Error('or(): unbalanced quotes or parentheses');
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/** PostgREST-style value: strip surrounding double quotes and unescape \" and \\. */
function unquoteOrValue(value: string): string {
  const v = value.trim();
  if (v.length >= 2 && v.startsWith('"') && v.endsWith('"')) {
    return v.slice(1, -1).replace(/\\(["\\])/g, '$1');
  }
  return v;
}

/** Parse "col1, col2, col3" or "*" or "col1!inner(col2)" into safe SQL */
function buildSelectCols(cols: string): string {
  if (!cols || cols.trim() === '*') return '*';
  // For complex relational selects (joins/nested) — just pass through simplified
  // We only support flat column lists; nested relations are resolved to *
  const cleaned = cols
    .split(',')
    .map(c => {
      const col = c.trim();
      // Strip relation hints like "table!inner(col)" → just "*"
      if (col.includes('(') || col.includes('!')) return '*';
      if (col === '*') return '*';
      // Handle aliased: "col as alias"
      if (col.toLowerCase().includes(' as ')) return col;
      return escapeIdent(col);
    })
    .filter(Boolean);
  const hasWildcard = cleaned.includes('*');
  return hasWildcard ? '*' : cleaned.join(', ');
}

// ─── Query Builder Class ───────────────────────────────────────────────────────

class PgQueryBuilder<T = any> {
  private _table: string;
  private _operation: Operation = 'select';
  private _selectCols: string = '*';
  private _whereClauses: WhereClause[] = [];
  private _params: any[] = [];
  private _orderClauses: string[] = [];
  private _limitVal: number | null = null;
  private _rangeFrom: number | null = null;
  private _rangeTo: number | null = null;
  private _isSingle: boolean = false;
  private _isMaybeSingle: boolean = false;
  private _insertData: any | any[] | null = null;
  private _updateData: any | null = null;
  private _upsertData: any | any[] | null = null;
  private _upsertOnConflict: string | null = null;
  private _upsertIgnoreDuplicates: boolean = false;
  private _returningAll: boolean = false;
  private _returningCols: string = '*';
  private _paramOffset: number = 0;
  private _isCountOnly: boolean = false; // head: true — only return count
  private _parsed: ParsedSelect | null = null; // select dengan relasi bersarang
  private _dotted: EmbedFilter[] = []; // filter pada kolom relasi, mis. 'programs.batch_id'
  private _buildError: string | null = null; // filter tidak valid → query gagal, tidak dieksekusi

  constructor(table: string) {
    this._table = table;
    this._params = [];
  }

  // ── Cloning helper ──
  private _addParam(value: any): string {
    let paramVal = value;
    if (
      value !== null &&
      value !== undefined &&
      typeof value === 'object' &&
      !(value instanceof Date) &&
      !Buffer.isBuffer(value)
    ) {
      if (Array.isArray(value)) {
        if (value.length > 0 && typeof value[0] === 'object' && value[0] !== null && !(value[0] instanceof Date)) {
          paramVal = JSON.stringify(value);
        }
      } else {
        paramVal = JSON.stringify(value);
      }
    }
    this._params.push(paramVal);
    return `$${this._params.length}`;
  }

  // Filter pada kolom relasi ('alias.kolom') dipetakan ke subquery relasi saat SQL dibangun.
  private _addFilter(column: string, make: (colSql: string) => string): void {
    const dot = column.indexOf('.');
    if (dot > 0 && !column.includes('->')) {
      this._dotted.push({ prefix: column.slice(0, dot), col: column.slice(dot + 1), make });
    } else {
      this._whereClauses.push({ sql: make(escapeIdent(column)), params: [] });
    }
  }

  // ── Column selection ──
  // Supabase semantics: `.select()` setelah `.insert()`/`.update()`/`.upsert()`/`.delete()`
  // hanya menentukan kolom yang di-RETURN, BUKAN mengubah operasi menjadi SELECT.
  // Jika kita reset ke 'select', operasi tulis diam-diam dibatalkan → bug fatal.
  select(columns: string = '*', options?: { count?: 'exact' | 'estimated' | 'planned'; head?: boolean }): this {
    if (this._operation !== 'select') {
      // Chain DML: from().insert(...).select() — jangan ubah operation, cukup tandai return
      this._returningAll = true;
      this._returningCols = buildSelectCols(columns);
      return this;
    }
    if (columns && hasEmbeds(columns)) {
      this._parsed = parseSelect(columns);
    } else {
      this._parsed = null;
      this._selectCols = buildSelectCols(columns);
    }
    if (options?.head === true) {
      this._isCountOnly = true;
    }
    return this;
  }

  // ── DML operations ──
  insert(data: any | any[]): this {
    this._operation = 'insert';
    this._insertData = data;
    this._returningAll = true;
    return this;
  }

  update(data: any): this {
    this._operation = 'update';
    this._updateData = data;
    this._returningAll = true;
    return this;
  }

  delete(): this {
    this._operation = 'delete';
    this._returningAll = true;
    return this;
  }

  upsert(data: any | any[], options?: { onConflict?: string; ignoreDuplicates?: boolean }): this {
    this._operation = 'upsert';
    this._upsertData = data;
    this._upsertOnConflict = options?.onConflict || null;
    this._upsertIgnoreDuplicates = options?.ignoreDuplicates === true;
    this._returningAll = true;
    return this;
  }

  // ── WHERE filters ──
  eq(column: string, value: any): this {
    const p = this._addParam(value);
    this._addFilter(column, c => `${c} = ${p}`);
    return this;
  }

  neq(column: string, value: any): this {
    const p = this._addParam(value);
    this._addFilter(column, c => `${c} != ${p}`);
    return this;
  }

  gt(column: string, value: any): this {
    const p = this._addParam(value);
    this._addFilter(column, c => `${c} > ${p}`);
    return this;
  }

  gte(column: string, value: any): this {
    const p = this._addParam(value);
    this._addFilter(column, c => `${c} >= ${p}`);
    return this;
  }

  lt(column: string, value: any): this {
    const p = this._addParam(value);
    this._addFilter(column, c => `${c} < ${p}`);
    return this;
  }

  lte(column: string, value: any): this {
    const p = this._addParam(value);
    this._addFilter(column, c => `${c} <= ${p}`);
    return this;
  }

  is(column: string, value: null | boolean): this {
    if (value === null) {
      this._addFilter(column, c => `${c} IS NULL`);
    } else {
      const p = this._addParam(value);
      this._addFilter(column, c => `${c} IS ${p}`);
    }
    return this;
  }

  not(column: string, operator: string, value: any): this {
    const op = operator.toUpperCase();
    if (op === 'IS' && value === null) {
      this._addFilter(column, c => `${c} IS NOT NULL`);
    } else if (op === 'IN') {
      const vals = Array.isArray(value) ? value : [value];
      const placeholders = vals.map((v: any) => this._addParam(v)).join(', ');
      this._addFilter(column, c => `${c} NOT IN (${placeholders})`);
    } else if (op === 'EQ') {
      const p = this._addParam(value);
      this._addFilter(column, c => `${c} != ${p}`);
    } else {
      const p = this._addParam(value);
      this._addFilter(column, c => `NOT (${c} ${op} ${p})`);
    }
    return this;
  }

  in(column: string, values: any[]): this {
    if (!values || values.length === 0) {
      // No match — add impossible condition
      this._whereClauses.push({ sql: `FALSE`, params: [] });
      return this;
    }
    const placeholders = values.map((v: any) => this._addParam(v)).join(', ');
    this._addFilter(column, c => `${c} IN (${placeholders})`);
    return this;
  }

  ilike(column: string, pattern: string): this {
    const p = this._addParam(pattern);
    this._addFilter(column, c => `${c} ILIKE ${p}`);
    return this;
  }

  like(column: string, pattern: string): this {
    const p = this._addParam(pattern);
    this._addFilter(column, c => `${c} LIKE ${p}`);
    return this;
  }

  contains(column: string, value: any): this {
    // Use to_jsonb() so @> works seamlessly on both text[] (e.g. users.roles) and jsonb columns
    const p = this._addParam(JSON.stringify(value));
    this._addFilter(column, c => `to_jsonb(${c}) @> ${p}::jsonb`);
    return this;
  }

  filter(column: string, operator: string, value: any): this {
    const opMap: Record<string, string> = {
      eq: '=', neq: '!=', gt: '>', gte: '>=', lt: '<', lte: '<=',
      like: 'LIKE', ilike: 'ILIKE', is: 'IS', in: 'IN',
      cs: '@>', cd: '<@',
    };
    const sqlOp = opMap[operator] || operator;
    if (sqlOp === 'IN') {
      const vals = Array.isArray(value) ? value : [value];
      const placeholders = vals.map((v: any) => this._addParam(v)).join(', ');
      this._addFilter(column, c => `${c} IN (${placeholders})`);
    } else {
      const p = this._addParam(value);
      this._addFilter(column, c => `${c} ${sqlOp} ${p}`);
    }
    return this;
  }

  /**
   * OR conditions — accepts Supabase/PostgREST-style string only:
   *   "col.op.val,col2.not.op2.val2,and(col3.eq.x,col4.in.(a,b))"
   * Columns must be plain identifiers and operators come from a fixed allow-list;
   * every value is bound as a parameter. Anything unparseable fails the query
   * (never passed through as raw SQL).
   * Example: .or("status.eq.active,status.eq.pending")
   */
  or(conditions: string, _options?: { foreignTable?: string }): this {
    try {
      const sql = this._parseOrGroup(conditions, 'OR');
      this._whereClauses.push({ sql, params: [] });
    } catch (err: any) {
      this._buildError = err?.message || 'Invalid or() filter';
    }
    return this;
  }

  private _parseOrGroup(conditions: string, joiner: 'AND' | 'OR'): string {
    const parts = splitTopLevel(conditions);
    if (parts.length === 0) throw new Error('or(): empty filter');
    return `(${parts.map(p => this._parseOrCondition(p)).join(` ${joiner} `)})`;
  }

  private _parseOrCondition(raw: string): string {
    const part = raw.trim();
    const group = part.match(/^(and|or)\(([\s\S]*)\)$/);
    if (group) return this._parseOrGroup(group[2], group[1] === 'and' ? 'AND' : 'OR');

    const firstDot = part.indexOf('.');
    if (firstDot <= 0) throw new Error(`or(): invalid condition "${part}"`);
    const col = part.slice(0, firstDot);
    if (!SAFE_IDENT_RE.test(col)) throw new Error(`or(): invalid column "${col}"`);

    let rest = part.slice(firstDot + 1);
    let negate = false;
    if (rest.startsWith('not.')) {
      negate = true;
      rest = rest.slice(4);
    }
    const opDot = rest.indexOf('.');
    if (opDot <= 0) throw new Error(`or(): invalid condition "${part}"`);
    const op = rest.slice(0, opDot);
    const val = rest.slice(opDot + 1);
    const c = escapeIdent(col);

    if (op === 'is' || ((op === 'eq' || op === 'neq') && val === 'null')) {
      const literal = OR_IS_VALUES[val];
      if (!literal) throw new Error(`or(): invalid "is" value "${val}"`);
      const isNot = negate !== (op === 'neq');
      return `${c} IS ${isNot ? 'NOT ' : ''}${literal}`;
    }

    if (op === 'in') {
      const list = val.match(/^\(([\s\S]*)\)$/);
      if (!list) throw new Error(`or(): invalid "in" list "${val}"`);
      const items = splitTopLevel(list[1]).map(unquoteOrValue);
      if (items.length === 0) return negate ? 'TRUE' : 'FALSE';
      const placeholders = items.map(v => this._addParam(v)).join(', ');
      return `${c} ${negate ? 'NOT IN' : 'IN'} (${placeholders})`;
    }

    const sqlOp = OR_OPS[op];
    if (!sqlOp) throw new Error(`or(): unsupported operator "${op}"`);
    const p = this._addParam(unquoteOrValue(val));
    return negate ? `NOT (${c} ${sqlOp} ${p})` : `${c} ${sqlOp} ${p}`;
  }

  // ── Ordering and pagination ──
  order(column: string, options?: OrderOption): this {
    const dir = options?.ascending === false ? 'DESC' : 'ASC';
    const nulls = options?.nullsFirst ? 'NULLS FIRST' : '';
    this._orderClauses.push(`${escapeIdent(column)} ${dir} ${nulls}`.trim());
    return this;
  }

  limit(count: number): this {
    this._limitVal = count;
    return this;
  }

  range(from: number, to: number): this {
    this._rangeFrom = from;
    this._rangeTo = to;
    return this;
  }

  // ── Single row modifiers ──
  single(): this {
    this._isSingle = true;
    this._limitVal = 1;
    return this;
  }

  maybeSingle(): this {
    this._isMaybeSingle = true;
    this._limitVal = 1;
    return this;
  }

  // ── SQL building ──
  private _buildWhere(extra: string[] = [], dotted: EmbedFilter[] = this._dotted): string {
    const parts = this._whereClauses.map(c => c.sql);
    // Filter pada kolom relasi yang tidak cocok dengan relasi manapun -> kolom bertabel ("tabel"."kolom")
    for (const f of dotted) parts.push(f.make(`${escapeIdent(f.prefix)}.${escapeIdent(f.col)}`));
    parts.push(...extra);
    return parts.length ? 'WHERE ' + parts.join(' AND ') : '';
  }

  private _buildInsertSQL(data: any | any[]): string {
    const rows = Array.isArray(data) ? data : [data];
    if (rows.length === 0) throw new Error('insert: no data provided');
    const keys = Object.keys(rows[0]);
    const cols = keys.map(escapeIdent).join(', ');
    const valueSets = rows.map(row => {
      const placeholders = keys.map(k => this._addParam(row[k])).join(', ');
      return `(${placeholders})`;
    }).join(', ');
    return `INSERT INTO ${escapeIdent(this._table)} (${cols}) VALUES ${valueSets} RETURNING *`;
  }

  private _buildUpdateSQL(data: any): string {
    const keys = Object.keys(data);
    if (keys.length === 0) throw new Error('update: no data provided');
    const setClauses = keys.map(k => `${escapeIdent(k)} = ${this._addParam(data[k])}`).join(', ');
    const where = this._buildWhere();
    return `UPDATE ${escapeIdent(this._table)} SET ${setClauses} ${where} RETURNING *`;
  }

  private _buildDeleteSQL(): string {
    const where = this._buildWhere();
    return `DELETE FROM ${escapeIdent(this._table)} ${where} RETURNING *`;
  }

  private _buildUpsertSQL(data: any | any[]): string {
    const rows = Array.isArray(data) ? data : [data];
    if (rows.length === 0) throw new Error('upsert: no data provided');
    const keys = Object.keys(rows[0]);
    const cols = keys.map(escapeIdent).join(', ');
    const valueSets = rows.map(row => {
      const placeholders = keys.map(k => this._addParam(row[k])).join(', ');
      return `(${placeholders})`;
    }).join(', ');
    const conflictCols = this._upsertOnConflict
      ? this._upsertOnConflict.split(',').map(s => s.trim()).filter(Boolean)
      : ['id'];
    const conflictTarget = conflictCols.map(escapeIdent).join(', ');
    const updateClauses = keys
      .filter(k => k !== 'id' && !conflictCols.includes(k))
      .map(k => `${escapeIdent(k)} = EXCLUDED.${escapeIdent(k)}`)
      .join(', ');
    const onConflict = (this._upsertIgnoreDuplicates || !updateClauses)
      ? `ON CONFLICT (${conflictTarget}) DO NOTHING`
      : `ON CONFLICT (${conflictTarget}) DO UPDATE SET ${updateClauses}`;
    return `INSERT INTO ${escapeIdent(this._table)} (${cols}) VALUES ${valueSets} ${onConflict} RETURNING *`;
  }

  private _buildSelectSQL(meta?: DbMeta): string {
    let selectList = this._selectCols;
    let where: string;
    if (this._parsed && meta) {
      const emb = buildEmbedSql(this._table, this._parsed, this._dotted, meta);
      selectList = emb.selectList;
      where = this._buildWhere(emb.extraWhere, emb.unmatchedFilters);
    } else {
      where = this._buildWhere();
    }
    const order = this._orderClauses.length > 0
      ? `ORDER BY ${this._orderClauses.join(', ')}`
      : '';
    let pagination = '';
    if (this._rangeFrom !== null && this._rangeTo !== null) {
      const count = this._rangeTo - this._rangeFrom + 1;
      const offsetP = this._addParam(this._rangeFrom);
      pagination = `LIMIT ${count} OFFSET ${offsetP}`;
    } else if (this._limitVal !== null) {
      const limitP = this._addParam(this._limitVal);
      pagination = `LIMIT ${limitP}`;
    }
    return `SELECT ${selectList} FROM ${escapeIdent(this._table)} ${where} ${order} ${pagination}`.trim().replace(/\s+/g, ' ');
  }

  // ── Execution — resolves Promise via `.then()` / `await` ──
  then<TResult1 = PgResponse, TResult2 = never>(
    onfulfilled?: ((value: PgResponse) => TResult1 | PromiseLike<TResult1>) | null | undefined,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null | undefined
  ): Promise<TResult1 | TResult2> {
    return this._execute().then(onfulfilled, onrejected);
  }

  private async _execute(): Promise<PgResponse> {
    if (this._buildError) {
      return { data: null, error: { message: this._buildError, code: 'PGRST100' } };
    }
    try {
      let sql: string;
      switch (this._operation) {
        case 'insert':
          sql = this._buildInsertSQL(this._insertData);
          break;
        case 'update':
          sql = this._buildUpdateSQL(this._updateData);
          break;
        case 'delete':
          sql = this._buildDeleteSQL();
          break;
        case 'upsert':
          sql = this._buildUpsertSQL(this._upsertData);
          break;
        default:
          // head: true → COUNT(*) only (Supabase pattern for stats)
          if (this._isCountOnly) {
            const where = this._buildWhere();
            sql = `SELECT COUNT(*) AS _count FROM ${escapeIdent(this._table)} ${where}`.trim().replace(/\s+/g, ' ');
            const countResult = await db.query(sql, this._params);
            const count = parseInt(countResult.rows[0]?._count ?? '0', 10);
            return { data: null, count, error: null };
          }
          sql = this._buildSelectSQL(this._parsed ? await loadMeta() : undefined);
      }

      const result = await db.query(sql, this._params);
      const rows = result.rows;

      // DML operations that modify data
      if (this._operation !== 'select') {
        // If single insert/update, return single object; else return array
        const isMultiRow = Array.isArray(
          this._operation === 'insert' ? this._insertData :
          this._operation === 'upsert' ? this._upsertData : null
        );
        const returnData = isMultiRow ? rows : (rows[0] || null);
        return { data: returnData, error: null };
      }

      // SELECT
      if (this._isSingle) {
        if (rows.length === 0) {
          return {
            data: null,
            error: { message: 'No rows found', code: 'PGRST116', details: 'The result contains 0 rows' }
          };
        }
        return { data: rows[0], error: null };
      }

      if (this._isMaybeSingle) {
        return { data: rows[0] || null, error: null };
      }

      return { data: rows, count: rows.length, error: null };
    } catch (err: any) {
      const pgCode = err.code || 'DB_ERROR';
      return {
        data: null,
        error: {
          message: err.message || 'Database error',
          code: pgCode,
          details: err.detail || undefined,
        }
      };
    }
  }
}

// ─── Client Factory ───────────────────────────────────────────────────────────

class PgClient {
  from(table: string): PgQueryBuilder {
    return new PgQueryBuilder(table);
  }

  async rpc(fnName: string, args?: Record<string, any>): Promise<{ data: any; error: any }> {
    try {
      if (fnName === 'admin_exec_sql' || fnName === 'exec_sql') {
        const queryText = args?.sql || args?.query || '';
        const result = await db.query(queryText);
        return { data: result.rows, error: null };
      }
      if (fnName === 'query') {
        const queryText = args?.query_text || args?.query || '';
        const result = await db.query(queryText);
        return { data: result.rows, error: null };
      }
      if (!args || Object.keys(args).length === 0) {
        const result = await db.query(`SELECT * FROM "${fnName}"()`);
        return { data: result.rows, error: null };
      }
      const keys = Object.keys(args);
      const paramPlaceholders = keys.map((k, i) => `"${k}" := $${i + 1}`).join(', ');
      const values = keys.map(k => args[k]);
      const result = await db.query(`SELECT * FROM "${fnName}"(${paramPlaceholders})`, values);
      return {
        data: result.rows.length === 1 && result.rows[0][fnName] !== undefined
          ? result.rows[0][fnName]
          : result.rows,
        error: null,
      };
    } catch (err: any) {
      console.error(`[RPC ${fnName}] Error:`, err);
      return { data: null, error: { message: err.message, code: err.code } };
    }
  }
}

/**
 * auth.admin — Native PostgreSQL implementations of Supabase Auth Admin API.
 * Operates on the `users` table directly instead of Supabase's auth.users.
 */
const pgAuthAdmin = {
  /** Update a user's fields (email, password, metadata) by ID */
  updateUserById: async (userId: string, updates: {
    email?: string;
    password?: string;
    email_confirm?: boolean;
    user_metadata?: Record<string, any>;
    [key: string]: any;
  }) => {
    try {
      const fields: string[] = [];
      const params: any[] = [];

      if (updates.email) {
        params.push(updates.email.toLowerCase().trim());
        fields.push(`"email" = $${params.length}`);
      }
      if (updates.password) {
        // Hash password using bcrypt (same as lib/auth.ts)
        const bcrypt = await import('bcryptjs');
        const hash = await bcrypt.hash(updates.password, 12);
        params.push(hash);
        fields.push(`"password_hash" = $${params.length}`);
        // New password revokes all existing sessions
        fields.push(`"session_version" = "session_version" + 1`);
      }
      if (updates.user_metadata) {
        params.push(JSON.stringify(updates.user_metadata));
        fields.push(`"user_metadata" = $${params.length}`);
      }

      params.push(new Date().toISOString());
      fields.push(`"updated_at" = $${params.length}`);

      if (fields.length === 0) return { data: null, error: null };

      params.push(userId);
      const sql = `UPDATE "users" SET ${fields.join(', ')} WHERE "id" = $${params.length} RETURNING *`;
      const result = await db.query(sql, params);
      return { data: { user: result.rows[0] || null }, error: null };
    } catch (err: any) {
      return { data: null, error: { message: err.message, code: err.code } };
    }
  },

  /** Get a user by ID */
  getUserById: async (userId: string) => {
    try {
      const result = await db.query('SELECT * FROM "users" WHERE "id" = $1 LIMIT 1', [userId]);
      if (result.rows.length === 0) {
        return { data: null, error: { message: 'User not found', code: 'USER_NOT_FOUND' } };
      }
      return { data: { user: result.rows[0] }, error: null };
    } catch (err: any) {
      return { data: null, error: { message: err.message } };
    }
  },

  /** List all users (paginated) */
  listUsers: async (opts?: { perPage?: number; page?: number }) => {
    try {
      const perPage = opts?.perPage || 1000;
      const offset = ((opts?.page || 1) - 1) * perPage;
      const result = await db.query(
        'SELECT * FROM "users" ORDER BY "created_at" DESC LIMIT $1 OFFSET $2',
        [perPage, offset]
      );
      return { data: { users: result.rows }, error: null };
    } catch (err: any) {
      return { data: { users: [] }, error: { message: err.message } };
    }
  },

  /** Create a new user */
  createUser: async (attrs: {
    email: string;
    password?: string;
    email_confirm?: boolean;
    user_metadata?: Record<string, any>;
    [key: string]: any;
  }) => {
    try {
      const { v4: uuidv4 } = await import('uuid');
      let passwordHash: string | null = null;
      if (attrs.password) {
        const bcrypt = await import('bcryptjs');
        passwordHash = await bcrypt.hash(attrs.password, 12);
      }
      const result = await db.query(
        `INSERT INTO "users" ("id","email","password_hash","full_name","role","roles","is_active","created_at","updated_at")
         VALUES ($1,$2,$3,$4,$5,$6,true,NOW(),NOW()) RETURNING *`,
        [
          uuidv4(),
          attrs.email.toLowerCase().trim(),
          passwordHash,
          attrs.user_metadata?.full_name || attrs.email.split('@')[0],
          'calon_thalibah',
          ['calon_thalibah'],
        ]
      );
      return { data: { user: result.rows[0] }, error: null };
    } catch (err: any) {
      return { data: null, error: { message: err.message, code: err.code } };
    }
  },

  /** Delete a user by ID */
  deleteUser: async (userId: string) => {
    try {
      await db.query('DELETE FROM "users" WHERE "id" = $1', [userId]);
      return { data: null, error: null };
    } catch (err: any) {
      return { data: null, error: { message: err.message } };
    }
  },
};

/**
 * Creates a PostgreSQL-backed client that is API-compatible with
 * `@supabase/supabase-js`'s `createClient()` return value.
 *
 * Auth methods are stubs — real auth is handled by lib/auth.ts.
 * auth.admin methods are implemented via direct pg queries.
 */
export function createPgClient() {
  const client = new PgClient();
  return {
    from: (table: string) => client.from(table),
    rpc: (fnName: string, args?: Record<string, any>) => client.rpc(fnName, args),
    auth: {
      getUser: async () => ({ data: { user: null }, error: null }),
      getSession: async () => ({ data: { session: null }, error: null }),
      signOut: async () => ({ error: null }),
      // Supabase Auth Admin API — implemented via direct PostgreSQL
      admin: pgAuthAdmin,
    },
    // Storage stub — Supabase Storage is not available.
    // File uploads must be migrated to local filesystem (lib/upload.ts).
    storage: {
      from: (_bucket: string) => ({
        upload: async (_path: string, _file: any, _opts?: any) => {
          console.warn('[storage stub] upload() called — migrate to local filesystem');
          return { data: null, error: { message: 'Supabase Storage removed. Use local file upload.' } };
        },
        remove: async (_paths: string[]) => {
          console.warn('[storage stub] remove() called — file cleanup is now manual');
          return { data: null, error: null };
        },
        getPublicUrl: (_path: string) => ({
          data: { publicUrl: '' },
        }),
        download: async (_path: string) => {
          return { data: null, error: { message: 'Storage not available' } };
        },
        list: async (_prefix?: string) => {
          return { data: [], error: null };
        },
      }),
    },
  };
}

export { PgQueryBuilder, PgClient };
