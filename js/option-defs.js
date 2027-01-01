/* Zentrale Definition aller Checkbox-Optionen.
   Neue Ja/Nein-Option = hier eine Zeile + Code, der opts.<key> nutzt. */
export const OPTION_DEFS = [
  { key:'turtle',    def:false, label:{ de:'🐢 Schildkröte: langsame Aussprache', th:'🐢 เต่า: อ่านช้าลง' } },
  { key:'examples',  def:true,  label:{ de:'Beispielsätze anzeigen', th:'แสดงตัวอย่างประโยค' } },
  { key:'sound',     def:true,  label:{ de:'🔔 Soundeffekte', th:'🔔 เสียงเอฟเฟกต์' } },
  { key:'swipeHint', def:true,  label:{ de:'↔️ Wisch-Legende anzeigen', th:'↔️ แสดงคำแนะนำการปัด' } },
];

export const DAILY_GOAL_RANGE = { min: 20, max: 300, step: 10 };

export const OPTION_DEFAULTS = {
  fontSize: 'normal',
  dailyGoal: 100,
  ...Object.fromEntries(OPTION_DEFS.map(o => [o.key, o.def])),
};