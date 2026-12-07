export const writingTemplates = [
  {
    id: "essay",
    name: "Part 1: Essay (Obligatorio)",
    meta: "140 - 190 palabras · Registro Formal/Neutral",
    structure: [
      "Título atractivo centrado en el tema del debate.",
      "Introducción: Contexto general + pregunta retórica para enganchar.",
      "Párrafo 2: Desarrollar Idea 1 proporcionada + ejemplo.",
      "Párrafo 3: Desarrollar Idea 2 proporcionada + contraste.",
      "Párrafo 4: Tu PROPIA idea (obligatorio para no suspender contenido).",
      "Conclusión: Resumen final + tu postura clara ('In conclusion, I firmly believe...')."
    ],
    connectors: ["Furthermore / Moreover", "On the one hand... On the other hand...", "Nevertheless / However", "Taking everything into account"]
  },
  {
    id: "review",
    name: "Part 2: Review (Reseña)",
    meta: "140 - 190 palabras · Registro Semi-formal / Entretenido",
    structure: [
      "Título llamativo con el nombre del libro, película, serie o lugar.",
      "Introducción: Qué estás reseñando y una primera impresión general.",
      "Párrafo 2: Descripción breve (trama, ambiente, características) sin hacer spoilers.",
      "Párrafo 3: Puntos fuertes y puntos débiles (crítica constructiva).",
      "Conclusión: Recomendación clara (a quién se lo recomiendas y por qué)."
    ],
    connectors: ["What struck me most was...", "The only drawback is...", "Without a shadow of a doubt", "I would highly recommend..."]
  },
  {
    id: "report",
    name: "Part 2: Report (Informe)",
    meta: "140 - 190 palabras · Registro Formal (con subtítulos)",
    structure: [
      "Título formal + Subtítulos en cada párrafo (Introduction, Current Situation, Recommendations).",
      "Introduction: 'The aim of this report is to outline...'",
      "Cuerpo (2 párrafos con subtítulos): Analiza problemas o ventajas usando viñetas o lenguaje objetivo.",
      "Conclusion / Recommendations: 'I strongly suggest that...' / 'It would be advisable to...'"
    ],
    connectors: ["The purpose of this report is to...", "According to recent feedback...", "It is widely felt that...", "In light of the above, I recommend..."]
  },
  {
    id: "email",
    name: "Part 2: Email / Letter",
    meta: "140 - 190 palabras · Formal o Informal según destinatario",
    structure: [
      "Saludo: 'Dear Sir/Madam,' (formal) o 'Hi Sarah,' (informal).",
      "Apertura: Referencia al email anterior ('Thanks a million for getting in touch!' / 'I am writing in response to...').",
      "Cuerpo: Responde a TODAS las preguntas que te plantean en el enunciado en párrafos separados.",
      "Despedida: 'Looking forward to hearing from you. Best wishes / Yours faithfully'."
    ],
    connectors: ["It was great to hear from you!", "By the way,...", "I was wondering if you could...", "Please do not hesitate to contact me."]
  }
];