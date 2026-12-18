const express = require('express');
const customerController = require('../controllers/customerController');

const router = express.Router();

router.route('/')
  .post(customerController.createCustomer)
  .get(customerController.getCustomers);
router.route('/:id')
  .get(customerController.getCustomer)
  .put(customerController.updateCustomer)
  .delete(customerController.deleteCustomer);

module.exports = router;
