import jsPDF from 'jspdf';
import { Shift, UserProfile } from '../types';
import { getEquipe, formatClaimedAt } from './dateUtils';

// Helper to format date string YYYY-MM-DD to DD/MM/YYYY
function formatDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

// Helper to resolve full name and matriculaCpf or fallback name for an assigned officer
function getOfficerDetails(shift: Shift, usersList: UserProfile[] = []): { fullName: string; matriculaCpf: string } {
  if (!shift.name || shift.name.trim() === '') {
    return { fullName: '', matriculaCpf: '-' };
  }

  const cleanShiftName = shift.name.trim().toLowerCase();

  // 1. Match by officerUid
  let matchedUser: UserProfile | undefined;
  if (shift.officerUid) {
    matchedUser = usersList.find((u) => u.uid === shift.officerUid);
  }

  // 2. Match by name or fullName in usersList
  if (!matchedUser) {
    matchedUser = usersList.find(
      (u) =>
        (u.name && u.name.trim().toLowerCase() === cleanShiftName) ||
        (u.fullName && u.fullName.trim().toLowerCase() === cleanShiftName)
    );
  }

  if (matchedUser) {
    const fullName = (matchedUser.fullName && matchedUser.fullName.trim()) || (matchedUser.name && matchedUser.name.trim()) || shift.name.trim();
    const matriculaCpf = (matchedUser.matriculaCpf && matchedUser.matriculaCpf.trim()) || '-';
    return { fullName, matriculaCpf };
  }

  return {
    fullName: shift.name.trim(),
    matriculaCpf: '-',
  };
}

// Helper to resolve full name or fallback name for an assigned officer
function getOfficerDisplayName(shift: Shift, usersList: UserProfile[] = []): string {
  return getOfficerDetails(shift, usersList).fullName || shift.name.trim();
}

