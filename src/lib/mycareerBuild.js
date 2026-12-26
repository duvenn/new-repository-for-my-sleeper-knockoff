export const MYCAREER_ATTRIBUTE_BUDGET = 600;
export const MYCAREER_ATTRIBUTE_MIN = 50;
export const MYCAREER_ATTRIBUTE_MAX = 99;

export const MYCAREER_SKILL_GROUPS = [
  { id: 'finishing', label: 'FINISHING', skills: [
    { id: 'closeShot', label: 'Close Shot' },
    { id: 'drivingLayup', label: 'Driving Layup' },
    { id: 'drivingDunk', label: 'Driving Dunk' },
  ] },
  { id: 'shooting', label: 'SHOOTING', skills: [
    { id: 'midRange', label: 'Mid-Range' },
    { id: 'threePoint', label: 'Three-Point Shot' },
    { id: 'freeThrow', label: 'Free Throw' },
  ] },
  { id: 'playmaking', label: 'PLAYMAKING', skills: [
    { id: 'passAccuracy', label: 'Pass Accuracy' },
    { id: 'ballHandle', label: 'Ball Handle' },
    { id: 'speedWithBall', label: 'Speed With Ball' },
  ] },
  { id: 'defense', label: 'DEFENSE', skills: [
    { id: 'perimeterDefense', label: 'Perimeter Defense' },
    { id: 'steal', label: 'Steal' },
    { id: 'block', label: 'Block' },
  ] },
  { id: 'physical', label: 'PHYSICALS', skills: [
    { id: 'speed', label: 'Speed' },
    { id: 'agility', label: 'Agility' },
    { id: 'strength', label: 'Strength' },
  ] },
];

export const MYCAREER_ARCHETYPES = [
  'Two-Way Shot Creator',
  '3-Level Scorer',
  'Slashing Playmaker',
  'Floor General',
  '3&D Wing',
  'Lockdown Defender',
  'Stretch Big',
  'Inside Anchor',
  'Glass-Cleaning Finisher',
];

export const MYCAREER_HEIGHTS = [
  '5\'10"', '5\'11"', '6\'0"', '6\'1"', '6\'2"', '6\'3"', '6\'4"',
  '6\'5"', '6\'6"', '6\'7"', '6\'8"', '6\'9"', '6\'10"', '6\'11"',
  '7\'0"', '7\'1"', '7\'2"', '7\'3"',
];

export const MYCAREER_SKIN_TONES = ['#8b573c','#a96d4d','#c58a68','#d9a17e','#edc3a1','#f4d4b5'];
export const MYCAREER_HAIR_STYLES = ['Short Fade','Waves','Twists','Braids','Afro','Buzz Cut'];
export const MYCAREER_HANDS = ['Right','Left'];

export function createDefaultMyCareerBuild() {
  const attributes = {};
  MYCAREER_SKILL_GROUPS.forEach(group => group.skills.forEach(skill => { attributes[skill.id] = 65; }));
  return {
    version: 2,
    name: 'MyPlayer',
    number: 0,
    position: 'PG',
    height: '6\'5"',
    weight: 195,
    wingspan: '6\'8"',
    archetype: 'Two-Way Shot Creator',
    handedness: 'Right',
    appearance: { skinTone: MYCAREER_SKIN_TONES[2], hairStyle: 'Short Fade' },
    attributes,
  };
}

