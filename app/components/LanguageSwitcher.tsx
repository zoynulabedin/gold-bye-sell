import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import type { Language } from '~/lib/i18n';
import { LANGUAGE_NAMES, LANGUAGE_FLAGS } from '~/lib/i18n';

interface LanguageSwitcherProps {
  currentLanguage: Language;
  compact?: boolean;
}

export default function LanguageSwitcher({ currentLanguage, compact = false }: LanguageSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const languages: Language[] = ['en', 'ar', 'fr'];

  const handleLanguageChange = (language: Language) => {
    const url = new URL(window.location.href);
    url.searchParams.set('lang', language);
    
    // Navigate to the same page with the new language parameter
    navigate(`${location.pathname}${url.search}`, { replace: true });
    setIsOpen(false);
  };

  if (compact) {
    return (
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center space-x-1 px-2 py-1 text-sm text-gray-600 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded"
        >
          <span className="text-lg">{LANGUAGE_FLAGS[currentLanguage]}</span>
          <span className="hidden sm:inline">{LANGUAGE_NAMES[currentLanguage]}</span>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {isOpen && (
          <>
            {/* Backdrop */}
            <div 
              className="fixed inset-0 z-10" 
              onClick={() => setIsOpen(false)}
            />
            
            {/* Dropdown */}
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border border-gray-200 z-20">
              <div className="py-1">
                {languages.map((language) => (
                  <button
                    key={language}
                    onClick={() => handleLanguageChange(language)}
                    className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 flex items-center space-x-3 ${
                      currentLanguage === language ? 'bg-blue-50 text-blue-700' : 'text-gray-700'
                    }`}
                  >
                    <span className="text-lg">{LANGUAGE_FLAGS[language]}</span>
                    <span>{LANGUAGE_NAMES[language]}</span>
                    {currentLanguage === language && (
                      <svg className="w-4 h-4 ml-auto" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Language / اللغة / Langue</h3>
      
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {languages.map((language) => (
          <button
            key={language}
            onClick={() => handleLanguageChange(language)}
            className={`p-4 rounded-lg border-2 transition-all duration-200 flex flex-col items-center space-y-2 ${
              currentLanguage === language
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-gray-200 hover:border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <span className="text-3xl">{LANGUAGE_FLAGS[language]}</span>
            <span className="font-medium">{LANGUAGE_NAMES[language]}</span>
            {currentLanguage === language && (
              <div className="flex items-center space-x-1 text-sm">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Selected</span>
              </div>
            )}
          </button>
        ))}
      </div>
      
      <div className="mt-4 text-sm text-gray-500">
        <p>Choose your preferred language for the interface. This setting will be remembered for your next visit.</p>
      </div>
    </div>
  );
}