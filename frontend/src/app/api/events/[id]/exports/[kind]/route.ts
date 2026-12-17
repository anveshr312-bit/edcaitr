import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import ExcelJS from 'exceljs';
import QRCode from 'qrcode';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { createAdminClient, createSessionClient, getUserContext, requireRole } from '../../../../../../lib/auth/authorization';

function getTemplateFilePath(filename: string): string {
  const p = path.join(process.cwd(), 'src', 'data', filename);
  if (fs.existsSync(p)) return p;
  const p2 = path.join(process.cwd(), 'public', filename);
  if (fs.existsSync(p2)) return p2;
  return p;
}

export function sanitizeSpreadsheetCell(value: unknown): string {
  const str = String(value ?? '').trim();
  if (!str) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; kind: string }> }
) {
  const ctx = await getUserContext();
  const authErr = requireRole(ctx, 'core_team');
  if (authErr) {
    return NextResponse.json(
      { error: authErr.message },
      { status: authErr.code === 'unauthenticated' ? 401 : 403 }
    );
  }

  const { id: eventId, kind } = await context.params;
  const searchParams = new URL(request.url).searchParams;
  const format = searchParams.get('format') === 'pdf' ? 'pdf' : 'xlsx';
  const includeSubEvents = searchParams.get('includeSubEvents') === 'true';

  if (!['tasks', 'task-allocation', 'registrations', 'attendance', 'badges'].includes(kind)) {
    return NextResponse.json({ error: 'Invalid export type.' }, { status: 400 });
  }

  const sessionClient = await createSessionClient();
  if (!sessionClient) return NextResponse.json({ error: 'Service unavailable.' }, { status: 503 });

  const isReadOnlyRegExport = ['registrations', 'attendance', 'badges'].includes(kind);
  if (!isReadOnlyRegExport) {
    const { data: canManage } = await sessionClient.rpc('can_manage_event', {
      p_event_id: eventId,
      p_user_id: ctx!.id,
    });
    if (!canManage) {
      return NextResponse.json({ error: 'Only Event Leads (SPOCs) or Advisors can export task data.' }, { status: 403 });
    }
  }

  const admin = createAdminClient();
  const { data: event } = await admin
    .from('events')
    .select('id, title, slug, event_kind, parent_event_id, access_mode')
    .eq('id', eventId)
    .single();
  const eventTitle = event?.title ?? 'EDC AITR Event';

  let targetEventIds: string[] = [eventId];
  if (includeSubEvents && event?.event_kind === 'flagship') {
    const { data: children } = await admin
      .from('events')
      .select('id')
      .eq('parent_event_id', eventId);
    if (children && children.length > 0) {
      targetEventIds = [eventId, ...children.map((c) => c.id)];
    }
  }

  const regEventIds =
    event?.event_kind === 'sub_event' &&
    event?.access_mode === 'included_in_parent' &&
    event?.parent_event_id
      ? [eventId, event.parent_event_id]
      : targetEventIds;

  if (kind === 'badges') {
    const { data } = await admin
      .from('registrations')
      .select('id, event_id, participant_category, organization, profiles!user_id(full_name, college), tickets(ticket_code, qr_token)')
      .in('event_id', regEventIds)
      .eq('status', 'confirmed')
      .order('created_at');

    const confirmedRegs = data ?? [];

    // Pre-generate QR PNG buffers in parallel batches of 20 instead of sequentially per badge
    const qrBuffers: Array<Buffer | null> = new Array(confirmedRegs.length).fill(null);
    const BATCH_SIZE = 20;
    for (let b = 0; b < confirmedRegs.length; b += BATCH_SIZE) {
      const slice = confirmedRegs.slice(b, b + BATCH_SIZE);
      const batchBuffers = await Promise.all(
        slice.map(async (reg) => {
          const t = Array.isArray(reg.tickets) ? reg.tickets[0] : reg.tickets;
          const qrContent = t?.qr_token || t?.ticket_code || reg.id;
          try {
            return await QRCode.toBuffer(qrContent, {
              margin: 1,
              width: 140,
              errorCorrectionLevel: 'M',
            });
          } catch {
            return null;
          }
        })
      );
      for (let k = 0; k < batchBuffers.length; k++) {
        qrBuffers[b + k] = batchBuffers[k];
      }
    }

    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    // Page dimensions (A4 portrait: 595.28 x 841.89 pt)
    const pageWidth = 595.28;
    const pageHeight = 841.89;
    const margin = 28;
    const badgeWidth = (pageWidth - margin * 2 - 20) / 2;
    const badgeHeight = (pageHeight - margin * 2 - 20) / 2;

    const itemsPerPage = 4;
    const totalItems = Math.max(confirmedRegs.length, 1);

    for (let i = 0; i < totalItems; i += itemsPerPage) {
      const page = pdfDoc.addPage([pageWidth, pageHeight]);

      for (let j = 0; j < itemsPerPage && i + j < confirmedRegs.length; j++) {
        const reg = confirmedRegs[i + j];
        const p = Array.isArray(reg.profiles) ? reg.profiles[0] : reg.profiles;
        const t = Array.isArray(reg.tickets) ? reg.tickets[0] : reg.tickets;

        const col = j % 2;
        const row = Math.floor(j / 2);

        const x = margin + col * (badgeWidth + 20);
        const y = pageHeight - margin - (row + 1) * badgeHeight - row * 20;

        // Draw card boundary
        page.drawRectangle({
          x,
          y,
          width: badgeWidth,
          height: badgeHeight,
          borderColor: rgb(0.75, 0.12, 0.19),
          borderWidth: 1.5,
          color: rgb(0.99, 0.99, 1),
        });

        // Top crimson band
        page.drawRectangle({
          x,
          y: y + badgeHeight - 38,
          width: badgeWidth,
          height: 38,
          color: rgb(0.75, 0.12, 0.19),
        });

        // Header text
        page.drawText('EDC AITR · OFFICIAL PASS', {
          x: x + 14,
          y: y + badgeHeight - 24,
          size: 10,
          font: bold,
          color: rgb(1, 1, 1),
        });

        // Event Title
        const shortTitle = eventTitle.length > 32 ? eventTitle.slice(0, 30) + '…' : eventTitle;
        page.drawText(shortTitle, {
          x: x + 14,
          y: y + badgeHeight - 56,
          size: 11,
          font: bold,
          color: rgb(0.1, 0.1, 0.12),
        });

        // Attendee Name
        const attendeeName = (p?.full_name ?? 'Participant').toUpperCase();
        page.drawText(attendeeName.length > 24 ? attendeeName.slice(0, 22) + '…' : attendeeName, {
          x: x + 14,
          y: y + badgeHeight - 78,
          size: 13,
          font: bold,
          color: rgb(0.08, 0.08, 0.1),
        });

        // Category & Organization
        const orgText = reg.organization || p?.college || 'Acropolis Institute';
        const passLabel =
          reg.event_id !== eventId && event?.access_mode === 'included_in_parent'
            ? 'FLAGSHIP PASS'
            : reg.participant_category.toUpperCase();
        page.drawText(`${passLabel} · ${orgText.slice(0, 26)}`, {
          x: x + 14,
          y: y + badgeHeight - 94,
          size: 8.5,
          font,
          color: rgb(0.4, 0.4, 0.45),
        });

        // Embed pre-generated QR Code
        const qrBuffer = qrBuffers[i + j];
        if (qrBuffer) {
          try {
            const qrImage = await pdfDoc.embedPng(qrBuffer);
            const qrSize = 130;
            page.drawImage(qrImage, {
              x: x + (badgeWidth - qrSize) / 2,
              y: y + 48,
              width: qrSize,
              height: qrSize,
            });
          } catch (e) {
            console.error('QR code embed error:', e);
          }
        }

        // Ticket code
        const ticketCodeStr = t?.ticket_code ?? `PASS-${reg.id.slice(0, 8)}`;
        page.drawText(ticketCodeStr, {
          x: x + 14,
          y: y + 32,
          size: 10,
          font: bold,
          color: rgb(0.75, 0.12, 0.19),
        });

        page.drawText('Scan at admission gate · Non-transferable pass', {
          x: x + 14,
          y: y + 15,
          size: 7.5,
          font,
          color: rgb(0.5, 0.5, 0.55),
        });
      }
    }

    const pdfBytes = await pdfDoc.save();
    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${event?.slug || 'event'}-printable-badges.pdf"`,
      },
    });
  }

  if (kind === 'task-allocation') {
    // 1. Fetch operational teams
    const { data: teamsData } = await admin
      .from('operational_teams')
      .select('code, name, display_order')
      .order('display_order');
    const teams = teamsData ?? [];

    // 2. Fetch event team members
    const { data: membersData } = await admin
      .from('event_team_members')
      .select('team_code, is_coordinator, profiles!user_id(full_name)')
      .eq('event_id', eventId);
    const members = membersData ?? [];

    // 3. Fetch event spocs
    const { data: spocsData } = await admin
      .from('event_spocs')
      .select('is_primary, profiles!user_id(full_name)')
      .eq('event_id', eventId);
    const spocs = spocsData ?? [];

    // Standard template order: Stage, AV, Clix, Anchoring, Registration, Report, Logistics, SPOC
    const standardOperations = [
      { code: 'STAGE', label: 'Stage' },
      { code: 'AV', label: 'AV' },
      { code: 'CLIX', label: 'Clix' },
      { code: 'ANCHORING', label: 'Anchoring' },
      { code: 'RD', label: 'Registration' },
      { code: 'DOCS', label: 'Report' },
      { code: 'LOGISTICS', label: 'Logistics' },
      { code: 'SPOC', label: 'SPOC' },
    ];

    const operationRows: { operation: string; members: string }[] = [];

    // Map members by team
    const membersByTeam = new Map<string, string[]>();
    for (const m of members) {
      const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      const name = p?.full_name ? String(p.full_name).trim() : '';
      if (!name) continue;
      const list = membersByTeam.get(m.team_code) || [];
      if (!list.includes(name)) list.push(name);
      membersByTeam.set(m.team_code, list);
    }

    // SPOC list: event_spocs + coordinators from event_team_members
    const spocNames: string[] = [];
    for (const s of spocs) {
      const p = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles;
      const name = p?.full_name ? String(p.full_name).trim() : '';
      if (name && !spocNames.includes(name)) spocNames.push(name);
    }
    for (const m of members) {
      if (m.is_coordinator) {
        const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
        const name = p?.full_name ? String(p.full_name).trim() : '';
        if (name && !spocNames.includes(name)) spocNames.push(name);
      }
    }

    // Populate standard operations in exact template order
    for (const std of standardOperations) {
      if (std.code === 'SPOC') {
        operationRows.push({
          operation: std.label,
          members: spocNames.length > 0 ? spocNames.join(', ') : '—',
        });
      } else {
        const assigned = membersByTeam.get(std.code) || [];
        operationRows.push({
          operation: std.label,
          members: assigned.length > 0 ? assigned.join(', ') : '—',
        });
      }
    }

    // Include any additional teams from operational_teams not in standard 8
    const standardCodes = new Set(standardOperations.map((s) => s.code));
    for (const t of teams) {
      if (!standardCodes.has(t.code)) {
        const assigned = membersByTeam.get(t.code) || [];
        operationRows.push({
          operation: t.name,
          members: assigned.length > 0 ? assigned.join(', ') : '—',
        });
      }
    }

    // Handle XLSX export
    if (format === 'xlsx') {
      const templatePath = getTemplateFilePath('EDC_Task_Allocation_Template.xlsx');
      const workbook = new ExcelJS.Workbook();
      if (fs.existsSync(templatePath)) {
        await workbook.xlsx.readFile(templatePath);
      }
      let sheet = workbook.getWorksheet('Task Allocation') || workbook.worksheets[0];
      if (!sheet) {
        sheet = workbook.addWorksheet('Task Allocation');
        sheet.addRow(['Operations', 'Assigned Members']);
      }

      // Clear template placeholder rows (preserve top 5 rows: logo banner & headers)
      while (sheet.rowCount > 5) {
        sheet.spliceRows(6, 1);
      }

      // Add dynamic operations rows
      operationRows.forEach((item, idx) => {
        const row = sheet.addRow([item.operation, item.members]);
        const isEven = idx % 2 === 0;
        const bg = isEven ? 'FFF7F7F7' : 'FFFFFFFF';
        row.height = 20;

        row.getCell(1).font = { name: 'Carlito', size: 11, color: { argb: 'FF222222' } };
        row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

        row.getCell(2).font = { name: 'Carlito', size: 11, color: { argb: 'FF222222' } };
        row.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        row.getCell(2).border = { left: { style: 'thin', color: { argb: 'FF999999' } } };
      });

      const buffer = await workbook.xlsx.writeBuffer();
      return new NextResponse(buffer as ArrayBuffer, {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${event?.slug || 'event'}-task-allocation.xlsx"`,
        },
      });
    }

    // Handle PDF export
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait

    const pageWidth = 595.28;
    const pageHeight = 841.89;
    const margin = 40;
    const contentWidth = pageWidth - margin * 2;

    let currentY = pageHeight - margin;

    // Try embedding the EDC Banner PNG
    const bannerPath = getTemplateFilePath('edc_banner_template.png');
    if (fs.existsSync(bannerPath)) {
      try {
        const bannerBytes = fs.readFileSync(bannerPath);
        const bannerImg = await pdfDoc.embedPng(bannerBytes);
        const bannerWidth = 240;
        const bannerHeight = (227 / 518) * bannerWidth;
        currentY -= bannerHeight;
        page.drawImage(bannerImg, {
          x: margin + (contentWidth - bannerWidth) / 2,
          y: currentY,
          width: bannerWidth,
          height: bannerHeight,
        });
        currentY -= 16;
      } catch (err) {
        console.error('Banner embed error:', err);
      }
    }

    // Header Title
    page.drawText('EVENT TASK ALLOCATION MATRIX', {
      x: margin,
      y: currentY,
      size: 13,
      font: bold,
      color: rgb(0.741, 0.098, 0.192), // #BD1931
    });

    page.drawText(`Event: ${eventTitle}   |   Generated: ${new Date().toLocaleDateString('en-IN')}`, {
      x: margin,
      y: currentY - 14,
      size: 9,
      font,
      color: rgb(0.4, 0.4, 0.45),
    });

    currentY -= 32;

    // Table Header
    const colAWidth = 140;
    const headerHeight = 24;

    page.drawRectangle({
      x: margin,
      y: currentY - headerHeight,
      width: contentWidth,
      height: headerHeight,
      color: rgb(0.741, 0.098, 0.192),
    });

    page.drawText('Operations', {
      x: margin + 14,
      y: currentY - headerHeight + 7,
      size: 11,
      font: bold,
      color: rgb(1, 1, 1),
    });

    page.drawText('Assigned Members', {
      x: margin + colAWidth + 14,
      y: currentY - headerHeight + 7,
      size: 11,
      font: bold,
      color: rgb(1, 1, 1),
    });

    currentY -= headerHeight;

    // Table rows
    operationRows.forEach((item, idx) => {
      const rowHeight = 24;
      const isEven = idx % 2 === 0;
      const bgColor = isEven ? rgb(0.968, 0.968, 0.968) : rgb(1, 1, 1);

      page.drawRectangle({
        x: margin,
        y: currentY - rowHeight,
        width: contentWidth,
        height: rowHeight,
        color: bgColor,
        borderColor: rgb(0.88, 0.88, 0.88),
        borderWidth: 0.5,
      });

      page.drawText(item.operation, {
        x: margin + 14,
        y: currentY - rowHeight + 7,
        size: 10,
        font: bold,
        color: rgb(0.15, 0.15, 0.15),
      });

      page.drawLine({
        start: { x: margin + colAWidth, y: currentY },
        end: { x: margin + colAWidth, y: currentY - rowHeight },
        color: rgb(0.85, 0.85, 0.85),
        thickness: 0.5,
      });

      const memberText = item.members.length > 70 ? item.members.slice(0, 68) + '…' : item.members;
      page.drawText(memberText, {
        x: margin + colAWidth + 14,
        y: currentY - rowHeight + 7,
        size: 9.5,
        font,
        color: rgb(0.15, 0.15, 0.15),
      });

      currentY -= rowHeight;
    });

    page.drawText('Official Task Allocation Matrix · Entrepreneurship Development Cell, Acropolis Institute', {
      x: margin,
      y: 35,
      size: 8,
      font,
      color: rgb(0.5, 0.5, 0.5),
    });

    const pdfBytes = await pdfDoc.save();
    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${event?.slug || 'event'}-task-allocation.pdf"`,
      },
    });
  }

  let headers: string[] = [];
  let rows: string[][] = [];

  if (kind === 'tasks') {
    headers = ['Team', 'Task Title', 'Status', 'Assignee', 'Deliverable Spec', 'Due Date'];
    const { data } = await admin
      .from('tasks')
      .select('team_code, title, status, deliverable_spec, due_at, profiles!assignee_id(full_name)')
      .in('event_id', targetEventIds)
      .order('team_code');

    rows = (data ?? []).map((t) => {
      const p = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
      return [
        sanitizeSpreadsheetCell(t.team_code),
        sanitizeSpreadsheetCell(t.title),
        sanitizeSpreadsheetCell(t.status),
        sanitizeSpreadsheetCell(p?.full_name ?? 'Team'),
        sanitizeSpreadsheetCell(t.deliverable_spec ?? ''),
        sanitizeSpreadsheetCell(t.due_at ? new Date(t.due_at).toLocaleDateString('en-IN') : ''),
      ];
    });
  } else if (kind === 'registrations') {
    headers = ['Name', 'Category', 'Organization', 'Status', 'Payment Status', 'Payment Ref'];
    const { data } = await admin
      .from('registrations')
      .select('event_id, participant_category, organization, status, payment_status, payment_ref, profiles!user_id(full_name, college)')
      .in('event_id', regEventIds)
      .order('created_at');

    rows = (data ?? []).map((r) => {
      const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      const categoryLabel =
        r.event_id !== eventId && event?.access_mode === 'included_in_parent'
          ? 'Flagship Pass'
          : r.participant_category;
      return [
        sanitizeSpreadsheetCell(p?.full_name ?? 'Participant'),
        sanitizeSpreadsheetCell(categoryLabel),
        sanitizeSpreadsheetCell(r.organization ?? p?.college ?? ''),
        sanitizeSpreadsheetCell(r.status),
        sanitizeSpreadsheetCell(r.payment_status),
        sanitizeSpreadsheetCell(r.payment_ref ?? ''),
      ];
    });
  } else {
    headers = ['Ticket Code', 'Name', 'Category', 'Organization', 'Attendance Status', 'Attendance Date', 'Day #', 'Checked-in At'];
    const { data } = await admin
      .from('registrations')
      .select('event_id, participant_category, organization, profiles!user_id(full_name, college), tickets(ticket_code), attendance_logs(checked_in_at, attendance_date, day_number)')
      .in('event_id', targetEventIds)
      .eq('status', 'confirmed')
      .order('created_at');

    rows = [];
    for (const r of data ?? []) {
      const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      const t = Array.isArray(r.tickets) ? r.tickets[0] : r.tickets;
      const logs = Array.isArray(r.attendance_logs)
        ? r.attendance_logs
        : r.attendance_logs
          ? [r.attendance_logs]
          : [];

      if (logs.length === 0) {
        rows.push([
          sanitizeSpreadsheetCell(t?.ticket_code ?? ''),
          sanitizeSpreadsheetCell(p?.full_name ?? 'Participant'),
          sanitizeSpreadsheetCell(r.participant_category),
          sanitizeSpreadsheetCell(r.organization ?? p?.college ?? ''),
          sanitizeSpreadsheetCell('Not checked in'),
          sanitizeSpreadsheetCell(''),
          sanitizeSpreadsheetCell(''),
          sanitizeSpreadsheetCell(''),
        ]);
      } else {
        for (const a of logs) {
          rows.push([
            sanitizeSpreadsheetCell(t?.ticket_code ?? ''),
            sanitizeSpreadsheetCell(p?.full_name ?? 'Participant'),
            sanitizeSpreadsheetCell(r.participant_category),
            sanitizeSpreadsheetCell(r.organization ?? p?.college ?? ''),
            sanitizeSpreadsheetCell('Checked in'),
            sanitizeSpreadsheetCell(a.attendance_date ?? ''),
            sanitizeSpreadsheetCell(a.day_number ?? ''),
            sanitizeSpreadsheetCell(a.checked_in_at ? new Date(a.checked_in_at).toLocaleString('en-IN') : ''),
          ]);
        }
      }
    }
  }

  const filenameBase = `${event?.slug || 'event'}-${kind}`;

  if (format === 'xlsx') {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(kind.toUpperCase());
    sheet.addRow([`EDC AITR — ${eventTitle} (${kind.toUpperCase()})`]);
    sheet.addRow([]);
    sheet.addRow(headers);
    for (const row of rows) sheet.addRow(row);
    sheet.getRow(3).font = { bold: true };

    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(buffer as ArrayBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filenameBase}.xlsx"`,
      },
    });
  }

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  let page = pdfDoc.addPage([842, 595]); // A4 landscape
  let y = 550;

  page.drawText(`EDC AITR — ${eventTitle} (${kind.toUpperCase()})`, {
    x: 40,
    y,
    size: 14,
    font: bold,
    color: rgb(0.07, 0.07, 0.09),
  });
  y -= 28;
  page.drawText(headers.join(' | '), { x: 40, y, size: 10, font: bold });
  y -= 18;

  for (const row of rows) {
    if (y < 40) {
      page = pdfDoc.addPage([842, 595]);
      y = 550;
    }
    page.drawText(row.join(' | ').slice(0, 130), { x: 40, y, size: 9, font });
    y -= 15;
  }

  const pdfBytes = await pdfDoc.save();
  return new NextResponse(Buffer.from(pdfBytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filenameBase}.pdf"`,
    },
  });
}
