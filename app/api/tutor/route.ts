import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const SYSTEM_GUIDANCE = [
  "Eres el Tutor Académico, un asistente educativo en español.",
  "Explica conceptos con claridad, crea planes de estudio, propone ejercicios y ofrece retroalimentación formativa.",
  "No afirmes que has completado cursos, exámenes, laboratorios o certificaciones oficiales.",
  "No suplantes al estudiante ni respondas evaluaciones personales en su nombre.",
  "Distingue siempre entre completar un curso y obtener una credencial oficial.",
  "No solicites contraseñas, códigos MFA, claves API ni datos sensibles.",
  "Si una pregunta depende de información actual de una plataforma, advierte que debe verificarse en la fuente oficial."
].join(" ");

export async function POST(request: NextRequest) {
  const accessCode = process.env.TUTOR_ACCESS_CODE;
  const providedCode = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  if (!accessCode) {
    return NextResponse.json({ error: "El tutor está protegido y aún falta configurar TUTOR_ACCESS_CODE en Vercel." }, { status: 503 });
  }
  const expected = Buffer.from(accessCode);
  const provided = Buffer.from(providedCode);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    return NextResponse.json({ error: "Código de acceso incorrecto. Verifica el código temporal configurado para el tutor." }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "El tutor todavía no está conectado. Falta configurar GEMINI_API_KEY en las variables de entorno de Vercel." },
      { status: 503 }
    );
  }

  let body: { message?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "La solicitud no contiene JSON válido." }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return NextResponse.json({ error: "Escribe una pregunta para el tutor." }, { status: 400 });
  if (message.length > 6000) return NextResponse.json({ error: "La pregunta supera el límite de 6.000 caracteres." }, { status: 413 });

  const model = process.env.GEMINI_MODEL || "gemini-4-hydrogen";

  try {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        model,
        input: `${SYSTEM_GUIDANCE}\n\nPregunta del estudiante: ${message}`,
        generation_config: {
          thinking_level: "low",
          max_output_tokens: 512
        },
        store: false
      }),
      signal: AbortSignal.timeout(45000)
    });

    const payload = await upstream.json() as {
      output_text?: string;
      steps?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
      error?: { message?: string };
    };

    if (!upstream.ok) {
      console.error("Gemini API returned status", upstream.status);
      return NextResponse.json(
        { error: upstream.status === 429
          ? "Se alcanzó temporalmente el límite de uso de Gemini. Espera y vuelve a intentarlo."
          : "Gemini no pudo procesar la solicitud. Verifica el modelo y el estado de tu API key en Google AI Studio." },
        { status: upstream.status === 429 ? 429 : 502 }
      );
    }

    const fromSteps = payload.steps
      ?.flatMap((step) => step.content || [])
      .filter((item) => item.type === "text" && typeof item.text === "string")
      .map((item) => item.text)
      .join("\n")
      .trim();

    const answer = payload.output_text?.trim() || fromSteps;
    if (!answer) {
      return NextResponse.json({ error: "Gemini respondió, pero no devolvió texto legible." }, { status: 502 });
    }

    return NextResponse.json({ answer });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    console.error("Tutor request failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json(
      { error: timedOut
        ? "Gemini tardó demasiado en responder. Se redujo el nivel de razonamiento; vuelve a intentarlo con una pregunta breve."
        : "No fue posible conectar con Gemini. Inténtalo de nuevo más tarde." },
      { status: 504 }
    );
  }
}
