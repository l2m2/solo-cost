import { useTranslation } from "react-i18next";

// App mark for the pre-unlock screens, where there is no sidebar yet.
export function BrandMark() {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-3">
      <img src="/favicon.svg" alt="" className="h-10 w-10" />
      <div className="leading-tight">
        <div className="text-base font-semibold">{t("app.name")}</div>
        <div className="text-xs text-muted-foreground">{t("app.tagline")}</div>
      </div>
    </div>
  );
}
