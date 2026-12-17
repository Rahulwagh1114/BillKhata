import { useTranslation } from "react-i18next";

function LanguageSwitcher() {
  const { i18n } = useTranslation();

  const change = (e) => {
    const lang = e.target.value;
    i18n.changeLanguage(lang);
    localStorage.setItem("lang", lang); // refresh ke baad bhi yaad rahe
  };

  return (
    <select
      className="langSelect"
      value={i18n.language}
      onChange={change}
      aria-label="Language"
    >
      <option value="en">English</option>
      <option value="hi">हिन्दी</option>
      <option value="mr">मराठी</option>
    </select>
  );
}

export default LanguageSwitcher;