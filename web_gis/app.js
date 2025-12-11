
// Initialize Map (Jepara)
const map = L.map('map').setView([-6.5694, 110.6950], 15);

// Base Map Layer (OpenStreetMap)
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap contributors'
}).addTo(map);

// Global storage for stats
let stats = {
    facilities: 0,
    roadsLength: 0, // Mock calculation
    landArea: 0,     // Mock calculation
};

// Layer Groups
const layers = {
    boundary: L.layerGroup().addTo(map),
    infrastructure: L.layerGroup().addTo(map),
    poi: L.layerGroup().addTo(map),
    lahan_penduduk: L.layerGroup().addTo(map),
    lahan_kosong: L.layerGroup().addTo(map)
};

// ---------------------------------------------------------
//  INFO TAB LOGIC (New Feature)
// ---------------------------------------------------------
function showFeatureInfo(title, detailsHTML) {
    const container = document.getElementById('feature-info-container');

    // Update Content
    container.innerHTML = `
        <h5 style="margin-top:0; color: #1a4d2e; border-bottom: 2px solid #ccc; padding-bottom: 5px;">${title}</h5>
        <div style="line-height: 1.5;">${detailsHTML}</div>
    `;

    // Switch to Info Tab automatically (if not already active)
    window.switchTab('info-view');
}


// Load Data from Global Variables (data_loader.js)
function loadLayers() {
    try {
        // 1. Boundary
        if (typeof BOUNDARY_DATA !== 'undefined') {
            L.geoJSON(BOUNDARY_DATA, {
                style: { color: "#ff7800", weight: 3, opacity: 0.8, fillOpacity: 0.05 },
                onEachFeature: (feature, layer) => {
                    layer.on('click', () => {
                        showFeatureInfo(
                            feature.properties.NAMOBJ || "Batas Desa",
                            `<b>Luas:</b> ${feature.properties.SHAPE_Area || '-'} <br>
                             <b>Keterangan:</b> ${feature.properties.REMARK || 'Wilayah Administrasi'}`
                        );
                    });
                }
            }).bindPopup("Batas Desa Wonorejo").addTo(layers.boundary);
        }

        // 2. Facilities (from CSV String)
        if (typeof CSV_RAW_DATA !== 'undefined') {
            const rows = CSV_RAW_DATA.split('\n').map(row => row.trim()).filter(row => row);
            stats.facilities = 0;
            rows.slice(1).forEach(row => {
                const cols = row.split(';');
                if (cols.length >= 4) {
                    const name = cols[0];
                    const category = cols[1];
                    const lng = parseFloat(cols[2]); // X
                    const lat = parseFloat(cols[3]); // Y

                    if (!isNaN(lat) && !isNaN(lng)) {
                        const marker = L.marker([lat, lng]).addTo(layers.poi);

                        // Click Event for Info Tab
                        marker.on('click', () => {
                            showFeatureInfo(
                                name,
                                `<b>Kategori:</b> ${category} <br>
                                 <b>Koordinat:</b> ${lat.toFixed(5)}, ${lng.toFixed(5)}`
                            );
                        });

                        // Standard Popup (Optional, keeping it for quick view)
                        marker.bindPopup(`<b>${name}</b><br>${category}`);

                        stats.facilities++;
                    }
                }
            });
        }

        // 3. Infrastructure (Roads GeoJSON)
        if (typeof ROADS_DATA !== 'undefined') {
            L.geoJSON(ROADS_DATA, {
                style: { color: "#3388ff", weight: 3, opacity: 0.8 },
                onEachFeature: (feature, layer) => {
                    const name = feature.properties.nama_jalan || "Jalan Desa";

                    // Click Event
                    layer.on('click', (e) => {
                        L.DomEvent.stopPropagation(e); // Prevent map click
                        showFeatureInfo(
                            name,
                            `<b>Jenis:</b> Infrastruktur Jalan <br>
                             <b>ID Ruas:</b> ${feature.properties.id || '-'}`
                        );
                    });

                    layer.bindPopup(`<b>${name}</b>`);
                }
            }).addTo(layers.infrastructure);
            stats.roadsLength = "12.5";
        }

        // 5. Lahan Penduduk (Residential Land)
        if (typeof LAHAN_PENDUDUK_DATA !== 'undefined') {
            L.geoJSON(LAHAN_PENDUDUK_DATA, {
                style: { color: "#e91e63", weight: 2, fillOpacity: 0.3 },
                onEachFeature: (feature, layer) => {
                    layer.on('click', (e) => {
                        L.DomEvent.stopPropagation(e);
                        showFeatureInfo(
                            "Lahan Penduduk",
                            `<b>Keterangan:</b> ${feature.properties.REMARK || 'Lahan Permukiman'}<br>
                             <b>Luas:</b> ${feature.properties.SHAPE_Area || '-'}`
                        );
                    });
                    layer.bindPopup("<b>Lahan Penduduk</b>");
                }
            }).addTo(layers.lahan_penduduk);
        }

        // 6. Lahan Kosong (Empty Land)
        if (typeof LAHAN_KOSONG_DATA !== 'undefined') {
            L.geoJSON(LAHAN_KOSONG_DATA, {
                style: { color: "#9c27b0", weight: 2, fillOpacity: 0.25 },
                onEachFeature: (feature, layer) => {
                    layer.on('click', (e) => {
                        L.DomEvent.stopPropagation(e);
                        showFeatureInfo(
                            "Lahan Kosong",
                            `<b>Wilayah:</b> ${feature.properties.NAMOBJ || 'Wonorejo'}<br>
                             <b>Luas:</b> ${feature.properties.SHAPE_Area || '-'}`
                        );
                    });
                    layer.bindPopup("<b>Lahan Kosong</b>");
                }
            }).addTo(layers.lahan_kosong);
        }

        updateDashboard();

    } catch (e) {
        console.error("Error loading Data:", e);
    }
}


