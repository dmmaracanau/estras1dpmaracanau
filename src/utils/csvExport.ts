import { Shift } from '../types';
import { getEquipe } from './dateUtils';

export function exportMonthToCSV(shiftsData: Record<string, Shift[]>, currentView: Date) {
  const currentYearStr = String(currentView.getFullYear());
  const currentMonthStr = String(currentView.getMonth() + 1).padStart(2, '0');
  const monthPrefix = `${currentYearStr}-${currentMonthStr}`;

  let csvContent = "\ufeffData;Mês;Equipe;Turno;Horário;Policial (OIP);Status;Motivo / Observação\n";

  const days = Object.keys(shiftsData)
    .filter(dateStr => dateStr.startsWith(monthPrefix))
    .sort();

  days.forEach(dateStr => {
    const [y, m, d] = dateStr.split('-');
    const formattedDate = `${d}/${m}/${y}`;
    const eq = getEquipe(dateStr);
    const shifts = shiftsData[dateStr] || [];

    shifts.forEach(s => {
      const isFilled = Boolean(s.name && s.name.trim() !== '');
      const statusText = isFilled ? 'Preenchida' : 'Disponível';
      const nameText = isFilled ? s.name.replace(/;/g, ',') : 'Vaga Aberta';
      const periodoText = s.periodo || 'Diurno';
      const horarioText = s.horario ? s.horario.replace(/;/g, ',') : '08:00 às 20:00';
      const motivoText = s.motivo ? s.motivo.replace(/;/g, ',') : 'Escala Extra OIP';

      csvContent += `${formattedDate};${m}/${y};${eq};${periodoText};${horarioText};${nameText};${statusText};${motivoText}\n`;
    });
  });

  if (csvContent === "\ufeffData;Mês;Equipe;Turno;Horário;Policial (OIP);Status;Motivo / Observação\n") {
    alert("Não há vagas cadastradas neste mês para exportar.");
    return;
  }

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Escalas_Completas_${monthPrefix}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
