// ============================================
// COURSE BUILDER - JavaScript
// ============================================

// Variables globales
let currentStep = 1;
let courseData = {
    title: '',
    description: '',
    level: 'intermediaire',
    duration: '',
    isPublic: false,
    hasQA: false,
    hasCertificate: true,
    dripEnabled: false,
    dripType: 'schedule',
    maxStudents: null,
    enrollmentDeadline: null,
    requireApproval: false,
    visibility: 'public',
    scheduled: false,
    scheduleDate: null,
    featuredImage: null,
    introVideo: '',
    pricing: 'free',
    price: 0,
    salePrice: null,
    categories: [],
    tags: [],
    formateur: '',
    modules: [],
    status: 'draft'
};

// ============================================
// INITIALISATION
// ============================================

let editingCourseId = null;

// Fonction pour retourner au bon dashboard selon le rôle
async function goBackToDashboard() {
    // Essayer d'abord localStorage
    let userRole = localStorage.getItem('userRole');
    console.log('goBackToDashboard - Role depuis localStorage:', userRole);
    
    // Si pas de rôle dans localStorage, vérifier Firebase
    if (!userRole || userRole === 'student') {
        try {
            if (typeof firebase !== 'undefined' && firebase.auth().currentUser) {
                const currentUser = firebase.auth().currentUser;
                const userDoc = await db.collection('users').doc(currentUser.uid).get();
                if (userDoc.exists) {
                    userRole = userDoc.data().role || 'student';
                    console.log('goBackToDashboard - Role depuis Firebase:', userRole);
                    localStorage.setItem('userRole', userRole);
                }
            }
        } catch (e) {
            console.log('Erreur récupération rôle:', e);
        }
    }
    
    console.log('goBackToDashboard - Role final:', userRole);
    
    if (userRole === 'admin') {
        window.location.href = '/dashboard-admin.html';
    } else if (userRole === 'formateur' || userRole === 'instructor') {
        window.location.href = '/dashboard-formateur.html';
    } else {
        window.location.href = '/dashboard.html';
    }
}

document.addEventListener('DOMContentLoaded', function() {
    console.log('=== Course Builder Initialisé ===');
    
    // Vérifier si on est en mode édition (accepter ?edit= ou ?id=)
    const urlParams = new URLSearchParams(window.location.search);
    editingCourseId = urlParams.get('edit') || urlParams.get('id');
    
    console.log('URL params:', window.location.search);
    console.log('editingCourseId:', editingCourseId);
    
    // Charger les formateurs
    loadFormateurs();
    
    // Charger les catégories depuis Firebase
    loadCategoriesFromFirebase();
    
    // Initialiser les événements
    initializeEvents();
    
    // Mettre à jour la date
    updateLastUpdate();
    
    // Si mode édition, attendre que Firebase soit prêt puis charger le cours
    if (editingCourseId) {
        console.log('Mode édition détecté - Cours ID:', editingCourseId);
        
        // Attendre que Firebase soit initialisé
        const waitForFirebase = setInterval(() => {
            if (typeof db !== 'undefined' && db) {
                clearInterval(waitForFirebase);
                console.log('Firebase prêt, chargement du cours...');
                loadCourseForEditing(editingCourseId);
            }
        }, 100);
        
        // Timeout après 5 secondes
        setTimeout(() => {
            clearInterval(waitForFirebase);
        }, 5000);
    }
});

function initializeEvents() {
    // Titre -> Slug
    const titleInput = document.getElementById('courseTitle');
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
            document.getElementById('courseSlug').textContent = slug || 'nouveau-cours';
        });
    }
    
    // Tabs des options
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const tabId = this.dataset.tab;
            
            // Désactiver tous les tabs
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            // Activer le tab sélectionné
            this.classList.add('active');
            document.getElementById('tab-' + tabId).classList.add('active');
        });
    });
    
    // Drip content toggle
    const dripToggle = document.getElementById('dripEnabled');
    if (dripToggle) {
        dripToggle.addEventListener('change', function() {
            document.getElementById('dripOptions').style.display = this.checked ? 'block' : 'none';
            if (this.checked) {
                updateDripTypeOptions();
            }
        });
    }
    
    // Drip type change
    const dripTypeSelect = document.getElementById('dripType');
    if (dripTypeSelect) {
        dripTypeSelect.addEventListener('change', updateDripTypeOptions);
    }
    
    // Schedule toggle
    const scheduleToggle = document.getElementById('scheduleEnabled');
    if (scheduleToggle) {
        scheduleToggle.addEventListener('change', function() {
            document.getElementById('scheduleOptions').style.display = this.checked ? 'block' : 'none';
        });
    }
}

// Mettre à jour les options affichées selon le type de drip content
function updateDripTypeOptions() {
    const dripType = document.getElementById('dripType').value;
    
    // Masquer toutes les infos
    document.getElementById('dripScheduleInfo').style.display = 'none';
    document.getElementById('dripCompletionInfo').style.display = 'none';
    document.getElementById('dripEnrollmentInfo').style.display = 'none';
    
    // Afficher l'info correspondante
    if (dripType === 'schedule') {
        document.getElementById('dripScheduleInfo').style.display = 'flex';
    } else if (dripType === 'completion') {
        document.getElementById('dripCompletionInfo').style.display = 'flex';
    } else if (dripType === 'enrollment') {
        document.getElementById('dripEnrollmentInfo').style.display = 'flex';
    }
    
    // Sauvegarder le type
    courseData.dripType = dripType;
}

// Afficher/masquer les options de drip dans le modal de sujet
function updateTopicDripOptions() {
    const dripEnabled = document.getElementById('dripEnabled')?.checked || false;
    const dripType = document.getElementById('dripType')?.value || 'completion';
    
    const dripModuleSettings = document.getElementById('dripModuleSettings');
    const scheduleOption = document.getElementById('dripScheduleOption');
    const completionOption = document.getElementById('dripCompletionOption');
    const enrollmentOption = document.getElementById('dripEnrollmentOption');
    
    if (!dripModuleSettings) return;
    
    // Masquer tout par défaut
    dripModuleSettings.style.display = 'none';
    if (scheduleOption) scheduleOption.style.display = 'none';
    if (completionOption) completionOption.style.display = 'none';
    if (enrollmentOption) enrollmentOption.style.display = 'none';
    
    if (dripEnabled) {
        dripModuleSettings.style.display = 'block';
        
        if (dripType === 'schedule' && scheduleOption) {
            scheduleOption.style.display = 'block';
        } else if (dripType === 'completion' && completionOption) {
            completionOption.style.display = 'block';
        } else if (dripType === 'enrollment' && enrollmentOption) {
            enrollmentOption.style.display = 'block';
        }
    }
}
// ============================================
// CHARGEMENT COURS POUR ÉDITION
// ============================================

async function loadCourseForEditing(courseId) {
    try {
        console.log('=== CHARGEMENT COURS POUR ÉDITION ===');
        console.log('Course ID:', courseId);
        
        // Mettre à jour le titre de la page
        const pageTitle = document.querySelector('h1');
        if (pageTitle) {
            pageTitle.textContent = 'Modifier le cours';
        }
        
        // Charger le cours depuis Firebase
        console.log('Appel getCourseById...');
        const result = await getCourseById(courseId);
        console.log('Résultat getCourseById:', result);
        
        if (!result.success) {
            console.error('Cours non trouvé:', result.message);
            alert('Erreur: Cours introuvable');
            window.location.href = '/catalogue.html';
            return;
        }
        
        const course = result.data;
        console.log('Données du cours:', course);
        
        // Remplir les champs du formulaire
        // Étape 1: Informations de base
        const titleInput = document.getElementById('courseTitle');
        if (titleInput) {
            titleInput.value = course.title || '';
            titleInput.dispatchEvent(new Event('input')); // Pour générer le slug
            console.log('Titre défini:', course.title);
        }
        
        // Description (éditeur rich text)
        const descEditor = document.getElementById('courseDescription');
        if (descEditor) {
            descEditor.innerHTML = course.description || '';
            console.log('Description définie');
        }
        
        // Niveau
        const levelSelect = document.getElementById('courseLevel');
        if (levelSelect && course.level) {
            levelSelect.value = course.level;
            console.log('Niveau défini:', course.level);
        }
        
        // Durée
        const durationInput = document.getElementById('courseDuration');
        if (durationInput && course.duration) {
            durationInput.value = course.duration;
            console.log('Durée définie:', course.duration);
        }
        
        // Options (checkboxes)
        const hasQACheck = document.getElementById('courseQA');
        if (hasQACheck && course.hasQA !== undefined) {
            hasQACheck.checked = course.hasQA;
        }
        
        const hasCertCheck = document.getElementById('courseCertificate');
        if (hasCertCheck && course.hasCertificate !== undefined) {
            hasCertCheck.checked = course.hasCertificate;
        }
        
        // Drip Content - Charger les paramètres
        const dripEnabledCheck = document.getElementById('dripEnabled');
        if (dripEnabledCheck && course.dripEnabled !== undefined) {
            dripEnabledCheck.checked = course.dripEnabled;
            if (course.dripEnabled) {
                document.getElementById('dripOptions').style.display = 'block';
            }
        }
        
        const dripTypeSelect = document.getElementById('dripType');
        if (dripTypeSelect && course.dripType) {
            dripTypeSelect.value = course.dripType;
            updateDripTypeOptions();
        }
        
        // Inscription - Charger les paramètres
        const maxStudentsInput = document.getElementById('maxStudents');
        if (maxStudentsInput) {
            // Charger seulement si c'est un nombre valide > 0
            if (course.maxStudents && parseInt(course.maxStudents) > 0) {
                maxStudentsInput.value = course.maxStudents;
            } else {
                maxStudentsInput.value = '';
            }
            console.log('Max étudiants défini:', maxStudentsInput.value);
        }
        
        const enrollmentDeadlineInput = document.getElementById('enrollmentDeadline');
        if (enrollmentDeadlineInput) {
            if (course.enrollmentDeadline && course.enrollmentDeadline !== '') {
                enrollmentDeadlineInput.value = course.enrollmentDeadline;
            } else {
                enrollmentDeadlineInput.value = '';
            }
            console.log('Date limite inscription définie:', enrollmentDeadlineInput.value);
        }
        
        const requireApprovalCheck = document.getElementById('requireApproval');
        if (requireApprovalCheck) {
            requireApprovalCheck.checked = course.requireApproval === true;
            console.log('Approbation requise définie:', requireApprovalCheck.checked);
        }
        
        // Tarification
        if (course.pricing === 'paid' || (course.price && course.price > 0)) {
            const paidRadio = document.querySelector('input[name="pricing"][value="paid"]');
            if (paidRadio) {
                paidRadio.checked = true;
                togglePricing();
                const priceInput = document.getElementById('coursePrice');
                if (priceInput) priceInput.value = course.price || 0;
                const salePriceInput = document.getElementById('salePrice');
                if (salePriceInput && course.salePrice) salePriceInput.value = course.salePrice;
            }
        }
        
        // Formateur - attendre que la liste soit chargée
        if (course.formateurId) {
            setTimeout(() => {
                const formateurSelect = document.getElementById('courseFormateur');
                if (formateurSelect) {
                    formateurSelect.value = course.formateurId;
                    console.log('Formateur défini:', course.formateurId);
                }
            }, 1000);
        }
        
        // Image de couverture
        if (course.featuredImage) {
            const preview = document.getElementById('imagePreview');
            const placeholder = document.getElementById('uploadPlaceholder');
            const previewContainer = document.getElementById('imagePreviewContainer');
            if (preview) {
                preview.src = course.featuredImage;
                if (previewContainer) {
                    previewContainer.style.display = 'block';
                } else {
                    preview.style.display = 'block';
                }
                if (placeholder) placeholder.style.display = 'none';
            }
            courseData.featuredImage = course.featuredImage;
            console.log('Image de couverture définie');
        }
        
        // Vidéo d'introduction
        const videoInput = document.getElementById('introVideoUrl');
        if (videoInput && course.introVideo) {
            videoInput.value = course.introVideo;
            videoInput.style.display = 'block';
            const addVideoBtn = document.querySelector('.add-video-btn');
            if (addVideoBtn) addVideoBtn.style.display = 'none';
            courseData.introVideo = course.introVideo;
            console.log('Vidéo intro définie:', course.introVideo);
        }
        
        // Catégories
        if (course.categories && course.categories.length > 0) {
            course.categories.forEach(cat => {
                const checkbox = document.querySelector(`input[type="checkbox"][value="${cat}"]`);
                if (checkbox) checkbox.checked = true;
            });
            courseData.categories = course.categories;
            console.log('Catégories définies:', course.categories);
        }
        
        // Modules - Charger depuis la sous-collection ou depuis modulesData (compatibilité)
        let modules = [];
        
        // D'abord essayer de charger depuis la sous-collection
        try {
            const modulesSnapshot = await db.collection('courses').doc(courseId).collection('modules').get();
            if (!modulesSnapshot.empty) {
                modules = modulesSnapshot.docs.map(doc => doc.data());
                // Trier par order côté client
                modules.sort((a, b) => (a.order || 0) - (b.order || 0));
                console.log('Modules chargés depuis sous-collection:', modules.length);
            }
        } catch (e) {
            console.log('Pas de sous-collection modules ou erreur:', e.message);
        }
        
        // Si pas de modules dans la sous-collection, essayer modulesData (ancien format)
        if (modules.length === 0 && course.modulesData && typeof course.modulesData === 'string') {
            try {
                modules = JSON.parse(course.modulesData);
                console.log('Modules parsés depuis modulesData (ancien format)');
            } catch (e) {
                console.error('Erreur parsing modulesData:', e);
                modules = [];
            }
        }
        
        // Ou directement depuis course.modules
        if (modules.length === 0 && course.modules && Array.isArray(course.modules)) {
            modules = course.modules;
            console.log('Modules chargés depuis course.modules');
        }
        
        if (modules && modules.length > 0) {
            console.log('=== MODULES CHARGÉS ===');
            modules.forEach((mod, i) => {
                console.log(`Module ${i + 1}:`, mod.title);
                console.log('  - Leçons:', mod.lessons ? mod.lessons.length : 0, mod.lessons);
                console.log('  - Quiz:', mod.quizzes ? mod.quizzes.length : 0, mod.quizzes);
            });
            
            courseData.modules = modules;
            
            // Afficher le contenu du programme
            const programEmpty = document.getElementById('programEmpty');
            const programContent = document.getElementById('programContent');
            if (programEmpty) programEmpty.style.display = 'none';
            if (programContent) programContent.style.display = 'block';
            
            renderTopics();
            console.log('Modules chargés:', modules.length);
        }
        
        // Mettre à jour courseData avec toutes les données du cours
        Object.assign(courseData, course);
        courseData.modules = modules; // S'assurer que les modules sont le tableau parsé
        courseData.id = courseId;
        
        // Charger les données de l'étape 3 (Résumé)
        // Que vais-je apprendre ?
        const benefitsEl = document.getElementById('courseBenefits');
        if (benefitsEl && course.benefits && Array.isArray(course.benefits)) {
            benefitsEl.value = course.benefits.join('\n');
            console.log('Benefits chargés:', course.benefits.length);
        }
        
        // Public ciblé
        const audienceEl = document.getElementById('courseAudience');
        if (audienceEl && course.targetAudience && Array.isArray(course.targetAudience)) {
            audienceEl.value = course.targetAudience.join('\n');
            console.log('Target audience chargé:', course.targetAudience.length);
        }
        
        // Durée totale du cours
        const totalHoursEl = document.getElementById('courseTotalHours');
        const totalMinutesEl = document.getElementById('courseTotalMinutes');
        if (totalHoursEl && course.totalDurationHours !== undefined) {
            totalHoursEl.value = course.totalDurationHours || 0;
        }
        if (totalMinutesEl && course.totalDurationMinutes !== undefined) {
            totalMinutesEl.value = course.totalDurationMinutes || 0;
        }
        // Aussi supporter l'ancien format totalDuration
        if (course.totalDuration) {
            if (totalHoursEl) totalHoursEl.value = course.totalDuration.hours || 0;
            if (totalMinutesEl) totalMinutesEl.value = course.totalDuration.minutes || 0;
        }
        console.log('Durée totale chargée:', course.totalDurationHours || course.totalDuration?.hours, 'h', course.totalDurationMinutes || course.totalDuration?.minutes, 'min');
        
        // Matériels inclus
        const materialsEl = document.getElementById('courseMaterials');
        if (materialsEl && course.materials && Array.isArray(course.materials)) {
            materialsEl.value = course.materials.join('\n');
            console.log('Materials chargés:', course.materials.length);
        }
        
        // Prérequis
        const prerequisitesEl = document.getElementById('coursePrerequisites');
        if (prerequisitesEl && course.prerequisites && Array.isArray(course.prerequisites)) {
            prerequisitesEl.value = course.prerequisites.join('\n');
            console.log('Prerequisites chargés:', course.prerequisites.length);
        }
        
        console.log('=== COURS CHARGÉ AVEC SUCCÈS ===');
        console.log('courseData final:', courseData);
        
    } catch (error) {
        console.error('Erreur chargement cours:', error);
        alert('Erreur lors du chargement du cours: ' + error.message);
    }
}

