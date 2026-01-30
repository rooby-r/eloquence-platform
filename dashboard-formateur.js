// ============================================
// DASHBOARD FORMATEUR - JavaScript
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

function safeRemoveItem(key) {
    try {
        localStorage.removeItem(key);
    } catch (e) {
        try {
            sessionStorage.removeItem(key);
        } catch (e2) {}
    }
}

// Exposer navigateToSection globalement dès le début pour les onclick HTML
window.navigateToSection = function(sectionId) {
    console.log('Navigation rapide vers:', sectionId);
    
    // Retirer la classe active de tous les nav-items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    
    // Ajouter la classe active au bon nav-item
    const navItem = document.querySelector(`.nav-item[data-section="${sectionId}"]`);
    if (navItem) {
        navItem.classList.add('active');
    }
    
    // Cacher toutes les sections
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Afficher la section cible
    const targetSection = document.getElementById(sectionId);
    if (targetSection) {
        targetSection.classList.add('active');
        console.log('Section activée:', sectionId);
    } else {
        console.error('Section non trouvée:', sectionId);
    }
    
    // Charger les données spécifiques à la section
    if (typeof loadSectionData === 'function') {
        loadSectionData(sectionId);
    }
};

document.addEventListener('DOMContentLoaded', function() {
    console.log('Dashboard Formateur loaded');
    
    // Check authentication
    checkAuth();
    
    // Initialize navigation
    initNavigation();
    
    // Initialize sidebar toggle
    initSidebarToggle();
    
    // Initialize course tabs
    initCourseTabs();
    
    // Initialize modal
    initModal();
    
    // Initialize logout
    initLogout();
    
    // Load user data
    loadUserData();
    
    // Initialize global search
    initGlobalSearch();
});

// ============================================
// AUTHENTICATION CHECK
// ============================================

function checkAuth() {
    console.log('Checking auth...');
    
    // En mode file://, ne pas rediriger (mode test local)
    if (window.location.protocol === 'file:') {
        console.log('Mode fichier local - pas de redirection');
        return;
    }
    
    // Utiliser UNIQUEMENT Firebase pour l'authentification
    if (typeof firebase !== 'undefined' && firebase.auth) {
        firebase.auth().onAuthStateChanged(function(user) {
            if (user) {
                console.log('Firebase user logged in:', user.uid);
                // Utilisateur connecte via Firebase - charger les stats
                loadFormateurStats(user);
                
                // Charger le nombre de messages non lus
                loadUnreadMessagesCount();
                
                // Charger les notifications
                initNotifications();
                
                // Mettre à jour le nom d'affichage
                updateUserDisplay(user);
            } else {
                console.log('Not logged in via Firebase, redirecting to index.html');
                window.location.href = '/';
            }
        });
    } else {
        // Firebase non disponible - mode test, ne pas rediriger
        console.log('Firebase not available, skipping auth check');
    }
}

// Mettre à jour l'affichage du nom utilisateur
async function updateUserDisplay(user) {
    try {
        // Récupérer les données utilisateur depuis Firestore
        const userDoc = await db.collection('users').doc(user.uid).get();
        const userData = userDoc.exists ? userDoc.data() : {};
        
        const displayName = userData.name || user.displayName || user.email.split('@')[0];
        
        // Welcome banner
        const welcomeName = document.getElementById('welcomeName');
        if (welcomeName) welcomeName.textContent = displayName;
        
        // Header
        const userName = document.querySelector('.user-name');
        if (userName) userName.textContent = displayName;
        
        // Sidebar
        const sidebarName = document.querySelector('.sidebar-header h2');
        if (sidebarName) sidebarName.textContent = displayName;
        
        // Avatar initials
        const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        document.querySelectorAll('.user-avatar').forEach(avatar => {
            avatar.textContent = initials;
        });
        
    } catch (e) {
        console.log('Note: Erreur mise à jour affichage:', e.message);
    }
}

// ============================================
// LOAD USER DATA
// ============================================

function loadUserData() {
    const userData = safeGetItem('userData');
    
    if (userData) {
        const user = JSON.parse(userData);
        console.log('User data loaded:', user);
        
        // Update sidebar name
        const sidebarHeader = document.querySelector('.sidebar-header h2');
        if (sidebarHeader && user.name) {
            sidebarHeader.textContent = user.name;
        }
        
        // Update header profile
        const userName = document.querySelector('.user-name');
        if (userName && user.name) {
            userName.textContent = user.name;
        }
        
        // Update avatar with initials
        const avatars = document.querySelectorAll('.user-avatar');
        if (avatars.length > 0 && user.name) {
            const initials = user.name.split(' ')
                .map(n => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2);
            
            avatars.forEach(avatar => {
                avatar.textContent = initials;
            });
        }
        
        // Update welcome message
        const welcomeTitle = document.querySelector('.welcome-text h1');
        if (welcomeTitle && user.name) {
            const firstName = user.name.split(' ')[0];
            welcomeTitle.textContent = `Bonjour, ${firstName} ! 👋`;
        }
        
        // Load formateur stats
        loadFormateurStats(user);
    }
}

// ============================================
// LOAD FORMATEUR STATS
// ============================================

async function loadFormateurStats(user) {
    console.log('Chargement des statistiques du formateur...');
    
    try {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) {
            console.log('Pas d\'utilisateur connecté');
            return;
        }
        
        const formateurId = currentUser.uid;
        console.log('Formateur ID:', formateurId);
        
        // 1. Charger les cours du formateur
        const coursesSnapshot = await db.collection('courses')
            .where('formateurId', '==', formateurId)
            .get();
        
        const courses = [];
        let totalStudents = 0;
        let totalRatings = 0;
        let ratingCount = 0;
        let publishedCount = 0;
        let draftCount = 0;
        
        coursesSnapshot.forEach(doc => {
            const course = { id: doc.id, ...doc.data() };
            courses.push(course);
            
            // Compter les étudiants
            if (course.enrolledStudents) {
                totalStudents += course.enrolledStudents.length || 0;
            }
            if (course.studentsCount) {
                totalStudents += course.studentsCount;
            }
            
            // Compter les ratings
            if (course.rating && course.rating > 0) {
                totalRatings += course.rating;
                ratingCount++;
            }
            
            // Compter publiés vs brouillons
            if (course.status === 'published' || course.status === 'active') {
                publishedCount++;
            } else {
                draftCount++;
            }
        });
        
        // 2. Compter les étudiants uniques inscrits aux cours du formateur
        const courseIds = courses.map(c => c.id);
        let uniqueStudents = new Set();
        
        if (courseIds.length > 0) {
            // Chercher dans les enrollments
            try {
                const enrollmentsSnapshot = await db.collection('enrollments')
                    .where('courseId', 'in', courseIds.slice(0, 10)) // Firestore limite à 10
                    .get();
                
                enrollmentsSnapshot.forEach(doc => {
                    const enrollment = doc.data();
                    if (enrollment.userId) {
                        uniqueStudents.add(enrollment.userId);
                    }
                });
            } catch (e) {
                console.log('Note: Collection enrollments non trouvée');
            }
            
            // Aussi vérifier les enrolledStudents dans chaque cours
            courses.forEach(course => {
                if (course.enrolledStudents && Array.isArray(course.enrolledStudents)) {
                    course.enrolledStudents.forEach(studentId => {
                        uniqueStudents.add(studentId);
                    });
                }
            });
        }
        
        const studentsCount = uniqueStudents.size > 0 ? uniqueStudents.size : totalStudents;
        
        // 3. Calculer la note moyenne
        const averageRating = ratingCount > 0 ? (totalRatings / ratingCount).toFixed(1) : '0';
        
        // 4. Calculer les revenus du mois en cours depuis les enrollments
        let monthlyRevenue = 0;
        let totalRevenue = 0;
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        
        // Créer un map des prix par courseId
        const coursePrices = {};
        courses.forEach(course => {
            coursePrices[course.id] = parseFloat(course.price) || 0;
        });
        
        // Récupérer les enrollments pour calculer les revenus réels
        // Map pour stocker les revenus par cours
        const courseRevenues = {};
        
        if (courseIds.length > 0) {
            try {
                // Pour chaque cours, récupérer ses enrollments
                for (const courseId of courseIds) {
                    courseRevenues[courseId] = 0;
                    
                    const enrollmentsSnapshot = await db.collection('enrollments')
                        .where('courseId', '==', courseId)
                        .get();
                    
                    enrollmentsSnapshot.forEach(doc => {
                        const enrollment = doc.data();
                        // Utiliser le prix de l'enrollment si disponible, sinon le prix du cours
                        const enrollmentPrice = enrollment.price !== undefined ? parseFloat(enrollment.price) : (coursePrices[courseId] || 0);
                        const status = (enrollment.paymentStatus || enrollment.status || 'completed').toLowerCase();
                        
                        // Compter tous les enrollments valides (completed, paid, active, free)
                        if (status === 'completed' || status === 'paid' || status === 'active' || status === 'free') {
                            // Ne compter que les cours payants
                            if (enrollmentPrice > 0) {
                                totalRevenue += enrollmentPrice;
                                courseRevenues[courseId] += enrollmentPrice;
                            }
                            
                            // Vérifier si l'inscription est du mois en cours
                            const enrolledAt = enrollment.enrolledAt?.toDate?.() || 
                                              (enrollment.enrolledAt ? new Date(enrollment.enrolledAt) : null);
                            
                            if (enrolledAt && enrolledAt >= startOfMonth && enrollmentPrice > 0) {
                                monthlyRevenue += enrollmentPrice;
                            }
                        }
                    });
                }
                
                // Ajouter les revenus calculés à chaque cours
                courses.forEach(course => {
                    course.totalRevenue = courseRevenues[course.id] || 0;
                });
                
            } catch (e) {
                console.log('Erreur calcul revenus depuis enrollments:', e.message);
                // Fallback: calcul basé sur enrolledStudents
                courses.forEach(course => {
                    const price = parseFloat(course.price) || 0;
                    const students = course.enrolledStudents?.length || course.studentsCount || 0;
                    course.totalRevenue = price * students;
                    totalRevenue += course.totalRevenue;
                });
            }
        }
        
        console.log('Statistiques calculées:', {
            coursesCount: courses.length,
            publishedCount,
            draftCount,
            studentsCount,
            averageRating,
            totalRevenue,
            monthlyRevenue
        });
        
        // 5. Mettre à jour l'interface
        // Banner stats
        const quickCourses = document.getElementById('quickCoursesCount');
        const quickStudents = document.getElementById('quickStudentsCount');
        const quickRating = document.getElementById('quickRating');
        
        if (quickCourses) quickCourses.textContent = publishedCount;
        if (quickStudents) quickStudents.textContent = studentsCount;
        if (quickRating) quickRating.textContent = averageRating;
        
        // Stat cards
        const statStudents = document.getElementById('statStudentsCount');
        const statCourses = document.getElementById('statCoursesCount');
        const statRating = document.getElementById('statRating');
        const statRevenue = document.getElementById('statRevenue');
        const statDraft = document.getElementById('statDraftCount');
        
        if (statStudents) statStudents.textContent = studentsCount;
        if (statCourses) statCourses.textContent = publishedCount;
        if (statRating) statRating.textContent = averageRating;
        if (statRevenue) statRevenue.textContent = formatCurrency(monthlyRevenue);
        if (statDraft) statDraft.textContent = draftCount > 0 ? `${draftCount} en brouillon` : '';
        
        // Mettre à jour le badge "Mes Étudiants" dans la sidebar
        const studentsBadge = document.getElementById('studentsBadge');
        if (studentsBadge) {
            studentsBadge.textContent = studentsCount;
            studentsBadge.style.display = studentsCount > 0 ? 'inline-block' : 'none';
        }
        
        // 6. Charger les activités récentes
        loadRecentActivities(formateurId);
        
    } catch (error) {
        console.error('Erreur chargement stats formateur:', error);
    }
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('fr-FR', {
        style: 'decimal',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount) + ' HTG';
}

// ============================================
// ACTIVITÉS RÉCENTES
// ============================================

