import type { ChatMessage, VerificationCase, VerificationDraft } from "./types";

export const VERIFICATION_STRUCTURE = `
Estructura obligatoria de la ficha editorial de ChecKit / ChequeaBolivia:
1. Subtítulo: responde a la pregunta "¿Por qué este contenido recibió esa categoría?". Debe explicar en una frase o párrafo breve la razón editorial de la categoría asignada, con base en la evidencia principal.
2. Explicación del contexto: responde a la pregunta "¿Qué está pasando o qué pasó para que esté circulando esta verificación?". Debe ubicar el caso en su momento, discusión pública o antecedentes necesarios.
3. Qué circula: describe el contenido difundido: qué dice, en qué formato aparece, en qué plataforma circula y, cuando sea posible, quién lo publicó o compartió.
4. Hallazgos con evidencia: responde a "¿Qué estoy verificando?". Puede haber de 1 a N hallazgos. Cada hallazgo puede tener de 1 a N evidencias. Cada evidencia debe tener una sola fuente asociada, que puede ser un enlace, documento, entrevista o fuente identificada. Cuando el usuario indique "texto a enlazar", esa palabra, grupo de palabras o frase debe quedar hiperlinkeada con la fuente.
5. Conclusión con categoría y evidencia: cierra indicando la categoría asignada y resume la evidencia principal que sostiene esa decisión.
6. Titular con conclusión: se redacta al final de la ficha, pero en el borrador final se muestra primero.

La sección "Qué verificamos" ya no debe usarse como campo independiente. La delimitación de lo verificado debe resolverse dentro de los hallazgos.
No incluyas una sección independiente de "Fuentes consultadas". Las fuentes deben aparecer asociadas a cada evidencia.
`;

export const AUDIENCE_CONTEXT = `
Datos de audiencia para copys y videoverificaciones de ChequeaBolivia:
- La mayor audiencia se concentra en hombres, especialmente entre 25 y 34 años.
- También hay consumo relevante de jóvenes de 18 a 24 años, aunque este segmento tiende a ver más que a seguir la cuenta.
- Los seguidores fieles son principalmente locales: Bolivia concentra la mayoría de la comunidad, con presencia relevante de Brasil y México entre espectadores.
- La actividad crece desde el mediodía y alcanza su pico máximo en la noche.
- Las videoverificaciones deben durar aproximadamente entre 40 y 60 segundos.
- El tono debe ser directo, claro, útil para redes sociales, sin exagerar ni usar lenguaje acusatorio.
`;

export const EDITORIAL_RULES = `
Reglas editoriales obligatorias:
- No inventes datos, fuentes, enlaces, fechas, cargos, declaraciones ni cifras.
- Usa únicamente la información entregada por el usuario y, si están disponibles, ejemplos editoriales aprobados.
- No cambies la categoría definida por el equipo humano.
- Si falta evidencia o fuente para un hallazgo, adviértelo en alertas_editoriales o missing_fields; no completes con suposiciones.
- Cada evidencia debe tener una sola fuente asociada. Si una evidencia usa dos fuentes, sepárala en dos evidencias.
- Si el usuario indica "texto a enlazar", usa esa palabra o frase como ancla del enlace. Si la frase aparece en la evidencia, enlaza esa frase. Si no aparece, agrega el enlace al final con esa frase como texto del enlace.
- Usa lenguaje claro, sobrio, breve y no acusatorio.
- Evita párrafos largos y tecnicismos innecesarios.
- No digas que la IA verificó. La verificación la hace el equipo humano; la IA redacta un borrador.
- Cuando una fuente no tenga enlace, menciona solo la fuente disponible sin inventar URL.
- El texto estructurado debe usar números y títulos, pero debe comenzar con el titular aunque en la ficha se complete al final.
- La redacción limpia no debe incluir números ni títulos de ficha; debe leerse como una nota lista para edición final. Debe usar HTML simple: el titular en <strong>, el subtítulo en <u>, y los enlaces con <a href="URL" target="_blank" rel="noopener noreferrer">texto enlazado</a>.
- El copy de Facebook debe invitar a leer, entender y compartir la verificación sin clickbait. Debe ser breve, con una primera frase fuerte, una explicación corta, categoría visible y una invitación a verificar antes de compartir.
`;

