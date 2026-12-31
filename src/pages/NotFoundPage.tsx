import { ArrowLeft, ArrowRight, Compass, Globe, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { applyRouteSeo } from '../lib/seo';

interface NotFoundPageProps {
  pathname: string;
  onNavigate: (path: string) => void;
}

export function NotFoundPage({ pathname, onNavigate }: NotFoundPageProps) {
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    applyRouteSeo({
      title: 'Page Not Found (404)',
      description: 'The requested page could not be found on BusinessHub Global.',
      noindex: true,
    });
  }, [pathname]);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    onNavigate(q ? `/services?q=${encodeURIComponent(q)}` : '/services');
  }

  return (
    <section className="bg-[#F8FAFF] py-24 lg:py-32">
      <div className="max-w-[900px] mx-auto px-5 sm:px-8 text-center space-y-8">
        <p className="font-mono text-sm font-medium text-[#7616B8] tracking-wider tabular-nums">
          Error 404
        </p>

        <div className="space-y-4">
          <h1
            className="font-display font-semibold text-[#172033] leading-[1.1]"
            style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
          >
            This page could not be found.
          </h1>
          <p className="text-base text-[#435061] max-w-xl mx-auto leading-relaxed">
            The address <span className="font-mono text-sm text-[#172033]">{pathname}</span> may have
            moved, been renamed, or does not exist. Use the search below or jump to a core directory.
          </p>
        </div>

        <form onSubmit={handleSearch} className="max-w-md mx-auto flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#667080] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search services (e.g., website, branding)..."
              aria-label="Search services"
              className="w-full rounded-md border border-[#CBD5E7] bg-white pl-10 pr-4 py-2.5 text-sm text-[#172033] placeholder:text-[#667080] focus:border-[#0756D8] focus:outline-none focus:ring-2 focus:ring-[#0756D8]/15"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#102A72] text-[#FFFFFF] hover:bg-[#0756D8] transition-colors cursor-pointer whitespace-nowrap"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#7616B8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Return Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/services')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md border border-[#CBD5E7] bg-white text-[#172033] hover:border-[#172033] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Compass className="w-4 h-4" aria-hidden="true" />
            Browse Services
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/global')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md border border-[#CBD5E7] bg-white text-[#172033] hover:border-[#172033] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-4 h-4" aria-hidden="true" />
            Global Marketplace
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
