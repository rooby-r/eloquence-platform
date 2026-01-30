// ============================================
// FILIERE BUILDER - JavaScript
// ============================================

// Variables globales
let currentStep = 1;
let filiereData = {
    title: '',
    shortDescription: '',
    description: '',
    features: [],
    visibility: 'public',
    certificationType: 'diplome',
    featuredImage: null,
    color: '#5d5033',
    icon: 'users',
    pricing: 'paid',
    price: 15000,
    salePrice: null,
    courses: [],
    careerOptions: [],
    targetAudience: [],
    duration: '',
    level: 'debutant',
    prerequisites: [],
    materials: [],
    hasCertificate: true,
    orderRequired: false,
    isFeatured: false,
    status: 'draft',
    createdAt: null,
    updatedAt: null
};

let editingFiliereId = null;
let availableCourses = [];
let selectedCourses = [];

// ============================================
// INITIALISATION
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('=== Filière Builder Initialisé ===');
    
    // Vérifier si on est en mode édition
    const urlParams = new URLSearchParams(window.location.search);
    editingFiliereId = urlParams.get('edit') || urlParams.get('id');
    
    console.log('URL params:', window.location.search);
    console.log('editingFiliereId:', editingFiliereId);
    
    // Initialiser les événements
    initializeEvents();
    
    // Mettre à jour la date
    updateLastUpdate();
    
    // Si mode édition, attendre que Firebase soit prêt puis charger la filière
    if (editingFiliereId) {
        console.log('Mode édition détecté - Filière ID:', editingFiliereId);
        
        const pageTitle = document.querySelector('h1');
        if (pageTitle) {
            pageTitle.textContent = 'Modifier la filière';
        }
        
        const waitForFirebase = setInterval(() => {
            if (typeof db !== 'undefined' && db) {
                clearInterval(waitForFirebase);
                console.log('Firebase prêt, chargement de la filière...');
                loadFiliereForEditing(editingFiliereId);
            }
        }, 100);
        
        setTimeout(() => {
            clearInterval(waitForFirebase);
        }, 5000);
    }
});

function initializeEvents() {
    // Titre -> Slug
    const titleInput = document.getElementById('filiereTitle');
    if (titleInput) {
        titleInput.addEventListener('input', function() {
            const slug = this.value
                .toLowerCase()
                .replace(/[àáâãäå]/g, 'a')
                .replace(/[èéêë]/g, 'e')
                .replace(/[ìíîï]/g, 'i')
                .replace(/[òóôõö]/g, 'o')
                .replace(/[ùúûü]/g, 'u')
                .replace(/[ç]/g, 'c')
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '');
            document.getElementById('filiereSlug').textContent = slug || 'nouvelle-filiere';
        });
    }
    
    // Prix toggle
    const pricingRadios = document.querySelectorAll('input[name="pricing"]');
    pricingRadios.forEach(radio => {
        radio.addEventListener('change', togglePricing);
    });
}

// ============================================
// NAVIGATION ENTRE ÉTAPES
// ============================================

