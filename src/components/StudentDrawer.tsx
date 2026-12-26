"use client";

import React, { useEffect, useState } from "react";
import { X, ExternalLink, Printer, AlertCircle } from "lucide-react";
import { useApp } from "./AppContext";
import { StatusPill, activityStatusTone, tierTone } from "./StatusPill";
import { formatDate } from "@/lib/utils";

interface StudentDetailPayload {
  student: {
    id: string;
    pid: string;
    rollNo: string;
    name: string;
    email: string;
    year: string;
    batchLabel?: string;
    division: string;
    batch: string;
    admissionType: string;
    mentorName: string;
    learnerTag?: string;
    mentorNote?: string;
    cgpa: number;
    attendancePct: number;
    theoryAttPct?: number;
    practicalAttPct?: number;
    backlogCount: number;
    subjectMarks?: Array<{
      id: string;
      subjectCode: string;
      subjectName: string;
      iseMarks: number;
      iseMax: number;
      mseMarks: number;
      mseMax: number;
      eseMarks: number;
      eseMax: number;
      twMarks: number;
      twMax: number;
    }>;
    activities: Array<{
      id: string;
      title: string;
      organizer: string;
      domain: string;
      level: string;
      multiplier: number;
      eventDate: string;
      proofUrl: string;
      status: string;
      reviewNote: string;
      rule: { category: string; subType: string; basePoints: number };
      term: { shortLabel: string };
    }>;
    outcomes: Array<{
      id: string;
      type: string;
      title: string;
      organization: string;
      status: string;
      valueLabel: string;
      proofUrl: string;
      verified: boolean;
    }>;
  };
  score: {
    rawTotal: number;
    cappedTotal: number;
    normalizedActivity: number;
    holisticIndex: number;
    activityCount: number;
    tier: string;
    quadrant: string;
    categoryBreakdown: Array<{
      category: string;
      rawPoints: number;
      cappedPoints: number;
      cap: number;
      count: number;
      wasCapped: boolean;
    }>;
  };
  settings: { attendanceThreshold: number; academicWeightPct: number };
}

