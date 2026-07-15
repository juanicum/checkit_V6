export type EvidenceInput = {
  id: string;
  descripcion: string;
  fuente: string;
  texto_enlace?: string;
};

export type HallazgoInput = {
  id: string;
  titulo: string;
  evidencias: EvidenceInput[];
};

export type VerificationCase = {
  id: string;
  subtitulo: string;
  categoria: string;
  contexto: string;
  que_circula: string;
  hallazgos: HallazgoInput[];
  conclusion_categoria: string;
  titulo_conclusion: string;
  notas_editoriales: string;
  estado?: "borrador" | "listo_para_redactar" | "redactado" | "aprobado" | string;
};

export type ChatMessage = {
  role: "assistant" | "user";
  content: string;
};

export type DraftEvidence = {
  evidencia: string;
  fuente: string;
  texto_enlace?: string;
};

export type DraftHallazgo = {
  hallazgo: string;
  evidencias: DraftEvidence[];
};

export type DraftMode = "corta" | "larga_y_corta";

export type VerificationDraft = {
  subtitulo: string;
  categoria: string;
  explicacion_contexto: string;
  que_circula: string;
  hallazgos_con_evidencias: DraftHallazgo[];
  conclusion_categoria_evidencia: string;
  titular_conclusion: string;
  facebook_copy: string;
  version_redes: string;
  tipo_redaccion?: DraftMode;
  texto_largo_estructurado?: string;
  texto_largo_limpio?: string;
  texto_corto_estructurado?: string;
  texto_corto_limpio?: string;
  alertas_editoriales: string[];
  texto_estructurado: string;
  texto_limpio: string;
  html_exportable: string;
};

export type VideoProductionSection = {
  etapa: string;
  duracion: string;
  indicaciones: string[];
};

export type VideoScript = {
  titulo: string;
  gancho: string;
  guion: string;
  conclusion: string;
  texto_pantalla: string[];
  indicaciones_visuales: string[];
  guia_filmacion: VideoProductionSection[];
  copy_publicacion: string;
  duracion_estimada_segundos: number;
  alertas_editoriales: string[];
};

export type ChatAgentResponse = {
  assistant_message: string;
  updated_case: Partial<VerificationCase>;
  missing_fields: string[];
  readiness: "incompleto" | "casi_listo" | "listo_para_redactar";
  suggested_next_action: string;
};
