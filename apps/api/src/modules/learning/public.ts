/** Public surface of the learning module. Other modules import only this file. */

export const LEARNING_MODULE = "learning" as const;

// T-050 / T-051. FR-LMS-1 / FR-LMS-3.

export const courseCategories = [
  "safeguarding",
  "physical_intervention",
  "medication",
  "first_aid",
  "fire_safety",
  "data_protection",
  "induction",
  "other",
] as const;

export type CourseCategory = (typeof courseCategories)[number];

export const scormVersions = ["1.2", "2004"] as const;

export type ScormVersion = (typeof scormVersions)[number];

export const assignmentAssigneeTypes = ["user", "role", "home"] as const;

export type AssignmentAssigneeType = (typeof assignmentAssigneeTypes)[number];

export {
  CourseValidationError,
  createCourse,
  createLaunchUrl,
  listCourses,
  uploadCoursePackage,
} from "./courses";
export type {
  CourseCatalogue,
  CoursePackageSummary,
  CourseRow,
  CreateCourseInput,
  LaunchUrl,
  UploadPackageResult,
} from "./courses";
export {
  AttemptValidationError,
  commitAttemptCmi,
  getAttemptDetail,
  listMyLearning,
  startOrResumeAttempt,
} from "./attempts";
export type { AttemptDetail, CmiCommitInput, MyLearningBoard, MyLearningItem } from "./attempts";
export {
  AssignmentValidationError,
  createAssignment,
  dispatchLearningReminders,
  findMatchingAssignmentId,
  listAssignments,
} from "./assignments";
export type {
  AssignmentBoard,
  AssignmentRow,
  CreateAssignmentInput,
  ReminderDispatchResult,
} from "./assignments";
export { parseManifest, ScormValidationError, validateScormZip } from "./scorm-manifest";
export type { ManifestSummary } from "./scorm-manifest";
export { listTrainingMatrix } from "./training";
export type { TrainingMatrix } from "./training";
