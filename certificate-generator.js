// ============================================
// CERTIFICATE GENERATOR - Eloquence Communication
// ============================================

// Fonction utilitaire pour charger une image en base64
function loadImageAsBase64(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        
        img.onload = function() {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            
            try {
                const dataURL = canvas.toDataURL('image/jpeg', 0.9);
                resolve(dataURL);
            } catch (error) {
                reject(error);
            }
        };
        
        img.onerror = function() {
            reject(new Error('Impossible de charger l\'image: ' + url));
        };
        
        img.src = url;
    });
}

// Fonction principale pour télécharger un certificat
async function downloadCertificate(certificateId, courseTitle, certificateNumber, certificationType = 'certificat') {
    try {
        // Récupérer les informations de l'utilisateur
        const user = firebase.auth().currentUser;
        if (!user) {
            alert('Veuillez vous connecter pour télécharger votre certificat.');
            return;
        }
        
        // Récupérer les données utilisateur
        const userDoc = await db.collection('users').doc(user.uid).get();
        const userData = userDoc.data();
        const studentName = userData?.name || user.displayName || 'Étudiant';
        
        // Récupérer les détails du certificat depuis Firebase
        let certData = null;
        if (certificateId) {
            const certDoc = await db.collection('certificates').doc(certificateId).get();
            if (certDoc.exists) {
                certData = certDoc.data();
                // Utiliser le type de certification du certificat s'il existe
                if (certData.certificationType) {
                    certificationType = certData.certificationType;
                }
            }
        }
        
        // Date d'émission
        let issuedDate = new Date();
        if (certData?.issuedAt) {
            issuedDate = certData.issuedAt.toDate ? certData.issuedAt.toDate() : new Date(certData.issuedAt);
        }
        
        // Générer le PDF selon le type
        if (certificationType === 'diplome') {
            await generateDiplomePDF({
                studentName: studentName,
                courseTitle: courseTitle || certData?.courseTitle || 'Formation',
                certificateNumber: certData?.certificateNumber || certificateNumber || generateDiplomeNumber(),
                issuedDate: issuedDate,
                organizationName: 'Eloquence - École de Communication Moderne',
                instructorName: certData?.instructorName || 'L\'équipe Eloquence'
            });
        } else {
            await generateCertificatePDF({
                studentName: studentName,
                courseTitle: courseTitle || certData?.courseTitle || 'Formation',
                certificateNumber: certData?.certificateNumber || certificateNumber || generateCertNumber(),
                issuedDate: issuedDate,
                organizationName: 'Eloquence - École de Communication Moderne',
                instructorName: certData?.instructorName || 'L\'équipe Eloquence'
            });
        }
        
    } catch (error) {
        console.error('Erreur téléchargement certificat:', error);
        alert('Erreur lors du téléchargement du certificat. Veuillez réessayer.');
    }
}

// Générer un numéro de certificat si nécessaire
function generateCertNumber() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `CERT-${year}${month}-${random}`;
}

// Générer un numéro de diplôme
function generateDiplomeNumber() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `DIPL-${year}${month}-${random}`;
}

