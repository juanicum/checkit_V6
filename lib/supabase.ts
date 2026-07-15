import type { ChatMessage, VerificationCase, VerificationDraft, VideoScript } from "./types";

type SupabaseError = {
  message?: string;
  details?: string;
  hint?: string;
  code?: string;
};

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "").replace(/\/rest\/v1$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return { url, serviceKey, enabled: Boolean(url && serviceKey) };
}

export function isSupabaseEnabled() {
  return getSupabaseConfig().enabled;
}

export function assertAdmin(deleteKey?: string | null) {
  const expected = process.env.ADMIN_DELETE_KEY;
  if (!expected) {
    throw new Error("Falta configurar ADMIN_DELETE_KEY en Vercel para habilitar borrado de administrador.");
  }
  if (!deleteKey || deleteKey !== expected) {
    throw new Error("Solo el administrador puede eliminar registros. Clave de administrador inválida.");
  }
}

async function supabaseFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { url, serviceKey, enabled } = getSupabaseConfig();

  if (!enabled || !url || !serviceKey) {
    throw new Error("Supabase no está configurado. Agrega SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY para guardar en base de datos.");
  }

  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers || {})
    }
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const error = data as SupabaseError;
    throw new Error(error.message || "Error al guardar o leer datos en Supabase.");
  }

  return data as T;
}

export async function upsertCase(caseData: VerificationCase) {
  if (!isSupabaseEnabled()) return { skipped: true };

  const payload = {
    id: caseData.id,
    subtitulo: caseData.subtitulo,
    categoria: caseData.categoria,
    contexto: caseData.contexto,
    que_circula: caseData.que_circula,
    hallazgos_json: caseData.hallazgos || [],
    conclusion_categoria: caseData.conclusion_categoria,
    titulo_conclusion: caseData.titulo_conclusion,
    notas_editoriales: caseData.notas_editoriales,
    estado: caseData.estado || "borrador",
    updated_at: new Date().toISOString()
  };

  return supabaseFetch("verification_cases?on_conflict=id", {
    method: "POST",
    headers: {
      Prefer: "resolution=merge-duplicates,return=representation"
    },
    body: JSON.stringify(payload)
  });
}

export async function insertChatMessages(caseId: string, messages: ChatMessage[]) {
  if (!isSupabaseEnabled() || !messages.length) return { skipped: true };

  return supabaseFetch("chat_messages", {
    method: "POST",
    body: JSON.stringify(
      messages.map((message) => ({
        case_id: caseId,
        role: message.role,
        content: message.content
      }))
    )
  });
}

export async function insertDraft(caseId: string, draft: VerificationDraft) {
  if (!isSupabaseEnabled()) return { skipped: true };

  return supabaseFetch("drafts", {
    method: "POST",
    body: JSON.stringify({
      case_id: caseId,
      draft_json: draft,
      texto_estructurado: draft.texto_estructurado || null,
      texto_limpio: draft.texto_limpio || null,
      html_exportable: draft.html_exportable || null,
      tipo_redaccion: draft.tipo_redaccion || null,
      texto_corto_limpio: draft.texto_corto_limpio || null,
      texto_largo_limpio: draft.texto_largo_limpio || null,
      alertas_editoriales: draft.alertas_editoriales || []
    })
  });
}

export async function insertApprovedVersion({
  caseId,
  finalText,
  finalHtml,
  category,
  title,
  notes
}: {
  caseId: string;
  finalText: string;
  finalHtml?: string;
  category: string;
  title: string;
  notes?: string;
}) {
  if (!isSupabaseEnabled()) return { skipped: true };

  const approved = await supabaseFetch("approved_versions", {
    method: "POST",
    body: JSON.stringify({
      case_id: caseId,
      final_text: finalText,
      final_html: finalHtml || null,
      approved_by: "editor",
      notes: notes || null
    })
  });

  await supabaseFetch("style_examples", {
    method: "POST",
    body: JSON.stringify({
      case_id: caseId,
      title,
      category,
      final_text: finalText,
      notes: notes || null,
      approved: true
    })
  });

  return approved;
}

