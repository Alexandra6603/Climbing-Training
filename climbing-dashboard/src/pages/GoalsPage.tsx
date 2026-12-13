import { useT } from "../i18n/useI18n";

export function GoalsPage() {
  const t = useT();
  return <div>{t.goals.title}</div>;
}
