class HomeManager {
    constructor() {
        this.events = [];
        this.filteredEvents = [];
        this.eventModal = null;
        this.map = null;
        this.currentEvent = null;
        this.favorites = JSON.parse(localStorage.getItem('favorites')) || [];
        this.init();
    }

    async init() {
        await this.loadEvents();
        this.categorizeEvents();
        this.renderEvents();
        this.setupEventListeners();
        this.initModal();
        this.hideLoading();
    }

    async loadEvents() {
        this.showLoading();
        try {
            const response = await fetch('data/events.json');
            if (!response.ok) throw new Error('Failed to load events');
            const data = await response.json();
            this.events = data.events || [];
        } catch (error) {
            console.error('Error loading events:', error);
            this.events = [];
        }
        this.filteredEvents = [...this.events];
    }

    categorizeEvents() {
        const now = new Date();
        this.events.forEach(event => {
            const eventDate = new Date(event.date + 'T' + event.time);
            const eventEnd = new Date(eventDate.getTime() + 3 * 60 * 60 * 1000);

            if (eventEnd < now) {
                event.status = 'past';
            } else if (eventDate <= now && eventEnd >= now) {
                event.status = 'current';
            } else {
                event.status = 'upcoming';
            }

            const timeDiff = eventDate.getTime() - now.getTime();
            event.daysUntil = Math.ceil(timeDiff / (1000 * 3600 * 24));
        });
    }

    renderEvents() {
        const container = document.getElementById('eventsContainer');
        const noResults = document.getElementById('noResults');

        if (this.filteredEvents.length === 0) {
            container.style.display = 'none';
            noResults.style.display = 'block';
            return;
        }

        container.style.display = 'flex';
        noResults.style.display = 'none';
        container.innerHTML = '';

        const sortedEvents = [...this.filteredEvents].sort((a, b) => {
            const statusOrder = { 'current': 0, 'upcoming': 1, 'past': 2 };
            return statusOrder[a.status] - statusOrder[b.status];
        });

        sortedEvents.forEach(event => {
            const eventElement = this.createEventCard(event);
            container.appendChild(eventElement);
        });
    }

    createEventCard(event) {
        const eventElement = document.createElement('event-card');
        eventElement.setAttribute('event-data', JSON.stringify(event));

        const col = document.createElement('div');
        col.className = 'col-lg-4 col-md-6 mb-4 event-item';
        col.appendChild(eventElement);

        return col;
    }

