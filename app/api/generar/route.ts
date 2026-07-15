import { NextResponse } from "next/server";
import {
  buildCleanText,
  buildGenerationPrompt,
  buildHtmlExport,
  buildStructuredText,
  GENERATION_SYSTEM_PROMPT,
  getDraftMode
} from "../../../lib/prompt";
import { callOpenAIJson } from "../../../lib/openai";
import { getStyleExamples, insertDraft, upsertCase } from "../../../lib/supabase";
import type { VerificationCase, VerificationDraft } from "../../../lib/types";

export const runtime = "nodejs";

function hasMinimumFields(input: Partial<VerificationCase>) {
  const hasHallazgoWithEvidence = Boolean(
    input.hallazgos?.some((hallazgo) =>
      hallazgo.titulo?.trim() && hallazgo.evidencias?.some((evidencia) => evidencia.descripcion?.trim() && evidencia.fuente?.trim())
    )
  );

  return Boolean(
    input.subtitulo?.trim() &&
      input.categoria?.trim() &&
      input.contexto?.trim() &&
      input.que_circula?.trim() &&
      hasHallazgoWithEvidence &&
      input.conclusion_categoria?.trim()
  );
}

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as VerificationCase;

    if (!input.id) {
      return NextResponse.json({ error: "Falta el ID del caso." }, { status: 400 });
    }

    if (!hasMinimumFields(input)) {
      return NextResponse.json(
        {
          error:
            "Faltan campos obligatorios: subtítulo, categoría, contexto, qué circula, al menos un hallazgo con una evidencia y una fuente, y conclusión. El titular puede generarlo la IA si aún no está definido."
        },
        { status: 400 }
      );
    }

    const styleExamples = await getStyleExamples(input.categoria, 3);
    const requiredMode = getDraftMode(input) as "corta" | "larga_y_corta";

    const draft = await callOpenAIJson<VerificationDraft>({
      systemPrompt: GENERATION_SYSTEM_PROMPT,
      userPrompt: buildGenerationPrompt(input, styleExamples),
      temperature: 0.2
    });

    const draftWithTitle: VerificationDraft = {
      ...draft,
      categoria: input.categoria,
      titular_conclusion: draft.titular_conclusion?.trim() || input.titulo_conclusion || "",
      facebook_copy: draft.facebook_copy?.trim() || draft.version_redes || "",
      version_redes: draft.version_redes?.trim() || draft.facebook_copy || "",
      tipo_redaccion: requiredMode,
      alertas_editoriales: draft.alertas_editoriales || [],
      texto_estructurado: "",
      texto_limpio: "",
      html_exportable: ""
    };

    const longStructured = buildStructuredText(draftWithTitle);
    const longClean = buildCleanText(draftWithTitle);
    const shortStructured = buildStructuredText(draftWithTitle, { short: true });
    const shortClean = buildCleanText(draftWithTitle, { short: true });

    const normalizedDraft: VerificationDraft = {
      ...draftWithTitle,
      texto_largo_estructurado: longStructured,
      texto_largo_limpio: longClean,
      texto_corto_estructurado: draft.texto_corto_estructurado?.trim() || shortStructured,
      texto_corto_limpio: draft.texto_corto_limpio?.trim() || shortClean,
      texto_estructurado: requiredMode === "corta" ? shortStructured : longStructured,
      texto_limpio: requiredMode === "corta" ? shortClean : longClean,
      html_exportable: buildHtmlExport({
        ...draftWithTitle,
        texto_limpio: requiredMode === "corta" ? shortClean : longClean
      })
    };

    await upsertCase({ ...input, titulo_conclusion: input.titulo_conclusion || normalizedDraft.titular_conclusion, estado: "redactado" });
    await insertDraft(input.id, normalizedDraft);

    return NextResponse.json({ draft: normalizedDraft, used_style_examples: styleExamples.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
