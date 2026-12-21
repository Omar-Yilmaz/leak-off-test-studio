import type { PhaseId } from '../engine/lotPhysics';

export type CrewRole = 'DRILLER' | 'ROUGHNECK' | 'CEMENTER' | 'COMPANY_MAN';

export interface CrewProfile {
  role: CrewRole;
  nameAr: string;
  nameEn: string;
  titleEn: string;
  helmetColor: string;
  stationAr: string;
  stationEn: string;
}

export const CREW_PROFILES: Record<CrewRole, CrewProfile> = {
  DRILLER: {
    role: 'DRILLER',
    nameAr: 'الحفّار',
    nameEn: 'Driller',
    titleEn: 'Driller',
    helmetColor: '#D97706',
    stationAr: 'لوحة تحكم مانع الانفجار (Koomey Panel)',
    stationEn: 'BOP Control Panel (Koomey Unit)',
  },
  ROUGHNECK: {
    role: 'ROUGHNECK',
    nameAr: 'عامل المنصة',
    nameEn: 'Roughneck',
    titleEn: 'Roughneck / Derrickhand',
    helmetColor: '#127347',
    stationAr: 'صمامات مجمع الضغط والتفريغ (Manifold Valves)',
    stationEn: 'Standpipe & Choke Manifold Valves',
  },
  CEMENTER: {
    role: 'CEMENTER',
    nameAr: 'مهندس التسميت',
    nameEn: 'Cementer',
    titleEn: 'Cementing Operator',
    helmetColor: '#155E9E',
    stationAr: 'مضخة التسميت الثلاثية وخزان القياس',
    stationEn: 'Triplex Cementing Unit & Gauge Tank',
  },
  COMPANY_MAN: {
    role: 'COMPANY_MAN',
    nameAr: 'ممثل الشركة',
    nameEn: 'Company Man',
    titleEn: 'Drilling Supervisor',
    helmetColor: '#D64218',
    stationAr: 'منصة مراقبة الرسم البياني والقرار',
    stationEn: 'Chart Recorder & Decision Console',
  },
};

export type CameraPresetId =
  | 'overview'
  | 'manifold'
  | 'bop'
  | 'flanges'
  | 'cement_unit'
  | 'koomey'
  | 'shoe'
  | 'crew';

export interface OperationalStep {
  id: PhaseId;
  stepNum: number;
  titleAr: string;
  titleEn: string;
  activeCrew: CrewRole;
  speechAr: string;
  speechEn: string;
  actionSummaryAr: string;
  actionSummaryEn: string;
  locationAr: string;
  locationEn: string;
  safetyChecksAr: string[];
  safetyChecksEn: string[];
  cameraPreset: CameraPresetId;
}

