import { useMemo } from 'react';

const AnalyticsCards = ({ appointments = [], stats = {} }) => {
  const analytics = useMemo(() => {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const thisWeek = new Date(now.setDate(now.getDate() - 7)).toISOString().split('T')[0];
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0];

    // Filter appointments by time periods
    const todayAppointments = appointments.filter(apt => apt.date.split('T')[0] === today);
    const weekAppointments = appointments.filter(apt => apt.date.split('T')[0] >= thisWeek);
    const monthAppointments = appointments.filter(apt => apt.date.split('T')[0] >= thisMonth);
    const lastMonthAppointments = appointments.filter(apt => {
      const aptDate = apt.date.split('T')[0];
      return aptDate >= lastMonth && aptDate < thisMonth;
    });

    // Calculate rates
    const completionRate = appointments.length > 0 ? 
      ((appointments.filter(apt => apt.status === 'completed').length / appointments.length) * 100).toFixed(1) : 0;
    const cancellationRate = appointments.length > 0 ? 
      ((appointments.filter(apt => apt.status === 'cancelled').length / appointments.length) * 100).toFixed(1) : 0;
    const noShowRate = appointments.length > 0 ? 
      ((appointments.filter(apt => apt.status === 'no-show').length / appointments.length) * 100).toFixed(1) : 0;

    // Department analysis
    const departmentStats = {};
    appointments.forEach(apt => {
      const dept = apt.doctor?.specialization || 'General';
      if (!departmentStats[dept]) {
        departmentStats[dept] = { total: 0, completed: 0, cancelled: 0 };
      }
      departmentStats[dept].total++;
      if (apt.status === 'completed') departmentStats[dept].completed++;
      if (apt.status === 'cancelled') departmentStats[dept].cancelled++;
    });

    // Time slot analysis
    const timeSlotStats = {};
    appointments.forEach(apt => {
      if (apt.timeSlot?.startTime) {
        const hour = parseInt(apt.timeSlot.startTime.split(':')[0]);
        const timeSlot = `${hour}:00 - ${hour + 1}:00`;
        timeSlotStats[timeSlot] = (timeSlotStats[timeSlot] || 0) + 1;
      }
    });

    // Growth calculation
    const monthGrowth = lastMonthAppointments.length > 0 ? 
      (((monthAppointments.length - lastMonthAppointments.length) / lastMonthAppointments.length) * 100).toFixed(1) : 
      monthAppointments.length > 0 ? 100 : 0;

    return {
      totalAppointments: appointments.length,
      todayAppointments: todayAppointments.length,
      weekAppointments: weekAppointments.length,
      monthAppointments: monthAppointments.length,
      completionRate: parseFloat(completionRate),
      cancellationRate: parseFloat(cancellationRate),
      noShowRate: parseFloat(noShowRate),
      monthGrowth: parseFloat(monthGrowth),
      departmentStats,
      timeSlotStats,
      averageDaily: appointments.length > 0 ? (appointments.length / 30).toFixed(1) : 0
    };
  }, [appointments]);

  const ProgressBar = ({ value, max, color = 'bg-primary-500', height = 'h-2' }) => (
    <div className={`w-full ${height} bg-gray-200 rounded-full overflow-hidden`}>
      <div 
        className={`${height} ${color} rounded-full transition-all duration-300 ease-out`}
        style={{ width: `${Math.min((value / max) * 100, 100)}%` }}
      ></div>
    </div>
  );

  const StatCard = ({ title, value, subtitle, trend, icon, color = 'primary' }) => {
    const colorClasses = {
      primary: 'text-primary-600 bg-primary-100',
      green: 'text-green-600 bg-green-100',
      blue: 'text-blue-600 bg-blue-100',
      red: 'text-red-600 bg-red-100',
      orange: 'text-orange-600 bg-orange-100',
      purple: 'text-purple-600 bg-purple-100'
    };

    return (
      <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <p className="text-sm font-medium text-gray-500 mb-1">{title}</p>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            {subtitle && <p className="text-sm text-gray-600 mt-1">{subtitle}</p>}
            {trend && (
              <div className="flex items-center mt-2">
                {trend > 0 ? (
                  <svg className="w-4 h-4 text-green-500 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                ) : trend < 0 ? (
                  <svg className="w-4 h-4 text-red-500 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" />
                  </svg>
                ) : null}
                <span className={`text-sm font-medium ${trend > 0 ? 'text-green-600' : trend < 0 ? 'text-red-600' : 'text-gray-600'}`}>
                  {trend > 0 ? '+' : ''}{trend}% vs last month
                </span>
              </div>
            )}
          </div>
          {icon && (
            <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
              {icon}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Appointments"
          value={analytics.totalAppointments}
          subtitle={`${analytics.averageDaily} per day avg`}
          trend={analytics.monthGrowth}
          color="primary"
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
        />
        
        <StatCard
          title="Today's Appointments"
          value={analytics.todayAppointments}
          subtitle="Scheduled for today"
          color="green"
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
        
        <StatCard
          title="This Week"
          value={analytics.weekAppointments}
          subtitle="Past 7 days"
          color="blue"
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          }
        />
        
        <StatCard
          title="This Month"
          value={analytics.monthAppointments}
          subtitle="Current month"
          color="purple"
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
        />
      </div>

      {/* Performance Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Performance Metrics</h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-gray-700">Completion Rate</span>
                <span className="text-sm font-bold text-green-600">{analytics.completionRate}%</span>
              </div>
              <ProgressBar value={analytics.completionRate} max={100} color="bg-green-500" />
            </div>
            
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-gray-700">Cancellation Rate</span>
                <span className="text-sm font-bold text-red-600">{analytics.cancellationRate}%</span>
              </div>
              <ProgressBar value={analytics.cancellationRate} max={100} color="bg-red-500" />
            </div>
            
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-gray-700">No-Show Rate</span>
                <span className="text-sm font-bold text-orange-600">{analytics.noShowRate}%</span>
              </div>
              <ProgressBar value={analytics.noShowRate} max={100} color="bg-orange-500" />
            </div>
          </div>
        </div>

        {/* Department Breakdown */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Department Activity</h3>
          <div className="space-y-3 max-h-40 overflow-y-auto">
            {Object.entries(analytics.departmentStats)
              .sort(([,a], [,b]) => b.total - a.total)
              .slice(0, 6)
              .map(([dept, stats]) => (
              <div key={dept} className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm font-medium text-gray-700 truncate">{dept}</span>
                    <span className="text-sm font-bold text-gray-900">{stats.total}</span>
                  </div>
                  <ProgressBar 
                    value={stats.total} 
                    max={Math.max(...Object.values(analytics.departmentStats).map(s => s.total))} 
                    height="h-1"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Peak Hours */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Peak Hours</h3>
          <div className="space-y-3 max-h-40 overflow-y-auto">
            {Object.entries(analytics.timeSlotStats)
              .sort(([,a], [,b]) => b - a)
              .slice(0, 6)
              .map(([timeSlot, count]) => (
              <div key={timeSlot} className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm font-medium text-gray-700">{timeSlot}</span>
                    <span className="text-sm font-bold text-gray-900">{count}</span>
                  </div>
                  <ProgressBar 
                    value={count} 
                    max={Math.max(...Object.values(analytics.timeSlotStats))} 
                    height="h-1"
                    color="bg-purple-500"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Status Overview */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Appointment Status Overview</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-4 bg-green-50 rounded-lg">
            <div className="text-2xl font-bold text-green-600">{stats.scheduledAppointments || 0}</div>
            <div className="text-sm text-green-800 font-medium">Scheduled</div>
          </div>
          <div className="text-center p-4 bg-blue-50 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">{stats.completedAppointments || 0}</div>
            <div className="text-sm text-blue-800 font-medium">Completed</div>
          </div>
          <div className="text-center p-4 bg-red-50 rounded-lg">
            <div className="text-2xl font-bold text-red-600">{stats.cancelledAppointments || 0}</div>
            <div className="text-sm text-red-800 font-medium">Cancelled</div>
          </div>
          <div className="text-center p-4 bg-orange-50 rounded-lg">
            <div className="text-2xl font-bold text-orange-600">
              {appointments.filter(apt => apt.status === 'no-show').length}
            </div>
            <div className="text-sm text-orange-800 font-medium">No-Show</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsCards;
