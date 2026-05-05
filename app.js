// ============================================
// ATTEND TRACK - FRONTEND APPLICATION
// ============================================

// ⚠️ REPLACE THIS WITH YOUR DEPLOYED APPS SCRIPT URL
const API_URL = 'https://script.google.com/macros/s/AKfycbzXrGYV1V8TcK6Be8EcbDLcIEFGvXAKsBXLKL15E29uYJrn9C2WonEBEQi6OWSH0aqWTg/exec';

// ============================================
// STATE
// ============================================
let currentShiftWeekStart = getMonday(new Date());
let adminWeekStart = getMonday(new Date());
let allEmployees = [];
let isAdminLoggedIn = false;

// ============================================
// INITIALIZATION
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    updateClock();
    setInterval(updateClock, 1000);
    setDefaultDates();
    setDefaultMonth();
});

function updateClock() {
    const now = new Date();
    const options = { 
        weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
    };
    document.getElementById('liveClock').textContent = now.toLocaleDateString('en-GB', options);
}

function setDefaultDates() {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    const setVal = (id, date) => {
        const el = document.getElementById(id);
        if (el) el.value = formatDateForInput(date);
    };

    setVal('corrStartDate', firstDay);
    setVal('corrEndDate', lastDay);
    setVal('scStartDate', firstDay);
    setVal('scEndDate', lastDay);
}

function setDefaultMonth() {
    const now = new Date();
    const monthSel = document.getElementById('reportMonth');
    if (monthSel) monthSel.value = now.getMonth() + 1;
    const yearInp = document.getElementById('reportYear');
    if (yearInp) yearInp.value = now.getFullYear();
}

// ============================================
// API CALLS
// ============================================
async function apiGet(action, params = {}) {
    const url = new URL(API_URL);
    url.searchParams.append('action', action);
    Object.keys(params).forEach(k => url.searchParams.append(k, params[k]));

    showLoading();
    try {
        const response = await fetch(url.toString());
        const data = await response.json();
        hideLoading();
        return data;
    } catch (error) {
        hideLoading();
        showToast('Network error: ' + error.message, 'error');
        return { success: false, error: error.message };
    }
}

