class MapManager {
    constructor() {
        this.map = null;
        this.markers = [];
        this.markerClusters = [];
        this.selectedEvents = new Set();
        this.routeLayer = null;
        this.allEvents = [];
        this.init();
    }

    async init() {
        await this.loadEvents();
        this.initMap();
        this.setupEventListeners();

        if (typeof AOS !== 'undefined') {
            AOS.init();
        }
    }

    async loadEvents() {
        try {
            console.log('Loading events from JSON file...');
            const response = await fetch('data/events.json');

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            console.log('Loaded data:', data);

            if (Array.isArray(data)) {
                this.allEvents = data;
            } else if (data.events && Array.isArray(data.events)) {
                this.allEvents = data.events;
            } else {
                console.warn('Unexpected JSON structure:', data);
                this.allEvents = [];
            }

            console.log(`Successfully loaded ${this.allEvents.length} events`);

            localStorage.setItem('cachedEvents', JSON.stringify(this.allEvents));

        } catch (error) {
            console.error('Error loading events for map:', error);

            try {
                const cached = localStorage.getItem('cachedEvents');
                if (cached) {
                    this.allEvents = JSON.parse(cached);
                    console.log(`Loaded ${this.allEvents.length} events from cache`);
                } else {
                    this.allEvents = [];
                    console.log('No cached events available');
                }
            } catch (cacheError) {
                console.error('Error loading from cache:', cacheError);
                this.allEvents = [];
            }
        }
    }

