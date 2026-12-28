import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const COOKIE_NAME = "academic_tutor_session";
const SESSION_SECONDS = 60 * 60 * 24 * 30;

const SYSTEM_GUIDANCE = [
  "Eres el Tutor Académico, un asistente educativo en español.",
  "Explica conceptos con claridad, crea planes de estudio, propone ejercicios y ofrece retroalimentación formativa.",
  "No afirmes que has completado cursos, exámenes, laboratorios o certificaciones oficiales.",
  "No suplantes al estudiante ni respondas evaluaciones personales en su nombre.",
  "Distingue siempre entre completar un curso y obtener una credencial oficial.",
  "No solicites contraseñas, códigos MFA, claves API ni datos sensibles.",
  "Si una pregunta depende de información actual de una plataforma, advierte que debe verificarse en la fuente oficial."
].join(" ");

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function makeSession(accessCode: string) {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const signature = createHmac("sha256", accessCode).update(String(expires)).digest("hex");
  return String(expires) + "." + signature;
}

function validSession(request: NextRequest, accessCode: string) {
  const token = request.cookies.get(COOKIE_NAME)?.value || "";
  const [expiresText, signature] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isSafeInteger(expires) || expires <= Math.floor(Date.now() / 1000) || !signature) return false;
  const expected = createHmac("sha256", accessCode).update(String(expires)).digest("hex");
  return safeEqual(expected, signature);
}

export async function GET(request: NextRequest) {
  const accessCode = process.env.TUTOR_ACCESS_CODE;
  if (!accessCode) return NextResponse.json({ error: "Falta configurar TUTOR_ACCESS_CODE en Vercel." }, { status: 503 });
  if (!validSession(request, accessCode)) return NextResponse.json({ authenticated: false }, { status: 401 });

  if (request.nextUrl.searchParams.get("diagnostic") === "1") {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ authenticated: true, apiKeyConfigured: false, error: "GEMINI_API_KEY no está configurada." }, { status: 503 });
    const model = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
    const startedAt = Date.now();
    try {
      const check = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model), {
        method: "GET",
        headers: { "x-goog-api-key": apiKey },
        signal: AbortSignal.timeout(10000),
        cache: "no-store"
      });
      const data = await check.json() as { name?: string; supportedGenerationMethods?: string[]; error?: { message?: string; status?: string } };
      console.info("Gemini diagnostic", { model, status: check.status, durationMs: Date.now() - startedAt });
      return NextResponse.json({
        authenticated: true,
        apiKeyConfigured: true,
        model,
        googleStatus: check.status,
        modelName: data.name || null,
        supportsInteractions: data.supportedGenerationMethods?.includes("interactions") ?? null,
        supportsGenerateContent: data.supportedGenerationMethods?.includes("generateContent") ?? null,
        googleError: data.error?.status || data.error?.message || null,
        durationMs: Date.now() - startedAt
      }, { status: check.ok ? 200 : 502 });
    } catch (error) {
      console.error("Gemini diagnostic failed", { model, durationMs: Date.now() - startedAt, errorName: error instanceof Error ? error.name : "unknown" });
      return NextResponse.json({
        authenticated: true,
        apiKeyConfigured: true,
        model,
        diagnosticFailed: true,
        error: error instanceof Error && error.name === "TimeoutError" ? "Google no respondió al diagnóstico en 10 segundos." : "No fue posible conectar con el endpoint de modelos de Google.",
        durationMs: Date.now() - startedAt
      }, { status: 504 });
    }
  }

  return NextResponse.json({ authenticated: true });
}

export async function POST(request: NextRequest) {
  const accessCode = process.env.TUTOR_ACCESS_CODE;
  if (!accessCode) {
    return NextResponse.json({ error: "El tutor está protegido y aún falta configurar TUTOR_ACCESS_CODE en Vercel." }, { status: 503 });
  }

  let body: { message?: unknown; accessCode?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "La solicitud no contiene JSON válido." }, { status: 400 });
  }

  // One-time browser login. The access code is never stored in browser storage.
  if (typeof body.accessCode === "string") {
    if (!safeEqual(accessCode, body.accessCode)) {
      return NextResponse.json({ error: "Código de acceso incorrecto. Revisa TUTOR_ACCESS_CODE en Vercel." }, { status: 401 });
    }
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(COOKIE_NAME, makeSession(accessCode), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api/tutor",
      maxAge: SESSION_SECONDS
    });
    return response;
  }

  if (!validSession(request, accessCode)) {
    return NextResponse.json({ error: "Tu sesión ha vencido. Vuelve a ingresar tu código de acceso." }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "El tutor todavía no está conectado. Falta configurar GEMINI_API_KEY en las variables de entorno de Vercel." },
      { status: 503 }
    );
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return NextResponse.json({ error: "Escribe una pregunta para el tutor." }, { status: 400 });
  if (message.length > 6000) return NextResponse.json({ error: "La pregunta supera el límite de 6.000 caracteres." }, { status: 413 });

  const model = process.env.GEMINI_MODEL || "gemini-4-hydrogen";

  const startedAt = Date.now();
  console.info("Gemini tutor request started", { model, messageChars: message.length });

  try {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        model,
        input: SYSTEM_GUIDANCE + "\n\nPregunta del estudiante: " + message,
        generation_config: {
          thinking_level: "low",
          max_output_tokens: 512
        },
        store: false
      }),
      signal: AbortSignal.timeout(45000)
    });

    console.info("Gemini tutor response received", { model, status: upstream.status, durationMs: Date.now() - startedAt });
    const payload = await upstream.json() as {
      output_text?: string;
      steps?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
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
    console.error("Tutor request failed", { model, durationMs: Date.now() - startedAt, errorName: error instanceof Error ? error.name : "unknown", errorMessage: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json(
      { error: timedOut
        ? "Gemini tardó demasiado en responder. Vuelve a intentarlo con una pregunta breve."
        : "No fue posible conectar con Gemini. Inténtalo de nuevo más tarde." },
      { status: 504 }
    );
  }
}
