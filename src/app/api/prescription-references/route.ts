import { NextResponse } from "next/server";
import {
  fetchPrescriptionReferencesForSalesOrderItem,
  isConfigurationPresent,
} from "@/lib/prescriptionReferenceOData";

/**
 * GET /api/prescription-references?salesOrderItemId=<UUID>
 * OData $filter on ZSalesOrderItemID (configurable). OAuth2 on the server only.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const salesOrderItemId = searchParams.get("salesOrderItemId")?.trim();

  if (!salesOrderItemId) {
    return NextResponse.json(
      {
        error: {
          code: "BAD_REQUEST",
          message:
            "salesOrderItemId query parameter is required (Sales Order Item UUID for ZSalesOrderItemID).",
        },
        rows: [],
      },
      { status: 400 },
    );
  }

  if (!isConfigurationPresent()) {
    return NextResponse.json(
      {
        error: {
          code: "NOT_CONFIGURED",
          message:
            "Set CLINIMED_TOKEN_URL, CLINIMED_CLIENT_ID, CLINIMED_ODATA_PRESCRIPTION_URL, and client secret in .cap-client-secret (or env).",
        },
        rows: [],
      },
      { status: 503 },
    );
  }

  try {
    const { rows, mappingHint } =
      await fetchPrescriptionReferencesForSalesOrderItem(salesOrderItemId);
    return NextResponse.json({ rows, mappingHint });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Failed to load prescription references.";
    if (message === "NOT_CONFIGURED") {
      return NextResponse.json(
        {
          error: {
            code: "NOT_CONFIGURED",
            message: "OData service is not fully configured.",
          },
          rows: [],
        },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: { code: "UPSTREAM_ERROR", message } },
      { status: 502 },
    );
  }
}
