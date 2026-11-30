import React, { useState, useEffect, Suspense, lazy } from 'react';
import { PageView, ServiceId } from './types';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ChatWidget } from './components/ChatWidget';
import { HeroSection } from './components/HeroSection';
import { ServicesOverview } from './components/ServicesOverview';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SERVICES_DATA } from './data/servicesData';
import { INSIGHTS_DATA } from './data/insightsData';

// Code-split heavy below-the-fold sections and individual detail pages
const PortfolioShowcase = lazy(() => import('./components/PortfolioShowcase').then(m => ({ default: m.PortfolioShowcase })));
const AboutAgency = lazy(() => import('./components/AboutAgency').then(m => ({ default: m.AboutAgency })));
const TestimonialsSection = lazy(() => import('./components/TestimonialsSection').then(m => ({ default: m.TestimonialsSection })));
const ContactSection = lazy(() => import('./components/ContactSection').then(m => ({ default: m.ContactSection })));
const PrivacyPolicy = lazy(() => import('./components/PrivacyPolicy').then(m => ({ default: m.PrivacyPolicy })));
const TermsOfService = lazy(() => import('./components/TermsOfService').then(m => ({ default: m.TermsOfService })));
const ServiceDetailPage = lazy(() => import('./components/ServiceDetailPage').then(m => ({ default: m.ServiceDetailPage })));
const EngineeringProcess = lazy(() => import('./components/EngineeringProcess').then(m => ({ default: m.EngineeringProcess })));
const InsightsList = lazy(() => import('./components/InsightsList').then(m => ({ default: m.InsightsList })));
const InsightDetailPage = lazy(() => import('./components/InsightDetailPage').then(m => ({ default: m.InsightDetailPage })));
const FaqSection = lazy(() => import('./components/FaqSection').then(m => ({ default: m.FaqSection })));

// Dimension-matched skeleton fallback for subpages to completely eliminate CLS
const PageSkeleton = () => (
  <div className="w-full animate-pulse" aria-hidden="true">
    <div className="pt-24 sm:pt-32 pb-12 sm:pb-16 bg-slate-50/70 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="h-6 w-36 bg-slate-200/80 rounded-full" />
        <div className="h-12 sm:h-14 w-3/4 max-w-2xl bg-slate-200/80 rounded-2xl" />
        <div className="h-5 w-full max-w-xl bg-slate-200/60 rounded" />
      </div>
    </div>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="h-64 bg-slate-200/40 rounded-3xl" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="h-44 bg-slate-200/40 rounded-2xl" />
        <div className="h-44 bg-slate-200/40 rounded-2xl" />
        <div className="h-44 bg-slate-200/40 rounded-2xl" />
      </div>
    </div>
  </div>
);

// Helper to normalize and map service IDs & legacy aliases
const normalizeServiceId = (rawId: string): ServiceId | null => {
  const cleanId = rawId.toLowerCase().trim();
  if (cleanId === 'web-dev') return 'website-dev';
  if (cleanId === 'mobile-app') return 'app-dev';
  if (cleanId === 'ecommerce') return 'ecommerce-dev';

  const found = SERVICES_DATA.find(s => s.id === cleanId);
  return found ? (cleanId as ServiceId) : null;
};

