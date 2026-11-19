export type MilestoneCategory = 'scan' | 'lab' | 'vaccine';
export type MilestoneStatus = 'completed' | 'upcoming' | 'scheduled';

export interface ClinicalMilestone {
  id: string;
  title: string;
  period: string;
  category: MilestoneCategory;
  categoryLabel: string;
  status: MilestoneStatus;
  date: string;
  facility?: string;
  prepTip: string;
  details: string;
  weekStart: number;
  weekEnd: number;
}

export const CLINICAL_MILESTONES: ClinicalMilestone[] = [
  // --- Ultrasounds & Scans ---
  {
    id: 'dating',
    title: 'Dating & Viability Scan',
    period: 'Wk 7–9',
    category: 'scan',
    categoryLabel: 'Ultrasound',
    status: 'completed',
    date: 'Typical Window: Wk 7–9',
    facility: 'Your OB-GYN / Prenatal Clinic',
    prepTip: 'Full bladder may be helpful for early abdominal view; confirm with your clinic.',
    details: 'General first-trimester ultrasound used to check gestational age and estimated due date.',
    weekStart: 7,
    weekEnd: 9,
  },
  {
    id: 'nt',
    title: 'NT Scan & First-Trimester Screen',
    period: 'Wk 11–13',
    category: 'scan',
    categoryLabel: 'Ultrasound & Screen',
    status: 'completed',
    date: 'Typical Window: Wk 11–13',
    facility: 'Your OB-GYN / Prenatal Clinic',
    prepTip: 'Fasting is typically not required; stay comfortably hydrated.',
    details: 'Optional routine first-trimester screening discussed with your obstetrician.',
    weekStart: 11,
    weekEnd: 13,
  },
  {
    id: 'tiffa',
    title: 'Mid-Pregnancy Anomaly Ultrasound',
    period: 'Wk 18–20',
    category: 'scan',
    categoryLabel: 'Anatomy Scan',
    status: 'upcoming',
    date: 'Typical Window: Wk 18–20',
    facility: 'Your OB-GYN / Prenatal Clinic',
    prepTip: 'Follow your clinic’s hydration guidance prior to the scan.',
    details: 'Routine mid-trimester ultrasound to check overall fetal growth and development.',
    weekStart: 18,
    weekEnd: 20,
  },
  {
    id: 'ogtt_scan',
    title: 'Growth Check & Glucose Screen (OGTT)',
    period: 'Wk 24–28',
    category: 'scan',
    categoryLabel: 'Growth & Metabolic',
    status: 'scheduled',
    date: 'Typical Window: Wk 24–28',
    facility: 'Your OB-GYN / Prenatal Clinic',
    prepTip: 'Confirm fasting instructions ahead of your glucose screening with your clinic.',
    details: 'Routine gestational diabetes check and second-to-third trimester growth review.',
    weekStart: 24,
    weekEnd: 28,
  },
  {
    id: 'doppler',
    title: 'Third-Trimester Growth Checkup',
    period: 'Wk 32',
    category: 'scan',
    categoryLabel: 'Third Trimester',
    status: 'scheduled',
    date: 'Typical Window: Wk 30–34',
    facility: 'Your OB-GYN / Prenatal Clinic',
    prepTip: 'Bring your pregnancy journal questions and movement logs.',
    details: 'Routine antenatal visit monitoring fetal position, growth, and maternal comfort.',
    weekStart: 32,
    weekEnd: 32,
  },
  {
    id: 'nst_scan',
    title: 'Late-Trimester Wellbeing Review',
    period: 'Wk 36–38',
    category: 'scan',
    categoryLabel: 'Fetal Wellbeing',
    status: 'scheduled',
    date: 'Typical Window: Wk 36–38',
    facility: 'Your OB-GYN / Prenatal Clinic',
    prepTip: 'Ask your obstetrician about birth preferences and hospital arrival signs.',
    details: 'Weekly checkups to confirm fetal position, readiness, and delivery planning.',
    weekStart: 36,
    weekEnd: 38,
  },

  // --- Maternal Screenings & Lab Tests ---
  {
    id: 'baseline_blood',
    title: 'First Trimester Baseline Panel',
    period: 'Wk 8–10',
    category: 'lab',
    categoryLabel: 'Routine Bloodwork',
    status: 'completed',
    date: 'Typical Window: Wk 8–10',
    facility: 'Your Prenatal Lab / Clinic',
    prepTip: 'Follow your doctor’s guidance on morning lab timing.',
    details: 'Standard early pregnancy blood group, hemoglobin, and general health panel ordered by your clinician.',
    weekStart: 8,
    weekEnd: 10,
  },
  {
    id: 'quad_marker',
    title: 'Second Trimester Maternal Screen',
    period: 'Wk 15–20',
    category: 'lab',
    categoryLabel: 'Routine Screen',
    status: 'completed',
    date: 'Typical Window: Wk 15–20',
    facility: 'Your Prenatal Lab / Clinic',
    prepTip: 'Bring your early dating scan summary if requested.',
    details: 'Optional screening tests your obstetrician may discuss based on your timeline.',
    weekStart: 15,
    weekEnd: 20,
  },
  {
    id: 'ogtt_lab',
    title: 'Glucose Tolerance Screen (OGTT)',
    period: 'Wk 24–28',
    category: 'lab',
    categoryLabel: 'Metabolic Check',
    status: 'scheduled',
    date: 'Typical Window: Wk 24–28',
    facility: 'Your Prenatal Lab / Clinic',
    prepTip: 'Confirm whether your provider recommends a non-fasting or fasting screen.',
    details: 'Routine screening for blood sugar balance during mid-pregnancy.',
    weekStart: 24,
    weekEnd: 28,
  },
  {
    id: 'gbs_swab',
    title: 'Group B Strep (GBS) Check',
    period: 'Wk 35–37',
    category: 'lab',
    categoryLabel: 'Late-Trimester Screen',
    status: 'scheduled',
    date: 'Typical Window: Wk 35–37',
    facility: 'Your OB-GYN / Prenatal Clinic',
    prepTip: 'Quick routine check performed during a late-pregnancy clinic visit.',
    details: 'Routine screening advised by many obstetricians prior to delivery.',
    weekStart: 35,
    weekEnd: 37,
  },

  // --- Prenatal Vaccinations ---
  {
    id: 'tt1',
    title: 'Maternal Immunization Discussion 1 (Td/TT)',
    period: 'Wk 16–20',
    category: 'vaccine',
    categoryLabel: 'Immunization',
    status: 'completed',
    date: 'Typical Window: Wk 16–20',
    facility: 'Your OB-GYN / Prenatal Clinic',
    prepTip: 'Ask your doctor which routine immunizations apply to your region.',
    details: 'Discuss recommended maternal immunizations per your country’s antenatal schedule.',
    weekStart: 16,
    weekEnd: 20,
  },
  {
    id: 'tt2',
    title: 'Follow-up Immunization Window (Td/TT)',
    period: 'Wk 20–24',
    category: 'vaccine',
    categoryLabel: 'Immunization',
    status: 'upcoming',
    date: 'Typical Window: Wk 20–24',
    facility: 'Your OB-GYN / Prenatal Clinic',
    prepTip: 'Scheduled at your doctor’s discretion (often ~4 weeks after initial dose).',
    details: 'Confirm booster timing with your obstetrician or midwife.',
    weekStart: 20,
    weekEnd: 24,
  },
  {
    id: 'tdap',
    title: 'Tdap Pertussis Vaccination Window',
    period: 'Wk 27–36',
    category: 'vaccine',
    categoryLabel: 'Immunization',
    status: 'scheduled',
    date: 'Typical Window: Wk 27–36',
    facility: 'Your OB-GYN / Prenatal Clinic',
    prepTip: 'Recommended between 27 and 36 weeks per ACOG & NHS guidance.',
    details: 'Helps pass protective antibodies for your newborn’s early weeks; ask your provider.',
    weekStart: 27,
    weekEnd: 36,
  },
  {
    id: 'flu',
    title: 'Seasonal Flu Vaccination Check',
    period: 'Any Trimester',
    category: 'vaccine',
    categoryLabel: 'Immunization',
    status: 'completed',
    date: 'Seasonal • Confirm with Doctor',
    facility: 'Your OB-GYN / Prenatal Clinic',
    prepTip: 'Discuss seasonal flu vaccination timing with your healthcare provider.',
    details: 'Standard seasonal protection discussed during antenatal care.',
    weekStart: 1,
    weekEnd: 40,
  },
];

