import { NextResponse } from "next/server";
import { callOpenAIJson } from "../../../lib/openai";
import { buildVideoFromVerificationPrompt, VIDEO_SCRIPT_SYSTEM_PROMPT } from "../../../lib/prompt";
import { insertVideoScript, upsertCase } from "../../../lib/supabase";
import type { VerificationCase, VerificationDraft, VideoScript } from "../../../lib/types";

export const runtime = "nodejs";

type Body = {
  caseData: VerificationCase;
  draft?: Partial<VerificationDraft> | null;
  cleanText?: string;
};

function normalizeGuide(script: Partial<VideoScript>) {
  if (script.guia_filmacion?.length) return script.guia_filmacion;
  return [
    { etapa: "Hook", duracion: "0–8s", indicaciones: ["Plano medio del presentador, mirada directa a cámara.", script.gancho || "Abrir con la afirmación que circula."] },
    { etapa: "Desarrollo", duracion: "≈45s", indicaciones: script.indicaciones_visuales?.length ? script.indicaciones_visuales : ["Mostrar captura del contenido viral.", "Insertar textos breves con la evidencia principal.", "Mostrar la categoría y la conclusión."] },
    { etapa: "CTA", duracion: "5–7s", indicaciones: ["Plano corto del presentador.", "Cerrar con invitación a seguir y compartir."] }
  ];
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Body;

    if (!body.caseData?.id) {
      return NextResponse.json({ error: "Falta la ficha de verificación o el ID del caso." }, { status: 400 });
    }

    const script = await callOpenAIJson<VideoScript>({
      systemPrompt: VIDEO_SCRIPT_SYSTEM_PROMPT,
      userPrompt: buildVideoFromVerificationPrompt({ caseData: body.caseData, draft: body.draft || null, cleanText: body.cleanText || "" }),
      temperature: 0.25
    });

    const normalizedScript: VideoScript = {
      titulo: script.titulo?.trim() || body.caseData.titulo_conclusion || "Guion de videoverificación",
      gancho: script.gancho?.trim() || "Atención con este contenido que circula en redes.",
      guion: script.guion?.trim() || "",
      conclusion: script.conclusion?.trim() || body.caseData.conclusion_categoria || "En conclusión, este contenido requiere revisión editorial antes de publicarse.",
      texto_pantalla: script.texto_pantalla || [],
      indicaciones_visuales: script.indicaciones_visuales || [],
      guia_filmacion: normalizeGuide(script),
      copy_publicacion: script.copy_publicacion?.trim() || body.draft?.facebook_copy || "",
      duracion_estimada_segundos: script.duracion_estimada_segundos || 50,
      alertas_editoriales: script.alertas_editoriales || []
    };

    await upsertCase({ ...body.caseData, estado: body.caseData.estado || "redactado" });
    const saved = await insertVideoScript({
      caseId: body.caseData.id,
      title: normalizedScript.titulo,
      sourceType: "verification",
      sourceDescription: body.caseData.titulo_conclusion || body.caseData.que_circula,
      script: normalizedScript
    });

    return NextResponse.json({ script: normalizedScript, saved: !(saved as { skipped?: boolean })?.skipped });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
