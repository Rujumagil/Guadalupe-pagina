import type { Metadata } from "next";
import Link from "next/link";
import { buildWhatsAppUrl } from "@/config/site";
import "../../academia.css";
import "./faro.css";

export const metadata: Metadata = {
  title: "La Mujer del Faro | Academia Nicté Ha",
  description: "Taller de desarrollo personal con Guadalupe Gómez Pezuela. Cuatro sesiones de reflexión y ejercicios guiados para reconocer tus fortalezas y definir tus próximos pasos.",
  alternates: { canonical: "/academia/programas/la-mujer-del-faro/" },
};

const sessions = [
  { name: "Reconocer mi esencia", topics: ["Mi identidad y mi historia personal", "Lo que me hace única", "Reflexiones para conectar conmigo"] },
  { name: "Mirar mi historia con nuevos ojos", topics: ["Experiencias y aprendizajes importantes", "Creencias y emociones que influyen en mi presente", "Reconocer los recursos que he construido"] },
  { name: "Encontrar mi luz y dirección", topics: ["Mis valores y fortalezas", "Lo que deseo para esta etapa", "Claridad para tomar decisiones propias"] },
  { name: "Avanzar hacia mi siguiente etapa", topics: ["Elegir acciones congruentes conmigo", "Crear compromisos personales", "Integrar lo aprendido en mi vida cotidiana"] },
];

const outcomes = [
  { title: "Reconocer tus fortalezas", text: "Identifica valores, aprendizajes y recursos que ya forman parte de tu historia." },
  { title: "Revisar lo que influye en tus decisiones", text: "Reflexiona sobre las creencias y emociones que influyen en tu presente." },
  { title: "Definir un próximo paso", text: "Elige una acción realista que puedas llevar a tu vida cotidiana." },
];

export default function MujerDelFaroPage() {
  const inquiry = buildWhatsAppUrl("Hola, me interesa La Mujer del Faro de Academia Nicté Ha. ¿Me pueden confirmar disponibilidad, fechas, modalidad y costo?");
  return (
    <main className="nh-page nh-faro">
      <header className="nh-header">
        <div className="shell nh-header-inner nh-faro-header">
          <Link href="/academia/" className="nh-header-brand">
            <img src="/images/academia-nicte-ha-logo.webp" alt="" />
            <span><strong>Academia Nicté Ha</strong><small>Por Guadalupe Gómez Pezuela</small></span>
          </Link>
          <a className="nh-header-campus" href="/academia-guadalupe/">Acceso de alumnos</a>
        </div>
      </header>

      <section className="nh-faro-hero" aria-labelledby="faro-title">
        <div className="shell">
          <Link className="nh-faro-back" href="/academia/#programas">← Volver a programas</Link>
          <div className="nh-faro-hero-grid">
            <div>
              <p className="nh-faro-kicker">Taller de desarrollo personal</p>
              <h1 id="faro-title">La Mujer del Faro</h1>
              <p className="nh-faro-lead">Reconoce lo que te ha traído hasta aquí y decide qué quieres fortalecer en tu siguiente etapa.</p>
              <ul className="nh-faro-facts" aria-label="Información del taller">
                <li><strong>4 sesiones</strong></li>
                <li>Reflexión y ejercicios guiados</li>
              </ul>
              <div className="nh-faro-actions">
                <a className="btn nh-faro-primary" href={inquiry} target="_blank" rel="noopener noreferrer">Consultar disponibilidad</a>
                <a className="btn nh-btn-outline" href="#temario">Ver temario</a>
              </div>
            </div>
            <img className="nh-faro-cover" src="/images/nicteha-mujer-del-faro.png" alt="Portada oficial del taller La Mujer del Faro" />
          </div>
        </div>
      </section>

      <section className="shell nh-faro-section" aria-labelledby="faro-outcomes">
        <div className="nh-faro-section-intro">
          <h2 id="faro-outcomes">Qué vas a trabajar</h2>
          <p>Para mujeres que atraviesan un cambio, quieren entender mejor su historia o necesitan claridad antes de tomar una decisión.</p>
        </div>
        <ul className="nh-faro-outcomes">
          {outcomes.map((outcome) => (
            <li key={outcome.title}>
              <h3>{outcome.title}</h3>
              <p>{outcome.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="temario" className="nh-faro-curriculum" aria-labelledby="faro-syllabus">
        <div className="shell nh-faro-section nh-faro-syllabus-grid">
          <div className="nh-faro-section-intro">
            <p className="nh-faro-kicker">Temario</p>
            <h2 id="faro-syllabus">Tu recorrido en 4 sesiones</h2>
            <p>De reconocer tu historia a elegir un paso concreto para lo que sigue.</p>
          </div>
          <div className="nh-faro-sessions">
            {sessions.map((session, index) => (
              <details key={session.name} open={index === 0}>
                <summary>
                  <span className="nh-faro-session-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <span><small>Sesión {index + 1}</small><strong>{session.name}</strong></span>
                  <svg className="nh-faro-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </summary>
                <ul>{session.topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="shell nh-faro-section nh-faro-guide" aria-labelledby="faro-guide">
        <picture>
          <source media="(max-width: 640px)" srcSet="/images/guadalupe-trayectoria-mobile.webp" />
          <img src="/images/guadalupe-trayectoria.webp" alt="Guadalupe Gómez Pezuela" loading="lazy" decoding="async" />
        </picture>
        <div className="nh-faro-section-intro">
          <p className="nh-faro-kicker">Quién te acompaña</p>
          <h2 id="faro-guide">Guadalupe Gómez Pezuela</h2>
          <p>Guadalupe guía las reflexiones y ejercicios de La Mujer del Faro, un taller de Academia Nicté Ha.</p>
          <Link href="/academia/#guadalupe" className="nh-faro-back">Conocer a Guadalupe →</Link>
        </div>
      </section>

      <section className="nh-faro-close" aria-labelledby="faro-access">
        <div className="shell nh-faro-close-grid">
          <div>
            <h2 id="faro-access">¿Te interesa el taller?</h2>
            <p>Consulta fechas, modalidad y costo por WhatsApp. Si ya tienes acceso, entra con tu cuenta del aula.</p>
          </div>
          <div className="nh-faro-actions">
            <a className="btn nh-faro-primary" href={inquiry} target="_blank" rel="noopener noreferrer">Consultar disponibilidad</a>
            <a className="nh-faro-student" href="/academia-guadalupe/">Entrar a mi academia →</a>
          </div>
        </div>
      </section>
    </main>
  );
}
