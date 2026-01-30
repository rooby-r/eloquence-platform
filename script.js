// ============================================
// HELPER - Safe localStorage (pour eviter NS_ERROR_FILE_CORRUPTED)
// ============================================

function safeLocalStorage() {
    try {
        localStorage.setItem('test', 'test');
        localStorage.removeItem('test');
        return true;
    } catch (e) {
        console.error('localStorage non disponible:', e);
        return false;
    }
}

function safeSetItem(key, value) {
    try {
        localStorage.setItem(key, value);
        return true;
    } catch (e) {
        console.error('Erreur localStorage.setItem:', e);
        // Fallback: utiliser sessionStorage
        try {
            sessionStorage.setItem(key, value);
            return true;
        } catch (e2) {
            console.error('sessionStorage aussi en erreur:', e2);
            return false;
        }
    }
}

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

// ============================================
// EFFET TYPING
// ============================================

function initTypingEffect() {
    var typingElement = document.querySelector('.typing-text');
    if (!typingElement) return;

    var originalText = "Ecole de Communication Moderne";
    var charIndex = 0;
    var isDeleting = false;
    
    typingElement.textContent = '';
    
    function type() {
        typingElement.textContent = originalText.substring(0, charIndex);
        
        if (!isDeleting) {
            if (charIndex < originalText.length) {
                charIndex++;
                setTimeout(type, 80);
            } else {
                setTimeout(function() {
                    isDeleting = true;
                    type();
                }, 1500);
            }
        } else {
            if (charIndex > 0) {
                charIndex--;
                setTimeout(type, 50);
            } else {
                setTimeout(function() {
                    isDeleting = false;
                    type();
                }, 500);
            }
        }
    }
    
    type();
}

// ============================================
// SCROLL
// ============================================

function scrollToBottom() {
    var aboutSection = document.getElementById('about');
    if (aboutSection) {
        aboutSection.scrollIntoView({ behavior: 'smooth' });
    }
}

// ============================================
// NOTIFICATIONS
// ============================================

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

// ============================================
// LOGIN MODAL
// ============================================

function openLoginModal() {
    var modal = document.getElementById('loginModal');
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeLoginModal() {
    var modal = document.getElementById('loginModal');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}

async function handleLoginSubmit(e) {
    e.preventDefault();
    var email = document.getElementById('loginEmail').value;
    var password = document.getElementById('loginPassword').value;
    
    console.log('=== DEBUT CONNEXION ===');
    console.log('Email:', email);
    
    // Bouton de soumission
    var submitBtn = e.target.querySelector('button[type="submit"]');
    var originalText = submitBtn ? submitBtn.textContent : '';
    
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Connexion...';
    }
    
    // Verifier si Firebase est disponible
    if (typeof signInWithEmail === 'function') {
        // Afficher un indicateur de chargement
        showNotification('Connexion en cours...', 'info');
        
        // Timeout de sécurité (15 secondes)
        const timeoutId = setTimeout(function() {
            console.error('Timeout connexion');
            showNotification('La connexion prend trop de temps. Vérifiez votre connexion internet.', 'error');
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        }, 15000);
        
        // Utiliser Firebase Auth
        try {
            const result = await signInWithEmail(email, password);
            clearTimeout(timeoutId);
            
            console.log('Resultat connexion:', result);
            console.log('Role recu:', result.role);
            console.log('UserData:', result.userData);
            
            if (result.success) {
                const user = result.user;
                const userRole = result.role || 'student';
                var userName = user.displayName || email.split('@')[0];
                
                console.log('=== ROLE FINAL ===');
                console.log('userRole:', userRole);
                
                // Definir localStorage AVANT tout (avec gestion d'erreur)
                console.log('Definition localStorage...');
                safeSetItem('userName', userName);
                safeSetItem('userEmail', user.email);
                safeSetItem('userUid', user.uid);
                safeSetItem('isLoggedIn', 'true');
                safeSetItem('userRole', userRole);
                
                // Verifier que c'est bien defini
                console.log('Verification localStorage:');
                console.log('- isLoggedIn:', safeGetItem('isLoggedIn'));
                console.log('- userName:', safeGetItem('userName'));
                console.log('- userRole:', userRole);
                
                showNotification('Bienvenue ' + userName + '!', 'success');
                document.getElementById('loginForm').reset();
                closeLoginModal();
                
                // Redirection selon le rôle
                var redirectUrl = '/dashboard.html';
                if (userRole === 'admin') {
                    redirectUrl = '/dashboard-admin.html';
                } else if (userRole === 'formateur' || userRole === 'instructor') {
                    redirectUrl = '/dashboard-formateur.html';
                }
                
                console.log('=== REDIRECTION ===');;
                console.log('userRole:', userRole);
                console.log('redirectUrl:', redirectUrl);
                
                console.log('Redirection vers ' + redirectUrl + ' dans 500ms...');
                setTimeout(function() {
                    console.log('Redirection maintenant!');
                    window.location.href = redirectUrl;
                }, 500);
            } else {
                console.error('Echec connexion:', result);
                showNotification(result.message || 'Erreur de connexion', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = originalText;
                }
            }
        } catch (error) {
            clearTimeout(timeoutId);
            console.error('Exception connexion:', error);
            showNotification('Erreur: ' + error.message, 'error');
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        }
    } else {
        console.log('Firebase non disponible, mode local');
        // Mode local sans Firebase
        var name = email.split('@')[0];
        safeSetItem('userName', name);
        safeSetItem('userEmail', email);
        safeSetItem('isLoggedIn', 'true');
        
        console.log('localStorage defini (mode local):', safeGetItem('isLoggedIn'));
        
        showNotification('Connexion reussie!', 'success');
        document.getElementById('loginForm').reset();
        closeLoginModal();
        
        setTimeout(function() {
            window.location.href = '/dashboard.html';
        }, 500);
    }
}