export const OPERATIONAL_STEPS: OperationalStep[] = [
  {
    id: '01_DRILL_OUT',
    stepNum: 1,
    titleAr: 'حفر حذاء البطانة والجيبة الجديدة',
    titleEn: 'Drill Out Shoe Track & New Formation',
    activeCrew: 'DRILLER',
    speechAr: 'حفرنا سدادة الإسمنت وحذاء البطانة ونزلنا 3 إلى 5 أمتار بالطبقة الجديدة. الآن ندوّر الطين حتى يتجانس تماماً!',
    speechEn: 'Shoe track and float collar are drilled out plus 3–5 m of fresh native rock. Circulating bottoms-up until mud weight is uniform!',
    actionSummaryAr:
      'يُحفر الإسمنت داخل نهاية البطانة ثم يُحفر 3–5 أمتار (10–15 قدماً) من الصخر البِكر أسفل حذاء البطانة (Rat-Hole) مع تدوير طين حفر متجانس الكثافة وخالٍ من الغاز والرايش.',
    actionSummaryEn:
      'Drill out cement in the shoe track and cut 3–5 m (10–15 ft) of fresh open-hole formation below the casing shoe, circulating clean, uniform, gas-free drilling mud.',
    locationAr: 'أسفل حذاء البطانة (Casing Shoe + 3–5 m Open Hole)',
    locationEn: 'Below Casing Shoe (3–5 m Open-Hole Rat-Hole)',
    safetyChecksAr: [
      'التأكد من تساوي كثافة الطين الداخل والخارج (MW In = MW Out)',
      'تنظيف الحفرة من الإسمنت المتفتت والغاز المحبوس',
      'معايرة عدادات الضغط قبل البدء',
    ],
    safetyChecksEn: [
      'Verify uniform mud weight in and out (MW In = MW Out)',
      'Clear cement cuttings and entrained gas from the annulus',
      'Confirm pressure gauges are calibrated and zeroed',
    ],
    cameraPreset: 'shoe',
  },
  {
    id: '02_PULL_BIT',
    stepNum: 2,
    titleAr: 'سحب المثقاب داخل البطانة',
    titleEn: 'Pull Bit Inside Casing Shoe',
    activeCrew: 'DRILLER',
    speechAr: 'المثقاب صار الآن بأمان داخل البطانة فوق الحذاء حتى لا ينحشر لو انغلق الصخر أو حدث هبوط بالضغط.',
    speechEn: 'Drill bit is safely parked inside the casing shoe so the string cannot get stuck if rock closes or pressure drops.',
    actionSummaryAr:
      'يُسحب المثقاب (Drill Bit) ليُركن بأمان داخل حذاء البطانة قبل إغلاق مانع الانفجار وضغط البئر، لتفادي احتجازه وضمان نقل الضغط مباشرة إلى المنطقة المكشوفة.',
    actionSummaryEn:
      'Pick up the drillstring and park the bit safely inside the casing shoe before shutting in the BOP to prevent differential or mechanical sticking.',
    locationAr: 'داخل البطانة فوق حذاء التوجيه',
    locationEn: 'Inside Casing Above Guide Shoe',
    safetyChecksAr: [
      'التحقق من موضع المثقاب فوق حذاء البطانة بمسافة آمنة',
      'مراقبة مستوى الطين في الخزانات (Trip Tank)',
      'تأكيد خلو خيط الحفر من أي تسريب أو انسداد',
    ],
    safetyChecksEn: [
      'Confirm bit height safely above the casing shoe',
      'Monitor trip tank level to ensure well remains full',
      'Verify open unobstructed drillstring bore',
    ],
    cameraPreset: 'shoe',
  },
  {
    id: '03_LINE_UP',
    stepNum: 3,
    titleAr: 'تجهيز خطوط التسميت وعزل مضخات الحفارة',
    titleEn: 'Line Up Cement Unit & Isolate Rig Pumps',
    activeCrew: 'ROUGHNECK',
    speechAr: 'سكّرت صمامات مضخات الحفارة، وفتحت خط الضخ العالي من وحدة التسميت بعد تفريغ كل فقاعات الهواء من الأنابيب!',
    speechEn: 'Rig pumps are isolated and the high-pressure cement treating iron is lined up with all air bled from the surface lines!',
    actionSummaryAr:
      'يُربط خط الضغط العالي (Treating Iron) من مضخة التسميت الثلاثية إلى مجمع أنابيب الوقوف (Standpipe)، وتُعزل مضخات الحفارة، وتُفرّغ أي جيوب هوائية لأن الهواء قابل للانضغاط ويفسد ميل الرسم الخطي.',
    actionSummaryEn:
      'Connect high-pressure treating iron from the triplex cementing unit to the standpipe manifold, isolate large rig mud pumps, and bleed every pocket of compressible air.',
    locationAr: 'مجمع الصمامات ووصلات Chiksan السطحية',
    locationEn: 'Standpipe Manifold & Fig. 1502 Treating Iron',
    safetyChecksAr: [
      'فحص شد براغي فلنجات API 6B ووصلات Fig. 1502',
      'اختبار خط الضخ السطحي وتفريغ الهواء بالكامل',
      'تأكيد عمل سجل الضغط الورقي/الرقمي والعداد التناظري',
    ],
    safetyChecksEn: [
      'Inspect API 6B stud bolts and Fig. 1502 hammer unions',
      'Flush surface treating lines to remove trapped air',
      'Verify dual analog/digital pressure chart recorders',
    ],
    cameraPreset: 'flanges',
  },
  {
    id: '04_CLOSE_BOP',
    stepNum: 4,
    titleAr: 'إغلاق مانع الانفجار الحلقي',
    titleEn: 'Close Annular BOP via Koomey Panel',
    activeCrew: 'DRILLER',
    speechAr: 'أغلقت مانع الانفجار الحلقي (Annular BOP) من لوحة كومي، وتأكدت من ضغط العزل. البئر الآن نظام مغلق وجاهز للضخ!',
    speechEn: 'Annular BOP is closed from the Koomey panel and hydraulic pressure is verified. Wellbore is now isolated and ready to pump!',
    actionSummaryAr:
      'يقوم الحفّار بدفع ذراع التحكم في لوحة كومي لضغط المطاط الحلقي حول عمود الحفر وعزل الفراغ الحلقي تماماً عن السطح.',
    actionSummaryEn:
      'The Driller shifts the Koomey annular control lever to energize the elastomer packing element around the drillpipe, turning the wellbore into a closed pressure vessel.',
    locationAr: 'مانع الانفجار الحلقي ولوحة تحكم كومي',
    locationEn: 'Annular BOP & Koomey Control Panel',
    safetyChecksAr: [
      'التأكد من إغلاق صمام خط التفريغ (Choke Bleed Line)',
      'ضغط المراكم الهيدروليكية في وحدة كومي ضمن المدى النظامي',
      'عدم وجود أي تهريب سطحي حول عمود الحفر',
    ],
    safetyChecksEn: [
      'Confirm choke/bleed-off valve is tightly closed',
      'Check Koomey accumulator pre-charge and manifold pressure',
      'Visually inspect around the bell nipple for zero leakage',
    ],
    cameraPreset: 'bop',
  },
  {
    id: '05_PUMP_ELASTIC',
    stepNum: 5,
    titleAr: 'الضخ بمعدل ثابت وبناء الخط المستقيم',
    titleEn: 'Constant-Rate Pumping & Linear Elastic Buildup',
    activeCrew: 'CEMENTER',
    speechAr: 'أضخ الآن بمعدل ثابت ومنخفض جداً (0.25–0.5 bbl/min). لاحظ كيف يرتفع الضغط بخط مستقيم بعد تجاوز كسر الجل الأولي!',
    speechEn: 'Pumping steady at 0.25–0.5 bbl/min. Watch the linear elastic straight-line slope climb cleanly right after initial gel break!',
    actionSummaryAr:
      'تبدأ مضخة التسميت الثلاثية بالضخ بمعدل ثابت بطيء مع قراءة حجم الطين المضخوخ من الخزان المدرّج. يصعد الضغط خطياً وفق انضغاطية الطين وتمدد البطانة.',
    actionSummaryEn:
      'The triplex unit pumps slowly at a constant rate while recording cumulative volume from the calibrated tank. After gel-break toe, pressure climbs linearly with volume.',
    locationAr: 'وحدة التسميت وخزان القياس + داخل عمود الحفر',
    locationEn: 'Cementing Unit, Gauge Tank & Drillstring',
    safetyChecksAr: [
      'الحفاظ على معدل ضخ ثابت تماماً (يفضّل 0.25–0.5 bpm)',
      'تسجيل الضغط مقابل كل ربع برميل (أو 25–40 لتر)',
      'متابعة التطابق بين قراءتي SPP و Annulus Gauge',
    ],
    safetyChecksEn: [
      'Hold pumping rate strictly constant (0.25–0.5 bpm)',
      'Plot pressure against every ¼ bbl (or 25–40 L) increment',
      'Confirm SPP and annulus gauges track together cleanly',
    ],
    cameraPreset: 'cement_unit',
  },
  {
    id: '06_LEAK_OFF_EVENT',
    stepNum: 6,
    titleAr: 'رصد نقطة التسرب أو الكسر الصخري',
    titleEn: 'Observe LOP / FIT Target / XLOT Breakdown',
    activeCrew: 'COMPANY_MAN',
    speechAr: 'انتباه! المنحنى انحرف عن الخط المستقيم — وصلنا نقطة التسرب (LOP)! أوقف المضخة فوراً لتجنّب توسيع الشق الصخري!',
    speechEn: 'Hold on! Pressure just departed from the linear slope — that is LOP! STOP PUMP immediately to avoid propagating the fracture!',
    actionSummaryAr:
      'في LOT يبدأ الضغط بالانحراف عن الخط المستقيم عند LOP دلالةً على تفتّح الشق في الصخر البكر أسفل الحذاء. في FIT يتوقف عند الضغط المستهدف بدون كسر. في XLOT يستمر حتى FBP ثم FPP.',
    actionSummaryEn:
      'In LOT, pressure departs from the straight line at LOP as a micro-fracture opens below the shoe. FIT stops on the line at target EMW. XLOT continues through FBP down to FPP.',
    locationAr: 'المنطقة المكشوفة 3–5 م أسفل حذاء البطانة',
    locationEn: 'Fresh 3–5 m Open-Hole Interval Below Shoe',
    safetyChecksAr: [
      'في اختبار LOT: إيقاف الضخ فور تأكيد الانحراف عن الخط المستقيم',
      'التفريق بين انحراف التسرب الطبيعي وتسرب قناة الإسمنت المبكر',
      'عدم تجاوز حدود أمان البطانة والمعدات السطحية',
    ],
    safetyChecksEn: [
      'For standard LOT, stop pumping immediately upon confirmed departure',
      'Distinguish true formation leak-off from early cement channeling',
      'Stay strictly below casing burst and surface equipment ratings',
    ],
    cameraPreset: 'shoe',
  },
  {
    id: '07_SHUT_IN_HOLD',
    stepNum: 7,
    titleAr: 'الإغلاق والمراقبة لمدة 10 دقائق',
    titleEn: 'Shut-In Observation (10 min Hold)',
    activeCrew: 'COMPANY_MAN',
    speechAr: 'المضخة متوقفة والصمامات مغلقة. نراقب هبوط الضغط لمدة 10 دقائق لقراءة ISIP وتحديد ضغط إغلاق الشق والتأكد من عدم وجود تسرب سطحي.',
    speechEn: 'Pump stopped, system shut in. Monitoring pressure decline for 10 minutes to read ISIP, fracture closure pressure (FCP), and check for leaks.',
    actionSummaryAr:
      'يُغلق النظام دون ضخ لمدة 10 دقائق. في FIT يبقى الضغط ثابتاً تقريباً. في LOT يهبط قليلاً ثم يستقر. في XLOT ينحدر عبر ISIP نحو ضغط إغلاق الشق (FCP).',
    actionSummaryEn:
      'Hold the well shut in for 10 minutes with zero pumping. FIT holds flat; LOT stabilizes after minor bleed-off; XLOT decays past ISIP toward Fracture Closure Pressure (σ_h,min).',
    locationAr: 'مقياس الضغط الرئيسي ومنطقة الشق الصخري',
    locationEn: 'Main Pressure Gauge & Initiated Fracture Zone',
    safetyChecksAr: [
      'الهبوط الحاد والسريع يشير غالباً إلى تسريب سطحي أو قناة إسمنت',
      'تسجيل الضغط كل دقيقة خلال فترة الانتظار',
      'حساب الكثافة المكافئة (EMW) وهامش MAASP الفوري',
    ],
    safetyChecksEn: [
      'Rapid continuous decay flags a surface leak or cement channel',
      'Log stabilized shut-in pressure every minute',
      'Compute EMW_LOT and immediately post MAASP on the driller board',
    ],
    cameraPreset: 'overview',
  },
  {
    id: '08_BLEED_OFF_OPEN',
    stepNum: 8,
    titleAr: 'تفريغ الضغط وقياس الحجم المفقود وفتح المانع',
    titleEn: 'Controlled Bleed-Off, Lost Volume & Open BOP',
    activeCrew: 'ROUGHNECK',
    speechAr: 'أفتح صمام التفريغ ببطء لإرجاع الطين إلى الخزان وقياس الحجم العائد. بعدها يفتح الحفّار مانع الانفجار لاستئناف الحفر!',
    speechEn: 'Cracking open the bleed-off choke slowly to return fluid to the tank and measure V_bled. Driller will reopen the Annular BOP next!',
    actionSummaryAr:
      'يُفتح صمام الخنق/التفريغ تدريجياً لتعود القراءة إلى الصفر مع قياس الحجم الراجع (V_bled). الفرق (V_lost = V_pumped − V_bled) يمثل حجم الطين المفقود داخل الشق.',
    actionSummaryEn:
      'Slowly bleed pressure to zero through the choke return tank to measure recovered volume (V_bled). Lost volume (V_pumped − V_bled) quantifies fluid left in the formation.',
    locationAr: 'مجمع الخنق وخزان الراجع ثم مانع الانفجار',
    locationEn: 'Choke Return Tank & Annular BOP',
    safetyChecksAr: [
      'التفريغ التدريجي البطيء لتجنب الصدمة الهيدروليكية',
      'توثيق الحجم المفقود داخل الطبقة ومقارنته بالمخطط',
      'رفع تقرير LOT الرسمي وتحديث قيمة MAASP على لوحة الحفّار',
    ],
    safetyChecksEn: [
      'Bleed off slowly to avoid pressure surge shocks',
      'Record volume lost to formation on the official LOT sheet',
      'Issue signed A4 LOT report and update MAASP limits',
    ],
    cameraPreset: 'crew',
  },
];

