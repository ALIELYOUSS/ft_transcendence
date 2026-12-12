import { LegalPage } from "@/components/legal/legal-page";
import { getT } from "@/lib/i18n/server";

const SECTIONS = ["s1", "s2", "s3"];

export default async function TermsPage() {
  const t = await getT();

  return (
    <LegalPage
      title={t("legal.terms.title")}
      intro={t("legal.terms.intro")}
      sections={SECTIONS.map((id) => ({
        title: t(`legal.terms.${id}.title`),
        paragraphs: [t(`legal.terms.${id}.p1`), t(`legal.terms.${id}.p2`)],
      }))}
    />
  );
}
