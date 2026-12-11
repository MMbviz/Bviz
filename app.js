// Firebase Configuration for Bviz
const firebaseConfig = {
    apiKey: "AIzaSyB-EGb76xU3GK68ZTDE-Mw7nw1iA6uB4DA",
    authDomain: "bviz-1cf84.firebaseapp.com",
    projectId: "bviz-1cf84",
    storageBucket: "bviz-1cf84.firebasestorage.app",
    messagingSenderId: "1076211077079",
    appId: "1:1076211077079:web:bviz"
};

// Firebase inicializálása azonnal az oldal betöltésekor
if (typeof firebase !== 'undefined' && !firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

function escapeHTML(str) {
    if (str === undefined || str === null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

let electricityReadings = [];
let cleaningRecords = [];
let pumpRecords = [];
let dashboardInitialized = false;

let currentVisualTown = "";
let currentVisualStreet = "";
let currentP1State = 0;
let currentP2State = 0;
let webSaveTimeout = null;

// Törzsadatok: eredeti városok és utcák biztonsági másolata
const DEFAULT_STREET_MAP_DATA = {
    "Apaj": ["I. számú Dobó I. u.", "II. számú Dobó I. u. (Játszótér)", "III. számú Tópart u."],
    "Kunszentmiklós": ["Balogh J. utca", "Bartók Béla utca", "Erkel Ferenc utca 16.", "Hevesi köz", "Hunyadi utca", "Kálvin tér", "Kossuth Lajos út", "Kun utca", "Nádas utca", "Óvoda utca", "Rákóczi utca", "Szabadság utca", "Szappanos L. utca", "Széchenyi utca"],
    "Apostag": ["Dunaegyházi út", "Petőfi Sándor utca", "Temető utca", "Víztorony"],
    "Dunavecse": ["Alkony utca", "Bajcsy-Zsilinszky utca", "Fő út", "Hársfa utca", "Külső Körút", "Liszt Ferenc tér", "Petőfi Sándor utca", "Rákóczi út"],
    "Szabadszállás": ["Honvéd utca", "Alsótemető sor", "Rákóczi tér", "Dózsa György út", "Gyóni Géza utca", "Kölcsey tér", "Szegfű utca", "Bercsényi utca"],
    "Kunadacs": ["József Attila utca", "Kossuth utca", "Kossuth utca 1.", "Szennyvíztelep", "Víztorony"],
    "Szalkszentmárton": ["Alkotmány utca", "Béke utca", "Eperfa utca", "Munkás utca", "Túzok - Zrínyi sarok", "Béke - Arany J. utca", "Tassi út", "Rákóczi - Arany J. utca", "Hősök tere Észak", "Hősök tere Dél", "Bajcsy utca", "József Attila utca", "Kádár utca", "Vasút utca", "Kossuth L. - Bacsó B. utca", "Felszabadulás út"],
    "Tass": ["Egecsei krt. - Jókai utca", "Móra Ferenc - Cserkész utca", "Egecsei krt.", "Munkácsy - Zrínyi utca", "Kossuth krt. - Rákóczi utca", "Rákóczi - Kertész utca", "Telep utca", "Petőfi Sándor utca", "Bajcsy-Zsilinszky utca", "Mátyás király utca"],
    "Kunpeszér": ["Bajcsy-Zsilinszky utca", "Béke utca", "Kossuth utca", "Szennyvíztisztító telep", "Víztorony"]
};

// Biztonságos számkonverzió (üres, null, NaN vagy érvénytelen érték esetén null-t ad vissza)
function parseKwhValue(val) {
    if (val === undefined || val === null || val === '') return null;
    if (typeof val === 'number') {
        return (isNaN(val) || !Number.isFinite(val)) ? null : val;
    }
    const cleanStr = String(val ?? '').trim().replace(/\s+/g, '').replace(',', '.');
    if (cleanStr === '' || cleanStr === '-' || cleanStr === '—' || cleanStr === 'null' || cleanStr === 'undefined') return null;
    const num = parseFloat(cleanStr);
    return (!Number.isFinite(num) || isNaN(num)) ? null : num;
}

const streetMapData = {
    "Apaj": ["I. számú Dobó I. u.", "II. számú Dobó I. u. (Játszótér)", "III. számú Tópart u."],
    "Kunszentmiklós": ["Balogh J. utca", "Bartók Béla utca", "Erkel Ferenc utca 16.", "Hevesi köz", "Hunyadi utca", "Kálvin tér", "Kossuth Lajos út", "Kun utca", "Nádas utca", "Óvoda utca", "Rákóczi utca", "Szabadság utca", "Szappanos L. utca", "Széchenyi utca"],
    "Apostag": ["Dunaegyházi út", "Petőfi Sándor utca", "Temető utca", "Víztorony"],
    "Dunavecse": ["Alkony utca", "Bajcsy-Zsilinszky utca", "Fő út", "Hársfa utca", "Külső Körút", "Liszt Ferenc tér", "Petőfi Sándor utca", "Rákóczi út"],
    "Szabadszállás": ["Honvéd utca", "Alsótemető sor", "Rákóczi tér", "Dózsa György út", "Gyóni Géza utca", "Kölcsey tér", "Szegfű utca", "Bercsényi utca"],
    "Kunadacs": ["József Attila utca", "Kossuth utca", "Kossuth utca 1.", "Szennyvíztelep", "Víztorony"],
    "Szalkszentmárton": ["Alkotmány utca", "Béke utca", "Eperfa utca", "Munkás utca", "Túzok - Zrínyi sarok", "Béke - Arany J. utca", "Tassi út", "Rákóczi - Arany J. utca", "Hősök tere Észak", "Hősök tere Dél", "Bajcsy utca", "József Attila utca", "Kádár utca", "Vasút utca", "Kossuth L. - Bacsó B. utca", "Felszabadulás út"],
    "Tass": ["Egecsei krt. - Jókai utca", "Móra Ferenc - Cserkész utca", "Egecsei krt.", "Munkácsy - Zrínyi utca", "Kossuth krt. - Rákóczi utca", "Rákóczi - Kertész utca", "Telep utca", "Petőfi Sándor utca", "Bajcsy-Zsilinszky utca", "Mátyás király utca"],
    "Kunpeszér": ["Bajcsy-Zsilinszky utca", "Béke utca", "Kossuth utca", "Szennyvíztisztító telep", "Víztorony"]
};

// Törölt átemelők tiltólistája (memória + Firestore perzisztencia)
const deletedStreetsBlacklist = new Set();

// Biztosítja, hogy a streetMapData mindig tartalmazza az összes törzs-települést és -utcát (kivéve a törölt átemelőket)
function ensureStreetMapDataIntegrity() {
    try {
        if (!streetMapData || typeof streetMapData !== 'object') return;
        Object.keys(DEFAULT_STREET_MAP_DATA).forEach(t => {
            const normTown = normalizeStreetName(t);
            if (!streetMapData[t] || !Array.isArray(streetMapData[t])) {
                streetMapData[t] = DEFAULT_STREET_MAP_DATA[t].filter(s => !deletedStreetsBlacklist.has(`${normTown}_${normalizeStreetName(s)}`));
            } else {
                DEFAULT_STREET_MAP_DATA[t].forEach(s => {
                    const normStreet = normalizeStreetName(s);
                    const key = `${normTown}_${normStreet}`;
                    if (!deletedStreetsBlacklist.has(key)) {
                        if (!streetMapData[t].some(existing => normalizeStreetName(existing) === normStreet)) {
                            streetMapData[t].push(s);
                        }
                    }
                });
            }
        });
    } catch (e) {
        console.warn("ensureStreetMapDataIntegrity hiba:", e);
    }
}

// Teljes névből ékezetmentes admin e-mail cím készítése (pl. "Őri Csaba" -> "ori.csaba@bviz.admin")
function formatAdminEmail(inputName) {
    const clean = inputName.trim().toLowerCase();
    if (clean.includes('@')) return clean;
    const normalized = clean
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, '.');
    return `${normalized}@bviz.admin`;
}

// Aktuális belépett vezető nevének lekérése (ékezetmegőrzéssel)
function getLoggedInAdminName() {
    const savedName = sessionStorage.getItem('bviz_logged_in_name') || localStorage.getItem('bviz_logged_in_name');
    if (savedName && savedName.trim().length > 0 && !savedName.includes('@')) {
        return savedName.trim();
    }

    if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
        const user = firebase.auth().currentUser;
        if (user.displayName && user.displayName.trim().length > 0 && !user.displayName.includes('@')) {
            return user.displayName.trim();
        }
        const email = (user.email || '').toLowerCase();
        const prefix = email.split('@')[0];

        if (prefix.includes('mizsei')) return 'Mizsei Márk';
        if (prefix.includes('ori') || prefix.includes('őri')) return 'Őri Csaba';
        if (prefix.includes('gaspar') || prefix.includes('gáspár')) return 'Gáspár János';
        if (prefix.includes('nemeth') || prefix.includes('németh')) return 'Németh Gábor';

        return prefix.split('.').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
    }
    return 'Mizsei Márk';
}

function getLoggedInAdminEmail() {
    if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
        return firebase.auth().currentUser.email || 'admin@bviz.admin';
    }
    return 'admin@bviz.admin';
}

function isAdminUser() {
    if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
        const email = (firebase.auth().currentUser.email || '').trim().toLowerCase();
        if (email) {
            return email.endsWith('@bviz.admin') || email.includes('admin') || email.includes('mizsei') || email === 'mizsei92@freemail.hu';
        }
    }
    const adminEmail = getLoggedInAdminEmail().trim().toLowerCase();
    return adminEmail.endsWith('@bviz.admin') || adminEmail.includes('admin') || adminEmail.includes('mizsei') || adminEmail === 'mizsei92@freemail.hu';
}

function checkWebSession() {
    const loginScreen = document.getElementById('loginScreen');
    const dashboardContainer = document.getElementById('dashboardContainer');

    if (typeof firebase !== 'undefined' && firebase.auth && firebase.firestore) {
        firebase.auth().onAuthStateChanged((user) => {
            if (user && user.email) {
                const userEmail = user.email.trim().toLowerCase();
                firebase.firestore().collection("users").doc(userEmail).get()
                    .then(doc => {
                        if (doc.exists && doc.data().role === 'admin') {
                            const userDisplayEl = document.getElementById('userDisplay');
                            if (userDisplayEl) {
                                userDisplayEl.innerHTML = `Hitelesített Vezetői Hozzáférés: <strong style="color: #80deea; font-size: 15px;">${getLoggedInAdminName()}</strong>`;
                            }
                            if (loginScreen) loginScreen.style.display = 'none';
                            if (dashboardContainer) dashboardContainer.style.display = 'block';
                            initDashboard();
                        } else {
                            console.warn("Nincs admin jogosultság a fiókhoz:", userEmail);
                            firebase.auth().signOut();
                            sessionStorage.clear();
                            localStorage.removeItem('bviz_logged_in_name');
                            if (loginScreen) loginScreen.style.display = 'flex';
                            if (dashboardContainer) dashboardContainer.style.display = 'none';
                        }
                    })
                    .catch(err => {
                        console.warn("Firestore role check error:", err);
                        firebase.auth().signOut();
                        if (loginScreen) loginScreen.style.display = 'flex';
                        if (dashboardContainer) dashboardContainer.style.display = 'none';
                    });
            } else {
                if (loginScreen) loginScreen.style.display = 'flex';
                if (dashboardContainer) dashboardContainer.style.display = 'none';
            }
        });
    } else {
        if (loginScreen) loginScreen.style.display = 'flex';
        if (dashboardContainer) dashboardContainer.style.display = 'none';
    }
}

function normalizeNameToEmailPrefixWeb(name) {
    if (!name) return "";
    let clean = name.trim().toLowerCase();
    if (clean.includes('@')) return clean;
    const unaccented = clean
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    return unaccented.replace(/[^a-z0-9]/g, "");
}

function handleWebLogin(event) {
    if (event) event.preventDefault();
    const userElem = document.getElementById('webUsername');
    const passElem = document.getElementById('webPassword');
    const rawUser = userElem ? userElem.value.trim() : '';
    const passInput = passElem ? passElem.value.trim() : '';
    const loginError = document.getElementById('loginError');

    if (!rawUser || !passInput) {
        if (loginError) {
            loginError.innerText = 'Kérjük add meg a nevedet és a jelszavadat!';
            loginError.style.display = 'block';
        }
        return;
    }

    if (typeof firebase === 'undefined' || !firebase.auth || !firebase.firestore) {
        if (loginError) {
            loginError.innerText = 'Hiba: A Firebase hitelesítés nincs betöltve az oldalon!';
            loginError.style.display = 'block';
        }
        return;
    }

    const auth = firebase.auth();
    const prefixNoDot = normalizeNameToEmailPrefixWeb(rawUser);
    const prefixWithDot = rawUser.trim().toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, '.');

    const candidates = rawUser.includes('@') ? [rawUser] : Array.from(new Set([
        `${prefixNoDot}@bviz.admin`,
        `${prefixWithDot}@bviz.admin`,
        `${prefixNoDot}@bviz.local`,
        `${prefixWithDot}@bviz.local`
    ]));

    console.log("=== BEJELENTKEZÉSI PRÓBÁLKOZÁS ===");
    console.log("Felhasználó bemenet:", `"${rawUser}"`);
    console.log("Tesztelt e-mail kandidátusok:", candidates);

    function tryNextCandidate(index) {
        if (index >= candidates.length) {
            console.error("❌ Minden e-mail kandidátussal meghiúsult a bejelentkezés vagy nincs admin jogosultság.");
            auth.signOut();
            sessionStorage.clear();
            localStorage.removeItem('bviz_logged_in_name');
            if (loginError) {
                loginError.innerText = 'Nincs vezetői jogosultságod a felület eléréséhez.';
                loginError.style.display = 'block';
            }
            return;
        }

        const currentEmail = candidates[index];
        console.log(`[${index + 1}/${candidates.length}] Próbálkozás e-maillel: "${currentEmail}"`);

        auth.signInWithEmailAndPassword(currentEmail, passInput)
            .then((userCredential) => {
                const loggedEmail = (userCredential.user?.email || currentEmail).trim().toLowerCase();
                firebase.firestore().collection("users").doc(loggedEmail).get()
                    .then(doc => {
                        if (doc.exists && doc.data().role === 'admin') {
                            console.log("✔ Sikeres admin hitelesítés!", loggedEmail);
                            if (rawUser && !rawUser.includes('@')) {
                                sessionStorage.setItem('bviz_logged_in_name', rawUser);
                                localStorage.setItem('bviz_logged_in_name', rawUser);
                            }
                            if (loginError) loginError.style.display = 'none';
                            ensureSystemInfoInFirestore();
                        } else {
                            console.warn("❌ A felhasználó nem admin:", loggedEmail);
                            auth.signOut();
                            sessionStorage.clear();
                            localStorage.removeItem('bviz_logged_in_name');
                            if (loginError) {
                                loginError.innerText = 'Nincs vezetői jogosultságod a felület eléréséhez.';
                                loginError.style.display = 'block';
                            }
                            tryNextCandidate(index + 1);
                        }
                    })
                    .catch(() => {
                        auth.signOut();
                        tryNextCandidate(index + 1);
                    });
            })
            .catch((error) => {
                console.warn(`⚠️ Hiba a(z) "${currentEmail}" fiókkal: [${error.code}] ${error.message}`);
                tryNextCandidate(index + 1);
            });
    }

    tryNextCandidate(0);
}

const WEB_VERSION = "10.1";
let cachedWebVersion = WEB_VERSION;

function compareVersions(v1, v2) {
    const p1 = (v1 || '').toString().split('.').map(n => parseInt(n, 10) || 0);
    const p2 = (v2 || '').toString().split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(p1.length, p2.length); i++) {
        const n1 = p1[i] || 0;
        const n2 = p2[i] || 0;
        if (n1 > n2) return 1;
        if (n1 < n2) return -1;
    }
    return 0;
}

function fetchGitHubCommitVersion() {
    try {
        fetch('https://api.github.com/repos/mmbviz/Bviz/commits?per_page=1')
            .then(response => {
                const linkHeader = response.headers.get('Link');
                if (linkHeader) {
                    const match = linkHeader.match(/page=(\d+)>; rel="last"/);
                    if (match && match[1]) {
                        const totalCommits = parseInt(match[1], 10) || 0;
                        const minorVersion = Math.max(0, totalCommits - 41);
                        const ghVersion = `1.${minorVersion}`;
                        if (compareVersions(ghVersion, cachedWebVersion) >= 0) {
                            cachedWebVersion = ghVersion;
                            updateWebAboutVersionUI();
                        }
                    }
                }
                return response.json();
            })
            .then(data => {
                if (Array.isArray(data) && data.length > 0 && data[0].commit && data[0].commit.author) {
                    console.log("Legutóbbi GitHub commit dátuma:", data[0].commit.author.date);
                }
            })
            .catch(err => console.warn("GitHub commit fetch info:", err));
    } catch (e) {
        console.warn("GitHub version fetch exception:", e);
    }
}

function fetchWebVersionFromFirestore() {
    fetchGitHubCommitVersion();
    if (typeof firebase !== 'undefined' && firebase.firestore) {
        try {
            const db = firebase.firestore();
            db.collection("app_config").doc("system").onSnapshot(doc => {
                if (doc.exists) {
                    const data = doc.data();
                    const fsVer = (data.appVersion || data.version || '').toString().trim();
                    if (fsVer && compareVersions(fsVer, cachedWebVersion) > 0) {
                        cachedWebVersion = fsVer;
                        updateWebAboutVersionUI();
                    }
                }
            }, err => console.warn("Firestore system version listener warning:", err));

            db.collection("app_downloads").get().then(snapshot => {
                snapshot.forEach(doc => {
                    const data = doc.data();
                    const fsVer = (data.version || data.appVersion || '').toString().trim();
                    if (fsVer && compareVersions(fsVer, cachedWebVersion) > 0) {
                        cachedWebVersion = fsVer;
                        updateWebAboutVersionUI();
                    }
                });
            }).catch(err => console.warn("App downloads version fetch error:", err));
        } catch (e) {
            console.warn("Firestore version fetch error:", e);
        }
    }
}

let cachedSystemInfo = null;

async function ensureSystemInfoInFirestore() {
    if (typeof firebase === 'undefined' || !firebase.firestore || !firebase.auth || !firebase.auth().currentUser) {
        return;
    }

    try {
        const db = firebase.firestore();
        const docRef = db.collection("settings").doc("system_info");
        const doc = await docRef.get();

        if (!doc.exists) {
            await docRef.set({
                appName: "Belső Munkanapló",
                versionName: "1.0",
                developer: "Mizsei Márk (2026)",
                contactPhone: "+36306915571",
                updatedAt: Date.now()
            }, { merge: true });
            console.log("✔ Initialized settings/system_info in Firestore!");
        }

        fetchSystemInfoFromFirestore();
    } catch (err) {
        console.warn("ensureSystemInfoInFirestore warning:", err);
    }
}

function fetchSystemInfoFromFirestore() {
    if (typeof firebase !== 'undefined' && firebase.firestore) {
        try {
            const db = firebase.firestore();
            db.collection("settings").doc("system_info").onSnapshot((doc) => {
                if (doc.exists) {
                    cachedSystemInfo = doc.data();
                    updateAboutModalDOM();
                }
            }, err => console.warn("system_info listener warning:", err));
        } catch (e) {
            console.warn("fetchSystemInfoFromFirestore error:", e);
        }
    }
}

function updateAboutModalDOM() {
    if (!cachedSystemInfo) return;

    const appNameEl = document.getElementById('aboutAppNameDisplay');
    const versionEl = document.getElementById('aboutVersionDisplay');
    const devEl = document.getElementById('aboutDeveloperDisplay');
    const contactEl = document.getElementById('aboutContactDisplay');
    const contactRowEl = document.getElementById('aboutContactRow');

    if (appNameEl && cachedSystemInfo.appName) {
        appNameEl.textContent = cachedSystemInfo.appName;
    }
    if (versionEl) {
        const ver = cachedSystemInfo.versionName || (typeof cachedWebVersion !== 'undefined' ? cachedWebVersion : '1.0');
        versionEl.textContent = ver;
    }
    if (devEl && cachedSystemInfo.developer) {
        devEl.textContent = cachedSystemInfo.developer;
    }
    if (contactEl && cachedSystemInfo.contactPhone) {
        contactEl.textContent = cachedSystemInfo.contactPhone;
        contactEl.href = `tel:${cachedSystemInfo.contactPhone.replace(/\s+/g, '')}`;
        if (contactRowEl) contactRowEl.style.display = 'flex';
    }
}

function updateWebAboutVersionUI() {
    const verEl = document.getElementById('aboutVersionDisplay');
    if (verEl) {
        verEl.textContent = cachedWebVersion;
    }
}

function openAboutModal() {
    fetchWebVersionFromFirestore();
    fetchSystemInfoFromFirestore();
    updateWebAboutVersionUI();
    updateAboutModalDOM();
    const modal = document.getElementById('aboutModal');
    if (modal) modal.style.display = 'flex';
}

function closeAboutModal() {
    const modal = document.getElementById('aboutModal');
    if (modal) modal.style.display = 'none';
}

function closeAboutModalOnBackdrop(e) {
    if (e && e.target && e.target.id === 'aboutModal') {
        closeAboutModal();
    }
}

function initGlobalBackdropClickListener() {
    document.addEventListener('click', function(e) {
        if (!e || !e.target) return;
        const targetId = e.target.id;
        if (!targetId) return;

        const modalCloseHandlers = {
            'addCustomStreetModal': closeAddCustomStreetModal,
            'deleteCustomStreetModal': closeDeleteCustomStreetModal,
            'editModal': closeEditModal,
            'historyModal': closeHistoryModal,
            'editHistoryRecordModal': closeEditHistoryRecordModal,
            'addHistoryRecordModal': closeAddHistoryRecordModal,
            'addElectricityModal': closeAddElectricityModal,
            'locationCleaningHistoryModal': closeLocationCleaningHistoryModal,
            'cleaningEditModal': closeCleaningEditModal,
            'addCleaningModal': closeAddCleaningModal,
            'addPumpModal': closeAddPumpModal,
            'aboutModal': closeAboutModal,
            'transferPumpModal': closeTransferPumpModal,
            'passwordConfirmModal': function() {
                const pwdModal = document.getElementById('passwordConfirmModal');
                if (pwdModal) pwdModal.style.display = 'none';
            }
        };

        if (typeof modalCloseHandlers[targetId] === 'function') {
            modalCloseHandlers[targetId]();
        }
    });
}

function togglePasswordVisibility(inputId, btnId) {
    const targetId = inputId || 'webPassword';
    const buttonId = btnId || 'togglePasswordBtn';
    const passInput = document.getElementById(targetId);
    const toggleBtn = document.getElementById(buttonId);

    if (passInput && toggleBtn) {
        if (passInput.type === 'password') {
            passInput.type = 'text';
            toggleBtn.textContent = 'Elrejt';
        } else {
            passInput.type = 'password';
            toggleBtn.textContent = 'Mutat';
        }
    }
}

function handleWebLogout() {
    if (typeof firebase !== 'undefined' && firebase.auth) {
        firebase.auth().signOut().then(() => {
            dashboardInitialized = false;
            window.location.reload();
        });
    }
}

let currentTabName = 'electricity';

function switchWebTab(tabName) {
    if (tabName) currentTabName = tabName;
    const tabElec = document.getElementById('webTabElectricity');
    const tabClean = document.getElementById('webTabCleaning');
    const tabPump = document.getElementById('webTabPump');
    const tabWarehouse = document.getElementById('webTabPumpWarehouse');
    const secElec = document.getElementById('electricitySection');
    const secClean = document.getElementById('cleaningSection');
    const secPump = document.getElementById('pumpSection');
    const secWarehouse = document.getElementById('pumpWarehouseSection');
    const primaryBtn = document.getElementById('webPrimaryActionButton');
    const rolloverBtn = document.getElementById('webRolloverBtn');
    const haviOsszesito = document.getElementById('havi-osszesito');

    if (tabName === 'cleaning') {
        if (tabElec) tabElec.classList.remove('active');
        if (tabClean) tabClean.classList.add('active');
        if (tabPump) tabPump.classList.remove('active');
        if (tabWarehouse) tabWarehouse.classList.remove('active');
        if (secElec) secElec.style.display = 'none';
        if (secClean) secClean.style.display = 'block';
        if (secPump) secPump.style.display = 'none';
        if (secWarehouse) secWarehouse.style.display = 'none';
        if (rolloverBtn) rolloverBtn.style.display = 'none';
        if (haviOsszesito) haviOsszesito.style.display = 'none';
        if (primaryBtn) {
            primaryBtn.innerHTML = '➕ Új Takarítás';
            primaryBtn.title = 'Új átemelő-takarítási esemény rögzítése a vezetői felületről.';
            primaryBtn.onclick = openAddCleaningModal;
            primaryBtn.style.display = 'inline-flex';
        }
        renderCleaningTable();
    } else if (tabName === 'pump' || tabName === 'pump_warehouse') {
        if (tabElec) tabElec.classList.remove('active');
        if (tabClean) tabClean.classList.remove('active');
        if (tabPump) tabPump.classList.add('active');
        if (tabWarehouse) tabWarehouse.classList.remove('active');
        if (secElec) secElec.style.display = 'none';
        if (secClean) secClean.style.display = 'none';
        if (secPump) secPump.style.display = 'block';
        if (secWarehouse) secWarehouse.style.display = 'none';
        if (rolloverBtn) rolloverBtn.style.display = 'none';
        if (haviOsszesito) haviOsszesito.style.display = 'none';
        if (primaryBtn) {
            primaryBtn.style.display = 'none';
        }
        if (tabName === 'pump_warehouse') {
            switchPumpSubTab('warehouse');
        } else {
            switchPumpSubTab(currentPumpSubTab || 'operational');
        }
    } else {
        if (tabElec) tabElec.classList.add('active');
        if (tabClean) tabClean.classList.remove('active');
        if (tabPump) tabPump.classList.remove('active');
        if (tabWarehouse) tabWarehouse.classList.remove('active');
        if (secElec) secElec.style.display = 'block';
        if (secClean) secClean.style.display = 'none';
        if (secPump) secPump.style.display = 'none';
        if (secWarehouse) secWarehouse.style.display = 'none';
        if (rolloverBtn) rolloverBtn.style.display = 'inline-flex';
        if (haviOsszesito) haviOsszesito.style.display = 'inline-flex';
        if (primaryBtn) {
            primaryBtn.style.display = 'none';
        }
        renderTable();
    }
}

function getTodayDateString() {
    let dStr = new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '. ');
    if (dStr && !dStr.endsWith('.')) dStr += '.';
    return dStr;
}

function openEditModal(docId) {
    let item = electricityReadings.find(r => r.id === docId);
    let town = 'Apaj';
    let street = 'Helyszín';

    if (item) {
        town = item.settlementName;
        street = item.meterName;
    } else if (docId.startsWith('elec_')) {
        const parts = docId.split('_');
        town = (parts[1] || 'Apaj').replace(/_/g, ' ');
        street = (parts.slice(2).join(' ') || 'Helyszín').replace(/_/g, ' ');
    }

    const normTown = normalizeStreetName(town);
    const normStreet = normalizeStreetName(street);

    const sameMeterReadings = electricityReadings.filter(r =>
        normalizeStreetName(r.settlementName) === normTown &&
        normalizeStreetName(r.meterName) === normStreet
    ).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    const fixedDocId = `elec_${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
    const primaryReading = sameMeterReadings.find(r => r.id === fixedDocId || !r.id.startsWith("hist_")) || sameMeterReadings[0] || null;

    let currKwhValue = '';
    if (primaryReading && primaryReading.dayKwh > 0) {
        currKwhValue = Math.round(primaryReading.dayKwh);
    }

    let prevKwhValue = '';
    if (primaryReading && primaryReading.prevDayKwh && primaryReading.prevDayKwh > 0) {
        prevKwhValue = Math.round(primaryReading.prevDayKwh);
    }

    document.getElementById('editReadingId').value = primaryReading ? primaryReading.id : fixedDocId;
    document.getElementById('editOriginalSettlement').value = town;
    document.getElementById('editOriginalMeterName').value = street;
    document.getElementById('editSettlement').value = (town || 'Apaj').replace(/_/g, ' ');
    document.getElementById('editMeterName').value = (street || 'Helyszín').replace(/_/g, ' ');
    document.getElementById('editPrevDayKwh').value = prevKwhValue;
    document.getElementById('editDayKwh').value = currKwhValue;
    document.getElementById('editDateString').value = (primaryReading ? primaryReading.dateString : '') || new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '. ');
    document.getElementById('editUserName').value = (primaryReading ? (primaryReading.userName || primaryReading.recorderName || primaryReading.recordedBy || primaryReading.user || primaryReading.rogzito || resolveDisplayName(primaryReading.userName, primaryReading.userEmail)) : '') || getLoggedInAdminName();
    const noteElem = document.getElementById('editReadingNote');
    if (noteElem) noteElem.value = (primaryReading ? primaryReading.note : '') || '';

    // Render Saved GPS Coordinate display & Delete Button
    const coordKey = `${normTown}_${normStreet}`;
    const savedCoord = streetCoordinatesMap[coordKey];
    const savedCoordEl = document.getElementById('editSavedCoordDisplay');
    const deleteBtnContainer = document.getElementById('editDeleteCoordBtnContainer');

    if (savedCoordEl) {
        if (savedCoord && savedCoord.latitude && savedCoord.longitude) {
            savedCoordEl.innerHTML = `<span style="font-weight: bold;">📍 Lat: ${savedCoord.latitude.toFixed(6)}, Lng: ${savedCoord.longitude.toFixed(6)}</span>`;
            if (deleteBtnContainer) deleteBtnContainer.style.display = isAdminUser() ? 'block' : 'none';
        } else {
            savedCoordEl.innerHTML = `<span>Még nincs GPS koordináta elmentve ehhez az átemelőhöz.</span>`;
            if (deleteBtnContainer) deleteBtnContainer.style.display = 'none';
        }
    }

    // Reset manual input fields
    const latInput = document.getElementById('editLatInput');
    const lngInput = document.getElementById('editLngInput');
    if (latInput) {
        latInput.value = '';
        latInput.disabled = !isAdminUser();
        latInput.readOnly = !isAdminUser();
    }
    if (lngInput) {
        lngInput.value = '';
        lngInput.disabled = !isAdminUser();
        lngInput.readOnly = !isAdminUser();
    }

    const modal = document.getElementById('editModal');
    if (modal) modal.style.display = 'flex';

    // Auto update date if input fields modified and user hasn't manually edited date input
    let isEditDateManuallyModified = false;
    const dateInput = document.getElementById('editDateString');
    if (dateInput) {
        dateInput.oninput = () => { isEditDateManuallyModified = true; };
        dateInput.onchange = () => { isEditDateManuallyModified = true; };
    }

    const updateDateIfAuto = () => {
        if (!isEditDateManuallyModified && dateInput) {
            dateInput.value = getTodayDateString();
        }
    };

    const dayKwhInput = document.getElementById('editDayKwh');
    const prevDayKwhInput = document.getElementById('editPrevDayKwh');
    const noteInput = document.getElementById('editReadingNote');
    if (dayKwhInput) dayKwhInput.oninput = updateDateIfAuto;
    if (prevDayKwhInput) prevDayKwhInput.oninput = updateDateIfAuto;
    if (noteInput) noteInput.oninput = updateDateIfAuto;
}

function deleteStreetCoordinateFromWeb(town, street) {
    if (!isAdminUser()) {
        alert("🔒 Csak adminisztrátorok törölhetnek GPS-koordinátát!");
        return;
    }
    if (!town || !street) {
        town = document.getElementById('editSettlement') ? document.getElementById('editSettlement').value.trim() : '';
        street = document.getElementById('editMeterName') ? document.getElementById('editMeterName').value.trim() : '';
    }

    if (!town || !street) return;

    if (!confirm(`Biztosan törölni szeretnéd a GPS koordinátát ennél az átemelőnél (${town} • ${street})?`)) {
        return;
    }

    const normTown = normalizeStreetName(town);
    const normStreet = normalizeStreetName(street);
    const coordKey = `${normTown}_${normStreet}`;

    // Remove from local memory
    delete streetCoordinatesMap[coordKey];

    // Clear UI inputs & display
    const savedCoordEl = document.getElementById('editSavedCoordDisplay');
    if (savedCoordEl) {
        savedCoordEl.innerHTML = `<span>Még nincs GPS koordináta elmentve ehhez az átemelőhöz.</span>`;
    }
    const deleteBtnContainer = document.getElementById('editDeleteCoordBtnContainer');
    if (deleteBtnContainer) {
        deleteBtnContainer.style.display = 'none';
    }
    const latInput = document.getElementById('editLatInput');
    const lngInput = document.getElementById('editLngInput');
    if (latInput) latInput.value = '';
    if (lngInput) lngInput.value = '';

    // Delete from Cloud Firestore street_coordinates collection
    if (typeof firebase !== 'undefined' && firebase.firestore) {
        try {
            const db = firebase.firestore();
            const coordDocId = `elec_${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');

            db.collection("street_coordinates").doc(coordDocId).delete()
                .then(() => console.log("Sikeresen törölve a street_coordinates kollekcióból:", coordDocId))
                .catch(e => console.warn("Firestore street_coordinates delete warning:", e));

            db.collection("street_coordinates")
                .where("settlementName", "==", town)
                .where("streetName", "==", street)
                .get()
                .then(snapshot => {
                    snapshot.forEach(doc => {
                        doc.ref.delete().catch(e => console.warn("Delete coord doc error:", e));
                    });
                }).catch(e => console.warn("Query delete coord error:", e));

        } catch (e) {
            console.error("Firestore deleteStreetCoordinate error:", e);
        }
    }

    renderTable();
    alert(`GPS koordináta törölve (${town} • ${street})!`);
}

function closeEditModal() {
    const modal = document.getElementById('editModal');
    if (modal) modal.style.display = 'none';
}

