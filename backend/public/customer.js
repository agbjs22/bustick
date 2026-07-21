const state = {
  selectedBus: null,
  selectedSeats: [],
  currentTravelDate: '',
};

const elements = {
  healthBadge: document.getElementById('healthBadge'),
  totalBuses: document.getElementById('totalBuses'),
  activeBookings: document.getElementById('activeBookings'),
  totalCustomers: document.getElementById('totalCustomers'),
  totalRevenue: document.getElementById('totalRevenue'),
  searchForm: document.getElementById('searchForm'),
  fromInput: document.getElementById('fromInput'),
  toInput: document.getElementById('toInput'),
  travelDateInput: document.getElementById('travelDateInput'),
  busList: document.getElementById('busList'),
  selectedBusSummary: document.getElementById('selectedBusSummary'),
  seatMap: document.getElementById('seatMap'),
  bookingForm: document.getElementById('bookingForm'),
  customerNameInput: document.getElementById('customerNameInput'),
  emailInput: document.getElementById('emailInput'),
  phoneInput: document.getElementById('phoneInput'),
  selectedSeatsInput: document.getElementById('selectedSeatsInput'),
  bookingMessage: document.getElementById('bookingMessage'),
  bookingLookupForm: document.getElementById('bookingLookupForm'),
  lookupEmailInput: document.getElementById('lookupEmailInput'),
  bookingList: document.getElementById('bookingList'),
};

function setMessage(message, type = '') {
  elements.bookingMessage.textContent = message;
  elements.bookingMessage.className = `message ${type}`.trim();
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Request failed.');
  }
  return data;
}

function setTodayDate() {
  const today = new Date().toISOString().slice(0, 10);
  elements.travelDateInput.value = today;
  state.currentTravelDate = today;
}

function renderDashboard(totals) {
  elements.totalBuses.textContent = totals.buses;
  elements.activeBookings.textContent = totals.activeBookings;
  elements.totalCustomers.textContent = totals.customers;
  elements.totalRevenue.textContent = `Rs. ${totals.revenue.toFixed(2)}`;
}

function renderBusList(buses) {
  if (!buses.length) {
    elements.busList.innerHTML = '<div class="empty-state">No buses found for this route.</div>';
    return;
  }

  elements.busList.innerHTML = buses.map((bus) => `
    <article class="bus-card">
      <h3>${bus.busName}</h3>
      <div class="bus-grid">
        <div><strong>Bus No:</strong> ${bus.busNumber}</div>
        <div><strong>Type:</strong> ${bus.busType}</div>
        <div><strong>Route:</strong> ${bus.origin} to ${bus.destination}</div>
        <div><strong>Time:</strong> ${bus.departureTime} - ${bus.arrivalTime}</div>
        <div><strong>Duration:</strong> ${bus.travelDuration}</div>
        <div><strong>Fare:</strong> <span class="value-chip">Rs. ${bus.price.toFixed(2)}</span></div>
        <div><strong>Seats Left:</strong> ${bus.availableSeats}/${bus.totalSeats}</div>
      </div>
      <button class="select-btn" data-bus-id="${bus.id}">Select Bus</button>
    </article>
  `).join('');

  document.querySelectorAll('[data-bus-id]').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedBus = buses.find((bus) => bus.id === button.dataset.busId);
      state.selectedSeats = [];
      elements.selectedSeatsInput.value = '';
      renderSelectedBus();
      loadSeats();
    });
  });
}

function renderSelectedBus() {
  if (!state.selectedBus) {
    elements.selectedBusSummary.textContent = 'No bus selected yet.';
    return;
  }

  elements.selectedBusSummary.innerHTML = `
    <strong>${state.selectedBus.busName}</strong><br />
    ${state.selectedBus.origin} to ${state.selectedBus.destination}<br />
    ${state.selectedBus.departureTime} - ${state.selectedBus.arrivalTime}<br />
    Fare per seat: Rs. ${state.selectedBus.price.toFixed(2)}
  `;
}

