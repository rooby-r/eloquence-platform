// ============================================
// FIREBASE CONFIGURATION
// ============================================

const firebaseConfig = {
    apiKey: "AIzaSyCf5DIkISV8ewPObhgbAA-L6qpBEq0JqPU",
    authDomain: "eloquence-7dfc0.firebaseapp.com",
    projectId: "eloquence-7dfc0",
    storageBucket: "eloquence-7dfc0.firebasestorage.app",
    messagingSenderId: "875094206956",
    appId: "1:875094206956:web:8180db76da857822e3f8c9"
};

// Initialiser Firebase
firebase.initializeApp(firebaseConfig);

// References aux services Firebase
const auth = firebase.auth();
const db = firebase.firestore();

// Configurer la persistance de l'authentification
auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(function(error) {
    console.warn('Erreur configuration persistance:', error.message);
});

// Storage est optionnel - ne l'initialiser que si le SDK est chargé
let storage = null;
if (typeof firebase.storage === 'function') {
    storage = firebase.storage();
}

// ============================================
// FONCTIONS D'AUTHENTIFICATION
// ============================================

// Inscription avec email/password
async function signUpWithEmail(name, email, password) {
    try {
        console.log('Tentative d\'inscription pour:', email);
        
        // Creer l'utilisateur dans Firebase Auth
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;
        console.log('Utilisateur cree dans Auth:', user.uid);
        
        // Mettre a jour le profil avec le nom
        await user.updateProfile({
            displayName: name
        });
        console.log('Profil mis a jour avec le nom:', name);
        
        // Sauvegarder les donnees supplementaires dans Firestore
        try {
            await db.collection('users').doc(user.uid).set({
                name: name,
                email: email,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                role: 'student',
                courses: [],
                progress: {},
                points: 0
            });
            console.log('Document utilisateur cree dans Firestore');
        } catch (dbError) {
            console.warn('Erreur Firestore (non bloquante):', dbError);
            // Continue quand meme - l'utilisateur est cree dans Auth
        }
        
        return { success: true, user: user };
    } catch (error) {
        console.error('Erreur inscription:', error);
        console.error('Code:', error.code);
        console.error('Message:', error.message);
        return { success: false, message: getErrorMessage(error.code), details: error.message };
    }
}

// Connexion avec email/password
async function signInWithEmail(email, password) {
    console.log('signInWithEmail appelé pour:', email);
    
    try {
        // Créer une promesse avec timeout
        const signInPromise = auth.signInWithEmailAndPassword(email, password);
        const timeoutPromise = new Promise((_, reject) => {
            setTimeout(() => reject(new Error('TIMEOUT')), 10000);
        });
        
        console.log('Appel Firebase Auth...');
        const userCredential = await Promise.race([signInPromise, timeoutPromise]);
        console.log('Firebase Auth répondu!');
        
        const user = userCredential.user;
        console.log('User UID:', user.uid);
        
        // Recuperer les donnees utilisateur existantes (y compris le role)
        let userData = null;
        try {
            console.log('Récupération données Firestore...');
            const userDoc = await db.collection('users').doc(user.uid).get();
            if (userDoc.exists) {
                userData = userDoc.data();
                console.log('Donnees utilisateur recuperees:', userData);
            } else {
                console.log('Document utilisateur non trouvé, création...');
            }
        } catch (err) {
            console.log('Note: Impossible de recuperer les donnees Firestore:', err.message);
        }
        
        // Mettre a jour la derniere connexion SANS ecraser le role
        db.collection('users').doc(user.uid).set({
            name: user.displayName || email.split('@')[0],
            email: email,
            lastLogin: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true }).catch(function(err) {
            console.log('Note: Mise a jour Firestore ignoree:', err.message);
        });
        
        console.log('Connexion réussie, role:', userData ? userData.role : 'student');
        
        return { 
            success: true, 
            user: user,
            role: userData ? userData.role : 'student',
            userData: userData
        };
    } catch (error) {
        console.error('Erreur connexion:', error);
        console.error('Code erreur:', error.code);
        console.error('Message:', error.message);
        
        if (error.message === 'TIMEOUT') {
            return { success: false, message: 'La connexion a pris trop de temps. Vérifiez votre connexion internet.' };
        }
        
        return { success: false, message: getErrorMessage(error.code), details: error.message };
    }
}

// Connexion avec Google
async function signInWithGoogle() {
    console.log('signInWithGoogle appelé');
    
    try {
        const provider = new firebase.auth.GoogleAuthProvider();
        provider.setCustomParameters({
            prompt: 'select_account'
        });
        
        console.log('Ouverture popup Google...');
        const result = await auth.signInWithPopup(provider);
        const user = result.user;
        console.log('Connexion Google réussie:', user.uid);
        
        // Vérifier si l'utilisateur existe déjà dans Firestore
        let userData = null;
        let userRole = 'student';
        
        try {
            const userDoc = await db.collection('users').doc(user.uid).get();
            
            if (userDoc.exists) {
                // Utilisateur existant
                userData = userDoc.data();
                userRole = userData.role || 'student';
                console.log('Utilisateur existant, rôle:', userRole);
            } else {
                // Nouvel utilisateur - créer le document
                console.log('Nouvel utilisateur Google, création du profil...');
                await db.collection('users').doc(user.uid).set({
                    name: user.displayName || 'Utilisateur Google',
                    email: user.email,
                    photoURL: user.photoURL || null,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    role: 'student',
                    courses: [],
                    progress: {},
                    points: 0,
                    provider: 'google'
                });
                userRole = 'student';
            }
        } catch (dbError) {
            console.warn('Erreur Firestore:', dbError);
        }
        
        return { 
            success: true, 
            user: user, 
            role: userRole,
            userData: userData
        };
        
    } catch (error) {
        console.error('Erreur connexion Google:', error);
        
        if (error.code === 'auth/popup-closed-by-user') {
            return { success: false, message: 'Connexion annulée' };
        }
        if (error.code === 'auth/popup-blocked') {
            return { success: false, message: 'Le popup a été bloqué. Veuillez autoriser les popups pour ce site.' };
        }
        
        return { success: false, message: getErrorMessage(error.code) || error.message };
    }
}

// Réinitialisation du mot de passe
async function resetPassword(email) {
    try {
        if (!email || !email.trim()) {
            return { success: false, message: 'Veuillez entrer votre adresse email.' };
        }
        
        await auth.sendPasswordResetEmail(email.trim());
        return { 
            success: true, 
            message: 'Un email de réinitialisation a été envoyé à ' + email + '. Vérifiez votre boîte de réception.' 
        };
    } catch (error) {
        console.error('Erreur réinitialisation mot de passe:', error);
        
        if (error.code === 'auth/user-not-found') {
            return { success: false, message: 'Aucun compte n\'existe avec cette adresse email.' };
        }
        if (error.code === 'auth/invalid-email') {
            return { success: false, message: 'L\'adresse email n\'est pas valide.' };
        }
        
        return { success: false, message: getErrorMessage(error.code) || error.message };
    }
}

// Deconnexion
async function signOut() {
    try {
        await auth.signOut();
        localStorage.removeItem('userName');
        localStorage.removeItem('userEmail');
        localStorage.removeItem('userRole');
        localStorage.removeItem('userUid');
        localStorage.removeItem('isLoggedIn');
        return { success: true };
    } catch (error) {
        console.error('Erreur deconnexion:', error);
        return { success: false, message: error.message };
    }
}

// Recuperer les donnees utilisateur
async function getUserData(uid) {
    try {
        const doc = await db.collection('users').doc(uid).get();
        if (doc.exists) {
            return { success: true, data: doc.data() };
        } else {
            return { success: false, message: 'Utilisateur non trouve' };
        }
    } catch (error) {
        console.error('Erreur recuperation donnees:', error);
        return { success: false, message: error.message };
    }
}

// Observer les changements d'etat d'authentification
function onAuthStateChange(callback) {
    return auth.onAuthStateChanged(callback);
}

