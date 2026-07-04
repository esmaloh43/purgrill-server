const express = require('express');
const Stripe  = require('stripe');
const cors    = require('cors');
require('dotenv').config();

const app    = express();
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

// ─── Price IDs (définis dans .env) ───────────────────────────────────────────
const PRICE_MAP = {
  '1x': process.env.PRICE_SINGLE,   // 1 PurGrill
  '2x': process.env.PRICE_DOUBLE,   // 2 PurGrill
  '3x': process.env.PRICE_TRIPLE,   // 3 PurGrill
};

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*' }));
app.use(express.json());

// ─── Health check — répond sur / ET /ping (Uptime Robot accepte les deux) ────
app.get('/',     (req, res) => res.json({ status: 'ok', ts: Date.now() }));
app.get('/ping', (req, res) => res.json({ status: 'ok', ts: Date.now() }));

// ─── Création de session Stripe Checkout ─────────────────────────────────────
app.post('/create-checkout-session', async (req, res) => {
  try {
    const { items } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Panier vide ou invalide.' });
    }

    // Convertit chaque item du panier en line_item Stripe
    const line_items = items.map(item => {
      const priceId = PRICE_MAP[item.id];
      if (!priceId) throw new Error(`Price ID inconnu pour : ${item.id}`);
      return { price: priceId, quantity: item.quantity };
    });

    const session = await stripe.checkout.sessions.create({
      mode              : 'payment',
      line_items,
      payment_method_types: ['card'],
      success_url       : `${process.env.BASE_URL}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url        : `${process.env.BASE_URL}/cancel.html`,
      locale            : 'fr',
      shipping_address_collection: { allowed_countries: ['FR', 'BE', 'CH', 'LU'] },
    });

    res.json({ checkout_url: session.url });

  } catch (err) {
    console.error('Stripe error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ PurGrill server running on port ${PORT}`));
