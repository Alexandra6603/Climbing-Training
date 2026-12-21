import { personName, type CoachedGroup } from "../../api/groups/service";
import { useI18n, useT } from "../../i18n/useI18n";

/** Варианты «для кого» в <select>: себе, своим группам целиком, ученикам из своих групп. */
export const TargetOptions = ({ groups }: { groups: CoachedGroup[] }) => {
  const t = useT().workouts;
  const { locale } = useI18n();
  const byId = new Map(groups.flatMap(({ members }) => members).map((member) => [member.id, member]));
  const students = [...byId.values()].sort((a, b) => personName(a).localeCompare(personName(b), locale));

  return (
    <>
      <option value="SELF">{t.forSelf}</option>
      {groups.length > 0 && (
        <optgroup label={t.wholeGroup}>
          {groups.map((group) => <option key={group.id} value={`GROUP:${group.id}`}>{group.name}</option>)}
        </optgroup>
      )}
      {students.length > 0 && (
        <optgroup label={t.individually}>
          {students.map((student) => <option key={student.id} value={`USER:${student.id}`}>{personName(student)}</option>)}
        </optgroup>
      )}
    </>
  );
};