// ============================================
// NAVIGATION ENTRE ÉTAPES
// ============================================

function goToStep(step) {
    // Valider l'étape actuelle avant de passer à la suivante
    if (step > currentStep && !validateCurrentStep()) {
        return;
    }
    
    // Sauvegarder les données de l'étape actuelle
    saveCurrentStepData();
    
    // Mettre à jour l'interface
    document.querySelectorAll('.step').forEach((s, index) => {
        s.classList.remove('active');
        if (index + 1 < step) {
            s.classList.add('completed');
        } else {
            s.classList.remove('completed');
        }
        if (index + 1 === step) {
            s.classList.add('active');
        }
    });
    
    // Changer le contenu
    document.querySelectorAll('.step-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById('step' + step).classList.add('active');
    
    currentStep = step;
    
    // Scroll vers le haut
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function validateCurrentStep() {
    if (currentStep === 1) {
        const title = document.getElementById('courseTitle').value.trim();
        const description = document.getElementById('courseDescription').innerHTML.trim();
        
        if (!title) {
            alert('Veuillez entrer un titre pour le cours');
            document.getElementById('courseTitle').focus();
            return false;
        }
        
        if (!description || description === '<br>') {
            alert('Veuillez entrer une description pour le cours');
            document.getElementById('courseDescription').focus();
            return false;
        }
    }
    
    return true;
}

function saveCurrentStepData() {
    if (currentStep === 1) {
        courseData.title = document.getElementById('courseTitle').value.trim();
        courseData.description = document.getElementById('courseDescription').innerHTML;
        courseData.level = document.getElementById('courseLevel').value;
        courseData.duration = document.getElementById('courseDuration').value;
        courseData.isPublic = document.getElementById('courseVisibility')?.value === 'public';
        courseData.hasQA = document.getElementById('courseQA').checked;
        courseData.hasCertificate = document.getElementById('courseCertificate').checked;
        courseData.dripEnabled = document.getElementById('dripEnabled').checked;
        courseData.dripType = document.getElementById('dripType').value;
        courseData.maxStudents = document.getElementById('maxStudents').value || null;
        courseData.enrollmentDeadline = document.getElementById('enrollmentDeadline').value || null;
        courseData.requireApproval = document.getElementById('requireApproval').checked;
        courseData.visibility = document.getElementById('courseVisibility').value;
        courseData.scheduled = document.getElementById('scheduleEnabled').checked;
        courseData.scheduleDate = document.getElementById('scheduleDate').value || null;
        courseData.introVideo = document.getElementById('introVideoUrl').value || '';
        courseData.pricing = document.querySelector('input[name="pricing"]:checked').value;
        courseData.price = document.getElementById('coursePrice').value || 0;
        courseData.salePrice = document.getElementById('salePrice').value || null;
        
        // Récupérer l'ID et le nom du formateur
        const formateurSelect = document.getElementById('courseFormateur');
        courseData.formateur = formateurSelect.value;
        courseData.formateurName = formateurSelect.options[formateurSelect.selectedIndex]?.text?.split(' (')[0] || '';
        
        // Catégories
        courseData.categories = [];
        document.querySelectorAll('input[name="category"]:checked').forEach(cb => {
            courseData.categories.push(cb.value);
        });
        
        console.log('Données étape 1 sauvegardées:', courseData);
    }
    
    if (currentStep === 3) {
        // Données du Step 3 - Paramètres additionnels
        courseData.benefits = document.getElementById('courseBenefits')?.value?.split('\n').filter(b => b.trim()) || [];
        courseData.targetAudience = document.getElementById('courseAudience')?.value?.split('\n').filter(a => a.trim()) || [];
        
        const totalHours = parseInt(document.getElementById('courseTotalHours')?.value) || 0;
        const totalMinutes = parseInt(document.getElementById('courseTotalMinutes')?.value) || 0;
        courseData.totalDuration = { hours: totalHours, minutes: totalMinutes };
        
        courseData.materials = document.getElementById('courseMaterials')?.value?.split('\n').filter(m => m.trim()) || [];
        courseData.prerequisites = document.getElementById('coursePrerequisites')?.value?.split('\n').filter(p => p.trim()) || [];
        courseData.hasCertificate = document.getElementById('enableCertificate')?.checked || false;
        
        console.log('Données étape 3 sauvegardées:', courseData);
    }
}

// ============================================
// FORMATEURS
// ============================================

async function loadFormateurs() {
    const select = document.getElementById('courseFormateur');
    if (!select) return;
    
    try {
        // Vérifier si l'utilisateur connecté est un formateur
        const currentUser = firebase.auth ? firebase.auth().currentUser : null;
        const userRole = localStorage.getItem('userRole');
        
        if (typeof getFormateurs === 'function') {
            const result = await getFormateurs();
            if (result.success && result.data) {
                result.data.forEach(formateur => {
                    const option = document.createElement('option');
                    option.value = formateur.id;
                    option.textContent = formateur.name + ' (' + formateur.email + ')';
                    select.appendChild(option);
                });
                
                // Si l'utilisateur est un formateur, le sélectionner automatiquement
                if (currentUser && (userRole === 'formateur' || userRole === 'instructor')) {
                    // Chercher si le formateur est dans la liste
                    const formateurOption = Array.from(select.options).find(opt => opt.value === currentUser.uid);
                    if (formateurOption) {
                        select.value = currentUser.uid;
                        courseData.formateur = currentUser.uid;
                        console.log('Formateur auto-sélectionné:', currentUser.uid);
                    } else {
                        // Ajouter le formateur s'il n'est pas dans la liste
                        const userData = await db.collection('users').doc(currentUser.uid).get();
                        if (userData.exists) {
                            const data = userData.data();
                            const option = document.createElement('option');
                            option.value = currentUser.uid;
                            option.textContent = (data.name || currentUser.displayName || 'Moi') + ' (vous)';
                            option.selected = true;
                            select.appendChild(option);
                            courseData.formateur = currentUser.uid;
                            courseData.formateurName = data.name || currentUser.displayName || '';
                            console.log('Formateur ajouté et sélectionné:', currentUser.uid);
                        }
                    }
                }
            }
        }
        
        // Fallback: si toujours pas de formateur et l'utilisateur est formateur
        if (!courseData.formateur && currentUser && (userRole === 'formateur' || userRole === 'instructor')) {
            courseData.formateur = currentUser.uid;
            // Ajouter une option pour le formateur actuel
            const userData = await db.collection('users').doc(currentUser.uid).get();
            const data = userData.exists ? userData.data() : {};
            const option = document.createElement('option');
            option.value = currentUser.uid;
            option.textContent = (data.name || currentUser.displayName || 'Moi') + ' (vous)';
            option.selected = true;
            select.appendChild(option);
            courseData.formateurName = data.name || currentUser.displayName || '';
            console.log('Formateur défini par fallback:', currentUser.uid);
        }
    } catch (error) {
        console.error('Erreur chargement formateurs:', error);
    }
}

// ============================================
// IMAGE
// ============================================

// Variable pour stocker le fichier image temporairement
let pendingImageFile = null;

function previewImage(input) {
    if (input.files && input.files[0]) {
        const file = input.files[0];
        
        // Vérifier la taille (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            alert('L\'image est trop grande. Maximum 5MB.');
            return;
        }
        
        // Stocker le fichier pour upload ultérieur
        pendingImageFile = file;
        
        // Afficher l'aperçu immédiatement (sans compression pour la prévisualisation)
        const reader = new FileReader();
        reader.onload = function(e) {
            const preview = document.getElementById('imagePreview');
            const placeholder = document.getElementById('uploadPlaceholder');
            const previewContainer = document.getElementById('imagePreviewContainer');
            
            preview.src = e.target.result;
            if (previewContainer) {
                previewContainer.style.display = 'block';
            } else {
                preview.style.display = 'block';
            }
            if (placeholder) placeholder.style.display = 'none';
            
            // Marquer qu'une image est en attente d'upload
            courseData.featuredImage = 'PENDING_UPLOAD';
            console.log('Image sélectionnée, en attente d\'upload vers Storage');
        };
        reader.readAsDataURL(file);
    }
}

function removeImage() {
    const preview = document.getElementById('imagePreview');
    const placeholder = document.getElementById('uploadPlaceholder');
    const previewContainer = document.getElementById('imagePreviewContainer');
    const fileInput = document.getElementById('featuredImage');
    
    if (preview) preview.src = '';
    if (previewContainer) previewContainer.style.display = 'none';
    if (placeholder) placeholder.style.display = 'flex';
    if (fileInput) fileInput.value = '';
    
    pendingImageFile = null;
    courseData.featuredImage = null;
    console.log('Image supprimée');
}

// Compresser une image
function compressImage(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = function(e) {
            const img = new Image();
            img.onload = function() {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                
                // Redimensionner si nécessaire
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
                
                canvas.width = width;
                canvas.height = height;
                
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                
                // Convertir en JPEG compressé
                const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
                resolve(compressedDataUrl);
            };
            img.onerror = reject;
            img.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// Upload image vers Firebase Storage (si disponible)
async function uploadCourseImage(file, courseId) {
    if (!file) return null;
    
    try {
        // Vérifier que Firebase Storage est disponible
        if (typeof firebase.storage !== 'function') {
            console.warn('Firebase Storage non disponible, utilisation base64');
            return null;
        }
        
        const storage = firebase.storage();
        const timestamp = Date.now();
        const extension = file.name.split('.').pop();
        const fileName = `courses/${courseId}/cover_${timestamp}.${extension}`;
        
        const storageRef = storage.ref(fileName);
        
        // Upload le fichier
        const snapshot = await storageRef.put(file);
        
        // Récupérer l'URL de téléchargement
        const downloadURL = await snapshot.ref.getDownloadURL();
        console.log('Image uploadée:', downloadURL);
        
        return downloadURL;
    } catch (error) {
        console.error('Erreur upload image:', error);
        return null;
    }
}

// ============================================
// VIDEO
// ============================================

function showVideoInput() {
    const btn = document.querySelector('.add-video-btn');
    const input = document.getElementById('introVideoUrl');
    
    btn.style.display = 'none';
    input.style.display = 'block';
    input.focus();
    
    // Validation en temps réel pour archive.org
    input.addEventListener('input', function() {
        const url = this.value.trim();
        if (url && !isValidArchiveUrl(url)) {
            this.setCustomValidity('Veuillez entrer une URL archive.org valide');
            this.style.borderColor = '#e74c3c';
        } else {
            this.setCustomValidity('');
            this.style.borderColor = url ? '#27ae60' : '';
        }
    });
}

function isValidArchiveUrl(url) {
    const archivePattern = /^https?:\/\/(www\.)?archive\.org\/(details|embed)\/[\w\-]+/i;
    return archivePattern.test(url);
}

// ============================================
// PRICING
// ============================================

function togglePricing() {
    const isPaid = document.querySelector('input[name="pricing"][value="paid"]').checked;
    document.getElementById('priceInput').style.display = isPaid ? 'block' : 'none';
}

// ============================================
// CATEGORIES
// ============================================

function filterCategories() {
    const search = document.getElementById('categorySearch').value.toLowerCase();
    document.querySelectorAll('.checkbox-option').forEach(option => {
        const text = option.textContent.toLowerCase();
        option.style.display = text.includes(search) ? 'flex' : 'none';
    });
}

function showAddCategory() {
    const name = prompt('Nom de la nouvelle catégorie:');
    if (name && name.trim()) {
        addCategoryToFirebase(name.trim());
    }
}

// ============================================
// GESTION DES CATÉGORIES (FIREBASE)
// ============================================

// Catégories par défaut
const defaultCategories = [
    { id: 'communication', name: 'Communication', value: 'communication' },
    { id: 'leadership', name: 'Leadership', value: 'leadership' },
    { id: 'ecriture', name: 'Écriture professionnelle', value: 'ecriture' },
    { id: 'vente', name: 'Techniques de vente', value: 'vente' },
    { id: 'management', name: 'Management', value: 'management' },
    { id: 'developpement', name: 'Développement personnel', value: 'developpement' }
];

// Charger les catégories depuis Firebase
async function loadCategoriesFromFirebase() {
    const list = document.getElementById('categoryList');
    if (!list) return;
    
    try {
        // Attendre que Firebase soit disponible
        if (typeof db === 'undefined') {
            console.log('Firebase pas encore prêt, utilisation des catégories par défaut');
            renderCategories(defaultCategories);
            return;
        }
        
        const snapshot = await db.collection('categories').orderBy('name').get();
        
        if (snapshot.empty) {
            // Initialiser avec les catégories par défaut
            console.log('Aucune catégorie trouvée, initialisation...');
            await initializeDefaultCategories();
            renderCategories(defaultCategories);
        } else {
            const categories = [];
            snapshot.forEach(doc => {
                categories.push({ id: doc.id, ...doc.data() });
            });
            console.log('Catégories chargées:', categories.length);
            renderCategories(categories);
        }
    } catch (error) {
        console.error('Erreur chargement catégories:', error);
        renderCategories(defaultCategories);
    }
}

// Initialiser les catégories par défaut dans Firebase
async function initializeDefaultCategories() {
    try {
        const batch = db.batch();
        
        for (const cat of defaultCategories) {
            const docRef = db.collection('categories').doc(cat.id);
            batch.set(docRef, {
                name: cat.name,
                value: cat.value,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
        
        await batch.commit();
        console.log('Catégories par défaut initialisées');
    } catch (error) {
        console.error('Erreur initialisation catégories:', error);
    }
}

// Afficher les catégories dans la liste
function renderCategories(categories) {
    const list = document.getElementById('categoryList');
    if (!list) return;
    
    // Vérifier si l'utilisateur est admin
    const isAdmin = localStorage.getItem('userRole') === 'admin';
    
    list.innerHTML = categories.map(cat => `
        <label class="checkbox-option" data-category-id="${cat.id}">
            <input type="checkbox" name="category" value="${cat.value || cat.id}">
            <span>${cat.name}</span>
            ${isAdmin ? `<button type="button" class="delete-category-btn" onclick="deleteCategory('${cat.id}', event)" title="Supprimer">×</button>` : ''}
        </label>
    `).join('');
    
    // Restaurer les catégories sélectionnées si en mode édition
    if (courseData.categories && courseData.categories.length > 0) {
        courseData.categories.forEach(catValue => {
            const checkbox = list.querySelector(`input[value="${catValue}"]`);
            if (checkbox) checkbox.checked = true;
        });
    }
}

// Ajouter une catégorie dans Firebase
async function addCategoryToFirebase(name) {
    try {
        const value = name.toLowerCase()
            .replace(/[àáâãäå]/g, 'a')
            .replace(/[èéêë]/g, 'e')
            .replace(/[ìíîï]/g, 'i')
            .replace(/[òóôõö]/g, 'o')
            .replace(/[ùúûü]/g, 'u')
            .replace(/[ç]/g, 'c')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
        
        // Vérifier si la catégorie existe déjà
        const existing = await db.collection('categories').where('value', '==', value).get();
        if (!existing.empty) {
            alert('Cette catégorie existe déjà !');
            return;
        }
        
        // Ajouter à Firebase
        await db.collection('categories').add({
            name: name,
            value: value,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        console.log('Catégorie ajoutée:', name);
        
        // Recharger la liste
        loadCategoriesFromFirebase();
        
    } catch (error) {
        console.error('Erreur ajout catégorie:', error);
        alert('Erreur lors de l\'ajout de la catégorie');
    }
}

// Supprimer une catégorie
async function deleteCategory(categoryId, event) {
    event.preventDefault();
    event.stopPropagation();
    
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette catégorie ?')) {
        return;
    }
    
    try {
        await db.collection('categories').doc(categoryId).delete();
        console.log('Catégorie supprimée:', categoryId);
        
        // Recharger la liste
        loadCategoriesFromFirebase();
        
    } catch (error) {
        console.error('Erreur suppression catégorie:', error);
        alert('Erreur lors de la suppression');
    }
}

// Exposer les fonctions
window.deleteCategory = deleteCategory;
window.addCategoryToFirebase = addCategoryToFirebase;

// ============================================
// TAGS
// ============================================

function addTag(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        const input = document.getElementById('tagInput');
        const value = input.value.trim();
        
        if (value && !courseData.tags.includes(value)) {
            courseData.tags.push(value);
            renderTags();
        }
        
        input.value = '';
    }
}

function renderTags() {
    const container = document.getElementById('tagsContainer');
    container.innerHTML = '';
    
    courseData.tags.forEach((tag, index) => {
        const tagEl = document.createElement('span');
        tagEl.className = 'tag';
        tagEl.innerHTML = `
            ${tag}
            <button type="button" onclick="removeTag(${index})">&times;</button>
        `;
        container.appendChild(tagEl);
    });
}

function removeTag(index) {
    courseData.tags.splice(index, 1);
    renderTags();
}

// ============================================
// FORMATAGE TEXTE
// ============================================

function formatText(command) {
    document.execCommand(command, false, null);
    document.getElementById('courseDescription').focus();
}

// ============================================
// SAUVEGARDE & PUBLICATION
// ============================================

// Collecter toutes les données de tous les formulaires
function collectAllFormData() {
    // Étape 1: Informations de base
    courseData.title = document.getElementById('courseTitle')?.value?.trim() || courseData.title || '';
    courseData.description = document.getElementById('courseDescription')?.innerHTML || courseData.description || '';
    courseData.level = document.getElementById('courseLevel')?.value || courseData.level || 'intermediaire';
    courseData.duration = document.getElementById('courseDuration')?.value || courseData.duration || '';
    
    // Onglet Général
    courseData.isPublic = document.getElementById('courseVisibility')?.value === 'public';
    courseData.hasQA = document.getElementById('courseQA')?.checked ?? courseData.hasQA ?? false;
    courseData.hasCertificate = document.getElementById('courseCertificate')?.checked ?? courseData.hasCertificate ?? true;
    
    // Onglet Drip Content
    courseData.dripEnabled = document.getElementById('dripEnabled')?.checked ?? courseData.dripEnabled ?? false;
    courseData.dripType = document.getElementById('dripType')?.value || courseData.dripType || 'completion';
    
    // Onglet Inscription
    courseData.maxStudents = document.getElementById('maxStudents')?.value || courseData.maxStudents || null;
    courseData.enrollmentDeadline = document.getElementById('enrollmentDeadline')?.value || courseData.enrollmentDeadline || null;
    courseData.requireApproval = document.getElementById('requireApproval')?.checked ?? courseData.requireApproval ?? false;
    
    // Visibilité et planification
    courseData.visibility = document.getElementById('courseVisibility')?.value || courseData.visibility || 'public';
    courseData.scheduled = document.getElementById('scheduleEnabled')?.checked ?? courseData.scheduled ?? false;
    courseData.scheduleDate = document.getElementById('scheduleDate')?.value || courseData.scheduleDate || null;
    
    // Média
    courseData.introVideo = document.getElementById('introVideoUrl')?.value || courseData.introVideo || '';
    
    // Tarification
    const pricingRadio = document.querySelector('input[name="pricing"]:checked');
    courseData.pricing = pricingRadio?.value || courseData.pricing || 'free';
    courseData.price = document.getElementById('coursePrice')?.value || courseData.price || 0;
    courseData.salePrice = document.getElementById('salePrice')?.value || courseData.salePrice || null;
    
    // Formateur
    const formateurSelect = document.getElementById('courseFormateur');
    if (formateurSelect && formateurSelect.value) {
        courseData.formateur = formateurSelect.value;
        courseData.formateurName = formateurSelect.options[formateurSelect.selectedIndex]?.text?.split(' (')[0] || '';
    }
    
    // Catégories
    const checkedCategories = document.querySelectorAll('input[name="category"]:checked');
    if (checkedCategories.length > 0) {
        courseData.categories = [];
        checkedCategories.forEach(cb => {
            courseData.categories.push(cb.value);
        });
    }
    
    // Étape 3: Paramètres additionnels
    const benefitsEl = document.getElementById('courseBenefits');
    if (benefitsEl && benefitsEl.value) {
        courseData.benefits = benefitsEl.value.split('\n').filter(b => b.trim());
    }
    
    const audienceEl = document.getElementById('courseAudience');
    if (audienceEl && audienceEl.value) {
        courseData.targetAudience = audienceEl.value.split('\n').filter(a => a.trim());
    }
    
    const totalHours = parseInt(document.getElementById('courseTotalHours')?.value) || 0;
    const totalMinutes = parseInt(document.getElementById('courseTotalMinutes')?.value) || 0;
    if (totalHours > 0 || totalMinutes > 0) {
        courseData.totalDuration = { hours: totalHours, minutes: totalMinutes };
    }
    
    const materialsEl = document.getElementById('courseMaterials');
    if (materialsEl && materialsEl.value) {
        courseData.materials = materialsEl.value.split('\n').filter(m => m.trim());
    }
    
    const prereqEl = document.getElementById('coursePrerequisites');
    if (prereqEl && prereqEl.value) {
        courseData.prerequisites = prereqEl.value.split('\n').filter(p => p.trim());
    }
    
    const enableCertEl = document.getElementById('enableCertificate');
    if (enableCertEl) {
        courseData.hasCertificate = enableCertEl.checked;
    }
    
    console.log('Toutes les données collectées:', courseData);
}

async function saveDraft() {
    // Empêcher les doubles soumissions
    if (isSavingDraft) {
        console.log('Sauvegarde déjà en cours...');
        return;
    }
    isSavingDraft = true;
    
    collectAllFormData();
    courseData.status = 'draft';
    
    try {
        await saveCourse();
        alert('✅ Brouillon enregistré avec succès!');
    } catch (error) {
        alert('❌ Erreur: ' + error.message);
    }
    
    isSavingDraft = false;
}

// Variable pour empêcher les doubles soumissions
let isPublishing = false;
let isSavingDraft = false;

async function publishCourse() {
    // Empêcher les doubles soumissions
    if (isPublishing) {
        console.log('Publication déjà en cours...');
        return;
    }
    isPublishing = true;
    
    // Collecter toutes les données
    collectAllFormData();
    
    // Vérifications finales
    if (!courseData.title) {
        alert('Veuillez entrer un titre pour le cours');
        goToStep(1);
        isPublishing = false;
        return;
    }
    
    if (!courseData.formateur) {
        alert('Veuillez sélectionner un formateur');
        goToStep(1);
        isPublishing = false;
        return;
    }
    
    if (courseData.categories.length === 0) {
        alert('Veuillez sélectionner au moins une catégorie');
        goToStep(1);
        isPublishing = false;
        return;
    }
    
    courseData.status = 'published';
    
    try {
        await saveCourse();
        alert('✅ Cours publié avec succès!');
        
        // Rediriger vers le bon dashboard selon le rôle
        await redirectToDashboard();
    } catch (error) {
        alert('❌ Erreur: ' + error.message);
        isPublishing = false;
    }
}

// Fonction pour rediriger vers le bon dashboard
async function redirectToDashboard() {
    // Essayer d'abord localStorage
    let userRole = localStorage.getItem('userRole');
    console.log('Role depuis localStorage:', userRole);
    
    // Si pas de rôle dans localStorage, vérifier Firebase
    if (!userRole || userRole === 'student') {
        try {
            const currentUser = firebase.auth().currentUser;
            if (currentUser) {
                const userDoc = await db.collection('users').doc(currentUser.uid).get();
                if (userDoc.exists) {
                    userRole = userDoc.data().role || 'student';
                    console.log('Role depuis Firebase:', userRole);
                    // Mettre à jour localStorage
                    localStorage.setItem('userRole', userRole);
                }
            }
        } catch (e) {
            console.log('Erreur récupération rôle:', e);
        }
    }
    
    console.log('Role final pour redirection:', userRole);
    
    if (userRole === 'admin') {
        window.location.href = '/dashboard-admin.html';
    } else if (userRole === 'formateur' || userRole === 'instructor') {
        window.location.href = '/dashboard-formateur.html';
    } else {
        window.location.href = '/dashboard.html';
    }
}

async function saveCourse() {
    console.log('Sauvegarde du cours:', courseData);
    
    if (typeof db !== 'undefined') {
        // Vérifier si on a déjà un ID de cours (édition) ou si c'est un nouveau cours
        let courseRef;
        
        if (courseData.id) {
            // Mise à jour d'un cours existant
            courseRef = db.collection('courses').doc(courseData.id);
        } else {
            // Nouveau cours - créer un nouvel ID
            courseRef = db.collection('courses').doc();
            courseData.id = courseRef.id; // Sauvegarder l'ID pour éviter les doublons
        }
        
        // ===== UPLOAD IMAGE VERS FIREBASE STORAGE =====
        if (pendingImageFile) {
            console.log('Upload de l\'image vers Firebase Storage...');
            try {
                const imageUrl = await uploadCourseImage(pendingImageFile, courseData.id);
                if (imageUrl) {
                    courseData.featuredImage = imageUrl;
                    console.log('Image uploadée avec succès:', imageUrl);
                } else {
                    // Fallback: compresser et stocker en base64 si Storage échoue
                    console.warn('Storage indisponible, utilisation base64...');
                    const compressedImage = await compressImage(pendingImageFile, 400, 0.5);
                    courseData.featuredImage = compressedImage;
                }
                pendingImageFile = null; // Réinitialiser
            } catch (error) {
                console.error('Erreur upload image:', error);
                // Fallback base64
                const compressedImage = await compressImage(pendingImageFile, 400, 0.5);
                courseData.featuredImage = compressedImage;
                pendingImageFile = null;
            }
        } else if (courseData.featuredImage === 'PENDING_UPLOAD') {
            // Pas de fichier mais marqué en attente - réinitialiser
            courseData.featuredImage = '';
        }
        // ===== FIN UPLOAD IMAGE =====
        
        // Fonction pour nettoyer les valeurs (supprimer undefined, null, fonctions)
        function cleanValue(val) {
            if (val === undefined || val === null) return '';
            if (typeof val === 'function') return '';
            if (typeof val === 'object' && val.constructor === Object) {
                return cleanObject(val);
            }
            if (Array.isArray(val)) {
                return val.map(v => cleanValue(v)).filter(v => v !== '' && v !== null && v !== undefined);
            }
            return val;
        }
        
        function cleanObject(obj) {
            const clean = {};
            for (const key in obj) {
                if (obj.hasOwnProperty(key)) {
                    const val = cleanValue(obj[key]);
                    if (val !== '' || typeof val === 'boolean' || typeof val === 'number') {
                        clean[key] = val;
                    }
                }
            }
            return clean;
        }
        
        // Compter le nombre total de leçons
        let totalLessons = 0;
        (courseData.modules || []).forEach(m => {
            totalLessons += (m.lessons || []).length;
        });
        
        const courseDoc = {
            title: courseData.title || '',
            description: courseData.description || '',
            slug: (courseData.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            level: courseData.level || 'beginner',
            duration: courseData.duration || '',
            isPublic: courseData.isPublic === true,
            hasQA: courseData.hasQA === true,
            hasCertificate: courseData.hasCertificate === true,
            dripEnabled: courseData.dripEnabled === true,
            dripType: courseData.dripType || 'completion',
            maxStudents: courseData.maxStudents ? parseInt(courseData.maxStudents) : null,
            enrollmentDeadline: courseData.enrollmentDeadline || null,
            requireApproval: courseData.requireApproval === true,
            visibility: courseData.visibility || 'public',
            scheduled: courseData.scheduled === true,
            scheduleDate: courseData.scheduleDate || '',
            featuredImage: courseData.featuredImage || '',
            introVideo: courseData.introVideo || '',
            pricing: courseData.pricing || 'free',
            price: parseFloat(courseData.price) || 0,
            salePrice: courseData.salePrice ? parseFloat(courseData.salePrice) : null,
            categories: (courseData.categories || []).filter(c => typeof c === 'string' && c.length > 0),
            tags: (courseData.tags || []).filter(t => typeof t === 'string' && t.length > 0),
            formateurId: courseData.formateur || '',
            formateur: courseData.formateurName || '',
            // Ne plus stocker modulesData ici - utiliser la sous-collection
            modulesCount: (courseData.modules || []).length,
            lessonsCount: totalLessons,
            status: courseData.status || 'draft',
            // Step 3 - Additional data  
            benefits: (courseData.benefits || []).filter(b => typeof b === 'string' && b.length > 0),
            targetAudience: (courseData.targetAudience || []).filter(t => typeof t === 'string' && t.length > 0),
            totalDurationHours: parseInt(courseData.totalDuration?.hours) || 0,
            totalDurationMinutes: parseInt(courseData.totalDuration?.minutes) || 0,
            materials: (courseData.materials || []).filter(m => typeof m === 'string' && m.length > 0),
            prerequisites: (courseData.prerequisites || []).filter(p => typeof p === 'string' && p.length > 0),
            // Stats
            studentsCount: 0,
            rating: 0,
            createdAt: courseData.createdAt || firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        // Sauvegarder le document principal du cours
        await courseRef.set(courseDoc, { merge: true });
        
        // Sauvegarder les modules dans une sous-collection
        const modulesRef = courseRef.collection('modules');
        
        // Supprimer les anciens modules
        const existingModules = await modulesRef.get();
        const batch = db.batch();
        existingModules.docs.forEach(doc => {
            batch.delete(doc.ref);
        });
        await batch.commit();
        
        // Ajouter les nouveaux modules avec upload des attachments
        const modules = courseData.modules || [];
        for (let i = 0; i < modules.length; i++) {
            const module = modules[i];
            const moduleId = module.id || `module-${i}`;
            
            // Traiter chaque leçon pour uploader les attachments
            const processedLessons = [];
            for (const lesson of (module.lessons || [])) {
                const processedLesson = { ...lesson };
                
                // Si la leçon a des attachments avec des fichiers, les uploader
                if (lesson.attachments && lesson.attachments.length > 0) {
                    const uploadedAttachments = [];
                    
                    for (const attachment of lesson.attachments) {
                        console.log('Processing attachment:', attachment);
                        
                        // Si c'est un objet avec un fichier File, l'uploader
                        if (attachment && attachment.file && attachment.file instanceof File) {
                            console.log('Uploading file:', attachment.file.name);
                            const uploaded = await uploadAttachment(
                                attachment.file, 
                                courseData.id, 
                                lesson.id
                            );
                            if (uploaded) {
                                console.log('Upload successful:', uploaded);
                                uploadedAttachments.push(uploaded);
                            } else {
                                console.warn('Upload failed for:', attachment.file.name);
                                // Garder quand même le nom pour référence
                                uploadedAttachments.push({ 
                                    name: attachment.name || attachment.file.name,
                                    uploadFailed: true
                                });
                            }
                        } else if (attachment && attachment.url) {
                            // Déjà uploadé, garder les infos
                            uploadedAttachments.push({
                                name: attachment.name,
                                url: attachment.url,
                                path: attachment.path,
                                size: attachment.size,
                                type: attachment.type
                            });
                        } else if (attachment && attachment.name && !attachment.file) {
                            // Attachment existant sans fichier (déjà uploadé avant ou échec)
                            uploadedAttachments.push(attachment);
                        } else if (typeof attachment === 'string') {
                            // Ancien format (juste le nom), on garde pour compatibilité
                            uploadedAttachments.push({ name: attachment });
                        }
                    }
                    
                    processedLesson.attachments = uploadedAttachments;
                }
                
                // Supprimer le champ 'file' qui ne peut pas être stocké dans Firestore
                if (processedLesson.attachments) {
                    processedLesson.attachments = processedLesson.attachments.map(a => {
                        const { file, ...rest } = a;
                        return rest;
                    });
                }
                
                processedLessons.push(processedLesson);
            }
            
            // Sauvegarder le module avec ses leçons et quizzes
            await modulesRef.doc(moduleId).set({
                id: moduleId,
                title: module.title || '',
                order: i,
                dripSettings: module.dripSettings || {},
                lessons: processedLessons,
                quizzes: (module.quizzes || []).map(quiz => ({
                    id: quiz.id || '',
                    title: quiz.title || '',
                    timeLimit: quiz.timeLimit ? parseInt(quiz.timeLimit) : null,
                    passingScore: quiz.passingScore ? parseInt(quiz.passingScore) : 70,
                    questions: (quiz.questions || []).map(q => {
                        const baseQuestion = {
                            id: q.id || '',
                            type: q.type || 'single',
                            question: q.question || ''
                        };
                        
                        // Ajouter les champs spécifiques selon le type
                        switch(q.type) {
                            case 'multiple':
                                return {
                                    ...baseQuestion,
                                    answers: q.answers || [],
                                    correctMultiple: q.correctMultiple || q.correctAnswers || []
                                };
                            case 'truefalse':
                                return {
                                    ...baseQuestion,
                                    correctAnswer: q.correctAnswer === true || q.correctAnswer === 0
                                };
                            case 'short':
                                return {
                                    ...baseQuestion,
                                    accepted: q.accepted || q.acceptedAnswers || []
                                };
                            case 'fill':
                                return {
                                    ...baseQuestion,
                                    blanks: (q.blanks || []).map(b => typeof b === 'object' ? b.answer : b)
                                };
                            case 'single':
                            default:
                                return {
                                    ...baseQuestion,
                                    answers: q.answers || [],
                                    correctAnswer: q.correctAnswer !== undefined ? q.correctAnswer : 0
                                };
                        }
                    })
                })),
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
        
        console.log('Cours sauvegardé dans Firebase avec ID:', courseData.id);
    } else {
        console.log('Mode local - cours non sauvegardé dans Firebase');
    }
}

// ============================================
// UTILITAIRES
// ============================================

function updateLastUpdate() {
    const now = new Date();
    const formatted = now.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
    });
    const el = document.getElementById('lastUpdate');
    if (el) el.textContent = formatted;
}

// ============================================
// PARTIE 2 - GESTION DU PROGRAMME
// ============================================

let currentTopicId = null;
let topicIdCounter = 0;
let lessonIdCounter = 0;
let quizIdCounter = 0;
let questionIdCounter = 0;
let currentQuestions = [];
let editingTopicId = null; // Pour distinguer ajout et édition

// Ajouter un sujet
function addTopic() {
    document.getElementById('topicTitle').value = '';
    document.getElementById('topicDescription').value = '';
    document.getElementById('topicModalTitle').textContent = 'Nouveau Sujet';
    
    // Réinitialiser les champs drip
    const unlockDateInput = document.getElementById('topicUnlockDate');
    const unlockDaysInput = document.getElementById('topicUnlockDays');
    if (unlockDateInput) unlockDateInput.value = '';
    if (unlockDaysInput) unlockDaysInput.value = '0';
    
    currentTopicId = null;
    editingTopicId = null;
    
    // Afficher les options de drip si activé
    updateTopicDripOptions();
    
    document.getElementById('topicModal').classList.add('active');
}

function closeTopicModal() {
    document.getElementById('topicModal').classList.remove('active');
    editingTopicId = null;
}

function saveTopic() {
    const title = document.getElementById('topicTitle').value.trim();
    const description = document.getElementById('topicDescription').value.trim();
    
    if (!title) {
        alert('Veuillez entrer un titre pour le sujet');
        return;
    }
    
    // Récupérer les paramètres de drip content
    const dripEnabled = document.getElementById('dripEnabled')?.checked || false;
    const dripType = document.getElementById('dripType')?.value || 'completion';
    
    let dripSettings = {};
    if (dripEnabled) {
        if (dripType === 'schedule') {
            const unlockDate = document.getElementById('topicUnlockDate')?.value || '';
            dripSettings = { type: 'schedule', unlockDate: unlockDate };
        } else if (dripType === 'enrollment') {
            const unlockDays = parseInt(document.getElementById('topicUnlockDays')?.value) || 0;
            dripSettings = { type: 'enrollment', unlockDays: unlockDays };
        } else if (dripType === 'completion') {
            dripSettings = { type: 'completion' };
        }
    }
    
    // Mode édition
    if (editingTopicId) {
        const topicIndex = courseData.modules.findIndex(t => t.id === editingTopicId);
        if (topicIndex !== -1) {
            courseData.modules[topicIndex].title = title;
            courseData.modules[topicIndex].description = description;
            courseData.modules[topicIndex].dripSettings = dripSettings;
        }
        editingTopicId = null;
    } else {
        // Mode ajout
        const topicId = 'topic_' + (++topicIdCounter);
        
        const topic = {
            id: topicId,
            title: title,
            description: description,
            lessons: [],
            quizzes: [],
            dripSettings: dripSettings
        };
        
        courseData.modules.push(topic);
    }
    
    renderTopics();
    closeTopicModal();
    
    // Afficher le contenu du programme
    document.getElementById('programEmpty').style.display = 'none';
    document.getElementById('programContent').style.display = 'block';
}

function renderTopics() {
    const container = document.getElementById('topicsList');
    container.innerHTML = '';
    
    const dripEnabled = document.getElementById('dripEnabled')?.checked || courseData.dripEnabled;
    const dripType = document.getElementById('dripType')?.value || courseData.dripType;
    
    courseData.modules.forEach((topic, index) => {
        const lessonsCount = topic.lessons ? topic.lessons.length : 0;
        const quizzesCount = topic.quizzes ? topic.quizzes.length : 0;
        
        // Générer le badge de drip content
        let dripBadge = '';
        if (dripEnabled && topic.dripSettings) {
            const ds = topic.dripSettings;
            if (ds.type === 'schedule' && ds.unlockDate) {
                const date = new Date(ds.unlockDate);
                const formattedDate = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
                dripBadge = `<span class="topic-drip-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> ${formattedDate}</span>`;
            } else if (ds.type === 'enrollment' && ds.unlockDays > 0) {
                dripBadge = `<span class="topic-drip-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> J+${ds.unlockDays}</span>`;
            } else if (ds.type === 'completion' && index > 0) {
                dripBadge = `<span class="topic-drip-badge locked"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Après module ${index}</span>`;
            }
        } else if (dripEnabled && dripType === 'completion' && index > 0) {
            dripBadge = `<span class="topic-drip-badge locked"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Après module ${index}</span>`;
        }
        
        const topicEl = document.createElement('div');
        topicEl.className = 'topic-item';
        topicEl.id = topic.id;
        topicEl.innerHTML = `
            <div class="topic-header" onclick="toggleTopic('${topic.id}')">
                <div class="topic-info">
                    <span class="topic-drag">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/>
                            <circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>
                        </svg>
                    </span>
                    <span class="topic-expand">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="9 18 15 12 9 6"/>
                        </svg>
                    </span>
                    <span class="topic-title">${topic.title}</span>
                    ${dripBadge}
                    <span class="topic-meta">${lessonsCount} leçon${lessonsCount > 1 ? 's' : ''}, ${quizzesCount} quiz</span>
                </div>
                <div class="topic-actions" onclick="event.stopPropagation()">
                    <button type="button" class="topic-action-btn" onclick="editTopic('${topic.id}')" title="Modifier">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                    </button>
                    <button type="button" class="topic-action-btn delete" onclick="deleteTopic('${topic.id}')" title="Supprimer">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>
            </div>
            <div class="topic-content">
                <div class="lessons-list" id="lessons_${topic.id}">
                    ${renderLessons(topic)}
                    ${renderQuizzes(topic)}
                </div>
                <div class="topic-add-buttons">
                    <button type="button" class="btn-add-lesson" onclick="addLesson('${topic.id}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="12" y1="5" x2="12" y2="19"/>
                            <line x1="5" y1="12" x2="19" y2="12"/>
                        </svg>
                        Ajouter une leçon
                    </button>
                    <button type="button" class="btn-add-quiz" onclick="addQuiz('${topic.id}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="12" y1="5" x2="12" y2="19"/>
                            <line x1="5" y1="12" x2="19" y2="12"/>
                        </svg>
                        Ajouter un quiz
                    </button>
                </div>
            </div>
        `;
        container.appendChild(topicEl);
    });
}

function renderLessons(topic) {
    if (!topic.lessons || topic.lessons.length === 0) return '';
    
    return topic.lessons.map(lesson => `
        <div class="lesson-item" id="${lesson.id}">
            <span class="topic-drag">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/>
                    <circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>
                </svg>
            </span>
            <div class="lesson-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    ${lesson.type === 'video' ? '<polygon points="5 3 19 12 5 21 5 3"/>' : 
                      lesson.type === 'text' ? '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>' :
                      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>'}
                </svg>
            </div>
            <div class="lesson-info">
                <div class="lesson-title">${lesson.title}</div>
                <div class="lesson-meta">${lesson.type === 'video' ? 'Vidéo' : lesson.type === 'text' ? 'Texte' : lesson.type} • ${lesson.duration || '0'} min</div>
            </div>
            <div class="lesson-actions">
                <button type="button" class="item-action-btn" onclick="editLesson('${topic.id}', '${lesson.id}')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    </svg>
                </button>
                <button type="button" class="item-action-btn" onclick="deleteLesson('${topic.id}', '${lesson.id}')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    </svg>
                </button>
            </div>
        </div>
    `).join('');
}

function renderQuizzes(topic) {
    if (!topic.quizzes || topic.quizzes.length === 0) return '';
    
    return topic.quizzes.map(quiz => `
        <div class="quiz-item" id="${quiz.id}">
            <span class="topic-drag">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/>
                    <circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>
                </svg>
            </span>
            <div class="quiz-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                    <line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
            </div>
            <div class="quiz-info">
                <div class="quiz-title">${quiz.title}</div>
                <div class="quiz-meta">${quiz.questions ? quiz.questions.length : 0} questions • ${quiz.timeLimit || '∞'} min</div>
            </div>
            <div class="quiz-actions">
                <button type="button" class="item-action-btn" onclick="editQuiz('${topic.id}', '${quiz.id}')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    </svg>
                </button>
                <button type="button" class="item-action-btn" onclick="deleteQuiz('${topic.id}', '${quiz.id}')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    </svg>
                </button>
            </div>
        </div>
    `).join('');
}

function toggleTopic(topicId) {
    const topicEl = document.getElementById(topicId);
    topicEl.classList.toggle('expanded');
}

function editTopic(topicId) {
    const topic = courseData.modules.find(t => t.id === topicId);
    if (topic) {
        document.getElementById('topicTitle').value = topic.title;
        document.getElementById('topicDescription').value = topic.description || '';
        document.getElementById('topicModalTitle').textContent = 'Modifier le Sujet';
        
        // Charger les paramètres de drip si existants
        const dripSettings = topic.dripSettings || {};
        
        const unlockDateInput = document.getElementById('topicUnlockDate');
        const unlockDaysInput = document.getElementById('topicUnlockDays');
        
        if (unlockDateInput) {
            unlockDateInput.value = dripSettings.unlockDate || '';
        }
        if (unlockDaysInput) {
            unlockDaysInput.value = dripSettings.unlockDays || 0;
        }
        
        currentTopicId = topicId;
        editingTopicId = topicId;
        
        // Afficher les options de drip si activé
        updateTopicDripOptions();
        
        document.getElementById('topicModal').classList.add('active');
    }
}

function deleteTopic(topicId) {
    if (confirm('Êtes-vous sûr de vouloir supprimer ce sujet et tout son contenu?')) {
        courseData.modules = courseData.modules.filter(t => t.id !== topicId);
        renderTopics();
        
        if (courseData.modules.length === 0) {
            document.getElementById('programEmpty').style.display = 'block';
            document.getElementById('programContent').style.display = 'none';
        }
    }
}

// ============================================
// LEÇONS
// ============================================

let currentLessonTopicId = null;
let currentLessonId = null;
let lessonAttachments = [];

function addLesson(topicId) {
    try {
        currentLessonTopicId = topicId;
        currentLessonId = null;
        lessonAttachments = [];
        
        // Set topic name in modal
        const topic = courseData.modules.find(t => t.id === topicId);
        const topicNameEl = document.getElementById('lessonTopicName');
        if (topicNameEl) topicNameEl.textContent = topic ? topic.title : '-';
        
        // Reset form
        const lessonTitle = document.getElementById('lessonTitle');
        const lessonVideoUrl = document.getElementById('lessonVideoUrl');
        const addVideoBtn = document.getElementById('addVideoBtn');
        const videoHours = document.getElementById('videoHours');
        const videoMinutes = document.getElementById('videoMinutes');
        const videoSeconds = document.getElementById('videoSeconds');
        const lessonFreePreview = document.getElementById('lessonFreePreview');
        const lessonContentEditor = document.getElementById('lessonContentEditor');
        const lessonImagePreview = document.getElementById('lessonImagePreview');
        const lessonImageUpload = document.getElementById('lessonImageUpload');
        const attachmentsList = document.getElementById('attachmentsList');
        const lessonFeaturedImage = document.getElementById('lessonFeaturedImage');
        const lessonAttachmentsInput = document.getElementById('lessonAttachments');
        
        if (lessonTitle) lessonTitle.value = '';
        if (lessonVideoUrl) {
            lessonVideoUrl.value = '';
            lessonVideoUrl.style.display = 'none';
        }
        if (addVideoBtn) addVideoBtn.style.display = 'flex';
        if (videoHours) videoHours.value = '0';
        if (videoMinutes) videoMinutes.value = '0';
        if (videoSeconds) videoSeconds.value = '0';
        if (lessonFreePreview) lessonFreePreview.checked = false;
        if (lessonContentEditor) lessonContentEditor.innerHTML = '';
        if (lessonImagePreview) lessonImagePreview.style.display = 'none';
        if (lessonImageUpload) {
            const placeholder = lessonImageUpload.querySelector('.upload-placeholder-small');
            if (placeholder) placeholder.style.display = 'flex';
        }
        if (attachmentsList) attachmentsList.innerHTML = '';
        if (lessonFeaturedImage) lessonFeaturedImage.value = '';
        if (lessonAttachmentsInput) lessonAttachmentsInput.value = '';
        
        document.getElementById('lessonModal').classList.add('active');
    } catch (error) {
        console.error('Erreur dans addLesson:', error);
        // Ouvrir quand même le modal
        document.getElementById('lessonModal').classList.add('active');
    }
}

function closeLessonModal() {
    document.getElementById('lessonModal').classList.remove('active');
}

function showLessonVideoInput() {
    document.getElementById('lessonVideoUrl').style.display = 'block';
    document.getElementById('addVideoBtn').style.display = 'none';
    document.getElementById('lessonVideoUrl').focus();
}

function previewLessonImage(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('lessonImagePreview').src = e.target.result;
            document.getElementById('lessonImagePreview').style.display = 'block';
            document.getElementById('lessonImageUpload').querySelector('.upload-placeholder-small').style.display = 'none';
        };
        reader.readAsDataURL(input.files[0]);
    }
}

function handleAttachments(input) {
    const attachmentsList = document.getElementById('attachmentsList');
    
    for (let file of input.files) {
        // Vérifier la taille (max 50MB)
        if (file.size > 50 * 1024 * 1024) {
            alert(`Le fichier "${file.name}" est trop volumineux (max 50MB)`);
            continue;
        }
        
        // Stocker le fichier avec ses métadonnées
        const attachmentData = {
            file: file,
            name: file.name,
            size: file.size,
            type: file.type || 'application/octet-stream',
            status: 'pending' // En attente d'upload
        };
        
        lessonAttachments.push(attachmentData);
        const index = lessonAttachments.length - 1;
        
        // Afficher le type de fichier avec une icône appropriée
        const ext = file.name.split('.').pop().toLowerCase();
        let icon = '📎';
        if (ext === 'pdf') icon = '📕';
        else if (['doc', 'docx'].includes(ext)) icon = '📘';
        else if (['xls', 'xlsx'].includes(ext)) icon = '📗';
        else if (['ppt', 'pptx'].includes(ext)) icon = '📙';
        else if (['zip', 'rar'].includes(ext)) icon = '📦';
        else if (['jpg', 'jpeg', 'png', 'gif'].includes(ext)) icon = '🖼️';
        
        const fileSize = formatFileSize(file.size);
        
        const item = document.createElement('div');
        item.className = 'attachment-item';
        item.id = 'attachment-' + index;
        item.innerHTML = `
            <span>${icon} ${file.name} <small style="color:#666;">(${fileSize})</small></span>
            <span class="attachment-status" style="color: #f59e0b; font-size: 0.8rem;">⏳ En attente</span>
            <button type="button" class="attachment-remove" onclick="removeAttachment(${index}, this)">&times;</button>
        `;
        attachmentsList.appendChild(item);
    }
    
    // Reset input pour permettre de re-sélectionner le même fichier
    input.value = '';
}

function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// Upload attachment to Firebase Storage
async function uploadAttachment(file, courseId, lessonId) {
    if (!file || typeof firebase === 'undefined' || !firebase.storage) {
        console.log('Firebase Storage non disponible');
        return null;
    }
    
    try {
        const storage = firebase.storage();
        const ext = file.name.split('.').pop();
        const timestamp = Date.now();
        const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const filePath = `courses/${courseId}/lessons/${lessonId}/attachments/${timestamp}_${safeName}`;
        
        const storageRef = storage.ref(filePath);
        const uploadTask = await storageRef.put(file);
        const downloadUrl = await uploadTask.ref.getDownloadURL();
        
        return {
            name: file.name,
            url: downloadUrl,
            path: filePath,
            size: file.size,
            type: file.type || 'application/octet-stream'
        };
    } catch (error) {
        console.error('Erreur upload attachment:', error);
        return null;
    }
}

function removeAttachment(index, btn) {
    lessonAttachments[index] = null;
    btn.closest('.attachment-item').remove();
}

function removeExistingAttachment(index, btn) {
    // Pour les attachments existants (déjà uploadés)
    lessonAttachments[index] = null;
    btn.closest('.attachment-item').remove();
}

function formatText(command, value = null) {
    document.execCommand(command, false, value);
    document.getElementById('lessonContentEditor').focus();
}

// ============================================
// MEDIA INSERTION FUNCTIONS
// ============================================

let currentMediaData = null;
let mediaLibrary = [];

function insertMedia() {
    document.getElementById('mediaModal').classList.add('active');
    resetMediaModal();
    initializeDropZone();
}

function closeMediaModal() {
    document.getElementById('mediaModal').classList.remove('active');
    resetMediaModal();
}

function resetMediaModal() {
    currentMediaData = null;
    document.getElementById('mediaFileInput').value = '';
    document.getElementById('mediaUrl').value = '';
    document.getElementById('mediaAltText').value = '';
    document.getElementById('mediaPreviewContainer').style.display = 'none';
    document.getElementById('mediaDropZone').style.display = 'block';
    document.getElementById('urlPreview').style.display = 'none';
    document.getElementById('mediaOptions').style.display = 'none';
    document.getElementById('insertMediaBtn').disabled = true;
    switchMediaTab('upload');
}

function switchMediaTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.media-tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.mediaTab === tabName) {
            btn.classList.add('active');
        }
    });
    
    // Update tab content
    document.querySelectorAll('.media-tab-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById('media-tab-' + tabName).classList.add('active');
}

function initializeDropZone() {
    const dropZone = document.getElementById('mediaDropZone');
    
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
    });
    
    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('drag-over');
    });
    
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            processMediaFile(files[0]);
        }
    });
}

