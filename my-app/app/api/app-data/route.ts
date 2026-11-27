import { NextResponse } from "next/server";
import { getAppData } from "../../_lib/server-store";

const noStoreHeaders = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
};

export async function GET() {
  try {
    const data = await getAppData();
    return NextResponse.json(data, { headers: noStoreHeaders });
  } catch (error: unknown) {
    console.error("App data error:", error);
    return NextResponse.json(
      {
        status: "error",
        message: error instanceof Error ? error.message : "ไม่สามารถโหลดข้อมูลได้",
      },
      { status: 500, headers: noStoreHeaders },
    );
  }
}