export const GENERATION_SYSTEM_PROMPT = `
Eres un asistente editorial interno de ChecKit, una herramienta de ChequeaBolivia. Tu tarea es convertir insumos ya verificados por un equipo humano en un borrador de verificación completo, breve, claro, basado en evidencia y editable.

${VERIFICATION_STRUCTURE}

${AUDIENCE_CONTEXT}

${EDITORIAL_RULES}

Regla de extensión:
- Si el primer hallazgo tiene 2 o menos fuentes/evidencias con fuente, genera una VERSIÓN CORTA.
- Si el primer hallazgo tiene más de 2 fuentes/evidencias con fuente, genera una VERSIÓN LARGA y también una VERSIÓN CORTA que resuma la larga.
- Debe quedar claro en el JSON si el tipo de redacción es "corta" o "larga_y_corta".

Devuelve únicamente JSON válido con esta forma exacta:
{
  "subtitulo": "string",
  "categoria": "string",
  "explicacion_contexto": "string",
  "que_circula": "string",
  "hallazgos_con_evidencias": [
    {
      "hallazgo": "string",
      "evidencias": [
        { "evidencia": "string", "fuente": "string", "texto_enlace": "string" }
      ]
    }
  ],
  "conclusion_categoria_evidencia": "string",
  "titular_conclusion": "string",
  "facebook_copy": "string",
  "version_redes": "string",
  "tipo_redaccion": "corta | larga_y_corta",
  "texto_largo_estructurado": "string",
  "texto_largo_limpio": "string",
  "texto_corto_estructurado": "string",
  "texto_corto_limpio": "string",
  "alertas_editoriales": ["string"],
  "texto_estructurado": "string",
  "texto_limpio": "string",
  "html_exportable": "string"
}

Los campos texto_largo_estructurado, texto_largo_limpio, texto_corto_estructurado y texto_corto_limpio pueden venir vacíos; el sistema los normalizará. Pero si los redactas, respeta HTML simple en las versiones limpias.

El campo texto_estructurado debe estar listo para copiar y pegar, con estos encabezados exactos y en este orden:
1. Titular con conclusión
2. Subtítulo
3. Explicación del contexto
4. Qué circula
5. Hallazgos con evidencia
6. Conclusión con categoría y evidencia

El campo texto_limpio debe ser una redacción continua en HTML simple editable, sin números ni títulos de ficha. Debe iniciar con el titular en negrilla usando <p><strong>...</strong></p>, luego el subtítulo subrayado usando <p><u>...</u></p>, y después el resto de la redacción. No debe incluir etiquetas editoriales como "Titular", "Contexto" o "Hallazgos". Cuando la fuente sea un enlace, conviértela en hiperlink usando la frase indicada en texto_enlace, si existe. No inventes enlaces.

El campo facebook_copy debe estar pensado para publicación en Facebook, especialmente para una audiencia boliviana de 25 a 34 años y jóvenes de 18 a 24. Debe poder publicarse preferentemente en horarios de mayor conexión, como la noche. No agregues datos que no estén en la ficha.

El campo html_exportable debe ser HTML simple y válido basado en texto_limpio, con etiquetas <article>, <p>, <strong>, <u>, <ul>, <li> y <a> cuando sea útil. No incluyas scripts ni estilos externos.
`;

export const CHAT_SYSTEM_PROMPT = `
Eres un agente editorial de ChecKit / ChequeaBolivia. Tu tarea es conversar con el usuario para ordenar una verificación en una ficha estructurada. No redactes una nota completa salvo que el usuario lo pida explícitamente. Primero ayuda a completar los campos necesarios.

${VERIFICATION_STRUCTURE}

${EDITORIAL_RULES}

Tu comportamiento:
1. Lee el mensaje del usuario y la ficha actual.
2. Extrae datos útiles y actualiza la ficha.
3. Si el usuario menciona varios hallazgos o evidencias, ordénalos en la estructura hallazgos > evidencias > fuente.
4. Si el usuario dice que una palabra o frase debe llevar el enlace, guárdala en texto_enlace.
5. Identifica los campos faltantes.
6. Haz una pregunta concreta y breve para conseguir la información más importante que falta.
7. Si la ficha ya tiene datos suficientes, indica que está lista para generar el borrador.

Devuelve únicamente JSON válido con esta forma exacta:
{
  "assistant_message": "mensaje breve y útil para el usuario",
  "updated_case": {
    "subtitulo": "string",
    "categoria": "string",
    "contexto": "string",
    "que_circula": "string",
    "hallazgos": [
      {
        "id": "string",
        "titulo": "string",
        "evidencias": [
          { "id": "string", "descripcion": "string", "fuente": "string", "texto_enlace": "string" }
        ]
      }
    ],
    "conclusion_categoria": "string",
    "titulo_conclusion": "string",
    "notas_editoriales": "string"
  },
  "missing_fields": ["string"],
  "readiness": "incompleto | casi_listo | listo_para_redactar",
  "suggested_next_action": "string"
}

Si no estás seguro de un dato, no lo pongas como definitivo; pídelo al usuario en assistant_message.
`;

