import Link from "next/link";
import { ArrowUpRight, Heart, ShieldCheck, Sparkles, MessageCircle, Video } from "lucide-react";
import { Navbar } from "@/components/navbar";

export default function Home() {
  return <><Navbar/><main>
    <section className="hero"><div className="hero-glow glow-one"/><div className="hero-glow glow-two"/>
      <div className="container hero-grid"><div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> A little more meaningful</div>
        <h1>Less swiping.<br/><em>More feeling.</em></h1>
        <p className="hero-lead">Meet someone who gets your jokes, shares your little joys, and makes the ordinary feel special.</p>
        <div className="hero-buttons"><Link href="/register" className="button button-dark">Find your person <ArrowUpRight size={17}/></Link><Link href="#how" className="text-link">See how it works <span>↓</span></Link></div>
        <div className="social-proof"><div className="proof-avatars"><span>J</span><span>A</span><span>M</span><span>+</span></div><div><b>Real people. Real connections.</b><small>A kinder way to meet.</small></div></div>
      </div><div className="hero-art"><div className="hero-orbit orbit-a"/><div className="hero-orbit orbit-b"/>
        <div className="hero-photo hero-photo-main"><div className="hero-photo-shade"/><div className="photo-name"><span>♡</span><div><b>Someone worth knowing</b><small>Your next chapter could start here.</small></div></div></div>
        <div className="floating-note note-top"><span className="note-icon"><Heart size={16} fill="currentColor"/></span><div><b>It&apos;s a match!</b><small>Good things begin with hello.</small></div></div>
        <div className="floating-note note-bottom"><span className="note-icon note-green"><MessageCircle size={16}/></span><div><b>Say something lovely</b><small>Start with a conversation.</small></div></div>
        <div className="sparkle sparkle-one">✳</div><div className="sparkle sparkle-two">✦</div>
      </div></div>
    </section>
    <section className="trust-strip" id="safety"><div className="container trust-inner"><div><ShieldCheck/><span><b>Safety comes first</b><small>Tools that put you in control</small></span></div><div><Heart/><span><b>Intentional connections</b><small>Quality over endless swiping</small></span></div><div><Video/><span><b>Meet at your pace</b><small>Chat, then call when ready</small></span></div></div></section>
    <section className="how-section container" id="how"><div className="section-kicker">A BETTER WAY TO MEET</div><h2>Good connections<br/>start with <em>being you.</em></h2><div className="steps"><div><span>01</span><h3>Show up as you</h3><p>Create a profile that feels like you. Share your interests, your little joys, and what matters.</p></div><div><span>02</span><h3>Find your people</h3><p>Discover people with shared interests and the kind of energy you&apos;re looking for.</p></div><div><span>03</span><h3>Let it happen</h3><p>When the feeling is mutual, say hello. Take your time getting to know each other.</p></div></div></section>
    <section className="closing-cta"><div className="container closing-inner"><div className="section-kicker">YOUR STORY, YOUR PACE</div><h2>Ready for a little<br/><em>something real?</em></h2><Link href="/register" className="button button-light">Get started — it&apos;s free <ArrowUpRight size={17}/></Link></div></section>
  </main><footer className="footer container"><span>© 2026 Heartly</span><span>Made for meaningful connections <Heart size={13} fill="currentColor"/></span><div><Link href="/login">Log in</Link><Link href="/register">Join us</Link></div></footer></>;
}
