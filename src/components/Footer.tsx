import { Link } from 'react-router-dom';

type FooterLink = { name: string; path: string };

const sections: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Explore',
    links: [
      { name: 'Events', path: '/events' },
      { name: 'Movies', path: '/movies' },
      { name: 'Dining', path: '/dining' },
      { name: 'Fashion', path: '/fashion' },
      { name: 'Venues', path: '/venues' },
    ],
  },
  {
    title: 'About VybHz',
    links: [
      { name: 'For Organizers', path: '/partner/become' },
      { name: 'My Bookings', path: '/profile' },
      { name: 'My Coupons', path: '/my-coupons' },
    ],
  },
  {
    title: 'Support',
    links: [
      { name: 'Help & FAQs', path: '/support' },
      { name: 'Terms & Conditions', path: '/terms' },
      { name: 'Privacy Policy', path: '/privacy' },
      { name: 'Delete Account', path: '/delete-account' },
    ],
  },
];

const legal: FooterLink[] = [
  { name: 'Terms & Conditions', path: '/terms' },
  { name: 'Privacy Policy', path: '/privacy' },
  { name: 'Help & Support', path: '/support' },
  { name: 'Delete Account', path: '/delete-account' },
];

export function Footer() {
  return (
    <footer className="mt-auto bg-[#1B0D3F] text-white pb-24 pt-10 md:pb-7">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="grid gap-8 pb-8 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Link to="/" aria-label="VybHz home" className="inline-block">
              <img src="/logo.png" alt="VybHz" className="h-12 w-auto object-contain" />
            </Link>
            <p className="mt-3 max-w-[260px] text-xs leading-relaxed text-white/80">
              Your all-in-one platform to discover and book events, movies, dining, fashion and unique experiences in your city.
            </p>
          </div>

          {sections.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="mb-3 text-[13px] font-bold text-white">
                {col.title}
              </p>
              <ul className="space-y-2">
                {col.links.map((link) => (
                  <li key={link.name}>
                    <Link
                      to={link.path}
                      className="text-xs text-white/80 transition-colors hover:text-white"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 pt-4 text-[11px] text-white/70 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} VybHz. All rights reserved.</p>
          <ul className="flex flex-wrap items-center gap-y-1">
            {legal.map((link, idx) => (
              <li key={link.name} className="flex items-center">
                {idx > 0 && <span className="mx-2.5 text-white/30">|</span>}
                <Link to={link.path} className="transition-colors hover:text-white">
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
