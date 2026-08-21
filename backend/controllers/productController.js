const fs = require('fs/promises');
const Product = require('../models/Product');
const cloudinary = require('../config/cloudinary');

const removeTempFile = async (filePath) => {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('Could not remove temporary upload:', error.message);
    }
  }
};

const parseProductValues = ({ name, description, price, category, stock }) => {
  const parsedPrice = Number(price);
  const parsedStock = Number(stock);

  if (!name || !description || !category) {
    throw new Error('Name, description and category are required');
  }

  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    throw new Error('Price must be a valid non-negative number');
  }

  if (!Number.isInteger(parsedStock) || parsedStock < 0) {
    throw new Error('Stock must be a non-negative integer');
  }

  return {
    name: String(name).trim(),
    description: String(description).trim(),
    price: parsedPrice,
    category: String(category).trim(),
    stock: parsedStock
  };
};

const getProducts = async (req, res) => {
  try {
    const products = await Product.find({}).sort({ createdAt: -1 });
    return res.json(products);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    return res.json(product);
  } catch (error) {
    return res.status(400).json({ message: 'Invalid product ID' });
  }
};

const createProduct = async (req, res) => {
  try {
    const values = parseProductValues(req.body);

    if (!req.file) {
      return res.status(400).json({ message: 'Product image is required' });
    }

    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: 'shopnest/products'
    });

    const product = await Product.create({
      ...values,
      imageUrl: result.secure_url
    });

    return res.status(201).json(product);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  } finally {
    await removeTempFile(req.file?.path);
  }
};

const updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const values = parseProductValues({
      name: req.body.name !== undefined ? req.body.name : product.name,
      description: req.body.description !== undefined ? req.body.description : product.description,
      price: req.body.price !== undefined ? req.body.price : product.price,
      category: req.body.category !== undefined ? req.body.category : product.category,
      stock: req.body.stock !== undefined ? req.body.stock : product.stock
    });

    Object.assign(product, values);

    if (req.file) {
      const result = await cloudinary.uploader.upload(req.file.path, {
        folder: 'shopnest/products'
      });
      product.imageUrl = result.secure_url;
    }

    const updatedProduct = await product.save();
    return res.json(updatedProduct);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  } finally {
    await removeTempFile(req.file?.path);
  }
};

const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    await product.deleteOne();
    return res.json({ message: 'Product removed' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
};
