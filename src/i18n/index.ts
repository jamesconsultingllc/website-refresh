import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";

import enCommon from "@/locales/en/common.json";

const syncLang = () => {
  const lng = (i18n.resolvedLanguage || i18n.language || "en").split("-")[0];
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("lang", lng);
  }
};

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { common: enCommon },
    },
    fallbackLng: "en",
    supportedLngs: ["en"],
    defaultNS: "common",
    ns: ["common"],
    interpolation: { escapeValue: false },
    detection: {
      order: ["htmlTag", "navigator"],
      caches: [],
    },
  })
  .then(syncLang);

i18n.on("languageChanged", syncLang);

export default i18n;