// Dashboard UI Updates
// Layer Control Interaction
function setupLayerControls() {
    const controls = [
        { id: 'layer-boundary', layer: layers.boundary },
        { id: 'layer-infrastructure', layer: layers.infrastructure },
        { id: 'layer-poi', layer: layers.poi },
        { id: 'layer-land-combined', layer: [layers.lahan_penduduk, layers.lahan_kosong] }
    ];

    controls.forEach(control => {
        const checkbox = document.getElementById(control.id);
        if (checkbox) {
            const targetLayers = Array.isArray(control.layer) ? control.layer : [control.layer];

            // Set initial state
            // If checkbox is checked in HTML, ensure layers are added
            if (checkbox.checked) {
                targetLayers.forEach(l => {
                    if (!map.hasLayer(l)) map.addLayer(l);
                });
            } else {
                targetLayers.forEach(l => {
                    if (map.hasLayer(l)) map.removeLayer(l);
                });
            }

            // Listener
            checkbox.addEventListener('change', (e) => {
                if (e.target.checked) {
                    targetLayers.forEach(l => map.addLayer(l));
                } else {
                    targetLayers.forEach(l => map.removeLayer(l));
                }
            });
        }
    });
}

function updateDashboard() {
    document.getElementById('stat-facilities').innerText = stats.facilities;
    document.getElementById('stat-roads').innerText = stats.roadsLength + " km";
    document.getElementById('stat-land').innerText = stats.landArea + " ha";
}

// Tab Switching Navigation (Global for HTML access)
window.switchTab = function (tabId) {
    // Hide all tab content
    document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));

    // Show target content
    const target = document.getElementById(tabId);
    if (target) {
        target.style.display = 'block';
    }

    // Update button active state
    // Simple logic matching button text or onclick attribute
    const buttons = document.querySelectorAll('.tab-btn');
    buttons.forEach(btn => {
        if (btn.getAttribute('onclick').includes(tabId)) {
            btn.classList.add('active');
        }
    });

    if (tabId === 'map-view') {
        // Reset specific map view if needed
    }
}

// Initialize App
loadLayers();
setupLayerControls();
