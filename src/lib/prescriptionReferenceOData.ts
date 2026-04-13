/**
 * Server-only: OAuth2 client credentials + CAP OData v4.
 * Prescription rows are loaded with $filter on ZSalesOrderItemID (configurable).
 * Client secret: prefer `.cap-client-secret` in project root (raw text, $ safe) or env fallbacks.
 */

import fs from "fs";
import path from "path";
import type { PrescriptionReferenceRow } from "@/data/mockPrescriptionReferences";
import type { PrescriptionMappingHint } from "@/types/prescriptionReferenceApi";

const CAP_SECRET_FILENAME = ".cap-client-secret";

function readCapClientSecretFile(): string | undefined {
  try {
    const p = path.join(process.cwd(), CAP_SECRET_FILENAME);
    if (!fs.existsSync(p)) return undefined;
    const raw = fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "").trim();
    if (!raw) return undefined;
    return raw;
  } catch {
    return undefined;
  }
}

function buildInsensitiveMap(
  obj: Record<string, unknown>,
): Map<string, unknown> {
  return new Map(
    Object.entries(obj).map(([k, v]) => [k.toLowerCase(), v]),
  );
}

function pick(
  map: Map<string, unknown>,
  keys: string[],
): unknown {
  for (const key of keys) {
    const v = map.get(key.toLowerCase());
    if (v === undefined || v === null) continue;
    if (typeof v === "string" && v.trim() === "") continue;
    return v;
  }
  return undefined;
}

/**
 * CustBO_Order_PrescriptionReference (Clini Med) — UI column bindings:
 * Prescription ID → ZPrescriptionID | Matched quantity → ZMatchedQuantity | User name → ZUserName
 * Created on → createdAt (managed)
 */
const PRESCRIPTION_ID_KEYS = [
  "ZPrescriptionID",
  "prescriptionId",
  "PrescriptionId",
  "prescriptionID",
  "PrescriptionID",
  "prescription_id",
  "Prescription_Id",
  "prescription_Id",
  "prescriptionCode",
  "PrescriptionCode",
  "prescriptionNumber",
  "PrescriptionNumber",
  "prescriptionRef",
  "prescriptionRefId",
  "PrescriptionRefId",
  "referenceId",
  "ReferenceId",
  "referenceCode",
  "ReferenceCode",
  "externalId",
  "ExternalId",
  "businessKey",
  "BusinessKey",
  "Code",
  "code",
  "prescriptionUUID",
  "PrescriptionUUID",
  "prescriptionUuid",
  "ID",
  "id",
  "uuid",
  "UUID",
];

const MATCHED_QUANTITY_KEYS = [
  "ZMatchedQuantity",
  "matchedQuantity",
  "MatchedQuantity",
  "matchQuantity",
  "MatchQuantity",
  "matched_quantity",
  "MatchedQty",
  "matchedQty",
  "quantity",
  "Quantity",
];

/** Record creation (CAP / OData / managed aspects). */
const CREATION_KEYS = [
  "createdAt",
  "CreatedAt",
  "creationDateTime",
  "CreationDateTime",
  "createdOn",
  "CreatedOn",
  "created",
  "Created",
  "modifiedAt",
  "ModifiedAt",
];

/** Display name — ZUserName (not ZUserID / createdBy). */
const USER_NAME_KEYS = [
  "ZUserName",
  "userName",
  "UserName",
  "User_Name",
  "username",
  "UserDescriptionName",
  "createdByName",
  "CreatedByName",
  "lastChangedByName",
  "LastChangedByName",
];

/** Technical keys for row identity / future item filter — not shown in UI. */
const ITEM_UUID_KEYS = [
  "ZSalesOrderItemID",
  "ZPrescriptionItemUUID",
  "itemUUID",
  "ItemUUID",
  "itemUuid",
  "salesOrderItemUUID",
  "SalesOrderItemUUID",
  "orderItemUUID",
  "OrderItemUUID",
  "sOItemUUID",
  "SOItemUUID",
];

