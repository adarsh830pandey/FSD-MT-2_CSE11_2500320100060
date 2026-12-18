const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Customer = require('../models/Customer');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

const allowedFields = new Set(['name', 'email', 'phone', 'address']);

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw httpError(400, 'Invalid customer ID');
  }
}

function validatePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw httpError(400, 'Request body must be a JSON object');
  }

  const keys = Object.keys(payload);
  if (keys.length === 0) {
    throw httpError(400, 'At least one customer field is required');
  }

  const unknownFields = keys.filter((key) => !allowedFields.has(key));
  if (unknownFields.length > 0) {
    throw httpError(400, `Unsupported customer field: ${unknownFields[0]}`);
  }
}

exports.createCustomer = asyncHandler(async (req, res) => {
  validatePayload(req.body);
  const customer = await Customer.create(req.body);
  res.status(201).json({
    success: true,
    message: 'Customer created',
    data: customer
  });
});

exports.getCustomers = asyncHandler(async (req, res) => {
  const customers = await Customer.find().sort({ name: 1 });
  res.status(200).json({
    success: true,
    message: 'Customers retrieved',
    data: customers
  });
});

exports.getCustomer = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const customer = await Customer.findById(req.params.id);
  if (!customer) {
    throw httpError(404, 'Customer not found');
  }
  res.status(200).json({
    success: true,
    message: 'Customer retrieved',
    data: customer
  });
});

exports.updateCustomer = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  validatePayload(req.body);

  const customer = await Customer.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true
  });
  if (!customer) {
    throw httpError(404, 'Customer not found');
  }
  res.status(200).json({
    success: true,
    message: 'Customer updated',
    data: customer
  });
});

exports.deleteCustomer = asyncHandler(async (req, res) => {
  validateId(req.params.id);
  const customer = await Customer.findById(req.params.id);
  if (!customer) {
    throw httpError(404, 'Customer not found');
  }

  if (await Booking.exists({ customer: customer._id })) {
    throw httpError(409, 'Customer cannot be deleted while booking records reference them');
  }

  await customer.deleteOne();
  res.status(200).json({
    success: true,
    message: 'Customer deleted',
    data: { id: customer._id }
  });
});
