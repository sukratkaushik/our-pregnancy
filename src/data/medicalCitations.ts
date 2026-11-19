export interface MedicalCitation {
  id: string;
  org: 'ACOG' | 'WHO' | 'NHS' | 'RCOG' | 'ICMR-NIN';
  title: string;
  url: string;
}

export type CitationTopic =
  | 'general'
  | 'nutrition'
  | 'fetalMovement'
  | 'labor'
  | 'bloodPressure'
  | 'visits'
  | 'symptoms'
  | 'travel'
  | 'exercise'
  | 'fetalGrowth'
  | 'postpartum'
  | 'mentalHealth';

export const APPLE_MEDICAL_DISCLAIMER =
  'Informational & educational guidance only — not medical advice, diagnosis, or treatment. Always seek a doctor’s or midwife’s advice in addition to using this app and before making any medical decisions.';

export const MEDICAL_CITATIONS: Record<string, MedicalCitation> = {
  acog_pregnancy: {
    id: 'acog_pregnancy',
    org: 'ACOG',
    title: 'Pregnancy Health Guide',
    url: 'https://www.acog.org/womens-health/pregnancy',
  },
  acog_fetal_growth: {
    id: 'acog_fetal_growth',
    org: 'ACOG',
    title: 'How Your Fetus Grows During Pregnancy',
    url: 'https://www.acog.org/womens-health/faqs/how-your-fetus-grows-during-pregnancy',
  },
  acog_labor: {
    id: 'acog_labor',
    org: 'ACOG',
    title: 'How to Tell When Labor Begins',
    url: 'https://www.acog.org/womens-health/faqs/how-to-tell-when-labor-begins',
  },
  acog_tests: {
    id: 'acog_tests',
    org: 'ACOG',
    title: 'Routine Tests During Pregnancy',
    url: 'https://www.acog.org/womens-health/faqs/routine-tests-during-pregnancy',
  },
  acog_bp: {
    id: 'acog_bp',
    org: 'ACOG',
    title: 'Preeclampsia & High Blood Pressure in Pregnancy',
    url: 'https://www.acog.org/womens-health/faqs/preeclampsia-and-high-blood-pressure-during-pregnancy',
  },
  acog_travel: {
    id: 'acog_travel',
    org: 'ACOG',
    title: 'Travel During Pregnancy',
    url: 'https://www.acog.org/womens-health/faqs/travel-during-pregnancy',
  },
  acog_exercise: {
    id: 'acog_exercise',
    org: 'ACOG',
    title: 'Exercise During Pregnancy',
    url: 'https://www.acog.org/womens-health/faqs/exercise-during-pregnancy',
  },
  acog_nausea: {
    id: 'acog_nausea',
    org: 'ACOG',
    title: 'Morning Sickness: Nausea & Vomiting of Pregnancy',
    url: 'https://www.acog.org/womens-health/faqs/morning-sickness-nausea-and-vomiting-of-pregnancy',
  },
  acog_gdm: {
    id: 'acog_gdm',
    org: 'ACOG',
    title: 'Gestational Diabetes',
    url: 'https://www.acog.org/womens-health/faqs/gestational-diabetes',
  },
  acog_monitoring: {
    id: 'acog_monitoring',
    org: 'ACOG',
    title: 'Special Tests for Monitoring Fetal Well-Being',
    url: 'https://www.acog.org/womens-health/faqs/special-tests-for-monitoring-fetal-well-being',
  },
  acog_ppd: {
    id: 'acog_ppd',
    org: 'ACOG',
    title: 'Postpartum Depression FAQ',
    url: 'https://www.acog.org/womens-health/faqs/postpartum-depression',
  },
  nhs_pregnancy: {
    id: 'nhs_pregnancy',
    org: 'NHS',
    title: 'NHS Pregnancy Guide',
    url: 'https://www.nhs.uk/pregnancy/',
  },
  nhs_mental: {
    id: 'nhs_mental',
    org: 'NHS',
    title: 'Mental Health in Pregnancy & After Birth',
    url: 'https://www.nhs.uk/pregnancy/mental-health-in-pregnancy-and-after-the-birth/mental-health/',
  },
  nhs_diet: {
    id: 'nhs_diet',
    org: 'NHS',
    title: 'Have a Healthy Diet in Pregnancy',
    url: 'https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/',
  },
  nhs_foods_avoid: {
    id: 'nhs_foods_avoid',
    org: 'NHS',
    title: 'Foods to Avoid in Pregnancy',
    url: 'https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/',
  },
  nhs_movements: {
    id: 'nhs_movements',
    org: 'NHS',
    title: "Your Baby's Movements in Pregnancy",
    url: 'https://www.nhs.uk/pregnancy/keeping-well/your-babys-movements/',
  },
  nhs_vaccines: {
    id: 'nhs_vaccines',
    org: 'NHS',
    title: 'Vaccinations in Pregnancy',
    url: 'https://www.nhs.uk/pregnancy/keeping-well/vaccinations/',
  },
  nhs_symptoms: {
    id: 'nhs_symptoms',
    org: 'NHS',
    title: 'Common Symptoms in Pregnancy',
    url: 'https://www.nhs.uk/pregnancy/related-conditions/common-symptoms/',
  },
  nhs_exercise: {
    id: 'nhs_exercise',
    org: 'NHS',
    title: 'Exercise in Pregnancy',
    url: 'https://www.nhs.uk/pregnancy/keeping-well/exercise/',
  },
  nhs_labor: {
    id: 'nhs_labor',
    org: 'NHS',
    title: 'Signs That Labour Has Begun',
    url: 'https://www.nhs.uk/pregnancy/labour-and-birth/signs-of-labour/signs-that-labour-has-begun/',
  },
  who_maternal: {
    id: 'who_maternal',
    org: 'WHO',
    title: 'WHO Maternal Health Overview',
    url: 'https://www.who.int/health-topics/maternal-health',
  },
  who_anc: {
    id: 'who_anc',
    org: 'WHO',
    title: 'WHO Recommendations on Antenatal Care',
    url: 'https://www.who.int/publications/i/item/9789241549912',
  },
  rcog_info: {
    id: 'rcog_info',
    org: 'RCOG',
    title: 'RCOG Patient Information Leaflets',
    url: 'https://www.rcog.org.uk/for-the-public/browse-our-patient-information/',
  },
  icmr_nin: {
    id: 'icmr_nin',
    org: 'ICMR-NIN',
    title: 'ICMR-National Institute of Nutrition Guidelines',
    url: 'https://www.nin.res.in/',
  },
};