function toIsoDateString(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") {
    const t = Date.parse(value);
    if (!Number.isNaN(t)) return new Date(t).toISOString();
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value).toISOString();
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  return "";
}

function toNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function mapEntityToRow(
  entity: Record<string, unknown>,
  deepLinkTemplate: string | undefined,
): PrescriptionReferenceRow | null {
  const map = buildInsensitiveMap(entity);

  const customPrescriptionIdField =
    process.env.CLINIMED_ODATA_PRESCRIPTION_ID_FIELD?.trim();
  const prescriptionIdKeys = customPrescriptionIdField
    ? [customPrescriptionIdField, ...PRESCRIPTION_ID_KEYS]
    : PRESCRIPTION_ID_KEYS;

  const prescriptionIdRaw = pick(map, prescriptionIdKeys);
  const prescriptionId =
    prescriptionIdRaw !== undefined && prescriptionIdRaw !== null
      ? String(prescriptionIdRaw).trim()
      : "";
  if (!prescriptionId) {
    return null;
  }

  const itemUUIDRaw = pick(map, ITEM_UUID_KEYS);
  const itemUUID =
    itemUUIDRaw !== undefined && itemUUIDRaw !== null
      ? String(itemUUIDRaw).trim()
      : "";

  const userNameRaw = pick(map, USER_NAME_KEYS);
  const userName =
    userNameRaw !== undefined && userNameRaw !== null
      ? String(userNameRaw).trim()
      : "";

  const createdOn = toIsoDateString(pick(map, CREATION_KEYS));
  const matchedQuantity = toNumber(pick(map, MATCHED_QUANTITY_KEYS));

  let prescriptionHref: string | undefined;
  if (deepLinkTemplate?.includes("{prescriptionId}")) {
    prescriptionHref = deepLinkTemplate.replace(
      /\{prescriptionId\}/g,
      encodeURIComponent(prescriptionId),
    );
  }

  return {
    prescriptionId,
    matchedQuantity,
    createdOn: createdOn || "",
    userName: userName || "—",
    itemUUID,
    prescriptionHref,
  };
}

function resolveClientSecret(): string | undefined {
  const fromFile = readCapClientSecretFile();
  if (fromFile) return fromFile;

  const b64 = process.env.CLINIMED_CLIENT_SECRET_BASE64?.trim();
  if (b64) {
    try {
      return Buffer.from(b64, "base64").toString("utf8");
    } catch {
      return undefined;
    }
  }
  return process.env.CLINIMED_CLIENT_SECRET?.trim() || undefined;
}

async function fetchAccessToken(): Promise<string> {
  const tokenUrl = process.env.CLINIMED_TOKEN_URL;
  const clientId = process.env.CLINIMED_CLIENT_ID;
  const clientSecret = resolveClientSecret();

  if (!tokenUrl || !clientId || !clientSecret) {
    throw new Error("NOT_CONFIGURED");
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: body.toString(),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    const hint =
      res.status === 401
        ? " Check client secret in .cap-client-secret (or CLINIMED_CLIENT_SECRET). Must be XSUAA clientsecret, not client id."
        : "";
    throw new Error(
      `Token request failed: ${res.status} ${text.slice(0, 200)}${hint}`,
    );
  }

  const data = (await res.json()) as { access_token?: string };
  const token = data.access_token;
  if (!token) {
    throw new Error("Token response missing access_token");
  }
  return token;
}

/** OData JSON: normal collection, or a single entity object without `value` (treat as one row). */
function extractEntityList(payload: unknown): Record<string, unknown>[] {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return [];
  }
  const p = payload as Record<string, unknown>;
  if (p.error !== undefined) {
    return [];
  }
  if (Array.isArray(p.value)) {
    return p.value as Record<string, unknown>[];
  }
  if ("value" in p) {
    return [];
  }
  const keys = Object.keys(p).filter((k) => !k.startsWith("@"));
  if (keys.length > 0) {
    return [p];
  }
  return [];
}

