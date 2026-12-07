export const examData = {
  reading: {
    title: "Reading and Use of English",
    time: "1 hora y 15 minutos",
    weight: "40% del total",
    summary: "7 partes · 52 preguntas · Unas 2.200 palabras en total",
    parts: [
      { name: "Parte 1: Multiple-choice cloze", questions: "8 preguntas (1 pt c/u)", focus: "Vocabulario: colocaciones, phrasal verbs, matices y preposiciones.", tip: "Lee el texto entero antes de mirar las opciones A, B, C, D." },
      { name: "Parte 2: Open cloze", questions: "8 preguntas (1 pt c/u)", focus: "Gramática y vocabulario (artículos, auxiliares, preposiciones, conectores).", tip: "Escribe UNA sola palabra. Fíjate en lo que hay justo antes y después del hueco." },
      { name: "Parte 3: Word formation", questions: "8 preguntas (1 pt c/u)", focus: "Vocabulario: prefijos, sufijos y cambios de categoría gramatical.", tip: "Comprueba si el sustantivo va en plural o si el adjetivo necesita prefijo negativo (un-, dis-, in-)." },
      { name: "Parte 4: Key word transformation", questions: "6 preguntas (hasta 2 pts c/u)", focus: "Gramática y vocabulario: reescribir frases manteniendo el significado.", tip: "Usa entre 2 y 5 palabras. NUNCA cambies la palabra clave dada en mayúsculas." },
      { name: "Parte 5: Multiple choice", questions: "6 preguntas (2 pts c/u)", focus: "Lectura detallada: opinión, tono, actitud e idea principal.", tip: "Las preguntas siguen el orden del texto." },
      { name: "Parte 6: Gapped text", questions: "6 preguntas (2 pts c/u)", focus: "Estructura y cohesión del texto (párrafos sueltos).", tip: "Busca pronombres (this, they, such) y conectores que enlacen el párrafo anterior con el siguiente." },
      { name: "Parte 7: Multiple matching", questions: "10 preguntas (1 pt c/u)", focus: "Lectura rápida (scanning) para localizar información específica.", tip: "Subraya palabras clave en las 10 afirmaciones antes de leer los textos." }
    ]
  },
  listening: {
    title: "Listening (Comprensión Auditiva)",
    time: "40 minutos aprox.",
    weight: "20% del total",
    summary: "4 partes · 30 preguntas · Cada grabación se escucha 2 veces",
    parts: [
      { name: "Parte 1: Multiple choice (extractos cortos)", questions: "8 preguntas (1 pt c/u)", focus: "Sentimientos, actitud, opinión y finalidad en 8 situaciones distintas.", tip: "Cuidado con los distractores: suelen mencionar palabras de las 3 opciones, escucha el sentido global." },
      { name: "Parte 2: Sentence completion", questions: "10 preguntas (1 pt c/u)", focus: "Información específica de un monólogo de unos 3 minutos.", tip: "Usa los 45 segundos previos para predecir qué tipo de palabra falta (nombre, fecha, adjetivo)." },
      { name: "Parte 3: Multiple matching", questions: "5 preguntas (1 pt c/u)", focus: "Identificar la idea principal de 5 hablantes distintos (sobran 3 opciones).", tip: "En la primera escucha apunta tus posibles opciones; confirma en la segunda." },
      { name: "Parte 4: Multiple choice (entrevista larga)", questions: "7 preguntas (1 pt c/u)", focus: "Opiniones y actitudes en una conversación de 3-4 minutos.", tip: "Las preguntas van en el mismo orden en que aparecen en el audio." }
    ]
  },
  speaking: {
    title: "Speaking (Expresión Oral)",
    time: "14 minutos (por pareja)",
    weight: "20% del total",
    summary: "4 partes · Con 2 examinadores (interlocutor y evaluador)",
    parts: [
      { name: "Parte 1: Entrevista (2 min)", questions: "Preguntas personales", focus: "Intereses, estudios, trabajo, tiempo libre.", tip: "Evita respuestas de 'Yes/No'. Usa 'Because...', 'For instance...' y variedad de tiempos verbales." },
      { name: "Parte 2: Turno largo (1 min + 30s)", questions: "Comparar 2 fotografías", focus: "Comparar, describir y especular sobre una pregunta escrita arriba.", tip: "No describas cada foto por separado: compáralas desde el segundo 1 ('Both pictures show..., whereas...')." },
      { name: "Parte 3: Tarea colaborativa (3 min)", questions: "Debate (2 min) + Decisión (1 min)", focus: "Intercambiar ideas, negociar y llegar a un acuerdo con tu compañero.", tip: "Involucra a tu compañero ('What do you think about this one?') y no hace falta llegar a un acuerdo final si no da tiempo." },
      { name: "Parte 4: Discusión (4 min)", questions: "Preguntas abstractas sobre la Parte 3", focus: "Justificar opiniones y mostrar acuerdo o desacuerdo.", tip: "Usa conectores avanzados: 'From my point of view', 'I couldn't agree more', 'That's a valid point, however...'." }
    ]
  }
};