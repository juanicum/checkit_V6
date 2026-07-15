import { NextResponse } from "next/server";
import { callOpenAIJson } from "../../../lib/openai";
import { buildVideoFromDescriptionPrompt, VIDEO_SCRIPT_SYSTEM_PROMPT } from "../../../lib/prompt";
import { insertVideoScript } from "../../../lib/supabase";
import type { VideoScript } from "../../../lib/types";

export const runtime = "nodejs";

type Body = {
  description: string;
};

function normalizeGuide(script: Partial<VideoScript>) {
  if (script.guia_filmacion?.length) return script.guia_filmacion;
  return [
    { etapa: "Hook", duracion: "0–8s", indicaciones: ["Plano medio del presentador, mirada directa a cámara.", script.gancho || "Abrir con una frase breve sobre el contenido que circula."] },
    { etapa: "Desarrollo", duracion: "≈45s", indicaciones: script.indicaciones_visuales?.length ? script.indicaciones_visuales : ["Mostrar captura del contenido viral.", "Insertar textos breves con la evidencia principal.", "Evitar saturar la pantalla con demasiado texto."] },
    { etapa: "CTA", duracion: "5–7s", indicaciones: ["Plano corto del presentador.", "Cerrar con invitación a seguir y compartir."] }
  ];
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Body;
    const description = body.description?.trim();

    if (!description) {
      return NextResponse.json({ error: "Escribe una descripción del caso para generar el guion." }, { status: 400 });
    }

    const script = await callOpenAIJson<VideoScript>({
      systemPrompt: VIDEO_SCRIPT_SYSTEM_PROMPT,
      userPrompt: buildVideoFromDescriptionPrompt({ description }),
      temperature: 0.3
    });

    const normalizedScript: VideoScript = {
      titulo: script.titulo?.trim() || "Guion de videoverificación",
      gancho: script.gancho?.trim() || "Atención con este contenido que circula en redes.",
      guion: script.guion?.trim() || "",
      conclusion: script.conclusion?.trim() || "En conclusión, este contenido requiere revisión editorial antes de publicarse.",
      texto_pantalla: script.texto_pantalla || [],
      indicaciones_visuales: script.indicaciones_visuales || [],
      guia_filmacion: normalizeGuide(script),
      copy_publicacion: script.copy_publicacion?.trim() || "",
      duracion_estimada_segundos: script.duracion_estimada_segundos || 50,
      alertas_editoriales: script.alertas_editoriales || []
    };

    const saved = await insertVideoScript({
      caseId: null,
      title: normalizedScript.titulo,
      sourceType: "description",
      sourceDescription: description,
      script: normalizedScript
    });

    return NextResponse.json({ script: normalizedScript, saved: !(saved as { skipped?: boolean })?.skipped });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