async function saveEditFromWeb() {
    const origSettlement = document.getElementById('editOriginalSettlement') ? document.getElementById('editOriginalSettlement').value.trim() : '';
    const origMeterName = document.getElementById('editOriginalMeterName') ? document.getElementById('editOriginalMeterName').value.trim() : '';
    const settlementName = document.getElementById('editSettlement').value.trim();
    const meterName = document.getElementById('editMeterName').value.trim();
    const dayKwhVal = document.getElementById('editDayKwh').value.trim();
    const prevDayKwhVal = document.getElementById('editPrevDayKwh').value.trim();
    const dateString = document.getElementById('editDateString').value.trim();
    const userName = document.getElementById('editUserName').value.trim() || getLoggedInAdminName();
    const noteText = document.getElementById('editReadingNote') ? document.getElementById('editReadingNote').value.trim() : '';

    const isRenamed = (origMeterName !== '' && normalizeStreetName(origMeterName) !== normalizeStreetName(meterName)) ||
                      (origSettlement !== '' && normalizeStreetName(origSettlement) !== normalizeStreetName(settlementName));

    if (isRenamed) {
        const normOrigTown = normalizeStreetName(origSettlement);
        const normOrigStreet = normalizeStreetName(origMeterName);

        const oldFixedDocId = `elec_${origSettlement}_${origMeterName}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
        const oldGeneralDocId = `${origSettlement}_${origMeterName}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');

        const newFixedDocId = `elec_${settlementName}_${meterName}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
        const newGeneralDocId = `${settlementName}_${meterName}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');

        const db = (typeof firebase !== 'undefined' && firebase.firestore) ? firebase.firestore() : null;

        // ----------------------------------------------------
        // PHASE 1: DEEP COPY & MIGRATE ALL 4 MODULES UNDER NEW NAME
        // ----------------------------------------------------

        // 1. Electricity Readings & History Archive Documents (Villanyórák + hist_...)
        electricityReadings.forEach(r => {
            if (normalizeStreetName(r.settlementName) === normOrigTown && normalizeStreetName(r.meterName) === normOrigStreet) {
                r.settlementName = settlementName;
                r.meterName = meterName;
                if (r.id === oldFixedDocId) {
                    r.id = newFixedDocId;
                } else if (r.id.startsWith("hist_")) {
                    const tsSuffix = r.id.substring(r.id.lastIndexOf("_"));
                    r.id = `hist_${settlementName}_${meterName}${tsSuffix}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
                }
            }
        });

        if (db) {
            try {
                // Fetch ALL electricity_readings docs (both primary active elec_ and archived hist_...) for this settlement and street
                const elecQuerySnap = await db.collection("electricity_readings").get();
                for (const doc of elecQuerySnap.docs) {
                    const data = doc.data();
                    const docId = doc.id;
                    const isMatch = (normalizeStreetName(data.settlementName) === normOrigTown && normalizeStreetName(data.meterName) === normOrigStreet) ||
                                    docId.startsWith(`hist_${origSettlement}_${origMeterName}`.replace(/\s+/g, '_').replace(/\./g, '_')) ||
                                    docId === oldFixedDocId;

                    if (isMatch) {
                        const newElecData = JSON.parse(JSON.stringify(data));
                        newElecData.settlementName = settlementName;
                        newElecData.meterName = meterName;
                        newElecData.telepules = settlementName;
                        newElecData.utca = meterName;

                        let targetDocId = docId;
                        if (docId === oldFixedDocId) {
                            targetDocId = newFixedDocId;
                        } else if (docId.startsWith("hist_")) {
                            const tsSuffix = docId.substring(docId.lastIndexOf("_"));
                            targetDocId = `hist_${settlementName}_${meterName}${tsSuffix}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
                        }

                        await db.collection("electricity_readings").doc(targetDocId).set(newElecData, { merge: true });
                        if (targetDocId !== docId) {
                            await db.collection("electricity_readings").doc(docId).delete().catch(() => {});
                        }
                    }
                }
            } catch (e) {
                console.warn("Electricity readings & history migration warning:", e);
            }

            try {
                const readingsQuerySnap = await db.collection("readings").get();
                for (const doc of readingsQuerySnap.docs) {
                    const data = doc.data();
                    const isMatch = normalizeStreetName(data.settlementName || data.plantName) === normOrigTown &&
                                    normalizeStreetName(data.meterName || data.streetName) === normOrigStreet;
                    if (isMatch) {
                        await doc.ref.update({
                            settlementName: settlementName,
                            plantName: settlementName,
                            meterName: meterName,
                            streetName: meterName,
                            telepules: settlementName,
                            utca: meterName
                        });
                    }
                }
            } catch (e) {
                console.warn("Readings collection migration warning:", e);
            }
        }

        // 2. Cleaning Records & History (Takarítás)
        for (let i = 0; i < cleaningRecords.length; i++) {
            const r = cleaningRecords[i];
            if (normalizeStreetName(r.settlementName) === normOrigTown && normalizeStreetName(r.streetName) === normOrigStreet) {
                r.settlementName = settlementName;
                r.streetName = meterName;
            }
        }

        if (db) {
            try {
                const cleanQuerySnap = await db.collection("cleaning_records").get();
                for (const doc of cleanQuerySnap.docs) {
                    const data = doc.data();
                    if (normalizeStreetName(data.settlementName) === normOrigTown && normalizeStreetName(data.streetName) === normOrigStreet) {
                        await doc.ref.update({
                            settlementName: settlementName,
                            streetName: meterName,
                            telepules: settlementName,
                            utca: meterName
                        });
                    }
                }
            } catch (e) {
                console.warn("Cleaning records history migration warning:", e);
            }
        }

        // 3. Pump Records (Operational Pumps)
        for (let i = 0; i < pumpRecords.length; i++) {
            const r = pumpRecords[i];
            if (normalizeStreetName(r.settlementName) === normOrigTown && normalizeStreetName(r.streetName) === normOrigStreet) {
                r.settlementName = settlementName;
                r.streetName = meterName;
                r.id = newGeneralDocId;
            }
        }

        if (db) {
            try {
                const oldPumpSnap = await db.collection("pump_records").doc(oldGeneralDocId).get();
                if (oldPumpSnap.exists) {
                    const pumpData = JSON.parse(JSON.stringify(oldPumpSnap.data()));
                    pumpData.settlementName = settlementName;
                    pumpData.streetName = meterName;
                    pumpData.telepules = settlementName;
                    pumpData.utca = meterName;
                    pumpData.timestamp = Date.now();
                    await db.collection("pump_records").doc(newGeneralDocId).set(pumpData, { merge: true });
                }
            } catch (e) {
                console.warn("Pump records migration warning:", e);
            }
        }

        // 4. Pump Warehouse (Reserve Pumps)
        for (let i = 0; i < pumpWarehouseRecords.length; i++) {
            const r = pumpWarehouseRecords[i];
            if (normalizeStreetName(r.settlementName) === normOrigTown && normalizeStreetName(r.streetName) === normOrigStreet) {
                r.settlementName = settlementName;
                r.streetName = meterName;
                r.id = newGeneralDocId;
            }
        }

        if (db) {
            try {
                const oldWhSnap = await db.collection("pump_warehouse").doc(oldGeneralDocId).get();
                if (oldWhSnap.exists) {
                    const whData = JSON.parse(JSON.stringify(oldWhSnap.data()));
                    whData.settlementName = settlementName;
                    whData.streetName = meterName;
                    whData.telepules = settlementName;
                    whData.utca = meterName;
                    whData.timestamp = Date.now();
                    await db.collection("pump_warehouse").doc(newGeneralDocId).set(whData, { merge: true });
                }
            } catch (e) {
                console.warn("Pump warehouse migration warning:", e);
            }
        }

        // 5. Custom Streets & Rename Mappings
        if (db) {
            try {
                const renameDocId = `rename_${origSettlement}_${origMeterName}`.replace(/\s+/g, '_').replace(/\./g, '_');
                await db.collection("custom_streets").doc(renameDocId).set({
                    settlementName: settlementName,
                    oldStreetName: origMeterName,
                    newStreetName: meterName,
                    timestamp: Date.now()
                }, { merge: true });

                await db.collection("custom_streets").doc(newGeneralDocId).set({
                    settlementName: settlementName,
                    streetName: meterName,
                    timestamp: Date.now()
                }, { merge: true });
            } catch (e) {
                console.warn("Custom streets rename mapping warning:", e);
            }
        }

        // ----------------------------------------------------
        // PHASE 2: DELETE OLD DOCUMENTS ONLY AFTER SUCCESSFUL MIGRATION
        // ----------------------------------------------------

        if (streetMapData[origSettlement]) {
            const idx = streetMapData[origSettlement].findIndex(s => normalizeStreetName(s) === normOrigStreet);
            if (idx >= 0) {
                streetMapData[origSettlement][idx] = meterName; // In-place replacement at exact position!
            } else if (!streetMapData[origSettlement].includes(meterName)) {
                streetMapData[origSettlement].push(meterName);
            }
        }

        if (db) {
            try {
                await Promise.all([
                    db.collection("electricity_readings").doc(oldFixedDocId).delete().catch(() => {}),
                    db.collection("pump_records").doc(oldGeneralDocId).delete().catch(() => {}),
                    db.collection("pump_warehouse").doc(oldGeneralDocId).delete().catch(() => {}),
                    db.collection("custom_streets").doc(oldGeneralDocId).delete().catch(() => {})
                ]);
                console.log("✔ Old documents successfully deleted after migration:", oldGeneralDocId);
            } catch (e) {
                console.warn("Firestore old doc deletion warning:", e);
            }
        }
    }

    const parsedDay = parseKwhValue(dayKwhVal);
    const dayKwh = (parsedDay !== null && parsedDay > 0) ? parsedDay : 0;
    const parsedPrev = parseKwhValue(prevDayKwhVal);
    const prevDayKwh = (parsedPrev !== null && parsedPrev > 0) ? parsedPrev : null;
    const fixedDocId = `elec_${settlementName}_${meterName}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');

    const searchTownNorm = isRenamed ? normalizeStreetName(origSettlement) : normalizeStreetName(settlementName);
    const searchStreetNorm = isRenamed ? normalizeStreetName(origMeterName) : normalizeStreetName(meterName);

    let idx = electricityReadings.findIndex(r =>
        normalizeStreetName(r.settlementName) === searchTownNorm &&
        normalizeStreetName(r.meterName) === searchStreetNorm
    );
    if (idx < 0) {
        idx = electricityReadings.findIndex(r =>
            normalizeStreetName(r.settlementName) === normalizeStreetName(settlementName) &&
            normalizeStreetName(r.meterName) === normalizeStreetName(meterName)
        );
    }

    const nameToSave = (userName && userName.trim() !== '' && userName !== 'Rendszer') ? userName.trim() : getLoggedInAdminName();
    const payload = {
        settlementName: settlementName,
        meterName: meterName,
        dayKwh: dayKwh,
        dateString: dateString,
        note: noteText,
        userEmail: getLoggedInAdminEmail(),
        timestamp: Date.now()
    };
    if (nameToSave) {
        payload.userName = nameToSave;
        payload.recorderName = nameToSave;
        payload.recordedBy = nameToSave;
        payload.rogzito = nameToSave;
    }

    if (prevDayKwh !== null && prevDayKwh > 0) {
        payload.prevDayKwh = prevDayKwh;
    } else if (typeof firebase !== 'undefined') {
        payload.prevDayKwh = firebase.firestore.FieldValue.delete();
        electricityReadings.forEach(r => {
            if (normalizeStreetName(r.settlementName) === normalizeStreetName(settlementName) &&
                normalizeStreetName(r.meterName) === normalizeStreetName(meterName)) {
                delete r.prevDayKwh;
            }
        });
    }

    if (idx >= 0) {
        electricityReadings[idx].id = fixedDocId;
        electricityReadings[idx].settlementName = settlementName;
        electricityReadings[idx].meterName = meterName;
        electricityReadings[idx].dayKwh = dayKwh;
        if (prevDayKwh !== null && prevDayKwh > 0) {
            electricityReadings[idx].prevDayKwh = prevDayKwh;
        } else {
            delete electricityReadings[idx].prevDayKwh;
        }
        electricityReadings[idx].dateString = dateString;
        electricityReadings[idx].userName = userName;
        electricityReadings[idx].note = noteText;
        electricityReadings[idx].timestamp = Date.now();
    } else {
        const newRecord = {
            id: fixedDocId,
            settlementName: settlementName,
            meterName: meterName,
            dayKwh: dayKwh,
            prevDayKwh: prevDayKwh,
            dateString: dateString,
            userEmail: getLoggedInAdminEmail(),
            userName: userName,
            note: noteText,
            timestamp: Date.now()
        };
        electricityReadings.unshift(newRecord);
    }

    // Deduplicate memory array by normalized key so duplicates NEVER exist (keeping hist_ records intact)
    const seenElecKeys = new Set();
    electricityReadings = electricityReadings.filter(r => {
        if (!r) return false;
        if (r.id && String(r.id).startsWith("hist_")) return true;
        const k = `${normalizeStreetName(r.settlementName)}_${normalizeStreetName(r.meterName)}`;
        if (seenElecKeys.has(k)) return false;
        seenElecKeys.add(k);
        return true;
    });

    // Deduplicate and ensure streetMapData for settlement
    if (!streetMapData[settlementName]) {
        streetMapData[settlementName] = [meterName];
    } else if (!streetMapData[settlementName].includes(meterName)) {
        streetMapData[settlementName].push(meterName);
    }
    streetMapData[settlementName] = [...new Set(streetMapData[settlementName])];
    ensureStreetMapDataIntegrity();

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("electricity_readings").doc(fixedDocId).set(payload, { merge: true })
                .then(() => console.log("Sikeresen frissítve a Firestore-ban:", fixedDocId))
                .catch(e => console.error("Hiba a Firestore frissítésnél:", e));
        } catch (e) {
            console.error("Firebase update error:", e);
        }
    }

    // Save Manual GPS Coordinate if filled with valid numbers
    const latInputVal = document.getElementById('editLatInput') ? document.getElementById('editLatInput').value.trim() : '';
    const lngInputVal = document.getElementById('editLngInput') ? document.getElementById('editLngInput').value.trim() : '';

    if (latInputVal !== '' || lngInputVal !== '') {
        if (!isAdminUser()) {
            alert("🔒 Csak adminisztrátorok rögzíthetnek/módosíthatnak GPS-koordinátát!");
            return;
        }
        const [pLat, pLng] = processManualGpsInput(latInputVal, lngInputVal);
        if (pLat === null || pLng === null || pLat < -90 || pLat > 90 || pLng < -180 || pLng > 180) {
            alert("Érvénytelen GPS koordináta! Szélesség (Lat): -90..90, Hosszúság (Lng): -180..180");
            return;
        }

        const coordDocId = `elec_${settlementName}_${meterName}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
        const coordPayload = {
            settlementName: settlementName,
            streetName: meterName,
            latitude: pLat,
            longitude: pLng,
            timestamp: Date.now(),
            userEmail: getLoggedInAdminEmail(),
            userName: userName
        };

        const coordKey = `${normalizeStreetName(settlementName)}_${normalizeStreetName(meterName)}`;
        streetCoordinatesMap[coordKey] = {
            id: coordDocId,
            settlementName: settlementName,
            streetName: meterName,
            latitude: pLat,
            longitude: pLng,
            timestamp: Date.now()
        };

        if (typeof firebase !== 'undefined' && firebase.firestore) {
            try {
                const db = firebase.firestore();
                db.collection("street_coordinates").doc(coordDocId).set(coordPayload, { merge: true })
                    .then(() => console.log("Sikeresen mentve a street_coordinates kollekcióba:", coordDocId))
                    .catch(e => console.error("Hiba a street_coordinates mentésnél:", e));
            } catch (e) {
                console.error("Firestore street_coordinates save error:", e);
            }
        }
    }

    renderTable();
    renderCleaningTable();
    renderPumpTable();
    closeEditModal();
}

function deleteReadingFromWeb(docId) {
    electricityReadings = electricityReadings.filter(r => r.id !== docId);
    renderTable();

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("electricity_readings").doc(docId).delete()
                .then(() => console.log("Sikeresen törölve a Firestore-ból:", docId))
                .catch(e => console.error("Hiba a Firestore törlésnél:", e));
        } catch (e) {
            console.error("Firebase hiba:", e);
        }
    }
}

