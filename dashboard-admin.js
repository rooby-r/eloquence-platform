// ============================================
// DASHBOARD ADMIN - JavaScript
// ============================================

// Helper pour localStorage securise (evite NS_ERROR_FILE_CORRUPTED Firefox)
function safeGetItem(key) {
    try {
        return localStorage.getItem(key);
    } catch (e) {
        console.error('Erreur localStorage.getItem:', e);
        try {
            return sessionStorage.getItem(key);
        } catch (e2) {
            return null;
        }
    }
}

function safeSetItem(key, value) {
    try {
        localStorage.setItem(key, value);
        return true;
    } catch (e) {
        console.error('Erreur localStorage.setItem:', e);
        try {
            sessionStorage.setItem(key, value);
            return true;
        } catch (e2) {
            return false;
        }
    }
}

function safeClear() {
    try {
        localStorage.clear();
    } catch (e) {
        try {
            sessionStorage.clear();
        } catch (e2) {}
    }
}

var currentUser = null;

document.addEventListener('DOMContentLoaded', function() {
    console.log('=== DASHBOARD ADMIN DEMARRE ===');
    
    try {
        // Initialiser navigation EN PREMIER
        initNavigation();
        console.log('Navigation initialisée');
        
        // Initialiser sidebar toggle
        initSidebarToggle();
        console.log('Sidebar toggle initialisé');
        
        // Initialiser logout
        initLogout();
        console.log('Logout initialisé');
        
        // Initialiser tabs
        initTabs();
        console.log('Tabs initialisés');
        
        // Vérifier l'authentification admin EN DERNIER
        checkAdminAuth();
        console.log('Auth vérifié');
        
    } catch (error) {
        console.error('Erreur initialisation:', error);
    }
});

// ============================================
// AUTHENTIFICATION ADMIN
// ============================================

function checkAdminAuth() {
    console.log('Checking admin auth...');
    
    // En mode file://, ne pas rediriger (mode test local)
    if (window.location.protocol === 'file:') {
        console.log('Mode fichier local - pas de redirection');
        loadMockData();
        updateAdminInterface();
        return;
    }
    
    // Utiliser UNIQUEMENT Firebase pour l'authentification
    if (typeof firebase !== 'undefined' && firebase.auth) {
        firebase.auth().onAuthStateChanged(async function(user) {
            if (user) {
                currentUser = user;
                console.log('Firebase user logged in:', user.uid);
                
                // Vérifier le rôle de l'utilisateur
                try {
                    const userDoc = await db.collection('users').doc(user.uid).get();
                    if (userDoc.exists) {
                        const userData = userDoc.data();
                        const userRole = userData.role || 'student';
                        
                        console.log('Rôle trouvé dans Firebase:', userRole);
                        
                        // Seuls les admins peuvent accéder au dashboard admin
                        if (userRole !== 'admin') {
                            console.log('Accès refusé - rôle:', userRole);
                            alert('Accès refusé. Cette page est réservée aux administrateurs.');
                            window.location.replace('/dashboard.html');
                            return;
                        }
                        
                        console.log('Accès autorisé - rôle:', userRole);
                        loadAdminData();
                        updateAdminInterface();
                    } else {
                        // Document utilisateur n'existe pas - accès refusé
                        console.log('Document utilisateur non trouvé - accès refusé');
                        alert('Accès refusé. Cette page est réservée aux administrateurs.');
                        window.location.replace('/dashboard.html');
                        return;
                    }
                } catch (error) {
                    console.error('Erreur vérification rôle:', error);
                    alert('Erreur de vérification. Accès refusé.');
                    window.location.replace('/dashboard.html');
                    return;
                }
            } else {
                console.log('Not logged in via Firebase, redirecting...');
                window.location.replace('/');
            }
        });
    } else {
        // Firebase non disponible - mode test
        console.log('Firebase not available, loading mock data');
        loadMockData();
        updateAdminInterface();
    }
}

// ============================================
// CHARGER DONNÉES ADMIN
// ============================================

async function loadAdminData() {
    try {
        console.log('=== CHARGEMENT DONNÉES ADMIN ===');
        console.log('db disponible:', typeof db !== 'undefined');
        console.log('getGlobalStats disponible:', typeof getGlobalStats !== 'undefined');
        
        if (typeof db === 'undefined') {
            console.error('ERREUR: db non défini! Firebase non initialisé?');
            return;
        }
        
        showLoading(true);
        
        // Charger les statistiques globales
        console.log('Appel getGlobalStats...');
        const stats = await getGlobalStats();
        console.log('Résultat getGlobalStats:', stats);
        
        if (stats.success) {
            console.log('Stats data:', stats.data);
            updateDashboardStats(stats.data);
        } else {
            console.error('Erreur getGlobalStats:', stats.message);
        }
        
        // Charger les activités récentes
        console.log('Chargement activités...');
        await loadRecentActivities();
        
        // Charger les formateurs
        console.log('Chargement formateurs...');
        await loadFormateurs();
        
        // Charger les étudiants
        console.log('Chargement étudiants...');
        await loadEtudiants();
        
        // Charger les événements
        console.log('Chargement événements...');
        await loadEvents();
        
        // Corriger les cours sans nom de formateur (migration)
        if (typeof fixCoursesFormateurNames === 'function') {
            await fixCoursesFormateurNames();
        }
        
        // Corriger le nombre d'étudiants par cours
        if (typeof fixCoursesStudentCount === 'function') {
            await fixCoursesStudentCount();
        }
        
        // Calculer les notes moyennes des cours
        if (typeof fixCoursesRatings === 'function') {
            await fixCoursesRatings();
        }
        
        // Charger les cours
        console.log('Chargement cours...');
        await loadCours();
        
        // Charger les filières
        console.log('Chargement filières...');
        await loadFilieres();
        
        // Charger les données de comptabilité
        console.log('Chargement comptabilité...');
        await loadAccountingData();
        
        // Charger les paramètres de la plateforme
        console.log('Chargement paramètres plateforme...');
        await loadPlatformSettings();
        
        console.log('=== CHARGEMENT TERMINÉ ===');
        showLoading(false);
    } catch (error) {
        console.error('Erreur chargement données admin:', error);
        console.error('Stack:', error.stack);
        loadMockData();
        showLoading(false);
    }
}

function loadMockData() {
    // Charger les vraies données depuis Firebase même en mode local
    loadAdminData();
}

// ============================================
// METTRE À JOUR STATISTIQUES
// ============================================

function updateDashboardStats(stats) {
    // Header stats
    document.getElementById('totalFormateurs').textContent = stats.totalFormateurs || 0;
    document.getElementById('totalEtudiants').textContent = stats.totalUsers || 0;
    document.getElementById('totalCours').textContent = stats.totalCourses || 0;
    
    // Badges sidebar
    document.getElementById('formateursBadge').textContent = stats.totalFormateurs || 0;
    document.getElementById('etudiantsBadge').textContent = stats.totalUsers || 0;
    document.getElementById('coursBadge').textContent = stats.totalCourses || 0;
    
    // Stat cards - vraies données uniquement
    document.getElementById('activeFormateurs').textContent = stats.totalFormateurs || 0;
    document.getElementById('activeEtudiants').textContent = stats.totalUsers || 0;
    document.getElementById('publishedCourses').textContent = stats.publishedCourses || stats.totalCourses || 0;
    document.getElementById('totalRevenue').textContent = formatCurrency(stats.totalRevenue || 0);
    
    // Statistics page - vraies données uniquement
    document.getElementById('monthlySignups').textContent = stats.monthlySignups || 0;
    document.getElementById('completionRate').textContent = (stats.completionRate || 0) + '%';
    document.getElementById('avgRating').textContent = (stats.avgRating || 0) + '/5';
    document.getElementById('monthlyRevenue').textContent = formatCurrency(stats.monthlyRevenue || 0);
    
    // Mettre à jour les tendances de la section Statistiques
    updateStatsTrends(stats);
    
    // Mettre à jour les indicateurs de tendance (ce mois)
    updateTrendIndicators(stats);
    
    // Render charts
    renderSignupsChart();
    renderPopularCourses();
}

// Mettre à jour les tendances dans la section Statistiques
function updateStatsTrends(stats) {
    // Tendance des inscriptions
    const signupsTrend = document.getElementById('signupsTrend');
    if (signupsTrend) {
        const change = stats.signupsChange || 0;
        if (change > 0) {
            signupsTrend.textContent = `+${change}% vs mois dernier`;
            signupsTrend.className = 'trend positive';
        } else if (change < 0) {
            signupsTrend.textContent = `${change}% vs mois dernier`;
            signupsTrend.className = 'trend negative';
        } else {
            signupsTrend.textContent = 'Stable vs mois dernier';
            signupsTrend.className = 'trend neutral';
        }
    }
    
    // Tendance du taux de complétion
    const completionTrend = document.getElementById('completionTrend');
    if (completionTrend) {
        const rate = stats.completionRate || 0;
        if (rate > 50) {
            completionTrend.textContent = 'Bon taux';
            completionTrend.className = 'trend positive';
        } else if (rate > 0) {
            completionTrend.textContent = 'En progression';
            completionTrend.className = 'trend neutral';
        } else {
            completionTrend.textContent = 'Aucune donnée';
            completionTrend.className = 'trend neutral';
        }
    }
    
    // Tendance de la note moyenne
    const ratingTrend = document.getElementById('ratingTrend');
    if (ratingTrend) {
        const rating = stats.avgRating || 0;
        if (rating >= 4) {
            ratingTrend.textContent = 'Excellent';
            ratingTrend.className = 'trend positive';
        } else if (rating >= 3) {
            ratingTrend.textContent = 'Bon';
            ratingTrend.className = 'trend neutral';
        } else if (rating > 0) {
            ratingTrend.textContent = 'Améliorable';
            ratingTrend.className = 'trend negative';
        } else {
            ratingTrend.textContent = 'Pas encore noté';
            ratingTrend.className = 'trend neutral';
        }
    }
    
    // Tendance des revenus
    const revenueTrend = document.getElementById('revenueTrend');
    if (revenueTrend) {
        const monthlyRev = stats.monthlyRevenue || 0;
        const totalRev = stats.totalRevenue || 0;
        if (monthlyRev > 0) {
            const percent = totalRev > 0 ? Math.round((monthlyRev / totalRev) * 100) : 0;
            revenueTrend.textContent = `${percent}% du total`;
            revenueTrend.className = 'trend positive';
        } else {
            revenueTrend.textContent = 'Aucun revenu ce mois';
            revenueTrend.className = 'trend neutral';
        }
    }
}

// Mettre à jour les indicateurs "+X ce mois"
function updateTrendIndicators(stats) {
    const formateursTrend = document.getElementById('formateursTrend');
    const etudiantsTrend = document.getElementById('etudiantsTrend');
    const coursTrend = document.getElementById('coursTrend');
    const revenuTrend = document.getElementById('revenuTrend');
    
    if (formateursTrend) formateursTrend.textContent = '+0 ce mois';
    if (etudiantsTrend) etudiantsTrend.textContent = '+' + (stats.monthlySignups || 0) + ' ce mois';
    if (coursTrend) coursTrend.textContent = '+0 ce mois';
    if (revenuTrend) revenuTrend.textContent = '+0% ce mois';
}

// ============================================
// CHARGER ACTIVITÉS RÉCENTES
// ============================================

