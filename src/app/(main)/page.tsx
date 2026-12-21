import type { Metadata } from "next";
import { Hero } from "@/components/home/Hero";
import { Capabilities } from "@/components/home/Capabilities";
import { Bio } from "@/components/about/Bio";
import { Skills } from "@/components/about/Skills";
import { Timeline } from "@/components/about/Timeline";
import { SpotifyPlayer } from "@/components/about/SpotifyPlayer";
// Off the clock is hidden for now. TODO(femi): bring it back with
// `import { OffTheClock } from "@/components/about/OffTheClock";` and <OffTheClock /> under SpotifyPlayer.
import { ProjectGrid } from "@/components/projects/ProjectGrid";
import { ContactSection } from "@/components/contact/ContactSection";
import { JsonLd } from "@/components/seo/JsonLd";
import { personJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  description:
    "Femi Ajanaku, a fullstack and AI engineer in Lagos, Nigeria, available for contract work. Experience, projects and contact, all on one page.",
  alternates: {
    canonical: "/",
  },
};

/**
 * Single-page site: every former route is now a section anchor here.
 * Section ids are referenced by NAV_ITEMS in @/data/navigation.
 */
export default function HomePage() {
  return (
    <>
      <JsonLd data={personJsonLd} />
      <div id="home" className="scroll-mt-16">
        <Hero />
      </div>

      {/* Evidence first: roles and shipped work, then how I work, then me. */}
      <div id="experience" className="scroll-mt-16">
        <Timeline />
      </div>

      <div id="projects" className="scroll-mt-16">
        <ProjectGrid />
      </div>

      <div id="work" className="scroll-mt-16">
        <Capabilities />
      </div>

      <div id="about" className="scroll-mt-16">
        <Bio />
        <Skills />
        <SpotifyPlayer />
      </div>

      <div id="contact" className="scroll-mt-16">
        <ContactSection />
      </div>
    </>
  );
}