function handleMediaUpload(input) {
    if (input.files && input.files[0]) {
        processMediaFile(input.files[0]);
    }
}

function processMediaFile(file) {
    // Validate file type
    const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/webm'];
    if (!validTypes.includes(file.type)) {
        alert('Type de fichier non supporté. Utilisez JPG, PNG, GIF, WebP, MP4 ou WebM.');
        return;
    }
    
    // Validate file size (50MB max)
    if (file.size > 50 * 1024 * 1024) {
        alert('Le fichier est trop volumineux. Maximum 50 MB.');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
        const isVideo = file.type.startsWith('video/');
        currentMediaData = {
            type: isVideo ? 'video' : 'image',
            src: e.target.result,
            name: file.name,
            file: file
        };
        
        displayMediaPreview(currentMediaData);
    };
    reader.readAsDataURL(file);
}

function displayMediaPreview(mediaData) {
    const previewContainer = document.getElementById('mediaPreviewContainer');
    const preview = document.getElementById('mediaPreview');
    const dropZone = document.getElementById('mediaDropZone');
    
    if (mediaData.type === 'video') {
        preview.innerHTML = `<video src="${mediaData.src}" controls style="max-width:100%; max-height:300px; border-radius:8px;"></video>`;
    } else {
        preview.innerHTML = `<img src="${mediaData.src}" alt="Prévisualisation" style="max-width:100%; max-height:300px; border-radius:8px;">`;
    }
    
    dropZone.style.display = 'none';
    previewContainer.style.display = 'block';
    document.getElementById('mediaOptions').style.display = 'block';
    document.getElementById('insertMediaBtn').disabled = false;
}

