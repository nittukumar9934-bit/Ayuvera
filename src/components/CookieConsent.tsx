import { useState } from 'react';
import { RouteKey } from '../types/store';

export const COOKIE_CONSENT_KEY = 'ayuvera_cookie_consent_v1';

interface CookieConsentProps {
  onNavigate: (route: RouteKey) => void;
  forceShow?: boolean;
  onDismiss?: () => void;
}

export function CookieConsent({ onNavigate, forceShow = false, onDismiss }: CookieConsentProps) {
  const [saved, setSaved] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(COOKIE_CONSENT_KEY);
    } catch {
      return null;
    }
  });

  if (saved && !forceShow) return null;

  const choose = (level: 'all' | 'essential') => {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, level);
    } catch {
      // Ignore storage error
    }
    setSaved(level);
    onDismiss?.();
  };

  return (
    <div
      role="region"
      aria-label="Cookie preferences"
      className="fixed bottom-0 inset-x-0 z-40 bg-[#182B23] text-[#FAF9F6] border-t border-white/10 px-4 sm:px-8 py-3.5 shadow-lg"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-[13px] text-[#DCE5DF] leading-relaxed max-w-3xl">
          We use essential storage to keep your shopping bag intact and support verified Google Sign-In during Cash on Delivery checkout.{' '}
          <button
            type="button"
            onClick={() => onNavigate('cookies')}
            className="underline underline-offset-2 text-white hover:text-[#EAE7DF] cursor-pointer"
          >
            Cookies Policy
          </button>
        </p>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => choose('essential')}
            className="px-3.5 py-2 text-xs font-medium border border-white/25 text-[#FAF9F6] hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => choose('all')}
            className="px-3.5 py-2 text-xs font-medium bg-[#FAF9F6] text-[#1B3B2F] hover:bg-[#EAE7DF] transition-colors whitespace-nowrap cursor-pointer"
          >
            Accept All
          </button>
        </div>
      </div>
    </div>
  );
}
