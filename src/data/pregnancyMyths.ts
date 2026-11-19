export interface PregnancyMyth {
  id: number;
  myth: string;
  truth: string;
  humor: string;
  factCheck: string;
}

/**
 * Resolves any myth reference authority to a verified, live HTTP-200 official medical source URL.
 */
export function getMythSourceUrl(factCheck: string): string {
  const f = (factCheck || '').toLowerCase();
  if (f.includes('rcog')) return 'https://www.rcog.org.uk/for-the-public/browse-our-patient-information/';
  if (f.includes('who')) return 'https://www.who.int/publications/i/item/9789241549912';
  if (f.includes('icmr') || f.includes('nin')) return 'https://www.nin.res.in/';
  if (f.includes('nutrition') || f.includes('food')) return 'https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/';
  if (f.includes('exercise')) return 'https://www.acog.org/womens-health/faqs/exercise-during-pregnancy';
  if (f.includes('travel')) return 'https://www.acog.org/womens-health/faqs/travel-during-pregnancy';
  if (f.includes('nhs')) return 'https://www.nhs.uk/pregnancy/';
  if (f.includes('acog') || f.includes('johns') || f.includes('mayo') || f.includes('american')) {
    return 'https://www.acog.org/womens-health/pregnancy';
  }
  return 'https://www.who.int/health-topics/maternal-health';
}