    showEventDetails(event) {
        const modalTitle = document.getElementById('eventModalTitle');
        const modalBody = document.getElementById('eventModalBody');

        modalTitle.textContent = event.title;

        let statusInfo = '';
        switch (event.status) {
            case 'past':
                statusInfo = '<div class="alert alert-secondary"><i class="fas fa-history"></i> Táto udalosť už prebehla</div>';
                break;
            case 'current':
                statusInfo = '<div class="alert alert-success"><i class="fas fa-play-circle"></i> Udalosť práve prebieha</div>';
                break;
            case 'upcoming':
                statusInfo = `<div class="alert alert-info"><i class="fas fa-clock"></i> Udalosť začne o ${event.daysUntil} dní</div>`;
                break;
        }

        const isFavorite = this.favorites.includes(event.id);
        const favoriteText = isFavorite ? 'Odstrániť z obľúbených' : 'Pridať do obľúbených';
        const favoriteIcon = isFavorite ? 'fas' : 'far';

        let mapSection = '';
        if (event.gps && event.gps.length === 2) {
            mapSection = `
                <div class="map-section mt-4">
                    <h6><i class="fas fa-map-marked-alt"></i> Poloha na mape</h6>
                    <div id="eventMapContainer" class="event-map-container"></div>
                    <div class="map-coordinates mt-2">
                        <small class="text-muted">
                            <i class="fas fa-crosshairs"></i> 
                            GPS: ${event.gps[0].toFixed(6)}, ${event.gps[1].toFixed(6)}
                        </small>
                    </div>
                </div>
            `;
        }

        modalBody.innerHTML = `
            ${statusInfo}
            <img src="${event.image}" alt="${event.title}" class="event-modal-image">
            <div class="event-details-grid">
                <div class="event-detail-item">
                    <i class="far fa-calendar"></i>
                    <div>
                        <strong>Dátum a čas:</strong><br>
                        ${this.formatDisplayDate(event.date)} • ${event.time}
                    </div>
                </div>
                <div class="event-detail-item">
                    <i class="fas fa-map-marker-alt"></i>
                    <div>
                        <strong>Miesto konania:</strong><br>
                        ${event.location}
                    </div>
                </div>
                <div class="event-detail-item">
                    <i class="fas fa-home"></i>
                    <div>
                        <strong>Adresa:</strong><br>
                        ${event.address}
                    </div>
                </div>
                <div class="event-detail-item">
                    <i class="fas fa-tag"></i>
                    <div>
                        <strong>Cena:</strong><br>
                        ${event.price}
                    </div>
                </div>
                <div class="event-detail-item">
                    <i class="fas fa-layer-group"></i>
                    <div>
                        <strong>Typ podujatia:</strong><br>
                        ${this.getTypeLabel(event.type)}
                    </div>
                </div>
            </div>
            <div class="event-long-description">
                <h6>Podrobný popis:</h6>
                <p>${event.longDescription}</p>
            </div>
            ${mapSection}
            <div class="d-flex gap-2 flex-wrap mt-4">
                <button onclick="homeManager.toggleFavorite(${event.id})" class="btn ${isFavorite ? 'btn-warning' : 'btn-outline-warning'}">
                    <i class="${favoriteIcon} fa-heart"></i> ${favoriteText}
                </button>
                <a href="${event.organizer}" target="_blank" class="btn btn-primary">
                    <i class="fas fa-external-link-alt"></i> Oficiálna stránka organizátora
                </a>
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">
                    Zavrieť
                </button>
            </div>
        `;

        this.currentEvent = event;

        if (event.gps) {
            setTimeout(() => this.initMap(), 100);
        }

        this.eventModal.show();

        const modalEl = document.getElementById('eventModal');
        modalEl.addEventListener('shown.bs.modal', () => {
            if (this.map) {
                setTimeout(() => {
                    this.map.invalidateSize();
                    setTimeout(() => this.map.invalidateSize(), 50);
                }, 150);
            }
        });
    }

    initMap() {
        if (!this.currentEvent?.gps) return;

        const mapContainer = document.getElementById('eventMapContainer');
        if (!mapContainer) return;

        if (this.map) {
            this.map.remove();
            this.map = null;
        }

        try {
            this.map = L.map(mapContainer);

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors',
                maxZoom: 19
            }).addTo(this.map);

            this.map.setView(this.currentEvent.gps, 15);
            L.marker(this.currentEvent.gps).addTo(this.map)
                .bindPopup(`<b>${this.currentEvent.title}</b><br>${this.currentEvent.location}`)
                .openPopup();