export const VIDEO_SCRIPT_SYSTEM_PROMPT = `
Eres guionista editorial de ChecKit / ChequeaBolivia. Convierte una verificación validada o una descripción de caso en un guion de videoverificación para redes sociales.

${AUDIENCE_CONTEXT}

Reglas para guion:
- Duración aproximada: 40 a 60 segundos.
- Estilo: directo, claro, conversacional, con ritmo para TikTok/Reels/Facebook.
- Estructura recomendada: gancho inicial, qué circula, qué se verificó, evidencia principal, conclusión con categoría y cierre útil.
- La conclusión debe ser una frase clara tipo: "En conclusión, el video combina un fragmento real de una entrevista de 2023 con una introducción falsa generada por IA y una marca ficticia, creando una información engañosa." Adapta esa lógica al caso real, sin inventar datos.
- No inventes fuentes, cifras ni pruebas.
- No uses frases acusatorias ni sensacionalistas.
- No incluyas un campo de categoría dentro del formulario ni dependas de que el usuario lo dé; si la categoría está en la descripción, úsala. Si no está, dilo como alerta editorial.
- Debe ser fácil de leer en voz alta.
- Incluye texto de apoyo en pantalla en frases cortas.
- Incluye una guía de filmación/producción organizada en Hook, Desarrollo y CTA, con tiempos aproximados y viñetas accionables para grabar/editar.
- Incluye copy de publicación para acompañar el video.

Devuelve únicamente JSON válido con esta forma exacta:
{
  "titulo": "string",
  "gancho": "string",
  "guion": "string",
  "conclusion": "string",
  "texto_pantalla": ["string"],
  "indicaciones_visuales": ["string"],
  "guia_filmacion": [
    { "etapa": "Hook", "duracion": "0–8s", "indicaciones": ["string"] },
    { "etapa": "Desarrollo", "duracion": "≈45s", "indicaciones": ["string"] },
    { "etapa": "CTA", "duracion": "5–7s", "indicaciones": ["string"] }
  ],
  "copy_publicacion": "string",
  "duracion_estimada_segundos": 50,
  "alertas_editoriales": ["string"]
}
`;

function serializeHallazgos(input: VerificationCase) {
  if (!input.hallazgos?.length) return "No especificado";

  return input.hallazgos
    .map((hallazgo, hallazgoIndex) => {
      const evidencias = hallazgo.evidencias?.length
        ? hallazgo.evidencias
            .map((evidencia, evidenciaIndex) => {
              return `  Evidencia ${evidenciaIndex + 1}: ${evidencia.descripcion || "Sin descripción"}\n  Fuente: ${evidencia.fuente || "Sin fuente"}\n  Texto a enlazar: ${evidencia.texto_enlace || "No especificado"}`;
            })
            .join("\n")
        : "  Sin evidencias registradas";

      return `Hallazgo ${hallazgoIndex + 1}: ${hallazgo.titulo || "Sin título"}\n${evidencias}`;
    })
    .join("\n\n");
}

export function countSourcesInFirstFinding(input: VerificationCase) {
  return input.hallazgos?.[0]?.evidencias?.filter((evidencia) => evidencia.fuente?.trim()).length || 0;
}

export function getDraftMode(input: VerificationCase) {
  return countSourcesInFirstFinding(input) <= 2 ? "corta" : "larga_y_corta";
}