// ============================================
// FONCTIONS FIRESTORE - COURS
// ============================================

// Recuperer tous les cours
async function getCourses() {
    try {
        // Limite pour éviter timeout avec documents volumineux
        const snapshot = await db.collection('courses').limit(100).get();
        const courses = [];
        snapshot.forEach(doc => {
            courses.push({ id: doc.id, ...doc.data() });
        });
        return { success: true, data: courses };
    } catch (error) {
        console.error('Erreur recuperation cours:', error);
        return { success: false, message: error.message };
    }
}

// Récupérer un cours par son ID
async function getCourseById(courseId) {
    try {
        const doc = await db.collection('courses').doc(courseId).get();
        if (doc.exists) {
            return { success: true, data: { id: doc.id, ...doc.data() } };
        } else {
            return { success: false, message: 'Cours non trouvé' };
        }
    } catch (error) {
        console.error('Erreur récupération cours:', error);
        return { success: false, message: error.message };
    }
}

// Mettre à jour un cours existant
async function updateCourse(courseId, courseData) {
    try {
        courseData.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
        await db.collection('courses').doc(courseId).update(courseData);
        console.log('Cours mis à jour:', courseId);
        return { success: true, id: courseId };
    } catch (error) {
        console.error('Erreur mise à jour cours:', error);
        return { success: false, message: error.message };
    }
}

// Corriger les cours sans nom de formateur et mettre à jour les données manquantes
async function fixCoursesFormateurNames() {
    try {
        // Récupérer tous les formateurs
        const formateursResult = await getFormateurs();
        if (!formateursResult.success) return;
        
        const formateurs = formateursResult.data;
        const formateursMap = {};
        formateurs.forEach(f => {
            formateursMap[f.id] = f.name || f.displayName || f.email || 'Formateur';
        });
        
        // Récupérer tous les cours
        const snapshot = await db.collection('courses').get();
        
        const updates = [];
        snapshot.forEach(doc => {
            const data = doc.data();
            const updateData = {};
            
            // Si le cours n'a pas de nom de formateur mais a un formateurId
            if ((!data.formateur || data.formateur === '') && data.formateurId) {
                const formateurName = formateursMap[data.formateurId];
                if (formateurName) {
                    updateData.formateur = formateurName;
                    console.log(`Correction du cours "${data.title}" - formateur: ${formateurName}`);
                }
            }
            
            // Corriger aussi formateurName pour la cohérence
            if (data.formateur && !data.formateurName) {
                updateData.formateurName = data.formateur;
            }
            
            // S'il y a des mises à jour à faire
            if (Object.keys(updateData).length > 0) {
                updates.push(
                    db.collection('courses').doc(doc.id).update(updateData)
                );
            }
        });
        
        if (updates.length > 0) {
            await Promise.all(updates);
            console.log(`${updates.length} cours corrigés avec le nom du formateur`);
        }
    } catch (error) {
        console.error('Erreur correction formateurs:', error);
    }
}

// Corriger le nombre d'étudiants pour chaque cours
async function fixCoursesStudentCount() {
    try {
        // Récupérer tous les utilisateurs avec leurs cours
        const usersSnapshot = await db.collection('users').get();
        
        // Compter les étudiants par cours
        const studentCountByCourse = {};
        
        usersSnapshot.forEach(doc => {
            const userData = doc.data();
            const userCourses = userData.courses || [];
            
            userCourses.forEach(courseId => {
                if (!studentCountByCourse[courseId]) {
                    studentCountByCourse[courseId] = 0;
                }
                studentCountByCourse[courseId]++;
            });
        });
        
        // Mettre à jour chaque cours avec le bon nombre d'étudiants
        const updates = [];
        for (const courseId in studentCountByCourse) {
            updates.push(
                db.collection('courses').doc(courseId).update({
                    studentsCount: studentCountByCourse[courseId]
                }).catch(e => console.log(`Cours ${courseId} non trouvé`))
            );
        }
        
        if (updates.length > 0) {
            await Promise.all(updates);
            console.log(`Nombre d'étudiants corrigé pour ${updates.length} cours`);
        }
    } catch (error) {
        console.error('Erreur correction nombre étudiants:', error);
    }
}

// Calculer et mettre à jour la note moyenne de chaque cours
async function fixCoursesRatings() {
    try {
        // Vérifier si une collection 'reviews' ou 'ratings' existe
        let reviewsSnapshot;
        try {
            reviewsSnapshot = await db.collection('reviews').get();
        } catch (e) {
            console.log('Collection reviews non trouvée');
            return;
        }
        
        if (reviewsSnapshot.empty) {
            console.log('Aucune évaluation trouvée');
            return;
        }
        
        // Calculer la moyenne des notes par cours
        const ratingsByCourse = {};
        
        reviewsSnapshot.forEach(doc => {
            const review = doc.data();
            const courseId = review.courseId;
            const rating = review.rating || 0;
            
            if (courseId && rating > 0) {
                if (!ratingsByCourse[courseId]) {
                    ratingsByCourse[courseId] = { total: 0, count: 0 };
                }
                ratingsByCourse[courseId].total += rating;
                ratingsByCourse[courseId].count++;
            }
        });
        
        // Mettre à jour chaque cours avec sa note moyenne
        const updates = [];
        for (const courseId in ratingsByCourse) {
            const avg = ratingsByCourse[courseId].total / ratingsByCourse[courseId].count;
            updates.push(
                db.collection('courses').doc(courseId).update({
                    rating: parseFloat(avg.toFixed(1)),
                    reviewsCount: ratingsByCourse[courseId].count
                }).catch(e => console.log(`Cours ${courseId} non trouvé pour rating`))
            );
        }
        
        if (updates.length > 0) {
            await Promise.all(updates);
            console.log(`Notes moyennes mises à jour pour ${updates.length} cours`);
        }
    } catch (error) {
        console.error('Erreur calcul notes moyennes:', error);
    }
}

// ============================================
// SYSTÈME D'AVIS / REVIEWS
// ============================================