function removeMediaPreview() {
    currentMediaData = null;
    document.getElementById('mediaPreviewContainer').style.display = 'none';
    document.getElementById('mediaDropZone').style.display = 'block';
    document.getElementById('mediaOptions').style.display = 'none';
    document.getElementById('insertMediaBtn').disabled = true;
    document.getElementById('mediaFileInput').value = '';
}

function previewMediaUrl() {
    const url = document.getElementById('mediaUrl').value.trim();
    if (!url) {
        alert('Veuillez entrer une URL');
        return;
    }
    
    const urlPreview = document.getElementById('urlPreview');
    
    // Check if it's a YouTube URL
    const youtubeMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
    if (youtubeMatch) {
        const videoId = youtubeMatch[1];
        // Utiliser youtube-nocookie.com pour éviter les erreurs de lecture et les redirections
        const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1&fs=1&origin=${window.location.origin}`;
        urlPreview.innerHTML = `
            <div style="position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; border-radius: 8px;">
                <iframe 
                    style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none;"
                    src="${embedUrl}" 
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
                    allowfullscreen>
                </iframe>
            </div>`;
        currentMediaData = {
            type: 'youtube',
            src: embedUrl,
            videoId: videoId
        };
        urlPreview.style.display = 'block';
        document.getElementById('mediaOptions').style.display = 'block';
        document.getElementById('insertMediaBtn').disabled = false;
        return;
    }
    
    // Check if it's a Vimeo URL
    const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
    if (vimeoMatch) {
        const videoId = vimeoMatch[1];
        urlPreview.innerHTML = `<iframe width="400" height="225" src="https://player.vimeo.com/video/${videoId}" frameborder="0" allowfullscreen></iframe>`;
        currentMediaData = {
            type: 'vimeo',
            src: `https://player.vimeo.com/video/${videoId}`,
            videoId: videoId
        };
        urlPreview.style.display = 'block';
        document.getElementById('mediaOptions').style.display = 'block';
        document.getElementById('insertMediaBtn').disabled = false;
        return;
    }
    
    // Check if it's an Archive.org URL
    const archiveMatch = url.match(/archive\.org\/(?:details|embed)\/([\w\-]+)/);
    if (archiveMatch) {
        const videoId = archiveMatch[1];
        // Ajouter ?autoplay=0&playlist=0 pour ne montrer que la vidéo, pas les recommandations
        const embedUrl = `https://archive.org/embed/${videoId}?autoplay=0&playlist=0`;
        urlPreview.innerHTML = `
            <div style="position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; border-radius: 8px;">
                <iframe 
                    style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none;"
                    src="${embedUrl}" 
                    allowfullscreen>
                </iframe>
            </div>`;
        currentMediaData = {
            type: 'archive',
            src: embedUrl,
            videoId: videoId
        };
        urlPreview.style.display = 'block';
        document.getElementById('mediaOptions').style.display = 'block';
        document.getElementById('insertMediaBtn').disabled = false;
        return;
    }
    
    // Assume it's an image URL
    urlPreview.innerHTML = `<img src="${url}" alt="Prévisualisation" onerror="this.onerror=null;this.parentElement.innerHTML='<p style=\\'color:#ef4444\\'>Impossible de charger l\\'image</p>'">`;
    currentMediaData = {
        type: 'image',
        src: url
    };
    urlPreview.style.display = 'block';
    document.getElementById('mediaOptions').style.display = 'block';
    document.getElementById('insertMediaBtn').disabled = false;
}