// Fonction de génération du PDF du certificat
async function generateCertificatePDF(data) {
    const { jsPDF } = window.jspdf;
    
    // Créer un document en format paysage Letter (8.5 x 11 pouces)
    const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'letter'
    });
    
    // Charger le logo en base64
    let logoBase64 = null;
    try {
        logoBase64 = await loadImageAsBase64('logo.jpeg');
    } catch (error) {
        console.warn('Logo non chargé, continuation sans logo:', error);
    }
    
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    
    // ============================================
    // FOND ET BORDURES
    // ============================================
    
    // Fond crème/beige clair
    doc.setFillColor(252, 250, 245);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    
    // ============================================
    // WATERMARK - Logo en filigrane au centre
    // ============================================
    if (logoBase64) {
        try {
            // Ajouter le logo en filigrane (grande taille, centré, avec opacité)
            doc.setGState(new doc.GState({ opacity: 0.08 }));
            const watermarkSize = 100;
            doc.addImage(logoBase64, 'JPEG', 
                (pageWidth - watermarkSize) / 2, 
                (pageHeight - watermarkSize) / 2, 
                watermarkSize, 
                watermarkSize
            );
            // Remettre l'opacité normale
            doc.setGState(new doc.GState({ opacity: 1 }));
        } catch (error) {
            console.warn('Erreur ajout watermark:', error);
        }
    }
    
    // Bordure extérieure dorée
    doc.setDrawColor(180, 140, 60);
    doc.setLineWidth(3);
    doc.rect(8, 8, pageWidth - 16, pageHeight - 16, 'S');
    
    // Bordure intérieure fine
    doc.setDrawColor(180, 140, 60);
    doc.setLineWidth(0.5);
    doc.rect(12, 12, pageWidth - 24, pageHeight - 24, 'S');
    
    // Coins décoratifs (petits carrés aux coins)
    const cornerSize = 8;
    doc.setFillColor(180, 140, 60);
    // Coin supérieur gauche
    doc.rect(8, 8, cornerSize, cornerSize, 'F');
    // Coin supérieur droit
    doc.rect(pageWidth - 8 - cornerSize, 8, cornerSize, cornerSize, 'F');
    // Coin inférieur gauche
    doc.rect(8, pageHeight - 8 - cornerSize, cornerSize, cornerSize, 'F');
    // Coin inférieur droit
    doc.rect(pageWidth - 8 - cornerSize, pageHeight - 8 - cornerSize, cornerSize, cornerSize, 'F');
    
    // ============================================
    // EN-TÊTE
    // ============================================
    
    // Logo / Nom de l'organisation
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(24);
    doc.setTextColor(93, 80, 51); // Couleur marron/bronze
    doc.text('ELOQUENCE', pageWidth / 2, 30, { align: 'center' });
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(120, 100, 70);
    doc.text('ÉCOLE DE COMMUNICATION MODERNE', pageWidth / 2, 38, { align: 'center' });
    
    // Ligne décorative sous le logo
    doc.setDrawColor(180, 140, 60);
    doc.setLineWidth(0.8);
    doc.line(pageWidth / 2 - 60, 44, pageWidth / 2 + 60, 44);
    
    // ============================================
    // TITRE DU CERTIFICAT
    // ============================================
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(36);
    doc.setTextColor(93, 80, 51);
    doc.text('CERTIFICAT', pageWidth / 2, 60, { align: 'center' });
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(16);
    doc.setTextColor(100, 85, 60);
    doc.text('DE RÉUSSITE', pageWidth / 2, 70, { align: 'center' });
    
    // ============================================
    // CORPS DU CERTIFICAT
    // ============================================
    
    // Texte d'introduction
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.setTextColor(80, 70, 50);
    doc.text('Ce certificat est décerné à', pageWidth / 2, 88, { align: 'center' });
    
    // Nom de l'étudiant
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.setTextColor(45, 55, 72);
    doc.text(data.studentName.toUpperCase(), pageWidth / 2, 105, { align: 'center' });
    
    // Ligne sous le nom
    doc.setDrawColor(180, 140, 60);
    doc.setLineWidth(0.5);
    const nameWidth = doc.getTextWidth(data.studentName.toUpperCase());
    doc.line(pageWidth / 2 - nameWidth / 2 - 10, 110, pageWidth / 2 + nameWidth / 2 + 10, 110);
    
    // Texte de certification
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.setTextColor(80, 70, 50);
    doc.text('pour avoir complété avec succès la formation', pageWidth / 2, 122, { align: 'center' });
    
    // Titre du cours
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(93, 80, 51);
    
    // Gérer les titres longs
    const maxTitleWidth = pageWidth - 60;
    const titleLines = doc.splitTextToSize(data.courseTitle, maxTitleWidth);
    let titleY = 138;
    titleLines.forEach((line, index) => {
        doc.text(line, pageWidth / 2, titleY + (index * 8), { align: 'center' });
    });
    
    // ============================================
    // TEXTE DE RECONNAISSANCE
    // ============================================
    
    const recognitionY = titleY + (titleLines.length * 8) + 12;
    
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(100, 90, 70);
    doc.text('Cette formation atteste des compétences acquises dans le domaine de la communication', pageWidth / 2, recognitionY, { align: 'center' });
    doc.text('et témoigne de l\'engagement envers l\'excellence professionnelle.', pageWidth / 2, recognitionY + 5, { align: 'center' });
    
    // ============================================
    // LOGO EN HAUT À GAUCHE
    // ============================================
    
    const logoSize = 22;
    const logoX = 18; // Position en haut à gauche
    const logoY = 15;
    
    // Ajouter le logo si disponible
    if (logoBase64) {
        try {
            doc.addImage(logoBase64, 'JPEG', logoX, logoY, logoSize, logoSize);
        } catch (error) {
            console.warn('Erreur ajout logo:', error);
        }
    }
    
    // ============================================
    // PIED DE PAGE - SIGNATURES ET INFORMATIONS
    // ============================================
    
    const footerY = pageHeight - 35;
    
    // Section gauche - Date
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(80, 70, 50);
    doc.text('Délivré le', 50, footerY, { align: 'center' });
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    const formattedDate = data.issuedDate.toLocaleDateString('fr-FR', { 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric' 
    });
    doc.text(formattedDate, 50, footerY + 7, { align: 'center' });
    
    // Ligne de signature gauche
    doc.setDrawColor(150, 130, 90);
    doc.setLineWidth(0.3);
    doc.line(25, footerY + 3, 75, footerY + 3);
    
    // Section droite - Signature
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(80, 70, 50);
    doc.text('Directeur de Formation', pageWidth - 50, footerY, { align: 'center' });
    
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(11);
    doc.text(data.instructorName, pageWidth - 50, footerY + 7, { align: 'center' });
    
    // Ligne de signature droite
    doc.line(pageWidth - 75, footerY + 3, pageWidth - 25, footerY + 3);
    
    // ============================================
    // NUMÉRO DE CERTIFICAT
    // ============================================
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(150, 140, 120);
    doc.text(`N° de certificat: ${data.certificateNumber}`, pageWidth / 2, pageHeight - 18, { align: 'center' });
    
    // URL de vérification
    doc.setFontSize(7);
    doc.text('Vérifiable sur: eloquence-communication.com/verify', pageWidth / 2, pageHeight - 13, { align: 'center' });
    
    // ============================================
    // TÉLÉCHARGER LE PDF
    // ============================================
    
    // Nom du fichier
    const fileName = `Certificat_${data.courseTitle.replace(/[^a-zA-Z0-9]/g, '_')}_${data.studentName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
    
    // Télécharger
    doc.save(fileName);
    
    console.log('Certificat généré avec succès:', fileName);
}

// ============================================
// GÉNÉRATION PDF DIPLÔME - Design différent
// ============================================
async function generateDiplomePDF(data) {
    const { jsPDF } = window.jspdf;
    
    // Créer un document en format paysage Letter
    const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'letter'
    });
    
    // Charger le logo en base64
    let logoBase64 = null;
    try {
        logoBase64 = await loadImageAsBase64('logo.jpeg');
    } catch (error) {
        console.warn('Logo non chargé, continuation sans logo:', error);
    }
    
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    
    // ============================================
    // FOND ET BORDURES - Style Diplôme (bleu/argent)
    // ============================================
    
    // Fond ivoire élégant
    doc.setFillColor(255, 253, 248);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    
    // ============================================
    // WATERMARK - Logo en filigrane au centre
    // ============================================
    if (logoBase64) {
        try {
            // Ajouter le logo en filigrane (grande taille, centré, avec opacité)
            doc.setGState(new doc.GState({ opacity: 0.08 }));
            const watermarkSize = 100;
            doc.addImage(logoBase64, 'JPEG', 
                (pageWidth - watermarkSize) / 2, 
                (pageHeight - watermarkSize) / 2, 
                watermarkSize, 
                watermarkSize
            );
            // Remettre l'opacité normale
            doc.setGState(new doc.GState({ opacity: 1 }));
        } catch (error) {
            console.warn('Erreur ajout watermark:', error);
        }
    }
    
    // Bordure extérieure bleu marine
    doc.setDrawColor(25, 55, 95);
    doc.setLineWidth(4);
    doc.rect(6, 6, pageWidth - 12, pageHeight - 12, 'S');
    
    // Bordure dorée
    doc.setDrawColor(180, 150, 80);
    doc.setLineWidth(2);
    doc.rect(10, 10, pageWidth - 20, pageHeight - 20, 'S');
    
    // Bordure intérieure fine bleu
    doc.setDrawColor(25, 55, 95);
    doc.setLineWidth(0.5);
    doc.rect(14, 14, pageWidth - 28, pageHeight - 28, 'S');
    
    // ============================================
    // EN-TÊTE
    // ============================================
    
    // Logo en haut à gauche
    if (logoBase64) {
        try {
            doc.addImage(logoBase64, 'JPEG', 22, 18, 24, 24);
        } catch (error) {
            console.warn('Erreur ajout logo:', error);
        }
    }
    
    // Nom de l'institution
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.setTextColor(25, 55, 95);
    doc.text('ELOQUENCE', pageWidth / 2, 32, { align: 'center' });
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(100, 100, 100);
    doc.text('ÉCOLE DE COMMUNICATION MODERNE', pageWidth / 2, 40, { align: 'center' });
    
    // Ligne décorative
    doc.setDrawColor(180, 150, 80);
    doc.setLineWidth(1);
    doc.line(pageWidth / 2 - 70, 46, pageWidth / 2 + 70, 46);
    doc.setLineWidth(0.3);
    doc.line(pageWidth / 2 - 50, 49, pageWidth / 2 + 50, 49);
    
    // ============================================
    // TITRE DU DIPLÔME
    // ============================================
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(42);
    doc.setTextColor(25, 55, 95);
    doc.text('DIPLÔME', pageWidth / 2, 68, { align: 'center' });
    
    // ============================================
    // CORPS DU DIPLÔME
    // ============================================
    
    // Texte d'introduction
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(12);
    doc.setTextColor(60, 60, 60);
    doc.text('L\'École Eloquence décerne le présent diplôme à', pageWidth / 2, 82, { align: 'center' });
    
    // Nom de l'étudiant avec style élégant
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(32);
    doc.setTextColor(25, 55, 95);
    doc.text(data.studentName.toUpperCase(), pageWidth / 2, 112, { align: 'center' });
    
    // Lignes décoratives sous le nom
    const nameWidth = doc.getTextWidth(data.studentName.toUpperCase());
    doc.setDrawColor(180, 150, 80);
    doc.setLineWidth(0.8);
    doc.line(pageWidth / 2 - nameWidth / 2 - 15, 118, pageWidth / 2 + nameWidth / 2 + 15, 118);
    
    // Texte de certification
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(60, 60, 60);
    doc.text('pour avoir complété avec distinction le programme de formation', pageWidth / 2, 130, { align: 'center' });
    
    // Titre du programme/filière
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(25, 55, 95);
    
    // Gérer les titres longs
    const maxTitleWidth = pageWidth - 80;
    const titleLines = doc.splitTextToSize(data.courseTitle, maxTitleWidth);
    let titleY = 145;
    titleLines.forEach((line, index) => {
        doc.text(line, pageWidth / 2, titleY + (index * 9), { align: 'center' });
    });
    
    // ============================================
    // TEXTE DE RECONNAISSANCE
    // ============================================
    
    const recognitionY = titleY + (titleLines.length * 9) + 10;
    
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    doc.text('Ce diplôme atteste de la maîtrise des compétences avancées en communication,', pageWidth / 2, recognitionY, { align: 'center' });
    doc.text('de l\'engagement envers l\'excellence et de la capacité à exceller dans le domaine professionnel.', pageWidth / 2, recognitionY + 5, { align: 'center' });
    
    // ============================================
    // SCEAU OFFICIEL (centre bas) - Retiré
    // ============================================
    
    // Sceau retiré selon demande
    
    // ============================================
    // PIED DE PAGE - SIGNATURES
    // ============================================
    
    const footerY = pageHeight - 32;
    
    // Section gauche - Date
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    doc.text('Délivré le', 55, footerY - 3, { align: 'center' });
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(25, 55, 95);
    const formattedDate = data.issuedDate.toLocaleDateString('fr-FR', { 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric' 
    });
    doc.text(formattedDate, 55, footerY + 5, { align: 'center' });
    
    // Ligne sous la date
    doc.setDrawColor(25, 55, 95);
    doc.setLineWidth(0.3);
    doc.line(25, footerY + 1, 85, footerY + 1);
    
    // Section droite - Directeur
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    doc.text('Directeur de l\'École', pageWidth - 55, footerY - 3, { align: 'center' });
    
    doc.setFont('helvetica', 'bolditalic');
    doc.setFontSize(11);
    doc.setTextColor(25, 55, 95);
    doc.text(data.instructorName, pageWidth - 55, footerY + 5, { align: 'center' });
    
    // Ligne sous la signature
    doc.line(pageWidth - 85, footerY + 1, pageWidth - 25, footerY + 1);
    
    // ============================================
    // NUMÉRO DE DIPLÔME
    // ============================================
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(`N° de diplôme: ${data.certificateNumber}`, pageWidth / 2, pageHeight - 22, { align: 'center' });
    
    // URL de vérification
    doc.setFontSize(7);
    doc.text('Document vérifiable sur: eloquence-communication.com/verify', pageWidth / 2, pageHeight - 17, { align: 'center' });
    
    // ============================================
    // TÉLÉCHARGER LE PDF
    // ============================================
    
    const fileName = `Diplome_${data.courseTitle.replace(/[^a-zA-Z0-9]/g, '_')}_${data.studentName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
    doc.save(fileName);
    
    console.log('Diplôme généré avec succès:', fileName);
}