function exportToExcel() {
    try {
        ensureStreetMapDataIntegrity();
        const plantFilter = document.getElementById('plantFilter') ? document.getElementById('plantFilter').value : 'ALL';
        const statusFilter = document.getElementById('electricityStatusFilter') ? document.getElementById('electricityStatusFilter').value : 'ALL';
        const searchQuery = document.getElementById('electricitySearch') ? String(document.getElementById('electricitySearch').value ?? '').trim().toLowerCase() : '';

        const townsToInclude = (plantFilter === 'ALL' ? Object.keys(streetMapData) : [plantFilter])
            .sort((a, b) => a.localeCompare(b, 'hu'));

        let exportRows = [];

        townsToInclude.forEach(town => {
            const streets = (streetMapData[town] || []).slice().sort((a, b) => a.localeCompare(b, 'hu'));
            streets.forEach(street => {
                try {
                    const normTown = normalizeStreetName(town);
                    const normStreet = normalizeStreetName(street);

                    const fixedDocId = `elec_${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
                    const sameMeterReadings = (electricityReadings || []).filter(r =>
                        normalizeStreetName(r.settlementName) === normTown &&
                        normalizeStreetName(r.meterName) === normStreet
                    ).sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));

                    const primaryReading = sameMeterReadings.find(r => r.id === fixedDocId || !String(r.id ?? '').startsWith("hist_")) || sameMeterReadings[0] || null;

                    let prevKwhNum = null;
                    let currKwhNum = null;
                    let diffVal = null;
                    let diffStatus = 'NONE';
                    let dateStr = '—';
                    let uploaderName = '—';
                    let noteText = '—';

                    if (primaryReading) {
                        dateStr = String(primaryReading.dateString || '—').trim();
                        noteText = String(primaryReading.note || '—').trim();
                        if (primaryReading.userName && String(primaryReading.userName).trim() !== '') {
                            uploaderName = String(primaryReading.userName).trim();
                        }

                        const parsedPrev = parseKwhValue(primaryReading.prevDayKwh);
                        if (parsedPrev !== null && parsedPrev > 0) {
                            prevKwhNum = Math.round(parsedPrev);
                        }

                        const parsedCurr = parseKwhValue(primaryReading.dayKwh);
                        if (parsedCurr !== null && parsedCurr > 0) {
                            currKwhNum = Math.round(parsedCurr);
                        }

                        if (currKwhNum !== null && prevKwhNum !== null) {
                            diffVal = currKwhNum - prevKwhNum;
                            if (diffVal > 0) diffStatus = 'UP';
                            else if (diffVal < 0) diffStatus = 'DOWN';
                            else diffStatus = 'NONE';
                        }
                    }

                    if (statusFilter === 'UP' && diffStatus !== 'UP') return;
                    if (statusFilter === 'DOWN' && diffStatus !== 'DOWN') return;
                    if (statusFilter === 'NONE' && diffStatus !== 'NONE') return;

                    exportRows.push({
                        town: town,
                        street: street,
                        prevKwhNum: prevKwhNum,
                        currKwhNum: currKwhNum,
                        diffVal: diffVal,
                        dateStr: dateStr,
                        uploaderName: uploaderName,
                        noteText: noteText
                    });
                } catch (rowExportErr) {
                    console.warn("Hiba export sor összeállításánál:", rowExportErr);
                }
            });
        });

        if (searchQuery) {
            exportRows = exportRows.filter(r =>
                String(r.town ?? '').toLowerCase().includes(searchQuery) ||
                String(r.street ?? '').toLowerCase().includes(searchQuery) ||
                (r.prevKwhNum !== null && String(r.prevKwhNum).includes(searchQuery)) ||
                (r.currKwhNum !== null && String(r.currKwhNum).includes(searchQuery)) ||
                String(r.uploaderName ?? '').toLowerCase().includes(searchQuery) ||
                String(r.dateStr ?? '').toLowerCase().includes(searchQuery) ||
                String(r.noteText ?? '').toLowerCase().includes(searchQuery)
            );
        }

        if (exportRows.length === 0) {
            alert("Nincs letölthető villanyóra leolvasási adat a kiválasztott szűréshez!");
            return;
        }

        let csvContent = "\uFEFF";
        csvContent += "Település;Utca;Előző Óraállás (kWh);Óraállás (kWh);Különbség (kWh);Leolvasás Dátuma;Rögzítő Neve;Megjegyzés\n";

        exportRows.forEach(item => {
            const diffDisplay = item.diffVal !== null ? (item.diffVal > 0 ? `+${item.diffVal}` : `${item.diffVal}`) : "—";
            const line = [
                `"${String(item.town ?? '').replace(/"/g, '""')}"`,
                `"${String(item.street ?? '').replace(/"/g, '""')}"`,
                `"${item.prevKwhNum !== null ? item.prevKwhNum : '—'}"`,
                `"${item.currKwhNum !== null ? item.currKwhNum : '—'}"`,
                `"${diffDisplay}"`,
                `"${String(item.dateStr ?? '—').replace(/"/g, '""')}"`,
                `"${String(item.uploaderName || item.userName || item.recorderName || item.recordedBy || item.user || item.rogzito || '—').replace(/"/g, '""')}"`,
                `"${String(item.noteText ?? '—').replace(/"/g, '""')}"`
            ].join(";");
            csvContent += line + "\n";
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        const dateStr = new Date().toISOString().slice(0, 10);
        const fileName = `Villanyora_allasok_${dateStr}.csv`;

        link.setAttribute("href", url);
        link.setAttribute("download", fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (err) {
        console.error("Hiba az exportálás során:", err);
        alert("Hiba történt az exportálás során: " + err.message);
    }
}

function resolveDisplayName(rawName, rawEmail) {
    if (rawName && !rawName.includes("@") && rawName.trim().length > 0 && rawName.trim() !== 'Rendszer') {
        const cleanName = rawName.trim();
        switch (cleanName.toLowerCase()) {
            case 'mizsei mark': return 'Mizsei Márk';
            case 'ori csaba': return 'Őri Csaba';
            case 'gaspar janos': return 'Gáspár János';
            case 'nemeth gabor': return 'Németh Gábor';
            default: return cleanName;
        }
    }

    if (rawEmail) {
        const prefix = rawEmail.split('@')[0].toLowerCase();
        if (prefix.includes('mizsei')) return 'Mizsei Márk';
        if (prefix.includes('ori') || prefix.includes('őri')) return 'Őri Csaba';
        if (prefix.includes('gaspar') || prefix.includes('gáspár')) return 'Gáspár János';
        if (prefix.includes('nemeth') || prefix.includes('németh')) return 'Németh Gábor';
    }

    return '';
}

let cleaningViewMode = 'overview'; // 'overview' (Állapot áttekintő) or 'history' (Teljes előzménynapló)
let currentHistoryLocationKey = null;

let currentElectricityPage = 1;
let currentCleaningPage = 1;
let currentPumpPage = 1;

const TRUCK_SVG_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style="vertical-align: -2px; margin-right: 4px;"><path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9l1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>`;

function getPageNumbers(currentPage, totalPages) {
    if (totalPages <= 7) {
        const pages = [];
        for (let i = 1; i <= totalPages; i++) pages.push(i);
        return pages;
    }
    const pages = [1];
    if (currentPage > 3) {
        pages.push('...');
    }
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) {
        if (!pages.includes(i)) pages.push(i);
    }
    if (currentPage < totalPages - 2) {
        pages.push('...');
    }
    if (!pages.includes(totalPages)) {
        pages.push(totalPages);
    }
    return pages;
}

function buildPaginationControls(containerId, summaryElId, currentPage, totalItems, pageSize, onPageChange, itemLabelPlural = 'bejegyzés') {
    const container = document.getElementById(containerId);
    const summaryEl = document.getElementById(summaryElId);

    const size = parseInt(pageSize, 10) || 25;
    const totalPages = Math.ceil(totalItems / size) || 1;

    let validPage = currentPage;
    if (validPage > totalPages) validPage = totalPages;
    if (validPage < 1) validPage = 1;

    const startIndex = totalItems === 0 ? 0 : (validPage - 1) * size + 1;
    const endIndex = Math.min(validPage * size, totalItems);

    if (summaryEl) {
        if (totalItems === 0) {
            summaryEl.textContent = `Összesen: 0 ${itemLabelPlural}`;
        } else {
            summaryEl.textContent = `Megjelenítve: ${startIndex}–${endIndex} / ${totalItems} ${itemLabelPlural}`;
        }
    }

    if (!container) return { startIndex: totalItems === 0 ? 0 : (validPage - 1) * size, endIndex, validPage };

    container.innerHTML = '';

    if (totalPages <= 1) {
        return { startIndex: totalItems === 0 ? 0 : (validPage - 1) * size, endIndex, validPage };
    }

    // Previous Button
    const prevBtn = document.createElement('button');
    prevBtn.className = 'page-btn';
    prevBtn.innerHTML = '‹ Előző';
    prevBtn.disabled = validPage === 1;
    prevBtn.onclick = () => onPageChange(validPage - 1);
    container.appendChild(prevBtn);

    // Page Number Buttons
    const pageNumbers = getPageNumbers(validPage, totalPages);
    pageNumbers.forEach(p => {
        if (p === '...') {
            const span = document.createElement('span');
            span.className = 'page-ellipsis';
            span.textContent = '...';
            container.appendChild(span);
        } else {
            const pageBtn = document.createElement('button');
            pageBtn.className = 'page-btn' + (p === validPage ? ' active' : '');
            pageBtn.textContent = p;
            pageBtn.onclick = () => onPageChange(p);
            container.appendChild(pageBtn);
        }
    });

    // Next Button
    const nextBtn = document.createElement('button');
    nextBtn.className = 'page-btn';
    nextBtn.innerHTML = 'Következő ›';
    nextBtn.disabled = validPage === totalPages;
    nextBtn.onclick = () => onPageChange(validPage + 1);
    container.appendChild(nextBtn);

    return { startIndex: (validPage - 1) * size, endIndex, validPage };
}



function calculateCleaningDaysAgo(timestamp, dateString) {
    const nowMs = Date.now();
    if (timestamp && timestamp > 0) {
        const diff = nowMs - timestamp;
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        return days < 0 ? 0 : days;
    }
    if (dateString) {
        const clean = dateString.replace(/[^\d]/g, ' ');
        const parts = clean.trim().split(/\s+/);
        if (parts.length >= 3) {
            const y = parseInt(parts[0], 10);
            const m = parseInt(parts[1], 10) - 1;
            const d = parseInt(parts[2], 10);
            const parsed = new Date(y, m, d).getTime();
            if (!isNaN(parsed)) {
                const diff = nowMs - parsed;
                const days = Math.floor(diff / (1000 * 60 * 60 * 24));
                return days < 0 ? 0 : days;
            }
        }
    }
    return 0;
}

function getCleaningStatusBadgeHTML(daysAgo) {
    if (daysAgo === 9999) {
        return `<span class="badge-status badge-overdue">⚠️ Esedékes - Még nincs adat</span>`;
    } else if (daysAgo <= 30) {
        const text = daysAgo === 0 ? 'Rendben - Ma' : `Rendben - ${daysAgo} napja`;
        return `<span class="badge-status badge-ok">✓ ${text}</span>`;
    } else if (daysAgo <= 60) {
        return `<span class="badge-status badge-warning">⚡ Közeleg - ${daysAgo} napja</span>`;
    } else {
        return `<span class="badge-status badge-overdue">⚠️ Esedékes - ${daysAgo} napja</span>`;
    }
}

function openLocationCleaningHistoryModal(groupKey, town, street) {
    currentHistoryLocationKey = groupKey;
    const modal = document.getElementById('locationCleaningHistoryModal');
    const titleEl = document.getElementById('locationCleaningHistoryTitle');
    const subtitleEl = document.getElementById('locationCleaningHistorySubtitle');
    const tbody = document.getElementById('locationCleaningHistoryTableBody');

    if (!modal || !tbody) return;
    tbody.innerHTML = '';

    const parts = groupKey.split('_');
    const displayTown = town || (parts[0] || 'Apaj');
    const displayStreet = street || (parts.slice(1).join(' ') || 'Helyszín');

    const records = cleaningRecords.filter(r => `${normalizeStreetName(r.settlementName)}_${normalizeStreetName(r.streetName)}` === groupKey);
    records.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    if (titleEl) titleEl.innerHTML = `${TRUCK_SVG_ICON} ${displayTown} • ${displayStreet}`;
    if (subtitleEl) subtitleEl.textContent = `Összesen ${records.length} korábbi takarítás rögzítve`;

    if (records.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `<td colspan="4" style="text-align: center; color: #64748b; padding: 20px;">Még nincs rögzített tisztítási előzmény ehhez a helyszínhez.</td>`;
        tbody.appendChild(row);
    } else {
        records.forEach(rec => {
            const row = document.createElement('tr');
            row.style.cursor = 'pointer';
            row.title = 'Duplán kattintva szerkesztheted ezt a korábbi takarítási adatot!';
            row.ondblclick = () => {
                openCleaningEditModal(rec.id);
                closeLocationCleaningHistoryModal();
            };
            row.innerHTML = `
                <td><strong>${escapeHTML(rec.dateString)}</strong></td>
                <td><strong class="uploader-name-cell">${escapeHTML(rec.userName && String(rec.userName).trim() !== '' ? rec.userName : (rec.recorderName || rec.recordedBy || rec.user || rec.rogzito || '-'))}</strong></td>
                <td>${escapeHTML(rec.note || '-')}</td>
                <td style="text-align: center; white-space: nowrap;">
                    <button onclick="event.stopPropagation(); deleteCleaningRecordFromWeb('${rec.id}'); closeLocationCleaningHistoryModal();" class="btn-icon-delete" title="Törlés">🗑</button>
                </td>
            `;
            tbody.appendChild(row);
        });
    }

    modal.style.display = 'flex';
}

function closeLocationCleaningHistoryModal() {
    const modal = document.getElementById('locationCleaningHistoryModal');
    if (modal) modal.style.display = 'none';
}

function renderCleaningTable() {
    const tbody = document.getElementById('cleaningTableBody');
    const plantFilter = document.getElementById('cleaningPlantFilter') ? document.getElementById('cleaningPlantFilter').value : 'ALL';
    const statusFilter = selectedCleaningStatusValue || 'ALL';
    const searchQuery = document.getElementById('cleaningSearch') ? document.getElementById('cleaningSearch').value.trim().toLowerCase() : '';
    const pageSizeVal = document.getElementById('cleaningPageSize') ? document.getElementById('cleaningPageSize').value : '25';

    if (!tbody) return;
    tbody.innerHTML = '';

    const allGroupedLocations = [];
    const towns = Object.keys(streetMapData);

    towns.forEach(town => {
        const streets = streetMapData[town] || [];
        const normTown = normalizeStreetName(town);

        streets.forEach(street => {
            const normStreet = normalizeStreetName(street);
            const key = `${normTown}_${normStreet}`;

            // Find all matching cleaning records for this town and street
            const matchingRecords = cleaningRecords.filter(r =>
                normalizeStreetName(r.settlementName) === normTown &&
                normalizeStreetName(r.streetName) === normStreet
            ).sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));

            if (matchingRecords.length > 0) {
                const latest = matchingRecords[0];
                const daysAgo = calculateCleaningDaysAgo(latest.timestamp, latest.dateString);
                let status = 'OK';
                if (daysAgo > 60) status = 'OVERDUE';
                else if (daysAgo >= 31) status = 'WARNING';

                allGroupedLocations.push({
                    key: key,
                    settlementName: town,
                    streetName: street,
                    latestRecord: latest,
                    daysAgo: daysAgo,
                    status: status,
                    historyRecords: matchingRecords
                });
            } else {
                // Street has no cleaning record yet
                allGroupedLocations.push({
                    key: key,
                    settlementName: town,
                    streetName: street,
                    latestRecord: {
                        id: '',
                        settlementName: town,
                        streetName: street,
                        dateString: 'Még nincs adat',
                        userName: '-',
                        note: '-'
                    },
                    daysAgo: 9999,
                    status: 'OVERDUE',
                    historyRecords: []
                });
            }
        });
    });

    // Update summary stat cards
    const statTotalEl = document.getElementById('statTotalLocations');
    const statOkEl = document.getElementById('statOkLocations');
    const statOverdueEl = document.getElementById('statOverdueLocations');

    if (statTotalEl) statTotalEl.textContent = allGroupedLocations.length;
    if (statOkEl) statOkEl.textContent = allGroupedLocations.filter(loc => loc.status === 'OK').length;
    if (statOverdueEl) statOverdueEl.textContent = allGroupedLocations.filter(loc => loc.status === 'OVERDUE').length;

    // Update table header row based on view mode
    const headerRow = document.getElementById('cleaningTableHeaderRow');
    if (headerRow) {
            headerRow.innerHTML = `
                <th style="width: 14%;">Utolsó Takarítás</th>
                <th style="width: 13%;">Település</th>
                <th style="width: 18%;">Utca / Helyszín</th>
                <th style="width: 15%;">Állapot</th>
                <th style="width: 21%;">Megjegyzés</th>
                <th style="width: 12%;">Rögzítő Neve</th>
                <th style="width: 125px; min-width: 125px; text-align: center;">Műveletek</th>
            `;
    }

    // --- OVERVIEW MODE ---
    let filtered = allGroupedLocations;

        if (plantFilter !== 'ALL') {
            filtered = filtered.filter(loc => normalizeStreetName(loc.settlementName) === normalizeStreetName(plantFilter));
        }

        if (statusFilter !== 'ALL') {
            filtered = filtered.filter(loc => loc.status === statusFilter);
        }

        if (searchQuery) {
            filtered = filtered.filter(loc =>
                (loc.settlementName || '').toLowerCase().includes(searchQuery) ||
                (loc.streetName || '').toLowerCase().includes(searchQuery) ||
                (loc.latestRecord.userName || '').toLowerCase().includes(searchQuery) ||
                (loc.latestRecord.dateString || '').toLowerCase().includes(searchQuery) ||
                (loc.latestRecord.note || '').toLowerCase().includes(searchQuery)
            );
        }

        // Stable town and street order so streets NEVER jump to another page when a new cleaning is added
        const totalCount = filtered.length;
        const { startIndex, endIndex, validPage } = buildPaginationControls(
            'cleaningPaginationControls',
            'cleaningSummaryCount',
            currentCleaningPage,
            totalCount,
            pageSizeVal,
            (newPage) => {
                currentCleaningPage = newPage;
                renderCleaningTable();
            },
            'átemelő helyszín'
        );
        currentCleaningPage = validPage;

        const displayList = filtered.slice(startIndex, endIndex);

        if (displayList.length === 0) {
            const row = document.createElement('tr');
            row.innerHTML = `<td colspan="7" style="text-align: center; color: #64748b; padding: 24px; font-size: 14px;">Nincs a szűrésnek megfelelő takarítási adat.</td>`;
            tbody.appendChild(row);
            return;
        }

        displayList.forEach(loc => {
            const row = document.createElement('tr');
            row.style.cursor = 'pointer';
            row.title = 'Dupla kattintással szerkesztheted az adatokat | Nyomvatartással húzhatod fel-le a sorrend megváltoztatásához!';
            row.onclick = (e) => {
                if (e.target.tagName !== 'BUTTON' && !e.target.closest('button')) {
                    openLocationCleaningHistoryModal(loc.key, loc.settlementName, loc.streetName);
                }
            };
            const escapedTown = (loc.settlementName || '').replace(/'/g, "\\'");
            const escapedStreet = (loc.streetName || '').replace(/'/g, "\\'");
            row.innerHTML = `
                <td><strong>${escapeHTML(loc.latestRecord.dateString)}</strong></td>
                <td><span class="settlement-badge">${escapeHTML(loc.settlementName)}</span></td>
                <td><strong>${escapeHTML(loc.streetName)}</strong></td>
                <td>${getCleaningStatusBadgeHTML(loc.daysAgo)}</td>
                <td>${escapeHTML(loc.latestRecord.note || '-')}</td>
                <td style="white-space: nowrap;"><strong class="uploader-name-cell">${escapeHTML(loc.latestRecord.userName && String(loc.latestRecord.userName).trim() !== '' ? loc.latestRecord.userName : (loc.latestRecord.recorderName || loc.latestRecord.recordedBy || loc.latestRecord.user || loc.latestRecord.rogzito || '-'))}</strong></td>
                <td style="text-align: center; white-space: nowrap; padding: 8px 4px;">
                    <button onclick="openLocationCleaningHistoryModal('${loc.key}', '${escapedTown}', '${escapedStreet}')" class="btn-history-pill" style="min-width: 115px; white-space: nowrap; display: inline-flex; align-items: center; justify-content: center;" title="Előzmények megtekintése">
                        📝 ${loc.historyRecords.length} előzmény
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
    applySavedColumnConfigToTable('bviz_cols_takaritas_allapot');
}

function renderPumpStreetList() {
    const listContainer = document.getElementById('pumpStreetList');
    const plantFilter = document.getElementById('pumpPlantFilter') ? document.getElementById('pumpPlantFilter').value : 'ALL';
    if (!listContainer) return;
    listContainer.innerHTML = '';

    const townsToDisplay = plantFilter === 'ALL' ? Object.keys(streetMapData) : [plantFilter];

    townsToDisplay.forEach(town => {
        const streets = streetMapData[town] || [];
        streets.forEach(street => {
            const existing = pumpRecords.find(r =>
                normalizeStreetName(r.settlementName) === normalizeStreetName(town) &&
                normalizeStreetName(r.streetName) === normalizeStreetName(street)
            );

            const p1Badge = existing ? (existing.pump1State === 1 ? '🟩 Működik' : (existing.pump1State === 2 ? '🟥 Rossz' : '⬜ Nincs')) : '⬜ Nincs';
            const p2Badge = existing ? (existing.pump2State === 1 ? '🟩 Működik' : (existing.pump2State === 2 ? '🟥 Rossz' : '⬜ Nincs')) : '⬜ Nincs';

            const p1Details = existing ? [existing.pump1Type, existing.pump1Serial ? existing.pump1Serial : ''].filter(Boolean).join(' - ') : '';
            const p2Details = existing ? [existing.pump2Type, existing.pump2Serial ? existing.pump2Serial : ''].filter(Boolean).join(' - ') : '';

            const p1Text = `1. Sziv.: <strong>${p1Badge}</strong> ${p1Details ? '<span style="color:#1b5e20;font-size:12px;font-weight:600;">(' + p1Details + ')</span>' : ''}`;
            const p2Text = `2. Sziv.: <strong>${p2Badge}</strong> ${p2Details ? '<span style="color:#1b5e20;font-size:12px;font-weight:600;">(' + p2Details + ')</span>' : ''}`;

            const card = document.createElement('div');
            card.className = 'street-card';
            card.style.cssText = "padding: 12px 20px; border-radius: 14px; display: flex; justify-content: space-between; align-items: center; background: #e8f5e9; border: 2px solid #a5d6a7; cursor: pointer; transition: all 0.2s ease; box-shadow: 0 2px 6px rgba(0,0,0,0.04); flex-wrap: nowrap; gap: 16px;";
            card.onclick = () => openPumpVisualView(town, street);
            card.innerHTML = `
                <div style="display: flex; align-items: center; gap: 14px; flex-shrink: 0;">
                    <span style="background: #ffffff; color: #1b5e20; padding: 4px 10px; border-radius: 6px; font-weight: bold; font-size: 13px; border: 1px solid #c8e6c9;">${town}</span>
                    <h4 style="font-size: 16px; font-weight: bold; color: #222; margin: 0; white-space: nowrap;">${street}</h4>
                </div>

                <div style="display: flex; align-items: center; gap: 24px; font-size: 13px; color: #333; flex-wrap: nowrap; flex-shrink: 0;">
                    <span>${p1Text}</span>
                    <span>${p2Text}</span>
                </div>

                <div style="flex-shrink: 0;">
                    <span style="color: #1b5e20; font-size: 13px; font-weight: bold; white-space: nowrap;">📱 App Nézet & Szerkesztés ➜</span>
                </div>
            `;
            listContainer.appendChild(card);
        });
    });
}

function openPumpVisualView(town, street) {
    const visualContainer = document.getElementById('pumpVisualContainer');
    if (!visualContainer) return;

    currentVisualTown = (town || '').replace(/_/g, ' ');
    currentVisualStreet = (street || '').replace(/_/g, ' ');

    const record = pumpRecords.find(r =>
        normalizeStreetName(r.settlementName) === normalizeStreetName(town) &&
        normalizeStreetName(r.streetName) === normalizeStreetName(street)
    );

    currentP1State = record ? Number(record.pump1State || 0) : 0;
    currentP2State = record ? Number(record.pump2State || 0) : 0;

    const p1Type = record ? (record.pump1Type || '') : '';
    const p1Serial = record ? (record.pump1Serial || '') : '';
    const p1Model = record ? (record.pump1Model || '') : '';
    const p1Impeller = record ? (record.pump1Impeller || '') : '';
    const p1Owner = record ? (record.pump1Owner || '') : '';

    const p2Type = record ? (record.pump2Type || '') : '';
    const p2Serial = record ? (record.pump2Serial || '') : '';
    const p2Model = record ? (record.pump2Model || '') : '';
    const p2Impeller = record ? (record.pump2Impeller || '') : '';
    const p2Owner = record ? (record.pump2Owner || '') : '';

    const pNote = record ? (record.note || '') : '';

    renderVisualCardDOM(p1Type, p1Serial, p1Model, p1Impeller, p1Owner, p2Type, p2Serial, p2Model, p2Impeller, p2Owner, pNote);

    visualContainer.style.display = 'block';
    visualContainer.scrollIntoView({ behavior: 'smooth' });
}

function cycleWebCube(cubeNum) {
    if (cubeNum === 1) {
        currentP1State = (currentP1State + 1) % 3;
    } else {
        currentP2State = (currentP2State + 1) % 3;
    }
    saveCurrentVisualPump(true);
}

function clearWebInput(inputId) {
    const el = document.getElementById(inputId);
    if (el) {
        el.value = '';
        saveCurrentVisualPump(true);
    }
}

function saveCurrentVisualPump(shouldReRender = false) {
    const p1Type = document.getElementById('webP1Type') ? document.getElementById('webP1Type').value : '';
    const p1Serial = document.getElementById('webP1Serial') ? document.getElementById('webP1Serial').value : '';
    const p1Model = document.getElementById('webP1Model') ? document.getElementById('webP1Model').value : '';
    const p1Impeller = document.getElementById('webP1Impeller') ? document.getElementById('webP1Impeller').value : '';
    const p1Owner = document.getElementById('webP1Owner') ? document.getElementById('webP1Owner').value : '';

    const p2Type = document.getElementById('webP2Type') ? document.getElementById('webP2Type').value : '';
    const p2Serial = document.getElementById('webP2Serial') ? document.getElementById('webP2Serial').value : '';
    const p2Model = document.getElementById('webP2Model') ? document.getElementById('webP2Model').value : '';
    const p2Impeller = document.getElementById('webP2Impeller') ? document.getElementById('webP2Impeller').value : '';
    const p2Owner = document.getElementById('webP2Owner') ? document.getElementById('webP2Owner').value : '';

    const pNote = document.getElementById('webPNote') ? document.getElementById('webPNote').value : '';

    if (shouldReRender) {
        renderVisualCardDOM(p1Type, p1Serial, p1Model, p1Impeller, p1Owner, p2Type, p2Serial, p2Model, p2Impeller, p2Owner, pNote);
    }

    const docId = `${currentVisualTown}_${currentVisualStreet.replace(/ /g, "_")}`;
    const altDocId = `${currentVisualTown}_${currentVisualStreet}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
    const normTown = normalizeStreetName(currentVisualTown);
    const normStreet = normalizeStreetName(currentVisualStreet);

    const hasData = (
        currentP1State > 0 || (p1Type && p1Type !== 'Nincs') || p1Serial || p1Model || p1Impeller || p1Owner ||
        currentP2State > 0 || (p2Type && p2Type !== 'Nincs') || p2Serial || p2Model || p2Impeller || p2Owner ||
        pNote
    );

    if (!hasData) {
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            const db = firebase.firestore();
            db.collection("pump_records").doc(docId).delete().catch(() => {});
            if (altDocId !== docId) {
                db.collection("pump_records").doc(altDocId).delete().catch(() => {});
            }
            db.collection("pump_records").where("settlementName", "==", currentVisualTown).get().then(snap => {
                snap.forEach(d => {
                    const st = d.data().streetName || d.data().utca || '';
                    if (normalizeStreetName(st) === normStreet) d.ref.delete().catch(() => {});
                });
            }).catch(() => {});
        }
        const existingIdx = pumpRecords.findIndex(r => r.id === docId || r.id === altDocId || (normalizeStreetName(r.settlementName) === normTown && normalizeStreetName(r.streetName) === normStreet));
        if (existingIdx >= 0) pumpRecords.splice(existingIdx, 1);
        renderPumpTable();
        updateAllHeaderCounters();
        return;
    }

    const dateStr = getTodayDateString();

    const payload = {
        id: docId,
        settlementName: currentVisualTown,
        city: currentVisualTown,
        telepules: currentVisualTown,
        streetName: currentVisualStreet,
        street: currentVisualStreet,
        utca: currentVisualStreet,
        pump1State: currentP1State,
        pump1Type: p1Type,
        pump1Serial: p1Serial,
        pump1Model: p1Model,
        pump1Impeller: p1Impeller,
        pump1Owner: p1Owner,
        pump1RemoveDate: "",
        pump1Pos: 1,
        pump2State: currentP2State,
        pump2Type: p2Type,
        pump2Serial: p2Serial,
        pump2Model: p2Model,
        pump2Impeller: p2Impeller,
        pump2Owner: p2Owner,
        pump2RemoveDate: "",
        pump2Pos: 2,
        note: pNote,
        dateString: dateStr,
        userEmail: getLoggedInAdminEmail(),
        timestamp: Date.now()
    };
    const nameToSave = getLoggedInAdminName();
    if (nameToSave) {
        payload.userName = nameToSave;
        payload.recorderName = nameToSave;
        payload.recordedBy = nameToSave;
        payload.rogzito = nameToSave;
    }

    const existingIdx = pumpRecords.findIndex(r => r.id === docId || r.id === altDocId || (normalizeStreetName(r.settlementName) === normTown && normalizeStreetName(r.streetName) === normStreet));
    if (existingIdx >= 0) {
        pumpRecords[existingIdx] = { ...pumpRecords[existingIdx], ...payload, dateString: dateStr, id: docId };
    } else {
        pumpRecords.unshift({ id: docId, dateString: dateStr, ...payload });
    }
    renderPumpTable();
    updateAllHeaderCounters();

    if (webSaveTimeout) clearTimeout(webSaveTimeout);
    webSaveTimeout = setTimeout(() => {
        if (typeof firebase !== 'undefined') {
            try {
                const db = firebase.firestore();
                db.collection("pump_records").doc(docId).set(payload, { merge: true })
                    .then(() => {
                        console.log("✔ Saved pump record from web to Firestore:", docId);
                        if (altDocId !== docId) {
                            db.collection("pump_records").doc(altDocId).delete().catch(() => {});
                        }
                    })
                    .catch(e => console.error("✖ Firestore save error from web:", e));
            } catch (e) {
                console.error("Firebase update error:", e);
            }
        }
    }, 200);
}

function renderVisualCardDOM(p1Type, p1Serial, p1Model, p1Impeller, p1Owner, p2Type, p2Serial, p2Model, p2Impeller, p2Owner, pNote) {
    const visualContainer = document.getElementById('pumpVisualContainer');
    if (!visualContainer) return;

    const p1ChipBg = currentP1State === 1 ? '#15803d' : (currentP1State === 2 ? '#dc2626' : '#475569');
    const p1ChipText = currentP1State === 1 ? '● Üzemel' : (currentP1State === 2 ? '● Hibás' : 'Nincs szivattyú');
    const p1ChipColor = '#ffffff';

    const p2ChipBg = currentP2State === 1 ? '#15803d' : (currentP2State === 2 ? '#dc2626' : '#475569');
    const p2ChipText = currentP2State === 1 ? '● Üzemel' : (currentP2State === 2 ? '● Hibás' : 'Nincs szivattyú');
    const p2ChipColor = '#ffffff';

    const defaultTowns = ["Apaj", "Kunszentmiklós", "Apostag", "Dunavecse", "Szabadszállás", "Kunadacs", "Szalkszentmárton", "Tass", "Kunpeszér"];
    const allTownOptions = [...new Set([...defaultTowns, ...Object.keys(streetMapData)])].sort();

    const p1OwnerOptionsHTML = ['<option value=""></option>', ...allTownOptions.map(t => `<option value="${t}" ${t === p1Owner ? 'selected' : ''}>${t}</option>`)].join('');
    const p2OwnerOptionsHTML = ['<option value=""></option>', ...allTownOptions.map(t => `<option value="${t}" ${t === p2Owner ? 'selected' : ''}>${t}</option>`)].join('');

    visualContainer.innerHTML = `
        <div class="visual-modal-card" style="border-radius: 16px; box-shadow: 0 8px 24px rgba(0,0,0,0.12); max-width: 600px; margin: 0 auto; overflow: hidden; border: 1px solid #cbd5e1;">
            <div class="visual-modal-header">
                <div>
                    <h3 style="font-size: 20px; font-weight: bold; margin: 0; color: #ffffff;">${currentVisualStreet}</h3>
                    <p style="font-size: 13px; color: #e0f7fa; margin-top: 2px;">${currentVisualTown} • Szivattyú nyilvántartás</p>
                </div>
                <button onclick="try { saveCurrentVisualPump(false); } finally { document.getElementById('pumpVisualContainer').style.display='none'; }" style="background: rgba(255,255,255,0.2); border: none; color: white; padding: 6px 14px; border-radius: 20px; font-weight: bold; cursor: pointer; font-size: 13px;">✕ Bezárás</button>
            </div>

            <div style="padding: 20px;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                    <!-- 1. KOCKA (1. sz. Szivattyú) -->
                    <div class="pump-card-box" style="border-radius: 14px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); text-align: center;">
                        <h4 class="pump-card-title" style="font-size: 15px; font-weight: 600; margin-bottom: 8px;">1. sz. Szivattyú</h4>
                        <div onclick="cycleWebCube(1)" title="Kattints a státusz váltásához!" style="background: ${p1ChipBg}; color: ${p1ChipColor}; padding: 6px 14px; border-radius: 20px; font-weight: bold; font-size: 12px; cursor: pointer; display: inline-block; margin-bottom: 14px; user-select: none;">
                            ${p1ChipText}
                        </div>
                        <div style="text-align: left; margin-bottom: 12px;">
                            <label class="pump-field-label">Fajtája</label>
                            <div style="position: relative;">
                                <input type="text" id="webP1Type" value="${p1Type}" list="pumpTypeOptions" oninput="saveCurrentVisualPump(false)" autocomplete="off" spellcheck="false" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                                ${p1Type ? '<span onclick="clearWebInput(\'webP1Type\')" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8; font-weight: bold; cursor: pointer; font-size: 14px;">✕</span>' : ''}
                            </div>
                        </div>
                        <div style="text-align: left; margin-bottom: 12px;">
                            <label class="pump-field-label">Gyári száma</label>
                            <div style="position: relative;">
                                <input type="text" id="webP1Serial" value="${p1Serial}" oninput="saveCurrentVisualPump(false)" autocomplete="off" spellcheck="false" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                                ${p1Serial ? '<span onclick="clearWebInput(\'webP1Serial\')" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8; font-weight: bold; cursor: pointer; font-size: 14px;">✕</span>' : ''}
                            </div>
                        </div>
                        <div style="text-align: left; margin-bottom: 12px;">
                            <label class="pump-field-label">Típus</label>
                            <div style="position: relative;">
                                <input type="text" id="webP1Model" value="${p1Model}" oninput="saveCurrentVisualPump(false)" autocomplete="off" spellcheck="false" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                                ${p1Model ? '<span onclick="clearWebInput(\'webP1Model\')" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8; font-weight: bold; cursor: pointer; font-size: 14px;">✕</span>' : ''}
                            </div>
                        </div>
                        <div style="text-align: left; margin-bottom: 12px;">
                            <label class="pump-field-label">Járókerék száma</label>
                            <div style="position: relative;">
                                <input type="text" id="webP1Impeller" value="${p1Impeller}" oninput="saveCurrentVisualPump(false)" autocomplete="off" spellcheck="false" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                                ${p1Impeller ? '<span onclick="clearWebInput(\'webP1Impeller\')" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8; font-weight: bold; cursor: pointer; font-size: 14px;">✕</span>' : ''}
                            </div>
                        </div>
                        <div style="text-align: left;">
                            <label class="pump-field-label">Tulajdonos</label>
                            <div style="position: relative;">
                                <input type="text" id="webP1Owner" value="${p1Owner}" list="townOwnerOptions" oninput="saveCurrentVisualPump(false)" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                                ${p1Owner ? '<span onclick="clearWebInput(\'webP1Owner\')" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-size: 14px; font-weight: bold; color: #94a3b8; cursor: pointer; user-select: none;" title="Mező törlése">✕</span>' : ''}
                            </div>
                        </div>
                    </div>

                    <!-- 2. KOCKA (2. sz. Szivattyú) -->
                    <div class="pump-card-box" style="border-radius: 14px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); text-align: center;">
                        <h4 class="pump-card-title" style="font-size: 15px; font-weight: 600; margin-bottom: 8px;">2. sz. Szivattyú</h4>
                        <div onclick="cycleWebCube(2)" title="Kattints a státusz váltásához!" style="background: ${p2ChipBg}; color: ${p2ChipColor}; padding: 6px 14px; border-radius: 20px; font-weight: bold; font-size: 12px; cursor: pointer; display: inline-block; margin-bottom: 14px; user-select: none;">
                            ${p2ChipText}
                        </div>
                        <div style="text-align: left; margin-bottom: 12px;">
                            <label class="pump-field-label">Fajtája</label>
                            <div style="position: relative;">
                                <input type="text" id="webP2Type" value="${p2Type}" list="pumpTypeOptions" oninput="saveCurrentVisualPump(false)" autocomplete="off" spellcheck="false" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                                ${p2Type ? '<span onclick="clearWebInput(\'webP2Type\')" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8; font-weight: bold; cursor: pointer; font-size: 14px;">✕</span>' : ''}
                            </div>
                        </div>
                        <div style="text-align: left; margin-bottom: 12px;">
                            <label class="pump-field-label">Gyári száma</label>
                            <div style="position: relative;">
                                <input type="text" id="webP2Serial" value="${p2Serial}" oninput="saveCurrentVisualPump(false)" autocomplete="off" spellcheck="false" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                                ${p2Serial ? '<span onclick="clearWebInput(\'webP2Serial\')" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8; font-weight: bold; cursor: pointer; font-size: 14px;">✕</span>' : ''}
                            </div>
                        </div>
                        <div style="text-align: left; margin-bottom: 12px;">
                            <label class="pump-field-label">Típus</label>
                            <div style="position: relative;">
                                <input type="text" id="webP2Model" value="${p2Model}" oninput="saveCurrentVisualPump(false)" autocomplete="off" spellcheck="false" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                                ${p2Model ? '<span onclick="clearWebInput(\'webP2Model\')" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8; font-weight: bold; cursor: pointer; font-size: 14px;">✕</span>' : ''}
                            </div>
                        </div>
                        <div style="text-align: left; margin-bottom: 12px;">
                            <label class="pump-field-label">Járókerék száma</label>
                            <div style="position: relative;">
                                <input type="text" id="webP2Impeller" value="${p2Impeller}" oninput="saveCurrentVisualPump(false)" autocomplete="off" spellcheck="false" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                                ${p2Impeller ? '<span onclick="clearWebInput(\'webP2Impeller\')" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8; font-weight: bold; cursor: pointer; font-size: 14px;">✕</span>' : ''}
                            </div>
                        </div>
                        <div style="text-align: left;">
                            <label class="pump-field-label">Tulajdonos</label>
                            <div style="position: relative;">
                                <input type="text" id="webP2Owner" value="${p2Owner}" list="townOwnerOptions" oninput="saveCurrentVisualPump(false)" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                                ${p2Owner ? '<span onclick="clearWebInput(\'webP2Owner\')" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-size: 14px; font-weight: bold; color: #94a3b8; cursor: pointer; user-select: none;" title="Mező törlése">✕</span>' : ''}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 3. KOCKA (Megjegyzés) -->
                <div class="pump-note-box" style="margin-top: 16px; border-radius: 14px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.04);">
                    <label class="pump-card-title" style="display: block; font-size: 13px; font-weight: bold; margin-bottom: 6px;">📝 Megjegyzés / Észrevételek</label>
                    <div style="position: relative;">
                        <textarea id="webPNote" oninput="saveCurrentVisualPump(false)" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box; resize: vertical; min-height: 60px;">${pNote || ''}</textarea>
                        ${pNote ? '<span onclick="clearWebInput(\'webPNote\')" style="position: absolute; right: 10px; top: 12px; color: #94a3b8; font-weight: bold; cursor: pointer; font-size: 14px;">✕</span>' : ''}
                    </div>
                </div>
            </div>
        </div>
    `;
}

function closePumpVisualView() {
    const visualContainer = document.getElementById('pumpVisualContainer');
    if (visualContainer) visualContainer.style.display = 'none';
}

function openCleaningEditModal(docId) {
    const item = cleaningRecords.find(r => r.id === docId);
    if (!item) return;

    const idEl = document.getElementById('editCleaningId');
    const townEl = document.getElementById('editCleaningSettlement');
    const streetEl = document.getElementById('editCleaningStreet');
    const dateEl = document.getElementById('editCleaningDateString');
    const userEl = document.getElementById('editCleaningUserName');
    const noteEl = document.getElementById('editCleaningNote');

    if (idEl) idEl.value = item.id;
    if (townEl) townEl.value = (item.settlementName || 'Apaj').replace(/_/g, ' ');
    if (streetEl) streetEl.value = (item.streetName || 'Helyszín').replace(/_/g, ' ');
    if (dateEl) dateEl.value = item.dateString || '';
    if (userEl) userEl.value = item.userName || getLoggedInAdminName();
    if (noteEl) noteEl.value = item.note || '';

    const modal = document.getElementById('cleaningEditModal');
    if (modal) modal.style.display = 'flex';

    let isCleanDateManuallyModified = false;
    if (dateEl) {
        dateEl.oninput = () => { isCleanDateManuallyModified = true; };
        dateEl.onchange = () => { isCleanDateManuallyModified = true; };
    }

    if (noteEl) {
        noteEl.oninput = () => {
            if (!isCleanDateManuallyModified && dateEl) {
                dateEl.value = getTodayDateString();
            }
        };
    }
}

function closeCleaningEditModal() {
    const modal = document.getElementById('cleaningEditModal');
    if (modal) modal.style.display = 'none';
}

function saveCleaningEditFromWeb() {
    const docId = document.getElementById('editCleaningId') ? document.getElementById('editCleaningId').value : '';
    const settlementName = document.getElementById('editCleaningSettlement') ? document.getElementById('editCleaningSettlement').value.trim() : '';
    const streetName = document.getElementById('editCleaningStreet') ? document.getElementById('editCleaningStreet').value.trim() : '';
    const dateString = document.getElementById('editCleaningDateString') ? document.getElementById('editCleaningDateString').value.trim() : '';
    const userName = document.getElementById('editCleaningUserName') ? document.getElementById('editCleaningUserName').value.trim() : '';
    const note = document.getElementById('editCleaningNote') ? document.getElementById('editCleaningNote').value.trim() : '';

    const idx = cleaningRecords.findIndex(r => r.id === docId);
    if (idx >= 0) {
        cleaningRecords[idx].settlementName = settlementName;
        cleaningRecords[idx].streetName = streetName;
        cleaningRecords[idx].dateString = dateString;
        cleaningRecords[idx].userName = userName;
        cleaningRecords[idx].note = note;
        renderCleaningTable();
    }

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("cleaning_records").doc(docId).update({
                settlementName: settlementName,
                streetName: streetName,
                dateString: dateString,
                userName: userName,
                note: note
            })
            .then(() => console.log("Sikeresen frissítve a Firestore-ban (takarítás):", docId))
            .catch(e => console.error("Hiba a Firestore frissítésnél (takarítás):", e));
        } catch (e) {
            console.error("Firebase update error:", e);
        }
    }

    closeCleaningEditModal();
}

function deleteCleaningRecordFromWeb(docId) {
    cleaningRecords = cleaningRecords.filter(r => r.id !== docId);
    renderCleaningTable();

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("cleaning_records").doc(docId).delete()
                .then(() => console.log("Sikeresen törölve a Firestore-ból:", docId))
                .catch(e => console.error("Hiba a Firestore törlésnél:", e));
        } catch (e) {
            console.error("Firebase hiba:", e);
        }
    }
}

function deletePumpRecordFromWeb(docId) {
    const targetRecord = pumpRecords.find(r => r.id === docId);
    if (targetRecord) {
        const town = targetRecord.settlementName;
        const street = targetRecord.streetName;
        if (streetMapData[town]) {
            streetMapData[town] = streetMapData[town].filter(s => s !== street);
        }
    }

    pumpRecords = pumpRecords.filter(r => r.id !== docId);
    renderPumpTable();

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("pump_records").doc(docId).delete()
                .then(() => console.log("Sikeresen törölve a Firestore-ból (pump_records):", docId))
                .catch(e => console.error("Hiba a Firestore törlésnél:", e));
            db.collection("custom_streets").doc(docId).delete()
                .then(() => console.log("Sikeresen törölve a custom_streets-ből:", docId))
                .catch(e => console.error("Hiba a custom_streets törlésnél:", e));
        } catch (e) {
            console.error("Firebase hiba:", e);
        }
    }
}

function exportCleaningToExcel() {
    const plantFilter = document.getElementById('cleaningPlantFilter') ? document.getElementById('cleaningPlantFilter').value : 'ALL';
    const statusFilter = document.getElementById('cleaningStatusFilter') ? document.getElementById('cleaningStatusFilter').value : 'ALL';

    let filtered = plantFilter === 'ALL' ? cleaningRecords : cleaningRecords.filter(r => normalizeStreetName(r.settlementName) === normalizeStreetName(plantFilter));

    if (statusFilter !== 'ALL') {
        filtered = filtered.filter(r => {
            const days = calculateCleaningDaysAgo(r.timestamp, r.dateString);
            let status = 'OK';
            if (days > 60) status = 'OVERDUE';
            else if (days >= 31) status = 'WARNING';
            return status === statusFilter;
        });
    }

    if (filtered.length === 0) {
        alert("Nincs letölthető takarítási adat!");
        return;
    }

    const sortedDesc = [...filtered].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    let csvContent = "\uFEFF";
    csvContent += "Takarítás Dátuma;Állapot;Város / Település;Utca / Helyszín;Rögzítő Neve;Megjegyzés\n";

    sortedDesc.forEach((item) => {
        const days = calculateCleaningDaysAgo(item.timestamp, item.dateString);
        let statusText = days <= 30 ? `Rendben (${days} napja)` : (days <= 60 ? `Közeleg (${days} napja)` : `Esedékes (${days} napja)`);

        const line = [
            `"${item.dateString}"`,
            `"${statusText}"`,
            `"${item.settlementName || 'Apaj'}"`,
            `"${item.streetName || 'Helyszín'}"`,
            `"${item.userName || item.recorderName || item.recordedBy || item.user || item.rogzito || 'Rendszer'}"`,
            `"${(item.note || '-').replace(/"/g, '""')}"`
        ].join(";");

        csvContent += line + "\n";
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const fileName = `Bviz_Takaritasi_Nyilvantartas_${plantFilter}_${dateStr}.csv`;

    link.setAttribute("href", url);
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

let selectedElectricityStatusValue = 'ALL';
let selectedPumpStatusValue = 'ALL';
let selectedPumpWarehouseStatusValue = 'ALL';
let selectedCleaningStatusValue = 'ALL';

function toggleElectricityStatusDropdown(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('electricityCustomStatusMenu');
    const pumpMenu = document.getElementById('pumpCustomStatusMenu');
    const whMenu = document.getElementById('pumpWhCustomStatusMenu');
    const cleanMenu = document.getElementById('cleaningCustomStatusMenu');
    if (pumpMenu) pumpMenu.style.display = 'none';
    if (whMenu) whMenu.style.display = 'none';
    if (cleanMenu) cleanMenu.style.display = 'none';

    if (menu) {
        menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
    }
}

function selectElectricityStatusOption(val) {
    selectedElectricityStatusValue = val;
    const sel = document.getElementById('electricityStatusFilter');
    if (sel) sel.value = val;
    const selectedSpan = document.getElementById('electricityCustomStatusSelected');
    const menu = document.getElementById('electricityCustomStatusMenu');

    if (selectedSpan) {
        if (val === 'UP') {
            selectedSpan.innerHTML = '<span style="background: #15803d; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">▲ Növekvő</span>';
        } else if (val === 'DOWN') {
            selectedSpan.innerHTML = '<span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">▼ Csökkenő</span>';
        } else if (val === 'NONE') {
            selectedSpan.innerHTML = '<span style="background: #475569; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">— Változatlan</span>';
        } else {
            selectedSpan.innerHTML = '<span style="font-size: 13px; font-weight: 600;">Minden állapot</span>';
        }
    }

    if (menu) menu.style.display = 'none';

    currentElectricityPage = 1;
    renderTable();
}

function toggleCleaningStatusDropdown(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('cleaningCustomStatusMenu');
    const pumpMenu = document.getElementById('pumpCustomStatusMenu');
    const whMenu = document.getElementById('pumpWhCustomStatusMenu');
    const elecMenu = document.getElementById('electricityCustomStatusMenu');
    if (pumpMenu) pumpMenu.style.display = 'none';
    if (whMenu) whMenu.style.display = 'none';
    if (elecMenu) elecMenu.style.display = 'none';

    if (menu) {
        menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
    }
}

function selectCleaningStatusOption(val) {
    selectedCleaningStatusValue = val;
    const selectedSpan = document.getElementById('cleaningCustomStatusSelected');
    const menu = document.getElementById('cleaningCustomStatusMenu');

    if (selectedSpan) {
        if (val === 'OVERDUE') {
            selectedSpan.innerHTML = '<span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block; border: 1px solid #ef4444;">⚠ Esedékes (>60 nap)</span>';
        } else if (val === 'WARNING') {
            selectedSpan.innerHTML = '<span style="background: #d97706; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block; border: 1px solid #f59e0b;">⏳ Közeleg (31-60 nap)</span>';
        } else if (val === 'OK') {
            selectedSpan.innerHTML = '<span style="background: #16a34a; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block; border: 1px solid #22c55e;">✓ Rendben (0-30 nap)</span>';
        } else {
            selectedSpan.innerHTML = '<span style="font-size: 13px; font-weight: 600;">Minden állapot</span>';
        }
    }

    if (menu) menu.style.display = 'none';

    currentCleaningPage = 1;
    renderCleaningTable();
}

function togglePumpStatusDropdown(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('pumpCustomStatusMenu');
    const whMenu = document.getElementById('pumpWhCustomStatusMenu');
    const cleanMenu = document.getElementById('cleaningCustomStatusMenu');
    const elecMenu = document.getElementById('electricityCustomStatusMenu');
    if (whMenu) whMenu.style.display = 'none';
    if (cleanMenu) cleanMenu.style.display = 'none';
    if (elecMenu) elecMenu.style.display = 'none';
    if (menu) {
        menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
    }
}

function selectPumpStatusOption(val) {
    selectedPumpStatusValue = val;
    selectedPumpWarehouseStatusValue = val;
    const selectedSpan = document.getElementById('pumpCustomStatusSelected');
    const menu = document.getElementById('pumpCustomStatusMenu');

    if (selectedSpan) {
        if (currentPumpSubTab === 'warehouse') {
            if (val === 'VAN') {
                selectedSpan.innerHTML = '<span style="background: #15803d; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">● Van</span>';
            } else if (val === 'NINCS') {
                selectedSpan.innerHTML = '<span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">● Nincs</span>';
            } else {
                selectedSpan.innerHTML = '<span style="font-size: 13px; font-weight: 600;">Minden állapot</span>';
            }
        } else if (currentPumpSubTab === 'repair') {
            if (val === '0') {
                selectedSpan.innerHTML = '<span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">● Nincs</span>';
            } else if (val === '1' || val === 'VARA') {
                selectedSpan.innerHTML = '<span style="background: #2e7d32; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">● Javításra vár</span>';
            } else if (val === '2' || val === 'BEKULDVE') {
                selectedSpan.innerHTML = '<span style="background: #f59e0b; color: #0f172a; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">● Javításra beküldve</span>';
            } else {
                selectedSpan.innerHTML = '<span style="font-size: 13px; font-weight: 600;">Minden állapot</span>';
            }
        } else {
            if (val === '1') {
                selectedSpan.innerHTML = '<span style="background: #15803d; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">● Üzemel</span>';
            } else if (val === '2') {
                selectedSpan.innerHTML = '<span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">● Hibás</span>';
            } else if (val === '0') {
                selectedSpan.innerHTML = '<span style="background: #475569; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">Nincs szivattyú</span>';
            } else {
                selectedSpan.innerHTML = '<span style="font-size: 13px; font-weight: 600;">Minden állapot</span>';
            }
        }
    }

    if (menu) menu.style.display = 'none';

    currentPumpPage = 1;
    currentPumpWarehousePage = 1;
    renderActivePumpTabTable();
}

function updatePumpStatusDropdownUI() {
    const menu = document.getElementById('pumpCustomStatusMenu');
    const selectedSpan = document.getElementById('pumpCustomStatusSelected');
    if (!menu) return;

    selectedPumpStatusValue = 'ALL';
    selectedPumpWarehouseStatusValue = 'ALL';

    if (selectedSpan) {
        selectedSpan.innerHTML = '<span style="font-size: 13px; font-weight: 600;">Minden állapot</span>';
    }

    if (currentPumpSubTab === 'warehouse') {
        menu.innerHTML = `
            <div class="custom-dropdown-option" onclick="selectPumpStatusOption('ALL')">
                <span style="font-size: 13px; font-weight: 600;">Minden állapot</span>
            </div>
            <div class="custom-dropdown-option" onclick="selectPumpStatusOption('VAN')">
                <span style="background: #15803d; color: #ffffff; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 12px; display: inline-block;">● Van</span>
            </div>
            <div class="custom-dropdown-option" onclick="selectPumpStatusOption('NINCS')">
                <span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 12px; display: inline-block;">● Nincs</span>
            </div>
        `;
    } else if (currentPumpSubTab === 'repair') {
        menu.innerHTML = `
            <div class="custom-dropdown-option" onclick="selectPumpStatusOption('ALL')">
                <span style="font-size: 13px; font-weight: 600;">Minden állapot</span>
            </div>
            <div class="custom-dropdown-option" onclick="selectPumpStatusOption('0')">
                <span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 12px; display: inline-block;">● Nincs</span>
            </div>
            <div class="custom-dropdown-option" onclick="selectPumpStatusOption('1')">
                <span style="background: #2e7d32; color: #ffffff; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 12px; display: inline-block;">● Javításra vár</span>
            </div>
            <div class="custom-dropdown-option" onclick="selectPumpStatusOption('2')">
                <span style="background: #f59e0b; color: #0f172a; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 12px; display: inline-block;">● Javításra beküldve</span>
            </div>
        `;
    } else {
        menu.innerHTML = `
            <div class="custom-dropdown-option" onclick="selectPumpStatusOption('ALL')">
                <span style="font-size: 13px; font-weight: 600;">Minden állapot</span>
            </div>
            <div class="custom-dropdown-option" onclick="selectPumpStatusOption('1')">
                <span style="background: #15803d; color: #ffffff; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 12px; display: inline-block;">● Üzemel</span>
            </div>
            <div class="custom-dropdown-option" onclick="selectPumpStatusOption('2')">
                <span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 12px; display: inline-block;">● Hibás</span>
            </div>
            <div class="custom-dropdown-option" onclick="selectPumpStatusOption('0')">
                <span style="background: #475569; color: #ffffff; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 12px; display: inline-block;">Nincs szivattyú</span>
            </div>
        `;
    }
}

function togglePumpWhStatusDropdown(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('pumpWhCustomStatusMenu');
    const pumpMenu = document.getElementById('pumpCustomStatusMenu');
    const cleanMenu = document.getElementById('cleaningCustomStatusMenu');
    const elecMenu = document.getElementById('electricityCustomStatusMenu');
    if (pumpMenu) pumpMenu.style.display = 'none';
    if (cleanMenu) cleanMenu.style.display = 'none';
    if (elecMenu) elecMenu.style.display = 'none';
    if (menu) {
        menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
    }
}

function selectPumpWhStatusOption(val) {
    selectedPumpWarehouseStatusValue = val;
    const selectedSpan = document.getElementById('pumpWhCustomStatusSelected');
    const menu = document.getElementById('pumpWhCustomStatusMenu');

    if (selectedSpan) {
        if (val === 'VAN') {
            selectedSpan.innerHTML = '<span style="background: #15803d; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">• Van</span>';
        } else if (val === 'NINCS') {
            selectedSpan.innerHTML = '<span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 3px 10px; border-radius: 20px; font-size: 12px; display: inline-block;">• Nincs</span>';
        } else {
            selectedSpan.innerHTML = '<span style="font-size: 13px; font-weight: 600;">Minden állapot</span>';
        }
    }

    if (menu) menu.style.display = 'none';

    currentPumpWarehousePage = 1;
    renderPumpWarehouseTable();
}

document.addEventListener('click', function(e) {
    const elecDropdown = document.getElementById('electricityCustomStatusDropdown');
    const elecMenu = document.getElementById('electricityCustomStatusMenu');
    if (elecDropdown && elecMenu && !elecDropdown.contains(e.target)) {
        elecMenu.style.display = 'none';
    }

    const pumpDropdown = document.getElementById('pumpCustomStatusDropdown');
    const pumpMenu = document.getElementById('pumpCustomStatusMenu');
    if (pumpDropdown && pumpMenu && !pumpDropdown.contains(e.target)) {
        pumpMenu.style.display = 'none';
    }

    const whDropdown = document.getElementById('pumpWhCustomStatusDropdown');
    const whMenu = document.getElementById('pumpWhCustomStatusMenu');
    if (whDropdown && whMenu && !whDropdown.contains(e.target)) {
        whMenu.style.display = 'none';
    }

    const cleanDropdown = document.getElementById('cleaningCustomStatusDropdown');
    const cleanMenu = document.getElementById('cleaningCustomStatusMenu');
    if (cleanDropdown && cleanMenu && !cleanDropdown.contains(e.target)) {
        cleanMenu.style.display = 'none';
    }
});

function exportPumpToExcel() {
    if (currentPumpSubTab === 'warehouse') {
        exportWarehouseToExcel();
        return;
    }
    if (currentPumpSubTab === 'repair') {
        exportRepairPumpsToExcel();
        return;
    }
    const townsToInclude = Object.keys(streetMapData).sort((a, b) => a.localeCompare(b, 'hu'));
    let csvRows = [];

    townsToInclude.forEach(town => {
        const streets = (streetMapData[town] || []).slice().sort((a, b) => a.localeCompare(b, 'hu'));
        streets.forEach(street => {
            const existing = pumpRecords.find(r =>
                normalizeStreetName(r.settlementName) === normalizeStreetName(town) &&
                normalizeStreetName(r.streetName) === normalizeStreetName(street)
            );

            const dateStr = existing && existing.dateString ? existing.dateString : '2026. 11. 11.';
            const noteText = existing && existing.note ? existing.note : '-';
            const uploaderName = existing && (existing.userName || existing.recorderName || existing.recordedBy || existing.user || existing.rogzito) && (existing.userName || existing.recorderName || existing.recordedBy || existing.user || existing.rogzito) !== 'Rendszer' ? (existing.userName || existing.recorderName || existing.recordedBy || existing.user || existing.rogzito) : '-';

            const p1Type = existing && existing.pump1Type ? existing.pump1Type : '';
            const p1Serial = existing && existing.pump1Serial ? existing.pump1Serial : '';
            const p2Type = existing && existing.pump2Type ? existing.pump2Type : '';
            const p2Serial = existing && existing.pump2Serial ? existing.pump2Serial : '';

            const hasP1 = p1Type !== '' || p1Serial !== '' || (existing && existing.pump1State > 0);
            const hasP2 = p2Type !== '' || p2Serial !== '' || (existing && existing.pump2State > 0);

            if (hasP1 || hasP2) {
                if (hasP1) {
                    csvRows.push({
                        town: town,
                        street: street,
                        type: p1Type || '-',
                        serial: p1Serial || '-',
                        dateStr: dateStr,
                        note: noteText,
                        uploader: uploaderName
                    });
                }
                if (hasP2) {
                    csvRows.push({
                        town: town,
                        street: street,
                        type: p2Type || '-',
                        serial: p2Serial || '-',
                        dateStr: dateStr,
                        note: noteText,
                        uploader: uploaderName
                    });
                }
            } else {
                csvRows.push({
                    town: town,
                    street: street,
                    type: '-',
                    serial: '-',
                    dateStr: dateStr,
                    note: noteText,
                    uploader: uploaderName
                });
            }
        });
    });

    if (csvRows.length === 0) {
        alert("Nincs letölthető szivattyú adat!");
        return;
    }

    let csvContent = "\uFEFF";
    csvContent += "Település;Utca / Átemelő;Szivattyú fajtája;Szivattyú gyári száma;Karbantartás dátuma;Megjegyzés;Rögzítő neve\n";

    csvRows.forEach((item) => {
        const line = [
            `"${(item.town || '').replace(/"/g, '""')}"`,
            `"${(item.street || '').replace(/"/g, '""')}"`,
            `"${(item.type || '-').replace(/"/g, '""')}"`,
            `"${(item.serial || '-').replace(/"/g, '""')}"`,
            `"${(item.dateStr || '-').replace(/"/g, '""')}"`,
            `"${(item.note || '-').replace(/"/g, '""')}"`,
            `"${(item.uploader || '-').replace(/"/g, '""')}"`
        ].join(";");

        csvContent += line + "\n";
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const fileName = `Szivattyu_Nyilvantartas_Teljes_${dateStr}.csv`;

    link.setAttribute("href", url);
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function exportWarehouseToExcel() {
    const townsToInclude = Object.keys(streetMapData).sort((a, b) => a.localeCompare(b, 'hu'));
    let csvRows = [];

    townsToInclude.forEach(town => {
        const streets = (streetMapData[town] || []).slice().sort((a, b) => a.localeCompare(b, 'hu'));
        streets.forEach(street => {
            const existing = pumpWarehouseRecords.find(r =>
                normalizeStreetName(r.settlementName) === normalizeStreetName(town) &&
                normalizeStreetName(r.streetName) === normalizeStreetName(street)
            );

            if (existing) {
                const pumps = Array.isArray(existing.pumps) ? existing.pumps : [];
                const hasVan = pumps.some(p => Number(p.state) === 1);
                const statusText = hasVan ? 'Van' : 'Nincs';
                let pumpsSummary = '-';
                if (pumps.length > 0) {
                    const activePumps = pumps.filter(p => p.type || p.serial || p.model || p.owner);
                    if (activePumps.length > 0) {
                        pumpsSummary = activePumps.map((p, i) => {
                            return `${i + 1}. [${[p.type, p.model, p.serial, p.impeller ? `j.k: ${p.impeller}` : '', p.owner ? `tul: ${p.owner}` : ''].filter(Boolean).join(' | ')}]`;
                        }).join(' ');
                    }
                }

                csvRows.push({
                    town: town,
                    street: street,
                    statusText: statusText,
                    pumpsSummary: pumpsSummary,
                    dateStr: existing.dateString || '-',
                    note: existing.note || '-',
                    uploader: existing.userName || existing.recorderName || existing.recordedBy || existing.user || existing.rogzito || '-'
                });
            }
        });
    });

    if (csvRows.length === 0) {
        alert("Nincs letölthető raktári szivattyú adat!");
        return;
    }

    let csvContent = "\uFEFF";
    csvContent += "Település;Utca / Átemelő;Állapot;Raktári Szivattyúk;Frissítés Dátuma;Megjegyzés;Rögzítő Neve\n";

    csvRows.forEach((item) => {
        const line = [
            `"${(item.town || '').replace(/"/g, '""')}"`,
            `"${(item.street || '').replace(/"/g, '""')}"`,
            `"${(item.statusText || '').replace(/"/g, '""')}"`,
            `"${(item.pumpsSummary || '-').replace(/"/g, '""')}"`,
            `"${(item.dateStr || '-').replace(/"/g, '""')}"`,
            `"${(item.note || '-').replace(/"/g, '""')}"`,
            `"${(item.uploader || '-').replace(/"/g, '""')}"`
        ].join(";");

        csvContent += line + "\n";
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const fileName = `Szivattyu_Raktar_${dateStr}.csv`;

    link.setAttribute("href", url);
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function exportRepairPumpsToExcel() {
    const townsToInclude = Object.keys(streetMapData).sort((a, b) => a.localeCompare(b, 'hu'));
    let csvRows = [];

    townsToInclude.forEach(town => {
        const streets = (streetMapData[town] || []).slice().sort((a, b) => a.localeCompare(b, 'hu'));
        streets.forEach(street => {
            const existing = repairPumpsRecords.find(r =>
                normalizeStreetName(r.settlementName) === normalizeStreetName(town) &&
                normalizeStreetName(r.streetName) === normalizeStreetName(street)
            );

            if (existing) {
                const repState = Number(existing.state || 1);
                const statusText = repState === 2 ? 'Javítás beküldve' : 'Javításra vár';
                const parts = [existing.pumpType, existing.pumpModel, existing.pumpSerial, existing.pumpImpeller ? `j.k: ${existing.pumpImpeller}` : '', existing.pumpOwner ? `tul: ${existing.pumpOwner}` : ''].filter(Boolean).join(' | ');

                csvRows.push({
                    town: town,
                    street: street,
                    statusText: statusText,
                    pumpDetails: parts || '-',
                    dateStr: existing.dateString || '-',
                    note: existing.note || '-',
                    uploader: existing.userName || existing.recorderName || existing.recordedBy || existing.user || existing.rogzito || '-'
                });
            }
        });
    });

    if (csvRows.length === 0) {
        alert("Nincs letölthető javítandó szivattyú adat!");
        return;
    }

    let csvContent = "\uFEFF";
    csvContent += "Település;Utca / Átemelő;Állapot;Szivattyú Adatai;Frissítés Dátuma;Megjegyzés;Rögzítő Neve\n";

    csvRows.forEach((item) => {
        const line = [
            `"${(item.town || '').replace(/"/g, '""')}"`,
            `"${(item.street || '').replace(/"/g, '""')}"`,
            `"${(item.statusText || '').replace(/"/g, '""')}"`,
            `"${(item.pumpDetails || '-').replace(/"/g, '""')}"`,
            `"${(item.dateStr || '-').replace(/"/g, '""')}"`,
            `"${(item.note || '-').replace(/"/g, '""')}"`,
            `"${(item.uploader || '-').replace(/"/g, '""')}"`
        ].join(";");

        csvContent += line + "\n";
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const fileName = `Javitando_Szivattyuk_${dateStr}.csv`;

    link.setAttribute("href", url);
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function renderPumpTable() {
    if (currentPumpSubTab !== 'operational') {
        renderActivePumpTabTable();
        return;
    }
    renderPumpStreetList();

    const tbody = document.getElementById('pumpTableBody');
    const plantFilter = document.getElementById('pumpPlantFilter') ? document.getElementById('pumpPlantFilter').value : 'ALL';
    const statusFilter = selectedPumpStatusValue || 'ALL';
    const searchQuery = document.getElementById('pumpSearch') ? document.getElementById('pumpSearch').value.trim().toLowerCase() : '';
    const pageSizeVal = document.getElementById('pumpPageSize') ? document.getElementById('pumpPageSize').value : 'ALL';

    if (!tbody) return;
    tbody.innerHTML = '';

    const headerRow = document.getElementById('pumpTableHeaderRow');
    if (headerRow) {
        headerRow.innerHTML = `
            <th style="width: 12%;">Frissítés Dátuma</th>
            <th style="width: 12%;">Település</th>
            <th style="width: 15%;">Utca</th>
            <th style="width: 18%;">1. sz. Szivattyú</th>
            <th style="width: 18%;">2. sz. Szivattyú</th>
            <th style="width: 13%;">Megjegyzés</th>
            <th style="width: 12%; white-space: nowrap;">Rögzítő Neve</th>
        `;
    }

    const townsToInclude = plantFilter === 'ALL' ? Object.keys(streetMapData) : [plantFilter];
    let allStreetRows = [];

    townsToInclude.forEach(town => {
        const streets = streetMapData[town] || [];
        streets.forEach(street => {
            const existing = pumpRecords.find(r =>
                normalizeStreetName(r.settlementName) === normalizeStreetName(town) &&
                normalizeStreetName(r.streetName) === normalizeStreetName(street)
            );

            if (existing) {
                allStreetRows.push(existing);
            } else {
                allStreetRows.push({
                    id: `${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_'),
                    settlementName: town,
                    streetName: street,
                    dateString: '2026. 11. 11.',
                    timestamp: 0,
                    pump1State: 0,
                    pump1Type: '',
                    pump1Serial: '',
                    pump2State: 0,
                    pump2Type: '',
                    pump2Serial: '',
                    userName: ''
                });
            }
        });
    });

    if (statusFilter !== 'ALL') {
        allStreetRows = allStreetRows.filter(r => {
            const p1Val = Number(r.pump1State) === 1 || Boolean(r.pump1State);
            const p2Val = Number(r.pump2State) === 1 || Boolean(r.pump2State);
            const hasVan = p1Val || p2Val;
            if (statusFilter === 'VAN' || statusFilter === '1') return hasVan;
            if (statusFilter === 'NINCS' || statusFilter === '0') return !hasVan;
            const targetState = parseInt(statusFilter, 10);
            if (!isNaN(targetState)) return (Number(r.pump1State) === targetState || Number(r.pump2State) === targetState);
            return true;
        });
    }

    if (searchQuery) {
        allStreetRows = allStreetRows.filter(r =>
            (r.settlementName || '').toLowerCase().includes(searchQuery) ||
            (r.streetName || '').toLowerCase().includes(searchQuery) ||
            (r.userName || '').toLowerCase().includes(searchQuery) ||
            (r.pump1Type || '').toLowerCase().includes(searchQuery) ||
            (r.pump1Serial || '').toLowerCase().includes(searchQuery) ||
            (r.pump2Type || '').toLowerCase().includes(searchQuery) ||
            (r.pump2Serial || '').toLowerCase().includes(searchQuery) ||
            (r.dateString || '').toLowerCase().includes(searchQuery)
        );
    }

    const totalCount = allStreetRows.length;
    const { startIndex, endIndex, validPage } = buildPaginationControls(
        'pumpPaginationControls',
        'pumpSummaryCount',
        currentPumpPage,
        totalCount,
        pageSizeVal,
        (newPage) => {
            currentPumpPage = newPage;
            renderPumpTable();
        },
        'bejegyzés'
    );
    currentPumpPage = validPage;

    const displayList = allStreetRows.slice(startIndex, endIndex);

    if (displayList.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `<td colspan="7" style="text-align: center; color: #64748b; padding: 24px; font-size: 14px;">Még nincs rögzített szivattyú adat ehhez a szűréshez.</td>`;
        tbody.appendChild(row);
        return;
    }

    displayList.forEach((item) => {
        const p1StatusBadge = item.pump1State === 1
            ? '<span style="background: #15803d; color: #ffffff; font-weight: 800; padding: 5px 12px; border-radius: 20px; font-size: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">● Üzemel</span>'
            : (item.pump1State === 2
                ? '<span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 5px 12px; border-radius: 20px; font-size: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">● Hibás</span>'
                : '<span style="background: #475569; color: #ffffff; font-weight: 600; padding: 5px 12px; border-radius: 20px; font-size: 12px; display: inline-block;">Nincs szivattyú</span>');

        const p2StatusBadge = item.pump2State === 1
            ? '<span style="background: #15803d; color: #ffffff; font-weight: 800; padding: 5px 12px; border-radius: 20px; font-size: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">● Üzemel</span>'
            : (item.pump2State === 2
                ? '<span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 5px 12px; border-radius: 20px; font-size: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">● Hibás</span>'
                : '<span style="background: #475569; color: #ffffff; font-weight: 600; padding: 5px 12px; border-radius: 20px; font-size: 12px; display: inline-block;">Nincs szivattyú</span>');

        const p1DetEsc = escapeHTML([item.pump1Type, item.pump1Serial].filter(Boolean).join(' - '));
        const p2DetEsc = escapeHTML([item.pump2Type, item.pump2Serial].filter(Boolean).join(' - '));

        const row = document.createElement('tr');
        row.style.cursor = 'pointer';
        row.title = 'Dupla kattintással szerkesztheted az adatokat | Nyomvatartással húzhatod fel-le a sorrend megváltoztatásához!';
        row.onclick = () => {
            openPumpVisualView(item.settlementName || '', item.streetName || '');
        };
        row.innerHTML = `
            <td><strong>${escapeHTML(item.dateString || '2026. 11. 11.')}</strong></td>
            <td><span class="settlement-badge">${escapeHTML(item.settlementName || 'Apaj')}</span></td>
            <td><strong>${escapeHTML(item.streetName || 'Helyszín')}</strong></td>
            <td>${p1StatusBadge} ${p1DetEsc ? '<span class="pump-details-text">(' + p1DetEsc + ')</span>' : ''}</td>
            <td>${p2StatusBadge} ${p2DetEsc ? '<span class="pump-details-text">(' + p2DetEsc + ')</span>' : ''}</td>
            <td style="color: #334155; font-size: 13px; font-weight: 500;">${escapeHTML(item.note || '-')}</td>
            <td style="white-space: nowrap;"><strong class="uploader-name-cell">${escapeHTML(item.userName && String(item.userName).trim() !== '' ? item.userName : (item.recorderName || item.recordedBy || item.user || item.rogzito || '-'))}</strong></td>
        `;
        tbody.appendChild(row);
    });

    applySavedColumnConfigToTable('bviz_cols_szivattyu');
}

let streetCoordinatesMap = {};

function processManualGpsInput(latVal, lngVal) {
    const combined = ((latVal || '') + " " + (lngVal || '')).trim();
    const numbers = combined.split(/[,;\s]+/).map(n => parseFloat(n.replace(',', '.'))).filter(n => !isNaN(n));
    if (numbers.length >= 2) {
        const first = numbers[0];
        const second = numbers[1];
        if (first >= -90 && first <= 90 && second >= -180 && second <= 180) {
            return [first, second];
        }
    } else {
        const latNum = parseFloat((latVal || '').trim().replace(',', '.'));
        const lngNum = parseFloat((lngVal || '').trim().replace(',', '.'));
        if (!isNaN(latNum) && !isNaN(lngNum) && latNum >= -90 && latNum <= 90 && lngNum >= -180 && lngNum <= 180) {
            return [latNum, lngNum];
        }
    }
    return [null, null];
}

function handleWebGpsPasteInput(currentEl, otherInputId) {
    if (!currentEl) return;
    const val = currentEl.value.trim();
    if (val.includes(',') || val.includes(';') || val.includes(' ')) {
        const otherEl = document.getElementById(otherInputId);
        const otherVal = otherEl ? otherEl.value.trim() : '';
        const [pLat, pLng] = processManualGpsInput(val, otherVal);
        if (pLat !== null && pLng !== null) {
            const latEl = document.getElementById('editLatInput');
            const lngEl = document.getElementById('editLngInput');
            if (latEl) latEl.value = pLat.toFixed(6);
            if (lngEl) lngEl.value = pLng.toFixed(6);
        }
    }
}

async function migrateOldDoboseRecords(db) {
    if (!db) return;
    try {
        const collections = ["electricity_readings", "cleaning_records", "pump_records", "pump_warehouse", "street_coordinates"];
        const batch = db.batch();
        let count = 0;
        for (const col of collections) {
            const snap = await db.collection(col).get();
            snap.forEach(doc => {
                const data = doc.data() || {};
                const town = String(data.settlementName || data.plantName || data.telepules || "").trim();
                const st = String(data.meterName || data.streetName || data.utca || "").trim();
                const normSt = normalizeStreetName(st);
                if (town.toLowerCase() === "apaj" && normSt.includes("dobo") && (normSt.includes("ii") || normSt.includes("2"))) {
                    if (st === "II. számú Dobó I. u." || st.includes("II..")) {
                        const dayKwh = data.dayKwh !== undefined ? data.dayKwh : data.currKwh;
                        if (dayKwh === undefined || dayKwh === null || dayKwh === '' || dayKwh === '-' || dayKwh === 0 || data.dateString === '2026. 11. 11.') {
                            batch.delete(doc.ref);
                            count++;
                        } else {
                            batch.update(doc.ref, {
                                streetName: "II. számú Dobó I. u. (Játszótér)",
                                meterName: "II. számú Dobó I. u. (Játszótér)",
                                utca: "II. számú Dobó I. u. (Játszótér)"
                            });
                            count++;
                        }
                    }
                }
            });
        }
        if (count > 0) {
            await batch.commit();
            console.log(`✔ Wiped/Migrated ${count} old plain II. számú Dobó I. u. documents.`);
        }
    } catch (e) {
        console.warn("Migrate old Dobose warning:", e);
    }
}

function initDashboard() {
    if (dashboardInitialized) return;
    dashboardInitialized = true;

    renderTable();
    renderCleaningTable();
    renderPumpTable();

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            migrateOldDoboseRecords(db);

            // GPS koordináták élő szinkronizálása (Android appal közös adatbázis)
            db.collection("street_coordinates").onSnapshot((snapshot) => {
                streetCoordinatesMap = {};
                snapshot.forEach((doc) => {
                    const data = doc.data() || {};
                    const town = String(data.settlementName || data.telepules || '').trim();
                    const street = String(data.streetName || data.utca || '').trim();
                    const lat = Number(data.latitude) || 0.0;
                    const lng = Number(data.longitude) || 0.0;
                    const ts = Number(data.timestamp) || 0;
                    if (town && street && lat !== 0.0 && lng !== 0.0) {
                        const key = `${normalizeStreetName(town)}_${normalizeStreetName(street)}`;
                        streetCoordinatesMap[key] = {
                            id: doc.id,
                            settlementName: town,
                            streetName: street,
                            latitude: lat,
                            longitude: lng,
                            timestamp: ts
                        };
                    }
                });
            }, (error) => {
                console.warn("Firestore street_coordinates snapshot warning:", error);
            });

            // Törölt átemelők élő szinkronizálása
            db.collection("deleted_streets").onSnapshot((snapshot) => {
                let changed = false;
                snapshot.forEach((doc) => {
                    const data = doc.data() || {};
                    const town = String(data.settlementName || '').trim();
                    const street = String(data.streetName || '').trim();
                    if (town && street) {
                        const normTown = normalizeStreetName(town);
                        const normStreet = normalizeStreetName(street);
                        const key = `${normTown}_${normStreet}`;
                        if (!deletedStreetsBlacklist.has(key)) {
                            deletedStreetsBlacklist.add(key);
                            changed = true;
                        }
                        if (streetMapData[town]) {
                            streetMapData[town] = streetMapData[town].filter(s => normalizeStreetName(s) !== normStreet);
                        }
                        if (DEFAULT_STREET_MAP_DATA[town]) {
                            DEFAULT_STREET_MAP_DATA[town] = DEFAULT_STREET_MAP_DATA[town].filter(s => normalizeStreetName(s) !== normStreet);
                        }
                    }
                });
                if (changed) {
                    updateAddElecStreetDropdown();
                    updateAddCleanStreetDropdown();
                    updateAddPumpStreetDropdown();
                    updateDeleteCustomStreetDropdown();
                    renderTable();
                    updateMonthlyProgressSummaryWeb();
                    renderCleaningTable();
                    renderPumpTable();
                    renderPumpWarehouseTable();
                    setTimeout(() => { resetAllUploaderNamesFromWeb(); }, 2000);
                }
            }, (error) => {
                console.warn("Firestore deleted_streets snapshot error:", error);
            });

            db.collection("electricity_readings").onSnapshot((snapshot) => {
                const list = [];
                snapshot.forEach((doc) => {
                    const data = doc.data() || {};
                    const rawEmail = String(data.userEmail || data.user_email || data.email || "").trim().toLowerCase();
                    const rawName = String(data.userName || data.recorderName || data.recordedBy || data.userNameStr || data.user || data.rogzito || data.modifiedBy || "").trim();
                    const settlement = String(data.settlementName || data.plantName || data.telepules || "Apaj").trim();
                    const rawMeter = String(data.meterName || data.streetName || data.utca || "Helyszín").trim();
                    const meter = applyRename(settlement, rawMeter);

                    if (settlement && meter && meter !== "Helyszín") {
                        const key = `${normalizeStreetName(settlement)}_${normalizeStreetName(meter)}`;
                        if (!deletedStreetsBlacklist.has(key)) {
                            if (!streetMapData[settlement]) streetMapData[settlement] = [];
                            if (!streetMapData[settlement].some(s => normalizeStreetName(s) === normalizeStreetName(meter))) {
                                streetMapData[settlement].push(meter);
                            }
                        }
                    }

                    list.push({
                        id: doc.id,
                        settlementName: settlement,
                        meterName: meter,
                        dateString: String(data.dateString || data.datum || "").trim(),
                        timestamp: Number(data.timestamp) || 0,
                        dayKwh: parseKwhValue(data.dayKwh !== undefined ? data.dayKwh : (data.oraallas !== undefined ? data.oraallas : data.kwh)),
                        prevDayKwh: parseKwhValue(data.prevDayKwh !== undefined ? data.prevDayKwh : data.elozoOraallas),
                        userEmail: rawEmail,
                        userName: resolveDisplayName(rawName, rawEmail),
                        note: String(data.note || data.megjegyzes || "")
                    });
                });
                electricityReadings = list;
                ensureStreetMapDataIntegrity();
                renderTable();
                updateMonthlyProgressSummaryWeb();
            }, (error) => {
                console.warn("Firestore electricity_readings snapshot error:", error);
            });

            db.collection("custom_street_order").onSnapshot((snapshot) => {
                snapshot.forEach((doc) => {
                    const data = doc.data() || {};
                    if (data.settlementName && Array.isArray(data.streetsOrder)) {
                        const sTown = data.settlementName;
                        const validCustomOrder = data.streetsOrder.filter(st => !deletedStreetsBlacklist.has(`${normalizeStreetName(sTown)}_${normalizeStreetName(st)}`));
                        const existingList = (streetMapData[sTown] || (DEFAULT_STREET_MAP_DATA[sTown] ? [...DEFAULT_STREET_MAP_DATA[sTown]] : [])).filter(st => !deletedStreetsBlacklist.has(`${normalizeStreetName(sTown)}_${normalizeStreetName(st)}`));
                        const mergedOrder = [...validCustomOrder];
                        existingList.forEach(st => {
                            if (!mergedOrder.some(s => normalizeStreetName(s) === normalizeStreetName(st))) {
                                mergedOrder.push(st);
                            }
                        });
                        streetMapData[sTown] = mergedOrder.filter(st => !deletedStreetsBlacklist.has(`${normalizeStreetName(sTown)}_${normalizeStreetName(st)}`));
                    }
                });
                ensureStreetMapDataIntegrity();
                renderTable();
            }, (error) => {
                console.warn("Firestore custom_street_order snapshot error:", error);
            });

            db.collection("custom_streets").onSnapshot((snapshot) => {
                snapshot.forEach((doc) => {
                    const data = doc.data() || {};
                    const town = String(data.settlementName || data.telepules || '').trim();
                    const street = String(data.streetName || data.utca || '').trim();
                    if (town && street) {
                        const key = `${normalizeStreetName(town)}_${normalizeStreetName(street)}`;
                        if (!deletedStreetsBlacklist.has(key)) {
                            if (!streetMapData[town]) {
                                streetMapData[town] = [];
                            }
                            if (!streetMapData[town].some(s => normalizeStreetName(s) === normalizeStreetName(street))) {
                                streetMapData[town].push(street);
                            }
                        }
                    }
                });
                ensureStreetMapDataIntegrity();
                updateAddElecStreetDropdown();
                updateAddCleanStreetDropdown();
                updateAddPumpStreetDropdown();
                updateDeleteCustomStreetDropdown();
                renderTable();
                renderCleaningTable();
                renderPumpTable();
            }, (error) => {
                console.warn("Firestore custom_streets snapshot error:", error);
            });

            db.collection("cleaning_records").onSnapshot((snapshot) => {
                const list = [];
                snapshot.forEach((doc) => {
                    const data = doc.data() || {};
                    const rawEmail = String(data.userEmail || data.user_email || data.email || "").trim().toLowerCase();
                    const rawName = String(data.userName || data.recorderName || data.recordedBy || data.userNameStr || data.user || data.rogzito || data.modifiedBy || "").trim();
                    const settlement = String(data.settlementName || "Apaj").trim();
                    const rawStreet = String(data.streetName || data.utca || "Helyszín").trim();
                    const street = applyRename(settlement, rawStreet);

                    list.push({
                        id: doc.id,
                        settlementName: settlement,
                        streetName: street,
                        dateString: data.dateString || "",
                        timestamp: Number(data.timestamp) || 0,
                        userEmail: rawEmail,
                        userName: resolveDisplayName(rawName, rawEmail),
                        note: data.note || ""
                    });
                });
                cleaningRecords = list;
                renderCleaningTable();
                updateAllHeaderCounters();
            }, (error) => {
                console.warn("Firestore cleaning_records snapshot error:", error);
            });

            db.collection("pump_records").onSnapshot((snapshot) => {
                const list = [];
                snapshot.forEach((doc) => {
                    const data = doc.data() || {};
                    const rawEmail = String(data.userEmail || data.user_email || data.email || "").trim().toLowerCase();
                    const rawName = String(data.userName || data.recorderName || data.recordedBy || data.userNameStr || data.user || data.rogzito || data.modifiedBy || "").trim();
                    const settlement = String(data.settlementName || "Apaj").trim();
                    const rawStreet = String(data.streetName || data.utca || "Helyszín").trim();
                    const street = applyRename(settlement, rawStreet);

                    list.push({
                        id: doc.id,
                        settlementName: settlement,
                        streetName: street,
                        dateString: data.dateString || "",
                        timestamp: Number(data.timestamp) || 0,
                        pump1State: Number(data.pump1State || 0),
                        pump1Type: data.pump1Type || "",
                        pump1Serial: data.pump1Serial || "",
                        pump1Model: data.pump1Model || "",
                        pump1Impeller: data.pump1Impeller || "",
                        pump1Owner: data.pump1Owner || "",
                        pump2State: Number(data.pump2State || 0),
                        pump2Type: data.pump2Type || "",
                        pump2Serial: data.pump2Serial || "",
                        pump2Model: data.pump2Model || "",
                        pump2Impeller: data.pump2Impeller || "",
                        pump2Owner: data.pump2Owner || "",
                        note: data.note || "",
                        userEmail: rawEmail,
                        userName: resolveDisplayName(rawName, rawEmail)
                    });
                });
                pumpRecords = list;
                renderPumpTable();
                updateAllHeaderCounters();
            }, (error) => {
                console.warn("Firestore pump_records snapshot error:", error);
            });

            db.collection("pump_warehouse").onSnapshot((snapshot) => {
                const list = [];
                snapshot.forEach((doc) => {
                    const data = doc.data() || {};
                    const rawEmail = String(data.userEmail || data.user_email || data.email || "").trim().toLowerCase();
                    const rawName = String(data.userName || data.recorderName || data.recordedBy || data.userNameStr || data.user || data.rogzito || data.modifiedBy || "").trim();
                    const settlement = String(data.settlementName || data.telepules || "Apaj").trim();
                    const rawStreet = String(data.streetName || data.utca || "Helyszín").trim();
                    const street = applyRename(settlement, rawStreet);

                    list.push({
                        id: doc.id,
                        settlementName: settlement,
                        streetName: street,
                        dateString: data.dateString || "",
                        timestamp: Number(data.timestamp) || 0,
                        pumps: Array.isArray(data.pumps) ? data.pumps : [],
                        note: data.note || "",
                        userEmail: rawEmail,
                        userName: resolveDisplayName(rawName, rawEmail)
                    });
                });
                pumpWarehouseRecords = list;
                if (currentWarehouseSubTab === 'stock') {
                    renderPumpWarehouseTable();
                }
                updateAllHeaderCounters();
            }, (error) => {
                console.warn("Firestore pump_warehouse snapshot error:", error);
            });

            db.collection("repair_pumps").onSnapshot((snapshot) => {
                const list = [];
                snapshot.forEach((doc) => {
                    const data = doc.data() || {};
                    const rawEmail = String(data.userEmail || data.user_email || data.email || "").trim().toLowerCase();
                    const rawName = String(data.userName || data.recorderName || data.recordedBy || data.userNameStr || data.user || data.rogzito || data.modifiedBy || "").trim();
                    const settlement = String(data.settlementName || data.telepules || "Apaj").trim();
                    const rawStreet = String(data.streetName || data.utca || "Helyszín").trim();
                    const street = applyRename(settlement, rawStreet);

                    list.push({
                        id: doc.id,
                        settlementName: settlement,
                        streetName: street,
                        state: Number(data.state || 1),
                        pumpType: String(data.pumpType || data.fajta || data.type || ""),
                        pumpSerial: String(data.pumpSerial || data.gyariSzam || data.serial || ""),
                        pumpModel: String(data.pumpModel || data.tipus || data.model || ""),
                        pumpImpeller: String(data.pumpImpeller || data.jarokerekSzam || data.impeller || ""),
                        pumpOwner: String(data.pumpOwner || data.tulajdonos || data.owner || ""),
                        dateString: data.dateString || "",
                        timestamp: Number(data.timestamp) || 0,
                        note: String(data.note || data.megjegyzes || ""),
                        userEmail: rawEmail,
                        userName: resolveDisplayName(rawName, rawEmail)
                    });
                });
                repairPumpsRecords = list;
                if (currentWarehouseSubTab === 'repair') {
                    renderPumpWarehouseTable();
                }
                updateAllHeaderCounters();
            }, (error) => {
                console.warn("Firestore repair_pumps snapshot error:", error);
            });

        } catch (e) {
            console.warn("Firebase initialization warning:", e);
        }
    }
}

let pumpWarehouseRecords = [];
let repairPumpsRecords = [];
let currentWarehouseSubTab = 'stock'; // 'stock' or 'repair'
let currentPumpSubTab = 'operational'; // 'operational', 'warehouse', 'repair'
let currentPumpWarehousePage = 1;
let currentWarehouseVisualTown = '';
let currentWarehouseVisualStreet = '';
let currentWarehousePumps = [];
let currentRepairState = 1;
let webWarehouseSaveTimeout = null;

function openRepairModal(town, street) {
    const normTown = normalizeStreetName(town);
    const normStreet = normalizeStreetName(street);

    const record = (repairPumpsRecords || []).find(r =>
        normalizeStreetName(r.settlementName) === normTown &&
        normalizeStreetName(r.streetName) === normStreet
    );

    let repairState = 0;
    if (record) {
        if (Number(record.state) === 2 || record.status === 'javitas_bekuldve' || record.status === '2') {
            repairState = 2;
        } else if (Number(record.state) === 1 || record.status === 'javitasra_var' || record.status === '1') {
            repairState = 1;
        } else {
            repairState = 0;
        }
    } else {
        repairState = 0;
    }
    currentRepairState = repairState;

    let pType = record ? (record.pumpType || record.type || record.fajta || '') : '';
    let pSerial = record ? (record.pumpSerial || record.serial || record.gyariSzam || '') : '';
    let pModel = record ? (record.pumpModel || record.model || record.tipus || '') : '';
    let pImpeller = record ? (record.pumpImpeller || record.impeller || record.jarokerekSzam || '') : '';
    let pOwner = record ? (record.pumpOwner || record.owner || record.tulajdonos || '') : '';
    let pNote = record ? (record.note || record.megjegyzes || '') : '';

    let modalEl = document.getElementById('repairModalOverlay');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'repairModalOverlay';
        modalEl.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(15, 23, 42, 0.7); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 99999; padding: 16px; box-sizing: border-box;';
        document.body.appendChild(modalEl);
    }
    modalEl.onclick = function(e) {
        if (e.target === modalEl || e.target.id === 'repairModalOverlay') {
            closeRepairModal();
        }
    };

    const defaultTowns = ["Apaj", "Kunszentmiklós", "Apostag", "Dunavecse", "Szabadszállás", "Kunadacs", "Szalkszentmárton", "Tass", "Kunpeszér"];
    const ownerOptionsHTML = ['<option value="">-- Válassz települést --</option>', ...defaultTowns.map(t => `<option value="${t}" ${t === pOwner ? 'selected' : ''}>${t}</option>`)].join('');

    function updateModalContent() {
        let btnBg = '#dc2626';
        let btnTextColor = '#ffffff';
        let statusText = '● Nincs';

        if (currentRepairState === 1) {
            btnBg = '#2e7d32';
            btnTextColor = '#ffffff';
            statusText = '● Javításra vár';
        } else if (currentRepairState === 2) {
            btnBg = '#f59e0b';
            btnTextColor = '#0f172a';
            statusText = '● Javításra beküldve';
        }

        modalEl.innerHTML = `
            <div class="visual-modal-card" style="border-radius: 16px; box-shadow: 0 8px 24px rgba(0,0,0,0.12); width: 100%; max-width: 520px; max-height: 90vh; overflow-y: auto; margin: 0 auto; border: 1px solid #cbd5e1; padding: 0;">
                <!-- Full-width Blue Header Bar (identical to Raktár) -->
                <div class="visual-modal-header" style="background: #0284c7; padding: 16px 20px; border-top-left-radius: 15px; border-top-right-radius: 15px; display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <h3 style="font-size: 20px; font-weight: bold; margin: 0; color: #ffffff;">${escapeHTML(street)}</h3>
                        <p style="font-size: 13px; color: #e0f7fa; margin: 2px 0 0 0;">${escapeHTML(town)} • Javítandó szivattyú</p>
                    </div>
                    <button onclick="closeRepairModal()" style="background: rgba(255, 255, 255, 0.2); border: none; color: white; padding: 6px 14px; border-radius: 20px; font-weight: bold; cursor: pointer; font-size: 13px;">✕ Bezárás</button>
                </div>

                <div style="padding: 20px;">
                    <!-- Status Toggle Block -->
                    <div style="margin-bottom: 14px;">
                        <label style="display: block; font-size: 11.5px; font-weight: bold; color: #64748b; margin-bottom: 4px;">Javítás állapota (kattints a váltáshoz)</label>
                        <div id="repairStateBtn" data-state="${currentRepairState}" style="text-align: center; background: ${btnBg}; color: ${btnTextColor}; padding: 11px 16px; border-radius: 12px; font-weight: bold; font-size: 13.5px; cursor: pointer; user-select: none; transition: all 0.2s ease; box-shadow: 0 2px 6px rgba(0,0,0,0.12);">
                            ${statusText}
                        </div>
                    </div>

                    <!-- 1. Belső kártya: Szivattyú adatai (1 oszlopos, felülről lefelé) -->
                    <div class="modal-inner-card" style="border-radius: 14px; padding: 14px; margin-bottom: 12px;">
                        <div style="text-align: left; margin-bottom: 10px;">
                            <label style="display: block; font-size: 11.5px; font-weight: bold; margin-bottom: 3px;">Fajtája</label>
                            <input type="text" id="modalRepairType" value="${escapeHTML(pType)}" list="pumpTypeOptions" placeholder="" oninput="saveCurrentRepairPump('${escapeHTML(town)}', '${escapeHTML(street)}')" autocomplete="off" style="width: 100%; padding: 9px 11px; border-radius: 8px; font-size: 13px; font-weight: 600; box-sizing: border-box;">
                        </div>
                        <div style="text-align: left; margin-bottom: 10px;">
                            <label style="display: block; font-size: 11.5px; font-weight: bold; margin-bottom: 3px;">Gyári száma</label>
                            <input type="text" id="modalRepairSerial" value="${escapeHTML(pSerial)}" placeholder="" oninput="saveCurrentRepairPump('${escapeHTML(town)}', '${escapeHTML(street)}')" autocomplete="off" style="width: 100%; padding: 9px 11px; border-radius: 8px; font-size: 13px; font-weight: 600; box-sizing: border-box;">
                        </div>
                        <div style="text-align: left; margin-bottom: 10px;">
                            <label style="display: block; font-size: 11.5px; font-weight: bold; margin-bottom: 3px;">Típus</label>
                            <input type="text" id="modalRepairModel" value="${escapeHTML(pModel)}" placeholder="" oninput="saveCurrentRepairPump('${escapeHTML(town)}', '${escapeHTML(street)}')" autocomplete="off" style="width: 100%; padding: 9px 11px; border-radius: 8px; font-size: 13px; font-weight: 600; box-sizing: border-box;">
                        </div>
                        <div style="text-align: left; margin-bottom: 10px;">
                            <label style="display: block; font-size: 11.5px; font-weight: bold; margin-bottom: 3px;">Járókerék száma</label>
                            <input type="text" id="modalRepairImpeller" value="${escapeHTML(pImpeller)}" placeholder="" oninput="saveCurrentRepairPump('${escapeHTML(town)}', '${escapeHTML(street)}')" autocomplete="off" style="width: 100%; padding: 9px 11px; border-radius: 8px; font-size: 13px; font-weight: 600; box-sizing: border-box;">
                        </div>
                        <div style="text-align: left;">
                            <label style="display: block; font-size: 11.5px; font-weight: bold; margin-bottom: 3px;">Tulajdonos</label>
                            <div style="position: relative;">
                                <input type="text" id="modalRepairOwner" value="${pOwner}" list="townOwnerOptions" oninput="saveCurrentRepairPump('${escapeHTML(town)}', '${escapeHTML(street)}')" placeholder="" style="width: 100%; padding: 9px 30px 9px 11px; border-radius: 8px; font-size: 13px; font-weight: 600; box-sizing: border-box;">
                                ${pOwner ? `<span onclick="document.getElementById('modalRepairOwner').value=''; saveCurrentRepairPump('${escapeHTML(town)}', '${escapeHTML(street)}');" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-size: 13px; font-weight: bold; color: #94a3b8; cursor: pointer; user-select: none;" title="Mező törlése">✕</span>` : ''}
                            </div>
                        </div>
                    </div>

                    <!-- 2. Belső kártya: Megjegyzés -->
                    <div class="modal-inner-card" style="border-radius: 14px; padding: 14px;">
                        <label style="display: block; font-size: 12.5px; font-weight: bold; margin-bottom: 6px;">📝 Megjegyzés / Észrevételek</label>
                        <textarea id="modalRepairNote" oninput="saveCurrentRepairPump('${escapeHTML(town)}', '${escapeHTML(street)}')" placeholder="" style="width: 100%; padding: 10px; border-radius: 8px; font-size: 13px; min-height: 65px; resize: vertical; box-sizing: border-box;">${escapeHTML(pNote)}</textarea>
                    </div>
                </div>
            </div>
        `;

        const btnState = document.getElementById('repairStateBtn');
        if (btnState) {
            btnState.onclick = () => {
                let nextState = 0;
                if (currentRepairState === 0) nextState = 1;
                else if (currentRepairState === 1) nextState = 2;
                else nextState = 0;

                currentRepairState = nextState;
                btnState.dataset.state = String(nextState);

                let btnBg = '#dc2626';
                let btnTextColor = '#ffffff';
                let statusText = '● Nincs';

                if (currentRepairState === 1) {
                    btnBg = '#2e7d32';
                    btnTextColor = '#ffffff';
                    statusText = '● Javításra vár';
                } else if (currentRepairState === 2) {
                    btnBg = '#f59e0b';
                    btnTextColor = '#0f172a';
                    statusText = '● Javításra beküldve';
                }

                btnState.style.background = btnBg;
                btnState.style.color = btnTextColor;
                btnState.innerHTML = statusText;

                saveCurrentRepairPump(town, street, false);
            };
        }
    }

    updateModalContent();
    modalEl.style.display = 'flex';
}

function closeRepairModal() {
    const modalEl = document.getElementById('repairModalOverlay');
    if (modalEl) modalEl.style.display = 'none';
}

let repairAutoSaveTimeout = null;

function saveCurrentRepairPump(town, street, shouldReRender = false) {
    const pType = document.getElementById('modalRepairType') ? document.getElementById('modalRepairType').value.trim() : '';
    const pSerial = document.getElementById('modalRepairSerial') ? document.getElementById('modalRepairSerial').value.trim() : '';
    const pModel = document.getElementById('modalRepairModel') ? document.getElementById('modalRepairModel').value.trim() : '';
    const pImpeller = document.getElementById('modalRepairImpeller') ? document.getElementById('modalRepairImpeller').value.trim() : '';
    const pOwner = document.getElementById('modalRepairOwner') ? document.getElementById('modalRepairOwner').value.trim() : '';
    const pNote = document.getElementById('modalRepairNote') ? document.getElementById('modalRepairNote').value.trim() : '';

    const btnState = document.getElementById('repairStateBtn');
    let stState = (btnState && btnState.dataset && btnState.dataset.state !== undefined)
        ? Number(btnState.dataset.state)
        : (currentRepairState !== undefined ? Number(currentRepairState) : 0);

    const normTown = normalizeStreetName(town);
    const normStreet = normalizeStreetName(street);
    const docId = `${town}_${street.replace(/ /g, "_")}`;
    const altDocId = `${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
    const hasData = pType || pSerial || pModel || pImpeller || pOwner || pNote;

    if (!hasData && stState === 0) {
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            const db = firebase.firestore();
            db.collection("repair_pumps").doc(docId).delete().catch(() => {});
            if (altDocId !== docId) {
                db.collection("repair_pumps").doc(altDocId).delete().catch(() => {});
            }
            db.collection("repair_pumps").where("settlementName", "==", town).get().then(snap => {
                snap.forEach(d => {
                    const st = d.data().streetName || d.data().utca || '';
                    if (normalizeStreetName(st) === normStreet) d.ref.delete().catch(() => {});
                });
            }).catch(() => {});
        }
        const existingIdx = repairPumpsRecords.findIndex(r => r.id === docId || r.id === altDocId || (normalizeStreetName(r.settlementName) === normTown && normalizeStreetName(r.streetName) === normStreet));
        if (existingIdx >= 0) repairPumpsRecords.splice(existingIdx, 1);
        renderPumpWarehouseTable();
        updateAllHeaderCounters();
        return;
    }

    const dateStr = getTodayDateString();
    const nameToSave = getLoggedInAdminName();
    const nowTs = Date.now();

    const payload = {
        id: docId,
        settlementName: town,
        city: town,
        telepules: town,
        streetName: street,
        street: street,
        utca: street,
        state: stState,
        status: stState === 2 ? "javitas_bekuldve" : (stState === 1 ? "javitasra_var" : "nincs"),
        pumpType: pType,
        type: pType,
        fajta: pType,
        pumpSerial: pSerial,
        serial: pSerial,
        gyariSzam: pSerial,
        pumpModel: pModel,
        model: pModel,
        tipus: pModel,
        pumpImpeller: pImpeller,
        impeller: pImpeller,
        jarokerekSzam: pImpeller,
        pumpOwner: pOwner,
        owner: pOwner,
        tulajdonos: pOwner,
        note: pNote,
        notes: pNote,
        megjegyzes: pNote,
        dateString: dateStr,
        date: dateStr,
        datum: dateStr,
        userEmail: getLoggedInAdminEmail(),
        timestamp: nowTs,
        updatedAt: nowTs
    };
    if (nameToSave) {
        payload.userName = nameToSave;
        payload.recorderName = nameToSave;
        payload.recordedBy = nameToSave;
        payload.rogzito = nameToSave;
    }

    const existingIdx = repairPumpsRecords.findIndex(r => r.id === docId || r.id === altDocId || (normalizeStreetName(r.settlementName) === normTown && normalizeStreetName(r.streetName) === normStreet));
    if (existingIdx >= 0) {
        repairPumpsRecords[existingIdx] = { ...repairPumpsRecords[existingIdx], ...payload, id: docId };
    } else {
        repairPumpsRecords.unshift({ id: docId, ...payload });
    }

    renderPumpWarehouseTable();
    updateAllHeaderCounters();

    if (repairAutoSaveTimeout) clearTimeout(repairAutoSaveTimeout);
    repairAutoSaveTimeout = setTimeout(() => {
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            const db = firebase.firestore();
            db.collection("repair_pumps").doc(docId).set(payload, { merge: true })
                .then(() => {
                    console.log("✔ Debounced auto-saved to repair_pumps:", docId, stState);
                    if (altDocId !== docId) {
                        db.collection("repair_pumps").doc(altDocId).delete().catch(() => {});
                    }
                })
                .catch(e => console.error("Error saving repair pump:", e));
        }
    }, 400);
}

function deleteRepairModalData(town, street) {
    if (repairAutoSaveTimeout) {
        clearTimeout(repairAutoSaveTimeout);
        repairAutoSaveTimeout = null;
    }

    const docId = `${town}_${street.replace(/ /g, "_")}`;
    const altDocId = `${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
    const normTown = normalizeStreetName(town);
    const normStreet = normalizeStreetName(street);

    for (let i = repairPumpsRecords.length - 1; i >= 0; i--) {
        const r = repairPumpsRecords[i];
        if (r && (r.id === docId || r.id === altDocId || (normalizeStreetName(r.settlementName) === normTown && normalizeStreetName(r.streetName) === normStreet))) {
            repairPumpsRecords.splice(i, 1);
        }
    }

    closeRepairModal();
    renderPumpWarehouseTable();
    updateAllHeaderCounters();

    if (typeof firebase !== 'undefined' && firebase.firestore) {
        const db = firebase.firestore();
        db.collection("repair_pumps").doc(docId).delete()
            .then(() => console.log("✔ Deleted from repair_pumps:", docId))
            .catch(e => console.error("Firestore delete error (repair_pumps):", e));

        if (altDocId !== docId) {
            db.collection("repair_pumps").doc(altDocId).delete().catch(() => {});
        }

        db.collection("repair_pumps")
            .where("settlementName", "==", town)
            .get()
            .then(snap => {
                snap.forEach(doc => {
                    const st = doc.data().streetName || doc.data().utca || '';
                    if (normalizeStreetName(st) === normStreet) {
                        doc.ref.delete().catch(() => {});
                    }
                });
            }).catch(() => {});
    }
}

function switchPumpSubTab(mode) {
    currentPumpSubTab = mode || 'operational';

    const btnOp = document.getElementById('subTabPumpOperational');
    const btnWh = document.getElementById('subTabPumpWarehouse');
    const btnRep = document.getElementById('subTabPumpRepair');
    const titleEl = document.getElementById('pumpHeaderTitle');

    [btnOp, btnWh, btnRep].forEach(btn => {
        if (btn) {
            btn.classList.remove('active');
            btn.removeAttribute('style');
        }
    });

    if (currentPumpSubTab === 'operational' && btnOp) {
        btnOp.classList.add('active');
    } else if (currentPumpSubTab === 'warehouse' && btnWh) {
        btnWh.classList.add('active');
    } else if (currentPumpSubTab === 'repair' && btnRep) {
        btnRep.classList.add('active');
    }

    if (titleEl) {
        if (currentPumpSubTab === 'operational') {
            titleEl.textContent = '⚙️ Szivattyú Nyilvántartás & Állapotok';
        } else if (currentPumpSubTab === 'warehouse') {
            titleEl.textContent = '📦 Szivattyú Raktár (Tartalék Szivattyúk)';
        } else {
            titleEl.textContent = '🔧 Javítandó Szivattyúk Nyilvántartása';
        }
    }

    const vis1 = document.getElementById('pumpVisualContainer');
    if (vis1) vis1.style.display = 'none';
    const vis2 = document.getElementById('pumpWarehouseVisualContainer');
    if (vis2) vis2.style.display = 'none';

    updatePumpStatusDropdownUI();

    currentPumpPage = 1;
    currentPumpWarehousePage = 1;
    renderActivePumpTabTable();
    updateMonthlyProgressSummaryWeb();
}

function renderActivePumpTabTable() {
    if (currentPumpSubTab === 'operational') {
        renderPumpTable();
    } else if (currentPumpSubTab === 'warehouse') {
        currentWarehouseSubTab = 'stock';
        renderPumpWarehouseTable();
    } else {
        currentWarehouseSubTab = 'repair';
        renderPumpWarehouseTable();
    }
}

function switchWarehouseSubTab(tab) {
    if (tab === 'repair') {
        switchPumpSubTab('repair');
    } else {
        switchPumpSubTab('warehouse');
    }
}

function closeWarehouseModal() {
    const modalEl = document.getElementById('warehouseModalOverlay');
    if (modalEl) modalEl.style.display = 'none';
    const visualContainer = document.getElementById('pumpWarehouseVisualContainer');
    if (visualContainer) visualContainer.style.display = 'none';
}

function openWarehouseVisualView(town, street) {
    currentWarehouseVisualTown = (town || '').replace(/_/g, ' ');
    currentWarehouseVisualStreet = (street || '').replace(/_/g, ' ');

    if (currentWarehouseSubTab === 'repair' || currentPumpSubTab === 'repair') {
        openRepairModal(currentWarehouseVisualTown, currentWarehouseVisualStreet);
        return;
    }

    const normTown = normalizeStreetName(town);
    const normStreet = normalizeStreetName(street);

    let record = (pumpWarehouseRecords || []).find(r =>
        r &&
        (normalizeStreetName(r.settlementName) === normTown || normalizeStreetName(r.settlementName) === normalizeStreetName(town)) &&
        (normalizeStreetName(r.streetName) === normStreet || normalizeStreetName(r.streetName) === normalizeStreetName(street))
    );

    if (record && Array.isArray(record.pumps) && record.pumps.length > 0) {
        currentWarehousePumps = record.pumps.map(p => {
            const isActive = p.active !== undefined ? Boolean(p.active) : (Number(p.state) === 1);
            return {
                state: isActive ? 1 : 0,
                active: isActive,
                type: p.fajta || p.type || '',
                fajta: p.fajta || p.type || '',
                serial: p.gyariSzam || p.serial || '',
                gyariSzam: p.gyariSzam || p.serial || '',
                model: p.tipus || p.model || '',
                tipus: p.tipus || p.model || '',
                impeller: p.jarokerekSzam || p.impeller || '',
                jarokerekSzam: p.jarokerekSzam || p.impeller || '',
                owner: p.tulajdonos || p.owner || '',
                tulajdonos: p.tulajdonos || p.owner || ''
            };
        });
    } else {
        currentWarehousePumps = [{
            state: 0,
            active: false,
            type: '',
            fajta: '',
            serial: '',
            gyariSzam: '',
            model: '',
            tipus: '',
            impeller: '',
            jarokerekSzam: '',
            owner: '',
            tulajdonos: ''
        }];
    }

    const pNote = record ? (record.megjegyzes || record.note || '') : '';

    let modalEl = document.getElementById('warehouseModalOverlay');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'warehouseModalOverlay';
        modalEl.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(15, 23, 42, 0.7); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 99999; padding: 16px; box-sizing: border-box;';
        document.body.appendChild(modalEl);
    }
    modalEl.onclick = (e) => {
        if (e.target === modalEl) closeWarehouseModal();
    };

    renderWarehouseCardDOM(pNote);

    const visualContainer = document.getElementById('pumpWarehouseVisualContainer');
    if (visualContainer && visualContainer.parentElement !== modalEl) {
        modalEl.appendChild(visualContainer);
    }

    if (visualContainer) {
        visualContainer.style.display = 'block';
    }
    modalEl.style.display = 'flex';
}

function cycleWarehouseCube(index) {
    if (currentWarehousePumps[index]) {
        const nextState = currentWarehousePumps[index].state === 1 ? 0 : 1;
        currentWarehousePumps[index].state = nextState;
        currentWarehousePumps[index].active = nextState === 1;
    }
    saveCurrentWarehousePump(true);
}

function addWarehousePumpCard() {
    currentWarehousePumps.push({
        state: 0,
        active: false,
        type: '',
        fajta: '',
        serial: '',
        gyariSzam: '',
        model: '',
        tipus: '',
        impeller: '',
        jarokerekSzam: '',
        owner: '',
        tulajdonos: ''
    });
    saveCurrentWarehousePump(true);
}

function removeWarehousePumpCard(index) {
    if (currentWarehousePumps.length > 1) {
        currentWarehousePumps.splice(index, 1);
    } else {
        currentWarehousePumps[0] = { state: 0, active: false, type: '', fajta: '', serial: '', gyariSzam: '', model: '', tipus: '', impeller: '', jarokerekSzam: '', owner: '', tulajdonos: '' };
    }
    saveCurrentWarehousePump(true);
}

function saveCurrentWarehousePump(shouldReRender = false) {
    currentWarehousePumps.forEach((p, idx) => {
        const typeEl = document.getElementById(`webWhType_${idx}`);
        const serialEl = document.getElementById(`webWhSerial_${idx}`);
        const modelEl = document.getElementById(`webWhModel_${idx}`);
        const impellerEl = document.getElementById(`webWhImpeller_${idx}`);
        const ownerEl = document.getElementById(`webWhOwner_${idx}`);

        if (typeEl) { p.type = typeEl.value; p.fajta = typeEl.value; }
        if (serialEl) { p.serial = serialEl.value; p.gyariSzam = serialEl.value; }
        if (modelEl) { p.model = modelEl.value; p.tipus = modelEl.value; }
        if (impellerEl) { p.impeller = impellerEl.value; p.jarokerekSzam = impellerEl.value; }
        if (ownerEl) { p.owner = ownerEl.value; p.tulajdonos = ownerEl.value; }
        p.active = Number(p.state) === 1;
    });

    const pNoteEl = document.getElementById('webWhPNote');
    const pNote = pNoteEl ? pNoteEl.value : '';

    if (shouldReRender) {
        renderWarehouseCardDOM(pNote);
    }

    const docId = `${currentWarehouseVisualTown}_${currentWarehouseVisualStreet.replace(/ /g, "_")}`;
    const hasValidPumps = currentWarehousePumps.some(p => Number(p.state) === 1 || (p.type && p.type !== 'Nincs') || p.serial || p.model || p.impeller || p.owner) || pNote;

    if (!hasValidPumps) {
        if (typeof firebase !== 'undefined') {
            firebase.firestore().collection("pump_warehouse").doc(docId).delete().catch(() => {});
        }
        const existingIdx = pumpWarehouseRecords.findIndex(r => r.id === docId);
        if (existingIdx >= 0) pumpWarehouseRecords.splice(existingIdx, 1);
        renderPumpWarehouseTable();
        return;
    }

    const dateStr = new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '. ');
    const nowTs = Date.now();

    const normalizedPumpsPayload = currentWarehousePumps.map(p => {
        const isActive = Number(p.state) === 1 || Boolean(p.active);
        return {
            active: isActive,
            state: isActive ? 1 : 0,
            fajta: p.fajta || p.type || '',
            type: p.fajta || p.type || '',
            gyariSzam: p.gyariSzam || p.serial || '',
            serial: p.gyariSzam || p.serial || '',
            tipus: p.tipus || p.model || '',
            model: p.tipus || p.model || '',
            jarokerekSzam: p.jarokerekSzam || p.impeller || '',
            impeller: p.jarokerekSzam || p.impeller || '',
            tulajdonos: p.tulajdonos || p.owner || '',
            owner: p.tulajdonos || p.owner || ''
        };
    });

    const payload = {
        telepules: currentWarehouseVisualTown,
        utca: currentWarehouseVisualStreet,
        settlementName: currentWarehouseVisualTown,
        streetName: currentWarehouseVisualStreet,
        pumps: normalizedPumpsPayload,
        megjegyzes: pNote,
        note: pNote,
        dateString: dateStr,
        userEmail: getLoggedInAdminEmail(),
        userName: getLoggedInAdminName(),
        updatedAt: nowTs,
        timestamp: nowTs
    };

    const existingIdx = pumpWarehouseRecords.findIndex(r => r.id === docId || (normalizeStreetName(r.settlementName) === normalizeStreetName(currentWarehouseVisualTown) && normalizeStreetName(r.streetName) === normalizeStreetName(currentWarehouseVisualStreet)));
    if (existingIdx >= 0) {
        pumpWarehouseRecords[existingIdx] = { ...pumpWarehouseRecords[existingIdx], ...payload, id: docId };
    } else {
        pumpWarehouseRecords.unshift({ id: docId, ...payload });
    }

    renderPumpWarehouseTable();

    // 400ms Debounced Automatic Auto-Save to Firestore
    if (webWarehouseSaveTimeout) clearTimeout(webWarehouseSaveTimeout);
    webWarehouseSaveTimeout = setTimeout(async () => {
        if (typeof firebase !== 'undefined') {
            try {
                const db = firebase.firestore();
                await db.collection("pump_warehouse").doc(docId).set(payload, { merge: true });
                console.log("✔ Auto-saved to Firestore (pump_warehouse):", docId);
            } catch (err) {
                console.error("❌ Firestore auto-save error (pump_warehouse):", err);
                alert("Mentési hiba: " + (err.message || err));
            }
        }
    }, 400);
}

let currentTransferPumpIdx = null;

function updateTransferTargetStreets(targetTown, selectedStreet) {
    const townEl = document.getElementById('transferTargetTown');
    const streetEl = document.getElementById('transferTargetStreet');
    if (!streetEl) return;

    const selectedTown = targetTown || (townEl ? townEl.value : currentWarehouseVisualTown);
    const streets = (streetMapData[selectedTown] || []).slice().sort((a, b) => a.localeCompare(b, 'hu'));

    const streetToSelect = selectedStreet || (selectedTown === currentWarehouseVisualTown ? currentWarehouseVisualStreet : (streets[0] || ''));

    streetEl.innerHTML = streets.map(s => `<option value="${s}" ${s === streetToSelect ? 'selected' : ''}>${s}</option>`).join('');
}

function promptTransferWarehousePump(pumpIdx) {
    saveCurrentWarehousePump(false);

    const filledIndices = [];
    currentWarehousePumps.forEach((p, i) => {
        const fajta = (p.fajta || p.type || '').trim();
        const serial = (p.gyariSzam || p.serial || '').trim();
        const model = (p.tipus || p.model || '').trim();
        const impeller = (p.jarokerekSzam || p.impeller || '').trim();
        const owner = (p.tulajdonos || p.owner || '').trim();
        const isActive = Number(p.state) === 1 || Boolean(p.active);

        if (fajta || serial || model || impeller || owner || isActive) {
            filledIndices.push(i);
        }
    });

    if (filledIndices.length === 0) {
        if (currentWarehousePumps && currentWarehousePumps.length > 0) {
            filledIndices.push(0);
        } else {
            alert("Nincs rögzített tartalék szivattyú adat az átvitelhez!");
            return;
        }
    }

    if (pumpIdx === undefined || pumpIdx === null) {
        pumpIdx = filledIndices[0];
    } else if (!filledIndices.includes(pumpIdx)) {
        pumpIdx = filledIndices[0];
    }

    currentTransferPumpIdx = pumpIdx;

    const defaultTowns = ["Apaj", "Kunszentmiklós", "Apostag", "Dunavecse", "Szabadszállás", "Kunadacs", "Szalkszentmárton", "Tass", "Kunpeszér"];
    const allTownOptions = [...new Set([...defaultTowns, ...Object.keys(streetMapData)])].sort((a, b) => a.localeCompare(b, 'hu'));
    const townSelectHTML = allTownOptions.map(t => `<option value="${t}" ${t === currentWarehouseVisualTown ? 'selected' : ''}>${t}</option>`).join('');

    let sourcePickerHTML = '';
    if (filledIndices.length > 1) {
        const options = filledIndices.map(i => {
            const wp = currentWarehousePumps[i];
            const name = wp.fajta || wp.type || 'Névtelen';
            const serial = wp.gyariSzam || wp.serial || 'Gyári szám nélkül';
            return `<option value="${i}" ${i === pumpIdx ? 'selected' : ''}>${i + 1}. sz. Tartalék szivattyú (${name} - ${serial})</option>`;
        }).join('');

        sourcePickerHTML = `
            <div style="margin-bottom: 14px; text-align: left;">
                <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Melyik tartalék szivattyút viszed át?</label>
                <select id="transferSourceSelect" onchange="currentTransferPumpIdx = parseInt(this.value, 10)" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 13px; font-weight: bold; color: #0f172a; background: #ffffff; outline: none;">
                    ${options}
                </select>
            </div>
        `;
    }

    let modal = document.getElementById('transferPumpModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'transferPumpModal';
        modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.65); justify-content: center; align-items: center; z-index: 99999; backdrop-filter: blur(4px); display: none;';
        document.body.appendChild(modal);
    }

    modal.innerHTML = `
        <div class="visual-modal-card" style="background: #ffffff; padding: 24px; border-radius: 16px; box-shadow: 0 10px 30px rgba(0,0,0,0.25); width: 100%; max-width: 480px; text-align: center; border: 1px solid #cbd5e1; box-sizing: border-box;">
            <div style="background: rgba(31, 110, 42, 0.1); width: 52px; height: 52px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 12px auto;">
                <span style="font-size: 26px; color: #1f6e2a;">⇄</span>
            </div>
            <h3 style="font-size: 18px; font-weight: bold; margin: 0 0 6px 0;" class="wh-card-title">Beépítés a Szivattyúkhoz</h3>
            <p style="font-size: 13px; font-weight: bold; color: #1f6e2a; margin: 0 0 14px 0;">Célhelyszín kiválasztása</p>

            ${sourcePickerHTML}

            <div style="margin-bottom: 14px; text-align: left;">
                <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Cél település:</label>
                <select id="transferTargetTown" onchange="updateTransferTargetStreets(this.value)" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 13px; font-weight: bold; color: #0f172a; background: #ffffff; outline: none;">
                    ${townSelectHTML}
                </select>
            </div>

            <div style="margin-bottom: 16px; text-align: left;">
                <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Cél utca / átemelő:</label>
                <select id="transferTargetStreet" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 13px; font-weight: bold; color: #0f172a; background: #ffffff; outline: none;">
                </select>
            </div>

            <p style="font-size: 12px; color: #64748b; margin: 0 0 18px 0; line-height: 1.4;">
                A meglévő üzemi szivattyú adatai felülíródnak a célhelyszínen, a raktári mezők pedig kiürülnek.
            </p>

            <div style="display: flex; gap: 12px; margin-bottom: 16px;">
                <button onclick="executeTransferWarehousePump(1)" style="flex: 1; background: #1f6e2a; color: white; border: none; padding: 12px 14px; border-radius: 10px; font-size: 13.5px; font-weight: bold; cursor: pointer; box-shadow: 0 2px 6px rgba(31,110,42,0.3);">
                    1. sz. Szivattyú helyére
                </button>
                <button onclick="executeTransferWarehousePump(2)" style="flex: 1; background: #1f6e2a; color: white; border: none; padding: 12px 14px; border-radius: 10px; font-size: 14px; font-weight: bold; cursor: pointer; box-shadow: 0 2px 6px rgba(31,110,42,0.3);">
                    2. sz. Szivattyú helyére
                </button>
            </div>

            <button onclick="closeTransferPumpModal()" style="width: 100%; background: #64748b; color: white; border: none; padding: 10px; border-radius: 10px; font-size: 14px; font-weight: bold; cursor: pointer;">
                Mégse
            </button>
        </div>
    `;

    modal.style.display = 'flex';
    updateTransferTargetStreets(currentWarehouseVisualTown, currentWarehouseVisualStreet);
}

function closeTransferPumpModal() {
    const modal = document.getElementById('transferPumpModal');
    if (modal) modal.style.display = 'none';
    currentTransferPumpIdx = null;
}

function executeTransferWarehousePump(targetPos) {
    try {
        if (currentTransferPumpIdx === null || currentTransferPumpIdx === undefined) {
            console.warn("Transfer error: currentTransferPumpIdx is null or undefined");
            alert("Kérjük válaszd ki a beépítendő szivattyút!");
            return;
        }
        const pumpIdx = currentTransferPumpIdx;
        const wp = currentWarehousePumps[pumpIdx];
        if (!wp) {
            console.warn("Transfer error: No warehouse pump found at index", pumpIdx);
            alert("Nem található a kiválasztott raktári szivattyú!");
            return;
        }

        if (webWarehouseSaveTimeout) {
            clearTimeout(webWarehouseSaveTimeout);
            webWarehouseSaveTimeout = null;
        }

        const dateStr = new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '. ');
        const nowTs = Date.now();

        const targetTownEl = document.getElementById('transferTargetTown');
        const targetStreetEl = document.getElementById('transferTargetStreet');
        const targetTown = targetTownEl && targetTownEl.value ? targetTownEl.value : currentWarehouseVisualTown;
        const targetStreet = targetStreetEl && targetStreetEl.value ? targetStreetEl.value : currentWarehouseVisualStreet;

        if (!targetTown || !targetStreet) {
            alert("Kérjük válaszd ki a cél települést és utcát!");
            return;
        }

        const pNoteEl = document.getElementById('webWhPNote');
        const pNote = pNoteEl ? pNoteEl.value : '';

        const sourceDocId = `${currentWarehouseVisualTown}_${currentWarehouseVisualStreet.replace(/ /g, "_")}`;
        const altSourceDocId = `${currentWarehouseVisualTown}_${currentWarehouseVisualStreet}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
        const targetDocId = `${targetTown}_${targetStreet.replace(/ /g, "_")}`;
        const altTargetDocId = `${targetTown}_${targetStreet}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');

        const sourceNormTown = normalizeStreetName(currentWarehouseVisualTown);
        const sourceNormStreet = normalizeStreetName(currentWarehouseVisualStreet);
        const targetNormTown = normalizeStreetName(targetTown);
        const targetNormStreet = normalizeStreetName(targetStreet);

        let existingPumpRec = pumpRecords.find(r => r.id === targetDocId || (normalizeStreetName(r.settlementName) === targetNormTown && normalizeStreetName(r.streetName) === targetNormStreet));

        // Step 1 & 2: Read existing operational pump at targetPos and save it to repair_pumps before overwriting
        let oldState = 0, oldType = '', oldSerial = '', oldModel = '', oldImpeller = '', oldOwner = '', oldNote = '';
        if (existingPumpRec) {
            oldNote = existingPumpRec.note || '';
            if (targetPos === 1) {
                oldState = existingPumpRec.pump1State || 0;
                oldType = existingPumpRec.pump1Type || '';
                oldSerial = existingPumpRec.pump1Serial || '';
                oldModel = existingPumpRec.pump1Model || '';
                oldImpeller = existingPumpRec.pump1Impeller || '';
                oldOwner = existingPumpRec.pump1Owner || '';
            } else {
                oldState = existingPumpRec.pump2State || 0;
                oldType = existingPumpRec.pump2Type || '';
                oldSerial = existingPumpRec.pump2Serial || '';
                oldModel = existingPumpRec.pump2Model || '';
                oldImpeller = existingPumpRec.pump2Impeller || '';
                oldOwner = existingPumpRec.pump2Owner || '';
            }
        }

        const hasOldPump = oldState > 0 || oldType !== '' || oldSerial !== '' || oldModel !== '' || oldImpeller !== '' || oldOwner !== '';

        if (hasOldPump) {
            const repairDocId = `${targetTown}_${targetStreet.replace(/ /g, "_")}`;
            const altRepairDocId = `${targetTown}_${targetStreet}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
            const nameToSave = getLoggedInAdminName();
            const repairPayload = {
                id: repairDocId,
                settlementName: targetTown,
                city: targetTown,
                telepules: targetTown,
                streetName: targetStreet,
                street: targetStreet,
                utca: targetStreet,
                state: 1, // Javításra vár
                status: "javitasra_var",
                pumpType: oldType,
                type: oldType,
                fajta: oldType,
                pumpSerial: oldSerial,
                serial: oldSerial,
                gyariSzam: oldSerial,
                pumpModel: oldModel,
                model: oldModel,
                tipus: oldModel,
                pumpImpeller: oldImpeller,
                impeller: oldImpeller,
                jarokerekSzam: oldImpeller,
                pumpOwner: oldOwner,
                owner: oldOwner,
                tulajdonos: oldOwner,
                note: oldNote || '',
                megjegyzes: oldNote || '',
                dateString: dateStr,
                date: dateStr,
                datum: dateStr,
                userEmail: getLoggedInAdminEmail(),
                timestamp: nowTs
            };
            if (nameToSave) {
                repairPayload.userName = nameToSave;
                repairPayload.recorderName = nameToSave;
                repairPayload.recordedBy = nameToSave;
                repairPayload.rogzito = nameToSave;
            }

            // Update local memory repairPumpsRecords IMMEDIATELY so it appears right away in UI
            const existingRepairIdx = repairPumpsRecords.findIndex(r =>
                r.id === repairDocId || r.id === altRepairDocId ||
                (normalizeStreetName(r.settlementName) === normalizeStreetName(targetTown) &&
                 normalizeStreetName(r.streetName) === normalizeStreetName(targetStreet))
            );
            if (existingRepairIdx >= 0) {
                repairPumpsRecords[existingRepairIdx] = { ...repairPumpsRecords[existingRepairIdx], ...repairPayload, id: repairDocId };
            } else {
                repairPumpsRecords.unshift(repairPayload);
            }

            if (typeof firebase !== 'undefined' && firebase.firestore) {
                try {
                    const db = firebase.firestore();
                    db.collection("repair_pumps").doc(repairDocId).set(repairPayload, { merge: true })
                        .then(() => {
                            if (altRepairDocId !== repairDocId) {
                                db.collection("repair_pumps").doc(altRepairDocId).delete().catch(() => {});
                            }
                        })
                        .catch(e => console.error("Repair pump save error:", e));
                } catch (e) {
                    console.error("Error saving old pump to repair_pumps on web:", e);
                }
            }
        }

        const transferType = wp.fajta || wp.type || '';
        const transferSerial = wp.gyariSzam || wp.serial || '';
        const transferModel = wp.tipus || wp.model || '';
        const transferImpeller = wp.jarokerekSzam || wp.impeller || '';
        const transferOwner = wp.tulajdonos || wp.owner || '';

        const pumpPayload = {
            settlementName: targetTown,
            streetName: targetStreet,
            telepules: targetTown,
            utca: targetStreet,
            userEmail: getLoggedInAdminEmail(),
            userName: getLoggedInAdminName(),
            dateString: dateStr,
            timestamp: nowTs,
            updatedAt: nowTs,
            note: existingPumpRec ? (existingPumpRec.note || '') : '',
            pump1State: existingPumpRec ? (existingPumpRec.pump1State || 0) : 0,
            pump1Type: existingPumpRec ? (existingPumpRec.pump1Type || '') : '',
            pump1Serial: existingPumpRec ? (existingPumpRec.pump1Serial || '') : '',
            pump1Model: existingPumpRec ? (existingPumpRec.pump1Model || '') : '',
            pump1Impeller: existingPumpRec ? (existingPumpRec.pump1Impeller || '') : '',
            pump1Owner: existingPumpRec ? (existingPumpRec.pump1Owner || '') : '',
            pump2State: existingPumpRec ? (existingPumpRec.pump2State || 0) : 0,
            pump2Type: existingPumpRec ? (existingPumpRec.pump2Type || '') : '',
            pump2Serial: existingPumpRec ? (existingPumpRec.pump2Serial || '') : '',
            pump2Model: existingPumpRec ? (existingPumpRec.pump2Model || '') : '',
            pump2Impeller: existingPumpRec ? (existingPumpRec.pump2Impeller || '') : '',
            pump2Owner: existingPumpRec ? (existingPumpRec.pump2Owner || '') : ''
        };

        if (targetPos === 1) {
            pumpPayload.pump1State = 1; // ● Üzemel
            pumpPayload.pump1Type = transferType;
            pumpPayload.pump1Serial = transferSerial;
            pumpPayload.pump1Model = transferModel;
            pumpPayload.pump1Impeller = transferImpeller;
            pumpPayload.pump1Owner = transferOwner;
        } else {
            pumpPayload.pump2State = 1; // ● Üzemel
            pumpPayload.pump2Type = transferType;
            pumpPayload.pump2Serial = transferSerial;
            pumpPayload.pump2Model = transferModel;
            pumpPayload.pump2Impeller = transferImpeller;
            pumpPayload.pump2Owner = transferOwner;
        }

        // 1. Update operational pump record locally AND save to Firestore immediately
        if (existingPumpRec) {
            const idx = pumpRecords.findIndex(r => r.id === existingPumpRec.id);
            if (idx >= 0) pumpRecords[idx] = { ...pumpRecords[idx], ...pumpPayload };
        } else {
            pumpRecords.unshift({ id: targetDocId, ...pumpPayload });
        }

        if (typeof firebase !== 'undefined' && firebase.firestore) {
            try {
                const db = firebase.firestore();
                db.collection("pump_records").doc(targetDocId).set(pumpPayload, { merge: true })
                    .then(() => console.log("✔ Saved transferred pump to pump_records in Firestore:", targetDocId))
                    .catch(e => console.error("✖ Save pump_records error:", e));
                if (altTargetDocId !== targetDocId) {
                    db.collection("pump_records").doc(altTargetDocId).delete().catch(() => {});
                }
            } catch (e) {
                console.error("Error saving pump_records on web:", e);
            }
        }

        // 2. Clear / Remove transferred source warehouse pump
        currentWarehousePumps.splice(pumpIdx, 1);

        const activeWarehousePumps = currentWarehousePumps.filter(p =>
            Number(p.state) === 1 || Boolean(p.active) ||
            (p.fajta || p.type || '').trim() !== '' ||
            (p.gyariSzam || p.serial || '').trim() !== '' ||
            (p.tipus || p.model || '').trim() !== '' ||
            (p.jarokerekSzam || p.impeller || '').trim() !== '' ||
            (p.tulajdonos || p.owner || '').trim() !== ''
        );

        const hasActiveWarehousePumps = activeWarehousePumps.length > 0;

        const existingWhIdx = pumpWarehouseRecords.findIndex(r =>
            r &&
            (r.id === sourceDocId ||
             (normalizeStreetName(r.settlementName) === sourceNormTown && normalizeStreetName(r.streetName) === sourceNormStreet))
        );
        const realSourceDocId = (existingWhIdx >= 0 && pumpWarehouseRecords[existingWhIdx].id) ? pumpWarehouseRecords[existingWhIdx].id : sourceDocId;

        if (!hasActiveWarehousePumps) {
            currentWarehousePumps = [{
                state: 0, active: false,
                type: '', fajta: '', serial: '', gyariSzam: '',
                model: '', tipus: '', impeller: '', jarokerekSzam: '', owner: '', tulajdonos: ''
            }];

            if (existingWhIdx >= 0) {
                pumpWarehouseRecords.splice(existingWhIdx, 1);
            }

            if (typeof firebase !== 'undefined' && firebase.firestore) {
                try {
                    const db = firebase.firestore();
                    db.collection("pump_warehouse").doc(realSourceDocId).delete()
                        .then(() => console.log("✔ Deleted empty source warehouse doc:", realSourceDocId))
                        .catch(e => console.error("✖ Firestore delete source warehouse error:", e));
                } catch (e) {
                    console.error("Error deleting source warehouse doc on web:", e);
                }
            }
        } else {
            const normalizedWarehousePumps = currentWarehousePumps.map(p => ({
                active: Number(p.state) === 1 || Boolean(p.active),
                state: (Number(p.state) === 1 || Boolean(p.active)) ? 1 : 0,
                fajta: p.fajta || p.type || '',
                type: p.fajta || p.type || '',
                gyariSzam: p.gyariSzam || p.serial || '',
                serial: p.gyariSzam || p.serial || '',
                tipus: p.tipus || p.model || '',
                model: p.tipus || p.model || '',
                jarokerekSzam: p.jarokerekSzam || p.impeller || '',
                impeller: p.jarokerekSzam || p.impeller || '',
                tulajdonos: p.tulajdonos || p.owner || '',
                owner: p.tulajdonos || p.owner || ''
            }));

            const warehousePayload = {
                id: realSourceDocId,
                telepules: currentWarehouseVisualTown,
                utca: currentWarehouseVisualStreet,
                settlementName: currentWarehouseVisualTown,
                streetName: currentWarehouseVisualStreet,
                pumps: normalizedWarehousePumps,
                megjegyzes: pNote,
                note: pNote,
                dateString: dateStr,
                userEmail: getLoggedInAdminEmail(),
                userName: getLoggedInAdminName(),
                updatedAt: nowTs,
                timestamp: nowTs
            };

            if (existingWhIdx >= 0) {
                pumpWarehouseRecords[existingWhIdx] = { ...pumpWarehouseRecords[existingWhIdx], ...warehousePayload, id: realSourceDocId };
            } else {
                pumpWarehouseRecords.unshift({ id: realSourceDocId, ...warehousePayload });
            }

            if (typeof firebase !== 'undefined' && firebase.firestore) {
                try {
                    const db = firebase.firestore();
                    db.collection("pump_warehouse").doc(realSourceDocId).set(warehousePayload, { merge: true })
                        .then(() => console.log("✔ Saved updated source warehouse doc:", realSourceDocId))
                        .catch(e => console.error("✖ Save source warehouse error:", e));
                } catch (e) {
                    console.error("Error saving updated warehouse doc on web:", e);
                }
            }
        }

        // 4. Update UI & Close Modals
        closeTransferPumpModal();
        closeWarehouseModal();
        renderWarehouseCardDOM(pNote);
        renderPumpTable();
        renderPumpWarehouseTable();
        updateAllHeaderCounters();
        showWebSuccessToast("Sikeresen átvíve a Szivattyúkhoz! A régi szivattyú átkerült a Javítandó szivattyúk közé.");
    } catch (err) {
        console.error("executeTransferWarehousePump error:", err);
        alert("Hiba történt az áthelyezés során: " + (err ? err.message : "Ismeretlen hiba"));
    }
}

function showWebSuccessToast(message) {
    let container = document.getElementById('webSuccessToastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'webSuccessToastContainer';
        container.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 999999; display: flex; flex-direction: column; gap: 10px; pointer-events: none;';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.style.cssText = 'background: #15803d; color: #ffffff; padding: 12px 20px; border-radius: 12px; font-size: 14px; font-weight: 700; box-shadow: 0 10px 25px rgba(0,0,0,0.25); display: flex; align-items: center; gap: 10px; pointer-events: auto; opacity: 0; transform: translateY(-10px); transition: all 0.3s ease; border: 1px solid #22c55e;';
    toast.innerHTML = `<span style="font-size: 18px;">✔</span> <span>${escapeHTML(message)}</span>`;

    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
    });

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }, 3500);
}

function renderWarehouseCardDOM(pNote) {
    const visualContainer = document.getElementById('pumpWarehouseVisualContainer');
    if (!visualContainer) return;

    const defaultTowns = ["Apaj", "Kunszentmiklós", "Apostag", "Dunavecse", "Szabadszállás", "Kunadacs", "Szalkszentmárton", "Tass", "Kunpeszér"];
    const allTownOptions = defaultTowns;

    let cardsHTML = '';

    currentWarehousePumps.forEach((p, idx) => {
        const chipClass = Number(p.state) === 1 || Boolean(p.active) ? 'chip-van' : 'chip-nincs';
        const chipText = Number(p.state) === 1 || Boolean(p.active) ? '● Van' : '● Nincs';
        const pOwnerVal = p.tulajdonos || p.owner || '';

        const ownerOptionsHTML = ['<option value=""></option>', ...allTownOptions.map(t => `<option value="${t}" ${t === pOwnerVal ? 'selected' : ''}>${t}</option>`)].join('');

        cardsHTML += `
            <div class="warehouse-card-box" style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 14px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); text-align: center; position: relative;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <h4 class="wh-card-title" style="font-size: 15px; font-weight: 600; margin: 0;">${idx + 1}. sz. Tartalék szivattyú</h4>
                    ${currentWarehousePumps.length > 1 ? `<button onclick="removeWarehousePumpCard(${idx})" title="Törlés" style="background: #fee2e2; color: #dc2626; border: 1px solid #fca5a5; border-radius: 6px; padding: 2px 8px; font-size: 12px; font-weight: bold; cursor: pointer;">🗑 Törlés</button>` : ''}
                </div>
                <div onclick="cycleWarehouseCube(${idx})" title="Kattints a státusz váltásához (Van / Nincs)!" class="wh-status-chip ${chipClass}">
                    ${chipText}
                </div>
                <div style="text-align: left; margin-bottom: 12px;">
                    <label class="pump-field-label">Fajtája</label>
                    <input type="text" id="webWhType_${idx}" value="${p.fajta || p.type || ''}" list="pumpTypeOptions" oninput="saveCurrentWarehousePump(false)" placeholder="" style="width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                </div>
                <div style="text-align: left; margin-bottom: 12px;">
                    <label class="pump-field-label">Gyári száma</label>
                    <input type="text" id="webWhSerial_${idx}" value="${p.gyariSzam || p.serial || ''}" oninput="saveCurrentWarehousePump(false)" autocomplete="off" spellcheck="false" placeholder="" style="width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                </div>
                <div style="text-align: left; margin-bottom: 12px;">
                    <label class="pump-field-label">Típus</label>
                    <input type="text" id="webWhModel_${idx}" value="${p.tipus || p.model || ''}" oninput="saveCurrentWarehousePump(false)" autocomplete="off" spellcheck="false" placeholder="" style="width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                </div>
                <div style="text-align: left; margin-bottom: 12px;">
                    <label class="pump-field-label">Járókerék száma</label>
                    <input type="text" id="webWhImpeller_${idx}" value="${p.jarokerekSzam || p.impeller || ''}" oninput="saveCurrentWarehousePump(false)" autocomplete="off" spellcheck="false" placeholder="" style="width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                </div>
                <div style="text-align: left; margin-bottom: 12px;">
                    <label class="pump-field-label">Tulajdonos</label>
                    <div style="position: relative;">
                        <input type="text" id="webWhOwner_${idx}" value="${pOwnerVal}" list="townOwnerOptions" oninput="saveCurrentWarehousePump(false)" placeholder="" style="width: 100%; padding: 10px 32px 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box;">
                        ${pOwnerVal ? `<span onclick="clearWebInput('webWhOwner_${idx}')" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-size: 14px; font-weight: bold; color: #94a3b8; cursor: pointer; user-select: none;" title="Mező törlése">✕</span>` : ''}
                    </div>
                </div>
            </div>
        `;
    });

    visualContainer.innerHTML = `
        <div class="visual-modal-card" style="border-radius: 16px; box-shadow: 0 8px 24px rgba(0,0,0,0.12); max-width: 680px; margin: 0 auto; overflow: hidden; border: 1px solid #cbd5e1;">
            <div class="visual-modal-header">
                <div>
                    <h3 style="font-size: 20px; font-weight: bold; margin: 0; color: #ffffff;">${currentWarehouseVisualStreet}</h3>
                    <p style="font-size: 13px; color: #e0f7fa; margin-top: 2px;">${currentWarehouseVisualTown} • Szivattyú Raktár (Tartalék szivattyúk)</p>
                </div>
                <button onclick="closeWarehouseModal()" style="background: rgba(255,255,255,0.2); border: none; color: white; padding: 6px 14px; border-radius: 20px; font-weight: bold; cursor: pointer; font-size: 13px;">✕ Bezárás</button>
            </div>

            <div style="padding: 20px;">
                <div style="display: flex; gap: 10px; width: 100%; margin-bottom: 16px;">
                    <button onclick="addWarehousePumpCard()" class="custom-tooltip-btn btn-wh-add" data-tooltip="Újabb tartalék szivattyú kártya hozzáadása ehhez az átemelőhöz (2. sz., 3. sz., stb.).">
                        + További tartalék szivattyú
                    </button>
                    <button onclick="promptTransferWarehousePump()" class="custom-tooltip-btn green-tooltip-btn btn-wh-transfer" data-tooltip="A raktári szivattyú adatainak átvitele az üzemi Szivattyú Nyilvántartásba (kiválasztható település, utca és 1./2. szivattyú helyére), a raktári mezők egyidejű kiürítésével.">
                        ⇄ Beépítés a Szivattyúkhoz
                    </button>
                </div>

                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px;">
                    ${cardsHTML}
                </div>

                <div class="pump-note-box" style="margin-top: 16px; border-radius: 14px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.04);">
                    <label class="pump-card-title" style="display: block; font-size: 13px; font-weight: bold; margin-bottom: 6px;">📝 Megjegyzés / Észrevételek</label>
                    <textarea id="webWhPNote" oninput="saveCurrentWarehousePump(false)" placeholder="" style="width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 14px; outline: none; box-sizing: border-box; resize: vertical; min-height: 60px;">${pNote || ''}</textarea>
                </div>
            </div>
        </div>
    `;
}

function renderPumpWarehouseTable() {
    const tbody = document.getElementById('pumpTableBody') || document.getElementById('pumpWarehouseTableBody');
    const plantFilterEl = document.getElementById('pumpPlantFilter') || document.getElementById('pumpWarehousePlantFilter');
    const plantFilter = plantFilterEl ? plantFilterEl.value : 'ALL';
    const statusFilter = selectedPumpWarehouseStatusValue || 'ALL';
    const searchEl = document.getElementById('pumpSearch') || document.getElementById('pumpWarehouseSearch');
    const searchQuery = searchEl ? searchEl.value.trim().toLowerCase() : '';
    const pageSizeEl = document.getElementById('pumpPageSize') || document.getElementById('pumpWarehousePageSize');
    const pageSizeVal = pageSizeEl ? pageSizeEl.value : '25';

    if (!tbody) return;
    tbody.innerHTML = '';

    const headerRow = document.getElementById('pumpTableHeaderRow') || document.getElementById('pumpWarehouseTableHeaderRow');
    if (headerRow) {
        if (currentWarehouseSubTab === 'repair') {
            headerRow.innerHTML = `
                <th style="width: 12%;">Frissítés Dátuma</th>
                <th style="width: 12%;">Település</th>
                <th style="width: 16%;">Utca</th>
                <th style="width: 12%;">Állapot</th>
                <th style="width: 23%;">Szivattyú Adatai</th>
                <th style="width: 13%;">Megjegyzés</th>
                <th style="width: 12%; white-space: nowrap;">Rögzítő Neve</th>
            `;
        } else {
            headerRow.innerHTML = `
                <th style="width: 12%;">Frissítés Dátuma</th>
                <th style="width: 12%;">Település</th>
                <th style="width: 16%;">Utca</th>
                <th style="width: 10%;">Állapot</th>
                <th style="width: 25%;">Raktári Szivattyúk</th>
                <th style="width: 13%;">Megjegyzés</th>
                <th style="width: 12%; white-space: nowrap;">Rögzítő Neve</th>
            `;
        }
    }

    const townsToInclude = (plantFilter === 'ALL' ? Object.keys(streetMapData) : [plantFilter]);

    let allRows = [];

    townsToInclude.forEach(town => {
        const streets = streetMapData[town] || [];
        streets.forEach(street => {
            const normTown = normalizeStreetName(town);
            const normStreet = normalizeStreetName(street);

            if (currentWarehouseSubTab === 'repair') {
                const record = repairPumpsRecords.find(r =>
                    r &&
                    (normalizeStreetName(r.settlementName) === normTown || normalizeStreetName(r.settlementName) === normalizeStreetName(town)) &&
                    (normalizeStreetName(r.streetName) === normStreet || normalizeStreetName(r.streetName) === normalizeStreetName(street))
                );

                const repState = record ? Number(record.state !== undefined ? record.state : 0) : 0;
                const hasRepairData = record && (
                    (record.pumpType || record.type || record.fajta || '').trim() !== '' ||
                    (record.pumpSerial || record.serial || record.gyariSzam || '').trim() !== '' ||
                    (record.pumpModel || record.model || record.tipus || '').trim() !== '' ||
                    (record.pumpImpeller || record.impeller || record.jarokerekSzam || '').trim() !== '' ||
                    (record.pumpOwner || record.owner || record.tulajdonos || '').trim() !== '' ||
                    (record.note || record.notes || record.megjegyzes || '').trim() !== '' ||
                    repState === 1 || repState === 2
                );

                let statusKey = 'NINCS';
                let statusBadge = '<span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 5px 12px; border-radius: 20px; font-size: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">● Nincs</span>';

                if (hasRepairData) {
                    if (repState === 2 || (record && record.status === 'javitas_bekuldve')) {
                        statusKey = 'BEKULDVE';
                        statusBadge = '<span style="background: #f59e0b; color: #0f172a; font-weight: 800; padding: 5px 12px; border-radius: 20px; font-size: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">● Javításra beküldve</span>';
                    } else if (repState === 1 || (record && record.status === 'javitasra_var')) {
                        statusKey = 'VARA';
                        statusBadge = '<span style="background: #2e7d32; color: #ffffff; font-weight: 800; padding: 5px 12px; border-radius: 20px; font-size: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">● Javításra vár</span>';
                    }
                }

                let pumpsSummary = '-';
                if (hasRepairData) {
                    const pType = record ? (record.pumpType || record.type || record.fajta || '') : '';
                    const pSerial = record ? (record.pumpSerial || record.serial || record.gyariSzam || '') : '';
                    const pModel = record ? (record.pumpModel || record.model || record.tipus || '') : '';
                    const pImpeller = record ? (record.pumpImpeller || record.impeller || record.jarokerekSzam || '') : '';
                    const pOwner = record ? (record.pumpOwner || record.owner || record.tulajdonos || '') : '';

                    const parts = [
                        pType,
                        pSerial,
                        pModel,
                        pImpeller ? `j.k: ${pImpeller}` : '',
                        pOwner ? `tul: ${pOwner}` : ''
                    ].filter(Boolean).join(' | ');

                    pumpsSummary = `<div style="font-size: 14.5px; font-weight: 700; white-space: nowrap;">${escapeHTML(parts || 'Javítandó szivattyú')}</div>`;
                }

                allRows.push({
                    town: town,
                    street: street,
                    statusKey: statusKey,
                    statusBadge: statusBadge,
                    pumpsSummary: pumpsSummary,
                    note: hasRepairData ? (record.note || record.notes || record.megjegyzes || '-') : '-',
                    dateString: hasRepairData ? (record.dateString || record.date || record.datum || '-') : '-',
                    userName: hasRepairData ? (record.userName || record.recorderName || record.recordedBy || record.user || record.rogzito || '-') : '-'
                });
            } else {
                const record = pumpWarehouseRecords.find(r =>
                    r &&
                    (normalizeStreetName(r.settlementName) === normTown || normalizeStreetName(r.settlementName) === normalizeStreetName(town)) &&
                    (normalizeStreetName(r.streetName) === normStreet || normalizeStreetName(r.streetName) === normalizeStreetName(street))
                );

                const pumps = record && Array.isArray(record.pumps) ? record.pumps : [];
                const hasWarehouseData = record && (
                    pumps.some(p => Number(p.state) === 1 || Boolean(p.active) || (p.type || p.fajta || '').trim() !== '' || (p.serial || p.gyariSzam || '').trim() !== '') ||
                    (record.note || record.megjegyzes || '').trim() !== ''
                );
                const statusKey = hasWarehouseData ? 'VAN' : 'NINCS';
                const statusBadge = hasWarehouseData
                    ? '<span style="background: #15803d; color: #ffffff; font-weight: 800; padding: 5px 12px; border-radius: 20px; font-size: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">● Van</span>'
                    : '<span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 5px 12px; border-radius: 20px; font-size: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">● Nincs</span>';

                let pumpsSummary = '-';
                if (pumps.length > 0) {
                    const activePumps = pumps.filter(p => p.type || p.serial || p.model || p.owner);
                    if (activePumps.length > 0) {
                        pumpsSummary = activePumps.map((p, i) => {
                            const parts = [p.type, p.model, p.serial, p.impeller ? `j.k: ${p.impeller}` : '', p.owner ? `tul: ${p.owner}` : ''].filter(Boolean).join(' | ');
                            return `<div style="font-size: 14.5px; font-weight: 700;"><strong>${i + 1}.</strong> ${parts || 'Tartalék szivattyú'}</div>`;
                        }).join('');
                    }
                }

                allRows.push({
                    town: town,
                    street: street,
                    statusKey: statusKey,
                    statusBadge: statusBadge,
                    pumpsSummary: pumpsSummary,
                    note: record ? (record.note || '-') : '-',
                    dateString: record ? (record.dateString || '-') : '-',
                    userName: record ? (record.userName || record.recorderName || record.recordedBy || record.user || record.rogzito || '-') : '-'
                });
            }
        });
    });

    if (statusFilter !== 'ALL' && statusFilter !== 'all') {
        if (currentWarehouseSubTab === 'repair' || currentPumpSubTab === 'repair') {
            allRows = allRows.filter(r => {
                if (statusFilter === '0' || statusFilter === 'NINCS' || statusFilter === 'nincs') return r.statusKey === 'NINCS';
                if (statusFilter === '1' || statusFilter === 'VARA' || statusFilter === 'javitasra_var') return r.statusKey === 'VARA';
                if (statusFilter === '2' || statusFilter === 'BEKULDVE' || statusFilter === 'javitas_bekuldve') return r.statusKey === 'BEKULDVE';
                return true;
            });
        } else {
            allRows = allRows.filter(r => r.statusKey === statusFilter);
        }
    }

    if (searchQuery) {
        allRows = allRows.filter(r =>
            (r.town || '').toLowerCase().includes(searchQuery) ||
            (r.street || '').toLowerCase().includes(searchQuery) ||
            (r.statusKey || '').toLowerCase().includes(searchQuery) ||
            (r.pumpsSummary || '').toLowerCase().includes(searchQuery) ||
            (r.note || '').toLowerCase().includes(searchQuery) ||
            (r.userName || '').toLowerCase().includes(searchQuery)
        );
    }

    const isRepairTab = currentWarehouseSubTab === 'repair' || currentPumpSubTab === 'repair';
    const emptyMsg = isRepairTab
        ? 'Nincs a szűrésnek megfelelő javítandó szivattyú adat.'
        : 'Nincs a szűrésnek megfelelő raktári szivattyú adat.';
    const itemLabel = isRepairTab
        ? 'javítandó helyszín'
        : 'raktári helyszín';

    const totalCount = allRows.length;
    const { startIndex, endIndex, validPage } = buildPaginationControls(
        'pumpWarehousePaginationControls',
        'pumpWarehouseSummaryCount',
        currentPumpWarehousePage,
        totalCount,
        pageSizeVal,
        (newPage) => {
            currentPumpWarehousePage = newPage;
            renderPumpWarehouseTable();
        },
        itemLabel
    );
    currentPumpWarehousePage = validPage;

    const displayList = allRows.slice(startIndex, endIndex);

    if (displayList.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `<td colspan="7" style="text-align: center; color: #64748b; padding: 24px; font-size: 14px;">${emptyMsg}</td>`;
        tbody.appendChild(row);
        return;
    }

    displayList.forEach(item => {
        const row = document.createElement('tr');
        row.style.cursor = 'pointer';
        row.title = 'Kattints a sorra a raktári szivattyúk szerkesztéséhez!';
        row.onclick = () => {
            openWarehouseVisualView(item.town, item.street);
        };
        row.innerHTML = `
            <td><strong>${escapeHTML(item.dateString)}</strong></td>
            <td><span class="settlement-badge">${escapeHTML(item.town)}</span></td>
            <td><strong>${escapeHTML(item.street)}</strong></td>
            <td>${item.statusBadge}</td>
            <td class="pump-summary-cell">${item.pumpsSummary}</td>
            <td style="color: #334155; font-size: 13px; font-weight: 500;">${escapeHTML(item.note)}</td>
            <td style="white-space: nowrap;"><strong class="uploader-name-cell">${escapeHTML(item.userName && String(item.userName).trim() !== '' ? item.userName : (item.recorderName || item.recordedBy || item.user || item.rogzito || '-'))}</strong></td>
        `;
        tbody.appendChild(row);
    });

    applySavedColumnConfigToTable('bviz_cols_raktar');
}

function exportWarehouseToExcel() {
    const plantFilter = document.getElementById('pumpWarehousePlantFilter') ? document.getElementById('pumpWarehousePlantFilter').value : 'ALL';
    const statusFilter = document.getElementById('pumpWarehouseStatusFilter') ? document.getElementById('pumpWarehouseStatusFilter').value : 'ALL';
    const searchQuery = document.getElementById('pumpWarehouseSearch') ? document.getElementById('pumpWarehouseSearch').value.trim().toLowerCase() : '';

    const townsToInclude = (plantFilter === 'ALL' ? Object.keys(streetMapData) : [plantFilter]);

    let exportRows = [];

    townsToInclude.forEach(town => {
        const streets = (streetMapData[town] || []).slice().sort((a, b) => a.localeCompare(b, 'hu'));
        streets.forEach(street => {
            const normTown = normalizeStreetName(town);
            const normStreet = normalizeStreetName(street);

            const record = pumpWarehouseRecords.find(r =>
                normalizeStreetName(r.settlementName) === normTown &&
                normalizeStreetName(r.streetName) === normStreet
            );

            const pumps = record && Array.isArray(record.pumps) ? record.pumps : [];

            pumps.forEach((p, idx) => {
                exportRows.push({
                    town: town,
                    street: street,
                    status: Number(p.state) === 1 ? 'Van' : 'Nincs',
                    pumpNum: `${idx + 1}. sz. Tartalék`,
                    type: p.type || '',
                    serial: p.serial || '',
                    model: p.model || '',
                    impeller: p.impeller || '',
                    owner: p.owner || '',
                    note: record ? (record.note || '') : ''
                });
            });

            if (pumps.length === 0) {
                exportRows.push({
                    town: town,
                    street: street,
                    status: 'Nincs',
                    pumpNum: '1. sz. Tartalék',
                    type: '',
                    serial: '',
                    model: '',
                    impeller: '',
                    owner: '',
                    note: record ? (record.note || '') : ''
                });
            }
        });
    });

    if (statusFilter !== 'ALL') {
        exportRows = exportRows.filter(r => (statusFilter === 'VAN' && r.status === 'Van') || (statusFilter === 'NINCS' && r.status === 'Nincs'));
    }

    if (searchQuery) {
        exportRows = exportRows.filter(r =>
            (r.town || '').toLowerCase().includes(searchQuery) ||
            (r.street || '').toLowerCase().includes(searchQuery) ||
            (r.status || '').toLowerCase().includes(searchQuery) ||
            (r.type || '').toLowerCase().includes(searchQuery) ||
            (r.serial || '').toLowerCase().includes(searchQuery) ||
            (r.model || '').toLowerCase().includes(searchQuery) ||
            (r.owner || '').toLowerCase().includes(searchQuery) ||
            (r.note || '').toLowerCase().includes(searchQuery)
        );
    }

    if (exportRows.length === 0) {
        alert("Nincs letölthető raktári szivattyú adat!");
        return;
    }

    if (typeof XLSX === 'undefined') {
        alert("Hiba: Az Excel (SheetJS) könyvtár nincs betöltve!");
        return;
    }

    const dataForSheet = [
        ["Település", "Utca", "Állapot", "Szivattyú", "Fajtája", "Gyári száma", "Típus", "Járókerék száma", "Tulajdonos", "Megjegyzés"]
    ];

    exportRows.forEach(item => {
        dataForSheet.push([
            item.town,
            item.street,
            item.status,
            item.pumpNum,
            item.type,
            item.serial,
            item.model,
            item.impeller,
            item.owner,
            item.note
        ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(dataForSheet);
    ws['!cols'] = [
        { wch: 20 }, { wch: 30 }, { wch: 12 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 20 }, { wch: 30 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Szivattyú Raktár");

    const dateStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Szivattyu_raktar_${dateStr}.xlsx`);
}

function applyRename(town, street) {
    if (!street) return street;
    const t = String(town || 'Apaj').trim();
    const s = String(street).trim();
    const normTown = normalizeStreetName(t);
    const normStreet = normalizeStreetName(s);
    if (normTown === 'apaj') {
        if (normStreet.includes('dobo') && (normStreet.includes('ii') || normStreet.includes('2'))) {
            return 'II. számú Dobó I. u. (Játszótér)';
        }
    }
    return s;
}

function normalizeStreetName(str) {
    if (str === undefined || str === null) return '';
    return String(str)
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, '');
}

function isDummyStreetName(str) {
    if (str === undefined || str === null) return true;
    const clean = String(str).trim();
    if (!clean) return true;
    const norm = normalizeStreetName(clean);
    if (!norm) return true;
    if (norm === 'helyszin' ||
        norm === 'utca' ||
        norm === 'helyszinutca' ||
        norm === 'utcahelyszin' ||
        norm.endsWith('helyszin') ||
        norm.includes('1szhelyszin') ||
        norm.includes('2szhelyszin') ||
        norm.includes('3szhelyszin')
    ) {
        return true;
    }
    return false;
}

function updateAllHeaderCounters() {
    try {
        ensureStreetMapDataIntegrity();
        const allTowns = Object.keys(streetMapData);
        if (allTowns.length === 0) return;

        // 1. Villanyórák (Meters)
        const elecFilterEl = document.getElementById('plantFilter');
        const elecPlantFilter = elecFilterEl ? elecFilterEl.value : 'ALL';
        const elecTowns = (elecPlantFilter === 'ALL' || !elecPlantFilter) ? allTowns : [elecPlantFilter];

        let totalMeters = 0;
        let recordedMeters = 0;
        elecTowns.forEach(town => {
            const streets = streetMapData[town] || [];
            const normTown = normalizeStreetName(town);
            streets.forEach(street => {
                totalMeters++;
                const normStreet = normalizeStreetName(street);
                const sameMeterReadings = (electricityReadings || []).filter(r =>
                    r &&
                    normalizeStreetName(r.settlementName) === normTown &&
                    normalizeStreetName(r.meterName) === normStreet
                ).sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));

                const latestReading = sameMeterReadings.length > 0 ? sameMeterReadings[0] : null;
                const parsedDay = parseKwhValue(latestReading ? latestReading.dayKwh : null);
                if (parsedDay !== null && parsedDay > 0) {
                    recordedMeters++;
                }
            });
        });

        // 2. Takarítás (Cleaning)
        const cleanFilterEl = document.getElementById('cleaningPlantFilter');
        const cleanPlantFilter = cleanFilterEl ? cleanFilterEl.value : 'ALL';
        const cleanTowns = (cleanPlantFilter === 'ALL' || !cleanPlantFilter) ? allTowns : [cleanPlantFilter];

        let totalCleaning = 0;
        let recordedCleaning = 0;
        const nowMs = Date.now();

        cleanTowns.forEach(town => {
            const streets = streetMapData[town] || [];
            const normTown = normalizeStreetName(town);
            streets.forEach(street => {
                totalCleaning++;
                const normStreet = normalizeStreetName(street);
                const sameCleaningRecords = (cleaningRecords || []).filter(r =>
                    r &&
                    normalizeStreetName(r.settlementName) === normTown &&
                    normalizeStreetName(r.streetName) === normStreet
                ).sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));

                const latestCleaning = sameCleaningRecords.length > 0 ? sameCleaningRecords[0] : null;
                if (latestCleaning && latestCleaning.timestamp) {
                    const daysAgo = (nowMs - Number(latestCleaning.timestamp)) / (1000 * 60 * 60 * 24);
                    if (daysAgo <= 90) {
                        recordedCleaning++;
                    }
                }
            });
        });

        // 3. Szivattyúk / Raktár / Javítandó (Pumps / Warehouse / Repair)
        const pumpFilterEl = document.getElementById('pumpPlantFilter') || document.getElementById('pumpWarehousePlantFilter');
        const pumpPlantFilter = pumpFilterEl ? pumpFilterEl.value : 'ALL';
        const pumpTowns = (pumpPlantFilter === 'ALL' || !pumpPlantFilter) ? allTowns : [pumpPlantFilter];

        let totalPump = 0;
        let recordedPump = 0;
        let totalWarehouse = 0;
        let recordedWarehouse = 0;
        let totalRepair = 0;
        let recordedRepair = 0;

        pumpTowns.forEach(town => {
            const streets = streetMapData[town] || [];
            const normTown = normalizeStreetName(town);
            streets.forEach(street => {
                const normStreet = normalizeStreetName(street);

                // Szivattyúk (Operational Pumps - individual pump count)
                totalPump += 2;
                const pumpRecord = (pumpRecords || []).find(r =>
                    r &&
                    normalizeStreetName(r.settlementName) === normTown &&
                    normalizeStreetName(r.streetName) === normStreet
                );
                if (pumpRecord) {
                    const p1HasData = Number(pumpRecord.pump1State) > 0 ||
                        (pumpRecord.pump1Type || '').trim() !== '' ||
                        (pumpRecord.pump1Serial || '').trim() !== '' ||
                        (pumpRecord.pump1Model || '').trim() !== '' ||
                        (pumpRecord.pump1Impeller || '').trim() !== '' ||
                        (pumpRecord.pump1Owner || '').trim() !== '';
                    if (p1HasData) recordedPump++;

                    const p2HasData = Number(pumpRecord.pump2State) > 0 ||
                        (pumpRecord.pump2Type || '').trim() !== '' ||
                        (pumpRecord.pump2Serial || '').trim() !== '' ||
                        (pumpRecord.pump2Model || '').trim() !== '' ||
                        (pumpRecord.pump2Impeller || '').trim() !== '' ||
                        (pumpRecord.pump2Owner || '').trim() !== '';
                    if (p2HasData) recordedPump++;
                }

                // Raktár (Warehouse Reserve Pumps - individual pump count)
                totalWarehouse += 2;
                const warehouseRecord = (pumpWarehouseRecords || []).find(r =>
                    r &&
                    normalizeStreetName(r.settlementName) === normTown &&
                    normalizeStreetName(r.streetName) === normStreet
                );
                if (warehouseRecord && Array.isArray(warehouseRecord.pumps)) {
                    warehouseRecord.pumps.forEach(p => {
                        const pHasData = Number(p.state) === 1 || Boolean(p.active) ||
                            (p.type || p.fajta || '').trim() !== '' ||
                            (p.serial || p.gyariSzam || '').trim() !== '' ||
                            (p.model || p.tipus || '').trim() !== '' ||
                            (p.impeller || p.jarokerekSzam || '').trim() !== '' ||
                            (p.owner || p.tulajdonos || '').trim() !== '';
                        if (pHasData) recordedWarehouse++;
                    });
                }

                // Javítandó (Repair Pumps - individual pump count)
                totalRepair += 2;
                const repairRecord = (repairPumpsRecords || []).find(r =>
                    r &&
                    (normalizeStreetName(r.settlementName) === normTown || normalizeStreetName(r.settlementName) === normalizeStreetName(town)) &&
                    (normalizeStreetName(r.streetName) === normStreet || normalizeStreetName(r.streetName) === normalizeStreetName(street))
                );
                if (repairRecord) {
                    const repSt = Number(repairRecord.state);
                    const pHasData = (repSt === 1 || repSt === 2 || repairRecord.status === 'javitasra_var' || repairRecord.status === 'javitas_bekuldve') ||
                        (repairRecord.pumpType || repairRecord.type || repairRecord.fajta || '').trim() !== '' ||
                        (repairRecord.pumpSerial || repairRecord.serial || repairRecord.gyariSzam || '').trim() !== '' ||
                        (repairRecord.pumpModel || repairRecord.model || repairRecord.tipus || '').trim() !== '';
                    if (pHasData && repSt !== 0) recordedRepair++;
                }
            });
        });

        // 1. Villanyórák Header DOM Update
        const leolvasottEl = document.getElementById('leolvasott-count');
        const osszesEl = document.getElementById('osszes-count');
        const hatralevoContainer = document.getElementById('hatralevo-container');
        const progressBar = document.getElementById('haviProgressBar');
        if (leolvasottEl && osszesEl && hatralevoContainer) {
            const remainingMeters = Math.max(0, totalMeters - recordedMeters);
            const progressPercent = totalMeters > 0 ? Math.min(100, Math.round((recordedMeters / totalMeters) * 100)) : 0;
            leolvasottEl.textContent = recordedMeters;
            osszesEl.textContent = totalMeters;
            if (remainingMeters === 0 && totalMeters > 0) {
                hatralevoContainer.innerHTML = '<span style="background: #15803d; color: #ffffff; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: bold;">Kész!</span>';
            } else {
                hatralevoContainer.innerHTML = `Még <span id="hatralevo-count" class="count-remaining" style="font-weight: 800;">${remainingMeters}</span> db`;
            }
            if (progressBar) progressBar.style.width = `${progressPercent}%`;
        }

        // 2. Takarítás Header DOM Update
        const leolvasottElCleaning = document.getElementById('leolvasott-count-cleaning');
        const osszesElCleaning = document.getElementById('osszes-count-cleaning');
        const hatralevoContainerCleaning = document.getElementById('hatralevo-container-cleaning');
        const progressBarCleaning = document.getElementById('haviProgressBar-cleaning');
        if (leolvasottElCleaning && osszesElCleaning && hatralevoContainerCleaning) {
            const remainingCleaning = Math.max(0, totalCleaning - recordedCleaning);
            const progressPercentCleaning = totalCleaning > 0 ? Math.min(100, Math.round((recordedCleaning / totalCleaning) * 100)) : 0;
            leolvasottElCleaning.textContent = recordedCleaning;
            osszesElCleaning.textContent = totalCleaning;
            if (remainingCleaning === 0 && totalCleaning > 0) {
                hatralevoContainerCleaning.innerHTML = '<span style="background: #15803d; color: #ffffff; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: bold;">Kész!</span>';
            } else {
                hatralevoContainerCleaning.innerHTML = `Még <span id="hatralevo-count-cleaning" class="count-remaining" style="font-weight: 800;">${remainingCleaning}</span> db`;
            }
            if (progressBarCleaning) progressBarCleaning.style.width = `${progressPercentCleaning}%`;
        }

        // 3. Szivattyúk / Raktár / Javítandó Header DOM Update
        const leolvasottElPump = document.getElementById('leolvasott-count-pump');
        const osszesElPump = document.getElementById('osszes-count-pump');
        const hatralevoContainerPump = document.getElementById('hatralevo-container-pump');
        const progressBarPump = document.getElementById('haviProgressBar-pump');
        if (leolvasottElPump && osszesElPump && hatralevoContainerPump) {
            let activeRecorded = recordedPump;
            let activeTotal = totalPump;
            let labelText = "⚙️ Rögzített";

            if (currentPumpSubTab === 'warehouse') {
                activeRecorded = recordedWarehouse;
                activeTotal = totalWarehouse;
                labelText = "📦 Raktáron lévő";
            } else if (currentPumpSubTab === 'repair') {
                activeRecorded = recordedRepair;
                activeTotal = totalRepair;
                labelText = "🔧 Javítás alatt";
            } else {
                activeRecorded = recordedPump;
                activeTotal = totalPump;
                labelText = "⚙️ Rögzített üzemelő";
            }

            const remainingPump = Math.max(0, activeTotal - activeRecorded);
            const progressPercentPump = activeTotal > 0 ? Math.min(100, Math.round((activeRecorded / activeTotal) * 100)) : 0;

            leolvasottElPump.textContent = activeRecorded;
            osszesElPump.textContent = activeTotal;

            const mainTextEl = document.querySelector('#havi-osszesito-pump .havi-main-text');
            if (mainTextEl) {
                mainTextEl.innerHTML = `${labelText}: <span id="leolvasott-count-pump" class="count-highlight">${activeRecorded}</span> / <span id="osszes-count-pump" class="count-total">${activeTotal}</span>`;
            }

            if (remainingPump === 0 && activeTotal > 0) {
                hatralevoContainerPump.innerHTML = '<span style="background: #15803d; color: #ffffff; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: bold;">Kész!</span>';
            } else {
                hatralevoContainerPump.innerHTML = `Még <span id="hatralevo-count-pump" class="count-remaining" style="font-weight: 800;">${remainingPump}</span> db`;
            }
            if (progressBarPump) progressBarPump.style.width = `${progressPercentPump}%`;
        }

        // 4. Legacy Warehouse Header DOM Update
        const leolvasottElWarehouse = document.getElementById('leolvasott-count-warehouse');
        const osszesElWarehouse = document.getElementById('osszes-count-warehouse');
        const hatralevoContainerWarehouse = document.getElementById('hatralevo-container-warehouse');
        const progressBarWarehouse = document.getElementById('haviProgressBar-warehouse');
        if (leolvasottElWarehouse && osszesElWarehouse && hatralevoContainerWarehouse) {
            const remainingWarehouse = Math.max(0, totalWarehouse - recordedWarehouse);
            const progressPercentWarehouse = totalWarehouse > 0 ? Math.min(100, Math.round((recordedWarehouse / totalWarehouse) * 100)) : 0;
            leolvasottElWarehouse.textContent = recordedWarehouse;
            osszesElWarehouse.textContent = totalWarehouse;
            if (remainingWarehouse === 0 && totalWarehouse > 0) {
                hatralevoContainerWarehouse.innerHTML = '<span style="background: #15803d; color: #ffffff; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: bold;">Kész!</span>';
            } else {
                hatralevoContainerWarehouse.innerHTML = `Még <span id="hatralevo-count-warehouse" class="count-remaining" style="font-weight: 800;">${remainingWarehouse}</span> db`;
            }
            if (progressBarWarehouse) progressBarWarehouse.style.width = `${progressPercentWarehouse}%`;
        }
    } catch (e) {
        console.warn("updateAllHeaderCounters error:", e);
    }
}

function updateMonthlyProgressSummaryWeb() {
    updateAllHeaderCounters();
}

function renderTable() {
    try {
        ensureStreetMapDataIntegrity();
        const tbody = document.getElementById('readingsTableBody');
        const plantFilter = document.getElementById('plantFilter') ? document.getElementById('plantFilter').value : 'ALL';
        const statusFilter = selectedElectricityStatusValue || (document.getElementById('electricityStatusFilter') ? document.getElementById('electricityStatusFilter').value : 'ALL');
        const searchQuery = document.getElementById('electricitySearch') ? String(document.getElementById('electricitySearch').value ?? '').trim().toLowerCase() : '';
        const pageSizeVal = document.getElementById('electricityPageSize') ? document.getElementById('electricityPageSize').value : 'ALL';

        if (!tbody) return;
        tbody.innerHTML = '';

        const townsToInclude = plantFilter === 'ALL' ? Object.keys(streetMapData) : [plantFilter];
        let allElecRows = [];

        townsToInclude.forEach(town => {
            const streets = streetMapData[town] || [];
            streets.forEach(street => {
                try {
                    const normTown = normalizeStreetName(town);
                    const normStreet = normalizeStreetName(street);

                    const sameMeterReadings = (electricityReadings || []).filter(r =>
                        r &&
                        normalizeStreetName(r.settlementName) === normTown &&
                        normalizeStreetName(r.meterName) === normStreet
                    ).sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));

                    const fixedDocId = `elec_${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
                    const primaryReading = sameMeterReadings.find(r => r.id === fixedDocId || !String(r.id ?? '').startsWith("hist_")) || sameMeterReadings[0] || null;

                    let prevKwhNum = null;
                    let currKwhNum = null;
                    let prevKwhText = '-';
                    let currKwhText = '-';
                    let diffBadge = '<span style="color:#94a3b8; font-weight:600;">-</span>';
                    let diffStatus = 'NONE';
                    let dateStr = '2026. 11. 11.';
                    let uploaderName = '';
                    let noteText = '-';
                    let docId = fixedDocId;

                    if (primaryReading) {
                        dateStr = String(primaryReading.dateString || '2026. 11. 11.').trim();
                        noteText = String(primaryReading.note || '-').trim();
                        docId = primaryReading.id || fixedDocId;

                        const uNameFound = primaryReading.userName || primaryReading.recorderName || primaryReading.recordedBy || primaryReading.user || primaryReading.rogzito || resolveDisplayName(primaryReading.userName, primaryReading.userEmail);
                        if (uNameFound && String(uNameFound).trim() !== '' && String(uNameFound).trim() !== 'Rendszer') {
                            uploaderName = String(uNameFound).trim();
                        }

                        // Parse previous reading safely
                        const rawPrev = (primaryReading.prevDayKwh !== undefined && primaryReading.prevDayKwh !== null)
                            ? primaryReading.prevDayKwh
                            : (primaryReading.elozoOraallas !== undefined && primaryReading.elozoOraallas !== null ? primaryReading.elozoOraallas : null);
                        const parsedPrev = parseKwhValue(rawPrev);
                        if (parsedPrev !== null && parsedPrev > 0) {
                            prevKwhNum = Math.round(parsedPrev);
                            prevKwhText = `${prevKwhNum} kWh`;
                        }

                        // Parse current reading safely
                        const rawCurr = (primaryReading.dayKwh !== undefined && primaryReading.dayKwh !== null)
                            ? primaryReading.dayKwh
                            : (primaryReading.oraallas !== undefined && primaryReading.oraallas !== null ? primaryReading.oraallas : (primaryReading.kwh !== undefined ? primaryReading.kwh : null));
                        const parsedCurr = parseKwhValue(rawCurr);
                        if (parsedCurr !== null && parsedCurr > 0) {
                            currKwhNum = Math.round(parsedCurr);
                            currKwhText = `${currKwhNum} kWh`;
                        }

                        // Calculate difference and status
                        if (currKwhNum !== null && prevKwhNum !== null) {
                            const diff = currKwhNum - prevKwhNum;
                            if (diff > 0) {
                                diffStatus = 'UP';
                                diffBadge = `<span style="background: #15803d; color: #ffffff; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">▲ +${Math.round(diff)} kWh</span>`;
                            } else if (diff < 0) {
                                diffStatus = 'DOWN';
                                diffBadge = `<span style="background: #dc2626; color: #ffffff; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">▼ ${Math.round(diff)} kWh</span>`;
                            } else {
                                diffStatus = 'NONE';
                                diffBadge = `<span style="background: #475569; color: #ffffff; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 12px; display: inline-block;">0 kWh</span>`;
                            }
                        } else {
                            diffStatus = 'NONE';
                            diffBadge = '<span style="color:#94a3b8; font-weight:600;">-</span>';
                        }
                    }

                    // Status filter check:
                    // "ALL" -> Minden állapot (minden sort mutat)
                    // "UP" -> ▲ Növekvő (pozitív különbség) (érvényes mindkettő, és aktuális > előző)
                    // "DOWN" -> ▼ Csökkenő (negatív különbség) (érvényes mindkettő, és aktuális < előző)
                    // "NONE" -> — Változatlan / Nincs adat (egyenlő, vagy valamelyik hiányzik)
                    if (statusFilter === 'UP' && diffStatus !== 'UP') return;
                    if (statusFilter === 'DOWN' && diffStatus !== 'DOWN') return;
                    if (statusFilter === 'NONE' && diffStatus !== 'NONE') return;

                    const historyCount = (electricityReadings || []).filter(r =>
                        r &&
                        String(r.id ?? '').startsWith("hist_") &&
                        normalizeStreetName(r.settlementName) === normTown &&
                        normalizeStreetName(r.meterName) === normStreet &&
                        ((parseKwhValue(r.dayKwh) !== null && parseKwhValue(r.dayKwh) > 0) || (parseKwhValue(r.prevDayKwh) !== null && parseKwhValue(r.prevDayKwh) > 0))
                    ).length;

                    allElecRows.push({
                        id: docId,
                        settlementName: town,
                        meterName: street,
                        dateString: dateStr,
                        prevKwhText: prevKwhText,
                        currKwhText: currKwhText,
                        diffBadge: diffBadge,
                        userName: uploaderName,
                        note: noteText,
                        historyCount: historyCount
                    });
                } catch (rowProcErr) {
                    console.error("Hiba sor adatfeldolgozásánál:", rowProcErr, town, street);
                    allElecRows.push({
                        id: `elec_${town}_${street}`,
                        settlementName: town,
                        meterName: street,
                        dateString: '2026. 11. 11.',
                        prevKwhText: '—',
                        currKwhText: '—',
                        diffBadge: '<span style="color:#94a3b8; font-weight:500;">—</span>',
                        userName: '',
                        note: '—',
                        historyCount: 0
                    });
                }
            });
        });

        if (searchQuery) {
            allElecRows = allElecRows.filter(r =>
                String(r.settlementName ?? '').toLowerCase().includes(searchQuery) ||
                String(r.meterName ?? '').toLowerCase().includes(searchQuery) ||
                String(r.userName ?? '').toLowerCase().includes(searchQuery) ||
                String(r.prevKwhText ?? '').toLowerCase().includes(searchQuery) ||
                String(r.currKwhText ?? '').toLowerCase().includes(searchQuery) ||
                String(r.dateString ?? '').toLowerCase().includes(searchQuery) ||
                String(r.note ?? '').toLowerCase().includes(searchQuery)
            );
        }

        const totalCount = allElecRows.length;
        const { startIndex, endIndex, validPage } = buildPaginationControls(
            'electricityPaginationControls',
            'electricitySummaryCount',
            currentElectricityPage,
            totalCount,
            pageSizeVal,
            (newPage) => {
                currentElectricityPage = newPage;
                renderTable();
            },
            'bejegyzés'
        );
        currentElectricityPage = validPage;

        const displayList = allElecRows.slice(startIndex, endIndex);

        if (displayList.length === 0) {
            const row = document.createElement('tr');
            row.innerHTML = `<td colspan="9" style="text-align: center; color: #64748b; padding: 24px; font-size: 14px;">Még nincs rögzített leolvasási adat ehhez a szűréshez.</td>`;
            tbody.appendChild(row);
            return;
        }

        displayList.forEach((item) => {
            try {
                const row = document.createElement('tr');
                row.style.cursor = 'grab';
                row.title = 'Dupla kattintással szerkesztheted az adatokat | Nyomvatartással húzhatod fel-le a sorrend megváltoztatásához!';
                row.draggable = true;

                row.ondragstart = (e) => {
                    try {
                        e.dataTransfer.setData('text/plain', JSON.stringify({ town: item.settlementName, street: item.meterName }));
                        row.style.opacity = '0.5';
                        row.style.background = '#e0f2fe';
                    } catch (dragErr) {}
                };

                row.ondragend = () => {
                    row.style.opacity = '1.0';
                    row.style.background = '';
                };

                row.ondragover = (e) => {
                    e.preventDefault();
                    row.style.borderTop = '3px solid #0077b6';
                };

                row.ondragleave = () => {
                    row.style.borderTop = '';
                };

                row.ondrop = (e) => {
                    e.preventDefault();
                    row.style.borderTop = '';
                    try {
                        const data = JSON.parse(e.dataTransfer.getData('text/plain'));
                        if (data.town === item.settlementName && data.street !== item.meterName) {
                            reorderStreetInTown(data.town, data.street, item.meterName);
                        }
                    } catch (err) {}
                };

                row.onclick = (e) => {
                    if (e.target.closest('button') || e.target.closest('.btn-icon-history')) {
                        return;
                    }
                    openEditModal(item.id);
                };
                const escapedTown = String(item.settlementName ?? '').replace(/'/g, "\\'");
                const escapedStreet = String(item.meterName ?? '').replace(/'/g, "\\'");
                row.innerHTML = `
                    <td><strong>${escapeHTML(item.dateString ?? '-')}</strong></td>
                    <td><span class="settlement-badge">${escapeHTML(item.settlementName ?? '')}</span></td>
                    <td><strong>${escapeHTML(item.meterName ?? '')}</strong></td>
                    <td><strong class="kwh-value-cell">${escapeHTML(item.prevKwhText ?? '-')}</strong></td>
                    <td><strong class="kwh-value-cell">${escapeHTML(item.currKwhText ?? '-')}</strong></td>
                    <td>${item.diffBadge || '-'}</td>
                    <td style="color: #334155; font-size: 13.5px; font-weight: 500;">${escapeHTML(item.note ?? '-')}</td>
                    <td style="white-space: nowrap;"><strong class="uploader-name-cell">${escapeHTML(item.userName && String(item.userName).trim() !== '' ? item.userName : (item.recorderName || item.recordedBy || item.user || item.rogzito || '-'))}</strong></td>
                    <td style="text-align: center; white-space: nowrap; padding: 8px 4px;">
                        <button onclick="event.stopPropagation(); openHistoryModal('${escapeHTML(escapedTown)}', '${escapeHTML(escapedStreet)}')" class="btn-history-pill" style="min-width: 115px; white-space: nowrap; display: inline-flex; align-items: center; justify-content: center;" title="Előzmények megtekintése">
                            📄 ${item.historyCount} előzmény
                        </button>
                    </td>
                `;
                tbody.appendChild(row);
            } catch (rowDomErr) {
                console.error("Hiba sor kirajzolásakor:", rowDomErr, item);
                const fallbackRow = document.createElement('tr');
                fallbackRow.innerHTML = `
                    <td><strong>${escapeHTML(item.dateString ?? '-')}</strong></td>
                    <td><span class="settlement-badge">${escapeHTML(item.settlementName ?? '')}</span></td>
                    <td><strong>${escapeHTML(item.meterName ?? '')}</strong></td>
                    <td>-</td>
                    <td>-</td>
                    <td>-</td>
                    <td>-</td>
                    <td><strong>Rendszer</strong></td>
                    <td style="text-align: center;">-</td>
                `;
                tbody.appendChild(fallbackRow);
            }
        });

        updateMonthlyProgressSummaryWeb();
        applySavedColumnConfigToTable('bviz_cols_villany');
    } catch (criticalErr) {
        console.error("Kritikus hiba renderTable lefutásakor:", criticalErr);
    }
}

function moveStreetInTown(town, street, direction) {
    if (!town || !street || !streetMapData[town]) return;
    const list = streetMapData[town];

    const idx = list.findIndex(s => normalizeStreetName(s) === normalizeStreetName(street));
    if (idx < 0) return;

    const targetIdx = direction === 'UP' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return; // Boundary check

    // Swap items in-place
    const temp = list[idx];
    list[idx] = list[targetIdx];
    list[targetIdx] = temp;
    streetMapData[town] = list;

    // Save order to Firestore
    saveStreetOrderToFirestore(town, list);

    // Re-render all tables immediately
    renderTable();
    renderCleaningTable();
    renderPumpTable();
    renderPumpWarehouseTable();
}

function saveStreetOrderToFirestore(town, list) {
    if (typeof firebase !== 'undefined' && firebase.firestore) {
        try {
            const db = firebase.firestore();
            const docId = `order_${town}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
            const cleanList = list.filter(s => s && s.trim().length > 0);

            db.collection("custom_street_order").doc(docId).set({
                settlementName: town,
                streetsOrder: cleanList,
                timestamp: Date.now()
            }, { merge: true }).then(() => {
                console.log("✔ Saved street order to Firestore custom_street_order:", docId, cleanList);
            });
        } catch (e) {
            console.error("Firestore saveStreetOrderToFirestore error:", e);
        }
    }
}

let columnAlignmentActive = {};

function getCurrentTableConfigKey() {
    if (typeof currentTabName !== 'undefined' && currentTabName === 'cleaning') {
        return (typeof cleaningViewMode !== 'undefined' && cleaningViewMode === 'overview')
            ? 'bviz_cols_takaritas_allapot'
            : 'bviz_cols_takaritas_naplo';
    }
    if (typeof currentTabName !== 'undefined' && currentTabName === 'pump') return 'bviz_cols_szivattyu';
    if (typeof currentTabName !== 'undefined' && currentTabName === 'warehouse') return 'bviz_cols_raktar';
    return 'bviz_cols_villany';
}

function getCurrentActiveTableInfo() {
    const key = getCurrentTableConfigKey();
    let table = null;
    let headerRow = null;

    if (key === 'bviz_cols_takaritas_allapot' || key === 'bviz_cols_takaritas_naplo') {
        table = document.querySelector('#cleaningSection table.data-table');
        headerRow = document.getElementById('cleaningTableHeaderRow');
    } else if (key === 'bviz_cols_szivattyu') {
        table = document.querySelector('#pumpSection table.data-table');
        headerRow = document.getElementById('pumpTableHeaderRow') || document.querySelector('#pumpSection thead tr');
    } else if (key === 'bviz_cols_raktar') {
        table = document.querySelector('#pumpWarehouseSection table.data-table');
        headerRow = document.getElementById('pumpWarehouseTableHeaderRow') || document.querySelector('#pumpWarehouseSection thead tr');
    } else {
        table = document.querySelector('#electricitySection table.data-table');
        headerRow = document.getElementById('electricityTableHeaderRow') || document.querySelector('#electricitySection thead tr');
    }

    return { key, table, headerRow };
}

function getStoredColumnConfig(key) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

function saveStoredColumnConfig(key, config) {
    try {
        localStorage.setItem(key, JSON.stringify(config));
    } catch (e) {}
}

function clearStoredColumnConfig(key) {
    try {
        localStorage.removeItem(key);
    } catch (e) {}
}

function startColumnAlignment(btnEl) {
    const { key, table, headerRow } = getCurrentActiveTableInfo();
    if (!table || !headerRow) return;

    columnAlignmentActive[key] = true;
    updateColumnAlignmentUI(key, true);
}

function finishColumnAlignment(btnEl) {
    const { key, table, headerRow } = getCurrentActiveTableInfo();
    if (table && headerRow) {
        saveCurrentTableConfig(key, table, headerRow);
    }

    columnAlignmentActive[key] = false;
    updateColumnAlignmentUI(key, false);
}

function resetColumnAlignment(btnEl) {
    const { key, table } = getCurrentActiveTableInfo();
    clearStoredColumnConfig(key);
    columnAlignmentActive[key] = false;

    if (table) {
        table.classList.remove('column-alignment-active');
        table.style.tableLayout = '';
    }

    updateColumnAlignmentUI(key, false);

    // Refresh current active table view
    if (key.includes('takaritas')) {
        renderCleaningTable();
    } else if (key.includes('szivattyu')) {
        renderPumpTable();
    } else if (key.includes('raktar')) {
        renderPumpWarehouseTable();
    } else {
        renderTable();
    }
}

function updateColumnAlignmentUI(key, isActive) {
    const { table, headerRow } = getCurrentActiveTableInfo();
    if (!table || !headerRow) return;

    const activeSection = table.closest('.table-card') || table.closest('div');
    const startBtn = activeSection ? activeSection.querySelector('.btn-align-start') : null;
    const doneBtn = activeSection ? activeSection.querySelector('.btn-align-done') : null;
    const resetBtn = activeSection ? activeSection.querySelector('.btn-align-reset') : null;

    if (isActive) {
        if (startBtn) startBtn.style.display = 'none';
        if (doneBtn) doneBtn.style.display = 'inline-flex';
        if (resetBtn) resetBtn.style.display = 'inline-flex';

        table.classList.add('column-alignment-active');
        setupHeaderResizeAndDrag(key, table, headerRow);
    } else {
        if (startBtn) startBtn.style.display = 'inline-flex';
        if (doneBtn) doneBtn.style.display = 'none';
        if (resetBtn) resetBtn.style.display = 'none';

        table.classList.remove('column-alignment-active');
        removeHeaderResizeAndDrag(headerRow);
    }
}

function applySavedColumnConfigToTable(key) {
    const { table, headerRow } = getCurrentActiveTableInfo();
    if (!table || !headerRow) return;

    const ths = Array.from(headerRow.children);
    if (ths.length === 0) return;

    // Stamp original index if missing BEFORE DOM reordering
    ths.forEach((th, i) => {
        if (!th.hasAttribute('data-col-index')) {
            th.setAttribute('data-col-index', i.toString());
        }
    });

    const config = getStoredColumnConfig(key);
    if (!config) {
        if (!columnAlignmentActive[key]) {
            table.style.tableLayout = '';
        }
        return;
    }

    if (columnAlignmentActive[key]) {
        table.style.tableLayout = 'fixed';
    } else {
        table.style.tableLayout = '';
    }

    if (Array.isArray(config.order) && config.order.length === ths.length) {
        const thByOrigIdx = {};
        ths.forEach(th => {
            const idx = parseInt(th.getAttribute('data-col-index'), 10);
            if (!isNaN(idx)) {
                thByOrigIdx[idx] = th;
            }
        });

        config.order.forEach(origIdx => {
            const th = thByOrigIdx[origIdx];
            if (th) headerRow.appendChild(th);
        });

        const tbody = table.querySelector('tbody');
        if (tbody) {
            Array.from(tbody.querySelectorAll('tr')).forEach(tr => {
                const tds = Array.from(tr.children);
                if (tds.length === ths.length) {
                    config.order.forEach(origIdx => {
                        const td = tds[origIdx];
                        if (td) tr.appendChild(td);
                    });
                }
            });
        }
    }

    const currentThs = Array.from(headerRow.children);
    if (columnAlignmentActive[key] && Array.isArray(config.widths) && config.widths.length === currentThs.length) {
        currentThs.forEach((th, i) => {
            if (config.widths[i]) {
                th.style.width = config.widths[i] + 'px';
            }
        });
    }

    if (columnAlignmentActive[key]) {
        table.classList.add('column-alignment-active');
        setupHeaderResizeAndDrag(key, table, headerRow);
    }
}

function setupHeaderResizeAndDrag(key, table, headerRow) {
    const ths = Array.from(headerRow.children);
    table.style.tableLayout = 'fixed';

    ths.forEach((th, i) => {
        if (!th.hasAttribute('data-col-index')) {
            th.setAttribute('data-col-index', i);
        }

        let handle = th.querySelector('.col-resize-handle');
        if (!handle) {
            handle = document.createElement('div');
            handle.className = 'col-resize-handle';
            th.appendChild(handle);
        }

        handle.onmousedown = (e) => {
            e.stopPropagation();
            e.preventDefault();

            const startX = e.clientX;
            const startWidth = th.offsetWidth;
            handle.classList.add('resizing');

            const onMouseMove = (moveEvent) => {
                const diffX = moveEvent.clientX - startX;
                const newWidth = Math.max(40, startWidth + diffX);
                th.style.width = newWidth + 'px';
            };

            const onMouseUp = () => {
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);
                handle.classList.remove('resizing');
                saveCurrentTableConfig(key, table, headerRow);
            };

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        };

        th.draggable = true;

        th.ondragstart = (e) => {
            if (e.target.classList.contains('col-resize-handle')) {
                e.preventDefault();
                return;
            }
            e.dataTransfer.setData('text/plain', i.toString());
            th.classList.add('dragging-col');
        };

        th.ondragend = () => {
            th.classList.remove('dragging-col');
            ths.forEach(t => t.classList.remove('drag-over-col'));
        };

        th.ondragover = (e) => {
            e.preventDefault();
            th.classList.add('drag-over-col');
        };

        th.ondragleave = () => {
            th.classList.remove('drag-over-col');
        };

        th.ondrop = (e) => {
            e.preventDefault();
            th.classList.remove('drag-over-col');

            const sourceIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
            const targetIdx = i;

            if (!isNaN(sourceIdx) && sourceIdx !== targetIdx) {
                const currentThs = Array.from(headerRow.children);
                const sourceTh = currentThs[sourceIdx];
                const targetTh = currentThs[targetIdx];

                if (sourceTh && targetTh) {
                    if (sourceIdx < targetIdx) {
                        headerRow.insertBefore(sourceTh, targetTh.nextSibling);
                    } else {
                        headerRow.insertBefore(sourceTh, targetTh);
                    }

                    const tbody = table.querySelector('tbody');
                    if (tbody) {
                        Array.from(tbody.querySelectorAll('tr')).forEach(tr => {
                            const tds = Array.from(tr.children);
                            const sourceTd = tds[sourceIdx];
                            const targetTd = tds[targetIdx];
                            if (sourceTd && targetTd) {
                                if (sourceIdx < targetIdx) {
                                    tr.insertBefore(sourceTd, targetTd.nextSibling);
                                } else {
                                    tr.insertBefore(sourceTd, targetTd);
                                }
                            }
                        });
                    }

                    saveCurrentTableConfig(key, table, headerRow);
                    setupHeaderResizeAndDrag(key, table, headerRow);
                }
            }
        };
    });
}

function removeHeaderResizeAndDrag(headerRow) {
    if (!headerRow) return;
    Array.from(headerRow.children).forEach(th => {
        th.draggable = false;
        const handle = th.querySelector('.col-resize-handle');
        if (handle) handle.remove();
    });
}

function saveCurrentTableConfig(key, table, headerRow) {
    const currentThs = Array.from(headerRow.children);
    const order = currentThs.map(th => parseInt(th.getAttribute('data-col-index'), 10));
    const widths = currentThs.map(th => th.offsetWidth);

    const config = { order, widths };
    saveStoredColumnConfig(key, config);

    const activeSection = table.closest('.table-card') || table.closest('div');
    const resetBtn = activeSection ? activeSection.querySelector('.btn-align-reset') : null;
    if (resetBtn) resetBtn.style.display = 'inline-flex';
}

function reorderStreetInTown(town, draggedStreet, targetStreet) {
    let list = streetMapData[town];
    if (!list) list = [];

    const draggedIdx = list.findIndex(s => normalizeStreetName(s) === normalizeStreetName(draggedStreet));
    const targetIdx = list.findIndex(s => normalizeStreetName(s) === normalizeStreetName(targetStreet));

    if (draggedIdx >= 0 && targetIdx >= 0) {
        const [movedItem] = list.splice(draggedIdx, 1);
        list.splice(targetIdx, 0, movedItem);
        streetMapData[town] = list;

        saveStreetOrderToFirestore(town, list);
        renderTable();
        renderCleaningTable();
        renderPumpTable();
        renderPumpWarehouseTable();
    }
}

function openAddCustomStreetModal() {
    const townSelect = document.getElementById('customTownSelect');
    if (townSelect) townSelect.value = 'Apaj';

    const townInput = document.getElementById('customTownInput');
    if (townInput) {
        townInput.value = '';
        townInput.style.display = 'none';
    }

    const streetInput = document.getElementById('customStreetNameInput');
    if (streetInput) streetInput.value = '';

    const modal = document.getElementById('addCustomStreetModal');
    if (modal) modal.style.display = 'flex';
}

function closeAddCustomStreetModal() {
    const modal = document.getElementById('addCustomStreetModal');
    if (modal) modal.style.display = 'none';
}

function openDeleteCustomStreetModal() {
    updateDeleteCustomStreetDropdown();
    const modal = document.getElementById('deleteCustomStreetModal');
    if (modal) modal.style.display = 'flex';
}

function closeDeleteCustomStreetModal() {
    const modal = document.getElementById('deleteCustomStreetModal');
    if (modal) modal.style.display = 'none';
}

function updateDeleteCustomStreetDropdown() {
    const town = document.getElementById('deleteCustomTownSelect') ? document.getElementById('deleteCustomTownSelect').value : 'Apaj';
    const streetSelect = document.getElementById('deleteCustomStreetSelect');
    if (!streetSelect) return;
    streetSelect.innerHTML = '';

    ensureStreetMapDataIntegrity();
    const streets = (streetMapData[town] || []).filter(st => st && !isDummyStreetName(st));
    const uniqueStreets = streets.filter((v, i, a) => a.findIndex(t => normalizeStreetName(t) === normalizeStreetName(v)) === i);

    if (uniqueStreets.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'Nincs törölhető utca';
        streetSelect.appendChild(opt);
        return;
    }

    uniqueStreets.forEach(st => {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st;
        streetSelect.appendChild(opt);
    });
}

function promptPasswordConfirmation({ title, message, confirmText, confirmColor, iconColor, onConfirm }) {
    let modal = document.getElementById('passwordConfirmModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'passwordConfirmModal';
        modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.75); justify-content: center; align-items: center; z-index: 99999; backdrop-filter: blur(6px); display: none;';
        document.body.appendChild(modal);
    }

    const modalTitle = title || "🔒 Biztonsági megerősítés szükséges";
    const modalMessage = message || "Biztosan végrehajtod ezt a műveletet?";
    const btnText = confirmText || "Végleges törlés";
    const baseColor = iconColor || "#ef4444";
    const btnBg = confirmColor || "#dc2626";

    modal.innerHTML = `
        <div class="visual-modal-card" style="background: #0f172a; padding: 24px; border-radius: 18px; box-shadow: 0 15px 35px rgba(0,0,0,0.5); width: 100%; max-width: 440px; text-align: center; border: 1px solid ${baseColor}; box-sizing: border-box; color: #ffffff;">
            <div style="background: ${baseColor}26; width: 56px; height: 56px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 14px auto; border: 1px solid ${baseColor}66;">
                <span style="font-size: 28px; color: ${baseColor};">🔒</span>
            </div>
            <h3 style="font-size: 18px; font-weight: bold; margin: 0 0 8px 0; color: ${baseColor};">${modalTitle}</h3>
            <p style="font-size: 13.5px; color: #cbd5e1; margin: 0 0 18px 0; line-height: 1.5; font-weight: 500;">
                ${modalMessage}
            </p>

            <div style="margin-bottom: 16px; text-align: left;">
                <label style="display: block; font-size: 12px; font-weight: bold; color: #94a3b8; margin-bottom: 6px;">Jelszó vagy biztonsági kód:</label>
                <input type="password" id="confirmDeletePasswordInput" placeholder="Add meg a belépési jelszót vagy letöltési kódot..." style="width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #334155; font-size: 14px; color: #ffffff; background: #1e293b; outline: none; box-sizing: border-box;" autocomplete="current-password">
            </div>

            <div id="confirmDeleteError" style="color: #fca5a5; font-size: 13px; font-weight: bold; margin-bottom: 16px; display: none; background: rgba(239, 68, 68, 0.2); padding: 8px 12px; border-radius: 8px; border: 1px solid #ef4444;"></div>

            <div style="display: flex; gap: 12px;">
                <button id="btnConfirmDeleteSubmit" style="flex: 1; background: ${btnBg}; color: white; border: none; padding: 12px; border-radius: 10px; font-size: 14px; font-weight: bold; cursor: pointer; box-shadow: 0 4px 12px ${btnBg}4D;">
                    ${btnText}
                </button>
                <button id="btnConfirmDeleteCancel" style="flex: 1; background: #334155; color: white; border: none; padding: 12px; border-radius: 10px; font-size: 14px; font-weight: bold; cursor: pointer;">
                    Mégse
                </button>
            </div>
        </div>
    `;

    modal.style.display = 'flex';

    const passInput = document.getElementById('confirmDeletePasswordInput');
    const errorDiv = document.getElementById('confirmDeleteError');
    const submitBtn = document.getElementById('btnConfirmDeleteSubmit');
    const cancelBtn = document.getElementById('btnConfirmDeleteCancel');

    if (passInput) {
        passInput.value = '';
        passInput.focus();
    }
    if (errorDiv) {
        errorDiv.style.display = 'none';
        errorDiv.innerText = '';
    }

    const closeSelf = () => {
        modal.style.display = 'none';
    };

    if (cancelBtn) {
        cancelBtn.onclick = closeSelf;
    }

    const handleConfirm = async () => {
        const password = passInput ? passInput.value.trim() : '';
        if (!password) {
            if (errorDiv) {
                errorDiv.innerText = 'Kérjük adja meg a jelszót vagy kódot!';
                errorDiv.style.display = 'block';
            }
            return;
        }

        submitBtn.disabled = true;
        submitBtn.innerText = 'Ellenőrzés...';

        try {
            let authOk = false;
            if (typeof firebase !== 'undefined') {
                const auth = firebase.auth ? firebase.auth() : null;
                const user = auth ? auth.currentUser : null;

                // 1. Megpróbáljuk a belépett fiók jelszavával
                if (user && user.email) {
                    try {
                        const credential = firebase.auth.EmailAuthProvider.credential(user.email, password);
                        await user.reauthenticateWithCredential(credential);
                        authOk = true;
                    } catch (e1) {
                        // Nem a fiók jelszava volt
                    }
                } else if (auth) {
                    const loggedInEmail = getLoggedInAdminEmail();
                    if (loggedInEmail) {
                        try {
                            await auth.signInWithEmailAndPassword(loggedInEmail, password);
                            authOk = true;
                        } catch (e2) {}
                    }
                }

                // 2. Ha az nem sikerült, ellenőrizzük az app_downloads kollekcióban lévő érvényes letöltési kóddal
                if (!authOk && firebase.firestore) {
                    try {
                        const codeSnap = await firebase.firestore().collection('app_downloads').doc(password).get();
                        if (codeSnap.exists) {
                            authOk = true;
                        }
                    } catch (e3) {}
                }
            }

            if (!authOk) {
                throw new Error("Hibás jelszó vagy biztonsági kód!");
            }

            closeSelf();
            if (typeof onConfirm === 'function') {
                onConfirm();
            }
        } catch (err) {
            console.warn("🔒 Password / code verification failed:", err);
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerText = 'Végleges törlés';
            }
            if (errorDiv) {
                errorDiv.innerText = 'Hibás jelszó vagy biztonsági kód! A művelet megszakítva.';
                errorDiv.style.display = 'block';
            }
        }
    };

    if (submitBtn) {
        submitBtn.onclick = handleConfirm;
    }

    if (passInput) {
        passInput.onkeydown = (e) => {
            if (e.key === 'Enter') {
                handleConfirm();
            }
        };
    }
}

function executeDeleteCustomStreetFromWeb() {
    const townSelect = document.getElementById('deleteCustomTownSelect');
    const town = townSelect ? townSelect.value : 'Apaj';
    const streetSelect = document.getElementById('deleteCustomStreetSelect');
    const street = streetSelect ? streetSelect.value : '';

    if (!street) {
        alert("Nincs kiválasztva törlendő utca!");
        return;
    }

    promptPasswordConfirmation({
        title: "🔒 Átemelő Végleges Törlése",
        message: `Biztosan véglegesen törlöd a következő átemelőt?<br><strong style="color: #38bdf8;">${town} • ${street}</strong><br><small style="color: #94a3b8;">(Minden leolvasás, szivattyú és takarítási adat törlődni fog!)</small>`,
        onConfirm: () => {
            performDeleteCustomStreetExecution(town, street);
        }
    });
}

function performDeleteCustomStreetExecution(town, street) {
    if (!town || !street) return;

    const normTown = normalizeStreetName(town);
    const normStreet = normalizeStreetName(street);
    const blacklistKey = `${normTown}_${normStreet}`;

    // 1. Azonnal bekerül a feketelistába (így sem az önvédelmi ellenőrzés, sem a snapshotok nem állítják vissza)
    deletedStreetsBlacklist.add(blacklistKey);

    // 2. Törlés a helyi memóriából
    if (streetMapData[town]) {
        streetMapData[town] = streetMapData[town].filter(s => normalizeStreetName(s) !== normStreet);
    }
    // 3. Törlés a DEFAULT törzslistából is, hogy az ensureStreetMapDataIntegrity ne tudja visszatenni
    if (DEFAULT_STREET_MAP_DATA[town]) {
        DEFAULT_STREET_MAP_DATA[town] = DEFAULT_STREET_MAP_DATA[town].filter(s => normalizeStreetName(s) !== normStreet);
    }

    // 4. Helyi adatlisták kitisztítása
    electricityReadings = (electricityReadings || []).filter(r => !(normalizeStreetName(r.settlementName) === normTown && normalizeStreetName(r.meterName) === normStreet));
    cleaningRecords = (cleaningRecords || []).filter(r => !(normalizeStreetName(r.settlementName) === normTown && normalizeStreetName(r.streetName) === normStreet));
    pumpRecords = (pumpRecords || []).filter(r => !(normalizeStreetName(r.settlementName) === normTown && normalizeStreetName(r.streetName) === normStreet));
    pumpWarehouseRecords = (pumpWarehouseRecords || []).filter(r => !(normalizeStreetName(r.settlementName) === normTown && normalizeStreetName(r.streetName) === normStreet));

    // 5. Firestore végleges törlés minden kollekcióból
    const docId = `${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
    const fixedElecId = `elec_${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');

    if (typeof firebase !== 'undefined' && firebase.firestore) {
        try {
            const db = firebase.firestore();

            // Végleges jelölő a deleted_streets gyűjteménybe
            db.collection("deleted_streets").doc(blacklistKey).set({
                settlementName: town,
                streetName: street,
                timestamp: Date.now()
            }, { merge: true }).catch(() => {});

            // Törlés a custom_streets kollekcióból
            db.collection("custom_streets").doc(docId).delete().catch(() => {});
            db.collection("custom_streets").where("settlementName", "==", town).get().then(snap => {
                snap.forEach(d => {
                    const s = d.data().streetName || d.data().utca;
                    if (normalizeStreetName(s) === normStreet) d.ref.delete().catch(() => {});
                });
            }).catch(() => {});

            // Törlés a custom_street_order sorrendből
            db.collection("custom_street_order").doc(town).get().then(docSnap => {
                if (docSnap.exists) {
                    const data = docSnap.data() || {};
                    if (Array.isArray(data.streetsOrder)) {
                        const newOrder = data.streetsOrder.filter(s => normalizeStreetName(s) !== normStreet);
                        db.collection("custom_street_order").doc(town).update({
                            streetsOrder: newOrder
                        }).catch(() => {});
                    }
                }
            }).catch(() => {});

            // Törlés az electricity_readings kollekcióból
            db.collection("electricity_readings").doc(fixedElecId).delete().catch(() => {});
            db.collection("electricity_readings").where("settlementName", "==", town).get().then(snapshot => {
                snapshot.forEach(doc => {
                    const m = doc.data().meterName || doc.data().streetName || doc.data().utca;
                    if (normalizeStreetName(m) === normStreet) doc.ref.delete().catch(() => {});
                });
            }).catch(() => {});

            // Törlés a cleaning_records kollekcióból
            db.collection("cleaning_records").where("settlementName", "==", town).get().then(snapshot => {
                snapshot.forEach(doc => {
                    const s = doc.data().streetName || doc.data().utca;
                    if (normalizeStreetName(s) === normStreet) doc.ref.delete().catch(() => {});
                });
            }).catch(() => {});

            // Törlés a pump_records és pump_warehouse kollekciókból
            db.collection("pump_records").doc(docId).delete().catch(() => {});
            db.collection("pump_warehouse").doc(docId).delete().catch(() => {});
            db.collection("pump_records").where("settlementName", "==", town).get().then(snapshot => {
                snapshot.forEach(doc => {
                    const s = doc.data().streetName || doc.data().utca;
                    if (normalizeStreetName(s) === normStreet) doc.ref.delete().catch(() => {});
                });
            }).catch(() => {});
            db.collection("pump_warehouse").where("settlementName", "==", town).get().then(snapshot => {
                snapshot.forEach(doc => {
                    const s = doc.data().streetName || doc.data().utca;
                    if (normalizeStreetName(s) === normStreet) doc.ref.delete().catch(() => {});
                });
            }).catch(() => {});
        } catch (e) {
            console.error("Firebase delete error:", e);
        }
    }

    updateAddElecStreetDropdown();
    updateAddCleanStreetDropdown();
    updateAddPumpStreetDropdown();
    updateDeleteCustomStreetDropdown();
    renderTable();
    updateMonthlyProgressSummaryWeb();
    renderCleaningTable();
    renderPumpTable();
    renderPumpWarehouseTable();

    alert(`A(z) "${street}" átemelő (${town}) véglegesen törölve lett!`);
    closeDeleteCustomStreetModal();
}

function toggleCustomTownInput() {
    const townSelect = document.getElementById('customTownSelect');
    const inputEl = document.getElementById('customTownInput');
    if (townSelect && inputEl) {
        inputEl.style.display = townSelect.value === 'NEW_TOWN' ? 'block' : 'none';
    }
}

function saveCustomStreetFromWeb() {
    const townSelect = document.getElementById('customTownSelect');
    let settlement = townSelect ? townSelect.value : 'Apaj';
    if (settlement === 'NEW_TOWN') {
        const customTownInput = document.getElementById('customTownInput');
        settlement = customTownInput ? customTownInput.value.trim() : '';
        if (!settlement) {
            alert("Kérjük írd be az új település nevét!");
            return;
        }
    }

    const streetName = document.getElementById('customStreetNameInput') ? document.getElementById('customStreetNameInput').value.trim() : '';

    if (!streetName) {
        alert("Kérjük írd be az új átemelő utca nevét!");
        return;
    }

    promptPasswordConfirmation({
        title: "➕ Új Átemelő Létrehozása",
        message: `Biztosan létrehozod a következő átemelőt?<br><strong style="color: #0ea5e9;">${escapeHTML(settlement)} • ${escapeHTML(streetName)}</strong>`,
        confirmText: "Létrehozás",
        confirmColor: "#16a34a",
        iconColor: "#1f6e2a",
        onConfirm: () => {
            executeAddCustomStreetFromWeb(settlement, streetName);
        }
    });
}

function executeAddCustomStreetFromWeb(settlement, streetName) {
    const normTown = normalizeStreetName(settlement);
    const normStreet = normalizeStreetName(streetName);
    const blacklistKey = `${normTown}_${normStreet}`;
    deletedStreetsBlacklist.delete(blacklistKey);

    if (!streetMapData[settlement]) {
        streetMapData[settlement] = [];
    }
    if (!streetMapData[settlement].some(s => normalizeStreetName(s) === normStreet)) {
        streetMapData[settlement].push(streetName);
    }

    const docId = `${settlement}_${streetName}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
    const fixedElecId = `elec_${settlement}_${streetName}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
    const dateStr = new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '. ');

    const customStreetPayload = {
        settlementName: settlement,
        streetName: streetName,
        timestamp: Date.now()
    };

    const pumpPayload = {
        id: docId,
        settlementName: settlement,
        streetName: streetName,
        pump1State: 0,
        pump1Type: "",
        pump1Serial: "",
        pump2State: 0,
        pump2Type: "",
        pump2Serial: "",
        dateString: dateStr,
        userEmail: getLoggedInAdminEmail(),
        userName: getLoggedInAdminName(),
        timestamp: Date.now()
    };

    const elecPayload = {
        id: fixedElecId,
        settlementName: settlement,
        meterName: streetName,
        dateString: dateStr,
        timestamp: Date.now(),
        dayKwh: null,
        prevDayKwh: null,
        userEmail: getLoggedInAdminEmail(),
        userName: getLoggedInAdminName(),
        note: ""
    };

    const idxP = pumpRecords.findIndex(r => r.id === docId);
    if (idxP >= 0) {
        pumpRecords[idxP] = pumpPayload;
    } else {
        pumpRecords.unshift(pumpPayload);
    }

    if (typeof firebase !== 'undefined' && firebase.firestore) {
        try {
            const db = firebase.firestore();
            db.collection("deleted_streets").doc(blacklistKey).delete().catch(() => {});
            db.collection("custom_streets").doc(docId).set(customStreetPayload, { merge: true }).catch(() => {});
            db.collection("pump_records").doc(docId).set(pumpPayload, { merge: true }).catch(() => {});
            db.collection("electricity_readings").doc(fixedElecId).set(elecPayload, { merge: true }).catch(() => {});

            db.collection("custom_street_order").doc(settlement).get().then(docSnap => {
                let order = [];
                if (docSnap.exists && Array.isArray(docSnap.data().streetsOrder)) {
                    order = [...docSnap.data().streetsOrder];
                } else {
                    order = streetMapData[settlement] ? [...streetMapData[settlement]] : [];
                }
                if (!order.some(s => normalizeStreetName(s) === normStreet)) {
                    order.push(streetName);
                }
                db.collection("custom_street_order").doc(settlement).set({
                    settlementName: settlement,
                    streetsOrder: order
                }, { merge: true }).catch(() => {});
            }).catch(() => {});
        } catch (e) {
            console.error("Firebase custom street save error:", e);
        }
    }

    updateAddElecStreetDropdown();
    updateAddCleanStreetDropdown();
    updateAddPumpStreetDropdown();
    updateDeleteCustomStreetDropdown();
    renderTable();
    updateMonthlyProgressSummaryWeb();
    renderCleaningTable();
    renderPumpTable();

    alert(`A(z) "${streetName}" átemelő (${settlement}) sikeresen létrehozva és szinkronizálva!`);
    closeAddCustomStreetModal();
}

function updateAddElecStreetDropdown() {
    const settlement = document.getElementById('addElecSettlement') ? document.getElementById('addElecSettlement').value : 'Apaj';
    const streetSelect = document.getElementById('addElecStreet');
    if (!streetSelect) return;
    streetSelect.innerHTML = '';
    const defaultStreets = (streetMapData[settlement] || []).filter(st => !isDummyStreetName(st));
    const customFromElec = electricityReadings.filter(r => (r.settlementName || '').trim().toLowerCase() === settlement.trim().toLowerCase()).map(r => r.meterName).filter(st => !isDummyStreetName(st));
    const allStreets = [...defaultStreets, ...customFromElec].filter(st => st && !isDummyStreetName(st)).filter((v, i, a) => a.findIndex(t => t.toLowerCase() === v.toLowerCase()) === i);

    allStreets.forEach(st => {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st;
        streetSelect.appendChild(opt);
    });
}

function updateAddCleanStreetDropdown() {
    const settlement = document.getElementById('addCleanSettlement') ? document.getElementById('addCleanSettlement').value : 'Apaj';
    const streetSelect = document.getElementById('addCleanStreet');
    if (!streetSelect) return;
    streetSelect.innerHTML = '';
    const allStreets = (streetMapData[settlement] || []).filter(st => st && !isDummyStreetName(st));

    allStreets.forEach(st => {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st;
        streetSelect.appendChild(opt);
    });
}

function updateAddPumpStreetDropdown() {
    const settlement = document.getElementById('addPumpSettlement') ? document.getElementById('addPumpSettlement').value : 'Apaj';
    const streetSelect = document.getElementById('addPumpStreet');
    if (!streetSelect) return;
    streetSelect.innerHTML = '';
    const defaultStreets = (streetMapData[settlement] || []).filter(st => !isDummyStreetName(st));
    const customFromPumps = pumpRecords.filter(r => (r.settlementName || '').trim().toLowerCase() === settlement.trim().toLowerCase()).map(r => r.streetName).filter(st => !isDummyStreetName(st));
    const allStreets = [...defaultStreets, ...customFromPumps].filter(st => st && !isDummyStreetName(st)).filter((v, i, a) => a.findIndex(t => t.toLowerCase() === v.toLowerCase()) === i);

    allStreets.forEach(st => {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st;
        streetSelect.appendChild(opt);
    });
}

function openAddElectricityModal() {
    updateAddElecStreetDropdown();
    const dateEl = document.getElementById('addElecDateString');
    if (dateEl) {
        dateEl.value = new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '. ');
    }
    const userEl = document.getElementById('addElecUserName');
    if (userEl) userEl.value = getLoggedInAdminName();

    const modal = document.getElementById('addElectricityModal');
    if (modal) modal.style.display = 'flex';
}

function closeAddElectricityModal() {
    const modal = document.getElementById('addElectricityModal');
    if (modal) modal.style.display = 'none';
}

function saveNewElectricityFromWeb() {
    const settlement = document.getElementById('addElecSettlement').value;
    const streetSelect = document.getElementById('addElecStreet');
    let street = streetSelect ? streetSelect.value : '';
    if (street === 'NEW_STREET') {
        const customEl = document.getElementById('addElecNewStreetInput');
        street = customEl ? customEl.value.trim() : '';
        if (street.length === 0) {
            alert("Kérjük írd be az új utca/átemelő nevét!");
            return;
        }
        if (!streetMapData[settlement]) streetMapData[settlement] = [];
        if (!streetMapData[settlement].includes(street)) streetMapData[settlement].push(street);
    }
    const dayKwh = Number(document.getElementById('addElecDayKwh').value);
    const dateString = document.getElementById('addElecDateString').value.trim();
    const userName = document.getElementById('addElecUserName').value.trim() || getLoggedInAdminName();

    if (isNaN(dayKwh) || dayKwh < 0) {
        alert("Kérjük adj meg egy érvényes leolvasott óraállást!");
        return;
    }

    const fixedDocId = `elec_${settlement}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
    const newRecord = {
        id: fixedDocId,
        settlementName: settlement,
        meterName: street,
        dayKwh: dayKwh,
        dateString: dateString,
        userEmail: getLoggedInAdminEmail(),
        userName: userName,
        note: '',
        timestamp: Date.now()
    };

    const existingIdx = electricityReadings.findIndex(r => r.id === fixedDocId);
    if (existingIdx >= 0) {
        newRecord.prevDayKwh = electricityReadings[existingIdx].prevDayKwh;
        electricityReadings[existingIdx] = newRecord;
    } else {
        electricityReadings.unshift(newRecord);
    }
    renderTable();

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("electricity_readings").doc(fixedDocId).set(newRecord, { merge: true })
                .then(() => console.log("Új villanyóra leolvasás elmentve Firestore-ba!"))
                .catch(e => console.error("Hiba az új leolvasás mentésénél:", e));
        } catch (e) {
            console.error("Firebase save error:", e);
        }
    }

    closeAddElectricityModal();
}

function openAddCleaningModal() {
    selectCleaningStatusOption('ALL');
    updateAddCleanStreetDropdown();
    const dateEl = document.getElementById('addCleanDateString');
    if (dateEl) {
        dateEl.value = new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '. ');
    }
    const userEl = document.getElementById('addCleanUserName');
    if (userEl) userEl.value = getLoggedInAdminName();

    const modal = document.getElementById('addCleaningModal');
    if (modal) modal.style.display = 'flex';
}

function closeAddCleaningModal() {
    const modal = document.getElementById('addCleaningModal');
    if (modal) modal.style.display = 'none';
}

function saveNewCleaningFromWeb() {
    const settlement = document.getElementById('addCleanSettlement').value;
    const streetSelect = document.getElementById('addCleanStreet');
    let street = streetSelect ? streetSelect.value : '';
    if (street === 'NEW_STREET') {
        const customEl = document.getElementById('addCleanNewStreetInput');
        street = customEl ? customEl.value.trim() : '';
        if (street.length === 0) {
            alert("Kérjük írd be az új utca/átemelő nevét!");
            return;
        }
        if (!streetMapData[settlement]) streetMapData[settlement] = [];
        if (!streetMapData[settlement].includes(street)) streetMapData[settlement].push(street);

        if (typeof firebase !== 'undefined' && firebase.firestore) {
            try {
                const db = firebase.firestore();
                const customDocId = `${settlement}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
                db.collection("custom_streets").doc(customDocId).set({
                    settlementName: settlement,
                    streetName: street,
                    timestamp: Date.now()
                }, { merge: true });
            } catch (e) {}
        }
    }
    const dateString = document.getElementById('addCleanDateString').value.trim();
    const userName = document.getElementById('addCleanUserName').value.trim() || getLoggedInAdminName();
    const note = document.getElementById('addCleanNote') ? document.getElementById('addCleanNote').value.trim() : '';

    const newDocId = `web_clean_${Date.now()}`;
    const newRecord = {
        id: newDocId,
        settlementName: settlement,
        streetName: street,
        dateString: dateString,
        userEmail: getLoggedInAdminEmail(),
        userName: userName,
        note: note,
        timestamp: Date.now()
    };

    cleaningRecords.unshift(newRecord);
    selectCleaningStatusOption('ALL');

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("cleaning_records").add({
                settlementName: settlement,
                streetName: street,
                dateString: dateString,
                userEmail: getLoggedInAdminEmail(),
                userName: userName,
                note: note,
                timestamp: Date.now()
            }).then(() => console.log("Új takarítási adat elmentve Firestore-ba!"))
            .catch(e => console.error("Hiba az új takarítás mentésénél:", e));
        } catch (e) {
            console.error("Firebase save error:", e);
        }
    }

    updateAddElecStreetDropdown();
    updateAddCleanStreetDropdown();
    updateAddPumpStreetDropdown();
    renderTable();
    renderCleaningTable();
    renderPumpTable();
    renderPumpWarehouseTable();

    closeAddCleaningModal();
}

