import { describe, expect, it } from "vitest";
import {
  assembleTrainingMatrix,
  classifyQualification,
  classifyTrainingCell,
  TRAINING_EXPIRY_WINDOW_DAYS,
} from "./training-status";

const now = new Date("2026-12-01T12:00:00.000Z");

describe("training cell status", () => {
  it("stays in date until the certificate is inside the 30 day window", () => {
    expect(TRAINING_EXPIRY_WINDOW_DAYS).toBe(30);
    const inDate = classifyTrainingCell({
      required: true,
      now,
      hasCertificate: true,
      certificateExpiresAt: new Date("2027-06-01T00:00:00.000Z"),
      completionStatus: "completed",
      successStatus: "passed",
      score: 90,
      dueAt: null,
    });
    expect(inDate).toEqual({ status: "in_date", label: "In date", tone: "green" });

    const expiring = classifyTrainingCell({
      required: true,
      now,
      hasCertificate: true,
      certificateExpiresAt: new Date("2026-12-11T00:00:00.000Z"),
      completionStatus: "completed",
      successStatus: "passed",
      score: 90,
      dueAt: null,
    });
    expect(expiring.tone).toBe("amber");
    expect(expiring.status).toBe("expiring");
    expect(expiring.label).toBe("10d");

    const expired = classifyTrainingCell({
      required: true,
      now,
      hasCertificate: true,
      certificateExpiresAt: new Date("2026-11-01T00:00:00.000Z"),
      completionStatus: "completed",
      successStatus: "passed",
      score: 90,
      dueAt: null,
    });
    expect(expired).toEqual({ status: "overdue", label: "Expired", tone: "red" });
  });

  it("treats a required gap as amber until the due date, then red", () => {
    expect(
      classifyTrainingCell({
        required: true,
        now,
        hasCertificate: false,
        certificateExpiresAt: null,
        completionStatus: null,
        successStatus: null,
        score: null,
        dueAt: new Date("2027-03-01T00:00:00.000Z"),
      }).status,
    ).toBe("outstanding");
    expect(
      classifyTrainingCell({
        required: true,
        now,
        hasCertificate: false,
        certificateExpiresAt: null,
        completionStatus: null,
        successStatus: null,
        score: null,
        dueAt: new Date("2026-11-01T00:00:00.000Z"),
      }),
    ).toEqual({ status: "overdue", label: "Overdue", tone: "red" });
    expect(
      classifyTrainingCell({
        required: false,
        now,
        hasCertificate: false,
        certificateExpiresAt: null,
        completionStatus: null,
        successStatus: null,
        score: null,
        dueAt: null,
      }).status,
    ).toBe("not_required");
  });

  it("marks Level 3 overdue once the unverified timescale date has passed", () => {
    expect(
      classifyQualification({ status: "required", dueBy: "2026-11-01", today: "2026-12-01" }).tone,
    ).toBe("red");
    expect(
      classifyQualification({ status: "achieved", dueBy: "2026-11-01", today: "2026-12-01" }).label,
    ).toBe("Achieved");
    expect(
      classifyQualification({ status: "in_progress", dueBy: "2026-12-20", today: "2026-12-01" })
        .status,
    ).toBe("expiring");
  });
});

describe("training matrix assembly", () => {
  it("counts in-date, expiring and overdue cells without inventing courses", () => {
    const matrix = assembleTrainingMatrix({
      now,
      staff: [
        {
          id: "staff-1",
          userId: "user-1",
          name: "Alex Morgan",
          role: "residential_support_worker",
          roleLabel: "Residential support worker",
          homeIds: ["home-1"],
        },
      ],
      courses: [
        {
          id: "course-1",
          title: "Safeguarding",
          category: "safeguarding",
          mandatoryForRoles: ["residential_support_worker"],
        },
        {
          id: "course-2",
          title: "Food hygiene",
          category: "other",
          mandatoryForRoles: [],
        },
      ],
      facts: [
        {
          userId: "user-1",
          courseId: "course-1",
          completionStatus: "completed",
          successStatus: "passed",
          score: 80,
          hasCertificate: true,
          certificateExpiresAt: "2026-12-20T00:00:00.000Z",
        },
      ],
      assignments: [],
      qualifications: [
        {
          id: "qual-1",
          staffId: "staff-1",
          staffName: "Alex Morgan",
          type: "L3",
          status: "required",
          dueBy: "2026-11-15",
          achievedAt: null,
          hasEvidence: false,
        },
      ],
    });

    expect(matrix.columns.map((column) => column.title)).toEqual(["Safeguarding"]);
    expect(matrix.rows[0]?.cells[0]?.tone).toBe("amber");
    expect(matrix.figures.expiringWithin30).toBe(1);
    expect(matrix.figures.overdue).toBe(1);
    expect(matrix.qualifications[0]?.label).toBe("Overdue");
    expect(matrix.byCourse[0]?.inDatePercent).toBe(0);
  });
});
