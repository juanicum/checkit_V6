import { NextResponse } from "next/server";
import { assertAdmin, deleteVideoScript, getVideoScript, isSupabaseEnabled, listVideoScripts } from "../../../lib/supabase";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const enabled = isSupabaseEnabled();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (id) {
      const item = enabled ? await getVideoScript(id) : null;
      return NextResponse.json({ enabled, item });
    }

    const items = enabled ? await listVideoScripts(80) : [];
    return NextResponse.json({ enabled, items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Falta el ID del guion." }, { status: 400 });

    assertAdmin(request.headers.get("x-admin-key"));
    await deleteVideoScript(id);
    return NextResponse.json({ ok: true, deleted: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado.";
    const status = message.includes("administrador") || message.includes("ADMIN_DELETE_KEY") ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
