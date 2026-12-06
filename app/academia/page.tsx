import type { Metadata } from "next";
import Link from "next/link";
import { buildWhatsAppUrl } from "@/config/site";
import { academyDrafts } from "@/content/nicte-ha-courses";
import "./academia.css";
import AcademyNavigation, { AcademyCatalogTools } from "./academy-navigation";

export const metadata: Metadata = {
  title: "Academia Nicté Ha | Formación en coaching y desarrollo humano",
  description: "Conoce Academia Nicté Ha, el espacio de formación de Guadalupe Gómez Pezuela. Explora nuestras líneas de aprendizaje y solicita información de próximos programas.",
  alternates: { canonical: "/academia/" },
};

const questions = [
  {q:"¿Puedo conocer los programas antes de registrarme?",a:"Sí. Puedes consultar las líneas de formación y solicitar información sin crear una cuenta. El acceso al campus corresponde a alumnos con programas autorizados."},
  {q:"¿La creación de una cuenta incluye un curso?",a:"No. Las matrículas y materiales se habilitan únicamente cuando Guadalupe confirma la inscripción o asigna el acceso correspondiente."},
  {q:"¿Cómo puedo inscribirme en un curso?",a:"Puedes consultar los temarios de los programas destacados. Solicita información para confirmar fechas, disponibilidad, modalidad y condiciones de inscripción."},
  {q:"¿Puedo entrar si ya soy alumno?",a:"Sí. Abre el menú lateral y selecciona «Entrar a mi academia» para acceder a tus cursos y revisar tu progreso."},
];

const inquiry = buildWhatsAppUrl("Hola, me interesa estudiar en Academia Nicté Ha. ¿Podrían orientarme sobre los programas y el proceso de inscripción?");

