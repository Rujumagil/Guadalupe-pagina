import type { Metadata } from "next";
import { WebinarRegistration } from "./registration";
import "./webinar.css";

export const metadata: Metadata = {
 title:"Un nuevo capítulo · Encuentro con Guadalupe",
 description:"Un espacio de reflexión y aprendizaje con Guadalupe Gómez Pezuela para explorar nuevas posibilidades personales y profesionales.",
 robots:{index:false,follow:false}
};
export default function WebinarPage(){
 return <main className="webinar-page">
  <section className="webinar-hero"><div className="shell webinar-hero-grid">
   <div><span className="webinar-kicker">Un encuentro con Guadalupe Gómez Pezuela</span><h1>Tu siguiente capítulo comienza <em>contigo.</em></h1><p>Explora nuevas posibilidades, reconoce lo que has aprendido y descubre cómo una conversación puede ayudarte a elegir tu próximo paso.</p><a className="btn btn-gold" href="#registro">Consultar convocatoria</a></div>
   <div className="webinar-portrait"><img src="/images/guadalupe-hero.webp" alt="Guadalupe Gómez Pezuela" fetchPriority="high"/></div>
  </div></section>
  <section className="shell webinar-intro"><div><span className="webinar-kicker">Una experiencia para reconectar</span><h2>¿Qué quieres construir en esta nueva etapa?</h2></div><p>Un encuentro de reflexión sobre la experiencia que ya tienes, las posibilidades que quieres abrir y el valor de aprender a acompañar conversaciones con mayor conciencia.</p></section>
  <section className="shell webinar-topics"><article><span>01</span><h3>Reconoce tu historia</h3><p>Identifica las fortalezas y aprendizajes que forman parte de tu camino.</p></article><article><span>02</span><h3>Imagina nuevas posibilidades</h3><p>Reflexiona sobre tus objetivos personales y profesionales.</p></article><article><span>03</span><h3>Da sentido a tu experiencia</h3><p>Explora el papel del coaching y las conversaciones en una nueva etapa.</p></article></section>
  <section className="webinar-register" id="registro"><div className="shell webinar-register-grid"><div><span className="webinar-kicker">Tu próxima decisión</span><h2>Un espacio para mirar hacia adelante.</h2><p>La próxima convocatoria está en preparación. Cuando se confirme, aquí encontrarás la fecha, las condiciones y el acceso al registro.</p><p>No necesitas experiencia previa en coaching para explorar esta propuesta de encuentro.</p></div><WebinarRegistration/></div></section>
  <section className="shell webinar-host"><img src="/images/guadalupe-trayectoria.webp" alt="Guadalupe Gómez Pezuela"/><div><span className="webinar-kicker">Tu anfitriona</span><h2>Guadalupe Gómez Pezuela</h2><p>Coach ejecutiva y de vida, dedicada al acompañamiento personal, profesional y empresarial. Su propuesta integra la reflexión, el aprendizaje y la práctica responsable del coaching.</p></div></section>
 </main>;
}
