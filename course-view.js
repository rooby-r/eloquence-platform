// ============================================
// COURSE VIEW - JavaScript
// ============================================

let currentCourseId = null;
let currentCourse = null;
let currentUserId = null;

// ============================================
// INITIALISATION
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    // Get course ID from URL
    const urlParams = new URLSearchParams(window.location.search);
    currentCourseId = urlParams.get('id');
    
    if (!currentCourseId) {
        alert('Aucun cours spécifié');
        window.location.href = '/catalogue.html';
        return;
    }
    
    // Vérifier l'authentification
    if (typeof firebase !== 'undefined' && firebase.auth) {
        firebase.auth().onAuthStateChanged(async function(user) {
            if (user) {
                currentUserId = user.uid;
                
                // Vérifier le rôle de l'utilisateur pour afficher/cacher les boutons admin
                try {
                    const userDoc = await db.collection('users').doc(user.uid).get();
                    if (userDoc.exists) {
                        const userData = userDoc.data();
                        const userRole = userData.role || 'student';
                        
                        // Afficher les boutons admin seulement pour admin/formateur
                        if (userRole === 'admin' || userRole === 'formateur') {
                            const adminActions = document.getElementById('adminActions');
                            if (adminActions) adminActions.style.display = 'flex';
                            
                            // Afficher les onglets admin (Étudiants, Paramètres)
                            document.querySelectorAll('.tab.admin-only').forEach(tab => {
                                tab.style.display = 'inline-flex';
                            });
                            
                            // Mettre à jour le lien Retour selon le rôle
                            const backBtn = document.getElementById('backBtn');
                            if (backBtn) {
                                backBtn.href = userRole === 'admin' ? '/dashboard-admin.html' : '/dashboard-formateur.html';
                            }
                        }
                        
                        // Sauvegarder le rôle pour d'autres utilisations
                        localStorage.setItem('userRole', userRole);
                    }
                } catch (error) {
                    console.error('Erreur vérification rôle:', error);
                }
            }
            
            // Load course data (que l'utilisateur soit connecté ou non)
            loadCourseData();
            // Setup tabs
            setupTabs();
        });
    } else {
        // Mode local - Load course data anyway
        loadCourseData();
        setupTabs();
    }
});

// ============================================
// TABS
// ============================================

function setupTabs() {
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const tabId = this.dataset.tab;
            
            // Update active tab
            tabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            
            // Update active content
            document.querySelectorAll('.tab-content').forEach(content => {
                content.classList.remove('active');
            });
            document.getElementById('tab-' + tabId).classList.add('active');
        });
    });
}

// ============================================
// LOAD DATA
// ============================================

async function loadCourseData() {
    try {
        if (typeof db !== 'undefined') {
            const doc = await db.collection('courses').doc(currentCourseId).get();
            
            if (doc.exists) {
                currentCourse = { id: doc.id, ...doc.data() };
                
                // Incrémenter le compteur de vues
                if (typeof incrementCourseViews === 'function') {
                    incrementCourseViews(currentCourseId);
                }
                
                // Charger les modules - plusieurs sources possibles
                let modules = [];
                
                // Source 1: Sous-collection 'modules'
                try {
                    const modulesSnapshot = await db.collection('courses').doc(currentCourseId)
                        .collection('modules').get();
                    if (!modulesSnapshot.empty) {
                        modules = modulesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                        modules.sort((a, b) => (a.order || 0) - (b.order || 0));
                        console.log('Modules chargés depuis sous-collection:', modules.length);
                    }
                } catch (e) {
                    console.log('Pas de sous-collection modules:', e.message);
                }
                
                // Source 2: Champ 'modules' directement dans le document (array)
                if (modules.length === 0 && currentCourse.modules && Array.isArray(currentCourse.modules)) {
                    modules = currentCourse.modules;
                    console.log('Modules chargés depuis champ modules:', modules.length);
                }
                
                // Source 3: Champ 'modulesData' (string JSON - ancien format)
                if (modules.length === 0 && currentCourse.modulesData) {
                    try {
                        if (typeof currentCourse.modulesData === 'string') {
                            modules = JSON.parse(currentCourse.modulesData);
                        } else if (Array.isArray(currentCourse.modulesData)) {
                            modules = currentCourse.modulesData;
                        }
                        console.log('Modules parsés depuis modulesData:', modules.length);
                    } catch (e) {
                        console.error('Erreur parsing modulesData:', e);
                    }
                }
                
                // Assigner les modules au cours
                currentCourse.modules = modules;
                console.log('Total modules pour ce cours:', modules.length);
                
                renderCourseData(currentCourse);
                
                // Vérifier le statut d'inscription après le rendu
                setTimeout(() => {
                    checkEnrollmentStatus();
                }, 100);
            } else {
                alert('Cours non trouvé');
                window.location.href = '/catalogue.html';
            }
        } else {
            // Mode local - display test data
            currentCourse = {
                id: currentCourseId,
                title: 'Cours Test',
                description: '<p>Description du cours test</p>',
                status: 'published',
                level: 'beginner',
                price: 99,
                studentsCount: 0,
                rating: 0,
                modules: []
            };
            renderCourseData(currentCourse);
        }
    } catch (error) {
        console.error('Erreur chargement cours:', error);
        alert('Erreur lors du chargement du cours');
    }
}

