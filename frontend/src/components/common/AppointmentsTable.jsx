import { useState } from 'react';

const AppointmentsTable = ({ 
  appointments = [], 
  loading = false,
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  onViewAppointment,
  onEditAppointment,
  onStatusChange,
  onAddToQueue,
  onRemoveFromQueue,
  activeTab = 'upcoming',
  getPatientName,
  getDoctorName
}) => {
  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'scheduled':
        return 'bg-green-100 text-green-800';
      case 'completed':
        return 'bg-blue-100 text-blue-800';
      case 'no-show':
        return 'bg-orange-100 text-orange-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const ActionButton = ({ onClick, color, children, disabled = false }) => {
    // Define button styles based on color
    const getButtonStyle = (color) => {
      switch(color) {
        case 'primary': return 'text-primary-600 hover:text-primary-900';
        case 'blue': return 'text-blue-600 hover:text-blue-900';
        case 'green': return 'text-green-600 hover:text-green-900';
        case 'orange': return 'text-orange-600 hover:text-orange-900';
        case 'red': return 'text-red-600 hover:text-red-900';
        default: return 'text-gray-600 hover:text-gray-900';
      }
    };
  
    return (
      <button
        onClick={onClick}
        disabled={disabled}
        className={`${getButtonStyle(color)} text-sm font-medium mr-3 disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        {children}
      </button>
    );
  };

  return (
    <div className="bg-white shadow overflow-hidden sm:rounded-lg">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Patient
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Doctor
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Date & Time
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Reason
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {loading ? (
              <tr>
                <td colSpan="6" className="px-6 py-8 text-center">
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mr-3"></div>
                    <span className="text-gray-500">Loading appointments...</span>
                  </div>
                </td>
              </tr>
            ) : appointments.length > 0 ? (
              appointments.map((appointment) => (
                <tr key={appointment._id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 bg-primary-100 rounded-full flex items-center justify-center">
                        <svg className="h-6 w-6 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">
                          {appointment.patient && typeof appointment.patient === 'object' 
                            ? `${appointment.patient.firstName} ${appointment.patient.lastName}`
                            : getPatientName(appointment.patient)}
                        </div>
                        {appointment.patient && typeof appointment.patient === 'object' && appointment.patient.phone && (
                          <div className="text-xs text-gray-500">{appointment.patient.phone}</div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {appointment.doctor && typeof appointment.doctor === 'object'
                        ? `Dr. ${appointment.doctor.firstName} ${appointment.doctor.lastName}`
                        : getDoctorName(appointment.doctor)}
                    </div>
                    <div className="text-xs text-gray-500">
                      {appointment.doctor && typeof appointment.doctor === 'object' 
                        ? appointment.doctor.specialization 
                        : ''}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{formatDate(appointment.date)}</div>
                    <div className="text-xs text-gray-500">
                      {appointment.timeSlot?.startTime} - {appointment.timeSlot?.endTime}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-900 truncate max-w-[200px]" title={appointment.reasonForVisit}>
                      {appointment.reasonForVisit}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="space-y-1">
                      <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full capitalize ${getStatusColor(appointment.status)}`}>
                        {appointment.status === 'no-show' ? 'No Show' : appointment.status}
                      </span>
                      {appointment.inQueue && (
                        <div className="text-xs">
                          <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full font-medium">
                            In Queue #{appointment.queuePosition || 'N/A'}
                          </span>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex flex-wrap gap-2">
                      <ActionButton
                        onClick={() => onViewAppointment(appointment)}
                        color="primary"
                      >
                        View
                      </ActionButton>
                      
                      <ActionButton
                        onClick={() => onEditAppointment(appointment)}
                        color="blue"
                      >
                        Edit
                      </ActionButton>
                      
                      {appointment.status === 'scheduled' && (
                        <>
                          <ActionButton
                            onClick={() => onStatusChange(appointment._id, 'completed')}
                            color="green"
                          >
                            Complete
                          </ActionButton>
                          <ActionButton
                            onClick={() => onStatusChange(appointment._id, 'no-show')}
                            color="orange"
                          >
                            No-Show
                          </ActionButton>
                        </>
                      )}
                      
                      {activeTab === 'queue' ? (
                        <ActionButton
                          onClick={() => onRemoveFromQueue(appointment._id)}
                          color="red"
                        >
                          Remove
                        </ActionButton>
                      ) : appointment.status === 'scheduled' && (
                        appointment.inQueue ? (
                          <ActionButton
                            onClick={() => onRemoveFromQueue(appointment._id)}
                            color="orange"
                          >
                            Remove from Queue
                          </ActionButton>
                        ) : (
                          <ActionButton
                            onClick={() => onAddToQueue(appointment._id)}
                            color="green"
                          >
                            Add to Queue
                          </ActionButton>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="6" className="px-6 py-8 text-center">
                  <div className="flex flex-col items-center">
                    <svg className="h-12 w-12 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <p className="text-gray-500 text-lg font-medium">No appointments found</p>
                    <p className="text-gray-400 text-sm">Try adjusting your search criteria or filters</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      
      {/* Pagination */}
      {totalPages > 1 && (
        <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
          <div className="flex-1 flex justify-between sm:hidden">
            <button
              onClick={() => onPageChange(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <button
              onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
          <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-gray-700">
                Showing <span className="font-medium">{(currentPage - 1) * 10 + 1}</span> to{" "}
                <span className="font-medium">
                  {Math.min(currentPage * 10, appointments.length)}
                </span>{" "}
                of <span className="font-medium">{appointments.length}</span> results
              </p>
            </div>
            <div>
              <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                <button
                  onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="sr-only">Previous</span>
                  <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </button>
                
                {/* Page Numbers */}
                {[...Array(Math.min(totalPages, 5)).keys()].map((page) => {
                  const pageNum = Math.max(1, Math.min(totalPages - 4, currentPage - 2)) + page;
                  return (
                    <button
                      key={pageNum}
                      onClick={() => onPageChange(pageNum)}
                      className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                        currentPage === pageNum
                          ? "z-10 bg-primary-50 border-primary-500 text-primary-600"
                          : "bg-white border-gray-300 text-gray-500 hover:bg-gray-50"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                
                <button
                  onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="sr-only">Next</span>
                  <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                  </svg>
                </button>
              </nav>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AppointmentsTable;
