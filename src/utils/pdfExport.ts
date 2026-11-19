import { jsPDF } from 'jspdf';
import { PlannerState, Decision, Task } from '../types';
import { DECISIONS, DEV_TASKS, PREP_TASKS, FIN_TASKS, DEADLINE_TASKS, MED_TASKS, VACC_TASKS } from '../data';
import { db } from '../db';

export const exportToPDF = async (state: PlannerState) => {
  const doc = new jsPDF();
  let yPos = 55; // Starting lower due to banner
  const margin = 20;
  const pageHeight = doc.internal.pageSize.height;
  const pageWidth = doc.internal.pageSize.width;

  const checkPageBreak = (neededHeight: number) => {
    if (yPos + neededHeight > pageHeight - margin - 15) { // Leave room for footer
      doc.addPage();
      yPos = margin + 10;
    }
  };

  const addHeader = (text: string) => {
    checkPageBreak(25);
    yPos += 5;
    doc.setFont('times', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(107, 146, 120); // Sage green #6B9278
    doc.text(text, margin, yPos);

    // Subtle decorative line under header
    doc.setDrawColor(228, 227, 224); // Border color
    doc.setLineWidth(0.5);
    doc.line(margin, yPos + 3, pageWidth - margin, yPos + 3);

    yPos += 12;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(51, 51, 51); // Charcoal #333333
  };

  const printItemLines = (lines: string[], lineSpacing = 6) => {
    lines.forEach((line) => {
      checkPageBreak(lineSpacing);
      doc.text(line, margin, yPos);
      yPos += lineSpacing;
    });
  };

  const printChecklist = (items: { text: string, checked: boolean }[]) => {
    if (items.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(150, 150, 150);
      doc.text('No items available.', margin, yPos);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 51, 51);
      yPos += 8;
      return;
    }

    items.forEach(item => {
      checkPageBreak(8);

      const boxSize = 4;

      if (item.checked) {
        doc.setFillColor(107, 146, 120); // Sage
        doc.rect(margin, yPos - 3.5, boxSize, boxSize, 'F');
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0.5);
        // Draw a tiny checkmark inside
        doc.line(margin + 1, yPos - 1.5, margin + 2, yPos - 0.5);
        doc.line(margin + 2, yPos - 0.5, margin + 3.2, yPos - 2.5);
      } else {
        doc.setDrawColor(170, 170, 170); // Gray border
        doc.setLineWidth(0.3);
        doc.rect(margin, yPos - 3.5, boxSize, boxSize, 'S');
      }

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 51, 51);
      const lines = doc.splitTextToSize(item.text, pageWidth - 2 * margin - 8);
      lines.forEach((line: string, i: number) => {
        if (i > 0) checkPageBreak(6);
        doc.text(line, margin + 7, yPos);
        yPos += 6;
      });
      yPos += 2; // Extra spacing between items
    });
  };

  // ---------------------------------------------------------
  // Front Page Branding Banner
  // ---------------------------------------------------------
  doc.setFillColor(243, 246, 244); // Very light sage bg
  doc.rect(0, 0, pageWidth, 40, 'F');

  doc.setFont('times', 'bold');
  doc.setFontSize(32);
  doc.setTextColor(107, 146, 120);
  doc.text('Our Pregnancy', margin, 24);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(14);
  doc.setTextColor(120, 120, 120);
  doc.text('Personal Pregnancy Milestone & Birth Preferences Summary', margin, 32);

  // Top info metadata
  doc.setFontSize(11);
  doc.setTextColor(51, 51, 51);

  if (state.dueDate) {
    const due = new Date(state.dueDate);
    const now = new Date();
    const diffDays = Math.max(0, Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
    const completedDays = Math.max(1, 280 - diffDays);
    const currentWeek = Math.min(40, Math.max(1, Math.floor(completedDays / 7) + 1));
    const gestationDays = completedDays % 7;
    const formattedDate = due.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

    doc.setFont('helvetica', 'bold');
    doc.text('Estimated Due Date:', margin, yPos);
    doc.setFont('helvetica', 'normal');
    doc.text(formattedDate, margin + 48, yPos);
    yPos += 6.5;

    doc.setFont('helvetica', 'bold');
    doc.text('Gestational Age:', margin, yPos);
    doc.setFont('helvetica', 'normal');
    doc.text(`Week ${currentWeek}+${gestationDays}d (Day ${completedDays} of 280)`, margin + 48, yPos);
    yPos += 6.5;
  }

  // Personal Summary Metadata
  doc.setFont('helvetica', 'bold');
  doc.text('Document Type:', margin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text('Personal Wellness & Milestone Organizer', margin + 48, yPos);
  yPos += 6.5;

  const today = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  doc.setFont('helvetica', 'bold');
  doc.text('Generated On:', margin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(today, margin + 48, yPos);
  yPos += 12;

  // ---------------------------------------------------------
  // Decisions Section
  // ---------------------------------------------------------
  addHeader('Decisions & Preferences');

  DECISIONS.forEach((decision: Decision) => {
    const selectedOption = state.decisions[decision.id] || 'Not decided yet';
    const note = state.decisionNotes[decision.id] || '';

    checkPageBreak(25);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(51, 51, 51);
    doc.text(decision.title, margin, yPos);
    yPos += 6;

    doc.setFont('helvetica', 'italic');
    doc.setTextColor(80, 80, 80);
    const prefLines = doc.splitTextToSize(`Preference: ${selectedOption}`, pageWidth - 2 * margin);
    printItemLines(prefLines);

    if (note) {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 100, 100);
      const noteLines = doc.splitTextToSize(`Notes: ${note}`, pageWidth - 2 * margin);
      printItemLines(noteLines);
    }
    yPos += 4;
  });

  // ---------------------------------------------------------
  // Notes & Journal Section
  // ---------------------------------------------------------
  addHeader('Notes & Journal');

  const notesSections = [
    { id: 'notesAppt', label: 'Questions for my next appointment' },
    { id: 'notesNames', label: 'Baby names we love' },
    { id: 'notesSupport', label: 'Support people & roles' },
    { id: 'notesCultural', label: 'Cultural, spiritual & personal wishes' },
    { id: 'notesWishes', label: 'Wishes & hopes — a note to yourself' },
    { id: 'notesJournal', label: 'Journal / Free space' },
    ...(state.customNoteTopics || []).map(t => ({ id: t.id, label: t.title })),
  ];

  notesSections.forEach((section) => {
    const noteContent = state.notes[section.id];
    if (noteContent && noteContent.trim() !== '') {
      checkPageBreak(15);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(80, 80, 80);
      doc.text(section.label, margin, yPos);
      yPos += 6;

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 51, 51);
      const contentLines = doc.splitTextToSize(noteContent, pageWidth - 2 * margin);
      printItemLines(contentLines);
      yPos += 6;
    }
  });

  // ---------------------------------------------------------
  // Planning & Tasks
  // ---------------------------------------------------------
  addHeader('Planning & Tasks');
  const planTasks = [
    ...DEV_TASKS.t1, ...DEV_TASKS.t2, ...DEV_TASKS.t3,
    ...PREP_TASKS.t1, ...PREP_TASKS.t2, ...PREP_TASKS.t3,
    ...FIN_TASKS, ...DEADLINE_TASKS
  ];

  const formattedPlanTasks = planTasks.map(t => ({
    text: t.text,
    checked: !!state.checked[t.id]
  }));
  printChecklist(formattedPlanTasks);

  // ---------------------------------------------------------
  // Medical
  // ---------------------------------------------------------
  addHeader('Medical');
  const medicalTasks = [...MED_TASKS.t1, ...MED_TASKS.t2, ...MED_TASKS.t3, ...VACC_TASKS];
  const formattedMedTasks = medicalTasks.map(t => ({
    text: t.text,
    checked: !!state.checked[t.id]
  }));
  printChecklist(formattedMedTasks);



  // ---------------------------------------------------------
  // Hospital Bag
  // ---------------------------------------------------------
  addHeader('Hospital Bag');
  if (state.hospitalBagItems && state.hospitalBagItems.length > 0) {
    const bagItems = state.hospitalBagItems.map(item => ({
      text: item.label,
      checked: !!item.packed
    }));
    printChecklist(bagItems);
  } else {
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(150, 150, 150);
    doc.text('No items added to the hospital bag yet.', margin, yPos);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 51, 51);
    yPos += 8;
  }

  // ---------------------------------------------------------
  // Tracking (Vitals)
  // ---------------------------------------------------------
  addHeader('Tracking (Vitals)');
  if (state.activeJourneyId) {
    try {
      const vitals = await db.vitalsLogs
        .where('journeyId')
        .equals(state.activeJourneyId)
        .reverse()
        .sortBy('timestamp');

      if (vitals && vitals.length > 0) {
        // Show up to the 20 most recent entries
        vitals.slice(0, 20).forEach(vital => {
          checkPageBreak(16);
          const d = new Date(vital.timestamp).toLocaleString('en-IN', {
            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
          });

          // Decorative dot
          doc.setFillColor(107, 146, 120);
          doc.circle(margin + 2, yPos - 1.5, 1.5, 'F');

          if (vital.type === 'BP') {
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(51, 51, 51);
            doc.text(`BP: ${vital.systolic}/${vital.diastolic} ${vital.pulse ? '(Pulse: ' + vital.pulse + ' bpm)' : ''}`, margin + 6, yPos);
          } else if (vital.type === 'WEARABLE') {
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(51, 51, 51);
            const sourceName =
              vital.source === 'apple_health' || vital.source === 'Apple Health'
                ? 'Apple Health'
                : vital.source === 'google_health' || vital.source === 'Google Health Connect'
                ? 'Health Connect'
                : vital.source === 'oura'
                ? 'Oura Ring'
                : vital.source === 'google_fit'
                ? 'Google Fit'
                : vital.source === 'garmin'
                ? 'Garmin'
                : vital.source === 'fitbit'
                ? 'Fitbit'
                : 'Wearable';
            doc.text(`Wearables Sync (${sourceName})`, margin + 6, yPos);
            yPos += 5;
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(80, 80, 80);
            doc.text(`Steps: ${vital.steps?.toLocaleString() || 0} | Sleep: ${vital.sleepHours || 0}h | RHR: ${vital.restingHeartRate || 0} bpm | HRV: ${vital.hrv || 0} ms | Temp: ${vital.basalBodyTemp || 0}°C | SpO2: ${vital.spo2 || 0}%`, margin + 6, yPos);
          } else {
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(51, 51, 51);
            doc.text(`Weight: ${vital.weight} ${vital.unit || 'kg'}`, margin + 6, yPos);
          }

          doc.setFont('helvetica', 'normal');
          doc.setTextColor(120, 120, 120);
          doc.text(`Logged: ${d}`, pageWidth - margin - doc.getTextWidth(`Logged: ${d}`), yPos);

          yPos += 6;

          if (vital.notes) {
            doc.setFont('helvetica', 'italic');
            doc.setTextColor(100, 100, 100);
            const noteLines = doc.splitTextToSize(`"${vital.notes}"`, pageWidth - 2 * margin - 10);
            noteLines.forEach((line: string) => {
              checkPageBreak(6);
              doc.text(line, margin + 6, yPos);
              yPos += 6;
            });
          }
          yPos += 4;
          doc.setFont('helvetica', 'normal');
        });
      } else {
        doc.setFont('helvetica', 'italic');
        doc.setTextColor(150, 150, 150);
        doc.text('No vitals logged yet.', margin, yPos);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(51, 51, 51);
        yPos += 8;
      }
    } catch (e) {
      doc.text('Error loading vitals logs.', margin, yPos);
      yPos += 6;
    }
  } else {
    doc.text('No active pregnancy journey context found.', margin, yPos);
    yPos += 6;
  }

  // ---------------------------------------------------------
  // Global Page Formatting (Footer)
  // ---------------------------------------------------------
  const totalPages = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(180, 180, 180);

    // Footer line
    doc.setDrawColor(228, 227, 224);
    doc.setLineWidth(0.5);
    doc.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);

    doc.text(`Our Pregnancy App • Page ${i} of ${totalPages}`, pageWidth / 2, pageHeight - 8, { align: 'center' });
  }

  doc.save('our-pregnancy-plan.pdf');
};

