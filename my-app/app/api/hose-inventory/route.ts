import { NextResponse } from "next/server";
import { getAppData } from "../../_lib/server-store";

const noStoreHeaders = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
};

// Backward-compatible inventory endpoint kept for the original dashboard clients.
export async function GET() {
  try {
    const appData = await getAppData();
    return NextResponse.json(
      {
        status: "success",
        data: appData.inventory,
        systems: Array.from(new Set(appData.inventory.map((item) => item.system))).sort(),
        isDemo: appData.meta.isDemo,
        warning: appData.meta.warning,
        mode: appData.meta.mode,
        sheetUrl: appData.meta.sheetUrl,
        timestamp: appData.meta.lastUpdated,
      },
      { headers: noStoreHeaders },
    );
  } catch (error: unknown) {
    console.error("Hose inventory API error:", error);
    return NextResponse.json(
      {
        status: "error",
        message: error instanceof Error ? error.message : "Internal Server Error",
      },
      { status: 500, headers: noStoreHeaders },
    );
  }
}