// ============================================
// RENDER
// ============================================

function renderCourseData(course) {
    // Update page title
    document.title = course.title + ' - Eloquence';
    
    // Hero section
    document.getElementById('courseTitle').textContent = course.title || 'Sans titre';
    
    const statusEl = document.getElementById('courseStatus');
    statusEl.textContent = course.status === 'draft' ? 'Brouillon' : 'Publié';
    if (course.status === 'draft') statusEl.classList.add('draft');
    
    // Image
    if (course.featuredImage) {
        document.getElementById('courseImage').innerHTML = `<img src="${course.featuredImage}" alt="${course.title}">`;
    }
    
    // Meta
    document.getElementById('courseFormateur').textContent = course.formateur || course.formateurName || 'Non assigné';
    document.getElementById('courseLevel').textContent = getLevelLabel(course.level);
    
    // Stats
    document.getElementById('studentsCount').textContent = course.studentsCount || 0;
    document.getElementById('courseRating').textContent = course.rating || 0;
    document.getElementById('coursePrice').textContent = (course.price || 0) + ' HTG';
    document.getElementById('modulesCount').textContent = (course.modules || []).length;
    
    // Description
    document.getElementById('courseDescription').innerHTML = course.description || '<p>Aucune description</p>';
    
    // Benefits
    const benefitsList = document.getElementById('courseBenefits');
    if (course.benefits && course.benefits.length > 0) {
        benefitsList.innerHTML = course.benefits.map(b => `<li>${b}</li>`).join('');
    }
    
    // Prerequisites
    const prereqList = document.getElementById('coursePrerequisites');
    if (course.prerequisites && course.prerequisites.length > 0) {
        prereqList.innerHTML = course.prerequisites.map(p => `<li>${p}</li>`).join('');
    }
    
    // Info sidebar
    document.getElementById('courseCategories').textContent = (course.categories || []).join(', ') || '-';
    document.getElementById('infoLevel').textContent = getLevelLabel(course.level);
    
    // Calculer la durée totale à partir des leçons (méthode prioritaire)
    let totalMinutes = 0;
    
    // Priorité 1: Calculer à partir des leçons dans les modules (source de vérité)
    if (course.modules && course.modules.length > 0) {
        course.modules.forEach(module => {
            if (module.lessons && module.lessons.length > 0) {
                module.lessons.forEach(lesson => {
                    totalMinutes += parseInt(lesson.duration) || 0;
                });
            }
        });
        console.log('Durée calculée depuis les leçons:', totalMinutes, 'minutes');
    }
    
    // Fallback: Si aucune durée de leçon, essayer les autres champs
    if (totalMinutes === 0) {
        // Champs totalDurationHours/totalDurationMinutes (format Firebase)
        if (course.totalDurationHours > 0 || course.totalDurationMinutes > 0) {
            const h = parseInt(course.totalDurationHours) || 0;
            const m = parseInt(course.totalDurationMinutes) || 0;
            totalMinutes = h * 60 + m;
        }
        // Objet totalDuration (ancien format)
        else if (course.totalDuration && (course.totalDuration.hours > 0 || course.totalDuration.minutes > 0)) {
            const h = course.totalDuration.hours || 0;
            const m = course.totalDuration.minutes || 0;
            totalMinutes = h * 60 + m;
        }
    }
    
    // Formater la durée totale
    let durationText = '-';
    if (totalMinutes > 0) {
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        if (hours > 0 && minutes > 0) {
            durationText = `${hours}h ${minutes}min`;
        } else if (hours > 0) {
            durationText = `${hours}h`;
        } else {
            durationText = `${minutes}min`;
        }
    }
    
    // Afficher la même durée aux deux endroits
    document.getElementById('courseDuration').textContent = durationText;
    document.getElementById('infoTotalDuration').textContent = durationText;
    
    document.getElementById('infoCertificate').textContent = course.hasCertificate ? 'Oui' : 'Non';
    
    if (course.createdAt) {
        const date = course.createdAt.toDate ? course.createdAt.toDate() : new Date(course.createdAt);
        document.getElementById('infoCreatedAt').textContent = date.toLocaleDateString('fr-FR');
    }
    
    // Audience
    const audienceList = document.getElementById('courseAudience');
    if (course.targetAudience && course.targetAudience.length > 0) {
        audienceList.innerHTML = course.targetAudience.map(a => `<li>${a}</li>`).join('');
    }
    
    // Materials
    const materialsList = document.getElementById('courseMaterials');
    if (course.materials && course.materials.length > 0) {
        materialsList.innerHTML = course.materials.map(m => `<li>${m}</li>`).join('');
    }
    
    // Curriculum
    renderCurriculum(course.modules || []);
    
    // Settings
    renderSettings(course);
}