async function apiPost(action, body) {
    const url = new URL(API_URL);
    url.searchParams.append('action', action);

    showLoading();
    try {
        const response = await fetch(url.toString(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await response.json();
        hideLoading();
        return data;
    } catch (error) {
        hideLoading();
        showToast('Network error: ' + error.message, 'error');
        return { success: false, error: error.message };
    }
}

// ============================================
// TAB NAVIGATION
// ============================================
function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
}

function switchSubTab(tabId) {
    document.querySelectorAll('.sub-tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.sub-tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    event.target.classList.add('active');

    if (tabId === 'empManager') loadEmployees();
    if (tabId === 'shiftManager') loadAdminShifts();
}

function switchReportTab(tabId) {
    document.querySelectorAll('.report-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.report-tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    event.target.classList.add('active');
}

// ============================================
// CLOCK IN/OUT
// ============================================
async function checkClockStatus() {
    const empId = document.getElementById('clockEmpId').value.trim();
    if (!empId) { showToast('Please enter Employee ID', 'error'); return; }

    const padded = empId.padStart(4, '0');
    const result = await apiGet('getAttendanceStatus', { empId: padded });

    if (!result.success) {
        showToast(result.error || 'Employee not found', 'error');
        return;
    }

    const hoursResult = await apiGet('getTodayHours', { empId: padded });
    const activityResult = await apiGet('getRecentActivity', { empId: padded });

    const statusCard = document.getElementById('clockStatusCard');
    statusCard.classList.remove('hidden');

    document.getElementById('clockEmpName').textContent = result.data.name || padded;
    
    const statusEl = document.getElementById('clockStatus');
    statusEl.textContent = result.data.status === 'CLOCKED_IN' ? 'Clocked In' : 'Clocked Out';
    statusEl.className = 'value status-badge ' + 
        (result.data.status === 'CLOCKED_IN' ? 'status-clocked-in' : 'status-clocked-out');

    document.getElementById('clockTodayHours').textContent = 
        (hoursResult.success ? hoursResult.data.totalHours : 0).toFixed(2);

    // Update buttons
    document.getElementById('btnClockIn').disabled = result.data.status === 'CLOCKED_IN';
    document.getElementById('btnClockOut').disabled = result.data.status !== 'CLOCKED_IN';

    // Show recent activity
    if (activityResult.success && activityResult.data.length > 0) {
        const actDiv = document.getElementById('recentActivity');
        actDiv.classList.remove('hidden');
        const listDiv = document.getElementById('activityList');
        listDiv.innerHTML = activityResult.data.map(r => `
            <div class="activity-item">
                <span class="date">${r.Date}</span>
                <span>In: ${r.ClockIn || '-'} | Out: ${r.ClockOut || '-'}</span>
                <span>${(Number(r.TotalHours) || 0).toFixed(2)} hrs</span>
            </div>
        `).join('');
    }
}

async function performClockIn() {
    const empId = document.getElementById('clockEmpId').value.trim().padStart(4, '0');
    const result = await apiGet('clockIn', { empId: empId });

    if (result.success) {
        showToast(result.message, 'success');
        showMessage('clockMessage', result.message, 'success');
        checkClockStatus();
    } else {
        showToast(result.error, 'error');
        showMessage('clockMessage', result.error, 'error');
    }
}

async function performClockOut() {
    const empId = document.getElementById('clockEmpId').value.trim().padStart(4, '0');
    const result = await apiGet('clockOut', { empId: empId });

    if (result.success) {
        showToast(result.message, 'success');
        showMessage('clockMessage', result.message, 'success');
        checkClockStatus();
    } else {
        showToast(result.error, 'error');
        showMessage('clockMessage', result.error, 'error');
    }
}

// ============================================
// SHIFT VIEWER (Employee)
// ============================================
async function loadMyShifts() {
    const empId = document.getElementById('shiftEmpId').value.trim().padStart(4, '0');
    if (!empId || empId === '0000') { showToast('Enter your Employee ID', 'error'); return; }

    const empResult = await apiGet('getEmployee', { empId: empId });
    if (!empResult.success) { showToast('Employee not found', 'error'); return; }

    document.getElementById('shiftViewerContent').classList.remove('hidden');
    document.getElementById('empShiftInfo').innerHTML = `
        <strong>${empResult.data.Name}</strong> (ID: ${empResult.data.EmpID}) | 
        Dept: ${empResult.data.Department} | Contract: ${empResult.data.ContractHours}hrs
    `;

    renderWeekShifts(empId);
}

async function renderWeekShifts(empId) {
    if (!empId) empId = document.getElementById('shiftEmpId').value.trim().padStart(4, '0');

    const startDate = formatDateStr(currentShiftWeekStart);
    const endDate = formatDateStr(addDays(currentShiftWeekStart, 6));

    document.getElementById('shiftWeekLabel').textContent = 
        `Week: ${formatDisplayDate(currentShiftWeekStart)} - ${formatDisplayDate(addDays(currentShiftWeekStart, 6))}`;

    const result = await apiGet('getEmployeeShifts', { empId: empId, startDate: startDate, endDate: endDate });
    const shifts = result.success ? result.data : [];

    const grid = document.getElementById('shiftGrid');
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    let totalWeekHours = 0;
    let html = '';

    for (let d = 0; d < 7; d++) {
        const date = addDays(currentShiftWeekStart, d);
        const dateStr = formatDateStr(date);
        const isToday = dateStr === formatDateStr(new Date());
        const dayShift = shifts.find(s => s.Date === dateStr);

        let timeStr = 'OFF';
        let hoursStr = '-';
        let offClass = 'off';

        if (dayShift) {
            timeStr = `${dayShift.StartTime}-${dayShift.EndTime}`;
            hoursStr = `${Number(dayShift.TotalHours).toFixed(1)}hrs`;
            totalWeekHours += Number(dayShift.TotalHours) || 0;
            offClass = '';
        }

        html += `
            <div class="shift-day ${offClass} ${isToday ? 'today' : ''}">
                <div class="day-name">${days[d]}</div>
                <div class="day-date">${formatDisplayDate(date)}</div>
                <div class="shift-time">${timeStr}</div>
                <div class="shift-hours">${hoursStr}</div>
            </div>
        `;
    }

    grid.innerHTML = html;
    document.getElementById('shiftWeekTotal').textContent = totalWeekHours.toFixed(1);
}

function navigateWeek(direction) {
    currentShiftWeekStart = addDays(currentShiftWeekStart, direction * 7);
    renderWeekShifts();
}

// ============================================
// ADMIN LOGIN
// ============================================
async function adminLogin() {
    const password = document.getElementById('adminPassword').value;
    if (!password) { showToast('Enter password', 'error'); return; }

    const result = await apiGet('verifyAdmin', { password: password });
    if (result.success) {
        isAdminLoggedIn = true;
        document.getElementById('adminLogin').classList.add('hidden');
        document.getElementById('adminPanel').classList.remove('hidden');
        loadEmployees();
        showToast('Admin login successful', 'success');
    } else {
        showMessage('adminLoginMsg', 'Invalid password', 'error');
        showToast('Invalid password', 'error');
    }
}

// ============================================
// EMPLOYEE MANAGER
// ============================================
async function loadEmployees() {
    const result = await apiGet('getEmployees');
    if (!result.success) { showToast('Failed to load employees', 'error'); return; }

    allEmployees = result.data;
    renderEmployeeTable(allEmployees);
}

function renderEmployeeTable(employees) {
    const tbody = document.getElementById('empTableBody');
    if (employees.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="loading">No employees found</td></tr>';
        return;
    }

    tbody.innerHTML = employees.map(emp => `
        <tr>
            <td><strong>${emp.EmpID}</strong></td>
            <td>${emp.Name}</td>
            <td>${emp.Department}</td>
            <td>${emp.ContractHours}hrs</td>
            <td>${emp.PaymentMethod}</td>
            <td>
                <span class="status-badge ${emp.Status === 'ACTIVE' ? 'status-clocked-in' : 'status-clocked-out'}">
                    ${emp.Status}
                </span>
            </td>
            <td>
                <button class="btn btn-sm btn-primary" onclick="editEmployee('${emp.EmpID}')">Edit</button>
                <button class="btn btn-sm btn-warning" onclick="toggleStatus('${emp.EmpID}')">${emp.Status === 'ACTIVE' ? 'Disable' : 'Enable'}</button>
                <button class="btn btn-sm btn-danger" onclick="confirmDeleteEmployee('${emp.EmpID}', '${emp.Name}')">Delete</button>
            </td>
        </tr>
    `).join('');
}

function filterEmployees() {
    const search = document.getElementById('empSearch').value.toLowerCase();
    const filtered = allEmployees.filter(e => 
        e.Name.toLowerCase().includes(search) || 
        String(e.EmpID).includes(search) ||
        e.Department.toLowerCase().includes(search)
    );
    renderEmployeeTable(filtered);
}

function showAddEmployee() {
    document.getElementById('empForm').classList.remove('hidden');
    document.getElementById('empFormTitle').textContent = 'Add New Employee';
    document.getElementById('editEmpId').value = '';
    clearEmpForm();
}

function hideEmpForm() {
    document.getElementById('empForm').classList.add('hidden');
    clearEmpForm();
}

function clearEmpForm() {
    ['empName','empPhone','empEmail','empAccount','empSortCode','empNI','empExcludeFrom','empExcludeTo'].forEach(id => {
        document.getElementById(id).value = '';
    });
    document.getElementById('empDept').value = '';
    document.getElementById('empContractHrs').value = '40';
    document.getElementById('empPayment').value = 'NI';
    
    document.querySelectorAll('[name="availDay"]').forEach(cb => {
        cb.checked = ['Mon','Tue','Wed','Thu','Fri'].includes(cb.value);
    });
}

async function saveEmployee() {
    const empId = document.getElementById('editEmpId').value;
    const name = document.getElementById('empName').value.trim();
    const dept = document.getElementById('empDept').value;

    if (!name) { showToast('Name is required', 'error'); return; }
    if (!dept) { showToast('Department is required', 'error'); return; }

    const availDays = Array.from(document.querySelectorAll('[name="availDay"]:checked'))
        .map(cb => cb.value).join(',');

    const data = {
        name: name,
        phone: document.getElementById('empPhone').value.trim(),
        email: document.getElementById('empEmail').value.trim(),
        accountNumber: document.getElementById('empAccount').value.trim(),
        sortCode: document.getElementById('empSortCode').value.trim(),
        niNumber: document.getElementById('empNI').value.trim(),
        department: dept,
        contractHours: parseInt(document.getElementById('empContractHrs').value) || 40,
        paymentMethod: document.getElementById('empPayment').value,
        availableDays: availDays,
        excludeFrom: document.getElementById('empExcludeFrom').value,
        excludeTo: document.getElementById('empExcludeTo').value
    };

    let result;
    if (empId) {
        data.empId = empId;
        result = await apiPost('updateEmployee', data);
    } else {
        result = await apiPost('addEmployee', data);
    }

    if (result.success) {
        showToast(result.message || 'Employee saved', 'success');
        hideEmpForm();
        loadEmployees();
    } else {
        showToast(result.error || 'Failed to save', 'error');
    }
}

async function editEmployee(empId) {
    const result = await apiGet('getEmployee', { empId: empId });
    if (!result.success) { showToast('Employee not found', 'error'); return; }

    const emp = result.data;
    document.getElementById('empForm').classList.remove('hidden');
    document.getElementById('empFormTitle').textContent = `Edit Employee: ${emp.Name} (${emp.EmpID})`;
    document.getElementById('editEmpId').value = emp.EmpID;
    document.getElementById('empName').value = emp.Name || '';
    document.getElementById('empPhone').value = emp.Phone || '';
    document.getElementById('empEmail').value = emp.Email || '';
    document.getElementById('empAccount').value = emp.AccountNumber || '';
    document.getElementById('empSortCode').value = emp.SortCode || '';
    document.getElementById('empNI').value = emp.NINumber || '';
    document.getElementById('empDept').value = emp.Department || '';
    document.getElementById('empContractHrs').value = emp.ContractHours || 40;
    document.getElementById('empPayment').value = emp.PaymentMethod || 'NI';
    document.getElementById('empExcludeFrom').value = emp.ExcludeFrom || '';
    document.getElementById('empExcludeTo').value = emp.ExcludeTo || '';

    const availDays = String(emp.AvailableDays || '').split(',');
    document.querySelectorAll('[name="availDay"]').forEach(cb => {
        cb.checked = availDays.includes(cb.value);
    });

    window.scrollTo({ top: document.getElementById('empForm').offsetTop - 100, behavior: 'smooth' });
}

async function toggleStatus(empId) {
    const result = await apiGet('toggleEmployeeStatus', { empId: empId });
    if (result.success) {
        showToast(result.message, 'success');
        loadEmployees();
    } else {
        showToast(result.error, 'error');
    }
}

function confirmDeleteEmployee(empId, name) {
    if (confirm(`Are you sure you want to DELETE employee ${name} (${empId})? This cannot be undone.`)) {
        deleteEmployee(empId);
    }
}

async function deleteEmployee(empId) {
    const result = await apiGet('deleteEmployee', { empId: empId });
    if (result.success) {
        showToast(result.message, 'success');
        loadEmployees();
    } else {
        showToast(result.error, 'error');
    }
}

// ============================================
// SHIFT MANAGER (Admin)
// ============================================
async function loadAdminShifts() {
    const department = document.getElementById('shiftDeptFilter').value;
    const startDate = formatDateStr(adminWeekStart);
    const endDate = formatDateStr(addDays(adminWeekStart, 6));

    document.getElementById('adminWeekLabel').textContent = 
        `Week: ${formatDisplayDate(adminWeekStart)} - ${formatDisplayDate(addDays(adminWeekStart, 6))}`;

    const result = await apiGet('getShifts', { startDate: startDate, endDate: endDate, department: department });
    const shifts = result.success ? result.data : [];

    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const container = document.getElementById('adminShiftDays');
    let html = '';

    for (let d = 0; d < 7; d++) {
        const date = addDays(adminWeekStart, d);
        const dateStr = formatDateStr(date);
        const dayShifts = shifts.filter(s => s.Date === dateStr);

        html += `
            <div class="day-shift-card">
                <div class="day-shift-header">
                    <h4>${days[d]} ${formatDisplayDate(date)}</h4>
                    <span>${dayShifts.length} shifts</span>
                </div>
                <div class="day-shift-body">
                    ${dayShifts.length === 0 ? '<p style="color:#999;padding:8px;">No shifts scheduled</p>' : ''}
                    ${dayShifts.map(s => `
                        <div class="shift-entry">
                            <span class="emp-id">${s.EmpID}</span>
                            <span class="emp-name">${s.Name}</span>
                            <span class="shift-time-range">${s.StartTime} - ${s.EndTime}</span>
                            <span style="color:#999">${s.BreakHours}hr break</span>
                            <span class="shift-total">${Number(s.TotalHours).toFixed(1)}hrs</span>
                            <div class="shift-entry-actions">
                                <button class="btn btn-sm btn-primary" onclick="editShiftPrompt('${s.ShiftID}','${s.StartTime}','${s.EndTime}','${s.BreakHours}')">Edit</button>
                                <button class="btn btn-sm btn-danger" onclick="confirmDeleteShift('${s.ShiftID}')">Del</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
                <div class="day-shift-actions">
                    <button class="btn btn-sm btn-success" onclick="showAddShiftModal('${dateStr}')">+ Add Shift</button>
                    <button class="btn btn-sm btn-secondary" onclick="copyDayToNext('${dateStr}', ${d})">Copy to ${days[(d+1)%7]}</button>
                    <button class="btn btn-sm btn-danger" onclick="confirmClearDay('${dateStr}')">Clear Day</button>
                </div>
            </div>
        `;
    }

    container.innerHTML = html;

    // Load department totals
    loadDeptTotals(startDate, endDate, department);

    // Load availability
    loadAvailability(startDate, department);
}

async function loadDeptTotals(startDate, endDate, department) {
    const result = await apiGet('getDepartmentTotals', { startDate, endDate, department });
    if (!result.success) return;

    const totalsDiv = document.getElementById('deptTotals');
    totalsDiv.classList.remove('hidden');
    
    const daily = result.data.daily;
    let html = '<div class="dept-totals-grid">';
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    
    for (let d = 0; d < 7; d++) {
        const dateStr = formatDateStr(addDays(adminWeekStart, d));
        const hours = daily[dateStr] || 0;
        html += `<div class="dept-total-item">${days[d]}: <strong>${hours.toFixed(1)}</strong> hrs</div>`;
    }
    html += `<div class="dept-total-item" style="background:var(--primary);color:white;">WEEK: <strong>${result.data.weekTotal}</strong> hrs</div>`;
    html += '</div>';

    document.getElementById('deptTotalsContent').innerHTML = html;
}

async function loadAvailability(startDate, department) {
    const result = await apiGet('checkAvailability', { date: startDate, department: department });
    if (!result.success) return;

    const availDiv = document.getElementById('availabilityCheck');
    availDiv.classList.remove('hidden');

    let html = '';
    result.data.available.forEach(e => {
        html += `<div class="avail-item available">✓ ${e.name} (${e.empId}) - Available</div>`;
    });
    result.data.unavailable.forEach(e => {
        html += `<div class="avail-item unavailable">✗ ${e.name} - ${e.reason}</div>`;
    });

    document.getElementById('availabilityContent').innerHTML = html;
}

function navigateAdminWeek(direction) {
    adminWeekStart = addDays(adminWeekStart, direction * 7);
    loadAdminShifts();
}

function jumpToWeek() {
    const dateVal = document.getElementById('jumpToDate').value;
    if (dateVal) {
        adminWeekStart = getMonday(new Date(dateVal));
        loadAdminShifts();
    }
}

function showAddShiftModal(dateStr) {
    document.getElementById('shiftDate').value = dateStr;
    
    // Populate employee dropdown
    const select = document.getElementById('shiftEmployee');
    select.innerHTML = '<option value="">Select Employee</option>' + 
        allEmployees.filter(e => e.Status === 'ACTIVE').map(e => 
            `<option value="${e.EmpID}">${e.EmpID} - ${e.Name} (${e.Department})</option>`
        ).join('');

    document.getElementById('addShiftModal').classList.remove('hidden');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.add('hidden');
}

async function saveShift() {
    const empId = document.getElementById('shiftEmployee').value;
    if (!empId) { showToast('Select an employee', 'error'); return; }

    const data = {
        empId: empId,
        date: document.getElementById('shiftDate').value,
        startTime: document.getElementById('shiftStart').value,
        endTime: document.getElementById('shiftEnd').value,
        breakHours: parseFloat(document.getElementById('shiftBreak').value) || 0.5,
        department: document.getElementById('shiftDeptOverride').value || ''
    };

    const result = await apiPost('addShift', data);
    if (result.success) {
        showToast(result.message, 'success');
        closeModal('addShiftModal');
        loadAdminShifts();
    } else {
        showToast(result.error, 'error');
    }
}

function editShiftPrompt(shiftId, startTime, endTime, breakHours) {
    const newStart = prompt('New Start Time (HH:MM):', startTime);
    if (newStart === null) return;
    const newEnd = prompt('New End Time (HH:MM):', endTime);
    if (newEnd === null) return;
    const newBreak = prompt('Break Hours:', breakHours);
    if (newBreak === null) return;

    updateShiftApi(shiftId, newStart, newEnd, parseFloat(newBreak));
}

async function updateShiftApi(shiftId, startTime, endTime, breakHours) {
    const result = await apiPost('updateShift', {
        shiftId: shiftId,
        startTime: startTime,
        endTime: endTime,
        breakHours: breakHours,
        reason: 'Admin edit'
    });

    if (result.success) {
        showToast(result.message, 'success');
        loadAdminShifts();
    } else {
        showToast(result.error, 'error');
    }
}

function confirmDeleteShift(shiftId) {
    if (confirm('Delete this shift?')) {
        deleteShiftApi(shiftId);
    }
}

async function deleteShiftApi(shiftId) {
    const result = await apiGet('deleteShift', { shiftId: shiftId });
    if (result.success) {
        showToast(result.message, 'success');
        loadAdminShifts();
    } else {
        showToast(result.error, 'error');
    }
}

async function copyDayToNext(sourceDate, dayIndex) {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const targetDate = formatDateStr(addDays(adminWeekStart, (dayIndex + 1) % 7));
    const dept = document.getElementById('shiftDeptFilter').value;

    if (!confirm(`Copy all shifts from ${sourceDate} to ${targetDate}?`)) return;

    const result = await apiPost('copyDayShifts', {
        sourceDate: sourceDate,
        targetDate: targetDate,
        department: dept
    });

    if (result.success) {
        showToast(result.message, 'success');
        loadAdminShifts();
    } else {
        showToast(result.error, 'error');
    }
}

async function copyWeekPattern() {
    const targetStart = prompt('Enter target week start date (YYYY-MM-DD):');
    if (!targetStart) return;

    const dept = document.getElementById('shiftDeptFilter').value;
    const result = await apiPost('copyWeekShifts', {
        sourceStartDate: formatDateStr(adminWeekStart),
        targetStartDate: targetStart,
        department: dept
    });

    if (result.success) {
        showToast(result.message, 'success');
    } else {
        showToast(result.error, 'error');
    }
}

function confirmClearDay(dateStr) {
    if (!confirm(`Clear ALL shifts for ${dateStr}?`)) return;
    clearDayApi(dateStr);
}

async function clearDayApi(dateStr) {
    const dept = document.getElementById('shiftDeptFilter').value;
    const result = await apiGet('clearDayShifts', { date: dateStr, department: dept });
    if (result.success) {
        showToast(result.message, 'success');
        loadAdminShifts();
    } else {
        showToast(result.error, 'error');
    }
}

// ============================================
// REPORTS
// ============================================
async function loadMissingRecords() {
    const startDate = document.getElementById('corrStartDate').value;
    const endDate = document.getElementById('corrEndDate').value;
    if (!startDate || !endDate) { showToast('Select date range', 'error'); return; }

    const result = await apiGet('getMissingRecords', { startDate, endDate });
    if (!result.success) { showToast(result.error, 'error'); return; }

    const tbody = document.getElementById('missingRecordsBody');
    if (result.data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6">No missing records found</td></tr>';
        return;
    }

    tbody.innerHTML = result.data.map(r => `
        <tr>
            <td>${r.date}</td>
            <td>${r.empId}</td>
            <td>${r.name}</td>
            <td>${r.clockIn === 'MISSING' ? '<span style="color:red">MISSING</span>' : r.clockIn}</td>
            <td>${r.clockOut === 'MISSING' ? '<span style="color:red">MISSING</span>' : r.clockOut}</td>
            <td><button class="btn btn-sm btn-primary" onclick="showCorrectionForm('${r.empId}','${r.name}','${r.date}','${r.clockIn}','${r.clockOut}')">Edit</button></td>
        </tr>
    `).join('');

    // Also load correction log
    loadCorrectionLog(startDate, endDate);
}

function showCorrectionForm(empId, name, date, clockIn, clockOut) {
    document.getElementById('correctionForm').classList.remove('hidden');
    document.getElementById('corrEmpId').value = empId;
    document.getElementById('corrDate').value = date;
    document.getElementById('corrEmpName').value = `${name} (${empId})`;
    document.getElementById('corrDateDisplay').value = date;
    document.getElementById('corrClockIn').value = clockIn === 'MISSING' ? '' : clockIn;
    document.getElementById('corrClockOut').value = clockOut === 'MISSING' ? '' : clockOut;
    document.getElementById('corrReason').value = '';
}

function hideCorrectionForm() {
    document.getElementById('correctionForm').classList.add('hidden');
}

async function saveCorrection() {
    const data = {
        empId: document.getElementById('corrEmpId').value,
        date: document.getElementById('corrDate').value,
        newClockIn: document.getElementById('corrClockIn').value,
        newClockOut: document.getElementById('corrClockOut').value,
        reason: document.getElementById('corrReason').value
    };

    if (!data.newClockIn && !data.newClockOut) {
        showToast('Enter at least one time', 'error');
        return;
    }

    const result = await apiPost('correctAttendance', data);
    if (result.success) {
        showToast(result.message, 'success');
        hideCorrectionForm();
        loadMissingRecords();
    } else {
        showToast(result.error, 'error');
    }
}

async function loadCorrectionLog(startDate, endDate) {
    const result = await apiGet('getCorrections', { startDate, endDate });
    if (!result.success || result.data.length === 0) return;

    const logDiv = document.getElementById('correctionLog');
    logDiv.classList.remove('hidden');
    document.getElementById('correctionLogContent').innerHTML = result.data.map(c => `
        <div class="activity-item">
            <span>${c.CorrectedDate}</span>
            <span>Admin corrected ${c.Name} (${c.EmpID}) on ${c.Date}</span>
            <span>Reason: ${c.Reason}</span>
        </div>
    `).join('');
}

async function loadShiftChanges() {
    const startDate = document.getElementById('scStartDate').value;
    const endDate = document.getElementById('scEndDate').value;
    if (!startDate || !endDate) { showToast('Select date range', 'error'); return; }

    const result = await apiGet('getShiftChanges', { startDate, endDate });
    if (!result.success) { showToast(result.error, 'error'); return; }

    const container = document.getElementById('shiftChangesContent');
    if (result.data.length === 0) {
        container.innerHTML = '<p>No shift changes found in this period</p>';
        return;
    }

    container.innerHTML = `
        <table class="data-table">
            <thead>
                <tr><th>Date</th><th>Employee</th><th>Old Times</th><th>New Times</th><th>Reason</th><th>Changed</th></tr>
            </thead>
            <tbody>
                ${result.data.map(c => `
                    <tr>
                        <td>${c.Date}</td>
                        <td>${c.Name} (${c.EmpID})</td>
                        <td>${c.OldStart}-${c.OldEnd}</td>
                        <td>${c.NewStart}-${c.NewEnd}</td>
                        <td>${c.Reason}</td>
                        <td>${c.ChangedDate}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

async function loadMonthlyReport() {
    const month = document.getElementById('reportMonth').value;
    const year = document.getElementById('reportYear').value;

    const result = await apiGet('getMonthlyReport', { month, year });
    if (!result.success) { showToast(result.error, 'error'); return; }

    const container = document.getElementById('monthlyReportContent');
    if (result.data.length === 0) {
        container.innerHTML = '<p>No attendance data for this month</p>';
        return;
    }

    let html = '<table class="data-table"><thead><tr><th>ID</th><th>Name</th><th>Daily Records</th><th>Total Hrs</th></tr></thead><tbody>';

    result.data.forEach(emp => {
        const records = emp.records.map(r => 
            `${r.date}: ${r.clockIn}-${r.clockOut} (${Number(r.totalHours).toFixed(1)}hrs)`
        ).join('<br>');

        html += `
            <tr>
                <td>${emp.empId}</td>
                <td>${emp.name}</td>
                <td style="white-space:normal;font-size:0.8rem;">${records}</td>
                <td><strong>${emp.totalHours.toFixed(1)}</strong></td>
            </tr>
        `;
    });

    html += '</tbody></table>';
    container.innerHTML = html;
}

function exportMonthlyCSV() {
    const table = document.querySelector('#monthlyReportContent table');
    if (!table) { showToast('Generate report first', 'error'); return; }

    let csv = '';
    table.querySelectorAll('tr').forEach(row => {
        const cols = Array.from(row.querySelectorAll('th, td')).map(td => 
            '"' + td.textContent.replace(/"/g, '""').trim() + '"'
        );
        csv += cols.join(',') + '\n';
    });

    downloadFile(csv, 'monthly_report.csv', 'text/csv');
}

function exportShifts() {
    showToast('Export feature - shifts data prepared', 'success');
}

function printReport() {
    window.print();
}

// ============================================
// UTILITY FUNCTIONS
// ============================================
function showLoading() {
    document.getElementById('loadingOverlay').classList.remove('hidden');
}

function hideLoading() {
    document.getElementById('loadingOverlay').classList.add('hidden');
}

function showToast(message, type = '') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'toast ' + type;
    setTimeout(() => toast.classList.add('hidden'), 4000);
}

function showMessage(elementId, message, type) {
    const el = document.getElementById(elementId);
    el.textContent = message;
    el.className = 'message ' + type;
}

function getMonday(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    d.setHours(0, 0, 0, 0);
    return d;
}

function addDays(date, days) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}

function formatDateStr(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDisplayDate(date) {
    const d = new Date(date);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function formatDateForInput(date) {
    return formatDateStr(date);
}

function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type: type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}