async function loadRecentActivities(formateurId) {
    console.log('Chargement des activités récentes...');
    
    const container = document.getElementById('activityList');
    if (!container) {
        console.log('Container activityList non trouvé');
        return;
    }
    
    try {
        const activities = [];
        
        // 1. Récupérer les cours du formateur
        console.log('Récupération des cours pour formateurId:', formateurId);
        const coursesSnapshot = await db.collection('courses')
            .where('formateurId', '==', formateurId)
            .get();
        
        const courseIds = [];
        const coursesMap = {};
        
        coursesSnapshot.forEach(doc => {
            courseIds.push(doc.id);
            coursesMap[doc.id] = doc.data();
        });
        
        console.log('Cours trouvés:', courseIds.length);
        
        if (courseIds.length === 0) {
            container.innerHTML = `
                <div class="activity-item">
                    <div class="activity-content">
                        <p>Aucune activité récente</p>
                        <span class="activity-time">Créez votre premier cours pour commencer</span>
                    </div>
                </div>
            `;
            return;
        }
        
        // 2. Récupérer les inscriptions récentes (sans orderBy pour éviter les erreurs d'index)
        try {
            const enrollmentsSnapshot = await db.collection('enrollments')
                .where('courseId', 'in', courseIds.slice(0, 10))
                .limit(10)
                .get();
            
            const enrollmentsList = [];
            enrollmentsSnapshot.forEach(doc => {
                enrollmentsList.push({ id: doc.id, ...doc.data() });
            });
            
            // Trier côté client
            enrollmentsList.sort((a, b) => {
                const dateA = a.enrolledAt?.toDate?.() || new Date(0);
                const dateB = b.enrolledAt?.toDate?.() || new Date(0);
                return dateB - dateA;
            });
            
            for (const enrollment of enrollmentsList.slice(0, 5)) {
                // Récupérer le nom de l'étudiant
                let studentName = 'Un étudiant';
                try {
                    const userDoc = await db.collection('users').doc(enrollment.userId).get();
                    if (userDoc.exists) {
                        studentName = userDoc.data().name || userDoc.data().displayName || 'Un étudiant';
                    }
                } catch (e) {}
                
                const courseName = coursesMap[enrollment.courseId]?.title || 'votre cours';
                
                activities.push({
                    type: 'enrollment',
                    icon: 'green',
                    iconSvg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                        <circle cx="8.5" cy="7" r="4"></circle>
                        <line x1="20" y1="8" x2="20" y2="14"></line>
                        <line x1="23" y1="11" x2="17" y2="11"></line>
                    </svg>`,
                    text: `<strong>${studentName}</strong> s'est inscrit(e) à "${courseName}"`,
                    date: enrollment.enrolledAt?.toDate ? enrollment.enrolledAt.toDate() : new Date()
                });
            }
            console.log('Inscriptions chargées:', enrollmentsList.length);
        } catch (e) {
            console.log('Note: Erreur chargement enrollments:', e.message);
        }
        
        // 3. Récupérer les questions récentes (Q&R) - sans orderBy
        try {
            const allQuestionsList = [];
            for (const courseId of courseIds.slice(0, 5)) {
                const questionsSnapshot = await db.collection('questions')
                    .where('courseId', '==', courseId)
                    .limit(5)
                    .get();
                
                questionsSnapshot.forEach(doc => {
                    const question = doc.data();
                    allQuestionsList.push({
                        ...question,
                        courseName: coursesMap[courseId]?.title || 'un cours'
                    });
                });
            }
            
            // Trier côté client et prendre les 3 plus récentes par cours
            allQuestionsList.sort((a, b) => {
                const dateA = a.createdAt?.toDate?.() || new Date(0);
                const dateB = b.createdAt?.toDate?.() || new Date(0);
                return dateB - dateA;
            });
            
            allQuestionsList.slice(0, 10).forEach(question => {
                activities.push({
                    type: 'question',
                    icon: 'blue',
                    iconSvg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                    </svg>`,
                    text: `<strong>${question.authorName || 'Un étudiant'}</strong> a posé une question dans "${question.courseName}"`,
                    date: question.createdAt?.toDate ? question.createdAt.toDate() : new Date()
                });
            });
            console.log('Questions chargées:', allQuestionsList.length);
        } catch (e) {
            console.log('Note: Erreur chargement questions:', e.message);
        }
        
        // 4. Récupérer les progressions récentes (sans orderBy)
        try {
            const progressList = [];
            const progressSnapshot = await db.collection('progress')
                .where('courseId', 'in', courseIds.slice(0, 10))
                .limit(20)
                .get();
            
            progressSnapshot.forEach(doc => {
                progressList.push({ id: doc.id, ...doc.data() });
            });
            
            // Trier côté client
            progressList.sort((a, b) => {
                const dateA = a.lastUpdated?.toDate?.() || new Date(0);
                const dateB = b.lastUpdated?.toDate?.() || new Date(0);
                return dateB - dateA;
            });
            
            for (const progress of progressList.slice(0, 5)) {
                if (progress.completedLessons && progress.completedLessons.length > 0) {
                    let studentName = 'Un étudiant';
                    try {
                        const userDoc = await db.collection('users').doc(progress.userId).get();
                        if (userDoc.exists) {
                            studentName = userDoc.data().name || userDoc.data().displayName || 'Un étudiant';
                        }
                    } catch (e) {}
                    
                    const courseName = coursesMap[progress.courseId]?.title || 'un cours';
                    const lessonsCount = progress.completedLessons.length;
                    
                    activities.push({
                        type: 'progress',
                        icon: 'yellow',
                        iconSvg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"></circle>
                            <polyline points="12 6 12 12 16 14"></polyline>
                        </svg>`,
                        text: `<strong>${studentName}</strong> a terminé ${lessonsCount} leçon(s) dans "${courseName}"`,
                        date: progress.lastUpdated?.toDate ? progress.lastUpdated.toDate() : new Date()
                    });
                }
            }
        } catch (e) {
            console.log('Note: Erreur chargement progress:', e.message);
        }
        
        // 5. Trier par date et prendre les 6 plus récentes
        activities.sort((a, b) => b.date - a.date);
        const recentActivities = activities.slice(0, 6);
        
        // 6. Afficher les activités
        if (recentActivities.length === 0) {
            container.innerHTML = `
                <div class="activity-item">
                    <div class="activity-content">
                        <p>Aucune activité récente</p>
                        <span class="activity-time">Les activités de vos étudiants apparaîtront ici</span>
                    </div>
                </div>
            `;
            return;
        }
        
        container.innerHTML = recentActivities.map(activity => `
            <div class="activity-item">
                <div class="activity-icon ${activity.icon}">
                    ${activity.iconSvg}
                </div>
                <div class="activity-content">
                    <p>${activity.text}</p>
                    <span class="activity-time">${formatTimeAgo(activity.date)}</span>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Erreur chargement activités:', error);
        container.innerHTML = `
            <div class="activity-item">
                <div class="activity-content">
                    <p>Erreur lors du chargement</p>
                    <span class="activity-time">${error.message}</span>
                </div>
            </div>
        `;
    }
}

function formatTimeAgo(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffSecs < 60) return 'À l\'instant';
    if (diffMins < 60) return `Il y a ${diffMins} minute${diffMins > 1 ? 's' : ''}`;
    if (diffHours < 24) return `Il y a ${diffHours} heure${diffHours > 1 ? 's' : ''}`;
    if (diffDays === 1) return 'Hier';
    if (diffDays < 7) return `Il y a ${diffDays} jours`;
    
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

// ============================================
// NAVIGATION
// ============================================

function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item[data-section]');
    const sections = document.querySelectorAll('.content-section');
    
    navItems.forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            
            const targetSection = this.getAttribute('data-section');
            console.log('Navigating to:', targetSection);
            
            // Remove active class from all nav items
            navItems.forEach(nav => nav.classList.remove('active'));
            
            // Add active class to clicked item
            this.classList.add('active');
            
            // Hide all sections
            sections.forEach(section => section.classList.remove('active'));
            
            // Show target section
            const section = document.getElementById(targetSection);
            if (section) {
                section.classList.add('active');
            }
            
            // Charger les données de la section
            loadSectionData(targetSection);
        });
    });
}

// ============================================
// SIDEBAR TOGGLE (Mobile)
// ============================================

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

// ============================================
// COURSE TABS
// ============================================

function initCourseTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            // Remove active class from all tabs
            tabBtns.forEach(b => b.classList.remove('active'));
            
            // Add active class to clicked tab
            this.classList.add('active');
            
            // Filter courses based on tab
            const filter = this.getAttribute('data-filter');
            filterCourses(filter);
        });
    });
}

function filterCourses(filter) {
    const courses = document.querySelectorAll('.course-card-formateur');
    
    courses.forEach(course => {
        const status = course.getAttribute('data-status');
        
        if (filter === 'all') {
            course.style.display = 'flex';
        } else if (status === filter) {
            course.style.display = 'flex';
        } else {
            course.style.display = 'none';
        }
    });
}

// ============================================
// GLOBAL SEARCH
// ============================================

let searchTimeout = null;
let cachedSearchData = {
    courses: [],
    students: [],
    questions: [],
    loaded: false
};

function initGlobalSearch() {
    const searchInput = document.getElementById('globalSearchInput');
    const searchResults = document.getElementById('searchResults');
    const searchBox = document.getElementById('globalSearchBox');
    
    if (!searchInput || !searchResults) return;
    
    // Input handler with debounce
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        
        clearTimeout(searchTimeout);
        
        if (query.length < 2) {
            searchResults.classList.remove('active');
            return;
        }
        
        searchTimeout = setTimeout(() => {
            performSearch(query);
        }, 300);
    });
    
    // Focus handler
    searchInput.addEventListener('focus', () => {
        if (searchInput.value.trim().length >= 2) {
            searchResults.classList.add('active');
        }
    });
    
    // Close on outside click
    document.addEventListener('click', (e) => {
        if (!searchBox.contains(e.target)) {
            searchResults.classList.remove('active');
        }
    });
    
    // Keyboard navigation
    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            searchResults.classList.remove('active');
            searchInput.blur();
        }
    });
    
    // Preload search data when user is authenticated
    firebase.auth().onAuthStateChanged((user) => {
        if (user) {
            preloadSearchData(user.uid);
        }
    });
}

async function preloadSearchData(formateurId) {
    try {
        // Load courses
        const coursesSnapshot = await db.collection('courses')
            .where('formateurId', '==', formateurId)
            .get();
        
        cachedSearchData.courses = [];
        coursesSnapshot.forEach(doc => {
            cachedSearchData.courses.push({ id: doc.id, ...doc.data() });
        });
        
        // Load students - méthode principale: via users.courses
        const courseIds = cachedSearchData.courses.map(c => c.id);
        cachedSearchData.students = [];
        const addedStudentKeys = new Set();
        
        if (courseIds.length > 0) {
            // Chercher tous les utilisateurs qui ont un de ces cours dans leur tableau "courses"
            try {
                const usersSnapshot = await db.collection('users').get();
                
                for (const userDoc of usersSnapshot.docs) {
                    const userData = userDoc.data();
                    const userCourses = userData.courses || [];
                    
                    for (const courseId of courseIds) {
                        if (userCourses.includes(courseId)) {
                            const key = `${userDoc.id}_${courseId}`;
                            if (addedStudentKeys.has(key)) continue;
                            addedStudentKeys.add(key);
                            
                            cachedSearchData.students.push({
                                id: userDoc.id,
                                name: userData.name || userData.displayName || 'Étudiant',
                                email: userData.email || '',
                                courseId: courseId,
                                courseName: cachedSearchData.courses.find(c => c.id === courseId)?.title || ''
                            });
                        }
                    }
                }
            } catch (e) {
                console.log('Erreur recherche users.courses:', e.message);
            }
            
            // Méthode backup: via enrolledStudents dans les cours
            for (const course of cachedSearchData.courses) {
                if (course.enrolledStudents && Array.isArray(course.enrolledStudents)) {
                    for (const studentId of course.enrolledStudents) {
                        const key = `${studentId}_${course.id}`;
                        if (addedStudentKeys.has(key)) continue;
                        addedStudentKeys.add(key);
                        
                        try {
                            const userDoc = await db.collection('users').doc(studentId).get();
                            if (userDoc.exists) {
                                const userData = userDoc.data();
                                cachedSearchData.students.push({
                                    id: studentId,
                                    name: userData.name || userData.displayName || 'Étudiant',
                                    email: userData.email || '',
                                    courseId: course.id,
                                    courseName: course.title || ''
                                });
                            }
                        } catch (e) {}
                    }
                }
            }
            
            // Méthode fallback: via collection enrollments
            for (const courseId of courseIds) {
                try {
                    const enrollmentsSnapshot = await db.collection('enrollments')
                        .where('courseId', '==', courseId)
                        .get();
                    
                    for (const doc of enrollmentsSnapshot.docs) {
                        const enrollment = doc.data();
                        const key = `${enrollment.userId}_${courseId}`;
                        if (addedStudentKeys.has(key)) continue;
                        
                        if (enrollment.userId) {
                            addedStudentKeys.add(key);
                            try {
                                const userDoc = await db.collection('users').doc(enrollment.userId).get();
                                if (userDoc.exists) {
                                    const userData = userDoc.data();
                                    cachedSearchData.students.push({
                                        id: enrollment.userId,
                                        name: userData.name || userData.displayName || 'Étudiant',
                                        email: userData.email || '',
                                        courseId: courseId,
                                        courseName: cachedSearchData.courses.find(c => c.id === courseId)?.title || ''
                                    });
                                }
                            } catch (e) {}
                        }
                    }
                } catch (e) {}
            }
        }
        
        // Load questions
        cachedSearchData.questions = [];
        for (const courseId of courseIds) {
            try {
                const questionsSnapshot = await db.collection('questions')
                    .where('courseId', '==', courseId)
                    .get();
                
                questionsSnapshot.forEach(doc => {
                    const q = doc.data();
                    cachedSearchData.questions.push({
                        id: doc.id,
                        content: q.content || '',
                        authorName: q.authorName || 'Étudiant',
                        courseId: courseId,
                        courseName: cachedSearchData.courses.find(c => c.id === courseId)?.title || '',
                        status: q.status
                    });
                });
            } catch (e) {}
        }
        
        cachedSearchData.loaded = true;
        console.log('Search data loaded:', {
            courses: cachedSearchData.courses.length,
            students: cachedSearchData.students.length,
            questions: cachedSearchData.questions.length
        });
        
    } catch (error) {
        console.error('Error preloading search data:', error);
    }
}

function performSearch(query) {
    const searchResults = document.getElementById('searchResults');
    if (!searchResults) return;
    
    const lowerQuery = query.toLowerCase();
    
    // Search in cached data
    const matchedCourses = cachedSearchData.courses.filter(c => 
        c.title?.toLowerCase().includes(lowerQuery) ||
        c.description?.toLowerCase().includes(lowerQuery)
    ).slice(0, 5);
    
    const matchedStudents = cachedSearchData.students.filter(s =>
        s.name?.toLowerCase().includes(lowerQuery) ||
        s.email?.toLowerCase().includes(lowerQuery)
    ).slice(0, 5);
    
    const matchedQuestions = cachedSearchData.questions.filter(q =>
        q.content?.toLowerCase().includes(lowerQuery) ||
        q.authorName?.toLowerCase().includes(lowerQuery)
    ).slice(0, 3);
    
    // Render results
    renderSearchResults(matchedCourses, matchedStudents, matchedQuestions, query);
}

function renderSearchResults(courses, students, questions, query) {
    const searchResults = document.getElementById('searchResults');
    if (!searchResults) return;
    
    const totalResults = courses.length + students.length + questions.length;
    
    if (totalResults === 0) {
        searchResults.innerHTML = `
            <div class="search-no-results">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <p>Aucun résultat pour "${escapeHtml(query)}"</p>
            </div>
        `;
        searchResults.classList.add('active');
        return;
    }
    
    let html = '';
    
    // Courses section
    if (courses.length > 0) {
        html += `
            <div class="search-results-section">
                <div class="search-results-title">Cours</div>
                ${courses.map(c => `
                    <div class="search-result-item" onclick="goToCourse('${c.id}')">
                        <div class="search-result-icon course">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                            </svg>
                        </div>
                        <div class="search-result-content">
                            <div class="search-result-name">${highlightMatch(c.title || 'Sans titre', query)}</div>
                            <div class="search-result-meta">${c.studentsCount || 0} étudiants · ${c.status === 'published' ? 'Publié' : 'Brouillon'}</div>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    // Students section
    if (students.length > 0) {
        html += `
            <div class="search-results-section">
                <div class="search-results-title">Étudiants</div>
                ${students.map(s => `
                    <div class="search-result-item" onclick="goToStudent('${s.id}')">
                        <div class="search-result-icon student">${getInitials(s.name)}</div>
                        <div class="search-result-content">
                            <div class="search-result-name">${highlightMatch(s.name, query)}</div>
                            <div class="search-result-meta">${s.courseName}</div>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    // Questions section
    if (questions.length > 0) {
        html += `
            <div class="search-results-section">
                <div class="search-results-title">Questions</div>
                ${questions.map(q => `
                    <div class="search-result-item" onclick="goToQuestion('${q.id}')">
                        <div class="search-result-icon question">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="10"></circle>
                                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
                                <line x1="12" y1="17" x2="12.01" y2="17"></line>
                            </svg>
                        </div>
                        <div class="search-result-content">
                            <div class="search-result-name">${highlightMatch(truncateText(q.content, 50), query)}</div>
                            <div class="search-result-meta">Par ${q.authorName} · ${q.courseName}</div>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    searchResults.innerHTML = html;
    searchResults.classList.add('active');
}

function highlightMatch(text, query) {
    if (!text || !query) return text;
    const regex = new RegExp(`(${escapeRegExp(query)})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
}

function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getInitials(name) {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

function truncateText(text, maxLength) {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}

// Navigation functions for search results
function goToCourse(courseId) {
    document.getElementById('searchResults').classList.remove('active');
    document.getElementById('globalSearchInput').value = '';
    navigateToSection('mes-cours');
    
    // Highlight the course after a short delay
    setTimeout(() => {
        const courseCard = document.querySelector(`[data-course-id="${courseId}"]`);
        if (courseCard) {
            courseCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            courseCard.style.animation = 'pulse 1s ease';
        }
    }, 300);
}

function goToStudent(studentId) {
    document.getElementById('searchResults').classList.remove('active');
    document.getElementById('globalSearchInput').value = '';
    navigateToSection('etudiants');
    
    // The student list will be loaded, we could highlight the student
    console.log('Navigate to student:', studentId);
}

function goToQuestion(questionId) {
    document.getElementById('searchResults').classList.remove('active');
    document.getElementById('globalSearchInput').value = '';
    navigateToSection('questions');
    
    // Scroll to the question after loading
    setTimeout(() => {
        const questionEl = document.getElementById(`question-${questionId}`);
        if (questionEl) {
            questionEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            questionEl.style.animation = 'pulse 1s ease';
        }
    }, 500);
}

// Expose functions globally
window.goToCourse = goToCourse;
window.goToStudent = goToStudent;
window.goToQuestion = goToQuestion;

// ============================================
// MODAL
// ============================================

function initModal() {
    const modal = document.getElementById('newCourseModal');
    const openBtn = document.getElementById('newCourseBtn');
    const closeBtn = modal ? modal.querySelector('.close') : null;
    const cancelBtn = modal ? modal.querySelector('.btn-secondary') : null;
    const form = document.getElementById('newCourseForm');
    
    // Open modal
    if (openBtn) {
        openBtn.addEventListener('click', function() {
            if (modal) modal.classList.add('active');
        });
    }
    
    // Also open from quick actions
    const quickAddBtn = document.querySelector('.action-btn[onclick="openNewCourseModal()"]');
    if (quickAddBtn) {
        quickAddBtn.removeAttribute('onclick');
        quickAddBtn.addEventListener('click', function() {
            if (modal) modal.classList.add('active');
        });
    }
    
    // Close modal
    if (closeBtn) {
        closeBtn.addEventListener('click', function() {
            modal.classList.remove('active');
        });
    }
    
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            modal.classList.remove('active');
        });
    }
    
    // Close on outside click
    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    }
    
    // Form submission
    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            handleNewCourse();
        });
    }
}

function openNewCourseModal() {
    const modal = document.getElementById('newCourseModal');
    if (modal) modal.classList.add('active');
}

function handleNewCourse() {
    const form = document.getElementById('newCourseForm');
    const formData = new FormData(form);
    
    const courseData = {
        title: formData.get('courseTitle'),
        category: formData.get('courseCategory'),
        level: formData.get('courseLevel'),
        price: formData.get('coursePrice'),
        description: formData.get('courseDescription'),
        createdAt: new Date().toISOString()
    };
    
    console.log('New course data:', courseData);
    
    // In a real app, this would save to Firebase
    // For now, just show success and close modal
    showNotification('Cours créé avec succès !', 'success');
    
    const modal = document.getElementById('newCourseModal');
    if (modal) modal.classList.remove('active');
    
    // Reset form
    form.reset();
}

// ============================================
// NOTIFICATIONS SYSTÈME (DROPDOWN)
// ============================================

let notificationsListener = null;

function initNotifications() {
    const notificationBtn = document.getElementById('notificationBtn');
    const notificationDropdown = document.getElementById('notificationDropdown');
    const markAllReadBtn = document.getElementById('markAllReadBtn');
    
    if (notificationBtn && notificationDropdown) {
        // Toggle dropdown
        notificationBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            notificationDropdown.classList.toggle('active');
        });
        
        // Close dropdown on outside click
        document.addEventListener('click', (e) => {
            if (!notificationDropdown.contains(e.target) && !notificationBtn.contains(e.target)) {
                notificationDropdown.classList.remove('active');
            }
        });
    }
    
    if (markAllReadBtn) {
        markAllReadBtn.addEventListener('click', markAllNotificationsAsRead);
    }
    
    // Charger les notifications
    loadNotifications();
}