export type FetchPrescriptionReferencesResult = {
  rows: PrescriptionReferenceRow[];
  mappingHint?: PrescriptionMappingHint;
};

function mapPayloadToResult(
  payload: Record<string, unknown>,
  deepLinkTemplate: string | undefined,
): FetchPrescriptionReferencesResult {
  const value = extractEntityList(payload);
  const rows: PrescriptionReferenceRow[] = [];
  for (const entity of value) {
    const row = mapEntityToRow(entity, deepLinkTemplate);
    if (row) rows.push(row);
  }

  const mappingHint: PrescriptionMappingHint | undefined =
    value.length > 0 && rows.length === 0
      ? {
          rawCount: value.length,
          firstEntityPropertyNames: Object.keys(value[0] ?? {}).filter(
            (k) => !k.startsWith("@"),
          ),
          message:
            "The service returned data, but no Prescription ID could be read from the payload. Add that field name to the mapper or check your CDS element names.",
        }
      : undefined;

  return { rows, mappingHint };
}

/**
 * Builds collection URL with $filter on the Sales Order Item technical key.
 * Default field: ZSalesOrderItemID (CustBO_Order_PrescriptionReference).
 */
function buildFilteredPrescriptionUrl(
  entityUrlRaw: string,
  salesOrderItemId: string,
): string {
  const entityUrl = entityUrlRaw.replace(/\/$/, "");
  const field =
    process.env.CLINIMED_ODATA_SALES_ORDER_ITEM_FIELD?.trim() ||
    "ZSalesOrderItemID";
  const asGuid =
    process.env.CLINIMED_ODATA_SALES_ORDER_ITEM_ID_AS_GUID === "true";
  const escaped = salesOrderItemId.replace(/'/g, "''");
  const core = asGuid
    ? `${field} eq guid'${escaped}'`
    : `${field} eq '${escaped}'`;
  const filterExpr = `(${core})`;

  const qIndex = entityUrl.indexOf("?");
  const pathOnly = qIndex >= 0 ? entityUrl.slice(0, qIndex) : entityUrl;
  const existingQuery = qIndex >= 0 ? entityUrl.slice(qIndex + 1) : "";
  const parts: string[] = [];
  if (existingQuery) parts.push(existingQuery);
  parts.push(`$filter=${encodeURIComponent(filterExpr)}`);
  return `${pathOnly}?${parts.join("&")}`;
}

/** GET collection filtered by Sales Order Item UUID (ZSalesOrderItemID). */
export async function fetchPrescriptionReferencesForSalesOrderItem(
  salesOrderItemId: string,
): Promise<FetchPrescriptionReferencesResult> {
  const entityUrl = process.env.CLINIMED_ODATA_PRESCRIPTION_URL?.replace(
    /\/$/,
    "",
  );
  if (!entityUrl) {
    throw new Error("NOT_CONFIGURED");
  }

  const url = buildFilteredPrescriptionUrl(entityUrl, salesOrderItemId.trim());
  const token = await fetchAccessToken();

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(
      `OData request failed: ${res.status} ${text.slice(0, 300)}`,
    );
  }

  const payload = (await res.json()) as Record<string, unknown>;
  const deepLinkTemplate = process.env.PRESCRIPTION_DEEP_LINK_TEMPLATE?.trim();
  return mapPayloadToResult(payload, deepLinkTemplate);
}

export function isConfigurationPresent(): boolean {
  const hasSecret = Boolean(
    readCapClientSecretFile() ||
      process.env.CLINIMED_CLIENT_SECRET_BASE64?.trim() ||
      process.env.CLINIMED_CLIENT_SECRET?.trim(),
  );
  return Boolean(
    process.env.CLINIMED_TOKEN_URL &&
      process.env.CLINIMED_CLIENT_ID &&
      hasSecret &&
      process.env.CLINIMED_ODATA_PRESCRIPTION_URL,
  );
}

export function capClientSecretFileConfigured(): boolean {
  return Boolean(readCapClientSecretFile());
}
