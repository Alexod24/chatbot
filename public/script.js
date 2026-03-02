const clientsGrid = document.getElementById('clients-grid');
const qrModal = document.getElementById('qr-modal');
const qrContainer = document.getElementById('qr-container');
const closeBtn = document.querySelector('.close-btn');

/**
 * Cargar todos los clientes desde la API
 */
async function loadClients() {
    try {
        const response = await fetch('/tenants');
        const tenants = await response.json();

        clientsGrid.innerHTML = '';

        if (tenants.length === 0) {
            clientsGrid.innerHTML = '<div class="no-clients">No hay clientes configurados.</div>';
            return;
        }

        tenants.forEach(tenant => {
            const card = createClientCard(tenant);
            clientsGrid.appendChild(card);
        });
    } catch (err) {
        console.error('Error cargando clientes:', err);
        clientsGrid.innerHTML = '<div class="error-state">Error al conectar con el servidor.</div>';
    }
}

const syncModal = document.getElementById('sync-modal');
const closeSyncModal = document.getElementById('close-sync-modal');
const syncForm = document.getElementById('sync-form');
const syncTenantIdInput = document.getElementById('sync-tenant-id');

// Manejar sincronización
syncForm.onsubmit = async (e) => {
    e.preventDefault();
    const tenantId = syncTenantIdInput.value;
    const jsonContent = document.getElementById('sync-json-content').value;

    try {
        let jsonData;
        try {
            jsonData = JSON.parse(jsonContent);
        } catch (e) {
            alert('El JSON no es válido. Revisa el formato.');
            return;
        }

        const response = await fetch(`/tenants/${tenantId}/sync`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(jsonData)
        });

        if (response.ok) {
            alert('¡Sincronización exitosa!');
            syncModal.style.display = 'none';
            syncForm.reset();
            loadClients();
        } else {
            const error = await response.json();
            alert('Error: ' + error.error);
        }
    } catch (err) {
        console.error('Error sincronizando:', err);
    }
};

/**
 * Abrir modal de sincronización
 */
function openSyncModal(tenantId) {
    syncTenantIdInput.value = tenantId;
    syncModal.style.display = 'block';
}

closeSyncModal.onclick = () => syncModal.style.display = 'none';

/**
 * Crear el elemento HTML de la tarjeta de cliente
 */
function createClientCard(tenant) {
    const card = document.createElement('div');
    card.className = 'client-card';
    
    const statusClass = tenant.hasQr ? 'status-disconnected' : 'status-connected';
    const statusText = tenant.hasQr ? 'Esperando QR' : 'Conectado';

    // Extraer personalidad de la config si existe
    const personality = tenant.config?.personalidad || tenant.ai_instructions || 'Sin configuración.';

    card.innerHTML = `
        <div class="card-header">
            <div>
                <h3>${tenant.name}</h3>
                <p style="font-size: 0.8rem; color: #94a3b8;">ID: ${tenant.id.substring(0, 8)}...</p>
            </div>
            <span class="status-badge ${statusClass}">${statusText}</span>
        </div>
        <div class="card-body">
            <p style="font-size: 0.9rem; margin-bottom: 0.5rem;"><strong>Personalidad:</strong></p>
            <p style="font-size: 0.85rem; color: #94a3b8; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                ${personality}
            </p>
        </div>
        <div class="card-actions">
            ${tenant.hasQr ? `<button class="btn-primary" onclick="showQr('${tenant.id}')">Ver QR</button>` : ''}
            <button class="btn-secondary" onclick="openSyncModal('${tenant.id}')">Sincronizar JSON</button>
        </div>
    `;
    return card;
}

/**
 * Mostrar el modal con el QR generado
 */
async function showQr(tenantId) {
    try {
        const response = await fetch(`/qr/${tenantId}`);
        const data = await response.json();

        if (data.qr) {
            qrContainer.innerHTML = '';
            const canvas = document.createElement('canvas');
            qrContainer.appendChild(canvas);
            
            QRCode.toCanvas(canvas, data.qr, { width: 256 }, (error) => {
                if (error) console.error(error);
                qrModal.style.display = 'block';
            });
        } else {
            alert('El QR ya no está disponible o el cliente se conectó.');
        }
    } catch (err) {
        console.error('Error obteniendo QR:', err);
    }
}

// Referencias a elementos
const addClientBtn = document.getElementById('add-client-btn');
const addClientModal = document.getElementById('add-client-modal');
const closeAddModal = document.getElementById('close-add-modal');
const addClientForm = document.getElementById('add-client-form');

// Abrir modal de creación
addClientBtn.onclick = () => addClientModal.style.display = 'block';
closeAddModal.onclick = () => addClientModal.style.display = 'none';

// Manejar creación de cliente
addClientForm.onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById('tenant-name').value;
    const ai_instructions = document.getElementById('tenant-instructions').value;

    try {
        const response = await fetch('/tenants', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, ai_instructions })
        });

        if (response.ok) {
            addClientModal.style.display = 'none';
            addClientForm.reset();
            loadClients();
        } else {
            const error = await response.json();
            alert('Error: ' + error.error);
        }
    } catch (err) {
        console.error('Error creando cliente:', err);
    }
};

// Cerrar modal
closeBtn.onclick = () => qrModal.style.display = 'none';
window.onclick = (event) => {
    if (event.target == qrModal) qrModal.style.display = 'none';
    if (event.target == addClientModal) addClientModal.style.display = 'none';
};

// Cargar al inicio
loadClients();

// Refrescar cada 10 segundos
setInterval(loadClients, 10000);