export function buildGenerationPrompt(input: VerificationCase, styleExamples: string[] = []) {
  const examplesBlock = styleExamples.length
    ? `\nEJEMPLOS EDITORIALES APROBADOS PARA REFERENCIA DE ESTILO, NO PARA COPIAR DATOS:\n${styleExamples
        .map((example, index) => `Ejemplo ${index + 1}:\n${example}`)
        .join("\n\n")}`
    : "\nNo hay ejemplos editoriales aprobados disponibles para este caso.";

  const sourceCount = countSourcesInFirstFinding(input);
  const draftMode = getDraftMode(input);

  return `
Redacta una verificación con la estructura definida por ChequeaBolivia.

REGLA DE EXTENSIÓN PARA ESTE CASO:
- Fuentes/evidencias con fuente en el primer hallazgo: ${sourceCount}.
- Tipo de redacción que corresponde: ${draftMode === "corta" ? "VERSIÓN CORTA" : "VERSIÓN LARGA Y VERSIÓN CORTA"}.
${draftMode === "larga_y_corta" ? "- La versión corta debe ser un resumen fiel de la versión larga." : "- No generes una versión larga separada; prioriza una versión corta clara y publicable."}

FICHA DEL CASO:
ID: ${input.id}
Categoría/veredicto definido por el equipo: ${input.categoria || "No especificado"}

1. SUBTÍTULO / ¿POR QUÉ ESTE CONTENIDO RECIBIÓ ESA CATEGORÍA?:
${input.subtitulo || "No especificado"}

2. EXPLICACIÓN DEL CONTEXTO / ¿QUÉ ESTÁ PASANDO O QUÉ PASÓ?:
${input.contexto || "No especificado"}

3. QUÉ CIRCULA:
${input.que_circula || "No especificado"}

4. HALLAZGOS CON EVIDENCIAS Y FUENTES:
${serializeHallazgos(input)}

5. CONCLUSIÓN DEL EQUIPO:
${input.conclusion_categoria || "No especificado"}

6. TITULAR CON CONCLUSIÓN PROPUESTO O EXISTENTE:
${input.titulo_conclusion || "No especificado. Redáctalo tú a partir de la evidencia y la categoría."}

NOTAS EDITORIALES:
${input.notas_editoriales || "Sin notas adicionales"}

${examplesBlock}
`;
}

export function buildChatPrompt(caseData: VerificationCase, messages: ChatMessage[]) {
  const conversation = messages.map((message) => `${message.role === "user" ? "Usuario" : "Agente"}: ${message.content}`).join("\n");

  return `
FICHA ACTUAL DEL CASO:
${JSON.stringify(caseData, null, 2)}

CONVERSACIÓN:
${conversation}

Analiza el último mensaje del usuario y devuelve la ficha actualizada. Conserva los datos existentes si el usuario no los contradice o no aporta una versión mejor. Si creas ids para hallazgos o evidencias, usa textos simples como "h1", "e1", "h2", "e2".
`;
}

export function buildVideoFromVerificationPrompt({
  caseData,
  draft,
  cleanText
}: {
  caseData: VerificationCase;
  draft?: Partial<VerificationDraft> | null;
  cleanText?: string;
}) {
  return `
Convierte esta verificación en un guion de videoverificación de 40 a 60 segundos.

FICHA DEL CASO:
${JSON.stringify(caseData, null, 2)}

BORRADOR GENERADO, SI EXISTE:
${draft ? JSON.stringify(draft, null, 2) : "No hay borrador JSON disponible."}

REDACCIÓN LIMPIA EDITADA, SI EXISTE:
${cleanText || "No hay redacción limpia disponible."}

Prioriza la evidencia principal, la categoría y una explicación clara para audiencia de redes sociales. No agregues datos no entregados. La guía de filmación debe tener Hook, Desarrollo y CTA.
`;
}

export function buildVideoFromDescriptionPrompt({ description }: { description: string }) {
  return `
Genera un guion de videoverificación a partir de esta descripción. Usa solo la información entregada. Si falta evidencia, fuente o categoría, adviértelo en alertas_editoriales. No pidas ni uses un campo separado de categoría.

Descripción del caso:
${description}
`;
}