async function loadNotifications() {
    const user = firebase.auth().currentUser;
    if (!user) return;
    
    const formateurId = user.uid;
    
    // Écouter les notifications en temps réel
    if (notificationsListener) {
        notificationsListener();
    }
    
    notificationsListener = db.collection('notifications')
        .where('userId', '==', formateurId)
        .orderBy('createdAt', 'desc')
        .limit(20)
        .onSnapshot(snapshot => {
            const notifications = [];
            snapshot.forEach(doc => {
                notifications.push({ id: doc.id, ...doc.data() });
            });
            renderNotifications(notifications);
        }, error => {
            console.log('Erreur chargement notifications:', error.message);
            // Créer une collection vide si elle n'existe pas
            renderNotifications([]);
        });
}

function renderNotifications(notifications) {
    const notificationList = document.getElementById('notificationList');
    const notificationDot = document.getElementById('notificationDot');
    const notificationCount = document.getElementById('notificationCount');
    
    if (!notificationList) return;
    
    // Compter les non-lues
    const unreadCount = notifications.filter(n => !n.read).length;
    
    // Afficher/masquer le badge
    if (notificationDot) {
        notificationDot.style.display = unreadCount > 0 ? 'block' : 'none';
    }
    if (notificationCount) {
        notificationCount.style.display = unreadCount > 0 ? 'flex' : 'none';
        notificationCount.textContent = unreadCount > 9 ? '9+' : unreadCount;
    }
    
    if (notifications.length === 0) {
        notificationList.innerHTML = `
            <div class="notification-empty">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="1.5">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                    <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                </svg>
                <p>Aucune notification</p>
            </div>
        `;
        return;
    }
    
    notificationList.innerHTML = notifications.map(notif => {
        const iconType = getNotificationIcon(notif.type);
        const timeAgo = formatTimeAgo(notif.createdAt?.toDate?.() || new Date());
        
        return `
            <div class="notification-item ${!notif.read ? 'unread' : ''}" 
                 onclick="handleNotificationClick('${notif.id}', '${notif.type}', '${notif.link || ''}')">
                <div class="notification-icon ${notif.type || 'message'}">
                    ${iconType}
                </div>
                <div class="notification-content">
                    <div class="notification-title">${escapeHtml(notif.title || 'Notification')}</div>
                    <div class="notification-text">${escapeHtml(notif.message || '')}</div>
                    <div class="notification-time">${timeAgo}</div>
                </div>
            </div>
        `;
    }).join('');
}

