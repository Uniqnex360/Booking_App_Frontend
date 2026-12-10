import { Link } from 'react-router-dom';
import { Facebook, Instagram, Twitter, Youtube } from 'lucide-react';

type FooterLink = { name: string; path: string };

const sections: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Explore',
    links: [
      { name: 'Movies', path: '/movies' },
      { name: 'Events', path: '/events' },
      { name: 'Activities', path: '/activities' },
      { name: 'My Bookings', path: '/profile' },
    ],
  },
  {
    title: 'Vybhz Exclusives',
    links: [
      { name: 'Vybhz Privilege — dining', path: '/restaurants' },
      { name: 'Curtain-raiser previews', path: '/events' },
      { name: 'Curated experiences', path: '/activities' },
      { name: 'Gift a Vybhz night', path: '/support' },
    ],
  },
];

const legal: FooterLink[] = [
  { name: 'Terms & Conditions', path: '/terms' },
  { name: 'Privacy Policy', path: '/privacy' },
  { name: 'Help & Support', path: '/support' },
  { name: 'Delete Account', path: '/profile/edit' },
];

const socials = [
  { icon: Instagram, href: '#', label: 'Instagram' },
  { icon: Facebook, href: '#', label: 'Facebook' },
  { icon: Twitter, href: '#', label: 'Twitter' },
  { icon: Youtube, href: '#', label: 'YouTube' },
];

export function Footer() {
  return (
    <footer className="mt-auto border-t border-violet-100 bg-violet-50 pb-24 pt-12 md:pb-10">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="grid gap-10 pb-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Link to="/" aria-label="Vybhz home" className="inline-block">
              <img src="/logo.png" alt="Vybhz" className="h-16 w-auto object-contain" />
            </Link>
            <p className="mt-4 max-w-sm text-base leading-relaxed text-slate-600">
              Your gateway to premium cinema experiences, exclusive dining, events and curated experiences.
            </p>
            <div className="mt-6 flex gap-3">
              {socials.map(({ icon: Icon, href, label }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={label}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-slate-600 transition-colors hover:border-primary-wine hover:bg-white hover:text-primary-wine focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-wine"
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </a>
              ))}
            </div>
          </div>

          {sections.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="mb-5 text-sm font-bold uppercase tracking-[0.12em] text-slate-900">
                {col.title}
              </p>
              <ul className="space-y-3">
                {col.links.map((link) => (
                  <li key={link.name}>
                    <Link
                      to={link.path}
                      className="text-base text-slate-600 transition-colors hover:text-primary-wine"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-violet-100 pt-6 text-sm text-slate-600 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Vybhz Entertainment. All rights reserved.</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {legal.map((link) => (
              <li key={link.name}>
                <Link to={link.path} className="transition-colors hover:text-primary-wine">
                  {link.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}