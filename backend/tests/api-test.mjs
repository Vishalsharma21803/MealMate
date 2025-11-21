import axios from 'axios';

const BASE = process.env.BASE_URL || 'http://localhost:5000';

const admin = {
  name: 'Test Admin',
  email: 'test.admin@example.com',
  password: 'AdminPass123',
  role: 'admin',
};

function short(obj) {
  try { return JSON.stringify(obj, null, 2); } catch (e) { return String(obj); }
}

async function safe(fn) {
  try { return await fn(); } catch (err) {
    if (err.response) {
      console.error('ERROR:', err.response.status, short(err.response.data));
    } else {
      console.error('ERROR:', err.message);
    }
    return null;
  }
}

async function main() {
  console.log('Base URL:', BASE);

  // 1) Signup admin (safe to re-run; existing user will return 400)
  await safe(async () => {
    const r = await axios.post(`${BASE}/api/user/signup`, admin, { headers: { 'Content-Type': 'application/json' } });
    console.log('SIGNUP:', r.status, short(r.data));
    return r.data;
  });

  // 2) Login
  const loginRes = await safe(async () => {
    const r = await axios.post(`${BASE}/api/user/login`, { email: admin.email, password: admin.password });
    console.log('LOGIN:', r.status, short(r.data));
    return r.data;
  });
  if (!loginRes || !loginRes.token) {
    console.error('Login failed — aborting further tests.');
    return;
  }
  const token = loginRes.token;

  const authHeader = { Authorization: `Bearer ${token}` };

  // 3) Create a product (use imageUrl to avoid multipart upload)
  const productBody = {
    name: 'Test Product (auto)',
    price: 9.5,
    stock: 10,
    description: 'Created by automated test',
    imageUrl: 'https://via.placeholder.com/150'
  };

  // 3a) Attempt creating product without auth (should fail)
  await safe(async () => {
    try {
      const r = await axios.post(`${BASE}/api/product`, productBody, { headers: { 'Content-Type': 'application/json' } });
      console.log('UNAUTH CREATE PRODUCT (unexpected):', r.status, short(r.data));
      return r.data;
    } catch (err) {
      if (err.response) {
        console.log('UNAUTH CREATE PRODUCT (expected failure):', err.response.status, short(err.response.data));
      } else {
        console.error('UNAUTH CREATE PRODUCT error:', err.message);
      }
      return null;
    }
  });

  // 3b) Create product with admin auth
  const createProductRes = await safe(async () => {
    const r = await axios.post(`${BASE}/api/product`, productBody, { headers: { ...authHeader, 'Content-Type': 'application/json' } });
    console.log('CREATE PRODUCT:', r.status, short(r.data));
    return r.data && (r.data.newProduct || r.data.product || r.data);
  });
  const product = createProductRes && (createProductRes.newProduct || createProductRes.product || createProductRes);
  if (!product || !product._id) {
    console.error('Product creation failed — cannot continue order tests.');
    return;
  }

  // 4) Get product by id
  await safe(async () => {
    const r = await axios.get(`${BASE}/api/product/${product._id}`);
    console.log('GET PRODUCT BY ID:', r.status, short(r.data));
    return r.data;
  });

  // 5) Update product
  await safe(async () => {
    const r = await axios.put(`${BASE}/api/product/${product._id}`, { price: 12.0, stock: 15 }, { headers: { ...authHeader, 'Content-Type': 'application/json' } });
    console.log('UPDATE PRODUCT:', r.status, short(r.data));
    return r.data;
  });

  // 4) List products
  await safe(async () => {
    const r = await axios.get(`${BASE}/api/product`);
    console.log('LIST PRODUCTS:', r.status, short({ count: Array.isArray(r.data.products) ? r.data.products.length : 'unknown' }));
    return r.data;
  });

  // 4.5) List products with pagination (limit=1)
  await safe(async () => {
    const r = await axios.get(`${BASE}/api/product?page=1&limit=1`);
    console.log('PAGINATED PRODUCTS:', r.status, short({ page: r.data.page, limit: r.data.limit, total: r.data.total, count: Array.isArray(r.data.products) ? r.data.products.length : 'unknown' }));
    return r.data;
  });

  // 4.1) Get allowed categories
  await safe(async () => {
    const r = await axios.get(`${BASE}/api/product/categories`);
    console.log('CATEGORIES:', r.status, short(r.data));
    return r.data;
  });

  // 4.2) Filter products by category (should include our test product if category matches)
  await safe(async () => {
    const r = await axios.get(`${BASE}/api/product?category=${encodeURIComponent(product.category || 'other')}`);
    console.log('FILTERED PRODUCTS:', r.status, short({ count: Array.isArray(r.data.products) ? r.data.products.length : 'unknown' }));
    return r.data;
  });

  // 5) Create an order (pending)
  const orderBody = {
    userId: loginRes.user && loginRes.user._id ? loginRes.user._id : undefined,
    items: [ { itemId: product._id, name: product.name, quantity: 1, price: product.price } ]
  };

  // 5a) Attempt to create order with invalid payload (missing items)
  await safe(async () => {
    try {
      const r = await axios.post(`${BASE}/api/order`, { userId: orderBody.userId }, { headers: { ...authHeader, 'Content-Type': 'application/json' } });
      console.log('INVALID CREATE ORDER (unexpected):', r.status, short(r.data));
      return r.data;
    } catch (err) {
      if (err.response) {
        console.log('INVALID CREATE ORDER (expected):', err.response.status, short(err.response.data));
      } else {
        console.error('INVALID CREATE ORDER error:', err.message);
      }
      return null;
    }
  });

  const createOrderRes = await safe(async () => {
    const r = await axios.post(`${BASE}/api/order`, orderBody, { headers: { ...authHeader, 'Content-Type': 'application/json' } });
    console.log('CREATE ORDER:', r.status, short(r.data));
    return r.data && r.data.newOrder;
  });
  const order = createOrderRes;
  if (!order || !order._id) {
    console.error('Order creation failed — proceeding to create-and-cancel test.');
  } else {
    // 6) Confirm payment for the order
    await safe(async () => {
      const r = await axios.post(`${BASE}/api/order/confirm-payment`, { orderId: order._id }, { headers: { ...authHeader } });
      console.log('CONFIRM PAYMENT:', r.status, short(r.data));
      return r.data;
    });

    // 7) Confirm pickup
    await safe(async () => {
      const r = await axios.post(`${BASE}/api/order/confirm-pickup`, { orderId: order._id }, { headers: { ...authHeader } });
      console.log('CONFIRM PICKUP:', r.status, short(r.data));
      return r.data;
    });
  }

  // 8) Create another order and cancel it (to test stock restore and cancel flow)
  const orderToCancel = await safe(async () => {
    const r = await axios.post(`${BASE}/api/order`, orderBody, { headers: { ...authHeader, 'Content-Type': 'application/json' } });
    console.log('CREATE ORDER (to cancel):', r.status, short(r.data));
    return r.data && r.data.newOrder;
  });
  if (orderToCancel && orderToCancel._id) {
    await safe(async () => {
      const r = await axios.post(`${BASE}/api/order/cancel`, { orderId: orderToCancel._id }, { headers: { ...authHeader } });
      console.log('CANCEL ORDER:', r.status, short(r.data));
      return r.data;
    });
  }

  // 10) Delete product
  await safe(async () => {
    const r = await axios.delete(`${BASE}/api/product/${product._id}`, { headers: { ...authHeader } });
    console.log('DELETE PRODUCT:', r.status, short(r.data));
    return r.data;
  });

  // 11) Attempt to get deleted product (should 404)
  await safe(async () => {
    try {
      const r = await axios.get(`${BASE}/api/product/${product._id}`);
      console.log('GET DELETED PRODUCT (unexpected):', r.status, short(r.data));
      return r.data;
    } catch (err) {
      if (err.response) {
        console.log('GET DELETED PRODUCT (expected):', err.response.status, short(err.response.data));
      } else {
        console.error('GET DELETED PRODUCT error:', err.message);
      }
      return null;
    }
  });

  // 9) List orders
  await safe(async () => {
    const r = await axios.get(`${BASE}/api/order`, { headers: { ...authHeader } });
    console.log('LIST ORDERS:', r.status, short({ count: Array.isArray(r.data.orders) ? r.data.orders.length : 'unknown' }));
    return r.data;
  });

  console.log('Test script finished.');
}

main();