export function StudentDrawer() {
  const { openStudentId, openStudentDrawer, activeUser, showToast } = useApp();
  const [data, setData] = useState<StudentDetailPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [learnerTag, setLearnerTag] = useState("On Track");
  const [mentorNote, setMentorNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const canEditMentor = activeUser?.role === "HOD" || activeUser?.role === "FACULTY";

  useEffect(() => {
    if (!openStudentId) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/students/${openStudentId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) {
          setData(json);
          setLearnerTag(json?.student?.learnerTag ?? "On Track");
          setMentorNote(json?.student?.mentorNote ?? "");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [openStudentId]);

  if (!openStudentId) return null;

  async function saveMentorUpdate() {
    if (!openStudentId) return;
    setSavingNote(true);
    try {
      const res = await fetch(`/api/students/${openStudentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learnerTag,
          mentorNote,
          actorName: activeUser?.name,
          actorRole: activeUser?.role,
        }),
      });
      if (res.ok) showToast("Mentor note & learner tag saved");
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy-950/35 backdrop-blur-[1px]">
      <div
        className="flex-1"
        onClick={() => openStudentDrawer(null)}
        aria-hidden="true"
      />
      <aside className="relative flex h-full w-full max-w-[600px] flex-col border-l border-line bg-surface shadow-2xl">
        <div className="flex items-start justify-between border-b border-line px-6 py-4">
          <div>
            <h2 className="text-[18px] font-semibold text-ink">
              {data ? data.student.name : "Loading student profile"}
            </h2>
            {data && (
              <p className="mt-0.5 text-[13px] text-muted tabular-nums">
                {data.student.year}-AIML · Roll {data.student.rollNo} · PID {data.student.pid} · Batch {data.student.batch} · {data.student.admissionType}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-canvas"
              title="Print co-curricular summary"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              onClick={() => openStudentDrawer(null)}
              className="rounded-md p-1.5 text-muted transition-colors hover:bg-canvas hover:text-ink"
              aria-label="Close student drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {loading || !data ? (
            <div className="py-12 text-center text-[14px] text-muted">Loading profile and weighted breakdown...</div>
          ) : (
            <>
              {/* Key Stats Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-line bg-canvas/60 px-3.5 py-3">
                  <div className="text-[12px] text-muted">Weighted Score</div>
                  <div className="mt-1 text-[22px] font-semibold text-ink tabular-nums">
                    {data.score.cappedTotal}
                  </div>
                  <div className="text-[12px] text-muted tabular-nums">
                    Raw {data.score.rawTotal}
                  </div>
                </div>
                <div className="rounded-lg border border-line bg-canvas/60 px-3.5 py-3">
                  <div className="text-[12px] text-muted">Holistic Index</div>
                  <div className="mt-1 text-[22px] font-semibold text-teal-700 tabular-nums">
                    {data.score.holisticIndex}
                  </div>
                  <div className="text-[12px] text-muted">out of 100</div>
                </div>
                <div className="rounded-lg border border-line bg-canvas/60 px-3.5 py-3">
                  <div className="text-[12px] text-muted">CGPA</div>
                  <div className="mt-1 text-[22px] font-semibold text-ink tabular-nums">
                    {data.student.cgpa.toFixed(2)}
                  </div>
                  <div className="text-[12px] text-muted tabular-nums">
                    {data.student.backlogCount} backlog{data.student.backlogCount === 1 ? "" : "s"}
                  </div>
                </div>
                <div className="rounded-lg border border-line bg-canvas/60 px-3.5 py-3">
                  <div className="text-[12px] text-muted">Attendance</div>
                  <div
                    className={`mt-1 text-[22px] font-semibold tabular-nums ${
                      data.student.attendancePct < data.settings.attendanceThreshold
                        ? "text-[#B91C1C]"
                        : "text-ink"
                    }`}
                  >
                    {data.student.attendancePct.toFixed(1)}%
                  </div>
                  <div className="text-[12px] text-muted tabular-nums">
                    Th {data.student.theoryAttPct?.toFixed(0) ?? "—"}% · Pr {data.student.practicalAttPct?.toFixed(0) ?? "—"}%
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-y border-line py-3 text-[13px]">
                <div className="flex items-center gap-2">
                  <span className="text-muted">Tier:</span>
                  <StatusPill label={data.score.tier} tone={tierTone(data.score.tier)} />
                  <span className="text-muted ml-2">Quadrant:</span>
                  <StatusPill label={data.score.quadrant} tone="navy" />
                </div>
                <div className="text-muted">Mentor: <span className="font-medium text-ink">{data.student.mentorName}</span></div>
              </div>

              {/* MSE -> ESE Subject Marks */}
              {data.student.subjectMarks && data.student.subjectMarks.length > 0 && (
                <section>
                  <h3 className="text-[15px] font-semibold text-ink">Subject performance (MSE → ESE)</h3>
                  <div className="mt-2.5 overflow-x-auto rounded-lg border border-line">
                    <table className="w-full text-left text-[12px]">
                      <thead className="border-b border-line bg-canvas/70 text-muted">
                        <tr>
                          <th className="px-3 py-2 font-medium">Subject</th>
                          <th className="px-2 py-2 font-medium text-right">ISE</th>
                          <th className="px-2 py-2 font-medium text-right">MSE</th>
                          <th className="px-2 py-2 font-medium text-right">ESE</th>
                          <th className="px-3 py-2 font-medium text-right">Δ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {data.student.subjectMarks.map((m) => {
                          const msePct = Math.round((m.mseMarks / Math.max(1, m.mseMax)) * 100);
                          const esePct = Math.round((m.eseMarks / Math.max(1, m.eseMax)) * 100);
                          const delta = esePct - msePct;
                          return (
                            <tr key={m.id}>
                              <td className="px-3 py-2 font-medium text-ink">{m.subjectCode}</td>
                              <td className="px-2 py-2 text-right tabular-nums text-muted">{m.iseMarks}/{m.iseMax}</td>
                              <td className={`px-2 py-2 text-right tabular-nums ${msePct < 40 ? "font-semibold text-[#B91C1C] dark:text-[#FCA5A5]" : "text-ink"}`}>{m.mseMarks}/{m.mseMax}</td>
                              <td className="px-2 py-2 text-right tabular-nums text-ink">{m.eseMarks}/{m.eseMax}</td>
                              <td className={`px-3 py-2 text-right tabular-nums font-semibold ${delta >= 8 ? "text-[#15803D] dark:text-[#86EFAC]" : delta <= -8 ? "text-[#B91C1C] dark:text-[#FCA5A5]" : "text-muted"}`}>
                                {delta >= 0 ? "+" : ""}{delta}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Confidential Mentor Note & Learner Tag */}
              <section className="rounded-lg border border-line bg-canvas/60 p-4 space-y-2.5 no-print">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-ink">Confidential mentor record</h3>
                  <select
                    disabled={!canEditMentor}
                    value={learnerTag}
                    onChange={(e) => setLearnerTag(e.target.value)}
                    className="rounded border border-line bg-surface px-2.5 py-1 text-[12px] font-medium text-ink disabled:opacity-60"
                  >
                    <option value="Fast">Fast learner</option>
                    <option value="On Track">On track</option>
                    <option value="Slow">Slow learner (remedial)</option>
                  </select>
                </div>
                <textarea
                  disabled={!canEditMentor}
                  value={mentorNote}
                  onChange={(e) => setMentorNote(e.target.value)}
                  rows={2}
                  placeholder="Private counseling notes (visible only to Mentor & HoD)..."
                  className="w-full rounded-md border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-teal-700 focus:outline-none disabled:opacity-60"
                />
                {canEditMentor && (
                  <div className="flex justify-end">
                    <button
                      disabled={savingNote}
                      onClick={saveMentorUpdate}
                      className="rounded-md bg-teal-700 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-teal-600 disabled:opacity-50"
                    >
                      {savingNote ? "Saving..." : "Save mentor record"}
                    </button>
                  </div>
                )}
              </section>

              {/* Category Breakdown */}
              <section>
                <h3 className="text-[15px] font-semibold text-ink">Capped points by category</h3>
                {data.score.categoryBreakdown.length === 0 ? (
                  <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] dark:border-[#991B1B] dark:bg-[#331012] px-4 py-3 text-[13px] text-[#991B1B] dark:text-[#FCA5A5]">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    No verified extracurricular activities yet. Recommend a mentor nudge check-in.
                  </div>
                ) : (
                  <div className="mt-3 divide-y divide-line rounded-lg border border-line">
                    {data.score.categoryBreakdown.map((cat) => {
                      const pct = Math.min(100, Math.round((cat.cappedPoints / Math.max(1, cat.cap)) * 100));
                      return (
                        <div key={cat.category} className="px-4 py-3">
                          <div className="flex items-center justify-between text-[13px]">
                            <span className="font-medium text-ink">
                              {cat.category}{" "}
                              <span className="font-normal text-muted tabular-nums">({cat.count})</span>
                            </span>
                            <span className="font-semibold text-ink tabular-nums">
                              {cat.cappedPoints} / {cat.cap} pts
                              {cat.wasCapped && (
                                <span className="ml-1.5 text-[12px] font-normal text-[#92400E]">
                                  capped from {cat.rawPoints}
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                            <div
                              className="h-full rounded-full bg-teal-700"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Outcomes */}
              {data.student.outcomes.length > 0 && (
                <section>
                  <h3 className="text-[15px] font-semibold text-ink">Projects, internships & placements</h3>
                  <div className="mt-3 space-y-2">
                    {data.student.outcomes.map((o) => (
                      <div key={o.id} className="flex items-start justify-between rounded-lg border border-line px-4 py-3 text-[13px]">
                        <div>
                          <div className="font-medium text-ink">{o.title}</div>
                          <div className="text-muted">
                            {o.type.replace("_", " ")} · {o.organization}
                            {o.valueLabel ? ` · ${o.valueLabel}` : ""}
                          </div>
                        </div>
                        <StatusPill label={o.verified ? "Proof verified" : "Missing proof"} tone={o.verified ? "green" : "amber"} />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Activity Timeline */}
              <section>
                <h3 className="text-[15px] font-semibold text-ink">
                  Activity log <span className="font-normal text-muted tabular-nums">({data.student.activities.length})</span>
                </h3>
                {data.student.activities.length === 0 ? (
                  <p className="mt-2 text-[13px] text-muted">No submissions recorded.</p>
                ) : (
                  <div className="mt-3 divide-y divide-line rounded-lg border border-line">
                    {data.student.activities.map((a) => {
                      const pts = Math.round(a.rule.basePoints * a.multiplier * 10) / 10;
                      return (
                        <div key={a.id} className="px-4 py-3 text-[13px]">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-medium text-ink">{a.title}</div>
                            <StatusPill label={a.status.replace("_", " ")} tone={activityStatusTone(a.status)} />
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted tabular-nums">
                            <span>{a.rule.subType}</span>
                            <span>{a.level} ({a.multiplier}x = {pts} pts)</span>
                            <span>{a.term.shortLabel}</span>
                            <span>{formatDate(a.eventDate)}</span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <span className="text-[12px] text-muted">{a.organizer} · {a.domain}</span>
                            {a.proofUrl && (
                              <a
                                href={a.proofUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[12px] font-medium text-teal-700 hover:underline no-print"
                              >
                                Proof link <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          {a.reviewNote && (
                            <div className="mt-1 text-[12px] text-muted">Note: {a.reviewNote}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
