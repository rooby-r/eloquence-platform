// ============================================
// STRIPE CONFIGURATION - Eloquence Communication
// ============================================

// ============================================
// BEAUTIFUL POPUP SYSTEM
// ============================================

function showBeautifulPopup(options = {}) {
    const {
        type = 'success', // 'success', 'error', 'warning', 'info'
        title = '',
        message = '',
        buttonText = 'OK',
        onClose = null,
        autoClose = 0 // 0 = no auto close, or milliseconds
    } = options;

    // Remove any existing popup
    const existingPopup = document.getElementById('beautifulPopup');
    if (existingPopup) existingPopup.remove();

    // Icons and colors based on type
    const configs = {
        success: {
            icon: `<svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                <circle cx="40" cy="40" r="38" stroke="#10b981" stroke-width="4" fill="#ecfdf5"/>
                <path d="M24 42L34 52L56 28" stroke="#10b981" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,
            color: '#10b981',
            bgGradient: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)'
        },
        error: {
            icon: `<svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                <circle cx="40" cy="40" r="38" stroke="#ef4444" stroke-width="4" fill="#fef2f2"/>
                <path d="M28 28L52 52M52 28L28 52" stroke="#ef4444" stroke-width="5" stroke-linecap="round"/>
            </svg>`,
            color: '#ef4444',
            bgGradient: 'linear-gradient(135deg, #fef2f2 0%, #fecaca 100%)'
        },
        warning: {
            icon: `<svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                <circle cx="40" cy="40" r="38" stroke="#f59e0b" stroke-width="4" fill="#fffbeb"/>
                <path d="M40 24V44" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>
                <circle cx="40" cy="54" r="3" fill="#f59e0b"/>
            </svg>`,
            color: '#f59e0b',
            bgGradient: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)'
        },
        info: {
            icon: `<svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                <circle cx="40" cy="40" r="38" stroke="#3b82f6" stroke-width="4" fill="#eff6ff"/>
                <circle cx="40" cy="28" r="3" fill="#3b82f6"/>
                <path d="M40 38V56" stroke="#3b82f6" stroke-width="5" stroke-linecap="round"/>
            </svg>`,
            color: '#3b82f6',
            bgGradient: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)'
        }
    };

    const config = configs[type] || configs.success;

    // Create popup HTML
    const popup = document.createElement('div');
    popup.id = 'beautifulPopup';
    popup.innerHTML = `
        <div class="bp-overlay"></div>
        <div class="bp-container">
            <div class="bp-content">
                <div class="bp-icon">${config.icon}</div>
                <h2 class="bp-title">${title}</h2>
                <p class="bp-message">${message}</p>
                <button class="bp-button" style="background: ${config.color}">${buttonText}</button>
            </div>
            <div class="bp-confetti"></div>
        </div>
    `;

    // Add styles
    const style = document.createElement('style');
    style.id = 'beautifulPopupStyles';
    style.textContent = `
        #beautifulPopup {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            z-index: 999999;
            display: flex;
            align-items: center;
            justify-content: center;
            font-family: 'Poppins', 'Segoe UI', sans-serif;
        }
        #beautifulPopup .bp-overlay {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.5);
            backdrop-filter: blur(8px);
            animation: bpFadeIn 0.3s ease;
        }
        #beautifulPopup .bp-container {
            position: relative;
            background: white;
            border-radius: 24px;
            box-shadow: 0 25px 80px rgba(0, 0, 0, 0.3);
            max-width: 420px;
            width: 90%;
            overflow: hidden;
            animation: bpSlideIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        #beautifulPopup .bp-content {
            padding: 40px 30px 30px;
            text-align: center;
            background: ${config.bgGradient};
        }
        #beautifulPopup .bp-icon {
            margin-bottom: 20px;
            animation: bpBounce 0.6s ease 0.2s both;
        }
        #beautifulPopup .bp-icon svg {
            filter: drop-shadow(0 4px 12px ${config.color}40);
        }
        #beautifulPopup .bp-title {
            font-size: 24px;
            font-weight: 700;
            color: #1f2937;
            margin: 0 0 12px;
            animation: bpFadeUp 0.4s ease 0.3s both;
        }
        #beautifulPopup .bp-message {
            font-size: 16px;
            color: #4b5563;
            margin: 0 0 28px;
            line-height: 1.6;
            animation: bpFadeUp 0.4s ease 0.4s both;
        }
        #beautifulPopup .bp-button {
            padding: 14px 48px;
            font-size: 16px;
            font-weight: 600;
            color: white;
            border: none;
            border-radius: 12px;
            cursor: pointer;
            transition: all 0.3s ease;
            animation: bpFadeUp 0.4s ease 0.5s both;
            box-shadow: 0 4px 15px ${config.color}50;
        }
        #beautifulPopup .bp-button:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 25px ${config.color}60;
        }
        #beautifulPopup .bp-button:active {
            transform: translateY(0);
        }
        @keyframes bpFadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }
        @keyframes bpSlideIn {
            from { opacity: 0; transform: scale(0.8) translateY(20px); }
            to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes bpBounce {
            0% { opacity: 0; transform: scale(0); }
            50% { transform: scale(1.2); }
            100% { opacity: 1; transform: scale(1); }
        }
        @keyframes bpFadeUp {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }
        ${type === 'success' ? `
        #beautifulPopup .bp-confetti {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            overflow: hidden;
        }
        #beautifulPopup .bp-confetti::before {
            content: '🎉';
            position: absolute;
            font-size: 30px;
            animation: confetti1 1s ease-out forwards;
            left: 20%;
            top: 50%;
        }
        #beautifulPopup .bp-confetti::after {
            content: '🎊';
            position: absolute;
            font-size: 30px;
            animation: confetti2 1s ease-out forwards;
            right: 20%;
            top: 50%;
        }
        @keyframes confetti1 {
            0% { transform: translateY(0) rotate(0deg); opacity: 1; }
            100% { transform: translateY(-100px) rotate(-30deg); opacity: 0; }
        }
        @keyframes confetti2 {
            0% { transform: translateY(0) rotate(0deg); opacity: 1; }
            100% { transform: translateY(-100px) rotate(30deg); opacity: 0; }
        }` : ''}
    `;

    document.head.appendChild(style);
    document.body.appendChild(popup);

    // Close function
    const closePopup = () => {
        popup.querySelector('.bp-container').style.animation = 'bpSlideIn 0.3s ease reverse';
        popup.querySelector('.bp-overlay').style.animation = 'bpFadeIn 0.3s ease reverse';
        setTimeout(() => {
            popup.remove();
            const styleEl = document.getElementById('beautifulPopupStyles');
            if (styleEl) styleEl.remove();
            if (onClose) onClose();
        }, 300);
    };

    // Event listeners
    popup.querySelector('.bp-button').addEventListener('click', closePopup);
    popup.querySelector('.bp-overlay').addEventListener('click', closePopup);

    // Auto close
    if (autoClose > 0) {
        setTimeout(closePopup, autoClose);
    }

    return { close: closePopup };
}

// Clé publique Stripe
// Mode TEST: pk_test_...
// Mode LIVE: pk_live_...
const STRIPE_PUBLIC_KEY = 'pk_test_51SZGv9Q4lhYirWFuf7xwHMeeIS8eWyBxZo11FwiITSKpsWs01PpqiUUxlpe7omx9u0h0QJear7PY17cn96GBXirT00y3uKy3o5';

// Mode: 'live' pour production, 'test' pour développement, 'simulation' pour tests sans Stripe
const PAYMENT_MODE = 'test'; // Mode test activé avec vraies clés Stripe

// Initialiser Stripe
let stripe = null;

function initStripe() {
    if (PAYMENT_MODE === 'simulation') {
        console.log('Mode simulation - Stripe non initialisé');
        return false;
    }
    
    if (typeof Stripe !== 'undefined' && STRIPE_PUBLIC_KEY && !STRIPE_PUBLIC_KEY.includes('VOTRE_CLE')) {
        stripe = Stripe(STRIPE_PUBLIC_KEY);
        console.log('Stripe initialisé en mode:', PAYMENT_MODE);
        return true;
    } else {
        console.warn('Stripe non configuré - utilisez votre clé publique');
        return false;
    }
}

// ============================================
// CRÉER UNE SESSION DE PAIEMENT
// ============================================

async function createCheckoutSession(courseId, courseTitle, price, userId, userEmail) {
    try {
        // Vérifier que Stripe est initialisé
        if (!stripe) {
            if (!initStripe()) {
                throw new Error('Stripe non configuré. Contactez l\'administrateur.');
            }
        }

        // Afficher un loader
        showPaymentLoader(true);

        // Créer la session via Firebase Cloud Function
        const createSession = firebase.functions().httpsCallable('createStripeCheckoutSession');
        
        const result = await createSession({
            courseId: courseId,
            courseTitle: courseTitle,
            price: price, // Prix en HTG
            userId: userId,
            userEmail: userEmail,
            successUrl: window.location.origin + '/course-view.html?id=' + courseId + '&payment=success',
            cancelUrl: window.location.origin + '/course-view.html?id=' + courseId + '&payment=cancelled'
        });

        if (result.data && result.data.sessionId) {
            // Rediriger vers Stripe Checkout
            const { error } = await stripe.redirectToCheckout({
                sessionId: result.data.sessionId
            });

            if (error) {
                throw new Error(error.message);
            }
        } else if (result.data && result.data.url) {
            // Redirection directe vers l'URL
            window.location.href = result.data.url;
        } else {
            throw new Error('Erreur lors de la création de la session de paiement');
        }

    } catch (error) {
        console.error('Erreur paiement Stripe:', error);
        showPaymentLoader(false);
        throw error;
    }
}

// Afficher/masquer le loader de paiement
function showPaymentLoader(show) {
    const btn = document.getElementById('enrollBtn');
    if (btn) {
        if (show) {
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner"></span> Redirection vers le paiement...';
        } else {
            btn.disabled = false;
        }
    }
}

// ============================================
// PAIEMENT AVEC STRIPE (mode test)
// ============================================

async function processPayment(courseId, courseTitle, price, userId, userEmail) {
    try {
        // Vérifier que Stripe est initialisé
        if (!stripe) {
            initStripe();
        }
        
        if (stripe && PAYMENT_MODE === 'test') {
            // Mode TEST Stripe - utiliser le paiement par carte de test
            return await stripeTestPayment(courseId, courseTitle, price, userId, userEmail);
        } else {
            // Fallback: paiement simulé
            return await simulatedPayment(courseId, courseTitle, price, userId);
        }

    } catch (error) {
        console.error('Erreur processPayment:', error);
        return { success: false, message: error.message };
    }
}

// Paiement Stripe en mode test (avec modal de carte)
async function stripeTestPayment(courseId, courseTitle, price, userId, userEmail) {
    // Convertir HTG en USD (taux: 1 USD = 130 HTG)
    const HTG_TO_USD_RATE = 130;
    const priceInUSD = (price / HTG_TO_USD_RATE).toFixed(2);
    
    // Afficher un modal de paiement personnalisé
    const modal = document.createElement('div');
    modal.id = 'stripePaymentModal';
    modal.innerHTML = `
        <div class="payment-modal-overlay" onclick="closePaymentModal()">
            <div class="payment-modal" onclick="event.stopPropagation()">
                <button class="close-btn" onclick="closePaymentModal()">✕</button>
                <div class="payment-header">
                    <img src="https://stripe.com/img/v3/home/twitter.png" alt="Stripe" style="height:30px;">
                    <h2>Paiement sécurisé</h2>
                </div>
                <div class="payment-details">
                    <p><strong>Cours:</strong> ${courseTitle}</p>
                    <p><strong>Prix:</strong> ${price} HTG (~$${priceInUSD} USD)</p>
                </div>
                <div class="payment-form">
                    <div class="form-group">
                        <label>Numéro de carte</label>
                        <input type="text" id="cardNumber" placeholder="4242 4242 4242 4242" value="4242 4242 4242 4242" maxlength="19">
                        <small>📝 Carte de test Stripe</small>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Expiration</label>
                            <input type="text" id="cardExpiry" placeholder="MM/AA" value="12/28" maxlength="5">
                        </div>
                        <div class="form-group">
                            <label>CVC</label>
                            <input type="text" id="cardCvc" placeholder="123" value="123" maxlength="3">
                        </div>
                    </div>
                    <button class="pay-btn" onclick="confirmStripePayment('${courseId}', '${userId}', ${price})">
                        💳 Payer ${price} HTG
                    </button>
                    <p class="test-notice">🔒 Mode TEST - Aucun paiement réel ne sera effectué</p>
                </div>
            </div>
        </div>
        <style>
            .payment-modal-overlay {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0,0,0,0.7);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10000;
            }
            .payment-modal {
                background: white;
                border-radius: 16px;
                padding: 30px;
                max-width: 420px;
                width: 90%;
                position: relative;
                box-shadow: 0 20px 60px rgba(0,0,0,0.3);
            }
            .payment-modal .close-btn {
                position: absolute;
                top: 15px;
                right: 15px;
                background: none;
                border: none;
                font-size: 20px;
                cursor: pointer;
                color: #666;
            }
            .payment-header {
                text-align: center;
                margin-bottom: 20px;
            }
            .payment-header h2 {
                margin: 10px 0 0;
                color: #333;
            }
            .payment-details {
                background: #f8f9fa;
                padding: 15px;
                border-radius: 8px;
                margin-bottom: 20px;
            }
            .payment-details p {
                margin: 5px 0;
            }
            .payment-form .form-group {
                margin-bottom: 15px;
            }
            .payment-form label {
                display: block;
                margin-bottom: 5px;
                font-weight: 500;
                color: #333;
            }
            .payment-form input {
                width: 100%;
                padding: 12px;
                border: 1px solid #ddd;
                border-radius: 8px;
                font-size: 16px;
                box-sizing: border-box;
            }
            .payment-form small {
                color: #666;
                font-size: 12px;
            }
            .payment-form .form-row {
                display: flex;
                gap: 15px;
            }
            .payment-form .form-row .form-group {
                flex: 1;
            }
            .pay-btn {
                width: 100%;
                padding: 15px;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 18px;
                font-weight: 600;
                cursor: pointer;
                margin-top: 10px;
            }
            .pay-btn:hover {
                opacity: 0.9;
            }
            .test-notice {
                text-align: center;
                margin-top: 15px;
                color: #28a745;
                font-size: 13px;
            }
        </style>
    `;
    document.body.appendChild(modal);
    
    return { success: true, modalOpened: true };
}

// Fermer le modal de paiement
function closePaymentModal() {
    const modal = document.getElementById('stripePaymentModal');
    if (modal) {
        modal.remove();
    }
}

// Confirmer le paiement Stripe (test)
async function confirmStripePayment(courseId, userId, price) {
    const payBtn = document.querySelector('.pay-btn');
    if (payBtn) {
        payBtn.disabled = true;
        payBtn.innerHTML = '⏳ Traitement en cours...';
    }
    
    try {
        // Simuler un délai de traitement
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        // Enregistrer la transaction
        await recordTransaction(courseId, userId, price, 'stripe_test');
        
        // Inscrire l'utilisateur au cours (avec bypass de la vérification de prix)
        await enrollAfterPaymentDirect(userId, courseId, price);
        
        // Fermer le modal
        closePaymentModal();
        
        // Afficher succès avec beau popup
        showBeautifulPopup({
            type: 'success',
            title: 'Paiement réussi !',
            message: 'Félicitations ! Vous êtes maintenant inscrit au cours. Vous pouvez commencer votre apprentissage dès maintenant.',
            buttonText: 'Commencer le cours',
            onClose: () => location.reload()
        });
        
    } catch (error) {
        console.error('Erreur confirmation paiement:', error);
        alert('❌ Erreur: ' + error.message);
        if (payBtn) {
            payBtn.disabled = false;
            payBtn.innerHTML = '💳 Payer ' + price + ' HTG';
        }
    }
}

// Inscription directe après paiement (bypass la vérification de prix)
async function enrollAfterPaymentDirect(userId, courseId, amountPaid) {
    // Récupérer les infos du cours
    const courseDoc = await db.collection('courses').doc(courseId).get();
    const courseData = courseDoc.exists ? courseDoc.data() : {};
    
    // Récupérer les infos de l'utilisateur
    const userDoc = await db.collection('users').doc(userId).get();
    const userData = userDoc.exists ? userDoc.data() : {};
    
    // Mettre à jour le document utilisateur
    if (userDoc.exists) {
        let currentCourses = userData.courses || [];
        
        if (!Array.isArray(currentCourses)) {
            currentCourses = [];
        }
        
        if (!currentCourses.includes(courseId)) {
            currentCourses.push(courseId);
        }
        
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

    // Incrémenter le compteur d'étudiants
    await db.collection('courses').doc(courseId).update({
        studentsCount: firebase.firestore.FieldValue.increment(1)
    });
    
    // Créer l'enrollment avec toutes les infos nécessaires
    await db.collection('enrollments').add({
        courseId: courseId,
        courseTitle: courseData.title || 'Cours',
        userId: userId,
        userName: userData.name || userData.displayName || '',
        userEmail: userData.email || '',
        orderId: `ORD-${Date.now()}`,
        price: amountPaid,
        paymentAmount: amountPaid,
        originalPrice: courseData.price || amountPaid,
        enrolledAt: firebase.firestore.FieldValue.serverTimestamp(),
        status: 'active',
        paymentStatus: 'paid',
        paymentMethod: 'stripe'
    });
    
    // Créer une notification pour l'utilisateur
    await db.collection('notifications').add({
        userId: userId,
        message: `Félicitations ! Vous êtes inscrit au cours "${courseData.title || 'Nouveau cours'}"`,
        type: 'enrollment',
        link: `course-learn.html?id=${courseId}`,
        read: false,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    console.log('Inscription après paiement réussie');
}

// Paiement simulé (fallback)
async function simulatedPayment(courseId, courseTitle, price, userId) {
    const confirmed = confirm(
        `💳 Paiement TEST pour "${courseTitle}"\n\n` +
        `Montant: ${price} HTG\n\n` +
        `Voulez-vous simuler un paiement réussi?`
    );

    if (confirmed) {
        await recordTransaction(courseId, userId, price, 'simulated');
        await enrollAfterPaymentDirect(userId, courseId, price);
        
        showBeautifulPopup({
            type: 'success',
            title: 'Paiement réussi !',
            message: 'Félicitations ! Vous êtes maintenant inscrit au cours. Commencez votre apprentissage dès maintenant !',
            buttonText: 'Commencer',
            onClose: () => location.reload()
        });
        
        return { success: true, message: 'Paiement simulé réussi' };
    } else {
        return { success: false, message: 'Paiement annulé' };
    }
}

// ============================================
// ENREGISTRER LA TRANSACTION
// ============================================

async function recordTransaction(courseId, userId, amount, paymentMethod, stripeSessionId = null) {
    try {
        const transactionData = {
            courseId: courseId,
            userId: userId,
            amount: amount,
            currency: 'HTG',
            paymentMethod: paymentMethod, // 'stripe' or 'simulated'
            stripeSessionId: stripeSessionId,
            status: 'completed',
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        const docRef = await db.collection('transactions').add(transactionData);
        console.log('Transaction enregistrée:', docRef.id);
        return docRef.id;

    } catch (error) {
        console.error('Erreur enregistrement transaction:', error);
        throw error;
    }
}

// ============================================
// INSCRIRE APRÈS PAIEMENT
// ============================================

async function enrollAfterPayment(userId, courseId, amountPaid) {
    try {
        // Récupérer les infos du cours
        const courseDoc = await db.collection('courses').doc(courseId).get();
        const courseData = courseDoc.exists ? courseDoc.data() : {};
        
        // Récupérer les infos de l'utilisateur
        const userDoc = await db.collection('users').doc(userId).get();
        const userData = userDoc.exists ? userDoc.data() : {};

        // Ajouter à la collection enrollments avec toutes les infos
        await db.collection('enrollments').add({
            courseId: courseId,
            courseTitle: courseData.title || 'Cours',
            userId: userId,
            userName: userData.name || userData.displayName || '',
            userEmail: userData.email || '',
            orderId: `ORD-${Date.now()}`,
            price: amountPaid,
            paymentAmount: amountPaid,
            originalPrice: courseData.price || amountPaid,
            enrolledAt: firebase.firestore.FieldValue.serverTimestamp(),
            status: 'active',
            paymentStatus: 'paid',
            paymentMethod: 'stripe',
            progress: 0
        });

        // Mettre à jour le document utilisateur
        if (userDoc.exists) {
            let currentCourses = userData.courses || [];
            
            if (!Array.isArray(currentCourses)) {
                currentCourses = [];
            } else {
                currentCourses = currentCourses.filter(c => typeof c === 'string');
            }
            
            if (!currentCourses.includes(courseId)) {
                currentCourses.push(courseId);
            }
            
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

        // Incrémenter le compteur d'étudiants
        await db.collection('courses').doc(courseId).update({
            studentsCount: firebase.firestore.FieldValue.increment(1)
        });

        // Notifier le formateur
        if (courseDoc.exists) {
            const formateurId = courseData.formateurId;
            
            if (formateurId) {
                // Envoyer une notification au formateur
                await db.collection('messages').add({
                    senderId: 'system',
                    senderName: 'Système Eloquence',
                    recipientId: formateurId,
                    subject: '🎉 Nouvelle inscription payante!',
                    content: `Un nouvel étudiant s'est inscrit à votre cours "${courseData.title}" pour ${amountPaid} HTG.`,
                    read: false,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                // Créer aussi une notification dans la collection notifications
                await db.collection('notifications').add({
                    userId: formateurId,
                    type: 'enrollment',
                    title: 'Nouvelle inscription!',
                    message: `Un étudiant s'est inscrit à "${courseData.title}" - ${amountPaid} HTG`,
                    link: '',
                    read: false,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
        }
        
        // Notification pour l'étudiant
        await db.collection('notifications').add({
            userId: userId,
            type: 'enrollment',
            message: `Félicitations ! Vous êtes inscrit au cours "${courseData.title}"`,
            link: `course-learn.html?id=${courseId}`,
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        console.log('Inscription après paiement réussie');
        return { success: true };

    } catch (error) {
        console.error('Erreur inscription après paiement:', error);
        throw error;
    }
}

// ============================================
// VÉRIFIER LE STATUT DU PAIEMENT ET FINALISER L'INSCRIPTION
// ============================================

async function checkPaymentStatus() {
    // Ne pas exécuter sur les pages de filières (elles ont leur propre gestion)
    if (window.location.pathname.includes('filiere-view')) {
        return;
    }
    
    const urlParams = new URLSearchParams(window.location.search);
    const paymentStatus = urlParams.get('payment');
    const courseId = urlParams.get('id');
    
    if (paymentStatus === 'success' && courseId) {
        try {
            // Attendre que l'utilisateur soit authentifié
            const user = firebase.auth().currentUser;
            
            if (user) {
                // Vérifier si l'utilisateur est déjà inscrit
                const userDoc = await db.collection('users').doc(user.uid).get();
                let alreadyEnrolled = false;
                
                if (userDoc.exists) {
                    const userData = userDoc.data();
                    const courses = userData.courses || [];
                    alreadyEnrolled = courses.includes(courseId);
                }
                
                if (!alreadyEnrolled) {
                    // Vérifier que c'est bien un cours (pas une filière)
                    const courseDoc = await db.collection('courses').doc(courseId).get();
                    if (!courseDoc.exists) {
                        console.log('Document non trouvé dans courses, ignoré');
                        return;
                    }
                    const courseData = courseDoc.data();
                    const price = courseData.salePrice || courseData.price || 0;
                    
                    // Inscrire l'utilisateur au cours
                    console.log('Finalisation inscription après paiement Stripe...');
                    await enrollAfterPaymentDirect(user.uid, courseId, price);
                    console.log('Inscription finalisée avec succès!');
                }
                
                // Afficher le message de succès avec beau popup
                showBeautifulPopup({
                    type: 'success',
                    title: 'Paiement réussi !',
                    message: 'Félicitations ! Vous êtes maintenant inscrit au cours. Préparez-vous à apprendre !',
                    buttonText: 'Accéder au cours',
                    onClose: () => {
                        // Nettoyer l'URL et rediriger vers le cours
                        window.history.replaceState({}, document.title, window.location.pathname + '?id=' + courseId);
                        window.location.href = '/course-learn.html?id=' + courseId;
                    }
                });
            } else {
                // Attendre l'authentification
                firebase.auth().onAuthStateChanged(async (authUser) => {
                    if (authUser) {
                        // Réappeler checkPaymentStatus une fois authentifié
                        await checkPaymentStatus();
                    }
                });
            }
        } catch (error) {
            console.error('Erreur finalisation paiement:', error);
            showBeautifulPopup({
                type: 'warning',
                title: 'Attention',
                message: 'Le paiement a été reçu mais une erreur est survenue. Veuillez contacter le support.',
                buttonText: 'Compris'
            });
        }
    } else if (paymentStatus === 'cancelled') {
        showBeautifulPopup({
            type: 'info',
            title: 'Paiement annulé',
            message: 'Votre paiement a été annulé. Vous pouvez réessayer quand vous le souhaitez.',
            buttonText: 'OK',
            onClose: () => {
                window.history.replaceState({}, document.title, window.location.pathname + '?id=' + courseId);
            }
        });
    }
}

// ============================================
// BOUTON DE PAIEMENT
// ============================================

async function handlePurchase(courseId, courseTitle, price) {
    try {
        const user = firebase.auth().currentUser;
        
        if (!user) {
            alert('Veuillez vous connecter pour acheter ce cours.');
            window.location.href = '/';
            return;
        }

        // Vérifier si déjà inscrit
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (userDoc.exists) {
            const userData = userDoc.data();
            const courses = userData.courses || [];
            if (courses.includes(courseId)) {
                alert('Vous êtes déjà inscrit à ce cours!');
                return;
            }
        }

        // Afficher un loader
        const btn = document.getElementById('enrollBtn');
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner"></span> Traitement...';
        }

        // Si le prix est 0, inscription gratuite
        if (price <= 0) {
            await enrollAfterPayment(user.uid, courseId, 0);
            alert('🎉 Inscription réussie!');
            location.reload();
            return;
        }

        // Utiliser Stripe Checkout via Cloud Functions
        if (PAYMENT_MODE === 'test' || PAYMENT_MODE === 'live') {
            // Initialiser Stripe si nécessaire
            if (!stripe) {
                initStripe();
            }
            
            if (stripe) {
                // Utiliser Stripe Checkout
                await createCheckoutSession(courseId, courseTitle, price, user.uid, user.email);
                return; // La redirection Stripe se fait dans createCheckoutSession
            } else {
                throw new Error('Stripe non initialisé. Veuillez rafraîchir la page.');
            }
        } else {
            throw new Error('Mode de paiement non configuré.');
        }

    } catch (error) {
        console.error('Erreur achat:', error);
        alert('Erreur lors du paiement: ' + error.message);
    } finally {
        const btn = document.getElementById('enrollBtn');
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '🛒 Acheter ce cours';
        }
    }
}