function openAddPumpModal() {
    updateAddPumpStreetDropdown();
    const modal = document.getElementById('addPumpModal');
    if (modal) modal.style.display = 'flex';
}

function closeAddPumpModal() {
    const modal = document.getElementById('addPumpModal');
    if (modal) modal.style.display = 'none';
}

function saveNewPumpFromWeb() {
    const settlement = document.getElementById('addPumpSettlement').value;
    const streetSelect = document.getElementById('addPumpStreet');
    let street = streetSelect ? streetSelect.value : '';
    if (street === 'NEW_STREET') {
        const customEl = document.getElementById('addPumpNewStreetInput');
        street = customEl ? customEl.value.trim() : '';
        if (street.length === 0) {
            alert("Kérjük írd be az új utca/átemelő nevét!");
            return;
        }
        if (!streetMapData[settlement]) streetMapData[settlement] = [];
        if (!streetMapData[settlement].includes(street)) streetMapData[settlement].push(street);
    }
    const p1State = Number(document.getElementById('addPumpP1State').value || 0);
    const p1Type = document.getElementById('addPumpP1Type') ? document.getElementById('addPumpP1Type').value.trim() : '';
    const p1Serial = document.getElementById('addPumpP1Serial') ? document.getElementById('addPumpP1Serial').value.trim() : '';

    const p2State = Number(document.getElementById('addPumpP2State').value || 0);
    const p2Type = document.getElementById('addPumpP2Type') ? document.getElementById('addPumpP2Type').value.trim() : '';
    const p2Serial = document.getElementById('addPumpP2Serial') ? document.getElementById('addPumpP2Serial').value.trim() : '';

    const docId = `${settlement}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
    const dateStr = new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '. ');

    const payload = {
        id: docId,
        settlementName: settlement,
        streetName: street,
        pump1State: p1State,
        pump1Type: p1Type,
        pump1Serial: p1Serial,
        pump1RemoveDate: "",
        pump1Pos: 1,
        pump2State: p2State,
        pump2Type: p2Type,
        pump2Serial: p2Serial,
        pump2RemoveDate: "",
        pump2Pos: 2,
        dateString: dateStr,
        userEmail: getLoggedInAdminEmail(),
        userName: getLoggedInAdminName(),
        timestamp: Date.now()
    };

    const idx = pumpRecords.findIndex(r => r.id === docId);
    if (idx >= 0) {
        pumpRecords[idx] = payload;
    } else {
        pumpRecords.unshift(payload);
    }

    renderPumpTable();

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("pump_records").doc(docId).set(payload, { merge: true })
                .then(() => console.log("Új szivattyú adat elmentve Firestore-ba!"))
                .catch(e => console.error("Hiba az új szivattyú adat mentésénél:", e));
        } catch (e) {
            console.error("Firebase save error:", e);
        }
    }

    closeAddPumpModal();
}

let currentHistoryTown = '';
let currentHistoryStreet = '';

function populateHistoryYearDropdown() {
    const yearSelect = document.getElementById('historyYearFilter');
    if (!yearSelect) return;

    const currentYear = new Date().getFullYear();
    const yearsSet = new Set();

    // Default range around current year (e.g. 2020..2035)
    for (let y = currentYear + 5; y >= 2020; y--) {
        yearsSet.add(y.toString());
    }

    // Add any year found in history records
    electricityReadings.forEach(item => {
        if (item.dateString && item.dateString.includes('.')) {
            const yr = item.dateString.split('.')[0].trim();
            if (yr && yr.length === 4) yearsSet.add(yr);
        } else if (item.timestamp) {
            const yr = new Date(item.timestamp).getFullYear().toString();
            if (yr && yr.length === 4) yearsSet.add(yr);
        }
    });

    const sortedYears = Array.from(yearsSet).sort((a, b) => Number(b) - Number(a));

    const selectedVal = yearSelect.value || 'ALL';
    yearSelect.innerHTML = '<option value="ALL">Minden Év</option>';

    sortedYears.forEach(yr => {
        const opt = document.createElement('option');
        opt.value = yr;
        opt.textContent = yr;
        if (yr === selectedVal) opt.selected = true;
        yearSelect.appendChild(opt);
    });
}

function triggerCalendarPicker() {
    const picker = document.getElementById('historyCalendarPicker');
    if (picker) {
        if (typeof picker.showPicker === 'function') {
            picker.showPicker();
        } else {
            picker.click();
        }
    }
}

function onCalendarDatePicked(val) {
    if (!val) return;
    const parts = val.split('-');
    if (parts.length >= 1) {
        const pickedYear = parts[0];
        const yearSelect = document.getElementById('historyYearFilter');
        if (yearSelect) {
            let exists = Array.from(yearSelect.options).some(opt => opt.value === pickedYear);
            if (!exists) {
                const opt = document.createElement('option');
                opt.value = pickedYear;
                opt.textContent = pickedYear;
                yearSelect.appendChild(opt);
            }
            yearSelect.value = pickedYear;
        }
    }
    if (parts.length >= 2) {
        const pickedMonth = parts[1].padStart(2, '0');
        const monthSelect = document.getElementById('historyMonthFilter');
        if (monthSelect) {
            monthSelect.value = pickedMonth;
        }
    }
    filterHistoryModalByDate();
}

function openHistoryModal(town, street) {
    currentHistoryTown = town;
    currentHistoryStreet = street;
    const subtitleEl = document.getElementById('historyModalSubtitle');
    if (subtitleEl) subtitleEl.textContent = `${town} • ${street}`;

    populateHistoryYearDropdown();

    // Reset date filter dropdowns to ALL on opening
    const yearSelect = document.getElementById('historyYearFilter');
    const monthSelect = document.getElementById('historyMonthFilter');
    if (yearSelect) yearSelect.value = 'ALL';
    if (monthSelect) monthSelect.value = 'ALL';

    filterHistoryModalByDate();

    const modal = document.getElementById('historyModal');
    if (modal) modal.style.display = 'flex';
}

function filterHistoryModalByDate() {
    const town = currentHistoryTown;
    const street = currentHistoryStreet;
    const tbody = document.getElementById('historyModalTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const yearFilter = document.getElementById('historyYearFilter') ? document.getElementById('historyYearFilter').value : 'ALL';
    const monthFilter = document.getElementById('historyMonthFilter') ? document.getElementById('historyMonthFilter').value : 'ALL';

    const normTown = normalizeStreetName(town);
    const normStreet = normalizeStreetName(street);

    // ONLY fetch archived rolled-over documents starting with hist_
    const rawList = electricityReadings.filter(r =>
        r.id.startsWith("hist_") &&
        normalizeStreetName(r.settlementName) === normTown &&
        normalizeStreetName(r.meterName) === normStreet &&
        ((r.dayKwh && r.dayKwh > 0) || (r.prevDayKwh && r.prevDayKwh > 0))
    ).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    const historyList = [];

    rawList.forEach(item => {
        const displayKwhVal = (item.dayKwh && item.dayKwh > 0) ? item.dayKwh : item.prevDayKwh;
        historyList.push({ ...item, displayKwh: displayKwhVal });
    });

    // Apply Year and Month filtering based on submission date
    const filteredList = historyList.filter(item => {
        const dateStr = item.dateString || '';
        let itemYear = '';
        let itemMonth = '';

        if (dateStr.includes('.')) {
            const parts = dateStr.split('.').map(p => p.trim()).filter(p => p.length > 0);
            if (parts.length >= 1) itemYear = parts[0];
            if (parts.length >= 2) itemMonth = parts[1].padStart(2, '0');
        } else if (item.timestamp) {
            const d = new Date(item.timestamp);
            itemYear = d.getFullYear().toString();
            itemMonth = (d.getMonth() + 1).toString().padStart(2, '0');
        }

        const matchYear = (yearFilter === 'ALL') || (itemYear === yearFilter);
        const matchMonth = (monthFilter === 'ALL') || (itemMonth === monthFilter);

        return matchYear && matchMonth;
    });

    if (filteredList.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td colspan="5" style="text-align: center; color: #64748b; padding: 16px;">Még nincs elmentett előzmény adat a kiválasztott év/hónap szűrésre ehhez az utcához.</td>`;
        tbody.appendChild(tr);
    } else {
        filteredList.forEach(item => {
            const tr = document.createElement('tr');
            tr.style.cursor = 'pointer';
            tr.style.borderBottom = '1px solid #1e293b';
            tr.title = 'Dupla kattintással szerkesztheted az adatokat | Nyomvatartással húzhatod fel-le a sorrend megváltoztatásához!';
            tr.ondblclick = () => {
                openEditHistoryRecordModal(item.id, item.dateString, item.displayKwh, item.userName, item.note, town, street);
            };
            const escapedTown = (town || '').replace(/'/g, "\\'");
            const escapedStreet = (street || '').replace(/'/g, "\\'");
            tr.innerHTML = `
                <td class="hist-td-date" style="padding: 12px; font-weight: bold;">${escapeHTML(item.dateString || '2026. 11. 11.')}</td>
                <td class="hist-td-kwh" style="padding: 12px; font-weight: bold;">${item.displayKwh > 0 ? Math.round(item.displayKwh) + ' kWh' : '-'}</td>
                <td class="hist-td-user" style="padding: 12px; font-weight: 600;"><strong class="uploader-name-cell">${escapeHTML(item.userName && String(item.userName).trim() !== '' ? item.userName : '-')}</strong></td>
                <td class="hist-td-note" style="padding: 12px;">${escapeHTML(item.note || '-')}</td>
                <td style="padding: 12px; text-align: center;">
                    <button onclick="event.stopPropagation(); deleteSingleHistoryRecord('${item.id}', '${escapedTown}', '${escapedStreet}')" class="btn-delete-hist" title="Törlés">🗑 Törlés</button>
                </td>
            `;

            tbody.appendChild(tr);
        });
    }
}

function syncPrimaryMeterPrevKwh(town, street) {
    if (!town || !street) return;
    const normTown = normalizeStreetName(town);
    const normStreet = normalizeStreetName(street);

    // 1. Find remaining history archive records (hist_...) for this town and street, sorted newest to oldest
    const remainingHistoryDocs = electricityReadings.filter(r =>
        r.id.startsWith("hist_") &&
        normalizeStreetName(r.settlementName) === normTown &&
        normalizeStreetName(r.meterName) === normStreet &&
        ((r.dayKwh && r.dayKwh > 0) || (r.prevDayKwh && r.prevDayKwh > 0))
    ).sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));

    // 2. Determine latest remaining previous kWh value
    const latestHist = remainingHistoryDocs[0];
    const newPrevKwhVal = latestHist ? ((latestHist.dayKwh && latestHist.dayKwh > 0) ? latestHist.dayKwh : (latestHist.prevDayKwh || null)) : null;

    // 3. Find primary active meter record for this town and street
    const fixedDocId = `elec_${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
    let primaryIdx = electricityReadings.findIndex(r =>
        r.id === fixedDocId ||
        (!r.id.startsWith("hist_") && normalizeStreetName(r.settlementName) === normTown && normalizeStreetName(r.meterName) === normStreet)
    );

    if (primaryIdx >= 0) {
        if (newPrevKwhVal !== null && newPrevKwhVal > 0) {
            electricityReadings[primaryIdx].prevDayKwh = newPrevKwhVal;
        } else {
            delete electricityReadings[primaryIdx].prevDayKwh;
        }
    }

    // 4. Update Cloud Firestore for primary active meter document
    if (typeof firebase !== 'undefined' && firebase.firestore) {
        try {
            const db = firebase.firestore();
            if (newPrevKwhVal !== null && newPrevKwhVal > 0) {
                db.collection("electricity_readings").doc(fixedDocId).set({
                    settlementName: town,
                    meterName: street,
                    telepules: town,
                    utca: street,
                    prevDayKwh: newPrevKwhVal,
                    timestamp: Date.now()
                }, { merge: true });
            } else {
                db.collection("electricity_readings").doc(fixedDocId).set({
                    settlementName: town,
                    meterName: street,
                    telepules: town,
                    utca: street,
                    prevDayKwh: firebase.firestore.FieldValue.delete(),
                    timestamp: Date.now()
                }, { merge: true });
            }
        } catch (e) {
            console.error("Firestore syncPrimaryMeterPrevKwh error:", e);
        }
    }
}

function deleteSingleHistoryRecord(recordId, town, street) {
    // 1. Immediately remove ONLY the selected record by recordId from local memory (0ms delay!)
    electricityReadings = electricityReadings.filter(r => r.id !== recordId);

    // 2. Sync primary active meter's previous kWh value
    syncPrimaryMeterPrevKwh(town, street);

    // 3. Instantly update open history modal and main table
    openHistoryModal(town, street);
    renderTable();

    // 4. Delete ONLY the selected document ID from Cloud Firestore in background
    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("electricity_readings").doc(recordId).delete()
                .then(() => console.log("Sikeresen törölve a Firestore-ból:", recordId))
                .catch(e => console.error("Hiba a törlésnél:", e));
        } catch (e) {
            console.error("Firebase error:", e);
        }
    }
}

function openAddHistoricalRecordModal() {
    if (!currentHistoryTown || !currentHistoryStreet) return;

    const subEl = document.getElementById('addHistoryRecordSubtitle');
    if (subEl) subEl.textContent = `${currentHistoryTown} • ${currentHistoryStreet}`;

    const kwhEl = document.getElementById('addHistoryKwh');
    const dateEl = document.getElementById('addHistoryDateString');
    const userEl = document.getElementById('addHistoryUserName');
    const noteEl = document.getElementById('addHistoryNote');

    if (kwhEl) kwhEl.value = '';
    if (dateEl) dateEl.value = new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '. ');
    if (userEl) userEl.value = getLoggedInAdminName();
    if (noteEl) noteEl.value = '';

    const modal = document.getElementById('addHistoryRecordModal');
    if (modal) modal.style.display = 'flex';
}

function closeAddHistoryRecordModal() {
    const modal = document.getElementById('addHistoryRecordModal');
    if (modal) modal.style.display = 'none';
}

function saveNewHistoricalRecordFromWeb() {
    if (!currentHistoryTown || !currentHistoryStreet) return;

    const kwhVal = document.getElementById('addHistoryKwh') ? document.getElementById('addHistoryKwh').value.trim() : '';
    const dateStr = document.getElementById('addHistoryDateString') ? document.getElementById('addHistoryDateString').value.trim() : '';
    const userName = document.getElementById('addHistoryUserName') ? document.getElementById('addHistoryUserName').value.trim() : getLoggedInAdminName();
    const noteText = document.getElementById('addHistoryNote') ? document.getElementById('addHistoryNote').value.trim() : '';

    const numKwh = kwhVal !== '' ? Number(kwhVal) : 0;
    if (isNaN(numKwh) || numKwh <= 0) {
        alert("Kérjük adj meg egy érvényes leolvasott óraállást!");
        return;
    }

    const timestampNow = Date.now();
    const archiveId = `hist_${currentHistoryTown}_${currentHistoryStreet}_${timestampNow}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');

    const archivePayload = {
        id: archiveId,
        settlementName: currentHistoryTown,
        meterName: currentHistoryStreet,
        dayKwh: 0,
        prevDayKwh: numKwh,
        dateString: dateStr,
        userName: userName,
        userEmail: getLoggedInAdminEmail(),
        note: noteText,
        timestamp: timestampNow
    };

    electricityReadings.unshift(archivePayload);
    syncPrimaryMeterPrevKwh(currentHistoryTown, currentHistoryStreet);

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("electricity_readings").doc(archiveId).set(archivePayload, { merge: true });
        } catch (e) {}
    }

    closeAddHistoryRecordModal();
    openHistoryModal(currentHistoryTown, currentHistoryStreet);
    renderTable();
    alert("➕ Sikeresen hozzáadva az új korábbi előzmény leolvasás!");
}

