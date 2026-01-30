// ============================================
// DASHBOARD E-LEARNING - DONNEES REELLES
// ============================================

var authChecked = false;
var currentUser = null;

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

document.addEventListener('DOMContentLoaded', function() {
    console.log('=== DASHBOARD DEMARRE ===');
    
    // Verifier l'authentification
    checkAuthentication();
    
    // Navigation sidebar
    initNavigation();
    
    // Sidebar toggle mobile
    initSidebarToggle();
    
    // Logout
    initLogout();
    
    // Save settings
    initSaveSettings();
});

// ============================================
// SIDEBAR TOGGLE MOBILE
// ============================================

function initSidebarToggle() {
    const menuToggle = document.getElementById('menuToggle');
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
// AUTHENTIFICATION
// ============================================

function checkAuthentication() {
    console.log('Checking authentication...');
    
    // Utiliser Firebase pour l'authentification même en mode file://
    if (typeof firebase !== 'undefined' && firebase.auth) {
        firebase.auth().onAuthStateChanged(function(user) {
            if (user) {
                currentUser = user;
                authChecked = true;
                console.log('Utilisateur Firebase connecte:', user.uid, user.displayName);
                loadAllDataFromFirebase(user);
            } else {
                // Mode file:// sans connexion - charger localStorage
                if (window.location.protocol === 'file:') {
                    console.log('Mode fichier local - pas de redirection');
                    authChecked = true;
                    loadDataFromLocalStorage();
                } else {
                    console.log('Pas connecte via Firebase, redirection...');
                    window.location.replace('/');
                }
            }
        });
    } else {
        // Firebase non disponible - mode test
        console.log('Firebase non disponible, chargement local');
        authChecked = true;
        loadDataFromLocalStorage();
    }
}

// ============================================
// CHARGEMENT DONNEES FIREBASE
// ============================================

async function loadAllDataFromFirebase(user) {
    try {
        showLoadingState(true);
        
        const userResult = await getUserData(user.uid);
        
        if (userResult.success) {
            const userData = userResult.data;
            console.log('=== DONNÉES UTILISATEUR ===');
            console.log('userData:', userData);
            console.log('role:', userData.role);
            console.log('typeof role:', typeof userData.role);
            
            // Rediriger les admins/formateurs IMMÉDIATEMENT vers leur dashboard respectif
            const userRole = userData.role || 'student';
            console.log('userRole après check:', userRole);
            
            if (userRole === 'admin') {
                console.log('>>> REDIRECTION VERS ADMIN');
                window.location.replace('/dashboard-admin.html');
                return;
            } else if (userRole === 'formateur') {
                console.log('>>> REDIRECTION VERS FORMATEUR');
                window.location.replace('/dashboard-formateur.html');
                return;
            }
            
            console.log('>>> RESTE SUR DASHBOARD ETUDIANT');
            
            // Backup localStorage (seulement pour les étudiants)
            safeSetItem('userName', userData.name || user.displayName || 'Utilisateur');
            safeSetItem('userEmail', userData.email || user.email);
            safeSetItem('userUid', user.uid);
            safeSetItem('userRole', userData.role || 'student');
            
            updateUserInterface(userData.name, userData.email, userRole);
            const userCourses = await loadUserCoursesFromFirebase(user.uid, userData);
            await loadEventsFromFirebase();
            await loadRecommendedCourses(userData);
            await loadMessagesFromFirebase(user.uid);
            await loadFilieres();
            updateStats(userData, userCourses);
            updateProgressSection(userData, userCourses);
            renderCertificates(userData, userCourses);
            
            // Initialize notifications
            initNotifications();
            
        } else {
            console.log('Initialisation donnees utilisateur...');
            await initializeUserData(user);
        }
        
        showLoadingState(false);
        
    } catch (error) {
        console.error('Erreur chargement Firebase:', error);
        loadDataFromLocalStorage();
        showLoadingState(false);
    }
}

async function initializeUserData(user) {
    try {
        await db.collection('users').doc(user.uid).set({
            name: user.displayName || 'Utilisateur',
            email: user.email,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            role: 'student',
            courses: [],
            progress: {},
            points: 0,
            totalHoursThisWeek: 0,
            completionRate: 0
        }, { merge: true });
        
        await loadAllDataFromFirebase(user);
    } catch (error) {
        console.error('Erreur initialisation:', error);
    }
}

// ============================================
// CHARGER COURS UTILISATEUR
// ============================================

async function loadUserCoursesFromFirebase(uid, userData) {
    try {
        const result = await getUserCourses(uid);
        
        if (result.success && result.data.length > 0) {
            console.log('Cours charges:', result.data);
            renderCourses(result.data, userData?.progress || {});
            // Aussi remplir la section "Mes Cours"
            renderMyCoursesGrid(result.data, userData?.progress || {});
            return result.data; // Retourner les cours
        } else {
            console.log('Aucun cours inscrit');
            renderEmptyCourses();
            return [];
        }
    } catch (error) {
        console.error('Erreur chargement cours:', error);
        renderEmptyCourses();
        return [];
    }
}

function renderCourses(courses, progressData) {
    const container = document.getElementById('coursesProgressList') || document.querySelector('.course-progress-list');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (!courses || courses.length === 0) {
        renderEmptyCourses();
        return;
    }
    
    // Couleurs de dégradé pour les différents cours
    const gradients = [
        'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
        'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
        'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
        'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
        'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)'
    ];
    
    courses.forEach(function(course, index) {
        const courseProgress = progressData[course.id] || course.userProgress || {};
        const progress = courseProgress.percentage || 0;
        
        // Déterminer le module actuel
        let currentModule = 'Module 1';
        if (course.modules && course.modules.length > 0) {
            const completedLessons = courseProgress.completedLessons?.length || 0;
            let totalLessons = 0;
            for (let i = 0; i < course.modules.length; i++) {
                const moduleLessons = course.modules[i].lessons?.length || 0;
                totalLessons += moduleLessons;
                if (completedLessons < totalLessons) {
                    currentModule = course.modules[i].title || `Module ${i + 1}`;
                    break;
                }
            }
        }
        
        const gradient = gradients[index % gradients.length];
        
        // Utiliser le titre de la filière si disponible
        const displayTitle = course.displayTitle || course.filiereTitle || course.title || 'Sans titre';
        
        const courseHTML = `
            <div class="course-progress-item" data-course-id="${course.id}">
                <div class="course-thumb" style="background: ${gradient};">
                    ${course.featuredImage ? 
                        `<img src="${course.featuredImage}" alt="${displayTitle}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;">` :
                        `<svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                        </svg>`
                    }
                </div>
                <div class="course-info">
                    <h4>${displayTitle}</h4>
                    <p>${currentModule}</p>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${progress}%"></div>
                    </div>
                    <span class="progress-text">${progress}% complete</span>
                </div>
                <button class="continue-btn" onclick="continueCourse('${course.id}')">Continuer</button>
            </div>
        `;
        
        container.innerHTML += courseHTML;
    });
}

function renderEmptyCourses() {
    const container = document.getElementById('coursesProgressList') || document.querySelector('.course-progress-list');
    if (container) {
        container.innerHTML = `
            <div class="empty-state" style="text-align:center;padding:40px;color:#6c757d;">
                <p>Vous n'êtes inscrit à aucun cours pour le moment.</p>
                <a href="/catalogue.html" class="continue-btn" style="display:inline-block;margin-top:15px;text-decoration:none;">
                    Découvrir les cours
                </a>
            </div>
        `;
    }
    
    // Vider aussi la section "Mes Cours"
    const myCoursesGrid = document.getElementById('myCoursesGrid');
    if (myCoursesGrid) {
        myCoursesGrid.innerHTML = `
            <div class="empty-state" style="text-align:center;padding:40px;color:#6c757d;grid-column:1/-1;">
                <p>Vous n'êtes inscrit à aucun cours pour le moment.</p>
                <a href="/catalogue.html" class="continue-btn" style="display:inline-block;margin-top:15px;text-decoration:none;">
                    Découvrir les cours
                </a>
            </div>
        `;
    }
}

// Fonction pour rendre les cours dans la section "Mes Cours"
function renderMyCoursesGrid(courses, progressData) {
    const container = document.getElementById('myCoursesGrid');
    if (!container) return;
    
    if (!courses || courses.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="text-align:center;padding:40px;color:#6c757d;grid-column:1/-1;">
                <p>Vous n'êtes inscrit à aucun cours pour le moment.</p>
                <a href="/catalogue.html" class="continue-btn" style="display:inline-block;margin-top:15px;text-decoration:none;">
                    Découvrir les cours
                </a>
            </div>
        `;
        return;
    }
    
    const gradients = [
        'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
        'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
        'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
        'linear-gradient(135deg, #fa709a 0%, #fee140 100%)'
    ];
    
    container.innerHTML = courses.map((course, index) => {
        const courseProgress = progressData[course.id] || course.userProgress || {};
        const progress = courseProgress.percentage || 0;
        const gradient = gradients[index % gradients.length];
        
        // Nettoyer la description
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = course.description || '';
        const cleanDescription = tempDiv.textContent || tempDiv.innerText || 'Aucune description';
        
        // Badge selon progression
        let badge = 'En cours';
        let badgeClass = '';
        if (progress === 0) {
            badge = 'Nouveau';
        } else if (progress === 100) {
            badge = 'Terminé';
            badgeClass = 'completed';
        }
        
        return `
            <div class="course-card" onclick="continueCourse('${course.id}')" style="cursor:pointer;">
                <div class="course-image" style="background: ${gradient};">
                    ${course.featuredImage ? `<img src="${course.featuredImage}" alt="${course.title}" style="width:100%;height:100%;object-fit:cover;">` : ''}
                    <span class="course-badge ${badgeClass}">${badge}</span>
                </div>
                <div class="course-content">
                    <h3>${course.title || 'Sans titre'}</h3>
                    <p>${cleanDescription.substring(0, 60)}${cleanDescription.length > 60 ? '...' : ''}</p>
                    <div class="course-footer">
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${progress}%"></div>
                        </div>
                        <span>${progress}%</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ============================================
// CHARGER COURS RECOMMANDES
// ============================================

async function loadRecommendedCourses(userData) {
    try {
        const container = document.getElementById('recommendedCoursesList');
        if (!container) return;
        
        // Récupérer tous les cours disponibles
        const result = await getCourses();
        
        if (!result.success || !result.data || result.data.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 20px; color: #666;">
                    <p>Aucun cours disponible pour le moment</p>
                </div>
            `;
            return;
        }
        
        // Filtrer les cours auxquels l'utilisateur n'est pas encore inscrit
        const userCourses = userData.courses || [];
        const userProgress = userData.progress || {};
        
        // Récupérer les cours non inscrits OU avec faible progression
        let recommendedCourses = result.data.filter(course => {
            const isEnrolled = userCourses.includes(course.id);
            const courseProgress = userProgress[course.id]?.percentage || 0;
            // Recommander si pas inscrit ou progression < 30%
            return !isEnrolled || courseProgress < 30;
        });
        
        // Si pas assez de cours non-inscrits, prendre les plus récents/populaires
        if (recommendedCourses.length === 0) {
            recommendedCourses = result.data.slice(0, 4);
        }
        
        // Limiter à 4 cours recommandés
        recommendedCourses = recommendedCourses.slice(0, 4);
        
        // Afficher les cours recommandés
        container.innerHTML = '';
        
        recommendedCourses.forEach(course => {
            const modulesCount = course.modules?.length || 0;
            const duration = course.duration || calculateCourseDuration(course);
            const thumbnail = course.featuredImage || course.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=100&h=60&fit=crop';
            
            container.innerHTML += `
                <div class="recommended-item" onclick="window.location.href='/course-learn?id=${course.id}'" style="cursor: pointer;">
                    <img src="${thumbnail}" alt="${course.title}" onerror="this.src='https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=100&h=60&fit=crop'">
                    <div class="recommended-info">
                        <h4>${course.title || 'Sans titre'}</h4>
                        <p>${course.subtitle || course.description?.substring(0, 40) + '...' || ''}</p>
                        <span class="course-meta">${modulesCount} modules - ${duration}</span>
                    </div>
                </div>
            `;
        });
        
    } catch (error) {
        console.error('Erreur chargement cours recommandés:', error);
        const container = document.getElementById('recommendedCoursesList');
        if (container) {
            container.innerHTML = `
                <div style="text-align: center; padding: 20px; color: #666;">
                    <p>Erreur lors du chargement des cours</p>
                </div>
            `;
        }
    }
}

// Calculer la durée approximative d'un cours
function calculateCourseDuration(course) {
    if (course.duration) return course.duration;
    
    const modules = course.modules || [];
    let totalLessons = 0;
    modules.forEach(m => {
        totalLessons += (m.lessons?.length || 0);
    });
    
    // Estimer ~15 min par leçon
    const hours = Math.ceil(totalLessons * 15 / 60);
    return hours > 0 ? `${hours}h` : '1h';
}

// ============================================
// CHARGER EVENEMENTS
// ============================================

async function loadEventsFromFirebase() {
    try {
        const result = await getUpcomingEvents();
        
        if (result.success && result.data.length > 0) {
            renderEvents(result.data);
        } else {
            renderDefaultEvents();
        }
    } catch (error) {
        console.error('Erreur chargement evenements:', error);
        renderDefaultEvents();
    }
}

function renderEvents(events) {
    const container = document.getElementById('eventsList') || document.querySelector('.event-list');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (events.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 20px; color: #666;">Aucun événement à venir</div>';
        return;
    }
    
    events.forEach(function(event) {
        const eventDate = event.date?.toDate ? event.date.toDate() : new Date(event.date);
        const day = eventDate.getDate();
        const month = eventDate.toLocaleDateString('fr-FR', { month: 'short' }).toUpperCase();
        
        container.innerHTML += `
            <div class="event-item">
                <div class="event-date">
                    <span class="day">${day}</span>
                    <span class="month">${month}</span>
                </div>
                <div class="event-info">
                    <h4>${event.title}</h4>
                    <p>${event.time || event.startTime + ' - ' + event.endTime}</p>
                </div>
            </div>
        `;
    });
}

function renderDefaultEvents() {
    const container = document.getElementById('eventsList') || document.querySelector('.event-list');
    if (!container) return;
    
    // Afficher un message indiquant qu'il n'y a pas d'événements dans Firebase
    container.innerHTML = '<div style="text-align: center; padding: 20px; color: #666;">Aucun événement programmé</div>';
}

// ============================================
// CHARGER MESSAGES
// ============================================

async function loadMessagesFromFirebase(uid) {
    try {
        const container = document.getElementById('messagesContainer');
        if (!container) return;
        
        const result = await getMessages(uid);
        
        if (result.success && result.data.length > 0) {
            renderMessages(result.data);
            
            // Mettre à jour le badge avec le nombre de messages non lus
            const unreadCount = result.data.filter(m => !m.read).length;
            updateMessagesBadge(unreadCount);
        } else {
            renderEmptyMessages();
            updateMessagesBadge(0);
        }
    } catch (error) {
        console.error('Erreur chargement messages:', error);
        renderEmptyMessages();
    }
}

function renderMessages(messages) {
    const container = document.getElementById('messagesContainer');
    if (!container) return;
    
    container.innerHTML = '';
    
    messages.forEach(message => {
        const isUnread = !message.read;
        const senderInitial = (message.senderName || message.sender || 'A').charAt(0).toUpperCase();
        
        // Calculer le temps relatif
        let timeAgo = '';
        if (message.createdAt) {
            const messageDate = message.createdAt.toDate ? message.createdAt.toDate() : new Date(message.createdAt);
            timeAgo = getRelativeTime(messageDate);
        } else {
            timeAgo = 'Récemment';
        }
        
        container.innerHTML += `
            <div class="message-item ${isUnread ? 'unread' : ''}" onclick="openMessage('${message.id}')" style="cursor: pointer;">
                <div class="message-avatar">${senderInitial}</div>
                <div class="message-content">
                    <div class="message-header">
                        <h4>${message.senderName || message.sender || 'Expéditeur'}</h4>
                        <span class="message-time">${timeAgo}</span>
                    </div>
                    <p>${message.content || message.message || message.body || ''}</p>
                </div>
            </div>
        `;
    });
}

function renderEmptyMessages() {
    const container = document.getElementById('messagesContainer');
    if (!container) return;
    
    container.innerHTML = `
        <div style="text-align: center; padding: 60px 20px; color: #666;">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="1.5" style="margin-bottom: 20px;">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
            <h3 style="margin-bottom: 10px; color: #333;">Aucun message</h3>
            <p>Vous n'avez pas encore reçu de messages.</p>
        </div>
    `;
}

// Mettre à jour le badge des messages
function updateMessagesBadge(count) {
    const badge = document.getElementById('messagesBadge');
    if (!badge) return;
    
    if (count > 0) {
        badge.textContent = count;
        badge.style.display = 'inline-block';
    } else {
        badge.style.display = 'none';
    }
}

// Calculer le temps relatif
function getRelativeTime(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);
    
    if (diffSec < 60) return 'À l\'instant';
    if (diffMin < 60) return `Il y a ${diffMin} min`;
    if (diffHour < 24) return `Il y a ${diffHour}h`;
    if (diffDay === 1) return 'Hier';
    if (diffDay < 7) return `Il y a ${diffDay} jours`;
    
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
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
        
        // Marquer comme lu
        if (!message.read) {
            await markMessageAsRead(messageId);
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
        const senderName = message.senderName || 'Expéditeur';
        const initials = senderName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        
        // Créer la modal de lecture
        const modal = document.createElement('div');
        modal.className = 'message-modal-overlay';
        modal.id = 'messageModal';
        modal.innerHTML = `
            <div class="message-modal">
                <div class="message-modal-header">
                    <h3>📥 Message reçu</h3>
                    <button class="message-modal-close" onclick="closeMessageModal()">&times;</button>
                </div>
                <div class="message-modal-body">
                    <div class="message-modal-sender">
                        <div class="message-modal-avatar">${initials}</div>
                        <div class="message-modal-info">
                            <div class="message-modal-name"><strong>De:</strong> ${senderName}</div>
                            <div class="message-modal-date">${formattedDate}</div>
                        </div>
                    </div>
                    <div class="message-modal-subject">
                        <strong>Sujet:</strong> ${message.subject || 'Sans objet'}
                    </div>
                    <div class="message-modal-content">
                        ${(message.content || 'Pas de contenu').replace(/\n/g, '<br>')}
                    </div>
                </div>
                <div class="message-modal-footer">
                    <button class="btn-reply" onclick="replyToMessage('${message.senderId}', '${senderName.replace(/'/g, "\\'")}', '${(message.subject || '').replace(/'/g, "\\'")}')">
                        Répondre
                    </button>
                    <button class="btn-close" onclick="closeMessageModal()">Fermer</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        
        // Fermer en cliquant sur l'overlay
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeMessageModal();
            }
        });
        
    } catch (error) {
        console.error('Erreur ouverture message:', error);
        alert('Erreur lors de l\'ouverture du message');
    }
}