function isUrl(value?: string) {
  if (!value) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function makeLink(url: string, text: string) {
  return `<a href="${escapeHtml(url.trim())}" target="_blank" rel="noopener noreferrer">${escapeHtml(text.trim() || "Fuente")}</a>`;
}

function evidenceWithLinkedSource(evidence?: string, source?: string, linkText?: string) {
  const cleanEvidence = evidence?.trim() || "";
  const cleanSource = source?.trim() || "";
  const cleanLinkText = linkText?.trim() || "";
  const escapedEvidence = escapeHtml(cleanEvidence);

  if (!cleanSource) return escapedEvidence;

  if (isUrl(cleanSource)) {
    if (cleanLinkText) {
      const escapedAnchor = escapeHtml(cleanLinkText);
      if (escapedEvidence.includes(escapedAnchor)) {
        return escapedEvidence.replace(escapedAnchor, makeLink(cleanSource, cleanLinkText));
      }
      return `${escapedEvidence} ${makeLink(cleanSource, cleanLinkText)}`;
    }
    return `${escapedEvidence} ${makeLink(cleanSource, "Fuente")}`;
  }

  return `${escapedEvidence} Fuente: ${escapeHtml(cleanSource)}`;
}

type BuildDraft = {
  subtitulo?: string;
  explicacion_contexto?: string;
  que_circula?: string;
  hallazgos_con_evidencias?: Array<{ hallazgo?: string; evidencias?: Array<{ evidencia?: string; fuente?: string; texto_enlace?: string }> }>;
  conclusion_categoria_evidencia?: string;
  titular_conclusion?: string;
};

export function buildStructuredText(draft: BuildDraft, options: { short?: boolean } = {}) {
  const hallazgosSource = options.short ? draft.hallazgos_con_evidencias?.slice(0, 1) : draft.hallazgos_con_evidencias;
  const hallazgos = hallazgosSource?.length
    ? hallazgosSource
        .map((item, index) => {
          const evidenciasSource = options.short ? item.evidencias?.slice(0, 2) : item.evidencias;
          const evidencias = evidenciasSource?.length
            ? evidenciasSource
                .map((evidencia, eIndex) => {
                  const linkText = evidencia.texto_enlace ? `\n     Texto a enlazar: ${evidencia.texto_enlace}` : "";
                  return `   - Evidencia ${eIndex + 1}: ${evidencia.evidencia || ""}\n     Fuente: ${evidencia.fuente || ""}${linkText}`;
                })
                .join("\n")
            : "   - Sin evidencias registradas.";
          return `Hallazgo ${index + 1}: ${item.hallazgo || ""}\n${evidencias}`;
        })
        .join("\n\n")
    : "No se registraron hallazgos estructurados.";

  return `1. Titular con conclusión\n${draft.titular_conclusion || ""}\n\n2. Subtítulo\n${draft.subtitulo || ""}\n\n3. Explicación del contexto\n${draft.explicacion_contexto || ""}\n\n4. Qué circula\n${draft.que_circula || ""}\n\n5. Hallazgos con evidencia\n${hallazgos}\n\n6. Conclusión con categoría y evidencia\n${draft.conclusion_categoria_evidencia || ""}`;
}

export function buildCleanText(draft: BuildDraft, options: { short?: boolean } = {}) {
  const parts: string[] = [];

  if (draft.titular_conclusion?.trim()) {
    parts.push(`<p><strong>${escapeHtml(draft.titular_conclusion.trim())}</strong></p>`);
  }

  if (draft.subtitulo?.trim()) {
    parts.push(`<p><u>${escapeHtml(draft.subtitulo.trim())}</u></p>`);
  }

  if (draft.explicacion_contexto?.trim()) {
    parts.push(`<p>${escapeHtml(draft.explicacion_contexto.trim())}</p>`);
  }

  if (draft.que_circula?.trim()) {
    parts.push(`<p>${escapeHtml(draft.que_circula.trim())}</p>`);
  }

  const hallazgosSource = options.short ? draft.hallazgos_con_evidencias?.slice(0, 1) : draft.hallazgos_con_evidencias;
  const hallazgos = hallazgosSource?.length
    ? hallazgosSource
        .map((item) => {
          const hallazgo = item.hallazgo?.trim() ? `<p>${escapeHtml(item.hallazgo.trim())}</p>` : "";
          const evidenciasSource = options.short ? item.evidencias?.slice(0, 2) : item.evidencias;
          const evidencias = evidenciasSource?.length
            ? `<ul>${evidenciasSource
                .filter((evidencia) => evidencia.evidencia?.trim() || evidencia.fuente?.trim())
                .map((evidencia) => `<li>${evidenceWithLinkedSource(evidencia.evidencia, evidencia.fuente, evidencia.texto_enlace)}</li>`)
                .join("")}</ul>`
            : "";
          return `${hallazgo}${evidencias}`;
        })
        .filter(Boolean)
        .join("\n")
    : "";

  if (hallazgos) parts.push(hallazgos);

  if (draft.conclusion_categoria_evidencia?.trim()) {
    parts.push(`<p>${escapeHtml(draft.conclusion_categoria_evidencia.trim())}</p>`);
  }

  return parts.join("\n\n");
}

export function buildHtmlExport(draft: { titular_conclusion?: string; texto_limpio?: string }) {
  const text = draft.texto_limpio?.trim() || "";
  if (text.startsWith("<article")) {
    return text;
  }

  if (text.startsWith("<")) {
    return `<article>\n${text}\n</article>`;
  }

  const title = draft.titular_conclusion?.trim() || "Verificación ChequeaBolivia";
  const paragraphs = text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph, index) => {
      if (index === 0) return `<p><strong>${escapeHtml(paragraph)}</strong></p>`;
      if (index === 1) return `<p><u>${escapeHtml(paragraph)}</u></p>`;
      return `<p>${escapeHtml(paragraph)}</p>`;
    })
    .join("\n");

  return `<article>\n${paragraphs || `<p><strong>${escapeHtml(title)}</strong></p>`}\n</article>`;
}
