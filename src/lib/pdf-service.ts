import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { MonthlySchedule, ScheduleLegend } from './types';

export function generatePmmgSchedulePdf(
  schedule: MonthlySchedule,
  legends: ScheduleLegend[]
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const monthNames = [
    'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
    'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
  ];
  const monthName = monthNames[schedule.mes - 1] || 'MÊS';
  const daysInMonth = new Date(schedule.ano, schedule.mes, 0).getDate();

  // 1. TÍTULO ÚNICO OFICIAL CONFORME SOLICITADO
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text(
    `2º PELOTÃO PM / SALINAS — ESCALA MENSAL — ${monthName} / ${schedule.ano}`,
    148.5,
    11,
    { align: 'center' }
  );

  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.4);
  doc.line(8, 14, 289, 14);

  // 2. MONTAGEM DAS COLUNAS
  const dayColWidth = daysInMonth === 31 ? 6.5 : daysInMonth === 30 ? 6.7 : 7.1;

  const headDays: { header: string; dataKey: string; isWeekend: boolean }[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dDate = new Date(schedule.ano, schedule.mes - 1, d);
    const isWeekend = dDate.getDay() === 0 || dDate.getDay() === 6;
    headDays.push({
      header: d.toString().padStart(2, '0'),
      dataKey: `d_${d}`,
      isWeekend
    });
  }

  const columns = [
    { header: 'Nº', dataKey: 'num' },
    { header: 'POSTO / NOME DE GUERRA', dataKey: 'militar' },
    { header: 'Nº PM', dataKey: 'numero_pm' },
    { header: 'EQUIPE', dataKey: 'equipe' },
    ...headDays.map(d => ({ header: d.header, dataKey: d.dataKey })),
    { header: 'TOTAL', dataKey: 'total_serv' }
  ];

  // 3. AGRUPAMENTO DAS LINHAS
  const militaryMap = new Map<string, {
    equipe: string;
    militar: string;
    numero_pm: string;
    days: { [day: number]: { code: string; team: string } };
    totalServ: number;
  }>();

  schedule.itens.forEach(item => {
    if (!militaryMap.has(item.militar_id)) {
      militaryMap.set(item.militar_id, {
        equipe: item.equipe || '',
        militar: item.militar_nome || 'Militar',
        numero_pm: item.militar_numero_pm || '-',
        days: {},
        totalServ: 0
      });
    }
    const record = militaryMap.get(item.militar_id)!;
    // se o registro inicial não tinha equipe base mas esse item tem, atualiza
    if (!record.equipe && item.equipe) {
      record.equipe = item.equipe;
    }

    record.days[item.dia_mes] = {
      code: item.legenda_codigo || 'F',
      team: item.equipe || ''
    };

    const leg = legends.find(l => l.codigo === item.legenda_codigo);
    if (leg && leg.conta_como_servico) {
      record.totalServ++;
    }
  });

  const body = Array.from(militaryMap.values()).map((m, idx) => {
    const row: Record<string, string | number> = {
      num: (idx + 1).toString(),
      equipe: m.equipe || '-',
      militar: m.militar,
      numero_pm: m.numero_pm,
      total_serv: m.totalServ.toString()
    };

    for (let d = 1; d <= daysInMonth; d++) {
      const dayData = m.days[d];
      const code = dayData?.code || 'F';
      const dayTeam = dayData?.team || '';

      if (code === 'S') {
        if (dayTeam && m.equipe && dayTeam !== m.equipe) {
          row[`d_${d}`] = dayTeam;
        } else {
          row[`d_${d}`] = 'S';
        }
      } else {
        row[`d_${d}`] = code;
      }
    }
    return row;
  });

  // Dynamic columnStyles
  const columnStylesObj: Record<number, { cellWidth?: number; halign?: 'left' | 'center' | 'right'; fontStyle?: 'normal' | 'bold' }> = {
    0: { cellWidth: 7, halign: 'center' },
    1: { cellWidth: 35, halign: 'left', fontStyle: 'bold' },
    2: { cellWidth: 18, halign: 'center' },
    3: { cellWidth: 12, halign: 'center', fontStyle: 'bold' }
  };

  for (let d = 1; d <= daysInMonth; d++) {
    columnStylesObj[3 + d] = { cellWidth: dayColWidth, halign: 'center' };
  }
  columnStylesObj[4 + daysInMonth] = { cellWidth: 9.5, halign: 'center', fontStyle: 'bold' };

  // 4. GERAÇÃO DA TABELA FORMATADA
  autoTable(doc, {
    startY: 16,
    margin: { left: 7, right: 7 },
    head: [columns.map(c => c.header)],
    body: body.map(row => columns.map(c => row[c.dataKey])),
    theme: 'grid',
    styles: {
      fontSize: 6,
      cellPadding: 0.8,
      halign: 'center',
      valign: 'middle',
      lineColor: [203, 213, 225],
      lineWidth: 0.1,
      textColor: [15, 23, 42]
    },
    headStyles: {
      fillColor: [22, 101, 52], // PMMG Verde Oliva
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 6,
      halign: 'center'
    },
    columnStyles: columnStylesObj,
    didParseCell: (data) => {
      // Customização de cores das células dos dias
      if (data.section === 'body' && data.column.index >= 4 && data.column.index < 4 + daysInMonth) {
        const val = String(data.cell.raw || '');
        if (val === 'S' || val === 'SN') {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [220, 252, 231];
          data.cell.styles.textColor = [20, 83, 45];
        } else if (val === 'F') {
          data.cell.styles.textColor = [160, 174, 192];
        } else if (['FA', 'L', 'FE', 'DISP', 'CURSO', 'ATEST', 'N/E'].includes(val)) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [254, 243, 199];
          data.cell.styles.textColor = [146, 64, 14];
        } else if (val !== '') {
          // Equipe específica escalada
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [254, 240, 138];
          data.cell.styles.textColor = [113, 63, 18];
        }
      }
    }
  });

  // 5. LEGENDA E ASSINATURA NO RODAPÉ
  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 160;
  
  if (finalY < 182) {
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text('LEGENDA:', 7, finalY + 6);
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    const legendText = legends.map(l => `${l.codigo} = ${l.descricao}`).join('   |   ');
    doc.text(legendText, 23, finalY + 6, { maxWidth: 260 });

    // Linhas de Assinatura
    const signY = finalY + 16;
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.3);
    doc.line(35, signY, 110, signY);
    doc.line(180, signY, 255, signY);

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.text('Auxiliar de Gestão / SOF', 72.5, signY + 3.5, { align: 'center' });
    doc.text('Comandante do 2º Pelotão PM', 217.5, signY + 3.5, { align: 'center' });
  }

  // Baixa o arquivo PDF
  doc.save(`ESCALA_${monthName}_${schedule.ano}_2PEL_SALINAS.pdf`);
}