const programInquiry = (title: string) => buildWhatsAppUrl("Hola, me interesa inscribirme en "+title+" de Academia Nicté Ha. ¿Podrían compartir información sobre disponibilidad y condiciones?");
const benefits = [
 ["01","Aprendizaje con propósito","Programas diseñados para conectar los conocimientos con tu vida personal y profesional."],
 ["02","Herramientas prácticas","Ejercicios y actividades de reflexión según el programa que elijas."],
 ["03","Un espacio propio","Accede a tus cursos y recursos autorizados desde el campus privado."],
 ["04","Seguimiento de tu avance","Consulta tus actividades y continúa tu recorrido de aprendizaje."],
 ["05","Biblioteca digital","Descubre las lecturas de Guadalupe y accede a los libros que tengas asignados."],
 ["06","Conexión humana","Conoce Comunidad IXCHEL y sus espacios de conversación, sujetos a membresía."]
];
export default function AcademiaPage() {
  return <main className="nh-page nh-enrollment-page">
    <header className="nh-header">
      <div className="shell nh-header-inner">
        <Link href="/academia/" className="nh-header-brand" aria-label="Academia Nicté Ha, inicio">
          <img src="/images/academia-nicte-ha-logo.webp" alt="Academia Nicté Ha" />
          <span><strong>Academia Nicté Ha</strong><small>Por Guadalupe Gómez Pezuela</small></span>
        </Link>
        <nav className="nh-nav" aria-label="Navegación de Academia Nicté Ha">
          <a href="#programas">Programas</a>
          <a href="#equipos">Para empresas</a>
          <a href="#guadalupe">Guadalupe</a>
          
        </nav>
        <AcademyNavigation />
      </div>
    </header>
    <section className="nh-hero nh-commercial-hero" aria-labelledby="nh-hero-title">
      <div className="shell nh-hero-grid">
        <div className="nh-hero-copy">
          <span className="nh-kicker">Academia Nicté Ha</span>
          <h1 id="nh-hero-title">Coaching y <em>desarrollo humano</em></h1>
          <p className="nh-lead">Explora talleres de autoconocimiento, programas de escritura y formación en coaching para llevar lo aprendido a tu vida y al trabajo.</p>
          <div className="nh-actions">
            <a className="btn btn-primary" href="#programas">Explorar programas <span aria-hidden="true">→</span></a>

          </div>
          <div className="nh-hero-note"><span className="nh-dot"/> Una academia creada por Guadalupe Gómez Pezuela</div>
        </div>
        <div className="nh-hero-aside">
          <div className="nh-commercial-art">
            <img src="/images/nicteha-mujer-del-faro.png" alt="Paisaje inspirador del programa La Mujer del Faro" fetchPriority="high" />

          </div>
        </div>
      </div>
      <div className="shell nh-hero-benefit-strip">
        <div><span aria-hidden="true">01</span><strong>Programas con propósito</strong><small>Formación personal y profesional</small></div>
        <div><span aria-hidden="true">02</span><strong>Aprendizaje práctico</strong><small>Actividades según tu programa</small></div>
        <div><span aria-hidden="true">03</span><strong>Tu campus digital</strong><small>Recursos y avance con acceso autorizado</small></div>
      </div>
    </section>

    <section id="programas" className="nh-programs">
      <div className="shell">
        <div className="nh-section-head">
          <div><span className="nh-kicker">Nuestros caminos de aprendizaje</span><h2>Encuentra el programa para tu siguiente etapa.</h2></div>
          <p>Explora los objetivos, temas y actividades de La Mujer del Faro y El Legado que Trasciende. También puedes conocer nuestras líneas de formación en desarrollo.</p>
        </div>
        <AcademyCatalogTools />
        <article className="nh-legado-feature" data-academy-course="legado">
          <img src="/images/nicteha-legado-trasciende.webp" alt="Portada de El Legado que Trasciende" loading="lazy" />
          <div><span className="nh-kicker">Escritura y legado · Programa formativo</span><h3>El Legado que Trasciende</h3>
            <p>Escribe tu historia. Deja tu legado. Un recorrido por la memoria, la escritura y la creación de tu libro personal.</p>
            <div className="nh-topics"><span>6 módulos</span><span>36 clases planificadas</span><span>Inscripciones por confirmar</span></div>
            <div className="nh-actions nh-course-cta"><Link className="btn nh-btn-outline" href="/academia/programas/el-legado-que-trasciende/">Ver temario</Link><a className="btn btn-primary" href={programInquiry("El Legado que Trasciende")} target="_blank" rel="noopener noreferrer">Consultar disponibilidad ↗</a></div>
          </div>
        </article>
        <article className="nh-legado-feature" data-academy-course="personal">
          <img src="/images/nicteha-mujer-del-faro.png" alt="Portada de La Mujer del Faro" loading="lazy" />
          <div><span className="nh-kicker">Taller de desarrollo personal</span><h3>La Mujer del Faro</h3>
            <p>Un recorrido para reconocer tu esencia, explorar tu historia y encontrar una dirección propia para seguir creciendo.</p>
            <div className="nh-topics"><span>4 sesiones</span><span>Autoconocimiento</span><span>Ejercicios guiados</span></div>
            <div className="nh-actions nh-course-cta"><Link className="btn nh-btn-outline" href="/academia/programas/la-mujer-del-faro/">Ver temario</Link><a className="btn btn-primary" href={programInquiry("La Mujer del Faro")} target="_blank" rel="noopener noreferrer">Consultar disponibilidad ↗</a></div>
          </div>
        </article>
        <details className="nh-upcoming"><summary>Conoce también los programas en preparación</summary><div className="nh-program-grid">{academyDrafts.map((item,i)=><article className="nh-program" key={item.slug} data-academy-course={item.slug==="autoconocimiento-decisiones"?"personal":item.slug==="liderazgo-personal-ejecutivo"?"liderazgo":item.slug==="coaching-equipos"?"coaching":"comunicacion"}>
          <div className="nh-program-top"><span>{String(i+1).padStart(2,"0")}</span><small>{item.category}</small></div>
          <div className="nh-program-status">Programa en preparación</div>
          <h3>{item.title}</h3><p>{item.summary}</p>
          <div className="nh-topics"><span>{item.level}</span><span>Duración por confirmar</span></div>
          <Link className="nh-program-link" href={`/academia/programas/${item.slug}/`}>Conocer el programa <span aria-hidden="true">↗</span></Link>
        </article>)}</div></details>
        <p id="nh-search-empty" role="status" hidden>No encontramos programas con estos criterios. Prueba otra búsqueda o selecciona Todos.</p><p className="nh-catalog-note">Puedes consultar públicamente el contenido y los objetivos de los dos programas destacados. Los videos, cuadernos de actividades y espacios de alumnos requieren acceso autorizado. No se anuncian precios ni fechas de inscripción sin confirmar.</p>
      </div>
    </section>

    <section className="nh-intro shell" id="nosotros">
      <span className="nh-kicker">¿Qué es Nicté Ha?</span>
      <h2>Aprender también es una forma de florecer.</h2>
      <p>Una academia creada por Guadalupe Gómez Pezuela para acercar conocimientos, herramientas y experiencias que favorezcan el desarrollo personal, la comunicación y el liderazgo. Cada propuesta busca ayudarte a llevar el aprendizaje a tu realidad.</p>
      <div className="nh-values">
        <div><span>01</span><strong>Reflexiona</strong><p>Descubre nuevas perspectivas.</p></div>
        <div><span>02</span><strong>Aprende</strong><p>Adquiere herramientas prácticas.</p></div>
        <div><span>03</span><strong>Aplica</strong><p>Transforma ideas en acciones.</p></div>
      </div>
    </section>

    <section className="nh-benefits shell" id="beneficios">
      <span className="nh-kicker">La experiencia Nicté Ha</span><h2>Mucho más que un curso.</h2>
      <div className="nh-benefits-grid">{benefits.map(([n,title,copy])=><article key={n}><span>{n}</span><h3>{title}</h3><p>{copy}</p></article>)}</div>
    </section>
    <section className="nh-team shell" id="equipos" aria-labelledby="nh-team-title">
      <div><span className="nh-kicker">Para empresas</span><h2 id="nh-team-title">Coaching para líderes y equipos</h2>
        <p>Conoce el acompañamiento de Guadalupe para organizaciones que quieren fortalecer su liderazgo y comunicación.</p></div>
      <Link href="/empresas/" className="btn nh-btn-outline">Ver coaching empresarial <span aria-hidden="true">→</span></Link>
    </section>
    <section className="nh-community-public" id="comunidad"><div className="shell nh-community-grid">
      <img src="/images/nicteha-comunidad-ixchel.webp" alt="Comunidad IXCHEL" loading="lazy"/>
      <div><span className="nh-kicker">Comunidad IXCHEL</span><h2>Crecer también es compartir.</h2><p>Un espacio para reflexionar, intercambiar aprendizajes y construir conversaciones con otras personas que comparten el deseo de crecer.</p><p>La membresía se gestiona por separado de los cursos. Conoce cómo formar parte de la comunidad.</p><a className="btn btn-primary" href={buildWhatsAppUrl("Hola, me interesa conocer la Comunidad IXCHEL y sus condiciones de membresía.")} target="_blank" rel="noopener noreferrer">Conocer la comunidad ↗</a></div>
    </div></section>
    <section className="nh-enrollment-steps shell" id="inscripcion"><span className="nh-kicker">Tu primer paso</span><h2>¿Cómo comenzar?</h2><div className="nh-values"><div><span>01</span><strong>Elige tu programa</strong><p>Consulta sus objetivos y temario.</p></div><div><span>02</span><strong>Solicita información</strong><p>Confirma disponibilidad, condiciones y modalidad con Guadalupe.</p></div><div><span>03</span><strong>Accede a tu academia</strong><p>Tras confirmar la inscripción, recibe el acceso a tus materiales autorizados.</p></div></div><a href={inquiry} className="btn btn-primary" target="_blank" rel="noopener noreferrer">Iniciar mi inscripción ↗</a></section>
    <section className="nh-founder shell" id="guadalupe">
      <div className="nh-founder-photo"><img src="/images/guadalupe-trayectoria.webp" alt="Guadalupe Gómez Pezuela" loading="lazy"/></div>
      <div><span className="nh-kicker">La experiencia detrás de la academia</span>
        <h2>Una formación con la cercanía de Guadalupe.</h2>
        <p>Soy Guadalupe Gómez Pezuela, coach ejecutiva y de vida. Creo que aprender es ampliar nuestras posibilidades, construir mejores conversaciones y descubrir nuevas formas de avanzar.</p>
        <p>Creé Academia Nicté Ha como un lugar para compartir experiencias de aprendizaje con profundidad, sensibilidad y aplicación práctica.</p>
        <Link href="/sobre-mi" className="btn nh-btn-outline">Conoce mi trayectoria →</Link>
      </div>
    </section>

    <section className="nh-campus">
      <div className="shell nh-campus-grid">
        <div><span className="nh-kicker">¿Ya eres alumno?</span><h2>Tu espacio de aprendizaje está aquí.</h2><p>Ingresa a tus cursos autorizados, consulta tus recursos y continúa tu progreso en el campus privado.</p></div>
        <div className="nh-campus-actions"><Link href="/academia-guadalupe/" className="btn btn-primary">Entrar a mi academia <span aria-hidden="true">→</span></Link><small>El registro de cuenta por sí solo no habilita cursos.</small></div>
      </div>
    </section>

    <section className="nh-faq shell"><span className="nh-kicker">Preguntas frecuentes</span><h2>Antes de comenzar</h2>
      <div className="nh-faq-list">{questions.map(x=><details key={x.q}><summary>{x.q}<span aria-hidden="true">+</span></summary><p>{x.a}</p></details>)}</div>
    </section>
    <section className="nh-close">
      <div className="shell nh-close-inner"><div><span className="nh-kicker">Da el siguiente paso</span><h2>El aprendizaje comienza con una conversación.</h2><p>Conoce los próximos programas y encuentra la formación adecuada para ti.</p></div><a href={inquiry} target="_blank" rel="noopener noreferrer" className="btn nh-btn-light">Consultar próximos programas →</a></div>
    </section>
  </main>;
}
