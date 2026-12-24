import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save, UserCheck } from 'lucide-react';
import { Hotel } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { SALARY_RULE_LABEL, salaryRuleOf, type SalaryRule } from '@directstay/shared/lib/staffSalary';

interface Props {
  activeHotel: Hotel;
  onUpdateGlobalHotels: (hotels: Hotel[]) => void;
  onAddAuditLog?: (action: string, details: string) => void;
}

type AttendanceMode = 'punch' | 'simple';

const ATTENDANCE: Array<{ id: AttendanceMode; title: string; text: string }> = [
  { id: 'punch', title: 'With Clock In / Out time', text: 'Attendance records the action (Clock In / Clock Out) and the time, plus the day status.' },
  { id: 'simple', title: 'Status only', text: 'Attendance shows only Employee, Date and Status (Present / Half Day / On Leave / Absent). No action or time.' },
];

const SALARY: Array<{ id: SalaryRule; text: string }> = [
  {
    id: 'paid-leaves',
    text: '4 paid leaves a month. Each unused leave is paid extra (salary ÷ 30 per day); each leave above 4 is cut. Days without attendance count as absent.',
  },
  {
    id: 'weekly-off-bonus',
    text:
      'Pay = (days present + weekly-off days) × salary ÷ 30. One weekly-off day for every 7 days present (7 → 8, 14 → 16, 21 → 24); ' +
      '26 or more days present → 4 days (30 days present = 34 days pay, 31 = 35). Half Day counts as half.',
  },
];

/** Property Setup → Attendance & Salary Rules. */
export default function HrmRulesSettingsView({ activeHotel, onUpdateGlobalHotels, onAddAuditLog }: Props) {
  const savedAttendance: AttendanceMode = activeHotel.attendanceMode === 'simple' ? 'simple' : 'punch';
  const savedSalary = salaryRuleOf(activeHotel);
  const [attendance, setAttendance] = useState<AttendanceMode>(savedAttendance);
  const [salary, setSalary] = useState<SalaryRule>(savedSalary);
  const hotelAttendanceMode = activeHotel.attendanceMode;
  const hotelSalaryRule = activeHotel.salaryRule;
  useEffect(() => {
    setAttendance(hotelAttendanceMode === 'simple' ? 'simple' : 'punch');
    setSalary(salaryRuleOf({ salaryRule: hotelSalaryRule }));
  }, [activeHotel.id, hotelAttendanceMode, hotelSalaryRule]);

  const save = () => {
    if (attendance === savedAttendance && salary === savedSalary && activeHotel.salaryRule && activeHotel.attendanceMode) {
      showToast('Nothing changed.', 'info');
      return;
    }
    onUpdateGlobalHotels([{ ...activeHotel, attendanceMode: attendance, salaryRule: salary }]);
    onAddAuditLog?.(
      'Attendance & Salary Rules Updated',
      `Attendance: ${attendance === 'simple' ? 'Status only' : 'With Clock In / Out time'}. Salary rule: ${SALARY_RULE_LABEL[salary]} (was ${SALARY_RULE_LABEL[savedSalary]}).`
    );
    showToast('Attendance & salary rules saved.', 'success', 4000, 'HRM Rules');
  };

  const card = (on: boolean) =>
    `text-left rounded-2xl border p-4 transition ${on ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200' : 'border-slate-200 hover:border-slate-300'}`;

  return (
    <div className="bg-white border border-luxury-brown-100 rounded-3xl p-6 shadow-sm space-y-5" id="hrm-rules-settings">
      <div>
        <h3 className="text-base font-extrabold text-luxury-brown-900 flex items-center gap-2">
          <UserCheck className="w-4 h-4" /> Attendance &amp; Salary Rules
        </h3>
        <p className="text-xs text-luxury-brown-500 mt-1">Used by HRM → Staff Attendance and Monthly Salary &amp; Payroll.</p>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-700">Attendance</div>
        <div className="grid md:grid-cols-2 gap-3" role="radiogroup" aria-label="Attendance mode">
          {ATTENDANCE.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={attendance === o.id} data-testid={`attendance-mode-${o.id}`} onClick={() => setAttendance(o.id)} className={card(attendance === o.id)}>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm text-slate-900">{o.title}</span>
                {attendance === o.id && <CheckCircle2 className="w-4 h-4 text-emerald-600 ml-auto" />}
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{o.text}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-700">Monthly salary</div>
        <div className="grid md:grid-cols-2 gap-3" role="radiogroup" aria-label="Salary rule">
          {SALARY.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={salary === o.id} data-testid={`salary-rule-${o.id}`} onClick={() => setSalary(o.id)} className={card(salary === o.id)}>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm text-slate-900">{SALARY_RULE_LABEL[o.id]}</span>
                {salary === o.id && <CheckCircle2 className="w-4 h-4 text-emerald-600 ml-auto" />}
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{o.text}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={save}
          data-testid="hrm-rules-save"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-luxury-brown-900 text-white text-xs font-bold hover:bg-luxury-brown-800"
        >
          <Save className="w-3.5 h-3.5" /> Save Rules
        </button>
      </div>
    </div>
  );
}
