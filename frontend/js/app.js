class WeatherProbabilityApp {
    constructor() {
        console.log("🔄 Starting NASA Weather App...");
        
        // Make app globally accessible
        window.weatherApp = this;
        
        // Check if Leaflet is loaded
        if (typeof L === 'undefined') {
            console.error("❌ Leaflet not loaded! Check the script tags.");
            alert("Map library failed to load. Please check internet connection.");
            return;
        }
        
        // Check if map element exists
        const mapElement = document.getElementById('map');
        if (!mapElement) {
            console.error("❌ Map element not found!");
            return;
        }
        
        console.log("✅ Leaflet loaded, map element found");
        
        this.map = null;
        this.marker = null;
        this.selectedLatLng = null;
        this.currentCharts = [];
        this.geocodingCache = new Map();
        this.currentResults = null;
        
        this.initializeApp();
    }

    initializeApp() {
        this.initializeMap();
        this.setupEventListeners();
        this.populateDays();
    }

    initializeMap() {
    console.log("🗺️ Initializing complete world map with full coverage...");
    
    // Initialize the map
    this.map = L.map('map', {
        center: [20, 0], // Center on equator
        zoom: 2,
        zoomControl: true,
        scrollWheelZoom: true,
        doubleClickZoom: true,
        boxZoom: true,
        keyboard: true,
        dragging: true,
        worldCopyJump: false,
        minZoom: 1,
        maxZoom: 18
    });
    
    // Use a reliable tile provider with complete world coverage
    const worldMap = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        minZoom: 1,
        maxZoom: 19,
        noWrap: false
    }).addTo(this.map);
    
    // Alternative layers for better coverage
    const esriWorldMap = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        attribution: '© Esri',
        minZoom: 1,
        maxZoom: 19
    });
    
    const cartoDBMap = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap, © CartoDB',
        minZoom: 1,
        maxZoom: 19
    });
    
    // Add layer control
    const baseLayers = {
        "OpenStreetMap": worldMap,
        "Esri World Map": esriWorldMap,
        "CartoDB Light": cartoDBMap
    };
    
    L.control.layers(baseLayers, null, {
        position: 'topright',
        collapsed: true
    }).addTo(this.map);
    
    // Add zoom control
    L.control.zoom({
        position: 'topright'
    }).addTo(this.map);
    
    // Set reasonable bounds to prevent extreme panning
    const southWest = L.latLng(-85, -180);
    const northEast = L.latLng(85, 180);
    const bounds = L.latLngBounds(southWest, northEast);
    this.map.setMaxBounds(bounds);
    
    // Add click event
    this.map.on('click', (e) => {
        this.handleMapClick(e.latlng);
    });
    
    // Fix any initial rendering issues
    this.map.whenReady(() => {
        console.log("✅ World map fully loaded");
        console.log("🌍 Available zoom range: 1 to 19");
        console.log("🗺️ Complete world coverage: -180° to 180° longitude");
        
        // Ensure proper rendering
        setTimeout(() => {
            this.map.invalidateSize();
            // Optional: Fit to world bounds
            this.map.fitBounds(bounds);
        }, 100);
    });
    
    // Handle window resize
    window.addEventListener('resize', () => {
        this.map.invalidateSize();
    });
    
    // Add a check for loaded tiles
    this.map.on('load', () => {
        console.log("🗺️ All map tiles loaded successfully");
    });
}

   handleMapClick(latlng) {
    this.selectedLatLng = latlng;
    
    // Remove ALL existing markers from the map immediately
    this.clearAllMarkers();
    
    // Create marker
    this.marker = L.marker(latlng).addTo(this.map);
    
    // Get current zoom level to adjust popup position
    const currentZoom = this.map.getZoom();
    
    // FIX: Adjust popup position based on zoom level
    let popupOffset = [0, 0];
    let autoPanPadding = [20, 20];
    
    // When map is not zoomed in (world view), open popup below to avoid hiding
    if (currentZoom <= 3) {
        popupOffset = [0, 30]; // Move popup further down in world view
        autoPanPadding = [60, 60]; // More padding in world view
        console.log("📍 World view: Popup positioned lower");
    } else {
        popupOffset = [0, 25]; // Normal offset when zoomed in
        console.log("📍 Zoomed view: Normal popup position");
    }
    
    const popupOptions = {
        offset: popupOffset,
        autoPan: true,
        autoPanPadding: autoPanPadding,
        closeButton: true,
        autoClose: false
    };
    
    // Show immediate feedback with coordinates
    const popupContent = `
        <div style="text-align: center; min-width: 200px;">
            <strong>📍 Location Selected</strong><br>
            <div style="margin: 8px 0; padding: 8px; background: #f8f9fa; border-radius: 4px;">
                <div><strong>Latitude:</strong> ${latlng.lat.toFixed(6)}</div>
                <div><strong>Longitude:</strong> ${latlng.lng.toFixed(6)}</div>
            </div>
            <small style="color: #666;">Getting location details...</small>
        </div>
    `;
    
    this.marker.bindPopup(popupContent, popupOptions).openPopup();
    
    console.log(`📍 Location selected: ${latlng.lat.toFixed(6)}, ${latlng.lng.toFixed(6)}`);
    
    // Get location names asynchronously (non-blocking)
    this.getLocationNames(latlng).then(names => {
        // Update popup with the original bilingual content
        const finalPopupContent = this.createBilingualPopup(names, latlng);
        this.marker.setPopupContent(finalPopupContent);
        
        console.log(`🏴 English: ${names.english}`);
        console.log(`🏳️ Local: ${names.local}`);
    }).catch(error => {
        console.warn('Geocoding failed:', error);
        // Update with fallback names
        const fallbackNames = this.generateLocalNamesByCoordinates(latlng);
        const fallbackPopupContent = this.createBilingualPopup(fallbackNames, latlng);
        this.marker.setPopupContent(fallbackPopupContent);
    });
}

