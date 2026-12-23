import portrait from "@/assets/bryan-studio-portrait.webp";

export default function StudioHero() {
  return <section className="maker-hero" aria-labelledby="maker-title">
    <div className="maker-hero-art">
      <img src={portrait} alt="Portrait of Bryan in a warm studio, adjusting an imagined tabletop robot" width={1536} height={1024} />
      </div>
    <div className="maker-hero-copy">
      <h1 id="maker-title" aria-label="881230.studio">881230<span>.studio</span></h1>
      <h2>Curiosity, made into things.</h2>
      <p>I’m Bryan. I make weird objects,<br className="maker-desktop-break" /> tiny worlds, and digital experiences.<br className="maker-desktop-break" /> Sometimes useful. Mostly curious.</p>
      <div className="maker-hero-actions"><a className="maker-pill" href="#work">See my work <span aria-hidden="true">↗</span></a></div>
    </div>
  </section>;
}