function getNotificationIcon(type) {
    const icons = {
        enrollment: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            <circle cx="8.5" cy="7" r="4"></circle>
            <line x1="20" y1="8" x2="20" y2="14"></line>
            <line x1="23" y1="11" x2="17" y2="11"></line>
        </svg>`,
        message: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>`,
        question: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"></circle>
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
        </svg>`,
        review: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
        </svg>`,
        payment: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="1" x2="12" y2="23"></line>
            <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
        </svg>`
    };
    return icons[type] || icons.message;
}

function formatTimeAgo(date) {
    if (!date) return '';
    
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return 'À l\'instant';
    if (minutes < 60) return `Il y a ${minutes} min`;
    if (hours < 24) return `Il y a ${hours}h`;
    if (days < 7) return `Il y a ${days}j`;
    
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

async function handleNotificationClick(notifId, type, link) {
    // Marquer comme lue
    try {
        await db.collection('notifications').doc(notifId).update({
            read: true,
            readAt: firebase.firestore.FieldValue.serverTimestamp()
        });
    } catch (e) {
        console.log('Erreur marquage notification:', e.message);
    }
    
    // Fermer le dropdown
    const dropdown = document.getElementById('notificationDropdown');
    if (dropdown) dropdown.classList.remove('active');
    
    // Naviguer vers la section appropriée
    if (link) {
        window.location.href = link;
    } else {
        // Navigation par type
        switch(type) {
            case 'enrollment':
                navigateToSection('etudiants');
                break;
            case 'message':
                navigateToSection('messages');
                break;
            case 'question':
                navigateToSection('questions');
                break;
            case 'review':
                navigateToSection('mes-cours');
                break;
            case 'payment':
                navigateToSection('revenus');
                break;
        }
    }
}

async function markAllNotificationsAsRead() {
    const user = firebase.auth().currentUser;
    if (!user) return;
    
    try {
        const snapshot = await db.collection('notifications')
            .where('userId', '==', user.uid)
            .where('read', '==', false)
            .get();
        
        const batch = db.batch();
        snapshot.forEach(doc => {
            batch.update(doc.ref, { 
                read: true, 
                readAt: firebase.firestore.FieldValue.serverTimestamp() 
            });
        });
        
        await batch.commit();
        showNotification('Toutes les notifications ont été marquées comme lues', 'success');
    } catch (e) {
        console.log('Erreur marquage notifications:', e.message);
    }
}

// Fonction pour créer une notification (à appeler lors d'événements)
async function createNotification(userId, type, title, message, link = '') {
    try {
        await db.collection('notifications').add({
            userId: userId,
            type: type, // 'enrollment', 'message', 'question', 'review', 'payment'
            title: title,
            message: message,
            link: link,
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        console.log('Notification créée pour:', userId);
    } catch (e) {
        console.error('Erreur création notification:', e);
    }
}

// Exposer globalement
window.createNotification = createNotification;

// ============================================
// NOTIFICATIONS TOAST (anciennes)
// ============================================

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <span>${message}</span>
        <button onclick="this.parentElement.remove()">&times;</button>
    `;
    
    // Add styles
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 25px;
        background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
        color: white;
        border-radius: 10px;
        display: flex;
        align-items: center;
        gap: 15px;
        z-index: 9999;
        animation: slideIn 0.3s ease;
        box-shadow: 0 5px 20px rgba(0,0,0,0.2);
    `;
    
    // Add animation keyframes
    if (!document.getElementById('notification-styles')) {
        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100px); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }
    
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// ============================================
// LOGOUT
// ============================================

function initLogout() {
    const logoutBtn = document.getElementById('logoutBtn');
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            handleLogout();
        });
    }
}

function handleLogout() {
    console.log('Logging out...');
    
    // Clear localStorage
    safeRemoveItem('isLoggedIn');
    safeRemoveItem('userData');
    safeRemoveItem('userEmail');
    safeRemoveItem('loginTime');
    
    // Also sign out from Firebase if available
    if (typeof firebase !== 'undefined' && firebase.auth) {
        firebase.auth().signOut()
            .then(() => {
                console.log('Firebase sign out successful');
            })
            .catch((error) => {
                console.error('Firebase sign out error:', error);
            });
    }
    
    // Redirect to index
    window.location.href = '/';
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

// Format currency - Gourde haïtienne (HTG)
function formatCurrency(amount) {
    return new Intl.NumberFormat('fr-HT', {
        style: 'decimal',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(amount) + ' HTG';
}

// Format date
function formatDate(dateString) {
    return new Intl.DateTimeFormat('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    }).format(new Date(dateString));
}

// Truncate text
function truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + '...';
}

// ============================================
// FILE UPLOAD PREVIEW
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    const fileUploads = document.querySelectorAll('.file-upload');
    
    fileUploads.forEach(upload => {
        const input = upload.querySelector('input[type="file"]');
        
        upload.addEventListener('click', function() {
            if (input) input.click();
        });
        
        if (input) {
            input.addEventListener('change', function() {
                if (this.files.length > 0) {
                    const fileName = this.files[0].name;
                    const span = upload.querySelector('span');
                    if (span) span.textContent = fileName;
                }
            });
        }
    });
});

// ============================================
// SEARCH FUNCTIONALITY
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.querySelector('.search-box input');
    
    if (searchInput) {
        searchInput.addEventListener('input', function(e) {
            const query = e.target.value.toLowerCase();
            handleSearch(query);
        });
    }
});

function handleSearch(query) {
    if (!query) return;
    
    console.log('Searching for:', query);
    // Implement search logic based on active section
    // For now, just log the query
}

// ============================================
// STAR RATING DISPLAY
// ============================================

function renderStars(rating) {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    let starsHTML = '';
    
    for (let i = 0; i < fullStars; i++) {
        starsHTML += '★';
    }
    if (hasHalfStar) {
        starsHTML += '☆';
    }
    
    return `<span class="stars" style="color: #f4d04d">${starsHTML}</span>`;
}

// ============================================
// EXPORT FUNCTIONS FOR GLOBAL ACCESS
// ============================================

window.openNewCourseModal = openNewCourseModal;
window.handleLogout = handleLogout;
window.showNotification = showNotification;

// Fonction centralisée pour charger les données d'une section (utilisée par navigateToSection)
function loadSectionData(sectionId) {
    console.log('Chargement des données pour section:', sectionId);
    
    switch(sectionId) {
        case 'questions':
            if (typeof loadFormateurQuestions === 'function') loadFormateurQuestions();
            break;
        case 'messages':
            if (typeof loadMessages === 'function') loadMessages();
            break;
        case 'statistiques':
            if (typeof loadStatistiques === 'function') loadStatistiques();
            break;
        case 'etudiants':
            if (typeof loadEtudiants === 'function') loadEtudiants();
            break;
        case 'mes-cours':
            if (typeof loadMesCours === 'function') loadMesCours();
            break;
        case 'revenus':
            if (typeof loadRevenus === 'function') loadRevenus();
            break;
        case 'parametres':
            if (typeof loadParametres === 'function') loadParametres();
            break;
    }
}

// ============================================
// QUESTIONS Q&R - FORMATEUR
// ============================================

let allQuestions = [];
let formateurCourses = [];

// Fonction pour supprimer les doublons de questions
let isCleaningDuplicates = false;

async function removeDuplicateQuestions() {
    // Protection contre les appels multiples
    if (isCleaningDuplicates) {
        console.log('Nettoyage déjà en cours...');
        return;
    }
    isCleaningDuplicates = true;
    
    console.log('=== RECHERCHE DE DOUBLONS DE QUESTIONS ===');
    
    try {
        // Récupérer TOUTES les questions (pas filtrées par cours)
        const allQuestionsSnapshot = await db.collection('questions').get();
        
        console.log(`Total questions dans Firebase: ${allQuestionsSnapshot.docs.length}`);
        
        // Grouper par contenu + auteur pour trouver les doublons
        const questionGroups = {};
        
        allQuestionsSnapshot.docs.forEach(doc => {
            const data = doc.data();
            // Clé unique basée sur contenu et auteur
            const key = `${data.content?.trim()}_${data.authorId}`;
            
            console.log(`Question ${doc.id}: "${data.content?.substring(0, 20)}" par ${data.authorId?.substring(0, 8)}`);
            
            if (!questionGroups[key]) {
                questionGroups[key] = [];
            }
            questionGroups[key].push({ id: doc.id, data, createdAt: data.createdAt });
        });
        
        let totalDeleted = 0;
        
        // Supprimer les doublons (garder le premier, supprimer TOUS les autres)
        for (const key in questionGroups) {
            const group = questionGroups[key];
            if (group.length > 1) {
                console.log(`DOUBLON TROUVÉ: ${group.length}x "${group[0].data.content?.substring(0, 30)}"`);
                
                // Garder seulement le premier (index 0), supprimer tous les autres
                for (let i = 1; i < group.length; i++) {
                    console.log(`Suppression de la question doublon: ${group[i].id}`);
                    
                    try {
                        // Supprimer d'abord les réponses (subcollection)
                        const answersToDelete = await db.collection('questions').doc(group[i].id)
                            .collection('answers').get();
                        
                        for (const ansDoc of answersToDelete.docs) {
                            await ansDoc.ref.delete();
                            console.log(`  - Réponse supprimée: ${ansDoc.id}`);
                        }
                        
                        // Supprimer la question
                        await db.collection('questions').doc(group[i].id).delete();
                        totalDeleted++;
                        console.log(`  ✓ Question supprimée: ${group[i].id}`);
                    } catch (e) {
                        console.error(`Erreur suppression ${group[i].id}:`, e);
                    }
                }
            }
        }
        
        console.log(`=== NETTOYAGE TERMINÉ: ${totalDeleted} doublons supprimés ===`);
        
    } catch (error) {
        console.error('Erreur lors du nettoyage des doublons:', error);
    } finally {
        isCleaningDuplicates = false;
    }
}

let isLoadingQuestions = false;

async function loadFormateurQuestions() {
    // Protection contre les appels multiples
    if (isLoadingQuestions) {
        console.log('Chargement déjà en cours...');
        return;
    }
    isLoadingQuestions = true;
    
    console.log('Chargement des questions Q&R...');
    
    // Nettoyer les doublons d'abord
    await removeDuplicateQuestions();
    
    const container = document.getElementById('questionsList');
    if (!container) {
        isLoadingQuestions = false;
        return;
    }
    
    try {
        // Récupérer l'ID du formateur connecté
        const user = firebase.auth().currentUser;
        if (!user) {
            container.innerHTML = '<p class="no-questions">Vous devez être connecté</p>';
            return;
        }
        
        // D'abord, charger les cours de ce formateur
        const coursesSnapshot = await db.collection('courses')
            .where('formateurId', '==', user.uid)
            .get();
        
        formateurCourses = [];
        const courseIds = [];
        
        coursesSnapshot.forEach(doc => {
            const course = { id: doc.id, ...doc.data() };
            formateurCourses.push(course);
            courseIds.push(doc.id);
        });
        
        console.log('Cours du formateur:', formateurCourses.length);
        
        // Mettre à jour le filtre des cours
        const courseFilter = document.getElementById('courseFilter');
        if (courseFilter) {
            courseFilter.innerHTML = '<option value="all">Tous les cours</option>';
            formateurCourses.forEach(course => {
                courseFilter.innerHTML += `<option value="${course.id}">${course.title}</option>`;
            });
        }
        
        if (courseIds.length === 0) {
            container.innerHTML = `
                <div class="no-questions">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                    </svg>
                    <p>Vous n'avez pas encore de cours</p>
                </div>
            `;
            return;
        }
        
        // Charger toutes les questions pour ces cours
        allQuestions = [];
        
        for (const courseId of courseIds) {
            try {
                const questionsSnapshot = await db.collection('questions')
                    .where('courseId', '==', courseId)
                    .get();
                
                for (const doc of questionsSnapshot.docs) {
                    const question = { id: doc.id, ...doc.data() };
                    
                    // Charger les réponses
                    const answersSnapshot = await db.collection('questions').doc(doc.id)
                        .collection('answers').get();
                    question.answers = answersSnapshot.docs.map(a => ({ id: a.id, ...a.data() }));
                    
                    // Trouver le nom du cours
                    const course = formateurCourses.find(c => c.id === courseId);
                    question.courseName = course ? course.title : 'Cours inconnu';
                    
                    allQuestions.push(question);
                }
            } catch (e) {
                console.log('Erreur chargement questions pour cours', courseId, e.message);
            }
        }
        
        // Trier par date (plus récentes en premier)
        allQuestions.sort((a, b) => {
            const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(0);
            const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(0);
            return dateB - dateA;
        });
        
        console.log('Questions chargées:', allQuestions.length);
        
        // Mettre à jour les stats
        updateQuestionsStats();
        
        // Afficher les questions
        renderQuestions(allQuestions);
        
    } catch (error) {
        console.error('Erreur chargement questions:', error);
        container.innerHTML = `
            <div class="no-questions">
                <p>Erreur lors du chargement des questions</p>
            </div>
        `;
    } finally {
        isLoadingQuestions = false;
    }
}

function updateQuestionsStats() {
    const pending = allQuestions.filter(q => q.status !== 'answered' && (!q.answers || q.answers.length === 0)).length;
    const answered = allQuestions.filter(q => q.status === 'answered' || (q.answers && q.answers.length > 0)).length;
    const total = allQuestions.length;
    
    console.log('=== STATS QUESTIONS ===');
    console.log('Total questions chargées:', total);
    console.log('En attente:', pending);
    console.log('Répondues:', answered);
    console.log('Questions:', allQuestions.map(q => ({
        id: q.id,
        content: q.content?.substring(0, 30),
        status: q.status,
        answersCount: q.answers?.length || 0
    })));
    
    const pendingEl = document.getElementById('pendingQuestionsCount');
    const answeredEl = document.getElementById('answeredQuestionsCount');
    const totalEl = document.getElementById('totalQuestionsCount');
    
    if (pendingEl) pendingEl.textContent = pending;
    if (answeredEl) answeredEl.textContent = answered;
    if (totalEl) totalEl.textContent = total;
    
    // Mettre à jour le badge dans la sidebar
    const badge = document.getElementById('questionsBadge');
    if (badge) {
        badge.textContent = pending;
        badge.style.display = pending > 0 ? 'inline-block' : 'none';
    }
}

function renderQuestions(questions) {
    const container = document.getElementById('questionsList');
    
    if (questions.length === 0) {
        container.innerHTML = `
            <div class="no-questions">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                </svg>
                <p>Aucune question pour le moment</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = questions.map(q => {
        const isAnswered = q.status === 'answered' || (q.answers && q.answers.length > 0);
        const initials = (q.authorName || 'U').substring(0, 2).toUpperCase();
        
        // Formater la date
        let dateStr = 'Récemment';
        if (q.createdAt) {
            const date = q.createdAt.toDate ? q.createdAt.toDate() : new Date(q.createdAt);
            dateStr = date.toLocaleDateString('fr-FR', { 
                day: 'numeric', 
                month: 'short', 
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        }
        
        // Réponses existantes
        let answersHTML = '';
        if (q.answers && q.answers.length > 0) {
            answersHTML = `
                <div class="existing-answers">
                    <h4>Réponses (${q.answers.length})</h4>
                    ${q.answers.map(a => {
                        const answerDate = a.createdAt?.toDate ? a.createdAt.toDate() : new Date();
                        return `
                            <div class="answer-item">
                                <div class="answer-author">${a.authorName || 'Vous'} ${a.isInstructor ? '(Formateur)' : ''}</div>
                                <div class="answer-content">${a.content}</div>
                                <div class="answer-date">${answerDate.toLocaleDateString('fr-FR')}</div>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        }
        
        return `
            <div class="question-card ${isAnswered ? 'answered' : ''}" data-question-id="${q.id}" data-course-id="${q.courseId}">
                <div class="question-header">
                    <div class="question-meta">
                        <span class="question-course">${q.courseName}</span>
                        <span class="question-lesson">📚 ${q.moduleTitle || 'Module'} > ${q.lessonTitle || 'Leçon'}</span>
                        <div class="question-author">
                            <div class="question-avatar">${initials}</div>
                            <div class="question-author-info">
                                <span class="question-author-name">${q.authorName || 'Étudiant'}</span>
                                <span class="question-date">${dateStr}</span>
                            </div>
                        </div>
                    </div>
                    <span class="question-status ${isAnswered ? 'answered' : 'pending'}">
                        ${isAnswered ? '✓ Répondu' : 'En attente'}
                    </span>
                </div>
                
                <div class="question-content">${q.content}</div>
                
                ${answersHTML}
                
                <div class="question-actions">
                    <button class="btn-reply" onclick="toggleReplyForm('${q.id}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                        </svg>
                        ${isAnswered ? 'Ajouter une réponse' : 'Répondre'}
                    </button>
                    <button class="btn-view-lesson" onclick="viewLesson('${q.courseId}', '${q.lessonId}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                            <circle cx="12" cy="12" r="3"/>
                        </svg>
                        Voir la leçon
                    </button>
                </div>
                
                <div class="reply-form" id="reply-form-${q.id}">
                    <textarea class="reply-textarea" id="reply-text-${q.id}" placeholder="Écrivez votre réponse..."></textarea>
                    <div class="reply-buttons">
                        <button class="btn-cancel-reply" onclick="toggleReplyForm('${q.id}')">Annuler</button>
                        <button class="btn-send-reply" onclick="sendReply('${q.id}')">Envoyer</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function toggleReplyForm(questionId) {
    const form = document.getElementById('reply-form-' + questionId);
    if (form) {
        form.classList.toggle('active');
        if (form.classList.contains('active')) {
            document.getElementById('reply-text-' + questionId).focus();
        }
    }
}

async function sendReply(questionId) {
    const textarea = document.getElementById('reply-text-' + questionId);
    const content = textarea?.value?.trim();
    
    if (!content) {
        alert('Veuillez écrire une réponse');
        return;
    }
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            alert('Vous devez être connecté');
            return;
        }
        
        // Récupérer les infos du formateur
        const userDoc = await db.collection('users').doc(user.uid).get();
        const userData = userDoc.exists ? userDoc.data() : {};
        const authorName = userData.name || userData.displayName || 'Formateur';
        
        // Ajouter la réponse
        await db.collection('questions').doc(questionId).collection('answers').add({
            authorId: user.uid,
            authorName: authorName,
            isInstructor: true,
            content: content,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        // Mettre à jour le statut de la question
        await db.collection('questions').doc(questionId).update({
            status: 'answered',
            lastAnsweredAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        // Envoyer une notification à l'étudiant qui a posé la question
        const question = allQuestions.find(q => q.id === questionId);
        if (question && question.authorId) {
            try {
                await db.collection('notifications').add({
                    userId: question.authorId,
                    type: 'message',
                    title: 'Nouvelle réponse à votre question',
                    message: `Le formateur a répondu à votre question sur "${question.courseName}"`,
                    link: `course-learn.html?id=${question.courseId}`,
                    read: false,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            } catch (e) {
                console.log('Erreur notification étudiant:', e.message);
            }
        }
        
        // Recharger les questions
        textarea.value = '';
        toggleReplyForm(questionId);
        
        showNotification('Réponse envoyée avec succès!', 'success');
        loadFormateurQuestions();
        
    } catch (error) {
        console.error('Erreur envoi réponse:', error);
        alert('Erreur lors de l\'envoi de la réponse');
    }
}

function filterQuestions() {
    const statusFilter = document.getElementById('questionFilter').value;
    const courseFilter = document.getElementById('courseFilter').value;
    
    let filtered = [...allQuestions];
    
    // Filtre par statut
    if (statusFilter === 'pending') {
        filtered = filtered.filter(q => q.status !== 'answered' && (!q.answers || q.answers.length === 0));
    } else if (statusFilter === 'answered') {
        filtered = filtered.filter(q => q.status === 'answered' || (q.answers && q.answers.length > 0));
    }
    
    // Filtre par cours
    if (courseFilter !== 'all') {
        filtered = filtered.filter(q => q.courseId === courseFilter);
    }
    
    renderQuestions(filtered);
}

function viewLesson(courseId, lessonId) {
    window.open(`course-learn.html?id=${courseId}`, '_blank');
}

// Charger les questions quand on navigue vers la section
document.addEventListener('DOMContentLoaded', function() {
    // Observer les changements de section
    const navItems = document.querySelectorAll('.nav-item[data-section]');
    navItems.forEach(item => {
        item.addEventListener('click', function() {
            const section = this.getAttribute('data-section');
            if (section === 'questions') {
                loadFormateurQuestions();
            }
        });
    });
});

// Export pour accès global
window.loadFormateurQuestions = loadFormateurQuestions;
window.toggleReplyForm = toggleReplyForm;
window.sendReply = sendReply;
window.filterQuestions = filterQuestions;
window.viewLesson = viewLesson;

// ============================================
// CHARGEMENT DES SECTIONS DYNAMIQUES
// ============================================

let mesCoursData = [];
let mesEtudiantsData = [];

// Charger Mes Cours
async function loadMesCours() {
    console.log('Chargement de mes cours...');
    
    const container = document.getElementById('coursesListContainer');
    if (!container) {
        console.log('Container coursesListContainer non trouvé');
        return;
    }
    
    container.innerHTML = '<div style="text-align:center;padding:40px;color:#666;">Chargement des cours...</div>';
    
    try {
        // Attendre que Firebase soit prêt
        if (typeof firebase === 'undefined' || !firebase.auth) {
            console.log('Firebase non disponible');
            container.innerHTML = '<div style="text-align:center;padding:40px;color:#666;">Firebase non disponible</div>';
            return;
        }
        
        const user = firebase.auth().currentUser;
        if (!user) {
            console.log('Utilisateur non connecté, attente...');
            // Attendre l'authentification
            await new Promise((resolve, reject) => {
                const unsubscribe = firebase.auth().onAuthStateChanged(u => {
                    unsubscribe();
                    if (u) resolve(u);
                    else reject(new Error('Non connecté'));
                });
                setTimeout(() => reject(new Error('Timeout')), 5000);
            });
        }
        
        const currentUser = firebase.auth().currentUser;
        console.log('Utilisateur connecté:', currentUser?.uid);
        
        if (!currentUser) {
            container.innerHTML = '<div style="text-align:center;padding:40px;color:#666;">Veuillez vous connecter</div>';
            return;
        }
        
        console.log('Recherche des cours pour formateurId:', currentUser.uid);
        
        const coursesSnapshot = await db.collection('courses')
            .where('formateurId', '==', currentUser.uid)
            .get();
        
        console.log('Cours trouvés:', coursesSnapshot.size);
        
        mesCoursData = [];
        let publishedCount = 0;
        let draftCount = 0;
        let archivedCount = 0;
        
        coursesSnapshot.forEach(doc => {
            const course = { id: doc.id, ...doc.data() };
            mesCoursData.push(course);
            console.log('Cours:', course.title, 'Status:', course.status);
            
            if (course.status === 'published' || course.status === 'active') {
                publishedCount++;
            } else if (course.status === 'archived') {
                archivedCount++;
            } else {
                draftCount++;
            }
        });
        
        // Mettre à jour les onglets
        document.getElementById('tabPublished').textContent = `Publiés (${publishedCount})`;
        document.getElementById('tabDraft').textContent = `Brouillons (${draftCount})`;
        document.getElementById('tabArchived').textContent = `Archivés (${archivedCount})`;
        
        // Afficher les cours publiés par défaut
        renderMesCours('published');
        
    } catch (error) {
        console.error('Erreur chargement cours:', error);
        container.innerHTML = '<div style="text-align:center;padding:40px;color:#666;">Erreur lors du chargement</div>';
    }
}

function renderMesCours(statusFilter) {
    const container = document.getElementById('coursesListContainer');
    
    let filteredCourses = mesCoursData;
    if (statusFilter === 'published') {
        filteredCourses = mesCoursData.filter(c => c.status === 'published' || c.status === 'active');
    } else if (statusFilter === 'draft') {
        filteredCourses = mesCoursData.filter(c => c.status !== 'published' && c.status !== 'active' && c.status !== 'archived');
    } else if (statusFilter === 'archived') {
        filteredCourses = mesCoursData.filter(c => c.status === 'archived');
    }
    
    if (filteredCourses.length === 0) {
        container.innerHTML = `
            <div style="text-align:center;padding:60px;color:#666;">
                <p>Aucun cours ${statusFilter === 'published' ? 'publié' : statusFilter === 'draft' ? 'en brouillon' : 'archivé'}</p>
                <button class="btn-primary" onclick="window.location.href='/course-builder.html'" style="margin-top:20px;">Créer un cours</button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = filteredCourses.map(course => {
        const studentsCount = course.enrolledStudents?.length || course.studentsCount || 0;
        const rating = course.rating || 0;
        const price = parseFloat(course.price) || 0;
        // Utiliser les revenus réels si disponibles, sinon calculer
        const revenue = course.totalRevenue || (price * studentsCount);
        const image = course.featuredImage || course.image || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=300';
        const statusClass = (course.status === 'published' || course.status === 'active') ? 'published' : 'draft';
        const statusText = (course.status === 'published' || course.status === 'active') ? 'Publié' : 'Brouillon';
        
        // Calculer la durée avec priorité: totalDurationHours > totalDuration > duration
        let durationText = '0h';
        if (course.totalDurationHours > 0 || course.totalDurationMinutes > 0) {
            const h = parseInt(course.totalDurationHours) || 0;
            const m = parseInt(course.totalDurationMinutes) || 0;
            durationText = m > 0 ? `${h}h${m}min` : `${h}h`;
        } else if (course.totalDuration && (course.totalDuration.hours > 0 || course.totalDuration.minutes > 0)) {
            const h = course.totalDuration.hours || 0;
            const m = course.totalDuration.minutes || 0;
            durationText = m > 0 ? `${h}h${m}min` : `${h}h`;
        } else if (course.duration) {
            durationText = course.duration + 'h';
        }
        
        return `
            <div class="course-card-formateur">
                <div class="course-image">
                    <img src="${image}" alt="${course.title}" onerror="this.src='https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=300'">
                    <span class="course-status ${statusClass}">${statusText}</span>
                </div>
                <div class="course-info">
                    <h3>${course.title || 'Sans titre'}</h3>
                    <p class="course-meta">${course.lessonsCount || 0} leçons • ${durationText} • ${course.level || 'Tous niveaux'}</p>
                    <div class="course-stats-row">
                        <span><strong>${studentsCount}</strong> étudiant${studentsCount > 1 ? 's' : ''}</span>
                        <span>⭐ <strong>${rating.toFixed(1)}</strong></span>
                        <span><strong>${formatCurrency(revenue)}</strong> générés</span>
                    </div>
                </div>
                <div class="course-actions">
                    <button class="btn-icon" title="Modifier" onclick="editCourse('${course.id}')">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                    </button>
                    <button class="btn-icon" title="Voir" onclick="viewCourse('${course.id}')">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                            <circle cx="12" cy="12" r="3"/>
                        </svg>
                    </button>
                    <button class="btn-icon btn-delete" title="Supprimer" onclick="deleteCourse('${course.id}', '${course.title?.replace(/'/g, "\\'") || 'ce cours'}')">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function editCourse(courseId) {
    window.location.href = `course-builder.html?id=${courseId}`;
}

function viewCourse(courseId) {
    window.open(`course-view.html?id=${courseId}`, '_blank');
}

// Supprimer un cours
async function deleteCourse(courseId, courseTitle) {
    // Demander confirmation
    if (!confirm(`Êtes-vous sûr de vouloir supprimer le cours "${courseTitle}" ?\n\nCette action est irréversible et supprimera également :\n- Tous les modules et leçons\n- Les inscriptions des étudiants\n- Les questions et réponses`)) {
        return;
    }
    
    try {
        // Afficher un loader
        const card = document.querySelector(`[onclick*="deleteCourse('${courseId}'"]`)?.closest('.course-card-formateur');
        if (card) {
            card.style.opacity = '0.5';
            card.style.pointerEvents = 'none';
        }
        
        // Supprimer les modules (subcollection)
        const modulesSnapshot = await db.collection('courses').doc(courseId).collection('modules').get();
        const moduleDeletePromises = modulesSnapshot.docs.map(doc => doc.ref.delete());
        await Promise.all(moduleDeletePromises);
        
        // Supprimer les questions liées au cours
        const questionsSnapshot = await db.collection('questions').where('courseId', '==', courseId).get();
        const questionDeletePromises = questionsSnapshot.docs.map(doc => doc.ref.delete());
        await Promise.all(questionDeletePromises);
        
        // Supprimer le cours
        await db.collection('courses').doc(courseId).delete();
        
        // Rafraîchir la liste
        await loadMesCours();
        
        // Afficher un message de succès
        alert('Le cours a été supprimé avec succès.');
        
        // Recharger les stats
        loadFormateurStats();
        
    } catch (error) {
        console.error('Erreur lors de la suppression:', error);
        alert('Erreur lors de la suppression du cours: ' + error.message);
        
        // Restaurer la carte si erreur
        const card = document.querySelector(`[onclick*="deleteCourse('${courseId}'"]`)?.closest('.course-card-formateur');
        if (card) {
            card.style.opacity = '1';
            card.style.pointerEvents = 'auto';
        }
    }
}

// Charger les étudiants
async function loadEtudiants() {
    console.log('Chargement des étudiants...');
    
    const tbody = document.getElementById('studentsTableBody');
    const courseFilter = document.getElementById('studentsCourseFilter');
    if (!tbody) return;
    
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:40px;">Chargement...</td></tr>';
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:40px;">Non connecté</td></tr>';
            return;
        }
        
        // D'abord charger les cours du formateur
        const coursesSnapshot = await db.collection('courses')
            .where('formateurId', '==', user.uid)
            .get();
        
        const coursesMap = {};
        const courseIds = [];
        
        // Mettre à jour le filtre de cours
        if (courseFilter) {
            courseFilter.innerHTML = '<option value="all">Tous les cours</option>';
        }
        
        coursesSnapshot.forEach(doc => {
            const course = { id: doc.id, ...doc.data() };
            coursesMap[doc.id] = course;
            courseIds.push(doc.id);
            
            if (courseFilter) {
                courseFilter.innerHTML += `<option value="${doc.id}">${course.title}</option>`;
            }
        });
        
        console.log('Cours trouvés:', courseIds.length);
        
        if (courseIds.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:40px;">Aucun cours créé</td></tr>';
            return;
        }
        
        // Charger les étudiants
        mesEtudiantsData = [];
        const addedStudents = new Set(); // Pour éviter les doublons
        
        // Méthode principale: Chercher tous les utilisateurs qui ont ce cours dans leur tableau "courses"
        console.log('Recherche des étudiants via users.courses...');
        const usersSnapshot = await db.collection('users').get();
        
        for (const userDoc of usersSnapshot.docs) {
            const userData = userDoc.data();
            const userCourses = userData.courses || [];
            
            for (const courseId of courseIds) {
                if (userCourses.includes(courseId)) {
                    const key = `${userDoc.id}_${courseId}`;
                    if (addedStudents.has(key)) continue;
                    addedStudents.add(key);
                    
                    console.log(`Étudiant trouvé: ${userData.name || userData.email} inscrit au cours ${coursesMap[courseId]?.title}`);
                    
                    // Récupérer la progression depuis userData.progress
                    let progress = 0;
                    let lastActivity = new Date();
                    
                    if (userData.progress && userData.progress[courseId]) {
                        const progressData = userData.progress[courseId];
                        const totalLessons = coursesMap[courseId]?.lessonsCount || 10;
                        const completedLessons = progressData.completedLessons?.length || 0;
                        progress = Math.round((completedLessons / totalLessons) * 100);
                        lastActivity = progressData.enrolledAt?.toDate ? progressData.enrolledAt.toDate() : new Date();
                    }
                    
                    mesEtudiantsData.push({
                        id: userDoc.id,
                        name: userData.name || userData.displayName || 'Étudiant',
                        email: userData.email || '',
                        courseId: courseId,
                        courseName: coursesMap[courseId]?.title || 'Cours',
                        progress: progress,
                        enrolledAt: lastActivity
                    });
                }
            }
        }
        
        // Méthode backup: Chercher dans enrolledStudents du cours
        for (const courseId of courseIds) {
            const course = coursesMap[courseId];
            if (course.enrolledStudents && course.enrolledStudents.length > 0) {
                for (const studentId of course.enrolledStudents) {
                    const key = `${studentId}_${courseId}`;
                    if (addedStudents.has(key)) continue;
                    addedStudents.add(key);
                    
                    let studentData = { name: 'Étudiant', email: '' };
                    try {
                        const userDoc = await db.collection('users').doc(studentId).get();
                        if (userDoc.exists) studentData = userDoc.data();
                    } catch (e) {}
                    
                    mesEtudiantsData.push({
                        id: studentId,
                        name: studentData.name || studentData.displayName || 'Étudiant',
                        email: studentData.email || '',
                        courseId: courseId,
                        courseName: course.title || 'Cours',
                        progress: 0,
                        enrolledAt: new Date()
                    });
                }
            }
        }
        
        console.log('Total étudiants trouvés:', mesEtudiantsData.length);
        renderEtudiants(mesEtudiantsData);
        
    } catch (error) {
        console.error('Erreur chargement étudiants:', error);
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:40px;">Erreur lors du chargement</td></tr>';
    }
}

function renderEtudiants(students) {
    const tbody = document.getElementById('studentsTableBody');
    
    if (students.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:40px;">Aucun étudiant inscrit</td></tr>';
        return;
    }
    
    tbody.innerHTML = students.map(student => {
        const initials = (student.name || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        const lastActivity = formatTimeAgo(student.enrolledAt);
        
        return `
            <tr>
                <td>
                    <div class="student-info">
                        <div class="student-avatar">${initials}</div>
                        <div>
                            <strong>${student.name}</strong>
                            <span>${student.email}</span>
                        </div>
                    </div>
                </td>
                <td>${student.courseName}</td>
                <td>
                    <div class="progress-cell">
                        <div class="progress-bar-small">
                            <div class="progress-fill" style="width: ${student.progress}%"></div>
                        </div>
                        <span>${student.progress}%</span>
                    </div>
                </td>
                <td>${lastActivity}</td>
                <td>
                    <button class="btn-small" onclick="sendMessageToStudent('${student.id}', '${student.name}')">Message</button>
                </td>
            </tr>
        `;
    }).join('');
}

function filterStudentsByCourse() {
    const courseFilter = document.getElementById('studentsCourseFilter');
    const selectedCourse = courseFilter.value;
    
    if (selectedCourse === 'all') {
        renderEtudiants(mesEtudiantsData);
    } else {
        const filtered = mesEtudiantsData.filter(s => s.courseId === selectedCourse);
        renderEtudiants(filtered);
    }
}

// Ouvrir la modal de message avec un étudiant pré-sélectionné
function sendMessageToStudent(studentId, studentName) {
    // Ouvrir la modal de nouveau message
    openNewMessageModal();
    
    // Pré-remplir le destinataire après un court délai (attendre que le DOM soit chargé)
    setTimeout(() => {
        const select = document.getElementById('messageRecipient');
        
        if (select) {
            // Vérifier si l'étudiant existe déjà dans la liste
            let optionExists = false;
            for (const option of select.options) {
                if (option.value === studentId) {
                    optionExists = true;
                    break;
                }
            }
            
            // Ajouter l'étudiant s'il n'est pas dans la liste
            if (!optionExists) {
                const option = document.createElement('option');
                option.value = studentId;
                option.textContent = studentName;
                select.appendChild(option);
            }
            
            // Sélectionner l'étudiant
            select.value = studentId;
        }
        
        // Focus sur le sujet
        const subjectInput = document.getElementById('messageSubject');
        if (subjectInput) {
            subjectInput.focus();
        }
    }, 300);
}

// Variable pour suivre l'onglet actif des messages
let currentMessageTab = 'received';

// Charger les messages
async function loadMessages() {
    console.log('Chargement des messages...');
    
    const container = document.getElementById('messagesList');
    if (!container) return;
    
    // Ajouter les onglets s'ils n'existent pas encore
    let tabsContainer = document.getElementById('messagesTabsContainer');
    if (!tabsContainer) {
        // Créer les onglets au-dessus de la liste des messages
        tabsContainer = document.createElement('div');
        tabsContainer.id = 'messagesTabsContainer';
        tabsContainer.className = 'messages-tabs';
        tabsContainer.innerHTML = `
            <button class="message-tab active" id="tabReceived" onclick="switchMessageTab('received')">
                📥 Reçus <span class="tab-badge" id="receivedBadge">0</span>
            </button>
            <button class="message-tab" id="tabSent" onclick="switchMessageTab('sent')">
                📤 Envoyés <span class="tab-badge" id="sentBadge">0</span>
            </button>
        `;
        container.parentNode.insertBefore(tabsContainer, container);
    }
    
    container.innerHTML = '<div class="loading-messages">Chargement des messages...</div>';
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            container.innerHTML = '<div class="no-messages">Vous devez être connecté</div>';
            return;
        }
        
        // Charger les messages REÇUS (où le formateur est destinataire)
        const receivedSnapshot = await db.collection('messages')
            .where('recipientId', '==', user.uid)
            .orderBy('createdAt', 'desc')
            .limit(50)
            .get();
        
        // Charger les messages ENVOYÉS (où le formateur est expéditeur)
        const sentSnapshot = await db.collection('messages')
            .where('senderId', '==', user.uid)
            .orderBy('createdAt', 'desc')
            .limit(50)
            .get();
        
        const receivedMessages = [];
        const sentMessages = [];
        
        // Traiter les messages reçus
        for (const doc of receivedSnapshot.docs) {
            const message = { id: doc.id, ...doc.data(), type: 'received' };
            
            // Récupérer les infos de l'expéditeur
            try {
                const senderDoc = await db.collection('users').doc(message.senderId).get();
                if (senderDoc.exists) {
                    message.contactName = senderDoc.data().name || senderDoc.data().displayName || 'Utilisateur';
                } else {
                    message.contactName = 'Utilisateur';
                }
            } catch (e) {
                message.contactName = 'Utilisateur';
            }
            
            receivedMessages.push(message);
        }
        
        // Traiter les messages envoyés
        for (const doc of sentSnapshot.docs) {
            const message = { id: doc.id, ...doc.data(), type: 'sent' };
            
            // Récupérer les infos du destinataire
            try {
                const recipientDoc = await db.collection('users').doc(message.recipientId).get();
                if (recipientDoc.exists) {
                    message.contactName = recipientDoc.data().name || recipientDoc.data().displayName || 'Utilisateur';
                } else {
                    message.contactName = 'Utilisateur';
                }
            } catch (e) {
                message.contactName = 'Utilisateur';
            }
            
            sentMessages.push(message);
        }
        
        // Stocker les messages globalement pour pouvoir switcher entre les onglets
        window.receivedMessages = receivedMessages;
        window.sentMessages = sentMessages;
        
        console.log('Messages reçus:', receivedMessages.length);
        console.log('Messages envoyés:', sentMessages.length);
        
        // Mettre à jour les badges des onglets
        const unreadCount = receivedMessages.filter(m => !m.read).length;
        const receivedBadge = document.getElementById('receivedBadge');
        const sentBadge = document.getElementById('sentBadge');
        
        if (receivedBadge) {
            receivedBadge.textContent = receivedMessages.length;
            receivedBadge.style.display = receivedMessages.length > 0 ? 'inline-block' : 'none';
        }
        if (sentBadge) {
            sentBadge.textContent = sentMessages.length;
            sentBadge.style.display = sentMessages.length > 0 ? 'inline-block' : 'none';
        }
        
        // Mettre à jour le badge principal (non lus)
        const badge = document.getElementById('messagesBadge');
        if (badge) {
            badge.textContent = unreadCount;
            badge.style.display = unreadCount > 0 ? 'inline-block' : 'none';
        }
        
        // Afficher les messages selon l'onglet actif
        displayMessages(currentMessageTab === 'received' ? receivedMessages : sentMessages, currentMessageTab);
        
    } catch (error) {
        console.error('Erreur chargement messages:', error);
        
        // Si erreur d'index composite, essayer sans orderBy
        if (error.code === 'failed-precondition' || error.message.includes('index')) {
            console.log('Essai de chargement sans tri...');
            try {
                await loadMessagesSimple();
                return;
            } catch (e) {
                console.error('Erreur chargement simple:', e);
            }
        }
        
        container.innerHTML = '<div class="no-messages">Erreur lors du chargement des messages</div>';
    }
}

// Charger les messages sans tri (fallback si index manquant)
async function loadMessagesSimple() {
    const container = document.getElementById('messagesList');
    const user = firebase.auth().currentUser;
    
    const receivedSnapshot = await db.collection('messages')
        .where('recipientId', '==', user.uid)
        .limit(50)
        .get();
    
    const sentSnapshot = await db.collection('messages')
        .where('senderId', '==', user.uid)
        .limit(50)
        .get();
    
    const receivedMessages = [];
    const sentMessages = [];
    
    receivedSnapshot.forEach(doc => {
        receivedMessages.push({ id: doc.id, ...doc.data(), type: 'received', contactName: 'Utilisateur' });
    });
    
    sentSnapshot.forEach(doc => {
        sentMessages.push({ id: doc.id, ...doc.data(), type: 'sent', contactName: 'Destinataire' });
    });
    
    // Trier manuellement par date
    receivedMessages.sort((a, b) => (b.createdAt?.toDate?.() || 0) - (a.createdAt?.toDate?.() || 0));
    sentMessages.sort((a, b) => (b.createdAt?.toDate?.() || 0) - (a.createdAt?.toDate?.() || 0));
    
    window.receivedMessages = receivedMessages;
    window.sentMessages = sentMessages;
    
    // Mettre à jour les badges
    const receivedBadge = document.getElementById('receivedBadge');
    const sentBadge = document.getElementById('sentBadge');
    if (receivedBadge) receivedBadge.textContent = receivedMessages.length;
    if (sentBadge) sentBadge.textContent = sentMessages.length;
    
    displayMessages(currentMessageTab === 'received' ? receivedMessages : sentMessages, currentMessageTab);
}

// Changer d'onglet de messages
function switchMessageTab(tab) {
    currentMessageTab = tab;
    
    // Mettre à jour l'apparence des onglets
    document.getElementById('tabReceived').classList.toggle('active', tab === 'received');
    document.getElementById('tabSent').classList.toggle('active', tab === 'sent');
    
    // Afficher les bons messages
    const messages = tab === 'received' ? window.receivedMessages : window.sentMessages;
    displayMessages(messages || [], tab);
}

// Afficher les messages dans le conteneur
function displayMessages(messages, type) {
    const container = document.getElementById('messagesList');
    if (!container) return;
    
    if (messages.length === 0) {
        const emptyText = type === 'received' ? 'Aucun message reçu' : 'Aucun message envoyé';
        container.innerHTML = `
            <div class="no-messages">
                <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                <p>${emptyText}</p>
                <button class="btn-primary" onclick="openNewMessageModal()">Envoyer un message</button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = messages.map(message => {
        const initials = (message.contactName || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        const timeAgo = formatTimeAgo(message.createdAt?.toDate ? message.createdAt.toDate() : new Date());
        const unreadClass = !message.read && type === 'received' ? 'unread' : '';
        const typeIcon = type === 'received' ? '📥' : '📤';
        const contactLabel = type === 'received' ? 'De' : 'À';
        
        return `
            <div class="message-item ${unreadClass}" onclick="openMessage('${message.id}')">
                <div class="message-avatar">${initials}</div>
                <div class="message-content">
                    <div class="message-header">
                        <strong>${typeIcon} ${contactLabel}: ${message.contactName}</strong>
                        <span class="message-time">${timeAgo}</span>
                    </div>
                    <p class="message-subject">${message.subject || 'Sans objet'}</p>
                    <p>${message.content?.substring(0, 100) || 'Pas de contenu'}${message.content?.length > 100 ? '...' : ''}</p>
                </div>
            </div>
        `;
    }).join('');
}

// Ouvrir un message
async function openMessage(messageId) {
    try {
        // Récupérer le message complet
        const messageDoc = await db.collection('messages').doc(messageId).get();
        
        if (!messageDoc.exists) {
            alert('Message non trouvé');
            return;
        }
        
        const message = { id: messageDoc.id, ...messageDoc.data() };
        const user = firebase.auth().currentUser;
        
        // Déterminer si c'est un message envoyé ou reçu
        const isSent = message.senderId === user.uid;
        
        // Récupérer le nom du contact (expéditeur ou destinataire)
        let contactName = 'Utilisateur';
        let contactId = isSent ? message.recipientId : message.senderId;
        
        try {
            const contactDoc = await db.collection('users').doc(contactId).get();
            if (contactDoc.exists) {
                contactName = contactDoc.data().name || contactDoc.data().displayName || 'Utilisateur';
            }
        } catch (e) {
            console.log('Erreur récupération contact:', e);
        }
        
        // Marquer comme lu si c'est un message reçu
        if (!isSent && !message.read) {
            await db.collection('messages').doc(messageId).update({
                read: true
            });
            // Recharger les badges
            loadUnreadMessagesCount();
        }
        
        // Formater la date
        const messageDate = message.createdAt?.toDate ? message.createdAt.toDate() : new Date();
        const formattedDate = messageDate.toLocaleDateString('fr-FR', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        // Initiales pour l'avatar
        const initials = contactName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        
        // Créer la modal de lecture
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.id = 'readMessageModal';
        modal.innerHTML = `
            <div class="modal-content message-read-modal">
                <div class="modal-header">
                    <h3>${isSent ? '📤 Message envoyé' : '📥 Message reçu'}</h3>
                    <button class="modal-close" onclick="closeReadMessageModal()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="message-read-header">
                        <div class="message-read-avatar">${initials}</div>
                        <div class="message-read-info">
                            <div class="message-read-contact">
                                <strong>${isSent ? 'À:' : 'De:'}</strong> ${contactName}
                            </div>
                            <div class="message-read-date">${formattedDate}</div>
                        </div>
                    </div>
                    <div class="message-read-subject">
                        <strong>Sujet:</strong> ${message.subject || 'Sans objet'}
                    </div>
                    <div class="message-read-content">
                        ${(message.content || 'Pas de contenu').replace(/\n/g, '<br>')}
                    </div>
                </div>
                <div class="modal-footer">
                    ${!isSent ? `<button class="btn-primary" onclick="replyToMessage('${contactId}', '${contactName.replace(/'/g, "\\'")}', '${(message.subject || '').replace(/'/g, "\\'")}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="9 14 4 9 9 4"></polyline>
                            <path d="M20 20v-7a4 4 0 0 0-4-4H4"></path>
                        </svg>
                        Répondre
                    </button>` : ''}
                    <button class="btn-danger" onclick="deleteMessage('${messageId}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        </svg>
                        Supprimer
                    </button>
                    <button class="btn-secondary" onclick="closeReadMessageModal()">Fermer</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        
        // Fermer en cliquant sur l'overlay
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeReadMessageModal();
            }
        });
        
    } catch (error) {
        console.error('Erreur ouverture message:', error);
        alert('Erreur lors de l\'ouverture du message');
    }
}

// Fermer la modal de lecture de message
function closeReadMessageModal() {
    const modal = document.getElementById('readMessageModal');
    if (modal) {
        modal.remove();
    }
    // Recharger les messages pour mettre à jour le statut "lu"
    loadMessages();
}

// Répondre à un message
function replyToMessage(recipientId, recipientName, originalSubject) {
    // Fermer la modal de lecture
    closeReadMessageModal();
    
    // Ouvrir la modal de nouveau message
    openNewMessageModal();
    
    // Pré-remplir les champs après un court délai
    setTimeout(() => {
        const select = document.getElementById('messageRecipient');
        const subjectInput = document.getElementById('messageSubject');
        
        if (select) {
            // Ajouter le destinataire s'il n'existe pas dans la liste
            let optionExists = false;
            for (const option of select.options) {
                if (option.value === recipientId) {
                    optionExists = true;
                    break;
                }
            }
            
            if (!optionExists) {
                const option = document.createElement('option');
                option.value = recipientId;
                option.textContent = recipientName;
                select.appendChild(option);
            }
            
            select.value = recipientId;
        }
        
        if (subjectInput) {
            const rePrefix = originalSubject.startsWith('Re:') ? '' : 'Re: ';
            subjectInput.value = rePrefix + originalSubject;
        }
        
        // Focus sur le contenu
        const contentTextarea = document.getElementById('messageContent');
        if (contentTextarea) {
            contentTextarea.focus();
        }
    }, 300);
}

// Supprimer un message
async function deleteMessage(messageId) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce message ?')) {
        return;
    }
    
    try {
        await db.collection('messages').doc(messageId).delete();
        closeReadMessageModal();
        loadMessages();
        alert('Message supprimé');
    } catch (error) {
        console.error('Erreur suppression message:', error);
        alert('Erreur lors de la suppression du message');
    }
}

// Modal nouveau message
function openNewMessageModal() {
    // Créer une modal pour envoyer un message
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'newMessageModal';
    modal.innerHTML = `
        <div class="modal-content message-modal">
            <div class="modal-header">
                <h3>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px; vertical-align: middle;">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                    </svg>
                    Nouveau message
                </h3>
                <button class="modal-close" onclick="closeNewMessageModal()">&times;</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 6px; vertical-align: middle;">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                            <circle cx="12" cy="7" r="4"></circle>
                        </svg>
                        Destinataire
                    </label>
                    <select id="messageRecipient" class="form-control">
                        <option value="">Chargement des étudiants...</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 6px; vertical-align: middle;">
                            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                            <polyline points="22,6 12,13 2,6"></polyline>
                        </svg>
                        Sujet
                    </label>
                    <input type="text" id="messageSubject" class="form-control" placeholder="Sujet du message (optionnel)">
                </div>
                <div class="form-group">
                    <label>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 6px; vertical-align: middle;">
                            <line x1="17" y1="10" x2="3" y2="10"></line>
                            <line x1="21" y1="6" x2="3" y2="6"></line>
                            <line x1="21" y1="14" x2="3" y2="14"></line>
                            <line x1="17" y1="18" x2="3" y2="18"></line>
                        </svg>
                        Message
                    </label>
                    <textarea id="messageContent" class="form-control" rows="6" placeholder="Écrivez votre message ici..."></textarea>
                    <div class="char-counter" id="charCounter">0 / 2000 caractères</div>
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn-secondary" onclick="closeNewMessageModal()">
                    Annuler
                </button>
                <button class="btn-primary" onclick="sendNewMessage()" id="sendMessageBtn">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 6px;">
                        <line x1="22" y1="2" x2="11" y2="13"></line>
                        <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                    </svg>
                    Envoyer
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    
    // Fermer au clic sur l'overlay
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeNewMessageModal();
        }
    });
    
    // Compteur de caractères
    const textarea = document.getElementById('messageContent');
    const counter = document.getElementById('charCounter');
    if (textarea && counter) {
        textarea.addEventListener('input', () => {
            const count = textarea.value.length;
            counter.textContent = `${count} / 2000 caractères`;
            if (count > 1800) {
                counter.style.color = '#ef4444';
            } else if (count > 1500) {
                counter.style.color = '#f59e0b';
            } else {
                counter.style.color = '#6c757d';
            }
        });
    }
    
    // Charger les étudiants dans le select
    loadStudentsForMessage();
}

// Charger les étudiants pour le select
async function loadStudentsForMessage() {
    const select = document.getElementById('messageRecipient');
    if (!select) return;
    
    // Afficher un état de chargement
    select.innerHTML = '<option value="">Chargement des étudiants...</option>';
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            select.innerHTML = '<option value="">Erreur: non connecté</option>';
            return;
        }
        
        // Récupérer les cours du formateur
        const coursesSnapshot = await db.collection('courses')
            .where('formateurId', '==', user.uid)
            .get();
        
        const courseIds = coursesSnapshot.docs.map(d => d.id);
        const students = new Map();
        
        if (courseIds.length === 0) {
            select.innerHTML = '<option value="">Aucun cours trouvé</option>';
            return;
        }
        
        // Méthode 1: Récupérer via les enrollments
        for (const courseId of courseIds) {
            try {
                const enrollmentsSnapshot = await db.collection('enrollments')
                    .where('courseId', '==', courseId)
                    .get();
                
                for (const doc of enrollmentsSnapshot.docs) {
                    const enrollment = doc.data();
                    if (enrollment.userId && !students.has(enrollment.userId)) {
                        // Récupérer les infos de l'étudiant
                        try {
                            const userDoc = await db.collection('users').doc(enrollment.userId).get();
                            if (userDoc.exists) {
                                const userData = userDoc.data();
                                students.set(enrollment.userId, {
                                    id: enrollment.userId,
                                    name: userData.name || userData.displayName || userData.email || 'Étudiant'
                                });
                            }
                        } catch (e) {
                            console.log('Note: Impossible de récupérer étudiant', enrollment.userId);
                        }
                    }
                }
            } catch (e) {
                console.log('Erreur récupération enrollments:', e.message);
            }
        }
        
        // Méthode 2: Récupérer via les cours dans le profil utilisateur (fallback)
        if (students.size === 0) {
            const usersSnapshot = await db.collection('users').get();
            
            for (const userDoc of usersSnapshot.docs) {
                const userData = userDoc.data();
                const userCourses = userData.courses || [];
                
                for (const courseId of courseIds) {
                    if (userCourses.includes(courseId)) {
                        students.set(userDoc.id, {
                            id: userDoc.id,
                            name: userData.name || userData.displayName || userData.email || 'Étudiant'
                        });
                        break;
                    }
                }
            }
        }
        
        // Mettre à jour le select
        if (students.size === 0) {
            select.innerHTML = '<option value="">Aucun étudiant inscrit</option>';
            return;
        }
        
        // Trier les étudiants par nom
        const sortedStudents = Array.from(students.values()).sort((a, b) => 
            a.name.localeCompare(b.name)
        );
        
        select.innerHTML = '<option value="">Sélectionner un étudiant...</option>';
        sortedStudents.forEach(student => {
            const option = document.createElement('option');
            option.value = student.id;
            option.textContent = student.name;
            select.appendChild(option);
        });
        
    } catch (error) {
        console.error('Erreur chargement étudiants pour message:', error);
        select.innerHTML = '<option value="">Erreur de chargement</option>';
    }
}

// Fermer la modal
function closeNewMessageModal() {
    const modal = document.getElementById('newMessageModal');
    if (modal) modal.remove();
}

// Envoyer un nouveau message
async function sendNewMessage() {
    const recipientId = document.getElementById('messageRecipient').value;
    const subject = document.getElementById('messageSubject').value.trim();
    const content = document.getElementById('messageContent').value.trim();
    const sendBtn = document.getElementById('sendMessageBtn');
    
    if (!recipientId) {
        showMessageNotification('Veuillez sélectionner un destinataire', 'error');
        return;
    }
    
    if (!content) {
        showMessageNotification('Veuillez écrire un message', 'error');
        return;
    }
    
    if (content.length > 2000) {
        showMessageNotification('Le message est trop long (max 2000 caractères)', 'error');
        return;
    }
    
    // Désactiver le bouton pendant l'envoi
    if (sendBtn) {
        sendBtn.disabled = true;
        sendBtn.innerHTML = `
            <svg class="spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 6px;">
                <circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="12"></circle>
            </svg>
            Envoi en cours...
        `;
    }
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            showMessageNotification('Vous devez être connecté', 'error');
            return;
        }
        
        // Récupérer le nom du formateur
        const formateurDoc = await db.collection('users').doc(user.uid).get();
        const formateurData = formateurDoc.exists ? formateurDoc.data() : {};
        const formateurName = formateurData.name || formateurData.displayName || 'Formateur';
        
        // Récupérer le nom du destinataire
        const recipientDoc = await db.collection('users').doc(recipientId).get();
        const recipientData = recipientDoc.exists ? recipientDoc.data() : {};
        const recipientName = recipientData.name || recipientData.displayName || 'Étudiant';
        
        // Créer le message
        await db.collection('messages').add({
            senderId: user.uid,
            senderName: formateurName,
            senderEmail: user.email || '',
            recipientId: recipientId,
            recipientName: recipientName,
            subject: subject || '(Sans objet)',
            content: content,
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        // Créer une notification pour le destinataire
        try {
            await db.collection('notifications').add({
                userId: recipientId,
                type: 'message',
                title: 'Nouveau message',
                message: `${formateurName} vous a envoyé un message`,
                read: false,
                link: '/dashboard.html#messages',
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (notifError) {
            console.log('Note: Notification non créée:', notifError.message);
        }
        
        // Fermer la modal et afficher le succès
        closeNewMessageModal();
        showMessageNotification('Message envoyé avec succès!', 'success');
        
        // Recharger la liste des messages si on est sur la section messages
        if (typeof loadMessages === 'function') {
            loadMessages();
        }
        
    } catch (error) {
        console.error('Erreur envoi message:', error);
        showMessageNotification('Erreur lors de l\'envoi du message', 'error');
        
        // Réactiver le bouton
        if (sendBtn) {
            sendBtn.disabled = false;
            sendBtn.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 6px;">
                    <line x1="22" y1="2" x2="11" y2="13"></line>
                    <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
                Envoyer
            `;
        }
    }
}

// Afficher une notification toast
function showMessageNotification(message, type = 'info') {
    // Supprimer les anciennes notifications
    const existingToast = document.querySelector('.toast-notification');
    if (existingToast) existingToast.remove();
    
    const toast = document.createElement('div');
    toast.className = `toast-notification toast-${type}`;
    
    const icon = type === 'success' 
        ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>'
        : type === 'error'
        ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>'
        : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';
    
    toast.innerHTML = `${icon}<span>${message}</span>`;
    document.body.appendChild(toast);
    
    // Animation d'entrée
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Supprimer après 3 secondes
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Charger le nombre de messages non lus au démarrage
async function loadUnreadMessagesCount() {
    try {
        const user = firebase.auth().currentUser;
        if (!user) return;
        
        const messagesSnapshot = await db.collection('messages')
            .where('recipientId', '==', user.uid)
            .where('read', '==', false)
            .get();
        
        const unreadCount = messagesSnapshot.docs.length;
        
        const badge = document.getElementById('messagesBadge');
        if (badge) {
            badge.textContent = unreadCount;
            badge.style.display = unreadCount > 0 ? 'inline-block' : 'none';
        }
        
    } catch (error) {
        console.log('Note: Erreur chargement messages non lus:', error.message);
        // Mettre le badge à 0 si erreur
        const badge = document.getElementById('messagesBadge');
        if (badge) {
            badge.textContent = '0';
            badge.style.display = 'none';
        }
    }
}

// ============================================
// REVENUS - GESTION DES REVENUS DU FORMATEUR
// ============================================

async function loadRevenus() {
    console.log('Chargement des revenus depuis Firebase...');
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            console.log('Pas d\'utilisateur connecté');
            return;
        }
        
        const formateurId = user.uid;
        
        // 1. Récupérer les cours du formateur
        const coursesSnapshot = await db.collection('courses')
            .where('formateurId', '==', formateurId)
            .get();
        
        const courses = {};
        coursesSnapshot.forEach(doc => {
            courses[doc.id] = { id: doc.id, ...doc.data() };
        });
        
        const courseIds = Object.keys(courses);
        console.log('Cours du formateur:', courseIds.length);
        
        if (courseIds.length === 0) {
            displayEmptyRevenus();
            return;
        }
        
        // 2. Récupérer toutes les transactions (inscriptions payées)
        const transactions = [];
        let totalRevenue = 0;
        let monthRevenue = 0;
        let monthSales = 0;
        let pendingRevenue = 0;
        let pendingSales = 0;
        
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        
        // Chercher les inscriptions pour chaque cours
        for (const courseId of courseIds) {
            try {
                const enrollmentsSnapshot = await db.collection('enrollments')
                    .where('courseId', '==', courseId)
                    .get();
                
                enrollmentsSnapshot.forEach(doc => {
                    const enrollment = doc.data();
                    const course = courses[courseId];
                    const price = parseFloat(course.price) || 0;
                    
                    if (price > 0) {
                        const enrollmentDate = enrollment.enrolledAt?.toDate?.() || new Date();
                        const status = enrollment.paymentStatus || 'completed';
                        
                        transactions.push({
                            id: doc.id,
                            date: enrollmentDate,
                            courseName: course.title || 'Cours',
                            studentId: enrollment.userId,
                            studentName: enrollment.userName || 'Étudiant',
                            amount: price,
                            type: 'sale',
                            status: status
                        });
                        
                        if (status === 'completed' || status === 'paid') {
                            totalRevenue += price;
                            
                            // Ventes du mois en cours
                            if (enrollmentDate >= startOfMonth) {
                                monthRevenue += price;
                                monthSales++;
                            }
                        } else if (status === 'pending') {
                            pendingRevenue += price;
                            pendingSales++;
                        }
                    }
                });
            } catch (e) {
                console.log('Erreur chargement enrollments pour cours:', courseId, e.message);
            }
        }
        
        // 3. Aussi chercher dans les users qui ont le cours dans leur liste
        for (const courseId of courseIds) {
            const course = courses[courseId];
            const price = parseFloat(course.price) || 0;
            
            if (course.enrolledStudents && Array.isArray(course.enrolledStudents) && price > 0) {
                for (const studentId of course.enrolledStudents) {
                    // Vérifier si cette transaction n'existe pas déjà
                    const exists = transactions.some(t => 
                        t.courseId === courseId && t.studentId === studentId
                    );
                    
                    if (!exists) {
                        // Récupérer le nom de l'étudiant
                        let studentName = 'Étudiant';
                        try {
                            const userDoc = await db.collection('users').doc(studentId).get();
                            if (userDoc.exists) {
                                studentName = userDoc.data().name || userDoc.data().displayName || 'Étudiant';
                            }
                        } catch (e) {}
                        
                        transactions.push({
                            id: `${courseId}_${studentId}`,
                            date: course.createdAt?.toDate?.() || new Date(),
                            courseName: course.title || 'Cours',
                            courseId: courseId,
                            studentId: studentId,
                            studentName: studentName,
                            amount: price,
                            type: 'sale',
                            status: 'completed'
                        });
                        
                        totalRevenue += price;
                    }
                }
            }
        }
        
        // 4. Récupérer les virements (withdrawals) si collection existe
        try {
            const withdrawalsSnapshot = await db.collection('withdrawals')
                .where('formateurId', '==', formateurId)
                .get();
            
            withdrawalsSnapshot.forEach(doc => {
                const withdrawal = doc.data();
                const amount = parseFloat(withdrawal.amount) || 0;
                
                transactions.push({
                    id: doc.id,
                    date: withdrawal.createdAt?.toDate?.() || new Date(),
                    courseName: 'Virement vers compte bancaire',
                    studentName: '-',
                    amount: -amount,
                    type: 'withdrawal',
                    status: withdrawal.status || 'completed'
                });
                
                if (withdrawal.status === 'completed' || !withdrawal.status) {
                    totalRevenue -= amount;
                }
            });
        } catch (e) {
            console.log('Note: Collection withdrawals non trouvée');
        }
        
        // 5. Trier les transactions par date (plus récentes d'abord)
        transactions.sort((a, b) => b.date - a.date);
        
        // 6. Mettre à jour l'interface
        updateRevenueDisplay(totalRevenue, monthRevenue, monthSales, pendingRevenue, pendingSales);
        renderTransactionsTable(transactions);
        
        // Stocker pour l'export
        window.revenueTransactions = transactions;
        
        console.log('Revenus chargés:', {
            totalRevenue,
            monthRevenue,
            monthSales,
            pendingRevenue,
            transactions: transactions.length
        });
        
    } catch (error) {
        console.error('Erreur chargement revenus:', error);
        displayRevenueError(error.message);
    }
}

// Mettre à jour l'affichage des revenus
function updateRevenueDisplay(total, month, monthSales, pending, pendingSales) {
    const formatMoney = (amount) => {
        return new Intl.NumberFormat('fr-FR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount) + ' HTG';
    };
    
    const soldeEl = document.getElementById('revenueSolde');
    const moisEl = document.getElementById('revenueMois');
    const ventesMoisEl = document.getElementById('revenueVentesMois');
    const attenteEl = document.getElementById('revenueAttente');
    const ventesAttenteEl = document.getElementById('revenueVentesAttente');
    
    if (soldeEl) soldeEl.textContent = formatMoney(total);
    if (moisEl) moisEl.textContent = formatMoney(month);
    if (ventesMoisEl) ventesMoisEl.textContent = `${monthSales} vente${monthSales > 1 ? 's' : ''}`;
    if (attenteEl) attenteEl.textContent = formatMoney(pending);
    if (ventesAttenteEl) ventesAttenteEl.textContent = `${pendingSales} vente${pendingSales > 1 ? 's' : ''} en cours`;
}

// Afficher le tableau des transactions
function renderTransactionsTable(transactions) {
    const tbody = document.getElementById('transactionsTableBody');
    if (!tbody) return;
    
    if (transactions.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align: center; padding: 40px; color: #666;">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="1.5" style="margin-bottom: 10px;">
                        <line x1="12" y1="1" x2="12" y2="23"></line>
                        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                    </svg>
                    <p>Aucune transaction pour le moment</p>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = transactions.map(t => {
        const dateStr = t.date.toLocaleDateString('fr-FR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
        
        const isPositive = t.amount >= 0;
        const amountClass = isPositive ? 'positive' : 'negative';
        const amountStr = (isPositive ? '+' : '') + new Intl.NumberFormat('fr-FR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(t.amount) + ' HTG';
        
        const statusBadge = t.status === 'pending' ? 
            '<span class="status-badge pending">En attente</span>' : '';
        
        return `
            <tr>
                <td>${dateStr}</td>
                <td>${t.courseName} ${statusBadge}</td>
                <td>${t.studentName}</td>
                <td class="amount ${amountClass}">${amountStr}</td>
            </tr>
        `;
    }).join('');
}

// Afficher l'état vide
function displayEmptyRevenus() {
    updateRevenueDisplay(0, 0, 0, 0, 0);
    
    const tbody = document.getElementById('transactionsTableBody');
    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align: center; padding: 40px; color: #666;">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="1.5" style="margin-bottom: 10px;">
                        <line x1="12" y1="1" x2="12" y2="23"></line>
                        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                    </svg>
                    <p>Vous n'avez pas encore de revenus</p>
                    <p style="font-size: 13px; margin-top: 5px;">Créez des cours payants pour commencer à générer des revenus</p>
                </td>
            </tr>
        `;
    }
}

// Afficher une erreur
function displayRevenueError(message) {
    const tbody = document.getElementById('transactionsTableBody');
    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align: center; padding: 40px; color: #ef4444;">
                    Erreur lors du chargement: ${message}
                </td>
            </tr>
        `;
    }
}

// Demander un virement
async function demanderVirement() {
    const soldeEl = document.getElementById('revenueSolde');
    const soldeText = soldeEl?.textContent || '0';
    const solde = parseFloat(soldeText.replace(/[^\d.,]/g, '').replace(',', '.')) || 0;
    
    if (solde <= 0) {
        alert('Vous n\'avez pas de solde disponible pour effectuer un virement.');
        return;
    }
    
    const montant = prompt(`Solde disponible: ${soldeText}\n\nEntrez le montant à virer (en HTG):`, solde.toString());
    
    if (!montant) return;
    
    const montantNum = parseFloat(montant.replace(',', '.'));
    
    if (isNaN(montantNum) || montantNum <= 0) {
        alert('Veuillez entrer un montant valide.');
        return;
    }
    
    if (montantNum > solde) {
        alert('Le montant demandé dépasse votre solde disponible.');
        return;
    }
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) return;
        
        // Créer une demande de virement
        await db.collection('withdrawals').add({
            formateurId: user.uid,
            amount: montantNum,
            status: 'pending',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            requestedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        alert(`Demande de virement de ${montantNum.toFixed(2)} HTG envoyée avec succès!\n\nVotre demande sera traitée sous 3-5 jours ouvrables.`);
        
        // Recharger les revenus
        loadRevenus();
        
    } catch (error) {
        console.error('Erreur demande virement:', error);
        alert('Erreur lors de la demande de virement. Veuillez réessayer.');
    }
}

// Exporter les revenus en CSV
function exportRevenus() {
    const transactions = window.revenueTransactions || [];
    
    if (transactions.length === 0) {
        alert('Aucune transaction à exporter.');
        return;
    }
    
    // Créer le contenu CSV
    let csv = 'Date,Description,Étudiant,Montant (HTG),Statut\n';
    
    transactions.forEach(t => {
        const dateStr = t.date.toLocaleDateString('fr-FR');
        const amount = t.amount.toFixed(2);
        const status = t.status === 'pending' ? 'En attente' : 'Complété';
        
        csv += `"${dateStr}","${t.courseName}","${t.studentName}","${amount}","${status}"\n`;
    });
    
    // Télécharger le fichier
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `revenus_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// ============================================
// PARAMÈTRES - GESTION DES PARAMÈTRES DU FORMATEUR
// ============================================

async function loadParametres() {
    console.log('Chargement des paramètres depuis Firebase...');
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            console.log('Pas d\'utilisateur connecté');
            return;
        }
        
        // Récupérer les données utilisateur depuis Firestore
        const userDoc = await db.collection('users').doc(user.uid).get();
        
        if (userDoc.exists) {
            const userData = userDoc.data();
            console.log('Données utilisateur chargées:', userData);
            
            // Remplir les champs du profil
            const nameEl = document.getElementById('settingsName');
            const emailEl = document.getElementById('settingsEmail');
            const specialityEl = document.getElementById('settingsSpeciality');
            const bioEl = document.getElementById('settingsBio');
            const phoneEl = document.getElementById('settingsPhone');
            
            if (nameEl) nameEl.value = userData.name || userData.displayName || '';
            if (emailEl) emailEl.value = userData.email || user.email || '';
            if (specialityEl) specialityEl.value = userData.speciality || userData.specialty || '';
            if (bioEl) bioEl.value = userData.bio || '';
            if (phoneEl) phoneEl.value = userData.phone || '';
            
            // Remplir les informations de paiement
            const paymentInfo = userData.paymentInfo || {};
            const ibanEl = document.getElementById('settingsIban');
            const accountHolderEl = document.getElementById('settingsAccountHolder');
            const bankEl = document.getElementById('settingsBank');
            
            if (ibanEl) ibanEl.value = paymentInfo.iban || '';
            if (accountHolderEl) accountHolderEl.value = paymentInfo.accountHolder || '';
            if (bankEl) bankEl.value = paymentInfo.bank || '';
            
            // Remplir les préférences de notifications
            const notifications = userData.notifications || {
                enrollment: true,
                message: true,
                review: true,
                payment: true,
                question: true
            };
            
            const notifEnrollmentEl = document.getElementById('notifEnrollment');
            const notifMessageEl = document.getElementById('notifMessage');
            const notifReviewEl = document.getElementById('notifReview');
            const notifPaymentEl = document.getElementById('notifPayment');
            const notifQuestionEl = document.getElementById('notifQuestion');
            
            if (notifEnrollmentEl) notifEnrollmentEl.checked = notifications.enrollment !== false;
            if (notifMessageEl) notifMessageEl.checked = notifications.message !== false;
            if (notifReviewEl) notifReviewEl.checked = notifications.review !== false;
            if (notifPaymentEl) notifPaymentEl.checked = notifications.payment !== false;
            if (notifQuestionEl) notifQuestionEl.checked = notifications.question !== false;
            
        } else {
            // Créer le document s'il n'existe pas avec les données de base
            const emailEl = document.getElementById('settingsEmail');
            if (emailEl) emailEl.value = user.email || '';
            
            const nameEl = document.getElementById('settingsName');
            if (nameEl) nameEl.value = user.displayName || '';
        }
        
    } catch (error) {
        console.error('Erreur chargement paramètres:', error);
        showSettingsStatus('Erreur lors du chargement', 'error');
    }
}

// Sauvegarder les paramètres du profil
async function saveProfileSettings(event) {
    if (event) event.preventDefault();
    
    console.log('Sauvegarde des paramètres du profil...');
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            alert('Vous devez être connecté');
            return;
        }
        
        const name = document.getElementById('settingsName')?.value.trim() || '';
        const speciality = document.getElementById('settingsSpeciality')?.value.trim() || '';
        const bio = document.getElementById('settingsBio')?.value.trim() || '';
        const phone = document.getElementById('settingsPhone')?.value.trim() || '';
        
        if (!name) {
            alert('Le nom est requis');
            return;
        }
        
        // Mettre à jour dans Firestore
        await db.collection('users').doc(user.uid).set({
            name: name,
            speciality: speciality,
            bio: bio,
            phone: phone,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        
        // Mettre à jour le profil Firebase Auth
        await user.updateProfile({
            displayName: name
        });
        
        // Mettre à jour l'affichage dans l'interface
        updateDisplayName(name);
        
        showSettingsStatus('Profil sauvegardé !', 'success');
        console.log('Profil sauvegardé avec succès');
        
    } catch (error) {
        console.error('Erreur sauvegarde profil:', error);
        showSettingsStatus('Erreur lors de la sauvegarde', 'error');
    }
}

// Sauvegarder les informations de paiement
async function savePaymentSettings(event) {
    if (event) event.preventDefault();
    
    console.log('Sauvegarde des informations de paiement...');
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            alert('Vous devez être connecté');
            return;
        }
        
        const iban = document.getElementById('settingsIban')?.value.trim() || '';
        const accountHolder = document.getElementById('settingsAccountHolder')?.value.trim() || '';
        const bank = document.getElementById('settingsBank')?.value.trim() || '';
        
        // Mettre à jour dans Firestore
        await db.collection('users').doc(user.uid).set({
            paymentInfo: {
                iban: iban,
                accountHolder: accountHolder,
                bank: bank,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }
        }, { merge: true });
        
        showSettingsStatus('Informations de paiement sauvegardées !', 'success');
        console.log('Informations de paiement sauvegardées');
        
    } catch (error) {
        console.error('Erreur sauvegarde paiement:', error);
        showSettingsStatus('Erreur lors de la sauvegarde', 'error');
    }
}

// Sauvegarder les préférences de notifications
async function saveNotificationSettings() {
    console.log('Sauvegarde des préférences de notifications...');
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) return;
        
        const notifications = {
            enrollment: document.getElementById('notifEnrollment')?.checked ?? true,
            message: document.getElementById('notifMessage')?.checked ?? true,
            review: document.getElementById('notifReview')?.checked ?? true,
            payment: document.getElementById('notifPayment')?.checked ?? true,
            question: document.getElementById('notifQuestion')?.checked ?? true
        };
        
        // Mettre à jour dans Firestore
        await db.collection('users').doc(user.uid).set({
            notifications: notifications,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        
        showSettingsStatus('Notifications mises à jour', 'success');
        console.log('Préférences de notifications sauvegardées');
        
    } catch (error) {
        console.error('Erreur sauvegarde notifications:', error);
    }
}

// Afficher le statut de sauvegarde
function showSettingsStatus(message, type) {
    const statusEl = document.getElementById('settingsSaveStatus');
    if (!statusEl) return;
    
    statusEl.textContent = message;
    statusEl.className = `settings-save-status ${type}`;
    statusEl.style.display = 'inline-block';
    
    // Masquer après 3 secondes
    setTimeout(() => {
        statusEl.style.display = 'none';
    }, 3000);
}

// Mettre à jour l'affichage du nom dans toute l'interface
function updateDisplayName(name) {
    // Header
    const userNameEl = document.querySelector('.user-name');
    if (userNameEl) userNameEl.textContent = name;
    
    // Sidebar
    const sidebarName = document.querySelector('.sidebar-header h2');
    if (sidebarName) sidebarName.textContent = name;
    
    // Welcome banner
    const welcomeName = document.getElementById('welcomeName');
    if (welcomeName) welcomeName.textContent = name.split(' ')[0];
    
    // Avatars (initiales)
    const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    document.querySelectorAll('.user-avatar').forEach(avatar => {
        avatar.textContent = initials;
    });
}

// Charger les statistiques depuis Firebase
async function loadStatistiques() {
    console.log('Chargement des statistiques depuis Firebase...');
    
    try {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) {
            console.log('Utilisateur non connecté');
            return;
        }
        
        const formateurId = currentUser.uid;
        
        // 1. Récupérer tous les cours du formateur
        const coursesSnapshot = await db.collection('courses')
            .where('formateurId', '==', formateurId)
            .get();
        
        const courses = [];
        let totalViews = 0;
        let totalEnrollments = 0;
        let totalRatings = 0;
        let ratingsCount = 0;
        let totalCompletions = 0;
        let totalStudentsWithProgress = 0;
        
        coursesSnapshot.forEach(doc => {
            const course = { id: doc.id, ...doc.data() };
            courses.push(course);
            
            // Comptabiliser les vues
            totalViews += course.views || 0;
            
            // Comptabiliser les inscriptions
            const enrolledCount = course.enrolledStudents?.length || course.studentsCount || 0;
            totalEnrollments += enrolledCount;
        });
        
        // 2. Récupérer les avis depuis la collection reviews
        const courseIds = courses.map(c => c.id);
        
        if (courseIds.length > 0) {
            // Récupérer les avis pour calculer la note moyenne
            for (let i = 0; i < courseIds.length; i += 10) {
                const batch = courseIds.slice(i, i + 10);
                try {
                    const reviewsSnapshot = await db.collection('reviews')
                        .where('courseId', 'in', batch)
                        .get();
                    
                    reviewsSnapshot.forEach(doc => {
                        const review = doc.data();
                        if (review.rating && review.rating > 0) {
                            totalRatings += review.rating;
                            ratingsCount++;
                        }
                    });
                } catch (e) {
                    console.log('Erreur récupération avis pour stats:', e);
                }
            }
            
            // Récupérer tous les utilisateurs qui ont ces cours dans leur liste
            try {
                const usersSnapshot = await db.collection('users')
                    .where('courses', 'array-contains-any', courseIds.slice(0, 10))
                    .get();
                
                usersSnapshot.forEach(doc => {
                    const userData = doc.data();
                    const userProgress = userData.progress || {};
                    
                    // Vérifier la progression pour chaque cours du formateur
                    courseIds.forEach(courseId => {
                        if (userData.courses && userData.courses.includes(courseId)) {
                            const courseProgress = userProgress[courseId];
                            if (courseProgress) {
                                totalStudentsWithProgress++;
                                const percentage = courseProgress.percentage || 0;
                                if (percentage >= 100) {
                                    totalCompletions++;
                                }
                            }
                        }
                    });
                });
            } catch (e) {
                console.log('Erreur récupération progression utilisateurs:', e);
                
                // Fallback: calculer depuis enrolledStudents des cours
                for (const course of courses) {
                    const enrolledStudents = course.enrolledStudents || [];
                    for (const studentId of enrolledStudents) {
                        try {
                            const studentDoc = await db.collection('users').doc(studentId).get();
                            if (studentDoc.exists) {
                                const studentData = studentDoc.data();
                                const studentProgress = studentData.progress || {};
                                const courseProgress = studentProgress[course.id];
                                if (courseProgress) {
                                    totalStudentsWithProgress++;
                                    const percentage = courseProgress.percentage || 0;
                                    if (percentage >= 100) {
                                        totalCompletions++;
                                    }
                                }
                            }
                        } catch (err) {
                            console.log('Erreur lecture étudiant:', err);
                        }
                    }
                }
            }
        }
        
        // 3. Calculer les statistiques
        const averageRating = ratingsCount > 0 ? (totalRatings / ratingsCount).toFixed(1) : 0;
        const completionRate = totalStudentsWithProgress > 0 
            ? Math.round((totalCompletions / totalStudentsWithProgress) * 100) 
            : 0;
        
        // 4. Mettre à jour l'interface
        const statTotalViews = document.getElementById('statTotalViews');
        const statNewEnrollments = document.getElementById('statNewEnrollments');
        const statCompletionRate = document.getElementById('statCompletionRate');
        const statAverageRating = document.getElementById('statAverageRating');
        
        if (statTotalViews) statTotalViews.textContent = totalViews.toLocaleString('fr-FR');
        if (statNewEnrollments) statNewEnrollments.textContent = totalEnrollments;
        if (statCompletionRate) statCompletionRate.textContent = completionRate + '%';
        if (statAverageRating) statAverageRating.textContent = averageRating + '/5';
        
        // Mettre à jour les tendances
        const statViewsTrend = document.getElementById('statViewsTrend');
        const statEnrollmentsTrend = document.getElementById('statEnrollmentsTrend');
        const statCompletionTrend = document.getElementById('statCompletionTrend');
        const statRatingTrend = document.getElementById('statRatingTrend');
        
        if (statViewsTrend) {
            statViewsTrend.textContent = totalViews > 0 ? '↑ Actif' : '= Pas encore de vues';
            statViewsTrend.className = totalViews > 0 ? 'trend positive' : 'trend neutral';
        }
        if (statEnrollmentsTrend) {
            statEnrollmentsTrend.textContent = totalEnrollments > 0 ? `${totalEnrollments} étudiant(s)` : 'Aucune inscription';
            statEnrollmentsTrend.className = totalEnrollments > 0 ? 'trend positive' : 'trend neutral';
        }
        if (statCompletionTrend) {
            if (totalStudentsWithProgress === 0) {
                statCompletionTrend.textContent = totalEnrollments > 0 ? '→ En attente de progression' : '= Aucun étudiant inscrit';
            } else {
                statCompletionTrend.textContent = completionRate > 50 ? `↑ ${totalCompletions}/${totalStudentsWithProgress} terminés` : `→ ${totalCompletions}/${totalStudentsWithProgress} terminés`;
            }
            statCompletionTrend.className = completionRate > 50 ? 'trend positive' : 'trend neutral';
        }
        if (statRatingTrend) {
            statRatingTrend.textContent = ratingsCount > 0 ? `${ratingsCount} avis` : 'Pas encore d\'avis';
            statRatingTrend.className = averageRating >= 4 ? 'trend positive' : 'trend neutral';
        }
        
        // 5. Charger le graphique des inscriptions par cours
        renderEnrollmentsChart(courses);
        
        // 6. Charger les avis récents
        await loadRecentReviews(courseIds);
        
        console.log('Statistiques chargées:', {
            totalViews,
            totalEnrollments,
            completionRate,
            averageRating,
            coursesCount: courses.length
        });
        
    } catch (error) {
        console.error('Erreur chargement statistiques:', error);
    }
}

// Afficher le graphique des inscriptions par cours
function renderEnrollmentsChart(courses) {
    const container = document.getElementById('enrollmentsChart');
    if (!container) return;
    
    if (courses.length === 0) {
        container.innerHTML = `
            <div class="empty-chart">
                <p>Aucun cours pour le moment</p>
            </div>
        `;
        return;
    }
    
    // Trier les cours par nombre d'inscriptions
    const sortedCourses = courses.sort((a, b) => {
        const aCount = a.enrolledStudents?.length || a.studentsCount || 0;
        const bCount = b.enrolledStudents?.length || b.studentsCount || 0;
        return bCount - aCount;
    }).slice(0, 5); // Top 5 cours
    
    // Trouver le max pour le pourcentage
    const maxEnrollments = Math.max(...sortedCourses.map(c => c.enrolledStudents?.length || c.studentsCount || 0), 1);
    
    let html = '';
    sortedCourses.forEach(course => {
        const count = course.enrolledStudents?.length || course.studentsCount || 0;
        const percentage = (count / maxEnrollments) * 100;
        const title = course.title || 'Sans titre';
        const shortTitle = title.length > 20 ? title.substring(0, 20) + '...' : title;
        
        html += `
            <div class="bar-item">
                <span class="bar-label" title="${title}">${shortTitle}</span>
                <div class="bar-track">
                    <div class="bar-fill" style="width: ${percentage}%"></div>
                </div>
                <span class="bar-value">${count}</span>
            </div>
        `;
    });
    
    container.innerHTML = html || '<p>Aucune inscription pour le moment</p>';
}

// Charger les avis récents
async function loadRecentReviews(courseIds) {
    const container = document.getElementById('recentReviews');
    if (!container) return;
    
    try {
        if (courseIds.length === 0) {
            container.innerHTML = '<p class="no-reviews">Aucun cours disponible</p>';
            return;
        }
        
        // Récupérer les avis pour les cours du formateur
        let allReviews = [];
        
        for (let i = 0; i < courseIds.length; i += 10) {
            const batch = courseIds.slice(i, i + 10);
            try {
                const reviewsSnapshot = await db.collection('reviews')
                    .where('courseId', 'in', batch)
                    .orderBy('createdAt', 'desc')
                    .limit(5)
                    .get();
                
                reviewsSnapshot.forEach(doc => {
                    allReviews.push({ id: doc.id, ...doc.data() });
                });
            } catch (e) {
                console.log('Erreur récupération avis:', e);
            }
        }
        
        if (allReviews.length === 0) {
            container.innerHTML = '<p class="no-reviews">Aucun avis pour le moment</p>';
            return;
        }
        
        // Trier par date et prendre les 5 plus récents
        allReviews.sort((a, b) => {
            const dateA = a.createdAt?.toDate?.() || new Date(0);
            const dateB = b.createdAt?.toDate?.() || new Date(0);
            return dateB - dateA;
        });
        
        const recentReviews = allReviews.slice(0, 5);
        
        let html = '';
        recentReviews.forEach(review => {
            const stars = '⭐'.repeat(Math.min(review.rating || 5, 5));
            const authorName = review.userName || review.authorName || 'Anonyme';
            const comment = review.comment || review.text || 'Pas de commentaire';
            
            html += `
                <div class="review-item">
                    <div class="review-header">
                        <span class="reviewer">${authorName}</span>
                        <span class="review-stars">${stars}</span>
                    </div>
                    <p>"${comment}"</p>
                </div>
            `;
        });
        
        container.innerHTML = html;
        
    } catch (error) {
        console.error('Erreur chargement avis:', error);
        container.innerHTML = '<p class="no-reviews">Erreur de chargement des avis</p>';
    }
}

// Initialiser les onglets de cours
document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('.courses-tabs .tab-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.courses-tabs .tab-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            const tab = this.getAttribute('data-tab');
            renderMesCours(tab);
        });
    });
});

