class FavoritesManager {
    constructor() {
        this.favorites = JSON.parse(localStorage.getItem('favorites')) || [];
        this.allEvents = [];
        this.init();
    }

    async init() {
        console.log('Favorites:', this.favorites);
        await this.loadAllEvents();
        this.renderFavorites();
    }

    async loadAllEvents() {
        try {
            const response = await fetch('data/events.json');
            const data = await response.json();
            this.allEvents = data.events || [];
            console.log('Loaded events:', this.allEvents.length);
        } catch (error) {
            console.error('Error:', error);
            this.allEvents = [];
        }
    }

    renderFavorites() {
        const container = document.getElementById('favoritesContainer');
        const emptyMsg = document.getElementById('emptyFavorites');

        if (!container || !emptyMsg) {
            console.error('HTML elements not found!');
            return;
        }

        const favoriteEvents = this.allEvents.filter(event =>
            this.favorites.includes(event.id)
        );

        console.log('Favorite events found:', favoriteEvents.length);

        if (favoriteEvents.length === 0) {
            container.style.display = 'none';
            emptyMsg.style.display = 'block';
        } else {
            container.style.display = 'flex';
            emptyMsg.style.display = 'none';
            container.innerHTML = '';

            favoriteEvents.forEach(event => {
                const col = document.createElement('div');
                col.className = 'col-lg-4 col-md-6 mb-4';
                col.innerHTML = `
                    <div class="event-card">
                        <img src="${event.image}" alt="${event.title}" style="width:100%; height:200px; object-fit:cover;">
                        <h3>${event.title}</h3>
                        <p>${event.date} • ${event.location}</p>
                        <button onclick="window.favoritesManager.removeFavorite(${event.id})">
                            Remove
                        </button>
                    </div>
                `;
                container.appendChild(col);
            });
        }
    }

    removeFavorite(eventId) {
        this.favorites = this.favorites.filter(id => id !== eventId);
        localStorage.setItem('favorites', JSON.stringify(this.favorites));
        this.renderFavorites();
        alert('Removed from favorites!');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.favoritesManager = new FavoritesManager();
});