// Initialiser au chargement
document.addEventListener('DOMContentLoaded', () => {
    initStripe();
    checkPaymentStatus();
});

// Exposer les fonctions globalement
window.handlePurchase = handlePurchase;
window.processPayment = processPayment;
window.enrollAfterPayment = enrollAfterPayment;

// ============================================
// STRIPE DIRECT PAYMENT FUNCTIONS
// ============================================

/**
 * Show loading overlay for Stripe payment
 */
function showStripeLoader(message = 'Chargement...') {
    // Remove existing loader if any
    hideStripeLoader();
    
    const loader = document.createElement('div');
    loader.id = 'stripePaymentLoader';
    loader.innerHTML = `
        <div style="
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0,0,0,0.7);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            z-index: 99999;
            backdrop-filter: blur(5px);
        ">
            <div style="
                width: 60px;
                height: 60px;
                border: 4px solid rgba(255,255,255,0.3);
                border-top-color: #fff;
                border-radius: 50%;
                animation: stripeLoaderSpin 1s linear infinite;
            "></div>
            <p style="
                color: white;
                margin-top: 20px;
                font-size: 18px;
                font-weight: 500;
            ">${message}</p>
        </div>
        <style>
            @keyframes stripeLoaderSpin {
                to { transform: rotate(360deg); }
            }
        </style>
    `;
    document.body.appendChild(loader);
}

