import { useState } from 'react';

const PatientDetailsModal = ({ 
  patient, 
  appointments = [], 
  prescriptions = [], 
  onClose,
  onCreatePrescription
}) => {
  const [activeTab, setActiveTab] = useState('overview');

  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return 'N/A';
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const getRecentAppointments = () => {
    return appointments
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);
  };

  const getStatusBadge = (status) => {
    const statusClasses = {
      scheduled: 'bg-green-100 text-green-800',
      completed: 'bg-blue-100 text-blue-800',
      cancelled: 'bg-red-100 text-red-800',
      'no-show': 'bg-orange-100 text-orange-800'
    };

    return (
      <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${statusClasses[status] || 'bg-gray-100 text-gray-800'}`}>
        {status === 'no-show' ? 'No Show' : status?.charAt(0).toUpperCase() + status?.slice(1)}
      </span>
    );
  };

  if (!patient) return null;

  return (
    <div className="modal-overlay animate-fade-in">
      <div className="modal-content animate-bounce-in max-w-5xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="flex-shrink-0 h-12 w-12 bg-primary-100 rounded-full flex items-center justify-center">
                <svg className="h-8 w-8 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <div className="ml-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  {patient.firstName} {patient.lastName}
                </h3>
                <p className="text-sm text-gray-500">Patient ID: {patient._id}</p>
              </div>
            </div>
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

        {/* Navigation Tabs */}
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6" aria-label="Tabs">
            {[
              { id: 'overview', name: 'Overview', icon: '👤' },
              { id: 'appointments', name: 'Appointments', icon: '📅' },
              { id: 'prescriptions', name: 'Prescriptions', icon: '💊' },
              { id: 'medical-history', name: 'Medical History', icon: '📋' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <span className="mr-2">{tab.icon}</span>
                {tab.name}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-6">
          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Personal Information */}
              <div className="bg-gray-50 rounded-lg p-6">
                <h4 className="text-lg font-medium text-gray-900 mb-4">Personal Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Full Name</label>
                    <p className="mt-1 text-sm text-gray-900">{patient.firstName} {patient.lastName}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Age</label>
                    <p className="mt-1 text-sm text-gray-900">{calculateAge(patient.dateOfBirth)} years</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Gender</label>
                    <p className="mt-1 text-sm text-gray-900">{patient.gender || 'N/A'}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Date of Birth</label>
                    <p className="mt-1 text-sm text-gray-900">{formatDate(patient.dateOfBirth)}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Email</label>
                    <p className="mt-1 text-sm text-gray-900">{patient.email}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Phone</label>
                    <p className="mt-1 text-sm text-gray-900">{patient.phone || 'N/A'}</p>
                  </div>
                </div>
              </div>

              {/* Address Information */}
              {patient.address && (
                <div className="bg-gray-50 rounded-lg p-6">
                  <h4 className="text-lg font-medium text-gray-900 mb-4">Address</h4>
                  <p className="text-sm text-gray-900">{patient.address}</p>
                </div>
              )}

              {/* Quick Stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white border border-gray-200 rounded-lg p-6 text-center">
                  <div className="text-2xl font-bold text-primary-600">{appointments.length}</div>
                  <div className="text-sm text-gray-600">Total Appointments</div>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-6 text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {appointments.filter(apt => apt.status === 'completed').length}
                  </div>
                  <div className="text-sm text-gray-600">Completed Visits</div>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-6 text-center">
                  <div className="text-2xl font-bold text-purple-600">{prescriptions.length}</div>
                  <div className="text-sm text-gray-600">Prescriptions</div>
                </div>
              </div>
            </div>
          )}

          {/* Appointments Tab */}
          {activeTab === 'appointments' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-lg font-medium text-gray-900">Appointment History</h4>
                <span className="text-sm text-gray-500">{appointments.length} total appointments</span>
              </div>

              {appointments.length > 0 ? (
                <div className="bg-white shadow overflow-hidden sm:rounded-md">
                  <ul className="divide-y divide-gray-200">
                    {getRecentAppointments().map((appointment) => (
                      <li key={appointment._id} className="px-6 py-4">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <p className="text-sm font-medium text-gray-900">
                                {formatDate(appointment.date)}
                              </p>
                              {getStatusBadge(appointment.status)}
                            </div>
                            <div className="mt-2">
                              <p className="text-sm text-gray-600">
                                <span className="font-medium">Time:</span> {appointment.timeSlot?.startTime} - {appointment.timeSlot?.endTime}
                              </p>
                              <p className="text-sm text-gray-600">
                                <span className="font-medium">Reason:</span> {appointment.reasonForVisit}
                              </p>
                              {appointment.notes && (
                                <p className="text-sm text-gray-600">
                                  <span className="font-medium">Notes:</span> {appointment.notes}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="ml-4 flex-shrink-0">
                            {appointment.status === 'completed' && (
                              <button
                                onClick={() => onCreatePrescription && onCreatePrescription(patient, appointment)}
                                className="text-primary-600 hover:text-primary-900 text-sm font-medium"
                              >
                                View/Create Prescription
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="text-center py-8">
                  <svg className="h-12 w-12 text-gray-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="text-gray-500">No appointments found</p>
                </div>
              )}
            </div>
          )}

          {/* Prescriptions Tab */}
          {activeTab === 'prescriptions' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-lg font-medium text-gray-900">Prescription History</h4>
                <span className="text-sm text-gray-500">{prescriptions.length} total prescriptions</span>
              </div>

              {prescriptions.length > 0 ? (
                <div className="space-y-4">
                  {prescriptions.map((prescription, index) => (
                    <div key={index} className="bg-white border border-gray-200 rounded-lg p-6">
                      <div className="flex items-center justify-between mb-4">
                        <h5 className="text-lg font-medium text-gray-900">
                          Prescription #{index + 1}
                        </h5>
                        <span className="text-sm text-gray-500">
                          {formatDate(prescription.createdAt)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
                        <div>
                          <h6 className="font-medium text-gray-700 mb-2">Diagnosis</h6>
                          <p className="text-sm text-gray-600">{prescription.diagnosis}</p>
                        </div>
                        <div>
                          <h6 className="font-medium text-gray-700 mb-2">Symptoms</h6>
                          <p className="text-sm text-gray-600">{prescription.symptoms}</p>
                        </div>
                      </div>

                      <div className="mb-4">
                        <h6 className="font-medium text-gray-700 mb-2">Medications</h6>
                        <div className="space-y-2">
                          {prescription.medications?.map((med, medIndex) => (
                            <div key={medIndex} className="bg-gray-50 rounded p-3">
                              <div className="flex items-center justify-between">
                                <span className="font-medium text-gray-900">{med.name}</span>
                                <span className="text-sm text-gray-600">{med.dosage}</span>
                              </div>
                              <div className="text-sm text-gray-600 mt-1">
                                <span>Frequency: {med.frequency}</span>
                                <span className="mx-2">•</span>
                                <span>Duration: {med.duration}</span>
                              </div>
                              {med.instructions && (
                                <p className="text-sm text-gray-600 mt-1">
                                  Instructions: {med.instructions}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {prescription.instructions && (
                        <div className="mb-4">
                          <h6 className="font-medium text-gray-700 mb-2">General Instructions</h6>
                          <p className="text-sm text-gray-600">{prescription.instructions}</p>
                        </div>
                      )}

                      {prescription.followUpDate && (
                        <div className="mb-4">
                          <h6 className="font-medium text-gray-700 mb-2">Follow-up Date</h6>
                          <p className="text-sm text-gray-600">{formatDate(prescription.followUpDate)}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <svg className="h-12 w-12 text-gray-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <p className="text-gray-500">No prescriptions found</p>
                </div>
              )}
            </div>
          )}

          {/* Medical History Tab */}
          {activeTab === 'medical-history' && (
            <div className="space-y-4">
              <h4 className="text-lg font-medium text-gray-900">Medical History</h4>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-yellow-800">
                      Medical History Integration
                    </h3>
                    <div className="mt-2 text-sm text-yellow-700">
                      <p>
                        Complete medical history integration is coming soon. For now, you can view recent appointments and prescriptions in the respective tabs.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Activity Summary */}
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <h5 className="font-medium text-gray-900 mb-4">Recent Activity Summary</h5>
                <div className="space-y-3">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 w-2 h-2 bg-green-400 rounded-full"></div>
                    <p className="ml-3 text-sm text-gray-600">
                      Last appointment: {appointments.length > 0 ? formatDate(appointments[appointments.length - 1]?.date) : 'None'}
                    </p>
                  </div>
                  <div className="flex items-center">
                    <div className="flex-shrink-0 w-2 h-2 bg-purple-400 rounded-full"></div>
                    <p className="ml-3 text-sm text-gray-600">
                      Last prescription: {prescriptions.length > 0 ? formatDate(prescriptions[prescriptions.length - 1]?.createdAt) : 'None'}
                    </p>
                  </div>
                  <div className="flex items-center">
                    <div className="flex-shrink-0 w-2 h-2 bg-blue-400 rounded-full"></div>
                    <p className="ml-3 text-sm text-gray-600">
                      Total visits: {appointments.filter(apt => apt.status === 'completed').length}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
          <div className="flex justify-between">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
            >
              Close
            </button>
            <button
              onClick={() => onCreatePrescription && onCreatePrescription(patient)}
              className="px-4 py-2 text-sm font-medium text-white bg-primary-600 border border-transparent rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create New Prescription
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PatientDetailsModal;
