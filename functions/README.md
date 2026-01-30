# Eloquence LMS - Firebase Cloud Functions

## Configuration initiale

### 1. Installer les dépendances
```bash
cd functions
npm install
```

### 2. Configurer les clés Stripe

Allez sur [Stripe Dashboard](https://dashboard.stripe.com/apikeys) pour obtenir vos clés.

#### Mode Test (développement)
```bash
firebase functions:config:set stripe.secret_key="sk_test_VOTRE_CLE_SECRETE"
firebase functions:config:set stripe.webhook_secret="whsec_VOTRE_SECRET_WEBHOOK"
```

#### Mode Live (production)
```bash
firebase functions:config:set stripe.secret_key="sk_live_VOTRE_CLE_SECRETE"
firebase functions:config:set stripe.webhook_secret="whsec_VOTRE_SECRET_WEBHOOK"
```

### 3. Déployer les fonctions
```bash
firebase deploy --only functions
```

## Configuration du Webhook Stripe

1. Allez sur [Stripe Webhooks](https://dashboard.stripe.com/webhooks)
2. Cliquez sur "Add endpoint"
3. URL de l'endpoint: `https://YOUR-REGION-YOUR-PROJECT.cloudfunctions.net/stripeWebhook`
4. Sélectionnez les événements:
   - `checkout.session.completed`
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
5. Copiez le "Signing secret" et configurez-le avec:
   ```bash
   firebase functions:config:set stripe.webhook_secret="whsec_..."
   ```

## Fonctions disponibles

### createStripeCheckoutSession
Crée une session Stripe Checkout pour les cours et filières.

**Paramètres pour une filière:**
```javascript
{
    type: 'filiere',
    filiereId: 'xxx',
    filiereTitle: 'Nom de la filière',
    price: 15000, // en HTG
    coursesCount: 5,
    userEmail: 'email@example.com',
    successUrl: 'https://...',
    cancelUrl: 'https://...'
}
```

### stripeWebhook
Endpoint pour recevoir les événements Stripe.

### verifyPayment
Vérifie si un paiement a été effectué.

### getPaymentHistory
Récupère l'historique des paiements d'un utilisateur.

## Notes importantes

- Le taux de conversion HTG vers USD est fixé à 130 HTG = 1 USD
- Les prix sont convertis en centimes USD pour Stripe (ex: $115.38 = 11538 centimes)
- Les webhooks assurent que l'inscription est complétée même si l'utilisateur ferme la page après paiement