/**
 * Hide loading overlay
 */
function hideStripeLoader() {
    const loader = document.getElementById('stripePaymentLoader');
    if (loader) loader.remove();
}

/**
 * Process Stripe payment for a course
 */
async function processStripeCourse(paymentData) {
    // Show immediate loading state
    showStripeLoader('Redirection vers le paiement...');
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            hideStripeLoader();
            throw new Error('Non connecté');
        }
        
        const HTG_TO_USD_RATE = 130;
        const priceInCents = Math.round((paymentData.price / HTG_TO_USD_RATE) * 100);
        
        const functions = firebase.functions();
        const createCheckoutSession = functions.httpsCallable('createStripeCheckoutSession');
        
        const result = await createCheckoutSession({
            type: 'course',
            courseId: paymentData.courseId,
            courseTitle: paymentData.courseTitle,
            price: paymentData.price,
            priceInCents: priceInCents,
            userEmail: user.email,
            successUrl: `${window.location.origin}/course-learn.html?id=${paymentData.courseId}&payment=success`,
            cancelUrl: `${window.location.origin}/course-learn.html?id=${paymentData.courseId}&payment=cancelled`
        });
        
        if (result.data && result.data.sessionId) {
            const stripeInstance = Stripe(STRIPE_PUBLIC_KEY);
            const { error } = await stripeInstance.redirectToCheckout({
                sessionId: result.data.sessionId
            });
            if (error) throw error;
        }
    } catch (error) {
        hideStripeLoader();
        console.error('Erreur Stripe cours:', error);
        if (typeof showBeautifulPopup === 'function') {
            showBeautifulPopup({
                type: 'error',
                title: 'Erreur de paiement',
                message: error.message || 'Une erreur est survenue.',
                buttonText: 'Fermer'
            });
        } else {
            alert('Erreur de paiement: ' + (error.message || 'Une erreur est survenue.'));
        }
    }
}

