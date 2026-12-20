import { Container } from "@/components/ui/Container";
import { SectionLink } from "@/components/layout/SectionLink";
import { ShortcutsHint } from "@/components/layout/ShortcutsHint";
import { NAV_ITEMS, SOCIAL_LINKS } from "@/data/navigation";
import { SITE } from "@/data/site";

export function Footer() {
  return (
    <footer className="border-t border-border">
      {/* Links Section */}
      <Container size="lg" className="pb-24 pt-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Navigation */}
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-4">
              Navigation
            </p>
            <div className="space-y-2">
              {NAV_ITEMS.map((item) => (
                <SectionLink
                  key={item.sectionId}
                  sectionId={item.sectionId}
                  href={item.path}
                  className="block text-sm text-foreground hover:text-accent transition-colors duration-200"
                >
                  {item.label}
                </SectionLink>
              ))}
            </div>
          </div>

          {/* Social */}
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-4">
              Connect
            </p>
            <div className="space-y-2">
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.name}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-sm text-foreground hover:text-accent transition-colors duration-200"
                >
                  {social.name}
                </a>
              ))}
            </div>
          </div>

          {/* Credits */}
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-4">
              Site
            </p>
            <p className="text-sm text-muted-foreground">
              Deployed on Vercel.
            </p>
            <div className="mt-4">
              <ShortcutsHint />
            </div>
          </div>
        </div>
      </Container>

      {/* Display wordmark. The name is already on the page, so this is decorative. */}
      <Container size="lg" className="overflow-hidden pt-10">
        <p
          aria-hidden="true"
          className="select-none whitespace-nowrap font-display text-[clamp(2.75rem,10.5vw,9.5rem)] font-bold uppercase leading-[0.85] tracking-[-0.04em]"
        >
          Femi Ajanaku
        </p>
      </Container>

      {/* Bottom Bar */}
      <Container
        size="lg"
        className="py-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2"
      >
        <p className="text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} {SITE.name}
        </p>
        <p className="text-xs text-muted-foreground">
          Built with Next.js, Tailwind CSS and GSAP
        </p>
        <p className="text-xs text-muted-foreground italic">
          {SITE.tagline}
        </p>
      </Container>
    </footer>
  );
}
