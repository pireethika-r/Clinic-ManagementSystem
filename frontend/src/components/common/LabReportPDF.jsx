import React, { useState } from "react";
import jsPDF from "jspdf";

const LabReportPDF = ({ testData = null, patientData = null, onClose = null }) => {
  const [form, setForm] = useState({
    patientName: patientData?.name || "",
    patientId: patientData?.id || "",
    testType: testData?.testType || "Complete Blood Count",
    testDate: new Date().toISOString().split('T')[0],
    bloodGroup: testData?.vitalSigns?.bloodGroup || "",
    hemoglobinPercentage: testData?.vitalSigns?.hemoglobinPercentage || "",
    hemoglobinLevel: testData?.vitalSigns?.hemoglobinLevel || "",
    sugarLevel: testData?.vitalSigns?.sugarLevel || "",
    systolicPressure: testData?.vitalSigns?.bloodPressure?.systolic || "",
    diastolicPressure: testData?.vitalSigns?.bloodPressure?.diastolic || "",
    heartRate: testData?.vitalSigns?.heartRate?.beatsPerMinute || "",
    heartRateLevel: testData?.vitalSigns?.heartRate?.level || ""
  });

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const getStatusColor = (level) => {
    switch (level) {
      case 'High': return { bg: '#fee2e2', text: '#dc2626' };
      case 'Low': return { bg: '#fef3c7', text: '#d97706' };
      case 'Normal': return { bg: '#dcfce7', text: '#16a34a' };
      case 'Medium': return { bg: '#e0e7ff', text: '#3730a3' };
      default: return { bg: '#f3f4f6', text: '#374151' };
    }
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    
    // Colors
    const primaryColor = [37, 99, 235]; // Blue
    const secondaryColor = [75, 85, 99]; // Gray
    const accentColor = [239, 246, 255]; // Light blue

    // Header Section
    doc.setFillColor(...primaryColor);
    doc.rect(0, 0, 210, 35, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.setFont(undefined, 'bold');
    doc.text('LABORATORY TEST REPORT', 105, 15, { align: 'center' });
    
    doc.setFontSize(12);
    doc.setFont(undefined, 'normal');
    doc.text('Hosmitel Medical Center', 105, 25, { align: 'center' });

    // Patient Information Section
    doc.setFillColor(...accentColor);
    doc.rect(15, 45, 180, 25, 'F');
    
    doc.setTextColor(...secondaryColor);
    doc.setFontSize(14);
    doc.setFont(undefined, 'bold');
    doc.text('PATIENT INFORMATION', 20, 55);
    
    doc.setFontSize(11);
    doc.setFont(undefined, 'normal');
    doc.text(`Patient Name: ${form.patientName}`, 20, 63);
    doc.text(`Patient ID: ${form.patientId || 'N/A'}`, 120, 63);
    doc.text(`Test Date: ${form.testDate}`, 20, 69);
    doc.text(`Test Type: ${form.testType}`, 120, 69);

    // Test Results Section
    let yPos = 85;
    doc.setFontSize(14);
    doc.setFont(undefined, 'bold');
    doc.text('TEST RESULTS', 20, yPos);
    yPos += 10;

    // Create a table-like structure for results
    const results = [
      { label: 'Blood Group', value: form.bloodGroup, unit: '', status: '' },
      { label: 'Hemoglobin', value: form.hemoglobinPercentage, unit: '%', status: form.hemoglobinLevel },
      { label: 'Sugar Level', value: form.sugarLevel, unit: 'mg/dL', status: '' },
      { label: 'Blood Pressure', value: `${form.systolicPressure}/${form.diastolicPressure}`, unit: 'mmHg', status: '' },
      { label: 'Heart Rate', value: form.heartRate, unit: 'BPM', status: form.heartRateLevel }
    ];

    // Table headers
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos, 180, 8, 'F');
    doc.setFontSize(10);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(0, 0, 0);
    doc.text('Test Parameter', 20, yPos + 5);
    doc.text('Value', 80, yPos + 5);
    doc.text('Unit', 120, yPos + 5);
    doc.text('Status', 150, yPos + 5);
    yPos += 8;

    // Table rows
    doc.setFont(undefined, 'normal');
    results.forEach((result, index) => {
      if (result.value) {
        // Alternate row colors
        if (index % 2 === 0) {
          doc.setFillColor(250, 250, 250);
          doc.rect(15, yPos, 180, 8, 'F');
        }
        
        doc.setTextColor(0, 0, 0);
        doc.text(result.label, 20, yPos + 5);
        doc.text(result.value.toString(), 80, yPos + 5);
        doc.text(result.unit, 120, yPos + 5);
        
        if (result.status) {
          const statusColor = getStatusColor(result.status);
          doc.setFillColor(parseInt(statusColor.bg.slice(1, 3), 16), 
                          parseInt(statusColor.bg.slice(3, 5), 16), 
                          parseInt(statusColor.bg.slice(5, 7), 16));
          doc.rect(148, yPos + 1, 40, 6, 'F');
          doc.setTextColor(parseInt(statusColor.text.slice(1, 3), 16), 
                          parseInt(statusColor.text.slice(3, 5), 16), 
                          parseInt(statusColor.text.slice(5, 7), 16));
          doc.text(result.status, 168, yPos + 5, { align: 'center' });
        }
        
        yPos += 8;
      }
    });

    // Reference Ranges Section
    yPos += 15;
    doc.setTextColor(...secondaryColor);
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('REFERENCE RANGES', 20, yPos);
    yPos += 8;

    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    const referenceRanges = [
      'Hemoglobin: Male: 13.8-17.2 g/dL, Female: 12.1-15.1 g/dL',
      'Blood Sugar (Fasting): 70-100 mg/dL',
      'Blood Pressure: <120/80 mmHg (Normal)',
      'Heart Rate: 60-100 BPM (Adults at rest)'
    ];

    referenceRanges.forEach(range => {
      doc.text(`• ${range}`, 25, yPos);
      yPos += 5;
    });

    // Clinical Notes Section
    yPos += 10;
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('CLINICAL INTERPRETATION', 20, yPos);
    yPos += 8;

    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    let interpretation = 'Results are within normal parameters. ';
    
    if (form.hemoglobinLevel === 'Low') {
      interpretation += 'Low hemoglobin levels may indicate anemia. ';
    } else if (form.hemoglobinLevel === 'High') {
      interpretation += 'Elevated hemoglobin levels require further evaluation. ';
    }
    
    if (form.heartRateLevel === 'High') {
      interpretation += 'Elevated heart rate noted. ';
    } else if (form.heartRateLevel === 'Low') {
      interpretation += 'Bradycardia observed. ';
    }
    
    interpretation += 'Consult with healthcare provider for detailed analysis.';
    
    const splitText = doc.splitTextToSize(interpretation, 170);
    doc.text(splitText, 20, yPos);
    yPos += splitText.length * 5;

    // Footer Section
    doc.setFillColor(...primaryColor);
    doc.rect(0, 270, 210, 27, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.text('This report is generated electronically and is valid without signature.', 105, 280, { align: 'center' });
    doc.text(`Generated on: ${new Date().toLocaleDateString()} | Hosmitel Laboratory Management System`, 105, 286, { align: 'center' });
    doc.text('For questions regarding this report, please contact the laboratory at lab@hosmitel.com', 105, 292, { align: 'center' });

    // Watermark
    doc.setTextColor(240, 240, 240);
    doc.setFontSize(40);
    doc.text('HOSMITEL', 105, 150, { align: 'center', angle: 45 });

    // Save the PDF
    const fileName = `Lab_Report_${form.patientName.replace(/\s+/g, '_')}_${form.testDate}.pdf`;
    doc.save(fileName);
  };

  if (testData) {
    // If called with test data (from LabDashboard), just generate PDF
    return (
      <button
        onClick={generatePDF}
        className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
      >
        <svg className="-ml-1 mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        Generate PDF Report
      </button>
    );
  }

  // Standalone component UI
  return (
    <div className="max-w-2xl mx-auto bg-white p-8 rounded-lg shadow-lg">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Lab Test Report Generator</h2>
        {onClose && (
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Patient Name *</label>
          <input 
            name="patientName" 
            value={form.patientName} 
            onChange={handleChange} 
            placeholder="Patient Name" 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
            required
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Patient ID</label>
          <input 
            name="patientId" 
            value={form.patientId} 
            onChange={handleChange} 
            placeholder="Patient ID" 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Test Type</label>
          <input 
            name="testType" 
            value={form.testType} 
            onChange={handleChange} 
            placeholder="Test Type" 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Test Date</label>
          <input 
            name="testDate" 
            type="date"
            value={form.testDate} 
            onChange={handleChange} 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group</label>
          <select 
            name="bloodGroup" 
            value={form.bloodGroup} 
            onChange={handleChange} 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Select Blood Group</option>
            <option value="A+">A+</option>
            <option value="A-">A-</option>
            <option value="B+">B+</option>
            <option value="B-">B-</option>
            <option value="AB+">AB+</option>
            <option value="AB-">AB-</option>
            <option value="O+">O+</option>
            <option value="O-">O-</option>
          </select>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Hemoglobin (%)</label>
          <input 
            name="hemoglobinPercentage" 
            type="number"
            step="0.1"
            value={form.hemoglobinPercentage} 
            onChange={handleChange} 
            placeholder="e.g., 12.5" 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Hemoglobin Level</label>
          <select 
            name="hemoglobinLevel" 
            value={form.hemoglobinLevel} 
            onChange={handleChange} 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Select Level</option>
            <option value="High">High</option>
            <option value="Normal">Normal</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Sugar Level (mg/dL)</label>
          <input 
            name="sugarLevel" 
            type="number"
            value={form.sugarLevel} 
            onChange={handleChange} 
            placeholder="e.g., 100" 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Systolic Pressure (mmHg)</label>
          <input 
            name="systolicPressure" 
            type="number"
            value={form.systolicPressure} 
            onChange={handleChange} 
            placeholder="e.g., 120" 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Diastolic Pressure (mmHg)</label>
          <input 
            name="diastolicPressure" 
            type="number"
            value={form.diastolicPressure} 
            onChange={handleChange} 
            placeholder="e.g., 80" 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Heart Rate (BPM)</label>
          <input 
            name="heartRate" 
            type="number"
            value={form.heartRate} 
            onChange={handleChange} 
            placeholder="e.g., 72" 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Heart Rate Level</label>
          <select 
            name="heartRateLevel" 
            value={form.heartRateLevel} 
            onChange={handleChange} 
            className="w-full border border-gray-300 p-3 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Select Level</option>
            <option value="High">High</option>
            <option value="Normal">Normal</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>
      
      <button 
        onClick={generatePDF} 
        className="w-full bg-blue-600 text-white py-3 px-6 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 font-medium"
      >
        Generate Professional PDF Report
      </button>
    </div>
  );
};

export default LabReportPDF;