// 1. Export General Escala PDF (Organized by Day)
export function exportGeneralScalePDF(
  shiftsData: Record<string, Shift[]>,
  currentView: Date,
  institutionName = '1ª Delegacia de Polícia Civil de Maracanaú',
  usersList: UserProfile[] = []
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const year = currentView.getFullYear();
  const month = currentView.getMonth();
  const monthYearName = currentView.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).toUpperCase();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  let yPos = 15;

  // Header Banner
  doc.setFillColor(15, 23, 42); // Slate 900 / Official Police Navy
  doc.rect(10, 10, 190, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('POLÍCIA CIVIL DO ESTADO DO CEARÁ - PCCE', 15, 18);

  doc.setTextColor(217, 119, 6); // Police Gold Accent
  doc.setFontSize(10);
  doc.text(institutionName.toUpperCase(), 15, 24);

  doc.setTextColor(203, 213, 225);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`ESCALA DE SERVIÇO EXTRAORDINÁRIO — ${monthYearName}`, 15, 30);

  yPos = 43;

  const dates = Object.keys(shiftsData)
    .filter((d) => d.startsWith(monthPrefix))
    .sort();

  if (dates.length === 0) {
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(11);
    doc.text('Nenhuma escala cadastrada para este mês.', 15, yPos);
    doc.save(`Escala_Geral_${monthPrefix}.pdf`);
    return;
  }

  let globalRowIndex = 0;

  dates.forEach((dateStr) => {
    const shifts = shiftsData[dateStr] || [];
    if (shifts.length === 0) return;

    // Check page space for Day Header + Column Header
    if (yPos > 240) {
      doc.addPage();
      yPos = 15;
    }

    const eq = getEquipe(dateStr);
    const dateFormatted = formatDate(dateStr);

    // 1. Main Day Header Box (Dark Police Navy - #0f172a)
    doc.setFillColor(15, 23, 42);
    doc.rect(10, yPos, 190, 7.5, 'F');
    doc.setDrawColor(15, 23, 42);
    doc.rect(10, yPos, 190, 7.5, 'S');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(`DIA ${dateFormatted}  —  EQUIPE ${eq}`, 14, yPos + 5.2);

    yPos += 7.5;

    // 2. Column Header Line (Police Blue #1e3a8a with vertical column dividers)
    doc.setFillColor(30, 58, 138); // Police Blue-900 (#1e3a8a)
    doc.rect(10, yPos, 190, 6.5, 'F');
    doc.setDrawColor(30, 58, 138);
    doc.rect(10, yPos, 190, 6.5, 'S');

    // Vertical dividers in Header
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.2);
    [31, 57, 115, 145].forEach((xVal) => {
      doc.line(xVal, yPos, xVal, yPos + 6.5);
    });

    doc.setTextColor(255, 255, 255); // White text for column names
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('TURNO', 12, yPos + 4.5);
    doc.text('HORÁRIO', 33, yPos + 4.5);
    doc.text('NOME COMPLETO / STATUS', 59, yPos + 4.5);
    doc.text('MATRÍCULA / CPF', 117, yPos + 4.5);
    doc.text('MOTIVO / OBSERVAÇÃO', 147, yPos + 4.5);

    yPos += 6.5;

    // 3. Table Rows with Discrete Alternating Colors (Zebra Striping) and Vertical Division Lines
    shifts.forEach((s) => {
      globalRowIndex++;
      const isNight = s.periodo === 'Noturno' || (s.horario && s.horario.startsWith('20:'));
      const isFilled = Boolean(s.name && s.name.trim() !== '');

      const { fullName, matriculaCpf } = getOfficerDetails(s, usersList);

      const maxNameWidth = 54;
      const maxMatriculaWidth = 26;
      const maxMotivoWidth = 51;

      const motivoRaw = s.motivo && s.motivo.trim() !== '' ? s.motivo.trim() : '-';
      const nameRaw = isFilled ? fullName : '[VAGA DISPONÍVEL]';
      const matriculaRaw = isFilled ? matriculaCpf : '-';

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const motivoLines: string[] = doc.splitTextToSize(motivoRaw, maxMotivoWidth);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const matriculaLines: string[] = doc.splitTextToSize(matriculaRaw, maxMatriculaWidth);

      doc.setFont('helvetica', isFilled ? 'bold' : 'italic');
      doc.setFontSize(8.5);
      const nameLines: string[] = doc.splitTextToSize(nameRaw, maxNameWidth);

      const lineCount = Math.max(motivoLines.length, nameLines.length, matriculaLines.length, 1);
      const lineHeight = 3.8;
      const rowHeight = Math.max(8.5, 3.8 + lineCount * lineHeight);

      if (yPos + rowHeight > 275) {
        doc.addPage();
        yPos = 15;
      }

      // Discrete Zebra Striping: Even = White, Odd = Soft Police Ice Blue (#E8EEF5)
      if (globalRowIndex % 2 === 0) {
        doc.setFillColor(255, 255, 255); // Pure clean white
      } else {
        doc.setFillColor(232, 238, 245); // Soft police ice-blue/slate tint (#e8eef5)
      }
      doc.rect(10, yPos, 190, rowHeight, 'F');

      // Outer row border and vertical division lines
      doc.setDrawColor(180, 198, 220); // Soft Slate Border
      doc.setLineWidth(0.3);
      doc.rect(10, yPos, 190, rowHeight, 'S');

      // Draw vertical column division lines inside row
      [31, 57, 115, 145].forEach((xVal) => {
        doc.line(xVal, yPos, xVal, yPos + rowHeight);
      });

      // Period Badge Color
      if (isFilled) {
        doc.setFillColor(254, 226, 226); // Light red
      } else if (isNight) {
        doc.setFillColor(219, 234, 254); // Light blue
      } else {
        doc.setFillColor(209, 250, 229); // Light green
      }
      doc.rect(11, yPos + Math.max(1.5, (rowHeight - 5.5) / 2), 19, 5.5, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      if (isFilled) doc.setTextColor(185, 28, 28);
      else if (isNight) doc.setTextColor(29, 78, 216);
      else doc.setTextColor(4, 120, 87);

      doc.text(
        (s.periodo || (isNight ? 'Noturno' : 'Diurno')).toUpperCase(),
        11.5,
        yPos + Math.max(1.5, (rowHeight - 5.5) / 2) + 4
      );

      // Horario
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(s.horario || '08:00 as 20:00', 33, yPos + 5.2);

      // Officer Name / Status
      if (isFilled) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
      } else {
        doc.setFont('helvetica', 'italic');
        doc.setTextColor(100, 116, 139);
      }
      doc.setFontSize(8.5);
      nameLines.forEach((line, idx) => {
        doc.text(line, 59, yPos + 5.2 + idx * lineHeight);
      });

      // Matrícula / CPF
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      matriculaLines.forEach((line, idx) => {
        doc.text(line, 117, yPos + 5.2 + idx * lineHeight);
      });

      // Motivo / Observação
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      motivoLines.forEach((line, idx) => {
        doc.text(line, 147, yPos + 5.2 + idx * lineHeight);
      });

      yPos += rowHeight;
    });

    yPos += 2;
  });

  // Footer / Signature Section
  if (yPos > 245) {
    doc.addPage();
    yPos = 20;
  }

  yPos += 15;

  // Single Clean Signature Line
  doc.setLineWidth(0.4);
  doc.setDrawColor(71, 85, 105);
  doc.line(60, yPos, 150, yPos);

  // Clean, non-overlapping institutional signature text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('Polícia Civil do Estado do Ceará', 105, yPos + 5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('1ª Delegacia de Polícia de Maracanaú', 105, yPos + 9.5, { align: 'center' });

  doc.save(`Escala_Geral_${monthYearName.replace(/\s+/g, '_')}.pdf`);
}