// Fonction pour générer un certificat manquant
async function generateMissingCertificate(courseId, courseTitle) {
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            alert('Veuillez vous connecter');
            return;
        }
        
        const uid = user.uid;
        
        // Récupérer les données utilisateur
        const userDoc = await db.collection('users').doc(uid).get();
        const userData = userDoc.data();
        const studentName = userData?.name || user.displayName || 'Étudiant';
        
        // Créer le certificat dans Firebase
        const result = await createCertificate(uid, courseId, courseTitle);
        
        if (result.success) {
            // Récupérer le certificat créé pour obtenir le numéro
            let certificateNumber = '';
            if (result.id) {
                const certDoc = await db.collection('certificates').doc(result.id).get();
                if (certDoc.exists) {
                    certificateNumber = certDoc.data().certificateNumber || '';
                }
            }
            
            // Générer et télécharger le PDF immédiatement
            await generateCertificatePDF({
                studentName: studentName,
                courseTitle: courseTitle,
                certificateNumber: certificateNumber || generateCertNumber(),
                issuedDate: new Date(),
                organizationName: 'Eloquence - École de Communication Moderne',
                instructorName: 'L\'équipe Eloquence'
            });
            
            // Afficher un message de succès
            setTimeout(() => {
                alert('🎉 Certificat créé et téléchargé avec succès!');
            }, 500);
            
        } else if (result.existing) {
            // Le certificat existe déjà, juste le télécharger
            await downloadCertificate(null, courseTitle, '');
        } else {
            alert('Erreur: ' + result.message);
        }
    } catch (error) {
        console.error('Erreur génération certificat:', error);
        alert('Erreur lors de la génération du certificat: ' + error.message);
    }
}

