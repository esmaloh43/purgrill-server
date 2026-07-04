const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*' }));

// Correspondance variantId → price_id Stripe
// À remplir après avoir créé tes produits dans le dashboard Stripe
const PRICE_IDS = {
  single: process.env.PRICE_SINGLE,  // 1 PurGrill
  double: process.env.PRICE_DOUBLE,  // 2 PurGrill
  triple: process.env.PRICE_TRIPLE,  // 3 PurGrill
};

// Crée une session de paiement Stripe Checkout
app.post('/create-checkout-session', async (req, res) => {
  try {
    const { items } = req.body;

    if (!items || !items.length) {
      return res.status(400).json({ error: 'Panier vide' });
    }

    const item = items[0];
    const priceId = PRICE_IDS[item.variantId];

    if (!priceId) {
      return res.status(400).json({ error: 'Variante inconnue : ' + item.variantId });
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      locale: 'fr',
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      shipping_address_collection: {
        allowed_countries: ['FR'],
      },
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            fixed_amount: { amount: 0, currency: 'eur' },
            display_name: 'Livraison gratuite',
            delivery_estimate: {
              minimum: { unit: 'business_day', value: 2 },
              maximum: { unit: 'business_day', value: 7 },
            },
          },
        },
      ],
      success_url: `${process.env.SITE_URL}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.SITE_URL}/index.html`,
    });

    res.json({ url: session.url });

  } catch (err) {
    console.error('Stripe error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/', (req, res) => res.json({ status: 'PurGrill server OK' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