async function loadRecentActivities() {
    const container = document.getElementById('recentActivities');
    if (!container) return;
    
    // Helper timeout
    const withTimeout = (promise, ms) => Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), ms))
    ]);
    
    try {
        console.log('Début loadRecentActivities...');
        const activities = [];
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        
        // 1. Récupérer les formateurs récents (sans orderBy pour éviter les problèmes d'index)
        try {
            console.log('Récupération formateurs...');
            const formateursSnapshot = await withTimeout(
                db.collection('users')
                    .where('role', '==', 'formateur')
                    .limit(5)
                    .get(),
                8000
            );
            console.log('Formateurs chargés:', formateursSnapshot.size);
            
            console.log('Formateurs trouvés:', formateursSnapshot.size);
            formateursSnapshot.forEach(doc => {
                const data = doc.data();
                if (data.createdAt) {
                    const date = data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt);
                    activities.push({
                        type: 'formateur',
                        message: `Nouveau formateur: ${data.name || data.email || 'Inconnu'}`,
                        date: date,
                        icon: 'green'
                    });
                }
            });
        } catch (e) {
            console.log('Erreur formateurs:', e.message);
        }
        
        // 2. Récupérer les cours publiés récemment
        try {
            console.log('Récupération cours...');
            const coursSnapshot = await withTimeout(
                db.collection('courses')
                    .limit(5)
                    .get(),
                8000
            );
            console.log('Cours chargés:', coursSnapshot.size);
            
            console.log('Cours trouvés:', coursSnapshot.size);
            coursSnapshot.forEach(doc => {
                const data = doc.data();
                const date = data.createdAt ? 
                    (data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt)) : 
                    new Date();
                activities.push({
                    type: 'course',
                    message: `Cours: ${data.title || 'Sans titre'}`,
                    date: date,
                    icon: 'blue'
                });
            });
        } catch (e) {
            console.log('Erreur cours:', e.message);
        }
        
        // 3. Récupérer les utilisateurs récents
        try {
            console.log('Récupération étudiants...');
            const studentsSnapshot = await withTimeout(
                db.collection('users')
                    .limit(20)
                    .get(),
                8000
            );
            console.log('Étudiants chargés:', studentsSnapshot.size);
            
            console.log('Users trouvés:', studentsSnapshot.size);
            let todayStudents = 0;
            let recentStudentDate = null;
            studentsSnapshot.forEach(doc => {
                const data = doc.data();
                if (data.role === 'student' || !data.role) {
                    if (data.createdAt) {
                        const date = data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt);
                        if (date >= today) {
                            todayStudents++;
                            if (!recentStudentDate || date > recentStudentDate) {
                                recentStudentDate = date;
                            }
                        }
                    }
                }
            });
            
            if (todayStudents > 0) {
                activities.push({
                    type: 'students',
                    message: `${todayStudents} nouveau${todayStudents > 1 ? 'x' : ''} étudiant${todayStudents > 1 ? 's' : ''} inscrit${todayStudents > 1 ? 's' : ''}`,
                    date: recentStudentDate || today,
                    icon: 'yellow'
                });
            }
        } catch (e) {
            console.log('Erreur étudiants:', e.message);
        }
        
        console.log('Total activités:', activities.length);
        
        // Trier par date décroissante et limiter à 5
        activities.sort((a, b) => b.date - a.date);
        const topActivities = activities.slice(0, 5);
        
        // Afficher
        if (topActivities.length === 0) {
            container.innerHTML = '<p style="text-align:center; color:#64748b; padding:20px;">Aucune activité récente</p>';
            return;
        }
        
        container.innerHTML = topActivities.map(activity => `
            <div class="activity-item">
                <div class="activity-icon ${activity.icon}">
                    ${getActivityIcon(activity.type)}
                </div>
                <div class="activity-content">
                    <p>${activity.message}</p>
                    <span class="activity-time">${formatActivityTime(activity.date)}</span>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Erreur chargement activités:', error);
        container.innerHTML = '<p style="text-align:center; color:#64748b; padding:20px;">Aucune activité récente</p>';
    }
}

function getActivityIcon(type) {
    switch(type) {
        case 'formateur':
            return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="8.5" cy="7" r="4"></circle>
                <line x1="20" y1="8" x2="20" y2="14"></line>
                <line x1="23" y1="11" x2="17" y2="11"></line>
            </svg>`;
        case 'course':
            return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
            </svg>`;
        case 'students':
        case 'enrollment':
            return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            </svg>`;
        default:
            return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
            </svg>`;
    }
}

function formatActivityTime(date) {
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return 'À l\'instant';
    if (minutes < 60) return `Il y a ${minutes} minute${minutes > 1 ? 's' : ''}`;
    if (hours < 24) return `Il y a ${hours} heure${hours > 1 ? 's' : ''}`;
    if (days === 0) return 'Aujourd\'hui';
    if (days === 1) return 'Hier';
    if (days < 7) return `Il y a ${days} jour${days > 1 ? 's' : ''}`;
    
    return date.toLocaleDateString('fr-FR');
}

// ============================================
// CHARGER FORMATEURS
// ============================================

async function loadFormateurs() {
    try {
        console.log('=== Chargement des formateurs ===');
        const result = await getFormateurs();
        console.log('Résultat getFormateurs:', result);
        
        if (result.success && result.data && result.data.length > 0) {
            console.log('Formateurs Firebase:', result.data.length);
            
            // Calculer les statistiques réelles pour chaque formateur
            const formateursWithStats = await calculateFormateursStats(result.data);
            
            renderFormateurs(formateursWithStats);
            populateFormateurSelect(result.data);
            document.getElementById('formateursBadge').textContent = result.data.length;
        } else {
            console.log('Pas de formateurs trouvés');
            renderFormateurs([]);
            document.getElementById('formateursBadge').textContent = '0';
        }
    } catch (error) {
        console.error('Erreur chargement formateurs:', error);
        renderFormateurs([]);
    }
}

// Calculer les vraies statistiques pour chaque formateur
async function calculateFormateursStats(formateurs) {
    try {
        // Récupérer tous les cours
        const coursesSnapshot = await db.collection('courses').get();
        const courses = [];
        coursesSnapshot.forEach(doc => {
            courses.push({ id: doc.id, ...doc.data() });
        });
        
        // Pour chaque formateur, calculer ses stats
        const formateursWithStats = formateurs.map(formateur => {
            // Trouver les cours de ce formateur (par ID ou par email ou par nom)
            const formateurCourses = courses.filter(course => {
                return course.formateurId === formateur.id || 
                       course.formateurEmail === formateur.email ||
                       course.formateur === formateur.name ||
                       course.formateurName === formateur.name;
            });
            
            // Nombre de cours
            const coursesCount = formateurCourses.length;
            
            // Nombre total d'étudiants dans ses cours
            const studentsCount = formateurCourses.reduce((total, course) => {
                return total + (course.studentsCount || 0);
            }, 0);
            
            // Note moyenne des cours
            let totalRating = 0;
            let ratedCoursesCount = 0;
            formateurCourses.forEach(course => {
                if (course.rating && course.rating > 0) {
                    totalRating += course.rating;
                    ratedCoursesCount++;
                }
            });
            const avgRating = ratedCoursesCount > 0 ? (totalRating / ratedCoursesCount).toFixed(1) : 0;
            
            return {
                ...formateur,
                coursesCount: coursesCount,
                studentsCount: studentsCount,
                rating: avgRating
            };
        });
        
        return formateursWithStats;
    } catch (error) {
        console.error('Erreur calcul stats formateurs:', error);
        return formateurs;
    }
}

function renderFormateurs(formateurs) {
    const tbody = document.getElementById('formateursTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (!formateurs || formateurs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:40px;color:#666;">Aucun formateur. Cliquez sur "Ajouter un Formateur" pour en créer un.</td></tr>';
        return;
    }
    
    formateurs.forEach(function(formateur) {
        const initials = (formateur.name || 'F').split(' ').map(n => n[0]).join('').toUpperCase();
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <div class="user-cell">
                    <div class="avatar">${initials}</div>
                    <span class="name">${formateur.name || 'Formateur'}</span>
                </div>
            </td>
            <td>${formateur.email || '-'}</td>
            <td>${formateur.specialty || '-'}</td>
            <td>${formateur.coursesCount || 0}</td>
            <td>${formateur.studentsCount || 0}</td>
            <td>${formateur.rating || 0}/5</td>
            <td><span class="status-badge ${formateur.status || 'active'}">${formateur.status === 'inactive' ? 'Inactif' : 'Actif'}</span></td>
            <td>
                <div class="action-btns">
                    <button class="edit-btn" onclick="editFormateur('${formateur.id}')">Modifier</button>
                    <button class="delete-btn" onclick="deleteFormateur('${formateur.id}')">Supprimer</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// Fonction mock supprimée - utilisation des vraies données Firebase uniquement

function populateFormateurSelect(formateurs) {
    const select = document.getElementById('courseFormateurSelect');
    if (!select) return;
    
    select.innerHTML = '<option value="">Sélectionner...</option>';
    formateurs.forEach(function(f) {
        select.innerHTML += `<option value="${f.id}">${f.name}</option>`;
    });
}

// ============================================
// CHARGER ÉTUDIANTS
// ============================================

async function loadEtudiants() {
    try {
        const result = await getAllUsers();
        if (result.success) {
            // Filtrer uniquement les vrais étudiants (exclure admin et formateur)
            let students = result.data.filter(u => {
                const role = (u.role || '').toLowerCase();
                // Exclure les admins et formateurs
                if (role === 'admin' || role === 'formateur') {
                    return false;
                }
                // Inclure seulement si c'est explicitement student ou si pas de rôle défini
                return role === 'student' || role === '' || !u.role;
            });
            
            // Dédupliquer par email (garder celui avec le plus de cours/progression)
            const emailMap = new Map();
            students.forEach(student => {
                const email = student.email?.toLowerCase();
                if (!email) return;
                
                const existing = emailMap.get(email);
                if (!existing) {
                    emailMap.set(email, student);
                } else {
                    // Garder celui avec le plus de cours ou de progression
                    const existingCourses = existing.courses?.length || 0;
                    const currentCourses = student.courses?.length || 0;
                    const existingProgress = Object.keys(existing.progress || {}).length;
                    const currentProgress = Object.keys(student.progress || {}).length;
                    
                    if (currentCourses > existingCourses || currentProgress > existingProgress) {
                        emailMap.set(email, student);
                    }
                }
            });
            
            students = Array.from(emailMap.values());
            
            console.log('Étudiants filtrés (sans doublons):', students.length, students.map(s => ({ name: s.name, email: s.email, role: s.role })));
            
            // Calculer les vraies statistiques pour chaque étudiant
            const studentsWithStats = await calculateStudentsStats(students);
            
            console.log('Étudiants avec stats:', studentsWithStats.map(s => ({ name: s.name, completionRate: s.completionRate })));
            
            renderEtudiants(studentsWithStats);
            document.getElementById('etudiantsBadge').textContent = students.length;
        } else {
            renderEtudiants([]);
            document.getElementById('etudiantsBadge').textContent = '0';
        }
    } catch (error) {
        console.error('Erreur chargement étudiants:', error);
        renderEtudiants([]);
    }
}

// Calculer les vraies statistiques pour chaque étudiant
async function calculateStudentsStats(students) {
    try {
        // Récupérer tous les cours pour calculer la progression
        const coursesSnapshot = await db.collection('courses').get();
        const coursesMap = {};
        coursesSnapshot.forEach(doc => {
            const data = doc.data();
            // Compter le nombre total de leçons dans le cours
            let totalLessons = 0;
            if (data.modules && Array.isArray(data.modules)) {
                data.modules.forEach(module => {
                    if (module.lessons && Array.isArray(module.lessons)) {
                        totalLessons += module.lessons.length;
                    }
                });
            }
            coursesMap[doc.id] = {
                ...data,
                totalLessons: totalLessons || 1 // Minimum 1 pour éviter division par 0
            };
        });
        
        console.log('Courses map:', coursesMap);
        
        // Pour chaque étudiant, calculer ses stats
        const studentsWithStats = students.map(student => {
            console.log('Calcul stats pour:', student.name, 'Progress data:', student.progress);
            
            // Nombre de cours inscrits
            const enrolledCourses = student.courses || [];
            const coursesCount = enrolledCourses.length;
            
            // Calculer la progression moyenne sur tous les cours
            let totalProgress = 0;
            let totalPoints = 0;
            let coursesWithProgress = 0;
            
            if (student.progress && typeof student.progress === 'object') {
                Object.keys(student.progress).forEach(courseId => {
                    const courseProgress = student.progress[courseId];
                    console.log('Course progress for', courseId, ':', courseProgress);
                    
                    if (courseProgress) {
                        let coursePercent = 0;
                        
                        // Si percentage est stocké (nom utilisé dans course-learn.html)
                        if (courseProgress.percentage !== undefined && courseProgress.percentage > 0) {
                            coursePercent = courseProgress.percentage;
                            console.log('Using percentage:', coursePercent);
                        }
                        // Sinon si completionPercent est stocké (ancien nom)
                        else if (courseProgress.completionPercent !== undefined && courseProgress.completionPercent > 0) {
                            coursePercent = courseProgress.completionPercent;
                            console.log('Using completionPercent:', coursePercent);
                        } 
                        // Sinon calculer à partir des leçons complétées
                        else if (courseProgress.completedLessons) {
                            const completedLessons = Array.isArray(courseProgress.completedLessons) 
                                ? courseProgress.completedLessons 
                                : [];
                            const completed = completedLessons.length;
                            
                            if (completed > 0) {
                                // Utiliser le cours correspondant ou un total estimé
                                const total = coursesMap[courseId]?.totalLessons || completed;
                                coursePercent = Math.round((completed / total) * 100);
                                console.log('Calculated from completedLessons:', completed, '/', total, '=', coursePercent);
                            }
                        }
                        
                        if (coursePercent > 0) {
                            totalProgress += coursePercent;
                            coursesWithProgress++;
                        }
                        
                        // Points accumulés
                        if (courseProgress.points) {
                            totalPoints += courseProgress.points;
                        }
                    }
                });
            }
            
            // Moyenne de progression (sur les cours avec progression, ou les cours inscrits)
            const divisor = coursesWithProgress > 0 ? coursesWithProgress : (coursesCount > 0 ? coursesCount : 1);
            const avgProgress = Math.round(totalProgress / divisor);
            
            console.log('Total progress:', totalProgress, 'Divisor:', divisor, 'Average:', avgProgress);
            
            // Points totaux (utiliser les points stockés ou calculés)
            const points = student.points || totalPoints || 0;
            
            // Dernière activité
            let lastActivity = null;
            if (student.lastLogin) {
                lastActivity = student.lastLogin;
            } else if (student.lastActivity) {
                lastActivity = student.lastActivity;
            } else if (student.updatedAt) {
                lastActivity = student.updatedAt;
            } else if (student.createdAt) {
                lastActivity = student.createdAt;
            }
            
            return {
                ...student,
                coursesCount: coursesCount,
                completionRate: avgProgress,
                points: points,
                lastActivity: lastActivity
            };
        });
        
        return studentsWithStats;
    } catch (error) {
        console.error('Erreur calcul stats étudiants:', error);
        return students;
    }
}

function renderEtudiants(etudiants) {
    const tbody = document.getElementById('etudiantsTableBody');
    if (!tbody) return;
    
    console.log('=== RENDER ETUDIANTS ===');
    console.log('Nombre d\'étudiants à afficher:', etudiants.length);
    
    tbody.innerHTML = '';
    
    if (!etudiants || etudiants.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:40px;color:#666;">Aucun étudiant inscrit pour le moment.</td></tr>';
        return;
    }
    
    etudiants.forEach(function(etudiant) {
        console.log('Affichage étudiant:', etudiant.name, 'completionRate:', etudiant.completionRate, 'courses:', etudiant.coursesCount);
        
        const initials = (etudiant.name || 'E').split(' ').map(n => n[0]).join('').toUpperCase();
        const coursesCount = etudiant.coursesCount || etudiant.courses?.length || 0;
        const progress = etudiant.completionRate || 0;
        const points = etudiant.points || 0;
        
        // Formater la dernière activité
        let lastLogin = 'Récemment';
        if (etudiant.lastActivity) {
            const date = etudiant.lastActivity.toDate ? etudiant.lastActivity.toDate() : new Date(etudiant.lastActivity);
            lastLogin = date.toLocaleDateString('fr-FR');
        }
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <div class="user-cell">
                    <div class="avatar">${initials}</div>
                    <span class="name">${etudiant.name || 'Étudiant'}</span>
                </div>
            </td>
            <td>${etudiant.email || '-'}</td>
            <td>${coursesCount} cours</td>
            <td>
                <div style="display:flex;align-items:center;gap:10px;">
                    <div style="width:100px;height:8px;background:#eee;border-radius:4px;overflow:hidden;">
                        <div style="width:${progress}%;height:100%;background:linear-gradient(90deg,#10b981,#3d6b5d);border-radius:4px;"></div>
                    </div>
                    <span>${progress}%</span>
                </div>
            </td>
            <td>${points} pts</td>
            <td>${lastLogin}</td>
            <td>
                <div class="action-btns">
                    <button class="edit-btn" onclick="viewEtudiant('${etudiant.id}')">Voir</button>
                    <button class="delete-btn" onclick="deleteEtudiant('${etudiant.id}')">Supprimer</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// Fonction mock supprimée - utilisation des vraies données Firebase uniquement

// ============================================
// CHARGER COURS
// ============================================

async function loadCours() {
    try {
        const result = await getCourses();
        if (result.success && result.data) {
            // Calculer le revenu réel de chaque cours depuis les enrollments
            const coursesWithRevenue = await calculateCoursesRevenue(result.data);
            renderCours(coursesWithRevenue);
            document.getElementById('coursBadge').textContent = result.data.length;
        } else {
            renderCours([]);
            document.getElementById('coursBadge').textContent = '0';
        }
    } catch (error) {
        console.error('Erreur chargement cours:', error);
        renderCours([]);
    }
}

async function calculateCoursesRevenue(courses) {
    try {
        // Récupérer toutes les inscriptions payées
        const enrollmentsSnapshot = await db.collection('enrollments').get();
        
        // Calculer le revenu par cours
        const revenueByCoursе = {};
        
        enrollmentsSnapshot.docs.forEach(doc => {
            const enrollment = doc.data();
            const courseId = enrollment.courseId;
            
            if (!revenueByCoursе[courseId]) {
                revenueByCoursе[courseId] = 0;
            }
            
            // Ajouter le montant payé (si payé, sinon 0)
            if (enrollment.paymentStatus === 'paid' || enrollment.paymentStatus === 'completed') {
                revenueByCoursе[courseId] += enrollment.paymentAmount || enrollment.originalPrice || 0;
            }
        });
        
        // Ajouter le revenu à chaque cours
        return courses.map(course => ({
            ...course,
            calculatedRevenue: revenueByCoursе[course.id] || 0,
            totalRevenue: revenueByCoursе[course.id] || course.totalRevenue || 0
        }));
    } catch (error) {
        console.error('Erreur calcul revenus:', error);
        return courses;
    }
}

function renderCours(cours) {
    const container = document.getElementById('coursesGrid');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (!cours || cours.length === 0) {
        container.innerHTML = '<div style="text-align:center;padding:40px;color:#666;grid-column:1/-1;">Aucun cours. Cliquez sur "Ajouter un Cours" pour en créer un.</div>';
        return;
    }
    
    cours.forEach(function(course) {
        const status = course.status || 'published';
        const card = document.createElement('div');
        card.className = 'course-card';
        card.setAttribute('data-status', status);
        card.setAttribute('data-course-id', course.id);
        card.style.cursor = 'pointer';
        
        // Utiliser featuredImage ou image comme fallback
        const courseImage = course.featuredImage || course.image || '';
        
        // Prix du cours (avec gestion du gratuit)
        const coursePrice = course.price || 0;
        const priceDisplay = coursePrice > 0 ? `${coursePrice} HTG` : 'Gratuit';
        
        // Revenu du cours (calculé depuis totalRevenue ou studentsCount * price)
        const courseRevenue = course.totalRevenue || ((course.studentsCount || 0) * coursePrice);
        const revenueDisplay = courseRevenue > 0 ? `${courseRevenue.toLocaleString()} HTG` : '0 HTG';
        
        // Note moyenne (arrondie à 1 décimale)
        const rating = course.rating ? parseFloat(course.rating).toFixed(1) : '0';
        
        card.innerHTML = `
            <div class="course-card-image">
                ${courseImage ? `<img src="${courseImage}" alt="${course.title}">` : ''}
                <span class="course-status-tag ${status}">${status === 'draft' ? 'Brouillon' : 'Publié'}</span>
            </div>
            <div class="course-card-content">
                <h3>${course.title || 'Sans titre'}</h3>
                <p class="formateur">Par ${course.formateur || 'Non assigné'}</p>
                <div class="course-card-stats">
                    <span>👥 ${course.studentsCount || 0} étudiants</span>
                    <span>⭐ ${rating}</span>
                    <span>💰 ${priceDisplay}</span>
                </div>
                <div class="course-revenue" style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #e5e7eb;">
                    <span style="color: #059669; font-weight: 600; font-size: 0.95rem;">
                        💵 Revenu: ${revenueDisplay}
                    </span>
                </div>
            </div>
        `;
        card.onclick = function() {
            viewCourseDetails(course.id);
        };
        container.appendChild(card);
    });
}

// Fonction mock supprimée - utilisation des vraies données Firebase uniquement

// ============================================
// GRAPHIQUES
// ============================================

async function renderSignupsChart() {
    const container = document.getElementById('signupsChart');
    if (!container) return;
    
    try {
        // Récupérer tous les utilisateurs avec leur date de création
        const usersSnapshot = await db.collection('users').get();
        
        // Compter les inscriptions par mois
        const monthCounts = {};
        const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
        
        usersSnapshot.forEach(doc => {
            const data = doc.data();
            if (data.createdAt) {
                const date = data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt);
                const monthKey = `${date.getFullYear()}-${date.getMonth()}`;
                const monthLabel = monthNames[date.getMonth()];
                
                if (!monthCounts[monthKey]) {
                    monthCounts[monthKey] = { month: monthLabel, value: 0, sortKey: date.getTime() };
                }
                monthCounts[monthKey].value++;
            }
        });
        
        // Convertir en tableau et trier par date
        let data = Object.values(monthCounts);
        data.sort((a, b) => a.sortKey - b.sortKey);
        
        // Garder les 6 derniers mois
        data = data.slice(-6);
        
        // Si pas de données, afficher un message
        if (data.length === 0) {
            container.innerHTML = '<p style="text-align:center; color:#64748b; padding:20px;">Aucune donnée disponible</p>';
            return;
        }
        
        const maxValue = Math.max(...data.map(d => d.value), 1);
        
        container.innerHTML = '';
        data.forEach(function(item) {
            const percentage = (item.value / maxValue) * 100;
            container.innerHTML += `
                <div class="bar-item">
                    <span class="bar-label">${item.month}</span>
                    <div class="bar-track">
                        <div class="bar-fill" style="width: ${percentage}%"></div>
                    </div>
                    <span class="bar-value">${item.value}</span>
                </div>
            `;
        });
    } catch (error) {
        console.error('Erreur chargement inscriptions:', error);
        container.innerHTML = '<p style="text-align:center; color:#64748b; padding:20px;">Erreur chargement données</p>';
    }
}

async function renderPopularCourses() {
    const container = document.getElementById('popularCourses');
    if (!container) return;
    
    try {
        // Récupérer tous les cours
        const coursesSnapshot = await db.collection('courses').get();
        
        const courses = [];
        coursesSnapshot.forEach(doc => {
            const data = doc.data();
            courses.push({
                id: doc.id,
                name: data.title || 'Sans titre',
                students: data.studentsCount || 0
            });
        });
        
        // Trier par nombre d'étudiants décroissant
        courses.sort((a, b) => b.students - a.students);
        
        // Garder les 4 premiers
        const topCourses = courses.slice(0, 4);
        
        // Si pas de cours, afficher un message
        if (topCourses.length === 0) {
            container.innerHTML = '<p style="text-align:center; color:#64748b; padding:20px;">Aucun cours disponible</p>';
            return;
        }
        
        container.innerHTML = '';
        topCourses.forEach(function(course, index) {
            container.innerHTML += `
                <div class="popular-item">
                    <span class="course-name">${index + 1}. ${course.name}</span>
                    <span class="students-count">${course.students} étudiant${course.students > 1 ? 's' : ''}</span>
                </div>
            `;
        });
    } catch (error) {
        console.error('Erreur chargement cours populaires:', error);
        container.innerHTML = '<p style="text-align:center; color:#64748b; padding:20px;">Erreur chargement données</p>';
    }
}

// ============================================
// MODALS
// ============================================

function openAddFormateurModal() {
    document.getElementById('addFormateurModal').classList.add('active');
}

function openAddCourseModal() {
    document.getElementById('addCourseModal').classList.add('active');
}

function viewCourseDetails(courseId) {
    window.location.href = '/course-view.html?id=' + courseId;
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
        modal.style.display = 'none';
    }
}

// Fermer modal en cliquant en dehors
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal')) {
        e.target.classList.remove('active');
        e.target.style.display = 'none';
    }
});

// ============================================
// AJOUTER FORMATEUR
// ============================================

// Créer une seconde instance Firebase pour créer des utilisateurs sans déconnecter l'admin
var secondaryApp = null;
function getSecondaryApp() {
    if (!secondaryApp && typeof firebase !== 'undefined') {
        try {
            secondaryApp = firebase.initializeApp(firebase.app().options, 'Secondary');
        } catch (e) {
            // L'app existe déjà
            secondaryApp = firebase.app('Secondary');
        }
    }
    return secondaryApp;
}

async function createUserWithoutSignIn(email, password, userData) {
    console.log('=== createUserWithoutSignIn ===');
    console.log('Email:', email);
    console.log('UserData:', userData);
    
    const secondary = getSecondaryApp();
    if (!secondary) {
        throw new Error('Firebase non disponible');
    }
    
    try {
        // Créer l'utilisateur avec l'app secondaire
        console.log('Création utilisateur dans Firebase Auth...');
        const userCredential = await secondary.auth().createUserWithEmailAndPassword(email, password);
        const newUser = userCredential.user;
        console.log('Utilisateur créé dans Auth, UID:', newUser.uid);
        
        // Mettre à jour le profil
        await newUser.updateProfile({
            displayName: userData.name
        });
        console.log('Profil mis à jour');
        
        // Ajouter dans Firestore (utiliser db principal)
        console.log('Ajout dans Firestore...');
        await db.collection('users').doc(newUser.uid).set({
            ...userData,
            uid: newUser.uid,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        console.log('Utilisateur ajouté dans Firestore');
        
        // Déconnecter de l'app secondaire
        await secondary.auth().signOut();
        console.log('Déconnecté de l\'app secondaire');
        
        return { success: true, uid: newUser.uid };
    } catch (error) {
        console.error('Erreur création utilisateur:', error);
        throw error;
    }
}

async function handleAddFormateur(event) {
    event.preventDefault();
    
    const form = event.target;
    const formData = new FormData(form);
    
    const formateurData = {
        name: formData.get('name'),
        email: formData.get('email'),
        password: formData.get('password'),
        specialty: formData.get('specialty'),
        phone: formData.get('phone'),
        bio: formData.get('bio')
    };
    
    console.log('=== Création formateur ===', formateurData.name, formateurData.email);
    
    // Détecter mode local (file://)
    const isLocalMode = window.location.protocol === 'file:';
    console.log('Mode local:', isLocalMode);
    
    try {
        showLoading(true);
        
        if (typeof firebase !== 'undefined' && db) {
            // En mode local, on skip la vérification admin
            const currentAdmin = firebase.auth().currentUser;
            
            if (!isLocalMode && !currentAdmin) {
                throw new Error('Vous devez être connecté en tant qu\'admin');
            }
            
            console.log('Admin actuel:', currentAdmin ? currentAdmin.email : 'Mode local - pas de vérification');
            
            // IMPORTANT: Créer le compte Firebase Auth avec l'app secondaire
            // pour ne pas déconnecter l'admin actuel
            let formateurUid;
            
            try {
                const result = await createUserWithoutSignIn(formateurData.email, formateurData.password, {
                    name: formateurData.name,
                    email: formateurData.email,
                    role: 'formateur',
                    specialty: formateurData.specialty,
                    phone: formateurData.phone || '',
                    bio: formateurData.bio || '',
                    status: 'active',
                    coursesCount: 0,
                    studentsCount: 0,
                    rating: 0
                });
                
                formateurUid = result.uid;
                console.log('Compte Firebase Auth créé, UID:', formateurUid);
                
            } catch (authError) {
                console.error('Erreur création compte Auth:', authError);
                
                // Si l'utilisateur existe déjà, récupérer son UID et mettre à jour son rôle
                if (authError.code === 'auth/email-already-in-use') {
                    // Chercher l'utilisateur existant dans Firestore par email
                    const existingUsers = await db.collection('users')
                        .where('email', '==', formateurData.email)
                        .get();
                    
                    if (!existingUsers.empty) {
                        formateurUid = existingUsers.docs[0].id;
                        // Mettre à jour le rôle en formateur
                        await db.collection('users').doc(formateurUid).update({
                            role: 'formateur',
                            specialty: formateurData.specialty,
                            phone: formateurData.phone || '',
                            bio: formateurData.bio || '',
                            status: 'active'
                        });
                        console.log('Utilisateur existant mis à jour en formateur:', formateurUid);
                    } else {
                        throw new Error('Cet email est déjà utilisé mais l\'utilisateur n\'est pas trouvé dans la base.');
                    }
                } else {
                    throw authError;
                }
            }
            
            // Aussi dans collection formateurs (pour l'historique/recherche)
            await db.collection('formateurs').doc(formateurUid).set({
                name: formateurData.name,
                email: formateurData.email,
                specialty: formateurData.specialty,
                phone: formateurData.phone || '',
                bio: formateurData.bio || '',
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                status: 'active',
                coursesCount: 0,
                studentsCount: 0,
                rating: 0
            });
            
            console.log('Formateur ajouté dans collection formateurs');
            
            // Fermer le modal et reset form
            closeModal('addFormateurModal');
            form.reset();
            
            // Message de succès
            alert('✅ Formateur "' + formateurData.name + '" créé avec succès!\n\nEmail: ' + formateurData.email + '\nMot de passe: ' + formateurData.password + '\n\nLe formateur peut maintenant se connecter.');
            
            // Recharger la liste des formateurs
            await loadFormateurs();
            
            showNotification('Formateur "' + formateurData.name + '" ajouté avec succès!', 'success');
            
        } else {
            console.error('Firebase non disponible');
            showNotification('Erreur: Firebase non disponible', 'error');
        }
        
        showLoading(false);
    } catch (error) {
        console.error('Erreur ajout formateur:', error);
        let errorMsg = error.message;
        if (error.code === 'auth/email-already-in-use') {
            errorMsg = 'Cet email est déjà utilisé';
        } else if (error.message && error.message.includes('permission')) {
            errorMsg = 'Permissions insuffisantes. Vérifiez les règles Firebase Firestore.';
        }
        alert('❌ Erreur: ' + errorMsg);
        showNotification('Erreur: ' + errorMsg, 'error');
        showLoading(false);
    }
}

// ============================================
// AJOUTER ADMIN
// ============================================

async function handleAddAdmin(event) {
    event.preventDefault();
    
    const form = event.target;
    const formData = new FormData(form);
    
    const adminData = {
        name: formData.get('name'),
        email: formData.get('email'),
        password: formData.get('password')
    };
    
    // Récupérer les permissions
    const permissions = [];
    if (form.querySelector('[name="perm_users"]').checked) permissions.push('manage_users');
    if (form.querySelector('[name="perm_courses"]').checked) permissions.push('manage_courses');
    if (form.querySelector('[name="perm_formateurs"]').checked) permissions.push('manage_formateurs');
    if (form.querySelector('[name="perm_stats"]').checked) permissions.push('view_stats');
    if (form.querySelector('[name="perm_settings"]').checked) permissions.push('manage_settings');
    
    try {
        showLoading(true);
        
        if (typeof firebase !== 'undefined' && firebase.auth) {
            try {
                // Essayer de créer l'admin
                const result = await createUserWithoutSignIn(adminData.email, adminData.password, {
                    name: adminData.name,
                    email: adminData.email,
                    role: 'admin',
                    isAdmin: true,
                    permissions: permissions
                });
                
                showNotification('Administrateur "' + adminData.name + '" créé avec succès!', 'success');
            } catch (createError) {
                if (createError.code === 'auth/email-already-in-use') {
                    // L'email existe déjà, proposer de promouvoir l'utilisateur
                    const confirmPromotion = confirm(
                        'Cet email est déjà utilisé.\n\n' +
                        'Voulez-vous promouvoir cet utilisateur en administrateur ?\n\n' +
                        'Email: ' + adminData.email
                    );
                    
                    if (confirmPromotion) {
                        // Chercher l'utilisateur dans Firestore et mettre à jour son rôle
                        const usersSnapshot = await db.collection('users')
                            .where('email', '==', adminData.email)
                            .get();
                        
                        if (!usersSnapshot.empty) {
                            const userDoc = usersSnapshot.docs[0];
                            await db.collection('users').doc(userDoc.id).update({
                                role: 'admin',
                                isAdmin: true,
                                permissions: permissions,
                                promotedAt: firebase.firestore.FieldValue.serverTimestamp()
                            });
                            showNotification('Utilisateur promu administrateur avec succès!', 'success');
                        } else {
                            showNotification('Utilisateur non trouvé dans la base de données', 'error');
                            showLoading(false);
                            return;
                        }
                    } else {
                        showLoading(false);
                        return;
                    }
                } else {
                    throw createError;
                }
            }
            
            closeModal('addAdminModal');
            form.reset();
            
            // Recharger les données pour afficher le nouvel admin
            await loadAdminData();
        } else {
            showNotification('Admin ajouté (mode démo)', 'success');
            closeModal('addAdminModal');
            form.reset();
        }
        
        showLoading(false);
    } catch (error) {
        console.error('Erreur ajout admin:', error);
        let errorMsg = error.message;
        if (error.code === 'auth/email-already-in-use') {
            errorMsg = 'Cet email est déjà utilisé';
        }
        showNotification('Erreur: ' + errorMsg, 'error');
        showLoading(false);
    }
}

// ============================================
// AJOUTER COURS
// ============================================

async function handleAddCourse(event) {
    event.preventDefault();
    
    const form = event.target;
    const formData = new FormData(form);
    
    const courseData = {
        title: formData.get('title'),
        formateurId: formData.get('formateur'),
        category: formData.get('category'),
        level: formData.get('level'),
        price: parseFloat(formData.get('price')),
        duration: formData.get('duration'),
        description: formData.get('description'),
        status: 'draft'
    };
    
    try {
        showLoading(true);
        
        if (typeof db !== 'undefined') {
            await db.collection('courses').add({
                ...courseData,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                studentsCount: 0,
                rating: 0
            });
            
            showNotification('Cours créé avec succès!', 'success');
            closeModal('addCourseModal');
            form.reset();
            await loadCours();
        } else {
            showNotification('Cours créé (mode démo)', 'success');
            closeModal('addCourseModal');
            form.reset();
        }
        
        showLoading(false);
    } catch (error) {
        console.error('Erreur création cours:', error);
        showNotification('Erreur: ' + error.message, 'error');
        showLoading(false);
    }
}

// ============================================
// CHARGER ÉVÉNEMENTS
// ============================================

async function loadEvents() {
    try {
        const result = await getAllEvents();
        if (result.success) {
            renderEventsAdmin(result.data);
            const badge = document.getElementById('eventsBadge');
            if (badge) badge.textContent = result.data.length;
        } else {
            renderEventsAdmin([]);
        }
    } catch (error) {
        console.error('Erreur chargement événements:', error);
        renderEventsAdmin([]);
    }
}

function renderEventsAdmin(events) {
    const container = document.getElementById('eventsListAdmin');
    if (!container) return;
    
    if (!events || events.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 60px 20px; color: #666;">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="1.5" style="margin-bottom: 20px;">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
                <h3 style="margin-bottom: 10px; color: #333;">Aucun événement</h3>
                <p>Cliquez sur "Ajouter un Événement" pour créer votre premier événement.</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = `
        <div class="events-table" style="background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.08);">
            <table style="width: 100%; border-collapse: collapse;">
                <thead>
                    <tr style="background: #f8fafc; border-bottom: 2px solid #e2e8f0;">
                        <th style="padding: 16px; text-align: left; font-weight: 600; color: #475569;">Date</th>
                        <th style="padding: 16px; text-align: left; font-weight: 600; color: #475569;">Titre</th>
                        <th style="padding: 16px; text-align: left; font-weight: 600; color: #475569;">Type</th>
                        <th style="padding: 16px; text-align: left; font-weight: 600; color: #475569;">Horaire</th>
                        <th style="padding: 16px; text-align: left; font-weight: 600; color: #475569;">Lieu</th>
                        <th style="padding: 16px; text-align: center; font-weight: 600; color: #475569;">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${events.map(event => {
                        const eventDate = event.date?.toDate ? event.date.toDate() : new Date(event.date);
                        const dateStr = eventDate.toLocaleDateString('fr-FR', { 
                            weekday: 'short', 
                            day: 'numeric', 
                            month: 'short',
                            year: 'numeric'
                        });
                        const isPast = eventDate < new Date();
                        
                        const typeLabels = {
                            'webinaire': '🎥 Webinaire',
                            'atelier': '🛠️ Atelier',
                            'conference': '🎤 Conférence',
                            'examen': '📝 Examen',
                            'autre': '📌 Autre'
                        };
                        
                        return `
                            <tr style="border-bottom: 1px solid #e2e8f0; ${isPast ? 'opacity: 0.6;' : ''}">
                                <td style="padding: 16px;">
                                    <div style="display: flex; align-items: center; gap: 10px;">
                                        <div style="width: 50px; height: 50px; background: ${isPast ? '#94a3b8' : '#d4a855'}; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; color: white;">
                                            <span style="font-size: 18px; font-weight: 700;">${eventDate.getDate()}</span>
                                            <span style="font-size: 10px; text-transform: uppercase;">${eventDate.toLocaleDateString('fr-FR', { month: 'short' })}</span>
                                        </div>
                                    </div>
                                </td>
                                <td style="padding: 16px;">
                                    <strong style="color: #1e293b;">${event.title}</strong>
                                    ${event.description ? `<p style="margin: 4px 0 0; font-size: 13px; color: #64748b;">${event.description.substring(0, 50)}${event.description.length > 50 ? '...' : ''}</p>` : ''}
                                </td>
                                <td style="padding: 16px; color: #64748b;">${typeLabels[event.type] || event.type || '-'}</td>
                                <td style="padding: 16px; color: #64748b;">${event.time || (event.startTime + ' - ' + event.endTime) || '-'}</td>
                                <td style="padding: 16px; color: #64748b;">${event.location || '-'}</td>
                                <td style="padding: 16px; text-align: center;">
                                    <button onclick="deleteEventAdmin('${event.id}')" style="background: #fee2e2; color: #dc2626; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: 500;">
                                        Supprimer
                                    </button>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

async function handleAddEvent(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = new FormData(form);
    
    const dateValue = formData.get('date');
    const startTime = formData.get('startTime');
    const endTime = formData.get('endTime');
    
    // Créer un timestamp pour la date
    const eventDate = new Date(dateValue + 'T' + startTime);
    
    const eventData = {
        title: formData.get('title'),
        description: formData.get('description') || '',
        date: eventDate,
        startTime: startTime,
        endTime: endTime,
        time: startTime + ' - ' + endTime,
        type: formData.get('type'),
        location: formData.get('location') || ''
    };
    
    try {
        showLoading(true);
        
        const result = await createEvent(eventData);
        
        if (result.success) {
            showNotification('Événement créé avec succès!', 'success');
            closeModal('addEventModal');
            form.reset();
            await loadEvents();
        } else {
            showNotification('Erreur: ' + result.message, 'error');
        }
        
        showLoading(false);
    } catch (error) {
        console.error('Erreur création événement:', error);
        showNotification('Erreur: ' + error.message, 'error');
        showLoading(false);
    }
}

async function deleteEventAdmin(eventId) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet événement?')) return;
    
    try {
        const result = await deleteEvent(eventId);
        
        if (result.success) {
            showNotification('Événement supprimé', 'success');
            await loadEvents();
        } else {
            showNotification('Erreur: ' + result.message, 'error');
        }
    } catch (error) {
        console.error('Erreur suppression événement:', error);
        showNotification('Erreur: ' + error.message, 'error');
    }
}

// ============================================
// ACTIONS
// ============================================

function editFormateur(id) {
    showNotification('Édition formateur ' + id, 'info');
}

async function deleteFormateur(id) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce formateur?')) return;
    
    try {
        if (typeof db !== 'undefined') {
            await db.collection('formateurs').doc(id).delete();
            showNotification('Formateur supprimé', 'success');
            await loadFormateurs();
        } else {
            showNotification('Supprimé (mode démo)', 'success');
        }
    } catch (error) {
        showNotification('Erreur: ' + error.message, 'error');
    }
}

async function viewEtudiant(id) {
    // Ouvrir la modal
    const modal = document.getElementById('viewStudentModal');
    const content = document.getElementById('studentModalContent');
    
    if (!modal || !content) {
        showNotification('Modal non trouvée', 'error');
        return;
    }
    
    modal.classList.add('active');
    modal.style.display = 'flex';
    content.innerHTML = '<p style="text-align:center;padding:40px;">Chargement...</p>';
    
    try {
        // Charger les données de l'étudiant
        const userDoc = await db.collection('users').doc(id).get();
        
        if (!userDoc.exists) {
            content.innerHTML = '<p style="text-align:center;padding:40px;color:#ef4444;">Étudiant non trouvé</p>';
            return;
        }
        
        const student = { id: userDoc.id, ...userDoc.data() };
        const initials = (student.name || 'E').split(' ').map(n => n[0]).join('').toUpperCase();
        
        // Charger les cours de l'étudiant avec détails
        const enrolledCourses = student.courses || [];
        const coursesDetails = [];
        
        for (const courseId of enrolledCourses) {
            try {
                const courseDoc = await db.collection('courses').doc(courseId).get();
                if (courseDoc.exists) {
                    const courseData = courseDoc.data();
                    const progress = student.progress?.[courseId] || {};
                    const totalLessonsInCourse = countCourseLessons(courseData);
                    const completedLessonsCount = progress.completedLessons?.length || 0;
                    
                    // Calculer le pourcentage: utiliser percentage stocké, ou calculer depuis completedLessons
                    let progressPercent = progress.percentage || progress.completionPercent || 0;
                    if (progressPercent === 0 && completedLessonsCount > 0 && totalLessonsInCourse > 0) {
                        progressPercent = Math.round((completedLessonsCount / totalLessonsInCourse) * 100);
                    }
                    
                    coursesDetails.push({
                        id: courseId,
                        title: courseData.title || 'Sans titre',
                        image: courseData.image || courseData.thumbnail || '',
                        progress: progressPercent,
                        completedLessons: completedLessonsCount,
                        totalLessons: totalLessonsInCourse,
                        lastAccess: progress.lastAccess || progress.lastAccessed || null
                    });
                }
            } catch (e) {
                console.log('Erreur cours:', courseId, e);
            }
        }
        
        // Calculer les stats globales
        const totalProgress = coursesDetails.reduce((sum, c) => sum + c.progress, 0);
        const avgProgress = coursesDetails.length > 0 ? Math.round(totalProgress / coursesDetails.length) : 0;
        const totalLessonsCompleted = coursesDetails.reduce((sum, c) => sum + c.completedLessons, 0);
        
        // Date d'inscription
        let registrationDate = '-';
        if (student.createdAt) {
            const date = student.createdAt.toDate ? student.createdAt.toDate() : new Date(student.createdAt);
            registrationDate = date.toLocaleDateString('fr-FR');
        }
        
        // Construire le HTML
        content.innerHTML = `
            <div class="student-profile">
                <div style="display:flex; align-items:center; gap:20px; margin-bottom:25px; padding-bottom:20px; border-bottom:1px solid #e2e8f0;">
                    <div style="width:80px; height:80px; border-radius:50%; background:linear-gradient(135deg, #d4a855, #c49545); display:flex; align-items:center; justify-content:center; color:white; font-size:28px; font-weight:600;">
                        ${initials}
                    </div>
                    <div style="flex:1;">
                        <h2 style="margin:0 0 5px 0; color:#1e293b;">${student.name || 'Étudiant'}</h2>
                        <p style="margin:0; color:#64748b;">${student.email || '-'}</p>
                        <p style="margin:5px 0 0 0; color:#94a3b8; font-size:13px;">Inscrit le ${registrationDate}</p>
                    </div>
                </div>
                
                <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:15px; margin-bottom:25px;">
                    <div style="background:#f0fdf4; padding:15px; border-radius:10px; text-align:center;">
                        <div style="font-size:24px; font-weight:700; color:#16a34a;">${coursesDetails.length}</div>
                        <div style="font-size:13px; color:#64748b;">Cours inscrits</div>
                    </div>
                    <div style="background:#eff6ff; padding:15px; border-radius:10px; text-align:center;">
                        <div style="font-size:24px; font-weight:700; color:#2563eb;">${avgProgress}%</div>
                        <div style="font-size:13px; color:#64748b;">Progression moyenne</div>
                    </div>
                    <div style="background:#fef3c7; padding:15px; border-radius:10px; text-align:center;">
                        <div style="font-size:24px; font-weight:700; color:#d97706;">${totalLessonsCompleted}</div>
                        <div style="font-size:13px; color:#64748b;">Leçons complétées</div>
                    </div>
                </div>
                
                <h3 style="margin:0 0 15px 0; color:#1e293b; font-size:16px;">Cours inscrits</h3>
                
                ${coursesDetails.length === 0 ? 
                    '<p style="text-align:center; color:#64748b; padding:20px; background:#f8fafc; border-radius:8px;">Aucun cours inscrit</p>' :
                    `<div style="display:flex; flex-direction:column; gap:10px; max-height:300px; overflow-y:auto;">
                        ${coursesDetails.map(course => `
                            <div style="display:flex; align-items:center; gap:12px; padding:12px; background:#f8fafc; border-radius:8px;">
                                <div style="width:50px; height:50px; border-radius:6px; background:#e2e8f0; overflow:hidden;">
                                    ${course.image ? `<img src="${course.image}" style="width:100%; height:100%; object-fit:cover;">` : ''}
                                </div>
                                <div style="flex:1;">
                                    <div style="font-weight:600; color:#1e293b; margin-bottom:4px;">${course.title}</div>
                                    <div style="display:flex; align-items:center; gap:8px;">
                                        <div style="width:100px; height:6px; background:#e2e8f0; border-radius:3px; overflow:hidden;">
                                            <div style="width:${course.progress}%; height:100%; background:${course.progress >= 100 ? '#22c55e' : '#d4a855'};"></div>
                                        </div>
                                        <span style="font-size:12px; color:#64748b;">${course.progress}%</span>
                                    </div>
                                </div>
                                <div style="text-align:right;">
                                    <div style="font-size:13px; color:#64748b;">${course.completedLessons}/${course.totalLessons} leçons</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>`
                }
                
                <div style="margin-top:25px; padding-top:20px; border-top:1px solid #e2e8f0; display:flex; justify-content:flex-end; gap:10px;">
                    <button onclick="closeModal('viewStudentModal')" style="padding:10px 20px; background:#f1f5f9; border:none; border-radius:6px; cursor:pointer; color:#475569;">Fermer</button>
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error('Erreur chargement étudiant:', error);
        content.innerHTML = '<p style="text-align:center;padding:40px;color:#ef4444;">Erreur lors du chargement</p>';
    }
}

// Compter le nombre total de leçons dans un cours
function countCourseLessons(courseData) {
    let total = 0;
    if (courseData.modules && Array.isArray(courseData.modules)) {
        courseData.modules.forEach(module => {
            if (module.lessons && Array.isArray(module.lessons)) {
                total += module.lessons.length;
            }
        });
    }
    return total || 1;
}

async function deleteEtudiant(id) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet étudiant?')) return;
    
    try {
        if (typeof db !== 'undefined') {
            await db.collection('users').doc(id).delete();
            showNotification('Étudiant supprimé', 'success');
            await loadEtudiants();
        } else {
            showNotification('Supprimé (mode démo)', 'success');
        }
    } catch (error) {
        showNotification('Erreur: ' + error.message, 'error');
    }
}

function exportData() {
    // Afficher une modal pour choisir le type d'export
    showExportModal();
}

function showExportModal() {
    // Créer la modal d'export
    const modalOverlay = document.createElement('div');
    modalOverlay.id = 'exportModal';
    modalOverlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.5);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 10000;
    `;
    
    modalOverlay.innerHTML = `
        <div style="
            background: white;
            border-radius: 16px;
            padding: 30px;
            max-width: 500px;
            width: 90%;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        ">
            <h2 style="margin-bottom: 20px; color: #333; display: flex; align-items: center; gap: 10px;">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#667eea" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="7 10 12 15 17 10"></polyline>
                    <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
                Exporter les Données
            </h2>
            
            <p style="color: #666; margin-bottom: 25px;">Sélectionnez les données à exporter et le format souhaité.</p>
            
            <div style="margin-bottom: 20px;">
                <label style="display: block; margin-bottom: 10px; font-weight: 600; color: #333;">Type de données :</label>
                <select id="exportType" style="
                    width: 100%;
                    padding: 12px;
                    border: 2px solid #e0e0e0;
                    border-radius: 8px;
                    font-size: 14px;
                    cursor: pointer;
                ">
                    <option value="all">📊 Toutes les données</option>
                    <option value="users">👥 Utilisateurs</option>
                    <option value="courses">📚 Cours</option>
                    <option value="formateurs">👨‍🏫 Formateurs</option>
                    <option value="events">📅 Événements</option>
                    <option value="certificates">🎓 Certificats</option>
                </select>
            </div>
            
            <div style="margin-bottom: 25px;">
                <label style="display: block; margin-bottom: 10px; font-weight: 600; color: #333;">Format :</label>
                <div style="display: flex; gap: 15px;">
                    <label style="
                        flex: 1;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 8px;
                        padding: 15px;
                        border: 2px solid #667eea;
                        border-radius: 8px;
                        cursor: pointer;
                        background: #f0f3ff;
                        transition: all 0.2s;
                    ">
                        <input type="radio" name="exportFormat" value="excel" checked style="accent-color: #667eea;">
                        <span style="font-weight: 500;">📊 Excel</span>
                    </label>
                    <label style="
                        flex: 1;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 8px;
                        padding: 15px;
                        border: 2px solid #e0e0e0;
                        border-radius: 8px;
                        cursor: pointer;
                        transition: all 0.2s;
                    ">
                        <input type="radio" name="exportFormat" value="json" style="accent-color: #667eea;">
                        <span style="font-weight: 500;">{ } JSON</span>
                    </label>
                </div>
            </div>
            
            <div style="display: flex; gap: 10px; justify-content: flex-end;">
                <button onclick="closeExportModal()" style="
                    padding: 12px 24px;
                    border: none;
                    border-radius: 8px;
                    background: #f0f0f0;
                    color: #333;
                    font-weight: 500;
                    cursor: pointer;
                    transition: background 0.2s;
                ">Annuler</button>
                <button onclick="executeExport()" style="
                    padding: 12px 24px;
                    border: none;
                    border-radius: 8px;
                    background: linear-gradient(135deg, #667eea, #764ba2);
                    color: white;
                    font-weight: 500;
                    cursor: pointer;
                    transition: transform 0.2s;
                ">
                    <span style="display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                            <polyline points="7 10 12 15 17 10"></polyline>
                            <line x1="12" y1="15" x2="12" y2="3"></line>
                        </svg>
                        Exporter
                    </span>
                </button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modalOverlay);
    
    // Fermer en cliquant à l'extérieur
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) {
            closeExportModal();
        }
    });
    
    // Mettre à jour le style des boutons radio
    const radioLabels = modalOverlay.querySelectorAll('input[name="exportFormat"]');
    radioLabels.forEach(radio => {
        radio.addEventListener('change', () => {
            radioLabels.forEach(r => {
                const label = r.parentElement;
                if (r.checked) {
                    label.style.borderColor = '#667eea';
                    label.style.background = '#f0f3ff';
                } else {
                    label.style.borderColor = '#e0e0e0';
                    label.style.background = 'white';
                }
            });
        });
    });
}

function closeExportModal() {
    const modal = document.getElementById('exportModal');
    if (modal) {
        modal.remove();
    }
}

async function executeExport() {
    const exportType = document.getElementById('exportType').value;
    const exportFormat = document.querySelector('input[name="exportFormat"]:checked').value;
    
    showNotification('Export en cours...', 'info');
    
    try {
        let data = {};
        
        // Collecter les données selon le type sélectionné
        if (exportType === 'all' || exportType === 'users') {
            const usersSnapshot = await firebase.firestore().collection('users').get();
            data.Utilisateurs = usersSnapshot.docs.map(doc => {
                const d = doc.data();
                return {
                    'ID': doc.id,
                    'Nom': d.name || '',
                    'Email': d.email || '',
                    'Rôle': d.role || 'student',
                    'Téléphone': d.phone || '',
                    'Date d\'inscription': d.createdAt?.toDate?.()?.toLocaleDateString('fr-FR') || '',
                    'Cours inscrits': (d.courses || []).length,
                    'Certificats': (d.certificates || []).length
                };
            });
        }
        
        if (exportType === 'all' || exportType === 'courses') {
            const coursesSnapshot = await firebase.firestore().collection('courses').get();
            data.Cours = coursesSnapshot.docs.map(doc => {
                const d = doc.data();
                return {
                    'ID': doc.id,
                    'Titre': d.title || '',
                    'Catégorie': d.category || '',
                    'Niveau': d.level || '',
                    'Durée': d.duration || '',
                    'Prix': d.price || 'Gratuit',
                    'Formateur': d.instructor || '',
                    'Étudiants inscrits': d.enrolledCount || 0,
                    'Note': d.rating || 0,
                    'Statut': d.status || 'published',
                    'Date de création': d.createdAt?.toDate?.()?.toLocaleDateString('fr-FR') || ''
                };
            });
        }
        
        if (exportType === 'all' || exportType === 'formateurs') {
            const formateursSnapshot = await firebase.firestore().collection('formateurs').get();
            data.Formateurs = formateursSnapshot.docs.map(doc => {
                const d = doc.data();
                return {
                    'ID': doc.id,
                    'Nom': d.name || '',
                    'Email': d.email || '',
                    'Spécialité': d.specialty || '',
                    'Téléphone': d.phone || '',
                    'Statut': d.status || 'active',
                    'Nombre de cours': d.coursesCount || 0,
                    'Étudiants': d.studentsCount || 0
                };
            });
        }
        
        if (exportType === 'all' || exportType === 'events') {
            const eventsSnapshot = await firebase.firestore().collection('events').get();
            data.Evenements = eventsSnapshot.docs.map(doc => {
                const d = doc.data();
                return {
                    'ID': doc.id,
                    'Titre': d.title || '',
                    'Type': d.type || '',
                    'Date': d.date?.toDate?.()?.toLocaleDateString('fr-FR') || d.date || '',
                    'Heure': d.time || '',
                    'Lieu': d.location || '',
                    'Places disponibles': d.spots || 0,
                    'Inscrits': d.registeredCount || 0,
                    'Description': d.description || ''
                };
            });
        }
        
        if (exportType === 'all' || exportType === 'certificates') {
            const certificatesSnapshot = await firebase.firestore().collection('certificates').get();
            data.Certificats = certificatesSnapshot.docs.map(doc => {
                const d = doc.data();
                return {
                    'ID': doc.id,
                    'Numéro': d.certificateNumber || '',
                    'Cours': d.courseTitle || '',
                    'Utilisateur ID': d.userId || '',
                    'Date d\'émission': d.issuedAt?.toDate?.()?.toLocaleDateString('fr-FR') || '',
                    'Statut': d.status || 'valid'
                };
            });
        }
        
        const dateStr = new Date().toISOString().split('T')[0];
        
        if (exportFormat === 'json') {
            // Export JSON
            const fileContent = JSON.stringify(data, null, 2);
            const fileName = `eloquence_export_${exportType}_${dateStr}.json`;
            downloadFile(fileContent, fileName, 'application/json');
        } else {
            // Export Excel avec plusieurs feuilles
            exportToExcel(data, exportType, dateStr);
        }
        
        closeExportModal();
        showNotification(`Export ${exportType} réussi !`, 'success');
        
    } catch (error) {
        console.error('Erreur export:', error);
        showNotification('Erreur lors de l\'export: ' + error.message, 'error');
    }
}

function exportToExcel(data, exportType, dateStr) {
    // Créer un nouveau classeur Excel
    const workbook = XLSX.utils.book_new();
    
    // Noms des feuilles en français
    const sheetNames = {
        'Utilisateurs': 'Utilisateurs',
        'Cours': 'Cours',
        'Formateurs': 'Formateurs',
        'Evenements': 'Événements',
        'Certificats': 'Certificats'
    };
    
    // Ajouter chaque collection comme une feuille séparée
    for (const [key, items] of Object.entries(data)) {
        if (items && items.length > 0) {
            // Créer la feuille à partir des données
            const worksheet = XLSX.utils.json_to_sheet(items);
            
            // Ajuster la largeur des colonnes
            const colWidths = [];
            const headers = Object.keys(items[0]);
            headers.forEach((header, i) => {
                let maxWidth = header.length;
                items.forEach(item => {
                    const cellValue = String(item[header] || '');
                    maxWidth = Math.max(maxWidth, cellValue.length);
                });
                colWidths.push({ wch: Math.min(maxWidth + 2, 50) });
            });
            worksheet['!cols'] = colWidths;
            
            // Ajouter la feuille au classeur
            const sheetName = sheetNames[key] || key;
            XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
        }
    }
    
    // Si aucune donnée, créer une feuille vide avec un message
    if (Object.keys(data).length === 0 || Object.values(data).every(arr => arr.length === 0)) {
        const emptySheet = XLSX.utils.aoa_to_sheet([['Aucune donnée à exporter']]);
        XLSX.utils.book_append_sheet(workbook, emptySheet, 'Info');
    }
    
    // Générer le fichier et le télécharger
    const fileName = `eloquence_export_${exportType}_${dateStr}.xlsx`;
    XLSX.writeFile(workbook, fileName);
}

function convertToCSV(data, exportType) {
    let csvContent = '';
    
    // Si export de toutes les données, on crée des sections
    if (exportType === 'all') {
        for (const [key, items] of Object.entries(data)) {
            if (items && items.length > 0) {
                csvContent += `\n=== ${key.toUpperCase()} ===\n`;
                csvContent += arrayToCSV(items);
                csvContent += '\n';
            }
        }
    } else {
        // Export d'un seul type
        const items = data[exportType] || Object.values(data)[0] || [];
        csvContent = arrayToCSV(items);
    }
    
    return csvContent;
}

function arrayToCSV(items) {
    if (!items || items.length === 0) return '';
    
    // Collecter toutes les clés uniques
    const allKeys = new Set();
    items.forEach(item => {
        Object.keys(item).forEach(key => {
            // Exclure les objets complexes (sauf dates)
            if (typeof item[key] !== 'object' || item[key] === null || item[key] instanceof Date) {
                allKeys.add(key);
            }
        });
    });
    
    const headers = Array.from(allKeys);
    
    // En-têtes
    let csv = headers.map(h => `"${h}"`).join(',') + '\n';
    
    // Données
    items.forEach(item => {
        const row = headers.map(header => {
            let value = item[header];
            
            if (value === null || value === undefined) {
                return '';
            }
            
            if (typeof value === 'object') {
                value = JSON.stringify(value);
            }
            
            // Échapper les guillemets et entourer de guillemets
            value = String(value).replace(/"/g, '""');
            return `"${value}"`;
        });
        csv += row.join(',') + '\n';
    });
    
    return csv;
}

function downloadFile(content, fileName, mimeType) {
    // Ajouter BOM pour UTF-8 (pour Excel)
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + content], { type: mimeType });
    
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    URL.revokeObjectURL(link.href);
}

function viewReports() {
    // Naviguer vers statistiques
    document.querySelector('[data-section="statistiques"]').click();
}

function saveAdminSettings() {
    const name = document.getElementById('adminName').value;
    const email = document.getElementById('adminEmail').value;
    
    safeSetItem('adminName', name);
    safeSetItem('adminEmail', email);
    
    showNotification('Paramètres sauvegardés', 'success');
    updateAdminInterface();
}

// ============================================
// PARAMÈTRES PLATEFORME (FIREBASE)
// ============================================

// Charger les paramètres de la plateforme depuis Firebase
async function loadPlatformSettings() {
    try {
        const doc = await db.collection('settings').doc('platform').get();
        
        if (doc.exists) {
            const settings = doc.data();
            console.log('Paramètres plateforme chargés:', settings);
            
            // Remplir les champs
            if (document.getElementById('platformName')) {
                document.getElementById('platformName').value = settings.name || 'Eloquence';
            }
            if (document.getElementById('platformCommission')) {
                document.getElementById('platformCommission').value = settings.commission || 20;
            }
            if (document.getElementById('platformCurrency')) {
                document.getElementById('platformCurrency').value = settings.currency || 'HTG';
            }
            if (document.getElementById('platformEmail')) {
                document.getElementById('platformEmail').value = settings.email || '';
            }
            if (document.getElementById('platformPhone')) {
                document.getElementById('platformPhone').value = settings.phone || '';
            }
        } else {
            console.log('Aucun paramètre plateforme trouvé, utilisation des valeurs par défaut');
        }
    } catch (error) {
        console.error('Erreur chargement paramètres plateforme:', error);
    }
}

// Sauvegarder les paramètres de la plateforme dans Firebase
async function savePlatformSettings() {
    try {
        const settings = {
            name: document.getElementById('platformName')?.value || 'Eloquence',
            commission: parseInt(document.getElementById('platformCommission')?.value) || 20,
            currency: document.getElementById('platformCurrency')?.value || 'HTG',
            email: document.getElementById('platformEmail')?.value || '',
            phone: document.getElementById('platformPhone')?.value || '',
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedBy: currentUser?.uid || 'admin'
        };
        
        await db.collection('settings').doc('platform').set(settings, { merge: true });
        
        console.log('Paramètres plateforme sauvegardés:', settings);
        showNotification('Paramètres de la plateforme sauvegardés !', 'success');
        
    } catch (error) {
        console.error('Erreur sauvegarde paramètres plateforme:', error);
        showNotification('Erreur lors de la sauvegarde', 'error');
    }
}

// Récupérer la commission de la plateforme (utile pour les calculs de revenus)
async function getPlatformCommission() {
    try {
        const doc = await db.collection('settings').doc('platform').get();
        if (doc.exists) {
            return doc.data().commission || 20;
        }
        return 20; // Valeur par défaut
    } catch (error) {
        console.error('Erreur récupération commission:', error);
        return 20;
    }
}

window.savePlatformSettings = savePlatformSettings;
window.loadPlatformSettings = loadPlatformSettings;
window.getPlatformCommission = getPlatformCommission;

// ============================================
// INTERFACE
// ============================================

function updateAdminInterface() {
    const name = safeGetItem('adminName') || safeGetItem('userName') || 'Admin';
    
    document.getElementById('userName').textContent = name;
    document.getElementById('userAvatar').textContent = name.charAt(0).toUpperCase();
}

// ============================================
// NAVIGATION
// ============================================

function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item[data-section]');
    const sections = document.querySelectorAll('.content-section');
    
    navItems.forEach(function(item) {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            
            const targetSection = this.getAttribute('data-section');
            
            navItems.forEach(nav => nav.classList.remove('active'));
            this.classList.add('active');
            
            sections.forEach(section => section.classList.remove('active'));
            
            const section = document.getElementById(targetSection);
            if (section) section.classList.add('active');
        });
    });
}

function initSidebarToggle() {
    const menuToggle = document.querySelector('.menu-toggle');
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    
    if (menuToggle && sidebar) {
        menuToggle.addEventListener('click', function() {
            sidebar.classList.toggle('active');
            if (overlay) overlay.classList.toggle('active');
        });
        
        // Fermer le sidebar quand on clique sur l'overlay
        if (overlay) {
            overlay.addEventListener('click', function() {
                sidebar.classList.remove('active');
                overlay.classList.remove('active');
            });
        }
        
        // Fermer le sidebar quand on clique sur un lien (mobile)
        sidebar.querySelectorAll('.nav-item').forEach(function(item) {
            item.addEventListener('click', function() {
                if (window.innerWidth <= 480) {
                    sidebar.classList.remove('active');
                    if (overlay) overlay.classList.remove('active');
                }
            });
        });
    }
}

function initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    
    tabBtns.forEach(function(btn) {
        btn.addEventListener('click', function() {
            tabBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            const filter = this.getAttribute('data-filter');
            filterCourses(filter);
        });
    });
}

function filterCourses(filter) {
    const courses = document.querySelectorAll('.course-card');
    
    courses.forEach(function(course) {
        const status = course.getAttribute('data-status');
        if (filter === 'all' || status === filter) {
            course.style.display = 'block';
        } else {
            course.style.display = 'none';
        }
    });
}

// ============================================
// LOGOUT
// ============================================

function initLogout() {
    const logoutBtn = document.getElementById('logoutBtn');
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            
            safeClear();
            
            if (typeof firebase !== 'undefined' && firebase.auth) {
                firebase.auth().signOut();
            }
            
            window.location.href = '/';
        });
    }
}

// ============================================
// UTILITAIRES
// ============================================

function formatCurrency(amount) {
    // Format pour la Gourde haïtienne (HTG)
    return new Intl.NumberFormat('fr-HT', {
        style: 'decimal',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(amount) + ' HTG';
}

function showLoading(show) {
    document.body.style.opacity = show ? '0.7' : '1';
    document.body.style.pointerEvents = show ? 'none' : 'auto';
}

function showNotification(message, type) {
    type = type || 'info';
    var notification = document.createElement('div');
    notification.textContent = message;
    notification.style.cssText = 'position:fixed;top:20px;right:20px;padding:15px 25px;border-radius:10px;font-size:14px;font-weight:600;z-index:9999;box-shadow:0 4px 15px rgba(0,0,0,0.2);';
    
    if (type === 'success') {
        notification.style.background = 'linear-gradient(90deg, #10b981, #059669)';
        notification.style.color = '#fff';
    } else if (type === 'error') {
        notification.style.background = 'linear-gradient(90deg, #ef4444, #dc2626)';
        notification.style.color = '#fff';
    } else {
        notification.style.background = 'linear-gradient(90deg, #3b82f6, #2563eb)';
        notification.style.color = '#fff';
    }

    document.body.appendChild(notification);
    setTimeout(function() { notification.remove(); }, 3000);
}

// ============================================
// EXPOSE GLOBAL
// ============================================

// Fonction de navigation globale
function navigateTo(sectionId) {
    console.log('Navigation vers:', sectionId);
    
    // Désactiver tous les nav-items
    document.querySelectorAll('.nav-item').forEach(function(item) {
        item.classList.remove('active');
    });
    
    // Activer le nav-item correspondant
    var navItem = document.querySelector('.nav-item[data-section="' + sectionId + '"]');
    if (navItem) navItem.classList.add('active');
    
    // Cacher toutes les sections
    document.querySelectorAll('.content-section').forEach(function(section) {
        section.classList.remove('active');
    });
    
    // Afficher la section cible
    var section = document.getElementById(sectionId);
    if (section) {
        section.classList.add('active');
        console.log('Section activée:', sectionId);
    } else {
        console.error('Section non trouvée:', sectionId);
    }
    
    return false; // Empêcher le comportement par défaut du lien
}

// ============================================
// INSCRIPTION MANUELLE D'UN ÉTUDIANT À UN COURS
// ============================================

async function loadCoursesForEnrollment() {
    const select = document.getElementById('enrollCourseSelect');
    if (!select) return;
    
    try {
        const coursesSnapshot = await db.collection('courses').get();
        
        select.innerHTML = '<option value="">-- Sélectionner un cours --</option>';
        
        coursesSnapshot.docs.forEach(doc => {
            const course = doc.data();
            const price = course.price || 0;
            const priceLabel = price > 0 ? ` (${price} HTG)` : ' (Gratuit)';
            const option = document.createElement('option');
            option.value = doc.id;
            option.textContent = `${course.title || 'Sans titre'}${priceLabel}`;
            select.appendChild(option);
        });
        
        console.log('Cours chargés pour inscription:', coursesSnapshot.size);
    } catch (error) {
        console.error('Erreur chargement cours:', error);
    }
}

async function handleManualEnrollment(event) {
    event.preventDefault();
    
    const form = event.target;
    const formData = new FormData(form);
    
    const studentEmail = formData.get('studentEmail').trim().toLowerCase();
    const courseId = formData.get('courseId');
    const reason = formData.get('reason');
    const note = formData.get('note');
    
    if (!studentEmail || !courseId) {
        showNotification('Veuillez remplir tous les champs obligatoires', 'error');
        return;
    }
    
    try {
        showLoading(true);
        
        // 1. Chercher l'étudiant par email
        const usersSnapshot = await db.collection('users')
            .where('email', '==', studentEmail)
            .get();
        
        if (usersSnapshot.empty) {
            showNotification('Aucun utilisateur trouvé avec cet email. L\'étudiant doit d\'abord créer un compte.', 'error');
            showLoading(false);
            return;
        }
        
        const studentDoc = usersSnapshot.docs[0];
        const studentId = studentDoc.id;
        const studentData = studentDoc.data();
        
        // 2. Récupérer les infos du cours
        const courseDoc = await db.collection('courses').doc(courseId).get();
        if (!courseDoc.exists) {
            showNotification('Cours non trouvé', 'error');
            showLoading(false);
            return;
        }
        
        const courseData = courseDoc.data();
        
        // 3. Vérifier si l'étudiant est déjà inscrit
        const existingEnrollment = await db.collection('enrollments')
            .where('userId', '==', studentId)
            .where('courseId', '==', courseId)
            .get();
        
        if (!existingEnrollment.empty) {
            showNotification('Cet étudiant est déjà inscrit à ce cours', 'warning');
            showLoading(false);
            return;
        }
        
        // 4. Créer l'inscription
        const enrollmentData = {
            userId: studentId,
            userEmail: studentEmail,
            userName: studentData.name || studentData.displayName || studentEmail,
            courseId: courseId,
            courseTitle: courseData.title || 'Sans titre',
            enrolledAt: firebase.firestore.FieldValue.serverTimestamp(),
            status: 'active',
            paymentStatus: 'admin_granted',
            paymentAmount: 0,
            originalPrice: courseData.price || 0,
            grantReason: reason,
            grantNote: note,
            grantedBy: firebase.auth().currentUser?.email || 'admin',
            grantedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        await db.collection('enrollments').add(enrollmentData);
        
        // 5. Mettre à jour le profil de l'étudiant avec le cours
        const userProgress = studentData.progress || {};
        userProgress[courseId] = {
            enrolledAt: firebase.firestore.FieldValue.serverTimestamp(),
            completedLessons: [],
            completedQuizzes: [],
            percentage: 0,
            grantedAccess: true
        };
        
        const enrolledCourses = studentData.enrolledCourses || [];
        if (!enrolledCourses.includes(courseId)) {
            enrolledCourses.push(courseId);
        }
        
        await db.collection('users').doc(studentId).update({
            progress: userProgress,
            enrolledCourses: enrolledCourses
        });
        
        // 6. Incrémenter le compteur d'étudiants du cours
        await db.collection('courses').doc(courseId).update({
            studentsCount: firebase.firestore.FieldValue.increment(1)
        });
        
        showNotification(`✅ ${studentData.name || studentEmail} a été inscrit(e) au cours "${courseData.title}" avec succès!`, 'success');
        closeModal('enrollStudentModal');
        form.reset();
        
        // Recharger les données
        await loadAdminData();
        
        showLoading(false);
    } catch (error) {
        console.error('Erreur inscription manuelle:', error);
        showNotification('Erreur: ' + error.message, 'error');
        showLoading(false);
    }
}

// Charger les cours quand le modal s'ouvre
const originalOpenModal = window.openModal;
window.openModal = function(modalId) {
    document.getElementById(modalId).classList.add('active');
    document.getElementById(modalId).style.display = 'flex';
    
    // Charger les cours si c'est le modal d'inscription
    if (modalId === 'enrollStudentModal') {
        loadCoursesForEnrollment();
    }
};

window.navigateTo = navigateTo;
window.openAddFormateurModal = openAddFormateurModal;
window.openAddCourseModal = openAddCourseModal;
window.closeModal = closeModal;
window.handleAddFormateur = handleAddFormateur;
window.handleAddAdmin = handleAddAdmin;
window.handleAddCourse = handleAddCourse;
window.handleManualEnrollment = handleManualEnrollment;
window.editFormateur = editFormateur;
window.deleteFormateur = deleteFormateur;
window.viewEtudiant = viewEtudiant;
window.deleteEtudiant = deleteEtudiant;
window.exportData = exportData;
window.viewReports = viewReports;
window.saveAdminSettings = saveAdminSettings;window.filterTransactions = filterTransactions;
window.exportFinancialReport = exportFinancialReport;

// ============================================
// COMPTABILITÉ & REVENUS
// ============================================

let allEnrollments = [];
let allCoursesData = [];
let allFilieresData = [];
let allTransactions = [];
let allPaymentsData = [];
let allUsersData = [];

async function loadAccountingData() {
    try {
        console.log('Chargement données comptabilité...');
        
        // Helper timeout
        const withTimeout = (promise, ms) => Promise.race([
            promise,
            new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), ms))
        ]);
        
        // Récupérer tous les cours (avec limite)
        try {
            const coursesSnapshot = await withTimeout(db.collection('courses').limit(50).get(), 10000);
            allCoursesData = coursesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            console.log('Cours chargés:', allCoursesData.length);
        } catch (e) {
            console.error('Erreur cours:', e.message);
            allCoursesData = [];
        }
        
        // Récupérer toutes les filières
        try {
            const filieresSnapshot = await withTimeout(db.collection('filieres').get(), 10000);
            allFilieresData = filieresSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            console.log('Filières chargées:', allFilieresData.length);
        } catch (e) {
            console.error('Erreur filières:', e.message);
            allFilieresData = [];
        }
        
        // Récupérer toutes les inscriptions depuis enrollments
        try {
            const enrollmentsSnapshot = await withTimeout(db.collection('enrollments').get(), 10000);
            allEnrollments = enrollmentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            console.log('Enrollments chargés:', allEnrollments.length);
        } catch (e) {
            console.error('Erreur enrollments:', e.message);
            allEnrollments = [];
        }
        
        // Récupérer toutes les transactions
        try {
            const transactionsSnapshot = await withTimeout(db.collection('transactions').get(), 10000);
            allTransactions = transactionsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            console.log('Transactions chargées:', allTransactions.length);
        } catch (e) {
            console.log('Collection transactions non trouvée ou erreur');
            allTransactions = [];
        }
        
        // Récupérer tous les paiements (pour les filières)
        try {
            const paymentsSnapshot = await withTimeout(db.collection('payments').get(), 10000);
            allPaymentsData = paymentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            console.log('Payments chargés:', allPaymentsData.length);
        } catch (e) {
            console.log('Collection payments non trouvée ou erreur');
            allPaymentsData = [];
        }
        
        // Récupérer les users pour les données de progression/inscription
        try {
            const usersSnapshot = await withTimeout(db.collection('users').get(), 10000);
            allUsersData = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            console.log('Users chargés:', allUsersData.length);
        } catch (e) {
            console.error('Erreur users:', e.message);
            allUsersData = [];
        }
        
        // Normaliser les données financières depuis plusieurs sources
        normalizeFinancialData();
        
        // Calculer les statistiques
        calculateFinancialStats();
        
        // Rendre le tableau des revenus par cours
        renderCourseRevenueTable();
        
        // Rendre l'historique des transactions
        renderTransactionsTable();
        
    } catch (error) {
        console.error('Erreur chargement comptabilité:', error);
    }
}

// Normaliser les données financières depuis enrollments, transactions et users
function normalizeFinancialData() {
    const normalized = [];
    const seen = new Set();
    
    console.log('=== NORMALISATION DONNÉES FINANCIÈRES ===');
    console.log('Enrollments bruts:', allEnrollments.length);
    console.log('Payments bruts:', allPaymentsData.length);
    
    // Créer un map des paiements par filiereId/userId pour accès rapide
    const filierePaymentsMap = {};
    allPaymentsData.forEach(payment => {
        if (payment.filiereId && payment.userId) {
            const key = `${payment.userId}-${payment.filiereId}`;
            if (!filierePaymentsMap[key] || payment.amount > (filierePaymentsMap[key].amount || 0)) {
                filierePaymentsMap[key] = payment;
            }
        }
    });
    console.log('Paiements filières mappés:', Object.keys(filierePaymentsMap).length);
    
    // Source 1: Collection enrollments
    allEnrollments.forEach(enrollment => {
        let amount = enrollment.price || enrollment.paymentAmount || enrollment.amount || 0;
        const status = enrollment.paymentStatus || enrollment.status || '';
        let isPaid = (status === 'paid' || status === 'completed');
        const isFree = status === 'admin_granted' || enrollment.grantedBy;
        
        // Si c'est une inscription à une filière, chercher le paiement associé
        if (enrollment.filiereId) {
            const paymentKey = `${enrollment.userId}-${enrollment.filiereId}`;
            const payment = filierePaymentsMap[paymentKey];
            if (payment && payment.amount > 0) {
                amount = payment.amount;
                isPaid = payment.status === 'completed' || payment.status === 'paid';
                console.log('Filière payment found:', {
                    filiereId: enrollment.filiereId,
                    userId: enrollment.userId,
                    amount: amount,
                    status: payment.status
                });
            }
        }
        
        // Log pour déboguer
        if (amount > 0 || enrollment.filiereId) {
            console.log('Enrollment:', {
                courseId: enrollment.courseId,
                filiereId: enrollment.filiereId,
                amount: amount,
                status: status,
                isPaid: isPaid,
                paymentStatus: enrollment.paymentStatus
            });
        }
        
        // Trouver le titre du cours
        const course = allCoursesData.find(c => c.id === enrollment.courseId);
        
        // Trouver l'utilisateur
        const user = allUsersData.find(u => u.id === enrollment.userId);
        
        // Créer une clé unique
        const key = enrollment.filiereId 
            ? `filiere-${enrollment.userId || ''}-${enrollment.filiereId}`
            : `course-${enrollment.userId || ''}-${enrollment.courseId}-${enrollment.enrolledAt?.seconds || ''}`;
            
        if (!seen.has(key)) {
            seen.add(key);
            normalized.push({
                ...enrollment,
                paymentAmount: amount,
                courseTitle: enrollment.courseTitle || course?.title || 'Cours inconnu',
                userName: enrollment.userName || user?.name || user?.email || '-',
                userEmail: enrollment.userEmail || user?.email || '-',
                isPaid: isPaid && amount > 0 && !isFree,
                isFree: isFree || (amount === 0 && !enrollment.filiereId),
                date: enrollment.enrolledAt || enrollment.grantedAt || enrollment.createdAt
            });
        }
    });
    
    // Source 2: Collection payments (pour les filières non présentes dans enrollments)
    allPaymentsData.forEach(payment => {
        if (payment.type !== 'filiere' || !payment.filiereId) return;
        
        const amount = payment.amount || 0;
        if (amount <= 0) return;
        
        const key = `filiere-${payment.userId || ''}-${payment.filiereId}`;
        if (seen.has(key)) return; // Déjà traité via enrollment
        
        seen.add(key);
        const filiere = allFilieresData.find(f => f.id === payment.filiereId);
        const user = allUsersData.find(u => u.id === payment.userId);
        
        normalized.push({
            userId: payment.userId,
            filiereId: payment.filiereId,
            filiereTitle: payment.filiereTitle || filiere?.title || 'Filière inconnue',
            type: 'filiere',
            paymentAmount: amount,
            userName: user?.name || user?.email || payment.customerEmail || '-',
            userEmail: user?.email || payment.customerEmail || '-',
            isPaid: payment.status === 'completed' || payment.status === 'paid',
            isFree: false,
            date: payment.createdAt,
            paymentStatus: payment.status || 'completed'
        });
    });
    
    // Source 3: Collection transactions (paiements Stripe)
    allTransactions.forEach(tx => {
        const amount = tx.amount || tx.price || 0;
        if (amount <= 0) return;
        
        const course = allCoursesData.find(c => c.id === tx.courseId);
        const user = allUsersData.find(u => u.id === tx.userId);
        
        const key = `tx-${tx.userId || ''}-${tx.courseId}-${tx.createdAt?.seconds || ''}`;
        if (!seen.has(key)) {
            seen.add(key);
            normalized.push({
                ...tx,
                paymentAmount: amount,
                courseTitle: tx.courseTitle || course?.title || 'Cours inconnu',
                userName: user?.name || user?.email || '-',
                userEmail: user?.email || '-',
                isPaid: tx.status === 'completed' || tx.status === 'paid',
                isFree: false,
                date: tx.createdAt,
                paymentStatus: tx.status || 'completed',
                paymentMethod: tx.paymentMethod || 'stripe'
            });
        }
    });
    
    // Source 4: Progression des utilisateurs (pour inscriptions manuelles/anciennes)
    allUsersData.forEach(user => {
        const progress = user.progress || {};
        const courses = user.courses || [];
        const enrolledCourses = user.enrolledCourses || [];
        
        [...courses, ...enrolledCourses].forEach(courseId => {
            const courseProgress = progress[courseId];
            const course = allCoursesData.find(c => c.id === courseId);
            
            // Vérifier si déjà compté
            const existsInEnrollments = normalized.some(e => 
                e.userId === user.id && e.courseId === courseId
            );
            
            if (!existsInEnrollments && course) {
                // Inscription sans paiement tracé (ancienne ou gratuite)
                const enrollDate = courseProgress?.enrolledAt || courseProgress?.startedAt;
                
                normalized.push({
                    userId: user.id,
                    courseId: courseId,
                    paymentAmount: 0,
                    courseTitle: course.title || 'Cours inconnu',
                    userName: user.name || user.email || '-',
                    userEmail: user.email || '-',
                    isPaid: false,
                    isFree: true,
                    date: enrollDate,
                    paymentStatus: 'unknown',
                    enrolledAt: enrollDate
                });
            }
        });
    });
    
    console.log('Données financières normalisées:', normalized.length, 'entrées');
    allEnrollments = normalized;
}

function calculateFinancialStats() {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    
    let totalRevenue = 0;
    let monthRevenue = 0;
    let weekRevenue = 0;
    let totalTransactions = 0;
    
    allEnrollments.forEach(enrollment => {
        const amount = enrollment.paymentAmount || enrollment.price || enrollment.amount || 0;
        
        if (enrollment.isPaid && amount > 0) {
            totalRevenue += amount;
            totalTransactions++;
            
            // Vérifier la date
            let enrollDate = null;
            const dateField = enrollment.date || enrollment.enrolledAt || enrollment.grantedAt || enrollment.createdAt;
            if (dateField) {
                enrollDate = dateField.toDate ? dateField.toDate() : new Date(dateField);
            }
            
            if (enrollDate && !isNaN(enrollDate.getTime())) {
                if (enrollDate >= startOfMonth) {
                    monthRevenue += amount;
                }
                if (enrollDate >= startOfWeek) {
                    weekRevenue += amount;
                }
            }
        }
    });
    
    // Mettre à jour l'affichage de la section Comptabilité
    const totalRevenueEl = document.getElementById('accountingTotalRevenue');
    const monthRevenueEl = document.getElementById('accountingMonthRevenue');
    const weekRevenueEl = document.getElementById('accountingWeekRevenue');
    const totalTransactionsEl = document.getElementById('accountingTotalTransactions');
    
    if (totalRevenueEl) totalRevenueEl.textContent = totalRevenue.toLocaleString() + ' HTG';
    if (monthRevenueEl) monthRevenueEl.textContent = monthRevenue.toLocaleString() + ' HTG';
    if (weekRevenueEl) weekRevenueEl.textContent = weekRevenue.toLocaleString() + ' HTG';
    if (totalTransactionsEl) totalTransactionsEl.textContent = totalTransactions;
    
    // AUSSI mettre à jour TOUS les champs de revenus du tableau de bord principal
    const dashboardRevenueEl = document.getElementById('totalRevenue');
    if (dashboardRevenueEl) {
        dashboardRevenueEl.textContent = formatCurrency(totalRevenue);
    }
    
    // Mettre à jour monthlyRevenue dans la section Statistiques
    const statsMonthlyRevenueEl = document.getElementById('monthlyRevenue');
    if (statsMonthlyRevenueEl) {
        statsMonthlyRevenueEl.textContent = formatCurrency(monthRevenue);
    }
    
    console.log('Stats financières (comptabilité):', { totalRevenue, monthRevenue, weekRevenue, totalTransactions });
}

function renderCourseRevenueTable() {
    const tbody = document.getElementById('courseRevenueBody');
    if (!tbody) return;
    
    // Calculer le revenu par cours
    const courseStats = {};
    
    // Initialiser les cours
    allCoursesData.forEach(course => {
        courseStats['course_' + course.id] = {
            title: course.title || 'Sans titre',
            price: course.price || 0,
            paidStudents: 0,
            freeStudents: 0,
            revenue: 0,
            type: 'cours'
        };
    });
    
    // Initialiser les filières
    allFilieresData.forEach(filiere => {
        courseStats['filiere_' + filiere.id] = {
            title: '🎓 ' + (filiere.title || 'Sans titre'),
            price: filiere.price || 0,
            paidStudents: 0,
            freeStudents: 0,
            revenue: 0,
            type: 'filiere'
        };
    });
    
    allEnrollments.forEach(enrollment => {
        const courseId = enrollment.courseId;
        const filiereId = enrollment.filiereId;
        
        // Si c'est une inscription à une filière
        if (filiereId) {
            const key = 'filiere_' + filiereId;
            if (!courseStats[key]) {
                const filiere = allFilieresData.find(f => f.id === filiereId);
                courseStats[key] = {
                    title: '🎓 ' + (filiere?.title || enrollment.filiereTitle || 'Filière supprimée'),
                    price: filiere?.price || enrollment.originalPrice || 0,
                    paidStudents: 0,
                    freeStudents: 0,
                    revenue: 0,
                    type: 'filiere'
                };
            }
            
            const amount = enrollment.paymentAmount || enrollment.price || enrollment.amount || 0;
            
            if (enrollment.isPaid && amount > 0) {
                courseStats[key].paidStudents++;
                courseStats[key].revenue += amount;
            } else if (enrollment.isFree) {
                courseStats[key].freeStudents++;
            }
        }
        // Si c'est une inscription à un cours individuel (sans filière)
        else if (courseId) {
            const key = 'course_' + courseId;
            if (!courseStats[key]) {
                courseStats[key] = {
                    title: enrollment.courseTitle || 'Cours supprimé',
                    price: enrollment.originalPrice || 0,
                    paidStudents: 0,
                    freeStudents: 0,
                    revenue: 0,
                    type: 'cours'
                };
            }
            
            const amount = enrollment.paymentAmount || enrollment.price || enrollment.amount || 0;
            
            if (enrollment.isPaid && amount > 0) {
                courseStats[key].paidStudents++;
                courseStats[key].revenue += amount;
            } else if (enrollment.isFree) {
                courseStats[key].freeStudents++;
            }
        }
    });
    
    // Calculer le total
    let totalPaid = 0;
    let totalFree = 0;
    let totalRev = 0;
    
    Object.values(courseStats).forEach(stat => {
        totalPaid += stat.paidStudents;
        totalFree += stat.freeStudents;
        totalRev += stat.revenue;
    });
    
    // Trier: d'abord les filières, puis par revenu décroissant
    const sortedItems = Object.entries(courseStats).sort((a, b) => {
        // Filières en premier
        if (a[1].type === 'filiere' && b[1].type !== 'filiere') return -1;
        if (a[1].type !== 'filiere' && b[1].type === 'filiere') return 1;
        // Puis par revenu
        return b[1].revenue - a[1].revenue;
    });
    
    // Générer le HTML
    tbody.innerHTML = sortedItems.map(([itemId, stat]) => {
        const percentage = totalRev > 0 ? Math.round((stat.revenue / totalRev) * 100) : 0;
        const priceDisplay = stat.price > 0 ? `${stat.price.toLocaleString()} HTG` : 'Gratuit';
        const rowClass = stat.type === 'filiere' ? 'style="background-color: #f0f9ff;"' : '';
        
        return `
            <tr ${rowClass}>
                <td><strong>${stat.title}</strong></td>
                <td>${priceDisplay}</td>
                <td>${stat.paidStudents}</td>
                <td>${stat.freeStudents}</td>
                <td style="color: #059669; font-weight: 600;">${stat.revenue.toLocaleString()} HTG</td>
                <td>
                    <div class="revenue-bar">
                        <div class="revenue-bar-fill" style="width: ${percentage}%"></div>
                    </div>
                    ${percentage}%
                </td>
            </tr>
        `;
    }).join('');
    
    // Mettre à jour le footer
    document.getElementById('totalPaidStudents').textContent = totalPaid;
    document.getElementById('totalFreeStudents').textContent = totalFree;
    document.getElementById('totalRevenueSum').textContent = totalRev.toLocaleString() + ' HTG';
}

function renderTransactionsTable(filter = 'all', monthFilter = null) {
    const tbody = document.getElementById('transactionsBody');
    if (!tbody) return;
    
    // Filtrer les inscriptions
    let filtered = [...allEnrollments];
    
    if (filter === 'paid') {
        filtered = filtered.filter(e => e.isPaid);
    } else if (filter === 'admin_granted') {
        filtered = filtered.filter(e => e.isFree);
    } else if (filter === 'refund') {
        filtered = filtered.filter(e => e.paymentStatus === 'refunded');
    }
    
    // Filtrer par mois
    if (monthFilter) {
        const [year, month] = monthFilter.split('-').map(Number);
        filtered = filtered.filter(e => {
            const dateField = e.date || e.enrolledAt || e.grantedAt || e.createdAt;
            let date = dateField?.toDate ? dateField.toDate() : (dateField ? new Date(dateField) : null);
            return date && !isNaN(date.getTime()) && date.getFullYear() === year && date.getMonth() === month - 1;
        });
    }
    
    // Trier par date décroissante
    filtered.sort((a, b) => {
        const dateFieldA = a.date || a.enrolledAt || a.grantedAt || a.createdAt;
        const dateFieldB = b.date || b.enrolledAt || b.grantedAt || b.createdAt;
        const dateA = dateFieldA?.toDate ? dateFieldA.toDate() : (dateFieldA ? new Date(dateFieldA) : new Date(0));
        const dateB = dateFieldB?.toDate ? dateFieldB.toDate() : (dateFieldB ? new Date(dateFieldB) : new Date(0));
        return dateB - dateA;
    });
    
    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#666;">Aucune transaction trouvée</td></tr>';
        return;
    }
    
    tbody.innerHTML = filtered.map(enrollment => {
        const dateField = enrollment.date || enrollment.enrolledAt || enrollment.grantedAt || enrollment.createdAt;
        let date = dateField?.toDate ? dateField.toDate() : (dateField ? new Date(dateField) : null);
        
        const dateStr = date && !isNaN(date.getTime()) ? date.toLocaleDateString('fr-FR', { 
            day: '2-digit', 
            month: 'short', 
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }) : '-';
        
        const amount = enrollment.paymentAmount || enrollment.price || enrollment.amount || 0;
        
        let typeLabel = 'Inscription';
        let statusClass = 'status-paid';
        let statusLabel = 'Payé';
        
        if (enrollment.isFree) {
            typeLabel = enrollment.grantReason ? `Gratuit (${enrollment.grantReason})` : 'Gratuit';
            statusClass = 'status-free';
            statusLabel = 'Offert';
        } else if (enrollment.paymentStatus === 'refunded') {
            typeLabel = 'Remboursement';
            statusClass = 'status-refund';
            statusLabel = 'Remboursé';
        } else if (enrollment.isPaid) {
            if (enrollment.paymentMethod) {
                typeLabel = `Paiement ${enrollment.paymentMethod}`;
            }
        }
        
        const amountDisplay = enrollment.isPaid ? `+${amount.toLocaleString()} HTG` : 
                       enrollment.paymentStatus === 'refunded' ? `-${amount.toLocaleString()} HTG` : '0 HTG';
        
        return `
            <tr>
                <td>${dateStr}</td>
                <td>${enrollment.userName || enrollment.userEmail || '-'}</td>
                <td>${enrollment.courseTitle || '-'}</td>
                <td>${typeLabel}</td>
                <td style="font-weight: 600; color: ${enrollment.isPaid ? '#059669' : enrollment.paymentStatus === 'refunded' ? '#dc2626' : '#6b7280'};">${amountDisplay}</td>
                <td><span class="${statusClass}">${statusLabel}</span></td>
            </tr>
        `;
    }).join('');
}

function filterTransactions() {
    const filter = document.getElementById('transactionFilter').value;
    const month = document.getElementById('transactionMonth').value;
    renderTransactionsTable(filter, month || null);
}

function exportFinancialReport() {
    // Préparer les données pour l'export CSV
    let csv = 'Rapport Financier - Eloquence\n\n';
    csv += 'Date export:,' + new Date().toLocaleDateString('fr-FR') + '\n\n';
    
    // Résumé
    csv += 'RESUME FINANCIER\n';
    csv += 'Revenu Total,' + (document.getElementById('accountingTotalRevenue')?.textContent || '0 HTG') + '\n';
    csv += 'Revenu ce mois,' + (document.getElementById('accountingMonthRevenue')?.textContent || '0 HTG') + '\n';
    csv += 'Revenu cette semaine,' + (document.getElementById('accountingWeekRevenue')?.textContent || '0 HTG') + '\n';
    csv += 'Nombre de transactions,' + (document.getElementById('accountingTotalTransactions')?.textContent || '0') + '\n\n';
    
    // Revenus par cours
    csv += 'REVENUS PAR COURS\n';
    csv += 'Cours,Prix,Etudiants Payants,Inscriptions Gratuites,Revenu\n';
    
    const courseStats = {};
    allCoursesData.forEach(course => {
        courseStats[course.id] = {
            title: course.title || 'Sans titre',
            price: course.price || 0,
            paidStudents: 0,
            freeStudents: 0,
            revenue: 0
        };
    });
    
    allEnrollments.forEach(enrollment => {
        const courseId = enrollment.courseId;
        if (!courseStats[courseId]) return;
        
        const isPaid = enrollment.paymentStatus === 'paid' || enrollment.paymentStatus === 'completed';
        if (isPaid && enrollment.paymentAmount > 0) {
            courseStats[courseId].paidStudents++;
            courseStats[courseId].revenue += enrollment.paymentAmount || 0;
        } else {
            courseStats[courseId].freeStudents++;
        }
    });
    
    Object.values(courseStats).forEach(stat => {
        csv += '"' + stat.title + '",' + stat.price + ' HTG,' + stat.paidStudents + ',' + stat.freeStudents + ',' + stat.revenue + ' HTG\n';
    });
    
    // Télécharger le fichier
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'rapport-financier-' + new Date().toISOString().split('T')[0] + '.csv';
    link.click();
    
    showNotification('Rapport financier exporte avec succes!', 'success');
}

// ============================================
// GESTION DES FILIÈRES
// ============================================

let allFilieres = [];
let currentFiliereFilter = 'all';

async function loadFilieres() {
    try {
        console.log('=== Chargement des filières ===');
        const snapshot = await db.collection('filieres').get();
        
        allFilieres = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        
        console.log('Filières trouvées:', allFilieres.length);
        
        // Mettre à jour le badge
        const badge = document.getElementById('filieresBadge');
        if (badge) {
            badge.textContent = allFilieres.length;
        }
        
        // Afficher les filières
        renderFilieres(allFilieres);
        
    } catch (error) {
        console.error('Erreur chargement filières:', error);
        const grid = document.getElementById('filieresGrid');
        if (grid) {
            grid.innerHTML = '<p style="color: red; padding: 20px;">Erreur lors du chargement des filières</p>';
        }
    }
}

function filterFilieres(filter) {
    currentFiliereFilter = filter;
    
    // Update tab buttons
    document.querySelectorAll('#filieres .tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === filter);
    });
    
    let filtered = allFilieres;
    if (filter === 'published') {
        filtered = allFilieres.filter(f => f.status === 'published');
    } else if (filter === 'draft') {
        filtered = allFilieres.filter(f => f.status === 'draft' || !f.status);
    }
    
    renderFilieres(filtered);
}

function renderFilieres(filieres) {
    const grid = document.getElementById('filieresGrid');
    if (!grid) return;
    
    if (filieres.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: #666;">
                <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="1.5" style="margin-bottom: 20px;">
                    <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
                </svg>
                <h3 style="font-size: 1.3rem; color: #333; margin-bottom: 10px;">Aucune filière trouvée</h3>
                <p>Créez votre première filière en cliquant sur "Créer une Filière"</p>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = filieres.map(filiere => {
        const statusClass = filiere.status === 'published' ? 'status-published' : 'status-draft';
        const statusText = filiere.status === 'published' ? 'Publiée' : 'Brouillon';
        const coursesCount = filiere.courses ? filiere.courses.length : 0;
        const certType = filiere.certificationType === 'diplome' ? 'Diplôme' : 
                         filiere.certificationType === 'certificat' ? 'Certificat' : 
                         filiere.certificationType === 'attestation' ? 'Attestation' : 'Non défini';
        
        const gradient = filiere.color || 'linear-gradient(135deg, #3d6b5d 0%, #2d5a4d 100%)';
        const hasImage = filiere.featuredImage && filiere.featuredImage.trim() !== '';
        
        // Style du header - utiliser l'image si disponible, sinon le gradient
        const headerStyle = hasImage 
            ? `background: url('${filiere.featuredImage}') center/cover no-repeat; color: white; padding: 20px; border-radius: 12px 12px 0 0; min-height: 100px; position: relative;`
            : `background: ${gradient}; color: white; padding: 20px; border-radius: 12px 12px 0 0;`;
        
        // Overlay sombre pour améliorer la lisibilité du texte sur l'image
        const overlayStyle = hasImage 
            ? 'position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.4); border-radius: 12px 12px 0 0;'
            : '';
        
        return `
            <div class="filiere-card" style="--card-gradient: ${gradient};">
                <div class="filiere-card-header" style="${headerStyle}">
                    ${hasImage ? `<div style="${overlayStyle}"></div>` : ''}
                    <div style="position: relative; z-index: 1;">
                        <h3 style="margin: 0 0 5px 0; font-size: 1.1rem;">${escapeHtml(filiere.title || 'Sans titre')}</h3>
                        <span class="badge ${statusClass}" style="font-size: 0.75rem;">${statusText}</span>
                    </div>
                </div>
                <div class="filiere-card-body" style="padding: 15px;">
                    <p style="color: #666; font-size: 0.9rem; margin-bottom: 10px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                        ${escapeHtml(filiere.description || 'Aucune description')}
                    </p>
                    <div style="display: flex; gap: 15px; font-size: 0.85rem; color: #888; margin-bottom: 15px;">
                        <span>📚 ${coursesCount} cours</span>
                        <span>🎓 ${certType}</span>
                    </div>
                    <div style="display: flex; gap: 10px;">
                        <button class="btn-sm btn-primary" onclick="editFiliere('${filiere.id}')" style="flex: 1;">
                            ✏️ Modifier
                        </button>
                        <button class="btn-sm ${filiere.status === 'published' ? 'btn-warning' : 'btn-success'}" 
                                onclick="toggleFiliereStatus('${filiere.id}', '${filiere.status}')" style="flex: 1;">
                            ${filiere.status === 'published' ? '📥 Dépublier' : '📤 Publier'}
                        </button>
                        <button class="btn-sm btn-danger" onclick="deleteFiliere('${filiere.id}')" style="width: 40px;">
                            🗑️
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function editFiliere(filiereId) {
    window.location.href = `filiere-builder.html?id=${filiereId}`;
}

async function toggleFiliereStatus(filiereId, currentStatus) {
    const newStatus = currentStatus === 'published' ? 'draft' : 'published';
    const action = newStatus === 'published' ? 'publier' : 'dépublier';
    
    if (!confirm(`Êtes-vous sûr de vouloir ${action} cette filière ?`)) {
        return;
    }
    
    try {
        await db.collection('filieres').doc(filiereId).update({
            status: newStatus,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        showNotification(`Filière ${newStatus === 'published' ? 'publiée' : 'dépubliée'} avec succès!`, 'success');
        await loadFilieres();
        
    } catch (error) {
        console.error('Erreur changement status filière:', error);
        showNotification('Erreur lors du changement de status', 'error');
    }
}

async function deleteFiliere(filiereId) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette filière ? Cette action est irréversible.')) {
        return;
    }
    
    try {
        await db.collection('filieres').doc(filiereId).delete();
        showNotification('Filière supprimée avec succès!', 'success');
        await loadFilieres();
        
    } catch (error) {
        console.error('Erreur suppression filière:', error);
        showNotification('Erreur lors de la suppression', 'error');
    }
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Exposer les fonctions globalement
window.loadFilieres = loadFilieres;
window.filterFilieres = filterFilieres;
window.editFiliere = editFiliere;
window.toggleFiliereStatus = toggleFiliereStatus;
window.deleteFiliere = deleteFiliere;