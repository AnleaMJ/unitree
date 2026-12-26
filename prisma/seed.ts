// SFIT AIML Hub — Rich Demo Seed Data
// All student names, emails, activities, tasks, and metrics below are SYNTHETIC DEMO DATA
// for presenting Phase 1 MVP to the Head of Department.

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
  console.log("Seeding SFIT AIML Hub demo database...");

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

  // 2. System Settings (HoD-editable!)
  await prisma.systemSetting.createMany({
    data: [
      { key: "attendanceThreshold", value: "75" },
      { key: "condonationLow", value: "65" },
      { key: "academicWeightPct", value: "60" },
      { key: "targetFullPointsPerTerm", value: "50" },
      { key: "cgpaQuadrantThreshold", value: "7.5" },
      { key: "activityQuadrantThreshold", value: "20" },
    ],
  });

  // 3. Staff Users (Multi-hat portfolio holders)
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
      portfolio: "R&D, Publications & Capstone Coord",
      initials: "AL",
    },
  });

  const sayali = await prisma.staffUser.create({
    data: {
      name: "Ms. Sayali Machado",
      email: "sayalimachado@sfit.ac.in",
      role: "FACULTY",
      designation: "Assistant Professor",
      portfolio: "TE Class Teacher & Student Chapters",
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
      portfolio: "BE Class Teacher & IQAC Coord",
      initials: "PP",
    },
  });

  const labAsst = await prisma.staffUser.create({
    data: {
      name: "Mr. Rajesh Kamble",
      email: "lab.aiml@sfit.ac.in",
      role: "LAB_ASST",
      designation: "Senior Lab Assistant",
      portfolio: "Lab-320, Lab-321 & GPU Cluster",
      initials: "RK",
    },
  });

  const clerk = await prisma.staffUser.create({
    data: {
      name: "Mrs. Sunita Nair",
      email: "office.aiml@sfit.ac.in",
      role: "CLERK",
      designation: "Department Clerk",
      portfolio: "NOCs, Inward/Outward & Budget Bills",
      initials: "SN",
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

  // 5. Synthetic Student Roster (36 students: 12 SE, 12 TE, 12 BE)
  const studentSeeds = [
    // BE-AIML (Final Year)
    { pid: "231001", rollNo: "BE-01", name: "Aarav Kulkarni", year: "BE", batch: "B1", adm: "CAP", mentor: "Ms. Priyanka Patil", cgpa: 9.42, att: 92.4, bl: 0, profile: "star" },
    { pid: "231002", rollNo: "BE-02", name: "Diya Fernandes", year: "BE", batch: "B1", adm: "CAP", mentor: "Ms. Priyanka Patil", cgpa: 9.15, att: 89.2, bl: 0, profile: "star" },
    { pid: "231003", rollNo: "BE-03", name: "Rohan Deshmukh", year: "BE", batch: "B1", adm: "TFWS", mentor: "Mr. Amol Lachake", cgpa: 8.76, att: 85.0, bl: 0, profile: "active" },
    { pid: "231004", rollNo: "BE-04", name: "Nisha Mehta", year: "BE", batch: "B1", adm: "CAP", mentor: "Mr. Amol Lachake", cgpa: 8.95, att: 91.0, bl: 0, profile: "booksmart" },
    { pid: "231005", rollNo: "BE-05", name: "Kabir Sawant", year: "BE", batch: "B2", adm: "CAP", mentor: "Ms. Sayali Machado", cgpa: 7.05, att: 78.6, bl: 0, profile: "builder" },
    { pid: "231006", rollNo: "BE-06", name: "Tanvi Joshi", year: "BE", batch: "B2", adm: "CAP", mentor: "Ms. Sayali Machado", cgpa: 8.12, att: 84.3, bl: 0, profile: "active" },
    { pid: "231007", rollNo: "BE-07", name: "Siddharth Rao", year: "BE", batch: "B2", adm: "DSE", mentor: "Ms. Jessica Falcao", cgpa: 6.45, att: 68.5, bl: 1, profile: "zero" },
    { pid: "231008", rollNo: "BE-08", name: "Rachel D'Souza", year: "BE", batch: "B2", adm: "IL", mentor: "Ms. Jessica Falcao", cgpa: 8.64, att: 87.8, bl: 0, profile: "star" },
    { pid: "231009", rollNo: "BE-09", name: "Pranav Shetty", year: "BE", batch: "B3", adm: "CAP", mentor: "Ms. Priyanka Patil", cgpa: 6.82, att: 71.2, bl: 1, profile: "builder" },
    { pid: "231010", rollNo: "BE-10", name: "Ishita Parekh", year: "BE", batch: "B3", adm: "CAP", mentor: "Mr. Amol Lachake", cgpa: 8.38, att: 90.1, bl: 0, profile: "moderate" },
    { pid: "231011", rollNo: "BE-11", name: "Varun Gokhale", year: "BE", batch: "B3", adm: "CAP", mentor: "Ms. Sayali Machado", cgpa: 6.20, att: 62.4, bl: 2, profile: "zero" },
    { pid: "231012", rollNo: "BE-12", name: "Meera Nair", year: "BE", batch: "B3", adm: "TFWS", mentor: "Ms. Jessica Falcao", cgpa: 9.04, att: 93.7, bl: 0, profile: "active" },
    // TE-AIML (Third Year)
    { pid: "241001", rollNo: "TE-01", name: "Aditi Bhosale", year: "TE", batch: "B1", adm: "CAP", mentor: "Ms. Sayali Machado", cgpa: 9.28, att: 94.0, bl: 0, profile: "star" },
    { pid: "241002", rollNo: "TE-02", name: "Karan Malhotra", year: "TE", batch: "B1", adm: "IL", mentor: "Ms. Sayali Machado", cgpa: 7.22, att: 80.4, bl: 0, profile: "builder" },
    { pid: "241003", rollNo: "TE-03", name: "Sneha Iyer", year: "TE", batch: "B1", adm: "CAP", mentor: "Mr. Amol Lachake", cgpa: 8.81, att: 88.6, bl: 0, profile: "booksmart" },
    { pid: "241004", rollNo: "TE-04", name: "Devansh Shah", year: "TE", batch: "B1", adm: "CAP", mentor: "Mr. Amol Lachake", cgpa: 8.19, att: 82.9, bl: 0, profile: "active" },
    { pid: "241005", rollNo: "TE-05", name: "Claire Mendes", year: "TE", batch: "B2", adm: "CAP", mentor: "Ms. Priyanka Patil", cgpa: 9.01, att: 91.5, bl: 0, profile: "star" },
    { pid: "241006", rollNo: "TE-06", name: "Yash Pawar", year: "TE", batch: "B2", adm: "DSE", mentor: "Ms. Priyanka Patil", cgpa: 6.95, att: 73.1, bl: 1, profile: "moderate" },
    { pid: "241007", rollNo: "TE-07", name: "Ananya Verma", year: "TE", batch: "B2", adm: "CAP", mentor: "Ms. Jessica Falcao", cgpa: 8.44, att: 86.2, bl: 0, profile: "active" },
    { pid: "241008", rollNo: "TE-08", name: "Omkar Jadhav", year: "TE", batch: "B2", adm: "CAP", mentor: "Ms. Jessica Falcao", cgpa: 6.12, att: 64.0, bl: 2, profile: "zero" },
    { pid: "241009", rollNo: "TE-09", name: "Rhea Pinto", year: "TE", batch: "B3", adm: "TFWS", mentor: "Ms. Sayali Machado", cgpa: 8.67, att: 89.4, bl: 0, profile: "booksmart" },
    { pid: "241010", rollNo: "TE-10", name: "Harsh Thakur", year: "TE", batch: "B3", adm: "CAP", mentor: "Mr. Amol Lachake", cgpa: 7.38, att: 79.0, bl: 0, profile: "builder" },
    { pid: "241011", rollNo: "TE-11", name: "Simran Kaur", year: "TE", batch: "B3", adm: "CAP", mentor: "Ms. Priyanka Patil", cgpa: 7.89, att: 83.5, bl: 0, profile: "moderate" },
    { pid: "241012", rollNo: "TE-12", name: "Nikhil Kamat", year: "TE", batch: "B3", adm: "CAP", mentor: "Ms. Jessica Falcao", cgpa: 6.60, att: 70.2, bl: 1, profile: "zero" },
    // SE-AIML (Second Year)
    { pid: "251001", rollNo: "SE-01", name: "Shruti Patwardhan", year: "SE", batch: "B1", adm: "CAP", mentor: "Ms. Jessica Falcao", cgpa: 9.10, att: 93.2, bl: 0, profile: "star" },
    { pid: "251002", rollNo: "SE-02", name: "Arjun Menon", year: "SE", batch: "B1", adm: "CAP", mentor: "Ms. Jessica Falcao", cgpa: 7.95, att: 85.4, bl: 0, profile: "active" },
    { pid: "251003", rollNo: "SE-03", name: "Mihika Desai", year: "SE", batch: "B1", adm: "TFWS", mentor: "Ms. Sayali Machado", cgpa: 8.72, att: 90.8, bl: 0, profile: "booksmart" },
    { pid: "251004", rollNo: "SE-04", name: "Aryan Tiwari", year: "SE", batch: "B1", adm: "CAP", mentor: "Ms. Sayali Machado", cgpa: 6.88, att: 76.5, bl: 0, profile: "moderate" },
    { pid: "251005", rollNo: "SE-05", name: "Nathan Rodrigues", year: "SE", batch: "B2", adm: "IL", mentor: "Mr. Amol Lachake", cgpa: 7.18, att: 81.0, bl: 0, profile: "builder" },
    { pid: "251006", rollNo: "SE-06", name: "Pooja Chavan", year: "SE", batch: "B2", adm: "DSE", mentor: "Mr. Amol Lachake", cgpa: 8.04, att: 87.3, bl: 0, profile: "active" },
    { pid: "251007", rollNo: "SE-07", name: "Vivaan Gupta", year: "SE", batch: "B2", adm: "CAP", mentor: "Ms. Priyanka Patil", cgpa: 6.30, att: 66.8, bl: 1, profile: "zero" },
    { pid: "251008", rollNo: "SE-08", name: "Kritika More", year: "SE", batch: "B2", adm: "CAP", mentor: "Ms. Priyanka Patil", cgpa: 8.31, att: 88.9, bl: 0, profile: "moderate" },
    { pid: "251009", rollNo: "SE-09", name: "Samarth Naik", year: "SE", batch: "B3", adm: "CAP", mentor: "Ms. Jessica Falcao", cgpa: 7.55, att: 82.1, bl: 0, profile: "active" },
    { pid: "251010", rollNo: "SE-10", name: "Alisha D'Lima", year: "SE", batch: "B3", adm: "CAP", mentor: "Ms. Sayali Machado", cgpa: 8.90, att: 92.0, bl: 0, profile: "star" },
    { pid: "251011", rollNo: "SE-11", name: "Ritesh Bane", year: "SE", batch: "B3", adm: "CAP", mentor: "Mr. Amol Lachake", cgpa: 6.50, att: 72.4, bl: 1, profile: "zero" },
    { pid: "251012", rollNo: "SE-12", name: "Mansi Hegde", year: "SE", batch: "B3", adm: "CAP", mentor: "Ms. Priyanka Patil", cgpa: 8.52, att: 86.7, bl: 0, profile: "booksmart" },
  ];

  const createdStudents: Array<{ id: string; pid: string; year: string; profile: string; name: string }> = [];
  for (const s of studentSeeds) {
    const emailName = s.name.toLowerCase().replace(/[^a-z]/g, ".");
    const st = await prisma.student.create({
      data: {
        pid: s.pid,
        rollNo: s.rollNo,
        name: s.name,
        email: `${emailName}.${s.pid}@student.sfit.ac.in`,
        year: s.year,
        division: "A",
        batch: s.batch,
        admissionType: s.adm,
        mentorName: s.mentor,
        cgpa: s.cgpa,
        attendancePct: s.att,
        backlogCount: s.bl,
      },
    });
    createdStudents.push({ id: st.id, pid: st.pid, year: st.year, profile: s.profile, name: st.name });
  }

  // 6. Seed Student Activities (rich mix across APPROVED, PENDING, NEEDS_FIX, REJECTED)
  const domains = ["GenAI", "Computer Vision", "NLP", "Data Analytics", "MLOps", "IoT & Edge", "Core AI"];
  const actTemplates = [
    {
      subType: "Peer-Reviewed Publication",
      level: "Scopus / IEEE / Springer",
      mult: 1.5,
      title: "Lightweight ViT for Retinal Screening on Edge GPUs",
      org: "IEEE ICACCS 2026",
      domain: "Computer Vision",
    },
    {
      subType: "Paper Presentation (Conference)",
      level: "National",
      mult: 1.5,
      title: "RAG Evaluation Benchmarks for Regional Marathi QA",
      org: "NCETET Mumbai",
      domain: "NLP",
    },
    {
      subType: "Patent / Copyright",
      level: "Published",
      mult: 1.5,
      title: "Smart Traffic Signal Adaptive Timing Controller",
      org: "Indian Patent Office",
      domain: "IoT & Edge",
    },
    {
      subType: "Hackathon / AI Competition",
      level: "Top 3 Winner",
      mult: 2.5,
      title: "MOSAIC 2026 AI Health Triage Track",
      org: "SFIT Mumbai",
      domain: "GenAI",
    },
    {
      subType: "Hackathon / AI Competition",
      level: "National Winner (SIH)",
      mult: 3.0,
      title: "Smart India Hackathon 2026 — Disaster Routing",
      org: "MoE Innovation Cell",
      domain: "Data Analytics",
    },
    {
      subType: "Hackathon / AI Competition",
      level: "Finalist",
      mult: 1.5,
      title: "Mumbai Hacks FinTech Fraud Guard",
      org: "TEAM Mumbai",
      domain: "MLOps",
    },
    {
      subType: "NPTEL / SWAYAM / Pro Cert",
      level: "Gold / Top 5%",
      mult: 1.6,
      title: "NPTEL Deep Learning (IIT Ropar)",
      org: "NPTEL / SWAYAM",
      domain: "Core AI",
    },
    {
      subType: "NPTEL / SWAYAM / Pro Cert",
      level: "Pro Cloud / AI Cert",
      mult: 1.5,
      title: "AWS Certified Machine Learning Specialty",
      org: "AWS Training",
      domain: "MLOps",
    },
    {
      subType: "NPTEL / SWAYAM / Pro Cert",
      level: "Elite / Silver",
      mult: 1.3,
      title: "NPTEL Introduction to Machine Learning",
      org: "NPTEL / SWAYAM",
      domain: "Core AI",
    },
    {
      subType: "Technical Workshop / Bootcamp",
      level: "2 to 5 Days",
      mult: 1.5,
      title: "Hands-on Agentic AI & LangGraph Bootcamp",
      org: "SFIT AIML & GDG",
      domain: "GenAI",
    },
    {
      subType: "Technical Workshop / Bootcamp",
      level: "Half to 1 Day",
      mult: 1.0,
      title: "Power BI Executive Dashboards Seminar",
      org: "SFIT AIML Dept",
      domain: "Data Analytics",
    },
    {
      subType: "Guest Lecture / Webinar / Quiz",
      level: "Attended",
      mult: 1.0,
      title: "NDLI Club AI Ethics & Governance Quiz",
      org: "SFIT NDLI Club",
      domain: "Core AI",
    },
    {
      subType: "Club / MOSAIC / NDLI / NSS",
      level: "Core Lead / President",
      mult: 2.0,
      title: "AIML Technical Chapter — Events Head",
      org: "SFIT Student Council",
      domain: "Core AI",
    },
    {
      subType: "Club / MOSAIC / NDLI / NSS",
      level: "Coordinator",
      mult: 1.5,
      title: "MOSAIC 2026 Hackathon Hospitality Coordinator",
      org: "SFIT MOSAIC",
      domain: "Core AI",
    },
    {
      subType: "Merged PR / Kaggle / Deployed App",
      level: "Bronze / Silver",
      mult: 1.5,
      title: "Kaggle Playground Series Tabular Ensemble",
      org: "Kaggle",
      domain: "Data Analytics",
    },
    {
      subType: "Inter-Collegiate / State / National",
      level: "University / State",
      mult: 1.5,
      title: "MU Inter-Collegiate Chess Championship",
      org: "University of Mumbai",
      domain: "Core AI",
    },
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

  for (let i = 0; i < createdStudents.length; i++) {
    const st = createdStudents[i];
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
      await addAct(st, 13, prevTerm.id, 140, "APPROVED", "MANUAL", "", sayali.id, "Committee sign-off");
      // Demonstrate webinar cap! One student gets extra webinars
      await addAct(st, 10, activeTerm.id, 19, "APPROVED", "GOOGLE_FORM", "", sayali.id, "OK");
    } else if (st.profile === "booksmart") {
      // High CGPA, low co-curricular (triggers "Book-Smart Push" quadrant!)
      await addAct(st, 10, activeTerm.id, 30, "APPROVED", "GOOGLE_FORM", "", jessica.id, "Valid seminar cert");
      await addAct(st, 11, activeTerm.id, 14, "APPROVED", "CSV_IMPORT", "", sayali.id, "OK");
    } else if (st.profile === "moderate") {
      await addAct(st, 8, activeTerm.id, 42, "APPROVED", "CSV_IMPORT", "", jessica.id, "Verified");
      await addAct(st, 10, prevTerm.id, 135, "APPROVED", "GOOGLE_FORM", "", sayali.id, "Valid");
      await addAct(st, 15, activeTerm.id, 20, "APPROVED", "GOOGLE_FORM", "", sayali.id, "Sports officer signed");
    }
    // Note: "zero" profile gets NO approved activities (shows up in Zero-Activity Nudge list!)
  }

  // Add Pending queue items for live HoD demo
  await addAct(createdStudents[0], 2, activeTerm.id, 4, "PENDING", "GOOGLE_FORM", "Filing #2");
  await addAct(createdStudents[2], 7, activeTerm.id, 3, "PENDING", "GOOGLE_FORM", "Oct Cohort");
  await addAct(createdStudents[5], 3, activeTerm.id, 2, "PENDING", "GOOGLE_FORM", "AI Track");
  await addAct(createdStudents[12], 1, activeTerm.id, 5, "PENDING", "GOOGLE_FORM", "NLP Track");
  await addAct(createdStudents[13], 14, activeTerm.id, 6, "PENDING", "GOOGLE_FORM", "v2 Ensemble");
  await addAct(createdStudents[16], 0, activeTerm.id, 1, "PENDING", "GOOGLE_FORM", "Draft Camera-Ready");
  await addAct(createdStudents[24], 9, activeTerm.id, 2, "PENDING", "GOOGLE_FORM", "Weekend Batch");
  await addAct(createdStudents[28], 5, activeTerm.id, 3, "PENDING", "GOOGLE_FORM", "Mumbai Final");
  await addAct(createdStudents[33], 6, activeTerm.id, 1, "PENDING", "GOOGLE_FORM", "Autumn Exam");
  // Add Needs Fix & Rejected items
  await addAct(createdStudents[6], 10, activeTerm.id, 7, "NEEDS_FIX", "GOOGLE_FORM", "Missing Date", jessica.id, "Certificate PDF cropped — please upload full page with issuer seal.");
  await addAct(createdStudents[10], 8, activeTerm.id, 9, "NEEDS_FIX", "GOOGLE_FORM", "No Cert ID", sayali.id, "Missing NPTEL QR/verification link.");
  await addAct(createdStudents[19], 11, activeTerm.id, 11, "REJECTED", "GOOGLE_FORM", "Duplicate Entry", sayali.id, "Already counted under Sept NDLI event.");

  // 7. HoD Semester Tasks (with realistic mix including overdue alerts)
  const taskSeeds = [
    { title: "Collect Defaulter List #2 & dispatch parent notices", category: "Academic", owner: priyanka.id, due: -3, priority: "HIGH", status: "IN_PROGRESS", note: "BE & TE pending clerk dispatch", meeting: "Dept Review #4" },
    { title: "Verify 9 pending Google Form activity proofs before PAC", category: "Accreditation", owner: sayali.id, due: -2, priority: "HIGH", status: "AWAITING_REVIEW", note: "Link straight to Verification Queue", meeting: "PAC Prep" },
    { title: "Renew Lab-320 GPU Workstation AMC quotation", category: "Infrastructure", owner: labAsst.id, due: -1, priority: "HIGH", status: "BLOCKED", note: "Waiting on vendor revised GST quote", meeting: "Monthly Infra Sync" },
    { title: "Finalize Board of Studies (BoS) agenda & external invitees", category: "Committee", owner: hod.id, due: 4, priority: "HIGH", status: "IN_PROGRESS", note: "Draft syllabus edits attached", meeting: "BoS 2026-27" },
    { title: "Compile NBA Criterion 4 placement & higher-studies proofs", category: "Accreditation", owner: jessica.id, due: 8, priority: "HIGH", status: "IN_PROGRESS", note: "Missing 4 offer letter PDFs", meeting: "IQAC Kickoff" },
    { title: "Conduct BE Major Project Review 2 (Working Model)", category: "Academic", owner: amol.id, due: 11, priority: "HIGH", status: "NOT_STARTED", note: "Rubric sheet finalized", meeting: "Project Sync" },
    { title: "Submit Parent-Teacher Meeting (PTM) summary & ATR", category: "Academic", owner: priyanka.id, due: 6, priority: "MEDIUM", status: "IN_PROGRESS", note: "84% parent attendance recorded", meeting: "PTM Odd 26" },
    { title: "Lock MOSAIC 2026 AIML hackathon budget & lab slots", category: "Event", owner: sayali.id, due: 14, priority: "MEDIUM", status: "AWAITING_REVIEW", note: "Needs HoD sign on ₹38,000 estimate", meeting: "Student Chapter Meet" },
    { title: "Issue pending internship NOCs for winter cohort", category: "T&P", owner: clerk.id, due: 3, priority: "MEDIUM", status: "IN_PROGRESS", note: "2 letters awaiting final stamp", meeting: "" },
    { title: "Audit Smart Classroom-322 projector & mic before guest talk", category: "Infrastructure", owner: labAsst.id, due: 5, priority: "MEDIUM", status: "DONE", note: "HDMI switcher replaced", meeting: "" },
    { title: "Run DAB Alumni/Employer curriculum feedback survey", category: "Committee", owner: hod.id, due: 18, priority: "MEDIUM", status: "NOT_STARTED", note: "12 industry contacts shortlisted", meeting: "DAB Annual" },
    { title: "Archive Even 2025-26 Digital Course Files (IQAC Check)", category: "Accreditation", owner: priyanka.id, due: -8, priority: "HIGH", status: "DONE", note: "All 12 course files signed off", meeting: "IQAC Audit" },
    { title: "Mentor nudge emails to 6 zero-activity students", category: "Academic", owner: sayali.id, due: 2, priority: "HIGH", status: "NOT_STARTED", note: "Pull list from Analytics Dashboard", meeting: "Mentor Sync" },
    { title: "Publish Dept Newsletter draft for Odd 2026-27", category: "Event", owner: jessica.id, due: 24, priority: "LOW", status: "NOT_STARTED", note: "Waiting on SIH photos", meeting: "" },
    { title: "Update Lab-321 Python/CUDA container image for practicals", category: "Infrastructure", owner: labAsst.id, due: -6, priority: "MEDIUM", status: "DONE", note: "Tested with PyTorch 2.x", meeting: "" },
    { title: "Reconcile Dept Petty Cash & Workshop honorarium bills", category: "Admin", owner: clerk.id, due: 10, priority: "MEDIUM", status: "IN_PROGRESS", note: "2 bills awaiting faculty signature", meeting: "Accounts Review" },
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

  // 8. Student Outcomes (Projects, Internships, Placements, Higher Studies)
  const outcomeSeeds = [
    { idx: 0, type: "PLACEMENT", title: "ML Engineer", org: "JPMorgan Chase", domain: "GenAI", status: "OFFERED", val: "17.5 LPA", proof: "https://drive.google.com/file/d/DEMO_OFFER_1/view", ver: true, guide: "" },
    { idx: 1, type: "PLACEMENT", title: "Data Scientist Analyst", org: "TCS Research", domain: "NLP", status: "OFFERED", val: "9.0 LPA", proof: "https://drive.google.com/file/d/DEMO_OFFER_2/view", ver: true, guide: "" },
    { idx: 2, type: "HIGHER_STUDIES", title: "MS in Artificial Intelligence", org: "TU Delft (Admit)", domain: "Core AI", status: "ADMITTED", val: "GATE/IELTS Verified", proof: "https://drive.google.com/file/d/DEMO_ADMIT_3/view", ver: true, guide: "" },
    { idx: 7, type: "PLACEMENT", title: "AI Solutions Associate", org: "Deloitte USI", domain: "Data Analytics", status: "OFFERED", val: "8.2 LPA", proof: "https://drive.google.com/file/d/DEMO_OFFER_8/view", ver: true, guide: "" },
    { idx: 11, type: "PLACEMENT", title: "Computer Vision Intern -> PPO", org: "NVIDIA Partner Lab", domain: "Computer Vision", status: "OFFERED", val: "14.0 LPA", proof: "", ver: false, guide: "" },
    { idx: 5, type: "INTERNSHIP", title: "NLP Summer Intern", org: "Quantiphi Mumbai", domain: "NLP", status: "COMPLETED", val: "₹25,000/mo", proof: "https://drive.google.com/file/d/DEMO_INT_5/view", ver: true, guide: "Ms. Jessica Falcao" },
    { idx: 12, type: "INTERNSHIP", title: "GenAI Engineering Intern", org: "LTIMindtree", domain: "GenAI", status: "NOC_ISSUED", val: "₹18,000/mo", proof: "", ver: false, guide: "Ms. Jessica Falcao" },
    { idx: 16, type: "INTERNSHIP", title: "Data Pipeline Intern", org: "Fractal Analytics", domain: "MLOps", status: "ONGOING", val: "₹20,000/mo", proof: "https://drive.google.com/file/d/DEMO_INT_16/view", ver: true, guide: "Ms. Sayali Machado" },
    { idx: 0, type: "PROJECT", title: "Edge-Optimized Diabetic Retinopathy Screening", org: "BE Major Project", domain: "Computer Vision", status: "ONGOING", val: "Review 2 Due", proof: "https://github.com/sfit-aiml-demo/retina-vit", ver: true, guide: "Mr. Amol Lachake" },
    { idx: 4, type: "PROJECT", title: "Marathi Clinical Note Summarizer (SLM)", org: "BE Major Project", domain: "NLP", status: "ONGOING", val: "Review 2 Due", proof: "https://github.com/sfit-aiml-demo/marathi-slm", ver: true, guide: "Prof. (Dr.) Joanne Gomes" },
    { idx: 13, type: "PROJECT", title: "Real-Time Traffic Anomaly Detector", org: "TE Mini Project", domain: "IoT & Edge", status: "COMPLETED", val: "9.2 / 10", proof: "https://github.com/sfit-aiml-demo/traffic-edge", ver: true, guide: "Ms. Priyanka Patil" },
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

  // 9. Lab Assets & Maintenance Snapshot (SFIT AIML rooms)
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

  // 10. Initial Audit Logs
  await prisma.auditLog.createMany({
    data: [
      {
        actorName: hod.name,
        actorRole: "HOD",
        action: "TERM_ACTIVATED",
        entityType: "AcademicTerm",
        entityId: activeTerm.id,
        summary: "Activated Odd 2026-27 term with baseline extracurricular rubric (v1.0).",
        createdAt: daysOffset(-15),
      },
      {
        actorName: sayali.name,
        actorRole: "FACULTY",
        action: "CSV_IMPORT",
        entityType: "StudentActivity",
        entityId: "batch-nptel-oct",
        summary: "Imported 14 NPTEL/Workshop rows from @sfit.ac.in Google Form CSV.",
        createdAt: daysOffset(-5),
      },
      {
        actorName: amol.name,
        actorRole: "FACULTY",
        action: "ACTIVITY_APPROVED",
        entityType: "StudentActivity",
        entityId: "ieee-2026",
        summary: "Verified IEEE Scopus publication proof for BE Star cohort (30 pts applied).",
        createdAt: daysOffset(-3),
      },
      {
        actorName: labAsst.name,
        actorRole: "LAB_ASST",
        action: "TICKET_OPENED",
        entityType: "LabAsset",
        entityId: "SFIT-AIML-GPU-02",
        summary: "Logged maintenance ticket #418 for Lab-320 GPU Workstation Node 2.",
        createdAt: daysOffset(-1),
      },
    ],
  });

  console.log(`Seed complete: ${createdStudents.length} students, ${rubricDefs.length} rubric rules, ${actSeq} activities, ${taskSeeds.length} tasks, ${outcomeSeeds.length} outcomes, ${assetSeeds.length} assets.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