            setTimeout(() => {
                if (this.map) this.map.invalidateSize();
            }, 200);

        } catch (error) {
            console.error('Map error:', error);
            mapContainer.innerHTML = `
                <div class="alert alert-warning text-center py-4">
                    <i class="fas fa-exclamation-triangle"></i><br>
                    Chyba pri načítaní mapy
                </div>`;
        }
    }

    toggleFavorite(eventId) {
        const index = this.favorites.indexOf(eventId);

        if (index > -1) {
            this.favorites.splice(index, 1);
        } else {
            this.favorites.push(eventId);
        }

        localStorage.setItem('favorites', JSON.stringify(this.favorites));
        this.updateFavoriteButtons(eventId);
        this.showFavoriteNotification(index > -1);
    }

    updateFavoriteButtons(eventId) {
        const isFavorite = this.favorites.includes(eventId);

        const cards = document.querySelectorAll(`[data-event-id="${eventId}"]`);
        cards.forEach(card => {
            const btn = card.querySelector('.favorite-btn');
            const icon = card.querySelector('.favorite-btn i');

            if (btn && icon) {
                btn.classList.toggle('active', isFavorite);
                icon.className = isFavorite ? 'fas fa-heart' : 'far fa-heart';
            }
        });

        if (this.currentEvent && this.currentEvent.id === eventId) {
            const modalBtn = document.querySelector('.modal .btn-outline-warning, .modal .btn-warning');
            if (modalBtn) {
                modalBtn.className = isFavorite ? 'btn btn-warning' : 'btn btn-outline-warning';
                modalBtn.innerHTML = `<i class="${isFavorite ? 'fas' : 'far'} fa-heart"></i> ${isFavorite ? 'Odstrániť z obľúbených' : 'Pridať do obľúbených'}`;
            }
        }
    }

    showFavoriteNotification(removed) {
        const notification = document.createElement('div');
        notification.className = `favorite-notification ${removed ? 'removed' : 'added'}`;
        notification.innerHTML = `
            <i class="fas fa-heart"></i>
            <span>${removed ? 'Odstránené z obľúbených' : 'Pridané do obľúbených'}</span>
        `;

        notification.style.cssText = `
            position: fixed;
            top: 100px;
            right: 20px;
            background: ${removed ? '#dc3545' : '#28a745'};
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            z-index: 9999;
            display: flex;
            align-items: center;
            gap: 10px;
            animation: slideIn 0.3s ease-out;
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease-in';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }

    initModal() {
        this.eventModal = new bootstrap.Modal(document.getElementById('eventModal'));

        document.getElementById('eventModal').addEventListener('hidden.bs.modal', () => {
            if (this.map) {
                this.map.remove();
                this.map = null;
            }
            this.currentEvent = null;
        });
    }

    getTypeLabel(type) {
        const types = {
            'concert': 'Koncert',
            'exhibition': 'Výstava',
            'theater': 'Divadlo',
            'festival': 'Festival'
        };
        return types[type] || type;
    }

    setupEventListeners() {
        document.getElementById('searchInput').addEventListener('input', () => this.filterEvents());
        document.getElementById('typeFilter').addEventListener('change', () => this.filterEvents());
        document.getElementById('dateFilter').addEventListener('change', () => this.filterEvents());
    }

    filterEvents() {
        const searchTerm = document.getElementById('searchInput').value.toLowerCase();
        const typeFilter = document.getElementById('typeFilter').value;
        const dateFilter = document.getElementById('dateFilter').value;

        this.filteredEvents = this.events.filter(event => {
            const matchesSearch = event.title.toLowerCase().includes(searchTerm) ||
                event.location.toLowerCase().includes(searchTerm) ||
                event.shortDescription.toLowerCase().includes(searchTerm);

            const matchesType = typeFilter === 'all' || event.type === typeFilter;

            let matchesDate = true;
            if (dateFilter !== 'all') {
                switch (dateFilter) {
                    case 'past': matchesDate = event.status === 'past'; break;
                    case 'current': matchesDate = event.status === 'current'; break;
                    case 'upcoming': matchesDate = event.status === 'upcoming'; break;
                    case 'today': matchesDate = event.daysUntil === 0; break;
                    case 'week': matchesDate = event.status === 'upcoming' && event.daysUntil <= 7; break;
                }
            }

            return matchesSearch && matchesType && matchesDate;
        });

        this.renderEvents();
    }

    formatDisplayDate(dateString) {
        const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
        return new Date(dateString).toLocaleDateString('sk-SK', options);
    }

    showLoading() {
        document.getElementById('loadingSpinner').style.display = 'block';
        document.getElementById('eventsContainer').style.display = 'none';
        document.getElementById('noResults').style.display = 'none';
    }

    hideLoading() {
        document.getElementById('loadingSpinner').style.display = 'none';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.homeManager = new HomeManager();
});