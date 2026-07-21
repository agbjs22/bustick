const state = {
  admin: null,
};

const elements = {
  healthBadge: document.getElementById('healthBadge'),
  totalBuses: document.getElementById('totalBuses'),
  activeBookings: document.getElementById('activeBookings'),
  totalCustomers: document.getElementById('totalCustomers'),
  totalRevenue: document.getElementById('totalRevenue'),
  adminLoginForm: document.getElementById('adminLoginForm'),
  adminUsernameInput: document.getElementById('adminUsernameInput'),
  adminPasswordInput: document.getElementById('adminPasswordInput'),
  adminMessage: document.getElementById('adminMessage'),
  adminSession: document.getElementById('adminSession'),
  addBusForm: document.getElementById('addBusForm'),
  adminSummary: document.getElementById('adminSummary'),
  adminBusList: document.getElementById('adminBusList'),
  adminBookingList: document.getElementById('adminBookingList'),
};

function setAdminMessage(message, type = '') {
  elements.adminMessage.textContent = message;
  elements.adminMessage.className = `message ${type}`.trim();
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Request failed.');
  }
  return data;
}

function renderDashboard(totals) {
  elements.totalBuses.textContent = totals.buses;
  elements.activeBookings.textContent = totals.activeBookings;
  elements.totalCustomers.textContent = totals.customers;
  elements.totalRevenue.textContent = `Rs. ${totals.revenue.toFixed(2)}`;
}

function renderAdminSession() {
  if (!state.admin) {
    elements.adminSession.textContent = 'Admin not logged in.';
    return;
  }

  elements.adminSession.innerHTML = `<strong>${state.admin.displayName}</strong><br />Username: ${state.admin.username}`;
}

function renderAdminSummary(data) {
  renderDashboard(data.totals);
  elements.adminSummary.innerHTML = `
    <div class="booking-grid">
      <div><strong>Buses:</strong> ${data.totals.buses}</div>
      <div><strong>Customers:</strong> ${data.totals.customers}</div>
      <div><strong>Bookings:</strong> ${data.totals.activeBookings}</div>
      <div><strong>Revenue:</strong> Rs. ${data.totals.revenue.toFixed(2)}</div>
    </div>
  `;

  elements.adminBusList.innerHTML = data.buses.map((bus) => `
    <article class="bus-card compact-card">
      <h3>${bus.busName}</h3>
      <p>${bus.origin} to ${bus.destination}</p>
      <p>${bus.busNumber} | ${bus.busType}</p>
      <p>${bus.departureTime} - ${bus.arrivalTime}</p>
    </article>
  `).join('');

  elements.adminBookingList.innerHTML = data.recentBookings.map((booking) => `
    <article class="booking-card compact-card">
      <h3>${booking.id}</h3>
      <p>${booking.customerName} | ${booking.busName}</p>
      <p>${booking.travelDate} | ${booking.seatNumbers.join(', ')}</p>
      <p>Status: ${booking.status} | Payment: ${booking.payment.paymentStatus}</p>
    </article>
  `).join('');
}

async function loadHealth() {
  try {
    await fetchJson('/api/health');
    elements.healthBadge.textContent = 'MySQL Connected';
    elements.healthBadge.className = 'badge success';
  } catch (_error) {
    elements.healthBadge.textContent = 'Database Error';
    elements.healthBadge.className = 'badge error';
  }
}

async function loadDashboard() {
  const data = await fetchJson('/api/dashboard');
  renderDashboard(data.totals);
}

async function loadAdminSummary() {
  if (!state.admin) {
    elements.adminSummary.textContent = 'Login to load admin data.';
    elements.adminBusList.innerHTML = '';
    elements.adminBookingList.innerHTML = '';
    return;
  }

  const data = await fetchJson('/api/admin/summary');
  renderAdminSummary(data);
}

elements.adminLoginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const data = await fetchJson('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: elements.adminUsernameInput.value.trim(),
        password: elements.adminPasswordInput.value,
      }),
    });
    state.admin = data.admin;
    renderAdminSession();
    setAdminMessage('Admin login successful.', 'success');
    await loadAdminSummary();
  } catch (error) {
    state.admin = null;
    renderAdminSession();
    setAdminMessage(error.message, 'error');
  }
});

elements.addBusForm.addEventListener('submit', async (event) => {
  const form = event.currentTarget;
  event.preventDefault();
  if (!state.admin) {
    setAdminMessage('Login as admin before adding buses.', 'error');
    return;
  }

  try {
    await fetchJson('/api/admin/buses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: document.getElementById('busIdInput').value,
        busNumber: document.getElementById('busNumberInput').value,
        busName: document.getElementById('busNameInput').value,
        origin: document.getElementById('busOriginInput').value,
        destination: document.getElementById('busDestinationInput').value,
        departureTime: document.getElementById('busDepartureInput').value,
        arrivalTime: document.getElementById('busArrivalInput').value,
        travelDuration: document.getElementById('busDurationInput').value,
        busType: document.getElementById('busTypeInput').value,
        totalSeats: document.getElementById('busSeatsInput').value,
        price: document.getElementById('busPriceInput').value,
      }),
    });

    form.reset();
    setAdminMessage('New bus added successfully.', 'success');
    await loadAdminSummary();
  } catch (error) {
    setAdminMessage(error.message, 'error');
  }
});

async function initialize() {
  renderAdminSession();
  await loadHealth();
  await loadDashboard();
}

initialize();