/**
 * Process Stripe payment for a filiere
 */
async function processStripeFiliere(paymentData) {
    // Show immediate loading state
    showStripeLoader('Redirection vers le paiement...');
    
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            hideStripeLoader();
            throw new Error('Non connecté');
        }
        
        const HTG_TO_USD_RATE = 130;
        const priceInCents = Math.round((paymentData.price / HTG_TO_USD_RATE) * 100);
        
        const functions = firebase.functions();
        const createCheckoutSession = functions.httpsCallable('createStripeCheckoutSession');
        
        const result = await createCheckoutSession({
            type: 'filiere',
            filiereId: paymentData.filiereId,
            filiereTitle: paymentData.filiereTitle,
            price: paymentData.price,
            priceInCents: priceInCents,
            coursesCount: paymentData.coursesCount || 0,
            userEmail: user.email,
            successUrl: `${window.location.origin}/filiere-view.html?id=${paymentData.filiereId}&payment=success&session_id={CHECKOUT_SESSION_ID}`,
            cancelUrl: `${window.location.origin}/filiere-view.html?id=${paymentData.filiereId}&payment=cancelled`
        });
        
        if (result.data && result.data.sessionId) {
            const stripeInstance = Stripe(STRIPE_PUBLIC_KEY);
            const { error } = await stripeInstance.redirectToCheckout({
                sessionId: result.data.sessionId
            });
            if (error) throw error;
        }
    } catch (error) {
        hideStripeLoader();
        console.error('Erreur Stripe filière:', error);
        if (typeof showBeautifulPopup === 'function') {
            showBeautifulPopup({
                type: 'error',
                title: 'Erreur de paiement',
                message: error.message || 'Une erreur est survenue.',
                buttonText: 'Fermer'
            });
        } else {
            alert('Erreur de paiement: ' + (error.message || 'Une erreur est survenue.'));
        }
    }
}

/**
 * Universal payment function - Redirects directly to Stripe
 */
function showPaymentMethodModal(paymentData) {
    // Redirect directly to Stripe checkout
    if (paymentData.type === 'filiere') {
        processStripeFiliere(paymentData);
    } else {
        processStripeCourse(paymentData);
    }
}

// Expose new payment functions globally
window.showPaymentMethodModal = showPaymentMethodModal;
window.processStripeCourse = processStripeCourse;
window.processStripeFiliere = processStripeFiliere;