function deleteAllHistoryForCurrentStreet() {
    if (!currentHistoryTown || !currentHistoryStreet) return;
    const town = currentHistoryTown;
    const street = currentHistoryStreet;

    promptPasswordConfirmation({
        title: "🔒 Előzmények Végleges Törlése",
        message: `Biztosan törölni szeretnéd a(z) <strong style="color: #38bdf8;">${town} • ${street}</strong> ÖSSZES elmentett előzményét 1 kattintással?`,
        onConfirm: () => {
            performDeleteAllHistoryForCurrentStreetExecution(town, street);
        }
    });
}

function performDeleteAllHistoryForCurrentStreetExecution(town, street) {
    const normTown = normalizeStreetName(town);
    const normStreet = normalizeStreetName(street);

    const historyDocs = electricityReadings.filter(r =>
        normalizeStreetName(r.settlementName) === normTown &&
        normalizeStreetName(r.meterName) === normStreet &&
        (r.id.startsWith("hist_") || (r.id !== `elec_${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_') && !r.id.startsWith("elec_")))
    );

    const idsToDelete = historyDocs.map(r => r.id);

    electricityReadings = electricityReadings.filter(r => !idsToDelete.includes(r.id));

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            idsToDelete.forEach(id => {
                db.collection("electricity_readings").doc(id).delete();
            });
        } catch (e) {}
    }

    syncPrimaryMeterPrevKwh(town, street);
    openHistoryModal(town, street);
    renderTable();
    alert(`🗑 Sikeresen törölve ${idsToDelete.length} előzmény rekord!`);
}

function deleteAllHistoryRecordsFromAllTowns() {
    promptPasswordConfirmation({
        title: "🔒 Összes Előzmény Törlése (Minden Település)",
        message: "⚠️ Döntő lépés! Biztosan törölni szeretnéd az <strong>ÖSSZES TELEPÜLÉS ÖSSZES UTCÁJÁNAK</strong> elmentett előzményeit egyetlen kattintással?",
        onConfirm: () => {
            performDeleteAllHistoryRecordsFromAllTownsExecution();
        }
    });
}

function performDeleteAllHistoryRecordsFromAllTownsExecution() {
    const historyDocs = electricityReadings.filter(r => r.id.startsWith("hist_") || !r.id.startsWith("elec_"));
    const idsToDelete = historyDocs.map(r => r.id);

    electricityReadings = electricityReadings.filter(r => r.id.startsWith("elec_"));

    electricityReadings.forEach(r => {
        delete r.prevDayKwh;
    });

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            let batch = db.batch();
            let count = 0;

            idsToDelete.forEach(id => {
                const ref = db.collection("electricity_readings").doc(id);
                batch.delete(ref);
                count++;
                if (count >= 400) {
                    batch.commit();
                    batch = db.batch();
                    count = 0;
                }
            });

            if (count > 0) {
                batch.commit();
            }

            electricityReadings.forEach(r => {
                if (r.id.startsWith("elec_")) {
                    db.collection("electricity_readings").doc(r.id).set({
                        prevDayKwh: firebase.firestore.FieldValue.delete()
                    }, { merge: true });
                }
            });
        } catch (e) {}
    }

    renderTable();
    if (document.getElementById('historyModal')) {
        document.getElementById('historyModal').style.display = 'none';
    }
    alert(`🗑 Sikeresen törölve az ÖSSZES TELEPÜLÉS ÖSSZES UTCÁJÁNAK előzménye (${idsToDelete.length} rekord)!`);
}

function resetAllMeterReadingsToZero() {
    if (!confirm("⚠️ Tiszta Indulás! Biztosan ki szeretnéd törölni az ÖSSZES tesztadatot és nullázni szeretnéd az összes utcát a felhőben?")) return;

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("electricity_readings").get().then((snapshot) => {
                let batch = db.batch();
                let count = 0;
                snapshot.forEach((doc) => {
                    batch.delete(doc.ref);
                    count++;
                    if (count >= 400) {
                        batch.commit();
                        batch = db.batch();
                        count = 0;
                    }
                });
                if (count > 0) {
                    batch.commit();
                }
                electricityReadings = [];
                renderTable();
                alert("🧹 Sikeresen 100%-ban kitakarítva az összes tesztadat a Firebase adatbázisból!");
            });
        } catch (e) {
            console.error(e);
        }
    }
}

function resetAllUploaderNamesFromWeb() {
    // Disabled permanently to prevent clearing recorder names
    return;
}

function generateRandomReadingsForAllStreets() {
    const dateStr = new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '. ');
    const timestampNow = Date.now();

    Object.keys(streetMapData).forEach(town => {
        const streets = streetMapData[town] || [];
        streets.forEach(street => {
            const normTown = normalizeStreetName(town);
            const normStreet = normalizeStreetName(street);
            const random4Digit = Math.floor(1000 + Math.random() * 9000);
            const fixedDocId = `elec_${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');

            const existing = electricityReadings.find(r => r.id === fixedDocId || (normalizeStreetName(r.settlementName) === normTown && normalizeStreetName(r.meterName) === normStreet));
            const basePrev = (existing && existing.prevDayKwh && existing.prevDayKwh > 0) ? existing.prevDayKwh : 0;

            const payload = {
                id: fixedDocId,
                settlementName: town,
                meterName: street,
                dayKwh: random4Digit,
                prevDayKwh: basePrev,
                dateString: dateStr,
                userName: getLoggedInAdminName(),
                userEmail: getLoggedInAdminEmail(),
                timestamp: timestampNow
            };

            const idx = electricityReadings.findIndex(r => r.id === fixedDocId);
            if (idx >= 0) {
                electricityReadings[idx].dayKwh = random4Digit;
                electricityReadings[idx].prevDayKwh = basePrev;
                electricityReadings[idx].dateString = dateStr;
                electricityReadings[idx].timestamp = timestampNow;
            } else {
                electricityReadings.unshift(payload);
            }

            if (typeof firebase !== 'undefined') {
                try {
                    const db = firebase.firestore();
                    db.collection("electricity_readings").doc(fixedDocId).set(payload, { merge: true });
                } catch (e) {}
            }
        });
    });

    renderTable();
    alert("🎲 Sikeresen feltöltve véletlenszerű 4-jegyű leolvasási adatokkal minden település összes utcája!");
}