// Fermer la modal de message
function closeMessageModal() {
    const modal = document.getElementById('messageModal');
    if (modal) {
        modal.remove();
    }
    // Recharger les messages
    const uid = firebase.auth().currentUser?.uid;
    if (uid) {
        loadMessagesFromFirebase(uid);
    }
}

// Répondre à un message (ouvre une modal d'envoi)
function replyToMessage(recipientId, recipientName, originalSubject) {
    closeMessageModal();
    
    // Créer modal de réponse
    const modal = document.createElement('div');
    modal.className = 'message-modal-overlay';
    modal.id = 'replyModal';
    modal.innerHTML = `
        <div class="message-modal">
            <div class="message-modal-header">
                <h3>📤 Répondre à ${recipientName}</h3>
                <button class="message-modal-close" onclick="closeReplyModal()">&times;</button>
            </div>
            <div class="message-modal-body">
                <div class="form-group">
                    <label>Sujet</label>
                    <input type="text" id="replySubject" class="form-input" value="${originalSubject.startsWith('Re:') ? originalSubject : 'Re: ' + originalSubject}">
                </div>
                <div class="form-group">
                    <label>Message</label>
                    <textarea id="replyContent" class="form-textarea" rows="5" placeholder="Écrivez votre réponse..."></textarea>
                </div>
            </div>
            <div class="message-modal-footer">
                <button class="btn-send" onclick="sendReply('${recipientId}')">Envoyer</button>
                <button class="btn-close" onclick="closeReplyModal()">Annuler</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    
    // Focus sur le textarea
    setTimeout(() => {
        document.getElementById('replyContent')?.focus();
    }, 100);
}

// Fermer modal de réponse
function closeReplyModal() {
    const modal = document.getElementById('replyModal');
    if (modal) {
        modal.remove();
    }
}

// Envoyer une réponse
async function sendReply(recipientId) {
    const subject = document.getElementById('replySubject')?.value.trim() || '';
    const content = document.getElementById('replyContent')?.value.trim() || '';
    
    if (!content) {
        alert('Veuillez écrire un message');
        return;
    }
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) return;
        
        // Récupérer le nom de l'étudiant
        const userDoc = await db.collection('users').doc(user.uid).get();
        const userName = userDoc.exists ? (userDoc.data().name || 'Étudiant') : 'Étudiant';
        
        // Créer le message
        await db.collection('messages').add({
            senderId: user.uid,
            senderName: userName,
            recipientId: recipientId,
            subject: subject,
            content: content,
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        alert('Message envoyé !');
        closeReplyModal();
        
    } catch (error) {
        console.error('Erreur envoi message:', error);
        alert('Erreur lors de l\'envoi');
    }
}

// ============================================
// METTRE A JOUR INTERFACE
// ============================================

function updateUserInterface(userName, userEmail, userRole) {
    userName = userName || 'Utilisateur';
    userRole = userRole || 'student';
    
    var welcomeName = document.getElementById('welcomeName');
    if (welcomeName) welcomeName.textContent = userName;
    
    var userNameEl = document.getElementById('userName');
    if (userNameEl) userNameEl.textContent = userName;
    
    var userAvatar = document.getElementById('userAvatar');
    if (userAvatar) {
        userAvatar.textContent = userName.charAt(0).toUpperCase();
    }
    
    // Mettre à jour le rôle affiché
    var userRoleEl = document.getElementById('userRole');
    if (userRoleEl) {
        var roleLabels = {
            'admin': 'Administrateur',
            'formateur': 'Formateur',
            'student': 'Étudiant'
        };
        userRoleEl.textContent = roleLabels[userRole] || 'Étudiant';
    }
    
    var settingsName = document.getElementById('settingsName');
    if (settingsName) settingsName.value = userName;
    
    var settingsEmail = document.getElementById('settingsEmail');
    if (settingsEmail) settingsEmail.value = userEmail || '';
}

function updateStats(userData, courses = []) {
    // Nombre de cours en cours (inscrits)
    const coursesCount = userData.courses?.length || userData.enrolledCourses?.length || courses.length || 0;
    var coursesCountEl = document.getElementById('coursesCount');
    if (coursesCountEl) coursesCountEl.textContent = coursesCount;
    
    // Heures cette semaine
    var hoursWeek = document.getElementById('hoursThisWeek');
    if (hoursWeek) hoursWeek.textContent = userData.totalHoursThisWeek || 0;
    
    // Calculer le taux de complétion moyen de tous les cours
    let totalCompletion = 0;
    let coursesWithProgress = 0;
    let totalLessonsCompleted = 0;
    let totalStudyTime = 0;
    
    if (userData.progress && typeof userData.progress === 'object') {
        Object.keys(userData.progress).forEach(courseId => {
            const courseProgress = userData.progress[courseId];
            if (courseProgress) {
                // Pourcentage de progression
                if (typeof courseProgress.percentage === 'number') {
                    totalCompletion += courseProgress.percentage;
                    coursesWithProgress++;
                }
                
                // Leçons complétées
                if (courseProgress.completedLessons && Array.isArray(courseProgress.completedLessons)) {
                    totalLessonsCompleted += courseProgress.completedLessons.length;
                }
                
                // Temps d'étude (si stocké)
                if (courseProgress.studyTime) {
                    totalStudyTime += courseProgress.studyTime;
                }
            }
        });
    }
    
    const avgCompletion = coursesWithProgress > 0 ? Math.round(totalCompletion / coursesWithProgress) : 0;
    
    var completionRate = document.getElementById('completionRate');
    if (completionRate) completionRate.textContent = avgCompletion + '%';
    
    // Mettre à jour les statistiques rapides
    // Leçons terminées
    var lessonsCompletedEl = document.getElementById('lessonsCompleted');
    if (lessonsCompletedEl) lessonsCompletedEl.textContent = totalLessonsCompleted;
    
    // Quiz réussis - calculer depuis completedQuizzes dans progress
    var quizPassedEl = document.getElementById('quizPassed');
    if (quizPassedEl) {
        let totalQuizPassed = 0;
        const progress = userData.progress || {};
        Object.keys(progress).forEach(courseId => {
            const courseProgress = progress[courseId];
            const completedQuizzes = courseProgress.completedQuizzes || [];
            totalQuizPassed += completedQuizzes.length;
        });
        quizPassedEl.textContent = totalQuizPassed;
    }
    
    // Temps d'étude (en heures) - calculer depuis les durées réelles des leçons
    var studyTimeEl = document.getElementById('studyTime');
    if (studyTimeEl) {
        let totalStudyMinutes = totalStudyTime;
        const progress = userData.progress || {};
        
        // Calculer le temps réel depuis les durées des leçons complétées
        if (courses && courses.length > 0) {
            courses.forEach(course => {
                const courseProgress = progress[course.id] || {};
                const completedLessons = courseProgress.completedLessons || [];
                
                // Parcourir les modules et leçons pour trouver les durées
                if (course.modules && Array.isArray(course.modules)) {
                    course.modules.forEach(module => {
                        if (module.lessons && Array.isArray(module.lessons)) {
                            module.lessons.forEach(lesson => {
                                if (completedLessons.includes(lesson.id)) {
                                    // Ajouter la durée de la leçon (en minutes)
                                    totalStudyMinutes += parseInt(lesson.duration) || 5;
                                }
                            });
                        }
                    });
                }
            });
        } else if (totalStudyMinutes === 0 && totalLessonsCompleted > 0) {
            // Fallback: estimation si pas de cours chargés
            totalStudyMinutes = totalLessonsCompleted * 5;
        }
        
        // Convertir en heures (arrondir à 1 décimale)
        if (totalStudyMinutes >= 60) {
            const studyHours = Math.round(totalStudyMinutes / 60 * 10) / 10;
            studyTimeEl.textContent = studyHours + 'h';
        } else if (totalStudyMinutes > 0) {
            studyTimeEl.textContent = totalStudyMinutes + 'min';
        } else {
            studyTimeEl.textContent = '0h';
        }
    }
    
    // Points XP
    var pointsXPEl = document.getElementById('pointsXP');
    if (pointsXPEl) {
        // Calculer les quiz réussis
        let totalQuizPassed = 0;
        const progress = userData.progress || {};
        Object.keys(progress).forEach(courseId => {
            const courseProgress = progress[courseId];
            const completedQuizzes = courseProgress.completedQuizzes || [];
            totalQuizPassed += completedQuizzes.length;
        });
        
        // Points = leçons complétées * 10 + quiz réussis * 20
        const points = userData.points || (totalLessonsCompleted * 10) + (totalQuizPassed * 20);
        pointsXPEl.textContent = points;
    }
}

// ============================================
// METTRE A JOUR SECTION MA PROGRESSION
// ============================================

function updateProgressSection(userData, courses) {
    const progress = userData.progress || {};
    const userCourses = courses || [];
    
    // Calculer les statistiques
    let totalLessonsCompleted = 0;
    let totalLessonsInCourses = 0;
    let totalQuizPassed = 0;
    let totalQuizInCourses = 0;
    let coursesCompleted = 0;
    let totalProgressPercent = 0;
    
    userCourses.forEach(course => {
        const courseProgress = progress[course.id] || {};
        const completedLessons = courseProgress.completedLessons || [];
        const completedQuizzes = courseProgress.completedQuizzes || [];
        
        // Compter les leçons et quiz dans ce cours
        let courseTotalLessons = 0;
        let courseQuizCount = 0;
        
        if (course.modules && Array.isArray(course.modules)) {
            course.modules.forEach(module => {
                if (module.lessons && Array.isArray(module.lessons)) {
                    courseTotalLessons += module.lessons.length;
                }
                // Compter les quiz du module
                if (module.quizzes && Array.isArray(module.quizzes)) {
                    courseQuizCount += module.quizzes.length;
                }
            });
        }
        
        totalLessonsInCourses += courseTotalLessons;
        totalLessonsCompleted += completedLessons.length;
        totalQuizInCourses += courseQuizCount;
        
        // Quiz réussis pour ce cours (depuis completedQuizzes)
        totalQuizPassed += completedQuizzes.length;
        
        // Vérifier si le cours est terminé (100%)
        const coursePercent = courseProgress.percentage || 0;
        totalProgressPercent += coursePercent;
        
        if (coursePercent >= 100) {
            coursesCompleted++;
        }
    });
    
    // Calculer la progression globale
    const globalProgress = userCourses.length > 0 
        ? Math.round(totalProgressPercent / userCourses.length) 
        : 0;
    
    // Mettre à jour le cercle de progression
    const progressCircle = document.getElementById('progressCircleFill');
    if (progressCircle) {
        progressCircle.setAttribute('stroke-dasharray', `${globalProgress}, 100`);
    }
    
    // Mettre à jour le pourcentage affiché
    const progressPercent = document.getElementById('globalProgressPercent');
    if (progressPercent) {
        progressPercent.textContent = globalProgress + '%';
    }
    
    // Message de progression
    const progressMessage = document.getElementById('progressMessage');
    if (progressMessage) {
        if (globalProgress === 0) {
            progressMessage.textContent = 'Commencez votre apprentissage!';
        } else if (globalProgress < 25) {
            progressMessage.textContent = 'Bon debut! Continuez ainsi!';
        } else if (globalProgress < 50) {
            progressMessage.textContent = 'Vous progressez bien!';
        } else if (globalProgress < 75) {
            progressMessage.textContent = 'Excellent travail!';
        } else if (globalProgress < 100) {
            progressMessage.textContent = 'Vous etes sur la bonne voie!';
        } else {
            progressMessage.textContent = 'Felicitations, objectif atteint!';
        }
    }
    
    // Cours terminés
    const coursesCompletedEl = document.getElementById('coursesCompleted');
    if (coursesCompletedEl) {
        coursesCompletedEl.textContent = `${coursesCompleted}/${userCourses.length}`;
    }
    
    // Leçons complétées
    const lessonsCompletedDetail = document.getElementById('lessonsCompletedDetail');
    if (lessonsCompletedDetail) {
        lessonsCompletedDetail.textContent = `${totalLessonsCompleted}/${totalLessonsInCourses}`;
    }
    
    // Quiz réussis
    const quizPassedDetail = document.getElementById('quizPassedDetail');
    if (quizPassedDetail) {
        // Utiliser les données stockées si disponibles
        const quizPassed = userData.quizPassed || totalQuizPassed;
        const totalQuiz = userData.totalQuiz || totalQuizInCourses || quizPassed;
        quizPassedDetail.textContent = `${quizPassed}/${totalQuiz || quizPassed}`;
    }
    
    // Certificats obtenus
    const certificatesObtained = document.getElementById('certificatesObtained');
    if (certificatesObtained) {
        // Les certificats sont délivrés pour les cours à 100%
        const certificates = userData.certificates?.length || coursesCompleted;
        certificatesObtained.textContent = certificates;
    }
}

// ============================================
// AFFICHER CERTIFICATS
// ============================================

async function renderCertificates(userData, courses) {
    const container = document.getElementById('certificatesGrid');
    if (!container) return;
    
    const uid = firebase.auth().currentUser?.uid;
    
    // Charger les certificats depuis Firebase
    let certificatesFromDB = [];
    try {
        const certResult = await getUserCertificates(uid);
        if (certResult.success) {
            certificatesFromDB = certResult.data;
            console.log('Certificats chargés:', certificatesFromDB);
        }
    } catch (error) {
        console.error('Erreur chargement certificats:', error);
    }
    
    // Si aucun certificat, afficher message
    if (certificatesFromDB.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 60px 20px; color: #666; grid-column: 1/-1;">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="1.5" style="margin-bottom: 20px;">
                    <circle cx="12" cy="8" r="7"/>
                    <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>
                </svg>
                <h3 style="margin-bottom: 10px; color: #333;">Aucun certificat</h3>
                <p>Inscrivez-vous à des cours et terminez-les pour obtenir des certificats.</p>
            </div>
        `;
        return;
    }
    
    let html = '';
    
    // Afficher tous les certificats trouvés
    certificatesFromDB.forEach(cert => {
        const certType = cert.certificationType || 'diplome';
        const certLabel = certType === 'diplome' ? 'Diplôme' : 'Certificat';
        const displayTitle = cert.courseTitle || 'Formation';
        const escapedTitle = displayTitle.replace(/'/g, "\\'");
        
        let completionDate = '';
        if (cert.issuedAt) {
            const date = cert.issuedAt.toDate ? cert.issuedAt.toDate() : new Date(cert.issuedAt);
            completionDate = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
        }
        
        const certIcon = certType === 'diplome' 
            ? `<svg width="48" height="48" viewBox="0 0 24 24" fill="#19375f">
                   <path d="M12 2L14.5 9H22L16 14L18.5 21L12 17L5.5 21L8 14L2 9H9.5L12 2Z" fill="#b4964f"/>
                   <circle cx="12" cy="12" r="5" fill="#19375f"/>
               </svg>`
            : `<svg width="48" height="48" viewBox="0 0 24 24" fill="#f4d04d">
                   <circle cx="12" cy="8" r="7"/>
                   <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" fill="#5d5033"/>
               </svg>`;
        
        const cardClass = certType === 'diplome' ? 'certificate-card diplome' : 'certificate-card';
        html += `
            <div class="${cardClass}">
                <div class="certificate-icon">
                    ${certIcon}
                </div>
                <h3>${displayTitle}</h3>
                <p>Obtenu le ${completionDate}</p>
                <p style="font-size: 11px; color: #999; margin-top: 5px;">N° ${cert.certificateNumber || 'N/A'}</p>
                <button class="download-btn" onclick="downloadCertificate('${cert.id}', '${escapedTitle}', '${cert.certificateNumber || ''}', '${certType}')">Telecharger ${certLabel}</button>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// Les fonctions downloadCertificate et generateMissingCertificate sont dans certificate-generator.js

// ============================================
// CHARGEMENT LOCAL
// ============================================

function loadDataFromLocalStorage() {
    var userName = safeGetItem('userName') || 'Utilisateur';
    var userEmail = safeGetItem('userEmail') || '';
    updateUserInterface(userName, userEmail);
    renderDefaultEvents();
}

// ============================================
// ACTIONS
// ============================================

function continueCourse(courseId) {
    window.location.href = '/course-learn.html?id=' + courseId;
}

async function initDemoData() {
    if (!currentUser) {
        showNotification('Connectez-vous d\'abord', 'error');
        return;
    }
    
    try {
        showLoadingState(true);
        showNotification('Initialisation des donnees...', 'info');
        
        const result = await initializeTestData(currentUser.uid);
        
        if (result.success) {
            showNotification('Donnees ajoutees avec succes!', 'success');
            setTimeout(function() { location.reload(); }, 1000);
        } else {
            showNotification('Erreur: ' + result.message, 'error');
        }
    } catch (error) {
        console.error('Erreur:', error);
        showNotification('Erreur lors de l\'initialisation', 'error');
    } finally {
        showLoadingState(false);
    }
}

function showLoadingState(show) {
    document.body.style.opacity = show ? '0.7' : '1';
    document.body.style.pointerEvents = show ? 'none' : 'auto';
}

// ============================================
// NAVIGATION
// ============================================

function initNavigation() {
    var navItems = document.querySelectorAll('.nav-item[data-section]');
    var sections = document.querySelectorAll('.content-section');
    
    navItems.forEach(function(item) {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            
            var sectionId = this.getAttribute('data-section');
            if (!sectionId) return;
            
            navItems.forEach(function(nav) { nav.classList.remove('active'); });
            this.classList.add('active');
            
            sections.forEach(function(section) { section.classList.remove('active'); });
            
            var targetSection = document.getElementById(sectionId);
            if (targetSection) targetSection.classList.add('active');
        });
    });
}

// ============================================
// LOGOUT
// ============================================

function initLogout() {
    var logoutBtn = document.getElementById('logoutBtn');
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            
            safeRemoveItem('userName');
            safeRemoveItem('userEmail');
            safeRemoveItem('userUid');
            safeRemoveItem('isLoggedIn');
            
            if (typeof firebase !== 'undefined' && firebase.auth) {
                firebase.auth().signOut().catch(function(err) {
                    console.error('Erreur deconnexion:', err);
                });
            }
            
            showNotification('Deconnexion reussie', 'success');
            setTimeout(function() {
                window.location.href = '/';
            }, 500);
        });
    }
}

// ============================================
// NOTIFICATIONS TOAST
// ============================================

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
// NOTIFICATION DROPDOWN SYSTEM
// ============================================

var notificationsData = [];
var notificationsUnsubscribe = null;

function initNotifications() {
    const notificationBtn = document.getElementById('notificationBtn');
    const notificationDropdown = document.getElementById('notificationDropdown');
    const markAllReadBtn = document.getElementById('markAllReadBtn');
    
    if (!notificationBtn || !notificationDropdown) {
        console.log('Notification elements not found');
        return;
    }
    
    // Toggle dropdown
    notificationBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        notificationDropdown.classList.toggle('active');
    });
    
    // Close on outside click
    document.addEventListener('click', function(e) {
        if (!notificationDropdown.contains(e.target) && !notificationBtn.contains(e.target)) {
            notificationDropdown.classList.remove('active');
        }
    });
    
    // Mark all as read
    if (markAllReadBtn) {
        markAllReadBtn.addEventListener('click', function() {
            markAllNotificationsAsRead();
        });
    }
    
    // Load notifications from Firebase
    if (currentUser) {
        loadNotifications(currentUser.uid);
    }
}

async function loadNotifications(userId) {
    if (!db) return;
    
    try {
        // Unsubscribe from previous listener
        if (notificationsUnsubscribe) {
            notificationsUnsubscribe();
        }
        
        // Real-time listener for notifications
        notificationsUnsubscribe = db.collection('notifications')
            .where('userId', '==', userId)
            .orderBy('createdAt', 'desc')
            .limit(20)
            .onSnapshot(function(snapshot) {
                notificationsData = [];
                snapshot.forEach(function(doc) {
                    notificationsData.push({
                        id: doc.id,
                        ...doc.data()
                    });
                });
                renderNotifications();
                updateNotificationBadge();
            }, function(error) {
                console.error('Error loading notifications:', error);
                // If index not created, try without orderBy
                loadNotificationsSimple(userId);
            });
            
    } catch (error) {
        console.error('Error setting up notifications listener:', error);
    }
}

async function loadNotificationsSimple(userId) {
    try {
        const snapshot = await db.collection('notifications')
            .where('userId', '==', userId)
            .get();
            
        notificationsData = [];
        snapshot.forEach(function(doc) {
            notificationsData.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        // Sort by createdAt client-side
        notificationsData.sort((a, b) => {
            const dateA = a.createdAt?.toDate?.() || new Date(0);
            const dateB = b.createdAt?.toDate?.() || new Date(0);
            return dateB - dateA;
        });
        
        renderNotifications();
        updateNotificationBadge();
    } catch (error) {
        console.error('Error loading notifications simple:', error);
    }
}

function renderNotifications() {
    const notificationList = document.getElementById('notificationList');
    if (!notificationList) return;
    
    if (notificationsData.length === 0) {
        notificationList.innerHTML = `
            <div class="notification-empty">
                <i class="fas fa-bell-slash"></i>
                <p>Aucune notification</p>
            </div>
        `;
        return;
    }
    
    let html = '';
    notificationsData.forEach(function(notification) {
        const isUnread = !notification.read;
        const timeAgo = formatTimeAgo(notification.createdAt);
        const iconClass = getNotificationIconClass(notification.type);
        const iconName = getNotificationIcon(notification.type);
        
        html += `
            <div class="notification-item ${isUnread ? 'unread' : ''}" 
                 data-id="${notification.id}"
                 onclick="handleNotificationClick('${notification.id}', '${notification.link || ''}')">
                <div class="notification-icon ${iconClass}">
                    <i class="fas ${iconName}"></i>
                </div>
                <div class="notification-content">
                    <p>${escapeHtml(notification.message)}</p>
                    <span class="notification-time">${timeAgo}</span>
                </div>
            </div>
        `;
    });
    
    notificationList.innerHTML = html;
}

function updateNotificationBadge() {
    const badge = document.getElementById('notificationBadge');
    const headerCount = document.querySelector('.notification-header span');
    
    const unreadCount = notificationsData.filter(n => !n.read).length;
    
    if (badge) {
        if (unreadCount > 0) {
            badge.textContent = unreadCount > 99 ? '99+' : unreadCount;
            badge.style.display = 'block';
            badge.classList.remove('hidden');
        } else {
            badge.style.display = 'none';
            badge.classList.add('hidden');
        }
    }
    
    if (headerCount) {
        headerCount.textContent = unreadCount > 0 ? `${unreadCount} nouvelle${unreadCount > 1 ? 's' : ''}` : 'Tout lu';
    }
}

function getNotificationIconClass(type) {
    const classes = {
        'course': 'course',
        'certificate': 'certificate',
        'message': 'message',
        'promo': 'promo',
        'system': 'system',
        'enrollment': 'course',
        'completion': 'certificate',
        'reminder': 'system'
    };
    return classes[type] || 'system';
}

function getNotificationIcon(type) {
    const icons = {
        'course': 'fa-graduation-cap',
        'certificate': 'fa-award',
        'message': 'fa-comment',
        'promo': 'fa-tag',
        'system': 'fa-info-circle',
        'enrollment': 'fa-user-plus',
        'completion': 'fa-check-circle',
        'reminder': 'fa-clock'
    };
    return icons[type] || 'fa-bell';
}

function formatTimeAgo(timestamp) {
    if (!timestamp) return 'À l\'instant';
    
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'À l\'instant';
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    if (diffDays < 7) return `Il y a ${diffDays} jour${diffDays > 1 ? 's' : ''}`;
    
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}

async function handleNotificationClick(notificationId, link) {
    // Mark as read
    await markNotificationAsRead(notificationId);
    
    // Navigate if link provided
    if (link) {
        window.location.href = link;
    }
}

async function markNotificationAsRead(notificationId) {
    if (!db) return;
    
    try {
        await db.collection('notifications').doc(notificationId).update({
            read: true,
            readAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        // Update local data
        const notification = notificationsData.find(n => n.id === notificationId);
        if (notification) {
            notification.read = true;
        }
        
        renderNotifications();
        updateNotificationBadge();
    } catch (error) {
        console.error('Error marking notification as read:', error);
    }
}

async function markAllNotificationsAsRead() {
    if (!db || !currentUser) return;
    
    try {
        const unreadNotifications = notificationsData.filter(n => !n.read);
        
        const batch = db.batch();
        unreadNotifications.forEach(function(notification) {
            const ref = db.collection('notifications').doc(notification.id);
            batch.update(ref, {
                read: true,
                readAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        });
        
        await batch.commit();
        
        // Update local data
        notificationsData.forEach(n => n.read = true);
        
        renderNotifications();
        updateNotificationBadge();
        showNotification('Toutes les notifications marquées comme lues', 'success');
    } catch (error) {
        console.error('Error marking all as read:', error);
        showNotification('Erreur lors de la mise à jour', 'error');
    }
}

// Helper function to create a notification (can be called from anywhere)
async function createNotification(userId, message, type, link) {
    if (!db) return;
    
    type = type || 'system';
    
    try {
        await db.collection('notifications').add({
            userId: userId,
            message: message,
            type: type,
            link: link || '',
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        console.log('Notification created');
    } catch (error) {
        console.error('Error creating notification:', error);
    }
}

// View all notifications - scroll to or show modal
function viewAllNotifications() {
    const dropdown = document.getElementById('notificationDropdown');
    if (dropdown) {
        dropdown.classList.remove('active');
    }
    // For now, just show a message
    showNotification('Toutes vos notifications sont affichées dans le menu', 'info');
}

// Expose function globally
window.createNotification = createNotification;
window.handleNotificationClick = handleNotificationClick;
window.viewAllNotifications = viewAllNotifications;

// ============================================
// SAVE SETTINGS
// ============================================

function initSaveSettings() {
    var saveBtn = document.querySelector('.save-btn');
    if (saveBtn) {
        saveBtn.addEventListener('click', async function() {
            var name = document.getElementById('settingsName')?.value;
            var email = document.getElementById('settingsEmail')?.value;
            
            if (name) localStorage.setItem('userName', name);
            if (email) localStorage.setItem('userEmail', email);
            
            var userUid = localStorage.getItem('userUid');
            if (userUid && typeof db !== 'undefined') {
                try {
                    await db.collection('users').doc(userUid).update({
                        name: name,
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                    showNotification('Parametres sauvegardes!', 'success');
                } catch (error) {
                    showNotification('Sauvegarde locale uniquement', 'info');
                }
            } else {
                showNotification('Parametres sauvegardes!', 'success');
            }
            
            updateUserInterface(name, email);
        });
    }
}

// ============================================
// EXPOSE GLOBAL FUNCTIONS
// ============================================

window.continueCourse = continueCourse;
window.initDemoData = initDemoData;
window.showNotification = showNotification;
window.loadFilieres = loadFilieres;

// ============================================
// FILIÈRES - CHARGEMENT ET AFFICHAGE
// ============================================

async function loadFilieres() {
    const grid = document.getElementById('filieresGrid');
    if (!grid) return;
    
    try {
        console.log('Chargement des filières...');
        const snapshot = await db.collection('filieres').get();
        
        // Filtrer les filières publiées
        const publishedFilieres = snapshot.docs
            .filter(doc => doc.data().status === 'published')
            .map(doc => ({ id: doc.id, ...doc.data() }));
        
        console.log('Filières publiées trouvées:', publishedFilieres.length);
        
        if (publishedFilieres.length === 0) {
            grid.innerHTML = `
                <div class="no-filieres">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
                    </svg>
                    <h3>Aucune filière disponible</h3>
                    <p>De nouvelles filières seront bientôt disponibles. Revenez nous voir !</p>
                </div>
            `;
            return;
        }
        
        grid.innerHTML = publishedFilieres.map(filiere => renderFiliereCard(filiere)).join('');
        
    } catch (error) {
        console.error('Erreur chargement filières:', error);
        grid.innerHTML = `
            <div class="no-filieres">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                </svg>
                <h3>Erreur de chargement</h3>
                <p>Impossible de charger les filières. Veuillez réessayer plus tard.</p>
            </div>
        `;
    }
}

function renderFiliereCard(filiere) {
    const gradient = filiere.color || 'linear-gradient(135deg, #3d6b5d 0%, #2d5a4d 100%)';
    const certType = filiere.certificationType === 'diplome' ? 'Diplôme' : 
                     filiere.certificationType === 'certificat' ? 'Certificat' : 
                     filiere.certificationType === 'attestation' ? 'Attestation' : 'Certificat';
    
    const coursesCount = filiere.courses ? filiere.courses.length : 0;
    const features = filiere.features || [];
    
    const featuresHTML = features.slice(0, 3).map(feature => `
        <li>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="20 6 9 17 4 12"/>
            </svg>
            ${escapeHtmlDashboard(feature)}
        </li>
    `).join('');
    
    return `
        <div class="filiere-card">
            <div class="filiere-card-header" style="background: ${gradient};">
                <h3>${escapeHtmlDashboard(filiere.title || 'Sans titre')}</h3>
                <span class="filiere-type">${certType}</span>
            </div>
            <div class="filiere-card-body">
                <p>${escapeHtmlDashboard(filiere.description || '')}</p>
                <div class="filiere-info">
                    <span>📚 ${coursesCount} cours</span>
                    <span>🎓 ${certType}</span>
                    ${filiere.price && filiere.price > 0 ? `<span>💰 ${filiere.price} HTG</span>` : '<span>✨ Gratuit</span>'}
                </div>
                ${featuresHTML ? `<ul class="filiere-features">${featuresHTML}</ul>` : ''}
                <a href="filiere-view.html?id=${filiere.id}" class="btn-view-filiere">
                    Voir les détails
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M5 12h14M12 5l7 7-7 7"/>
                    </svg>
                </a>
            </div>
        </div>
    `;
}

function escapeHtmlDashboard(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}