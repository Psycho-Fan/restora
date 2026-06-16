/* =============================================
   RESTORA — SKRYPT GŁÓWNY
   ============================================= */

document.addEventListener('DOMContentLoaded', () => {

  const FORM_EMAIL = 'zapytanie@pssyho.int.pl';
  const FORMSUBMIT_ENDPOINT = `https://formsubmit.co/ajax/${FORM_EMAIL}`;

  /* =========================================
     MENU MOBILNE (HAMBURGER)
     ========================================= */
  const burger = document.getElementById('burger');
  const nav = document.getElementById('nav');

  if (burger && nav) {
    burger.addEventListener('click', () => {
      const isActive = nav.classList.toggle('active');
      burger.classList.toggle('active');
      burger.setAttribute('aria-expanded', isActive ? 'true' : 'false');
    });

    // Zamknięcie menu mobilnego po kliknięciu w link
    nav.querySelectorAll('.nav__link').forEach((link) => {
      link.addEventListener('click', () => {
        nav.classList.remove('active');
        burger.classList.remove('active');
        burger.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* =========================================
     PŁYNNE PRZEWIJANIE
     ========================================= */
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const targetId = anchor.getAttribute('href');
      if (targetId.length > 1) {
        const target = document.querySelector(targetId);
        if (target) {
          e.preventDefault();
          const headerOffset = 90;
          const top = target.getBoundingClientRect().top + window.pageYOffset - headerOffset;
          window.scrollTo({ top, behavior: 'smooth' });
        }
      }
    });
  });



  /* =========================================
     EFEKT POJAWIANIA SEKCJI PRZY SCROLLU
     ========================================= */
  const revealSelectors = [
    '.categories .category-card',
    '.about__text',
    '.about__img',
    '.specialties .dish-card',
    '.menu-grid__header',
    '.menu-grid .menu-item',
    '.menu-list .eyebrow',
    '.menu-list .section-title',
    '.menu-list__filters',
    '.menu-list__item',
    '.testimonials .eyebrow',
    '.testimonials .section-title',
    '.testimonial-card',
    '.blog .eyebrow',
    '.blog .section-title',
    '.blog-card',
    '.reservation__header',
    '.reservation__info',
    '.reservation__panel',
    '.footer__col',
    '.footer__col--brand'
  ];

  const revealElements = [];
  revealSelectors.forEach((selector) => {
    document.querySelectorAll(selector).forEach((el, index) => {
      if (el.classList.contains('reveal-on-scroll')) return;
      el.classList.add('reveal-on-scroll');
      el.style.setProperty('--reveal-delay', `${Math.min((index % 6) * 80, 400)}ms`);
      revealElements.push(el);
    });
  });

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.14,
    rootMargin: '0px 0px -70px 0px'
  });

  revealElements.forEach((el) => revealObserver.observe(el));

  /* =========================================
     FILTROWANIE MENU (SEKCJA LISTY)
     ========================================= */
  const filterButtons = document.querySelectorAll('.filter-btn');
  const menuItems = document.querySelectorAll('#menuListItems .menu-list__item');

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterButtons.forEach((b) => b.classList.remove('filter-btn--active'));
      btn.classList.add('filter-btn--active');

      const filter = btn.dataset.filter;

      menuItems.forEach((item) => {
        if (filter === 'wszystko' || item.dataset.category === filter) {
          item.classList.remove('menu-list__item--hidden');
        } else {
          item.classList.add('menu-list__item--hidden');
        }
      });
    });
  });

  /* =========================================
     SYSTEM REZERWACJI STOLIKA
     ========================================= */

  const TABLES = [
    { id: 1, seats: 2 },
    { id: 2, seats: 2 },
    { id: 3, seats: 4 },
    { id: 4, seats: 4 },
    { id: 5, seats: 4 },
    { id: 6, seats: 6 },
    { id: 7, seats: 6 },
    { id: 8, seats: 8 }
  ];

  const STORAGE_KEY = 'restora_reservations';

  const dateInput = document.getElementById('res-date');
  const timeSelect = document.getElementById('res-time');
  const personsSelect = document.getElementById('res-persons');
  const tablesGrid = document.getElementById('tablesGrid');
  const form = document.getElementById('reservationForm');
  const formError = document.getElementById('formError');
  const successBox = document.getElementById('reservationSuccess');
  const summaryList = document.getElementById('reservationSummary');
  const newReservationBtn = document.getElementById('newReservationBtn');

  let selectedTableId = null;

  /* --- Ustawienie zakresu dat: od dziś do +7 dni --- */
  function setupDateRange() {
    const today = new Date();
    const maxDate = new Date();
    maxDate.setDate(today.getDate() + 7);

    dateInput.min = formatDate(today);
    dateInput.max = formatDate(maxDate);
    dateInput.value = formatDate(today);
  }

  function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /* --- Prosty hash tekstu, wykorzystywany jako seed --- */
  function hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }

  /* --- Generator pseudolosowy oparty na seedzie (LCG) --- */
  function seededRandom(seed) {
    let value = seed % 2147483647;
    if (value <= 0) value += 2147483646;
    return () => {
      value = (value * 16807) % 2147483647;
      return (value - 1) / 2147483646;
    };
  }

  /* --- Losowe (ale stałe dla danej daty/godziny) zajęte stoliki --- */
  function getRandomOccupied(date, time) {
    if (!date || !time) return new Set();

    const seed = hashString(`${date}-${time}`);
    const random = seededRandom(seed);
    const occupiedCount = 2 + Math.floor(random() * 3); // 2 - 4 stolików

    const ids = TABLES.map((t) => t.id);
    const occupied = new Set();

    while (occupied.size < occupiedCount && occupied.size < ids.length) {
      const index = Math.floor(random() * ids.length);
      occupied.add(ids[index]);
    }

    return occupied;
  }

  /* --- Stoliki zarezerwowane wcześniej (localStorage) --- */
  function getReservedTables(date, time) {
    const reservations = getReservations();
    const reserved = new Set();

    reservations.forEach((r) => {
      if (r.date === date && r.time === time) {
        reserved.add(Number(r.table));
      }
    });

    return reserved;
  }

  function getReservations() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }

  function saveReservation(reservation) {
    const reservations = getReservations();
    reservations.push(reservation);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reservations));
    } catch (e) {
      /* localStorage może być niedostępny - ignorujemy błąd */
    }
  }

  /* --- Renderowanie siatki stolików --- */
  function renderTables() {
    const date = dateInput.value;
    const time = timeSelect.value;
    const persons = parseInt(personsSelect.value, 10) || 1;

    const randomOccupied = getRandomOccupied(date, time);
    const reservedOccupied = getReservedTables(date, time);

    tablesGrid.innerHTML = '';

    TABLES.forEach((table) => {
      const isOccupied = randomOccupied.has(table.id) || reservedOccupied.has(table.id);
      const isTooSmall = table.seats < persons;

      let statusClass = 'table-card--available';
      let statusLabel = 'Dostępny';
      let clickable = true;

      if (isOccupied) {
        statusClass = 'table-card--occupied';
        statusLabel = 'Zajęty';
        clickable = false;
      } else if (isTooSmall) {
        statusClass = 'table-card--small';
        statusLabel = 'Za mały';
        clickable = false;
      }

      const card = document.createElement('div');
      card.className = `table-card ${statusClass}`;
      card.dataset.tableId = table.id;

      if (table.id === selectedTableId && clickable) {
        card.classList.add('table-card--selected');
      } else if (table.id === selectedTableId && !clickable) {
        // Jeśli wybrany stolik stał się niedostępny, usuń wybór
        selectedTableId = null;
      }

      card.innerHTML = `
        <div class="table-card__num">Stolik ${table.id}</div>
        <div class="table-card__seats">${table.seats} ${table.seats === 1 ? 'osoba' : 'osób'}</div>
        <span class="table-card__status">${statusLabel}</span>
      `;

      if (clickable) {
        card.addEventListener('click', () => {
          selectedTableId = table.id;
          renderTables();
        });
      }

      tablesGrid.appendChild(card);
    });
  }

  /* --- Inicjalizacja --- */
  setupDateRange();
  renderTables();

  [dateInput, timeSelect, personsSelect].forEach((el) => {
    el.addEventListener('change', () => {
      selectedTableId = null;
      renderTables();
    });
  });

  /* --- Wysyłanie formularza na e-mail przez FormSubmit AJAX --- */
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('res-name').value.trim();
    const phone = document.getElementById('res-phone').value.trim();
    const email = document.getElementById('res-email').value.trim();
    const date = dateInput.value;
    const time = timeSelect.value;
    const persons = personsSelect.value;
    const notes = document.getElementById('res-notes').value.trim();

    const isValid = name && phone && date && time && persons && selectedTableId;

    if (!isValid) {
      formError.textContent = 'Uzupełnij wszystkie wymagane pola i wybierz dostępny stolik.';
      formError.hidden = false;
      return;
    }

    const reservation = {
      name,
      phone,
      email,
      date,
      time,
      persons,
      notes,
      table: selectedTableId
    };

    const submitBtn = form.querySelector('[type="submit"]');
    const originalBtnText = submitBtn.textContent;

    formError.hidden = true;
    submitBtn.disabled = true;
    submitBtn.classList.add('is-loading');
    submitBtn.textContent = 'Wysyłanie rezerwacji...';

    try {
      const response = await fetch(FORMSUBMIT_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          _subject: 'Nowa rezerwacja stolika — Restora',
          _template: 'table',
          _captcha: 'false',
          'Imię i nazwisko': reservation.name,
          'Telefon': reservation.phone,
          'E-mail klienta': reservation.email || 'Nie podano',
          'Data rezerwacji': reservation.date,
          'Godzina rezerwacji': reservation.time,
          'Liczba osób': reservation.persons,
          'Stolik': `nr ${reservation.table}`,
          'Uwagi': reservation.notes || 'Brak uwag'
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success === 'false') {
        throw new Error(data.message || 'Nie udało się wysłać formularza.');
      }

      saveReservation(reservation);
      showSuccess(reservation);
    } catch (error) {
      formError.textContent = 'Nie udało się wysłać rezerwacji. Sprawdź połączenie albo spróbuj ponownie za chwilę.';
      formError.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.classList.remove('is-loading');
      submitBtn.textContent = originalBtnText;
    }
  });

  /* --- Wyświetlenie potwierdzenia --- */
  function showSuccess(reservation) {
    const formattedDate = formatDisplayDate(reservation.date);

    summaryList.innerHTML = `
      <li><strong>Imię i nazwisko:</strong> ${escapeHtml(reservation.name)}</li>
      <li><strong>Data:</strong> ${formattedDate}</li>
      <li><strong>Godzina:</strong> ${escapeHtml(reservation.time)}</li>
      <li><strong>Liczba osób:</strong> ${escapeHtml(String(reservation.persons))}</li>
      <li><strong>Stolik:</strong> nr ${escapeHtml(String(reservation.table))}</li>
      <li><strong>Wysłano na:</strong> ${escapeHtml(FORM_EMAIL)}</li>
    `;

    form.hidden = true;
    successBox.hidden = false;
    successBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function formatDisplayDate(dateStr) {
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /* --- Nowa rezerwacja --- */
  if (newReservationBtn) {
    newReservationBtn.addEventListener('click', () => {
      form.reset();
      setupDateRange();
      personsSelect.value = '2';
      selectedTableId = null;
      formError.hidden = true;
      successBox.hidden = true;
      form.hidden = false;
      renderTables();
    });
  }

});