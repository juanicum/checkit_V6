"use client";

import Image from "next/image";
import { FormEvent, useMemo, useState } from "react";
import type {
  ChatAgentResponse,
  ChatMessage,
  EvidenceInput,
  HallazgoInput,
  VerificationCase,
  VerificationDraft,
  VideoProductionSection,
  VideoScript
} from "../lib/types";

type RepositoryItem = {
  id: string;
  titulo_conclusion?: string | null;
  subtitulo?: string | null;
  categoria?: string | null;
  estado?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
};

type RepositoryDetail = {
  case?: Record<string, any> | null;
  latestDraft?: Record<string, any> | null;
  latestApproved?: Record<string, any> | null;
  chat?: Array<Record<string, any>>;
};

type ScriptRepositoryItem = {
  id: number;
  case_id?: string | null;
  title?: string | null;
  source_type?: string | null;
  guion?: string | null;
  conclusion?: string | null;
  copy_publicacion?: string | null;
  duracion_estimada_segundos?: number | null;
  script_json?: VideoScript | null;
  created_at?: string | null;
};

const categories = ["Falso", "Verdadero", "Engañoso", "Fuera de contexto", "Alterado", "Insuficiente evidencia", "Impreciso", "Sátira"];

function makeId(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createEvidence(): EvidenceInput {
  return { id: makeId("e"), descripcion: "", fuente: "", texto_enlace: "" };
}

function createHallazgo(): HallazgoInput {
  return { id: makeId("h"), titulo: "", evidencias: [createEvidence()] };
}

function normalizeHallazgos(hallazgos?: HallazgoInput[]): HallazgoInput[] {
  if (!hallazgos?.length) return [createHallazgo()];
  return hallazgos.map((hallazgo, hallazgoIndex) => ({
    id: hallazgo.id || makeId(`h${hallazgoIndex + 1}`),
    titulo: hallazgo.titulo || "",
    evidencias: hallazgo.evidencias?.length
      ? hallazgo.evidencias.map((evidencia, evidenciaIndex) => ({
          id: evidencia.id || makeId(`e${hallazgoIndex + 1}-${evidenciaIndex + 1}`),
          descripcion: evidencia.descripcion || "",
          fuente: evidencia.fuente || "",
          texto_enlace: evidencia.texto_enlace || ""
        }))
      : [createEvidence()]
  }));
}

function createEmptyCase(): VerificationCase {
  return {
    id: makeId("case"),
    subtitulo: "",
    categoria: "Falso",
    contexto: "",
    que_circula: "",
    hallazgos: [createHallazgo()],
    conclusion_categoria: "",
    titulo_conclusion: "",
    notas_editoriales: "",
    estado: "borrador"
  };
}

const initialAssistantMessage: ChatMessage = {
  role: "assistant",
  content:
    "Cuéntame el caso en lenguaje natural. Yo iré completando la ficha editorial, ordenando los hallazgos con sus evidencias, fuente y texto a enlazar cuando corresponda."
};

function FieldStatus({ complete }: { complete: boolean }) {
  return <span className={complete ? "status ok" : "status missing"}>{complete ? "Completo" : "Falta"}</span>;
}

function asList(items?: string[]) {
  if (!items?.length) return <p className="muted">Sin alertas.</p>;
  return (
    <ul>
      {items.map((item, index) => (
        <li key={`${item}-${index}`}>{item}</li>
      ))}
    </ul>
  );
}

function hasStructuredHallazgos(hallazgos: HallazgoInput[]) {
  return hallazgos.some((hallazgo) => hallazgo.titulo.trim() && hallazgo.evidencias.some((evidencia) => evidencia.descripcion.trim() && evidencia.fuente.trim()));
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function looksLikeHtml(value: string) {
  return /<\/?(p|strong|u|ul|li|a|article)\b/i.test(value);
}

function htmlFromCleanText(cleanText: string, fallbackTitle: string) {
  const text = cleanText.trim();
  if (looksLikeHtml(text)) return text.includes("<article") ? text : `<article>\n${text}\n</article>`;

  const paragraphs = text.split(/\n{2,}/).map((paragraph) => paragraph.trim()).filter(Boolean);
  const title = paragraphs[0] || fallbackTitle || "Verificación ChequeaBolivia";
  const subtitle = paragraphs[1] || "";
  const rest = paragraphs.slice(2).map((paragraph) => `  <p>${escapeHtml(paragraph)}</p>`).join("\n");
  return `<article>\n  <p><strong>${escapeHtml(title)}</strong></p>\n${subtitle ? `  <p><u>${escapeHtml(subtitle)}</u></p>\n` : ""}${rest}\n</article>`;
}

function renderHtmlPreview(value: string, title: string) {
  return <div dangerouslySetInnerHTML={{ __html: htmlFromCleanText(value, title) }} />;
}

function productionIcon(stage: string) {
  const lower = stage.toLowerCase();
  if (lower.includes("hook")) return "⚡";
  if (lower.includes("cta")) return "📣";
  return "🎥";
}

function ProductionGuide({ guide }: { guide?: VideoProductionSection[] }) {
  if (!guide?.length) return <p className="muted">Sin guía de filmación.</p>;
  return (
    <div className="production-guide">
      <div className="production-kicker">Producción · Guía de filmación</div>
      {guide.map((section, index) => (
        <div className="production-step" key={`${section.etapa}-${index}`}>
          <div className="production-icon">{productionIcon(section.etapa)}</div>
          <div className="production-content">
            <div className="production-title-row">
              <strong>{section.etapa}</strong>
              <span className="time-pill">{section.duracion}</span>
            </div>
            <ul>
              {section.indicaciones.map((item, itemIndex) => (
                <li key={`${item}-${itemIndex}`}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const [caseData, setCaseData] = useState<VerificationCase>(() => createEmptyCase());
  const [messages, setMessages] = useState<ChatMessage[]>([initialAssistantMessage]);
  const [chatInput, setChatInput] = useState("");
  const [draft, setDraft] = useState<VerificationDraft | null>(null);
  const [structuredText, setStructuredText] = useState("");
  const [cleanText, setCleanText] = useState("");
  const [shortStructuredText, setShortStructuredText] = useState("");
  const [shortCleanText, setShortCleanText] = useState("");
  const [longStructuredText, setLongStructuredText] = useState("");
  const [longCleanText, setLongCleanText] = useState("");
  const [loadingChat, setLoadingChat] = useState(false);
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [loadingSave, setLoadingSave] = useState(false);
  const [loadingDraftSave, setLoadingDraftSave] = useState(false);
  const [loadingApprove, setLoadingApprove] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [readiness, setReadiness] = useState<ChatAgentResponse["readiness"]>("incompleto");
  const [usedExamples, setUsedExamples] = useState<number | null>(null);
  const [activeMenu, setActiveMenu] = useState<"redactor" | "repositorio" | "video" | "guiones">("redactor");
  const [repositoryItems, setRepositoryItems] = useState<RepositoryItem[]>([]);
  const [selectedRepository, setSelectedRepository] = useState<RepositoryDetail | null>(null);
  const [loadingRepository, setLoadingRepository] = useState(false);
  const [repositoryMessage, setRepositoryMessage] = useState("");
  const [videoScript, setVideoScript] = useState<VideoScript | null>(null);
  const [videoDescription, setVideoDescription] = useState("");
  const [loadingVideoScript, setLoadingVideoScript] = useState(false);
  const [loadingVideoDescription, setLoadingVideoDescription] = useState(false);
  const [scriptRepositoryItems, setScriptRepositoryItems] = useState<ScriptRepositoryItem[]>([]);
  const [selectedScript, setSelectedScript] = useState<ScriptRepositoryItem | null>(null);
  const [loadingScriptRepository, setLoadingScriptRepository] = useState(false);
  const [scriptRepositoryMessage, setScriptRepositoryMessage] = useState("");
  const [adminKey, setAdminKey] = useState("");

  const completionScore = useMemo(() => {
    const checks = [
      caseData.subtitulo.trim().length > 0,
      caseData.categoria.trim().length > 0,
      caseData.contexto.trim().length > 0,
      caseData.que_circula.trim().length > 0,
      hasStructuredHallazgos(caseData.hallazgos),
      caseData.conclusion_categoria.trim().length > 0,
      caseData.titulo_conclusion.trim().length > 0
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [caseData]);

  function updateField(field: keyof VerificationCase, value: string) {
    setCaseData((current) => ({ ...current, [field]: value }));
  }

  function updateHallazgo(hallazgoId: string, value: string) {
    setCaseData((current) => ({ ...current, hallazgos: current.hallazgos.map((hallazgo) => (hallazgo.id === hallazgoId ? { ...hallazgo, titulo: value } : hallazgo)) }));
  }

  function addHallazgo() {
    setCaseData((current) => ({ ...current, hallazgos: [...current.hallazgos, createHallazgo()] }));
  }

  function removeHallazgo(hallazgoId: string) {
    setCaseData((current) => ({ ...current, hallazgos: current.hallazgos.length > 1 ? current.hallazgos.filter((hallazgo) => hallazgo.id !== hallazgoId) : current.hallazgos }));
  }

  function addEvidence(hallazgoId: string) {
    setCaseData((current) => ({ ...current, hallazgos: current.hallazgos.map((hallazgo) => (hallazgo.id === hallazgoId ? { ...hallazgo, evidencias: [...hallazgo.evidencias, createEvidence()] } : hallazgo)) }));
  }

  function updateEvidence(hallazgoId: string, evidenceId: string, field: keyof EvidenceInput, value: string) {
    setCaseData((current) => ({
      ...current,
      hallazgos: current.hallazgos.map((hallazgo) =>
        hallazgo.id === hallazgoId
          ? { ...hallazgo, evidencias: hallazgo.evidencias.map((evidencia) => (evidencia.id === evidenceId ? { ...evidencia, [field]: value } : evidencia)) }
          : hallazgo
      )
    }));
  }

  function removeEvidence(hallazgoId: string, evidenceId: string) {
    setCaseData((current) => ({
      ...current,
      hallazgos: current.hallazgos.map((hallazgo) =>
        hallazgo.id === hallazgoId
          ? { ...hallazgo, evidencias: hallazgo.evidencias.length > 1 ? hallazgo.evidencias.filter((evidencia) => evidencia.id !== evidenceId) : hallazgo.evidencias }
          : hallazgo
      )
    }));
  }

  function newCase() {
    setCaseData(createEmptyCase());
    setMessages([initialAssistantMessage]);
    setDraft(null);
    setVideoScript(null);
    setStructuredText("");
    setCleanText("");
    setShortStructuredText("");
    setShortCleanText("");
    setLongStructuredText("");
    setLongCleanText("");
    setMissingFields([]);
    setReadiness("incompleto");
    setUsedExamples(null);
    setError("");
    setNotice("Nuevo caso iniciado.");
  }

  async function sendChatMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = chatInput.trim();
    if (!content) return;
    setLoadingChat(true);
    setError("");
    setNotice("");
    const nextMessages: ChatMessage[] = [...messages, { role: "user", content }];
    setMessages(nextMessages);
    setChatInput("");
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ caseData, messages: nextMessages }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo procesar el mensaje.");
      setCaseData({ ...data.updated_case, hallazgos: normalizeHallazgos(data.updated_case.hallazgos) });
      setMissingFields(data.missing_fields || []);
      setReadiness(data.readiness || "incompleto");
      setMessages((current) => [...current, { role: "assistant", content: data.assistant_message }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingChat(false);
    }
  }

  async function saveCase() {
    setLoadingSave(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/cases", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(caseData) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar la ficha.");
      setNotice(data.saved ? "Ficha guardada en la base de datos." : "Ficha actualizada en pantalla. Supabase aún no está configurado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingSave(false);
    }
  }

  async function generateDraft() {
    setLoadingDraft(true);
    setError("");
    setNotice("");
    setDraft(null);
    setVideoScript(null);
    setStructuredText("");
    setCleanText("");
    try {
      const response = await fetch("/api/generar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(caseData) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo generar el borrador.");
      const generated = data.draft as VerificationDraft;
      setDraft(generated);
      setStructuredText(generated.texto_estructurado || "");
      setCleanText(generated.texto_limpio || "");
      setLongStructuredText(generated.texto_largo_estructurado || generated.texto_estructurado || "");
      setLongCleanText(generated.texto_largo_limpio || generated.texto_limpio || "");
      setShortStructuredText(generated.texto_corto_estructurado || "");
      setShortCleanText(generated.texto_corto_limpio || "");
      setUsedExamples(data.used_style_examples ?? 0);
      setNotice(generated.tipo_redaccion === "larga_y_corta" ? "Borrador generado: versión larga y versión corta." : "Borrador generado: versión corta.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingDraft(false);
    }
  }

  async function saveEditedDraft() {
    setLoadingDraftSave(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseData,
          draft: {
            ...(draft || {}),
            texto_estructurado: structuredText,
            texto_limpio: cleanText,
            texto_largo_estructurado: longStructuredText,
            texto_largo_limpio: longCleanText,
            texto_corto_estructurado: shortStructuredText,
            texto_corto_limpio: shortCleanText,
            html_exportable: htmlFromCleanText(cleanText, caseData.titulo_conclusion || draft?.titular_conclusion || "")
          }
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar el borrador.");
      setNotice(data.saved ? "Borrador editado guardado en la base de datos." : "Borrador editado listo en pantalla. Configura Supabase para guardarlo.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingDraftSave(false);
    }
  }

  async function approveFinalText() {
    setLoadingApprove(true);
    setError("");
    setNotice("");
    try {
      const finalHtml = htmlFromCleanText(cleanText, caseData.titulo_conclusion || draft?.titular_conclusion || "");
      const response = await fetch("/api/approve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ caseData, finalText: cleanText, finalHtml, notes: caseData.notas_editoriales }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo aprobar la versión final.");
      setCaseData((current) => ({ ...current, estado: "aprobado" }));
      setNotice(data.saved ? "Versión final aprobada y guardada. Desde ahora podrá usarse como ejemplo editorial." : "Versión marcada como aprobada en pantalla. Configura Supabase para guardarla como ejemplo.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingApprove(false);
    }
  }

  async function loadRepository() {
    setActiveMenu("repositorio");
    setLoadingRepository(true);
    setRepositoryMessage("");
    setError("");
    try {
      const response = await fetch("/api/repository");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo cargar el repositorio.");
      setRepositoryItems(data.items || []);
      setRepositoryMessage(data.enabled ? `Repositorio actualizado: ${data.items?.length || 0} verificaciones guardadas.` : "Supabase aún no está configurado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingRepository(false);
    }
  }

  async function viewRepositoryItem(id: string) {
    setLoadingRepository(true);
    setError("");
    try {
      const response = await fetch(`/api/repository?id=${encodeURIComponent(id)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo abrir la verificación.");
      setSelectedRepository(data.item || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingRepository(false);
    }
  }

  async function deleteRepositoryItem(id: string) {
    if (!adminKey.trim()) {
      setError("Para eliminar debes ingresar la clave de administrador.");
      return;
    }
    if (!window.confirm("¿Eliminar esta verificación del repositorio? Esta acción no se puede deshacer.")) return;
    setLoadingRepository(true);
    setError("");
    try {
      const response = await fetch(`/api/repository?id=${encodeURIComponent(id)}`, { method: "DELETE", headers: { "x-admin-key": adminKey } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo eliminar la verificación.");
      setSelectedRepository(null);
      await loadRepository();
      setNotice("Verificación eliminada por administrador.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingRepository(false);
    }
  }

  async function generateVideoFromDraft() {
    if (!draft && !cleanText.trim()) {
      setError("Primero genera o escribe una redacción para convertirla en guion.");
      return;
    }
    setLoadingVideoScript(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/video-script", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ caseData, draft, cleanText }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo generar el guion de videoverificación.");
      setVideoScript(data.script);
      setNotice(data.saved ? "Guion generado y guardado en el repositorio de guiones." : "Guion generado. Configura Supabase para guardarlo en el repositorio.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingVideoScript(false);
    }
  }

  async function generateVideoFromDescription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const description = videoDescription.trim();
    if (!description) return;
    setLoadingVideoDescription(true);
    setError("");
    setNotice("");
    setVideoScript(null);
    try {
      const response = await fetch("/api/video-from-description", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ description }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo generar la videoverificación.");
      setVideoScript(data.script);
      setNotice(data.saved ? "Guion generado y guardado en el repositorio de guiones." : "Guion generado. Configura Supabase para guardarlo en el repositorio.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingVideoDescription(false);
    }
  }

  async function loadScriptRepository() {
    setActiveMenu("guiones");
    setLoadingScriptRepository(true);
    setScriptRepositoryMessage("");
    setError("");
    try {
      const response = await fetch("/api/scripts");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo cargar el repositorio de guiones.");
      setScriptRepositoryItems(data.items || []);
      setScriptRepositoryMessage(data.enabled ? `Repositorio actualizado: ${data.items?.length || 0} guiones guardados.` : "Supabase aún no está configurado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingScriptRepository(false);
    }
  }

  async function viewScriptItem(item: ScriptRepositoryItem) {
    setSelectedScript(item);
  }

  async function deleteScriptItem(id: number) {
    if (!adminKey.trim()) {
      setError("Para eliminar debes ingresar la clave de administrador.");
      return;
    }
    if (!window.confirm("¿Eliminar este guion del repositorio? Esta acción no se puede deshacer.")) return;
    setLoadingScriptRepository(true);
    setError("");
    try {
      const response = await fetch(`/api/scripts?id=${encodeURIComponent(String(id))}`, { method: "DELETE", headers: { "x-admin-key": adminKey } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo eliminar el guion.");
      setSelectedScript(null);
      await loadScriptRepository();
      setNotice("Guion eliminado por administrador.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoadingScriptRepository(false);
    }
  }

  function scriptAsText(script: VideoScript) {
    const guide = script.guia_filmacion?.length
      ? script.guia_filmacion.map((section) => `${section.etapa} (${section.duracion})\n${section.indicaciones.map((item) => `- ${item}`).join("\n")}`).join("\n\n")
      : script.indicaciones_visuales.map((item, index) => `${index + 1}. ${item}`).join("\n");

    return `Título: ${script.titulo}\n\nGancho:\n${script.gancho}\n\nGuion:\n${script.guion}\n\nConclusión:\n${script.conclusion}\n\nTexto en pantalla:\n${script.texto_pantalla.map((item, index) => `${index + 1}. ${item}`).join("\n")}\n\nProducción / guía de filmación:\n${guide}\n\nCopy de publicación:\n${script.copy_publicacion}\n\nDuración estimada: ${script.duracion_estimada_segundos} segundos`;
  }

  async function copyText(value: string, message: string) {
    await navigator.clipboard.writeText(value);
    setNotice(message);
  }

  function exportHtml() {
    const html = htmlFromCleanText(cleanText, caseData.titulo_conclusion || draft?.titular_conclusion || "Verificación ChequeaBolivia");
    const fullHtml = `<!doctype html>\n<html lang="es">\n<head>\n  <meta charset="utf-8" />\n  <title>${escapeHtml(caseData.titulo_conclusion || draft?.titular_conclusion || "Verificación ChequeaBolivia")}</title>\n</head>\n<body>\n${html}\n</body>\n</html>`;
    const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `checkit-verificacion-${caseData.id}.html`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice("HTML exportado desde la redacción limpia editada.");
  }

  function renderVideoScript(script: VideoScript) {
    return (
      <div className="video-script-card">
        <div className="card-title-row">
          <h3>{script.titulo}</h3>
          <span className="score">{script.duracion_estimada_segundos} segundos aprox.</span>
        </div>
        <div className="draft-grid two-columns">
          <div className="output-block">
            <p><strong>Gancho:</strong> {script.gancho}</p>
            <label>Guion editable</label>
            <textarea className="large" value={script.guion} onChange={(event) => setVideoScript({ ...script, guion: event.target.value })} />
            <p><strong>Conclusión sugerida:</strong> {script.conclusion}</p>
          </div>
          <div className="output-block">
            <ProductionGuide guide={script.guia_filmacion} />
            <h3>Texto en pantalla</h3>
            {asList(script.texto_pantalla)}
            <h3>Copy de publicación</h3>
            <p>{script.copy_publicacion}</p>
            <h3>Alertas editoriales</h3>
            {asList(script.alertas_editoriales)}
          </div>
        </div>
        <div className="top-actions">
          <button type="button" onClick={() => copyText(scriptAsText(script), "Guion de video copiado al portapapeles.")}>Copiar guion completo</button>
          <button type="button" onClick={loadScriptRepository}>Ver repositorio de guiones</button>
        </div>
      </div>
    );
  }

  return (
    <main>
      <section className="header">
        <div className="brand-row">
          <Image src="/checkit-logo.png" alt="ChecKit" width={245} height={137} priority className="logo" />
          <div>
            <div className="kicker">ChequeaBolivia · redactor IA interno</div>
            <h1>ChecKit</h1>
            <p className="subtitle">Conversa con el agente, completa la ficha estructurada, genera verificaciones, copys para Facebook y guiones de videoverificación.</p>
          </div>
        </div>
        <div className="top-actions">
          <button type="button" onClick={() => setActiveMenu("redactor")} className={activeMenu === "redactor" ? "active-tab" : ""}>Redactor</button>
          <button type="button" onClick={() => setActiveMenu("video")} className={activeMenu === "video" ? "active-tab" : ""}>Videoverificación</button>
          <button type="button" onClick={loadRepository} className={activeMenu === "repositorio" ? "active-tab" : ""}>Repositorio</button>
          <button type="button" onClick={loadScriptRepository} className={activeMenu === "guiones" ? "active-tab" : ""}>Repositorio de guiones</button>
          <button type="button" onClick={newCase}>Nuevo caso</button>
          <button type="button" onClick={saveCase} disabled={loadingSave}>{loadingSave ? "Guardando..." : "Guardar ficha"}</button>
          <button type="button" className="primary small" onClick={generateDraft} disabled={loadingDraft}>{loadingDraft ? "Generando..." : "Generar borrador"}</button>
        </div>
      </section>

      {error ? <div className="error">{error}</div> : null}
      {notice ? <div className="notice">{notice}</div> : null}

      {activeMenu === "redactor" ? (
        <>
          <section className="workspace">
            <aside className="card chat-card">
              <div className="card-title-row">
                <h2>Chat con el agente</h2>
                <span className={`readiness ${readiness}`}>{readiness.replaceAll("_", " ")}</span>
              </div>
              <div className="chat-box">
                {messages.map((message, index) => (
                  <div key={`${message.role}-${index}`} className={`message ${message.role}`}>
                    <strong>{message.role === "user" ? "Tú" : "Agente"}</strong>
                    <p>{message.content}</p>
                  </div>
                ))}
                {loadingChat ? <div className="message assistant"><strong>Agente</strong><p>Analizando la información...</p></div> : null}
              </div>
              <form onSubmit={sendChatMessage} className="chat-form">
                <textarea value={chatInput} onChange={(event) => setChatInput(event.target.value)} placeholder="Ej. Circula en TikTok... La evidencia es... La fuente es... Enlaza la frase 'Hive Moderation' con este link..." />
                <button className="primary" type="submit" disabled={loadingChat || !chatInput.trim()}>{loadingChat ? "Enviando..." : "Enviar al agente"}</button>
              </form>
              <div className="output-block compact">
                <h3>Campos pendientes</h3>
                {missingFields.length ? asList(missingFields) : <p className="muted">El agente aún no ha marcado campos pendientes o la ficha está completa.</p>}
              </div>
            </aside>

            <section className="card form-card">
              <div className="card-title-row">
                <h2>Ficha estructurada</h2>
                <span className="score">{completionScore}% completo</span>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="categoria">Categoría *</label>
                  <select id="categoria" value={caseData.categoria} onChange={(event) => updateField("categoria", event.target.value)}>
                    {categories.map((category) => <option key={category}>{category}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="estado">Estado</label>
                  <input id="estado" value={caseData.estado || "borrador"} onChange={(event) => updateField("estado", event.target.value)} />
                </div>
                <div className="form-group full">
                  <label htmlFor="subtitulo">1. Subtítulo *</label>
                  <p className="helper">Pregunta guía: ¿Por qué este contenido recibió esa categoría?</p>
                  <textarea id="subtitulo" value={caseData.subtitulo} onChange={(event) => updateField("subtitulo", event.target.value)} placeholder="Explica por qué este contenido recibió la categoría asignada." />
                  <FieldStatus complete={caseData.subtitulo.trim().length > 0} />
                </div>
                <div className="form-group full">
                  <label htmlFor="contexto">2. Explicación del contexto *</label>
                  <p className="helper">Pregunta guía: ¿Qué está pasando o qué pasó para que esté circulando esta verificación?</p>
                  <textarea id="contexto" value={caseData.contexto} onChange={(event) => updateField("contexto", event.target.value)} placeholder="Antecedentes, discusión pública, fecha, actores o elementos necesarios para ubicar el caso." />
                  <FieldStatus complete={caseData.contexto.trim().length > 0} />
                </div>
                <div className="form-group full">
                  <label htmlFor="que_circula">3. Qué circula *</label>
                  <textarea id="que_circula" value={caseData.que_circula} onChange={(event) => updateField("que_circula", event.target.value)} placeholder="Qué dice el contenido, formato, plataforma y quién lo publicó o compartió si se sabe." />
                  <FieldStatus complete={caseData.que_circula.trim().length > 0} />
                </div>
                <div className="form-group full">
                  <div className="section-row">
                    <div>
                      <label>4. Hallazgos con evidencia *</label>
                      <p className="helper">Pregunta guía: ¿Qué estoy verificando? Cada evidencia tiene una sola fuente. Usa “texto a enlazar” para decidir qué palabra o frase llevará el hyperlink.</p>
                    </div>
                    <FieldStatus complete={hasStructuredHallazgos(caseData.hallazgos)} />
                  </div>
                  <div className="hallazgos-list">
                    {caseData.hallazgos.map((hallazgo, hallazgoIndex) => (
                      <div className="hallazgo-card" key={hallazgo.id}>
                        <div className="card-title-row compact-row">
                          <h3>Hallazgo {hallazgoIndex + 1}</h3>
                          <button type="button" onClick={() => removeHallazgo(hallazgo.id)} disabled={caseData.hallazgos.length === 1}>Eliminar hallazgo</button>
                        </div>
                        <textarea value={hallazgo.titulo} onChange={(event) => updateHallazgo(hallazgo.id, event.target.value)} placeholder="Describe el hallazgo o el aspecto específico que se está verificando." />
                        <div className="evidencias-list">
                          {hallazgo.evidencias.map((evidencia, evidenciaIndex) => (
                            <div className="evidencia-card" key={evidencia.id}>
                              <div className="card-title-row compact-row">
                                <strong>Evidencia {evidenciaIndex + 1}</strong>
                                <button type="button" onClick={() => removeEvidence(hallazgo.id, evidencia.id)} disabled={hallazgo.evidencias.length === 1}>Eliminar evidencia</button>
                              </div>
                              <textarea value={evidencia.descripcion} onChange={(event) => updateEvidence(hallazgo.id, evidencia.id, "descripcion", event.target.value)} placeholder="Describe la evidencia que sostiene este hallazgo." />
                              <input value={evidencia.fuente} onChange={(event) => updateEvidence(hallazgo.id, evidencia.id, "fuente", event.target.value)} placeholder="Fuente única de esta evidencia: link, documento, entrevista o publicación original." />
                              <input value={evidencia.texto_enlace || ""} onChange={(event) => updateEvidence(hallazgo.id, evidencia.id, "texto_enlace", event.target.value)} placeholder="Texto a enlazar. Ej. InVID, Hive Moderation, el TSE, la entrevista original." />
                            </div>
                          ))}
                        </div>
                        <button type="button" onClick={() => addEvidence(hallazgo.id)}>+ Agregar evidencia a este hallazgo</button>
                      </div>
                    ))}
                  </div>
                  <button type="button" className="secondary-action" onClick={addHallazgo}>+ Agregar otro hallazgo</button>
                </div>
                <div className="form-group full">
                  <label htmlFor="conclusion_categoria">5. Conclusión con categoría y evidencia *</label>
                  <textarea id="conclusion_categoria" value={caseData.conclusion_categoria} onChange={(event) => updateField("conclusion_categoria", event.target.value)} placeholder="Ej. En conclusión, el video combina un fragmento real... creando información engañosa." />
                  <FieldStatus complete={caseData.conclusion_categoria.trim().length > 0} />
                </div>
                <div className="form-group full">
                  <label htmlFor="titulo_conclusion">6. Titular con conclusión</label>
                  <p className="helper">Se ubica al final de la ficha, pero aparecerá primero en la redacción generada.</p>
                  <input id="titulo_conclusion" value={caseData.titulo_conclusion} onChange={(event) => updateField("titulo_conclusion", event.target.value)} placeholder="Ej. Es engañoso que..." />
                  <FieldStatus complete={caseData.titulo_conclusion.trim().length > 0} />
                </div>
                <div className="form-group full">
                  <label htmlFor="notas_editoriales">Notas editoriales</label>
                  <textarea id="notas_editoriales" value={caseData.notas_editoriales} onChange={(event) => updateField("notas_editoriales", event.target.value)} placeholder="Tono, extensión, advertencias legales, público objetivo, cuidado con nombres propios, etc." />
                </div>
              </div>
            </section>
          </section>

          <section className="card draft-card">
            <div className="card-title-row">
              <h2>Borrador generado</h2>
              {draft?.tipo_redaccion ? <span className="badge">{draft.tipo_redaccion === "larga_y_corta" ? "Versión larga + corta" : "Versión corta"}</span> : null}
              {usedExamples !== null ? <span className="score">Ejemplos usados: {usedExamples}</span> : null}
            </div>
            {!draft ? <p className="subtitle">Cuando la ficha esté completa, presiona “Generar borrador”. Aquí aparecerán las versiones editables.</p> : (
              <>
                {draft.tipo_redaccion === "larga_y_corta" ? (
                  <>
                    <div className="notice">Por tener más de dos fuentes/evidencias con fuente en el primer hallazgo, se generó una versión larga y una versión corta como resumen de la larga.</div>
                    <div className="draft-grid two-columns">
                      <div className="form-group">
                        <label>Versión larga estructurada</label>
                        <textarea className="large" value={longStructuredText} onChange={(event) => { setLongStructuredText(event.target.value); setStructuredText(event.target.value); }} />
                      </div>
                      <div className="form-group">
                        <label>Versión larga limpia en HTML</label>
                        <textarea className="large" value={longCleanText} onChange={(event) => { setLongCleanText(event.target.value); setCleanText(event.target.value); }} />
                        <div className="html-preview"><h3>Vista previa versión larga</h3>{renderHtmlPreview(longCleanText, caseData.titulo_conclusion || draft.titular_conclusion || "")}</div>
                      </div>
                    </div>
                    <div className="draft-grid two-columns">
                      <div className="form-group">
                        <label>Versión corta estructurada</label>
                        <textarea className="tall" value={shortStructuredText} onChange={(event) => setShortStructuredText(event.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>Versión corta limpia en HTML</label>
                        <textarea className="tall" value={shortCleanText} onChange={(event) => setShortCleanText(event.target.value)} />
                        <div className="html-preview"><h3>Vista previa versión corta</h3>{renderHtmlPreview(shortCleanText, caseData.titulo_conclusion || draft.titular_conclusion || "")}</div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="notice">Por tener dos o menos fuentes/evidencias con fuente en el primer hallazgo, se generó una versión corta.</div>
                    <div className="draft-grid two-columns">
                      <div className="form-group">
                        <label>Borrador estructurado</label>
                        <textarea className="large" value={structuredText} onChange={(event) => { setStructuredText(event.target.value); setShortStructuredText(event.target.value); }} />
                      </div>
                      <div className="form-group">
                        <label>Redacción limpia editable en HTML</label>
                        <textarea className="large" value={cleanText} onChange={(event) => { setCleanText(event.target.value); setShortCleanText(event.target.value); }} />
                        <div className="html-preview"><h3>Vista previa HTML</h3>{renderHtmlPreview(cleanText, caseData.titulo_conclusion || draft.titular_conclusion || "")}</div>
                      </div>
                    </div>
                  </>
                )}
                <div className="draft-grid">
                  <div className="output-block">
                    <h3>Copy sugerido para Facebook</h3>
                    <p>{draft.facebook_copy || draft.version_redes}</p>
                    <button type="button" onClick={() => copyText(draft.facebook_copy || draft.version_redes, "Copy para Facebook copiado al portapapeles.")}>Copiar copy</button>
                  </div>
                  <div className="output-block">
                    <h3>Alertas editoriales</h3>
                    {asList(draft.alertas_editoriales)}
                  </div>
                </div>
                <div className="top-actions">
                  <button type="button" onClick={() => copyText(structuredText, "Borrador estructurado copiado al portapapeles.")}>Copiar principal</button>
                  <button type="button" onClick={() => copyText(cleanText, "Redacción limpia copiada al portapapeles.")}>Copiar limpio principal</button>
                  {draft.tipo_redaccion === "larga_y_corta" ? <button type="button" onClick={() => copyText(shortCleanText, "Versión corta copiada al portapapeles.")}>Copiar versión corta</button> : null}
                  <button type="button" onClick={saveEditedDraft} disabled={loadingDraftSave}>{loadingDraftSave ? "Guardando..." : "Guardar borrador editado"}</button>
                  <button type="button" onClick={exportHtml}>Exportar HTML</button>
                  <button type="button" onClick={generateVideoFromDraft} disabled={loadingVideoScript || !cleanText.trim()}>{loadingVideoScript ? "Generando guion..." : "Convertir en guion de video"}</button>
                  <button type="button" className="primary small" onClick={approveFinalText} disabled={loadingApprove || !cleanText.trim()}>{loadingApprove ? "Guardando aprobación..." : "Aprobar versión final"}</button>
                </div>
                {videoScript ? renderVideoScript(videoScript) : null}
              </>
            )}
          </section>
        </>
      ) : activeMenu === "repositorio" ? (
        <section className="card repository-card">
          <div className="card-title-row">
            <h2>Repositorio de verificaciones generadas</h2>
            <button type="button" onClick={loadRepository} disabled={loadingRepository}>{loadingRepository ? "Cargando..." : "Actualizar repositorio"}</button>
          </div>
          <p className="subtitle">Aquí puedes ver las verificaciones guardadas. El borrado está reservado al administrador.</p>
          <div className="admin-row">
            <input type="password" value={adminKey} onChange={(event) => setAdminKey(event.target.value)} placeholder="Clave de administrador para eliminar" />
          </div>
          {repositoryMessage ? <div className="notice">{repositoryMessage}</div> : null}
          {repositoryItems.length ? (
            <div className="repository-list">
              {repositoryItems.map((item) => (
                <article className="repository-item" key={item.id}>
                  <div>
                    <h3>{item.titulo_conclusion || "Sin titular registrado"}</h3>
                    <p>{item.subtitulo || "Sin subtítulo registrado."}</p>
                  </div>
                  <div className="repository-meta">
                    <span className="badge">{item.categoria || "Sin categoría"}</span>
                    <span className="score">{item.estado || "borrador"}</span>
                    <small>{item.updated_at ? new Date(item.updated_at).toLocaleString("es-BO") : "Sin fecha"}</small>
                    <button type="button" onClick={() => viewRepositoryItem(item.id)}>Ver redacción</button>
                    <button type="button" className="danger-button" onClick={() => deleteRepositoryItem(item.id)}>Eliminar</button>
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="muted">Todavía no hay verificaciones para mostrar o la base de datos no está conectada.</p>}
          {selectedRepository ? (
            <div className="detail-card">
              <h3>Detalle de verificación</h3>
              <div className="draft-grid two-columns">
                <div className="output-block">
                  <h3>{selectedRepository.case?.titulo_conclusion || "Sin titular"}</h3>
                  <p><strong>Categoría:</strong> {selectedRepository.case?.categoria || "Sin categoría"}</p>
                  <p><strong>Subtítulo:</strong> {selectedRepository.case?.subtitulo || "Sin subtítulo"}</p>
                  <p><strong>Contexto:</strong> {selectedRepository.case?.contexto || "Sin contexto"}</p>
                  <p><strong>Qué circula:</strong> {selectedRepository.case?.que_circula || "Sin información"}</p>
                  <p><strong>Conclusión:</strong> {selectedRepository.case?.conclusion_categoria || "Sin conclusión"}</p>
                  <h3>Hallazgos guardados</h3>
                  <pre>{JSON.stringify(selectedRepository.case?.hallazgos_json || [], null, 2)}</pre>
                </div>
                <div className="output-block">
                  <h3>Último borrador / versión final</h3>
                  {selectedRepository.latestApproved?.final_html ? (
                    <div className="html-preview" dangerouslySetInnerHTML={{ __html: selectedRepository.latestApproved.final_html }} />
                  ) : selectedRepository.latestDraft?.texto_limpio ? (
                    <div className="html-preview" dangerouslySetInnerHTML={{ __html: htmlFromCleanText(selectedRepository.latestDraft.texto_limpio, selectedRepository.case?.titulo_conclusion || "") }} />
                  ) : <p className="muted">No hay borrador guardado para esta verificación.</p>}
                </div>
              </div>
            </div>
          ) : null}
        </section>
      ) : activeMenu === "video" ? (
        <section className="card video-generator-card">
          <div className="card-title-row">
            <h2>Generar videoverificación desde una descripción</h2>
            <span className="score">40 a 60 segundos</span>
          </div>
          <p className="subtitle">Escribe una descripción del caso, la evidencia disponible, fuentes y la conclusión si ya la tienes. No necesitas llenar un campo separado de categoría.</p>
          <form onSubmit={generateVideoFromDescription} className="video-form">
            <div className="form-grid">
              <div className="form-group full">
                <label htmlFor="videoDescription">Descripción para videoverificación *</label>
                <textarea id="videoDescription" className="large" value={videoDescription} onChange={(event) => setVideoDescription(event.target.value)} placeholder="Ej. Circula un video en TikTok que afirma que... La evidencia principal es... La fuente es... En conclusión..." />
              </div>
            </div>
            <button type="submit" className="primary" disabled={loadingVideoDescription || !videoDescription.trim()}>{loadingVideoDescription ? "Generando guion..." : "Generar guion de videoverificación"}</button>
          </form>
          {videoScript ? renderVideoScript(videoScript) : null}
        </section>
      ) : (
        <section className="card repository-card">
          <div className="card-title-row">
            <h2>Repositorio de guiones</h2>
            <button type="button" onClick={loadScriptRepository} disabled={loadingScriptRepository}>{loadingScriptRepository ? "Cargando..." : "Actualizar repositorio"}</button>
          </div>
          <p className="subtitle">Aquí puedes ver los guiones generados desde verificaciones o desde descripciones. El borrado está reservado al administrador.</p>
          <div className="admin-row">
            <input type="password" value={adminKey} onChange={(event) => setAdminKey(event.target.value)} placeholder="Clave de administrador para eliminar" />
          </div>
          {scriptRepositoryMessage ? <div className="notice">{scriptRepositoryMessage}</div> : null}
          {scriptRepositoryItems.length ? (
            <div className="repository-list">
              {scriptRepositoryItems.map((item) => (
                <article className="repository-item" key={item.id}>
                  <div>
                    <h3>{item.title || "Guion sin título"}</h3>
                    <p>{item.guion ? `${item.guion.slice(0, 240)}${item.guion.length > 240 ? "..." : ""}` : "Sin guion registrado."}</p>
                  </div>
                  <div className="repository-meta">
                    <span className="badge">{item.source_type === "description" ? "Desde descripción" : "Desde verificación"}</span>
                    <span className="score">{item.duracion_estimada_segundos || 50}s</span>
                    <small>{item.created_at ? new Date(item.created_at).toLocaleString("es-BO") : "Sin fecha"}</small>
                    <button type="button" onClick={() => viewScriptItem(item)}>Ver guion</button>
                    <button type="button" className="danger-button" onClick={() => deleteScriptItem(item.id)}>Eliminar</button>
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="muted">Todavía no hay guiones para mostrar o la base de datos no está conectada.</p>}
          {selectedScript ? (
            <div className="detail-card">
              <h3>Detalle de guion</h3>
              <div className="draft-grid two-columns">
                <div className="output-block">
                  <h3>{selectedScript.title}</h3>
                  <p><strong>Guion:</strong></p>
                  <p>{selectedScript.guion}</p>
                  <p><strong>Conclusión:</strong> {selectedScript.conclusion || selectedScript.script_json?.conclusion || "Sin conclusión registrada."}</p>
                  <p><strong>Copy:</strong> {selectedScript.copy_publicacion}</p>
                </div>
                <div className="output-block">
                  <ProductionGuide guide={selectedScript.script_json?.guia_filmacion} />
                  <h3>Texto en pantalla</h3>
                  {asList(selectedScript.script_json?.texto_pantalla)}
                </div>
              </div>
            </div>
          ) : null}
        </section>
      )}
    </main>
  );
}