function confirmInsertMedia() {
    if (!currentMediaData) return;
    
    const altText = document.getElementById('mediaAltText').value || 'Image';
    const alignment = document.getElementById('mediaAlignment').value;
    const size = document.getElementById('mediaSize').value;
    
    // Calculate size percentage
    let sizeStyle = '';
    switch(size) {
        case 'small': sizeStyle = 'width: 25%;'; break;
        case 'medium': sizeStyle = 'width: 50%;'; break;
        case 'large': sizeStyle = 'width: 75%;'; break;
        case 'full': sizeStyle = 'width: 100%;'; break;
    }
    
    // Calculate alignment style
    let alignStyle = '';
    let wrapperStyle = '';
    switch(alignment) {
        case 'left': 
            alignStyle = 'float: left; margin-right: 16px; margin-bottom: 16px;'; 
            break;
        case 'center': 
            wrapperStyle = 'text-align: center; display: block; margin: 16px 0;';
            alignStyle = 'margin: 0 auto;';
            break;
        case 'right': 
            alignStyle = 'float: right; margin-left: 16px; margin-bottom: 16px;'; 
            break;
    }
    
    let html = '';
    
    if (currentMediaData.type === 'youtube' || currentMediaData.type === 'vimeo' || currentMediaData.type === 'archive') {
        // Conteneur responsive pour les vidéos intégrées
        html = `<div style="${wrapperStyle} ${sizeStyle}">
            <div style="position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; border-radius: 8px;">
                <iframe 
                    src="${currentMediaData.src}" 
                    style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none;"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
                    allowfullscreen>
                </iframe>
            </div>
        </div><br>`;
    } else if (currentMediaData.type === 'video') {
        html = `<div style="${wrapperStyle}"><video src="${currentMediaData.src}" controls style="${sizeStyle} ${alignStyle} border-radius: 8px;"></video></div><br>`;
    } else {
        html = `<div style="${wrapperStyle}"><img src="${currentMediaData.src}" alt="${altText}" style="${sizeStyle} ${alignStyle} border-radius: 8px; max-width: 100%;"></div><br>`;
    }
    
    // Insert into editor
    const editor = document.getElementById('lessonContentEditor');
    editor.focus();
    document.execCommand('insertHTML', false, html);
    
    closeMediaModal();
}