function goToStep(step) {
    // Valider l'étape actuelle avant de passer
    if (step > currentStep && !validateStep(currentStep)) {
        return;
    }
    
    // Mettre à jour les classes d'étapes
    document.querySelectorAll('.step').forEach((el, index) => {
        el.classList.remove('active', 'completed');
        if (index + 1 < step) {
            el.classList.add('completed');
        } else if (index + 1 === step) {
            el.classList.add('active');
        }
    });
    
    // Afficher la bonne section
    document.querySelectorAll('.step-content').forEach(section => {
        section.classList.remove('active');
    });
    document.getElementById('step' + step).classList.add('active');
    
    currentStep = step;
    
    // Charger les cours disponibles quand on arrive à l'étape 2
    if (step === 2) {
        loadAvailableCourses();
    }
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function validateStep(step) {
    if (step === 1) {
        const title = document.getElementById('filiereTitle').value.trim();
        const shortDesc = document.getElementById('filiereShortDescription').value.trim();
        
        if (!title) {
            alert('Veuillez entrer un titre pour la filière');
            document.getElementById('filiereTitle').focus();
            return false;
        }
        
        if (!shortDesc) {
            alert('Veuillez entrer une description courte pour la filière');
            document.getElementById('filiereShortDescription').focus();
            return false;
        }
        
        // Collecter les données de l'étape 1
        collectStep1Data();
    }
    
    return true;
}

function collectStep1Data() {
    filiereData.title = document.getElementById('filiereTitle').value.trim();
    filiereData.shortDescription = document.getElementById('filiereShortDescription').value.trim();
    filiereData.description = document.getElementById('filiereDescription').innerHTML;
    filiereData.visibility = document.getElementById('filiereVisibility').value;
    filiereData.certificationType = document.querySelector('input[name="certificationType"]:checked')?.value || 'diplome';
    filiereData.color = document.getElementById('filiereColor').value;
    filiereData.icon = document.getElementById('filiereIcon').value;
    filiereData.pricing = document.querySelector('input[name="pricing"]:checked')?.value || 'paid';
    filiereData.price = parseInt(document.getElementById('filierePrice').value) || 0;
    filiereData.salePrice = parseInt(document.getElementById('salePrice').value) || null;
    
    // Collecter les features
    filiereData.features = [];
    document.querySelectorAll('.feature-input').forEach(input => {
        const value = input.value.trim();
        if (value) {
            filiereData.features.push(value);
        }
    });
}

function collectStep3Data() {
    filiereData.careerOptions = document.getElementById('filiereCareerOptions').value.split('\n').filter(x => x.trim());
    filiereData.targetAudience = document.getElementById('filiereAudience').value.split('\n').filter(x => x.trim());
    filiereData.duration = document.getElementById('filiereDuration').value.trim();
    filiereData.level = document.getElementById('filiereLevel').value;
    filiereData.prerequisites = document.getElementById('filierePrerequisites').value.split('\n').filter(x => x.trim());
    filiereData.materials = document.getElementById('filiereMaterials').value.split('\n').filter(x => x.trim());
    filiereData.hasCertificate = document.getElementById('filiereCertificate').checked;
    filiereData.orderRequired = document.getElementById('filiereOrderRequired').checked;
    filiereData.isFeatured = document.getElementById('filiereFeatured').checked;
}

// ============================================
// RETOUR AU DASHBOARD
// ============================================

async function goBackToDashboard() {
    let userRole = localStorage.getItem('userRole');
    
    if (!userRole || userRole === 'student') {
        try {
            if (typeof firebase !== 'undefined' && firebase.auth().currentUser) {
                const currentUser = firebase.auth().currentUser;
                const userDoc = await db.collection('users').doc(currentUser.uid).get();
                if (userDoc.exists) {
                    userRole = userDoc.data().role || 'student';
                    localStorage.setItem('userRole', userRole);
                }
            }
        } catch (e) {
            console.log('Erreur récupération rôle:', e);
        }
    }
    
    if (userRole === 'admin') {
        window.location.href = '/dashboard-admin.html';
    } else if (userRole === 'formateur' || userRole === 'instructor') {
        window.location.href = '/dashboard-formateur.html';
    } else {
        window.location.href = '/dashboard.html';
    }
}

// ============================================
// FEATURES (POINTS CLÉS)
// ============================================

function addFeature() {
    const featuresList = document.getElementById('featuresList');
    const newFeature = document.createElement('div');
    newFeature.className = 'feature-item';
    newFeature.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3d6b5d" stroke-width="2">
            <polyline points="20 6 9 17 4 12"/>
        </svg>
        <input type="text" class="feature-input" placeholder="Ex: Nouveau point clé">
        <button type="button" class="btn-remove-feature" onclick="removeFeature(this)">×</button>
    `;
    featuresList.appendChild(newFeature);
    newFeature.querySelector('input').focus();
}

function removeFeature(btn) {
    const featureItem = btn.closest('.feature-item');
    const featuresList = document.getElementById('featuresList');
    
    // Garder au moins un champ
    if (featuresList.querySelectorAll('.feature-item').length > 1) {
        featureItem.remove();
    } else {
        featureItem.querySelector('input').value = '';
    }
}

// ============================================
// COULEUR ET ICÔNE
// ============================================

function selectColor(btn, color) {
    document.querySelectorAll('.color-preset').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('filiereColor').value = color;
    filiereData.color = color;
}

function selectIcon(btn, icon) {
    document.querySelectorAll('.icon-preset').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('filiereIcon').value = icon;
    filiereData.icon = icon;
}

// ============================================
// IMAGE DE COUVERTURE
// ============================================

function previewImage(input) {
    if (input.files && input.files[0]) {
        const file = input.files[0];
        
        // Vérifier la taille (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            alert('L\'image ne doit pas dépasser 5 MB');
            return;
        }
        
        const reader = new FileReader();
        reader.onload = function(e) {
            const preview = document.getElementById('imagePreview');
            const placeholder = document.getElementById('uploadPlaceholder');
            const previewContainer = document.getElementById('imagePreviewContainer');
            
            preview.src = e.target.result;
            placeholder.style.display = 'none';
            previewContainer.style.display = 'block';
            
            filiereData.featuredImageFile = file;
        };
        reader.readAsDataURL(file);
    }
}

function removeImage() {
    const preview = document.getElementById('imagePreview');
    const placeholder = document.getElementById('uploadPlaceholder');
    const previewContainer = document.getElementById('imagePreviewContainer');
    const input = document.getElementById('featuredImage');
    
    preview.src = '';
    placeholder.style.display = 'flex';
    previewContainer.style.display = 'none';
    input.value = '';
    
    filiereData.featuredImage = null;
    filiereData.featuredImageFile = null;
}

// ============================================
// TARIFICATION
// ============================================

function togglePricing() {
    const isPaid = document.querySelector('input[name="pricing"][value="paid"]').checked;
    const priceInput = document.getElementById('priceInput');
    
    if (isPaid) {
        priceInput.style.display = 'block';
    } else {
        priceInput.style.display = 'none';
    }
}

// ============================================
// FORMATAGE TEXTE
// ============================================

function formatText(command, value = null) {
    document.execCommand(command, false, value);
}

// ============================================
// DATE DE MISE À JOUR
// ============================================

function updateLastUpdate() {
    const now = new Date();
    const options = { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' };
    const formatted = now.toLocaleDateString('fr-FR', options);
    const lastUpdateEl = document.getElementById('lastUpdate');
    if (lastUpdateEl) {
        lastUpdateEl.textContent = formatted;
    }
}

// ============================================
// GESTION DES COURS
// ============================================

async function loadAvailableCourses() {
    const container = document.getElementById('availableCourses');
    
    try {
        container.innerHTML = `
            <div class="loading-courses">
                <div class="spinner"></div>
                <p>Chargement des cours...</p>
            </div>
        `;
        
        // Attendre Firebase
        if (typeof db === 'undefined') {
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        const coursesSnapshot = await db.collection('courses')
            .where('status', '==', 'published')
            .get();
        
        availableCourses = [];
        coursesSnapshot.forEach(doc => {
            availableCourses.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        console.log('Cours disponibles chargés:', availableCourses.length);
        
        renderAvailableCourses();
        updateCoursesDisplay();
        
    } catch (error) {
        console.error('Erreur chargement cours:', error);
        container.innerHTML = `
            <div class="loading-courses">
                <p>Erreur lors du chargement des cours</p>
            </div>
        `;
    }
}

function renderAvailableCourses() {
    const container = document.getElementById('availableCourses');
    
    if (availableCourses.length === 0) {
        container.innerHTML = `
            <div class="loading-courses">
                <p>Aucun cours publié disponible</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = availableCourses.map(course => {
        const isSelected = selectedCourses.some(c => c.id === course.id);
        return `
            <div class="course-option ${isSelected ? 'selected' : ''}" data-course-id="${course.id}" onclick="toggleCourseSelection('${course.id}')">
                <div class="course-option-checkbox"></div>
                <img class="course-option-image" src="${course.featuredImage || ''}" alt="${course.title}" onerror="this.style.background='linear-gradient(135deg, #3d6b5d, #5d5033)'">
                <div class="course-option-info">
                    <div class="course-option-title">${course.title}</div>
                    <div class="course-option-meta">
                        ${course.modules ? course.modules.length + ' modules' : '0 modules'} • 
                        ${course.level || 'Non défini'}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function filterCourses() {
    const searchTerm = document.getElementById('courseSearch').value.toLowerCase();
    const courseOptions = document.querySelectorAll('.course-option');
    
    courseOptions.forEach(option => {
        const title = option.querySelector('.course-option-title').textContent.toLowerCase();
        if (title.includes(searchTerm)) {
            option.style.display = 'flex';
        } else {
            option.style.display = 'none';
        }
    });
}

function toggleCourseSelection(courseId) {
    const courseOption = document.querySelector(`.course-option[data-course-id="${courseId}"]`);
    const isSelected = courseOption.classList.contains('selected');
    
    if (isSelected) {
        courseOption.classList.remove('selected');
        selectedCourses = selectedCourses.filter(c => c.id !== courseId);
    } else {
        courseOption.classList.add('selected');
        const course = availableCourses.find(c => c.id === courseId);
        if (course) {
            selectedCourses.push(course);
        }
    }
}

function openAddCourseModal() {
    const modal = document.getElementById('addCourseModal');
    modal.classList.add('active');
    
    // Rafraîchir l'affichage des cours disponibles
    renderAvailableCourses();
}

function closeAddCourseModal() {
    const modal = document.getElementById('addCourseModal');
    modal.classList.remove('active');
}

function addSelectedCourses() {
    // Ajouter les cours sélectionnés à la filière
    filiereData.courses = selectedCourses.map((course, index) => ({
        id: course.id,
        title: course.title,
        featuredImage: course.featuredImage || null,
        level: course.level || 'Non défini',
        modulesCount: course.modules ? course.modules.length : 0,
        order: filiereData.courses.length + index + 1
    }));
    
    closeAddCourseModal();
    updateCoursesDisplay();
}

function updateCoursesDisplay() {
    const emptyState = document.getElementById('programEmpty');
    const contentState = document.getElementById('programContent');
    const coursesList = document.getElementById('coursesList');
    
    if (filiereData.courses.length === 0) {
        emptyState.style.display = 'block';
        contentState.style.display = 'none';
    } else {
        emptyState.style.display = 'none';
        contentState.style.display = 'block';
        
        coursesList.innerHTML = filiereData.courses.map((course, index) => `
            <div class="course-card" data-course-id="${course.id}" draggable="true">
                <span class="course-order">${index + 1}</span>
                <img class="course-card-image" src="${course.featuredImage || ''}" alt="${course.title}" onerror="this.style.background='linear-gradient(135deg, #3d6b5d, #5d5033)'">
                <div class="course-card-body">
                    <div class="course-card-title">${course.title}</div>
                    <div class="course-card-meta">
                        <span>${course.modulesCount || 0} modules</span>
                        <span>${course.level || 'Non défini'}</span>
                    </div>
                </div>
                <div class="course-card-actions">
                    <button class="course-action-btn delete" onclick="removeCourseFromFiliere('${course.id}')" title="Retirer">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
            </div>
        `).join('');
    }
}

function removeCourseFromFiliere(courseId) {
    filiereData.courses = filiereData.courses.filter(c => c.id !== courseId);
    selectedCourses = selectedCourses.filter(c => c.id !== courseId);
    
    // Renuméroter les cours
    filiereData.courses.forEach((course, index) => {
        course.order = index + 1;
    });
    
    updateCoursesDisplay();
}

function createNewCourse() {
    // Avertir l'utilisateur et ouvrir le constructeur de cours dans un nouvel onglet
    const confirm = window.confirm(
        'Vous allez être redirigé vers le constructeur de cours pour créer un nouveau cours.\n\n' +
        'Une fois le cours créé et publié, revenez ici et cliquez sur "Ajouter un cours existant" pour l\'ajouter à votre filière.\n\n' +
        'Voulez-vous continuer ?'
    );
    
    if (confirm) {
        window.open('/course-builder.html', '_blank');
    }
}

// ============================================
// SAUVEGARDE ET PUBLICATION
// ============================================

async function saveDraft() {
    try {
        // Collecter toutes les données
        collectStep1Data();
        if (currentStep >= 3) {
            collectStep3Data();
        }
        
        filiereData.status = 'draft';
        filiereData.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
        
        if (!filiereData.createdAt) {
            filiereData.createdAt = firebase.firestore.FieldValue.serverTimestamp();
        }
        
        // Upload de l'image si nécessaire
        if (filiereData.featuredImageFile) {
            filiereData.featuredImage = await uploadFiliereImage(filiereData.featuredImageFile);
        }
        
        // Préparer les données pour Firestore
        const dataToSave = prepareDataForSave();
        
        if (editingFiliereId) {
            await db.collection('filieres').doc(editingFiliereId).update(dataToSave);
            console.log('Filière mise à jour:', editingFiliereId);
        } else {
            const docRef = await db.collection('filieres').add(dataToSave);
            editingFiliereId = docRef.id;
            console.log('Filière créée:', editingFiliereId);
            
            // Mettre à jour l'URL
            window.history.replaceState({}, '', `/filiere-builder.html?edit=${editingFiliereId}`);
        }
        
        alert('Brouillon enregistré avec succès!');
        updateLastUpdate();
        
    } catch (error) {
        console.error('Erreur sauvegarde:', error);
        alert('Erreur lors de la sauvegarde: ' + error.message);
    }
}

async function publishFiliere() {
    try {
        // Valider toutes les étapes
        for (let i = 1; i <= 3; i++) {
            if (i <= currentStep && !validateStep(i)) {
                goToStep(i);
                return;
            }
        }
        
        // Collecter toutes les données
        collectStep1Data();
        collectStep3Data();
        
        // Vérifier qu'il y a au moins un cours
        if (filiereData.courses.length === 0) {
            alert('Veuillez ajouter au moins un cours à la filière');
            goToStep(2);
            return;
        }
        
        filiereData.status = 'published';
        filiereData.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
        
        if (!filiereData.createdAt) {
            filiereData.createdAt = firebase.firestore.FieldValue.serverTimestamp();
        }
        
        // Upload de l'image si nécessaire
        if (filiereData.featuredImageFile) {
            filiereData.featuredImage = await uploadFiliereImage(filiereData.featuredImageFile);
        }
        
        // Ajouter les infos utilisateur
        const currentUser = firebase.auth().currentUser;
        if (currentUser) {
            filiereData.createdBy = currentUser.uid;
        }
        
        // Préparer les données pour Firestore
        const dataToSave = prepareDataForSave();
        
        if (editingFiliereId) {
            await db.collection('filieres').doc(editingFiliereId).update(dataToSave);
            console.log('Filière publiée (mise à jour):', editingFiliereId);
        } else {
            const docRef = await db.collection('filieres').add(dataToSave);
            editingFiliereId = docRef.id;
            console.log('Filière publiée (nouvelle):', editingFiliereId);
        }
        
        alert('Filière publiée avec succès!');
        
        // Rediriger vers le dashboard
        goBackToDashboard();
        
    } catch (error) {
        console.error('Erreur publication:', error);
        alert('Erreur lors de la publication: ' + error.message);
    }
}

function prepareDataForSave() {
    // Créer une copie des données sans les objets File
    const data = { ...filiereData };
    delete data.featuredImageFile;
    
    // Convertir le slug
    data.slug = filiereData.title
        .toLowerCase()
        .replace(/[àáâãäå]/g, 'a')
        .replace(/[èéêë]/g, 'e')
        .replace(/[ìíîï]/g, 'i')
        .replace(/[òóôõö]/g, 'o')
        .replace(/[ùúûü]/g, 'u')
        .replace(/[ç]/g, 'c')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    
    return data;
}

async function uploadFiliereImage(file) {
    try {
        console.log('=== UPLOAD IMAGE FILIÈRE ===');
        console.log('Fichier:', file.name, 'Taille:', file.size);
        
        const storageRef = firebase.storage().ref();
        const fileName = `filieres/${Date.now()}_${file.name}`;
        const fileRef = storageRef.child(fileName);
        
        console.log('Upload vers:', fileName);
        
        const uploadTask = await fileRef.put(file);
        console.log('Upload terminé, récupération URL...');
        
        const downloadURL = await fileRef.getDownloadURL();
        console.log('URL de l\'image:', downloadURL);
        
        return downloadURL;
    } catch (error) {
        console.error('Erreur upload image filière:', error);
        alert('Erreur lors de l\'upload de l\'image: ' + error.message);
        throw error;
    }
}

// ============================================
// CHARGEMENT POUR ÉDITION
// ============================================

async function loadFiliereForEditing(filiereId) {
    try {
        console.log('=== CHARGEMENT FILIÈRE POUR ÉDITION ===');
        console.log('Filière ID:', filiereId);
        
        const doc = await db.collection('filieres').doc(filiereId).get();
        
        if (!doc.exists) {
            console.error('Filière non trouvée');
            alert('Erreur: Filière introuvable');
            window.location.href = '/filieres.html';
            return;
        }
        
        const filiere = doc.data();
        console.log('Données de la filière:', filiere);
        
        // Remplir les champs du formulaire
        document.getElementById('filiereTitle').value = filiere.title || '';
        document.getElementById('filiereTitle').dispatchEvent(new Event('input'));
        
        document.getElementById('filiereShortDescription').value = filiere.shortDescription || '';
        document.getElementById('filiereDescription').innerHTML = filiere.description || '';
        document.getElementById('filiereVisibility').value = filiere.visibility || 'public';
        
        // Type de certification
        const certType = filiere.certificationType || 'diplome';
        const certRadio = document.querySelector(`input[name="certificationType"][value="${certType}"]`);
        if (certRadio) certRadio.checked = true;
        
        // Couleur
        const colorPreset = document.querySelector(`.color-preset[data-color="${filiere.color}"]`);
        if (colorPreset) {
            selectColor(colorPreset, filiere.color);
        }
        
        // Icône
        const iconPreset = document.querySelector(`.icon-preset[data-icon="${filiere.icon}"]`);
        if (iconPreset) {
            selectIcon(iconPreset, filiere.icon);
        }
        
        // Tarification
        if (filiere.pricing === 'free') {
            document.querySelector('input[name="pricing"][value="free"]').checked = true;
        } else {
            document.querySelector('input[name="pricing"][value="paid"]').checked = true;
        }
        togglePricing();
        
        if (filiere.price) document.getElementById('filierePrice').value = filiere.price;
        if (filiere.salePrice) document.getElementById('salePrice').value = filiere.salePrice;
        
        // Features
        if (filiere.features && filiere.features.length > 0) {
            const featuresList = document.getElementById('featuresList');
            featuresList.innerHTML = '';
            filiere.features.forEach(feature => {
                const featureItem = document.createElement('div');
                featureItem.className = 'feature-item';
                featureItem.innerHTML = `
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3d6b5d" stroke-width="2">
                        <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    <input type="text" class="feature-input" value="${feature}">
                    <button type="button" class="btn-remove-feature" onclick="removeFeature(this)">×</button>
                `;
                featuresList.appendChild(featureItem);
            });
        }
        
        // Image
        if (filiere.featuredImage) {
            const preview = document.getElementById('imagePreview');
            const placeholder = document.getElementById('uploadPlaceholder');
            const previewContainer = document.getElementById('imagePreviewContainer');
            
            preview.src = filiere.featuredImage;
            placeholder.style.display = 'none';
            previewContainer.style.display = 'block';
            filiereData.featuredImage = filiere.featuredImage;
        }
        
        // Cours
        if (filiere.courses && filiere.courses.length > 0) {
            filiereData.courses = filiere.courses;
            selectedCourses = filiere.courses.map(c => ({
                id: c.id,
                title: c.title,
                featuredImage: c.featuredImage,
                level: c.level,
                modules: { length: c.modulesCount }
            }));
        }
        
        // Étape 3
        if (filiere.careerOptions) document.getElementById('filiereCareerOptions').value = filiere.careerOptions.join('\n');
        if (filiere.targetAudience) document.getElementById('filiereAudience').value = filiere.targetAudience.join('\n');
        if (filiere.duration) document.getElementById('filiereDuration').value = filiere.duration;
        if (filiere.level) document.getElementById('filiereLevel').value = filiere.level;
        if (filiere.prerequisites) document.getElementById('filierePrerequisites').value = filiere.prerequisites.join('\n');
        if (filiere.materials) document.getElementById('filiereMaterials').value = filiere.materials.join('\n');
        
        if (filiere.hasCertificate !== undefined) document.getElementById('filiereCertificate').checked = filiere.hasCertificate;
        if (filiere.orderRequired !== undefined) document.getElementById('filiereOrderRequired').checked = filiere.orderRequired;
        if (filiere.isFeatured !== undefined) document.getElementById('filiereFeatured').checked = filiere.isFeatured;
        
        // Mettre à jour filiereData
        Object.assign(filiereData, filiere);
        
        console.log('Filière chargée avec succès');
        
    } catch (error) {
        console.error('Erreur chargement filière:', error);
        alert('Erreur lors du chargement de la filière');
    }
}

// ============================================
// UTILITAIRES
// ============================================

// Exposer les fonctions globalement
window.goToStep = goToStep;
window.goBackToDashboard = goBackToDashboard;
window.addFeature = addFeature;
window.removeFeature = removeFeature;
window.selectColor = selectColor;
window.selectIcon = selectIcon;
window.previewImage = previewImage;
window.removeImage = removeImage;
window.togglePricing = togglePricing;
window.formatText = formatText;
window.openAddCourseModal = openAddCourseModal;
window.closeAddCourseModal = closeAddCourseModal;
window.addSelectedCourses = addSelectedCourses;
window.toggleCourseSelection = toggleCourseSelection;
window.filterCourses = filterCourses;
window.removeCourseFromFiliere = removeCourseFromFiliere;
window.createNewCourse = createNewCourse;
window.saveDraft = saveDraft;
window.publishFiliere = publishFiliere;
