import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';

export interface SimpleFaqItem {
  id?: string;
  question: string;
  answer: string;
  category?: string;
}

interface FaqAccordionProps {
  items: SimpleFaqItem[];
  defaultOpenIndex?: number | null;
}

export function FaqAccordion({ items, defaultOpenIndex = 0 }: FaqAccordionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpenIndex);

  return (
    <div className="divide-y divide-[#E3E9F3] border-y border-[#E3E9F3]">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.id || item.question} className="py-5">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="w-full flex items-start justify-between gap-6 text-left cursor-pointer group"
            >
              <div>
                {item.category && (
                  <p className="text-xs font-medium text-[#7616B8] mb-1">{item.category}</p>
                )}
                <h3 className="text-base sm:text-lg font-semibold text-[#172033] group-hover:text-[#0756D8] transition-colors">
                  {item.question}
                </h3>
              </div>
              <span className="mt-1 shrink-0 text-[#667080] group-hover:text-[#172033] transition-colors">
                {isOpen ? (
                  <Minus className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Plus className="w-5 h-5" aria-hidden="true" />
                )}
              </span>
            </button>
            {isOpen && (
              <div className="pt-3 pr-10 text-sm sm:text-[15px] leading-relaxed text-[#435061] max-w-3xl">
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