// Fonction pour prévisualiser le certificat (ouvre dans un nouvel onglet)
async function previewCertificate(certificateId, courseTitle, certificateNumber) {
    try {
        const user = firebase.auth().currentUser;
        if (!user) {
            alert('Veuillez vous connecter');
            return;
        }
        
        const userDoc = await db.collection('users').doc(user.uid).get();
        const userData = userDoc.data();
        const studentName = userData?.name || user.displayName || 'Étudiant';
        
        let certData = null;
        if (certificateId) {
            const certDoc = await db.collection('certificates').doc(certificateId).get();
            if (certDoc.exists) {
                certData = certDoc.data();
            }
        }
        
        let issuedDate = new Date();
        if (certData?.issuedAt) {
            issuedDate = certData.issuedAt.toDate ? certData.issuedAt.toDate() : new Date(certData.issuedAt);
        }
        
        // Générer le PDF en mode prévisualisation
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4'
        });
        
        // Appeler la même logique de génération...
        // Pour la prévisualisation, on ouvre dans un nouvel onglet
        generateCertificatePDFPreview({
            studentName: studentName,
            courseTitle: courseTitle || certData?.courseTitle || 'Formation',
            certificateNumber: certificateNumber || certData?.certificateNumber || generateCertNumber(),
            issuedDate: issuedDate,
            organizationName: 'Eloquence - École de Communication Moderne',
            instructorName: certData?.instructorName || 'L\'équipe Eloquence'
        });
        
    } catch (error) {
        console.error('Erreur prévisualisation:', error);
    }
}