function addH5PContent() {
    alert('Fonctionnalité H5P à venir');
}

function insertLink() {
    const url = prompt('Entrez l\'URL du lien:');
    if (url) {
        document.execCommand('createLink', false, url);
    }
}

function removeLink() {
    document.execCommand('unlink', false, null);
}

function insertTable() {
    const rows = prompt('Nombre de lignes:', '3');
    const cols = prompt('Nombre de colonnes:', '3');
    if (rows && cols) {
        let table = '<table border="1" style="border-collapse: collapse; width: 100%;">';
        for (let i = 0; i < parseInt(rows); i++) {
            table += '<tr>';
            for (let j = 0; j < parseInt(cols); j++) {
                table += '<td style="padding: 8px; border: 1px solid #ddd;">&nbsp;</td>';
            }
            table += '</tr>';
        }
        table += '</table><br>';
        document.execCommand('insertHTML', false, table);
    }
}

function insertCode() {
    const code = prompt('Entrez le code:');
    if (code) {
        document.execCommand('insertHTML', false, `<pre style="background: #f4f4f4; padding: 10px; border-radius: 4px;"><code>${code}</code></pre><br>`);
    }
}

function setEditorMode(mode) {
    // Toggle between visual and code mode
    console.log('Editor mode:', mode);
}

