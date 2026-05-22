
export const SACRAMENTO = {};

SACRAMENTO.attributes = {
  fisico: "SACRAMENTO.AttrFisico",
  velocidade: "SACRAMENTO.AttrVelocidade",
  intelecto: "SACRAMENTO.AttrIntelecto",
  coragem: "SACRAMENTO.AttrCoragem",
};

SACRAMENTO.antecedentes = {
  atencao: "SACRAMENTO.AntAtencao",
  medicina: "SACRAMENTO.AntMedicina",
  montaria: "SACRAMENTO.AntMontaria",
  negocios: "SACRAMENTO.AntNegocios",
  roubo: "SACRAMENTO.AntRoubo",
  suor: "SACRAMENTO.AntSuor",
  tradicao: "SACRAMENTO.AntTradicao",
  violencia: "SACRAMENTO.AntViolencia",
};

SACRAMENTO.weaponTypes = {
  firearm: "SACRAMENTO.WeaponFirearm",
  melee: "SACRAMENTO.WeaponMelee",
  explosive: "SACRAMENTO.WeaponExplosive",
  thrown: "SACRAMENTO.WeaponThrown",
};

SACRAMENTO.damageTypes = {
  vida: "SACRAMENTO.DamageVida",
  dor: "SACRAMENTO.DamageDor",
};

SACRAMENTO.ranges = {
  curto: "SACRAMENTO.RangeCurto",
  medio: "SACRAMENTO.RangeMedio",
  longo: "SACRAMENTO.RangeLongo",
};

SACRAMENTO.skillTypes = {
  combat: "SACRAMENTO.SkillCombat",
  profession: "SACRAMENTO.SkillProfession",
};

SACRAMENTO.redemptionTrails = {
  fuga: "SACRAMENTO.TrailFuga",
  vinganca: "SACRAMENTO.TrailVinganca",
  divida: "SACRAMENTO.TrailDivida",
  remorso: "SACRAMENTO.TrailRemorso",
  ambicao: "SACRAMENTO.TrailAmbicao",
  recomeco: "SACRAMENTO.TrailRecomeco",
};

SACRAMENTO.coverDefense = {
  none: 5,
  partial: 6,
  full: 7,
  surprised: 3,
};

SACRAMENTO.xpTable = {
  1: 0,
  2: 10,
  3: 20,
  4: 30,
  5: 45,
  6: 65,
};

SACRAMENTO.levelBonuses = {
  2: { vida: true, antecedente: 1, habilidade: 1 },
  3: { atributo: 1, habilidade: 1 },
  4: { vida: true, atributo: 1, habilidade: 1 },
  5: { vida: true, atributo: 1 },
  6: { vida: 3, atributo: 1, habilidade: 1 },
};