// Ajouter ou mettre à jour un avis pour un cours
async function addCourseReview(courseId, rating, comment) {
    try {
        const currentUser = auth.currentUser;
        if (!currentUser) {
            return { success: false, message: 'Vous devez être connecté pour laisser un avis' };
        }
        
        const uid = currentUser.uid;
        
        // Récupérer les infos de l'utilisateur
        const userDoc = await db.collection('users').doc(uid).get();
        const userData = userDoc.exists ? userDoc.data() : {};
        const userName = userData.name || currentUser.displayName || 'Anonyme';
        
        // Vérifier si l'utilisateur a déjà laissé un avis pour ce cours
        const existingReview = await db.collection('reviews')
            .where('courseId', '==', courseId)
            .where('userId', '==', uid)
            .get();
        
        const reviewData = {
            courseId: courseId,
            userId: uid,
            userName: userName,
            rating: parseInt(rating),
            comment: comment || '',
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        if (!existingReview.empty) {
            // Mettre à jour l'avis existant
            const reviewId = existingReview.docs[0].id;
            await db.collection('reviews').doc(reviewId).update(reviewData);
            console.log('Avis mis à jour');
        } else {
            // Créer un nouvel avis
            reviewData.createdAt = firebase.firestore.FieldValue.serverTimestamp();
            await db.collection('reviews').add(reviewData);
            console.log('Nouvel avis ajouté');
        }
        
        // Recalculer la note moyenne du cours
        await updateCourseRating(courseId);
        
        return { success: true, message: 'Avis enregistré avec succès' };
    } catch (error) {
        console.error('Erreur ajout avis:', error);
        return { success: false, message: error.message };
    }
}

// Mettre à jour la note moyenne d'un cours
async function updateCourseRating(courseId) {
    try {
        const reviewsSnapshot = await db.collection('reviews')
            .where('courseId', '==', courseId)
            .get();
        
        if (reviewsSnapshot.empty) {
            return;
        }
        
        let totalRating = 0;
        let count = 0;
        
        reviewsSnapshot.forEach(doc => {
            const review = doc.data();
            if (review.rating > 0) {
                totalRating += review.rating;
                count++;
            }
        });
        
        const averageRating = count > 0 ? (totalRating / count) : 0;
        
        await db.collection('courses').doc(courseId).update({
            rating: parseFloat(averageRating.toFixed(1)),
            reviewsCount: count
        });
        
        console.log(`Note du cours ${courseId} mise à jour: ${averageRating.toFixed(1)} (${count} avis)`);
    } catch (error) {
        console.error('Erreur mise à jour note cours:', error);
    }
}

// Récupérer l'avis d'un utilisateur pour un cours
async function getUserReview(courseId) {
    try {
        const currentUser = auth.currentUser;
        if (!currentUser) {
            return { success: false, message: 'Non connecté' };
        }
        
        const reviewSnapshot = await db.collection('reviews')
            .where('courseId', '==', courseId)
            .where('userId', '==', currentUser.uid)
            .get();
        
        if (reviewSnapshot.empty) {
            return { success: true, data: null };
        }
        
        return { success: true, data: { id: reviewSnapshot.docs[0].id, ...reviewSnapshot.docs[0].data() } };
    } catch (error) {
        console.error('Erreur récupération avis:', error);
        return { success: false, message: error.message };
    }
}

// Recuperer la progression d'un utilisateur
async function getUserProgress(uid) {
    try {
        const doc = await db.collection('users').doc(uid).get();
        if (doc.exists) {
            return { success: true, data: doc.data().progress || {} };
        }
        return { success: false, message: 'Utilisateur non trouve' };
    } catch (error) {
        console.error('Erreur recuperation progression:', error);
        return { success: false, message: error.message };
    }
}

// Mettre a jour la progression
async function updateProgress(uid, courseId, lessonId, completed) {
    try {
        const progressPath = `progress.${courseId}.${lessonId}`;
        await db.collection('users').doc(uid).update({
            [progressPath]: {
                completed: completed,
                completedAt: firebase.firestore.FieldValue.serverTimestamp()
            }
        });
        return { success: true };
    } catch (error) {
        console.error('Erreur mise a jour progression:', error);
        return { success: false, message: error.message };
    }
}

// ============================================
// FONCTIONS FIRESTORE - CERTIFICATS
// ============================================

// Créer un certificat quand un cours est terminé
async function createCertificate(uid, courseId, courseTitle, certificationType = 'certificat') {
    try {
        // Vérifier si le certificat existe déjà
        const existingCert = await db.collection('certificates')
            .where('userId', '==', uid)
            .where('courseId', '==', courseId)
            .get();
        
        if (!existingCert.empty) {
            console.log('Certificat déjà existant pour ce cours');
            return { success: true, message: 'Certificat déjà existant', existing: true };
        }
        
        // S'assurer que les valeurs ne sont pas undefined
        const safeUid = uid || '';
        const safeCourseId = courseId || '';
        const safeCourseTitle = courseTitle || 'Cours';
        const safeCertType = certificationType || 'certificat';
        const certNumber = safeCertType === 'diplome' 
            ? generateDiplomeNumber() 
            : generateCertificateNumber();
        
        // Récupérer le nom de l'utilisateur
        let studentName = '';
        try {
            const userDoc = await db.collection('users').doc(safeUid).get();
            if (userDoc.exists) {
                const userData = userDoc.data();
                studentName = userData.name || userData.displayName || '';
            }
        } catch (e) {
            console.log('Note: Impossible de récupérer le nom de l\'utilisateur');
        }
        
        // Créer le certificat avec le nom de l'étudiant et le type
        const certificateData = {
            userId: safeUid,
            courseId: safeCourseId,
            courseTitle: safeCourseTitle,
            studentName: studentName,
            issuedAt: firebase.firestore.FieldValue.serverTimestamp(),
            certificateNumber: certNumber,
            certificationType: safeCertType,
            status: 'issued'
        };
        
        const docRef = await db.collection('certificates').add(certificateData);
        
        // Ajouter le certificat à la liste des certificats de l'utilisateur
        // Utiliser une approche plus robuste pour éviter les erreurs avec arrayUnion
        try {
            const userDoc = await db.collection('users').doc(safeUid).get();
            if (userDoc.exists) {
                const userData = userDoc.data();
                let currentCerts = userData.certificates || [];
                
                // S'assurer que certificates est un tableau de strings valides
                if (!Array.isArray(currentCerts)) {
                    currentCerts = [];
                } else {
                    // Filtrer pour ne garder que les strings valides
                    currentCerts = currentCerts.filter(c => typeof c === 'string');
                }
                
                // Ajouter le nouveau certificat s'il n'existe pas déjà
                if (!currentCerts.includes(docRef.id)) {
                    currentCerts.push(docRef.id);
                }
                
                await db.collection('users').doc(safeUid).update({
                    certificates: currentCerts
                });
            }
        } catch (updateError) {
            console.log('Note: Mise à jour utilisateur ignorée:', updateError.message);
        }
        
        // Créer une notification pour l'utilisateur
        try {
            await db.collection('notifications').add({
                userId: safeUid,
                message: `🎉 Félicitations ! Vous avez obtenu votre certificat pour "${safeCourseTitle}"`,
                type: 'certificate',
                link: 'dashboard.html#certificates',
                read: false,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (notifError) {
            console.log('Note: Notification non créée:', notifError.message);
        }
        
        console.log('Certificat créé:', docRef.id);
        return { success: true, id: docRef.id };
    } catch (error) {
        console.error('Erreur création certificat:', error);
        return { success: false, message: error.message };
    }
}

// Générer un numéro de certificat unique
function generateCertificateNumber() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `CERT-${year}${month}-${random}`;
}

// Générer un numéro de diplôme unique
function generateDiplomeNumber() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `DIPL-${year}${month}-${random}`;
}

// Récupérer les certificats d'un utilisateur
async function getUserCertificates(uid) {
    try {
        // Requête simple sans orderBy pour éviter les problèmes d'index
        const snapshot = await db.collection('certificates')
            .where('userId', '==', uid)
            .get();
        
        const certificates = [];
        snapshot.forEach(doc => {
            certificates.push({ id: doc.id, ...doc.data() });
        });
        
        // Trier côté client par date décroissante
        certificates.sort((a, b) => {
            const dateA = a.issuedAt?.toDate ? a.issuedAt.toDate() : new Date(a.issuedAt || 0);
            const dateB = b.issuedAt?.toDate ? b.issuedAt.toDate() : new Date(b.issuedAt || 0);
            return dateB - dateA;
        });
        
        return { success: true, data: certificates };
    } catch (error) {
        console.error('Erreur récupération certificats:', error);
        // Retourner un tableau vide en cas d'erreur au lieu de bloquer
        return { success: true, data: [] };
    }
}

// Vérifier et créer un certificat si le cours est complété à 100%
async function checkAndCreateCertificate(uid, courseId, percentage, courseTitle, certificationType = 'certificat') {
    if (percentage >= 100) {
        console.log('Cours complété à 100%, création du certificat...');
        return await createCertificate(uid, courseId, courseTitle, certificationType);
    }
    return { success: false, message: 'Cours non complété' };
}

// Créer un certificat pour une filière complète
async function createFiliereCertificate(uid, filiereId, filiereTitle, certificationType = 'diplome') {
    try {
        // Vérifier si le certificat existe déjà
        const existingCert = await db.collection('certificates')
            .where('userId', '==', uid)
            .where('filiereId', '==', filiereId)
            .get();
        
        if (!existingCert.empty) {
            console.log('Certificat déjà existant pour cette filière');
            return { success: true, message: 'Certificat déjà existant', existing: true, id: existingCert.docs[0].id };
        }
        
        // S'assurer que les valeurs ne sont pas undefined
        const safeUid = uid || '';
        const safeFiliereId = filiereId || '';
        const safeFiliereTitle = filiereTitle || 'Filière';
        const safeCertType = certificationType || 'diplome';
        const certNumber = safeCertType === 'diplome' 
            ? generateDiplomeNumber() 
            : generateCertificateNumber();
        
        // Récupérer le nom de l'utilisateur
        let studentName = '';
        try {
            const userDoc = await db.collection('users').doc(safeUid).get();
            if (userDoc.exists) {
                const userData = userDoc.data();
                studentName = userData.name || userData.displayName || '';
            }
        } catch (e) {
            console.log('Note: Impossible de récupérer le nom de l\'utilisateur');
        }
        
        // Créer le certificat avec le nom de l'étudiant et le type
        const certificateData = {
            userId: safeUid,
            filiereId: safeFiliereId,
            courseId: safeFiliereId, // Pour compatibilité avec l'affichage existant
            courseTitle: safeFiliereTitle,
            studentName: studentName,
            issuedAt: firebase.firestore.FieldValue.serverTimestamp(),
            certificateNumber: certNumber,
            certificationType: safeCertType,
            isFiliere: true,
            status: 'issued'
        };
        
        const docRef = await db.collection('certificates').add(certificateData);
        
        // Ajouter le certificat à la liste des certificats de l'utilisateur
        try {
            const userDoc = await db.collection('users').doc(safeUid).get();
            if (userDoc.exists) {
                const userData = userDoc.data();
                let currentCerts = userData.certificates || [];
                
                if (!Array.isArray(currentCerts)) {
                    currentCerts = [];
                } else {
                    currentCerts = currentCerts.filter(c => typeof c === 'string');
                }
                
                if (!currentCerts.includes(docRef.id)) {
                    currentCerts.push(docRef.id);
                }
                
                await db.collection('users').doc(safeUid).update({
                    certificates: currentCerts
                });
            }
        } catch (updateError) {
            console.log('Note: Mise à jour utilisateur ignorée:', updateError.message);
        }
        
        // Créer une notification pour l'utilisateur
        try {
            await db.collection('notifications').add({
                userId: safeUid,
                message: `🎓 Félicitations ! Vous avez obtenu votre diplôme pour la filière "${safeFiliereTitle}"`,
                type: 'certificate',
                link: 'dashboard.html#certificates',
                read: false,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (notifError) {
            console.log('Note: Notification non créée:', notifError.message);
        }
        
        console.log('Certificat filière créé:', docRef.id);
        return { success: true, id: docRef.id };
    } catch (error) {
        console.error('Erreur création certificat filière:', error);
        return { success: false, message: error.message };
    }
}

// ============================================
// FONCTIONS FIRESTORE - MESSAGES
// ============================================

// Recuperer les messages d'un utilisateur (où il est destinataire)
async function getMessages(uid) {
    try {
        // Chercher les messages où l'utilisateur est le destinataire (recipientId)
        const snapshot = await db.collection('messages')
            .where('recipientId', '==', uid)
            .limit(50)
            .get();
        
        const messages = [];
        snapshot.forEach(doc => {
            messages.push({ id: doc.id, ...doc.data() });
        });
        
        // Trier côté client par date (pour éviter les erreurs d'index Firebase)
        messages.sort((a, b) => {
            const dateA = a.createdAt?.toDate?.() || new Date(0);
            const dateB = b.createdAt?.toDate?.() || new Date(0);
            return dateB - dateA;
        });
        
        return { success: true, data: messages };
    } catch (error) {
        console.error('Erreur recuperation messages:', error);
        return { success: false, message: error.message };
    }
}

// Marquer un message comme lu
async function markMessageAsRead(messageId) {
    try {
        await db.collection('messages').doc(messageId).update({
            read: true,
            readAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        return { success: true };
    } catch (error) {
        console.error('Erreur marquage message:', error);
        return { success: false, message: error.message };
    }
}

// ============================================
// FONCTIONS FIRESTORE - EVENEMENTS
// ============================================

// Créer un événement (admin uniquement)
async function createEvent(eventData) {
    try {
        const docRef = await db.collection('events').add({
            ...eventData,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            status: 'active'
        });
        return { success: true, id: docRef.id };
    } catch (error) {
        console.error('Erreur création événement:', error);
        return { success: false, message: error.message };
    }
}

// Récupérer tous les événements (admin)
async function getAllEvents() {
    try {
        const snapshot = await db.collection('events')
            .orderBy('date', 'asc')
            .get();
        
        const events = [];
        snapshot.forEach(doc => {
            events.push({ id: doc.id, ...doc.data() });
        });
        return { success: true, data: events };
    } catch (error) {
        console.error('Erreur récupération événements:', error);
        return { success: false, message: error.message };
    }
}

// Supprimer un événement
async function deleteEvent(eventId) {
    try {
        await db.collection('events').doc(eventId).delete();
        return { success: true };
    } catch (error) {
        console.error('Erreur suppression événement:', error);
        return { success: false, message: error.message };
    }
}

// Recuperer les evenements a venir
async function getUpcomingEvents() {
    try {
        const now = new Date();
        const snapshot = await db.collection('events')
            .where('date', '>=', now)
            .orderBy('date', 'asc')
            .limit(5)
            .get();
        
        const events = [];
        snapshot.forEach(doc => {
            events.push({ id: doc.id, ...doc.data() });
        });
        return { success: true, data: events };
    } catch (error) {
        console.error('Erreur recuperation evenements:', error);
        return { success: false, message: error.message };
    }
}

// ============================================
// FONCTIONS FIRESTORE - INSCRIPTIONS COURS
// ============================================

// Inscrire un utilisateur a un cours
async function enrollUserToCourse(uid, courseId, bypassPriceCheck = false) {
    try {
        // Vérifier d'abord si le cours est payant
        if (!bypassPriceCheck) {
            const courseDoc = await db.collection('courses').doc(courseId).get();
            if (courseDoc.exists) {
                const courseData = courseDoc.data();
                const price = courseData.salePrice || courseData.price || 0;
                if (price > 0 && courseData.pricing !== 'free') {
                    console.log('Inscription refusée: cours payant, utiliser le système de paiement');
                    return { 
                        success: false, 
                        message: 'Ce cours est payant. Veuillez l\'acheter pour y accéder.',
                        requiresPayment: true,
                        price: price
                    };
                }
            }
        }
        
        // Vérifier si le document utilisateur existe
        const userDoc = await db.collection('users').doc(uid).get();
        
        if (userDoc.exists) {
            const userData = userDoc.data();
            let currentCourses = userData.courses || [];
            
            // S'assurer que courses est un tableau de strings valides
            if (!Array.isArray(currentCourses)) {
                currentCourses = [];
            } else {
                // Filtrer pour ne garder que les strings valides
                currentCourses = currentCourses.filter(c => typeof c === 'string');
            }
            
            // Ajouter le cours s'il n'existe pas déjà
            if (!currentCourses.includes(courseId)) {
                currentCourses.push(courseId);
            }
            
            // Le document existe, utiliser update
            await db.collection('users').doc(uid).update({
                courses: currentCourses,
                [`progress.${courseId}`]: {
                    enrolled: true,
                    enrolledAt: firebase.firestore.FieldValue.serverTimestamp(),
                    completedLessons: [],
                    percentage: 0
                }
            });
        } else {
            // Le document n'existe pas, le créer avec set
            await db.collection('users').doc(uid).set({
                courses: [courseId],
                progress: {
                    [courseId]: {
                        enrolled: true,
                        enrolledAt: firebase.firestore.FieldValue.serverTimestamp(),
                        completedLessons: [],
                        percentage: 0
                    }
                },
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        }
        
        // Incrementer le nombre d'inscrits au cours
        await db.collection('courses').doc(courseId).update({
            studentsCount: firebase.firestore.FieldValue.increment(1)
        });
        
        return { success: true };
    } catch (error) {
        console.error('Erreur inscription cours:', error);
        return { success: false, message: error.message };
    }
}

// Recuperer les cours d'un utilisateur avec details
async function getUserCourses(uid) {
    try {
        const userDoc = await db.collection('users').doc(uid).get();
        if (!userDoc.exists) {
            return { success: false, message: 'Utilisateur non trouve' };
        }
        
        const userData = userDoc.data();
        const progress = userData.progress || {};
        
        // Récupérer les IDs de cours depuis plusieurs sources
        let courseIds = [];
        let filiereCoursesMap = {}; // Map pour stocker les détails des cours de filières
        
        // Source 1: Champ 'courses' (ancien format)
        if (userData.courses && Array.isArray(userData.courses)) {
            courseIds = [...courseIds, ...userData.courses];
        }
        
        // Source 2: Champ 'enrolledCourses' (nouveau format)
        if (userData.enrolledCourses && Array.isArray(userData.enrolledCourses)) {
            courseIds = [...courseIds, ...userData.enrolledCourses];
        }
        
        // Source 3: Clés dans progress (si l'étudiant a une progression sur un cours)
        if (userData.progress && typeof userData.progress === 'object') {
            const progressCourseIds = Object.keys(userData.progress);
            courseIds = [...courseIds, ...progressCourseIds];
        }
        
        // Source 4: Collection enrollments (cours et filières)
        try {
            const enrollmentsSnapshot = await db.collection('enrollments')
                .where('userId', '==', uid)
                .where('status', '==', 'active')
                .get();
            
            for (const doc of enrollmentsSnapshot.docs) {
                const enrollment = doc.data();
                
                if (enrollment.courseId) {
                    courseIds.push(enrollment.courseId);
                }
                
                // Pour les inscriptions aux filières, récupérer les cours de la filière
                if (enrollment.type === 'filiere' && enrollment.filiereId) {
                    try {
                        const filiereDoc = await db.collection('filieres').doc(enrollment.filiereId).get();
                        if (filiereDoc.exists) {
                            const filiereData = filiereDoc.data();
                            const filiereCourses = filiereData.courses || [];
                            
                            filiereCourses.forEach(course => {
                                const courseId = typeof course === 'string' ? course : course.id;
                                if (courseId) {
                                    courseIds.push(courseId);
                                    // Stocker les détails si disponibles
                                    if (typeof course === 'object' && course.title) {
                                        filiereCoursesMap[courseId] = {
                                            id: courseId,
                                            title: course.title,
                                            featuredImage: course.featuredImage,
                                            level: course.level,
                                            modulesCount: course.modulesCount,
                                            fromFiliere: enrollment.filiereId,
                                            filiereTitle: filiereData.title
                                        };
                                    }
                                }
                            });
                        }
                    } catch (filiereError) {
                        console.warn('Erreur chargement filière:', enrollment.filiereId, filiereError);
                    }
                }
                
                // Ancienne méthode - courseIds dans enrollment
                if (enrollment.courseIds && Array.isArray(enrollment.courseIds)) {
                    courseIds = [...courseIds, ...enrollment.courseIds];
                }
            }
        } catch (e) {
            console.log('Pas d\'enrollments trouvés:', e.message);
        }
        
        // Éliminer les doublons
        courseIds = [...new Set(courseIds)];
        
        console.log('Course IDs trouvés pour utilisateur:', courseIds);
        
        if (courseIds.length === 0) {
            return { success: true, data: [] };
        }
        
        // Recuperer les details de chaque cours
        const coursesPromises = courseIds.map(async (courseId) => {
            try {
                const courseDoc = await db.collection('courses').doc(courseId).get();
                if (courseDoc.exists) {
                    const courseData = courseDoc.data();
                    const filiereInfo = filiereCoursesMap[courseId];
                    
                    return {
                        id: courseId,
                        ...courseData,
                        // Si le cours vient d'une filière, utiliser le titre de la filière
                        displayTitle: filiereInfo?.filiereTitle || courseData.title,
                        fromFiliere: filiereInfo?.fromFiliere || null,
                        filiereTitle: filiereInfo?.filiereTitle || null,
                        userProgress: progress[courseId] || { percentage: 0 }
                    };
                } else if (filiereCoursesMap[courseId]) {
                    // Utiliser les détails de la filière si le cours n'est pas trouvé séparément
                    const filiereInfo = filiereCoursesMap[courseId];
                    return {
                        ...filiereInfo,
                        displayTitle: filiereInfo.filiereTitle || filiereInfo.title,
                        userProgress: progress[courseId] || { percentage: 0 }
                    };
                }
            } catch (e) {
                console.warn('Erreur chargement cours:', courseId, e);
                // Essayer de retourner les détails de la filière si disponibles
                if (filiereCoursesMap[courseId]) {
                    const filiereInfo = filiereCoursesMap[courseId];
                    return {
                        ...filiereInfo,
                        displayTitle: filiereInfo.filiereTitle || filiereInfo.title,
                        userProgress: progress[courseId] || { percentage: 0 }
                    };
                }
            }
            return null;
        });
        
        const courses = (await Promise.all(coursesPromises)).filter(c => c !== null);
        console.log('Cours chargés pour utilisateur:', courses.length);
        return { success: true, data: courses };
    } catch (error) {
        console.error('Erreur recuperation cours utilisateur:', error);
        return { success: false, message: error.message };
    }
}

// Mettre a jour la progression d'un cours
async function updateCourseProgress(uid, courseId, percentage, currentModule) {
    try {
        await db.collection('users').doc(uid).update({
            [`progress.${courseId}.percentage`]: percentage,
            [`progress.${courseId}.currentModule`]: currentModule,
            [`progress.${courseId}.lastAccess`]: firebase.firestore.FieldValue.serverTimestamp()
        });
        return { success: true };
    } catch (error) {
        console.error('Erreur mise a jour progression:', error);
        return { success: false, message: error.message };
    }
}

// ============================================
// FONCTIONS ADMIN - GESTION FORMATEURS
// ============================================

// Ajouter un formateur (admin uniquement)
async function addFormateur(formateurData) {
    try {
        const docRef = await db.collection('formateurs').add({
            ...formateurData,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            status: 'active',
            coursesCount: 0,
            studentsCount: 0,
            rating: 0
        });
        return { success: true, id: docRef.id };
    } catch (error) {
        console.error('Erreur ajout formateur:', error);
        return { success: false, message: error.message };
    }
}

// Recuperer tous les formateurs
async function getFormateurs() {
    try {
        // Essayer d'abord la collection formateurs
        let formateurs = [];
        
        try {
            const snapshot = await db.collection('formateurs').get();
            snapshot.forEach(doc => {
                formateurs.push({ id: doc.id, ...doc.data() });
            });
        } catch (e) {
            console.log('Collection formateurs vide ou erreur:', e.message);
        }
        
        // Si pas de formateurs, chercher dans users avec role=formateur
        if (formateurs.length === 0) {
            console.log('Recherche dans users avec role=formateur...');
            const usersSnapshot = await db.collection('users').where('role', '==', 'formateur').get();
            usersSnapshot.forEach(doc => {
                formateurs.push({ id: doc.id, ...doc.data() });
            });
        }
        
        console.log('Formateurs trouvés:', formateurs.length);
        return { success: true, data: formateurs };
    } catch (error) {
        console.error('Erreur recuperation formateurs:', error);
        return { success: false, message: error.message };
    }
}

// Recuperer tous les utilisateurs (admin)
async function getAllUsers() {
    try {
        const snapshot = await db.collection('users').get();
        const users = [];
        snapshot.forEach(doc => {
            users.push({ id: doc.id, ...doc.data() });
        });
        return { success: true, data: users };
    } catch (error) {
        console.error('Erreur recuperation utilisateurs:', error);
        return { success: false, message: error.message };
    }
}

// Recuperer les statistiques globales (admin)
async function getGlobalStats() {
    try {
        console.log('[getGlobalStats] Début...');
        
        // Charger les collections une par une pour identifier le problème
        console.log('[getGlobalStats] Chargement users...');
        let usersSnapshot;
        try {
            usersSnapshot = await db.collection('users').get();
            console.log('[getGlobalStats] Users chargés:', usersSnapshot.size);
        } catch (e) {
            console.error('[getGlobalStats] Erreur users:', e);
            usersSnapshot = { size: 0, forEach: () => {} };
        }
        
        console.log('[getGlobalStats] Chargement courses...');
        let coursesSnapshot;
        try {
            // Timeout de 10 secondes pour courses
            const coursesPromise = db.collection('courses').get();
            const timeoutPromise = new Promise((_, reject) => 
                setTimeout(() => reject(new Error('Timeout courses après 10s')), 10000)
            );
            coursesSnapshot = await Promise.race([coursesPromise, timeoutPromise]);
            console.log('[getGlobalStats] Courses chargés:', coursesSnapshot.size);
        } catch (e) {
            console.error('[getGlobalStats] Erreur courses:', e.message);
            // Essayer avec une limite
            try {
                console.log('[getGlobalStats] Tentative avec limite...');
                coursesSnapshot = await db.collection('courses').limit(50).get();
                console.log('[getGlobalStats] Courses (limité) chargés:', coursesSnapshot.size);
            } catch (e2) {
                console.error('[getGlobalStats] Erreur courses (limité):', e2.message);
                coursesSnapshot = { size: 0, forEach: () => {}, docs: [] };
            }
        }
        
        console.log('[getGlobalStats] Chargement formateurs...');
        let formateursSnapshot;
        try {
            formateursSnapshot = await db.collection('formateurs').get();
            console.log('[getGlobalStats] Formateurs chargés:', formateursSnapshot.size);
        } catch (e) {
            console.error('[getGlobalStats] Erreur formateurs:', e);
            formateursSnapshot = { size: 0, forEach: () => {} };
        }
        
        console.log('[getGlobalStats] Toutes collections chargées');
        
        // Compter les étudiants (exclure formateurs et admins)
        let studentCount = 0;
        let totalCompletionRate = 0;
        let studentsWithProgress = 0;
        
        usersSnapshot.forEach(doc => {
            const data = doc.data();
            if (data.role === 'student' || !data.role || data.role === '') {
                studentCount++;
                
                // Calculer la progression de cet étudiant
                if (data.progress && typeof data.progress === 'object') {
                    const courseIds = Object.keys(data.progress);
                    if (courseIds.length > 0) {
                        let studentTotalProgress = 0;
                        courseIds.forEach(courseId => {
                            const courseProgress = data.progress[courseId];
                            if (courseProgress) {
                                // Vérifier percentage (utilisé dans course-learn.html) ou completionPercent
                                if (courseProgress.percentage !== undefined) {
                                    studentTotalProgress += courseProgress.percentage;
                                } else if (courseProgress.completionPercent !== undefined) {
                                    studentTotalProgress += courseProgress.completionPercent;
                                } else if (courseProgress.completedLessons && Array.isArray(courseProgress.completedLessons)) {
                                    // Calculer depuis les leçons complétées si pas de pourcentage stocké
                                    // On ne peut pas calculer le total ici sans les données du cours
                                    // Mais on peut au moins indiquer une progression
                                    studentTotalProgress += courseProgress.completedLessons.length > 0 ? 50 : 0;
                                }
                            }
                        });
                        const avgStudentProgress = studentTotalProgress / courseIds.length;
                        totalCompletionRate += avgStudentProgress;
                        studentsWithProgress++;
                    }
                }
            }
        });
        
        // Taux de complétion moyen
        const avgCompletionRate = studentsWithProgress > 0 ? Math.round(totalCompletionRate / studentsWithProgress) : 0;
        
        // Utiliser uniquement la collection formateurs comme source de vérité
        const formateurCount = formateursSnapshot.size;
        
        // Calculer les revenus totaux et la note moyenne
        let totalRevenue = 0;
        let publishedCourses = 0;
        let totalRating = 0;
        let ratedCoursesCount = 0;
        let monthlyRevenue = 0;
        
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        
        // Créer un map des prix par courseId
        const coursePrices = {};
        const courseIds = [];
        
        coursesSnapshot.forEach(doc => {
            const course = doc.data();
            courseIds.push(doc.id);
            coursePrices[doc.id] = course.price || 0;
            
            if (course.status === 'published' || !course.status) {
                publishedCourses++;
            }
            
            // Note moyenne
            if (course.rating && course.rating > 0) {
                totalRating += course.rating;
                ratedCoursesCount++;
            }
        });
        
        // Calculer les revenus depuis les enrollments réels
        try {
            console.log('[getGlobalStats] Chargement enrollments...');
            const enrollmentsSnapshot = await db.collection('enrollments').get();
            console.log('[getGlobalStats] Enrollments chargés:', enrollmentsSnapshot.size);
            
            enrollmentsSnapshot.forEach(doc => {
                const enrollment = doc.data();
                const status = enrollment.paymentStatus || 'completed';
                
                // Compter seulement les paiements complétés
                if (status === 'completed' || status === 'paid') {
                    // Utiliser le montant réellement payé, pas le prix du cours
                    const amountPaid = enrollment.paymentAmount || enrollment.price || enrollment.amount || 0;
                    
                    if (amountPaid > 0) {
                        totalRevenue += amountPaid;
                        
                        // Vérifier si l'inscription est du mois en cours
                        const enrolledAt = enrollment.enrolledAt?.toDate?.() || 
                                          (enrollment.enrolledAt ? new Date(enrollment.enrolledAt) : null);
                        
                        if (enrolledAt && enrolledAt >= startOfMonth) {
                            monthlyRevenue += amountPaid;
                        }
                    }
                }
            });
            
            // Aussi vérifier la collection transactions
            try {
                console.log('[getGlobalStats] Chargement transactions...');
                const transactionsSnapshot = await db.collection('transactions').get();
                console.log('[getGlobalStats] Transactions chargées:', transactionsSnapshot.size);
                const seenTx = new Set();
                
                transactionsSnapshot.forEach(doc => {
                    const tx = doc.data();
                    const key = tx.courseId + '-' + tx.userId + '-' + (tx.createdAt?.seconds || '');
                    
                    // Éviter les doublons (si déjà compté dans enrollments)
                    if (!seenTx.has(key) && (tx.status === 'completed' || tx.status === 'paid')) {
                        const amount = tx.amount || tx.price || 0;
                        if (amount > 0) {
                            // Ne pas ajouter si déjà dans enrollments
                            // totalRevenue += amount;
                        }
                    }
                });
            } catch (txErr) {
                console.log('Collection transactions non trouvée');
            }
            
        } catch (e) {
            console.log('Erreur calcul revenus depuis enrollments:', e.message);
            // Fallback: calcul basé sur studentsCount des cours
            coursesSnapshot.forEach(doc => {
                const course = doc.data();
                const price = course.price || 0;
                const students = course.studentsCount || 0;
                totalRevenue += price * students;
            });
        }
        
        const avgRating = ratedCoursesCount > 0 ? (totalRating / ratedCoursesCount).toFixed(1) : 0;
        
        // Calculer les nouvelles inscriptions ce mois et le mois dernier pour le %
        let monthlySignups = 0;
        let lastMonthSignups = 0;
        
        usersSnapshot.forEach(doc => {
            const data = doc.data();
            if (data.createdAt) {
                const createdDate = data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt);
                if (createdDate >= startOfMonth) {
                    monthlySignups++;
                } else if (createdDate >= startOfLastMonth && createdDate < startOfMonth) {
                    lastMonthSignups++;
                }
            }
        });
        
        // Calculer le pourcentage de variation
        const signupsChange = lastMonthSignups > 0 ? Math.round(((monthlySignups - lastMonthSignups) / lastMonthSignups) * 100) : 0;
        
        console.log('[getGlobalStats] Terminé avec succès');
        return {
            success: true,
            data: {
                totalUsers: studentCount,
                totalCourses: coursesSnapshot.size,
                totalFormateurs: formateurCount,
                publishedCourses: publishedCourses,
                totalRevenue: totalRevenue,
                monthlySignups: monthlySignups,
                lastMonthSignups: lastMonthSignups,
                signupsChange: signupsChange,
                monthlyRevenue: monthlyRevenue,
                completionRate: avgCompletionRate,
                avgRating: parseFloat(avgRating)
            }
        };
    } catch (error) {
        console.error('[getGlobalStats] Erreur:', error);
        return { success: false, message: error.message };
    }
}

// ============================================
// FONCTIONS D'INITIALISATION DES DONNEES
// ============================================

// Initialiser des donnees de test
async function initializeTestData(uid) {
    try {
        // Creer des cours de test
        const coursesData = [
            {
                title: 'Communication Interpersonnelle',
                description: 'Maitrisez l\'art de la communication efficace',
                category: 'Communication',
                level: 'Intermediaire',
                duration: '12 heures',
                modules: [
                    { id: 1, title: 'Introduction', lessons: 3 },
                    { id: 2, title: 'Les bases de la communication', lessons: 5 },
                    { id: 3, title: 'Communication non-verbale', lessons: 4 },
                    { id: 4, title: 'L\'ecoute active', lessons: 4 }
                ],
                totalLessons: 16,
                image: 'https://images.unsplash.com/photo-1573164713714-d95e436ab8d6?w=400',
                price: 149,
                formateur: 'Marie Dupont',
                rating: 4.8,
                studentsCount: 234
            },
            {
                title: 'Prise de Parole en Public',
                description: 'Devenez un orateur confiant et captivant',
                category: 'Communication',
                level: 'Debutant',
                duration: '8 heures',
                modules: [
                    { id: 1, title: 'Vaincre le trac', lessons: 3 },
                    { id: 2, title: 'Gerer le trac', lessons: 4 },
                    { id: 3, title: 'Structure du discours', lessons: 5 }
                ],
                totalLessons: 12,
                image: 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=400',
                price: 99,
                formateur: 'Jean Martin',
                rating: 4.6,
                studentsCount: 189
            },
            {
                title: 'Redaction Professionnelle',
                description: 'Ecrivez des documents professionnels impactants',
                category: 'Ecriture',
                level: 'Debutant',
                duration: '6 heures',
                modules: [
                    { id: 1, title: 'Les bases', lessons: 4 },
                    { id: 2, title: 'Emails professionnels', lessons: 3 },
                    { id: 3, title: 'Rapports et presentations', lessons: 4 }
                ],
                totalLessons: 11,
                image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=400',
                price: 79,
                formateur: 'Sophie Bernard',
                rating: 4.7,
                studentsCount: 156
            }
        ];
        
        // Ajouter les cours
        const courseRefs = [];
        for (const course of coursesData) {
            const docRef = await db.collection('courses').add({
                ...course,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            courseRefs.push(docRef.id);
        }
        
        // Inscrire l'utilisateur aux cours avec progression
        await db.collection('users').doc(uid).update({
            courses: courseRefs,
            progress: {
                [courseRefs[0]]: { percentage: 65, currentModule: 'Module 4: L\'ecoute active' },
                [courseRefs[1]]: { percentage: 40, currentModule: 'Module 2: Gerer le trac' },
                [courseRefs[2]]: { percentage: 20, currentModule: 'Module 1: Les bases' }
            },
            totalHoursThisWeek: 12,
            completionRate: 85,
            points: 1250
        });
        
        // Creer des evenements
        const now = new Date();
        const eventsData = [
            {
                title: 'Webinaire: Leadership',
                date: new Date(now.getFullYear(), now.getMonth(), 15, 14, 0),
                time: '14:00 - 16:00',
                type: 'webinar'
            },
            {
                title: 'Atelier Pratique',
                date: new Date(now.getFullYear(), now.getMonth(), 18, 10, 0),
                time: '10:00 - 12:00',
                type: 'workshop'
            },
            {
                title: 'Examen Final',
                date: new Date(now.getFullYear(), now.getMonth(), 22, 9, 0),
                time: '09:00 - 11:00',
                type: 'exam'
            }
        ];
        
        for (const event of eventsData) {
            await db.collection('events').add({
                ...event,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
        
        console.log('Donnees de test initialisees avec succes!');
        return { success: true, courseIds: courseRefs };
    } catch (error) {
        console.error('Erreur initialisation donnees:', error);
        return { success: false, message: error.message };
    }
}

// ============================================
// COMPTAGE DES VUES
// ============================================

// Incrémenter le nombre de vues d'un cours
async function incrementCourseViews(courseId) {
    try {
        if (!courseId) return { success: false, message: 'ID cours manquant' };
        
        // Vérifier si l'utilisateur a déjà vu ce cours récemment (éviter spam)
        const viewKey = `course_view_${courseId}`;
        const lastView = localStorage.getItem(viewKey);
        const now = Date.now();
        
        // Ne compter qu'une vue par heure par utilisateur
        if (lastView && (now - parseInt(lastView)) < 3600000) {
            console.log('Vue déjà comptée récemment pour ce cours');
            return { success: true, alreadyCounted: true };
        }
        
        // Incrémenter le compteur de vues (sans vérification auth - règles Firestore le permettent)
        try {
            await db.collection('courses').doc(courseId).update({
                views: firebase.firestore.FieldValue.increment(1)
            });
            
            // Sauvegarder le timestamp de la vue
            localStorage.setItem(viewKey, now.toString());
            
            console.log('Vue incrémentée pour le cours:', courseId);
        } catch (updateError) {
            // Ignorer silencieusement les erreurs de permission pour les vues
            console.log('Incrémentation vue ignorée (permission ou autre):', updateError.code);
        }
        
        return { success: true };
    } catch (error) {
        console.error('Erreur incrémentation vues:', error);
        return { success: false, message: error.message };
    }
}

// ============================================
// MESSAGES D'ERREUR
// ============================================

function getErrorMessage(errorCode) {
    const errors = {
        'auth/email-already-in-use': 'Cet email est deja utilise. Connectez-vous ou utilisez un autre email.',
        'auth/invalid-email': 'Format d\'email invalide',
        'auth/operation-not-allowed': 'Authentification par email non activee. Activez-la dans la console Firebase.',
        'auth/weak-password': 'Mot de passe trop faible (minimum 6 caracteres)',
        'auth/user-disabled': 'Ce compte a ete desactive',
        'auth/user-not-found': 'Aucun compte trouve avec cet email. Inscrivez-vous d\'abord.',
        'auth/wrong-password': 'Mot de passe incorrect',
        'auth/invalid-credential': 'Email ou mot de passe incorrect',
        'auth/too-many-requests': 'Trop de tentatives. Attendez quelques minutes.',
        'auth/network-request-failed': 'Erreur reseau. Verifiez votre connexion internet.',
        'auth/invalid-api-key': 'Cle API Firebase invalide',
        'auth/app-deleted': 'L\'application Firebase a ete supprimee',
        'auth/configuration-not-found': 'Configuration Firebase introuvable'
    };
    return errors[errorCode] || 'Erreur: ' + (errorCode || 'inconnue');
}

// ============================================
// FIREBASE STORAGE - UPLOAD D'IMAGES
// ============================================

/**
 * Upload une image vers Firebase Storage
 * @param {File|Blob|string} imageData - Fichier, Blob ou base64 string
 * @param {string} path - Chemin dans Storage (ex: 'courses/courseId/featured.jpg')
 * @param {function} onProgress - Callback pour la progression (optionnel)
 * @returns {Promise<{success: boolean, url?: string, message?: string}>}
 */
async function uploadImageToStorage(imageData, path, onProgress) {
    try {
        if (!storage) {
            console.error('Firebase Storage non initialisé');
            return { success: false, message: 'Storage non disponible' };
        }
        
        const storageRef = storage.ref(path);
        let uploadTask;
        
        // Si c'est une chaîne base64, convertir en Blob
        if (typeof imageData === 'string' && imageData.startsWith('data:')) {
            const blob = base64ToBlob(imageData);
            uploadTask = storageRef.put(blob);
        } else if (imageData instanceof File || imageData instanceof Blob) {
            uploadTask = storageRef.put(imageData);
        } else {
            return { success: false, message: 'Format d\'image non supporté' };
        }
        
        // Suivre la progression si callback fourni
        if (onProgress) {
            uploadTask.on('state_changed', 
                (snapshot) => {
                    const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                    onProgress(progress);
                },
                (error) => {
                    console.error('Erreur upload:', error);
                }
            );
        }
        
        // Attendre la fin de l'upload
        await uploadTask;
        
        // Récupérer l'URL de téléchargement
        const downloadURL = await storageRef.getDownloadURL();
        console.log('Image uploadée avec succès:', downloadURL);
        
        return { success: true, url: downloadURL };
    } catch (error) {
        console.error('Erreur upload image:', error);
        return { success: false, message: error.message };
    }
}

/**
 * Convertit une chaîne base64 en Blob
 */
function base64ToBlob(base64String) {
    const parts = base64String.split(';base64,');
    const contentType = parts[0].split(':')[1];
    const raw = window.atob(parts[1]);
    const rawLength = raw.length;
    const uInt8Array = new Uint8Array(rawLength);
    
    for (let i = 0; i < rawLength; ++i) {
        uInt8Array[i] = raw.charCodeAt(i);
    }
    
    return new Blob([uInt8Array], { type: contentType });
}

/**
 * Supprime une image de Firebase Storage
 */
async function deleteImageFromStorage(path) {
    try {
        if (!storage) return { success: false, message: 'Storage non disponible' };
        
        const storageRef = storage.ref(path);
        await storageRef.delete();
        console.log('Image supprimée:', path);
        return { success: true };
    } catch (error) {
        // Ignorer si le fichier n'existe pas
        if (error.code === 'storage/object-not-found') {
            return { success: true };
        }
        console.error('Erreur suppression image:', error);
        return { success: false, message: error.message };
    }
}

/**
 * Migrer une image base64 vers Firebase Storage
 * @param {string} base64Data - Données base64 de l'image
 * @param {string} courseId - ID du cours
 * @param {string} type - Type d'image ('featured', 'lesson', etc.)
 * @returns {Promise<string|null>} URL de l'image ou null si échec
 */
async function migrateImageToStorage(base64Data, courseId, type = 'featured') {
    try {
        if (!base64Data || !base64Data.startsWith('data:')) {
            return null; // Pas une image base64
        }
        
        // Déterminer l'extension
        const mimeMatch = base64Data.match(/data:image\/(\w+);/);
        const extension = mimeMatch ? mimeMatch[1] : 'jpg';
        
        // Créer le chemin
        const timestamp = Date.now();
        const path = `courses/${courseId}/${type}_${timestamp}.${extension}`;
        
        // Uploader
        const result = await uploadImageToStorage(base64Data, path);
        
        if (result.success) {
            return result.url;
        }
        return null;
    } catch (error) {
        console.error('Erreur migration image:', error);
        return null;
    }
}

/**
 * Migrer toutes les images base64 des cours vers Firebase Storage
 * Retourne le nombre de cours migrés
 */
async function migrateAllCoursesImages(onProgress) {
    try {
        console.log('=== MIGRATION DES IMAGES VERS STORAGE ===');
        
        const coursesSnapshot = await db.collection('courses').get();
        const total = coursesSnapshot.size;
        let migrated = 0;
        let errors = 0;
        let skipped = 0;
        let processed = 0;
        
        for (const doc of coursesSnapshot.docs) {
            const course = doc.data();
            const courseId = doc.id;
            let needsUpdate = false;
            const updates = {};
            
            processed++;
            
            // Callback de progression au début de chaque cours
            if (onProgress) {
                onProgress({
                    current: processed,
                    total: total,
                    migrated: migrated,
                    skipped: skipped,
                    errors: errors,
                    currentCourse: course.title || courseId
                });
            }
            
            // Vérifier l'image principale
            if (course.featuredImage && course.featuredImage.startsWith('data:')) {
                console.log(`Migration image du cours: ${course.title}`);
                try {
                    const newUrl = await migrateImageToStorage(course.featuredImage, courseId, 'featured');
                    if (newUrl) {
                        updates.featuredImage = newUrl;
                        needsUpdate = true;
                    } else {
                        errors++;
                    }
                } catch (err) {
                    console.error(`Erreur migration featuredImage pour ${courseId}:`, err);
                    errors++;
                }
            }
            
            // Vérifier aussi le champ 'image' (ancien format)
            if (course.image && course.image.startsWith('data:')) {
                try {
                    const newUrl = await migrateImageToStorage(course.image, courseId, 'image');
                    if (newUrl) {
                        updates.image = newUrl;
                        needsUpdate = true;
                    } else {
                        errors++;
                    }
                } catch (err) {
                    console.error(`Erreur migration image pour ${courseId}:`, err);
                    errors++;
                }
            }
            
            // Migrer les images des modules/leçons si nécessaire
            if (course.modules && Array.isArray(course.modules)) {
                const updatedModules = [];
                let modulesChanged = false;
                
                for (const module of course.modules) {
                    const updatedModule = { ...module };
                    
                    if (module.lessons && Array.isArray(module.lessons)) {
                        const updatedLessons = [];
                        
                        for (const lesson of module.lessons) {
                            const updatedLesson = { ...lesson };
                            
                            // Migrer l'image de la leçon
                            if (lesson.image && lesson.image.startsWith('data:')) {
                                try {
                                    const lessonImageUrl = await migrateImageToStorage(
                                        lesson.image, 
                                        courseId, 
                                        `lesson_${lesson.id || Date.now()}`
                                    );
                                    if (lessonImageUrl) {
                                        updatedLesson.image = lessonImageUrl;
                                        modulesChanged = true;
                                    }
                                } catch (err) {
                                    console.error(`Erreur migration image leçon:`, err);
                                }
                            }
                            
                            updatedLessons.push(updatedLesson);
                        }
                        
                        updatedModule.lessons = updatedLessons;
                    }
                    
                    updatedModules.push(updatedModule);
                }
                
                if (modulesChanged) {
                    updates.modules = updatedModules;
                    needsUpdate = true;
                }
            }
            
            // Mettre à jour le document si nécessaire
            if (needsUpdate) {
                try {
                    await db.collection('courses').doc(courseId).update(updates);
                    migrated++;
                    console.log(`✓ Cours migré: ${course.title}`);
                } catch (err) {
                    console.error(`Erreur mise à jour cours ${courseId}:`, err);
                    errors++;
                }
            } else {
                // Le cours n'a pas d'images base64 à migrer
                skipped++;
                console.log(`○ Cours déjà OK (pas de base64): ${course.title}`);
            }
        }
        
        console.log(`=== MIGRATION TERMINÉE ===`);
        console.log(`Total: ${total}, Migrés: ${migrated}, Ignorés: ${skipped}, Erreurs: ${errors}`);
        
        return { success: true, migrated, skipped, errors, total };
    } catch (error) {
        console.error('Erreur migration:', error);
        return { success: false, message: error.message };
    }
}

// Exposer les fonctions globalement
window.getFormateurs = getFormateurs;
window.getAllUsers = getAllUsers;
window.getCourses = getCourses;
window.getGlobalStats = getGlobalStats;
window.getCourseById = getCourseById;
window.updateCourse = updateCourse;
window.getErrorMessage = getErrorMessage;
window.incrementCourseViews = incrementCourseViews;
window.addCourseReview = addCourseReview;
window.getUserReview = getUserReview;
window.updateCourseRating = updateCourseRating;
window.uploadImageToStorage = uploadImageToStorage;
window.deleteImageFromStorage = deleteImageFromStorage;
window.migrateImageToStorage = migrateImageToStorage;
window.migrateAllCoursesImages = migrateAllCoursesImages;

// Fonctions d'authentification exposées globalement
window.signInWithGoogle = signInWithGoogle;
window.signInWithEmail = signInWithEmail;
window.signUpWithEmail = signUpWithEmail;
window.signOut = signOut;
window.resetPassword = resetPassword;

console.log('Firebase initialise avec succes!');