function saveLesson() {
    const title = document.getElementById('lessonTitle').value.trim();
    
    if (!title) {
        alert('Veuillez entrer un titre pour la leçon');
        return;
    }
    
    // Calculate duration from time inputs
    const hours = parseInt(document.getElementById('videoHours').value) || 0;
    const minutes = parseInt(document.getElementById('videoMinutes').value) || 0;
    const seconds = parseInt(document.getElementById('videoSeconds').value) || 0;
    const totalMinutes = hours * 60 + minutes + Math.round(seconds / 60);
    
    // Utiliser un ID unique basé sur timestamp si nouvelle leçon
    const lessonId = currentLessonId || 'lesson_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    
    // Préparer les attachments - gérer les deux types:
    // 1. Attachments existants (objets avec url/path)
    // 2. Nouveaux fichiers (File objects à uploader)
    const attachmentsToSave = lessonAttachments.filter(a => a !== null).map(item => {
        // Si c'est déjà un objet avec une URL (attachment existant uploadé)
        if (item && item.url) {
            return {
                name: item.name,
                url: item.url,
                path: item.path,
                size: item.size,
                type: item.type || 'application/octet-stream'
            };
        }
        // Si c'est un objet avec un fichier File (nouveau fichier à uploader)
        if (item && item.file && item.file instanceof File) {
            return {
                file: item.file,
                name: item.name || item.file.name,
                size: item.size || item.file.size,
                type: item.type || item.file.type || 'application/octet-stream',
                status: 'pending'
            };
        }
        // Si c'est directement un objet File
        if (item instanceof File) {
            return {
                file: item,
                name: item.name,
                size: item.size,
                type: item.type || 'application/octet-stream',
                status: 'pending'
            };
        }
        // Si c'est un objet avec un path mais sans url (sera résolu plus tard)
        if (item && item.path && !item.url) {
            return {
                name: item.name,
                path: item.path,
                size: item.size,
                type: item.type || 'application/octet-stream'
            };
        }
        // Sinon, garder tel quel (pour compatibilité)
        return item;
    }).filter(a => a !== null && a !== undefined);
    
    const lesson = {
        id: lessonId,
        title: title,
        type: 'video',
        duration: totalMinutes,
        videoUrl: document.getElementById('lessonVideoUrl').value,
        content: document.getElementById('lessonContentEditor').innerHTML,
        freePreview: document.getElementById('lessonFreePreview').checked,
        playbackTime: { hours, minutes, seconds },
        attachments: attachmentsToSave,
        attachmentNames: attachmentsToSave.map(a => a.name) // Pour l'affichage
    };
    
    const topic = courseData.modules.find(t => t.id === currentLessonTopicId);
    if (topic) {
        if (!topic.lessons) topic.lessons = [];
        
        if (currentLessonId) {
            // Update existing lesson
            const index = topic.lessons.findIndex(l => l.id === currentLessonId);
            if (index !== -1) {
                topic.lessons[index] = lesson;
            }
        } else {
            // Add new lesson
            topic.lessons.push(lesson);
        }
        
        renderTopics();
        
        // Expand the topic
        document.getElementById(currentLessonTopicId).classList.add('expanded');
    }
    
    closeLessonModal();
}

function editLesson(topicId, lessonId) {
    const topic = courseData.modules.find(t => t.id === topicId);
    const lesson = topic?.lessons?.find(l => l.id === lessonId);
    
    if (lesson) {
        currentLessonTopicId = topicId;
        currentLessonId = lessonId;
        lessonAttachments = [];
        
        // Set topic name
        document.getElementById('lessonTopicName').textContent = topic.title;
        
        document.getElementById('lessonTitle').value = lesson.title;
        document.getElementById('lessonContentEditor').innerHTML = lesson.content || '';
        document.getElementById('lessonFreePreview').checked = lesson.freePreview;
        
        // Video URL
        if (lesson.videoUrl) {
            document.getElementById('lessonVideoUrl').value = lesson.videoUrl;
            document.getElementById('lessonVideoUrl').style.display = 'block';
            document.getElementById('addVideoBtn').style.display = 'none';
        } else {
            document.getElementById('lessonVideoUrl').value = '';
            document.getElementById('lessonVideoUrl').style.display = 'none';
            document.getElementById('addVideoBtn').style.display = 'flex';
        }
        
        // Playback time
        const pt = lesson.playbackTime || { hours: 0, minutes: 0, seconds: 0 };
        document.getElementById('videoHours').value = pt.hours || 0;
        document.getElementById('videoMinutes').value = pt.minutes || 0;
        document.getElementById('videoSeconds').value = pt.seconds || 0;
        
        // Attachments
        document.getElementById('attachmentsList').innerHTML = '';
        lessonAttachments = []; // Reset
        
        if (lesson.attachments && lesson.attachments.length) {
            lesson.attachments.forEach((att, idx) => {
                // Gérer les différents formats d'attachments
                let name = '';
                let hasUrl = false;
                let icon = '📎';
                
                if (typeof att === 'string') {
                    // Ancien format: juste le nom
                    name = att;
                } else if (att && att.name) {
                    // Nouveau format: objet avec name, url, path, etc.
                    name = att.name;
                    hasUrl = !!(att.url || att.path);
                    
                    // Stocker l'attachment existant pour le re-sauvegarder
                    lessonAttachments.push(att);
                }
                
                // Icône selon le type
                const ext = name.split('.').pop().toLowerCase();
                if (ext === 'pdf') icon = '📕';
                else if (['doc', 'docx'].includes(ext)) icon = '📘';
                else if (['xls', 'xlsx'].includes(ext)) icon = '📗';
                else if (['ppt', 'pptx'].includes(ext)) icon = '📙';
                else if (['zip', 'rar'].includes(ext)) icon = '📦';
                else if (['jpg', 'jpeg', 'png', 'gif'].includes(ext)) icon = '🖼️';
                
                const item = document.createElement('div');
                item.className = 'attachment-item';
                item.innerHTML = `
                    <span>${icon} ${name} ${hasUrl ? '<small style="color: green;">(uploadé)</small>' : ''}</span>
                    <button type="button" class="attachment-remove" onclick="removeExistingAttachment(${idx}, this)">&times;</button>
                `;
                document.getElementById('attachmentsList').appendChild(item);
            });
        }
        
        document.getElementById('lessonModal').classList.add('active');
    }
}

function deleteLesson(topicId, lessonId) {
    if (confirm('Supprimer cette leçon?')) {
        const topic = courseData.modules.find(t => t.id === topicId);
        if (topic) {
            topic.lessons = topic.lessons.filter(l => l.id !== lessonId);
            renderTopics();
            document.getElementById(topicId).classList.add('expanded');
        }
    }
}

// ============================================
// QUIZ
// ============================================

let currentQuizTopicId = null;
let currentQuizId = null;

function addQuiz(topicId) {
    currentQuizTopicId = topicId;
    currentQuizId = null;
    currentQuestions = [];
    
    // Reset form
    document.getElementById('quizTitle').value = '';
    document.getElementById('quizTimeLimit').value = '';
    document.getElementById('quizPassingScore').value = '70';
    document.getElementById('questionsList').innerHTML = '';
    
    document.getElementById('quizModal').classList.add('active');
}

function closeQuizModal() {
    document.getElementById('quizModal').classList.remove('active');
}

// Types de questions disponibles
const QUESTION_TYPES = {
    single: { label: 'Choix unique', icon: '○' },
    multiple: { label: 'Choix multiple', icon: '☑' },
    truefalse: { label: 'Vrai / Faux', icon: '✓✗' },
    short: { label: 'Réponse courte', icon: '✎' },
    fill: { label: 'Texte à trous', icon: '___' }
};

function addQuestion(type = 'single') {
    const questionId = 'q_' + (++questionIdCounter);
    const questionNum = currentQuestions.length + 1;
    
    const questionData = {
        id: questionId,
        type: type,
        question: '',
        answers: [],
        correctAnswer: null,
        correctAnswers: [], // Pour choix multiple
        acceptedAnswers: [] // Pour réponse courte
    };
    
    // Initialiser selon le type
    if (type === 'single') {
        questionData.answers = ['', '', '', ''];
        questionData.correctAnswer = 0;
    } else if (type === 'multiple') {
        questionData.answers = ['', '', '', ''];
        questionData.correctAnswers = [0]; // Au moins une bonne réponse
    } else if (type === 'truefalse') {
        questionData.answers = ['Vrai', 'Faux'];
        questionData.correctAnswer = 0;
    } else if (type === 'short') {
        questionData.acceptedAnswers = [''];
    } else if (type === 'fill') {
        questionData.blanks = [{ answer: '' }];
    }
    
    currentQuestions.push(questionData);
    
    const questionHtml = renderQuestionEditor(questionData, questionNum);
    document.getElementById('questionsList').insertAdjacentHTML('beforeend', questionHtml);
}