// Export des nouvelles fonctions
window.loadMesCours = loadMesCours;
window.loadEtudiants = loadEtudiants;
window.loadMessages = loadMessages;
window.loadStatistiques = loadStatistiques;
window.loadRevenus = loadRevenus;
window.loadParametres = loadParametres;
window.saveProfileSettings = saveProfileSettings;
window.savePaymentSettings = savePaymentSettings;
window.saveNotificationSettings = saveNotificationSettings;
window.demanderVirement = demanderVirement;
window.exportRevenus = exportRevenus;
window.renderEnrollmentsChart = renderEnrollmentsChart;
window.loadRecentReviews = loadRecentReviews;
window.editCourse = editCourse;
window.viewCourse = viewCourse;
window.filterStudentsByCourse = filterStudentsByCourse;
window.sendMessageToStudent = sendMessageToStudent;
window.openNewMessageModal = openNewMessageModal;
window.closeNewMessageModal = closeNewMessageModal;
window.sendNewMessage = sendNewMessage;
window.openMessage = openMessage;
window.closeReadMessageModal = closeReadMessageModal;
window.replyToMessage = replyToMessage;
window.deleteMessage = deleteMessage;
window.loadUnreadMessagesCount = loadUnreadMessagesCount;
window.switchMessageTab = switchMessageTab;
window.displayMessages = displayMessages;
window.showMessageNotification = showMessageNotification;
window.loadStudentsForMessage = loadStudentsForMessage;