// ============================================
// GOOGLE LOGIN
// ============================================

async function handleGoogleLogin(e) {
    if (e) e.preventDefault();
    console.log('Tentative de connexion Google...');
    
    // Trouver le bouton cliqué (login ou signup)
    var googleBtn = e ? e.target.closest('button') : null;
    if (!googleBtn) {
        googleBtn = document.getElementById('googleLoginBtn') || document.getElementById('googleSignupBtn');
    }
    var originalHTML = googleBtn ? googleBtn.innerHTML : '';
    
    if (googleBtn) {
        googleBtn.disabled = true;
        googleBtn.innerHTML = '<span style="display: inline-block; width: 20px; height: 20px; border: 2px solid #ddd; border-top-color: #5d5033; border-radius: 50%; animation: spin 0.8s linear infinite;"></span> Connexion...';
    }
    
    if (typeof signInWithGoogle === 'function') {
        try {
            const result = await signInWithGoogle();
            
            if (result.success) {
                const user = result.user;
                const userRole = result.role || 'student';
                var userName = user.displayName || user.email.split('@')[0];
                
                // Définir localStorage
                safeSetItem('userName', userName);
                safeSetItem('userEmail', user.email);
                safeSetItem('userUid', user.uid);
                safeSetItem('isLoggedIn', 'true');
                safeSetItem('userRole', userRole);
                
                showNotification('Bienvenue ' + userName + '!', 'success');
                closeLoginModal();
                if (typeof closeSignupModal === 'function') closeSignupModal();
                
                // Redirection selon le rôle
                var redirectUrl = '/dashboard.html';
                if (userRole === 'admin') {
                    redirectUrl = '/dashboard-admin.html';
                } else if (userRole === 'formateur' || userRole === 'instructor') {
                    redirectUrl = '/dashboard-formateur.html';
                }
                
                setTimeout(function() {
                    window.location.href = redirectUrl;
                }, 500);
            } else {
                showNotification(result.message || 'Erreur de connexion Google', 'error');
                if (googleBtn) {
                    googleBtn.disabled = false;
                    googleBtn.innerHTML = originalHTML;
                }
            }
        } catch (error) {
            console.error('Exception Google login:', error);
            showNotification('Erreur: ' + error.message, 'error');
            if (googleBtn) {
                googleBtn.disabled = false;
                googleBtn.innerHTML = originalHTML;
            }
        }
    } else {
        console.error('signInWithGoogle non disponible');
        showNotification('Service Google non disponible. Veuillez réessayer.', 'error');
        if (googleBtn) {
            googleBtn.disabled = false;
            googleBtn.innerHTML = originalHTML;
        }
    }
}

// Exposer la fonction globalement pour onclick
window.handleGoogleLogin = handleGoogleLogin;

// ============================================
// SIGNUP MODAL
// ============================================

