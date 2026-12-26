// SFIT AIML Hub — Rich Demo Seed Data (Aligned to May 2028 Pioneer Batch!)
// AY 2026-27 real cohort mapping:
//   FE-AIML: Batch 2026-30 (graduates May 2030)
//   SE-AIML: Batch 2025-29 (graduates May 2029)
//   TE-AIML: Batch 2024-28 (PIONEER BATCH — graduates May 2028!)
//   BE-AIML: Arrives AY 2027-28 (no graduating batch yet in AY 2026-27)
// All student names, emails, activities, marks, tasks, and metrics are SYNTHETIC DEMO DATA.

import { PrismaClient } from "@prisma/client";
import { makeDedupKey } from "../src/lib/utils";

const prisma = new PrismaClient();

function daysOffset(offset: number): Date {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d;
}

async function main() {
  console.log("Seeding SFIT AIML Hub demo database (FE/SE/TE + May 2028 pioneer batch)...");

  // 1. Academic Terms
  const prevTerm = await prisma.academicTerm.create({
    data: {
      label: "2025-26 Even",
      shortLabel: "Even 25-26",
      startDate: daysOffset(-210),
      endDate: daysOffset(-90),
      isActive: false,
    },
  });

  const activeTerm = await prisma.academicTerm.create({
    data: {
      label: "2026-27 Odd",
      shortLabel: "Odd 26-27",
      startDate: daysOffset(-75),
      endDate: daysOffset(55),
      isActive: true,
    },
  });

  // 2. System Settings (HoD-editable, year-calibrated!)
  await prisma.systemSetting.createMany({
    data: [
      { key: "attendanceThreshold", value: "75" },
      { key: "condonationLow", value: "65" },
      { key: "academicWeightPct", value: "60" },
      { key: "targetFullPointsPerTerm", value: "50" },
      { key: "targetFE", value: "20" },
      { key: "targetSE", value: "35" },
      { key: "targetTE", value: "50" },
      { key: "targetBE", value: "55" },
      { key: "cgpaQuadrantThreshold", value: "7.5" },
      { key: "activityQuadrantThreshold", value: "20" },
    ],
  });

  // 3. Staff Users
  const hod = await prisma.staffUser.create({
    data: {
      name: "Prof. (Dr.) Joanne Gomes",
      email: "hod.aiml@sfit.ac.in",
      role: "HOD",
      designation: "Professor & Head",
      portfolio: "Department Strategy, BoS, NBA",
      initials: "JG",
    },
  });

  const amol = await prisma.staffUser.create({
    data: {
      name: "Mr. Amol Lachake",
      email: "amollachake@sfit.ac.in",
      role: "FACULTY",
      designation: "Assistant Professor",
      portfolio: "R&D, Publications & Mini-Project Coord",
      initials: "AL",
    },
  });

  const sayali = await prisma.staffUser.create({
    data: {
      name: "Ms. Sayali Machado",
      email: "sayalimachado@sfit.ac.in",
      role: "FACULTY",
      designation: "Assistant Professor",
      portfolio: "TE (2024-28 Pioneer) Class Teacher & Chapters",
      initials: "SM",
    },
  });

  const jessica = await prisma.staffUser.create({
    data: {
      name: "Ms. Jessica Falcao",
      email: "jessicafalcao@sfit.ac.in",
      role: "FACULTY",
      designation: "Assistant Professor",
      portfolio: "SE Class Teacher, Internships & T&P",
      initials: "JF",
    },
  });

  const priyanka = await prisma.staffUser.create({
    data: {
      name: "Ms. Priyanka Patil",
      email: "priyankapatil@sfit.ac.in",
      role: "FACULTY",
      designation: "Assistant Professor",
      portfolio: "FE Liaison & IQAC Coord",
      initials: "PP",
    },
  });

  const laxmikant = await prisma.staffUser.create({
    data: {
      name: "Mr. Laxmikant Bhogal",
      email: "laxmikant.aiml@sfit.ac.in",
      role: "LAB_ASST",
      designation: "Lab Assistant",
      portfolio: "Lab-320, Lab-321 & GPU Cluster",
      initials: "LB",
    },
  });

  await prisma.staffUser.create({
    data: {
      name: "Mr. Bhavik Patil",
      email: "bhavik.aiml@sfit.ac.in",
      role: "LAB_ASST",
      designation: "Lab Assistant",
      portfolio: "Hardware, Networking & Lab Support",
      initials: "BP",
    },
  });

  await prisma.staffUser.create({
    data: {
      name: "Mr. Omkar",
      email: "omkar.aiml@sfit.ac.in",
      role: "LAB_ASST",
      designation: "Lab Assistant",
      portfolio: "Practicals & Smart Classroom-322",
      initials: "OM",
    },
  });

  // 4. Configurable Rubric Rules
  const rubricDefs = [
    {
      category: "Research & Papers",
      subType: "Paper Presentation (Conference)",
      basePoints: 10,
      semesterCap: 40,
      levelOptions: JSON.stringify([
        { label: "College", multiplier: 1.0 },
        { label: "National", multiplier: 1.5 },
        { label: "International", multiplier: 2.0 },
      ]),
      proofRequired: "Certificate + Abstract / Proceedings",
      sortOrder: 1,
    },
    {
      category: "Research & Papers",
      subType: "Peer-Reviewed Publication",
      basePoints: 20,
      semesterCap: 60,
      levelOptions: JSON.stringify([
        { label: "UGC / Standard", multiplier: 1.0 },
        { label: "Scopus / IEEE / Springer", multiplier: 1.5 },
        { label: "SCI / SCIE", multiplier: 2.0 },
      ]),
      proofRequired: "DOI / Acceptance Letter / PDF",
      sortOrder: 2,
    },
    {
      category: "Research & Papers",
      subType: "Patent / Copyright",
      basePoints: 15,
      semesterCap: 50,
      levelOptions: JSON.stringify([
        { label: "Filed", multiplier: 1.0 },
        { label: "Published", multiplier: 1.5 },
        { label: "Granted", multiplier: 2.5 },
      ]),
      proofRequired: "Application / Grant PDF",
      sortOrder: 3,
    },
    {
      category: "Hackathons & Comps",
      subType: "Hackathon / AI Competition",
      basePoints: 8,
      semesterCap: 50,
      levelOptions: JSON.stringify([
        { label: "Participant", multiplier: 1.0 },
        { label: "Finalist", multiplier: 1.5 },
        { label: "Top 3 Winner", multiplier: 2.5 },
        { label: "National Winner (SIH)", multiplier: 3.0 },
      ]),
      proofRequired: "Team Certificate / Organizer Link",
      sortOrder: 4,
    },
    {
      category: "Certifications & MOOCs",
      subType: "NPTEL / SWAYAM / Pro Cert",
      basePoints: 6,
      semesterCap: 30,
      levelOptions: JSON.stringify([
        { label: "Completed", multiplier: 1.0 },
        { label: "Elite / Silver", multiplier: 1.3 },
        { label: "Pro Cloud / AI Cert", multiplier: 1.5 },
        { label: "Gold / Top 5%", multiplier: 1.6 },
      ]),
      proofRequired: "Verifiable Certificate ID / URL",
      sortOrder: 5,
    },
    {
      category: "Workshops & FDPs",
      subType: "Technical Workshop / Bootcamp",
      basePoints: 3,
      semesterCap: 15,
      levelOptions: JSON.stringify([
        { label: "Half to 1 Day", multiplier: 1.0 },
        { label: "2 to 5 Days", multiplier: 1.5 },
        { label: "1+ Week", multiplier: 2.0 },
      ]),
      proofRequired: "Attendance / Completion Certificate",
      sortOrder: 6,
    },
    {
      category: "Workshops & FDPs",
      subType: "Guest Lecture / Webinar / Quiz",
      basePoints: 1,
      semesterCap: 8,
      levelOptions: JSON.stringify([
        { label: "Attended", multiplier: 1.0 },
        { label: "Speaker / Quiz Winner", multiplier: 2.0 },
      ]),
      proofRequired: "Attendance / Winner Certificate",
      sortOrder: 7,
    },
    {
      category: "Leadership & Service",
      subType: "Club / MOSAIC / NDLI / NSS",
      basePoints: 5,
      semesterCap: 25,
      levelOptions: JSON.stringify([
        { label: "Volunteer", multiplier: 1.0 },
        { label: "Coordinator", multiplier: 1.5 },
        { label: "Core Lead / President", multiplier: 2.0 },
      ]),
      proofRequired: "Appointment Letter / HoD Sign",
      sortOrder: 8,
    },
    {
      category: "Open Source & Applied AI",
      subType: "Merged PR / Kaggle / Deployed App",
      basePoints: 10,
      semesterCap: 30,
      levelOptions: JSON.stringify([
        { label: "Verified Repo", multiplier: 1.0 },
        { label: "Bronze / Silver", multiplier: 1.5 },
        { label: "Gold / High Impact", multiplier: 2.5 },
      ]),
      proofRequired: "Public GitHub / Kaggle URL",
      sortOrder: 9,
    },
    {
      category: "Sports & Cultural",
      subType: "Inter-Collegiate / State / National",
      basePoints: 4,
      semesterCap: 20,
      levelOptions: JSON.stringify([
        { label: "Institute", multiplier: 1.0 },
        { label: "University / State", multiplier: 1.5 },
        { label: "National", multiplier: 2.5 },
      ]),
      proofRequired: "Official Event Certificate",
      sortOrder: 10,
    },
  ];

  const rules: Record<string, { id: string; levelOptions: string }> = {};
  for (const r of rubricDefs) {
    const created = await prisma.rubricRule.create({ data: r });
    rules[r.subType] = created;
  }

  // 5. Real SFIT AIML Cohort Structure (AY 2026-27)
  // TE = Pioneer Batch 2024-28 (graduates May 2028!)
  // SE = Batch 2025-29
  // FE = Batch 2026-30
  // BE = Empty until AY 2027-28 (no graduates yet!)
  const studentSeeds = [
    // TE-AIML (Pioneer Batch 2024-28 — Graduates May 2028)
    { pid: "241001", rollNo: "TE-01", name: "Aarav Kulkarni", year: "TE", batchLabel: "2024-28", batch: "B1", adm: "CAP", mentor: "Ms. Sayali Machado", learner: "Fast", note: "Preparing IEEE paper camera-ready & SIH mentorship.", cgpa: 9.42, att: 92.4, th: 91.0, pr: 94.5, bl: 0, profile: "star" },
    { pid: "241002", rollNo: "TE-02", name: "Diya Fernandes", year: "TE", batchLabel: "2024-28", batch: "B1", adm: "CAP", mentor: "Ms. Sayali Machado", learner: "Fast", note: "Strong NLP portfolio; shortlist for research internship.", cgpa: 9.15, att: 89.2, th: 88.0, pr: 91.0, bl: 0, profile: "star" },
    { pid: "241003", rollNo: "TE-03", name: "Rohan Deshmukh", year: "TE", batchLabel: "2024-28", batch: "B1", adm: "TFWS", mentor: "Mr. Amol Lachake", learner: "On Track", note: "", cgpa: 8.76, att: 85.0, th: 83.2, pr: 88.0, bl: 0, profile: "active" },
    { pid: "241004", rollNo: "TE-04", name: "Nisha Mehta", year: "TE", batchLabel: "2024-28", batch: "B1", adm: "CAP", mentor: "Mr. Amol Lachake", learner: "On Track", note: "High academics — encouraged to join winter hackathon team.", cgpa: 8.95, att: 91.0, th: 90.4, pr: 92.0, bl: 0, profile: "booksmart" },
    { pid: "241005", rollNo: "TE-05", name: "Kabir Sawant", year: "TE", batchLabel: "2024-28", batch: "B2", adm: "CAP", mentor: "Ms. Sayali Machado", learner: "On Track", note: "Strong practical builder; support theory prep before ESE.", cgpa: 7.05, att: 78.6, th: 74.0, pr: 86.0, bl: 0, profile: "builder" },
    { pid: "241006", rollNo: "TE-06", name: "Tanvi Joshi", year: "TE", batchLabel: "2024-28", batch: "B2", adm: "CAP", mentor: "Ms. Sayali Machado", learner: "On Track", note: "", cgpa: 8.12, att: 84.3, th: 82.8, pr: 86.5, bl: 0, profile: "active" },
    { pid: "241007", rollNo: "TE-07", name: "Siddharth Rao", year: "TE", batchLabel: "2024-28", batch: "B2", adm: "DSE", mentor: "Ms. Jessica Falcao", learner: "Slow", note: "Attended 3 remedial DSA sessions after MSE; showing improvement.", cgpa: 6.45, att: 68.5, th: 64.0, pr: 76.0, bl: 1, profile: "zero" },
    { pid: "241008", rollNo: "TE-08", name: "Rachel D'Souza", year: "TE", batchLabel: "2024-28", batch: "B2", adm: "IL", mentor: "Ms. Jessica Falcao", learner: "Fast", note: "", cgpa: 8.64, att: 87.8, th: 86.5, pr: 89.5, bl: 0, profile: "star" },
    { pid: "241009", rollNo: "TE-09", name: "Pranav Shetty", year: "TE", batchLabel: "2024-28", batch: "B3", adm: "CAP", mentor: "Ms. Priyanka Patil", learner: "Slow", note: "Parent call completed; theory attendance follow-up scheduled.", cgpa: 6.82, att: 71.2, th: 66.5, pr: 78.0, bl: 1, profile: "builder" },
    { pid: "241010", rollNo: "TE-10", name: "Ishita Parekh", year: "TE", batchLabel: "2024-28", batch: "B3", adm: "CAP", mentor: "Mr. Amol Lachake", learner: "On Track", note: "", cgpa: 8.38, att: 90.1, th: 89.5, pr: 91.0, bl: 0, profile: "moderate" },
    { pid: "241011", rollNo: "TE-11", name: "Varun Gokhale", year: "TE", batchLabel: "2024-28", batch: "B3", adm: "CAP", mentor: "Ms. Sayali Machado", learner: "Slow", note: "PTM undertaking signed for theory attendance recovery.", cgpa: 6.20, att: 62.4, th: 58.0, pr: 69.0, bl: 2, profile: "zero" },
    { pid: "241012", rollNo: "TE-12", name: "Meera Nair", year: "TE", batchLabel: "2024-28", batch: "B3", adm: "TFWS", mentor: "Ms. Jessica Falcao", learner: "Fast", note: "", cgpa: 9.04, att: 93.7, th: 92.5, pr: 95.5, bl: 0, profile: "active" },

    // SE-AIML (Batch 2025-29)
    { pid: "251001", rollNo: "SE-01", name: "Aditi Bhosale", year: "SE", batchLabel: "2025-29", batch: "B1", adm: "CAP", mentor: "Ms. Jessica Falcao", learner: "Fast", note: "Nominated for MOSAIC AI Core Committee.", cgpa: 9.28, att: 94.0, th: 93.0, pr: 95.5, bl: 0, profile: "star" },
    { pid: "251002", rollNo: "SE-02", name: "Karan Malhotra", year: "SE", batchLabel: "2025-29", batch: "B1", adm: "IL", mentor: "Ms. Jessica Falcao", learner: "On Track", note: "", cgpa: 7.22, att: 80.4, th: 77.5, pr: 85.0, bl: 0, profile: "builder" },
    { pid: "251003", rollNo: "SE-03", name: "Sneha Iyer", year: "SE", batchLabel: "2025-29", batch: "B1", adm: "CAP", mentor: "Mr. Amol Lachake", learner: "On Track", note: "", cgpa: 8.81, att: 88.6, th: 87.5, pr: 90.0, bl: 0, profile: "booksmart" },
    { pid: "251004", rollNo: "SE-04", name: "Devansh Shah", year: "SE", batchLabel: "2025-29", batch: "B1", adm: "CAP", mentor: "Mr. Amol Lachake", learner: "On Track", note: "", cgpa: 8.19, att: 82.9, th: 80.0, pr: 87.5, bl: 0, profile: "active" },
    { pid: "251005", rollNo: "SE-05", name: "Claire Mendes", year: "SE", batchLabel: "2025-29", batch: "B2", adm: "CAP", mentor: "Ms. Priyanka Patil", learner: "Fast", note: "", cgpa: 9.01, att: 91.5, th: 90.2, pr: 93.5, bl: 0, profile: "star" },
    { pid: "251006", rollNo: "SE-06", name: "Yash Pawar", year: "SE", batchLabel: "2025-29", batch: "B2", adm: "DSE", mentor: "Ms. Priyanka Patil", learner: "Slow", note: "Bridge math sessions recommended.", cgpa: 6.95, att: 73.1, th: 69.5, pr: 78.5, bl: 1, profile: "moderate" },
    { pid: "251007", rollNo: "SE-07", name: "Ananya Verma", year: "SE", batchLabel: "2025-29", batch: "B2", adm: "CAP", mentor: "Ms. Jessica Falcao", learner: "On Track", note: "", cgpa: 8.44, att: 86.2, th: 85.0, pr: 88.0, bl: 0, profile: "active" },
    { pid: "251008", rollNo: "SE-08", name: "Omkar Jadhav", year: "SE", batchLabel: "2025-29", batch: "B2", adm: "CAP", mentor: "Ms. Jessica Falcao", learner: "Slow", note: "Zero verified activities & low MSE — priority mentoring.", cgpa: 6.12, att: 64.0, th: 60.0, pr: 70.5, bl: 2, profile: "zero" },
    { pid: "251009", rollNo: "SE-09", name: "Rhea Pinto", year: "SE", batchLabel: "2025-29", batch: "B3", adm: "TFWS", mentor: "Ms. Sayali Machado", learner: "On Track", note: "", cgpa: 8.67, att: 89.4, th: 88.0, pr: 91.5, bl: 0, profile: "booksmart" },
    { pid: "251010", rollNo: "SE-10", name: "Harsh Thakur", year: "SE", batchLabel: "2025-29", batch: "B3", adm: "CAP", mentor: "Mr. Amol Lachake", learner: "On Track", note: "", cgpa: 7.38, att: 79.0, th: 75.5, pr: 84.5, bl: 0, profile: "builder" },
    { pid: "251011", rollNo: "SE-11", name: "Simran Kaur", year: "SE", batchLabel: "2025-29", batch: "B3", adm: "CAP", mentor: "Ms. Priyanka Patil", learner: "On Track", note: "", cgpa: 7.89, att: 83.5, th: 82.0, pr: 86.0, bl: 0, profile: "moderate" },
    { pid: "251012", rollNo: "SE-12", name: "Nikhil Kamat", year: "SE", batchLabel: "2025-29", batch: "B3", adm: "CAP", mentor: "Ms. Jessica Falcao", learner: "Slow", note: "", cgpa: 6.60, att: 70.2, th: 66.0, pr: 76.5, bl: 1, profile: "zero" },

    // FE-AIML (Batch 2026-30 — Foundation Year)
    { pid: "261001", rollNo: "FE-01", name: "Shruti Patwardhan", year: "FE", batchLabel: "2026-30", batch: "B1", adm: "CAP", mentor: "Ms. Priyanka Patil", learner: "Fast", note: "Quick learner in Python & Linear Algebra.", cgpa: 9.10, att: 93.2, th: 92.0, pr: 95.0, bl: 0, profile: "active" },
    { pid: "261002", rollNo: "FE-02", name: "Arjun Menon", year: "FE", batchLabel: "2026-30", batch: "B1", adm: "CAP", mentor: "Ms. Priyanka Patil", learner: "On Track", note: "", cgpa: 7.95, att: 85.4, th: 84.0, pr: 87.5, bl: 0, profile: "moderate" },
    { pid: "261003", rollNo: "FE-03", name: "Mihika Desai", year: "FE", batchLabel: "2026-30", batch: "B1", adm: "TFWS", mentor: "Ms. Sayali Machado", learner: "On Track", note: "", cgpa: 8.72, att: 90.8, th: 90.0, pr: 92.0, bl: 0, profile: "booksmart" },
    { pid: "261004", rollNo: "FE-04", name: "Aryan Tiwari", year: "FE", batchLabel: "2026-30", batch: "B1", adm: "CAP", mentor: "Ms. Sayali Machado", learner: "On Track", note: "", cgpa: 6.88, att: 76.5, th: 74.0, pr: 80.5, bl: 0, profile: "moderate" },
    { pid: "261005", rollNo: "FE-05", name: "Nathan Rodrigues", year: "FE", batchLabel: "2026-30", batch: "B2", adm: "IL", mentor: "Mr. Amol Lachake", learner: "On Track", note: "", cgpa: 7.18, att: 81.0, th: 78.5, pr: 85.0, bl: 0, profile: "active" },
    { pid: "261006", rollNo: "FE-06", name: "Pooja Chavan", year: "FE", batchLabel: "2026-30", batch: "B2", adm: "CAP", mentor: "Mr. Amol Lachake", learner: "On Track", note: "", cgpa: 8.04, att: 87.3, th: 86.0, pr: 89.5, bl: 0, profile: "moderate" },
    { pid: "261007", rollNo: "FE-07", name: "Vivaan Gupta", year: "FE", batchLabel: "2026-30", batch: "B2", adm: "CAP", mentor: "Ms. Priyanka Patil", learner: "Slow", note: "Needs extra coaching on Calculus & C Programming.", cgpa: 6.30, att: 66.8, th: 63.0, pr: 72.5, bl: 1, profile: "zero" },
    { pid: "261008", rollNo: "FE-08", name: "Kritika More", year: "FE", batchLabel: "2026-30", batch: "B2", adm: "CAP", mentor: "Ms. Priyanka Patil", learner: "On Track", note: "", cgpa: 8.31, att: 88.9, th: 88.0, pr: 90.0, bl: 0, profile: "moderate" },
    { pid: "261009", rollNo: "FE-09", name: "Samarth Naik", year: "FE", batchLabel: "2026-30", batch: "B3", adm: "CAP", mentor: "Ms. Jessica Falcao", learner: "On Track", note: "", cgpa: 7.55, att: 82.1, th: 80.5, pr: 84.5, bl: 0, profile: "active" },
    { pid: "261010", rollNo: "FE-10", name: "Alisha D'Lima", year: "FE", batchLabel: "2026-30", batch: "B3", adm: "CAP", mentor: "Ms. Sayali Machado", learner: "Fast", note: "", cgpa: 8.90, att: 92.0, th: 91.0, pr: 93.5, bl: 0, profile: "active" },
    { pid: "261011", rollNo: "FE-11", name: "Ritesh Bane", year: "FE", batchLabel: "2026-30", batch: "B3", adm: "CAP", mentor: "Mr. Amol Lachake", learner: "Slow", note: "", cgpa: 6.50, att: 72.4, th: 69.0, pr: 77.5, bl: 1, profile: "zero" },
    { pid: "261012", rollNo: "FE-12", name: "Mansi Hegde", year: "FE", batchLabel: "2026-30", batch: "B3", adm: "CAP", mentor: "Ms. Priyanka Patil", learner: "On Track", note: "", cgpa: 8.52, att: 86.7, th: 85.5, pr: 88.5, bl: 0, profile: "booksmart" },
  ];

  const createdStudents: Array<{ id: string; pid: string; year: string; profile: string; name: string; cgpa: number }> = [];
  for (const s of studentSeeds) {
    const emailName = s.name.toLowerCase().replace(/[^a-z]/g, ".");
    const st = await prisma.student.create({
      data: {
        pid: s.pid,
        rollNo: s.rollNo,
        name: s.name,
        email: `${emailName}.${s.pid}@student.sfit.ac.in`,
        year: s.year,
        batchLabel: s.batchLabel,
        division: "A",
        batch: s.batch,
        admissionType: s.adm,
        mentorName: s.mentor,
        learnerTag: s.learner,
        mentorNote: s.note,
        cgpa: s.cgpa,
        attendancePct: s.att,
        theoryAttPct: s.th,
        practicalAttPct: s.pr,
        backlogCount: s.bl,
      },
    });
    createdStudents.push({ id: st.id, pid: st.pid, year: st.year, profile: s.profile, name: st.name, cgpa: st.cgpa });
  }

  // 6. Seed Subject-Wise Teacher Marks (ISE /20, MSE /20, ESE /60, TW /25)
  const subjectsByYear: Record<string, Array<{ code: string; name: string }>> = {
    FE: [
      { code: "FEC101", name: "Engineering Mathematics I" },
      { code: "FEC102", name: "Programming Fundamentals (C/Py)" },
      { code: "FEC103", name: "Applied Physics & Electronics" },
    ],
    SE: [
      { code: "AML301", name: "Data Structures & Algorithms" },
      { code: "AML302", name: "Probability & Statistics for AI" },
      { code: "AML303", name: "Database Management Systems" },
    ],
    TE: [
      { code: "AML501", name: "Machine Learning" },
      { code: "AML502", name: "Deep Learning & Neural Nets" },
      { code: "AML503", name: "Natural Language Processing" },
    ],
  };

  let marksCount = 0;
  for (const st of createdStudents) {
    const subs = subjectsByYear[st.year] ?? [];
    for (let si = 0; si < subs.length; si++) {
      const sub = subs[si];
      const basePct = Math.min(95, Math.max(30, st.cgpa * 9.5 + (si - 1) * 3));
      // Simulate real MSE -> ESE dynamics (some students drop slightly, slow learners recover after mentoring!)
      const isImprover = st.profile === "builder" || st.pid === "241007" || st.pid === "261007";
      const msePct = isImprover ? Math.max(28, basePct - 18) : basePct + ((si % 2 === 0 ? -3 : 2));
      const esePct = isImprover ? Math.min(82, basePct + 4) : Math.min(96, Math.max(28, basePct + (si === 1 ? -4 : 3)));
      const clampedMse = Math.min(96, Math.max(24, msePct));
      const clampedEse = Math.min(96, Math.max(26, esePct));

      await prisma.subjectMark.create({
        data: {
          studentId: st.id,
          termId: activeTerm.id,
          subjectCode: sub.code,
          subjectName: sub.name,
          iseMarks: Math.round((basePct / 100) * 20),
          iseMax: 20,
          mseMarks: Math.round((clampedMse / 100) * 20),
          mseMax: 20,
          eseMarks: Math.round((clampedEse / 100) * 60),
          eseMax: 60,
          twMarks: Math.round((Math.min(96, basePct + 4) / 100) * 25),
          twMax: 25,
        },
      });
      marksCount += 1;
    }
  }

  // 7. Seed Student Activities
  const domains = ["GenAI", "Computer Vision", "NLP", "Data Analytics", "MLOps", "IoT & Edge", "Core AI"];
  const actTemplates = [
    { subType: "Peer-Reviewed Publication", level: "Scopus / IEEE / Springer", mult: 1.5, title: "Lightweight ViT for Retinal Screening on Edge GPUs", org: "IEEE ICACCS 2026", domain: "Computer Vision" },
    { subType: "Paper Presentation (Conference)", level: "National", mult: 1.5, title: "RAG Evaluation Benchmarks for Regional Marathi QA", org: "NCETET Mumbai", domain: "NLP" },
    { subType: "Patent / Copyright", level: "Published", mult: 1.5, title: "Smart Traffic Signal Adaptive Timing Controller", org: "Indian Patent Office", domain: "IoT & Edge" },
    { subType: "Hackathon / AI Competition", level: "Top 3 Winner", mult: 2.5, title: "MOSAIC 2026 AI Health Triage Track", org: "SFIT Mumbai", domain: "GenAI" },
    { subType: "Hackathon / AI Competition", level: "National Winner (SIH)", mult: 3.0, title: "Smart India Hackathon 2026 — Disaster Routing", org: "MoE Innovation Cell", domain: "Data Analytics" },
    { subType: "Hackathon / AI Competition", level: "Finalist", mult: 1.5, title: "Mumbai Hacks FinTech Fraud Guard", org: "TEAM Mumbai", domain: "MLOps" },
    { subType: "NPTEL / SWAYAM / Pro Cert", level: "Gold / Top 5%", mult: 1.6, title: "NPTEL Deep Learning (IIT Ropar)", org: "NPTEL / SWAYAM", domain: "Core AI" },
    { subType: "NPTEL / SWAYAM / Pro Cert", level: "Pro Cloud / AI Cert", mult: 1.5, title: "AWS Certified Machine Learning Specialty", org: "AWS Training", domain: "MLOps" },
    { subType: "NPTEL / SWAYAM / Pro Cert", level: "Elite / Silver", mult: 1.3, title: "NPTEL Introduction to Machine Learning", org: "NPTEL / SWAYAM", domain: "Core AI" },
    { subType: "Technical Workshop / Bootcamp", level: "2 to 5 Days", mult: 1.5, title: "Hands-on Agentic AI & LangGraph Bootcamp", org: "SFIT AIML & GDG", domain: "GenAI" },
    { subType: "Technical Workshop / Bootcamp", level: "Half to 1 Day", mult: 1.0, title: "Power BI Executive Dashboards Seminar", org: "SFIT AIML Dept", domain: "Data Analytics" },
    { subType: "Guest Lecture / Webinar / Quiz", level: "Attended", mult: 1.0, title: "NDLI Club AI Ethics & Governance Quiz", org: "SFIT NDLI Club", domain: "Core AI" },
    { subType: "Club / MOSAIC / NDLI / NSS", level: "Core Lead / President", mult: 2.0, title: "AIML Technical Chapter — Events Head", org: "SFIT Student Council", domain: "Core AI" },
    { subType: "Club / MOSAIC / NDLI / NSS", level: "Coordinator", mult: 1.5, title: "MOSAIC 2026 Hackathon Hospitality Coordinator", org: "SFIT MOSAIC", domain: "Core AI" },
    { subType: "Merged PR / Kaggle / Deployed App", level: "Bronze / Silver", mult: 1.5, title: "Kaggle Playground Series Tabular Ensemble", org: "Kaggle", domain: "Data Analytics" },
    { subType: "Inter-Collegiate / State / National", level: "University / State", mult: 1.5, title: "MU Inter-Collegiate Chess Championship", org: "University of Mumbai", domain: "Core AI" },
  ];

  const usedKeys = new Set<string>();
  let actSeq = 0;

  async function addAct(
    st: { id: string; pid: string },
    tplIdx: number,
    termId: string,
    daysAgo: number,
    status: string,
    source: string,
    suffix = "",
    reviewerId?: string,
    reviewNote = ""
  ) {
    const tpl = actTemplates[tplIdx % actTemplates.length];
    const title = suffix ? `${tpl.title} (${suffix})` : tpl.title;
    const evDate = daysOffset(-daysAgo);
    const dedupKey = makeDedupKey(st.pid, title, evDate.toISOString());
    if (usedKeys.has(dedupKey)) return;
    usedKeys.add(dedupKey);
    actSeq += 1;

    await prisma.studentActivity.create({
      data: {
        studentId: st.id,
        termId,
        ruleId: rules[tpl.subType].id,
        title,
        organizer: tpl.org,
        domain: domains[(actSeq + tplIdx) % domains.length],
        level: tpl.level,
        multiplier: tpl.mult,
        eventDate: evDate,
        proofUrl: `https://drive.google.com/file/d/DEMO_PROOF_${st.pid}_${actSeq}/view`,
        status,
        reviewerId: status === "PENDING" ? null : reviewerId ?? sayali.id,
        reviewNote,
        source,
        dedupKey,
        reviewedAt: status === "PENDING" ? null : daysOffset(-Math.max(1, daysAgo - 3)),
      },
    });
  }

  for (const st of createdStudents) {
    if (st.profile === "star") {
      await addAct(st, 0, activeTerm.id, 18, "APPROVED", "GOOGLE_FORM", `${st.year} Team`, amol.id, "DOI verified on IEEE Xplore");
      await addAct(st, 4, activeTerm.id, 34, "APPROVED", "GOOGLE_FORM", "Finalist Batch", sayali.id, "Winner cert checked");
      await addAct(st, 6, prevTerm.id, 120, "APPROVED", "CSV_IMPORT", "", jessica.id, "NPTEL roll verified");
      await addAct(st, 12, activeTerm.id, 45, "APPROVED", "MANUAL", "", hod.id, "Signed appointment letter");
      await addAct(st, 9, activeTerm.id, 22, "APPROVED", "GOOGLE_FORM", "", sayali.id, "Attendance verified");
    } else if (st.profile === "builder") {
      await addAct(st, 3, activeTerm.id, 25, "APPROVED", "GOOGLE_FORM", "", sayali.id, "Confirmed 2nd prize");
      await addAct(st, 14, activeTerm.id, 40, "APPROVED", "GOOGLE_FORM", "", amol.id, "Public notebook verified");
      await addAct(st, 9, activeTerm.id, 15, "APPROVED", "CSV_IMPORT", "", jessica.id, "Bootcamp complete");
      await addAct(st, 5, prevTerm.id, 130, "APPROVED", "GOOGLE_FORM", "", sayali.id, "Shortlist mail verified");
    } else if (st.profile === "active") {
      await addAct(st, 1, activeTerm.id, 28, "APPROVED", "GOOGLE_FORM", "", amol.id, "Conference abstract verified");
      await addAct(st, 8, activeTerm.id, 52, "APPROVED", "CSV_IMPORT", "", jessica.id, "Verified NPTEL ID");
      if (st.year !== "FE") {
        await addAct(st, 13, prevTerm.id, 140, "APPROVED", "MANUAL", "", sayali.id, "Committee sign-off");
      }
      await addAct(st, 10, activeTerm.id, 19, "APPROVED", "GOOGLE_FORM", "", sayali.id, "OK");
    } else if (st.profile === "booksmart") {
      await addAct(st, 10, activeTerm.id, 30, "APPROVED", "GOOGLE_FORM", "", jessica.id, "Valid seminar cert");
      await addAct(st, 11, activeTerm.id, 14, "APPROVED", "CSV_IMPORT", "", sayali.id, "OK");
    } else if (st.profile === "moderate") {
      await addAct(st, 8, activeTerm.id, 42, "APPROVED", "CSV_IMPORT", "", jessica.id, "Verified");
      await addAct(st, 15, activeTerm.id, 20, "APPROVED", "GOOGLE_FORM", "", sayali.id, "Sports officer signed");
    }
  }

  // Pending queue items
  await addAct(createdStudents[0], 2, activeTerm.id, 4, "PENDING", "GOOGLE_FORM", "Filing #2");
  await addAct(createdStudents[2], 7, activeTerm.id, 3, "PENDING", "GOOGLE_FORM", "Oct Cohort");
  await addAct(createdStudents[5], 3, activeTerm.id, 2, "PENDING", "GOOGLE_FORM", "AI Track");
  await addAct(createdStudents[12], 1, activeTerm.id, 5, "PENDING", "GOOGLE_FORM", "NLP Track");
  await addAct(createdStudents[13], 14, activeTerm.id, 6, "PENDING", "GOOGLE_FORM", "v2 Ensemble");
  await addAct(createdStudents[16], 0, activeTerm.id, 1, "PENDING", "GOOGLE_FORM", "Draft Camera-Ready");
  await addAct(createdStudents[24], 9, activeTerm.id, 2, "PENDING", "GOOGLE_FORM", "FE Weekend Batch");
  await addAct(createdStudents[28], 5, activeTerm.id, 3, "PENDING", "GOOGLE_FORM", "Mumbai Final");
  await addAct(createdStudents[33], 6, activeTerm.id, 1, "PENDING", "GOOGLE_FORM", "Autumn Exam");
  await addAct(createdStudents[6], 10, activeTerm.id, 7, "NEEDS_FIX", "GOOGLE_FORM", "Missing Date", jessica.id, "Certificate PDF cropped — please upload full page with issuer seal.");
  await addAct(createdStudents[10], 8, activeTerm.id, 9, "NEEDS_FIX", "GOOGLE_FORM", "No Cert ID", sayali.id, "Missing NPTEL QR/verification link.");
  await addAct(createdStudents[19], 11, activeTerm.id, 11, "REJECTED", "GOOGLE_FORM", "Duplicate Entry", sayali.id, "Already counted under Sept NDLI event.");

  // 8. HoD Semester Tasks
  const taskSeeds = [
    { title: "Collect Defaulter List #2 & dispatch parent notices", category: "Academic", owner: priyanka.id, due: -3, priority: "HIGH", status: "IN_PROGRESS", note: "FE & TE pending clerk dispatch", meeting: "Dept Review #4" },
    { title: "Verify 9 pending Google Form activity proofs before PAC", category: "Accreditation", owner: sayali.id, due: -2, priority: "HIGH", status: "AWAITING_REVIEW", note: "Link straight to Verification Queue", meeting: "PAC Prep" },
    { title: "Renew Lab-320 GPU Workstation AMC quotation", category: "Infrastructure", owner: laxmikant.id, due: -1, priority: "HIGH", status: "BLOCKED", note: "Waiting on vendor revised GST quote", meeting: "Monthly Infra Sync" },
    { title: "Finalize Board of Studies (BoS) agenda for May 2028 BE syllabus", category: "Committee", owner: hod.id, due: 4, priority: "HIGH", status: "IN_PROGRESS", note: "Draft electives for pioneer 2024-28 batch", meeting: "BoS 2026-27" },
    { title: "Import teacher MSE Excel marks for early-warning review", category: "Academic", owner: sayali.id, due: 2, priority: "HIGH", status: "IN_PROGRESS", note: "Use new MSE/ESE Marks CSV importer", meeting: "Mid-Sem Check" },
    { title: "Plan BE Major Project guide allocation (May 2028 batch)", category: "Academic", owner: amol.id, due: 11, priority: "HIGH", status: "NOT_STARTED", note: "Prep ahead of July 2027 BE term", meeting: "Project Sync" },
    { title: "Submit Parent-Teacher Meeting (PTM) summary & ATR", category: "Academic", owner: priyanka.id, due: 6, priority: "MEDIUM", status: "IN_PROGRESS", note: "84% parent attendance recorded", meeting: "PTM Odd 26" },
    { title: "Lock MOSAIC 2026 AIML hackathon budget & lab slots", category: "Event", owner: sayali.id, due: 14, priority: "MEDIUM", status: "AWAITING_REVIEW", note: "Needs HoD sign on ₹38,000 estimate", meeting: "Student Chapter Meet" },
    { title: "Issue pending internship NOCs for TE 2024-28 pioneer batch", category: "T&P", owner: jessica.id, due: 3, priority: "MEDIUM", status: "IN_PROGRESS", note: "2 letters awaiting final stamp", meeting: "" },
    { title: "Audit Smart Classroom-322 projector & mic before guest talk", category: "Infrastructure", owner: laxmikant.id, due: 5, priority: "MEDIUM", status: "DONE", note: "HDMI switcher replaced", meeting: "" },
    { title: "Run DAB Alumni/Employer curriculum feedback survey", category: "Committee", owner: hod.id, due: 18, priority: "MEDIUM", status: "NOT_STARTED", note: "12 industry contacts shortlisted", meeting: "DAB Annual" },
    { title: "Archive Even 2025-26 Digital Course Files (IQAC Check)", category: "Accreditation", owner: priyanka.id, due: -8, priority: "HIGH", status: "DONE", note: "All 12 course files signed off", meeting: "IQAC Audit" },
    { title: "Mentor nudge emails to zero-activity students", category: "Academic", owner: sayali.id, due: 2, priority: "HIGH", status: "NOT_STARTED", note: "Pull list from Analytics Dashboard", meeting: "Mentor Sync" },
    { title: "Prepare NBA Tier-I readiness roadmap (post-May 2028)", category: "Accreditation", owner: jessica.id, due: 24, priority: "MEDIUM", status: "NOT_STARTED", note: "Map Criterion 2–4 proofs early", meeting: "IQAC Kickoff" },
    { title: "Update Lab-321 Python/CUDA container image for practicals", category: "Infrastructure", owner: laxmikant.id, due: -6, priority: "MEDIUM", status: "DONE", note: "Tested with PyTorch 2.x", meeting: "" },
    { title: "Reconcile Dept Petty Cash & Workshop honorarium bills", category: "Admin", owner: hod.id, due: 10, priority: "MEDIUM", status: "IN_PROGRESS", note: "2 bills awaiting faculty signature", meeting: "Accounts Review" },
  ];

  for (const t of taskSeeds) {
    await prisma.hodTask.create({
      data: {
        termId: activeTerm.id,
        title: t.title,
        category: t.category,
        ownerId: t.owner,
        dueDate: daysOffset(t.due),
        priority: t.priority,
        status: t.status,
        evidenceNote: t.note,
        sourceMeeting: t.meeting,
      },
    });
  }

  // 9. Outcomes (Internships, Mini-Projects & Early Pre-Placement Offers for Pioneer TE 2024-28!)
  const outcomeSeeds = [
    { idx: 0, type: "INTERNSHIP", title: "AI Research Intern (Summer)", org: "TCS Research", domain: "Computer Vision", status: "COMPLETED", val: "₹25,000/mo", proof: "https://drive.google.com/file/d/DEMO_INT_1/view", ver: true, guide: "Mr. Amol Lachake" },
    { idx: 1, type: "INTERNSHIP", title: "NLP Engineering Intern", org: "Quantiphi Mumbai", domain: "NLP", status: "COMPLETED", val: "₹22,000/mo", proof: "https://drive.google.com/file/d/DEMO_INT_2/view", ver: true, guide: "Ms. Jessica Falcao" },
    { idx: 5, type: "INTERNSHIP", title: "GenAI Engineering Intern", org: "LTIMindtree", domain: "GenAI", status: "NOC_ISSUED", val: "₹18,000/mo", proof: "", ver: false, guide: "Ms. Jessica Falcao" },
    { idx: 12, type: "INTERNSHIP", title: "Data Pipeline Intern", org: "Fractal Analytics", domain: "MLOps", status: "ONGOING", val: "₹20,000/mo", proof: "https://drive.google.com/file/d/DEMO_INT_12/view", ver: true, guide: "Ms. Sayali Machado" },
    { idx: 0, type: "PROJECT", title: "Edge-Optimized Diabetic Retinopathy Screening", org: "TE Mini Project (2024-28)", domain: "Computer Vision", status: "ONGOING", val: "Pioneer Track", proof: "https://github.com/sfit-aiml-demo/retina-vit", ver: true, guide: "Mr. Amol Lachake" },
    { idx: 4, type: "PROJECT", title: "Marathi Clinical Note Summarizer (SLM)", org: "TE Mini Project (2024-28)", domain: "NLP", status: "ONGOING", val: "Review 2 Due", proof: "https://github.com/sfit-aiml-demo/marathi-slm", ver: true, guide: "Prof. (Dr.) Joanne Gomes" },
    { idx: 13, type: "PROJECT", title: "Real-Time Traffic Anomaly Detector", org: "SE Mini Project (2025-29)", domain: "IoT & Edge", status: "COMPLETED", val: "9.2 / 10", proof: "https://github.com/sfit-aiml-demo/traffic-edge", ver: true, guide: "Ms. Priyanka Patil" },
    { idx: 2, type: "HIGHER_STUDIES", title: "GATE DA 2027 Preparation Cohort", org: "Early Prep Track", domain: "Core AI", status: "ONGOING", val: "Pioneer 2024-28", proof: "", ver: false, guide: "Mr. Amol Lachake" },
  ];

  for (const o of outcomeSeeds) {
    await prisma.studentOutcome.create({
      data: {
        studentId: createdStudents[o.idx].id,
        type: o.type,
        title: o.title,
        organization: o.org,
        domain: o.domain,
        status: o.status,
        valueLabel: o.val,
        proofUrl: o.proof,
        verified: o.ver,
        guideName: o.guide,
      },
    });
  }

  // 10. Lab Assets
  const assetSeeds = [
    { room: "Lab-320", tag: "SFIT-AIML-GPU-01", name: "Dual RTX 4090 AI Workstation (Node 1)", cat: "GPU Workstation", status: "WORKING", amc: 22, cost: 485000, note: "Healthy — 92% avg sem utilization" },
    { room: "Lab-320", tag: "SFIT-AIML-GPU-02", name: "Dual RTX 4090 AI Workstation (Node 2)", cat: "GPU Workstation", status: "UNDER_REPAIR", amc: 22, cost: 485000, note: "PSU fan rattle; vendor ticket #418 open" },
    { room: "Lab-320", tag: "SFIT-AIML-PC-30", name: "30x Dell OptiPlex i7 (16GB RAM) Lab Batch", cat: "Desktop PC", status: "WORKING", amc: 140, cost: 1650000, note: "All 30 systems imaged with Ubuntu + Win11" },
    { room: "Lab-321", tag: "SFIT-AIML-PC-30B", name: "30x HP ProDesk i7 (32GB RAM) ML Batch", cat: "Desktop PC", status: "WORKING", amc: 190, cost: 1890000, note: "Upgraded SSDs on seats 12–16" },
    { room: "Lab-321", tag: "SFIT-AIML-NET-01", name: "Managed 48-Port PoE Switch + Wi-Fi 6 AP", cat: "Networking", status: "ATTENTION", amc: 18, cost: 120000, note: "Intermittent packet drop on row C" },
    { room: "Lab-321", tag: "SFIT-AIML-IOT-15", name: "15x Jetson Orin Nano / Edge AI Kits", cat: "IoT Kit", status: "WORKING", amc: 310, cost: 420000, note: "Issued to TE Mini-Project groups" },
    { room: "Smart Classroom-322", tag: "SFIT-AIML-DSP-01", name: "86\" Interactive Flat Panel & Wireless Mic", cat: "Display", status: "WORKING", amc: 95, cost: 265000, note: "HDMI switcher replaced this week" },
    { room: "Seminar Room", tag: "SFIT-AIML-DSP-02", name: "Laser Projector & Audio Array", cat: "Display", status: "WORKING", amc: 160, cost: 145000, note: "Ready for BoS & guest talks" },
    { room: "Lab-320", tag: "SFIT-AIML-SW-01", name: "GCP / AWS Academic Cloud Credit Pool", cat: "Software License", status: "ATTENTION", amc: 29, cost: 0, note: "78% credits consumed — apply for renewal" },
  ];

  for (const a of assetSeeds) {
    await prisma.labAsset.create({
      data: {
        room: a.room,
        assetTag: a.tag,
        name: a.name,
        category: a.cat,
        status: a.status,
        amcExpiry: daysOffset(a.amc),
        budgetCost: a.cost,
        ticketNote: a.note,
      },
    });
  }

  // 11. Audit Logs
  await prisma.auditLog.createMany({
    data: [
      {
        actorName: hod.name,
        actorRole: "HOD",
        action: "TERM_ACTIVATED",
        entityType: "AcademicTerm",
        entityId: activeTerm.id,
        summary: "Activated Odd 2026-27 (FE 2026-30, SE 2025-29, TE 2024-28 pioneer batch).",
        createdAt: daysOffset(-15),
      },
      {
        actorName: sayali.name,
        actorRole: "FACULTY",
        action: "MARKS_IMPORT",
        entityType: "SubjectMark",
        entityId: "te-mse-ese",
        summary: `Uploaded ${marksCount} subject-wise ISE/MSE/ESE/TW records from faculty Excel sheets.`,
        createdAt: daysOffset(-5),
      },
      {
        actorName: amol.name,
        actorRole: "FACULTY",
        action: "ACTIVITY_APPROVED",
        entityType: "StudentActivity",
        entityId: "ieee-2026",
        summary: "Verified IEEE Scopus publication proof for TE 2024-28 pioneer cohort.",
        createdAt: daysOffset(-3),
      },
      {
        actorName: laxmikant.name,
        actorRole: "LAB_ASST",
        action: "TICKET_OPENED",
        entityType: "LabAsset",
        entityId: "SFIT-AIML-GPU-02",
        summary: "Logged maintenance ticket #418 for Lab-320 GPU Workstation Node 2.",
        createdAt: daysOffset(-1),
      },
    ],
  });

  console.log(`Seed complete: ${createdStudents.length} students (FE/SE/TE), ${marksCount} subject marks, ${rubricDefs.length} rubric rules, ${actSeq} activities, ${taskSeeds.length} tasks, ${outcomeSeeds.length} outcomes, ${assetSeeds.length} assets.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