// 2. Export User "Meu Calendário" PDF
export function exportUserPersonalCalendarPDF(
  userName: string,
  userEmail: string,
  shiftsData: Record<string, Shift[]>,
  currentView: Date,
  institutionName = '1ª Delegacia de Polícia Civil de Maracanaú'
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const year = currentView.getFullYear();
  const month = currentView.getMonth();
  const monthYearName = currentView.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).toUpperCase();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(10, 10, 190, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('POLÍCIA CIVIL DO ESTADO DO CEARÁ - PCCE', 15, 18);

  doc.setTextColor(217, 119, 6);
  doc.setFontSize(10);
  doc.text(institutionName.toUpperCase(), 15, 24);

  doc.setTextColor(59, 130, 246);
  doc.setFontSize(11);
  doc.text(`MEU CALENDÁRIO DE SERVIÇO EXTRA — ${monthYearName}`, 15, 31);

  let yPos = 48;

  // Officer Profile Summary Box
  doc.setFillColor(241, 245, 249);
  doc.rect(10, yPos, 190, 16, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(10, yPos, 190, 16);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`SERVIDORES / OIP: ${userName.toUpperCase()}`, 15, yPos + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`E-mail: ${userEmail || 'N/A'}`, 15, yPos + 11);

  // Find all shifts assigned to this officer
  const userShifts: { dateStr: string; shift: Shift }[] = [];

  Object.keys(shiftsData)
    .filter((d) => d.startsWith(monthPrefix))
    .sort()
    .forEach((dateStr) => {
      const shifts = shiftsData[dateStr] || [];
      shifts.forEach((s) => {
        if (s.name && s.name.trim().toLowerCase() === userName.trim().toLowerCase()) {
          userShifts.push({ dateStr, shift: s });
        }
      });
    });

  const totalHours = userShifts.length * 12;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(16, 185, 129);
  doc.text(`TOTAL DE HORAS NO MÊS: ${totalHours}h (${userShifts.length} plantões)`, 120, yPos + 6);

  yPos += 24;

  if (userShifts.length === 0) {
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'italic');
    doc.text('Você não possui vagas extras agendadas para este mês.', 15, yPos);
    doc.save(`Meu_Calendario_${userName.replace(/\s+/g, '_')}_${monthPrefix}.pdf`);
    return;
  }

  // Column Header Bar (Police Blue Highlight with vertical dividers)
  doc.setFillColor(30, 58, 138); // Police Blue-900 (#1e3a8a)
  doc.rect(10, yPos, 190, 7, 'F');
  doc.setDrawColor(30, 58, 138);
  doc.rect(10, yPos, 190, 7, 'S');

  // Vertical dividers in header
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.2);
  [36, 62, 100, 140].forEach((xVal) => {
    doc.line(xVal, yPos, xVal, yPos + 7);
  });

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('DATA', 13, yPos + 4.8);
  doc.text('EQUIPE', 39, yPos + 4.8);
  doc.text('PERÍODO', 65, yPos + 4.8);
  doc.text('HORÁRIO', 103, yPos + 4.8);
  doc.text('MOTIVO / OBSERVAÇÃO', 143, yPos + 4.8);

  yPos += 7;

  userShifts.forEach(({ dateStr, shift }, rowIndex) => {
    const dateFormatted = formatDate(dateStr);
    const eq = getEquipe(dateStr);
    const isNight = shift.periodo === 'Noturno' || (shift.horario && shift.horario.startsWith('20:'));

    const maxMotivoWidth = 52;
    const motivoRaw = shift.motivo && shift.motivo.trim() !== '' ? shift.motivo.trim() : 'Escala Extra OIP';

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const motivoLines: string[] = doc.splitTextToSize(motivoRaw, maxMotivoWidth);

    const lineCount = Math.max(motivoLines.length, 1);
    const lineHeight = 3.8;
    const rowHeight = Math.max(8.5, 3.5 + lineCount * lineHeight);

    if (yPos + rowHeight > 265) {
      doc.addPage();
      yPos = 15;
    }

    // Zebra Striping Background
    if (rowIndex % 2 === 0) {
      doc.setFillColor(255, 255, 255); // White
    } else {
      doc.setFillColor(232, 238, 245); // Soft Light Blue-Slate (#e8eef5)
    }
    doc.rect(10, yPos, 190, rowHeight, 'F');

    doc.setDrawColor(180, 198, 220);
    doc.setLineWidth(0.3);
    doc.rect(10, yPos, 190, rowHeight, 'S');

    // Vertical column dividers in row
    [36, 62, 100, 140].forEach((xVal) => {
      doc.line(xVal, yPos, xVal, yPos + rowHeight);
    });

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(dateFormatted, 12, yPos + 5.2);

    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Eq. ${eq}`, 39, yPos + 5.2);

    // Period Pill
    doc.setFont('helvetica', 'bold');
    if (isNight) {
      doc.setTextColor(29, 78, 216);
      doc.text('NOTURNO', 65, yPos + 5.2);
    } else {
      doc.setTextColor(4, 120, 87);
      doc.text('DIURNO', 65, yPos + 5.2);
    }

    doc.setTextColor(15, 23, 42);
    doc.text(shift.horario || '08:00 as 20:00', 103, yPos + 5.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    motivoLines.forEach((line, idx) => {
      doc.text(line, 143, yPos + 5.2 + idx * lineHeight);
    });

    yPos += rowHeight;
  });

  // Footer / Signature Section
  yPos += 15;
  if (yPos > 245) {
    doc.addPage();
    yPos = 20;
  }

  // Single Clean Signature Line
  doc.setLineWidth(0.4);
  doc.setDrawColor(71, 85, 105);
  doc.line(60, yPos, 150, yPos);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(userName.toUpperCase(), 105, yPos + 5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Polícia Civil do Estado do Ceará', 105, yPos + 9.5, { align: 'center' });

  doc.save(`Meu_Calendario_${userName.replace(/\s+/g, '_')}_${monthYearName.replace(/\s+/g, '_')}.pdf`);
}

// 3. Export PDF for Selected Officers
export function exportSelectedOfficersPDF(
  selectedOfficerNames: string[],
  shiftsData: Record<string, Shift[]>,
  currentView: Date,
  institutionName = '1ª Delegacia de Polícia Civil de Maracanaú',
  usersList: UserProfile[] = []
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const year = currentView.getFullYear();
  const month = currentView.getMonth();
  const monthYearName = currentView.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).toUpperCase();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(10, 10, 190, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('POLÍCIA CIVIL DO ESTADO DO CEARÁ - PCCE', 15, 18);

  doc.setTextColor(217, 119, 6);
  doc.setFontSize(10);
  doc.text(institutionName.toUpperCase(), 15, 24);

  doc.setTextColor(59, 130, 246);
  doc.setFontSize(11);
  doc.text(`ESCALA DE SERVIÇO - OIPs SELECIONADOS — ${monthYearName}`, 15, 31);

  let yPos = 48;

  // Selected Officers Summary Box
  const officersText = selectedOfficerNames.join(', ').toUpperCase();

  doc.setFillColor(241, 245, 249);
  doc.rect(10, yPos, 190, 16, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(10, yPos, 190, 16);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`OIPs SELECIONADOS (${selectedOfficerNames.length}):`, 15, yPos + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const officerLines = doc.splitTextToSize(officersText, 170);
  doc.text(officerLines, 15, yPos + 11);

  // Collect all shifts matching selected officers
  const matchedShifts: { dateStr: string; shift: Shift }[] = [];
  const selectedUpper = selectedOfficerNames.map((n) => n.trim().toLowerCase());

  Object.keys(shiftsData)
    .filter((d) => d.startsWith(monthPrefix))
    .forEach((dateStr) => {
      const shifts = shiftsData[dateStr] || [];
      shifts.forEach((s) => {
        if (s.name && selectedUpper.includes(s.name.trim().toLowerCase())) {
          matchedShifts.push({ dateStr, shift: s });
        }
      });
    });

  // Sort matchedShifts strictly in chronological order by real selection timestamp (claimedAt)
  matchedShifts.sort((a, b) => {
    const timeA = a.shift.claimedAt ? new Date(a.shift.claimedAt).getTime() : 0;
    const timeB = b.shift.claimedAt ? new Date(b.shift.claimedAt).getTime() : 0;

    if (timeA && timeB) {
      return timeA - timeB; // Oldest choice first (Chronological order)
    }
    if (timeA) return -1;
    if (timeB) return 1;
    return a.dateStr.localeCompare(b.dateStr);
  });

  yPos += 22;

  if (matchedShifts.length === 0) {
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'italic');
    doc.text('Nenhuma vaga agendada para os OIPs selecionados neste mês.', 15, yPos);
    doc.save(`Escala_OIPs_Selecionados_${monthPrefix}.pdf`);
    return;
  }

  // Column Header Bar (Police Blue Highlight with vertical dividers)
  doc.setFillColor(30, 58, 138); // Police Blue-900 (#1e3a8a)
  doc.rect(10, yPos, 190, 7, 'F');
  doc.setDrawColor(30, 58, 138);
  doc.rect(10, yPos, 190, 7, 'S');

  // Vertical dividers in header
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.2);
  [40, 82, 122, 165].forEach((xVal) => {
    doc.line(xVal, yPos, xVal, yPos + 7);
  });

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('PLANTÃO / EQ.', 13, yPos + 4.8);
  doc.text('OIP / POLICIAL', 43, yPos + 4.8);
  doc.text('TURNO / HORÁRIO', 85, yPos + 4.8);
  doc.text('DATA/HORA ESCOLHA (SITE)', 125, yPos + 4.8);
  doc.text('MOTIVO / OBS.', 168, yPos + 4.8);

  yPos += 7;

  matchedShifts.forEach(({ dateStr, shift }, rowIndex) => {
    const dateFormatted = formatDate(dateStr);
    const eq = getEquipe(dateStr);
    const isNight = shift.periodo === 'Noturno' || (shift.horario && shift.horario.startsWith('20:'));
    const claimedStr = formatClaimedAt(shift.claimedAt) || 'Anterior ao registro';

    const maxMotivoWidth = 32;
    const motivoRaw = shift.motivo && shift.motivo.trim() !== '' ? shift.motivo.trim() : 'Escala Extra OIP';

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    const motivoLines: string[] = doc.splitTextToSize(motivoRaw, maxMotivoWidth);

    const lineCount = Math.max(motivoLines.length, 1);
    const lineHeight = 3.6;
    const rowHeight = Math.max(8.5, 3.5 + lineCount * lineHeight);

    if (yPos + rowHeight > 265) {
      doc.addPage();
      yPos = 15;
    }

    // Discrete Zebra Striping Background
    if (rowIndex % 2 === 0) {
      doc.setFillColor(255, 255, 255); // White
    } else {
      doc.setFillColor(232, 238, 245); // Soft Light Blue-Slate (#e8eef5)
    }
    doc.rect(10, yPos, 190, rowHeight, 'F');

    doc.setDrawColor(180, 198, 220);
    doc.setLineWidth(0.3);
    doc.rect(10, yPos, 190, rowHeight, 'S');

    // Vertical column dividers in row
    [40, 82, 122, 165].forEach((xVal) => {
      doc.line(xVal, yPos, xVal, yPos + rowHeight);
    });

    // Data / Eq
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(dateFormatted, 13, yPos + 4.8);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Eq. ${eq}`, 13, yPos + 8.2);

    // OIP
    const officerDisplayName = getOfficerDisplayName(shift, usersList);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`OIP: ${officerDisplayName || shift.name}`, 43, yPos + 5.5);

    // Turno / Horario
    doc.setFontSize(7.5);
    if (isNight) {
      doc.setTextColor(29, 78, 216);
      doc.text(`NOTURNO (${shift.horario || '20:00 as 08:00'})`, 85, yPos + 5.5);
    } else {
      doc.setTextColor(4, 120, 87);
      doc.text(`DIURNO (${shift.horario || '08:00 as 20:00'})`, 85, yPos + 5.5);
    }

    // Claimed At timestamp
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(claimedStr, 125, yPos + 5.5);

    // Motivo
    motivoLines.forEach((line, idx) => {
      doc.text(line, 168, yPos + 4.8 + idx * lineHeight);
    });

    yPos += rowHeight;
  });

  // Footer / Signature Section
  yPos += 15;
  if (yPos > 245) {
    doc.addPage();
    yPos = 20;
  }

  // Single Clean Signature Line
  doc.setLineWidth(0.4);
  doc.setDrawColor(71, 85, 105);
  doc.line(60, yPos, 150, yPos);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('Polícia Civil do Estado do Ceará', 105, yPos + 5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('1ª Delegacia de Polícia de Maracanaú', 105, yPos + 9.5, { align: 'center' });

  doc.save(`Escala_OIPs_Selecionados_${monthYearName.replace(/\s+/g, '_')}.pdf`);
}


