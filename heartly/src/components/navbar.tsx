import Link from "next/link";
import { Brand } from "./brand";

export function Navbar() {
  return <header className="topbar"><div className="container nav-inner"><Brand />
    <nav className="nav-links"><Link href="#how">How it works</Link><Link href="#safety">Your safety</Link></nav>
    <div className="nav-actions"><Link className="nav-login" href="/login">Log in</Link><Link className="button button-dark button-small" href="/register">Join Heartly <span>↗</span></Link></div>
  </div></header>;
}
