import { useEffect, useState } from 'react';
import { Languages } from 'lucide-react';
import { UI_LANGUAGES, getUiLanguage, setUiLanguage, type UiLanguage } from './uiTranslator';

/** Settings dropdown: switches menu/button labels. Data and bills stay as they are. */
export default function LanguageSelector() {
  const [lang, setLang] = useState<UiLanguage>(getUiLanguage());
  useEffect(() => {
    const on = () => setLang(getUiLanguage());
    window.addEventListener('ds-ui-language', on);
    return () => window.removeEventListener('ds-ui-language', on);
  }, []);
  return (
    <label
      data-no-translate
      className="inline-flex items-center gap-2 bg-white border border-luxury-brown-100 px-3 py-2 rounded-xl text-xs shrink-0"
      title="Menu and button language. Names, amounts and bills are not changed."
    >
      <Languages className="w-4 h-4 text-luxury-gold-600" />
      <span className="font-bold text-luxury-brown-700">Language / भाषा</span>
      <select
        id="ui-language-select"
        value={lang}
        onChange={(e) => {
          const v = e.target.value as UiLanguage;
          setUiLanguage(v);
          setLang(v);
        }}
        className="bg-luxury-beige-50 border border-luxury-brown-100 rounded-lg px-2 py-1 font-semibold text-luxury-brown-800"
      >
        {UI_LANGUAGES.map((l) => (
          <option key={l.id} value={l.id}>
            {l.native}
          </option>
        ))}
      </select>
    </label>
  );
}
