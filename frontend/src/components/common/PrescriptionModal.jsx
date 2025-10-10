import { useState } from 'react';
import jsPDF from 'jspdf';

const PrescriptionModal = ({ 
  patient, 
  appointment, 
  onSave, 
  onClose, 
  existingPrescription = null,
  isLoading = false 
}) => {
  const [formData, setFormData] = useState({
    patientName: patient?.firstName && patient?.lastName ? `${patient.firstName} ${patient.lastName}` : '',
    patientAge: patient?.dateOfBirth ? calculateAge(patient.dateOfBirth) : '',
    patientGender: patient?.gender || '',
    diagnosis: existingPrescription?.diagnosis || '',
    symptoms: existingPrescription?.symptoms || '',
    medications: existingPrescription?.medications || [
      { name: '', dosage: '', frequency: '', duration: '', instructions: '' }
    ],
    instructions: existingPrescription?.instructions || '',
    followUpDate: existingPrescription?.followUpDate || '',
    notes: existingPrescription?.notes || ''
  });

  const [errors, setErrors] = useState({});

  function calculateAge(dateOfBirth) {
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age;
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: undefined
      }));
    }
  };

  const handleMedicationChange = (index, field, value) => {
    const updatedMedications = formData.medications.map((med, i) => 
      i === index ? { ...med, [field]: value } : med
    );
    setFormData(prev => ({
      ...prev,
      medications: updatedMedications
    }));
  };

  const addMedication = () => {
    setFormData(prev => ({
      ...prev,
      medications: [...prev.medications, { name: '', dosage: '', frequency: '', duration: '', instructions: '' }]
    }));
  };

  const removeMedication = (index) => {
    if (formData.medications.length > 1) {
      setFormData(prev => ({
        ...prev,
        medications: prev.medications.filter((_, i) => i !== index)
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.diagnosis.trim()) {
      newErrors.diagnosis = 'Diagnosis is required';
    }

    if (!formData.symptoms.trim()) {
      newErrors.symptoms = 'Symptoms are required';
    }

    const validMedications = formData.medications.filter(med => med.name.trim());
    if (validMedications.length === 0) {
      newErrors.medications = 'At least one medication is required';
    }

    // Validate each medication
    formData.medications.forEach((med, index) => {
      if (med.name.trim()) {
        if (!med.dosage.trim()) {
          newErrors[`medication_${index}_dosage`] = 'Dosage is required';
        }
        if (!med.frequency.trim()) {
          newErrors[`medication_${index}_frequency`] = 'Frequency is required';
        }
        if (!med.duration.trim()) {
          newErrors[`medication_${index}_duration`] = 'Duration is required';
        }
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    const prescriptionData = {
      ...formData,
      medications: formData.medications.filter(med => med.name.trim()),
      appointmentId: appointment?._id,
      patientId: patient?._id,
      createdAt: new Date().toISOString()
    };

    onSave(prescriptionData);
  };

  const generatePrescriptionPDF = () => {
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.getWidth();
    
    // Header
    pdf.setFontSize(18);
    pdf.setFont(undefined, 'bold');
    pdf.text('PRESCRIPTION', pageWidth / 2, 20, { align: 'center' });
    
    // Doctor info (you might want to pass this as props)
    pdf.setFontSize(12);
    pdf.setFont(undefined, 'normal');
    pdf.text('Dr. [Doctor Name]', 20, 35);
    pdf.text('[Specialization] | License: [License Number]', 20, 42);
    pdf.text('[Hospital/Clinic Name]', 20, 49);
    pdf.text('Date: ' + new Date().toLocaleDateString(), 20, 56);
    
    // Patient info
    let yPos = 70;
    pdf.setFont(undefined, 'bold');
    pdf.text('Patient Information:', 20, yPos);
    yPos += 10;
    
    pdf.setFont(undefined, 'normal');
    pdf.text(`Name: ${formData.patientName}`, 20, yPos);
    yPos += 7;
    pdf.text(`Age: ${formData.patientAge} years`, 20, yPos);
    yPos += 7;
    pdf.text(`Gender: ${formData.patientGender}`, 20, yPos);
    yPos += 15;
    
    // Diagnosis
    pdf.setFont(undefined, 'bold');
    pdf.text('Diagnosis:', 20, yPos);
    yPos += 7;
    pdf.setFont(undefined, 'normal');
    const diagnosisLines = pdf.splitTextToSize(formData.diagnosis, pageWidth - 40);
    pdf.text(diagnosisLines, 20, yPos);
    yPos += diagnosisLines.length * 7 + 10;
    
    // Symptoms
    pdf.setFont(undefined, 'bold');
    pdf.text('Symptoms:', 20, yPos);
    yPos += 7;
    pdf.setFont(undefined, 'normal');
    const symptomsLines = pdf.splitTextToSize(formData.symptoms, pageWidth - 40);
    pdf.text(symptomsLines, 20, yPos);
    yPos += symptomsLines.length * 7 + 15;
    
    // Medications
    pdf.setFont(undefined, 'bold');
    pdf.text('Prescribed Medications:', 20, yPos);
    yPos += 10;
    
    formData.medications.filter(med => med.name.trim()).forEach((med, index) => {
      pdf.setFont(undefined, 'bold');
      pdf.text(`${index + 1}. ${med.name}`, 25, yPos);
      yPos += 7;
      
      pdf.setFont(undefined, 'normal');
      pdf.text(`   Dosage: ${med.dosage}`, 25, yPos);
      yPos += 5;
      pdf.text(`   Frequency: ${med.frequency}`, 25, yPos);
      yPos += 5;
      pdf.text(`   Duration: ${med.duration}`, 25, yPos);
      yPos += 5;
      
      if (med.instructions) {
        pdf.text(`   Instructions: ${med.instructions}`, 25, yPos);
        yPos += 5;
      }
      yPos += 5;
    });
    
    // General instructions
    if (formData.instructions) {
      yPos += 5;
      pdf.setFont(undefined, 'bold');
      pdf.text('General Instructions:', 20, yPos);
      yPos += 7;
      pdf.setFont(undefined, 'normal');
      const instructionsLines = pdf.splitTextToSize(formData.instructions, pageWidth - 40);
      pdf.text(instructionsLines, 20, yPos);
      yPos += instructionsLines.length * 7;
    }
    
    // Follow-up
    if (formData.followUpDate) {
      yPos += 10;
      pdf.setFont(undefined, 'bold');
      pdf.text(`Follow-up Date: ${new Date(formData.followUpDate).toLocaleDateString()}`, 20, yPos);
    }
    
    // Footer
    const footerY = pdf.internal.pageSize.getHeight() - 30;
    pdf.setFontSize(10);
    pdf.setFont(undefined, 'normal');
    pdf.text('_________________________', 20, footerY);
    pdf.text('Doctor Signature', 20, footerY + 7);
    
    // Save PDF
    pdf.save(`prescription-${formData.patientName.replace(/\s+/g, '_')}-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div className="modal-overlay animate-fade-in">
      <div className="modal-content animate-bounce-in max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">
              {existingPrescription ? 'Edit Prescription' : 'Create Prescription'}
            </h3>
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

        <form onSubmit={handleSubmit} className="p-6">
          {/* Patient Information */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <h4 className="font-medium text-gray-900 mb-3">Patient Information</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Patient Name</label>
                <input
                  type="text"
                  value={formData.patientName}
                  readOnly
                  className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Age</label>
                <input
                  type="text"
                  value={`${formData.patientAge} years`}
                  readOnly
                  className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
                <input
                  type="text"
                  value={formData.patientGender}
                  readOnly
                  className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-600"
                />
              </div>
            </div>
          </div>

          {/* Diagnosis */}
          <div className="mb-6">
            <label htmlFor="diagnosis" className="block text-sm font-medium text-gray-700 mb-1">
              Diagnosis *
            </label>
            <textarea
              id="diagnosis"
              name="diagnosis"
              value={formData.diagnosis}
              onChange={handleInputChange}
              rows={3}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 ${
                errors.diagnosis ? 'border-red-300 bg-red-50' : 'border-gray-300'
              }`}
              placeholder="Enter patient diagnosis..."
            />
            {errors.diagnosis && <p className="mt-1 text-sm text-red-600">{errors.diagnosis}</p>}
          </div>

          {/* Symptoms */}
          <div className="mb-6">
            <label htmlFor="symptoms" className="block text-sm font-medium text-gray-700 mb-1">
              Symptoms *
            </label>
            <textarea
              id="symptoms"
              name="symptoms"
              value={formData.symptoms}
              onChange={handleInputChange}
              rows={3}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 ${
                errors.symptoms ? 'border-red-300 bg-red-50' : 'border-gray-300'
              }`}
              placeholder="Describe patient symptoms..."
            />
            {errors.symptoms && <p className="mt-1 text-sm text-red-600">{errors.symptoms}</p>}
          </div>

          {/* Medications */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <label className="block text-sm font-medium text-gray-700">
                Medications *
              </label>
              <button
                type="button"
                onClick={addMedication}
                className="text-primary-600 hover:text-primary-800 text-sm font-medium flex items-center"
              >
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Medication
              </button>
            </div>

            {formData.medications.map((medication, index) => (
              <div key={index} className="border border-gray-200 rounded-lg p-4 mb-4">
                <div className="flex items-center justify-between mb-3">
                  <h5 className="font-medium text-gray-900">Medication {index + 1}</h5>
                  {formData.medications.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeMedication(index)}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Medicine Name</label>
                    <input
                      type="text"
                      value={medication.name}
                      onChange={(e) => handleMedicationChange(index, 'name', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                      placeholder="e.g., Paracetamol"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Dosage</label>
                    <input
                      type="text"
                      value={medication.dosage}
                      onChange={(e) => handleMedicationChange(index, 'dosage', e.target.value)}
                      className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 ${
                        errors[`medication_${index}_dosage`] ? 'border-red-300 bg-red-50' : 'border-gray-300'
                      }`}
                      placeholder="e.g., 500mg"
                    />
                    {errors[`medication_${index}_dosage`] && <p className="mt-1 text-sm text-red-600">{errors[`medication_${index}_dosage`]}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Frequency</label>
                    <input
                      type="text"
                      value={medication.frequency}
                      onChange={(e) => handleMedicationChange(index, 'frequency', e.target.value)}
                      className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 ${
                        errors[`medication_${index}_frequency`] ? 'border-red-300 bg-red-50' : 'border-gray-300'
                      }`}
                      placeholder="e.g., 3 times daily"
                    />
                    {errors[`medication_${index}_frequency`] && <p className="mt-1 text-sm text-red-600">{errors[`medication_${index}_frequency`]}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Duration</label>
                    <input
                      type="text"
                      value={medication.duration}
                      onChange={(e) => handleMedicationChange(index, 'duration', e.target.value)}
                      className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 ${
                        errors[`medication_${index}_duration`] ? 'border-red-300 bg-red-50' : 'border-gray-300'
                      }`}
                      placeholder="e.g., 7 days"
                    />
                    {errors[`medication_${index}_duration`] && <p className="mt-1 text-sm text-red-600">{errors[`medication_${index}_duration`]}</p>}
                  </div>
                </div>

                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Special Instructions</label>
                  <textarea
                    value={medication.instructions}
                    onChange={(e) => handleMedicationChange(index, 'instructions', e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                    placeholder="e.g., Take after meals"
                  />
                </div>
              </div>
            ))}

            {errors.medications && <p className="mt-1 text-sm text-red-600">{errors.medications}</p>}
          </div>

          {/* General Instructions */}
          <div className="mb-6">
            <label htmlFor="instructions" className="block text-sm font-medium text-gray-700 mb-1">
              General Instructions
            </label>
            <textarea
              id="instructions"
              name="instructions"
              value={formData.instructions}
              onChange={handleInputChange}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
              placeholder="Any additional instructions for the patient..."
            />
          </div>

          {/* Follow-up Date */}
          <div className="mb-6">
            <label htmlFor="followUpDate" className="block text-sm font-medium text-gray-700 mb-1">
              Follow-up Date
            </label>
            <input
              type="date"
              id="followUpDate"
              name="followUpDate"
              value={formData.followUpDate}
              onChange={handleInputChange}
              min={new Date().toISOString().split('T')[0]}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>

          {/* Notes */}
          <div className="mb-6">
            <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
              Additional Notes
            </label>
            <textarea
              id="notes"
              name="notes"
              value={formData.notes}
              onChange={handleInputChange}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
              placeholder="Any additional notes..."
            />
          </div>

          {/* Action Buttons */}
          <div className="flex justify-between items-center pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={generatePrescriptionPDF}
              className="px-6 py-2 text-sm font-medium text-primary-700 bg-primary-50 border border-primary-300 rounded-md hover:bg-primary-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Download PDF
            </button>

            <div className="flex space-x-4">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="px-6 py-2 text-sm font-medium text-white bg-primary-600 border border-transparent rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Saving...
                  </>
                ) : (
                  'Save Prescription'
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PrescriptionModal;