export async function listRepositoryCases(limit = 50) {
  if (!isSupabaseEnabled()) return [];

  return supabaseFetch<
    Array<{
      id: string;
      titulo_conclusion: string | null;
      subtitulo: string | null;
      categoria: string | null;
      estado: string | null;
      created_at: string | null;
      updated_at: string | null;
    }>
  >(
    `verification_cases?select=id,titulo_conclusion,subtitulo,categoria,estado,created_at,updated_at&order=updated_at.desc&limit=${limit}`,
    { method: "GET" }
  );
}

export async function getRepositoryCase(id: string) {
  if (!isSupabaseEnabled()) return null;
  const encoded = encodeURIComponent(id);
  const cases = await supabaseFetch<Array<Record<string, unknown>>>(
    `verification_cases?select=*&id=eq.${encoded}&limit=1`,
    { method: "GET" }
  );
  const caseRow = cases[0] || null;
  if (!caseRow) return null;

  const drafts = await supabaseFetch<Array<Record<string, unknown>>>(
    `drafts?select=*&case_id=eq.${encoded}&order=created_at.desc&limit=1`,
    { method: "GET" }
  );
  const approved = await supabaseFetch<Array<Record<string, unknown>>>(
    `approved_versions?select=*&case_id=eq.${encoded}&order=approved_at.desc&limit=1`,
    { method: "GET" }
  );
  const chats = await supabaseFetch<Array<Record<string, unknown>>>(
    `chat_messages?select=role,content,created_at&case_id=eq.${encoded}&order=created_at.asc&limit=20`,
    { method: "GET" }
  );

  return { case: caseRow, latestDraft: drafts[0] || null, latestApproved: approved[0] || null, chat: chats };
}

export async function deleteRepositoryCase(id: string) {
  if (!isSupabaseEnabled()) return { skipped: true };
  return supabaseFetch(`verification_cases?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" }
  });
}

export async function getStyleExamples(category?: string, limit = 3) {
  if (!isSupabaseEnabled()) return [];

  const encodedCategory = category ? encodeURIComponent(category) : "";
  const categoryFilter = encodedCategory ? `&category=eq.${encodedCategory}` : "";
  const rows = await supabaseFetch<Array<{ final_text: string }>>(
    `style_examples?approved=eq.true${categoryFilter}&select=final_text&order=created_at.desc&limit=${limit}`,
    { method: "GET" }
  );

  return rows.map((row) => row.final_text).filter(Boolean);
}

export async function insertVideoScript({
  caseId,
  title,
  sourceType,
  sourceDescription,
  script
}: {
  caseId?: string | null;
  title: string;
  sourceType: "verification" | "description";
  sourceDescription?: string | null;
  script: VideoScript;
}) {
  if (!isSupabaseEnabled()) return { skipped: true };

  return supabaseFetch("video_scripts", {
    method: "POST",
    body: JSON.stringify({
      case_id: caseId || null,
      title,
      source_type: sourceType,
      source_description: sourceDescription || null,
      script_json: script,
      guion: script.guion || null,
      conclusion: script.conclusion || null,
      copy_publicacion: script.copy_publicacion || null,
      duracion_estimada_segundos: script.duracion_estimada_segundos || null,
      alertas_editoriales: script.alertas_editoriales || []
    })
  });
}

export async function listVideoScripts(limit = 50) {
  if (!isSupabaseEnabled()) return [];

  return supabaseFetch<
    Array<{
      id: number;
      case_id: string | null;
      title: string | null;
      source_type: string | null;
      guion: string | null;
      conclusion: string | null;
      copy_publicacion: string | null;
      duracion_estimada_segundos: number | null;
      script_json: VideoScript | null;
      created_at: string | null;
    }>
  >(
    `video_scripts?select=id,case_id,title,source_type,guion,conclusion,copy_publicacion,duracion_estimada_segundos,script_json,created_at&order=created_at.desc&limit=${limit}`,
    { method: "GET" }
  );
}

export async function getVideoScript(id: string) {
  if (!isSupabaseEnabled()) return null;
  const rows = await supabaseFetch<Array<Record<string, unknown>>>(
    `video_scripts?select=*&id=eq.${encodeURIComponent(id)}&limit=1`,
    { method: "GET" }
  );
  return rows[0] || null;
}

export async function deleteVideoScript(id: string) {
  if (!isSupabaseEnabled()) return { skipped: true };
  return supabaseFetch(`video_scripts?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" }
  });
}