// Version prévisualisation qui ouvre dans un nouvel onglet
function generateCertificatePDFPreview(data) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'letter'
    });
    
    // Même logique que generateCertificatePDF...
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    
    // Fond
    doc.setFillColor(252, 250, 245);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    
    // Bordures
    doc.setDrawColor(180, 140, 60);
    doc.setLineWidth(3);
    doc.rect(8, 8, pageWidth - 16, pageHeight - 16, 'S');
    doc.setLineWidth(0.5);
    doc.rect(12, 12, pageWidth - 24, pageHeight - 24, 'S');
    
    // En-tête
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(24);
    doc.setTextColor(93, 80, 51);
    doc.text('ELOQUENCE', pageWidth / 2, 30, { align: 'center' });
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('ÉCOLE DE COMMUNICATION MODERNE', pageWidth / 2, 38, { align: 'center' });
    
    // Titre
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(36);
    doc.text('CERTIFICAT', pageWidth / 2, 60, { align: 'center' });
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(16);
    doc.text('DE RÉUSSITE', pageWidth / 2, 70, { align: 'center' });
    
    // Corps
    doc.setFontSize(12);
    doc.text('Ce certificat est décerné à', pageWidth / 2, 88, { align: 'center' });
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.setTextColor(45, 55, 72);
    doc.text(data.studentName.toUpperCase(), pageWidth / 2, 105, { align: 'center' });
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.setTextColor(80, 70, 50);
    doc.text('pour avoir complété avec succès la formation', pageWidth / 2, 122, { align: 'center' });
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(93, 80, 51);
    doc.text(data.courseTitle, pageWidth / 2, 138, { align: 'center' });
    
    // Numéro
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(150, 140, 120);
    doc.text(`N° de certificat: ${data.certificateNumber}`, pageWidth / 2, pageHeight - 18, { align: 'center' });
    
    // Ouvrir dans un nouvel onglet
    const pdfBlob = doc.output('blob');
    const pdfUrl = URL.createObjectURL(pdfBlob);
    window.open(pdfUrl, '_blank');
}

console.log('Certificate Generator loaded successfully');
