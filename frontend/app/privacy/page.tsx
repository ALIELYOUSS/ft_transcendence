import { LegalPage } from "@/components/legal/legal-page";
import { getT } from "@/lib/i18n/server";

// Keep this page true to the code: when a feature starts collecting or sharing
// new data (a cookie, a third-party service, a new kind of content), update it
// in locales/en.json, fr.json and de.json (legal.privacy).
const SECTIONS = [
  { id: "s1", paragraphs: 5 },
  { id: "s2", paragraphs: 2 },
  { id: "s3", paragraphs: 3 },
  { id: "s4", paragraphs: 2 },
  { id: "s5", paragraphs: 1 },
  { id: "s6", paragraphs: 2 },
];

export default async function PrivacyPage() {
  const t = await getT();

  return (
    <LegalPage
      title={t("legal.privacy.title")}
      intro={t("legal.privacy.intro")}
      sections={SECTIONS.map(({ id, paragraphs }) => ({
        title: t(`legal.privacy.${id}.title`),
        paragraphs: Array.from({ length: paragraphs }, (_, index) =>
          t(`legal.privacy.${id}.p${index + 1}`)
        ),
      }))}
    />
  );
}