function simulate5thRollover() {
    promptPasswordConfirmation({
        title: "🔄 Havi Zárás Megerősítése",
        message: "Biztosan végrehajtod a havi zárást? Az aktuális óraállások átkerülnek az Előző Óraállás oszlopba és az előzményekbe, majd megkezdődik az új leolvasási ciklus.",
        confirmText: "Zárás indítása",
        confirmColor: "#d97706",
        iconColor: "#f59e0b",
        onConfirm: () => {
            executeRollover();
        }
    });
}

function executeRollover() {
    const dateStr = new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '. ');
    let rolledCount = 0;

    Object.keys(streetMapData).forEach(town => {
        const streets = streetMapData[town] || [];
        streets.forEach(street => {
            const normTown = normalizeStreetName(town);
            const normStreet = normalizeStreetName(street);

            const fixedDocId = `elec_${town}_${street}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');
            const sameMeterReadings = electricityReadings.filter(r =>
                normalizeStreetName(r.settlementName) === normTown &&
                normalizeStreetName(r.meterName) === normStreet
            ).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

            const primaryReading = sameMeterReadings.find(r => r.id === fixedDocId || !r.id.startsWith("hist_")) || sameMeterReadings.find(r => r.dayKwh && r.dayKwh > 0) || null;
            const dayVal = primaryReading ? primaryReading.dayKwh : null;

            // Strict check: ONLY process meters that have a valid positive current reading (dayKwh > 0)
            if (primaryReading && dayVal !== null && dayVal !== undefined && !isNaN(Number(dayVal)) && Number(dayVal) > 0) {
                rolledCount++;
                const currentReadingVal = Number(dayVal);
                const currentPrevVal = (primaryReading.prevDayKwh && primaryReading.prevDayKwh > 0) ? primaryReading.prevDayKwh : null;
                const timestampNow = Date.now();
                const archiveId = `hist_${town}_${street}_${timestampNow}`.replace(/\s+/g, '_').replace(/\./g, '_').replace(/\//g, '_');

                const archivePayload = {
                    id: archiveId,
                    settlementName: town,
                    meterName: street,
                    dayKwh: currentReadingVal,
                    prevDayKwh: currentPrevVal,
                    dateString: primaryReading.dateString || dateStr,
                    userName: primaryReading.userName || getLoggedInAdminName(),
                    userEmail: primaryReading.userEmail || getLoggedInAdminEmail(),
                    note: primaryReading.note || '',
                    timestamp: timestampNow
                };

                const primaryPayload = {
                    id: fixedDocId,
                    settlementName: town,
                    meterName: street,
                    dayKwh: 0,
                    prevDayKwh: currentReadingVal,
                    dateString: dateStr,
                    userName: getLoggedInAdminName(),
                    userEmail: getLoggedInAdminEmail(),
                    note: '',
                    timestamp: timestampNow
                };

                // Add archive record to local memory
                electricityReadings.unshift(archivePayload);

                // Update or add primary record in local memory
                const primaryIdx = electricityReadings.findIndex(r => r.id === fixedDocId);
                if (primaryIdx >= 0) {
                    electricityReadings[primaryIdx].prevDayKwh = currentReadingVal;
                    electricityReadings[primaryIdx].dayKwh = 0;
                    electricityReadings[primaryIdx].timestamp = timestampNow;
                } else {
                    electricityReadings.unshift(primaryPayload);
                }

                // Save to Cloud Firestore
                if (typeof firebase !== 'undefined') {
                    try {
                        const db = firebase.firestore();
                        db.collection("electricity_readings").doc(archiveId).set(archivePayload, { merge: true });
                        db.collection("electricity_readings").doc(fixedDocId).set(primaryPayload, { merge: true });
                    } catch (e) {}
                }
            }
        });
    });

    renderTable();
    alert(`Sikeresen lefutott a havi zárás ${rolledCount} átemelőnél! Az értékek átkerültek az 'Előző Óraállás' oszlopba, bekerültek az Előzményekbe, és megkezdődött az új leolvasási ciklus!`);
}

function openEditHistoryRecordModal(recordId, dateStr, kwh, userName, note, town, street) {
    document.getElementById('editHistoryRecordId').value = recordId;
    document.getElementById('editHistoryTown').value = town;
    document.getElementById('editHistoryStreet').value = street;
    document.getElementById('editHistoryKwh').value = kwh ? Math.round(kwh) : '';
    document.getElementById('editHistoryDateString').value = dateStr || '2026. 11. 11.';
    document.getElementById('editHistoryUserName').value = userName || getLoggedInAdminName();
    const noteEl = document.getElementById('editHistoryNote');
    if (noteEl) noteEl.value = note || '';

    const modal = document.getElementById('editHistoryRecordModal');
    if (modal) modal.style.display = 'flex';

    let isHistDateManuallyModified = false;
    const histDateEl = document.getElementById('editHistoryDateString');
    if (histDateEl) {
        histDateEl.oninput = () => { isHistDateManuallyModified = true; };
        histDateEl.onchange = () => { isHistDateManuallyModified = true; };
    }
    const histKwhEl = document.getElementById('editHistoryKwh');
    const histNoteEl = document.getElementById('editHistoryNote');
    const updateHistDateIfAuto = () => {
        if (!isHistDateManuallyModified && histDateEl) {
            histDateEl.value = getTodayDateString();
        }
    };
    if (histKwhEl) histKwhEl.oninput = updateHistDateIfAuto;
    if (histNoteEl) histNoteEl.oninput = updateHistDateIfAuto;
}

function closeEditHistoryRecordModal() {
    const modal = document.getElementById('editHistoryRecordModal');
    if (modal) modal.style.display = 'none';
}

function saveEditHistoryRecordFromWeb() {
    const recordId = document.getElementById('editHistoryRecordId').value;
    const town = document.getElementById('editHistoryTown').value;
    const street = document.getElementById('editHistoryStreet').value;
    const kwhVal = document.getElementById('editHistoryKwh').value.trim();
    const dateStr = document.getElementById('editHistoryDateString').value.trim();
    const userName = document.getElementById('editHistoryUserName').value.trim() || getLoggedInAdminName();
    const noteText = document.getElementById('editHistoryNote') ? document.getElementById('editHistoryNote').value.trim() : '';

    const newKwh = kwhVal !== '' ? Number(kwhVal) : 0;

    const idx = electricityReadings.findIndex(r => r.id === recordId);
    if (idx >= 0) {
        electricityReadings[idx].dayKwh = newKwh;
        electricityReadings[idx].dateString = dateStr;
        electricityReadings[idx].userName = userName;
        electricityReadings[idx].note = noteText;
        electricityReadings[idx].timestamp = Date.now();
    }

    if (typeof firebase !== 'undefined') {
        try {
            const db = firebase.firestore();
            db.collection("electricity_readings").doc(recordId).update({
                dayKwh: newKwh,
                dateString: dateStr,
                userName: userName,
                note: noteText,
                timestamp: Date.now()
            }).then(() => console.log("Korábbi előzmény mérés elmentve:", recordId));
        } catch (e) {}
    }

    syncPrimaryMeterPrevKwh(town, street);
    closeEditHistoryRecordModal();
    openHistoryModal(town, street);
    renderTable();
}

function closeHistoryModal() {
    const modal = document.getElementById('historyModal');
    if (modal) modal.style.display = 'none';
}

function toggleWebTheme() {
    const isCurrentlyDark = document.body.classList.contains('dark-theme') || document.documentElement.classList.contains('dark-theme');
    const isDark = !isCurrentlyDark;
    if (isDark) {
        document.documentElement.classList.add('dark-theme');
        document.body.classList.add('dark-theme');
    } else {
        document.documentElement.classList.remove('dark-theme');
        document.body.classList.remove('dark-theme');
    }
    localStorage.setItem('bviz_web_theme', isDark ? 'dark' : 'light');
    updateThemeButtonUI(isDark);
}

function initWebTheme() {
    const savedTheme = localStorage.getItem('bviz_web_theme');
    const isDark = savedTheme === 'dark'; // Only true if explicitly set to 'dark' by user; default is Light Mode
    if (isDark) {
        document.documentElement.classList.add('dark-theme');
        document.body.classList.add('dark-theme');
    } else {
        document.documentElement.classList.remove('dark-theme');
        document.body.classList.remove('dark-theme');
    }
    updateThemeButtonUI(isDark);
}

function updateThemeButtonUI(isDark) {
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
        if (isDark) {
            btn.innerHTML = '☀️ Világos Mód';
            btn.style.background = '#fbbf24';
            btn.style.color = '#0f172a';
            btn.style.borderColor = '#f59e0b';
        } else {
            btn.innerHTML = '🌙 Sötét Mód';
            btn.style.background = 'rgba(255,255,255,0.15)';
            btn.style.color = '#80deea';
            btn.style.borderColor = 'rgba(128,222,234,0.4)';
        }
    }
    const logoImg = document.getElementById('headerLogoImg');
    if (logoImg) {
        logoImg.src = isDark ? 'bviz_logo.jpg?v=20261122_6' : 'bviz-light.webp?v=20261122_6';
    }
    const loginLogoImg = document.getElementById('loginLogoImg');
    if (loginLogoImg) {
        loginLogoImg.src = isDark ? 'bviz_logo.jpg?v=20261122_6' : 'bviz-light.webp?v=20261122_6';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    checkWebSession();
    initWebTheme();
    initGlobalBackdropClickListener();
});