export interface UpcomingMilestoneInfo {
  title: string;
  period: string;
  daysAway: string;
  date: string;
  prep: string;
  desc: string;
  category: MilestoneCategory;
  categoryLabel: string;
  facility: string;
}

/**
 * Derives an educational pregnancy milestone guide based on current gestational week.
 * Always encourage users to schedule exact dates with their obstetrician/midwife.
 */
export function getAuthoritativeNextMilestone(currentWeek: number): UpcomingMilestoneInfo {
  if (currentWeek <= 13) {
    return {
      title: 'NT Scan & Early Screening Guide',
      period: 'Wk 11–13',
      daysAway: 'First Trimester',
      date: 'Schedule with your OB-GYN (Wk 11–13)',
      prep: 'Ask your doctor about routine early scan and lab timing.',
      desc: 'General first-trimester milestone window.',
      category: 'scan',
      categoryLabel: 'Ultrasound & Screen',
      facility: 'Your OB-GYN / Prenatal Clinic',
    };
  } else if (currentWeek <= 22) {
    return {
      title: 'Mid-Pregnancy Anomaly Ultrasound Guide',
      period: 'Wk 18–20',
      daysAway: 'Second Trimester',
      date: 'Schedule with your OB-GYN (Wk 18–20)',
      prep: 'Confirm hydration guidance and appointment time with your clinic.',
      desc: 'Standard mid-trimester ultrasound window.',
      category: 'scan',
      categoryLabel: 'Anatomy Scan',
      facility: 'Your OB-GYN / Prenatal Clinic',
    };
  } else if (currentWeek <= 28) {
    return {
      title: 'Growth Check & Glucose Screen Guide',
      period: 'Wk 24–28',
      daysAway: 'Second Trimester',
      date: 'Schedule with your OB-GYN (Wk 24–28)',
      prep: 'Ask your doctor whether fasting is required before your glucose screen.',
      desc: 'Routine mid-to-late pregnancy screening window.',
      category: 'scan',
      categoryLabel: 'Growth & Metabolic',
      facility: 'Your OB-GYN / Prenatal Clinic',
    };
  } else if (currentWeek <= 34) {
    return {
      title: 'Third-Trimester Growth & Tdap Guide',
      period: 'Wk 28–34',
      daysAway: 'Third Trimester',
      date: 'Schedule with your OB-GYN (Wk 28–34)',
      prep: 'Bring your movement logs and questions for your obstetrician.',
      desc: 'Routine third-trimester growth and immunization review.',
      category: 'scan',
      categoryLabel: 'Third Trimester',
      facility: 'Your OB-GYN / Prenatal Clinic',
    };
  } else {
    return {
      title: 'Late-Trimester Checkup & Birth Prep',
      period: 'Wk 36–40',
      daysAway: 'Final Stretch',
      date: 'Schedule weekly visits with your OB-GYN',
      prep: 'Review hospital arrival signs and your birth preferences with your care team.',
      desc: 'Late-trimester wellbeing check & delivery planning.',
      category: 'scan',
      categoryLabel: 'Fetal Wellbeing',
      facility: 'Your OB-GYN / Prenatal Clinic',
    };
  }
}
