import { NextResponse } from "next/server";
import { DataError, recordMovement } from "../../_lib/server-store";
import type { MovementPayload } from "../../_lib/types";

const noStoreHeaders = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
};

const allowedTypes = new Set(["input", "output", "count", "create-item"]);

export async function POST(request: Request) {
  try {
    let payload: MovementPayload;
    try {
      payload = (await request.json()) as MovementPayload;
    } catch {
      return NextResponse.json(
        { status: "error", message: "รูปแบบคำขอไม่ถูกต้อง" },
        { status: 400, headers: noStoreHeaders },
      );
    }

    if (!payload || !allowedTypes.has(payload.type)) {
      return NextResponse.json(
        { status: "error", message: "ประเภทคำขอไม่ถูกต้อง" },
        { status: 400, headers: noStoreHeaders },
      );
    }

    const response = await recordMovement(payload);
    return NextResponse.json(
      { status: "success", ...response },
      { headers: noStoreHeaders },
    );
  } catch (error: unknown) {
    if (error instanceof DataError) {
      return NextResponse.json(
        { status: "error", message: error.message },
        { status: error.status, headers: noStoreHeaders },
      );
    }
    console.error("Movement error:", error);
    return NextResponse.json(
      { status: "error", message: error instanceof Error ? error.message : "บันทึกไม่สำเร็จ" },
      { status: 500, headers: noStoreHeaders },
    );
  }
}
