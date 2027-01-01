export const OPTION_DEFS = [
  { key:'turtle',    def:false, label:{ de:'🐢 Schildkröte: langsame Aussprache', th:'🐢 เต่า: อ่านช้าลง' } },
  { export const OPTION_DEFS = [
  { key:'turtle',    def:false, label:{ de:'🐢 Schildkröte: langsame Aussprache', th:'🐢 เต่า: อ่านช้าลง' } },
  { key:'examples',  def:true,  label:{ de:'Beispielsätze anzeigen', th:'แสดงตัวอย่างประโยค' } },
  { key:'sound',     def:true,  label:{ de:'🔔 Soundeffekte', th:'🔔 เสียงเอฟเฟกต์' } },
  { key:'swipeHint', def:true,  label:{ de:'↔️ Wisch-Legende anzeigen', th:'↔️ แสดงคำแนะนำการปัด' } },
  { key:'devMode',   def:false, label:{ de:'🛠️ Entwicklermodus', th:'🛠️ โหมดนักพัฒนา' } },
];

export const DAILY_GOAL_RANGE = { min: 20, max: 300, step: 10 };

export const THEMES = [
  { key:'orange', label:{ de:'Orange', th:'ส้ม' },     dot:'#e05a3a' },
  { key:'ozean',  label:{ de:'Ozean',  th:'ทะเล' },    dot:'#2a7fbf' },
  { key:'wald',   label:{ de:'Wald',   th:'ป่า' },     dot:'#3a8a4a' },
  { key:'rose',   label:{ de:'Rosé',   th:'กุหลาบ' },  dot:'#c85a8a' },
  { key:'nacht',  label:{ de:'Nacht',  th:'กลางคืน' }, dot:'#ff934f' },
];

export const QUIZ_DIRECTIONS = [
  { key:'normal',  label:{ de:'Wort → Bedeutung', th:'คำ → ความหมาย' } },
  { key:'reverse', label:{ de:'Bedeutung → Wort', th:'ความหมาย → คำ' } },
  { key:'random',  label:{ de:'Zufällig',         th:'สุ่ม' } },
];

export const OPTION_DEFAULTS = {
  fontSize: 'normal',
  dailyGoal: 100,
  theme: 'orange',
  quizDirection: 'normal',
  ...Object.fromEntries(OPTION_DEFS.map(o => [o.key, o.def])),
};',  def:true,  label:{ de:'Beispielsätze anzeigen', th:'แสดงตัวอย่างประโยค' } },
  { key:'sound',     def:true,  label:{ de:'🔔 Soundeffekte', th:'🔔 เสียงเอฟเฟกต์' } },
  { key:'swipeHint', def:true,  label:{ de:'↔️ Wisch-Legende anzeigen', th:'↔️ แสดงคำแนะนำการปัด' } },
];

export const DAILY_GOAL_RANGE = { min: 20, max: 300, step: 10 };

export const THEMES = [
  { key:'orange', label:{ de:'Orange', th:'ส้ม' },     dot:'#e05a3a' },
  { key:'ozean',  label:{ de:'Ozean',  th:'ทะเล' },    dot:'#2a7fbf' },
  { key:'wald',   label:{ de:'Wald',   th:'ป่า' },     dot:'#3a8a4a' },
  { key:'rose',   label:{ de:'Rosé',   th:'กุหลาบ' },  dot:'#c85a8a' },
  { key:'nacht',  label:{ de:'Nacht',  th:'กลางคืน' }, dot:'#ff934f' },
];

export const OPTION_DEFAULTS = {
  fontSize: 'normal',
  dailyGoal: 100,
  theme: 'orange',
  ...Object.fromEntries(OPTION_DEFS.map(o => [o.key, o.def])),
};