export interface EquipmentItem {
  id: string;
  order: number;
  nameAr: string;
  nameEn: string;
  zone: 'SURFACE' | 'WELLHEAD' | 'SUBSURFACE';
  spec: string;
  rating: string;
  roleAr: string;
  roleEn: string;
  failureRiskAr: string;
  failureRiskEn: string;
  cameraPreset: CameraPresetId;
}

export const EQUIPMENT_CATALOG: EquipmentItem[] = [
  {
    id: 'api_flange_bolts',
    order: 1,
    nameAr: 'فلنجات API 6A/6B وبراغي التثبيت وحلقة الإحكام',
    nameEn: 'API 6B Flange, ASTM A193 B7 Stud Bolts & RX/BX Gasket',
    zone: 'WELLHEAD',
    spec: 'API Spec 6A / ASTM A193 Gr. B7 + 2H Nuts',
    rating: '5,000 – 15,000 psi',
    roleAr:
      'أدق وصلة ميكانيكية تحمل ضغط البئر بين أجزاء BOP ورأس البئر: مسامير التثبيت الملولبة تشد الفلنجة بعزم متساوٍ متقاطع لضغط حلقة المعدن RX/BX وتحقيق إحكام معدن-على-معدن.',
    roleEn:
      'Precision pressure-containing joint between wellhead and BOP stack. ASTM A193 B7 stud bolts are cross-torqued in a star pattern to energize the metallic RX/BX ring-joint gasket.',
    failureRiskAr: 'أي ارتخاء في برغي واحد أو خدش في حلقة RX يسبب تسرباً سطحياً فورياً يظهر على شكل هضبة منخفضة وهبوط سريع في الإغلاق.',
    failureRiskEn: 'A single under-torqued stud or scratched ring groove causes immediate surface leakage appearing as a low flat plateau and rapid shut-in drop.',
    cameraPreset: 'flanges',
  },
  {
    id: 'annular_bop',
    order: 2,
    nameAr: 'مانع الانفجار الحلقي (الهيدريل)',
    nameEn: 'Annular BOP (Spherical Dome & Elastomer Packer)',
    zone: 'WELLHEAD',
    spec: 'API Spec 16A / Elastomer Packing Element',
    rating: '5,000 psi (13-5/8")',
    roleAr: 'يغلف الفراغ الحلقي حول عمود الحفر عند دفعه هيدروليكياً من لوحة كومي، ليحوّل البئر إلى وعاء ضغط مغلق طوال اختبار LOT.',
    roleEn: 'Hydraulically closes a heavy elastomer packing unit around the drillpipe to isolate the wellbore annulus throughout the LOT.',
    failureRiskAr: 'تهالك المطاط الداخلي يسمح بهروب الطين إلى خط التدفق العلوي (Bell Nipple) ويمنع بناء ضغط الفحص.',
    failureRiskEn: 'Worn elastomer allows fluid bypass up the bell nipple, preventing pressure buildup.',
    cameraPreset: 'bop',
  },
  {
    id: 'pipe_ram_bop',
    order: 3,
    nameAr: 'مانع الانفجار الكباشي المزدوج',
    nameEn: 'Double Pipe Ram BOP',
    zone: 'WELLHEAD',
    spec: 'API Spec 16A / Ram Blocks & Locking Shafts',
    rating: '10,000 psi (13-5/8")',
    roleAr: 'حاجز الأمان الثانوي أسفل الحلقي، يُستخدم كاحتياط محكم لعزل حلقة البئر على قياس عمود الحفر.',
    roleEn: 'Secondary high-pressure barrier beneath the annular preventer, offering positive metal-backed pipe-ram isolation.',
    failureRiskAr: 'وجود رايش على مسار الكباش أو تلف سدادات الوجه يمنع الإغلاق التام عند الطوارئ.',
    failureRiskEn: 'Cuttings packed in ram cavities or damaged top seals prevent complete shut-in.',
    cameraPreset: 'bop',
  },
  {
    id: 'koomey_panel',
    order: 4,
    nameAr: 'وحدة المراكم الهيدروليكية ولوحة الحفّار',
    nameEn: 'Koomey Accumulator & Driller BOP Control Panel',
    zone: 'SURFACE',
    spec: 'API Std 53 / 3,000 psi Hydraulic Accumulator',
    rating: '3,000 psi (Regulated 1,500 psi)',
    roleAr: 'يوفر الطاقة الهيدروليكية لإغلاق وفتح مانع الانفجار الحلقي والكباشي خلال ثوانٍ حتى عند انقطاع كهرباء الحفارة.',
    roleEn: 'Supplies stored nitrogen-charged hydraulic energy to close and open BOP elements within seconds, independent of rig power.',
    failureRiskAr: 'انخفاض ضغط النيتروجين المسبق أو تسرب خطوط الهيدروليك يبطئ الإغلاق أو يمنع إحكام المطاط.',
    failureRiskEn: 'Low nitrogen pre-charge or leaking control lines delay closure or reduce sealing force.',
    cameraPreset: 'koomey',
  },
  {
    id: 'triplex_pump',
    order: 5,
    nameAr: 'مضخة التسميت الثلاثية عالية الضغط',
    nameEn: 'High-Pressure Triplex Cementing Pump',
    zone: 'SURFACE',
    spec: 'Forged Alloy Fluid End / 3 Chrome Plungers',
    rating: '10,000 – 15,000 psi',
    roleAr: 'المضخة المعتمدة لتنفيذ LOT لأنها تمنح تحكماً دقيقاً في معدلات الضخ المنخفضة (0.25–0.5 bbl/min).',
    roleEn: 'Preferred pump for LOT because three chrome plungers deliver smooth, tightly controlled low rates (0.25–0.5 bbl/min).',
    failureRiskAr: 'تذبذب معدل الضخ أو تهريب صمامات السحب/الطرد يشوّه خط الانضغاطية المستقيم ويصعّب رصد LOP.',
    failureRiskEn: 'Rate pulsation or leaking fluid-end valves distort the linear slope and obscure LOP departure.',
    cameraPreset: 'cement_unit',
  },
  {
    id: 'displacement_tank',
    order: 6,
    nameAr: 'خزانات القياس المدرّجة',
    nameEn: 'Calibrated Displacement Tanks',
    zone: 'SURFACE',
    spec: 'Graduated ¼-bbl (40 L) Sight Glass',
    rating: 'Atmospheric',
    roleAr: 'المرجع الدقيق لقياس حجم الطين المضخوخ (V_pumped) وحجم الطين الراجع أثناء التفريغ (V_bled).',
    roleEn: 'Graduated reference vessel used to measure both pumped volume (V_pumped) and bled-back volume (V_bled).',
    failureRiskAr: 'عدم دقة قراءة الخزان يضاعف خطأ تقدير ميل الخط المستقيم وحجم الكسر.',
    failureRiskEn: 'Poor tank resolution introduces severe error into the dP/dV slope and lost-volume estimate.',
    cameraPreset: 'cement_unit',
  },
  {
    id: 'treating_iron',
    order: 7,
    nameAr: 'أنابيب الضغط العالي ووصلات Chiksan و Hammer Unions',
    nameEn: 'High-Pressure Treating Iron & Fig. 1502 Hammer Unions',
    zone: 'SURFACE',
    spec: 'API / Fig. 1502 Wing Unions + Swivel Joints',
    rating: '15,000 psi WP',
    roleAr: 'تنقل الطين المضغوط بأمان من مضخة التسميت إلى رأس البئر مع مرونة حركية عبر المفاصل الدوّارة.',
    roleEn: 'High-pressure articulated flowline transferring pressurized mud from the cementing pump to the standpipe manifold.',
    failureRiskAr: 'تآكل الحلقة المطاطية أو عدم تثبيت صامولة الجناح يمثل خطورة كسر عالٍ ويجب فحصه قبل الضخ.',
    failureRiskEn: 'Worn union elastomers or loose wing nuts create severe whip and leak hazards.',
    cameraPreset: 'cement_unit',
  },
  {
    id: 'standpipe_manifold',
    order: 8,
    nameAr: 'مجمع أنابيب الوقوف وصمامات عزل مضخات الحفارة',
    nameEn: 'Standpipe Manifold & Isolation Gate Valves',
    zone: 'SURFACE',
    spec: 'API 6A Slab Gate Valves (5,000–10,000 psi)',
    rating: '5,000 – 10,000 psi',
    roleAr: 'يوجه تدفق وحدة التسميت إلى داخل عمود الحفر مع عزل تام لمضخات الحفر الطينية الكبيرة.',
    roleEn: 'Routes cementing unit discharge into the drillstring while isolating high-volume rig mud pumps.',
    failureRiskAr: 'تسرب صمام العزل نحو مضخة الحفارة يُظهر انحرافاً كاذباً على الرسم يشبه نقطة التسرب!',
    failureRiskEn: 'A weeping isolation valve creates a false pressure rollover mimicking formation leak-off.',
    cameraPreset: 'flanges',
  },
  {
    id: 'choke_kill_manifold',
    order: 9,
    nameAr: 'مجمع الخنق والقتل وصمام التفريغ',
    nameEn: 'Choke & Kill Manifold, HCR Valve & Bleed Line',
    zone: 'WELLHEAD',
    spec: 'API 16C / Manual & Hydraulic Chokes',
    rating: '10,000 psi',
    roleAr: 'يبقى مغلقاً طوال الضخ والمراقبة ثم يُفتح بتحكم لتفريغ ضغط البئر بأمان نحو خزان القياس الراجع.',
    roleEn: 'Remains sealed during pumping and shut-in, then opens gradually during Phase 8 to safely bleed pressure back to the tank.',
    failureRiskAr: 'صمام خنق شبه مفتوح يتسبب بهبوط سريع للضغط أثناء فترة الإغلاق.',
    failureRiskEn: 'Partially open choke leaks down pressure rapidly during the shut-in observation hold.',
    cameraPreset: 'crew',
  },
  {
    id: 'pressure_gauges',
    order: 10,
    nameAr: 'مقاييس الضغط المعايرة ومسجل المخطط',
    nameEn: 'Dual Calibrated Pressure Gauges & Chart Recorder',
    zone: 'SURFACE',
    spec: '0.25% FS Accuracy / Analog + Digital Log',
    rating: '0 – 5,000 / 10,000 psi',
    roleAr: 'مراقبة مزدوجة لضغط عمود الحفر (SPP) وضغط الفراغ الحلقي (Annulus) للتأكد من تطابق القراءات.',
    roleEn: 'Cross-checks drillpipe standpipe pressure (SPP) against annulus casing pressure for true static verification.',
    failureRiskAr: 'وجود فرق غير مفسر بين المقياسين يدل على انسداد أو هواء محبوس أو خطأ معايرة.',
    failureRiskEn: 'Divergence between gauges flags plugged lines, trapped air, or calibration drift.',
    cameraPreset: 'cement_unit',
  },
  {
    id: 'drillstring_bit',
    order: 11,
    nameAr: 'عمود الحفر والمثقاب',
    nameEn: 'Drillstring & Drill Bit (Parked Inside Shoe)',
    zone: 'SUBSURFACE',
    spec: 'API 5DP 5" Grade S-135 + PDC/Tricone Bit',
    rating: 'Internal Bore Path',
    roleAr: 'يوصل الطين المضغوط نحو الأسفل، ويُسحب المثقاب داخل البطانة قبل الفحص مباشرة لتفادي انحشاره.',
    roleEn: 'Conveys pressurized mud downhole; bit is pulled safely inside the casing shoe before closing the BOP.',
    failureRiskAr: 'ترك المثقاب في الجزء المكشوف يعرض البئر لاحتمال الاحتجاز الميكانيكي أثناء الفحص.',
    failureRiskEn: 'Leaving the bit in open hole risks sticking if the wellbore packs off or fractures close.',
    cameraPreset: 'shoe',
  },
  {
    id: 'casing_string',
    order: 12,
    nameAr: 'أنابيب البطانة ووصلات التوصيل',
    nameEn: 'Casing String & API BTC Couplings',
    zone: 'SUBSURFACE',
    spec: 'API 5CT (e.g., 9-5/8" 47 lb/ft P-110/N-80)',
    rating: 'Burst > Max Test Pressure',
    roleAr: 'العمود الفولاذي المثبّت بالإسمنت والذي يحمي الطبقات العليا ويتمدد مرونياً بشكل ضئيل عند ارتفاع الضغط.',
    roleEn: 'Cemented steel pipe isolating shallow formations and expanding slightly under linear elastic test compression.',
    failureRiskAr: 'يجب أن يكون ضغط انفجار البطانة أعلى بهامش أمان واضح من أقصى ضغط اختبار متوقع.',
    failureRiskEn: 'Casing burst rating must safely exceed maximum anticipated surface test pressure.',
    cameraPreset: 'shoe',
  },
  {
    id: 'cement_sheath',
    order: 13,
    nameAr: 'غلاف الإسمنت الملتحم',
    nameEn: 'Bonded Cement Sheath',
    zone: 'SUBSURFACE',
    spec: 'API Class G Cement + Evaluation Log',
    rating: 'Hydraulic Isolation Seal',
    roleAr: 'يغلق الفراغ الحلقي بين البطانة وجدار الصخر، ويمنع تسرّب ضغط الفحص إلى الطبقات الضعيفة أعلى الحذاء.',
    roleEn: 'Seals the casing-to-rock annulus so test pressure loads only the intended open-hole interval beneath the shoe.',
    failureRiskAr: 'تشكّل قنوات إسمنت رديئة (Cement Channeling) هو السبب الأول لنتائج LOT المنخفضة والكاذبة.',
    failureRiskEn: 'Cement channeling behind casing is the #1 cause of artificially low, failed LOT readings.',
    cameraPreset: 'shoe',
  },
  {
    id: 'float_collar',
    order: 14,
    nameAr: 'طوق الطفو ذو الصمام اللارجعي',
    nameEn: 'Float Collar (Drilled Out Shoe Track)',
    zone: 'SUBSURFACE',
    spec: 'PDC-Drillable Check Valve Sub',
    rating: '1–2 Joints Above Shoe',
    roleAr: 'يوضع فوق حذاء البطانة لمنع ارتداد الإسمنت أثناء التسميت، ويُحفر جزءه الداخلي في الخطوة الأولى قبل LOT.',
    roleEn: 'One-way valve sub positioned 1–2 joints above the shoe to prevent cement U-tubing; drilled out prior to LOT.',
    failureRiskAr: 'بقاء مخلفات مطاط أو قطع إسمنت حوله قد يعوق انتظام نقل الضغط.',
    failureRiskEn: 'Debris left from drilling out the float collar can impede smooth hydraulic communication.',
    cameraPreset: 'shoe',
  },
  {
    id: 'casing_shoe',
    order: 15,
    nameAr: 'حذاء البطانة التوجيهي',
    nameEn: 'Casing Guide Shoe',
    zone: 'SUBSURFACE',
    spec: 'API 5CT Guide Shoe (Weakest Control Point)',
    rating: 'Governing TVD Datum',
    roleAr: 'الحد الفاصل بين الفولاذ المقوى والطبقة الصخرية المفتوحة، وغالباً ما يكون أضعف نقطة تتحكم في MAASP.',
    roleEn: 'Steel-to-rock transition point and governing TVD datum for calculating MAASP throughout the next hole section.',
    failureRiskAr: 'استخدام MD بدل TVD في بئر مائل يعطي قيمة MAASP مضللة وخطرة جداً!',
    failureRiskEn: 'Using MD instead of TVD on a deviated well dangerously overestimates allowable MAASP.',
    cameraPreset: 'shoe',
  },
  {
    id: 'open_hole_rathole',
    order: 16,
    nameAr: 'الحفرة الجديدة المكشوفة أسفل الحذاء (3–5 م)',
    nameEn: 'Fresh Open-Hole Rat-Hole (3–5 m / 10–15 ft)',
    zone: 'SUBSURFACE',
    spec: 'Drilled Native Formation — Test Interval',
    rating: 'Exact LOT Fracture Zone',
    roleAr: 'هذا هو المكان الحقيقي الذي يحدث فيه اختبار التسرب! تُعرَّض الصخور البِكر هنا مباشرة للضغط حتى يبدأ أول شق مجهري (LOP).',
    roleEn: 'The exact interval where the Leak-Off Test occurs: native rock absorbs hydrostatic + pump pressure until the first micro-fracture opens.',
    failureRiskAr: 'إذا كان الحفر أقصر من اللازم نفحص إسمنتاً فقط؛ وإذا كان طويلاً جداً قد نصطدم بطبقة ضعيفة مختلفة.',
    failureRiskEn: 'Too short tests cement only; too long risks exposing a weaker unrelated lithology below the shoe.',
    cameraPreset: 'shoe',
  },
];

