"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type CourseStatus = "Por iniciar" | "En progreso" | "Completado";
type Course = {
  id: string;
  title: string;
  platform: string;
  url: string;
  status: CourseStatus;
  credential: string;
};

const starterCourses: Course[] = [
  {
    id: "google-skills-1060",
    title: "Curso compartido por el estudiante (pendiente de verificar)",
    platform: "Google Skills",
    url: "https://www.skills.google/paths/1281/course_templates/1060/documents/527184",
    status: "Por iniciar",
    credential: "Por confirmar en la plataforma"
  }
];

const starterMessages = [
  {
    role: "assistant",
    text: "¡Hola! Soy tu tutor académico. Puedo explicarte conceptos, preparar ejercicios, revisar tus respuestas y ayudarte a organizar un plan de estudio. Todavía no puedo iniciar sesión ni completar evaluaciones oficiales en tu nombre."
  }
];

export default function Home() {
  const [courses, setCourses] = useState<Course[]>(starterCourses);
  const [loaded, setLoaded] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newPlatform, setNewPlatform] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [messages, setMessages] = useState(starterMessages);
  const [question, setQuestion] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("academic-agent-courses-v1");
      if (saved) setCourses(JSON.parse(saved) as Course[]);
    } catch {
      setNotice("No se pudo leer el registro local guardado.");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem("academic-agent-courses-v1", JSON.stringify(courses));
    }
  }, [courses, loaded]);

  useEffect(() => {
    fetch("/api/tutor", { method: "GET", credentials: "same-origin" })
      .then((response) => setAuthenticated(response.ok))
      .catch(() => setAuthenticated(false))
      .finally(() => setAuthChecked(true));
  }, []);

  const completed = useMemo(() => courses.filter((course) => course.status === "Completado").length, [courses]);
  const active = useMemo(() => courses.filter((course) => course.status === "En progreso").length, [courses]);

  function addCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newTitle.trim()) return;
    const course: Course = {
      id: crypto.randomUUID(),
      title: newTitle.trim(),
      platform: newPlatform.trim() || "Por clasificar",
      url: newUrl.trim(),
      status: "Por iniciar",
      credential: "Pendiente de verificar"
    };
    setCourses((current) => [course, ...current]);
    setNewTitle("");
    setNewPlatform("");
    setNewUrl("");
    setNotice("Curso agregado al registro de este navegador.");
  }

  function updateStatus(id: string, status: CourseStatus) {
    setCourses((current) => current.map((course) => course.id === id ? { ...course, status } : course));
  }

  function removeCourse(id: string) {
    setCourses((current) => current.filter((course) => course.id !== id));
  }

  function exportCourses() {
    const blob = new Blob([JSON.stringify(courses, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "mi-registro-academico.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function loginTutor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessCode.trim() || loginBusy) return;
    setLoginBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ accessCode })
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "No fue posible iniciar la sesión.");
      setAuthenticated(true);
      setAccessCode("");
      setNotice("Este navegador quedó autorizado durante 30 días.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No fue posible iniciar la sesión.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function askTutor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = question.trim();
    if (!prompt || busy) return;
    if (!authenticated) {
      setNotice("Autoriza este navegador para utilizar el tutor.");
      return;
    }
    setMessages((current) => [...current, { role: "user", text: prompt }]);
    setQuestion("");
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ message: prompt })
      });
      const data = await response.json() as { answer?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "No fue posible consultar al tutor.");
      setMessages((current) => [...current, { role: "assistant", text: data.answer || "No recibí una respuesta de texto." }]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error inesperado.";
      setMessages((current) => [...current, { role: "assistant", text: message }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Inicio del agente académico">
          <span className="brand-mark">A</span>
          <span>AGENTE <b>ACADÉMICO</b></span>
        </a>
        <span className="top-note"><span className="status-dot" /> Primera versión · Gratuita</span>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">TU CENTRO PERSONAL DE APRENDIZAJE</p>
          <h1>Aprende. Practica.<br /><em>Avanza.</em></h1>
          <p className="hero-description">Organiza tus cursos, estudia con apoyo de inteligencia artificial y construye un historial de logros académicos verificables.</p>
          <a className="primary-link" href="#catalogo">Organizar mis cursos <span>↓</span></a>
        </div>
        <div className="hero-visual" aria-label="Panel de aprendizaje">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="visual-card">
            <span className="visual-kicker">TU PROGRESO</span>
            <strong>{courses.length.toString().padStart(2, "0")}</strong>
            <span className="visual-label">cursos registrados</span>
            <div className="visual-rule"><span style={{ width: courses.length ? `${Math.round(completed / courses.length * 100)}%` : "0%" }} /></div>
            <div className="visual-foot"><span>{completed} completados</span><span>{active} activos</span></div>
          </div>
          <div className="floating-chip chip-top">✦ Tutor IA</div>
          <div className="floating-chip chip-bottom">✓ Logros verificables</div>
        </div>
      </section>

      <section className="stats-grid" aria-label="Resumen académico">
        <article className="stat-card"><span className="stat-icon">▤</span><div><strong>{courses.length}</strong><span>Cursos registrados</span></div></article>
        <article className="stat-card"><span className="stat-icon">◷</span><div><strong>{active}</strong><span>En progreso</span></div></article>
        <article className="stat-card"><span className="stat-icon">✧</span><div><strong>{completed}</strong><span>Completados</span></div></article>
        <article className="stat-card"><span className="stat-icon">◎</span><div><strong>{courses.filter((course) => course.credential.toLowerCase().includes("verificad")).length}</strong><span>Credenciales por verificar</span></div></article>
      </section>

      <section className="content-grid">
        <div className="panel courses-panel" id="catalogo">
          <div className="section-heading">
            <div><p className="eyebrow">PLAN DE FORMACIÓN</p><h2>Mis cursos</h2></div>
            <button className="quiet-button" onClick={exportCourses} type="button">↓ Exportar registro</button>
          </div>
          <form className="add-course" onSubmit={addCourse}>
            <label>Agregar curso
              <input value={newTitle} onChange={(event) => setNewTitle(event.target.value)} placeholder="Nombre del curso" required />
            </label>
            <div className="form-row">
              <label>Plataforma
                <input value={newPlatform} onChange={(event) => setNewPlatform(event.target.value)} placeholder="Ej. Google Skills" />
              </label>
              <label>Enlace del curso
                <input value={newUrl} onChange={(event) => setNewUrl(event.target.value)} placeholder="https://..." type="url" />
              </label>
            </div>
            <button className="add-button" type="submit">+ Agregar al plan</button>
          </form>
          <div className="course-list">
            {courses.map((course) => (
              <article className="course-item" key={course.id}>
                <div className="course-symbol">学</div>
                <div className="course-info">
                  <strong>{course.title}</strong>
                  <span>{course.platform} · {course.credential}</span>
                  {course.url && <a href={course.url} target="_blank" rel="noreferrer">Abrir curso ↗</a>}
                </div>
                <div className="course-actions">
                  <select aria-label={`Estado de ${course.title}`} value={course.status} onChange={(event) => updateStatus(course.id, event.target.value as CourseStatus)}>
                    <option>Por iniciar</option><option>En progreso</option><option>Completado</option>
                  </select>
                  <button className="remove-button" type="button" onClick={() => removeCourse(course.id)} aria-label={`Eliminar ${course.title}`}>×</button>
                </div>
              </article>
            ))}
            {courses.length === 0 && <p className="empty-state">Todavía no tienes cursos registrados. Agrega el primero arriba.</p>}
          </div>
          <p className="privacy-note">ⓘ El registro se guarda únicamente en este navegador. Exporta una copia para conservarla; todavía no hay sincronización entre dispositivos ni cuentas de usuario.</p>
          {notice && <p className="notice" role="status">{notice}</p>}
        </div>

        <aside className="panel tutor-panel">
          <div className="tutor-heading">
            <div className="tutor-avatar">✦</div>
            <div><p className="eyebrow">ASISTENTE DE ESTUDIO</p><h2>Tutor IA</h2></div>
            <span className="ai-pill">GEMINI</span>
          </div>
          <p className="tutor-intro">Pregunta, solicita explicaciones paso a paso o pide ejercicios para practicar lo aprendido.</p>
          <div className="chat-window" aria-live="polite">
            {messages.map((message, index) => (
              <div className={`chat-message ${message.role}`} key={index}>
                <span>{message.role === "assistant" ? "TUTOR" : "TÚ"}</span>
                <p>{message.text}</p>
              </div>
            ))}
            {busy && <div className="typing">Gemini está preparando una respuesta…</div>}
          </div>
          {!authChecked ? <p className="typing">Comprobando tu sesión privada…</p> : !authenticated ? (
            <form className="chat-form" onSubmit={loginTutor}>
              <label className="access-label">Autoriza este navegador una sola vez
                <input type="password" value={accessCode} onChange={(event) => setAccessCode(event.target.value)} placeholder="Código privado configurado en Vercel" autoComplete="current-password" required />
              </label>
              <button type="submit" disabled={loginBusy || !accessCode.trim()}>{loginBusy ? "Autorizando…" : "Recordar este navegador"}</button>
              <p className="privacy-note">La autorización dura 30 días en este navegador. No compartas este equipo ni tu sesión.</p>
            </form>
          ) : (
            <form className="chat-form" onSubmit={askTutor}>
              <textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="¿Qué quieres aprender hoy?" rows={3} maxLength={6000} />
              <button type="submit" disabled={busy || !question.trim()}>{busy ? "Consultando…" : "Enviar pregunta ↑"}</button>
            </form>
          )}
          <p className="privacy-note">No escribas contraseñas, claves API ni información personal sensible en el chat.</p>
        </aside>
      </section>

      <footer className="footer">
        <span>AGENTE ACADÉMICO GRATUITO</span>
        <span>Aprendizaje responsable · Credenciales verificables</span>
      </footer>
    </main>
  );
}
