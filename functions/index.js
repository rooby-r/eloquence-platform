/**
 * Eloquence LMS - Firebase Cloud Functions
 * Stripe Payment Integration for Courses and Filières
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const stripe = require('stripe');
const { defineSecret } = require('firebase-functions/params');

// Define secrets for Stripe (stored securely in Google Cloud Secret Manager)
const stripeSecretKey = defineSecret('STRIPE_SECRET_KEY');

// Initialize Firebase Admin
admin.initializeApp();
const db = admin.firestore();

// HTG to USD conversion rate
const HTG_TO_USD_RATE = 130;

/**
 * Create a Stripe Checkout Session
 * Handles both courses and filières
 */
exports.createStripeCheckoutSession = functions
    .runWith({ secrets: [stripeSecretKey] })
    .https.onCall(async (data, context) => {
    // Check if Stripe is configured
    const secretKey = stripeSecretKey.value();
    if (!secretKey) {
        throw new functions.https.HttpsError(
            'failed-precondition',
            'Le système de paiement n\'est pas configuré. Contactez l\'administrateur.'
        );
    }
    
    // Initialize Stripe with the secret
    const stripeClient = stripe(secretKey);
    
    // Verify authentication
    if (!context.auth) {
        throw new functions.https.HttpsError(
            'unauthenticated',
            'Vous devez être connecté pour effectuer un paiement.'
        );
    }
    
    // Verify authentication
    if (!context.auth) {
        throw new functions.https.HttpsError(
            'unauthenticated',
            'Vous devez être connecté pour effectuer un paiement.'
        );
    }

    const userId = context.auth.uid;
    const userEmail = data.userEmail || (context.auth.token ? context.auth.token.email : null);

    try {
        let session;
        
        if (data.type === 'filiere') {
            // Filière payment
            const priceInCents = data.priceInCents || Math.round((data.price / HTG_TO_USD_RATE) * 100);
            
            const sessionConfig = {
                payment_method_types: ['card'],
                line_items: [{
                    price_data: {
                        currency: 'usd',
                        product_data: {
                            name: data.filiereTitle || 'Filière',
                            description: 'Filière complète - ' + (data.coursesCount || 0) + ' cours inclus',
                        },
                        unit_amount: priceInCents,
                    },
                    quantity: 1,
                }],
                mode: 'payment',
                success_url: data.successUrl,
                cancel_url: data.cancelUrl,
                client_reference_id: userId,
                metadata: {
                    type: 'filiere',
                    filiereId: data.filiereId,
                    filiereTitle: data.filiereTitle || '',
                    userId: userId,
                    priceHTG: String(data.price || 0)
                },
                allow_promotion_codes: true,
            };

            if (userEmail) {
                sessionConfig.customer_email = userEmail;
            }

            session = await stripeClient.checkout.sessions.create(sessionConfig);

            // Log the session creation
            await db.collection('payment_sessions').add({
                sessionId: session.id,
                type: 'filiere',
                filiereId: data.filiereId,
                userId: userId,
                amount: data.price,
                amountUSD: priceInCents / 100,
                currency: 'HTG',
                status: 'pending',
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });

        } else {
            // Course payment
            const priceInCents = data.priceInCents || Math.round((data.price / HTG_TO_USD_RATE) * 100);
            
            const sessionConfig = {
                payment_method_types: ['card'],
                line_items: [{
                    price_data: {
                        currency: 'usd',
                        product_data: {
                            name: data.courseTitle || 'Cours',
                            description: 'Cours en ligne - ' + (data.courseTitle || ''),
                        },
                        unit_amount: priceInCents,
                    },
                    quantity: 1,
                }],
                mode: 'payment',
                success_url: data.successUrl,
                cancel_url: data.cancelUrl,
                client_reference_id: userId,
                metadata: {
                    type: 'course',
                    courseId: data.courseId,
                    courseTitle: data.courseTitle || '',
                    userId: userId,
                    priceHTG: String(data.price || 0)
                },
                allow_promotion_codes: true,
            };

            if (userEmail) {
                sessionConfig.customer_email = userEmail;
            }

            session = await stripeClient.checkout.sessions.create(sessionConfig);

            // Log the session creation
            await db.collection('payment_sessions').add({
                sessionId: session.id,
                type: 'course',
                courseId: data.courseId,
                userId: userId,
                amount: data.price,
                amountUSD: priceInCents / 100,
                currency: 'HTG',
                status: 'pending',
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
        }

        console.log('Checkout session created:', session.id);

        return {
            sessionId: session.id,
            url: session.url
        };

    } catch (error) {
        console.error('Error creating checkout session:', error);
        throw new functions.https.HttpsError(
            'internal',
            'Erreur lors de la création de la session de paiement: ' + error.message
        );
    }
});

/**
 * Stripe Webhook Handler
 * Processes payment events from Stripe
 */
exports.stripeWebhook = functions
    .runWith({ secrets: [stripeSecretKey] })
    .https.onRequest(async (req, res) => {
    if (req.method !== 'POST') {
        return res.status(405).send('Method Not Allowed');
    }

    const secretKey = stripeSecretKey.value();
    
    if (!secretKey) {
        return res.status(500).send('Stripe not configured');
    }
    
    const stripeClient = stripe(secretKey);
    const sig = req.headers['stripe-signature'];
    let event;

    try {
        // For now, accept events without signature verification
        // TODO: Add STRIPE_WEBHOOK_SECRET for production
        event = req.body;
    } catch (err) {
        console.error('Webhook error:', err.message);
        return res.status(400).send('Webhook Error: ' + err.message);
    }

    // Handle the event
    if (event.type === 'checkout.session.completed') {
        await handleCheckoutCompleted(event.data.object);
    } else if (event.type === 'payment_intent.payment_failed') {
        console.log('Payment failed:', event.data.object.id);
    }

    res.json({ received: true });
});

/**
 * Handle successful checkout
 */
async function handleCheckoutCompleted(session) {
    console.log('Checkout completed:', session.id);
    
    const metadata = session.metadata || {};
    const userId = metadata.userId || session.client_reference_id;
    
    if (!userId) {
        console.error('No user ID in session');
        return;
    }

    try {
        if (metadata.type === 'filiere') {
            const filiereId = metadata.filiereId;
            
            // Get filière details
            const filiereDoc = await db.collection('filieres').doc(filiereId).get();
            if (!filiereDoc.exists) {
                console.error('Filière not found:', filiereId);
                return;
            }
            
            const filiere = filiereDoc.data();
            const courses = filiere.courses || [];
            const courseIds = courses.map(function(c) {
                return typeof c === 'string' ? c : c.id;
            }).filter(Boolean);
            
            // Create or update enrollment
            const existingEnrollment = await db.collection('enrollments')
                .where('userId', '==', userId)
                .where('filiereId', '==', filiereId)
                .get();
            
            if (!existingEnrollment.empty) {
                await existingEnrollment.docs[0].ref.update({
                    paymentStatus: 'paid',
                    status: 'active',
                    paidAt: admin.firestore.FieldValue.serverTimestamp(),
                    stripeSessionId: session.id,
                    stripePaymentIntent: session.payment_intent
                });
            } else {
                await db.collection('enrollments').add({
                    userId: userId,
                    filiereId: filiereId,
                    filiereTitle: metadata.filiereTitle || filiere.title,
                    type: 'filiere',
                    courseIds: courseIds,
                    enrolledAt: admin.firestore.FieldValue.serverTimestamp(),
                    status: 'active',
                    progress: 0,
                    paymentStatus: 'paid',
                    paidAt: admin.firestore.FieldValue.serverTimestamp(),
                    stripeSessionId: session.id,
                    stripePaymentIntent: session.payment_intent
                });
            }
            
            // Enroll user in all courses
            const userRef = db.collection('users').doc(userId);
            const userDoc = await userRef.get();
            const userData = userDoc.exists ? userDoc.data() : {};
            const existingProgress = userData.progress || {};
            
            courseIds.forEach(function(courseId) {
                if (!existingProgress[courseId]) {
                    existingProgress[courseId] = {
                        enrolled: true,
                        enrolledAt: new Date(),
                        completedLessons: [],
                        percentage: 0,
                        fromFiliere: filiereId
                    };
                }
            });
            
            await userRef.update({ progress: existingProgress });
            
            // Record payment
            await db.collection('payments').add({
                userId: userId,
                type: 'filiere',
                filiereId: filiereId,
                filiereTitle: metadata.filiereTitle,
                amount: parseInt(metadata.priceHTG) || 0,
                amountUSD: session.amount_total / 100,
                currency: 'HTG',
                status: 'completed',
                stripeSessionId: session.id,
                stripePaymentIntent: session.payment_intent,
                customerEmail: session.customer_email,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
            
            console.log('Filière enrollment completed for user:', userId);
            
        } else {
            // Course enrollment
            const courseId = metadata.courseId;
            
            await db.collection('enrollments').add({
                userId: userId,
                courseId: courseId,
                courseTitle: metadata.courseTitle,
                type: 'course',
                enrolledAt: admin.firestore.FieldValue.serverTimestamp(),
                status: 'active',
                progress: 0,
                paymentStatus: 'paid',
                paidAt: admin.firestore.FieldValue.serverTimestamp(),
                stripeSessionId: session.id,
                stripePaymentIntent: session.payment_intent
            });
            
            // Update user progress
            const userRef = db.collection('users').doc(userId);
            const userDoc = await userRef.get();
            const userData = userDoc.exists ? userDoc.data() : {};
            const existingProgress = userData.progress || {};
            
            if (!existingProgress[courseId]) {
                existingProgress[courseId] = {
                    enrolled: true,
                    enrolledAt: new Date(),
                    completedLessons: [],
                    percentage: 0
                };
                await userRef.update({ progress: existingProgress });
            }
            
            // Record payment
            await db.collection('payments').add({
                userId: userId,
                type: 'course',
                courseId: courseId,
                courseTitle: metadata.courseTitle,
                amount: parseInt(metadata.priceHTG) || 0,
                amountUSD: session.amount_total / 100,
                currency: 'HTG',
                status: 'completed',
                stripeSessionId: session.id,
                stripePaymentIntent: session.payment_intent,
                customerEmail: session.customer_email,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
            
            console.log('Course enrollment completed for user:', userId);
        }

        // Update payment session status
        const sessionQuery = await db.collection('payment_sessions')
            .where('sessionId', '==', session.id)
            .get();
        
        if (!sessionQuery.empty) {
            await sessionQuery.docs[0].ref.update({
                status: 'completed',
                completedAt: admin.firestore.FieldValue.serverTimestamp()
            });
        }

    } catch (error) {
        console.error('Error handling checkout completed:', error);
    }
}

/**
 * Verify payment status
 */
exports.verifyPayment = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError(
            'unauthenticated',
            'Vous devez être connecté.'
        );
    }

    const itemId = data.itemId;
    const type = data.type;
    const userId = context.auth.uid;

    try {
        let enrollmentQuery;
        
        if (type === 'filiere') {
            enrollmentQuery = await db.collection('enrollments')
                .where('userId', '==', userId)
                .where('filiereId', '==', itemId)
                .where('paymentStatus', '==', 'paid')
                .get();
        } else {
            enrollmentQuery = await db.collection('enrollments')
                .where('userId', '==', userId)
                .where('courseId', '==', itemId)
                .where('paymentStatus', '==', 'paid')
                .get();
        }

        return { 
            verified: !enrollmentQuery.empty, 
            enrolled: !enrollmentQuery.empty 
        };

    } catch (error) {
        console.error('Error verifying payment:', error);
        throw new functions.https.HttpsError(
            'internal',
            'Erreur lors de la vérification du paiement'
        );
    }
});

