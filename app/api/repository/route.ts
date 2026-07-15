import { NextResponse } from "next/server";
import { assertAdmin, deleteRepositoryCase, getRepositoryCase, isSupabaseEnabled, listRepositoryCases } from "../../../lib/supabase";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const enabled = isSupabaseEnabled();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (id) {
      const item = enabled ? await getRepositoryCase(id) : null;
      return NextResponse.json({ ok: true, enabled, item });
    }

    const items = enabled ? await listRepositoryCases(50) : [];
    return NextResponse.json({ ok: true, enabled, items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Falta el ID de la verificación." }, { status: 400 });

    assertAdmin(request.headers.get("x-admin-key"));
    await deleteRepositoryCase(id);
    return NextResponse.json({ ok: true, deleted: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado.";
    const status = message.includes("administrador") || message.includes("ADMIN_DELETE_KEY") ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
