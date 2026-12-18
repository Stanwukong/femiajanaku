"use client";

import { useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { FemiLogo } from "@/components/ui/FemiLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { MobileMenu } from "./MobileMenu";
import { SectionLink } from "./SectionLink";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);

  const handleScroll = useCallback(() => {
    const currentY = window.scrollY;
    setIsVisible(currentY < lastScrollY || currentY < 50);
    setLastScrollY(currentY);
  }, [lastScrollY]);

  useEffect(() => {
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  // Close menu on route change
  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  return (
    <>
      <a href="#main-content" className="skip-to-content">
        Skip to content
      </a>
      {/*
        Sits above the mobile menu overlay (z-50): the hamburger doubles as the
        menu's only close button, so it has to stay visible and clickable while
        the sheet is open. The auto-hide is suspended for the same reason.
      */}
      <header
        className={cn(
          // Below 1024px only; the left rail and top controls take over on desktop.
          "fixed top-0 left-0 right-0 z-[60] transition-transform duration-300 lg:hidden",
          isVisible || isMenuOpen ? "translate-y-0" : "-translate-y-full"
        )}
      >
        <div className="bg-background/80 backdrop-blur-md border-b border-border/50">
          <nav
            aria-label="Main navigation"
            className="max-w-[var(--content-max)] mx-auto px-[var(--content-padding)] h-16 flex items-center justify-between"
          >
            {/* Logo */}
            <SectionLink
              sectionId="home"
              href="/"
              className="focus-ring"
              aria-label="Home"
            >
              <FemiLogo size="sm" interactive className="text-foreground" />
            </SectionLink>

            {/* Sound, theme, menu. Phones and tablets share this bar; desktop uses the left rail. */}
            <div className="flex items-center gap-2">
              {/* On phones the sound toggle moves into the menu, to leave room for the island. */}
              <SoundToggle className="hidden sm:flex" />
              <ThemeToggle />
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="relative w-8 h-8 flex flex-col items-center justify-center gap-1.5 focus-ring"
              aria-label={isMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={isMenuOpen}
            >
              <span
                className={cn(
                  "block w-5 h-px bg-foreground transition-all duration-300",
                  isMenuOpen && "rotate-45 translate-y-[3.5px]"
                )}
              />
              <span
                className={cn(
                  "block w-5 h-px bg-foreground transition-all duration-300",
                  isMenuOpen && "-rotate-45 -translate-y-[3.5px]"
                )}
              />
            </button>
            </div>
          </nav>
        </div>
      </header>

      <MobileMenu isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />
    </>
  );
}
