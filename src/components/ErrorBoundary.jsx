import React from 'react';
import { RefreshCw, Home } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV) {
      console.error('Unhandled application error:', error);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#F5EBDD] px-4 py-12 text-stone-900">
          <section className="max-w-md rounded-3xl border-2 border-amber-400 bg-[#FFFDF9] p-8 text-center shadow-xl">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-950 font-serif text-2xl font-black text-amber-300">
              श्री
            </span>
            <h1 className="mt-4 font-serif text-2xl font-bold text-[#741b1b]">
              पेज लोड करने में समस्या आई
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              नेटवर्क या अस्थायी तकनीकी कारण से यह अनुभाग खुल नहीं सका। कृपया पेज को पुनः लोड करें।
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="btn-primary px-5 py-2.5 text-xs"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                पुनः लोड करें / Reload
              </button>
              <a
                href="/"
                className="inline-flex items-center gap-2 rounded-full border border-amber-400 bg-white px-5 py-2.5 text-xs font-bold text-[#741b1b] hover:bg-amber-50"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                होम पेज
              </a>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