function getLevelLabel(level) {
    const levels = {
        'beginner': 'Débutant',
        'debutant': 'Débutant',
        'intermediate': 'Intermédiaire',
        'intermediaire': 'Intermédiaire',
        'advanced': 'Avancé',
        'avance': 'Avancé',
        'all': 'Tous niveaux',
        'tous': 'Tous niveaux'
    };
    return levels[level] || level || '-';
}

function renderCurriculum(modules) {
    const container = document.getElementById('curriculumList');
    
    if (!modules || modules.length === 0) {
        container.innerHTML = '<p class="empty-state">Aucun module dans ce cours</p>';
        return;
    }
    
    const isLoggedIn = currentUserId !== null;
    let html = '';
    
    // Message pour les visiteurs non connectés
    if (!isLoggedIn) {
        html += `
            <div class="curriculum-notice">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="16" x2="12" y2="12"/>
                    <line x1="12" y1="8" x2="12.01" y2="8"/>
                </svg>
                <span>Connectez-vous ou inscrivez-vous pour accéder au contenu complet du cours</span>
            </div>
        `;
    }
    
    modules.forEach((module, index) => {
        const lessonsCount = (module.lessons || []).length;
        const quizzesCount = (module.quizzes || []).length;
        
        html += `
            <div class="module-item">
                <div class="module-header" onclick="toggleModule(this)">
                    <div class="module-title">
                        <span style="color:#64748b;font-weight:600;">${index + 1}.</span>
                        <h4>${module.title || 'Module sans titre'}</h4>
                    </div>
                    <div style="display:flex;align-items:center;gap:15px;">
                        <span class="module-info">${lessonsCount} leçon(s), ${quizzesCount} quiz</span>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" style="transition:transform 0.2s;">
                            <polyline points="6 9 12 15 18 9"/>
                        </svg>
                    </div>
                </div>
                <div class="module-content">
                    ${renderLessons(module.lessons || [])}
                    ${renderQuizzes(module.quizzes || [])}
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

function renderLessons(lessons) {
    if (!lessons || lessons.length === 0) return '';
    
    const isLoggedIn = currentUserId !== null;
    
    return lessons.map(lesson => {
        const canAccess = isLoggedIn || lesson.freePreview;
        const lockIcon = !canAccess ? `
            <div class="lesson-lock" title="Connectez-vous pour accéder à cette leçon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
            </div>
        ` : '';
        
        return `
            <div class="lesson-item ${!canAccess ? 'locked' : ''}" ${canAccess ? '' : 'onclick="promptLogin()"'}>
                <div class="lesson-icon">
                    ${getLessonIcon(lesson.type)}
                </div>
                <div class="lesson-info">
                    <h5>${lesson.title || 'Leçon sans titre'}</h5>
                    <span>${lesson.duration || 0} min</span>
                </div>
                ${lesson.freePreview ? '<span class="lesson-badge">Aperçu gratuit</span>' : lockIcon}
            </div>
        `;
    }).join('');
}

function getLessonIcon(type) {
    switch(type) {
        case 'video':
            return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
        case 'text':
            return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
        case 'pdf':
            return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>';
        default:
            return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
    }
}

function renderQuizzes(quizzes) {
    if (!quizzes || quizzes.length === 0) return '';
    
    const isLoggedIn = currentUserId !== null;
    
    return quizzes.map(quiz => {
        const lockIcon = !isLoggedIn ? `
            <div class="lesson-lock" title="Connectez-vous pour accéder à ce quiz">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
            </div>
        ` : '';
        
        return `
            <div class="quiz-item ${!isLoggedIn ? 'locked' : ''}" ${isLoggedIn ? '' : 'onclick="promptLogin()"'}>
                <div class="quiz-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"/>
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                        <line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                </div>
                <div class="lesson-info">
                    <h5>${quiz.title || 'Quiz sans titre'}</h5>
                    <span>${(quiz.questions || []).length} questions • ${quiz.timeLimit || 0} min</span>
                </div>
                ${lockIcon}
            </div>
        `;
    }).join('');
}

// Fonction pour inviter à se connecter
function promptLogin() {
    openLoginModal();
}

function renderSettings(course) {
    const setYesNo = (id, value) => {
        const el = document.getElementById(id);
        el.textContent = value ? 'Oui' : 'Non';
        el.className = 'setting-value ' + (value ? 'yes' : 'no');
    };
    
    setYesNo('settingPublic', course.isPublic);
    setYesNo('settingQA', course.hasQA);
    setYesNo('settingDrip', course.dripEnabled);
    setYesNo('settingApproval', course.requireApproval);
    
    document.getElementById('settingMaxStudents').textContent = course.maxStudents || 'Illimité';
    document.getElementById('settingDeadline').textContent = course.enrollmentDeadline || 'Aucune';
    
    // Pricing
    const pricingType = course.pricing || 'free';
    document.getElementById('pricingType').textContent = pricingType === 'paid' ? 'Payant' : 'Gratuit';
    document.getElementById('pricingValue').textContent = (course.price || 0) + ' HTG';
    
    if (course.salePrice) {
        const saleEl = document.getElementById('pricingSale');
        saleEl.style.display = 'block';
        saleEl.innerHTML = `Promo: <strong>${course.salePrice} HTG</strong>`;
    }
    
    // Charger les étudiants inscrits
    loadEnrolledStudents();
}

// ============================================
// ÉTUDIANTS INSCRITS
// ============================================

async function loadEnrolledStudents() {
    const container = document.getElementById('enrolledStudents');
    
    try {
        if (typeof db === 'undefined') {
            container.innerHTML = '<p class="empty-state">Firebase non disponible</p>';
            return;
        }
        
        // Vérifier si l'utilisateur est connecté
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) {
            container.innerHTML = '<p class="empty-state">Connectez-vous pour voir les étudiants</p>';
            return;
        }
        
        // Chercher les inscriptions pour ce cours via la collection enrollments
        let students = [];
        
        try {
            // Méthode 1: Via enrollments (plus fiable)
            const enrollmentsSnapshot = await db.collection('enrollments')
                .where('courseId', '==', currentCourseId)
                .get();
            
            console.log('=== DEBUG ETUDIANTS (via enrollments) ===');
            console.log('Course ID recherché:', currentCourseId);
            console.log('Nombre d\'inscriptions:', enrollmentsSnapshot.size);
            
            if (!enrollmentsSnapshot.empty) {
                // Récupérer les IDs des utilisateurs inscrits
                const userIds = [];
                enrollmentsSnapshot.forEach(doc => {
                    const data = doc.data();
                    if (data.userId) userIds.push(data.userId);
                });
                
                // Charger les données utilisateurs par lots de 10 (limite Firestore)
                for (let i = 0; i < userIds.length; i += 10) {
                    const batch = userIds.slice(i, i + 10);
                    const usersSnapshot = await db.collection('users')
                        .where(firebase.firestore.FieldPath.documentId(), 'in', batch)
                        .get();
                    
                    usersSnapshot.forEach(doc => {
                        students.push({ id: doc.id, ...doc.data() });
                    });
                }
            }
        } catch (enrollError) {
            console.log('Fallback: recherche via champ courses');
            
            // Méthode 2: Via le champ courses dans users (fallback)
            try {
                const usersSnapshot = await db.collection('users')
                    .where('courses', 'array-contains', currentCourseId)
                    .get();
                
                usersSnapshot.forEach(doc => {
                    students.push({ id: doc.id, ...doc.data() });
                });
            } catch (usersError) {
                console.log('Impossible de charger les étudiants:', usersError.code);
            }
        }
        
        console.log('Total étudiants trouvés:', students.length);
        
        if (students.length === 0) {
            container.innerHTML = '<p class="empty-state">Aucun étudiant inscrit</p>';
            updateStudentsCount(0);
            return;
        }
        
        // Mettre à jour le compteur affiché
        document.getElementById('studentsCount').textContent = students.length;
        
        // Afficher les étudiants
        container.innerHTML = `
            <div class="students-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px; padding-bottom:10px; border-bottom:1px solid #e2e8f0;">
                <span style="color:#64748b; font-size:14px;">${students.length} étudiant(s) inscrit(s)</span>
            </div>
            <div class="students-grid" style="display:flex; flex-direction:column; gap:12px;">
                ${students.map(student => renderStudentCard(student)).join('')}
            </div>
        `;
        
        // Synchroniser le compteur dans Firebase si différent
        if (currentCourse && currentCourse.studentsCount !== students.length) {
            updateStudentsCount(students.length);
        }
        
    } catch (error) {
        console.error('Erreur chargement étudiants:', error);
        container.innerHTML = '<p class="empty-state">Erreur lors du chargement des étudiants</p>';
    }
}

async function updateStudentsCount(count) {
    try {
        if (typeof db !== 'undefined' && currentCourseId) {
            await db.collection('courses').doc(currentCourseId).update({
                studentsCount: count
            });
            console.log('Compteur étudiants mis à jour:', count);
        }
    } catch (error) {
        console.error('Erreur mise à jour compteur:', error);
    }
}

function renderStudentCard(student) {
    const initials = (student.name || student.email || 'U').substring(0, 2).toUpperCase();
    const progress = student.progress?.[currentCourseId] || {};
    const completionPercent = progress.completionPercent || 0;
    
    // Badge pour admin/formateur
    const roleBadge = student.role === 'admin' ? '<span style="background:#ef4444; color:white; font-size:10px; padding:2px 6px; border-radius:4px; margin-left:8px;">Admin</span>' :
                      student.role === 'formateur' ? '<span style="background:#3b82f6; color:white; font-size:10px; padding:2px 6px; border-radius:4px; margin-left:8px;">Formateur</span>' : '';
    
    // Date d'inscription
    let enrollDate = '-';
    if (progress.enrolledAt) {
        const date = progress.enrolledAt.toDate ? progress.enrolledAt.toDate() : new Date(progress.enrolledAt);
        enrollDate = date.toLocaleDateString('fr-FR');
    } else if (student.createdAt) {
        const date = student.createdAt.toDate ? student.createdAt.toDate() : new Date(student.createdAt);
        enrollDate = date.toLocaleDateString('fr-FR');
    }
    
    return `
        <div class="student-card" style="display:flex; align-items:center; gap:15px; padding:12px 15px; background:#f8fafc; border-radius:10px; transition:background 0.2s;">
            <div class="student-avatar" style="width:45px; height:45px; border-radius:50%; background:linear-gradient(135deg, #2d5a47, #4a7c59); display:flex; align-items:center; justify-content:center; color:white; font-weight:600; font-size:14px;">
                ${initials}
            </div>
            <div class="student-info" style="flex:1;">
                <div class="student-name" style="font-weight:600; color:#1e293b; margin-bottom:2px;">${student.name || 'Sans nom'}${roleBadge}</div>
                <div class="student-email" style="font-size:13px; color:#64748b;">${student.email || '-'}</div>
            </div>
            <div class="student-progress" style="text-align:right;">
                <div class="progress-bar" style="width:80px; height:6px; background:#e2e8f0; border-radius:3px; overflow:hidden; margin-bottom:4px;">
                    <div style="width:${completionPercent}%; height:100%; background:${completionPercent >= 100 ? '#22c55e' : '#d4a855'}; border-radius:3px;"></div>
                </div>
                <div style="font-size:12px; color:#64748b;">${completionPercent}% complété</div>
            </div>
            <div class="student-date" style="text-align:right; padding-left:15px; border-left:1px solid #e2e8f0;">
                <div style="font-size:12px; color:#94a3b8;">Inscrit le</div>
                <div style="font-size:13px; color:#475569; font-weight:500;">${enrollDate}</div>
            </div>
        </div>
    `;
}

// ============================================
// INTERACTIONS
// ============================================

function toggleModule(header) {
    const moduleItem = header.closest('.module-item');
    moduleItem.classList.toggle('expanded');
}

function editCourse() {
    window.location.href = '/course-builder.html?id=' + currentCourseId;
}

async function deleteCourse() {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce cours ? Cette action est irréversible.')) {
        return;
    }
    
    try {
        if (typeof db !== 'undefined') {
            await db.collection('courses').doc(currentCourseId).delete();
            alert('Cours supprimé avec succès');
        }
        // Rediriger vers le bon dashboard selon le rôle
        const userRole = localStorage.getItem('userRole') || 'student';
        if (userRole === 'admin') {
            window.location.href = '/dashboard-admin.html';
        } else if (userRole === 'formateur') {
            window.location.href = '/dashboard-formateur.html';
        } else {
            window.location.href = '/catalogue.html';
        }
    } catch (error) {
        console.error('Erreur suppression:', error);
        alert('Erreur lors de la suppression du cours');
    }
}

// ============================================
// ACHAT / INSCRIPTION
// ============================================

async function handleEnrollOrPurchase() {
    try {
        const user = firebase.auth().currentUser;
        
        if (!user) {
            // Afficher le modal de connexion au lieu de rediriger
            openLoginModal();
            return;
        }

        if (!currentCourse) {
            alert('Erreur: informations du cours non disponibles');
            return;
        }

        const courseId = currentCourse.id;
        const courseTitle = currentCourse.title;
        const price = currentCourse.salePrice || currentCourse.price || 0;

        // Si cours gratuit, inscription directe
        if (price <= 0) {
            await enrollFreeCourse(user.uid, courseId);
            return;
        }

        // Rediriger vers Stripe Checkout
        if (typeof showPaymentMethodModal === 'function') {
            showPaymentMethodModal({
                type: 'course',
                courseId: courseId,
                courseTitle: courseTitle,
                price: price
            });
        } else if (typeof handlePurchase === 'function') {
            // Fallback: utiliser l'ancienne méthode Stripe
            await handlePurchase(courseId, courseTitle, price);
        } else {
            alert('Le système de paiement n\'est pas configuré. Veuillez contacter l\'administrateur.');
        }

    } catch (error) {
        console.error('Erreur inscription/achat:', error);
        alert('Erreur: ' + error.message);
    }
}

async function enrollFreeCourse(userId, courseId) {
    try {
        // Mettre à jour le document utilisateur
        const userDoc = await db.collection('users').doc(userId).get();
        if (userDoc.exists) {
            const userData = userDoc.data();
            let currentCourses = userData.courses || [];
            
            if (!Array.isArray(currentCourses)) {
                currentCourses = [];
            }
            
            if (!currentCourses.includes(courseId)) {
                currentCourses.push(courseId);
                
                await db.collection('users').doc(userId).update({
                    courses: currentCourses,
                    [`progress.${courseId}`]: {
                        enrolled: true,
                        enrolledAt: firebase.firestore.FieldValue.serverTimestamp(),
                        completedLessons: [],
                        percentage: 0
                    }
                });
            }
        }

        // Créer l'enrollment
        await db.collection('enrollments').add({
            oderId: `ORD-${Date.now()}`,
            courseId: courseId,
            oderId: `FREE-${Date.now()}`,
            price: 0,
            enrolledAt: firebase.firestore.FieldValue.serverTimestamp(),
            status: 'active',
            paymentStatus: 'free'
        });

        // Incrémenter le compteur
        await db.collection('courses').doc(courseId).update({
            studentsCount: firebase.firestore.FieldValue.increment(1)
        });
        
        // Récupérer le titre du cours pour la notification
        const courseDoc = await db.collection('courses').doc(courseId).get();
        const courseTitle = courseDoc.exists ? courseDoc.data().title : 'Nouveau cours';
        
        // Créer une notification pour l'utilisateur
        await db.collection('notifications').add({
            userId: userId,
            message: `Félicitations ! Vous êtes inscrit au cours gratuit "${courseTitle}"`,
            type: 'enrollment',
            link: `course-learn.html?id=${courseId}`,
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        alert('🎉 Inscription réussie! Vous pouvez maintenant accéder au cours.');
        location.reload();

    } catch (error) {
        console.error('Erreur inscription gratuite:', error);
        throw error;
    }
}

async function checkEnrollmentStatus() {
    try {
        const user = firebase.auth().currentUser;
        const enrollBtn = document.getElementById('enrollBtn');
        const enrolledMessage = document.getElementById('enrolledMessage');
        const purchaseSection = document.getElementById('purchaseSection');

        if (!enrollBtn || !currentCourse) return;

        // Si l'utilisateur n'est pas connecté, afficher le bouton avec "Se connecter pour s'inscrire"
        if (!user) {
            const price = currentCourse.salePrice || currentCourse.price || 0;
            if (price > 0) {
                enrollBtn.innerHTML = `<span class="btn-icon">💳</span><span class="btn-text">Acheter - ${price} HTG</span>`;
                enrollBtn.classList.add('paid');
            } else {
                enrollBtn.innerHTML = `<span class="btn-icon">🔐</span><span class="btn-text">Se connecter pour s'inscrire</span>`;
            }
            return;
        }

        // Vérifier si l'utilisateur est inscrit
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (userDoc.exists) {
            const userData = userDoc.data();
            const courses = userData.courses || [];
            
            if (courses.includes(currentCourse.id)) {
                // Utilisateur déjà inscrit
                enrollBtn.style.display = 'none';
                enrolledMessage.style.display = 'block';
                
                // Ajouter un bouton pour commencer le cours
                const startBtn = document.createElement('a');
                startBtn.href = '/course-learn?id=' + currentCourse.id;
                startBtn.className = 'btn-start-course';
                startBtn.innerHTML = '▶️ Commencer le cours';
                purchaseSection.appendChild(startBtn);
                return;
            }
        }

        // Utilisateur non inscrit - configurer le bouton
        const price = currentCourse.salePrice || currentCourse.price || 0;
        
        if (price > 0) {
            enrollBtn.innerHTML = `<span class="btn-icon">💳</span><span class="btn-text">Acheter - ${price} HTG</span>`;
            enrollBtn.classList.add('paid');
        } else {
            enrollBtn.innerHTML = `<span class="btn-icon">✨</span><span class="btn-text">S'inscrire gratuitement</span>`;
        }

    } catch (error) {
        console.error('Erreur vérification inscription:', error);
    }
}