function openSignupModal() {
    closeLoginModal();
    var modal = document.getElementById('signupModal');
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeSignupModal() {
    var modal = document.getElementById('signupModal');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}

async function handleSignupSubmit(e) {
    e.preventDefault();
    var name = document.getElementById('signupName').value;
    var email = document.getElementById('signupEmail').value;
    var password = document.getElementById('signupPassword').value;
    var confirmPassword = document.getElementById('signupConfirmPassword').value;
    
    if (password !== confirmPassword) {
        showNotification('Les mots de passe ne correspondent pas', 'error');
        return;
    }
    
    if (password.length < 6) {
        showNotification('Le mot de passe doit contenir au moins 6 caracteres', 'error');
        return;
    }
    
    // Verifier si Firebase est disponible
    if (typeof signUpWithEmail === 'function') {
        // Afficher un indicateur de chargement
        showNotification('Creation du compte...', 'info');
        
        // Utiliser Firebase Auth
        try {
            const result = await signUpWithEmail(name, email, password);
            
            if (result.success) {
                const user = result.user;
                localStorage.setItem('userName', user.displayName || name);
                localStorage.setItem('userEmail', user.email);
                localStorage.setItem('userUid', user.uid);
                localStorage.setItem('isLoggedIn', 'true');
                
                showNotification('Compte cree avec succes! Bienvenue ' + name + '!', 'success');
                document.getElementById('signupForm').reset();
                closeSignupModal();
                
                // Rediriger vers le dashboard immediatement
                window.location.href = '/dashboard.html';
            } else {
                showNotification(result.message, 'error');
            }
        } catch (error) {
            showNotification('Erreur lors de la creation du compte: ' + error.message, 'error');
        }
    } else {
        // Mode local sans Firebase
        localStorage.setItem('userName', name);
        localStorage.setItem('userEmail', email);
        localStorage.setItem('isLoggedIn', 'true');
        
        showNotification('Compte cree! Bienvenue ' + name + '!', 'success');
        document.getElementById('signupForm').reset();
        closeSignupModal();
        
        window.location.href = '/dashboard.html';
    }
}

// ============================================
// CHECK AUTH STATE AND UPDATE UI
// ============================================

function updateAuthUI() {
    const authBtnContainer = document.getElementById('authBtnContainer');
    if (!authBtnContainer) return;
    
    const isLoggedIn = safeGetItem('isLoggedIn') === 'true';
    const userRole = safeGetItem('userRole');
    const userName = safeGetItem('userName');
    
    if (isLoggedIn) {
        // Déterminer l'URL du tableau de bord
        let dashboardUrl = '/dashboard.html';
        if (userRole === 'admin') {
            dashboardUrl = '/dashboard-admin.html';
        } else if (userRole === 'formateur' || userRole === 'instructor') {
            dashboardUrl = '/dashboard-formateur.html';
        }
        
        // Remplacer le bouton par un lien vers le tableau de bord
        authBtnContainer.innerHTML = `
            <a href="${dashboardUrl}" class="login-btn" style="text-decoration: none; display: flex; align-items: center; gap: 8px;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                </svg>
                Mon Espace
            </a>
        `;
    } else {
        // Afficher le bouton de connexion
        authBtnContainer.innerHTML = `<button id="loginBtn" class="login-btn">Se connecter</button>`;
        
        // Réattacher l'événement au bouton
        const loginBtn = document.getElementById('loginBtn');
        if (loginBtn) {
            loginBtn.addEventListener('click', function(e) {
                e.preventDefault();
                openLoginModal();
            });
        }
    }
}

// ============================================
// INITIALISATION
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    // Vérifier l'état de connexion et mettre à jour l'UI
    updateAuthUI();
    
    // Typing effect
    initTypingEffect();
    
    // Scroll button
    var scrollDownBtn = document.getElementById('scrollDownBtn');
    if (scrollDownBtn) {
        scrollDownBtn.addEventListener('click', scrollToBottom);
    }
    
    // Login button
    var loginBtn = document.getElementById('loginBtn');
    if (loginBtn) {
        loginBtn.addEventListener('click', function(e) {
            e.preventDefault();
            openLoginModal();
        });
    }
    
    // Close login modal
    var closeBtn = document.querySelector('.close');
    if (closeBtn) {
        closeBtn.addEventListener('click', closeLoginModal);
    }
    
    // Click outside login modal
    var loginModal = document.getElementById('loginModal');
    if (loginModal) {
        loginModal.addEventListener('click', function(e) {
            if (e.target === loginModal) {
                closeLoginModal();
            }
        });
    }
    
    // Login form submit
    var loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLoginSubmit);
    }
    
    // Google Login button - Géré dans index.html pour éviter les doublons
    // Ne pas ajouter d'addEventListener ici
    
    // Link to signup
    var linkSignup = document.querySelector('.link-signup');
    if (linkSignup) {
        linkSignup.addEventListener('click', function(e) {
            e.preventDefault();
            openSignupModal();
        });
    }
    
    // Close signup modal
    var closeSignupBtn = document.querySelector('.close-signup');
    if (closeSignupBtn) {
        closeSignupBtn.addEventListener('click', closeSignupModal);
    }
    
    // Click outside signup modal
    var signupModal = document.getElementById('signupModal');
    if (signupModal) {
        signupModal.addEventListener('click', function(e) {
            if (e.target === signupModal) {
                closeSignupModal();
            }
        });
    }
    
    // Signup form submit
    var signupForm = document.getElementById('signupForm');
    if (signupForm) {
        signupForm.addEventListener('submit', handleSignupSubmit);
    }
    
    // Google Signup button - Géré dans index.html pour éviter les doublons
    // Ne pas ajouter d'addEventListener ici
    
    // Link to login
    var linkLogin = document.querySelector('.link-login');
    if (linkLogin) {
        linkLogin.addEventListener('click', function(e) {
            e.preventDefault();
            closeSignupModal();
            openLoginModal();
        });
    }
    
    console.log('Eloquence site loaded!');
});
// ============================================
// LOGO REDIRECT TO DASHBOARD
// ============================================

function redirectToDashboard() {
    const isLoggedIn = safeGetItem('isLoggedIn') === 'true';
    
    if (!isLoggedIn) {
        // Utilisateur non connecté - rediriger vers l'accueil
        window.location.href = '/';
        return;
    }
    
    const userRole = safeGetItem('userRole');
    
    if (userRole === 'admin') {
        window.location.href = '/dashboard-admin.html';
    } else if (userRole === 'formateur' || userRole === 'instructor') {
        window.location.href = '/dashboard-formateur.html';
    } else {
        window.location.href = '/dashboard.html';
    }
}