    initMap() {
        this.map = L.map('map').setView([48.148, 17.107], 13);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
        }).addTo(this.map);

        this.addMarkersToMap();
    }

    addMarkersToMap() {
        this.clearMarkers();

        console.log(`Adding ${this.allEvents.length} events to map`);

        const typeFilter = document.getElementById('mapTypeFilter').value;
        const filteredEvents = this.filterEventsByType(typeFilter);

        console.log(`Filtered to ${filteredEvents.length} events of type: ${typeFilter}`);

        filteredEvents.forEach(event => {
            if (!event.gps || event.gps.length !== 2) {
                console.warn('Event missing GPS coordinates:', event);
                return;
            }

            const marker = L.marker(event.gps)
                .addTo(this.map)
                .bindPopup(this.createPopupContent(event));

            marker._eventId = event.id;
            marker._eventType = event.type;
            marker._eventTitle = event.title;

            marker.on('click', () => {
                this.toggleEventSelection(event.id, marker);
            });

            this.markers.push(marker);
        });

        if (document.getElementById('clusterMarkers').checked) {
            this.clusterMarkers();
        }
    }

    filterEventsByType(type) {
        if (type === 'all') return this.allEvents;
        return this.allEvents.filter(event => event.type === type);
    }

    clearMarkers() {
        this.markers.forEach(marker => this.map.removeLayer(marker));
        this.markers = [];

        this.markerClusters.forEach(cluster => this.map.removeLayer(cluster));
        this.markerClusters = [];
    }

    createPopupContent(event) {
        return `
            <div style="min-width: 250px;">
                <h6>${event.title || 'Unknown Event'}</h6>
                <p class="mb-1"><small><i class="fas fa-calendar"></i> ${this.formatDate(event.date)} ${event.time || ''}</small></p>
                <p class="mb-1"><small><i class="fas fa-map-marker-alt"></i> ${event.location || 'Unknown location'}</small></p>
                <p class="mb-2">${event.shortDescription || 'No description available'}</p>
                <div class="d-flex gap-1">
                    <button class="btn btn-sm btn-outline-primary view-details" 
                            onclick="window.open('${event.organizer || '#'}', '_blank')">
                        <i class="fas fa-external-link-alt"></i> Stránka
                    </button>
                    <button class="btn btn-sm btn-outline-success select-event" 
                            data-event-id="${event.id}">
                        <i class="fas fa-route"></i> Vybrať
                    </button>
                </div>
            </div>
        `;
    }

    toggleEventSelection(eventId, marker) {
        if (this.selectedEvents.has(eventId)) {
            this.selectedEvents.delete(eventId);
            marker.setOpacity(1);
        } else {
            this.selectedEvents.add(eventId);
            marker.setOpacity(0.6);
        }

        this.updateSelectedEventsList();
        this.updateRouteButton();
    }

    updateSelectedEventsList() {
        const container = document.getElementById('selectedEventsList');
        container.innerHTML = '';

        if (this.selectedEvents.size === 0) {
            container.innerHTML = '<p class="text-muted mb-0">Vyberte podujatia kliknutím na značky pre zobrazenie trasy</p>';
            return;
        }

        this.selectedEvents.forEach(eventId => {
            const event = this.allEvents.find(e => e.id === eventId);
            if (event) {
                const badge = document.createElement('span');
                badge.className = 'badge bg-primary me-2 mb-2';
                badge.innerHTML = `
                    ${event.title}
                    <button type="button" class="btn-close btn-close-white ms-1" 
                            data-event-id="${event.id}"></button>
                `;
                container.appendChild(badge);

                badge.querySelector('button').addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.removeEventFromSelection(event.id);
                });
            }
        });
    }

    removeEventFromSelection(eventId) {
        this.selectedEvents.delete(eventId);

        this.markers.forEach(marker => {
            if (marker._eventId === eventId) {
                marker.setOpacity(1);
            }
        });

        this.updateSelectedEventsList();
        this.updateRouteButton();

        if (this.selectedEvents.size < 2 && this.routeLayer) {
            this.map.removeLayer(this.routeLayer);
            this.routeLayer = null;
        }
    }

    updateRouteButton() {
        const button = document.getElementById('showRoute');
        button.disabled = this.selectedEvents.size < 2;

        if (this.selectedEvents.size >= 2) {
            button.innerHTML = `<i class="fas fa-route"></i> Zobraziť trasu (${this.selectedEvents.size})`;
        } else {
            button.innerHTML = `<i class="fas fa-route"></i> Zobraziť trasu`;
        }
    }

    clusterMarkers() {
        const markerGroups = {};

        this.markers.forEach(marker => {
            const latLng = marker.getLatLng();
            const key = `${latLng.lat.toFixed(4)},${latLng.lng.toFixed(4)}`;

            if (!markerGroups[key]) {
                markerGroups[key] = [];
            }
            markerGroups[key].push(marker);
        });

        Object.values(markerGroups).forEach(group => {
            if (group.length > 1) {
                group.forEach(marker => this.map.removeLayer(marker));

                const firstMarker = group[0];
                const clusterMarker = L.marker(firstMarker.getLatLng(), {
                    icon: this.createClusterIcon(group.length)
                })
                    .addTo(this.map)
                    .bindPopup(this.createClusterPopup(group));

                clusterMarker._originalMarkers = group;

                this.markerClusters.push(clusterMarker);
            }
        });
    }

    createClusterPopup(markers) {
        let content = '<div style="max-height: 200px; overflow-y: auto;">';
        content += '<h6>Podujatia na tomto mieste:</h6>';

        markers.forEach(marker => {
            const event = this.allEvents.find(e => e.id === marker._eventId);
            if (event) {
                content += `
                    <div class="border-bottom pb-1 mb-1">
                        <strong>${event.title}</strong>
                        <p class="mb-1 small">${this.formatDate(event.date)} ${event.time || ''}</p>
                        <button class="btn btn-sm btn-outline-primary select-from-cluster" 
                                data-event-id="${event.id}">
                            <i class="fas fa-route"></i> Vybrať
                        </button>
                    </div>
                `;
            }
        });

        content += '</div>';

        setTimeout(() => {
            document.querySelectorAll('.select-from-cluster').forEach(button => {
                button.addEventListener('click', (e) => {
                    const eventId = e.target.getAttribute('data-event-id');
                    const marker = this.markers.find(m => m._eventId === eventId);
                    if (marker) {
                        this.toggleEventSelection(eventId, marker);
                    }
                });
            });
        }, 100);

        return content;
    }

    createClusterIcon(count) {
        return L.divIcon({
            html: `<div class="cluster-marker">${count}</div>`,
            className: 'cluster-marker-container',
            iconSize: [40, 40]
        });
    }

    setupEventListeners() {
        document.getElementById('mapTypeFilter').addEventListener('change', () => {
            this.selectedEvents.clear();
            this.updateSelectedEventsList();
            this.updateRouteButton();

            if (this.routeLayer) {
                this.map.removeLayer(this.routeLayer);
                this.routeLayer = null;
            }

            this.addMarkersToMap();
        });

        document.getElementById('clusterMarkers').addEventListener('change', () => {
            this.addMarkersToMap();
        });

        document.getElementById('showRoute').addEventListener('click', () => {
            this.showRoute();
        });
    }

    async showRoute() {
        if (this.selectedEvents.size < 2) return;

        if (this.routeLayer) {
            this.map.removeLayer(this.routeLayer);
            this.routeLayer = null;
        }

        const selectedPoints = Array.from(this.selectedEvents)
            .map(eventId => {
                const event = this.allEvents.find(e => e.id === eventId);
                return event ? event.gps : null;
            })
            .filter(point => point !== null);

        if (selectedPoints.length >= 2) {
            try {
                const coordinates = selectedPoints.map(point => `${point[1]},${point[0]}`).join(';');
                const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson`);
                const data = await response.json();

                if (data.routes && data.routes.length > 0) {
                    const route = data.routes[0];
                    const routeCoordinates = route.geometry.coordinates.map(coord => [coord[1], coord[0]]);

                    this.routeLayer = L.polyline(routeCoordinates, {
                        color: '#3498db',
                        weight: 6,
                        opacity: 0.7,
                        lineJoin: 'round'
                    }).addTo(this.map);

                    selectedPoints.forEach((point, index) => {
                        L.marker(point, {
                            icon: L.divIcon({
                                html: `<div class="route-marker">${index + 1}</div>`,
                                className: 'route-marker-container',
                                iconSize: [30, 30]
                            })
                        }).addTo(this.map);
                    });

                    this.map.fitBounds(this.routeLayer.getBounds());
                }
            } catch (error) {
                console.error('Error calculating route:', error);
                this.routeLayer = L.polyline(selectedPoints, {
                    color: '#3498db',
                    weight: 4,
                    opacity: 0.7,
                    dashArray: '5, 10'
                }).addTo(this.map);
                this.map.fitBounds(this.routeLayer.getBounds());
            }
        }
    }

    formatDate(dateString) {
        try {
            const options = { day: 'numeric', month: 'long', year: 'numeric' };
            return new Date(dateString).toLocaleDateString('sk-SK', options);
        } catch (error) {
            return dateString || 'Unknown date';
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new MapManager();
});