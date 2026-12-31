import Link from "next/link";
import { Heart } from "lucide-react";

export function Brand({ light = false }: { light?: boolean }) {
  return <Link href="/" className={`brand ${light ? "brand-light" : ""}`} aria-label="Heartly home">
    <span className="brand-mark"><Heart size={19} fill="currentColor" /></span><span>heartly<span className="brand-dot">.</span></span>
  </Link>;
}
