import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { capClientSecretFileConfigured } from "@/lib/prescriptionReferenceOData";

/**
 * Dev helper: confirms env / .cap-client-secret (no secret values returned).
 * Visit: /api/prescription-references/env-check
 */
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available" }, { status: 404 });
  }

  const secretLen = process.env.CLINIMED_CLIENT_SECRET?.length ?? 0;
  const secretB64Len = process.env.CLINIMED_CLIENT_SECRET_BASE64?.length ?? 0;
  const capPath = path.join(process.cwd(), ".cap-client-secret");
  const capExists = fs.existsSync(capPath);

  return NextResponse.json({
    fileHint:
      "Put the raw XSUAA client secret in .cap-client-secret (project root, same folder as package.json). No $ escaping needed.",
    capClientSecretFile: {
      path: ".cap-client-secret",
      exists: capExists,
      configured: capClientSecretFileConfigured(),
    },
    loaded: {
      CLINIMED_TOKEN_URL: Boolean(process.env.CLINIMED_TOKEN_URL?.trim()),
      CLINIMED_CLIENT_ID: Boolean(process.env.CLINIMED_CLIENT_ID?.trim()),
      CLINIMED_CLIENT_SECRET: secretLen > 0,
      CLINIMED_CLIENT_SECRET_BASE64: secretB64Len > 0,
      CLINIMED_ODATA_PRESCRIPTION_URL: Boolean(
        process.env.CLINIMED_ODATA_PRESCRIPTION_URL?.trim(),
      ),
    },
    clientSecretLooksLikeClientId:
      secretLen > 0 &&
      process.env.CLINIMED_CLIENT_SECRET === process.env.CLINIMED_CLIENT_ID,
  });
}
