const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'ok', ts: Date.now() });
});

// Récupère le coupon EXIT15 (-15%, popup exit-intent), le crée s'il n'existe pas encore
async function getOrCreateExitCoupon() {
  const COUPON_ID = 'EXIT15';
  try {
    return await stripe.coupons.retrieve(COUPON_ID);
  } catch (err) {
    return await stripe.coupons.create({
      id: COUPON_ID,
      percent_off: 15,
      duration: 'once',
      name: 'Popup exit-intent -15%'
    });
  }
}

app.post('/create-checkout-session', async (req, res) => {
  try {
    const sessionParams = {
      payment_method_types: ['card'],
      shipping_address_collection: {
        allowed_countries: ['FR', 'BE', 'CH', 'LU', 'MC']
      },
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            fixed_amount: { amount: 0, currency: 'eur' },
            display_name: 'Livraison gratuite',
            delivery_estimate: {
              minimum: { unit: 'business_day', value: 2 },
              maximum: { unit: 'business_day', value: 7 }
            }
          }
        }
      ],
      phone_number_collection: { enabled: true },
      line_items: req.body.items.map(item => ({
        price_data: {
          currency: 'eur',
          product_data: {
            name: 'Kit PurGrill',
            description: item.name,
          },
          unit_amount: Math.round(item.unit_price * 100),
        },
        quantity: item.quantity,
      })),
      mode: 'payment',
      locale: 'fr',
      success_url: `${process.env.BASE_URL}/success.html`,
      cancel_url: `${process.env.BASE_URL}/index.html`,
    };

    // Si le front envoie discount_code: 'EXIT15' (popup exit-intent), on applique -15%
    if (req.body.discount_code === 'EXIT15') {
      const coupon = await getOrCreateExitCoupon();
      sessionParams.discounts = [{ coupon: coupon.id }];
    }

    const session = await stripe.checkout.sessions.create(sessionParams);

    res.json({ url: session.url });

  } catch (error) {
    console.error('Stripe error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`PurGrill server running on port ${PORT}`));
