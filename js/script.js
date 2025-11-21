class EventCard extends HTMLElement {
    constructor() {
        super();
        this.eventData = null;
    }

    connectedCallback() {
        if (this.hasAttribute('event-data')) {
            this.eventData = JSON.parse(this.getAttribute('event-data'));
        }
        this.render();
        this.addEventListeners();
    }

    static get observedAttributes() {
        return ['event-data'];
    }

    attributeChangedCallback(name, oldValue, newValue) {
        if (name === 'event-data' && oldValue !== newValue) {
            this.eventData = JSON.parse(newValue);
            this.render();
        }
    }

    render() {
        if (!this.eventData) return;

        const event = this.eventData;
        const isUpcoming = this.isEventUpcoming(event.date);
        const isToday = this.isEventToday(event.date);

        this.innerHTML = `
            <div class="event-card h-100 ${isToday ? 'border-danger' : isUpcoming ? 'border-success' : ''}">
                <div class="event-image-container">
                    <img src="${event.image}" class="event-image" alt="${event.title}">
                    ${this.renderStatusBadge(event)}
                    <button class="favorite-btn ${this.isFavorite(event.id) ? 'active' : ''}">
                        <i class="${this.isFavorite(event.id) ? 'fas' : 'far'} fa-heart"></i>
                    </button>
                </div>
                <div class="event-content">
                    <h3 class="event-title">${event.title}</h3>
                    <div class="event-meta">
                        <div class="event-meta-item">
                            <i class="far fa-calendar"></i>
                            <span>${this.formatDisplayDate(event.date)} • ${event.time}</span>
                        </div>
                        <div class="event-meta-item">
                            <i class="fas fa-map-marker-alt"></i>
                            <span>${event.location}</span>
                        </div>
                        <div class="event-meta-item">
                            <i class="fas fa-tag"></i>
                            <span>${event.price}</span>
                        </div>
                    </div>
                    ${this.renderStatusText(event)}
                    <p class="event-description">${event.shortDescription}</p>
                    <div class="event-type">
                        <span class="event-type-badge">${this.getTypeLabel(event.type)}</span>
                        ${event.gps ? '<i class="fas fa-map-marker-alt map-indicator" title="Dostupná mapa"></i>' : ''}
                    </div>
                    <button class="btn btn-outline-primary btn-sm view-details mt-2">Viac informácií</button>
                </div>
            </div>
        `;
    }

    renderStatusBadge(event) {
        const status = this.getEventStatus(event);
        switch (status) {
            case 'past': return '<span class="event-badge past">PREBEHLO</span>';
            case 'current': return '<span class="event-badge current">PRÁVE TERAZ</span>';
            case 'upcoming':
                if (event.daysUntil === 0) return '<span class="event-badge upcoming">DNES</span>';
                if (event.daysUntil === 1) return '<span class="event-badge upcoming">ZAJTRA</span>';
                if (event.daysUntil <= 7) return '<span class="event-badge upcoming">ČOSKORO</span>';
                return '<span class="event-badge upcoming">BUDE</span>';
            default: return '';
        }
    }

    renderStatusText(event) {
        const status = this.getEventStatus(event);
        switch (status) {
            case 'past': return '<div class="event-status past">Táto udalosť už prebehla</div>';
            case 'current': return '<div class="event-status current">Udalosť práve prebieha</div>';
            case 'upcoming':
                return `<div class="event-status upcoming">${this.getUpcomingText(event)}</div>`;
            default: return '';
        }
    }

    getEventStatus(event) {
        const now = new Date();
        const eventDate = new Date(event.date + 'T' + event.time);
        const eventEnd = new Date(eventDate.getTime() + 3 * 60 * 60 * 1000);

        if (eventEnd < now) return 'past';
        if (eventDate <= now && eventEnd >= now) return 'current';
        return 'upcoming';
    }

    getUpcomingText(event) {
        if (event.daysUntil === 0) return `Začne o ${event.time}`;
        if (event.daysUntil === 1) return `O ${event.daysUntil} deň`;
        return `O ${event.daysUntil} dní`;
    }

    addEventListeners() {
        this.querySelector('.view-details').addEventListener('click', (e) => {
            e.stopPropagation();
            this.showEventDetails();
        });

        this.querySelector('.favorite-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleFavorite();
        });

        this.addEventListener('click', (e) => {
            if (!e.target.closest('button')) {
                this.showEventDetails();
            }
        });
    }

    showEventDetails() {
        if (!this.eventData) return;

        if (window.homeManager) {
            window.homeManager.showEventDetails(this.eventData);
        }
    }

    toggleFavorite() {
        if (!this.eventData) return;

        const eventId = this.eventData.id;
        let favorites = JSON.parse(localStorage.getItem('favorites')) || [];

        if (this.isFavorite(eventId)) {
            favorites = favorites.filter(id => id !== eventId);
        } else {
            favorites.push(eventId);
        }

        localStorage.setItem('favorites', JSON.stringify(favorites));
        this.render();

        if (window.homeManager) {
            window.homeManager.showFavoriteNotification(!this.isFavorite(eventId));
        }
    }

    isFavorite(eventId) {
        const favorites = JSON.parse(localStorage.getItem('favorites')) || [];
        return favorites.includes(eventId);
    }

    isEventUpcoming(date) {
        return new Date(date) > new Date();
    }

    isEventToday(date) {
        const today = new Date().toISOString().split('T')[0];
        return date === today;
    }

    formatDisplayDate(dateString) {
        const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
        return new Date(dateString).toLocaleDateString('sk-SK', options);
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
}

customElements.define('event-card', EventCard);