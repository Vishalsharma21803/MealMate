import Product from "../models/Product.js";
import ALLOWED_CATEGORIES from '../config/categories.js';


const createProduct = async (req, res) => {
  if (!req.body) {
    console.log('No form data received');
    return res.status(400).json({ error: "No form data received" });
  }
  const { name, price, stock, description, imageUrl, category } = req.body;

  if (!name || price == null || stock == null) {
    console.log('Missing required fields:', { name, price, stock });
    return res.status(400).json({ error: "Fields 'name', 'price' and 'stock' are required" });
  }
  if (category && !ALLOWED_CATEGORIES.includes(category)) {
    return res.status(400).json({ error: `Invalid category. Allowed: ${ALLOWED_CATEGORIES.join(', ')}` });
  }
  try {
    const newProduct = new Product({
      name,
      price,
      stock,
      imageUrl,
      description,
      category: category || 'other',
    });
    await newProduct.save();
    console.log('Product created:', newProduct);
    res.status(201).json({
      success: true,
      newProduct,
    });
  } catch (error) {
    console.error("Error creating product:", error);
    res.status(500).json({ success: false, error: "Internal server error", details: error.message });
  }
};

const getProductById = async (req, res) => {
  const { id } = req.params;
  try {
    const product = await Product.findById(id);
    if (!product) {
      return res
        .status(404)
        .json({ success: false, error: "Product not found" });
    }
    res.status(200).json({ success: true, product });
  } catch (error) {
    console.error("Error fetching product:", error);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
};

const updateProduct = async (req, res) => {
  const { id } = req.params;
  const { name, price, stock, imageUrl, description, category } = req.body;

  if (category && !ALLOWED_CATEGORIES.includes(category)) {
    return res.status(400).json({ error: `Invalid category. Allowed: ${ALLOWED_CATEGORIES.join(', ')}` });
  }

  try {
    const update = {};
    if (name !== undefined) update.name = name;
    if (price !== undefined) update.price = price;
    if (stock !== undefined) update.stock = stock;
    if (imageUrl !== undefined) update.imageUrl = imageUrl;
    if (description !== undefined) update.description = description;
    if (category !== undefined) update.category = category;

    const updatedProduct = await Product.findByIdAndUpdate(id, update, { new: true });
    if (!updatedProduct) {
      return res.status(404).json({ success: false, error: "Product not found" });
    }
    res.status(200).json({ success: true, updatedProduct });
  } catch (error) {
    console.error("Error updating product:", error);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
};

const deleteProduct = async (req, res) => {
  const { id } = req.params;
  try {
    const deletedProduct = await Product.findByIdAndDelete(id);
    if (!deletedProduct) {
      return res
        .status(404)
        .json({ success: false, error: "Product not found" });
    }
    res
      .status(200)
      .json({ success: true, message: "Product deleted successfully" });
  } catch (error) {
    console.error("Error deleting product:", error);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
};
const getAllProducts = async (req, res) => {
  try {
    const filter = {};
    const { category } = req.query;
    if (category) {
      if (!ALLOWED_CATEGORIES.includes(category)) {
        return res.status(400).json({ error: `Invalid category. Allowed: ${ALLOWED_CATEGORIES.join(', ')}` });
      }
      filter.category = category;
    }

    // Pagination support: optional page & limit
    const page = req.query.page ? parseInt(req.query.page, 10) : null;
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : null;

    const total = await Product.countDocuments(filter);

    if (page && limit) {
      const skip = (page - 1) * limit;
      const products = await Product.find(filter).skip(skip).limit(limit);
      return res.status(200).json({ success: true, products, page, limit, total });
    }

    // If no pagination requested, return all products but include total
    const products = await Product.find(filter);
    res.status(200).json({ success: true, products, total });
  } catch (error) {
    console.error("Error fetching products:", error);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
};

const getCategories = (req, res) => {
  try {
    console.log('Returning allowed categories');
    res.status(200).json({ success: true, categories: ALLOWED_CATEGORIES });
  } catch (err) {
    console.error('Error in getCategories:', err);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

export { createProduct, getProductById, updateProduct, deleteProduct, getAllProducts, getCategories };