export interface AuthoritativeSource {
  id: string;
  code: string;
  title: string;
  authors: string;
  year: string;
  scopeAr: string;
  scopeEn: string;
}

export const AUTHORITATIVE_SOURCES: AuthoritativeSource[] = [
  {
    id: 'api53',
    code: 'API Std 53',
    title: 'Blowout Prevention Equipment Systems for Drilling Wells (5th Ed.)',
    authors: 'American Petroleum Institute',
    year: '2018',
    scopeAr: 'متطلبات موانع الانفجار الحلقية والكباشية ووحدة المراكم الهيدروليكية (Koomey) واختبارات الضغط.',
    scopeEn: 'BOP stack design, Koomey accumulator sizing, and well-control pressure testing requirements.',
  },
  {
    id: 'api59',
    code: 'API RP 59',
    title: 'Recommended Practice for Well Control Operations',
    authors: 'American Petroleum Institute',
    year: '2006',
    scopeAr: 'الإجراءات القياسية للتحكم بالآبار وحساب الضغط الهيدروستاتيكي وMAASP وأمان حذاء البطانة.',
    scopeEn: 'Standard well-control operations, hydrostatic calculations, MAASP limits, and shoe integrity checks.',
  },
  {
    id: 'iwcf',
    code: 'IWCF L3/L4',
    title: 'Surface & Subsea Well Control Curriculum — Formation Strength & Kill Sheet',
    authors: 'International Well Control Forum',
    year: '2024',
    scopeAr: 'معادلات اختبار قوة الطبقة (A, B, C) وحساب MAASP الأولي وبعد القتل، والتمييز الصارم بين TVD وMD.',
    scopeEn: 'Official formation strength equations (A, B, C), initial/adjusted MAASP, and strict TVD vs. MD separation.',
  },
  {
    id: 'spe37589',
    code: 'SPE 37589',
    title: 'Pressure Integrity Test Interpretation',
    authors: 'D. P. Postler (Exxon Production Research)',
    year: '1997',
    scopeAr: 'المرجع الكلاسيكي لتفسير منحنى LOT: كسر الجل الأولي، الميل الخطي المستقيم، الانحراف، وكشف قنوات الإسمنت والتسرب السطحي.',
    scopeEn: 'Classic diagnostic guide covering gel-break toes, linear elastic slope, departure picking, channeling, and surface leaks.',
  },
  {
    id: 'spe47235',
    code: 'SPE 47235',
    title: 'A Comparison of Leak-Off Test and Extended Leak-Off Test Data for Stress Estimation',
    authors: 'M. A. Addis, T. H. Hanssen, N. Yassir, D. R. Willoughby, P. Enever',
    year: '1998',
    scopeAr: 'تحليل اختبار XLOT التفصيلي: LOP وFBP وFPP وISIP وتقدير الإجهاد الأفقي الأدنى (σ_h,min).',
    scopeEn: 'Extended LOT interpretation of LOP, FBP, FPP, ISIP, and minimum horizontal stress (σ_h,min) estimation.',
  },
  {
    id: 'bourgoyne',
    code: 'SPE Vol. 2',
    title: 'Applied Drilling Engineering (Chapter 6: Formation Pore Pressure & Fracture Resistance)',
    authors: 'A. T. Bourgoyne Jr., K. K. Millheim, M. E. Chenevert, F. S. Young Jr.',
    year: '1986',
    scopeAr: 'الأساس الرياضي لتدرج الكسر، نافذة طين الحفر الآمنة (Mud Window)، وميكانيكا تكسير الصخور حول الحفرة.',
    scopeEn: 'Mathematical foundation for fracture gradient, safe mud window design, and wellbore rock mechanics.',
  },
  {
    id: 'petrowiki',
    code: 'SPE PetroWiki',
    title: 'Leak-Off Test (LOT) & Formation Integrity Test (FIT)',
    authors: 'Society of Petroleum Engineers',
    year: 'Online Ref.',
    scopeAr: 'التصنيف العملي بين LOT وFIT وXLOT وتحديد أطوال الحفرة الجديدة (3–5 م) ومعدلات الضخ القياسية.',
    scopeEn: 'Field taxonomy distinguishing LOT, FIT, and XLOT, open-hole test lengths (3–5 m), and pumping rates.',
  },
];
