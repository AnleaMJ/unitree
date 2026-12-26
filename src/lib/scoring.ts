export interface LevelOption {
  label: string;
  multiplier: number;
}

export interface RubricRuleLike {
  id: string;
  category: string;
  subType: string;
  basePoints: number;
  semesterCap: number;
  levelOptions: string;
  proofRequired: string;
  isActive: boolean;
}

export interface ActivityLike {
  id: string;
  studentId: string;
  termId: string;
  ruleId: string;
  title: string;
  organizer: string;
  domain: string;
  level: string;
  multiplier: number;
  eventDate: Date | string;
  proofUrl: string;
  status: string;
}

export interface CategoryScore {
  category: string;
  rawPoints: number;
  cappedPoints: number;
  cap: number;
  count: number;
  wasCapped: boolean;
}

export interface StudentScoreSummary {
  rawTotal: number;
  cappedTotal: number;
  normalizedActivity: number; // 0-100 scale
  holisticIndex: number; // weighted blend academic + activity
  activityCount: number;
  categoryBreakdown: CategoryScore[];
  tier: "Star Performer" | "Active" | "Moderate" | "Zero Activity";
  quadrant: "All-Rounder" | "Book-Smart Push" | "Practical Builder" | "Priority Mentoring";
}

export function parseLevelOptions(raw: string): LevelOption[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return [{ label: "Standard", multiplier: 1.0 }];
  } catch {
    return [{ label: "Standard", multiplier: 1.0 }];
  }
}

export function computeStudentScore(
  activities: ActivityLike[],
  rulesById: Map<string, RubricRuleLike>,
  cgpa: number,
  academicWeightPct = 60,
  targetFullPoints = 60,
  cgpaThreshold = 7.5,
  activityThreshold = 20
): StudentScoreSummary {
  const approved = activities.filter((a) => a.status === "APPROVED");

  // Group by (termId, ruleId) for per-semester cap enforcement, then sum by category for display
  const termRuleBuckets = new Map<string, { rule: RubricRuleLike; raw: number; count: number }>();

  for (const act of approved) {
    const rule = rulesById.get(act.ruleId);
    if (!rule || !rule.isActive) continue;
    const pts = rule.basePoints * act.multiplier;
    const key = `${act.termId}|${rule.id}`;
    const existing = termRuleBuckets.get(key) ?? { rule, raw: 0, count: 0 };
    existing.raw += pts;
    existing.count += 1;
    termRuleBuckets.set(key, existing);
  }

  const categoryMap = new Map<string, CategoryScore>();
  let rawTotal = 0;
  let cappedTotal = 0;

  for (const bucket of termRuleBuckets.values()) {
    const capped = Math.min(bucket.raw, bucket.rule.semesterCap);
    rawTotal += bucket.raw;
    cappedTotal += capped;

    const cat = categoryMap.get(bucket.rule.category) ?? {
      category: bucket.rule.category,
      rawPoints: 0,
      cappedPoints: 0,
      cap: 0,
      count: 0,
      wasCapped: false,
    };
    cat.rawPoints += bucket.raw;
    cat.cappedPoints += capped;
    cat.cap += bucket.rule.semesterCap;
    cat.count += bucket.count;
    cat.wasCapped = cat.wasCapped || bucket.raw > bucket.rule.semesterCap;
    categoryMap.set(bucket.rule.category, cat);
  }

  const round1 = (n: number) => Math.round(n * 10) / 10;
  rawTotal = round1(rawTotal);
  cappedTotal = round1(cappedTotal);

  const normalizedActivity = Math.min(100, Math.round((cappedTotal / Math.max(1, targetFullPoints)) * 100));
  const academicScore = Math.min(100, Math.round(cgpa * 10));
  const aW = Math.min(100, Math.max(0, academicWeightPct)) / 100;
  const holisticIndex = Math.round(academicScore * aW + normalizedActivity * (1 - aW));

  let tier: StudentScoreSummary["tier"] = "Zero Activity";
  if (cappedTotal === 0) tier = "Zero Activity";
  else if (cappedTotal >= 45) tier = "Star Performer";
  else if (cappedTotal >= 20) tier = "Active";
  else tier = "Moderate";

  let quadrant: StudentScoreSummary["quadrant"];
  if (cgpa >= cgpaThreshold && cappedTotal >= activityThreshold) quadrant = "All-Rounder";
  else if (cgpa >= cgpaThreshold && cappedTotal < activityThreshold) quadrant = "Book-Smart Push";
  else if (cgpa < cgpaThreshold && cappedTotal >= activityThreshold) quadrant = "Practical Builder";
  else quadrant = "Priority Mentoring";

  return {
    rawTotal,
    cappedTotal,
    normalizedActivity,
    holisticIndex,
    activityCount: approved.length,
    categoryBreakdown: Array.from(categoryMap.values())
      .map((c) => ({
        ...c,
        rawPoints: round1(c.rawPoints),
        cappedPoints: round1(c.cappedPoints),
      }))
      .sort((a, b) => b.cappedPoints - a.cappedPoints),
    tier,
    quadrant,
  };
}