// ============================================
// MODAL FUNCTIONS
// ============================================

function openLoginModal() {
    document.getElementById('loginModal').classList.add('active');
}

function closeLoginModal() {
    document.getElementById('loginModal').classList.remove('active');
}

function openSignupModal() {
    closeLoginModal();
    document.getElementById('signupModal').classList.add('active');
}

function closeSignupModal() {
    document.getElementById('signupModal').classList.remove('active');
}

function showNotification(message, type) {
    type = type || 'info';
    var notification = document.createElement('div');
    notification.textContent = message;
    notification.style.cssText = 'position:fixed;top:20px;right:20px;padding:15px 20px;border-radius:5px;font-size:14px;font-weight:600;z-index:9999;box-shadow:0 4px 12px rgba(0,0,0,0.15);';
    
    if (type === 'success') {
        notification.style.backgroundColor = '#4caf50';
        notification.style.color = '#fff';
    } else if (type === 'error') {
        notification.style.backgroundColor = '#f44336';
        notification.style.color = '#fff';
    } else {
        notification.style.backgroundColor = '#3e64de';
        notification.style.color = '#fff';
    }

    document.body.appendChild(notification);

    setTimeout(function() {
        notification.remove();
    }, 3000);
}

// Fermer les modals si on clique en dehors
document.addEventListener('click', function(e) {
    const loginModal = document.getElementById('loginModal');
    const signupModal = document.getElementById('signupModal');
    if (e.target === loginModal) {
        closeLoginModal();
    }
    if (e.target === signupModal) {
        closeSignupModal();
    }
});