function renderSeats(seats) {
  if (!state.selectedBus) {
    elements.seatMap.innerHTML = '';
    return;
  }

  elements.seatMap.innerHTML = seats.map((seat) => {
    const isSelected = state.selectedSeats.includes(seat.seatNumber);
    const className = seat.isBooked ? 'booked' : isSelected ? 'selected' : 'available';
    const disabled = seat.isBooked ? 'disabled' : '';
    return `<button class="seat ${className}" data-seat-number="${seat.seatNumber}" ${disabled}>${seat.seatNumber}</button>`;
  }).join('');

  document.querySelectorAll('[data-seat-number]').forEach((button) => {
    button.addEventListener('click', () => {
      const seatNumber = button.dataset.seatNumber;
      if (state.selectedSeats.includes(seatNumber)) {
        state.selectedSeats = state.selectedSeats.filter((seat) => seat !== seatNumber);
      } else {
        state.selectedSeats.push(seatNumber);
      }
      elements.selectedSeatsInput.value = state.selectedSeats.join(', ');
      loadSeats();
    });
  });
}

function openTicketWindow(ticket) {
  const printWindow = window.open('', '_blank', 'width=900,height=700');
  if (!printWindow) {
    setMessage('Allow popups to print the ticket.', 'error');
    return;
  }

  printWindow.document.write(`
    <html>
      <head>
        <title>Ticket ${ticket.bookingId}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #1f2937; }
          .ticket { border: 2px dashed #b45309; border-radius: 18px; padding: 24px; max-width: 720px; margin: 0 auto; }
          h1 { margin-top: 0; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
          .chip { display: inline-block; padding: 6px 10px; border-radius: 999px; background: #f59e0b22; margin-right: 8px; }
        </style>
      </head>
      <body>
        <div class="ticket">
          <h1>Bus Ticket</h1>
          <p><strong>Booking ID:</strong> ${ticket.bookingId}</p>
          <p><strong>Passenger:</strong> ${ticket.customerName}</p>
          <div class="grid">
            <div><strong>Route:</strong> ${ticket.route}</div>
            <div><strong>Travel Date:</strong> ${ticket.travelDate}</div>
            <div><strong>Bus:</strong> ${ticket.busName} (${ticket.busNumber})</div>
            <div><strong>Bus Type:</strong> ${ticket.busType}</div>
            <div><strong>Departure:</strong> ${ticket.departureTime}</div>
            <div><strong>Arrival:</strong> ${ticket.arrivalTime}</div>
            <div><strong>Seats:</strong> ${ticket.seatNumbers.join(', ')}</div>
            <div><strong>Fare:</strong> Rs. ${ticket.totalFare.toFixed(2)}</div>
            <div><strong>Booking Status:</strong> ${ticket.bookingStatus}</div>
            <div><strong>Payment:</strong> ${ticket.payment.paymentStatus}</div>
          </div>
          <p>
            <span class="chip">Method: ${ticket.payment.paymentMethod}</span>
            <span class="chip">Txn: ${ticket.payment.transactionRef || 'Not generated'}</span>
          </p>
        </div>
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

function attachBookingActions() {
  document.querySelectorAll('[data-booking-id]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await fetchJson(`/api/bookings/${button.dataset.bookingId}/cancel`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: button.dataset.email }),
        });
        setMessage('Booking cancelled successfully.', 'success');
        await refreshAll();
      } catch (error) {
        setMessage(error.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-pay-booking-id]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await fetchJson(`/api/bookings/${button.dataset.payBookingId}/pay`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentMethod: button.dataset.payMethod }),
        });
        setMessage('Payment completed successfully.', 'success');
        await refreshAll();
      } catch (error) {
        setMessage(error.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-ticket-id]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        const data = await fetchJson(`/api/bookings/${button.dataset.ticketId}/ticket`);
        openTicketWindow(data.ticket);
      } catch (error) {
        setMessage(error.message, 'error');
      }
    });
  });
}

function renderBookings(bookings) {
  if (!bookings.length) {
    elements.bookingList.innerHTML = '<div class="empty-state">No bookings available.</div>';
    return;
  }

  elements.bookingList.innerHTML = bookings.map((booking) => `
    <article class="booking-card">
      <h3>${booking.customerName}</h3>
      <div class="booking-grid">
        <div><strong>Booking ID:</strong> ${booking.id}</div>
        <div><strong>Status:</strong> <span class="value-chip">${booking.status}</span></div>
        <div><strong>Payment:</strong> <span class="value-chip">${booking.payment.paymentStatus}</span></div>
        <div><strong>Method:</strong> ${booking.payment.paymentMethod}</div>
        <div><strong>Route:</strong> ${booking.route}</div>
        <div><strong>Bus:</strong> ${booking.busName}</div>
        <div><strong>Date:</strong> ${booking.travelDate}</div>
        <div><strong>Seats:</strong> ${booking.seatNumbers.join(', ')}</div>
        <div><strong>Email:</strong> ${booking.email}</div>
        <div><strong>Total Fare:</strong> Rs. ${booking.totalFare.toFixed(2)}</div>
      </div>
      <div class="action-row">
        ${booking.payment.paymentStatus === 'PENDING' ? `<button class="pay-btn" data-pay-booking-id="${booking.id}" data-pay-method="UPI">Pay Now</button>` : ''}
        <button class="secondary-btn ticket-btn" data-ticket-id="${booking.id}">Print Ticket</button>
        ${booking.status === 'CONFIRMED' ? `<button class="cancel-btn" data-booking-id="${booking.id}" data-email="${booking.email}">Cancel Booking</button>` : ''}
      </div>
    </article>
  `).join('');

  attachBookingActions();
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

async function loadBuses() {
  const params = new URLSearchParams({
    from: elements.fromInput.value,
    to: elements.toInput.value,
    travelDate: elements.travelDateInput.value,
  });
  state.currentTravelDate = elements.travelDateInput.value;
  const data = await fetchJson(`/api/buses?${params.toString()}`);
  renderBusList(data.buses);
}

async function loadSeats(silent = false) {
  if (!state.selectedBus || !state.currentTravelDate) {
    elements.seatMap.innerHTML = '';
    return;
  }

  try {
    const data = await fetchJson(`/api/buses/${state.selectedBus.id}/seats?travelDate=${encodeURIComponent(state.currentTravelDate)}`);
    state.selectedSeats = data.seats.filter((seat) => !seat.isBooked && state.selectedSeats.includes(seat.seatNumber)).map((seat) => seat.seatNumber);
    elements.selectedSeatsInput.value = state.selectedSeats.join(', ');
    renderSeats(data.seats);
  } catch (error) {
    if (!silent) {
      setMessage(error.message, 'error');
    }
  }
}

async function loadBookings() {
  const email = elements.lookupEmailInput.value.trim();
  const query = email ? `?email=${encodeURIComponent(email)}` : '';
  const data = await fetchJson(`/api/bookings${query}`);
  renderBookings(data.bookings);
}

async function refreshAll() {
  await Promise.all([loadDashboard(), loadBuses(), loadBookings(), loadSeats(true)]);
}

elements.searchForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    await loadBuses();
  } catch (error) {
    setMessage(error.message, 'error');
  }
});

elements.bookingForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!state.selectedBus) {
    setMessage('Select a bus before booking.', 'error');
    return;
  }
  if (!state.selectedSeats.length) {
    setMessage('Select at least one seat.', 'error');
    return;
  }

  try {
    const data = await fetchJson('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: elements.customerNameInput.value.trim(),
        email: elements.emailInput.value.trim(),
        phone: elements.phoneInput.value.trim(),
        busId: state.selectedBus.id,
        travelDate: state.currentTravelDate,
        seatNumbers: state.selectedSeats,
      }),
    });

    elements.bookingForm.reset();
    state.selectedSeats = [];
    elements.selectedSeatsInput.value = '';
    setMessage(`Ticket booked successfully. Booking ID: ${data.booking.id}`, 'success');
    await refreshAll();
  } catch (error) {
    setMessage(error.message, 'error');
  }
});

elements.bookingLookupForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    await loadBookings();
  } catch (error) {
    setMessage(error.message, 'error');
  }
});

async function initialize() {
  setTodayDate();
  await loadHealth();
  try {
    await Promise.all([loadDashboard(), loadBuses(), loadBookings()]);
  } catch (error) {
    setMessage(error.message, 'error');
  }
}

initialize();
