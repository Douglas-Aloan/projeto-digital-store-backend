const express = require('express');
const auth = require('../middleware/auth');
const user = require('../controllers/userController');
const category = require('../controllers/categoryController');
const product = require('../controllers/productController');
const router = express.Router();

// Cadastro e login são públicos para permitir a obtenção do primeiro token.
router.post('/user', user.create);
router.post('/user/token', user.token);
router.get('/user/:id', auth, user.show);
router.put('/user/:id', auth, user.update);
router.delete('/user/:id', auth, user.destroy);

router.get('/category/search', category.search);
router.get('/category/:id', category.show);
router.post('/category', auth, category.create);
router.put('/category/:id', auth, category.update);
router.delete('/category/:id', auth, category.destroy);

router.get('/product/search', product.search);
router.get('/product/:id', product.show);
router.post('/product', auth, product.create);
router.put('/product/:id', auth, product.update);
router.delete('/product/:id', auth, product.destroy);

module.exports = router;
