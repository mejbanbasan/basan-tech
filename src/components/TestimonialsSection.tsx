import React from 'react';
import { PageView } from '../types';
import { CLIENT_COMMITMENTS } from '../data/agencyData';
import {
  ShieldCheck,
  Users,
  CheckCircle2,
  Sparkles,
  ArrowUpRight
} from 'lucide-react';

interface TestimonialsSectionProps {
  onNavigate: (page: PageView) => void;
  showBreadcrumb?: boolean;
}

export const TestimonialsSection: React.FC<TestimonialsSectionProps> = ({
  onNavigate,
  showBreadcrumb = false
}) => {
  const Heading = showBreadcrumb ? 'h1' : 'h2';

  return (
    <section
      id="testimonials-section"
      className={`${showBreadcrumb ? 'pt-20 sm:pt-24 pb-12 sm:pb-16' : 'py-12 sm:py-16'} bg-slate-50/70 border-b border-slate-200 relative overflow-hidden`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">

        {/* Section Header */}
        <div className="max-w-2xl space-y-3">
          {showBreadcrumb && (
            <nav aria-label="Breadcrumb" className="pb-1">
              <ol className="flex items-center gap-1.5 text-xs text-slate-500 font-medium list-none p-0 m-0">
                <li>
                  <a
                    href="/"
                    onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
                    className="hover:text-[#00976C] transition-colors cursor-pointer"
                  >
                    Home
                  </a>
                </li>
                <li>/</li>
                <li className="text-[#022A4E] font-semibold" aria-current="page">
                  Client Commitments
                </li>
              </ol>
            </nav>
          )}

          <Heading className="text-3xl sm:text-5xl font-bold text-[#022A4E] tracking-tight leading-tight">
            What Clients Can Expect
          </Heading>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Work directly with developers, review progress as we build, and keep ownership of your code.
          </p>
        </div>

        {/* Core Client Commitments */}
        <div className="space-y-6 pt-4 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-400 font-bold">
              Our Core Client Commitments
            </div>
            <span className="text-xs font-semibold text-[#00976C]">
              Standard On Every Engagement
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {CLIENT_COMMITMENTS.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:border-[#00976C] transition-all flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#00976C]">
                    {c.icon === 'Users' && <Users className="w-5 h-5" />}
                    {c.icon === 'ShieldCheck' && <ShieldCheck className="w-5 h-5" />}
                    {c.icon === 'CheckCircle2' && <CheckCircle2 className="w-5 h-5" />}
                    {c.icon === 'Sparkles' && <Sparkles className="w-5 h-5" />}
                  </div>

                  <h3 className="text-sm font-bold text-[#022A4E]">
                    {c.title}
                  </h3>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {c.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-mono text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#00976C] shrink-0" />
                  <span>Guaranteed Standard</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Action CTA */}
        <div className="pt-2 text-center">
          <button
            onClick={() => onNavigate('contact')}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full text-xs font-bold text-white bg-[#022A4E] hover:bg-[#00976C] transition-all duration-200 shadow-xs hover:shadow-md cursor-pointer"
          >
            <span>Partner With Basan Tech On Your Next Project</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-300" />
          </button>
        </div>

      </div>
    </section>
  );
};