export function normalizeMyCareerBuild(raw) {
  const base = createDefaultMyCareerBuild();
  if (!raw || typeof raw !== 'object') return base;
  const attributes = { ...base.attributes };
  MYCAREER_SKILL_GROUPS.forEach(group => group.skills.forEach(skill => {
    const value = Number(raw.attributes?.[skill.id]);
    attributes[skill.id] = Number.isFinite(value)
      ? Math.max(MYCAREER_ATTRIBUTE_MIN, Math.min(MYCAREER_ATTRIBUTE_MAX, Math.round(value)))
      : base.attributes[skill.id];
  }));
  return {
    ...base,
    ...raw,
    version: 2,
    name: String(raw.name || base.name).slice(0, 24),
    number: Math.max(0, Math.min(99, Math.round(Number(raw.number) || 0))),
    position: ['PG','SG','SF','PF','C'].includes(raw.position) ? raw.position : base.position,
    height: MYCAREER_HEIGHTS.includes(raw.height) ? raw.height : base.height,
    weight: Math.max(150, Math.min(300, Math.round(Number(raw.weight) || base.weight))),
    archetype: MYCAREER_ARCHETYPES.includes(raw.archetype) ? raw.archetype : base.archetype,
    handedness: MYCAREER_HANDS.includes(raw.handedness) ? raw.handedness : base.handedness,
    appearance: {
      ...base.appearance,
      ...(raw.appearance || {}),
      skinTone: MYCAREER_SKIN_TONES.includes(raw.appearance?.skinTone) ? raw.appearance.skinTone : base.appearance.skinTone,
      hairStyle: MYCAREER_HAIR_STYLES.includes(raw.appearance?.hairStyle) ? raw.appearance.hairStyle : base.appearance.hairStyle,
    },
    attributes,
  };
}

export function getMyCareerPointsSpent(attributes = {}) {
  return MYCAREER_SKILL_GROUPS.reduce((total, group) => total + group.skills.reduce((sum, skill) => {
    const value = Number(attributes[skill.id]) || MYCAREER_ATTRIBUTE_MIN;
    return sum + Math.max(0, value - MYCAREER_ATTRIBUTE_MIN);
  }, 0), 0);
}

export function updateMyCareerAttribute(build, attributeId, value) {
  const nextValue = Math.max(MYCAREER_ATTRIBUTE_MIN, Math.min(MYCAREER_ATTRIBUTE_MAX, Math.round(Number(value) || MYCAREER_ATTRIBUTE_MIN)));
  const current = normalizeMyCareerBuild(build);
  const skills = MYCAREER_SKILL_GROUPS.flatMap(group => group.skills);
  if (!skills.some(skill => skill.id === attributeId)) return current;
  const attributes = { ...current.attributes, [attributeId]: nextValue };
  if (getMyCareerPointsSpent(attributes) > MYCAREER_ATTRIBUTE_BUDGET) return current;
  return { ...current, attributes };
}

export function getMyCareerOverall(build) {
  const b = normalizeMyCareerBuild(build);
  const a = b.attributes;
  const weights = {
    PG: { passAccuracy:.14,ballHandle:.14,speedWithBall:.12,threePoint:.11,drivingLayup:.10,perimeterDefense:.09,speed:.10,midRange:.08,steal:.06,freeThrow:.06,agility:.05 },
    SG: { threePoint:.15,midRange:.13,drivingLayup:.11,ballHandle:.10,drivingDunk:.08,perimeterDefense:.10,speed:.10,agility:.08,freeThrow:.06,steal:.05,passAccuracy:.04 },
    SF: { threePoint:.11,midRange:.10,drivingLayup:.10,drivingDunk:.10,perimeterDefense:.10,steal:.07,block:.06,speed:.09,agility:.08,strength:.07,ballHandle:.06,closeShot:.06 },
    PF: { closeShot:.10,drivingDunk:.10,midRange:.08,threePoint:.08,block:.12,rebound:.0,strength:.12,agility:.07,speed:.07,perimeterDefense:.08,steal:.05,freeThrow:.03 },
    C: { closeShot:.13,drivingDunk:.12,block:.14,strength:.13,standingDunk:.0,midRange:.06,threePoint:.06,defensiveRebound:.0,agility:.06,speed:.06,perimeterDefense:.06,freeThrow:.04,passAccuracy:.08 },
  };
  const selected = weights[b.position] || weights.PG;
  const entries = Object.entries(selected);
  const weightTotal = entries.reduce((sum, [,weight]) => sum + weight, 0);
  const rating = entries.reduce((sum, [key,weight]) => sum + (Number(a[key]) || 65) * weight, 0) / weightTotal;
  return Math.max(60, Math.min(99, Math.round(rating)));
}

export function getMyCareerBuildStorageKey(userId) {
  return 'courtside-mycareer-build-v2:' + String(userId || 'developer');
}