export const ALL_MEDICAL_CITATIONS: MedicalCitation[] = Object.values(MEDICAL_CITATIONS);

const TOPIC_MAP: Record<CitationTopic, MedicalCitation[]> = {
  general: [
    MEDICAL_CITATIONS.acog_pregnancy,
    MEDICAL_CITATIONS.nhs_pregnancy,
    MEDICAL_CITATIONS.who_anc,
  ],
  nutrition: [
    MEDICAL_CITATIONS.nhs_diet,
    MEDICAL_CITATIONS.nhs_foods_avoid,
    MEDICAL_CITATIONS.icmr_nin,
  ],
  fetalMovement: [
    MEDICAL_CITATIONS.nhs_movements,
    MEDICAL_CITATIONS.acog_monitoring,
    MEDICAL_CITATIONS.rcog_info,
  ],
  labor: [
    MEDICAL_CITATIONS.acog_labor,
    MEDICAL_CITATIONS.nhs_labor,
    MEDICAL_CITATIONS.rcog_info,
  ],
  bloodPressure: [
    MEDICAL_CITATIONS.acog_bp,
    MEDICAL_CITATIONS.who_anc,
    MEDICAL_CITATIONS.nhs_pregnancy,
  ],
  visits: [
    MEDICAL_CITATIONS.acog_tests,
    MEDICAL_CITATIONS.nhs_vaccines,
    MEDICAL_CITATIONS.who_anc,
  ],
  symptoms: [
    MEDICAL_CITATIONS.nhs_symptoms,
    MEDICAL_CITATIONS.acog_nausea,
    MEDICAL_CITATIONS.acog_pregnancy,
  ],
  travel: [
    MEDICAL_CITATIONS.acog_travel,
    MEDICAL_CITATIONS.rcog_info,
    MEDICAL_CITATIONS.nhs_pregnancy,
  ],
  exercise: [
    MEDICAL_CITATIONS.acog_exercise,
    MEDICAL_CITATIONS.nhs_exercise,
    MEDICAL_CITATIONS.who_maternal,
  ],
  fetalGrowth: [
    MEDICAL_CITATIONS.acog_fetal_growth,
    MEDICAL_CITATIONS.who_anc,
    MEDICAL_CITATIONS.nhs_pregnancy,
  ],
  postpartum: [
    MEDICAL_CITATIONS.who_maternal,
    MEDICAL_CITATIONS.nhs_pregnancy,
    MEDICAL_CITATIONS.acog_pregnancy,
  ],
  mentalHealth: [
    MEDICAL_CITATIONS.acog_ppd,
    MEDICAL_CITATIONS.nhs_mental,
    MEDICAL_CITATIONS.who_maternal,
  ],
};

export function getCitationsByTopic(topic: CitationTopic = 'general'): MedicalCitation[] {
  return TOPIC_MAP[topic] || TOPIC_MAP.general;
}

export function getCitationsForText(text: string): MedicalCitation[] {
  const q = (text || '').toLowerCase();

  if (/(food|eat|diet|mango|coconut|papaya|sugar|iron|calcium|vitamin|folate|protein|tea|coffee|ghee|milk|meal|calorie|nutrition|saffron|kesar)/i.test(q)) {
    if (/(diabetes|gdm|glucose|sugar)/i.test(q)) {
      return [MEDICAL_CITATIONS.acog_gdm, MEDICAL_CITATIONS.nhs_diet, MEDICAL_CITATIONS.icmr_nin];
    }
    return getCitationsByTopic('nutrition');
  }
  if (/(braxton|contraction|labor|labour|water break|mucus|delivery)/i.test(q)) {
    return getCitationsByTopic('labor');
  }
  if (/(kick|movement|flutter|fetal movement)/i.test(q)) {
    return getCitationsByTopic('fetalMovement');
  }
  if (/(pressure|preeclampsia|swelling|edema|bp|hypertension)/i.test(q)) {
    return getCitationsByTopic('bloodPressure');
  }
  if (/(travel|fly|flight|car|train|trip|seatbelt)/i.test(q)) {
    return getCitationsByTopic('travel');
  }
  if (/(exercise|yoga|walk|stretch|breathe|breathing|pranayama|cramp|sleep)/i.test(q)) {
    return getCitationsByTopic('exercise');
  }
  if (/(scan|ultrasound|vaccine|tdap|test|ogtt|nt scan|tiffa|anomaly|checkup|visit)/i.test(q)) {
    return getCitationsByTopic('visits');
  }
  if (/(nausea|vomit|morning sickness|heartburn|acidity|constipation|headache|symptom)/i.test(q)) {
    return getCitationsByTopic('symptoms');
  }
  if (/(postpartum|recovery|breastfeed|loch|fourth trimester)/i.test(q)) {
    return getCitationsByTopic('postpartum');
  }
  if (/(growth|weight|length|fetus|trimester|week)/i.test(q)) {
    return getCitationsByTopic('fetalGrowth');
  }

  return getCitationsByTopic('general');
}