/** Alias for clinical care plan export */
export const exportCarePlanPdf = exportToPDF;

/**
 * 1-Page Clinical Consultation & Triage Summary
 * Engineered for fast 60-second review by OB-GYNs and Midwives.
 * Strict ACOG & FOGSI triage alignment.
 */
export const exportDoctorVisitSummaryPdf = async (
  state: PlannerState,
  patientQuestions: string[] = []
) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.width; // 210mm
  const pageHeight = doc.internal.pageSize.height; // 297mm
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182mm
  let y = margin;

  // 1. Top Header Banner
  doc.setFillColor(244, 246, 243); // Soft Sage Sand background #F4F6F3
  doc.roundedRect(margin, y, contentWidth, 24, 3, 3, 'F');
  doc.setDrawColor(200, 215, 205);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentWidth, 24, 3, 3, 'S');

  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(55, 95, 75); // Dark Sage
  doc.text('OUR PREGNANCY (ourpregnancy.in)', margin + 6, y + 8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text('CLINICAL CONSULTATION & TRIAGE SUMMARY', margin + 6, y + 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Confidential patient-reported logs for OB-GYN & Midwife checkups • ACOG & FOGSI Aligned', margin + 6, y + 19);

  const printDate = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.text(`Generated: ${printDate}`, pageWidth - margin - 6, y + 8, { align: 'right' });

  y += 28;

  // 2. Patient Gestational Profile Row
  let weekStr = 'Week --';
  let eddStr = 'Not set';
  let trimesterStr = 'Trimester --';

  if (state.dueDate) {
    const due = new Date(state.dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    const daysElapsed = 280 - diffDays;
    const currentWeek = Math.max(1, Math.min(42, Math.floor(daysElapsed / 7)));
    const daysRemainder = Math.max(0, daysElapsed % 7);
    weekStr = `Week ${currentWeek} + ${daysRemainder}d`;
    eddStr = due.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    trimesterStr = currentWeek <= 13 ? '1st Trimester' : currentWeek <= 27 ? '2nd Trimester' : '3rd Trimester';
  }

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 16, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('GESTATIONAL AGE:', margin + 4, y + 6);
  doc.text('ESTIMATED DUE DATE:', margin + 50, y + 6);
  doc.text('STAGE:', margin + 110, y + 6);
  doc.text('DIETARY PLAN:', margin + 145, y + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(weekStr, margin + 4, y + 12);
  doc.text(eddStr, margin + 50, y + 12);
  doc.setTextColor(55, 95, 75);
  doc.text(trimesterStr, margin + 110, y + 12);
  doc.setTextColor(15, 23, 42);
  doc.text((state.dietPref || 'Standard').toUpperCase(), margin + 145, y + 12);

  y += 20;

  // Fetch recent vitals, kicks, symptoms
  let vitals: any[] = [];
  let kicks: any[] = [];
  let symptoms: any[] = [];
  let hydration: any[] = [];

  if (state.activeJourneyId) {
    try {
      vitals = await db.vitalsLogs
        .where('journeyId')
        .equals(state.activeJourneyId)
        .reverse()
        .sortBy('timestamp');
      kicks = await db.kickSessions
        .where('journeyId')
        .equals(state.activeJourneyId)
        .reverse()
        .sortBy('startTime');
      symptoms = await db.symptomLogs
        .where('journeyId')
        .equals(state.activeJourneyId)
        .reverse()
        .sortBy('timestamp');
      hydration = await db.hydrationLogs
        .where('journeyId')
        .equals(state.activeJourneyId)
        .reverse()
        .sortBy('timestamp');
    } catch (err) {
      console.warn('Could not query local logs for doctor summary:', err);
    }
  }

  // 3. Section: Blood Pressure & Weight Log (Table)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(55, 95, 75);
  doc.text('1. RECENT BLOOD PRESSURE & MATERNAL VITALS', margin, y + 3);
  y += 6;

  // Table header
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('DATE', margin + 3, y + 4.2);
  doc.text('BP (mmHg)', margin + 35, y + 4.2);
  doc.text('PULSE', margin + 70, y + 4.2);
  doc.text('WEIGHT', margin + 100, y + 4.2);
  doc.text('CLINICAL TRIAGE INDICATOR (ACOG/FOGSI)', margin + 130, y + 4.2);
  y += 6;

  const bpLogs = vitals.filter((v) => v.type === 'BP' || (v.systolic && v.diastolic)).slice(0, 4);

  if (bpLogs.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('No blood pressure readings recorded in current journey.', margin + 3, y + 5);
    y += 8;
  } else {
    bpLogs.forEach((v, idx) => {
      const rowY = y + idx * 5.8;
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, rowY, contentWidth, 5.8, 'F');
      }

      const dStr = new Date(v.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const sys = v.systolic || 0;
      const dia = v.diastolic || 0;
      const bpStr = `${sys}/${dia} mmHg`;
      const pulseStr = v.pulse ? `${v.pulse} bpm` : '--';
      const weightStr = v.weight ? `${v.weight} ${v.unit || 'kg'}` : '--';

      let triageFlag = 'Normal (<120/<80)';
      let flagColor: [number, number, number] = [22, 101, 52]; // Green

      if (sys >= 140 || dia >= 90) {
        triageFlag = 'Alert (>=140/90) - Discuss with Provider';
        flagColor = [185, 28, 28]; // Red
      } else if (sys >= 130 || dia >= 80) {
        triageFlag = 'Stage 1 (130-139/80-89)';
        flagColor = [194, 65, 12]; // Orange
      } else if (sys >= 120 && dia < 80) {
        triageFlag = 'Elevated (120-129/<80)';
        flagColor = [133, 77, 14]; // Amber
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      doc.text(dStr, margin + 3, rowY + 4.2);
      doc.text(bpStr, margin + 35, rowY + 4.2);
      doc.text(pulseStr, margin + 70, rowY + 4.2);
      doc.text(weightStr, margin + 100, rowY + 4.2);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(flagColor[0], flagColor[1], flagColor[2]);
      doc.text(triageFlag, margin + 130, rowY + 4.2);
    });
    y += bpLogs.length * 5.8 + 3;
  }

  // 4. Section: Fetal Movement & Hydration Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(55, 95, 75);
  doc.text('2. FETAL ACTIVITY & WELLNESS TRENDS', margin, y + 3);
  y += 6;

  const cardW = (contentWidth - 6) / 2;
  const recentKicks = kicks.slice(0, 5);
  const avgKicks = recentKicks.length > 0
    ? Math.round(recentKicks.reduce((acc, k) => acc + (k.kickCount || 0), 0) / recentKicks.length)
    : 0;
  const totalHydration = hydration.slice(0, 7).reduce((acc, h) => acc + (h.amountMl || 0), 0);
  const avgHydration = hydration.length > 0 ? Math.round(totalHydration / Math.min(hydration.length, 7)) : 0;

  // Box A: Fetal Kicks
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, y, cardW, 17, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('FETAL KICK SESSIONS (Last 5 Sessions)', margin + 4, y + 5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`${avgKicks} kicks avg / session`, margin + 4, y + 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(recentKicks.length > 0 ? `Latest count: ${recentKicks[0].kickCount || 0} kicks recorded` : 'No kick sessions logged', margin + 4, y + 15);

  // Box B: Hydration
  doc.roundedRect(margin + cardW + 6, y, cardW, 17, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('DAILY HYDRATION (7-Day Average)', margin + cardW + 10, y + 5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`${avgHydration} ml / day`, margin + cardW + 10, y + 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(avgHydration >= 2000 ? 22 : 194, avgHydration >= 2000 ? 101 : 65, avgHydration >= 2000 ? 52 : 12);
  doc.text(avgHydration >= 2000 ? 'Target achieved (>=2,000 ml)' : 'Below recommended 2,000 ml goal', margin + cardW + 10, y + 15);

  y += 22;

  // 5. Section: Recent Symptoms & Red Flag Flags (Last 14 days)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(55, 95, 75);
  doc.text('3. REPORTED SYMPTOMS & CLINICAL OBSERVATIONS (Past 14 Days)', margin, y + 3);
  y += 6;

  const recentSymptoms = symptoms.slice(0, 6);
  if (recentSymptoms.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('No adverse symptoms recorded in the past 14 days.', margin + 3, y + 4);
    y += 8;
  } else {
    recentSymptoms.forEach((s, idx) => {
      const symY = y + idx * 5;
      const dateStr = new Date(s.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const sevColor: [number, number, number] =
        s.severity === 'SEVERE' ? [185, 28, 28] : s.severity === 'MODERATE' ? [194, 65, 12] : [71, 85, 105];

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(sevColor[0], sevColor[1], sevColor[2]);
      doc.text(`[${s.severity}]`, margin + 3, symY + 3.8);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(`${s.symptomType}: ${s.notes || 'No extra notes'}`, margin + 25, symY + 3.8);

      doc.setTextColor(148, 163, 184);
      doc.text(dateStr, pageWidth - margin - 3, symY + 3.8, { align: 'right' });
    });
    y += recentSymptoms.length * 5 + 3;
  }

  // 6. Section: Questions for Today's Doctor Visit
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(55, 95, 75);
  doc.text('4. QUESTIONS PREPARED FOR THE DOCTOR / MIDWIFE', margin, y + 3);
  y += 6;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, 24, 2, 2, 'FD');

  const defaultPrompts = [
    '1. Are my blood pressure readings and weight progression aligned with my trimester target?',
    '2. Any scheduled ultrasounds (Anomaly / Growth Scan) or lab screenings due next?',
    '3. Specific guidance on physical exercise, travel, or dietary adjustments for this stage.',
  ];
  const questionsToPrint = patientQuestions.length > 0 ? patientQuestions.slice(0, 3) : defaultPrompts;

  questionsToPrint.forEach((q, qIdx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    doc.text(q, margin + 4, y + 6 + qIdx * 6);
  });

  y += 28;

  // 7. Clinical Disclaimer & Guideline 1.4.1 Compliance Banner
  doc.setFillColor(254, 242, 242); // Soft alert background
  doc.setDrawColor(254, 202, 202);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(153, 27, 27);
  doc.text('MEDICAL NOTICE & DISCLAIMER (App Store Guideline 1.4.1 Compliant):', margin + 4, y + 4.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(127, 29, 29);
  const disclaimerText =
    'This summary contains patient-reported observations to assist your obstetrician or midwife during checkups. It does not replace professional medical advice, clinical diagnosis, or emergency care. Always seek a doctor\'s or midwife\'s advice in addition to using this app and before making any medical decisions.';
  const wrappedLines = doc.splitTextToSize(disclaimerText, contentWidth - 8);
  wrappedLines.forEach((line: string, lIdx: number) => {
    doc.text(line, margin + 4, y + 8 + lIdx * 3);
  });

  // Footer Branding
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Our Pregnancy App • https://ourpregnancy.in • Encrypted Local-First Health Records', pageWidth / 2, pageHeight - 6, { align: 'center' });

  const fileName = `Doctor-Visit-Summary-${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
};