// Helper to determine active page and service from URL pathname & hash
export const getRouteFromLocation = (
  path = '/',
  fragment = ''
): { page: PageView; serviceId?: ServiceId; articleSlug?: string } => {
  const pathname = path.toLowerCase();
  const hash = fragment.replace('#', '').replace(/^\//, '').toLowerCase();

  // 1. Check for /services/:id path (e.g. /services/app-dev or /services/app-dev/)
  const serviceMatch = pathname.match(/^\/services\/([a-z0-9-]+)\/?$/);
  if (serviceMatch) {
    const matchedId = normalizeServiceId(serviceMatch[1]);
    if (matchedId) {
      return { page: 'service-detail', serviceId: matchedId };
    }
    return { page: 'services' };
  }

  // 2. Check for /insights/:slug path (e.g. /insights/building-sub-second-web-platforms-react-19-vite-2026)
  const insightMatch = pathname.match(/^\/insights\/([a-z0-9-]+)\/?$/);
  if (insightMatch) {
    return { page: 'insight-detail', articleSlug: insightMatch[1] };
  }

  // 3. Fallback hash for /services/:id (e.g. #/services/app-dev)
  const hashServiceMatch = hash.match(/^services\/([a-z0-9-]+)\/?$/);
  if (hashServiceMatch) {
    const matchedId = normalizeServiceId(hashServiceMatch[1]);
    if (matchedId) {
      return { page: 'service-detail', serviceId: matchedId };
    }
  }

  const hashInsightMatch = hash.match(/^insights\/([a-z0-9-]+)\/?$/);
  if (hashInsightMatch) {
    return { page: 'insight-detail', articleSlug: hashInsightMatch[1] };
  }

  // 4. Check clean pathnames
  const cleanPath = pathname.replace(/^\//, '').replace(/\/$/, '');
  const validPages: PageView[] = ['services', 'portfolio', 'insights', 'about', 'testimonials', 'contact', 'privacy', 'terms'];

  if (cleanPath === 'work' || cleanPath === 'portfolio') return { page: 'portfolio' };
  if (cleanPath === 'insights' || cleanPath === 'blog' || cleanPath === 'articles') return { page: 'insights' };
  if (cleanPath === 'privacy-policy' || cleanPath === 'privacy') return { page: 'privacy' };
  if (cleanPath === 'terms-of-service' || cleanPath === 'terms') return { page: 'terms' };
  if (validPages.includes(cleanPath as PageView)) {
    return { page: cleanPath as PageView };
  }

  // 5. Fallback to hash if present (for old bookmarks/links)
  if (hash === 'work' || hash === 'portfolio') return { page: 'portfolio' };
  if (hash === 'insights' || hash === 'blog' || hash === 'articles') return { page: 'insights' };
  if (hash === 'privacy-policy' || hash === 'privacy') return { page: 'privacy' };
  if (hash === 'terms-of-service' || hash === 'terms') return { page: 'terms' };
  if (validPages.includes(hash as PageView)) {
    return { page: hash as PageView };
  }

  return { page: 'home' };
};

export function getPageMetadata(currentPage: PageView, selectedServiceId?: ServiceId, selectedArticleSlug?: string) {
  let pageTitle = 'Basan Tech — Custom Software, Web & Mobile App Development Studio';
  let metaDescription = 'Basan Tech is an engineering studio building custom software, high-performance web applications, mobile apps, and AI solutions with 100% client code ownership.';
  let canonicalUrl = 'https://basantech.online/';
  let breadcrumbs: { name: string; url: string }[] = [
    { name: 'Home', url: 'https://basantech.online/' }
  ];

  switch (currentPage) {
    case 'home':
      pageTitle = 'Basan Tech — Custom Software, Web & Mobile App Development Studio';
      metaDescription = 'Basan Tech is an engineering studio building custom software, high-performance web applications, mobile apps, and AI solutions with 100% client code ownership.';
      canonicalUrl = 'https://basantech.online/';
      breadcrumbs = [{ name: 'Home', url: 'https://basantech.online/' }];
      break;
    case 'services':
      pageTitle = 'Engineering Services & Digital Solutions — Basan Tech';
      metaDescription = 'Explore Basan Tech software engineering practices: custom web development, mobile applications, bespoke software, desktop systems, e-commerce, and AI solutions.';
      canonicalUrl = 'https://basantech.online/services';
      breadcrumbs = [
        { name: 'Home', url: 'https://basantech.online/' },
        { name: 'Services', url: 'https://basantech.online/services' }
      ];
      break;
    case 'service-detail': {
      const currentService = SERVICES_DATA.find(s => s.id === selectedServiceId);
      if (currentService) {
        pageTitle = `${currentService.title} Services — Basan Tech`;
        metaDescription = `Basan Tech engineers high-performance ${currentService.title.toLowerCase()}: ${currentService.shortDescription}`;
        canonicalUrl = `https://basantech.online/services/${currentService.id}`;
        breadcrumbs = [
          { name: 'Home', url: 'https://basantech.online/' },
          { name: 'Services', url: 'https://basantech.online/services' },
          { name: currentService.title, url: canonicalUrl }
        ];
      } else {
        pageTitle = 'Software Engineering Services — Basan Tech';
        metaDescription = 'Explore custom software, mobile apps, and web application engineering services by Basan Tech.';
        canonicalUrl = 'https://basantech.online/services';
        breadcrumbs = [
          { name: 'Home', url: 'https://basantech.online/' },
          { name: 'Services', url: 'https://basantech.online/services' }
        ];
      }
      break;
    }
    case 'portfolio':
      pageTitle = 'Work & Case Studies — Live Software & Web Platforms | Basan Tech';
      metaDescription = 'Explore production software, clinical CRMs, e-commerce platforms, and web applications engineered by Basan Tech. Verified client case studies and live platforms.';
      canonicalUrl = 'https://basantech.online/work';
      breadcrumbs = [
        { name: 'Home', url: 'https://basantech.online/' },
        { name: 'Work', url: 'https://basantech.online/work' }
      ];
      break;
    case 'insights':
      pageTitle = 'Engineering Insights & Technical Guides — Basan Tech';
      metaDescription = 'In-depth technical guides, software architecture teardowns, and engineering insights from Basan Tech on modern web performance, custom software, and practical AI.';
      canonicalUrl = 'https://basantech.online/insights';
      breadcrumbs = [
        { name: 'Home', url: 'https://basantech.online/' },
        { name: 'Insights', url: 'https://basantech.online/insights' }
      ];
      break;
    case 'insight-detail': {
      const currentArticle = INSIGHTS_DATA.find(a => a.slug === selectedArticleSlug) || INSIGHTS_DATA[0];
      if (currentArticle) {
        pageTitle = `${currentArticle.title} — Basan Tech Engineering`;
        metaDescription = currentArticle.description;
        canonicalUrl = `https://basantech.online/insights/${currentArticle.slug}`;
        breadcrumbs = [
          { name: 'Home', url: 'https://basantech.online/' },
          { name: 'Insights', url: 'https://basantech.online/insights' },
          { name: currentArticle.title, url: canonicalUrl }
        ];
      } else {
        pageTitle = 'Engineering Insights & Articles — Basan Tech';
        metaDescription = 'In-depth technical guides, software architecture teardowns, and engineering insights from Basan Tech.';
        canonicalUrl = 'https://basantech.online/insights';
        breadcrumbs = [
          { name: 'Home', url: 'https://basantech.online/' },
          { name: 'Insights', url: 'https://basantech.online/insights' }
        ];
      }
      break;
    }
    case 'about':
      pageTitle = 'About Basan Tech — Engineering Studio | Palanpur, Gujarat';
      metaDescription = 'Learn about Basan Tech, an engineering-led software company in Palanpur, Gujarat, dedicated to clean code, craftsman-level quality, and 100% client IP ownership.';
      canonicalUrl = 'https://basantech.online/about';
      breadcrumbs = [
        { name: 'Home', url: 'https://basantech.online/' },
        { name: 'About Us', url: 'https://basantech.online/about' }
      ];
      break;
    case 'testimonials':
      pageTitle = 'Client Commitments & Project Outcomes — Basan Tech';
      metaDescription = 'See our client commitments and explore the software, websites, and digital platforms Basan Tech has delivered.';
      canonicalUrl = 'https://basantech.online/testimonials';
      breadcrumbs = [
        { name: 'Home', url: 'https://basantech.online/' },
        { name: 'Client Commitments', url: 'https://basantech.online/testimonials' }
      ];
      break;
    case 'contact':
      pageTitle = 'Contact Basan Tech — Start a Project & Request a Free Quote';
      metaDescription = 'Contact Basan Tech for custom software, web, and mobile app development inquiries. Direct developer consultation, transparent pricing, and zero sales bureaucracy.';
      canonicalUrl = 'https://basantech.online/contact';
      breadcrumbs = [
        { name: 'Home', url: 'https://basantech.online/' },
        { name: 'Contact Us', url: 'https://basantech.online/contact' }
      ];
      break;
    case 'privacy':
      pageTitle = 'Privacy Policy — Data Protection & Confidentiality | Basan Tech';
      metaDescription = 'Review the privacy policy and data governance practices of Basan Tech, ensuring complete confidentiality for client source code, project data, and personal information.';
      canonicalUrl = 'https://basantech.online/privacy-policy';
      breadcrumbs = [
        { name: 'Home', url: 'https://basantech.online/' },
        { name: 'Privacy Policy', url: 'https://basantech.online/privacy-policy' }
      ];
      break;
    case 'terms':
      pageTitle = 'Terms of Service — Engagement & IP Ownership | Basan Tech';
      metaDescription = 'Review the terms of service governing software development engagements, 100% client IP transfer, sprint delivery, and 30-day warranty commitments with Basan Tech.';
      canonicalUrl = 'https://basantech.online/terms-of-service';
      breadcrumbs = [
        { name: 'Home', url: 'https://basantech.online/' },
        { name: 'Terms of Service', url: 'https://basantech.online/terms-of-service' }
      ];
      break;
    default:
      pageTitle = 'Basan Tech — Custom Software, Web & Mobile App Development Studio';
      metaDescription = 'Basan Tech is an engineering studio building custom software, high-performance web applications, mobile apps, and AI solutions with 100% client code ownership.';
      canonicalUrl = 'https://basantech.online/';
      breadcrumbs = [{ name: 'Home', url: 'https://basantech.online/' }];
  }
  return { pageTitle, metaDescription, canonicalUrl, breadcrumbs };
}

export default function App({ initialPath = '/', initialHash = '' }: {
  initialPath?: string;
  initialHash?: string;
}) {
  const initialRoute = getRouteFromLocation(initialPath, initialHash);
  const [currentPage, setCurrentPage] = useState<PageView>(initialRoute.page);
  const [selectedServiceId, setSelectedServiceId] = useState<ServiceId | undefined>(initialRoute.serviceId);
  const [selectedArticleSlug, setSelectedArticleSlug] = useState<string>(initialRoute.articleSlug || 'building-sub-second-web-platforms-react-19-vite-2026');
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Listen to popstate (browser back/forward buttons) and hashchange
  useEffect(() => {
    const handleLocationChange = () => {
      const route = getRouteFromLocation(window.location.pathname, window.location.hash);
      setCurrentPage(route.page);
      if (route.serviceId) {
        setSelectedServiceId(route.serviceId);
      }
      if (route.articleSlug) {
        setSelectedArticleSlug(route.articleSlug);
      }
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Helper to set or create meta tags dynamically across page navigations
  const updateMetaTag = (attributeName: string, attributeValue: string, content: string) => {
    let element = document.querySelector(`meta[${attributeName}="${attributeValue}"]`);
    if (!element) {
      element = document.createElement('meta');
      element.setAttribute(attributeName, attributeValue);
      document.head.appendChild(element);
    }
    element.setAttribute('content', content);
  };

  const updateCanonicalUrl = (url: string) => {
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  };

  // Helper to dynamically inject or update BreadcrumbList JSON-LD schema for Google
  const updateBreadcrumbSchema = (crumbs: { name: string; url: string }[]) => {
    let script = document.getElementById('schema-breadcrumb') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'schema-breadcrumb';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: crumb.name,
        item: crumb.url
      }))
    };
    script.text = JSON.stringify(schema);
  };

  // Update browser tab document.title, meta descriptions, Open Graph, Twitter tags, and BreadcrumbList schema consistently across pages
  useEffect(() => {
    const { pageTitle, metaDescription, canonicalUrl, breadcrumbs } = getPageMetadata(
      currentPage, selectedServiceId, selectedArticleSlug
    );

    // Set page title
    document.title = pageTitle;

    // Set standard meta description
    updateMetaTag('name', 'description', metaDescription);

    // Set Open Graph tags
    updateMetaTag('property', 'og:title', pageTitle);
    updateMetaTag('property', 'og:description', metaDescription);
    updateMetaTag('property', 'og:url', canonicalUrl);
    updateMetaTag('property', 'og:site_name', 'Basan Tech');

    // Set Twitter card tags
    updateMetaTag('name', 'twitter:title', pageTitle);
    updateMetaTag('name', 'twitter:description', metaDescription);

    // Set canonical link
    updateCanonicalUrl(canonicalUrl);

    // Update dynamic BreadcrumbList Schema for Google
    updateBreadcrumbSchema(breadcrumbs);
  }, [currentPage, selectedServiceId, selectedArticleSlug]);

  const handleNavigate = (page: PageView, param?: string) => {
    if (page === 'service-detail' && param) {
      setSelectedServiceId(param as ServiceId);
    } else if (page === 'contact') {
      const matched = param ? normalizeServiceId(param) : undefined;
      setSelectedServiceId(matched);
    } else if (page === 'home') {
      const matched = param ? normalizeServiceId(param) : undefined;
      setSelectedServiceId(matched);
    } else if (page === 'services') {
      const matched = param ? normalizeServiceId(param) : undefined;
      setSelectedServiceId(matched);
    } else if (page === 'insight-detail' && param) {
      setSelectedArticleSlug(param);
    }
    setCurrentPage(page);

    try {
      let targetPath = '/';
      if (page === 'service-detail' && param) {
        targetPath = `/services/${param}`;
      } else if (page === 'insight-detail' && param) {
        targetPath = `/insights/${param}`;
      } else if (page === 'portfolio') {
        targetPath = '/work';
      } else if (page === 'privacy') {
        targetPath = '/privacy-policy';
      } else if (page === 'terms') {
        targetPath = '/terms-of-service';
      } else if (page !== 'home') {
        targetPath = `/${page}`;
      }

      history.pushState(null, '', targetPath);
    } catch {
      // ignore
    }

    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      try {
        window.scrollTo(0, 0);
      } catch {
        // ignore
      }
    }
  };

  // Dedicated Service Detail Page View
  const renderServiceDetail = () => {
    const service = SERVICES_DATA.find(s => s.id === selectedServiceId) || SERVICES_DATA[0];

    return (
      <ServiceDetailPage
        service={service}
        onNavigate={handleNavigate}
      />
    );
  };

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-900 flex flex-col justify-between selection:bg-emerald-100 selection:text-[#022A4E]">

      {/* Navigation Bar */}
      <Navbar currentPage={currentPage} onNavigate={handleNavigate} />

      {/* Main Page Router */}
      <main className="flex-1">
        <ErrorBoundary>
          {/* HOMEPAGE: Above-the-fold hero & services render synchronously with zero delay, zero blank gap, and zero CLS */}
          {currentPage === 'home' && (
            <div>
              <HeroSection onNavigate={handleNavigate} />
              <ServicesOverview onNavigate={handleNavigate} />

              <Suspense fallback={<div className="min-h-[600px] bg-slate-50/50" />}>
                <PortfolioShowcase onNavigate={handleNavigate} limit={3} />
              </Suspense>

              <Suspense fallback={<div className="min-h-[420px] bg-white" />}>
                <TestimonialsSection onNavigate={handleNavigate} />
              </Suspense>

              <Suspense fallback={<div className="min-h-[500px] bg-slate-50/70" />}>
                <AboutAgency onNavigate={handleNavigate} isAboutPage={false} />
              </Suspense>

              <Suspense fallback={<div className="min-h-[400px] bg-white" />}>
                <FaqSection onNavigate={handleNavigate} />
              </Suspense>

              <Suspense fallback={<div className="min-h-[600px] bg-slate-900" />}>
                <ContactSection onNavigate={handleNavigate} />
              </Suspense>
            </div>
          )}

          {/* DEDICATED SUBPAGES: Wrapped in dimension-matched PageSkeleton to eliminate CLS on direct loads */}
          {currentPage !== 'home' && (
            <Suspense fallback={<PageSkeleton />}>
              {/* SERVICES PAGE (Dedicated Page) */}
              {currentPage === 'services' && (
                <div>
                  <ServicesOverview onNavigate={handleNavigate} showBreadcrumb={true} />
                  <EngineeringProcess onNavigate={handleNavigate} />
                  <FaqSection onNavigate={handleNavigate} />
                  <ContactSection onNavigate={handleNavigate} />
                </div>
              )}

              {/* SERVICE DETAIL PAGE */}
              {currentPage === 'service-detail' && renderServiceDetail()}

              {/* PORTFOLIO / WORK PAGE (Dedicated Page) */}
              {currentPage === 'portfolio' && (
                <div>
                  <PortfolioShowcase onNavigate={handleNavigate} showBreadcrumb={true} />
                  <ContactSection onNavigate={handleNavigate} />
                </div>
              )}

              {/* INSIGHTS / ARTICLES LISTING PAGE */}
              {currentPage === 'insights' && (
                <div>
                  <InsightsList onNavigate={handleNavigate} showBreadcrumb={true} />
                  <ContactSection onNavigate={handleNavigate} />
                </div>
              )}

              {/* INSIGHT DETAIL / ARTICLE PAGE */}
              {currentPage === 'insight-detail' && (
                <div>
                  <InsightDetailPage slug={selectedArticleSlug} onNavigate={handleNavigate} />
                  <ContactSection onNavigate={handleNavigate} />
                </div>
              )}

              {/* ABOUT US PAGE (Dedicated Page) */}
              {currentPage === 'about' && (
                <div>
                  <AboutAgency onNavigate={handleNavigate} isAboutPage={true} showBreadcrumb={true} />
                  <TestimonialsSection onNavigate={handleNavigate} />
                  <ContactSection onNavigate={handleNavigate} />
                </div>
              )}

              {/* TESTIMONIALS PAGE (Dedicated Page) */}
              {currentPage === 'testimonials' && (
                <div>
                  <TestimonialsSection onNavigate={handleNavigate} showBreadcrumb={true} />
                  <PortfolioShowcase onNavigate={handleNavigate} limit={3} />
                  <ContactSection onNavigate={handleNavigate} />
                </div>
              )}

              {/* CONTACT PAGE (Dedicated Page) */}
              {currentPage === 'contact' && (
                <div>
                  <ContactSection onNavigate={handleNavigate} preselectedService={selectedServiceId} showBreadcrumb={true} />
                </div>
              )}

              {/* PRIVACY POLICY PAGE */}
              {currentPage === 'privacy' && (
                <PrivacyPolicy onNavigate={handleNavigate} />
              )}

              {/* TERMS OF SERVICE PAGE */}
              {currentPage === 'terms' && (
                <TermsOfService onNavigate={handleNavigate} />
              )}
            </Suspense>
          )}
        </ErrorBoundary>
      </main>

      {/* Studio Footer */}
      <Footer onNavigate={handleNavigate} />

      {/* Production AI Chatbot Widget */}
      {mounted && <ChatWidget onNavigate={handleNavigate} />}

    </div>
  );
}
