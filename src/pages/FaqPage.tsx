import { ArrowRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FaqAccordion } from '../components/FaqAccordion';
import { FAQ_ITEMS } from '../data/companyData';

interface FaqPageProps {
  onNavigate: (path: string) => void;
}

export function FaqPage({ onNavigate }: FaqPageProps) {
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(FAQ_ITEMS.map((item) => item.category)))],
    []
  );
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const catOk = category === 'All' || item.category === category;
      if (!catOk) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <div className="bg-white">
      <section className="bg-[#102A72] text-white py-16 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-5">
          <p className="text-xs font-semibold text-pink-200 tracking-wide">
            Frequently Asked Questions
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl">
            Everything to know before starting with BusinessHub Global.
          </h1>
          <p className="text-base text-slate-300 max-w-2xl leading-relaxed">
            Straightforward details covering pricing, ownership, contracts, ethical support
            standards, and upcoming client portal phases.
          </p>
        </div>
      </section>

      <section className="py-14 lg:py-20">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 space-y-8">
          <div className="space-y-4">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search questions..."
                aria-label="Search FAQs"
                className="w-full rounded-md border border-[#CBD5E7] bg-white pl-10 pr-4 py-2.5 text-sm text-[#172033] placeholder:text-slate-400 focus:border-[#0756D8] focus:outline-none focus:ring-2 focus:ring-[#0756D8]/15"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    category === cat
                      ? 'bg-[#102A72] text-white'
                      : 'bg-[#F1F5FC] text-[#435061] hover:text-[#102A72]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="py-12 text-center border border-[#E3E9F3] rounded-lg space-y-3">
              <p className="font-display text-lg font-bold text-[#102A72]">
                No matching questions found
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                }}
                className="text-sm font-semibold text-[#0756D8] hover:text-[#102A72] cursor-pointer"
              >
                Reset search
              </button>
            </div>
          ) : (
            <FaqAccordion items={filtered} defaultOpenIndex={0} />
          )}

          <div className="pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#E3E9F3]">
            <div>
              <h2 className="font-display text-xl font-bold text-[#102A72]">
                Still have a specific question?
              </h2>
              <p className="text-sm text-[#435061] mt-1">
                Reach out directly or request a written scope tailored to your needs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#102A72] text-white hover:bg-[#0756D8] transition-colors cursor-pointer whitespace-nowrap"
            >
              Contact Us
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