calculatePopupPosition(latlng) {
    const mapBounds = this.map.getBounds();
    const mapCenter = this.map.getCenter();
    const zoom = this.map.getZoom();
    
    // Calculate distance from clicked point to map edges
    const distanceToTop = Math.abs(latlng.lat - mapBounds.getNorth());
    const distanceToBottom = Math.abs(latlng.lat - mapBounds.getSouth());
    const distanceToLeft = Math.abs(latlng.lng - mapBounds.getWest());
    const distanceToRight = Math.abs(latlng.lng - mapBounds.getEast());
    
    // Default popup options
    let popupOptions = {
        className: 'smart-popup',
        autoPan: true,
        autoPanPadding: [20, 20],
        closeButton: true,
        autoClose: false
    };
    
    // If clicked near top of map, open popup below the marker
    if (distanceToTop < 10 && zoom > 3) {
        popupOptions.offset = [0, 25]; // Move popup down
        console.log("📍 Popup positioned below (near top edge)");
    }
    // If clicked near bottom of map, open popup above the marker
    else if (distanceToBottom < 10 && zoom > 3) {
        popupOptions.offset = [0, -25]; // Move popup up
        console.log("📍 Popup positioned above (near bottom edge)");
    }
    // If clicked near left edge, open popup to the right
    else if (distanceToLeft < 20 && zoom > 3) {
        popupOptions.offset = [25, 0]; // Move popup right
        console.log("📍 Popup positioned right (near left edge)");
    }
    // If clicked near right edge, open popup to the left
    else if (distanceToRight < 20 && zoom > 3) {
        popupOptions.offset = [-25, 0]; // Move popup left
        console.log("📍 Popup positioned left (near right edge)");
    }
    // Default: open popup in the best visible position
    else {
        // For top hemisphere, open popup below; for bottom, open above
        if (latlng.lat > mapCenter.lat) {
            popupOptions.offset = [0, 15]; // Below marker
        } else {
            popupOptions.offset = [0, -15]; // Above marker
        }
        console.log("📍 Popup positioned automatically");
    }
    
    return popupOptions;
}

    clearAllMarkers() {
        // Remove the main marker
        if (this.marker) {
            this.map.removeLayer(this.marker);
            this.marker = null;
        }
        
        // Also clear any other markers that might have been added
        this.map.eachLayer((layer) => {
            if (layer instanceof L.Marker) {
                this.map.removeLayer(layer);
            }
        });
    }

    createBilingualPopup(names, latlng) {
        return `
            <div style="text-align: center; min-width: 220px;">
                <strong>📍 Selected Location</strong><br>
                <div style="margin: 8px 0; padding: 8px; background: #f8f9fa; border-radius: 4px;">
                    <div><strong>🏴 English:</strong><br>${names.english}</div>
                    <div style="margin-top: 8px;"><strong>🏳️ Local:</strong><br>${names.local}</div>
                    <div style="margin-top: 8px;"><strong>🌍 Country:</strong><br>${names.country}</div>
                </div>
                <small style="color: #666;">
                    Coordinates: ${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}<br>
                    <em>Click "Analyze Weather Probability" for weather data</em>
                </small>
            </div>
        `;
    }

    async getLocationNames(latlng) {
        // Create cache key
        const cacheKey = `${latlng.lat.toFixed(4)},${latlng.lng.toFixed(4)}`;
        
        // Check cache first
        if (this.geocodingCache.has(cacheKey)) {
            console.log('📍 Using cached location data');
            return this.geocodingCache.get(cacheKey);
        }
        
        try {
            // Use OpenStreetMap Nominatim API with proper parameters
            const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latlng.lat}&lon=${latlng.lng}&zoom=10&addressdetails=1`
            );
            
            if (!response.ok) {
                throw new Error('Geocoding service unavailable');
            }
            
            const data = await response.json();
            
            // Extract actual local names from the response
            const address = data.address;
            
            // Build English name
            let englishName = this.buildLocationName(address);
            let country = address.country || 'Unknown';
            
            // Generate appropriate local name based on country and coordinates
            let localName = this.generateLocalName(country, address, latlng);
            
            const result = {
                english: englishName,
                local: localName,
                country: country
            };
            
            // Cache the result
            this.geocodingCache.set(cacheKey, result);
            
            return result;
            
        } catch (error) {
            console.error('Geocoding error:', error);
            // Return fallback names based on coordinates region
            const fallbackResult = this.generateLocalNamesByCoordinates(latlng);
            
            // Cache fallback result too
            this.geocodingCache.set(cacheKey, fallbackResult);
            return fallbackResult;
        }
    }

    buildLocationName(address) {
        const locationParts = [];
        
        // Build location hierarchy
        if (address.city) locationParts.push(address.city);
        else if (address.town) locationParts.push(address.town);
        else if (address.village) locationParts.push(address.village);
        else if (address.municipality) locationParts.push(address.municipality);
        else if (address.county) locationParts.push(address.county);
        else if (address.state) locationParts.push(address.state);
        
        if (address.country) locationParts.push(address.country);
        
        return locationParts.length > 0 ? locationParts.join(', ') : 'Unknown Location';
    }

    generateLocalName(country, address, latlng) {
        const countryLocalFormats = {
            // North America
            'United States': () => `Location (${latlng.lat.toFixed(2)}°N, ${latlng.lng.toFixed(2)}°W)`,
            'Canada': () => `Emplacement (${latlng.lat.toFixed(2)}°N, ${latlng.lng.toFixed(2)}°O)`,
            'Mexico': () => `Ubicación (${latlng.lat.toFixed(2)}°N, ${latlng.lng.toFixed(2)}°O)`,
            
            // Europe
            'United Kingdom': () => `Location (${latlng.lat.toFixed(2)}°N, ${latlng.lng.toFixed(2)}°W)`,
            'France': () => `Localisation (${latlng.lat.toFixed(2)}°N, ${latlng.lng.toFixed(2)}°E)`,
            'Germany': () => `Standort (${latlng.lat.toFixed(2)}°N, ${latlng.lng.toFixed(2)}°O)`,
            'Spain': () => `Ubicación (${latlng.lat.toFixed(2)}°N, ${latlng.lng.toFixed(2)}°O)`,
            'Italy': () => `Posizione (${latlng.lat.toFixed(2)}°N, ${latlng.lng.toFixed(2)}°E)`,
            'Portugal': () => `Localização (${latlng.lat.toFixed(2)}°N, ${latlng.lng.toFixed(2)}°O)`,
            'Netherlands': () => `Locatie (${latlng.lat.toFixed(2)}°N, ${latlng.lng.toFixed(2)}°O)`,
            
            // Asia
            'China': () => `位置 (${latlng.lat.toFixed(2)}°北, ${latlng.lng.toFixed(2)}°东)`,
            'Japan': () => `位置 (${latlng.lat.toFixed(2)}°北, ${latlng.lng.toFixed(2)}°東)`,
            'South Korea': () => `위치 (${latlng.lat.toFixed(2)}°북, ${latlng.lng.toFixed(2)}°동)`,
            'India': () => `स्थान (${latlng.lat.toFixed(2)}°उ, ${latlng.lng.toFixed(2)}°पू)`,
            
            // Middle East
            'Saudi Arabia': () => `الموقع (${latlng.lat.toFixed(2)}°ش, ${latlng.lng.toFixed(2)}°ق)`,
            'United Arab Emirates': () => `الموقع (${latlng.lat.toFixed(2)}°ش, ${latlng.lng.toFixed(2)}°ق)`,
            'Egypt': () => `الموقع (${latlng.lat.toFixed(2)}°ش, ${latlng.lng.toFixed(2)}°ق)`,
            
            // South America
            'Brazil': () => `Localização (${latlng.lat.toFixed(2)}°S, ${latlng.lng.toFixed(2)}°O)`,
            'Argentina': () => `Ubicación (${latlng.lat.toFixed(2)}°S, ${latlng.lng.toFixed(2)}°O)`,
            'Chile': () => `Ubicación (${latlng.lat.toFixed(2)}°S, ${latlng.lng.toFixed(2)}°O)`,
            
            // Default for other countries
            'default': () => `Location (${latlng.lat.toFixed(2)}, ${latlng.lng.toFixed(2)})`
        };

        const getLocalName = countryLocalFormats[country] || countryLocalFormats.default;
        return getLocalName();
    }

    generateLocalNamesByCoordinates(latlng) {
        const lat = latlng.lat;
        const lng = latlng.lng;
        
        // Determine region based on coordinates
        if (lat >= 24 && lat <= 50 && lng >= -125 && lng <= -65) {
            // North America
            return {
                english: `Location (${lat.toFixed(2)}°N, ${lng.toFixed(2)}°W)`,
                local: `Location (${lat.toFixed(2)}°N, ${lng.toFixed(2)}°W)`,
                country: 'North America'
            };
        } else if (lat >= 35 && lat <= 60 && lng >= -10 && lng <= 40) {
            // Europe
            return {
                english: `Location (${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E)`,
                local: `Localisation (${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E)`,
                country: 'Europe'
            };
        } else if (lat >= 20 && lat <= 50 && lng >= 70 && lng <= 140) {
            // East Asia
            return {
                english: `Location (${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E)`,
                local: `位置 (${lat.toFixed(2)}°北, ${lng.toFixed(2)}°东)`,
                country: 'East Asia'
            };
        } else if (lat >= -35 && lat <= 15 && lng >= -80 && lng <= -35) {
            // South America
            return {
                english: `Location (${lat.toFixed(2)}°S, ${lng.toFixed(2)}°W)`,
                local: `Ubicación (${lat.toFixed(2)}°S, ${lng.toFixed(2)}°O)`,
                country: 'South America'
            };
        } else {
            // Default
            return {
                english: `Location (${lat.toFixed(2)}, ${lng.toFixed(2)})`,
                local: `Location (${lat.toFixed(2)}, ${lng.toFixed(2)})`,
                country: 'Unknown'
            };
        }
    }

    setupEventListeners() {
        // Location selection buttons
        document.getElementById('btnPin').addEventListener('click', () => this.setLocationMode('pin'));
        document.getElementById('btnSearch').addEventListener('click', () => this.setLocationMode('search'));

        // Form submission
        document.getElementById('queryForm').addEventListener('submit', (e) => this.handleFormSubmit(e));

        // Month change event
        document.getElementById('month').addEventListener('change', () => this.populateDays());
        
        // Download buttons
        document.getElementById('downloadCSV').addEventListener('click', () => this.downloadData('csv'));
        document.getElementById('downloadJSON').addEventListener('click', () => this.downloadData('json'));
        
        // Initialize days when page loads
        this.populateDays();
    }

    setLocationMode(mode) {
        // Update button states
        document.querySelectorAll('.btn-group .btn').forEach(btn => {
            btn.classList.remove('active');
        });
        event.target.classList.add('active');

        // Show/hide search section
        const searchSection = document.getElementById('searchSection');
        if (mode === 'search') {
            searchSection.style.display = 'block';
        } else {
            searchSection.style.display = 'none';
        }
    }

    populateDays() {
        const monthSelect = document.getElementById('month');
        const daySelect = document.getElementById('day');
        const month = parseInt(monthSelect.value);
        
        while (daySelect.options.length > 1) {
            daySelect.remove(1);
        }
        
        if (!month || isNaN(month) || month < 1 || month > 12) {
            return;
        }
        
        const daysInMonth = new Date(2023, month, 0).getDate();
        
        for (let day = 1; day <= daysInMonth; day++) {
            const option = document.createElement('option');
            option.value = day;
            option.textContent = day;
            daySelect.appendChild(option);
        }
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        
        if (!this.validateForm()) {
            return;
        }

        this.showLoading(true);
        
        try {
            const formData = this.getFormData();
            console.log("📡 Sending request to backend:", formData);
            
            const results = await this.fetchWeatherData(formData);
            this.currentResults = { formData, results };
            this.displayResults(results);
        } catch (error) {
            console.error('Error fetching weather data:', error);
            alert('Error: ' + error.message);
        } finally {
            this.showLoading(false);
        }
    }

    validateForm() {
        if (!this.selectedLatLng) {
            alert('Please select a location on the map');
            return false;
        }

        const month = document.getElementById('month').value;
        const day = document.getElementById('day').value;
        if (!month || !day) {
            alert('Please select both month and day');
            return false;
        }

        const checkedConditions = document.querySelectorAll('input[type="checkbox"]:checked');
        if (checkedConditions.length === 0) {
            alert('Please select at least one weather condition to analyze');
            return false;
        }

        return true;
    }

    getFormData() {
        const conditions = Array.from(document.querySelectorAll('input[type="checkbox"]:checked'))
            .map(checkbox => checkbox.value);

        return {
            latitude: this.selectedLatLng.lat,
            longitude: this.selectedLatLng.lng,
            month: parseInt(document.getElementById('month').value),
            day: parseInt(document.getElementById('day').value),
            conditions: conditions,
            startYear: parseInt(document.getElementById('startYear').value) || 2000,
            endYear: parseInt(document.getElementById('endYear').value) || 2023
        };
    }

    async fetchWeatherData(formData) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);
        
        try {
            const response = await fetch('http://localhost:5000/api/weather-probability', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formData),
                signal: controller.signal
            });

            clearTimeout(timeoutId);
            
            if (!response.ok) {
                throw new Error(`Server returned ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();
            return data;
            
        } catch (error) {
            clearTimeout(timeoutId);
            if (error.name === 'AbortError') {
                throw new Error('Request timeout - backend is not responding');
            }
            throw error;
        }
    }

    displayResults(results) {
        this.displaySummary(results.summary);
        this.displayCharts(results.analysis);
        this.displayLocationInfo(results.location_info);
        this.displayFuturePredictions(results.future_predictions);
        
        document.getElementById('resultsCard').classList.remove('d-none');
        document.getElementById('placeholderText').classList.add('d-none');
        document.getElementById('chartsContainer').classList.remove('d-none');
        document.getElementById('futurePredictionsContainer').classList.remove('d-none');
        document.getElementById('futurePlaceholder').classList.add('d-none');
    }

    displayLocationInfo(locationInfo) {
        const resultsSummary = document.getElementById('resultsSummary');
        
        const existingHeader = resultsSummary.querySelector('.location-header');
        if (existingHeader) {
            existingHeader.remove();
        }
        
        const locationHeader = document.createElement('div');
        locationHeader.className = 'location-header card mb-3 bg-light';
        locationHeader.innerHTML = `
            <div class="card-body py-2">
                <div class="d-flex justify-content-between align-items-center">
                    <span class="fw-bold">📍 Analysis for: ${locationInfo.region}</span>
                    <small class="text-muted">${locationInfo.latitude.toFixed(4)}, ${locationInfo.longitude.toFixed(4)}</small>
                </div>
            </div>
        `;
        
        resultsSummary.insertBefore(locationHeader, resultsSummary.firstChild);
    }

    displaySummary(summary) {
        const container = document.getElementById('resultsSummary');
        
        const locationHeader = container.querySelector('.location-header');
        container.innerHTML = '';
        if (locationHeader) {
            container.appendChild(locationHeader);
        }

        summary.forEach(item => {
            const probabilityClass = this.getProbabilityClass(item.probability);
            const card = document.createElement('div');
            card.className = 'weather-condition-card card mb-2';
            card.innerHTML = `
                <div class="card-body py-2">
                    <div class="d-flex justify-content-between align-items-center">
                        <span class="fw-bold">${this.formatConditionName(item.condition)}</span>
                        <span class="badge ${probabilityClass} probability-badge">
                            ${item.probability}% probability
                        </span>
                    </div>
                    <small class="text-muted">${item.description}</small>
                </div>
            `;
            container.appendChild(card);
        });
    }

    displayCharts(analysis) {
        this.currentCharts.forEach(chart => chart.destroy());
        this.currentCharts = [];

        const container = document.getElementById('chartsContainer');
        container.innerHTML = '';

        if (analysis.length === 0) {
            container.innerHTML = '<div class="text-center text-muted p-4"><h6>No analysis data available</h6></div>';
            return;
        }

        analysis.forEach((conditionData, index) => {
            const chartCard = document.createElement('div');
            chartCard.className = 'col-md-6 mb-4';
            chartCard.innerHTML = `
                <div class="card">
                    <div class="card-header">
                        <h6 class="mb-0">${this.formatConditionName(conditionData.condition)} - Historical Trends</h6>
                    </div>
                    <div class="card-body">
                        <div class="chart-container">
                            <canvas id="chart-${index}"></canvas>
                        </div>
                    </div>
                </div>
            `;
            container.appendChild(chartCard);

            const ctx = document.getElementById(`chart-${index}`).getContext('2d');
            const chart = this.createChart(ctx, conditionData);
            this.currentCharts.push(chart);
        });
    }

    displayFuturePredictions(predictions) {
        const container = document.getElementById('futurePredictions');
        container.innerHTML = '';

        if (!predictions || predictions.length === 0) {
            container.innerHTML = '<div class="text-center text-muted p-4"><h6>No forecast data available</h6></div>';
            return;
        }

        const nasaInfo = document.createElement('div');
        nasaInfo.className = 'alert alert-info mb-3';
        nasaInfo.innerHTML = `
            <strong>🌍 NASA Satellite Data</strong><br>
            <small>5-day forecast simulated using NASA MODIS (temperature), GPM (precipitation), and AIRS (humidity) satellite data</small>
        `;
        container.appendChild(nasaInfo);

        predictions.forEach(prediction => {
            const predictionCard = document.createElement('div');
            predictionCard.className = 'col-md prediction-card';
            predictionCard.innerHTML = `
                <div class="card h-100 text-center">
                    <div class="card-header bg-primary text-white">
                        <strong>${prediction.day_name}</strong><br>
                        <small>${prediction.date}</small>
                    </div>
                    <div class="card-body">
                        <div class="display-4 mb-2">${prediction.icon}</div>
                        <h4 class="card-title">${prediction.temperature}°C</h4>
                        <p class="card-text">${prediction.condition}</p>
                        <div class="weather-details">
                            <small class="text-muted d-block">
                                💧 Precipitation: ${prediction.precipitation_chance}%
                            </small>
                            <small class="text-muted d-block">
                                💨 Wind: ${prediction.wind_speed} km/h
                            </small>
                            <small class="text-muted d-block">
                                💦 Humidity: ${prediction.humidity}%
                            </small>
                        </div>
                    </div>
                </div>
            `;
            container.appendChild(predictionCard);
        });
    }

    createChart(ctx, conditionData) {
        return new Chart(ctx, {
            type: 'line',
            data: {
                labels: conditionData.years,
                datasets: [{
                    label: 'Probability (%)',
                    data: conditionData.probabilities,
                    borderColor: '#007bff',
                    backgroundColor: 'rgba(0, 123, 255, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: `Probability Trend (${conditionData.years[0]}-${conditionData.years[conditionData.years.length-1]})`
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return `Probability: ${context.parsed.y}%`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        title: {
                            display: true,
                            text: 'Probability (%)'
                        },
                        ticks: {
                            callback: function(value) {
                                return value + '%';
                            }
                        }
                    },
                    x: {
                        title: {
                            display: true,
                            text: 'Year'
                        }
                    }
                }
            }
        });
    }

    async downloadData(format) {
        if (!this.currentResults) {
            alert('Please analyze weather data first before downloading.');
            return;
        }

        this.showDownloadLoading(true, format);
        
        try {
            const downloadData = {
                ...this.currentResults.formData,
                summary: this.currentResults.results.summary,
                analysis: this.currentResults.results.analysis,
                future_predictions: this.currentResults.results.future_predictions,
                location_info: this.currentResults.results.location_info
            };

            const response = await fetch(`http://localhost:5000/api/download/${format}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(downloadData)
            });

            if (!response.ok) {
                throw new Error(`Download failed: ${response.status}`);
            }

            const result = await response.json();
            
            if (result.error) {
                throw new Error(result.error);
            }

            // Create and download the file
            const blob = new Blob(
                [format === 'csv' ? result.csv_data : JSON.stringify(result.json_data, null, 2)], 
                { type: format === 'csv' ? 'text/csv' : 'application/json' }
            );
            
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = result.filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            
            console.log(`✅ ${format.toUpperCase()} download completed`);
            
        } catch (error) {
            console.error(`Download error:`, error);
            alert(`Download failed: ${error.message}`);
        } finally {
            this.showDownloadLoading(false, format);
        }
    }

    showDownloadLoading(show, format) {
        const csvBtn = document.getElementById('downloadCSV');
        const jsonBtn = document.getElementById('downloadJSON');
        
        if (format === 'csv') {
            csvBtn.disabled = show;
            csvBtn.innerHTML = show ? 
                '<span class="spinner-border spinner-border-sm me-2"></span>Downloading...' : 
                '📥 Download CSV';
        } else {
            jsonBtn.disabled = show;
            jsonBtn.innerHTML = show ? 
                '<span class="spinner-border spinner-border-sm me-2"></span>Downloading...' : 
                '📥 Download JSON';
        }
    }

    getProbabilityClass(probability) {
        if (probability < 20) return 'bg-success';
        if (probability < 50) return 'bg-warning';
        return 'bg-danger';
    }

    formatConditionName(condition) {
        const names = {
            'very_hot': 'Very Hot',
            'very_cold': 'Very Cold', 
            'very_windy': 'Very Windy',
            'very_wet': 'Very Wet',
            'uncomfortable': 'Very Uncomfortable'
        };
        return names[condition] || condition;
    }

    showLoading(show) {
        const spinner = document.getElementById('loadingSpinner');
        const button = document.getElementById('analyzeBtn');
        
        if (!spinner || !button) return;
        
        try {
            if (show) {
                spinner.classList.remove('d-none');
                button.disabled = true;
                button.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Analyzing...';
            } else {
                spinner.classList.add('d-none');
                button.disabled = false;
                button.innerHTML = '🚀 Analyze Weather Probability';
            }
        } catch (error) {
            if (button) {
                button.disabled = false;
                button.innerHTML = '🚀 Analyze Weather Probability';
            }
        }
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    console.log("🚀 NASA Weather App Initializing...");
    new WeatherProbabilityApp();
});

// Emergency reset function
window.resetAppLoading = function() {
    const button = document.getElementById('analyzeBtn');
    const spinner = document.getElementById('loadingSpinner');
    if (button) {
        button.disabled = false;
        button.innerHTML = '🚀 Analyze Weather Probability';
    }
    if (spinner) {
        spinner.classList.add('d-none');
    }
    console.log('🔄 App loading state reset');
};