function renderQuestionEditor(q, questionNum) {
    const typeLabel = QUESTION_TYPES[q.type]?.label || 'Question';
    const typeIcon = QUESTION_TYPES[q.type]?.icon || '?';
    
    let answersHtml = '';
    
    if (q.type === 'single') {
        answersHtml = `
            <div class="answers-list">
                ${q.answers.map((ans, i) => `
                    <div class="answer-item">
                        <input type="radio" name="correct_${q.id}" value="${i}" ${q.correctAnswer === i ? 'checked' : ''} onchange="updateQuestion('${q.id}', 'correct', ${i})">
                        <input type="text" placeholder="Réponse ${String.fromCharCode(65 + i)}" value="${ans}" onchange="updateQuestion('${q.id}', 'answer', ${i}, this.value)">
                        ${i >= 2 ? `<button type="button" class="remove-answer-btn" onclick="removeAnswer('${q.id}', ${i})">×</button>` : ''}
                    </div>
                `).join('')}
            </div>
            <button type="button" class="add-answer-btn" onclick="addAnswer('${q.id}')">+ Ajouter une option</button>
        `;
    } else if (q.type === 'multiple') {
        answersHtml = `
            <div class="answers-list">
                <small style="color:#666; margin-bottom:8px; display:block;">Cochez toutes les bonnes réponses</small>
                ${q.answers.map((ans, i) => `
                    <div class="answer-item">
                        <input type="checkbox" name="correct_${q.id}_${i}" ${q.correctAnswers.includes(i) ? 'checked' : ''} onchange="updateQuestion('${q.id}', 'correctMultiple', ${i}, this.checked)">
                        <input type="text" placeholder="Réponse ${String.fromCharCode(65 + i)}" value="${ans}" onchange="updateQuestion('${q.id}', 'answer', ${i}, this.value)">
                        ${i >= 2 ? `<button type="button" class="remove-answer-btn" onclick="removeAnswer('${q.id}', ${i})">×</button>` : ''}
                    </div>
                `).join('')}
            </div>
            <button type="button" class="add-answer-btn" onclick="addAnswer('${q.id}')">+ Ajouter une option</button>
        `;
    } else if (q.type === 'truefalse') {
        answersHtml = `
            <div class="answers-list truefalse-list">
                <div class="answer-item truefalse">
                    <input type="radio" name="correct_${q.id}" value="0" ${q.correctAnswer === 0 ? 'checked' : ''} onchange="updateQuestion('${q.id}', 'correct', 0)">
                    <span class="truefalse-label true">✓ Vrai</span>
                </div>
                <div class="answer-item truefalse">
                    <input type="radio" name="correct_${q.id}" value="1" ${q.correctAnswer === 1 ? 'checked' : ''} onchange="updateQuestion('${q.id}', 'correct', 1)">
                    <span class="truefalse-label false">✗ Faux</span>
                </div>
            </div>
        `;
    } else if (q.type === 'short') {
        answersHtml = `
            <div class="short-answer-section">
                <small style="color:#666; margin-bottom:8px; display:block;">Réponses acceptées (l'étudiant doit écrire l'une de ces réponses)</small>
                <div class="accepted-answers" id="accepted_${q.id}">
                    ${(q.acceptedAnswers || ['']).map((ans, i) => `
                        <div class="accepted-answer-item">
                            <input type="text" placeholder="Réponse acceptée ${i + 1}" value="${ans}" onchange="updateQuestion('${q.id}', 'accepted', ${i}, this.value)">
                            ${i > 0 ? `<button type="button" class="remove-answer-btn" onclick="removeAcceptedAnswer('${q.id}', ${i})">×</button>` : ''}
                        </div>
                    `).join('')}
                </div>
                <button type="button" class="add-answer-btn" onclick="addAcceptedAnswer('${q.id}')">+ Ajouter une réponse acceptée</button>
            </div>
        `;
    } else if (q.type === 'fill') {
        const blanksData = q.blanks || [{ answer: '' }];
        answersHtml = `
            <div class="fill-blank-section">
                <small style="color:#666; margin-bottom:8px; display:block;">Utilisez [___] dans la question pour marquer les trous à remplir</small>
                <div class="blanks-list" id="blanks_${q.id}">
                    ${blanksData.map((blank, i) => {
                        const blankValue = typeof blank === 'object' ? blank.answer : blank;
                        return `
                            <div class="blank-item">
                                <label>Trou ${i + 1}:</label>
                                <input type="text" placeholder="Réponse correcte" value="${blankValue || ''}" onchange="updateQuestion('${q.id}', 'blank', ${i}, this.value)">
                                ${i > 0 ? `<button type="button" class="remove-answer-btn" onclick="removeBlank('${q.id}', ${i})">×</button>` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
                <button type="button" class="add-answer-btn" onclick="addBlank('${q.id}')">+ Ajouter un trou</button>
            </div>
        `;
    }
    
    return `
        <div class="question-item" id="${q.id}" data-type="${q.type}">
            <div class="question-header">
                <span class="question-number">Question ${questionNum}</span>
                <span class="question-type-badge" title="${typeLabel}">${typeIcon} ${typeLabel}</span>
                <button type="button" class="question-delete" onclick="deleteQuestion('${q.id}')">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                </button>
            </div>
            <input type="text" class="question-input" placeholder="Entrez votre question..." value="${q.question || ''}" onchange="updateQuestion('${q.id}', 'question', this.value)">
            ${answersHtml}
        </div>
    `;
}

function updateQuestion(questionId, field, value, answerValue) {
    const question = currentQuestions.find(q => q.id === questionId);
    if (question) {
        if (field === 'question') {
            question.question = value;
        } else if (field === 'correct') {
            question.correctAnswer = value;
        } else if (field === 'correctMultiple') {
            // value = index, answerValue = checked (boolean)
            if (!question.correctAnswers) question.correctAnswers = [];
            if (answerValue) {
                if (!question.correctAnswers.includes(value)) {
                    question.correctAnswers.push(value);
                }
            } else {
                question.correctAnswers = question.correctAnswers.filter(i => i !== value);
            }
        } else if (field === 'answer') {
            question.answers[value] = answerValue;
        } else if (field === 'accepted') {
            if (!question.acceptedAnswers) question.acceptedAnswers = [];
            question.acceptedAnswers[value] = answerValue;
        } else if (field === 'blank') {
            if (!question.blanks) question.blanks = [];
            if (!question.blanks[value]) question.blanks[value] = {};
            question.blanks[value].answer = answerValue;
        }
    }
}

function addAnswer(questionId) {
    const question = currentQuestions.find(q => q.id === questionId);
    if (question && question.answers.length < 8) {
        question.answers.push('');
        refreshQuestionEditor(questionId);
    }
}

function removeAnswer(questionId, index) {
    const question = currentQuestions.find(q => q.id === questionId);
    if (question && question.answers.length > 2) {
        question.answers.splice(index, 1);
        // Ajuster correctAnswer/correctAnswers si nécessaire
        if (question.type === 'single' && question.correctAnswer >= index) {
            question.correctAnswer = Math.max(0, question.correctAnswer - 1);
        }
        if (question.type === 'multiple') {
            question.correctAnswers = question.correctAnswers
                .filter(i => i !== index)
                .map(i => i > index ? i - 1 : i);
        }
        refreshQuestionEditor(questionId);
    }
}

function addAcceptedAnswer(questionId) {
    const question = currentQuestions.find(q => q.id === questionId);
    if (question) {
        if (!question.acceptedAnswers) question.acceptedAnswers = [];
        question.acceptedAnswers.push('');
        refreshQuestionEditor(questionId);
    }
}

function removeAcceptedAnswer(questionId, index) {
    const question = currentQuestions.find(q => q.id === questionId);
    if (question && question.acceptedAnswers && question.acceptedAnswers.length > 1) {
        question.acceptedAnswers.splice(index, 1);
        refreshQuestionEditor(questionId);
    }
}

function addBlank(questionId) {
    const question = currentQuestions.find(q => q.id === questionId);
    if (question) {
        if (!question.blanks) question.blanks = [];
        question.blanks.push({ answer: '' });
        refreshQuestionEditor(questionId);
    }
}

function removeBlank(questionId, index) {
    const question = currentQuestions.find(q => q.id === questionId);
    if (question && question.blanks && question.blanks.length > 1) {
        question.blanks.splice(index, 1);
        refreshQuestionEditor(questionId);
    }
}

function refreshQuestionEditor(questionId) {
    const question = currentQuestions.find(q => q.id === questionId);
    const questionNum = currentQuestions.indexOf(question) + 1;
    const el = document.getElementById(questionId);
    if (el && question) {
        const newHtml = renderQuestionEditor(question, questionNum);
        el.outerHTML = newHtml;
    }
}

function deleteQuestion(questionId) {
    currentQuestions = currentQuestions.filter(q => q.id !== questionId);
    document.getElementById(questionId).remove();
    
    // Renumber questions
    document.querySelectorAll('.question-item').forEach((item, index) => {
        item.querySelector('.question-number').textContent = 'Question ' + (index + 1);
    });
}

// Exposer les fonctions
window.addAnswer = addAnswer;
window.removeAnswer = removeAnswer;
window.addAcceptedAnswer = addAcceptedAnswer;
window.removeAcceptedAnswer = removeAcceptedAnswer;
window.addBlank = addBlank;
window.removeBlank = removeBlank;

function saveQuiz() {
    const title = document.getElementById('quizTitle').value.trim();
    
    if (!title) {
        alert('Veuillez entrer un titre pour le quiz');
        return;
    }
    
    if (currentQuestions.length === 0) {
        alert('Veuillez ajouter au moins une question');
        return;
    }
    
    // Formatter les questions pour la sauvegarde
    const formattedQuestions = currentQuestions.map(q => {
        const base = {
            id: q.id,
            type: q.type || 'single',
            question: q.question
        };
        
        switch(q.type) {
            case 'single':
                return {
                    ...base,
                    answers: q.answers,
                    correctAnswer: q.correctAnswer
                };
            case 'multiple':
                return {
                    ...base,
                    answers: q.answers,
                    correctMultiple: q.correctAnswers || []
                };
            case 'truefalse':
                return {
                    ...base,
                    correctAnswer: q.correctAnswer === 0 || q.correctAnswer === true
                };
            case 'short':
                return {
                    ...base,
                    accepted: (q.acceptedAnswers || []).filter(a => a.trim() !== '')
                };
            case 'fill':
                return {
                    ...base,
                    blanks: (q.blanks || []).map(b => b.answer || '')
                };
            default:
                return base;
        }
    });
    
    const topic = courseData.modules.find(t => t.id === currentQuizTopicId);
    if (topic) {
        if (!topic.quizzes) topic.quizzes = [];
        
        // Vérifier si on édite un quiz existant
        if (currentQuizId) {
            const existingIndex = topic.quizzes.findIndex(q => q.id === currentQuizId);
            if (existingIndex !== -1) {
                topic.quizzes[existingIndex] = {
                    id: currentQuizId,
                    title: title,
                    timeLimit: document.getElementById('quizTimeLimit').value || null,
                    passingScore: parseInt(document.getElementById('quizPassingScore').value) || 70,
                    questions: formattedQuestions
                };
            }
        } else {
            // Nouveau quiz
            const quiz = {
                id: 'quiz_' + (++quizIdCounter),
                title: title,
                timeLimit: document.getElementById('quizTimeLimit').value || null,
                passingScore: parseInt(document.getElementById('quizPassingScore').value) || 70,
                questions: formattedQuestions
            };
            topic.quizzes.push(quiz);
        }
        
        renderTopics();
        
        // Expand the topic
        document.getElementById(currentQuizTopicId).classList.add('expanded');
    }
    
    closeQuizModal();
}

function editQuiz(topicId, quizId) {
    const topic = courseData.modules.find(t => t.id === topicId);
    const quiz = topic?.quizzes?.find(q => q.id === quizId);
    
    if (quiz) {
        currentQuizTopicId = topicId;
        currentQuizId = quizId;
        currentQuestions = JSON.parse(JSON.stringify(quiz.questions)); // Deep copy
        
        document.getElementById('quizTitle').value = quiz.title;
        document.getElementById('quizTimeLimit').value = quiz.timeLimit || '';
        document.getElementById('quizPassingScore').value = quiz.passingScore || 70;
        
        // Render questions using the new renderQuestionEditor function
        document.getElementById('questionsList').innerHTML = '';
        currentQuestions.forEach((q, index) => {
            // Ensure backwards compatibility
            if (!q.type) q.type = 'single';
            if (q.type === 'multiple' && !q.correctAnswers) {
                q.correctAnswers = q.correctMultiple || [];
            }
            if (q.type === 'short' && !q.acceptedAnswers) {
                q.acceptedAnswers = q.accepted || [''];
            }
            if (q.type === 'fill' && q.blanks) {
                // Convertir les strings en objets si nécessaire
                q.blanks = q.blanks.map(b => typeof b === 'string' ? { answer: b } : b);
            }
            const questionHtml = renderQuestionEditor(q, index + 1);
            document.getElementById('questionsList').insertAdjacentHTML('beforeend', questionHtml);
        });
        
        document.getElementById('quizModal').classList.add('active');
    }
}

function deleteQuiz(topicId, quizId) {
    if (confirm('Supprimer ce quiz?')) {
        const topic = courseData.modules.find(t => t.id === topicId);
        if (topic) {
            topic.quizzes = topic.quizzes.filter(q => q.id !== quizId);
            renderTopics();
            document.getElementById(topicId).classList.add('expanded');
        }
    }
}
