"use client";

import { EmailCapture } from "@/components/anyglass/email-capture";

const LINKS = [
  { title: "Read", links: ["Latest issue", "Archive", "Authors"] },
  { title: "About", links: ["Our desk", "Contact", "Privacy"] },
];

const subscribe = () => new Promise<void>((resolve) => setTimeout(resolve, 900));

export default function EmailCaptureFooter() {
  return (
    <footer className="@container w-full max-w-[860px]">
      <div className="flex flex-col gap-12 @min-[680px]:flex-row @min-[680px]:justify-between">
        <EmailCapture
          align="start"
          description="One long read about weather, every other Sunday."
          note="Free. The link to unsubscribe is at the top of each issue."
          cta="Subscribe"
          labels={{ thanks: "See you Sunday", done: "Check your inbox to confirm." }}
          // Used without JavaScript.
          action="https://example.com/newsletter"
          onSubmit={subscribe}
          className="@min-[680px]:max-w-[420px]"
        />
        <div className="flex gap-16 text-[14px]">
          {LINKS.map(({ title, links }) => (
            <nav key={title} aria-label={title} className="flex flex-col gap-1">
              <p className="mb-1 text-white/80 light:text-ink/90">{title}</p>
              {links.map((link) => (
                <a key={link} href={`#${link.toLowerCase().replaceAll(" ", "-")}`} className="py-1 whitespace-nowrap underline-offset-4 hover:underline">
                  {link}
                </a>
              ))}
            </nav>
          ))}
        </div>
      </div>
    </footer>
  );
}
