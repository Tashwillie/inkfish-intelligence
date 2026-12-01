// T-062. FR-CMP-2 / FR-CMP-3. Turn signed facts into rule results. No child names.

import {
  dailyLogRule,
  planReviewRule,
  reg44Rule,
  supervisionRule,
  trainingCurrentRule,
  type RuleOutcome,
} from "@inkfish/rules";

export interface Judgement {
  ruleCode: string;
  regulationReference: string;
  scopeType: "home" | "child";
  scopeId: string;
  homeId: string;
  outcome: RuleOutcome;
}

export interface ComplianceFacts {
  today: string;
  logDay: string;
  children: readonly {
    id: string;
    homeId: string;
    dailyLogIds: readonly string[];
    planDueOn: string | null;
    planId: string | null;
  }[];
  homes: readonly {
    id: string;
    supervisionDueOn: string | null;
    supervisionId: string | null;
    trainingState: "in_date" | "expiring" | "overdue" | null;
    trainingEvidenceIds: readonly string[];
    reg44Month?: string;
    reg44ReportIds?: readonly string[] | null;
  }[];
}

export function judgeFacts(facts: ComplianceFacts): Judgement[] {
  const judgements: Judgement[] = [];
  for (const child of facts.children) {
    const log = dailyLogRule({
      day: facts.logDay,
      today: facts.today,
      signedDailyLogIds: child.dailyLogIds,
    });
    judgements.push({
      ruleCode: "QS1-DAILY-LOG",
      regulationReference: log.regulationReference,
      scopeType: "child",
      scopeId: child.id,
      homeId: child.homeId,
      outcome: log,
    });
    const plan = planReviewRule({
      dueOn: child.planDueOn,
      today: facts.today,
      ...(child.planId ? { evidenceRecordIds: [child.planId] } : {}),
    });
    judgements.push({
      ruleCode: "QS9-PLAN-REVIEW",
      regulationReference: plan.regulationReference,
      scopeType: "child",
      scopeId: child.id,
      homeId: child.homeId,
      outcome: plan,
    });
  }
  for (const home of facts.homes) {
    const supervision = supervisionRule({
      dueOn: home.supervisionDueOn,
      today: facts.today,
      ...(home.supervisionId ? { evidenceRecordIds: [home.supervisionId] } : {}),
    });
    judgements.push({
      ruleCode: "QS8-SUPERVISION",
      regulationReference: supervision.regulationReference,
      scopeType: "home",
      scopeId: home.id,
      homeId: home.id,
      outcome: supervision,
    });
    const training = trainingCurrentRule({
      state: home.trainingState,
      evidenceRecordIds: home.trainingState === null ? null : home.trainingEvidenceIds,
    });
    judgements.push({
      ruleCode: "QS8-TRAINING",
      regulationReference: training.regulationReference,
      scopeType: "home",
      scopeId: home.id,
      homeId: home.id,
      outcome: training,
    });
    if (home.reg44Month) {
      const visit = reg44Rule({
        month: home.reg44Month,
        today: facts.today,
        reportRecordIds: home.reg44ReportIds ?? null,
      });
      judgements.push({
        ruleCode: "QS8-REG44",
        regulationReference: visit.regulationReference,
        scopeType: "home",
        scopeId: home.id,
        homeId: home.id,
        outcome: visit,
      });
    }
  }
  return judgements;
}

export function actionDueDays(status: RuleOutcome["status"]): number | null {
  if (status === "red") return 7;
  if (status === "amber") return 14;
  return null;
}
