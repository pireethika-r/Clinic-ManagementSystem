import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { useState } from 'react';

const PDFReportGenerator = ({ 
  appointments = [], 
  stats = {}, 
  dateRange = {},
  onClose 
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [reportType, setReportType] = useState('detailed');

  // Calculate additional analytics
  const calculateAnalytics = () => {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const thisWeek = new Date(now.setDate(now.getDate() - 7)).toISOString().split('T')[0];
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];

    const analytics = {
      totalAppointments: appointments.length,
      todayAppointments: appointments.filter(apt => apt.date.split('T')[0] === today).length,
      weekAppointments: appointments.filter(apt => apt.date.split('T')[0] >= thisWeek).length,
      monthAppointments: appointments.filter(apt => apt.date.split('T')[0] >= thisMonth).length,
      completionRate: appointments.length > 0 ? 
        ((appointments.filter(apt => apt.status === 'completed').length / appointments.length) * 100).toFixed(1) : 0,
      cancellationRate: appointments.length > 0 ? 
        ((appointments.filter(apt => apt.status === 'cancelled').length / appointments.length) * 100).toFixed(1) : 0,
      noShowRate: appointments.length > 0 ? 
        ((appointments.filter(apt => apt.status === 'no-show').length / appointments.length) * 100).toFixed(1) : 0,
      averageAppointmentsPerDay: appointments.length > 0 ? 
        (appointments.length / 30).toFixed(1) : 0,
      mostActiveDoctor: getMostActiveDoctor(),
      peakHours: getPeakHours(),
      departmentBreakdown: getDepartmentBreakdown()
    };

    return analytics;
  };

  const getMostActiveDoctor = () => {
    const doctorCounts = {};
    appointments.forEach(apt => {
      const doctorName = apt.doctor?.firstName && apt.doctor?.lastName 
        ? `Dr. ${apt.doctor.firstName} ${apt.doctor.lastName}`
        : 'Unknown Doctor';
      doctorCounts[doctorName] = (doctorCounts[doctorName] || 0) + 1;
    });
    
    const mostActive = Object.entries(doctorCounts).reduce((a, b) => 
      doctorCounts[a[0]] > doctorCounts[b[0]] ? a : b, ['None', 0]);
    
    return { name: mostActive[0], count: mostActive[1] };
  };

  const getPeakHours = () => {
    const hourCounts = {};
    appointments.forEach(apt => {
      if (apt.timeSlot?.startTime) {
        const hour = parseInt(apt.timeSlot.startTime.split(':')[0]);
        hourCounts[hour] = (hourCounts[hour] || 0) + 1;
      }
    });
    
    const peakHour = Object.entries(hourCounts).reduce((a, b) => 
      hourCounts[a[0]] > hourCounts[b[0]] ? a : b, [0, 0]);
    
    return { hour: `${peakHour[0]}:00`, count: peakHour[1] };
  };

  const getDepartmentBreakdown = () => {
    const departments = {};
    appointments.forEach(apt => {
      const dept = apt.doctor?.specialization || 'General';
      departments[dept] = (departments[dept] || 0) + 1;
    });
    return departments;
  };

  const generatePDF = async () => {
    setIsGenerating(true);
    
    try {
      const analytics = calculateAnalytics();
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      
      // Header
      pdf.setFontSize(20);
      pdf.setFont(undefined, 'bold');
      pdf.text('Appointment Management Report', pageWidth / 2, 20, { align: 'center' });
      
      pdf.setFontSize(12);
      pdf.setFont(undefined, 'normal');
      pdf.text(`Generated on: ${new Date().toLocaleDateString()}`, pageWidth / 2, 30, { align: 'center' });
      
      if (dateRange.from && dateRange.to) {
        pdf.text(`Period: ${dateRange.from} to ${dateRange.to}`, pageWidth / 2, 36, { align: 'center' });
      }

      let yPos = 50;

      // Executive Summary
      pdf.setFontSize(16);
      pdf.setFont(undefined, 'bold');
      pdf.text('Executive Summary', 20, yPos);
      yPos += 10;

      pdf.setFontSize(11);
      pdf.setFont(undefined, 'normal');
      
      const summaryData = [
        `Total Appointments: ${analytics.totalAppointments}`,
        `Completion Rate: ${analytics.completionRate}%`,
        `Cancellation Rate: ${analytics.cancellationRate}%`,
        `No-Show Rate: ${analytics.noShowRate}%`,
        `Average Appointments/Day: ${analytics.averageAppointmentsPerDay}`,
        `Most Active Doctor: ${analytics.mostActiveDoctor.name} (${analytics.mostActiveDoctor.count} appointments)`,
        `Peak Hour: ${analytics.peakHours.hour} (${analytics.peakHours.count} appointments)`
      ];

      summaryData.forEach(item => {
        pdf.text(item, 25, yPos);
        yPos += 6;
      });

      yPos += 10;

      // Key Metrics
      pdf.setFontSize(16);
      pdf.setFont(undefined, 'bold');
      pdf.text('Key Metrics', 20, yPos);
      yPos += 10;

      // Create metrics table
      const metricsData = [
        ['Metric', 'Value', 'Percentage'],
        ['Scheduled', (stats.scheduledAppointments || 0).toString(), `${((stats.scheduledAppointments || 0) / analytics.totalAppointments * 100).toFixed(1)}%`],
        ['Completed', (stats.completedAppointments || 0).toString(), `${analytics.completionRate}%`],
        ['Cancelled', (stats.cancelledAppointments || 0).toString(), `${analytics.cancellationRate}%`],
        ['No-Show', appointments.filter(apt => apt.status === 'no-show').length.toString(), `${analytics.noShowRate}%`]
      ];

      // Draw metrics table
      const startX = 25;
      const startY = yPos;
      const cellWidth = 50;
      const cellHeight = 8;

      metricsData.forEach((row, rowIndex) => {
        row.forEach((cell, colIndex) => {
          const x = startX + (colIndex * cellWidth);
          const y = startY + (rowIndex * cellHeight);
          
          if (rowIndex === 0) {
            pdf.setFont(undefined, 'bold');
            pdf.setFillColor(240, 240, 240);
            pdf.rect(x, y - cellHeight + 2, cellWidth, cellHeight, 'F');
          } else {
            pdf.setFont(undefined, 'normal');
          }
          
          pdf.text(cell, x + 2, y, { maxWidth: cellWidth - 4 });
        });
      });

      yPos += (metricsData.length * cellHeight) + 15;

      // Department Breakdown
      if (Object.keys(analytics.departmentBreakdown).length > 0) {
        pdf.setFontSize(16);
        pdf.setFont(undefined, 'bold');
        pdf.text('Department Breakdown', 20, yPos);
        yPos += 10;

        pdf.setFontSize(11);
        pdf.setFont(undefined, 'normal');
        
        Object.entries(analytics.departmentBreakdown).forEach(([dept, count]) => {
          const percentage = ((count / analytics.totalAppointments) * 100).toFixed(1);
          pdf.text(`${dept}: ${count} appointments (${percentage}%)`, 25, yPos);
          yPos += 6;
        });
        
        yPos += 10;
      }

      if (reportType === 'detailed' && appointments.length > 0) {
        // Check if we need a new page
        if (yPos > pageHeight - 60) {
          pdf.addPage();
          yPos = 20;
        }

        // Appointment Details
        pdf.setFontSize(16);
        pdf.setFont(undefined, 'bold');
        pdf.text('Appointment Details', 20, yPos);
        yPos += 10;

        pdf.setFontSize(9);
        
        // Create appointments table headers
        const headers = ['Date', 'Patient', 'Doctor', 'Status', 'Reason'];
        const colWidths = [30, 40, 40, 25, 45];
        let xPos = 20;

        // Draw header
        pdf.setFont(undefined, 'bold');
        pdf.setFillColor(240, 240, 240);
        headers.forEach((header, index) => {
          pdf.rect(xPos, yPos - 5, colWidths[index], 8, 'F');
          pdf.text(header, xPos + 2, yPos);
          xPos += colWidths[index];
        });
        yPos += 8;

        // Draw appointment rows
        pdf.setFont(undefined, 'normal');
        appointments.slice(0, 20).forEach((apt, index) => { // Limit to first 20 appointments
          if (yPos > pageHeight - 20) {
            pdf.addPage();
            yPos = 20;
          }

          xPos = 20;
          const rowData = [
            new Date(apt.date).toLocaleDateString(),
            apt.patient?.firstName && apt.patient?.lastName 
              ? `${apt.patient.firstName} ${apt.patient.lastName}` 
              : 'Unknown',
            apt.doctor?.firstName && apt.doctor?.lastName 
              ? `Dr. ${apt.doctor.firstName} ${apt.doctor.lastName}` 
              : 'Unknown',
            apt.status,
            apt.reasonForVisit?.substring(0, 30) + (apt.reasonForVisit?.length > 30 ? '...' : '')
          ];

          rowData.forEach((cell, colIndex) => {
            pdf.text(cell || '', xPos + 2, yPos, { maxWidth: colWidths[colIndex] - 4 });
            xPos += colWidths[colIndex];
          });
          yPos += 6;
        });

        if (appointments.length > 20) {
          yPos += 5;
          pdf.setFont(undefined, 'italic');
          pdf.text(`... and ${appointments.length - 20} more appointments`, 20, yPos);
        }
      }

      // Footer
      const footerY = pageHeight - 15;
      pdf.setFontSize(8);
      pdf.setFont(undefined, 'normal');
      pdf.text('Generated by Hospital Management System', pageWidth / 2, footerY, { align: 'center' });

      // Save the PDF
      const fileName = `appointment-report-${new Date().toISOString().split('T')[0]}.pdf`;
      pdf.save(fileName);

    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF report. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const analytics = calculateAnalytics();

  return (
    <div className="modal-overlay animate-fade-in">
      <div className="modal-content animate-bounce-in max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">Generate Analytics Report</h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-6">
          {/* Report Type Selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">Report Type</label>
            <div className="flex space-x-4">
              <label className="flex items-center">
                <input
                  type="radio"
                  value="summary"
                  checked={reportType === 'summary'}
                  onChange={(e) => setReportType(e.target.value)}
                  className="mr-2"
                />
                Summary Report
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  value="detailed"
                  checked={reportType === 'detailed'}
                  onChange={(e) => setReportType(e.target.value)}
                  className="mr-2"
                />
                Detailed Report
              </label>
            </div>
          </div>

          {/* Analytics Preview */}
          <div className="bg-gray-50 rounded-lg p-6 mb-6">
            <h4 className="text-lg font-medium text-gray-900 mb-4">Report Preview</h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="bg-white p-4 rounded-lg border border-gray-200">
                <h5 className="font-medium text-gray-700 mb-2">Overview</h5>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>Total Appointments: <span className="font-medium">{analytics.totalAppointments}</span></li>
                  <li>Completion Rate: <span className="font-medium">{analytics.completionRate}%</span></li>
                  <li>Cancellation Rate: <span className="font-medium">{analytics.cancellationRate}%</span></li>
                  <li>No-Show Rate: <span className="font-medium">{analytics.noShowRate}%</span></li>
                </ul>
              </div>

              <div className="bg-white p-4 rounded-lg border border-gray-200">
                <h5 className="font-medium text-gray-700 mb-2">Performance</h5>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>Avg Appointments/Day: <span className="font-medium">{analytics.averageAppointmentsPerDay}</span></li>
                  <li>Most Active Doctor: <span className="font-medium">{analytics.mostActiveDoctor.name}</span></li>
                  <li>Peak Hour: <span className="font-medium">{analytics.peakHours.hour}</span></li>
                  <li>This Month: <span className="font-medium">{analytics.monthAppointments}</span></li>
                </ul>
              </div>

              <div className="bg-white p-4 rounded-lg border border-gray-200">
                <h5 className="font-medium text-gray-700 mb-2">Department Breakdown</h5>
                <div className="text-sm text-gray-600 space-y-1 max-h-20 overflow-y-auto">
                  {Object.entries(analytics.departmentBreakdown).map(([dept, count]) => (
                    <div key={dept} className="flex justify-between">
                      <span>{dept}:</span>
                      <span className="font-medium">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end space-x-4">
            <button
              onClick={onClose}
              className="px-6 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
            >
              Cancel
            </button>
            <button
              onClick={generatePDF}
              disabled={isGenerating}
              className="px-6 py-2 text-sm font-medium text-white bg-primary-600 border border-transparent rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
            >
              {isGenerating ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Generating...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Generate PDF Report
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PDFReportGenerator;