// Gérer le formulaire de connexion
document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;
            const submitBtn = e.target.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            
            submitBtn.disabled = true;
            submitBtn.textContent = 'Connexion...';
            
            try {
                await firebase.auth().signInWithEmailAndPassword(email, password);
                showNotification('Connexion réussie!', 'success');
                closeLoginModal();
                
                // Actualiser la page pour mettre à jour l'interface
                setTimeout(() => {
                    location.reload();
                }, 500);
            } catch (error) {
                console.error('Erreur connexion:', error);
                showNotification('Erreur: ' + (error.message || 'Email ou mot de passe incorrect'), 'error');
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        });
    }
    
    // Gérer le formulaire d'inscription
    const signupForm = document.getElementById('signupForm');
    if (signupForm) {
        signupForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const name = document.getElementById('signupName').value;
            const email = document.getElementById('signupEmail').value;
            const password = document.getElementById('signupPassword').value;
            const confirmPassword = document.getElementById('signupConfirmPassword').value;
            const submitBtn = e.target.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            
            if (password !== confirmPassword) {
                showNotification('Les mots de passe ne correspondent pas', 'error');
                return;
            }
            
            if (password.length < 6) {
                showNotification('Le mot de passe doit contenir au moins 6 caractères', 'error');
                return;
            }
            
            submitBtn.disabled = true;
            submitBtn.textContent = 'Création du compte...';
            
            try {
                // Créer le compte
                const userCredential = await firebase.auth().createUserWithEmailAndPassword(email, password);
                const user = userCredential.user;
                
                // Mettre à jour le profil
                await user.updateProfile({ displayName: name });
                
                // Créer le document utilisateur dans Firestore
                await db.collection('users').doc(user.uid).set({
                    name: name,
                    email: email,
                    role: 'student',
                    courses: [],
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                showNotification('Compte créé avec succès! Bienvenue ' + name + '!', 'success');
                closeSignupModal();
                
                // Actualiser la page
                setTimeout(() => {
                    location.reload();
                }, 500);
            } catch (error) {
                console.error('Erreur inscription:', error);
                let errorMessage = 'Erreur lors de la création du compte';
                if (error.code === 'auth/email-already-in-use') {
                    errorMessage = 'Cet email est déjà utilisé';
                } else if (error.code === 'auth/weak-password') {
                    errorMessage = 'Le mot de passe est trop faible';
                } else if (error.code === 'auth/invalid-email') {
                    errorMessage = 'Email invalide';
                }
                showNotification(errorMessage, 'error');
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        });
    }
});

// Exposer les fonctions
window.handleEnrollOrPurchase = handleEnrollOrPurchase;
window.checkEnrollmentStatus = checkEnrollmentStatus;
window.openLoginModal = openLoginModal;
window.closeLoginModal = closeLoginModal;
window.openSignupModal = openSignupModal;
window.closeSignupModal = closeSignupModal;
window.promptLogin = promptLogin;
window.toggleModule = toggleModule;
