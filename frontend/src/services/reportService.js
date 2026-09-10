import api from './api';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';

export const reportService = {
  getReport: async (filter) => {
    const response = await api.post('/reports/query', filter);
    return response.data.data;
  },

  exportToCsvClient: (report) => {
    if (!report || !report.records || report.records.length === 0) return;
    const headers = ['Bus No', 'Plate Reg No', 'Route', 'Driver Name', 'Driver Mobile', 'Gate', 'Gate Entry Time', 'Journey Start Time', 'Journey End Time', 'Start KM', 'End KM', 'Distance (KM)', 'Students', 'Status'];
    const rows = report.records.map((r) => [
      r.busNumber ?? '-',
      r.registrationNumber ?? '-',
      r.routeName ?? '-',
      r.driverName ?? '-',
      r.driverMobile ?? '-',
      r.gateName ?? '-',
      r.gateEntryTime ?? '-',
      r.startTime ?? '-',
      r.endTime ?? '-',
      r.startKm ?? 0,
      r.endKm ?? 0,
      r.totalDistance ?? 0,
      r.studentCount ?? 0,
      r.journeyStatus ?? '-'
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers, ...rows].map((e) => e.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `College_Transport_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },

  exportToExcelClient: (report) => {
    const worksheetData = [
      ['SMART COLLEGE TRANSPORT MANAGEMENT SYSTEM - ' + (report.periodLabel || 'REPORT').toUpperCase()],
      [`Generated on: ${new Date().toLocaleString()} | Total Trips: ${report.totalTrips || 0} | Total Distance: ${report.totalDistance || 0} KM | Total Students: ${report.totalStudents || 0}`],
      [],
      [
        'Bus No',
        'Plate Reg No',
        'Route',
        'Driver Name',
        'Driver Mobile',
        'Gate',
        'Gate Entry Time',
        'Journey Start Time',
        'Journey End Time',
        'Start KM',
        'End KM',
        'Distance (KM)',
        'Students',
        'Status'
      ]
    ];

    if (report.records && report.records.length > 0) {
      report.records.forEach((r) => {
        worksheetData.push([
          r.busNumber ?? '-',
          r.registrationNumber ?? '-',
          r.routeName ?? '-',
          r.driverName ?? '-',
          r.driverMobile ?? '-',
          r.gateName ?? '-',
          r.gateEntryTime ?? '-',
          r.startTime ?? '-',
          r.endTime ?? '-',
          r.startKm ?? 0,
          r.endKm ?? 0,
          r.totalDistance ?? 0,
          r.studentCount ?? 0,
          r.journeyStatus ?? '-'
        ]);
      });
    }

    const ws = XLSX.utils.aoa_to_sheet(worksheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Transport Report');
    XLSX.writeFile(wb, `College_Transport_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  },

  exportToPdfClient: (report) => {
    const doc = new jsPDF('landscape', 'pt', 'a4');

    // Header Background banner
    doc.setFillColor(11, 19, 43); // Dark Navy #0b132b
    doc.rect(0, 0, 842, 65, 'F');

    // Header Text
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('SMART COLLEGE TRANSPORT MANAGEMENT SYSTEM', 40, 28);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(`Official Telemetry & Trip Report • ${report.periodLabel || 'All Records'}`, 40, 46);

    // Summary Card on PDF
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(40, 75, 762, 35, 6, 6, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);

    const summaryText = `Total Trips: ${report.totalTrips || 0}   |   Total Distance: ${report.totalDistance || 0} KM   |   Total Students: ${report.totalStudents || 0}   |   Avg Dist/Trip: ${report.avgDistancePerTrip || 0} KM`;
    doc.text(summaryText, 50, 96);

    // Table Data
    const tableHeaders = [
      ['Bus', 'Plate Reg', 'Route', 'Driver', 'Mobile', 'Gate', 'Entry', 'Start', 'End', 'Start KM', 'End KM', 'Dist', 'Students', 'Photo Proof', 'Status']
    ];

    const tableRows = (report.records || []).map((r) => {
      let photoLabel = '-';
      if (r.startKmPhoto && r.endKmPhoto) photoLabel = 'Start & End';
      else if (r.startKmPhoto) photoLabel = 'Start Only';
      else if (r.endKmPhoto) photoLabel = 'End Only';

      return [
        `#${r.busNumber ?? '-'}`,
        r.registrationNumber ?? '-',
        r.routeName ?? '-',
        r.driverName ?? '-',
        r.driverMobile ?? '-',
        r.gateName ?? '-',
        r.gateEntryTime ? String(r.gateEntryTime).substring(0, 5) : '-',
        r.startTime ? String(r.startTime).substring(0, 5) : '-',
        r.endTime ? String(r.endTime).substring(0, 5) : '-',
        r.startKm ?? '-',
        r.endKm ?? '-',
        `${r.totalDistance ?? 0} KM`,
        r.studentCount ?? 0,
        photoLabel,
        r.journeyStatus ?? '-'
      ];
    });

    doc.autoTable({
      head: tableHeaders,
      body: tableRows,
      startY: 120,
      theme: 'grid',
      headStyles: {
        fillColor: [59, 130, 246],
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 8,
        halign: 'center'
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [30, 41, 59]
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      },
      styles: {
        cellPadding: 4,
        valign: 'middle'
      },
      margin: { left: 40, right: 40 }
    });

    // Check if any records contain Base64 Speedometer Photos
    const photoRecords = (report.records || []).filter((r) => r.startKmPhoto || r.endKmPhoto);

    if (photoRecords.length > 0) {
      doc.addPage();

      // Page Header for Photo Evidence Appendix
      doc.setFillColor(11, 19, 43);
      doc.rect(0, 0, 842, 50, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('SPEEDOMETER ODOMETER PHOTO PROOF EVIDENCE APPENDIX', 40, 30);

      let currentY = 70;

      photoRecords.forEach((rec) => {
        const photos = [];
        if (rec.startKmPhoto) photos.push({ type: 'Start KM Proof', km: rec.startKm, photo: rec.startKmPhoto });
        if (rec.endKmPhoto) photos.push({ type: 'End KM Proof', km: rec.endKm, photo: rec.endKmPhoto });

        photos.forEach((p) => {
          if (currentY + 160 > 550) {
            doc.addPage();
            // Header for overflow page
            doc.setFillColor(11, 19, 43);
            doc.rect(0, 0, 842, 40, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.text('SPEEDOMETER PHOTO EVIDENCE APPENDIX (CONTINUED)', 40, 25);
            currentY = 60;
          }

          // Card Background
          doc.setFillColor(241, 245, 249);
          doc.roundedRect(40, currentY, 762, 140, 8, 8, 'F');
          doc.setDrawColor(203, 213, 225);
          doc.roundedRect(40, currentY, 762, 140, 8, 8, 'S');

          // Info Text
          doc.setTextColor(15, 23, 42);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(11);
          doc.text(`Bus #${rec.busNumber} (${rec.registrationNumber || ''}) — ${p.type}`, 55, currentY + 25);

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(71, 85, 105);
          doc.text(`Driver: ${rec.driverName || 'N/A'} (Mob: ${rec.driverMobile || 'N/A'})`, 55, currentY + 45);
          doc.text(`Route: ${rec.routeName || 'N/A'}`, 55, currentY + 62);
          doc.text(`Trip Date: ${rec.tripDate || 'Today'}`, 55, currentY + 79);
          doc.text(`Recorded Odometer Reading: ${p.km || 0} KM`, 55, currentY + 96);

          // Embed Image in PDF
          try {
            if (p.photo && p.photo.startsWith('data:image')) {
              const format = p.photo.includes('image/png') ? 'PNG' : 'JPEG';
              doc.addImage(p.photo, format, 560, currentY + 10, 220, 120);
            }
          } catch (imgErr) {
            console.warn('PDF Image add error:', imgErr);
          }

          currentY += 155;
        });
      });
    }

    // Footer
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(`Generated on ${new Date().toLocaleString()} • Page ${i} of ${pageCount} • Smart College Transport ERP`, 40, 575);
    }

    doc.save(`College_Transport_Report_${new Date().toISOString().split('T')[0]}.pdf`);
  },

  exportGateLogsToExcel: (records, title, filename) => {
    const worksheetData = [
      ['SMART COLLEGE TRANSPORT MANAGEMENT SYSTEM - ' + title.toUpperCase()],
      [`Generated on: ${new Date().toLocaleString()} | Total Records: ${records.length}`],
      [],
      ['Bus No', 'Registration Plate', 'Route Name', 'Gate Name', 'Movement Reason / Status', 'Date', 'Time']
    ];

    records.forEach((r) => {
      worksheetData.push([
        r.busNumber ?? '-',
        r.registrationNumber ?? '-',
        r.routeName ?? '-',
        r.gateName ?? '-',
        r.exitReason || 'Campus Entry (Gate-In)',
        r.entryDate || r.outingDate || '-',
        r.entryTime || r.exitTime || '-'
      ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(worksheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Gate Movements');
    XLSX.writeFile(wb, `${filename}_${new Date().toISOString().split('T')[0]}.xlsx`);
  },

  exportGateLogsToPdf: (records, title, filename) => {
    const doc = new jsPDF('portrait', 'pt', 'a4');

    // Header Banner
    doc.setFillColor(11, 19, 43);
    doc.rect(0, 0, 595, 60, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('SMART COLLEGE TRANSPORT MANAGEMENT SYSTEM', 30, 26);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(`Official Security Gate Movement Report • ${title}`, 30, 44);

    // Summary Card
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(30, 70, 535, 28, 5, 5, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(`Generated: ${new Date().toLocaleString()}   |   Total Recorded Movements: ${records.length}`, 40, 88);

    const tableHeaders = [['Bus #', 'Registration', 'Route', 'Gate Name', 'Reason / Type', 'Time']];
    const tableRows = records.map((r) => [
      `Bus #${r.busNumber ?? '-'}`,
      r.registrationNumber ?? '-',
      r.routeName ?? '-',
      r.gateName ?? '-',
      r.exitReason || 'Gate-In Entry',
      r.entryTime || r.exitTime ? String(r.entryTime || r.exitTime).substring(0, 8) : '-'
    ]);

    doc.autoTable({
      head: tableHeaders,
      body: tableRows,
      startY: 110,
      theme: 'grid',
      headStyles: {
        fillColor: [245, 158, 11],
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 8
      },
      bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 30, right: 30 }
    });

    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(`Page ${i} of ${pageCount} • Smart College Transport Security Log`, 30, 820);
    }

    doc.save(`${filename}_${new Date().toISOString().split('T')[0]}.pdf`);
  }
};
