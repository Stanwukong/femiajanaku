import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SmoothScroll } from "@/components/layout/SmoothScroll";
import { HashScroll } from "@/components/layout/HashScroll";
import { ScrollRail } from "@/components/layout/ScrollRail";
import { LeftRail } from "@/components/layout/LeftRail";
import { TopControls } from "@/components/layout/TopControls";
import { Spotlight } from "@/components/ui/Spotlight";
import { CursorTooltip } from "@/components/ui/CursorTooltip";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SmoothScroll>
      <HashScroll />
      <Navbar />
      <LeftRail />
      <TopControls />
      {/* The island (games, agent narration, music) is off for now. To bring it back:
          import { IslandLoader } from "@/components/island/IslandLoader" and render <IslandLoader /> here. */}
      <ScrollRail />
      <Spotlight />
      <CursorTooltip />
      {/* On desktop the content sits to the right of the left rail. */}
      <main id="main-content" className="min-h-screen pt-16 lg:pl-[var(--rail-w)] lg:pt-6">
        {children}
      </main>
      <div className="lg:pl-[var(--rail-w)]">
        <Footer />
      </div>
    </SmoothScroll>
  );
}
