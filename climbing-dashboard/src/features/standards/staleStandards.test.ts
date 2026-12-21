import { describe, expect, it } from "vitest";
import type { StandardsAttempt } from "../../api/standards/types";
import { staleStandardIds } from "./staleStandards";

const attempt = (date: string, values: Record<string, number>, status: StandardsAttempt["status"] = "completed"): StandardsAttempt =>
  ({ id: date, date, status, source: "app", values });

const ids = ["pullUp", "plank", "hang"];

describe("staleStandardIds", () => {
  it("скрывает норматив, пропущенный в трёх последних сдачах", () => {
    const attempts = [
      attempt("2026-01-01", { pullUp: 5, plank: 60 }),
      attempt("2025-09-01", { pullUp: 4 }),
      attempt("2025-06-01", { pullUp: 4, hang: 30 }),
      attempt("2025-03-01", { pullUp: 3, plank: 50, hang: 20 }),
    ];
    // plank сдавали в январе, hang — в июне: пропусков меньше трёх подряд.
    expect([...staleStandardIds(ids, attempts)]).toEqual([]);

    attempts.unshift(attempt("2026-04-01", { pullUp: 6 }));
    expect([...staleStandardIds(ids, attempts)]).toEqual(["hang"]);
  });

  it("меньше трёх завершённых сдач — ничего не скрываем", () => {
    expect(staleStandardIds(ids, [attempt("2026-01-01", { pullUp: 5 }), attempt("2025-01-01", { pullUp: 4 })]).size).toBe(0);
  });

  it("незавершённая сдача не считается пропуском, а введённое в ней значение возвращает норматив", () => {
    const completed = [
      attempt("2026-01-01", { pullUp: 5 }),
      attempt("2025-09-01", { pullUp: 4 }),
      attempt("2025-06-01", { pullUp: 4 }),
    ];
    expect([...staleStandardIds(ids, [attempt("2026-05-01", {}, "inProgress"), ...completed])]).toEqual(["plank", "hang"]);
    expect([...staleStandardIds(ids, [attempt("2026-05-01", { hang: 40 }, "inProgress"), ...completed])]).toEqual(["plank"]);
  });

  it("порядок сдач в массиве не важен", () => {
    const attempts = [
      attempt("2020-01-01", { plank: 10 }),
      attempt("2026-01-01", { pullUp: 5 }),
      attempt("2025-09-01", { pullUp: 4 }),
      attempt("2025-06-01", { pullUp: 4 }),
    ];
    expect([...staleStandardIds(ids, attempts)]).toEqual(["plank", "hang"]);
  });
});