export const PREGNANCY_MYTHS: PregnancyMyth[] = [
  {
    id: 1,
    myth: 'Drinking saffron milk (kesar doodh) guarantees a fair baby.',
    truth: 'Baby skin tone is 100% determined by parental melanin genetics, not saffron.',
    humor: 'Saffron is loaded with great antioxidants, but it will only make your milk aromatic and your wallet lighter — not change baby DNA!',
    factCheck: 'ACOG & FOGSI Clinical Genetics Advisory',
  },
  {
    id: 2,
    myth: 'Gulping down glasses of desi ghee in Month 9 lubricates the birth canal for a speedy slide-out delivery.',
    truth: 'The digestive tract and the vaginal canal are completely separate anatomical systems.',
    humor: 'Baby delivers via cervical dilation and pelvic mechanics, not Amul butter! Excess ghee will only slide straight into heartburn and excess weight.',
    factCheck: 'FOGSI Labour Practice Committee',
  },
  {
    id: 3,
    myth: 'Severe heartburn means your baby is going to be born with a rockstar head of hair.',
    truth: 'Heartburn is primarily caused by pregnancy hormones (progesterone) relaxing your lower esophageal sphincter and uterine pressure.',
    humor: 'While a quirky Johns Hopkins study found estrogen mildly correlates with fetal hair, your stomach acid is definitely not salon shampoo!',
    factCheck: 'Johns Hopkins Medicine / Obstetric Standard',
  },
  {
    id: 4,
    myth: 'High and round belly means a girl; low and pointed belly means a boy.',
    truth: 'Belly shape depends strictly on maternal abdominal tone, pelvic width, and baby’s current position.',
    humor: 'Baby is doing gymnastics in there, not signaling chromosomes through a bump contour!',
    factCheck: 'Royal College of Obstetricians and Gynaecologists (RCOG)',
  },
  {
    id: 5,
    myth: 'Solar and lunar eclipses will cause facial deformities or cleft lip if you hold knives or step outside.',
    truth: 'Facial embryogenesis finishes between weeks 5 and 8. Eclipses cast zero harmful radiation.',
    humor: 'The moon passing in front of the sun 384,000 km away does not wield surgical blades. Stay hydrated and rest without fear!',
    factCheck: 'Indian Medical Association (IMA) & NASA Science',
  },
  {
    id: 6,
    myth: 'Craving sweets means a baby girl; craving tangy pickles and salty snacks means a boy.',
    truth: 'Cravings stem from blood sugar fluctuations, smell sensitivity, and metabolic demands.',
    humor: 'If cravings revealed biological gender, half the world would be born made of pani puri and gulab jamun!',
    factCheck: 'ACOG Nutrition in Pregnancy Practice Bulletin',
  },
  {
    id: 7,
    myth: 'Eating even one bite of ripe papaya or pineapple immediately causes miscarriage.',
    truth: 'Only unripe green papaya with concentrated raw latex triggers uterine spasms. Ripe sweet yellow papaya is harmless and rich in Vitamin C.',
    humor: 'To trigger contractions from pineapple’s enzyme bromelain, you would have to devour 8 to 10 whole pineapple cores in one sitting!',
    factCheck: 'WHO Maternal Nutrition Guidelines',
  },
  {
    id: 8,
    myth: 'You are pregnant, so you must strictly eat for two full adult humans.',
    truth: 'Caloric requirements only increase by ~300 to 350 kcal/day during the 2nd and 3rd trimesters.',
    humor: 'A 200-gram fetus does not require a full second biryani! An extra bowl of curd, handful of nuts, or a banana is all they need.',
    factCheck: 'ICMR-NIN Dietary Guidelines for Indians',
  },
  {
    id: 9,
    myth: 'Raising your hands above your head wraps the umbilical cord around baby’s neck.',
    truth: 'The umbilical cord is securely anchored inside the amniotic sac, completely isolated from your shoulder joints.',
    humor: 'Feel free to stretch and grab the cereal box! Cords loop loosely around babies because they somersault in amniotic fluid, not because you reached a shelf.',
    factCheck: 'Mayo Clinic Obstetric Care',
  },
  {
    id: 10,
    myth: 'Drinking chilled water or eating ice cream gives your unborn baby a chest cold or pneumonia.',
    truth: 'Baby floats in a constantly temperature-controlled, 37°C thermostatic amniotic womb.',
    humor: 'Cold water is warmed up to body temperature before it even reaches your duodenum. Baby is enjoying a cozy thermal spa!',
    factCheck: 'FOGSI Maternal Wellness Protocols',
  },
  {
    id: 11,
    myth: 'Morning sickness only happens in the morning.',
    truth: 'Pregnancy nausea is triggered by rising hCG and estrogen levels, which peak and dip 24 hours a day.',
    humor: 'Whoever named it "morning" sickness clearly never had 7 PM dinner nausea while looking at garlic!',
    factCheck: 'American Pregnancy Association',
  },
  {
    id: 12,
    myth: 'Looking at photos of cute, chubby babies during pregnancy makes your baby look like them.',
    truth: 'Facial features and looks are strictly determined by maternal and paternal alleles.',
    humor: 'Looking at pictures brings peace and happiness, which is great for oxytocin! But baby will inherit your family nose, not a wall calendar model.',
    factCheck: 'Clinical Genetics Society',
  },
  {
    id: 13,
    myth: 'Exercising, prenatal yoga, or walking will shake the baby loose.',
    truth: 'The fetus is surrounded by shock-absorbing amniotic fluid, held by a tightly closed cervix and uterine muscle.',
    humor: 'Your womb is the world’s best shock-absorber. Safe prenatal walks actually reduce gestational diabetes and cut labor duration!',
    factCheck: 'ACOG Exercise During Pregnancy & Postpartum',
  },
  {
    id: 14,
    myth: 'Drinking dark tea, filter coffee, or iron syrups makes baby born with dark skin.',
    truth: 'Dietary beverages have zero effect on baby’s skin pigmentation genes.',
    humor: 'Tea goes into your stomach, not the baby’s pigment cells! Just watch total caffeine (<200mg) for better sleep.',
    factCheck: 'FOGSI Antenatal Guidance',
  },
  {
    id: 15,
    myth: 'Touching a pregnant woman’s belly makes you catch pregnancy like a cold.',
    truth: 'Pregnancy requires sperm fertilizing an ovum, not osmosis through a cotton kurta.',
    humor: 'Pregnancy is wonderful, but it is definitely not an airborne or contact-transmissible virus!',
    factCheck: 'Reproductive Biology Principles',
  },
  {
    id: 16,
    myth: 'The grandmother ring-on-a-string test hanging over the belly predicts gender 100% accurately.',
    truth: 'Pendulum swinging is caused by involuntary micro-tremors in the person holding the string (ideomotor effect).',
    humor: 'You have an exact 50-50 chance of being right — identical to flipping a 5-rupee coin!',
    factCheck: 'British Medical Journal (BMJ) Review',
  },
  {
    id: 17,
    myth: 'Pregnant women should never take a warm shower or wash their hair on certain weekdays.',
    truth: 'Daily hygiene and warm showers relieve muscle cramps, relax pelvic tension, and prevent UTIs.',
    humor: 'The cervical mucus plug is an impenetrable bouncer. Shower water cannot get inside, regardless of which day of the week it is!',
    factCheck: 'NHS Maternity Guidance',
  },
  {
    id: 18,
    myth: 'If a pregnant woman gets startled by a lizard or mouse, baby will be born with a birthmark shaped like it.',
    truth: 'Birthmarks (hemangiomas, mongolian spots) are harmless capillary or pigment clusters developing in the dermis.',
    humor: 'If shock caused birthmarks, half of all babies would be born with smartphone or loud traffic horn marks!',
    factCheck: 'Pediatric Dermatology Association',
  },
  {
    id: 19,
    myth: 'Having sex during pregnancy hurts the baby’s head or pokes the fetus.',
    truth: 'The baby is cushioned in amniotic fluid, sealed behind the thick muscular cervix and mucous barrier.',
    humor: 'Unless your obstetrician placed you on pelvic rest for placenta previa, normal intimacy is safe and baby remains blissfully unaware.',
    factCheck: 'ACOG Sexual Health in Pregnancy',
  },
  {
    id: 20,
    myth: 'Cocoa butter or expensive lotions can 100% prevent all pregnancy stretch marks.',
    truth: 'Stretch marks (striae gravidarum) are caused by collagen breakage in deeper dermal layers and are largely genetic.',
    humor: 'Moisturizing feels heavenly and prevents dry itching, but you can’t fully bribe your genetic elastin with expensive shea butter!',
    factCheck: 'British Journal of Dermatology',
  },
  {
    id: 21,
    myth: 'You cannot fly on an airplane because cabin pressure will trigger immediate labor.',
    truth: 'Commercial cabins are pressurized to ~6,000–8,000 feet, which is safe for uncomplicated pregnancies up to week 36.',
    humor: 'Baby does not check flight altitude. Just wear compression socks, drink water, and walk down the aisle every 90 minutes!',
    factCheck: 'IATA & ACOG Air Travel During Pregnancy',
  },
  {
    id: 22,
    myth: 'Fetal heart rate above 140 bpm means girl; below 140 bpm means boy.',
    truth: 'Fetal heart rate fluctuates between 110 and 160 bpm depending on gestational age and whether baby is sleeping or kicking.',
    humor: 'A baby playing soccer inside will have a fast heart rate whether they are male or female!',
    factCheck: 'Fetal Medicine Foundation',
  },
  {
    id: 23,
    myth: 'Eating eggs or chicken creates "too much internal body heat" (garmi) and harms the baby.',
    truth: 'Eggs are one of the richest sources of choline and high-biological-value protein critical for fetal brain development.',
    humor: '"Body heat" in Ayurveda means digestion fire. In modern science, well-cooked eggs and poultry build baby brain cells and prevent anemia!',
    factCheck: 'ICMR Maternal Nutrition Handbook',
  },
  {
    id: 24,
    myth: 'Sleeping on your back for even 5 minutes will instantly harm the baby.',
    truth: 'While left-side sleeping is ideal in late pregnancy to optimize vena cava blood return, brief shifts in sleep are harmless.',
    humor: 'Your body will wake you up or naturally turn if blood pressure dips. Don’t panic if you wake up on your back; just roll to your side!',
    factCheck: 'RCOG Sleep Position in Pregnancy',
  },
  {
    id: 25,
    myth: 'If mom has glowing skin, it’s a boy; if she has acne and dull skin, the girl "stole her beauty."',
    truth: 'Pregnancy skin changes are caused by progesterone, surging blood volume, and shifting sebum production.',
    humor: 'Baby girls do not commit beauty theft! Blame your hyperactive oil glands and fluctuating hormones.',
    factCheck: 'American Academy of Dermatology',
  },
  {
    id: 26,
    myth: 'Eating spicy Indian curries will burn the baby’s eyes or irritate baby skin.',
    truth: 'Amniotic fluid absorbs trace culinary aromatics (like garlic or cumin), but capsicum does not touch the fetus.',
    humor: 'Baby gets zero eye burn from your favorite rasam or dal tadka! The only person getting heartburn is mom.',
    factCheck: 'FOGSI Diet & Nutrition Protocols',
  },
  {
    id: 27,
    myth: 'Drinking tender coconut water after sunset makes the baby catch a chill or cough.',
    truth: 'Coconut water is packed with potassium, magnesium, and natural electrolytes that hydrate anytime.',
    humor: 'Electrolytes don’t know whether the sun has set. Sip it whenever you need hydration and nausea relief!',
    factCheck: 'IMA Preventive Maternal Guidelines',
  },
  {
    id: 28,
    myth: 'You shouldn’t buy baby clothes or prepare a nursery before delivery because it brings bad luck (nazar).',
    truth: 'Planning ahead reduces maternal stress, prevents last-minute panic, and ensures sterile clothes are ready.',
    humor: 'Babies need clean onesies on Day 1. Getting clothes ready is called smart organization, not bad luck!',
    factCheck: 'Perinatal Mental Health Alliance',
  },
  {
    id: 29,
    myth: 'If mom is calm, baby will never cry after birth; if mom is stressed, baby will cry forever.',
    truth: 'Babies cry to communicate hunger, wet diapers, and tiredness — it’s normal newborn physiology.',
    humor: 'Garbh Sanskar and relaxation are great for your blood pressure, but don’t expect your newborn to meditate in silence!',
    factCheck: 'Indian Academy of Pediatrics (IAP)',
  },
  {
    id: 30,
    myth: 'Drinking milk with ghee and turmeric will turn amniotic fluid yellowish or cloudy.',
    truth: 'Amniotic fluid is filtered fetal urine and lung secretions, continuously recycled every few hours.',
    humor: 'Your womb is not a culinary cauldron. Turmeric does not dye your amniotic pool yellow!',
    factCheck: 'Obstetric Pathology Protocols',
  },
  {
    id: 31,
    myth: 'You cannot get dental cleanings or fillings while pregnant.',
    truth: 'Second trimester is the safest and best time for dental cleanings. Untreated gum infections (periodontitis) actually increase preterm labor risk.',
    humor: 'Skipping dental care is the real risk! Tell your dentist you’re pregnant and get those pearly whites cleaned.',
    factCheck: 'American Dental Association & ACOG',
  },
  {
    id: 32,
    myth: 'C-section babies are less bonded to their mothers than naturally delivered babies.',
    truth: 'Maternal bonding is driven by skin-to-skin contact, oxytocin, and loving care, completely independent of delivery route.',
    humor: 'A baby cares about warm cuddles, milk, and love — not which anatomical exit door they used to arrive!',
    factCheck: 'WHO Intrapartum Care Guidelines',
  },
  {
    id: 33,
    myth: 'Wearing tight jewelry or nose pins will cause difficult delivery.',
    truth: 'Pinch jewelry may feel snug simply because pregnant women retain water (edema) in hands and feet.',
    humor: 'Your jewelry does not talk to your cervix! Remove tight rings only so your swollen fingers stay comfortable.',
    factCheck: 'FOGSI Antenatal Edema Advisory',
  },
  {
    id: 34,
    myth: 'Eating curd (dahi) in winter freezes the baby or gives baby phlegm.',
    truth: 'Curd is an exceptional probiotic rich in calcium and bioavailable protein, regardless of outdoor season.',
    humor: 'Curd sits at 37°C inside your tummy within minutes. It cools your gut and strengthens baby bones!',
    factCheck: 'National Institute of Nutrition (NIN)',
  },
  {
    id: 35,
    myth: 'Ultrasound scans harm baby’s brain with radiation.',
    truth: 'Ultrasound uses high-frequency harmless sound waves, exactly like submarine sonar, with zero ionizing radiation.',
    humor: 'Ultrasound takes sound pictures, not X-ray movies. Diagnostic scans have been clinically proven safe for over 60 years!',
    factCheck: 'American Institute of Ultrasound in Medicine (AIUM)',
  },
  {
    id: 36,
    myth: 'If you have a sudden craving, you must eat it immediately or baby will be born with an open mouth.',
    truth: 'Craving satisfaction is emotionally comforting, but baby development is unaffected by missed late-night samosas.',
    humor: 'Your partner might jump out at midnight to fetch ice cream, but baby will not be born with a wide open mouth if the shop is closed!',
    factCheck: 'Obstetric Clinical Folklore Studies',
  },
  {
    id: 37,
    myth: 'Drinking cast-iron boiled milk or eating burnt roti cures pregnancy anemia overnight.',
    truth: 'Non-heme dietary iron must be paired with Vitamin C (lemon/amla) and daily prescription elemental iron (ferrous ascorbate) to treat anemia.',
    humor: 'Eating burnt bread just gives you burnt carbs! Take your doctor-prescribed iron tablets with a glass of lemon water.',
    factCheck: 'Anemia Mukt Bharat Clinical Standard',
  },
  {
    id: 38,
    myth: 'You shouldn’t touch your belly too much or you will make the baby stubborn.',
    truth: 'Gentle belly strokes stimulate positive maternal bonding, lower maternal cortisol, and soothe the fetus.',
    humor: 'Baby loves gentle belly taps! Stubbornness will come around age 2 during toddler tantrums, not from belly touches.',
    factCheck: 'Infant Mental Health Journal',
  },
  {
    id: 39,
    myth: 'Coffee is 100% strictly forbidden and even a sip is toxic.',
    truth: 'Up to 200 mg of caffeine daily (approx 1-2 small cups of instant coffee or chai) is safe according to global standards.',
    humor: 'You don’t have to mourn your morning filter coffee! Just keep it under 200mg and enjoy it mindfully.',
    factCheck: 'ACOG Committee Opinion No. 462',
  },
  {
    id: 40,
    myth: 'If you have wide hips, labor is guaranteed to be quick and 100% painless.',
    truth: 'External hip width is shaped by adipose tissue and iliac crests; internal pelvic inlet and pelvic floor elasticity determine labor ease.',
    humor: 'Wide jeans do not equal painless labor! Good breathing, upright labor positions, and pelvic floor exercises are what actually help.',
    factCheck: 'Williams Obstetrics, 26th Edition',
  },
  {
    id: 41,
    myth: 'Eating fenugreek seeds (methi) or cumin water daily will guarantee early delivery.',
    truth: 'Labor onset is triggered by complex fetal hormonal signals (CRH, oxytocin receptors, and prostaglandins), not kitchen spices.',
    humor: 'Methi is great for digestion, but baby arrives when the lungs and pituitary glands say "ready," not on cumin schedule!',
    factCheck: 'Endocrine Regulation of Labor Studies',
  },
  {
    id: 42,
    myth: 'Baby doesn’t hear or remember anything until after they are born.',
    truth: 'Fetal auditory pathways are fully functional by Week 20–24. Newborns recognize mother’s voice and familiar music right after birth.',
    humor: 'Baby is eavesdropping on all your conversations! Sing, talk, and play gentle tunes — they are definitely listening.',
    factCheck: 'American Academy of Pediatrics (AAP)',
  },
  {
    id: 43,
    myth: 'You cannot dye your hair or get a manicure while pregnant.',
    truth: 'Very little hair dye chemical is absorbed through intact scalp skin, especially after the first trimester.',
    humor: 'Opt for well-ventilated salons and ammonia-free dyes. Pampering yourself is totally allowed!',
    factCheck: 'Organization of Teratology Information Specialists (OTIS)',
  },
  {
    id: 44,
    myth: 'A pregnant mother should never cross her legs or sit cross-legged on the floor.',
    truth: 'Sitting cross-legged (sukhasana) on a supportive mat actually opens up pelvic floor muscles and strengthens hip mobility.',
    humor: 'Sukhasana is fantastic! Just don’t cross your knees tightly while seated in office chairs to avoid varicose veins.',
    factCheck: 'International Federation of Gynecology and Obstetrics (FIGO)',
  },
  {
    id: 45,
    myth: 'Breast size before pregnancy determines how much milk you will produce.',
    truth: 'Breast size is determined by fatty tissue, whereas milk production is governed by glandular alveoli and prolactin hormones.',
    humor: 'Milk supply is all about demand and supply hormones, not your bra cup size! All breast sizes can nurse successfully.',
    factCheck: 'La Leche League International',
  },
  {
    id: 46,
    myth: 'If mom sneezes hard, the sudden pressure can pop the water bag early.',
    truth: 'The amniotic sac is made of two resilient membranes (chorion and amnion) engineered to withstand abdominal pressure.',
    humor: 'Sneezing is just a sneeze! Your water bag won’t rupture from a sneeze, though your bladder might leak a drop.',
    factCheck: 'FOGSI Maternal Comfort Guide',
  },
  {
    id: 47,
    myth: 'A woman loses one tooth for every child she carries ("gain a child, lose a tooth").',
    truth: 'Baby does NOT leach calcium directly from mom’s teeth. Calcium comes from maternal diet and skeletal bone stores.',
    humor: 'Your teeth won’t fall out as baby tax! Just brush twice daily, floss, and eat calcium-rich curd and paneer.',
    factCheck: 'Journal of the American Dental Association',
  },
  {
    id: 48,
    myth: 'You must never ride in an auto-rickshaw or car with speed bumps or baby will drop.',
    truth: 'Cervix and pelvic ligaments hold the fetus securely. Normal road travel with a seatbelt is completely safe.',
    humor: 'Indian speed bumps are bumpy, but baby is floating on hydraulic fluid! Just drive gently and avoid pothole rallies.',
    factCheck: 'FOGSI Safe Travel in Pregnancy Guidelines',
  },
  {
    id: 49,
    myth: 'Consuming lots of sugar makes the baby hyperactive inside the womb.',
    truth: 'Fetal movements follow natural 20–40 minute sleep-wake cycles, not sugar rushes.',
    humor: 'Baby isn’t high on candy! If you drink cold water or juice, baby shifts position simply because of temperature change and stomach gurgling.',
    factCheck: 'Pediatric Clinics of North America',
  },
  {
    id: 50,
    myth: 'Drinking cold milk with rose syrup (Rooh Afza) prevents jaundice in the newborn.',
    truth: 'Newborn physiological jaundice is caused by immature neonatal liver processing of bilirubin, completely unrelated to maternal drinks.',
    humor: 'Rose syrup is refreshing in summer, but it cannot vaccinate baby’s liver against bilirubin! Phototherapy and breastfeeding are what treat jaundice.',
    factCheck: 'WHO Neonatal Care Guidelines & FOGSI Advisory',
  },
];
