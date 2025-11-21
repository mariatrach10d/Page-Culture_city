class StatisticsManager {
    constructor() {
        this.events = [];
        this.filteredEvents = [];
        this.charts = {};
        this.init();
    }

    async init() {
        await this.loadEvents();
        this.calculateStatistics();
        this.initCharts();
        this.setupEventListeners();

        if (typeof AOS !== 'undefined') {
            AOS.init();
        }
    }

    async loadEvents() {
        try {
            const cached = localStorage.getItem('cachedEvents');
            if (cached) {
                this.events = JSON.parse(cached);
            } else {
                const response = await fetch('data/events.json');
                const data = await response.json();
                this.events = data.events || [];
            }
            this.filteredEvents = [...this.events];
        } catch (error) {
            console.error('Error loading events for statistics:', error);
            this.events = [];
            this.filteredEvents = [];
        }
    }

    calculateStatistics() {
        const totalEvents = this.filteredEvents.length;
        const upcomingEvents = this.filteredEvents.filter(event =>
            new Date(event.date) >= new Date()
        ).length;

        const favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
        const favoriteEvents = this.filteredEvents.filter(event =>
            favorites.includes(event.id)
        ).length;

        const uniqueLocations = new Set(this.filteredEvents.map(event => event.location)).size;

        document.getElementById('totalEvents').textContent = totalEvents;
        document.getElementById('upcomingEvents').textContent = upcomingEvents;
        document.getElementById('favoriteEvents').textContent = favoriteEvents;
        document.getElementById('locationsCount').textContent = uniqueLocations;
    }

    initCharts() {
        this.createTypeChart();
        this.createMonthlyChart();
        this.createLocationChart();
        this.createPriceChart();
    }

    createTypeChart() {
        const ctx = document.getElementById('typeChart').getContext('2d');

        const typeCounts = this.countByType();
        const colors = ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40'];

        this.charts.typeChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(typeCounts),
                datasets: [{
                    data: Object.values(typeCounts),
                    backgroundColor: colors,
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            usePointStyle: true
                        }
                    }
                }
            }
        });
    }

    createMonthlyChart() {
        const ctx = document.getElementById('monthlyChart').getContext('2d');

        const monthlyData = this.getMonthlyData();
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Máj', 'Jún', 'Júl', 'Aug', 'Sep', 'Okt', 'Nov', 'Dec'];

        this.charts.monthlyChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: months,
                datasets: [{
                    label: 'Počet podujatí',
                    data: monthlyData,
                    borderColor: '#3498db',
                    backgroundColor: 'rgba(52, 152, 219, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
    }

    createLocationChart() {
        const ctx = document.getElementById('locationChart').getContext('2d');

        const locationData = this.getLocationData();

        this.charts.locationChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: locationData.labels,
                datasets: [{
                    label: 'Počet podujatí',
                    data: locationData.counts,
                    backgroundColor: 'rgba(52, 152, 219, 0.8)',
                    borderColor: '#2980b9',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                },
                indexAxis: 'y'
            }
        });
    }

    createPriceChart() {
        const ctx = document.getElementById('priceChart').getContext('2d');

        const priceData = this.getPriceDistribution();

        this.charts.priceChart = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: ['Zdarma', 'Do 10€', '10-20€', 'Nad 20€'],
                datasets: [{
                    data: priceData,
                    backgroundColor: [
                        '#2ecc71',
                        '#3498db',
                        '#f39c12',
                        '#e74c3c'
                    ]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }

    countByType() {
        const counts = {};
        this.filteredEvents.forEach(event => {
            counts[event.type] = (counts[event.type] || 0) + 1;
        });
        return counts;
    }

    getMonthlyData() {
        const monthlyCounts = new Array(12).fill(0);
        this.filteredEvents.forEach(event => {
            const month = new Date(event.date).getMonth();
            monthlyCounts[month]++;
        });
        return monthlyCounts;
    }

    getLocationData() {
        const locationCounts = {};
        this.filteredEvents.forEach(event => {
            locationCounts[event.location] = (locationCounts[event.location] || 0) + 1;
        });

        const sorted = Object.entries(locationCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8);

        return {
            labels: sorted.map(([location]) => location),
            counts: sorted.map(([, count]) => count)
        };
    }

    getPriceDistribution() {
        const distribution = [0, 0, 0, 0];

        this.filteredEvents.forEach(event => {
            if (event.price.toLowerCase() === 'zdarma') {
                distribution[0]++;
            } else {
                const priceMatch = event.price.match(/(\d+)/);
                if (priceMatch) {
                    const price = parseInt(priceMatch[1]);
                    if (price <= 10) distribution[1]++;
                    else if (price <= 20) distribution[2]++;
                    else distribution[3]++;
                }
            }
        });

        return distribution;
    }

    setupEventListeners() {
        const startDateInput = document.getElementById('statsStartDate');
        const endDateInput = document.getElementById('statsEndDate');

        const today = new Date();
        const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, today.getDate());

        startDateInput.value = today.toISOString().split('T')[0];
        endDateInput.value = nextMonth.toISOString().split('T')[0];

        [startDateInput, endDateInput].forEach(input => {
            input.addEventListener('change', () => {
                this.filterByDate();
            });
        });

        document.getElementById('exportPDF').addEventListener('click', () => {
            this.exportAsPDF();
        });

        document.getElementById('exportExcel').addEventListener('click', () => {
            this.exportAsExcel();
        });
    }

    filterByDate() {
        const startDate = document.getElementById('statsStartDate').value;
        const endDate = document.getElementById('statsEndDate').value;

        this.filteredEvents = this.events.filter(event => {
            const eventDate = event.date;
            return (!startDate || eventDate >= startDate) &&
                (!endDate || eventDate <= endDate);
        });

        this.updateAllCharts();
    }

    updateAllCharts() {
        this.calculateStatistics();

        Object.values(this.charts).forEach(chart => {
            chart.destroy();
        });

        this.initCharts();
    }

    exportAsPDF() {
        try {
            this.generatePDF();
        } catch (error) {
            console.error('PDF export error:', error);
            this.showNotification('Chyba pri PDF exporte', 'danger');
        }
    }

    exportAsExcel() {
        try {
            const data = this.prepareExportData();
            this.exportAsCSV(data);
        } catch (error) {
            console.error('Export error:', error);
            this.showNotification('Chyba pri exporte', 'danger');
        }
    }

    prepareExportData() {
        const typeStats = this.countByType();
        const monthlyStats = this.getMonthlyData();
        const locationStats = this.getLocationData();
        const priceStats = this.getPriceDistribution();
        const monthlyLabels = ['Január', 'Február', 'Marec', 'Apríl', 'Máj', 'Jún', 'Júl', 'August', 'September', 'Október', 'November', 'December'];

        const favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
        const favoriteEvents = this.filteredEvents.filter(event =>
            favorites.includes(event.id)
        );

        return {
            summary: {
                'Celkový počet podujatí': this.filteredEvents.length,
                'Počet budúcich podujatí': this.filteredEvents.filter(e => new Date(e.date) >= new Date()).length,
                'Počet obľúbených': favoriteEvents.length,
                'Počet lokácií': new Set(this.filteredEvents.map(e => e.location)).size,
                'Obdobie': `${document.getElementById('statsStartDate').value} až ${document.getElementById('statsEndDate').value}`
            },
            byType: typeStats,
            byMonth: monthlyStats.map((count, index) => ({
                mesiac: monthlyLabels[index],
                pocet: count
            })),
            byLocation: locationStats.labels.map((label, index) => ({
                lokalita: label,
                pocet: locationStats.counts[index]
            })),
            byPrice: [
                { kategoria: 'Zdarma', pocet: priceStats[0] },
                { kategoria: 'Do 10€', pocet: priceStats[1] },
                { kategoria: '10-20€', pocet: priceStats[2] },
                { kategoria: 'Nad 20€', pocet: priceStats[3] }
            ],
            favoriteEvents: favoriteEvents.map(event => ({
                nazov: event.title,
                datum: event.date,
                cas: event.time,
                lokalita: event.location,
                typ: this.getTypeLabel(event.type),
                cena: event.price
            }))
        };
    }

    exportAsCSV(data) {
        let csv = 'ŠTATISTIKY KULTÚRNYCH PODUJATÍ\n';
        csv += `Obdobie: ${data.summary.Obdobie}\n`;
        csv += `Vygenerované: ${new Date().toLocaleString('sk-SK')}\n\n`;

        csv += 'CELKOVÉ ŠTATISTIKY\n';
        csv += 'Kategória,Hodnota\n';
        Object.entries(data.summary).forEach(([key, value]) => {
            if (key !== 'Obdobie') {
                csv += `"${key}","${value}"\n`;
            }
        });

        csv += '\nŠTATISTIKY PODĽA TYPU\n';
        csv += 'Typ podujatia,Počet\n';
        Object.entries(data.byType).forEach(([type, count]) => {
            csv += `"${this.getTypeLabel(type)}","${count}"\n`;
        });

        csv += '\nŠTATISTIKY PODĽA MESIACA\n';
        csv += 'Mesiac,Počet podujatí\n';
        data.byMonth.forEach(item => {
            csv += `"${item.mesiac}","${item.pocet}"\n`;
        });

        csv += '\nŠTATISTIKY PODĽA LOKALITY (TOP 8)\n';
        csv += 'Lokalita,Počet podujatí\n';
        data.byLocation.forEach(item => {
            csv += `"${item.lokalita}","${item.pocet}"\n`;
        });

        csv += '\nŠTATISTIKY PODĽA CENOVEJ KATEGÓRIE\n';
        csv += 'Cenová kategória,Počet podujatí\n';
        data.byPrice.forEach(item => {
            csv += `"${item.kategoria}","${item.pocet}"\n`;
        });

        if (data.favoriteEvents.length > 0) {
            csv += '\nOBĽÚBENÉ PODUJATIA\n';
            csv += 'Názov,Dátum,Čas,Lokalita,Typ,Cena\n';
            data.favoriteEvents.forEach(event => {
                csv += `"${event.nazov}","${event.datum}","${event.cas}","${event.lokalita}","${event.typ}","${event.cena}"\n`;
            });
        }

        csv += '\nVŠETKY PODUJATIA V VYBRANOM OBDOBÍ\n';
        csv += 'Názov,Dátum,Čas,Lokalita,Adresa,Typ,Cena,Stav\n';
        this.filteredEvents.forEach(event => {
            const isFavorite = data.favoriteEvents.some(fav => fav.nazov === event.title);
            const stav = event.status === 'past' ? 'Prebehlo' :
                event.status === 'current' ? 'Práve prebieha' : 'Budúce';

            csv += `"${event.title}","${event.date}","${event.time}","${event.location}","${event.address}","${this.getTypeLabel(event.type)}","${event.price}","${stav}"\n`;
        });

        this.downloadCSV(csv, 'kulturne_statistiky');
    }

    downloadCSV(csvContent, filename) {
        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        this.showNotification('Štatistiky exportované do CSV', 'success');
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

    showNotification(message, type) {
        const notification = document.createElement('div');
        notification.className = `custom-notification alert alert-${type} position-fixed`;
        notification.style.cssText = `
            top: 20px; 
            right: 20px; 
            z-index: 9999; 
            min-width: 300px;
            animation: slideIn 0.3s ease-out;
        `;
        notification.innerHTML = `
            <div class="d-flex align-items-center">
                <i class="fas fa-${type === 'success' ? 'check' : 'info'}-circle me-2"></i>
                <span>${message}</span>
            </div>
        `;
        document.body.appendChild(notification);
        setTimeout(() => {
            if (notification.parentNode) {
                document.body.removeChild(notification);
            }
        }, 3000);
    }

    generatePDF() {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        const data = this.prepareExportData();
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        let yPosition = 20;

        doc.setFontSize(20);
        doc.setFont('helvetica', 'bold');
        doc.text('ŠTATISTIKY KULTÚRNYCH PODUJATÍ', pageWidth / 2, yPosition, { align: 'center' });

        yPosition += 15;
        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        doc.text(`Obdobie: ${data.summary.Obdobie}`, pageWidth / 2, yPosition, { align: 'center' });

        yPosition += 8;
        doc.text(`Vygenerované: ${new Date().toLocaleString('sk-SK')}`, pageWidth / 2, yPosition, { align: 'center' });

        yPosition += 20;

        const checkPageBreak = (neededSpace = 30) => {
            if (yPosition > pageHeight - neededSpace) {
                doc.addPage();
                yPosition = 20;
            }
        };

        checkPageBreak();
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('CELKOVÉ ŠTATISTIKY', 20, yPosition);
        yPosition += 10;

        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        Object.entries(data.summary).forEach(([key, value]) => {
            if (key !== 'Obdobie') {
                checkPageBreak();
                doc.text(`${key}:`, 30, yPosition);
                doc.text(`${value}`, pageWidth - 30, yPosition, { align: 'right' });
                yPosition += 8;
            }
        });

        yPosition += 15;

        checkPageBreak();
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('ŠTATISTIKY PODĽA TYPU', 20, yPosition);
        yPosition += 10;

        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        Object.entries(data.byType).forEach(([type, count]) => {
            checkPageBreak();
            doc.text(`${this.getTypeLabel(type)}:`, 30, yPosition);
            doc.text(`${count}`, pageWidth - 30, yPosition, { align: 'right' });
            yPosition += 8;
        });

        yPosition += 15;

        checkPageBreak();
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('ŠTATISTIKY PODĽA MESIACA', 20, yPosition);
        yPosition += 10;

        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        data.byMonth.forEach(item => {
            checkPageBreak();
            doc.text(`${item.mesiac}:`, 30, yPosition);
            doc.text(`${item.pocet}`, pageWidth - 30, yPosition, { align: 'right' });
            yPosition += 8;
        });

        yPosition += 15;

        checkPageBreak();
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('ŠTATISTIKY PODĽA LOKALITY (TOP 8)', 20, yPosition);
        yPosition += 10;

        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        data.byLocation.forEach(item => {
            checkPageBreak();
            doc.text(`${item.lokalita}:`, 30, yPosition);
            doc.text(`${item.pocet}`, pageWidth - 30, yPosition, { align: 'right' });
            yPosition += 8;
        });

        yPosition += 15;

        checkPageBreak();
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('ŠTATISTIKY PODĽA CENOVEJ KATEGÓRIE', 20, yPosition);
        yPosition += 10;

        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        data.byPrice.forEach(item => {
            checkPageBreak();
            doc.text(`${item.kategoria}:`, 30, yPosition);
            doc.text(`${item.pocet}`, pageWidth - 30, yPosition, { align: 'right' });
            yPosition += 8;
        });

        if (data.favoriteEvents.length > 0) {
            yPosition += 15;
            checkPageBreak(50);

            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.text('OBĽÚBENÉ PODUJATIA', 20, yPosition);
            yPosition += 15;

            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');

            data.favoriteEvents.forEach((event, index) => {
                checkPageBreak(40);
                doc.text(`${index + 1}. ${event.nazov}`, 30, yPosition);
                yPosition += 6;
                doc.text(`   Dátum: ${event.datum} ${event.cas}`, 30, yPosition);
                yPosition += 6;
                doc.text(`   Lokalita: ${event.lokalita}`, 30, yPosition);
                yPosition += 6;
                doc.text(`   Typ: ${event.typ}`, 30, yPosition);
                yPosition += 6;
                doc.text(`   Cena: ${event.cena}`, 30, yPosition);
                yPosition += 10;
            });
        }

        yPosition += 10;
        checkPageBreak(30);

        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('ZOZNAM VŠETKÝCH PODUJATÍ', 20, yPosition);
        yPosition += 15;

        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');

        this.filteredEvents.forEach((event, index) => {
            checkPageBreak(30);

            const isFavorite = data.favoriteEvents.some(fav => fav.nazov === event.title);
            const stav = event.status === 'past' ? 'Prebehlo' :
                event.status === 'current' ? 'Práve prebieha' : 'Budúce';

            const favoriteIcon = isFavorite ? '★ ' : '';

            const title = `${index + 1}. ${favoriteIcon}${event.title}`;
            const truncatedTitle = title.length > 60 ? title.substring(0, 57) + '...' : title;

            doc.text(truncatedTitle, 20, yPosition);
            yPosition += 5;
            doc.text(`   Dátum: ${event.date} ${event.time} | Lokalita: ${event.location}`, 20, yPosition);
            yPosition += 5;
            doc.text(`   Typ: ${this.getTypeLabel(event.type)} | Cena: ${event.price} | Stav: ${stav}`, 20, yPosition);
            yPosition += 10;
        });

        doc.save(`kulturne_statistiky_${new Date().toISOString().split('T')[0]}.pdf`);
        this.showNotification('Štatistiky exportované do PDF', 'success');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new StatisticsManager();
});